// Damage points: every bullet and every missile that hits is counted once, by its own pilot, the same for everybody in a room.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'fs'; import { inflateRawSync } from 'zlib';
import { World, unpack } from '../src/world.js'; import { Sim, PARTS } from '../src/sim.js'; import { Lab } from './loop.mjs';
const map = unpack(new Uint8Array(inflateRawSync(readFileSync(new URL('../src/map.bin', import.meta.url))))), D = 1 / 120;
test('the points are what the enemies really lost to bullets and missiles', () => {
  let gun = 0, mis = 0; for (let seed = 1; seed <= 3; seed++) { const s = new Sim(new World(map.H, map.layers), { human: false, mode: 'ffa', level: 'hard', bots: 6, seed }), sum = new Map(s.planes.map((p) => [p, 0])), lost = new Map(s.planes.map((p) => [p, 0])), hurt = s.hurt; s.hurt = function (p, part, n, by, at, burn) { const was = PARTS.reduce((a, k) => a + p.hp[k], 0); hurt.call(this, p, part, n, by, at, burn); if (by) lost.set(by, lost.get(by) + was - PARTS.reduce((a, k) => a + p.hp[k], 0)); };
    for (let i = 0; i < 90 / D; i++) { s.step(D); for (const e of s.ev) if ((e.type === 'hit' || e.type === 'blast') && e.by) { assert.ok(Number.isFinite(e.n)); sum.set(e.by, sum.get(e.by) + e.n); e.type === 'hit' ? gun++ : mis++; } s.ev.length = 0; }
    for (const p of s.planes) { assert.ok(Math.abs(p.dealt - sum.get(p)) < 1e-6, 'shown = counted'); assert.ok(Math.abs(p.dealt - lost.get(p)) < 1e-6, `counted ${p.dealt} = lost ${lost.get(p)}`); } }
  console.log(`  ${gun} bullets, ${mis} missiles`); assert.ok(gun > 200 && mis > 3);
});
test('after the end nothing is added', () => { const s = new Sim(new World(map.H, map.layers), { mode: 'ffa', level: 'easy', bots: 2, seed: 2 }), [a] = s.planes; assert.equal(s.deal(a, 7), 7); assert.equal(a.dealt, 7); s.end(a.team, a); s.deal(a, 9); assert.equal(a.dealt, 7); a.mine = false; s.over = null; s.deal(a, 9); assert.equal(a.dealt, 7, 'the pilot of another computer is counted there'); });
test('in a room everybody ends with the same points', () => {
  const lab = new Lab({ seed: 21, lag: 60, jit: 30, loss: .03 }), h = lab.pc('ლაშა', 0, { mode: 'ffa', bots: 4, level: 'hard' }); h.m.open(); lab.run(200); const G = ['Nika', 'გიორგი'].map((n) => { const g = lab.pc(n); g.m.enter(); lab.run(700); return g; }), P = [h, ...G]; assert.equal(h.m.start(), ''); lab.run(1500);
  let gap = 0; const T = (p) => p.m.sim.planes.map((q) => q.dealt), told = P.map(() => 0); P.forEach((p, i) => { const s = p.m.sim, f = s.emit; s.emit = function (t, o) { if (t === 'blast' && o.by === s.me) told[i] += o.n; return f.call(this, t, o); }; });
  lab.run(80000); lab.run(20000, () => { for (const g of G) T(g).forEach((v, i) => gap = Math.max(gap, Math.abs(v - T(h)[i]))); }); for (let i = 0; i < 20 && !h.m.sim.over; i++) { h.m.sim.t = 361; lab.run(500); } assert.ok(h.m.sim.over); lab.run(3000);
  const A = T(h).map((v) => Math.round(v)); console.log('  points at the end', A.join(' '), '| biggest difference during the fight', gap.toFixed(0), '| missiles of the people', told.map((v) => v.toFixed(0)).join(' ')); assert.ok(A.reduce((a, b) => a + b, 0) > 500); for (const g of G) T(g).forEach((v, i) => assert.ok(Math.abs(v - T(h)[i]) <= .11, `${v} and ${T(h)[i]}`)); for (const p of G) assert.ok(p.m.sim.me.dealt >= 0);
});
