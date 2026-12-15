"""Verify the release archive without using any existing database."""
from pathlib import Path
import json
import subprocess
import tempfile
import urllib.request
import zipfile
from http.cookiejar import CookieJar

with tempfile.TemporaryDirectory() as tmp:
    with zipfile.ZipFile('dist/Zhixing-Windows-x64.zip') as archive:
        assert not any(n.endswith(('.accdb','.sqlite')) for n in archive.namelist())
        archive.extractall(tmp)
    exe = Path(tmp)/'Zhixing/Zhixing.exe'
    p = subprocess.Popen([str(exe),'--no-browser'],stdout=subprocess.PIPE,cwd=tmp)
    try:
        base = p.stdout.readline().decode().strip()
        assert base.startswith('http://127.0.0.1:')
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}),
                    urllib.request.HTTPCookieProcessor(CookieJar()))
        assert 'school.js' in client.open(base).read().decode()
        for role,uid,path in [('教师','teacher','course/exams?courseID=1'),('家长','parent','parent/dashboard')]:
            data = json.dumps(dict(role=role,userID=uid,password='Demo2026!')).encode()
            login = urllib.request.Request(base+'api/login',data,{'Content-Type':'application/json'})
            assert json.load(client.open(login))['status']=='success'
            assert len(json.load(client.open(base+'api/'+path)))>=3
        assert (exe.parent/'instance/school.sqlite').is_file()
        print('Portable OK')
    finally:
        p.terminate()
        p.wait(timeout=10)
