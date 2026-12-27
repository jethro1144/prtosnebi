# Pictures of the homing missile in the real game: catching, launch, a missile that comes at me, flares. Usage: missile_look.py [part of the name]
import pathlib, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; want = sys.argv[1] if len(sys.argv) > 1 else ''
# planes stand where I put them: `put(q, ahead, side, up, heading)` in metres around me; the bot q flies straight
JS = """() => { window.requestAnimationFrame = () => 0; __fr.nolock = true; const V = __fr.sim.me?.p.constructor || __fr.sim.planes[0].p.constructor; window.M = {
 start(n = 2) { Object.assign(__fr.opt, { level: 'normal', mode: 'ffa', bots: n, age: 'new', kind: 'elva' }); __fr.play(); const s = __fr.sim, me = s.me; for (const p of s.planes) { p.shield = 0; p.human = true; p.ctl.thr = 1; } me.p.set(-600, 900, 2200); me.q.identity(); me.v.set(0, 0, -235); me.p0.copy(me.p); me.q0.copy(me.q); me.ctl.aim.set(0, 0, -1); __fr.aim.set(0, 0, -1); __fr.S.pos.get(me).copy(me.p); return s; },
 put(q, ahead, side, up, turn = 0) { const me = __fr.sim.me; q.p.set(me.p.x + side, me.p.y + up, me.p.z - ahead); q.q.setFromAxisAngle(new V(0, 1, 0), turn); q.v.set(0, 0, -235).applyQuaternion(q.q); q.p0.copy(q.p); q.q0.copy(q.q); q.ctl.aim.set(0, 0, -1).applyQuaternion(q.q); __fr.S.pos.get(q).copy(q.p); },
 run(sec, until) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { __fr.run(1 / 60); if (until && until()) return i / 60; } return sec; } }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1600, 'height': 900}); errs = []; pg.set_default_timeout(40000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
    pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); pg.wait_for_function('window.__fr && window.__fr.state === "menu"'); pg.evaluate(JS)
    def shot(name, *js):
        if want and want not in name: return
        for j in js: print(name, pg.evaluate(j))
        pg.screenshot(path=str(here / 'shots' / f'm-{name}.jpg'), type='jpeg', quality=88)
    shot('catch', "() => { const s = M.start(); M.put(s.planes[1], 700, 20, 15, .4); M.put(s.planes[2], 2600, -700, 100); M.run(.75); return [s.me.sk?.name, s.me.lk] }")
    shot('locked', "() => { const s = M.start(); M.put(s.planes[1], 700, 0, 10, 0); M.put(s.planes[2], 2600, -700, 100); M.run(1.6); return [s.me.sk?.name, s.me.lk] }")
    shot('launch', "() => { const s = M.start(); M.put(s.planes[1], 1000, 60, 60, .8); M.put(s.planes[2], 2600, -700, 100); M.run(1.4); s.me.ctl.mis = true; M.run(.45); return [s.mis.length, s.me.mis] }")
    shot('trail', "() => { M.run(1.3); return [__fr.sim.mis.length, __fr.sim.me.mis] }")
    shot('coming', "() => { const s = M.start(), q = s.planes[1]; M.put(q, 1500, 350, 90, 2.9); M.put(s.planes[2], 2600, -700, 100); M.run(.1); __fr.launch(s, q, s.me); M.run(1); return [s.mis.length, __fr.hud.threat && __fr.hud.threat.t, __fr.hud.threat && __fr.hud.threat.r] }")
    shot('behind', "() => { const s = M.start(), q = s.planes[1]; M.put(q, -900, 260, 60, 0); M.put(s.planes[2], 2600, -700, 100); M.run(.1); __fr.launch(s, q, s.me); M.run(2.4); return [s.mis.length, __fr.hud.threat && __fr.hud.threat.t] }")
    shot('flares', "() => { const s = __fr.sim; s.me.ctl.flare = true; M.run(.3); return [s.fla.length, s.me.fla] }")
    shot('hit', "() => { const s = M.start(), q = s.planes[1]; M.put(q, 330, 40, 12, .15); M.put(s.planes[2], 2600, -700, 100); M.run(.1); const m = __fr.launch(s, s.me, q); M.run(5, () => m.gone); M.run(.1); return [q.health, q.dead, m.near] }")
    print('errors', errs); b.close()
