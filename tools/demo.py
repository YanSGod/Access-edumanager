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
html = html[:start]+"""<div id="loginSection" hidden>
<input id="userID"><input id="role"><input id="password" value="demo">
</div>
""" + html[end:]
html = html.replace('/static/','./').replace('<body>',"""<body class="demo">
<div class="demo-ribbon"><span>体验版 · 虚构数据</span>
<a href="#teacher">教师端</a><a href="#parent">家长端</a>
<a href="https://github.com/YanSGod/Access-edumanager" target="_blank" rel="noopener">GitHub ↗</a></div>""")
base = 'https://yansgod.github.io/Access-edumanager/'
repo = 'https://github.com/YanSGod/Access-edumanager'


def page(lang, title, summary, image):
    url = base if lang == 'zh' else base+'en.html'
    data = dict(name='知行家校 · Zhixing', description=summary, url=url,
                applicationCategory='EducationalApplication', operatingSystem='Windows, macOS, Linux',
                inLanguage=['zh-CN','en'], codeRepository=repo, image=image,
                author={'@type':'Person','name':'YanSGod','url':'https://github.com/YanSGod'})
    data.update({'@context':'https://schema.org','@type':['WebApplication','SoftwareSourceCode']})
    head = f"""<title>{title}</title>
    <meta name="description" content="{summary}">
    <meta name="author" content="YanSGod">
    <link rel="canonical" href="{url}">
    <link rel="alternate" hreflang="zh-CN" href="{base}">
    <link rel="alternate" hreflang="en" href="{base}en.html">
    <link rel="alternate" hreflang="x-default" href="{base}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="{title}">
    <meta property="og:description" content="{summary}">
    <meta property="og:url" content="{url}">
    <meta property="og:image" content="{image}">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">{json.dumps(data, ensure_ascii=False)}</script>"""
    result = html.replace('<title>知行 · 家校协同</title>', head)
    if lang == 'en':
        result = result.replace('<html lang="zh-CN">','<html lang="en" data-lang="en">')
    return result


images = 'https://raw.githubusercontent.com/YanSGod/Access-edumanager/main/docs/images/'
for path, lang, title, summary, image in [
    ('index.html','zh','知行家校 · 家校管理系统在线演示与成绩录入 | YanSGod',
     '在电子成绩簿新建考试、粘贴分数、核对班级均分，再切换到家长端打印学习周报。基于 Flask 和 SQLite，使用虚构数据，无需注册。','grades.png'),
    ('en.html','en','Zhixing · Gradebook and parent portal demo | YanSGod',
     'Create an assessment, paste scores and print a family report. Try this open-source Flask and SQLite gradebook with sample students, homework and attendance.','grades-en.png')]:
    (out/path).write_text(page(lang,title,summary,images+image), encoding='utf8')
(out/'sitemap.xml').write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>{base}</loc></url>
  <url><loc>{base}en.html</loc></url>
</urlset>
''', encoding='utf8')
for filename in ('LICENSE','indexnow.txt'):
    shutil.copyfile(root/filename,out/filename)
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
