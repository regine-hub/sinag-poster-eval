"""End-to-end check: 3 evaluators score Track 1 in the browser, tabulator imports and ranks.
Run: python3 tests/e2e.py  (serves www/ on :8765)"""
import http.server, threading, functools, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(__file__), '..', 'www')
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/sinag-shots'
os.makedirs(OUT, exist_ok=True)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
srv.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:8765/'

# ratings per evaluator for T1-PO-01, T1-PO-02 (content, innovation, design, clarity, presentation)
PLAN = {
    'Dr. Ana Reyes':  {'T1-PO-01': [5, 4, 4, 4, 5], 'T1-PO-02': [5, 3, 4, 4, 4]},
    'Engr. Ben Cruz': {'T1-PO-01': [4, 4, 4, 4, 5], 'T1-PO-02': [5, 3, 4, 4, 4]},
    'Prof. Cora Lim': {'T1-PO-01': [4, 4, 4, 4, 4], 'T1-PO-02': [5, 3, 4, 4, 4]},
}
errors = []

def evaluator(b, name):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    p.goto(URL)
    p.click('button[data-role=evaluator]')
    p.click('button[data-track="1"]')
    p.fill('#ename', name)
    p.click('[data-act=start]')
    if name == 'Dr. Ana Reyes':
        p.screenshot(path=f'{OUT}/02-evaluator-home.png')
    for code, ratings in PLAN[name].items():
        # open via "scan" with typed code (camera unavailable headless)
        p.click('[data-act=scan-entry]')
        p.fill('.scan input', 'SINAG26:' + code + '|Title of ' + code)
        p.click('.scan .btn.gold >> text=Go')
        p.wait_for_selector('#coi')
        assert p.locator('.rates button').first.is_disabled(), 'ratings must be locked until COI confirmed'
        p.check('#coi')
        for cid, v in zip(['content', 'innovation', 'design', 'clarity', 'presentation'], ratings):
            p.click(f'button[data-rate={cid}][data-v="{v}"]')
        if name == 'Dr. Ana Reyes' and code == 'T1-PO-01':
            p.fill('#comment', 'Clear architecture diagram.')
            p.screenshot(path=f'{OUT}/03-score-form.png', full_page=True)
        if name == 'Prof. Cora Lim' and code == 'T1-PO-02':
            # declaring a conflict after rating clears ratings; then re-confirm and re-rate
            p.once('dialog', lambda d: d.accept())
            p.uncheck('#coi')
            assert p.locator('.rates button[aria-pressed=true]').count() == 0, 'ratings must clear on conflict'
            p.check('#coi')
            for cid, v in zip(['content', 'innovation', 'design', 'clarity', 'presentation'], ratings):
                p.click(f'button[data-rate={cid}][data-v="{v}"]')
        p.click('[data-act=save-next]')
        p.click('.bar .back')  # save-next opens the next unscored poster
    # reload: scores persist
    p.reload()
    chip = p.locator('[data-open="T1-PO-01"] .chip').inner_text()
    assert chip != 'Not scored', chip
    p.click('[data-go=export]')
    if name == 'Dr. Ana Reyes':
        p.screenshot(path=f'{OUT}/04-export.png', full_page=True)
    payload = p.evaluate("""async () => { const c = await import('./js/codec.js'); const s = JSON.parse(localStorage.getItem('sinag-pe-v1'));
        return c.encodeSheet({evaluator: s.evaluator, id: s.evaluatorId, track: s.track, scores: s.scores}, {compact: true}); }""")
    ctx.close()
    return payload

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    p = ctx.new_page(); p.goto(URL); p.screenshot(path=f'{OUT}/01-welcome.png'); ctx.close()
    payloads = [evaluator(b, n) for n in PLAN]

    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    p = ctx.new_page()
    p.on('pageerror', lambda e: errors.append(f'tab: {e}'))
    p.goto(URL)
    p.click('button[data-role=tabulator]')
    p.click('[data-act=start]')
    # wrong track rejected
    p.click('button[data-ttrack="2"]')
    p.click('[data-act=scan-sheet]'); p.fill('.scan input', payloads[0]); p.click('.scan .btn.gold >> text=Go')
    assert 'Track 1' in p.locator('#toast').inner_text(), p.locator('#toast').inner_text()
    p.click('button[data-ttrack="1"]')
    for i, pl in enumerate(payloads):
        p.click('[data-act=scan-sheet]'); p.fill('.scan input', pl); p.click('.scan .btn.gold >> text=Go')
        if i == 1:
            p.screenshot(path=f'{OUT}/05-tab-partial.png', full_page=True)
    # duplicate import replaces, even under a different name spelling (same phone id)
    import json
    dup = json.loads(payloads[0]); dup['e'] = 'Dr Ana  Reyes-Santos'
    p.click('[data-act=scan-sheet]'); p.fill('.scan input', json.dumps(dup)); p.click('.scan .btn.gold >> text=Go')
    p.click('[data-act=scan-sheet]'); p.fill('.scan input', payloads[0]); p.click('.scan .btn.gold >> text=Go')
    assert 'Evaluators · 3 of 3' in p.content()
    p.screenshot(path=f'{OUT}/06-tab-results.png', full_page=True)
    winner = p.locator('.winner h2').inner_text()
    final = p.locator('.winner .big').inner_text()
    # PO-01: totals 89, 84, 80 -> 84.33 ; PO-02: 81 x3 -> 81.00
    print('winner:', winner, final)
    assert 'T1-PO-01' in winner, winner
    assert final == '84.33', final
    assert 'provisional' in p.locator('.winner small').inner_text().lower()  # 9 other entries unscored
    ctx.close(); b.close()

srv.shutdown()
print('errors:', errors)
assert not errors
print('E2E PASS')
