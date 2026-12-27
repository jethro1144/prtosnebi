# Frame cost with many planes in the sky, 1920x1080. Usage: crowd.py
import pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[2]
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1920, 'height': 1080}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto((root / 'dist' / 'index.html').as_uri()); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=60000); pg.add_script_tag(path=str(root / 'tools' / 'pilot.js'))
    print(pg.evaluate("""() => { const G = __fr; G.play(); G.auto(); G.run(20); const V = G.cam.position.constructor, a = T.cost(90); const me = G.sim.me; G.sim.planes.forEach((q, i) => { if (q !== me) { q.p.copy(me.p).add(new V((i - 2) * 30, 10, -90)); q.shield = 9; } }); return { fivePlanes: a, together: T.cost(30) }; }""")); print('errors', errs); b.close()
