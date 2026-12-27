import test from 'node:test'; import assert from 'node:assert/strict'; import { Lab } from './loop.mjs'; import { KINDS } from '../src/planes.js'; import { XP, TOP, NEWS, EMBLEMS, PAINTS, ARMS, EXTRA, SMOKES, need, levelOf, opens, allowed, cleanGear, tuned, titleOf, pack, unpack } from '../src/gear.js';
test('levels: how much each one needs', () => {
  assert.equal(levelOf(0), 1); assert.equal(need(1), 0); for (let n = 2; n <= TOP; n++) { assert.ok(need(n) - need(n - 1) >= need(n - 1) - need(Math.max(1, n - 2)), 'never easier than the one before'); assert.equal(levelOf(need(n)), n); assert.equal(levelOf(need(n) - 1), n - 1); } assert.equal(levelOf(1e9), TOP);
  // an ordinary fight: eight shot down, one help, one missile evaded, brought to the end, every second one won
  const one = 8 * XP.kill + XP.help + XP.evade + XP.finish + XP.win / 2; assert.equal(Object.keys(KINDS).length, 8); const last = Math.max(...Object.keys(KINDS).map((k) => opens('kind', k))); assert.ok(need(5) / one <= 5.5 && need(last) / one <= 11, 'five jets in about five fights, all in about ten: ' + need(last) / one); assert.ok(need(TOP) / one >= 40 && need(TOP) / one <= 60, 'the last level in 40-60 fights: ' + need(TOP) / one);
});
test('every level that opens something says so, and nothing opens without a word', () => {
  const at = new Set([...Object.keys(KINDS).map((k) => opens('kind', k)), ...[EMBLEMS, PAINTS, ARMS, EXTRA, SMOKES].flatMap((L, k) => L.map((_, i) => opens(k, i)))]); at.delete(1); assert.deepEqual([...at].sort((a, b) => a - b), Object.keys(NEWS).map(Number)); assert.equal(titleOf(9), ''); assert.equal(titleOf(10), 'ოსტატი'); assert.equal(titleOf(20), 'ლეგენდა');
});
test('a level gives only what it has opened; nonsense becomes the plain gear', () => {
  assert.deepEqual(allowed([3, 7, 2, 3, 5, 9], 1), [0, 0, 0, 0, 0, 9]); assert.deepEqual(allowed([3, 7, 2, 3, 5, 9], 9), [3, 0, 2, 3, 0, 9]); assert.deepEqual(allowed([3, 7, 2, 3, 5, 9], 20), [3, 7, 2, 3, 5, 9]); for (const bad of [null, 5, 'x', {}, [99, -1, NaN, 'a', 1e9, 21], []]) assert.deepEqual(cleanGear(bad), [0, 0, 0, 0, 0, 0]);
});
test('no choice only adds: whatever is better in one thing is worse in another', () => {
  for (const s of Object.values(KINDS).filter((k) => k.mis)) { assert.equal(tuned(s), s); for (let m = 0; m < 3; m++) for (let x = 0; x < 4; x++) { const t = tuned(s, [0, 0, m, x, 0, 0]); assert.ok(t.mis <= 7 && t.flares >= 1 && t.flares <= 7, 'fits into the message'); for (const k of ['thrust', 'boost', 'corner', 'pitch', 'gmax', 'roll', 'hp', 'dmg']) assert.equal(t[k], s[k], k);
    if (x) { const up = [t.mis > s.mis, t.flares > s.flares, t.use > s.use], down = [t.flares < s.flares, t.slow > 1]; assert.ok(up.some(Boolean) && down.some(Boolean), EXTRA[x].name); } } }
  const [, near, far] = ARMS.map((a) => a.set), std = ARMS[0].set; assert.ok(near.lat > std.lat && near.far < std.far); assert.ok(far.far > std.far && far.lat < std.lat); assert.equal(tuned(KINDS.merani, [0, 0, 2, 3, 0, 0]), KINDS.merani, 'the old plane has no missiles to change');
});
test('the code carries the experience and notices a typing mistake', () => {
  for (const n of [0, 1, 699, 1220, 38950, 99999, 0xffffff]) { const c = pack(n); assert.match(c, /^[2-9A-Z]{3} [2-9A-Z]{3} [2-9A-Z]{3}$/); assert.equal(unpack(c), n); assert.equal(unpack(c.toLowerCase().replace(/ /g, '-')), n); }
  let tried = 0, passed = 0; for (let n = 0; n < 400; n++) { const c = pack(n * 97).replace(/ /g, ''); for (let i = 0; i < 9; i++) for (const d of 'A7Z') if (c[i] !== d) { tried++; if (unpack(c.slice(0, i) + d + c.slice(i + 1)) >= 0) passed++; } } assert.ok(passed / tried < .002, `${passed} of ${tried} wrong codes passed`); for (const bad of ['', 'ABC', 'III OOO 111', '222 222 22', 'ააა ბბბ გგგ', null]) assert.equal(unpack(bad), -1);
});
test('what a friend has chosen is the same on all computers, also for one who comes later', () => {
  const lab = new Lab({ seed: 21 }), h = lab.pc('ა', 0, { mode: 'ffa', bots: 3 }); h.m.open(); lab.run(200); const b = lab.pc('ბ'); b.m.enter(); lab.run(700); h.m.wear({ gear: [1, 4, 1, 2, 1, 20] }); b.m.wear({ kind: 'paskunji', gear: [6, 7, 2, 1, 3, 12] }); lab.run(700); assert.deepEqual(b.m.players[0].gear, [1, 4, 1, 2, 1, 20]); assert.deepEqual(h.m.players[1].gear, [6, 7, 2, 1, 3, 12]);
  assert.equal(h.m.start(), ''); lab.run(4000); const c = lab.pc('გ'); c.m.enter(); lab.run(3000); const L = (p) => p.m.sim.planes.map((q) => [q.id, q.spec.id, q.gear, q.spec.mis, q.spec.flares, q.spec.ms?.far].join()).sort().join(' '); assert.equal(L(b), L(h)); assert.equal(L(c), L(h)); assert.equal(b.m.sim.me.spec.mis, KINDS.paskunji.mis + 1); assert.equal(h.m.sim.by(b.m.sim.me.id).spec.ms.far, ARMS[2].set.far);
});
