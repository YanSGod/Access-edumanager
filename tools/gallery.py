"""End-to-end demo smoke test and reproducible documentation screenshots."""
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
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.set_default_timeout(6000)
    def capture(name, marker):
        page.get_by_text(marker,exact=False).filter(visible=True).first.wait_for()
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(1300)  # Finish Chart.js tween before exporting.
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=images/(name+'.png'))
    page.get_by_text('进入教师工作台').click()
    capture('teacher','整理本周错题')
    page.get_by_text('成绩管理',exact=False).click()
    capture('grades','单元练习 3')
    page.get_by_text('切换身份').click()
    page.get_by_text('查看家长工作台').click()
    capture('parent','整理本周错题')
    page.set_viewport_size(dict(width=390,height=844))
    capture('mobile','小禾的学习概览')
    assert not errors,errors
    browser.close()
server.shutdown()
frames=[Image.open(images/(name+'.png')).resize((896,630),Image.Resampling.LANCZOS)
        for name in ['teacher','grades','parent']]
frames[0].save(images/'tour.gif',save_all=True,append_images=frames[1:],duration=3000,loop=0)
