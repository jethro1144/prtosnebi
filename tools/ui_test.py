# Opens every menu screen in a separate headless Chromium and takes pictures. Usage: ui_test.py <width> <height>
import pathlib, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; W, H = int(sys.argv[1]), int(sys.argv[2]); url = (here.parent / 'dist' / 'index.html').resolve().as_uri()
OVER = "() => [...document.querySelectorAll('.screen:not([hidden]) *')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'hidden' && e.clientWidth).map(e => e.tagName + '#' + e.id + '.' + e.className + ' ' + e.textContent.slice(0, 30))"
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': W, 'height': H}); errs = []; pg.set_default_timeout(6000)
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=60000)
    def shot(n): pg.wait_for_timeout(500); s = pg.evaluate("() => { const e = document.querySelector('.screen:not([hidden])'); return [e.id, e.scrollHeight, e.clientHeight] }"); print(n, s, 'too wide:', pg.evaluate(OVER)); pg.screenshot(path=str(here / 'shots' / f'u{H}-{n}.jpg'), type='jpeg', quality=82)
    shot('solo'); pg.locator('#who .plane').click(); shot('hangar'); pg.get_by_role('tab', name='შეღებვა').click(); pg.get_by_role('radio', name='ფერი 6').click(); pg.get_by_role('button', name='მზადაა').click(); pg.get_by_role('tab', name='მეგობრებთან').click(); shot('net'); pg.get_by_role('button', name='ოთახის შექმნა').click(); shot('noname'); pg.get_by_role('tab', name='LAN').click(); shot('lan')
    pg.goto(url + '#r=ABC234'); pg.wait_for_timeout(300); pg.reload(); pg.wait_for_function('window.__fr && window.__fr.state === "menu"', timeout=60000); shot('invite')
    pg.evaluate("""() => { const m = { host: true, code: 'ABC234', lan: false, me: { id: 0 }, phase: 'lobby', cfg: { age: 'new', mode: 'teams', level: 'normal', bots: 4 }, players: ['გიორგი', 'Nika', 'ლაშა 2', 'თამარი', 'Data', 'ელენე', 'ირაკლი', 'Saba'].map((name, id) => ({ id, name, look: id, team: id % 2 })) }; __fr.ui.room(m); for (const e of document.querySelectorAll('.screen')) e.hidden = e.id !== 'room'; }"""); shot('room')
    pg.evaluate("""() => { const m = { host: false, code: 'ABC234', lan: false, me: { id: 1 }, phase: 'lobby', cfg: { age: 'old', mode: 'coop', level: 'normal', bots: 4 }, players: ['გიორგი', 'Nika'].map((name, id) => ({ id, name, look: id, team: 0 })) }; __fr.ui.room(m); }"""); shot('guest'); print('link field height', pg.evaluate("document.querySelector('#room .link').offsetHeight"))
    print('errors', errs); b.close()
