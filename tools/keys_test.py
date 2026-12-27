# Ctrl is the brake and W lowers the nose, and Ctrl + W closes a tab: does the fight open in full screen, do the keys reach the game there, does the page ask before it closes without it?
import pathlib
from playwright.sync_api import sync_playwright
url = (pathlib.Path(__file__).parent.parent / 'dist' / 'index.html').resolve().as_uri(); bad = []
def check(what, got, want):
    ok = got == want; print('ok ' if ok else 'BAD', what, got if ok else f'{got} instead of {want}'); ok or bad.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chromium', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'])
    for full in (True, False):
        c = b.new_context(viewport={'width': 1280, 'height': 720}); c.add_init_script("if (navigator.keyboard) { const f = navigator.keyboard.lock.bind(navigator.keyboard); window.locks = []; navigator.keyboard.lock = (k) => f(k).then(() => { locks.push(k); }); }" + ('' if full else "localStorage.prtosnebi ??= JSON.stringify({ full: false });")); pg = c.new_page(); errs = []; asked = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('dialog', lambda d: (asked.append(d.type), d.dismiss()))
        Q = pg.evaluate; S = "[__fr.state, __fr.shown, !!document.fullscreenElement, !!document.pointerLockElement]"; print('full screen', full); pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=40000)
        pg.locator('#go').click(); pg.wait_for_timeout(900); check('the fight', Q(S), ['play', '', full, True])
        if full: check('the browser gives the game W, S and Esc', Q("['KeyW', 'KeyS', 'Escape'].every((k) => locks.at(-1).includes(k)) && !locks.at(-1).includes('Tab')"), True)
        Q("() => { window.seen = []; addEventListener('keydown', (e) => seen.push([e.code, e.ctrlKey, e.defaultPrevented])); }"); pg.keyboard.down('Control'); pg.keyboard.down('w'); pg.wait_for_timeout(300); check('Ctrl + W: brake and nose down', Q("[__fr.sim.me.ctl.brake, __fr.sim.me.ctl.push, __fr.sim.me.ctl.pull]"), [True, True, False]); pg.keyboard.up('w'); pg.keyboard.down('s'); pg.wait_for_timeout(200); check('Ctrl + S: brake and nose up', Q("[__fr.sim.me.ctl.brake, __fr.sim.me.ctl.push, __fr.sim.me.ctl.pull]"), [True, False, True]); pg.keyboard.up('s')
        for k in 'fdqec': pg.keyboard.press(k)
        check('the browser does nothing of its own', Q("seen.length > 6 && seen.every((x) => x[2])"), True); pg.keyboard.press('Escape'); pg.wait_for_timeout(250); full or Q('document.exitPointerLock()'); pg.wait_for_timeout(150); check('Esc: pause' + (', still full screen' if full else ''), Q(S), ['pause', 'pause', full, False]); n = Q('seen.length'); pg.keyboard.press('s'); check('Ctrl + S held into the pause saves no page', Q(f"seen[{n}]"), ['KeyS', True, True]); pg.keyboard.up('Control')
        pg.wait_for_timeout(1400); pg.get_by_role('button', name='გაგრძელება').click(); pg.wait_for_timeout(700); check('on again', Q(S), ['play', '', full, True]); pg.close(run_before_unload=True); pg.wait_for_timeout(700); check('closing in a fight asks first', [asked, pg.is_closed()], [['beforeunload'], False])
        Q("__fr.menu()"); pg.wait_for_timeout(300); check('the menu', Q('[__fr.state, !!document.fullscreenElement]'), ['menu', full]); pg.keyboard.press('Escape'); pg.wait_for_timeout(400); check('Esc in the menu leaves full screen', Q('!!document.fullscreenElement'), False); pg.wait_for_timeout(2700); asked.clear(); pg.close(run_before_unload=True); pg.is_closed() or pg.wait_for_event('close', timeout=3000); check('closing in the menu does not ask', [asked, pg.is_closed()], [[], True]); check('errors', errs, []); c.close()
    b.close()
print('all right' if not bad else bad); raise SystemExit(len(bad))
