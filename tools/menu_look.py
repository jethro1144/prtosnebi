# Pictures of the menu with a chosen plane: menu_look.py <width> <height> <plane,plane> [screen] [plane to compare] ; prints what does not fit
import pathlib, sys
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; W, H = int(sys.argv[1]), int(sys.argv[2]); L = sys.argv[3].split(','); scr = sys.argv[4] if len(sys.argv) > 4 else 'menu'; other = sys.argv[5] if len(sys.argv) > 5 else ''
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': W, 'height': H}); errs = []; pg.set_default_timeout(40000); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in ('error', 'warning') else None); url = (here.parent / 'dist' / 'index.html').resolve().as_uri()
    pg.goto(url); enter(pg); pg.evaluate("localStorage.prtosnebi = JSON.stringify({ xp: 7000, kind: 'elva', name: 'ლაშა' })"); pg.goto('about:blank'); pg.goto(url); enter(pg)
    if scr != 'menu': pg.locator('#nav button').nth(['menu', 'hangar', 'log', 'opts'].index(scr)).click()
    for k in L:
        pg.locator(f'#jets [value={k}]').click(); pg.mouse.move(5, H // 2); pg.evaluate("document.activeElement.blur()")
        if other: pg.locator(f'#jets [value={other}]').hover()
        pg.wait_for_timeout(1300); pg.screenshot(path=str(here / 'shots' / f'm{H}-{scr}-{k}.jpg'), type='jpeg', quality=88)
        print(k, pg.evaluate("""() => { const bad = [], w = innerWidth, h = innerHeight, box = (q) => document.querySelector(q)?.getBoundingClientRect(); for (const e of document.querySelectorAll('#jet *, #jets *, .screen:not([hidden]) *, #top *')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('h1') || getComputedStyle(e).visibility === 'hidden') continue; if (r.right > w + 1 || r.left < -1 || r.bottom > h + 1 && !e.closest('.screen')) bad.push([e.tagName, e.className?.baseVal ?? e.className, e.textContent.slice(0, 20), Math.round(r.left), Math.round(r.right), Math.round(r.bottom)]); if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(['cut', e.tagName, e.textContent.slice(0, 24), e.scrollWidth, e.clientWidth]); } const s = document.querySelector('.screen:not([hidden])'), j = box('#jet'), r = box('#jets'), left = Math.max(...[...s.querySelectorAll('*')].map((e) => e.getBoundingClientRect().right)); return { bad: bad.slice(0, 6), scroll: s.scrollHeight - s.clientHeight, chartToRail: Math.round(r.top - j.bottom), leftEnds: Math.round(left), railStarts: Math.round(r.left), chartStarts: Math.round(j.left) }; }"""))
    print('errors', errs[:4]); b.close()
