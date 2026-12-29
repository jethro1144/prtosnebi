# Alone in the sky, because near an enemy the aim help moves the cross a little by itself. Free look (C) and the far view (V) with a real keyboard and mouse: the plane keeps its course, the eye goes round and comes back; pictures. free_test.py [url]
import pathlib, sys
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; (here / 'shots').mkdir(exist_ok=True); url = sys.argv[1] if len(sys.argv) > 1 else (here.parent / 'dist' / 'index.html').resolve().as_uri(); bad = []
def ok(name, v): print(('ok  ' if v else 'BAD ') + name); bad.append(name) if not v else None
NOW = """() => { const f = __fr, m = f.sim.me, V = m.p.constructor, d = (v) => [v.x, v.y, v.z], c = new V(0, 0, -1).applyQuaternion(f.cam.quaternion), n = new V(0, 0, -1).applyQuaternion(m.q), g = 180 / Math.PI;
 return { view: f.opt.view, far: f.cam.position.distanceTo(f.S.pos.get(m)), off: c.angleTo(f.aim) * g, nose: n.angleTo(f.aim) * g, ctl: m.ctl.aim.angleTo(f.aim) * g, aim: d(f.aim), dead: m.dead, k: f.free.k, on: f.free.on, up: new V(0, 1, 0).applyQuaternion(f.cam.quaternion).y } }"""
deg = lambda a, b: __import__('math').degrees(__import__('math').acos(max(-1, min(1, sum(x * y for x, y in zip(a, b))))))
with sync_playwright() as p:
    b = p.chromium.launch(channel='chromium', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); er = []
    pg = b.new_page(viewport={'width': 1366, 'height': 768}); pg.set_default_timeout(30000); pg.on('pageerror', lambda e: er.append(str(e))); pg.on('console', lambda m: er.append(m.text) if m.type == 'error' else None); pg.goto(url); enter(pg)
    pg.evaluate("() => { const f = __fr; f.nolock = true; Object.assign(f.opt, { full: false, bots: 0, view: 'back' }); f.play(); }"); pg.mouse.move(683, 384); pg.wait_for_timeout(1800); pg.evaluate("__fr.sim.me.shield = 99")
    x = [683]; shot = lambda n: pg.screenshot(path=str(here / 'shots' / f'free-{n}.jpg'), type='jpeg', quality=86)
    def swing(px):
        # the mouse goes there and back to the middle of the window without the game seeing the way back
        for _ in range(abs(px) // 100): x[0] += 100 if px > 0 else -100; pg.evaluate("(d) => dispatchEvent(new MouseEvent('mousemove', { movementX: d, movementY: 0 }))", 100 if px > 0 else -100); pg.wait_for_timeout(16)
    a = pg.evaluate(NOW); ok(f"start: behind the plane, {a['far']:.0f} m", a['view'] == 'back' and 17 < a['far'] < 30 and a['off'] < 1.5); shot('near')
    pg.mouse.move(733, 384); pg.wait_for_timeout(250); q = pg.evaluate(NOW); ok(f"a real mouse still steers: {deg(a['aim'], q['aim']):.1f} degrees", deg(a['aim'], q['aim']) > 1); pg.wait_for_timeout(1500); a = pg.evaluate(NOW)
    pg.keyboard.down('c'); pg.wait_for_timeout(400); q = pg.evaluate(NOW); ok(f"C alone: nothing jumps ({q['off']:.2f})", q['on'] and q['off'] < 1.5)
    pg.mouse.move(833, 384); pg.wait_for_timeout(300); q = pg.evaluate(NOW); ok(f"C and a real mouse: the eye turns {q['off']:.0f} degrees", q['off'] > 5)
    for name, px in (('side', 500), ('tail', 700)):
        swing(px); pg.wait_for_timeout(350); q = pg.evaluate(NOW); ok(f"{name}: the eye {q['off']:.0f} degrees from the cross, the cross moved {deg(a['aim'], q['aim']):.2f}, the plane still goes there ({q['nose']:.1f}, {q['ctl']:.1f}), horizon {q['up']:.2f}", q['off'] > (60 if name == 'side' else 140) and deg(a['aim'], q['aim']) < 3 and q['nose'] < 6 and q['ctl'] < 4 and q['up'] > .8); shot(name)
    pg.keyboard.up('c'); pg.wait_for_timeout(700); q = pg.evaluate(NOW); ok(f"C let go: the eye is back ({q['off']:.2f})", q['off'] < 1.5 and not q['on'] and q['k'] == 0 and deg(a['aim'], q['aim']) < 5)
    pg.keyboard.press('v'); pg.wait_for_timeout(1300); f = pg.evaluate(NOW); ok(f"V: farther, {f['far']:.0f} m", f['view'] == 'far' and f['far'] > 1.8 * a['far'] and f['off'] < 1.5); shot('far'); ok('the far view aims too', f['ctl'] < 4)
    pg.keyboard.down('c'); swing(600); pg.wait_for_timeout(300); shot('far-side'); q = pg.evaluate(NOW); ok(f"far and free: {q['off']:.0f} degrees", q['off'] > 60); pg.keyboard.up('c'); pg.wait_for_timeout(600)
    pg.keyboard.press('v'); pg.wait_for_timeout(500); q = pg.evaluate(NOW); ok(f"V again: the cockpit, {q['far']:.1f} m", q['view'] == 'axe' and q['far'] < 6); a = q
    pg.keyboard.down('c'); swing(400); pg.wait_for_timeout(350); q = pg.evaluate(NOW); shot('axe-side'); ok(f"free look in the cockpit: {q['off']:.0f} degrees, the cross moved {deg(a['aim'], q['aim']):.2f}", q['off'] > 45 and deg(a['aim'], q['aim']) < 3)
    swing(800); pg.wait_for_timeout(350); shot('axe-tail'); pg.keyboard.press('v'); pg.wait_for_timeout(500); q = pg.evaluate(NOW); ok(f"V while looking round: near again, {q['far']:.0f} m", q['view'] == 'back' and q['far'] > 15 and q['off'] > 100); pg.keyboard.up('c'); pg.wait_for_timeout(700); ok('back again', pg.evaluate(NOW)['off'] < 1.5)
    pg.keyboard.down('c'); swing(500); pg.evaluate("() => { const m = __fr.sim.me; m.shield = 0; __fr.sim.kill(m, null, 'ground'); }"); pg.wait_for_timeout(400); q = pg.evaluate(NOW); ok('a lost plane is shown as always', q['dead'] and not q['on']); pg.keyboard.up('c'); pg.wait_for_function('!__fr.sim.me.dead'); pg.wait_for_timeout(500); q = pg.evaluate(NOW); ok(f"the new plane: from behind ({q['off']:.2f})", q['off'] < 1.5)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(250); pg.click('#popts'); pg.wait_for_timeout(250); t = pg.inner_text('#opts'); ok('the settings name both keys', 'Free look' in t and 'ხედის შეცვლა' in t and 'ახლოდან' in t); shot('opts')
    ok(f'no errors {er[:2]}', not er); b.close()
print('all right' if not bad else f'NOT RIGHT {bad}'); raise SystemExit(len(bad))
