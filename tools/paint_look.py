# All paints or all emblems on one jet in one picture: paint_look.py paint|emblem [plane] [colour]
import pathlib, sys, base64
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; what = sys.argv[1]; kind = sys.argv[2] if len(sys.argv) > 2 else 'elva'; look = int(sys.argv[3]) if len(sys.argv) > 3 else 0
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1200, 'height': 800}); errs = []; pg.set_default_timeout(50000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:900]) if m.type in ('error', 'warning') else None)
    pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); pg.wait_for_function('window.__fr && window.__fr.state === "menu"')
    pg.evaluate("""([what, kind, look]) => { window.requestAnimationFrame = () => 0; const f = __fr; f.opt.look = look; f.opt.age = kind === 'merani' ? 'old' : 'new'; f.menu(); const n = what === 'paint' ? 8 : 7, cv = window.cv = document.createElement('canvas'); cv.width = 1800; cv.height = 1200; const g = cv.getContext('2d'); f.nav('hangar');
      for (let i = 0; i < n; i++) { f.choose('kind', kind); f.choose(what === 'paint' ? 1 : 0, i); f.S.turn = what === 'paint' ? 2.2 : 1.6; for (let k = 0; k < 6; k++) f.frame(1000 / 60, true); const p = f.sim.planes[0], c = f.cam, P = f.S.pos.get(p), q = f.crafts.get(p).o.quaternion, V = P.constructor; c.position.copy(new V(...(what === 'paint' ? [-9, 9, -10] : [-7, 8, 5])).applyQuaternion(q)).add(P); c.up.set(0, 1, 0); c.lookAt(new V(...(what === 'paint' ? [0, 0, 0] : [-2.4, 0, 2.6])).applyQuaternion(q).add(P)); c.fov = 50; c.updateProjectionMatrix(); c.updateMatrixWorld(); f.post.fin.uniforms.uShade.value = 0; f.post.render(f.crafts.get(p).o.parent, c); g.drawImage(document.querySelector('#gl'), i % 3 * 600, (i / 3 | 0) * 400, 600, 400); } }""", [what, kind, look])
    (here / 'shots' / f'{what}-{kind}.jpg').write_bytes(base64.b64decode(pg.evaluate("() => cv.toDataURL('image/jpeg', .9)").split(',')[1])); print('errors', errs[:3]); b.close()
