import tempfile
import unittest
from pathlib import Path

from app import app
from database import connect, initialize


class SchoolTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / 'test.sqlite'
        initialize(self.path)
        app.config.update(TESTING=True, DATABASE=self.path)
        self.client = app.test_client()

    def login(self, user='teacher'):
        role = '教师' if user == 'teacher' else '家长'
        result = self.client.post('/api/login', json=dict(userID=user, role=role, password='Demo2026!'))
        self.assertEqual(result.status_code, 200)

    def test_session(self):
        with self.client.get('/') as page:
            self.assertIn('school.js', page.text)
        self.assertEqual(self.client.get('/api/teacher/courses').status_code, 401)
        self.login()
        self.assertEqual(self.client.get('/api/teacher/dashboard_stats').json['warnings'][0]['student'], '安安')
        self.client.post('/api/logout', json={})
        self.assertEqual(self.client.get('/api/teacher/messages').status_code, 401)

    def test_roles(self):
        self.login('parent')
        self.assertEqual(self.client.get('/api/teacher/export?type=homework').status_code, 403)
        self.assertEqual(self.client.get('/api/parent/dashboard?child=2').status_code, 404)
        self.assertEqual(self.client.post('/api/delete_item', json=dict(type='score', id=1)).status_code, 403)
        self.assertEqual(self.client.get('/api/parent/dashboard').json['scores'][0]['class_avg'], 74.5)

    def test_teacher_scope(self):
        db = connect(self.path)
        db.executescript("""
            INSERT INTO accounts VALUES('other','教师','其他','unused',NULL);
            INSERT INTO courses VALUES('2',1,'1','other');
            INSERT INTO homework VALUES(9,'2','其他班作业','2026-10-01','2026-10-02');
        """)
        db.close()
        self.login()
        self.assertEqual(self.client.get('/api/course/scores?courseID=2').status_code, 404)
        self.assertEqual(self.client.post('/api/delete_item', json=dict(type='homework',id=9)).status_code,404)
        self.assertEqual(len(self.client.get('/api/homework?teacherID=other').json), 1)

    def test_exams(self):
        self.login()
        def submit(student, score, full=100, day='2020-01-01'):
            return self.client.post('/api/add_score', json=dict(courseID='1',studentID=student,
                examDate=day,examName='测验',fullScore=full,score=score)).status_code
        self.assertEqual(submit('1', 101), 409)
        self.assertEqual(submit('1', 80), 200)
        self.assertEqual(submit('1', 90), 409)
        self.assertEqual(submit('2', 90, 120), 400)
        self.assertEqual(submit('2', 90), 200)
        self.assertEqual(submit('1', 50, 60, '2020-01-02'), 200)
        self.login('parent')
        marks = self.client.get('/api/parent/dashboard').json['scores']
        self.assertEqual([r['class_avg'] for r in marks[-2:]], [50,85])

    def test_attendance(self):
        self.login()
        data = dict(courseID='1', studentID='1', date='2020-01-01', status='请假')
        self.assertEqual(self.client.post('/api/add_attendance', json=data).status_code, 200)
        self.assertEqual(self.client.post('/api/add_attendance', json=data).status_code, 409)
        for kind in ['attendance','score','homework']:
            result = self.client.get('/api/teacher/export?courseID=1&type='+kind)
            self.assertEqual(result.mimetype, 'text/csv')
            self.assertGreater(len(result.text.splitlines()), 1)

    def test_homework(self):
        self.login()
        data = dict(courseID='1',content="复习 '第一课'",assignDate='2026-01-01',dueDate='2025-01-01')
        self.assertEqual(self.client.post('/api/add_homework',json=data).status_code,409)
        data['dueDate'] = '2026-01-02'
        self.assertEqual(self.client.post('/api/add_homework',json=data).status_code,200)
        rid = next(x['作业ID'] for x in self.client.get('/api/homework').json if x['作业内容']==data['content'])
        item = dict(type='homework',id=rid,content='订正',dueDate='2026-01-03')
        self.assertEqual(self.client.post('/api/update_item', json=item).status_code,200)
        self.assertEqual(self.client.post('/api/delete_item', json=item).status_code,200)

    def test_messages(self):
        self.login('parent')
        self.client.post('/api/parent/send_msg', json={})
        self.login()
        mid = self.client.get('/api/teacher/messages').json[0]['id']
        self.client.post('/api/teacher/read_msg', json={'msgID':mid})
        self.login('parent')
        self.assertTrue(self.client.get('/api/parent/messages').json[0]['is_read'])

    def test_password(self):
        self.login()
        data = dict(oldPwd='Demo2026!',newPwd='changed123',userID='parent')
        self.assertEqual(self.client.post('/api/change_password',json=data).status_code,200)
        self.assertEqual(self.client.get('/api/teacher/courses').status_code,401)
        self.login('parent')

    def test_no_overwrite(self):
        with self.assertRaises(FileExistsError):
            initialize(self.path)
        self.login()

    def test_exam_options(self):
        self.login()
        result = self.client.get('/api/course/exams?courseID=1')
        self.assertEqual(result.status_code, 200)
        self.assertEqual([r['full'] for r in result.json], [100]*3)

    def test_gradebook_roundtrip(self):
        self.login()
        data = self.client.get('/api/gradebook?courseID=1').json
        self.assertEqual(len(data['roster']), 10)
        eid = data['records'][-1]['exam_id']
        result = self.client.post('/api/gradebook', json=dict(courseID='1', examID=eid, changes=[
            dict(student='1', points=97, before=92), dict(student='3', points=0, before=None)]))
        self.assertEqual(result.status_code, 200)
        self.login('parent')
        self.assertEqual(self.client.get('/api/parent/dashboard').json['scores'][0]['score'], 97)
        self.assertEqual(self.client.get('/api/gradebook?courseID=1').status_code, 403)
        self.assertEqual(self.client.post('/api/gradebook', json={}).status_code, 403)

    def test_new_exam_and_column_are_one_transaction(self):
        self.login()
        payload = dict(courseID='1', examName='小测', examDate='2030-04-12', fullScore=20,
                       changes=[dict(student='1', points=0, before=None),
                                dict(student='2', points=18.5, before=None)])
        def submit(**overrides):
            return self.client.post('/api/gradebook', json={**payload, **overrides})
        for bad in [dict(changes=[]), dict(fullScore=0), dict(fullScore=18),
                    dict(examName=' '), dict(examName='a'*81), dict(examDate='2026-02-30'),
                    dict(changes=payload['changes']*2), dict(changes=[{'student':'1','points':5,'before':False}])]:
            self.assertEqual(submit(**bad).status_code, 400)
            self.assertEqual(len(self.client.get('/api/course/exams?courseID=1').json), 3)
        created = submit()
        self.assertEqual(created.status_code, 200)
        self.assertEqual(submit(changes=[dict(student='3', points=10, before=None)]).status_code,409)
        self.assertEqual(submit(examID=created.json['examID'], changes=[
            dict(student='1', points=9, before=False)]).status_code,400)
        self.login('parent')
        mark = self.client.get('/api/parent/dashboard').json['scores'][0]
        self.assertEqual((mark['exam'], mark['score'], mark['class_avg'], mark['full']), ('小测',0,9.25,20))
        self.assertEqual(submit().status_code,403)

    def test_gradebook_rollback(self):
        self.login()
        def latest():
            return self.client.get('/api/gradebook?courseID=1').json['records']
        before = latest()
        for student, points, previous, status in [('3', 101, None, 400), ('2', 91, 99, 409),
                                                   ('1000', 73, None, 400), ('1', 72, 97, 400)]:
            result = self.client.post('/api/gradebook', json=dict(courseID='1',
                examID=before[-1]['exam_id'], changes=[dict(student='1',points=97,before=92),
                dict(student=student,points=points,before=previous)]))
            self.assertEqual(result.status_code,status)
            self.assertEqual(latest(),before)

    def test_replaced_exam_cannot_receive_stale_edits(self):
        self.login()
        record = self.client.get('/api/gradebook?courseID=1').json['records'][-1]
        payload = dict(courseID='1', examID=record['exam_id'],
                       expectedExam={k:record[k] for k in ('title','day','maximum')},
                       changes=[dict(student='3',points=82,before=None)])
        db = connect(self.path)
        db.execute("UPDATE exams SET title='另一场考试' WHERE id=?", (record['exam_id'],))
        db.commit()
        db.close()
        self.assertEqual(self.client.post('/api/gradebook',json=payload).status_code,409)
        payload['expectedExam']['title'] = '另一场考试'
        self.assertEqual(self.client.post('/api/gradebook',json=payload).status_code,200)
