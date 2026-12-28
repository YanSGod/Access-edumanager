import csv
import io
import math
import os
import secrets
import sqlite3
from datetime import date, datetime
from pathlib import Path

from flask import Flask, Response, abort, g, request, session
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

from database import DB, connect, enrolled, exam, initialize

app = Flask(__name__)
app.config.update(SECRET_KEY=secrets.token_hex(32), SESSION_COOKIE_SAMESITE='Strict',
                  DATABASE=Path(os.getenv('SCHOOL_DB', DB)), MAX_CONTENT_LENGTH=65536)


def query(sql, *args):
    return g.db.execute(sql, args)


def rows(sql, *args):
    return [dict(r) for r in query(sql, *args)]


def one(sql, *args):
    row = query(sql, *args).fetchone()
    if row is None:
        abort(404, '没有找到可操作的记录')
    return dict(row)


def field(key):
    value = g.data.get(key)
    if type(value) not in (int, float, str) or not str(value).strip():
        abort(400, '请填写完整')
    return str(value).strip()


def day(key):
    return date.fromisoformat(field(key)).isoformat()


def number(key):
    n = float(field(key))
    if not math.isfinite(n) or n < 0:
        abort(400, '分数应为非负数')
    return n


@app.before_request
def authorize():
    if not request.path.startswith('/api/'):
        return
    g.data = request.get_json() if request.method == 'POST' else request.args
    if not isinstance(g.data, dict):
        abort(400)
    g.db = connect(app.config['DATABASE'])
    if request.method == 'POST':
        g.db.execute('BEGIN IMMEDIATE')
    if request.endpoint == 'login':
        return
    g.uid = session.get('uid')
    if not g.uid:
        abort(401, '请重新登录')
    g.user = one('SELECT name,role FROM accounts WHERE id=?', g.uid)
    if request.endpoint in ('logout', 'change_password', 'current_session'):
        return
    parent = request.path.startswith('/api/parent/')
    if g.user['role'] != ('家长' if parent else '教师'):
        abort(403, '当前身份无权访问')
    if parent:
        g.child = one('''SELECT s.*,c.head,c.name class_name FROM guardians p
                         JOIN students s ON s.id=p.student JOIN classes c ON c.id=s.class_id
                         WHERE p.parent=? AND (? IS NULL OR s.id=?) ORDER BY s.id LIMIT 1''',
                      g.uid, g.data.get('child'), g.data.get('child'))
    elif 'courseID' in g.data and g.data['courseID'] != '':
        one('SELECT id FROM courses WHERE teacher=? AND id=?', g.uid, field('courseID'))


@app.teardown_request
def close_db(error):
    if 'db' in g:
        g.db.close()


@app.errorhandler(HTTPException)
def http_error(error):
    return dict(status='error', message=error.description), error.code


@app.errorhandler(ValueError)
def invalid(error):
    return dict(status='error', message='请检查日期、分数和同场考试满分'), 400


@app.errorhandler(sqlite3.IntegrityError)
def conflict(error):
    return dict(status='error', message='记录重复或数据无效，请检查满分、日期和考勤状态'), 409


def success(message='已保存'):
    g.db.commit()
    return dict(status='success', message=message)


@app.get('/')
def home():
    return app.send_static_file('index.html')


@app.post('/api/login')
def login():
    session.clear()
    uid = field('userID')
    user = query('SELECT * FROM accounts WHERE id=? AND role=?', uid, field('role')).fetchone()
    if not user or not check_password_hash(user['password_hash'], field('password')):
        abort(401, '请核对账号、密码和身份')
    session['uid'] = uid
    return dict(status='success', name=user['name'], role=user['role'], id=uid)


@app.get('/api/session')
def current_session():
    return dict(status='success', name=g.user['name'], role=g.user['role'], id=g.uid)


@app.post('/api/logout')
def logout():
    session.clear()
    return success('已退出')


