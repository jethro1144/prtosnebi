# Several missiles and several flares in a row with the real keys: quick presses, then a held key. Photographs the screen.
import pathlib
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1920, 'height': 1080}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); pg.evaluate("localStorage.prtosnebi = JSON.stringify({ xp: 5000, kind: 'paskunji' })"); pg.goto('about:blank'); pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); enter(pg)
    pg.get_by_role('button', name='აფრინდი').click(); pg.wait_for_timeout(1200); pg.mouse.move(960, 540)
    pg.evaluate("() => { const s = __fr.sim, me = s.me, q = s.planes[1]; for (const p of s.planes) { p.shield = 0; if (p !== me) p.ai.mt = 1e9; } window.log = { m: [], f: [] }; const on = s.emit; s.emit = function (t, o) { if (t === 'launch' && o.m.by === me) log.m.push(+s.t.toFixed(2)); if (t === 'flare' && o.p === me) log.f.push(+s.t.toFixed(2)); return on.call(this, t, o); }; q.mine = false; window.hold = setInterval(() => { me.p.y = Math.max(me.p.y, 1500); q.dead = q.gone = false; q.hp.hull = 999; q.p.copy(__fr.cam.position).addScaledVector(__fr.aim, 900); q.v.copy(me.v); }, 4); }"); pg.wait_for_timeout(1900)
    print('caught', pg.evaluate("[__fr.sim.me.lk, __fr.sim.me.mis, __fr.sim.me.fla]")); [pg.keyboard.press('Space', delay=60) or pg.wait_for_timeout(70) for _ in range(3)]; pg.wait_for_timeout(450); pg.screenshot(path=str(here / 'shots' / 'salvo.jpg'), type='jpeg', quality=88); pg.wait_for_timeout(400); print('three quick presses of Space', pg.evaluate("[log.m, __fr.sim.me.mis]"))
    pg.evaluate("log.m.length = 0"); pg.keyboard.down('Space'); pg.wait_for_timeout(1300); pg.keyboard.up('Space'); print('Space held 1.3 s', pg.evaluate("[log.m, __fr.sim.me.mis]"))
    [pg.keyboard.press('f', delay=50) or pg.wait_for_timeout(60) for _ in range(3)]; pg.wait_for_timeout(500); print('three quick presses of F', pg.evaluate("[log.f, __fr.sim.me.fla]")); pg.evaluate("log.f.length = 0"); pg.keyboard.down('f'); pg.wait_for_timeout(900); pg.keyboard.up('f'); print('F held 0.9 s', pg.evaluate("[log.f, __fr.sim.me.fla]")); print('errors', errs); b.close()
