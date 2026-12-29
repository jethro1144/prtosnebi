# A computer makes a room and a phone comes in through the link: do both fly in one fight? touch_net.py
import functools, http.server, os, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; dist = here.parent / 'dist'; BASE = os.environ.get('BASE', '')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
if not BASE: web = http.server.ThreadingHTTPServer(('127.0.0.1', 5251), functools.partial(H, directory=str(dist))); threading.Thread(target=web.serve_forever, daemon=True).start(); BASE = 'http://localhost:5251/'
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']); er = []
    def page(name, **k): c = b.new_context(**k); pg = c.new_page(); pg.set_default_timeout(20000); pg.on('pageerror', lambda e: er.append(str(e))); return c, pg
    _, pc = page('pc', viewport={'width': 1366, 'height': 768}); pc.goto(BASE); enter(pc, 'კომპიუტერი'); pc.evaluate("__fr.nolock = true"); pc.click('#ways [value=net]'); pc.click('#create'); pc.wait_for_function("__fr.shown === 'room' && __fr.match.phase === 'lobby'"); link = pc.evaluate("__fr.ui.link()").split('#')[1]
    c, ph = page('phone', viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True); ph.goto(BASE + '#' + link); ph.wait_for_function('window.__fr && window.__fr.load', timeout=50000); ph.fill('#name', 'ტელეფონი'); ph.tap('#who .go'); ph.tap('#joingo'); ph.wait_for_function("__fr.shown === 'room'"); ph.screenshot(path=str(here / 'shots' / 'm844-room.jpg'), type='jpeg', quality=82); print('in the room', pc.evaluate("__fr.match.players.map((p) => p.name)"))
    pc.click('#start'); ph.wait_for_function("__fr.state === 'play'"); ph.wait_for_timeout(1500); print('phone flies', ph.evaluate("[__fr.state, __fr.shown, __fr.gfx]"), 'computer', pc.evaluate("[__fr.state, __fr.gfx]")); cd = c.new_cdp_session(ph); h = ph.evaluate("[__fr.pad.home.x, __fr.pad.home.y]"); f = ph.evaluate("(() => { const q = __fr.pad.B.find((q) => q.k === 'fire'); return [q.x, q.y]; })()"); T = lambda kind, *pts: cd.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
    T('touchStart', (1, *h), (2, *f)); T('touchMove', (1, h[0] + 30, h[1] - 20), (2, *f)); ph.wait_for_timeout(2500); s = lambda pg: pg.evaluate("() => { const p = __fr.sim.planes.find((p) => p.name.startsWith('ტელ')); return [p.firing, ...p.p.toArray().map(Math.round)]; }"); a, z = s(ph), s(pc); print('the phone sees itself', a, 'the computer sees it', z, 'apart', round(sum((x - y) ** 2 for x, y in zip(a[1:], z[1:])) ** .5), 'm'); T('touchEnd')
    ph.evaluate("document.exitFullscreen()"); ph.wait_for_timeout(500); print('back key', ph.evaluate("[__fr.state, __fr.shown]"), 'fight goes on', pc.evaluate("__fr.state")); ph.screenshot(path=str(here / 'shots' / 'm844-netpause.jpg'), type='jpeg', quality=82); print('errors', er); b.close()
