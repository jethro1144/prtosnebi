# The hangar with a real mouse, at a level where all jets are open (level_test.py does the locks): every jet, a colour, back, the classic plane, and what the fight then uses. Usage: hangar_test.py [width] [height]
import pathlib, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; W, H = int(sys.argv[1]) if len(sys.argv) > 1 else 1600, int(sys.argv[2]) if len(sys.argv) > 2 else 900
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': W, 'height': H}); errs = []; pg.set_default_timeout(8000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:500]) if m.type in ('error', 'warning') else None)
    url = (here.parent / 'dist' / 'index.html').resolve().as_uri(); pg.goto(url); pg.evaluate("localStorage.prtosnebi = JSON.stringify({ xp: 5000 })"); pg.goto('about:blank'); pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=40000)
    shot = lambda n: (pg.wait_for_timeout(700), pg.screenshot(path=str(here / 'shots' / f'h{H}-{n}.jpg'), type='jpeg', quality=85), print(n, pg.evaluate("() => { const e = document.querySelector('.screen:not([hidden])'); return [e.id, e.scrollHeight, e.clientHeight, __fr.sim.planes[0].spec.id, __fr.sim.planes[0].look] }")))
    shot('menu'); pg.locator('#who .plane').click(); shot('elva'); pg.get_by_role('button', name='ფასკუნჯი').click(); shot('paskunji'); pg.get_by_role('button', name='ქარიშხალი').click(); pg.get_by_role('tab', name='შეღებვა').click(); pg.get_by_role('radio', name='ფერი 8').click(); shot('qarishkhali'); pg.get_by_role('button', name='მზადაა').click(); shot('back')
    pg.get_by_role('button', name='კლასიკა').click(); pg.wait_for_timeout(200); pg.locator('#who .plane').click(); shot('old'); pg.keyboard.press('Escape'); pg.get_by_role('button', name='თანამედროვე').click(); pg.get_by_role('button', name='აფრინდი').click(); pg.wait_for_timeout(1500); print('flies', pg.evaluate("[__fr.state, __fr.sim.me.spec.id, __fr.sim.me.look, __fr.sim.me.mis, __fr.sim.planes.map((p) => p.spec.id).join()]"), 'fps', pg.evaluate('Math.round(__fr.hud.fps)')); pg.screenshot(path=str(here / 'shots' / f'h{H}-fly.jpg'), type='jpeg', quality=85)
    print('errors', errs[:4]); b.close()
