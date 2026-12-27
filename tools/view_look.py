# Pictures of the valley from chosen places, with enemies around the mountain: home screen, far, round the mountain, the gate, low over the lake. Usage: view_look.py [width height]
import json, pathlib, sys
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).resolve().parent; W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1600, 900); url = (here.parent / 'dist' / 'index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': W, 'height': H}); errs = []; pg.set_default_timeout(20000); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(url); pg.evaluate("localStorage.prtosnebi = JSON.stringify({ xp: 9000, name: 'დათო', mode: 'teams', bots: 7, kind: 'elva' })"); pg.goto('about:blank'); pg.goto(url); enter(pg); pg.wait_for_timeout(700)
    for i, t in enumerate([0, 40, 80, 120]): pg.evaluate("(t) => { __fr.S.hz = t; }", t); pg.wait_for_timeout(500); pg.screenshot(path=str(here / 'shots' / f'v-home{i}.jpg'), type='jpeg', quality=82)
    pg.locator('#go').click(); pg.wait_for_timeout(2500)
    V = {'far': [-2700, 700, 1700, 150, 650, 200], 'round': [-900, 620, 1450, 700, 600, 1500], 'gate': [1450, 700, -700, 780, 720, 560], 'high': [-1700, 1500, -1900, 300, 700, 250], 'low': [2300, 150, 900, 300, 330, 300], 'behind': [-1500, 640, 700, 300, 640, 0]}
    pg.evaluate("""() => { const F = __fr, s = F.sim, me = s.me; s.step = () => {}; s.tick = () => {}; window.go = ([x, y, z, X, Y, Z], hide) => { me.p.set(x, y, z); const f = me.p.clone().set(X - x, Y - y, Z - z).normalize(); me.v.copy(f).multiplyScalar(200); me.q.setFromAxisAngle(me.p.clone().set(0, 1, 0), Math.atan2(-f.x, -f.z)); me.p0.copy(me.p); me.q0.copy(me.q); F.S.pos.set(me, me.p.clone()); me.ctl.aim.copy(f); s.planes.filter((q) => q !== me).forEach((q, i) => { q.p.copy(me.p).addScaledVector(f, hide ? 900 + i * 300 : 500 + i * 160); q.p.x += (i % 3 - 1) * 260; q.p.y += (i % 4) * 60; q.p.y = Math.max(q.p.y, s.world.ground(q.p.x, q.p.z) + 60); q.p0.copy(q.p); q.dead = false; q.cloud = false; F.S.pos.set(q, q.p.clone()); }); F.aim?.copy(f); me.shield = 0; me.hidT = 0; s.around(me, .01); s.emit('spawn', { p: me }); }; }""")
    for n, v in V.items():
        pg.evaluate("([v, h]) => { for (let i = 0; i < 3; i++) go(v, h); }", [v, n == 'behind']); pg.wait_for_timeout(500); pg.evaluate("([v, h]) => go(v, h)", [v, n == 'behind']); pg.wait_for_timeout(350); pg.screenshot(path=str(here / 'shots' / f'v-{n}.jpg'), type='jpeg', quality=85); print(n, 'warn', pg.evaluate("__fr.sim.me.warn"), 'hidden', pg.evaluate("__fr.sim.me.hid.size"))
    print('errors', errs[:3]); b.close()
