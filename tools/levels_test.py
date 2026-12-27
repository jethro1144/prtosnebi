# Whole matches in the real page with mouse events. Usage: levels_test.py <easy|normal|hard> <easy|real controls>
import pathlib, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=60000); pg.add_script_tag(path=str(here / 'pilot.js'))
    for i in range(3): print(sys.argv[1], sys.argv[2], pg.evaluate("([l, f]) => { __fr.opt.level = l; __fr.opt.fly = f; __fr.play(); return T.fast(240, 14) + (__fr.sim.over ? ' OVER' : '') }", sys.argv[1:3]), flush=True)
    print('errors', errs) if errs else None; b.close()
