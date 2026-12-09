"""Poster scanning is gone in web and APK; the tabulator's score-QR scan is in both."""
import http.server, threading, functools, os
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(__file__), '..', 'www')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8767), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for native in (True, False):
        p = b.new_page()
        if native:
            p.add_init_script("window.Capacitor = { isNativePlatform: () => true, Plugins: {} };")
        p.goto('http://127.0.0.1:8767/')
        p.click('button[data-role=evaluator]'); p.click('button[data-track="1"]'); p.fill('#ename', 'X'); p.click('[data-act=start]')
        n_eval = p.locator('[data-act=scan-entry]').count()
        p.click('[data-go=menu]')
        assert 'QR sticker' not in p.content()
        p.click('[data-act=switch]'); p.click('button[data-role=tabulator]'); p.click('[data-act=start]')
        p.click('[data-go=menu]'); assert p.locator('[data-go=stickers]').count() == 0; p.click('.bar .back')
        n_tab = p.locator('[data-act=scan-sheet]').count()
        assert p.locator('[data-act=import-files]').count() == 1
        assert (n_eval, n_tab) == (0, 1), (native, n_eval, n_tab)
        p.close()
    b.close()
srv.shutdown()
print('SCAN-SCOPE E2E PASS')
