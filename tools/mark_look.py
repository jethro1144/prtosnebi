# What the pilot sees of an enemy at different distances, and a friend beside him: pictures and checks. mark_look.py [cb]
import pathlib, sys
from playwright.sync_api import sync_playwright
from door import enter
here = pathlib.Path(__file__).parent; CB = 'cb' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1366, 'height': 768}); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.goto((here.parent / 'dist' / 'index.html').resolve().as_uri()); enter(pg)
    pg.evaluate("(cb) => { const f = __fr; f.nolock = true; Object.assign(f.opt, { mode: 'teams', bots: 3, level: 'easy', cb }); f.hud.colours(cb); f.play(); window.requestAnimationFrame = () => 0; f.run(.6); }", CB)
    SET = """([d, side, lost]) => { const f = __fr, s = f.sim, m = s.me, V = m.p.constructor, fw = new V(0, 0, -1).applyQuaternion(m.q), rt = new V(1, 0, 0).applyQuaternion(m.q), foes = s.planes.filter((p) => p.team !== m.team), pals = s.planes.filter((p) => p !== m && p.team === m.team), put = (p, a, b, c) => { p.p.copy(m.p).addScaledVector(fw, a).addScaledVector(rt, b); p.p.y += c; p.p0.copy(p.p); p.shield = 0; p.cloud = 0; p.dead = false; m.hid.delete(p); };
      m.p.y = 1600; m.p0.copy(m.p); m.cloud = 0; put(foes[0], side ? -d : d, side ? d * .1 : 0, 0); foes.slice(1).forEach((q, i) => put(q, 3000 + 300 * i, 300, 200)); pals.forEach((q) => put(q, 700, 160, 20)); if (lost) for (const q of [foes[0], ...pals]) for (const k in q.hp) q.hp[k] = q.spec.hp[k] * (k === 'wl' ? 0 : k === 'eng' ? 1 : lost);
      const seen = []; const h = f.hud, t = h.text, th = h.thin; h.text = function (s, ...a) { seen.push(String(s)); return t.call(this, s, ...a); }; let bars = []; h.thin = function (x, y, k, c, H) { bars.push([+k.toFixed(2), c]); return th.call(this, x, y, k, c, H); }; const fr = f.frame; f.sim.step = () => {}; f.aim.copy(fw); f.frame(performance.now(), true); h.text = t; h.thin = th; delete f.sim.step; const nm = foes[0].name; return { d, name: seen.some((x) => x.includes(nm)), far: seen.some((x) => foes.slice(1).some((q) => x.includes(q.name))), pal: pals.length ? seen.some((x) => pals.some((q) => x.includes(q.name))) : null, cur: h.cur && h.cur.name === nm, bars, hp: Object.keys(foes[0].hp || {}) }; }"""
    for d, side, lost, n in [(2600, 0, 0, 'far'), (1500, 0, 0, 'edge'), (1330, 0, 0, 'in'), (900, 0, 0, 'mid'), (420, 0, .5, 'near'), (1500, 1, 0, 'back-far'), (900, 1, 0, 'back')]:
        print(n, pg.evaluate(SET, [d, side, lost])); pg.screenshot(path=str(here / 'shots' / f'mark-{n}{"-cb" if CB else ""}.jpg'), type='jpeg', quality=85)
    print('errors', er); b.close()
