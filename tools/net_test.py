# Real pages in one headless Chromium play together. Usage: net_test.py link|lan|errors|duel|lock|room
import os, pathlib, sys, time, threading, subprocess, http.server, functools
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; dist = here.parent / 'dist'; part = sys.argv[1]; T0 = time.time(); srv = None
BASE = os.environ.get('BASE', '')  # e.g. the public page; empty: the local build
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
if part == 'lan':
    PORT = 5241; ps = f"[Console]::OutputEncoding = [Text.Encoding]::UTF8; Add-Type -Path '{here.parent}\\lan\\server.cs'; [LanGame]::Run('{dist}', {PORT}, $true, $false)"
    srv = subprocess.Popen(['powershell', '-NoProfile', '-Command', ps], stdout=subprocess.PIPE, text=True, encoding='utf-8'); print('server:', srv.stdout.readline().strip() != '' )
else:
    PORT = {'link': 5242, 'errors': 5243, 'duel': 5244, 'lock': 5245, 'room': 5246}[part]; BASE = BASE or f'http://localhost:{PORT}/'; web = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=str(dist))); threading.Thread(target=web.serve_forever, daemon=True).start()
def say(*a): print(f'{time.time() - T0:5.1f}s', *a, flush=True)
INFO = "() => { const f = __fr, m = f.match, s = f.sim; return { state: f.state, shown: f.shown, host: m && m.host, phase: m && m.phase, ping: m && Math.round(m.ping), people: m && m.players.map(p => p.name), planes: s.planes.length, t: +s.t.toFixed(1), me: s.me && s.me.name, mine: s.planes.filter(p => p.mine).length, fps: Math.round(f.hud.fps) } }"
SNAP = "() => { const s = __fr.sim; return { clk: s.clk, L: s.planes.map(p => ({ id: p.id, mine: p.mine, dead: p.dead, life: p.life, p: p.p.toArray(), v: p.v.toArray(), k: [p.name, p.kills, p.deaths] })) } }"
def errs_of(pages):
    E = []
    for _ in range(12):
        S = [p.evaluate(SNAP) for p in pages]
        for a in S:
            for b in S:
                if a is b: continue
                for x in a['L']:
                    if not x['mine'] or x['dead']: continue
                    y = next((y for y in b['L'] if y['id'] == x['id']), None)
                    if y and not y['dead'] and y['life'] == x['life']: dt = (b['clk'] - a['clk']) / 1000; E.append(sum((x['p'][i] + x['v'][i] * dt - y['p'][i]) ** 2 for i in range(3)) ** .5)
        pages[0].wait_for_timeout(120)
    E.sort(); return f'off by {E[len(E) // 2]:.2f} m (middle), {E[int(len(E) * .95)]:.2f} m (95%), n={len(E)}' if E else 'nothing to compare'
