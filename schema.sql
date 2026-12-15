CREATE TABLE accounts(
 id TEXT PRIMARY KEY NOT NULL, role TEXT NOT NULL CHECK(role IN ('教师','家长')),
 name TEXT NOT NULL, password_hash TEXT NOT NULL, phone TEXT
);
CREATE TABLE classes(
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, head TEXT NOT NULL REFERENCES accounts
);
CREATE TABLE students(
 id TEXT PRIMARY KEY NOT NULL, number TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 class_id TEXT NOT NULL REFERENCES classes
);
CREATE TABLE guardians(
 parent TEXT REFERENCES accounts, student TEXT REFERENCES students,
 PRIMARY KEY(parent,student)
) WITHOUT ROWID;
CREATE TABLE subjects(id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE courses(
 id TEXT PRIMARY KEY NOT NULL, subject INTEGER NOT NULL REFERENCES subjects,
 class_id TEXT NOT NULL REFERENCES classes, teacher TEXT NOT NULL REFERENCES accounts
);
CREATE INDEX by_teacher ON courses(teacher);
CREATE TABLE exams(
 id INTEGER PRIMARY KEY, course TEXT NOT NULL REFERENCES courses, title TEXT NOT NULL,
 day TEXT NOT NULL, maximum REAL NOT NULL CHECK(maximum>0),
 UNIQUE(course,title,day)
);
CREATE TABLE scores(
 id INTEGER PRIMARY KEY, exam INTEGER NOT NULL REFERENCES exams,
 student TEXT NOT NULL REFERENCES students, points REAL NOT NULL CHECK(points>=0),
 UNIQUE(exam,student)
);
CREATE TABLE attendance(
 id INTEGER PRIMARY KEY, student TEXT NOT NULL REFERENCES students,
 course TEXT NOT NULL REFERENCES courses, day TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('出勤','缺勤','迟到','请假')),
 UNIQUE(course,day,student)
);
CREATE TABLE homework(
 id INTEGER PRIMARY KEY, course TEXT NOT NULL REFERENCES courses,
 content TEXT NOT NULL, assigned TEXT NOT NULL, due TEXT NOT NULL CHECK(due>=assigned)
);
CREATE TABLE messages(
 id INTEGER PRIMARY KEY, student TEXT NOT NULL, parent TEXT NOT NULL,
 teacher TEXT NOT NULL REFERENCES accounts, sent TEXT NOT NULL,
 unread INTEGER NOT NULL CHECK(unread IN (0,1)),
 FOREIGN KEY(parent,student) REFERENCES guardians
);
CREATE TABLE migration_review(source TEXT, source_id INTEGER, reason TEXT, original_json TEXT);
CREATE VIEW teaching AS
 SELECT c.*,s.name FROM courses c JOIN subjects s ON s.id=c.subject;
CREATE VIEW results AS
 SELECT s.id,s.student,s.points AS score,e.title AS exam,e.day AS date,e.maximum AS full,
 e.course,avg(s.points) OVER(PARTITION BY e.id) AS class_avg
 FROM scores s JOIN exams e ON e.id=s.exam;
CREATE TRIGGER validate_score BEFORE INSERT ON scores
WHEN NEW.points > (SELECT maximum FROM exams WHERE id=NEW.exam)
BEGIN SELECT RAISE(ABORT,'points exceed maximum'); END;
CREATE TRIGGER validate_edit BEFORE UPDATE ON scores
WHEN NEW.points > (SELECT maximum FROM exams WHERE id=NEW.exam)
BEGIN SELECT RAISE(ABORT,'points exceed maximum'); END;
