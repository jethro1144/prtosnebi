// The deathmatch: six minutes without a number of kills to reach, the ace whom everybody hunts, the calls of the tower, how it says a Georgian name.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'fs'; import { inflateRawSync } from 'zlib';
import { World, unpack } from '../src/world.js'; import { Sim, TIME, CALL, goalFor, rank } from '../src/sim.js'; import { spell, call, choose } from '../src/tower.js'; import { outlines } from '../src/skyname.js'; import { Lab } from './loop.mjs';
const map = unpack(new Uint8Array(inflateRawSync(readFileSync(new URL('../src/map.bin', import.meta.url))))), D = 1 / 120;
const sim = (o) => new Sim(new World(map.H, map.layers), { mode: 'ffa', level: 'easy', bots: 3, seed: 5, ...o });
const quiet = (s) => { for (const p of s.planes) { p.shield = 1e9; p.auto = true; p.ctl.fire = false; } }, drain = (s) => s.ev.splice(0);

test('a deathmatch has no number of kills to reach and lasts six minutes', () => {
  assert.equal(TIME, 360); assert.equal(goalFor('ffa', 1), 0); assert.equal(goalFor('ffa', 8), 0); assert.ok(goalFor('teams', 4) > 0 && goalFor('coop', 2) > 0, 'the other fights keep theirs');
  const s = sim(); quiet(s); s.planes[1].kills = 40; for (let i = 0; i < 60; i++) s.step(D); assert.equal(s.over, null, '40 kills do not end it'); s.t = TIME - .2; for (let i = 0; i < 60; i++) s.step(D); assert.ok(s.over); assert.equal(s.over.top, s.planes[1]);
});
test('the ace: nobody before the first kill, then the best one; a tie stays with the one who was first', () => {
  const s = sim(), [a, b, c] = s.planes; quiet(s); s.step(D); assert.equal(s.ace, null); drain(s);
  const got = (by, on) => { s.count(on, by, null); s.t += 1; s.step(D); return drain(s).filter((e) => e.type === 'ace').map((e) => e.p); }; assert.deepEqual(got(a, c), [a]); assert.equal(s.ace, a); assert.deepEqual(got(b, c), [], 'one each, no falls: the first one stays'); assert.deepEqual(got(b, a), [b], 'two kills'); assert.deepEqual(got(a, c), [], 'two each, but a has fallen once');
  assert.deepEqual([...s.planes].sort(rank).slice(0, 2), [b, a]); for (const mode of ['teams', 'coop']) { const t = sim({ mode }); quiet(t); t.planes[0].kills = 3; for (let i = 0; i < 20; i++) t.step(D); assert.equal(t.ace, null, 'only in a deathmatch: ' + mode); }
});
test('the tower calls at 2:00 and at 4:00, once each, also when nobody has a kill', () => {
  const s = sim(), T = []; quiet(s); assert.equal(CALL, 120); s.t = 118; const go = (n) => { for (let i = 0; i < n / D; i++) { s.step(D); for (const e of drain(s)) if (e.type === 'call') T.push([Math.round(s.t), e.p?.name ?? null]); } }; go(4); s.planes[2].kills = 2; s.t = 239; go(3); s.t = 359; go(3); assert.deepEqual(T, [[120, null], [240, s.planes[2].name]]);
  const l = sim(); quiet(l); l.t = 200; for (let i = 0; i < 30; i++) l.step(D); assert.equal(drain(l).filter((e) => e.type === 'call').length, 0, 'one who comes at 3:20 does not hear the call of 2:00');
});
test('everybody in a room sees the same ace and hears the same calls', () => {
  const lab = new Lab({ seed: 12, lag: 60, jit: 30, loss: .03 }), h = lab.pc('ლაშა', 0, { mode: 'ffa', bots: 4, level: 'normal' }); h.m.open(); lab.run(200); const G = ['Nika', 'გიორგი'].map((n) => { const g = lab.pc(n); g.m.enter(); lab.run(700); return g; }), P = [h, ...G]; assert.equal(h.m.start(), ''); const seen = P.map(() => []); lab.run(1500); P.forEach((p, i) => { const m = p.m.sim, f = m.emit; m.emit = function (type, o) { if (type === 'call') seen[i].push([Math.round(m.t), o.p?.name ?? null].join()); return f.call(this, type, o); }; }); let same = 0, all = 0, k = 0;
  const each = () => { if (++k % 30 === 0) { all++; if (P.every((p) => (p.m.sim.ace?.id ?? -1) === (h.m.sim.ace?.id ?? -1))) same++; } };
  for (let i = 0; i < 38 && !h.m.sim.over; i++) lab.run(10000, each); lab.run(2500, each); assert.ok(h.m.sim.over, 'over after six minutes'); assert.ok(h.m.sim.over.t >= TIME && h.m.sim.over.t < TIME + 2); console.log(`  the same ace on three computers in ${(same / all * 100).toFixed(1)} % of the moments; calls ${seen[0].join(' | ')}`); assert.ok(same / all > .97); assert.equal(seen[0].length, 2);
  for (const p of G) { assert.equal(p.m.sim.over.top.id, h.m.sim.over.top.id); assert.equal(p.m.sim.ace?.id, h.m.sim.ace?.id); } assert.deepEqual(seen[1], seen[0]); assert.deepEqual(seen[2], seen[0]);
});
test('Georgian names are spelled for the English voice', () => {
  for (const [a, b] of [['გიორგი', 'ghee-or-ghee'], ['ნიკა', 'knee-kah'], ['ლაშა', 'lah-shah'], ['ირაკლი', 'e-rahck-lee'], ['თორნიკე', 'tor-knee-kehh'], ['ჯაბა', 'djah-bah'], ['შოთა', 'shoh-tah'], ['Nika', 'nika'], ['Giorgi_777', 'giorgi 777'], ['ბრტყ', 'brtk'], ['', '']]) assert.equal(spell(a), b); for (const c of 'აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ') assert.doesNotMatch(spell(c + 'ა' + c), /[ა-ჰ]|undefined/);
  assert.equal(call('ნიკა', 1, { n: 1, left: 4 }), 'Attention, all aircraft, ace player, knee-kah, 1 kill. Hunt the ace down.'); assert.match(call('ნიკა', 5, { n: 2, left: 2 }), /5 kills\. 2 minutes left/); assert.match(call('', 0, { left: 4 }), /No ace yet/); assert.match(call('ნიკა', 7, { end: true }), /The winner is knee-kah\. 7 kills/); assert.match(call('ნიკა', 7, { ka: true, left: 2 }), /საუკეთესო მფრინავი: ნიკა/);
  const v = (name, lang, localService) => ({ name, lang, localService }), en = [v('Google US English', 'en-US', false), v('Microsoft Zira', 'en-US', true), v('Microsoft David', 'en-US', true)]; assert.equal(choose(en).name, 'Microsoft David'); assert.equal(choose([...en, v('Microsoft Giorgi Online', 'ka-GE', false)]).lang, 'ka-GE'); assert.equal(choose([en[0]]).name, 'Google US English'); assert.equal(choose([v('Anna', 'de-DE', true)]), null); assert.equal(choose([]), null);
});
test('letters for the sky: the outline of a ring has an outside and a hole', () => {
  const n = 40, A = new Uint8ClampedArray(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 20, y - 20); A[(y * n + x) * 4 + 3] = 255 * Math.max(0, Math.min(1, 15.5 - r)) * Math.max(0, Math.min(1, r - 6.5)); }
  const L = outlines(A, n, n), S = L.map((P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2).sort((a, b) => a - b); assert.equal(L.length, 2); assert.ok(S[0] * S[1] < 0, 'they run opposite ways'); assert.ok(Math.abs(Math.max(...S.map(Math.abs)) - Math.PI * 225) < 20); assert.ok(Math.abs(Math.min(...S.map(Math.abs)) - Math.PI * 49) < 12); assert.equal(outlines(new Uint8ClampedArray(400), 10, 10).length, 0);
});
