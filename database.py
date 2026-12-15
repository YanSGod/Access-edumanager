import argparse
import json
import math
import sqlite3
import sys
from datetime import date, timedelta
from pathlib import Path
from werkzeug.security import generate_password_hash

ROOT = Path(__file__).resolve().parent
DATA_ROOT = Path(sys.executable).parent if getattr(sys, 'frozen', False) else ROOT
DB = DATA_ROOT / 'instance' / 'school.sqlite'


def connect(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db


def exam(db, course, title, day, maximum):
    if not math.isfinite(maximum) or maximum <= 0:
        raise ValueError('满分必须为正数')
    db.execute('''INSERT INTO exams(course,title,day,maximum) VALUES(?,?,?,?)
                  ON CONFLICT(course,title,day) DO NOTHING''', (course, title, day, maximum))
    row = db.execute('SELECT * FROM exams WHERE course=? AND title=? AND day=?',
                     (course, title, day)).fetchone()
    if row['maximum'] != maximum:
        raise ValueError('同场考试的满分应保持一致')
    return row['id']


def enrolled(db, student, course):
    return db.execute('''SELECT 1 FROM students s JOIN courses c USING(class_id)
                         WHERE s.id=? AND c.id=?''', (student, course)).fetchone()


def demo(db):
    for uid, role, name in [('teacher', '教师', '林老师'), ('parent', '家长', '小禾家长')]:
        db.execute('INSERT INTO accounts VALUES(?,?,?,?,NULL)',
                   (uid, role, name, generate_password_hash('Demo2026!')))
    db.executescript("""
        INSERT INTO classes VALUES('1','七年级一班','teacher');
        INSERT INTO students VALUES('1','A01','小禾','1'),('2','A02','安安','1');
        INSERT INTO guardians VALUES('parent','1');
        INSERT INTO subjects VALUES(1,'数学');
        INSERT INTO courses VALUES('1',1,'1','teacher');
    """)
    other_students = ['林澄', '方桐', '许知夏', '程远', '苏青', '卢扬', '陈可', '余晨']
    db.executemany("INSERT INTO students VALUES(?,?,?,'1')",
                   [(str(i), f'A{i:02d}', name) for i, name in enumerate(other_students,3)])
    today = date.today()
    for i, points in enumerate([76, 85, 92]):
        day = (today - timedelta(days=15-i*7)).isoformat()
        eid = exam(db, '1', f'单元练习 {i+1}', day, 100)
        db.executemany('INSERT INTO scores(exam,student,points) VALUES(?,?,?)',
                       [(eid, '1', points), (eid, '2', 77-i*10)])
        if i < 2:
            db.executemany('INSERT INTO scores(exam,student,points) VALUES(?,?,?)',
                           [(eid,str(j),70+(j*7+i*5)%30) for j in range(3,11)])
        else:
            db.executemany('INSERT INTO scores(exam,student,points) VALUES(?,?,?)',
                           [(eid,str(j),score) for j,score in zip([4,5,6,8,9,10],[75,84,96,62,63,67])])
        db.execute("INSERT INTO attendance VALUES(NULL,'1','1',?,'出勤')", (day,))
    db.execute("INSERT INTO homework VALUES(NULL,'1','准备直尺和圆规，画出三角形的三条中线。',?,?)",
               (today.isoformat(), (today + timedelta(days=2)).isoformat()))


def migrate(db, source):
    import pyodbc
    from contextlib import closing
    path = Path(source).resolve(strict=True)
    with closing(pyodbc.connect(
            f'Driver={{Microsoft Access Driver (*.mdb, *.accdb)}};DBQ={path};ReadOnly=1;')) as conn:
        def rows(table, fields):
            columns = ','.join(f'[{field}]' for field in fields.split())
            return conn.cursor().execute(f'SELECT {columns} FROM [T-{table}]').fetchall()

        for uid, role, pwd, name in rows('Account', '用户ID 角色 密码 姓名'):
            if not pwd:
                raise ValueError('存在空密码账号')
            db.execute('INSERT INTO accounts VALUES(?,?,?,?,NULL)',
                       (uid, role, name, generate_password_hash(str(pwd))))
        for table, role in [('Teacher', '教师'), ('Parent', '家长')]:
            for uid, name, phone in rows(table, role+'ID 姓名 联系电话'):
                if not db.execute('UPDATE accounts SET phone=? WHERE id=? AND name=? AND role=?',
                                  (phone, uid, name, role)).rowcount:
                    raise ValueError('账号与人员表不一致')
        for table, fields, target in [
            ('Class', '班级ID 班级名称 班主任ID', 'classes'),
            ('Student', '学生ID 学号 姓名 班级ID', 'students'),
            ('Parent', '家长ID 学生ID', 'guardians')
        ]:
            marks = ','.join('?' for _ in fields.split())
            db.executemany(f'INSERT INTO {target} VALUES({marks})',
                           [tuple(row) for row in rows(table, fields)])
        for cid, name, cls, tid in rows('Course', '课程ID 课程名称 班级ID 教师ID'):
            db.execute('INSERT OR IGNORE INTO subjects(name) VALUES(?)', (name,))
            db.execute('INSERT INTO courses SELECT ?,id,?,? FROM subjects WHERE name=?',
                       (cid, cls, tid, name))
        for hid, cid, body, start, end in rows('Homework', '作业ID 课程ID 作业内容 布置日期 截止日期'):
            db.execute('INSERT INTO homework VALUES(?,?,?,?,?)',
                       (hid, cid, body, start.date().isoformat(), end.date().isoformat()))
        for mid, sid, pid, tid, when, state in rows('Communication', '沟通ID 学生ID 家长ID 教师ID 日期 状态'):
            db.execute('INSERT INTO messages VALUES(?,?,?,?,?,?)',
                       (mid, sid, pid, tid, when.isoformat(' ', 'minutes'), state))
        for table, fields in [('Attendance', '出勤ID 学生ID 课程ID 日期 状态'),
                              ('Score', '成绩ID 学生ID 课程ID 考试日期 考试名称 分数 满分')]:
            for rid, sid, cid, when, *data in rows(table, fields):
                if not enrolled(db, sid, cid):
                    original = json.dumps([rid, sid, cid, str(when), *data], ensure_ascii=False)
                    db.execute('INSERT INTO migration_review VALUES(?,?,?,?)',
                               (table, rid, '学生与课程班级不符', original))
                    continue
                day = when.date().isoformat()
                if table == 'Attendance':
                    db.execute('INSERT INTO attendance VALUES(?,?,?,?,?)', (rid, sid, cid, day, *data))
                else:
                    title, score, maximum = data
                    eid = exam(db, cid, title, day, float(maximum))
                    db.execute('INSERT INTO scores VALUES(?,?,?,?)', (rid, eid, sid, score))


def initialize(path, source=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.touch(exist_ok=False)
    try:
        db = connect(path)
        try:
            db.executescript((ROOT / 'schema.sql').read_text(encoding='utf8'))
            if source:
                migrate(db, source)
            else:
                demo(db)
            db.commit()
            return db.execute('SELECT count(*) FROM migration_review').fetchone()[0]
        finally:
            db.close()
    except BaseException:
        path.unlink()
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--access', type=Path)
    parser.add_argument('--output', type=Path, default=DB)
    args = parser.parse_args()
    print('待核对记录数', initialize(args.output, args.access))
