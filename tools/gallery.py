"""End-to-end demo smoke test and reproducible documentation screenshots."""
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from threading import Thread
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
images = root/'docs/images'
images.mkdir(exist_ok=True, parents=True)
server = ThreadingHTTPServer(('127.0.0.1',0), partial(SimpleHTTPRequestHandler,directory=str(root/'build/pages')))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as engine:
    browser = engine.chromium.launch(channel='msedge',headless=True)
    page = browser.new_page(viewport=dict(width=1280,height=900),locale='zh-CN')
    errors = []
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(f'http://127.0.0.1:{server.server_port}/?lang=zh')
    page.set_default_timeout(6000)
    def capture(name, marker):
        page.get_by_text(marker,exact=False).filter(visible=True).first.wait_for()
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(1300)  # Finish Chart.js tween before exporting.
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=images/(name+'.png'))
    page.get_by_label('林澄的成绩').focus()
    capture('grades','下一处漏填')
    page.set_viewport_size(dict(width=390,height=844))
    capture('gradebook-mobile','下一处漏填')
    assert page.locator('.sheet').evaluate('el=>el.scrollWidth<=el.clientWidth')
    page.set_viewport_size(dict(width=1280,height=900))
    page.get_by_role('button',name='日程').click()
    capture('teacher','测量教室窗户')
    page.locator('#week button').first.click()
    assert page.locator('#teacher-due article').count() == 2
    page.locator('#week button').nth(3).click()
    assert page.locator('#teacher-due article').count() == 0
    page.get_by_label('后七天').click()
    assert page.locator('#teacher-due article').count() == 1
    page.get_by_text('全部日期').click()
    assert page.locator('#teacher-due article').count() == 6
    page.get_by_role('button',name='成绩簿').click()
    page.get_by_label('小禾的成绩').fill('97')
    page.locator('#publish').click()
    page.get_by_text('已在本标签页保存',exact=False).wait_for()
    page.get_by_role('link',name='家长端').click()
    page.get_by_text('小禾的学习周报').wait_for()
    assert page.locator('#plot b').last.inner_text() == '97'
    page.get_by_role('link',name='教师端').click()
    page.get_by_label('小禾的成绩').fill('92')
    page.locator('#publish').click()
    page.get_by_text('已在本标签页保存',exact=False).wait_for()
    page.get_by_role('link',name='家长端').click()
    capture('parent','三角形的三条中线')
    page.set_viewport_size(dict(width=390,height=844))
    capture('mobile','小禾的学习周报')
    page.set_viewport_size(dict(width=1280,height=900))
    page.goto(f'http://127.0.0.1:{server.server_port}/?lang=en#teacher')
    page.get_by_label('Grade for Xiaohe').focus()
    capture('grades-en','Next blank')
    def check_language():
        text = page.locator('body').inner_text().replace('中文','')
        assert not re.search('[一-龥]', text), [s for s in text.splitlines() if re.search('[一-龥]',s)]
    check_language()
    for label in ['Agenda','Homework','Attendance','Assessments','Gradebook']:
        page.get_by_role('button',name=label,exact=True).first.click()
        page.wait_for_timeout(300)
        check_language()
    page.get_by_label('Grade for Xiaohe').fill('96')
    page.locator('#publish').click()
    page.get_by_text('Saved in this tab',exact=False).wait_for()
    page.get_by_role('link',name='Parent').click()
    capture('parent-en','weekly report')
    assert page.locator('#plot b').last.inner_text() == '96'
    check_language()
    page.set_viewport_size(dict(width=390,height=844))
    capture('mobile-en','weekly report')
    page.locator('.language').click()
    page.get_by_text('小禾的学习周报').wait_for()
    assert page.locator('#plot b').last.inner_text() == '96'
    page.goto(f'http://127.0.0.1:{server.server_port}/en.html')
    page.get_by_role('button',name='New assessment').click()
    page.locator('#exam-title').fill('Quiz A')
    page.locator('#exam-max').fill('50')
    page.locator('#exam-form button[type=submit]').click()
    page.locator('#mark-0').fill('44')
    page.locator('#mark-1').fill('0')
    page.locator('#publish').click()
    page.get_by_text('Saved in this tab',exact=False).wait_for()
    page.get_by_role('link',name='Parent').click()
    page.locator('#plot b').first.wait_for()
    assert page.locator('#plot b').last.inner_text() == '88'
    assert page.locator('.result-numbers small').last.inner_text() == 'Average 44'
    page.locator('.language').click()
    page.get_by_text('小禾的学习周报').wait_for()
    assert page.locator('#plot b').last.inner_text() == '88'
    assert not errors,errors
    browser.close()
server.shutdown()
frames=[Image.open(images/(name+'.png')).resize((896,630),Image.Resampling.LANCZOS)
        for name in ['teacher','grades','parent']]
frames[0].save(images/'tour.gif',save_all=True,append_images=frames[1:],duration=3000,loop=0)
