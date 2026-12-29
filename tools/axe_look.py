# Axe's View Mode: pictures from the cockpit. axe_look.py high|light kind,kind,... [w h]
import pathlib, sys
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; G = sys.argv[1]; K = sys.argv[2].split(','); W, H = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1366, 768)
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'])
    for k in K:
        pg = b.new_page(viewport={'width': W, 'height': H}); pg.set_default_timeout(30000); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.on('console', lambda m: er.append(m.text) if m.type == 'error' else None); pg.add_init_script("localStorage.setItem('prtosnebi', JSON.stringify({ name: 'ლაშა', xp: 60000, kind: '%s', full: false, gfx: '%s', view: 'axe', mode: 'ffa', bots: 5 }))" % (k, G)); pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); enter(pg); pg.add_script_tag(path=str(here / 'pilot.js')); pg.evaluate("() => { const f = __fr; f.nolock = true; f.play(); window.requestAnimationFrame = () => 0; f.run(1.2); }")
        shot = lambda n: (pg.evaluate("() => __fr.frame(performance.now(), true)"), pg.screenshot(path=str(here / 'shots' / f'axe-{G}-{k}-{n}.jpg'), type='jpeg', quality=86)); shot('front')
        TURN = "([yaw, pit]) => { const f = __fr, m = f.sim.me, V = m.p.constructor, q = f.crafts.get(m).o.quaternion, a = new V(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)).applyQuaternion(q); f.sim.step = () => {}; const c = f.sim.me.auto; f.aim.copy(a); for (let i = 0; i < 40; i++) { f.aim.copy(a); f.frame(performance.now(), true); } delete f.sim.step; }"
        for n, y, pi in [('down', 0, -.45), ('left', -1.35, -.15), ('up', .3, .9)]: pg.evaluate(TURN, [y, pi]); pg.screenshot(path=str(here / 'shots' / f'axe-{G}-{k}-{n}.jpg'), type='jpeg', quality=86)
        print(k, pg.evaluate("[__fr.state, __fr.gfx, __fr.opt.view, __fr.cock.o.visible, __fr.cock.body.geometry.attributes.position.count / 3]"), er[:2]); pg.close()
    b.close()
