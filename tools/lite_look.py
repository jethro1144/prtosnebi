# The same places in two pictures of the game, side by side: tools/shots/lite-<place>.jpg. Usage: lite_look.py [left] [right] [places...]
import base64, pathlib, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
A = sys.argv[1:]; L, R = (A + ['high', 'light'])[:2] if len(A) >= 2 else ('high', 'light'); ONLY = A[2:]; here = pathlib.Path(__file__).parent; url = (here.parent / 'dist' / 'index.html').resolve().as_uri(); W, H = 1600, 900
# x, y, z of the eye, then where it looks; plane: x, y, z in front of it
PLACES = {'valley': [-1900, 520, 2300, 230, 700, 200], 'lake': [-1500, 40, -900, 230, 500, 200], 'low': [3300, 420, 2600, 4200, 380, 3500], 'sun': [900, 600, -1500, -2600, 1100, 1600], 'far': [230, 2100, 6500, 230, 900, 0], 'cloud': [1500, 760, 1800, 200, 700, 300], 'edge': [6800, 900, 0, 11000, 500, 1500]}
SEE = """([x, y, z, a, b, c]) => { const f = __fr, V = f.cam.position.constructor; f.cam.position.set(x, Math.max(y, (f.land().w.ground(x, z)) + 25), z); f.cam.up.set(0, 1, 0); f.cam.fov = 68; f.cam.lookAt(new V(a, b, c)); f.cam.updateProjectionMatrix(); f.cam.updateMatrixWorld(); f.land().update(f.cam, f.gfx === 'light' ? .38 : 1, f.gfx === 'light' ? .5 : 1); const u = f.post.fin.uniforms; u.uShade.value = u.uMist.value = u.uGrey.value = u.uHurt.value = 0; f.post.render(f.scene0, f.cam); }"""
CRAFT = """([kind, look, gear, turn, d]) => { const f = __fr, p = f.sim.planes[0]; f.opt.kind = kind; f.opt.look = look; f.S.view = { kind, gear }; f.menu(); f.S.view.gear = gear; const q = f.sim.planes[0]; q.gear = gear; f.S.turn = turn; f.run(.05); }"""
def shots(g):
    out = {}
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); c = b.new_context(viewport={'width': W, 'height': H}); c.add_init_script("if (!localStorage.getItem('prtosnebi')) localStorage.setItem('prtosnebi', JSON.stringify({ gfx: '%s', full: false, xp: 999999 }))" % g); pg = c.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.on('console', lambda m: er.append(m.text) if m.type in ('error', 'warning') else None); pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.load', timeout=60000); pg.wait_for_timeout(3000)
        pg.add_style_tag(content='.screen,#top,#fleet,#shade,#hud{visibility:hidden!important}'); snap = lambda: base64.b64encode(pg.screenshot(type='jpeg', quality=92)).decode()
        pg.evaluate("() => { window.requestAnimationFrame = () => 0; const f = __fr, r = f.post.render; f.post.render = (s, c) => { f.scene0 = s; return r.call(f.post, s, c); }; f.run(.1); }"); pg.wait_for_timeout(100)
        for n, v in PLACES.items():
            if not ONLY or n in ONLY: pg.evaluate(SEE, v); out[n] = snap()
        for n, v in {'f16': ['elva', 0, [1, 0, 0, 0, 0, 20], 1.9], 'f14': ['f14', 5, [2, 1, 0, 0, 0, 20], 2.6], 'su27': ['su27', 2, [3, 4, 0, 0, 0, 20], .7], 'p51': ['merani', 3, [0, 0, 0, 0, 0, 20], 1.9], 'a10': ['a10', 6, [5, 6, 0, 0, 0, 20], 4.2]}.items():
            if not ONLY or n in ONLY: pg.evaluate(CRAFT, [*v, 0]); pg.wait_for_timeout(700); pg.evaluate('__fr.run(.05)'); out[n] = snap()
        print(g, 'errors', er[:4]); b.close()
    return out
with ThreadPoolExecutor(2) as ex: a, b = ex.map(shots, [L, R])
with sync_playwright() as p:
    b_ = p.chromium.launch(headless=True); pg = b_.new_page(viewport={'width': W, 'height': H // 2})
    for n in a: pg.set_content(f'<body style="margin:0;display:flex;gap:4px">' + ''.join(f'<img style="width:{W // 2 - 2}px" src="data:image/jpeg;base64,{x[n]}">' for x in (a, b))); pg.wait_for_timeout(80); pg.screenshot(path=str(here / 'shots' / f'lite-{n}.jpg'), type='jpeg', quality=88)
    b_.close()
print('saved', list(a))