def table(p): return sorted(tuple(x['k']) for x in p.evaluate(SNAP)['L'])
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); bad = []
    def page(url, name, tag):
        c = b.new_context(viewport={'width': 1024, 'height': 640}); c.add_init_script("localStorage.setItem('prtosnebi', localStorage.getItem('prtosnebi') || JSON.stringify({gfx:'low'}))"); g = c.new_page(); g.set_default_timeout(15000); g.on('pageerror', lambda e: bad.append(tag + ' ' + str(e))); g.on('console', lambda m: bad.append(tag + ' ' + m.text) if m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'favicon' not in m.text else None)
        g.goto(url); g.wait_for_function('window.__fr && __fr.state === "menu"', timeout=40000); g.evaluate('() => { __fr.nolock = true; __fr.auto(); }')
        if name is not None and g.locator('#name').is_visible(): g.locator('#name').fill(name)
        return g
    inroom = lambda g: g.wait_for_function("__fr.shown === 'room' || !document.querySelector('#err').hidden"); fight = lambda g: g.wait_for_function("__fr.state === 'play' && __fr.sim.me")
    if part in ('duel', 'lock', 'room'):
        h = page(BASE, None, 'host'); h.get_by_role('button', name='მეგობრებთან').click(); h.locator('#name').fill('ლაშა'); h.get_by_role('button', name='ოთახის შექმნა').click(); inroom(h); link = h.locator('#room .rlink').inner_text(); g = page(link, 'გიორგი', 'g'); g.get_by_role('button', name='შესვლა').click(); inroom(g); h.wait_for_function('__fr.match.players.length === 2')
        if part == 'lock':
            for x in (h, g): x.evaluate('() => { __fr.nolock = false; __fr.auto(false); }')
            LOCK = "() => ({ shown: __fr.shown, state: __fr.state, lock: !!document.pointerLockElement, auto: __fr.sim.me && __fr.sim.me.auto })"
            g.wait_for_timeout(6000); h.bring_to_front(); h.get_by_role('button', name='დაწყება').click(); h.wait_for_timeout(1200); say('host', h.evaluate(LOCK), 'guest', g.evaluate(LOCK)); g.bring_to_front(); g.wait_for_timeout(700); g.screenshot(path=str(here / 'shots' / 'lock-guest.jpg'), type='jpeg')
            if g.evaluate('__fr.shown') == 'ready': g.get_by_role('button', name='აფრინდი').click()
            g.wait_for_timeout(700); say('guest after the button', g.evaluate(LOCK)); g.keyboard.press('Escape'); g.evaluate('document.exitPointerLock()'); g.wait_for_timeout(600); t = g.evaluate('__fr.sim.t'); g.wait_for_timeout(1000); say('Esc', g.evaluate(LOCK), 'time went on', round(g.evaluate('__fr.sim.t') - t, 2)); g.screenshot(path=str(here / 'shots' / 'lock-pause.jpg'), type='jpeg'); g.wait_for_timeout(900); g.get_by_role('button', name='გაგრძელება').click(); g.wait_for_timeout(600); say('back', g.evaluate(LOCK))
        elif part == 'room':  # the bar on top while a room is open: other screens stay, the fight takes everybody, the host brings all back to the room
            W = "() => [__fr.shown, __fr.state, document.querySelector('#nav button').textContent]"; nav = lambda x, i: x.locator('#nav button').nth(i).click(); nav(g, 2); g.wait_for_timeout(200); say('guest reads the fights', g.evaluate(W)); h.get_by_role('button', name='ბოტები: შემდეგი').click(); h.get_by_role('button', name='ბრძოლა: შემდეგი').click(); h.wait_for_timeout(500); say('host changed the rules', h.evaluate('JSON.stringify(__fr.match.cfg)'), 'the arrow keeps the focus', h.evaluate("document.activeElement.getAttribute('aria-label')"), 'guest', g.evaluate(W))
            nav(g, 0); g.wait_for_timeout(300); say('guest in the room', g.evaluate(W), g.locator('#rsum').inner_text()); h.locator('#jets button').nth(0).click(); nav(g, 1); g.locator('#looks button').nth(5).click(); g.wait_for_timeout(400); say('the colour of the guest at the host', h.evaluate('__fr.match.players.map((p) => p.look).join()')); nav(h, 3); h.wait_for_timeout(200); nav(h, 0); h.wait_for_timeout(200); say('host back from the settings', h.evaluate(W)); h.get_by_role('button', name='დაწყება').click(); fight(h); fight(g); say('the fight took the guest from the hangar', g.evaluate(W)); h.wait_for_timeout(1500)
            h.evaluate("() => { const s = __fr.sim; s.t = 355; __fr.match.t0 = 0; }"); h.wait_for_function("__fr.shown === 'over'", timeout=20000); g.wait_for_function("__fr.shown === 'over'", timeout=8000); say('results', h.locator('#otitle').inner_text(), '|', g.locator('#otitle').inner_text(), 'host sees', h.locator('#acts button:visible').all_inner_texts(), 'guest sees', g.locator('#acts button:visible').all_inner_texts()); nav(g, 2); g.wait_for_timeout(200); say('guest from the results to the fights', g.evaluate(W)); nav(h, 0); h.wait_for_timeout(700); say('host back to the room', h.evaluate(W), 'guest', g.evaluate(W)); nav(g, 0); g.wait_for_timeout(300); say('guest', g.evaluate(W)); h.get_by_role('button', name='დაწყება').click(); fight(h); fight(g); say('second fight', h.evaluate(W), g.evaluate(W)); g.keyboard.press('Escape'); g.wait_for_timeout(200); g.locator('#popts').click(); g.wait_for_timeout(200); say('guest: settings during the fight', g.evaluate(W)); g.keyboard.press('Escape'); g.locator('#pause .home').click(); g.wait_for_timeout(600); say('guest left', g.evaluate(W), h.evaluate('__fr.match.players.length'))
        else:
            h.evaluate("() => { __fr.match.set({ mode: 'ffa', bots: 6, level: 'hard' }); }"); h.get_by_role('button', name='დაწყება').click(); fight(h); fight(g); hits = "() => { const m = __fr.match; m.nIn = 0; const f = m.struck.bind(m); m.struck = (x) => { m.nIn++; f(x); }; }"; h.evaluate(hits); g.evaluate(hits)
            h.wait_for_timeout(24000); say('hits told by the other side: host', h.evaluate('__fr.match.nIn'), 'guest', g.evaluate('__fr.match.nIn')); say(errs_of([h, g]))
            g.evaluate('() => { window.requestAnimationFrame = () => 0; }'); t = g.evaluate('__fr.sim.t'); g.wait_for_timeout(4000); say('page of the guest without drawing: time went on', round(g.evaluate('__fr.sim.t') - t, 2), errs_of([h, g]))
            for x in (h, g): x.evaluate('() => { __fr.sim.planes.forEach(p => { p.kills = Math.min(p.kills, 8) }); }')
            h.evaluate("() => { const s = __fr.sim; s.t = 355; __fr.match.t0 = 0; }"); h.wait_for_function("__fr.shown === 'over'", timeout=20000); g.wait_for_function("__fr.shown === 'over'", timeout=8000); say('over: same table', table(h) == table(g), table(h)); say(h.locator('#otitle').inner_text(), '|', g.locator('#otitle').inner_text(), '| guest sees', g.locator('#owait').is_visible(), g.locator('#over .again').is_visible()); h.screenshot(path=str(here / 'shots' / 'duel-over.jpg'), type='jpeg')
            h.get_by_role('button', name='კიდევ ერთხელ').click(); h.wait_for_timeout(1500); say('again', h.evaluate(INFO)['t'], g.evaluate(INFO)['t'], g.evaluate(INFO)['state'])
    elif part == 'errors':
        base = BASE; g = page(base + '#r=ZZZZZ2', 'ვინმე', 'g'); g.get_by_role('button', name='შესვლა').click(); g.wait_for_function("!document.querySelector('#err').hidden"); say('wrong code:', g.locator('#err').inner_text())
        h = page(base, None, 'h'); h.get_by_role('button', name='მეგობრებთან').click(); h.locator('#name').fill('მასპინძელი'); h.get_by_role('button', name='ოთახის შექმნა').click(); inroom(h); link = h.locator('#room .rlink').inner_text(); say('room', h.evaluate(INFO))
        g.goto(link); g.reload(); g.wait_for_function('window.__fr && __fr.state === "menu"'); g.evaluate("() => { const f = window.JSON.stringify; JSON.stringify = (o, ...a) => f(o && o.k === 'hi' ? { ...o, v: 0 } : o, ...a); }"); g.get_by_role('button', name='შესვლა').click(); g.wait_for_function("!document.querySelector('#err').hidden"); say('old version:', g.locator('#err').inner_text())
        h.evaluate("() => { __fr.match.set({ bots: 0, mode: 'ffa' }); }"); h.get_by_role('button', name='დაწყება').click(); h.wait_for_timeout(200); say('alone:', h.locator('#rsay').inner_text(), h.evaluate(INFO)['shown'])
    else:
        if part == 'link':
            h = page(BASE, None, 'host'); h.get_by_role('button', name='მეგობრებთან').click(); h.locator('#name').fill('ლაშა'); h.get_by_role('button', name='ოთახის შექმნა').click(); inroom(h); link = h.locator('#room .rlink').inner_text(); say('link', link)
            g1 = page(link, 'გიორგი', 'g1'); g1.get_by_role('button', name='შესვლა').click()
        else:
            link = f'http://localhost:{PORT}/'; h = page(link, 'ლაშა', 'host'); h.wait_for_timeout(400); h.get_by_role('button', name='ოთახის შექმნა').click(); inroom(h); say('address', h.locator('#room .rlink').inner_text()); g1 = page(link, 'გიორგი', 'g1'); g1.wait_for_timeout(600); g1.get_by_role('button', name='ოთახში შესვლა').click()
        inroom(g1); h.wait_for_function('__fr.match.players.length === 2'); say('joined', g1.evaluate(INFO)); h.screenshot(path=str(here / 'shots' / f'{part}-room.jpg'), type='jpeg'); h.get_by_role('button', name='დაწყება').click(); fight(h); fight(g1); h.wait_for_timeout(6000); say('fight', h.evaluate(INFO), g1.evaluate(INFO)); say(errs_of([h, g1]))
        if part == 'lan':  # everything is open here and nothing is counted
            q = page(link, 'ხუთი', 'q'); q.wait_for_timeout(400); q.locator('#nav button').nth(1).click(); q.locator('#jets [value=qarishkhali]').click(); q.get_by_role('tab', name='შეღებვა').click(); q.get_by_role('button', name='ოქრო', exact=True).click(); q.get_by_role('tab', name='იარაღი').click(); q.get_by_role('button', name='შორი').click(); say('LAN hangar', q.evaluate("[document.querySelectorAll('.shut').length, document.querySelector('#hlevel').hidden, document.querySelector('#hnote').textContent, __fr.opt.kind, __fr.opt.gear.join(), __fr.opt.xp]"), q.locator('#htabs button:visible').count(), 'tabs'); q.close()
            h.evaluate("() => { __fr.sim.me.kills += 1; }"); say('LAN counts nothing', h.evaluate("[__fr.opt.xp, __fr.ui.open]"))
        g2 = page(link, 'ნიკა', 'g2'); g2.wait_for_timeout(500); g2.get_by_role('button', name='შესვლა' if part == 'link' else 'ოთახში შესვლა').click(); fight(g2); g2.wait_for_timeout(5000); say('late join', g2.evaluate(INFO)); say(errs_of([h, g1, g2]))
        g2.evaluate('() => __fr.ui && document.querySelector("#leave").click()'); g2.wait_for_timeout(800); say('left', g2.evaluate(INFO)['shown'], h.evaluate(INFO)); h.wait_for_timeout(1500); say('same score', table(h) == table(g1), table(h))
        h.close(); say('host page closed'); g1.wait_for_timeout(9000 if part == 'link' else 2500); say('after', g1.evaluate(INFO), g1.locator('#err').inner_text() if g1.locator('#err').is_visible() else '')
        if part == 'link': g3 = page(link, 'საბა', 'g3'); g3.get_by_role('button', name='შესვლა').click(); g3.wait_for_function("__fr.state === 'play' || !document.querySelector('#err').hidden"); g3.wait_for_timeout(2500); say('new one by the old link', g3.evaluate(INFO), g3.locator('#err').inner_text() if g3.locator('#err').is_visible() else ''); say(errs_of([g1, g3]))
    print('errors', bad); b.close()
if srv: subprocess.run(['taskkill', '/PID', str(srv.pid), '/T', '/F'], capture_output=True)
