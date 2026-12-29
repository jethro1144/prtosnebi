# Can a thumb win? A made-up pilot pushes the real stick with the delay (150 ms) and the shaking of a hand, against bots, without a picture. thumb_test.py [seconds] [level] [part: help plain mouse axe (= help, from the cockpit)]
import pathlib, sys
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).parent; url = (here.parent / 'dist' / 'index.html').resolve().as_uri(); SEC = int(sys.argv[1]) if len(sys.argv) > 1 else 240; LEV = sys.argv[2] if len(sys.argv) > 2 else 'normal'; WHO = sys.argv[3:] or ['help', 'plain', 'mouse']
THUMB = """([sec, help, seed]) => { const G = __fr, P = G.pad, V = G.aim.constructor; let r = seed; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647; Object.assign(G.opt, { assist: help, tsens: 1 }); G.post.render = () => {}; G.hud.draw = () => {}; let tgt = null, ex = 0, ey = 0, fire = false, now = 0; const lag = [], hx = P.home.x, hy = P.home.y, F = P.B.find((q) => q.k === 'fire'), B = P.B.find((q) => q.k === 'boost'); P.down(1, hx, hy, 0);
 for (let i = 0; i < sec * 60; i++) { now += 1000 / 60; const s = G.sim, m = s.me; if (s.over) break; if (m.dead) { tgt = null; if (fire) { P.up(2, now); fire = false; } s.hurry(m); G.run(1 / 60); if (!P.s) P.down(1, hx, hy, now); continue; }
  if (!tgt || tgt.dead || tgt.p.distanceTo(m.p) > 2500 || tgt.cloud) tgt = s.planes.filter((p) => p.team !== m.team && !p.dead).sort((a, b) => a.p.distanceTo(m.p) - b.p.distanceTo(m.p))[0]; if (!tgt) { G.run(1 / 60); continue; }
  const at = tgt.p.clone(), d = at.distanceTo(m.p); G.aimPoint(m, tgt, at); const g = G.land().w.ground(m.p.x + m.v.x * 3, m.p.z + m.v.z * 3); if (m.p.y + m.v.y * 3 < g + 60) at.copy(m.p).addScaledVector(m.v, 3).setY(g + 700);
  const w0 = at.sub(G.cam.position).normalize(), e = G.cam.matrixWorld, X = new V().setFromMatrixColumn(e, 0), Y = new V().setFromMatrixColumn(e, 1), Z = new V().setFromMatrixColumn(e, 2).negate(); lag.push([Math.atan2(w0.dot(X), w0.dot(Z)), Math.atan2(w0.dot(Y), w0.dot(Z))]); const [x, y] = lag.length > 9 ? lag.shift() : lag[0]; ex += (Math.random() - .5) * .16 - ex * .1; ey += (Math.random() - .5) * .16 - ey * .1;
  const n = Math.hypot(x, y), k = Math.min(1, (n / .5) ** .62) / (n || 1), sx = x * k + ex * .5, sy = -y * k + ey * .5; P.s ? (P.s.x = hx, P.s.y = hy, P.move(1, hx + sx * P.R, hy + sy * P.R)) : P.down(1, hx, hy, now);
  const on = n < .06 && d < 800; if (on !== fire) { on ? P.down(2, F.x, F.y, now) : P.up(2, now); fire = on; } const bo = d > 900; if (bo !== P.latch && i % 30 === 0) { P.down(3, B.x, B.y, now); P.up(3, now + 80); } G.run(1 / 60); }
 const m = G.sim.me; return { t: Math.round(G.sim.t), kills: m.kills, deaths: m.deaths, acc: +(100 * m.hits / Math.max(1, m.shots)).toFixed(1), dmg: Math.round(m.dealt) }; }"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'])
    for who in WHO:
        c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=who != 'mouse', is_mobile=who != 'mouse'); pg = c.new_page(); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.load', timeout=50000); R = []
        for seed in (11, 22, 33):
            pg.evaluate("(l) => { const f = __fr; f.nolock = true; window.requestAnimationFrame = () => 0; Object.assign(f.opt, { mode: 'ffa', bots: 5, level: l[0], kind: 'elva', view: l[1] }); f.play(); }", [LEV, 'axe' if who == 'axe' else 'back'])
            if who == 'mouse':
                if seed == 11: pg.evaluate((here / 'pilot.js').read_text(encoding='utf-8'))
                pg.evaluate("(s) => { let r = s; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647; __fr.hud.draw = () => {}; }", seed); pg.evaluate("(n) => T.fast(n, 14)", SEC); R.append(pg.evaluate("() => { const m = __fr.sim.me; return { t: Math.round(__fr.sim.t), kills: m.kills, deaths: m.deaths, acc: +(100 * m.hits / Math.max(1, m.shots)).toFixed(1), dmg: Math.round(m.dealt) }; }"))
            else: R.append(pg.evaluate(THUMB, [SEC, who in ('help', 'axe'), seed]))
        print(who, 'kills', sum(r['kills'] for r in R), 'deaths', sum(r['deaths'] for r in R), 'accuracy', [r['acc'] for r in R], 'damage', sum(r['dmg'] for r in R), er[:1], flush=True); c.close()
    b.close()
