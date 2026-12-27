// How hard is it for a person? A modelled player of middling skill (sees with a delay, moves the mouse with limited speed and a shaky hand)
// flies whole matches and holds the cross on the yellow mark. Usage: node tools/feel.mjs [level] [mode] [bots] [matches]; AGE=old for „მერანი“, KIND=<plane>
import { readFileSync } from 'fs'; import { inflateRawSync } from 'zlib'; import { Vector3 as V, Quaternion as Q } from 'three';
import { World, unpack, rng } from '../src/world.js'; import { Sim, aimPoint, fwd, follow, AIM } from '../src/sim.js';
import { threat } from '../src/missile.js'; import { KINDS } from '../src/planes.js'; if (process.env.JET) { const j = JSON.parse(process.env.JET); Object.assign(KINDS.elva.gun, j.gun); delete j.gun; Object.assign(KINDS.elva, j); }
if (process.env.AIM) Object.assign(AIM, JSON.parse(process.env.AIM));
const [, , level = 'easy', mode = 'ffa', bots = '4', N = '8'] = process.argv, m = unpack(new Uint8Array(inflateRawSync(readFileSync(new URL('../src/map.bin', import.meta.url))))), W = new World(m.H, m.layers), dt = 1 / 60;
let ram = 0, kills = 0, deaths = 0, crash = 0, shots = 0, hits = 0, T = 0, on = 0, seen = 0, wins = 0, first = [], ready = 0, W1 = { gun: 0, mis: 0 }, D1 = { gun: 0, mis: 0 }, came = 0, got = 0, sent = 0;
for (let seed = 1; seed <= +N; seed++) {
  const s = new Sim(W, { level, mode, seed, bots: +bots, age: process.env.AGE || 'new', kind: process.env.KIND || '' }), p = s.me, R = rng(seed * 7 + 1), aim = p.ctl.aim.clone(), up = new V(0, 1, 0), eye = [], a = new V(), b = new V(), w = new V(); let lkT = 0, seenM = null, seenT = 0, wise = 0, tg = null, ex = 0, ey = 0, tf = 0, vx = 0, vy = 0;
  while (!s.over && s.t < 360) {
    if (!p.dead) {
      if (!tg || tg.dead || tg.cloud || R() < dt * .15) { tg = null; let bs = 1e9; for (const q of s.planes) if (q.team !== p.team && !q.dead && !q.cloud) { const r = a.copy(q.p).sub(p.p).length(), k = r + 500 * a.angleTo(aim); if (k < bs) { bs = k; tg = q; } } }
      follow(p, p.p, aim, up); const r = tg ? tg.p.distanceTo(p.p) : 1e4; if (tg) { if (r > 1150 || aimPoint(p, tg, a) < 0) a.copy(tg.p); a.sub(p.p).normalize(); } else a.set(-p.p.x, 300 - p.p.y, -p.p.z).normalize();
      { const T = p.spec.flares ? threat(s, p) : null; if (T && T.t < 4) { if (seenM !== T.m) { seenM = T.m; seenT = s.t; wise = R(); } if (s.t - seenT > .4 && T.t < 2.6) { const d = T.m.p.clone().sub(p.p).normalize(), n = d.cross(new V(0, 1, 0)).normalize(); if (n.dot(fwd(p.q, b)) < 0) n.negate(); a.copy(n); if (T.t < 1.6 && wise < .7) { wise = 2; p.ctl.flare = true; } } } }
      fwd(p.q, b); const g = W.ground(p.p.x + p.v.x * 3, p.p.z + p.v.z * 3); if (p.p.y + p.v.y * 3 < g + 70) a.set(b.x, .8, b.z).normalize();
      const e = { x: 0, y: 0 }; { const right = w.crossVectors(aim, up).normalize(); e.x = Math.atan2(a.dot(right), a.dot(aim)); e.y = Math.atan2(a.dot(up), Math.hypot(a.dot(aim), a.dot(right))); } eye.push(e); const o = eye.length > 12 ? eye.shift() : eye[0]; // what the eye saw 0.2 s ago
      ex += ((R() + R() - 1) * .9 - ex * 3) * dt; ey += ((R() + R() - 1) * .9 - ey * 3) * dt; const lim = 2.6, k = 1 - Math.exp(-dt * 14); vx += (Math.max(-lim, Math.min(lim, o.x * 3.6 + ex)) - vx) * k; vy += (Math.max(-lim, Math.min(lim, o.y * 3.6 + ey)) - vy) * k;
      { const right = w.crossVectors(aim, up).normalize(); aim.applyQuaternion(new Q().setFromAxisAngle(up, -vx * dt)).applyQuaternion(new Q().setFromAxisAngle(right, vy * dt)).normalize(); up.crossVectors(right, aim).normalize(); const h = new V(0, 1, 0).addScaledVector(aim, -aim.y); if (h.lengthSq() > .02) up.lerp(h.normalize(), dt * 3).normalize(); }
      p.ctl.aim.copy(aim); p.ctl.fire = r < 950 && Math.hypot(o.x, o.y) < .06 && fwd(p.q, b).angleTo(aim) < AIM.cone * 1.3; p.ctl.boost = r > 900 && p.boost > .3; lkT = p.lk >= 1 ? lkT + dt : 0; if (lkT > .4 && r > 300) { p.ctl.mis = true; lkT = 0; }
      if (r < 1000) { seen += dt; tf += dt; if (p.lock) on += dt; if (p.lock && p.aimed) ready += dt; }
    } else { eye.length = 0; aim.copy(p.ctl.aim); up.set(0, 1, 0); vx = vy = 0; }
    s.step(dt); if (p.hits && tf) { if (tf > 0) first.push(tf); tf = -1e9; } for (const e of s.ev) { if (e.type === 'kill' && e.by === p) W1[e.w]++; if (e.type === 'kill' && e.p === p && e.by) D1[e.w]++; if (e.type === 'launch') e.m.by === p ? sent++ : e.m.tg === p && came++; if (e.type === 'mend' && e.p === p && e.how === 'hit') got++; } for (const e of s.ev) if (e.type === 'kill' && e.p === p) { if (e.why === 'ram') ram++; else if (!e.by) crash++; } if (s.ev.some((e) => e.type === 'spawn' && e.p === p)) aim.copy(p.ctl.aim); s.ev.length = 0;
  }
  T += s.t / 60; kills += p.kills; deaths += p.deaths; shots += p.shots; hits += p.hits; if (s.over && s.over.team === p.team) wins++;
}
console.log(`${level.padEnd(6)} ${mode} ${bots} bots: kills/min ${(kills / T).toFixed(2)}, deaths/min ${(deaths / T).toFixed(2)}, own crashes ${crash}, rams ${ram}, accuracy ${(hits / shots * 100).toFixed(0)}%, cross on the mark ${(on / seen * 100).toFixed(0)}%, guns ready ${(ready / seen * 100).toFixed(0)}% of fight time, first hit after ${(first.reduce((x, y) => x + y, 0) / first.length).toFixed(1)} s, down by cannon ${W1.gun}, by missile ${W1.mis} of ${sent} sent; lost to cannon ${D1.gun}, to missile ${D1.mis}; missiles that came ${came}, hit ${got}; wins ${wins}/${N}, match ${(T / N).toFixed(1)} min`);
