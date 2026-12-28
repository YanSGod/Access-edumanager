"""Verify the release archive without using any existing database."""
from pathlib import Path
import json
import hashlib
import subprocess
import tempfile
import urllib.request
import zipfile
from http.cookiejar import CookieJar

with tempfile.TemporaryDirectory() as tmp:
    package = Path('dist/Zhixing-Windows-x64.zip')
    assert hashlib.sha256(package.read_bytes()).hexdigest() == Path('dist/SHA256SUMS.txt').read_text().split()[0]
    with zipfile.ZipFile(package) as archive:
        assert not any(n.endswith(('.accdb','.sqlite')) for n in archive.namelist())
        archive.extractall(tmp)
    exe = Path(tmp)/'Zhixing/Zhixing.exe'
    p = subprocess.Popen([str(exe),'--no-browser'],stdout=subprocess.PIPE,cwd=tmp)
    try:
        base = p.stdout.readline().decode().strip()
        assert base.startswith('http://127.0.0.1:')
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}),
                    urllib.request.HTTPCookieProcessor(CookieJar()))
        page = client.open(base).read().decode()
        assert all(marker in page for marker in ('school.js','new-exam','print-report','book-summary'))
        for role,uid,path in [('教师','teacher','gradebook?courseID=1'),('家长','parent','parent/dashboard')]:
            data = json.dumps(dict(role=role,userID=uid,password='Demo2026!')).encode()
            login = urllib.request.Request(base+'api/login',data,{'Content-Type':'application/json'})
            assert json.load(client.open(login))['status']=='success'
            result = json.load(client.open(base+'api/'+path))
            if uid == 'teacher':
                assert len(result['roster']) == 10
                assert b'renderReport' in client.open(base+'static/book.js').read()
                draft = dict(courseID='1', examName='随堂练习', examDate='2020-01-02', fullScore=20,
                             changes=[dict(student='1',points=0,before=None),dict(student='2',points=18,before=None)])
                save = urllib.request.Request(base+'api/gradebook',json.dumps(draft).encode(),{'Content-Type':'application/json'})
                assert json.load(client.open(save))['examID'] > 0
            else:
                assert result['scores'][0]['score'] == 92
                quiz = next(mark for mark in result['scores'] if mark['exam'] == '随堂练习')
                assert quiz['score'] == 0 and quiz['class_avg'] == 9
        assert (exe.parent/'instance/school.sqlite').is_file()
        print('Portable OK')
    finally:
        p.terminate()
        p.wait(timeout=10)
