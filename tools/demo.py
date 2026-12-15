"""Build an interactive GitHub Pages preview using only generated demo data."""
import json
import shutil
import sys
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from app import app
from database import initialize, connect

out = root / 'build' / 'pages'
out.mkdir(parents=True, exist_ok=True)
data = {}
with TemporaryDirectory() as tmp:
    db = Path(tmp) / 'demo.sqlite'
    initialize(db)
    db_conn = connect(db)
    for offset, body in [(0,'准备直尺和圆规，检查铅芯，明天带到课堂。'),(0,'完成课本第 42 页第 1、3 题'),
                         (1,'画出三角形的三条中线'),(4,'测量教室窗户，按比例绘制平面图'),
                         (8,'小组汇报：生活中的轴对称图形')]:
        db_conn.execute("INSERT INTO homework VALUES(NULL,'1',?,?,?)",
                        (body, date.today().isoformat(), (date.today()+timedelta(days=offset)).isoformat()))
    db_conn.execute("INSERT INTO messages VALUES(NULL,'1','parent','teacher',?,1)",
                    (date.today().isoformat()+' 08:30',))
    db_conn.commit()
    db_conn.close()
    app.config.update(TESTING=True, DATABASE=db)
    client = app.test_client()
    for user, role, paths in [
        ('teacher','教师',['teacher/courses','teacher/dashboard_stats','teacher/messages',
          'homework','gradebook?courseID=1','class/students?classID=1','course/exams?courseID=1',
          'course/attendance?courseID=1','course/scores?courseID=1']),
        ('parent','家长',['parent/dashboard','parent/messages'])
    ]:
        auth = client.post('/api/login', json=dict(userID=user,role=role,password='Demo2026!'))
        assert auth.status_code == 200
        data[user] = auth.json
        for path in paths:
            response = client.get('/api/'+path)
            assert response.status_code == 200
            data[path.split('?')[0]] = response.json

html = (root/'static/index.html').read_text(encoding='utf8')
start = html.index('<div id="loginSection"')
end = html.index('<div id="teacher-dashboard"', start)
html = html[:start]+"""
<div id="loginSection" hidden>
<input id="userID"><input id="role"><input id="password" value="demo">
</div>
""" + html[end:]
html = html.replace('/static/','./').replace('<body>',"""<body class="demo">
<div class="demo-ribbon"><span>体验版 · 虚构数据</span>
<a href="#teacher">教师端</a><a href="#parent">家长端</a>
<a href="https://github.com/YanSGod/Access-edumanager" target="_blank" rel="noopener">GitHub ↗</a></div>""")
(out/'index.html').write_text(html,encoding='utf8')
for file in ['i18n.js','school.css','campus.svg','workspace.css','geometry.jpg','book.css']:
    shutil.copy(root/'static'/file,out)
shutil.copytree(root/'static/vendor',out/'vendor',dirs_exist_ok=True)
(out/'.nojekyll').touch()
(out/'book.js').write_text((root/'static/book.js').read_text(encoding='utf8').replace('fetch(', 'demoFetch('),encoding='utf8')
source = (root/'static/school.js').read_text(encoding='utf8')
source = source.replace('fetch(', 'demoFetch(')
source += '''
window.addEventListener('hashchange', () => location.reload());
if (location.hash === '#parent') preview('parent','家长');
else preview('teacher','教师');
'''
source = source.replace('function exportData(type) {',"""function exportData(type) {
    return showToast('请下载完整应用导出报表');""")
header = 'const sample = '+json.dumps(data,ensure_ascii=False)+';\n'
header += "const generatedOn = '"+date.today().isoformat()+"';\n"
(out/'school.js').write_text(header+(root/'tools/preview.js').read_text(encoding='utf8')+'\n'+source,encoding='utf8')