@app.post('/api/change_password')
def change_password():
    old = one('SELECT password_hash FROM accounts WHERE id=?', g.uid)
    if not check_password_hash(old['password_hash'], field('oldPwd')):
        abort(400, '原密码不正确')
    pwd = field('newPwd')
    if len(pwd) < 8:
        abort(400, '新密码至少需要 8 位')
    query('UPDATE accounts SET password_hash=? WHERE id=?', generate_password_hash(pwd), g.uid)
    session.clear()
    return success('密码已修改，请重新登录')


@app.get('/api/teacher/courses')
def courses():
    return rows('SELECT t.id,t.name,t.class_id,c.name class_name FROM teaching t JOIN classes c ON c.id=t.class_id WHERE t.teacher=?', g.uid)


@app.get('/api/class/students')
def students():
    return rows('''SELECT id,name FROM students WHERE class_id=? AND class_id IN
                   (SELECT class_id FROM courses WHERE teacher=?) ORDER BY number''',
                field('classID'), g.uid)


@app.get('/api/course/exams')
def exams():
    return rows('SELECT title name,maximum AS full,day FROM exams WHERE course=? ORDER BY day DESC',
                field('courseID'))


@app.get('/api/gradebook')
def gradebook():
    cid = field('courseID')
    roster = rows("""SELECT s.id,s.name,s.number FROM students s JOIN courses c USING(class_id)
                     WHERE c.id=? AND c.teacher=? ORDER BY s.number""", cid, g.uid)
    records = rows("""SELECT e.id exam_id,e.title,e.day,e.maximum,s.student,s.points
                      FROM exams e JOIN scores s ON e.id=s.exam
                      WHERE e.course=? ORDER BY e.day,e.id""", cid)
    return dict(roster=roster, records=records)


@app.post('/api/gradebook')
def save_gradebook():
    # authorize() holds a write transaction until commit or teardown.
    cid = field('courseID')
    changes = g.data.get('changes')
    if not isinstance(changes, list) or not changes:
        abort(400, '没有要保存的分数')
    if 'examID' in g.data:
        assessment = one('SELECT id,title,day,maximum FROM exams WHERE id=? AND course=?', field('examID'), cid)
        eid, maximum = assessment['id'], assessment['maximum']
        # SQLite may reuse an ID after the last grade of an exam is deleted.
        if 'expectedExam' in g.data and g.data['expectedExam'] != {
                k: assessment[k] for k in ('title','day','maximum')}:
            abort(409, '考试已变更，请重新加载后核对。本次未保存')
    else:
        title, when, maximum = field('examName'), day('examDate'), number('fullScore')
        if len(title) > 80 or maximum <= 0:
            abort(400, '考试名称请控制在 80 字以内，满分须大于零')
        if query('SELECT 1 FROM exams WHERE course=? AND title=? AND day=?', cid, title, when).fetchone():
            abort(409, '当天已有同名考试，请在成绩簿选择该场考试')
        eid = exam(g.db, cid, title, when, maximum)

    # Read the whole column once, including students without a score.
    current = dict(query("""SELECT s.id,r.points FROM students s JOIN courses c USING(class_id)
                           LEFT JOIN scores r ON r.student=s.id AND r.exam=?
                           WHERE c.id=? AND c.teacher=?""", eid, cid, g.uid))
    batch = {}
    for change in changes:
        if not isinstance(change, dict) or 'before' not in change:
            abort(400)
        sid, points = change.get('student'), change.get('points')
        if type(sid) is not str or sid in batch or sid not in current:
            abort(400, '请核对学生和课程')
        if type(points) not in (float, int) or not 0 <= points <= maximum:
            abort(400, '分数超出范围，本次未保存')
        if change['before'] is not None and type(change['before']) not in (float, int):
            abort(400, '请核对原分数')
        if current[sid] != change['before']:
            abort(409, '成绩已发生变化，请重新加载后核对。本次未保存')
        batch[sid] = points
    g.db.executemany("""INSERT INTO scores(exam,student,points) VALUES(?,?,?)
                       ON CONFLICT(exam,student) DO UPDATE SET points=excluded.points""",
                     ((eid, sid, points) for sid, points in batch.items()))
    return {**success(f'已保存 {len(batch)} 条成绩'), 'examID': eid}


