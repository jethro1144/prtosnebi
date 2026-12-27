# Pictures of one plane from six sides in one file: plane_look.py <plane> [colour] [name of the picture]
import pathlib, sys
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; kind = sys.argv[1]; look = int(sys.argv[2]) if len(sys.argv) > 2 else 0; name = sys.argv[3] if len(sys.argv) > 3 else kind
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1200, 'height': 700}); errs = []; pg.set_default_timeout(40000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:600]) if m.type in ('error', 'warning') else None)
    pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); enter(pg)
    pg.evaluate("""([kind, look]) => { window.requestAnimationFrame = () => 0; __fr.nolock = true; Object.assign(__fr.opt, { xp: 1e6, kind, look, age: kind === 'merani' ? 'old' : 'new', mode: 'ffa', bots: 1 }); __fr.play(); const m = __fr.sim.me; m.p.set(-2600, 900, 600); m.v.set(0, 0, -m.spec.cruise); m.q.identity(); m.ctl.aim.set(0, 0, -1); m.shield = 0;
      const cv = window.cv = document.createElement('canvas'); cv.width = 1800; cv.height = 1050; const g = cv.getContext('2d'), views = [[-11, 5, -13], [12, 3.5, 13], [0, 21, .1], [-17, .5, 0], [7, -7, -13], [0, 4.7, 19]];
      views.forEach((v, i) => { m.p.set(-2600, 900, 600); m.p0.copy(m.p); m.w.set(0, 0, 0); __fr.keys.clear(); if (i === 1 || i === 5) __fr.keys.add('ShiftLeft'); for (let k = 0; k < 24; k++) __fr.frame(1000 / 60, true); const o = __fr.crafts.get(m).o, P = __fr.S.pos.get(m), q = o.quaternion, c = __fr.cam; q.identity(); if (i === 0) q.set(0, 0, .2, .98).normalize(); if (i === 4) q.set(0, 0, -.35, .94).normalize(); m.q.copy(q); m.q0.copy(q); c.position.set(...v).add(P); c.up.set(0, i === 2 ? 0 : 1, i === 2 ? -1 : 0); c.lookAt(P); c.fov = 46; c.updateProjectionMatrix(); c.updateMatrixWorld(); __fr.post.fin.uniforms.uShade.value = 0; __fr.post.render(__fr.crafts.get(m).o.parent, c); g.drawImage(document.querySelector('#gl'), 0, 0, __fr.renderer.domElement.width, __fr.renderer.domElement.height, i % 3 * 600, (i / 3 | 0) * 525, 600, 525 * 1); }); }""", [kind, look])
    import base64; (here / 'shots' / f'{name}.jpg').write_bytes(base64.b64decode(pg.evaluate("() => cv.toDataURL('image/jpeg', .9)").split(',')[1])); print('errors', errs[:4]); b.close()
