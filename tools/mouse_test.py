# Real mouse/keyboard test in a separate headless Chromium: file from disk, pointer lock, steering, firing, pause, resume.
import pathlib, sys
from playwright.sync_api import sync_playwright
page_url = (pathlib.Path(__file__).parent.parent / 'dist' / 'index.html').resolve().as_uri()
Q = "() => { const g = window.__fr, m = g.sim.me; return { state: g.state, lock: !!document.pointerLockElement, aim: m && [g.aim.x, g.aim.y, g.aim.z].map(v => +v.toFixed(3)), shots: m && m.shots, thr: m && +m.ctl.thr.toFixed(2), t: +g.sim.t.toFixed(1), fps: g.hud.fps, scale: g.scale, boost: m && +m.boost.toFixed(2), dry: m && m.dry, boosting: m && m.boosting, snd: !!(g.snd.m && g.snd.m.hit.length) } }"
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(page_url); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=60000)
    print('gpu', pg.evaluate("() => { const g = __fr.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x && g.getParameter(x.UNMASKED_RENDERER_WEBGL) }"), 'load ms', pg.evaluate('Math.round(__fr.load)'))
    pg.get_by_role('button', name='აფრინდი').click(); pg.wait_for_timeout(1500); print('start ', pg.evaluate(Q))
    pg.mouse.move(640, 360); pg.mouse.move(900, 360, steps=12); pg.wait_for_timeout(300); print('right ', pg.evaluate(Q))
    pg.mouse.move(900, 200, steps=12); pg.wait_for_timeout(300); print('up    ', pg.evaluate(Q))
    pg.mouse.down(); pg.wait_for_timeout(600); pg.mouse.up(); print('fire  ', pg.evaluate(Q))
    KMH = "Math.round(__fr.sim.me.speed * 3.6)"; a = pg.evaluate(KMH); pg.keyboard.down('Control'); pg.wait_for_timeout(1500); c = pg.evaluate("[__fr.sim.me.ctl.brake, +__fr.sim.me.ctl.thr.toFixed(2)]"); d = pg.evaluate(KMH); pg.keyboard.up('Control'); pg.wait_for_timeout(700); print('Ctrl held 1.5 s: km/h', a, '->', d, 'brake, throttle', c, 'let go', pg.evaluate("[__fr.sim.me.ctl.brake, +__fr.sim.me.ctl.thr.toFixed(2)]")); assert d < a * .85 and c == [True, 0]
    NOSE = "() => { const m = __fr.sim.me, V = m.p.constructor, f = new V(0, 0, -1).applyQuaternion(m.q); return { nose: +(Math.asin(f.y) * 57.3).toFixed(1), aim: +(Math.asin(__fr.aim.y) * 57.3).toFixed(1), apart: +(f.angleTo(__fr.aim) * 57.3).toFixed(1), rate: +(m.w.x * 57.3).toFixed(0) }; }"
    pg.evaluate("() => { const F = __fr, m = F.sim.me; m.p.set(-3000, 900, 2600); m.p0.copy(m.p); m.q.identity(); m.v.set(0, 0, -230); m.w.set(0, 0, 0); m.shield = 99; F.aim.set(0, 0, -1); m.ctl.aim.set(0, 0, -1); }"); pg.wait_for_timeout(250); x = pg.evaluate(NOSE)
    for key, d in (('s', 1), ('w', -1)):
        pg.keyboard.down(key); pg.wait_for_timeout(700); y = pg.evaluate(NOSE); pg.keyboard.up(key); pg.wait_for_timeout(900); z = pg.evaluate(NOSE); print(key.upper(), 'before', x, 'held 0.7 s', y, 'let go 0.9 s ago', z); assert (y['nose'] - x['nose']) * d > 15 and abs(z['nose'] - y['nose']) < 6; x = z
    ROLL = "() => { const m = __fr.sim.me, V = m.p.constructor, r = new V(1, 0, 0).applyQuaternion(m.q), u = new V(0, 1, 0).applyQuaternion(m.q); return Math.atan2(-r.y, u.y) * 57.3 }"
    for key in ('q', 'e'):
        x = pg.evaluate(ROLL); pg.keyboard.down(key); pg.wait_for_timeout(450); w = pg.evaluate('-__fr.sim.me.w.z'); pg.keyboard.up(key); print(key, 'turns', round(w * 57.3), 'degrees a second'); pg.wait_for_timeout(1200)
    pg.keyboard.down('Shift'); pg.wait_for_timeout(5900); a = pg.evaluate(Q); pg.wait_for_timeout(2000); b2 = pg.evaluate(Q); pg.keyboard.up('Shift'); print('Shift held 5.9 s', {k: a[k] for k in ('boost', 'dry', 'boosting')}, 'held 7.9 s', {k: b2[k] for k in ('boost', 'dry', 'boosting')})
    pg.keyboard.press('Space'); pg.wait_for_timeout(80); print('Space without a target:', pg.evaluate("[__fr.sim.mis.length, __fr.hud.msg && __fr.hud.msg.s]"))
    pg.evaluate("() => { const s = __fr.sim, me = s.me, q = s.planes[1]; for (const p of s.planes) p.shield = 0; q.dead = q.gone = false; q.mine = false; window.hold = setInterval(() => { q.p.copy(__fr.cam.position).addScaledVector(__fr.aim, 800); q.v.copy(me.v); }, 4); }"); pg.wait_for_timeout(1700); print('caught', pg.evaluate("[+__fr.sim.me.lk.toFixed(2), __fr.sim.me.mis]"))
    pg.keyboard.press('Space'); pg.wait_for_timeout(120); print('Space', pg.evaluate("[__fr.sim.mis.filter((m) => m.by === __fr.sim.me).length, __fr.sim.me.mis]")); pg.keyboard.press('f'); pg.wait_for_timeout(120); print('F', pg.evaluate("[__fr.sim.fla.filter((f) => f.by === __fr.sim.me).length, __fr.sim.me.fla]")); pg.evaluate("clearInterval(hold)")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); print('pause ', pg.evaluate(Q))
    pg.wait_for_timeout(600); pg.screenshot(path='tools/shots/pause.png'); pass
    pg.wait_for_timeout(900); pg.get_by_role('button', name='გაგრძელება').click(); pg.wait_for_timeout(700); print('resume', pg.evaluate(Q))
    print('errors', errs); b.close()
