"""Build a read-only GitHub Pages preview using only generated demo data."""
import json
import shutil
import sys
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from app import app
from database import initialize

out = root / 'build' / 'pages'
out.mkdir(parents=True, exist_ok=True)
data = {}
with TemporaryDirectory() as tmp:
    db = Path(tmp) / 'demo.sqlite'
    initialize(db)
    app.config.update(TESTING=True, DATABASE=db)
    client = app.test_client()
    for user, role, paths in [
        ('teacher','教师',['teacher/courses','teacher/dashboard_stats','teacher/messages',
          'homework','class/students?classID=1','course/exams?courseID=1',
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
start = html.index('<h3',html.index('class="login-right"'))
end = html.index('</form>', start)+len('</form>')
html = html[:start]+"""
<h3 class="fw-bold mb-3">体验知行家校</h3>
<p class="text-secondary">选择一个身份，浏览同一个班级的作业、成绩和考勤。所有数据均为虚构，演示期间无法保存修改。</p>
<input type="hidden" id="userID"><input type="hidden" id="role"><input type="hidden" id="password" value="demo">
<button class="btn btn-primary py-3 mb-3" onclick="preview('teacher','教师')">进入教师工作台</button>
<button class="btn btn-outline-primary py-3 mb-4" onclick="preview('parent','家长')">查看家长工作台</button>
<a class="text-center" href="https://github.com/YanSGod/Access-edumanager">获取完整应用 ↗</a>
""" + html[end:]
html = html.replace('/static/','./').replace('<body>',"""<body>
<div style="text-align:center;padding:8px;background:#e7eefb;color:#25447e">只读演示 · 虚构数据　<button class="btn btn-sm btn-light" onclick="location.reload()">切换身份</button></div>""")
(out/'index.html').write_text(html,encoding='utf8')
for file in ['school.css','campus.svg']:
    shutil.copy(root/'static'/file,out)
shutil.copytree(root/'static/vendor',out/'vendor',dirs_exist_ok=True)
(out/'.nojekyll').touch()
source = (root/'static/school.js').read_text(encoding='utf8')
source = source.replace('fetch(', 'demoFetch(')
source = source.replace('function exportData(type) {',"""function exportData(type) {
    return showToast('请下载完整应用导出报表');""")
header = 'const sample = '+json.dumps(data,ensure_ascii=False)+';\n'
header += "const generatedOn = '"+date.today().isoformat()+"';\n"
(out/'school.js').write_text(header+(root/'tools/preview.js').read_text(encoding='utf8')+'\n'+source,encoding='utf8')
