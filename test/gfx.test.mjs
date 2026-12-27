import test from 'node:test'; import assert from 'node:assert/strict';
import { pick, soft, inner, plainName, Pace, GFX, NAMES } from '../src/gfx.js';
const A = (v, n) => `ANGLE (${v}, ${n} Direct3D11 vs_5_0 ps_5_0, D3D11)`;
test('office cards get the light picture, strong ones the full one', () => {
  for (const n of ['Intel(R) UHD Graphics 630 (0x00003E92)', 'Intel(R) HD Graphics 4600 (0x00000412)', 'Intel(R) HD Graphics 520 (0x00001916)', 'Intel(R) UHD Graphics (0x00009A60)', 'Intel(R) Iris(R) Plus Graphics 640 (0x00005926)']) assert.equal(pick(A('Intel', n)), 'light', n);
  for (const n of ['AMD Radeon(TM) Graphics (0x00001638)', 'AMD Radeon(TM) Vega 8 Graphics (0x000015D8)', 'AMD Radeon(TM) R5 Graphics (0x00009874)', 'AMD Radeon HD 8400 / R3 Series (0x00009830)']) assert.equal(pick(A('AMD', n)), 'light', n);
  for (const n of ['NVIDIA GeForce GT 710 (0x0000128B)', 'NVIDIA GeForce GT 1030 (0x00001D01)', 'NVIDIA GeForce MX150 (0x00001D10)', 'NVIDIA GeForce MX250 (0x00001D13)', 'NVIDIA GeForce 940MX (0x0000134D)', 'NVIDIA GeForce 210 (0x00000A65)', 'NVIDIA Quadro K620 (0x000013BB)', 'NVIDIA Quadro P400 (0x00001CB3)']) assert.equal(pick(A('NVIDIA', n)), 'light', n);
  for (const n of ['NVIDIA GeForce RTX 3060 (0x00002504)', 'NVIDIA GeForce GTX 1050 Ti (0x00001C82)', 'NVIDIA GeForce GTX 1660 SUPER (0x000021C4)', 'NVIDIA GeForce GTX 970 (0x000013C2)', 'NVIDIA GeForce RTX 4060 Laptop GPU (0x000028E0)', 'NVIDIA GeForce RTX 2070 (0x00001F02)', 'NVIDIA GeForce GTX 980']) assert.equal(pick(A('NVIDIA', n)), 'high', n);
  assert.equal(pick(A('AMD', 'AMD Radeon RX 580 Series (0x000067DF)')), 'high'); assert.equal(pick(A('AMD', 'AMD Radeon 780M Graphics (0x000015BF)')), 'low'); assert.equal(pick(A('Intel', 'Intel(R) Iris(R) Xe Graphics (0x00009A49)')), 'low'); assert.equal(pick(A('Intel', 'Intel(R) Arc(TM) A750 Graphics (0x000056A1)')), 'mid');
  assert.equal(pick(''), 'high'); assert.equal(pick('Mozilla'), 'high'); assert.equal(pick('Mali-G57'), 'light'); assert.equal(pick('ANGLE (Intel, Intel(R) HD Graphics 400 Direct3D11 vs_5_0 ps_5_0), or similar'), 'light');
});
test('drawing without a card is recognised', () => { for (const n of ['ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)']) { assert.ok(soft(n), n); assert.equal(pick(n), 'light'); } assert.ok(!soft(A('NVIDIA', 'NVIDIA GeForce RTX 3060 (0x00002504)'))); });
test('the size of the inner picture', () => {
  assert.deepEqual(inner('light', 1920, 1080), [1280, 720]); assert.deepEqual(inner('light', 1366, 768), [1280, 720]); assert.deepEqual(inner('light', 1024, 640), [1024, 640]); assert.deepEqual(inner('light', 2560, 1440, 2), [1280, 720]); assert.deepEqual(inner('light', 1920, 1080, 1, .55), [704, 396]);
  assert.deepEqual(inner('low', 1920, 1080), [1440, 810]); assert.deepEqual(inner('mid', 1920, 1080, 2), [1920, 1080]); assert.deepEqual(inner('high', 1920, 1080), [1920, 1080]); assert.deepEqual(inner('high', 1920, 1080, 2), [2880, 1620]); assert.deepEqual(inner('high', 10, 10), [64, 64]);
});
test('the name for the settings screen', () => { assert.equal(plainName(A('Intel', 'Intel(R) UHD Graphics 630 (0x00003E92)')), 'Intel UHD Graphics 630'); assert.equal(plainName(A('NVIDIA', 'NVIDIA GeForce RTX 3060 (0x00002504)')), 'NVIDIA GeForce RTX 3060'); assert.equal(plainName('Mali-G57'), 'Mali-G57'); assert.equal(plainName(''), ''); });
const drive = (p, fps, sec, auto) => { const out = []; for (let t = 0; t < sec * 1000; t += 1000 / fps) { const r = p.add(1000 / fps, auto); if (r) out.push(r); } return out; };
test('a slow card: first a smaller picture, then the light one, but only when the picture chose itself', () => {
  assert.deepEqual(drive(new Pace(), 60, 60, .8), []); assert.deepEqual(drive(new Pace(), 40, 8, .8).slice(0, 3), ['size', 'size', 'light']); assert.deepEqual(drive(new Pace(), 40, 12, .56).slice(0, 5), ['size', 'size', 'size', 'size', 'light'], 'a card that should be strong gets more chances'); assert.equal(drive(new Pace(), 15, 3, .56)[0], 'light'); let p = new Pace(); assert.ok(drive(p, 20, 40, false).every((x) => x === 'size')); assert.equal(p.scale, .55);
  p = new Pace(); drive(p, 45, 2.1, false); assert.ok(p.scale < 1); drive(p, 60, 60, false); assert.equal(p.scale, 1, 'comes back when the trouble was short'); p.reset(); assert.equal(p.scale, 1);
  p = new Pace(); let ups = 0, was = 1; for (let i = 0; i < 600; i++) { drive(p, p.scale > .9 ? 45 : 60, 1, false); if (p.scale > was) ups++; was = p.scale; } assert.ok(ups <= 5, `${ups} jumps in ten minutes on a card that is a little too slow`);
  p = new Pace(); drive(p, 30, 1, .8); assert.deepEqual(drive(p, 60, 5, .8), [], 'one bad second changes nothing');
});
test('every picture has a name', () => { assert.deepEqual(Object.keys(NAMES), ['auto', ...Object.keys(GFX)]); });
