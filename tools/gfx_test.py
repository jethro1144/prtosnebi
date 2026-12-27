# The choice of the picture: by the card's name, by slow frames, by hand; and what the pilot sees when the card does not work. Usage: gfx_test.py [names of the parts]
import os, pathlib, sys, traceback
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; url = os.environ.get('BASE') or (here.parent / 'dist' / 'index.html').resolve().as_uri(); CARD = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
def page(p, args=CARD, data='{}'):
    b = p.chromium.launch(headless=True, args=[*args, '--mute-audio']); c = b.new_context(viewport={'width': 1366, 'height': 768}); c.add_init_script(f"if (!localStorage.getItem('prtosnebi')) localStorage.setItem('prtosnebi', JSON.stringify({data}))"); pg = c.new_page(); pg.set_default_timeout(40000); pg.er = []; pg.on('pageerror', lambda e: pg.er.append(str(e))); pg.on('console', lambda m: pg.er.append(m.text) if m.type == 'error' else None); pg.goto(url); return b, pg
up = lambda pg: pg.wait_for_function('window.__fr && window.__fr.load')
shot = lambda pg, n: pg.screenshot(path=str(here / 'shots' / f'gfx-{n}.jpg'), type='jpeg', quality=85)
saved = lambda pg: pg.evaluate("JSON.parse(localStorage.prtosnebi || '{}')")
FIGHT = "(o) => { const f = __fr; f.nolock = true; Object.assign(f.opt, { mode: 'teams', bots: 5, full: false }, o); f.play(); f.auto(); }"
def none(p): # the browser gives no WebGL at all
    b, pg = page(p, ['--disable-gpu', '--disable-3d-apis']); pg.wait_for_selector('#load.bad'); t = pg.inner_text('#load'); assert '3D გრაფიკა' in t and 'graphics acceleration' in t, t; assert pg.locator('#load button').is_visible(); pg.wait_for_timeout(300); shot(pg, 'none'); b.close()
def lost(p): # the card is taken away in the middle of a fight
    b, pg = page(p); up(pg); pg.evaluate(FIGHT, {}); pg.wait_for_timeout(600); pg.evaluate("__fr.renderer.getContext().getExtension('WEBGL_lose_context').loseContext()"); pg.wait_for_selector('#load.bad'); assert 'გაითიშა' in pg.inner_text('#load'); shot(pg, 'lost'); pg.locator('#load button').click(); pg.wait_for_timeout(500); up(pg); assert pg.evaluate('__fr.state') == 'menu'; b.close()
def soft(p): # no card: light at once, and a word about it
    b, pg = page(p, ['--use-angle=d3d11-warp', '--enable-gpu', '--ignore-gpu-blocklist']); enter(pg); assert pg.evaluate('__fr.gfx') == 'light'; assert pg.locator('#slow').is_visible(); shot(pg, 'soft'); assert pg.evaluate("(() => { const m = document.querySelector('#menu'); return m.scrollHeight - m.clientHeight; })()") <= 1; assert not pg.er, pg.er; b.close()
def strong(p): # this computer: the full picture, nothing written down, no word
    b, pg = page(p); enter(pg); assert pg.evaluate('__fr.gfx') == 'high'; assert not pg.locator('#slow').is_visible(); assert 'gfx' not in saved(pg) and not saved(pg).get('auto'); assert not pg.er, pg.er; b.close()
def slow(p): # a strong name but slow frames: goes to light by itself, only for this time
    b, pg = page(p); up(pg); pg.evaluate("() => { const f = __fr, r = f.post.render; f.post.render = function (...a) { r.apply(this, a); const t = performance.now(); while (performance.now() - t < 60); }; }"); pg.evaluate(FIGHT, {}); pg.wait_for_function("__fr.gfx === 'light'", timeout=9000); assert not saved(pg).get('auto'); pg.wait_for_timeout(200); shot(pg, 'slow'); assert not pg.er, pg.er; b.close()
def hand(p): # by hand in the settings and in the middle of a fight
    b, pg = page(p); enter(pg); pg.locator('#nav').get_by_role('button', name='პარამეტრები').click(); prev = pg.get_by_role('button', name='გრაფიკა: წინა'); nxt = pg.get_by_role('button', name='გრაფიკა: შემდეგი'); nxt.click(); assert pg.evaluate('__fr.gfx') == 'light' and saved(pg)['gfx'] == 'light'; assert 'მსუბუქი' in pg.inner_text('#ocard'), pg.inner_text('#ocard'); pg.wait_for_timeout(300); shot(pg, 'opts')
    for want in ('low', 'mid', 'high'): nxt.click(); assert pg.evaluate('__fr.gfx') == want
    for _ in range(4): prev.click()
    assert pg.evaluate('__fr.gfx') == 'high' and saved(pg)['gfx'] == 'auto'; pg.reload(); up(pg); pg.evaluate(FIGHT, {}); pg.wait_for_timeout(800)
    for g in ('light', 'high', 'light', 'mid', 'light'): pg.evaluate('(g) => __fr.quality(g)', g); pg.wait_for_timeout(500); assert pg.evaluate('__fr.state') == 'play'; assert pg.evaluate('[...__fr.crafts.values()].every((c) => !!c.look === (__fr.gfx === "light"))'); n = pg.evaluate('__fr.renderer.info.render.calls'); print('  ', g, n, 'draws'); assert g != 'light' or n < 110
    assert not pg.er, pg.er; b.close()
def parts(p): # every plane in light: shot off parts fall away, missiles leave the wing, no errors
    b, pg = page(p, data="{gfx:'light',xp:999999}"); up(pg)
    for k in ('elva', 'a10', 'rafale', 'su27', 'f14', 'qarishkhali', 'paskunji', 'merani'):
        pg.evaluate(FIGHT, {'kind': k}); pg.wait_for_timeout(500); r = pg.evaluate("""(k) => { const f = __fr, m = f.sim.me, c = f.crafts.get(m), sc = c.o.parent, n0 = sc.children.length, B = c.B.value, zero = (i) => B[i].elements[0] === 0 && B[i].elements[15] === 1 && B[i].elements[5] === 0; const had = c.rk.filter((x) => x.visible).length, mis = m.mis; if (m.spec.mis) { m.mis = .5; f.run(.02); } const left = c.rk.filter((x) => x.visible).length, hid = c.rk.filter((_, i) => zero(8 + i)).length;
          m.shield = 0; f.sim.fall(m, null, 'wl', null, { w: 'gun', torn: 'wl' }); f.run(.05); return { k, kind: c.kind, had, left, hid, wing: zero(1) && zero(4), other: zero(2), fell: sc.children.length - n0 }; }""", k); print('  ', r); assert r['wing'] and not r['other'] and r['fell'] >= 1; assert k == 'merani' or r['left'] == 1 and r['hid'] >= r['had'] - 1; pg.wait_for_timeout(120); shot(pg, 'torn-' + k)
    assert not pg.er, pg.er; b.close()
ALL = [none, lost, soft, strong, slow, hand, parts]; todo = [f for f in ALL if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]]
def go(f):
    try:
        with sync_playwright() as p: f(p)
        return f.__name__, 'ok'
    except Exception: return f.__name__, 'FAILED\n' + traceback.format_exc()[-900:]
with ThreadPoolExecutor(3) as ex: R = list(ex.map(go, todo))
for n, r in R: print(n, r)
sys.exit(any(r != 'ok' for _, r in R))