@app.get('/api/teacher/dashboard_stats')
def dashboard():
    warnings = rows('''SELECT exam,s.name student,c.name course,score||'/'||full score
                       FROM results r JOIN teaching c ON c.id=r.course
                       JOIN students s ON s.id=r.student WHERE teacher=? AND score<0.6*full
                       ORDER BY date DESC LIMIT 20''', g.uid)
    count = one('SELECT count(*) n FROM messages WHERE teacher=? AND unread=1', g.uid)
    return dict(status='success', unread_msgs=count['n'], warnings=warnings)


@app.get('/api/homework')
def homework():
    cid = request.args.get('courseID') or None
    return rows('''SELECT h.id 作业ID,c.name 课程名称,h.content 作业内容,h.assigned 布置日期,h.due 截止日期
                   FROM homework h JOIN teaching c ON c.id=h.course
                   WHERE c.teacher=? AND (? IS NULL OR c.id=?) ORDER BY assigned DESC,h.id DESC''',
                g.uid, cid, cid)


@app.get('/api/course/attendance')
def attendance():
    return rows('''SELECT a.id,s.name,a.day date,status FROM attendance a
                   JOIN students s ON s.id=a.student WHERE course=? ORDER BY day DESC,a.id DESC''',
                field('courseID'))


@app.get('/api/course/scores')
def scores():
    return rows('''SELECT r.id,s.name,exam,score,date,full FROM results r
                   JOIN students s ON s.id=r.student WHERE course=? ORDER BY date DESC,r.id DESC''',
                field('courseID'))


@app.post('/api/add_homework')
def publish():
    query('INSERT INTO homework VALUES(NULL,?,?,?,?)',
          field('courseID'), field('content'), day('assignDate'), day('dueDate'))
    return success('作业已发布')


@app.post('/api/add_score')
@app.post('/api/add_attendance')
def record():
    sid, cid = field('studentID'), field('courseID')
    if not enrolled(g.db, sid, cid):
        abort(400, '请选择本班学生')
    if request.path.endswith('add_score'):
        eid = exam(g.db, cid, field('examName'), day('examDate'), number('fullScore'))
        query('INSERT INTO scores VALUES(NULL,?,?,?)', eid, sid, number('score'))
    else:
        query('INSERT INTO attendance VALUES(NULL,?,?,?,?)', sid, cid, day('date'), field('status'))
    return success()


@app.post('/api/delete_item')
@app.post('/api/update_item')
def edit():
    kind, rid = field('type'), field('id')
    table = {'score': 'scores', 'attendance': 'attendance', 'homework': 'homework'}.get(kind)
    if not table:
        abort(400)
    view = 'results' if kind == 'score' else table
    item = one(f'''SELECT r.* FROM {view} r JOIN courses c ON c.id=r.course
                   WHERE r.id=? AND c.teacher=?''', rid, g.uid)
    if request.path.endswith('delete_item'):
        query(f'DELETE FROM {table} WHERE id=?', rid)
    elif kind == 'score':
        eid = exam(g.db, item['course'], item['exam'], day('date'), item['full'])
        query('UPDATE scores SET points=?,exam=? WHERE id=?', number('score'), eid, rid)
    elif kind == 'homework':
        query('UPDATE homework SET content=?,due=? WHERE id=?', field('content'), day('dueDate'), rid)
    else:
        query('UPDATE attendance SET status=? WHERE id=?', field('status'), rid)
    if kind == 'score':
        query('DELETE FROM exams WHERE id NOT IN (SELECT exam FROM scores)')
    return success()


