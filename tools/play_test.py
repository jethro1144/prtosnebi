# Plays in a headless Chromium with mouse events, takes pictures of the fight and measures the frame time with 16 planes. Usage: play_test.py look|speed
import pathlib, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; part = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'])
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}); errs = []; pg.set_default_timeout(40000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); pg.wait_for_function('window.__fr && window.__fr.state === "menu"'); pg.add_script_tag(path=str(here / 'pilot.js'))
    shot = lambda name: (pg.evaluate("() => __fr.frame(performance.now(), false)"), pg.screenshot(path=str(here / 'shots' / name), type='jpeg', quality=86), print(name, pg.evaluate("() => { const m = __fr.sim.me; return { lock: m.lock && m.lock.name, aimed: m.aimed, firing: m.firing, target: __fr.hud.cur && [__fr.hud.cur.name, Math.round(__fr.hud.cur.p.distanceTo(m.p))] } }")))
    if part == 'look':
        pg.evaluate("() => { window.requestAnimationFrame = () => 0; Object.assign(__fr.opt, { level: 'normal', mode: 'ffa', bots: 4 }); __fr.play(); T.play(60, 10, () => { const m = __fr.sim.me, q = __fr.hud.cur; return q && __fr.sim.t > 6 && !m.lock && q.p.distanceTo(m.p) < 650 && q.v.clone().normalize().dot(m.v.clone().normalize()) < .5; }); }"); shot('v1.jpg')
        pg.evaluate("() => T.play(40, 10, () => { const m = __fr.sim.me; return m.lock && m.aimed && m.firing && m.lock.p.distanceTo(m.p) < 480; })"); shot('v2.jpg')
        pg.evaluate("() => { Object.assign(__fr.opt, { mode: 'teams', bots: 8 }); __fr.play(); T.play(40, 10, () => { const m = __fr.sim.me; return __fr.sim.t > 12 && m.firing && m.lock; }); }"); shot('v3.jpg')
    else:
        print('16 planes, real time', pg.evaluate("""async () => { __fr.match; const S = __fr.sim.constructor; Object.assign(__fr.opt, { mode: 'teams', bots: 15, level: 'normal' }); __fr.play(); __fr.auto(); await new Promise((r) => setTimeout(r, 4000)); const f = []; let l = performance.now(); await new Promise((r) => { let n = 0; const s = (t) => { f.push(t - l); l = t; ++n < 900 ? requestAnimationFrame(s) : r(); }; requestAnimationFrame(s); }); f.splice(0, 5); f.sort((a, b) => a - b); return { planes: __fr.sim.planes.length, middle: +f[f.length >> 1].toFixed(1), p95: +f[f.length * .95 | 0].toFixed(1), p99: +f[f.length * .99 | 0].toFixed(1), worst: +f.at(-1).toFixed(1), scale: __fr.scale, kills: __fr.sim.planes.reduce((a, p) => a + p.kills, 0) }; }"""))
        print('one frame without waiting for the screen, ms', pg.evaluate("T.cost(120)"))
    print('errors', errs); b.close()
