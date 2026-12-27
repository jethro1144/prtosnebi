# How the game runs on a weak computer: how long the start takes and where the time goes, then frames per second in a real fight.
# Usage: weak_test.py <warp|gpu> <slow: 1, 4..> <gfx: auto|high|mid|low|light> [seconds of the fight] [W H] [prof]
# warp = Windows draws with the processor alone, no graphics card; slow 4 = the processor of the page is four times slower
import json, os, pathlib, sys
from playwright.sync_api import sync_playwright
A = sys.argv; how, slow, gfx = A[1], float(A[2]), A[3]; sec = float(A[4]) if len(A) > 4 else 8; W, H = (int(A[5]), int(A[6])) if len(A) > 6 else (1920, 1080); prof = 'prof' in A
root = pathlib.Path(__file__).parent.parent; url = pathlib.Path(os.environ.get('GAME') or root / 'dist' / 'index.html').resolve().as_uri() # GAME = another file, an older version
WATCH = """(() => { window.__st = [['page', performance.now()]]; new MutationObserver(() => { const b = document.querySelector('#load b'), t = b && b.textContent, l = __st[__st.length - 1]; if (t && l[0] !== t) __st.push([t, performance.now()]); }).observe(document, { subtree: true, childList: true, characterData: true }); })();"""
FPS = """async (sec) => { const f = __fr, r = f.post.render, T = [], C = [], P = f.renderer; let last = 0, draws = 0, tri = 0; const fr = f.post.render; f.post.render = function (...a) { const t = performance.now(); fr.apply(this, a); C.push(performance.now() - t); draws = P.info.render.calls; tri = P.info.render.triangles; }; await new Promise((ok) => { const t0 = performance.now(), go = (t) => { if (last) T.push(t - last); last = t; t - t0 < sec * 1000 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); }); delete f.post.render; T.sort((a, b) => a - b); C.sort((a, b) => a - b); const q = (L, k) => L[Math.min(L.length - 1, L.length * k | 0)] || 0, s = T.reduce((a, b) => a + b, 0); return { fps: +(1000 * T.length / s).toFixed(1), median: +q(T, .5).toFixed(1), p95: +q(T, .95).toFixed(1), worst: +q(T, 1).toFixed(0), send: +q(C, .5).toFixed(1), draws, tri, size: P.domElement.width + 'x' + P.domElement.height, scale: +f.scale.toFixed(2), gfx: f.gfx || f.opt.gfx, planes: f.sim.planes.length }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=' + ('d3d11-warp' if how == 'warp' else 'd3d11'), '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); c = b.new_context(viewport={'width': W, 'height': H}); c.add_init_script(WATCH)
    if gfx != 'auto': c.add_init_script("if (!localStorage.getItem('prtosnebi')) localStorage.setItem('prtosnebi', JSON.stringify({ gfx: '%s', full: false }))" % gfx)
    pg = c.new_page(); pg.set_default_timeout(120000); er = []; pg.on('pageerror', lambda e: er.append(str(e))); cdp = c.new_cdp_session(pg)
    if slow > 1: cdp.send('Emulation.setCPUThrottlingRate', {'rate': slow})
    if prof: cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 500}); cdp.send('Profiler.start')
    pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.load', timeout=110000); st, load, nav = pg.evaluate('[__st, __fr.load, performance.timeOrigin && performance.getEntriesByType("navigation")[0].domInteractive]')
    end = pg.evaluate('performance.now()')
    if prof:
        P = cdp.send('Profiler.stop')['profile']; N = {n['id']: n for n in P['nodes']}; own = {}
        for i, d in zip(P['samples'], P['timeDeltas']): own[i] = own.get(i, 0) + d / 1000
        up = {k: n['id'] for n in P['nodes'] for k in n.get('children', [])}; S = {}
        for i, ms in own.items(): f = N[i]['callFrame']; k = f"{f['functionName'] or '?'}:{f['columnNumber']}"; S[k] = S.get(k, 0) + ms
        for k, ms in sorted(S.items(), key=lambda x: -x[1])[:22]: print(f'   {ms:7.0f} ms  {k}')
    print('start:', '  '.join(f'{a[0]} {b_[1] - a[1]:.0f}' for a, b_ in zip(st, st[1:] + [['', end]])), f'| script to menu {load:.0f} ms, all {end:.0f} ms')
    if sec > 0:
        print('menu ', json.dumps(pg.evaluate(FPS, 2)))
        pg.evaluate("() => { const f = __fr; f.nolock = true; f.opt.mode = 'teams'; f.opt.bots = 7; f.opt.level = 'normal'; f.play(); f.auto(); }"); pg.wait_for_timeout(1500)
        print('fight', json.dumps(pg.evaluate(FPS, sec)))
        pg.screenshot(path=str(root / 'tools' / 'shots' / f'weak-{how}-{gfx}.jpg'), type='jpeg', quality=85)
    print('errors', er[:3]); b.close()
