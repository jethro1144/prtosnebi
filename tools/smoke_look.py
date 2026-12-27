# The five smoke colours behind boosting planes in one picture
import pathlib, base64
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1200, 'height': 800}); errs = []; pg.set_default_timeout(50000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:900]) if m.type in ('error', 'warning') else None)
    pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); pg.wait_for_function('window.__fr && window.__fr.state === "menu"')
    pg.evaluate("""() => { window.requestAnimationFrame = () => 0; const f = __fr, cv = window.cv = document.createElement('canvas'); cv.width = 1800; cv.height = 1200; const g = cv.getContext('2d'); f.opt.xp = 99999;
      for (let i = 0; i < 6; i++) { f.opt.gear = [0, 0, 0, 0, i, 0]; f.nolock = true; Object.assign(f.opt, { mode: 'ffa', level: 'easy', bots: 1, kind: 'elva', age: 'new' }); f.play(); const m = f.sim.me; m.p.set(-2600, 900, 600); f.sim.planes[1].p.set(3000, 1500, 3000); const key = (t) => document.body.dispatchEvent(new KeyboardEvent(t, { code: 'ShiftLeft', key: 'Shift', bubbles: true })); key('keydown'); for (let k = 0; k < 150; k++) f.frame(1000 / 60, true); if (i === 1) window.was = [m.boosting, m.gear.join()]; key('keyup'); const c = f.cam, P = f.S.pos.get(m), q = f.crafts.get(m).o.quaternion, V = P.constructor; c.position.copy(new V(-22, 13, 30).applyQuaternion(q)).add(P); c.up.set(0, 1, 0); c.lookAt(new V(0, -2, -14).applyQuaternion(q).add(P)); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); f.post.fin.uniforms.uShade.value = 0; f.post.render(f.crafts.get(m).o.parent, c); g.drawImage(document.querySelector('#gl'), i % 3 * 600, (i / 3 | 0) * 400, 600, 400); } }""")
    (here / 'shots' / 'smoke.jpg').write_bytes(base64.b64decode(pg.evaluate("() => cv.toDataURL('image/jpeg', .9)").split(',')[1])); print('smoke', pg.evaluate('was'), 'errors', errs[:3]); b.close()
