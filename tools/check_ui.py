"""Run the real app on loopback with a temporary database and a fresh Edge profile."""
import sys
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import app
from database import initialize

with TemporaryDirectory() as tmp, sync_playwright() as engine:
    path = Path(tmp) / 'school.sqlite'
    initialize(path)
    app.config.update(DATABASE=path, TESTING=True)
    server = make_server('127.0.0.1', 0, app, threaded=True)
    Thread(target=server.serve_forever, daemon=True).start()
    browser = engine.chromium.launch(channel='msedge')
    page = browser.new_page(viewport=dict(width=1280,height=900))
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/?lang=zh')

    def login(uid, role):
        page.locator('#userID').fill(uid)
        page.locator('#password').fill('Demo2026!')
        page.locator('#role').select_option(role)
        page.locator('#loginForm button[type=submit]').click()

    login('teacher','教师')
    page.locator('#skip').click()
    page.locator('#mark-2').wait_for()
    page.locator('#skip').click()
    assert page.locator('#mark-2').evaluate('e => document.activeElement === e')
    page.keyboard.type('80')
    page.keyboard.press('Enter')
    assert page.locator('#mark-3').evaluate('e => document.activeElement === e')
    page.keyboard.press('Shift+Enter')
    assert page.locator('#mark-2').evaluate('e => document.activeElement === e')
    page.locator('#mark-2').fill('101')
    assert page.locator('#publish').is_disabled()
    page.locator('#undo').click()
    assert page.locator('#mark-2').input_value() == '80'
    page.locator('#mark-0').evaluate("""e => {
        const data = new DataTransfer();
        data.setData('text/plain','95\\r\\n86\\r\\n');
        e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,cancelable:true}));
    }""")
    assert page.locator('#mark-1').input_value() == '86'
    page.locator('#publish').click()
    page.get_by_text('已保存 3 条成绩').wait_for()
    page.locator('.sidebar').get_by_text('退出系统').click()
    login('parent','家长')
    page.get_by_text('小禾的学习周报').wait_for()
    assert page.locator('#plot b').last.inner_text() == '95'
    assert page.locator('#task-photo img').evaluate('e=>e.naturalWidth>0')
    page.set_viewport_size(dict(width=390,height=844))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('.family-head .language').click()
    page.get_by_text('weekly report',exact=False).first.wait_for()
    assert page.locator('#plot b').last.inner_text() == '95'
    page.get_by_role('button', name='Sign out').click()
    page.set_viewport_size(dict(width=1280,height=900))
    login('teacher','教师')
    page.get_by_role('button',name='Attendance',exact=True).click()
    assert page.locator('#att_status').select_option(label='Absent') == ['缺勤']
    page.locator('.sidebar .language').click()
    page.locator('#mark-0').wait_for()
    assert page.locator('#mark-0').input_value() == '95'
    assert page.locator('#book-count').inner_text() == '9 / 10'
    page.locator('#new-exam').click()
    page.locator('#exam-title').fill('随堂练习')
    page.locator('#exam-max').fill('20')
    page.locator('#exam-form button[type=submit]').click()
    assert page.locator('#book-count').inner_text() == '0 / 10'
    page.locator('#book-find').fill('a01')
    assert page.locator('#grades tr:visible').count() == 1
    def paste_scores():
        page.locator('#mark-0').evaluate("""e => {
            const data = new DataTransfer();
            data.setData('text/plain','0\\n18.5\\n');
            e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,cancelable:true}));
        }""")
    paste_scores()
    assert page.locator('#mark-1').input_value() == ''
    page.locator('#book-find').clear()
    paste_scores()
    assert page.locator('#book-average').inner_text() == '9.25'
    assert page.locator('#book-low').inner_text() == '1'
    page.locator('#publish').click()
    page.get_by_text('已保存 2 条成绩').wait_for()
    page.locator('#new-exam').click()
    page.locator('#exam-title').fill('随堂练习')
    page.locator('#exam-form button[type=submit]').click()
    assert '同名考试' in page.locator('#exam-info').inner_text()
    page.locator('#cancel-exam').click()
    page.locator('.sidebar').get_by_text('退出系统').click()
    login('parent','家长')
    page.locator('#plot b').first.wait_for()
    page.locator('#p_scaled').uncheck()
    assert page.locator('#plot b').last.inner_text() == '0'
    assert '9.3' in page.locator('.result-numbers small').last.inner_text()
    page.emulate_media(media='print')
    assert page.locator('#print-report').is_hidden()
    assert '原始分' in page.locator('#report-legend').inner_text()
    page.evaluate('parentScoreData=[]; renderParentChart()')
    assert page.locator('#report-legend').inner_text() == ''
    assert not errors,errors
    browser.close()
    server.shutdown()
    server.server_close()
    print('Local app OK')