@app.get('/api/parent/dashboard')
def family():
    child = g.child
    work = rows('''SELECT content,c.name course,assigned assign_date,due due_date FROM homework h
                   JOIN teaching c ON h.course=c.id WHERE class_id=? ORDER BY due DESC''',
                child['class_id'])
    for task in work:
        task['is_expired'] = task['due_date'] < date.today().isoformat()
    marks = rows('''SELECT exam,c.name course_name,score,date,c.id course_id,full,
                    round(class_avg,2) class_avg FROM results r JOIN teaching c ON c.id=r.course
                    WHERE student=? ORDER BY date DESC,r.id DESC''', child['id'])
    log = rows('''SELECT day date,c.name course,status FROM attendance a
                  JOIN teaching c ON c.id=a.course WHERE student=? ORDER BY day DESC''', child['id'])
    days = [r for r in log if r['status'] != '请假']
    rate = 100 * sum(r['status'] != '缺勤' for r in days) / len(days) if days else None
    mean = sum(r['score']/r['full']*100 for r in marks)/len(marks) if marks else None
    total = round(mean*.7 + rate*.3) if mean is not None and rate is not None else None
    label = ('暂无评价' if total is None else '优秀' if total >= 90 else '良好' if total >= 80
             else '及格' if total >= 60 else '需关注')
    stats = dict(att_rate=f'{rate:.0f}%' if days else '暂无记录',
                 hw_count=sum(not t['is_expired'] for t in work),
                 last_score=marks[0]['score'] if marks else '暂无记录',
                 comp_val=total if total is not None else '—', comp_status=label)
    return dict(status='success', parent_name=g.user['name'], stats=stats, attendance=log,
                student_info={k: child[k] for k in ('name','class_id','class_name')},
                homework=work, scores=marks)


@app.get('/api/teacher/messages')
def inbox():
    return rows("""SELECT m.id,'家长请求沟通 · '||s.name text,sent date FROM messages m
                   JOIN students s ON s.id=m.student WHERE teacher=? AND unread=1 ORDER BY sent DESC""",
                g.uid)


@app.post('/api/teacher/read_msg')
def read():
    if not query('UPDATE messages SET unread=0 WHERE teacher=? AND id=?', g.uid, field('msgID')).rowcount:
        abort(404)
    return success()


@app.get('/api/parent/messages')
def history():
    return rows('''SELECT sent date,1-unread is_read FROM messages
                   WHERE parent=? AND student=? ORDER BY sent DESC''', g.uid, g.child['id'])


@app.post('/api/parent/send_msg')
def send():
    query('INSERT INTO messages VALUES(NULL,?,?,?,?,1)', g.child['id'], g.uid,
          g.child['head'], datetime.now().isoformat(' ', 'minutes'))
    return success('已向班主任发送沟通请求')


@app.get('/api/teacher/export')
def export():
    kind = field('type')
    reports = {'homework': (homework, '作业ID 课程名称 作业内容 布置日期 截止日期'),
               'score': (scores, '记录ID 姓名 考试 分数 日期 满分'),
               'attendance': (attendance, '记录ID 姓名 日期 状态')}
    if kind not in reports:
        abort(400)
    load, headings = reports[kind]
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(headings.split())
    for row in load():
        writer.writerow(["'" + v if isinstance(v,str) and v.lstrip().startswith(('=','+','-','@'))
                         else v for v in row.values()])
    return Response('\ufeff'+out.getvalue(), mimetype='text/csv',
                    headers={'Content-Disposition': f'attachment; filename={kind}.csv'})


if __name__ == '__main__':
    if app.config['DATABASE'] == DB and not DB.exists():
        initialize(DB)
    if not app.config['DATABASE'].is_file():
        raise SystemExit('请检查 SCHOOL_DB 路径')
    app.run(host='127.0.0.1')
