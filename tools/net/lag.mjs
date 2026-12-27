// What does the delay do to a dogfight? Real bot fights are replayed as a friend would see them: 30 updates a second, late, uneven, some lost.
// Error = distance between where the plane is drawn on the friend's screen and where it really is at that moment.
import { readFileSync } from 'fs'; import { inflateRawSync } from 'zlib'; import { Vector3 as V } from 'three';
import { World, unpack, rng } from '../../src/world.js'; import { Sim } from '../../src/sim.js';
const m = unpack(new Uint8Array(inflateRawSync(readFileSync(new URL('../../src/map.bin', import.meta.url))))), W = new World(m.H, m.layers), dt = 1 / 60, tracks = [];
for (let seed = 1; seed <= 3; seed++) { const s = new Sim(W, { human: false, bots: 8, level: 'normal', seed }); const T = s.planes.map(() => []); while (s.t < 90) { s.step(dt); s.ev.length = 0; s.planes.forEach((p, i) => T[i].push(p.dead ? null : { p: p.p.clone(), v: p.v.clone() })); } tracks.push(...T); }
for (const [name, lag, jit, loss] of [['direct, same city', 15, 5, .005], ['direct, two providers', 35, 10, .01], ['through Germany', 150, 15, .01], ['bad Wi-Fi, direct', 60, 40, .05]]) {
  const R = rng(5), E = []; for (const T of tracks) { const got = []; for (let i = 0; i < T.length; i += 2) if (T[i] && R() > loss) got.push({ i, at: i * dt * 1000 + lag + R() * jit }); let g = 0, last = null, off = new V(), shown = new V(), was = null;
    for (let i = 0; i < T.length; i++) { while (g < got.length && got[g].at <= i * dt * 1000) last = got[g++]; if (!T[i] || !last || !T[last.i] || i - last.i > 40) { was = null; continue; } const guess = (n) => { const L = T[n.i], P = T[n.i - 2], age = (i - n.i) * dt, a = P ? L.v.clone().sub(P.v).divideScalar(2 * dt) : new V(); return L.p.clone().addScaledVector(L.v, age).addScaledVector(a, Math.min(age, .12) ** 2 * .5 + Math.max(0, age - .12) * .12); }, x = guess(last);
      if (was && last !== was && T[was.i]) off.add(guess(was)).sub(x);  // the picture never jumps: the difference melts away
      if (!was) off.set(0, 0, 0); off.multiplyScalar(Math.exp(-dt / .08)); was = last; shown.copy(x).add(off); E.push(shown.distanceTo(T[i].p)); } }
  E.sort((a, b) => a - b); console.log(`${name.padEnd(22)} ${String(lag).padStart(3)} ms: middle ${E[E.length >> 1].toFixed(1)} m, worst 5% over ${E[E.length * .95 | 0].toFixed(1)} m, drawn on the plane itself (under 4 m) ${(E.filter((x) => x < 4).length / E.length * 100).toFixed(0)}% of the time`);
}
for (const n of [8, 12, 16]) { const s = new Sim(W, { human: false, bots: n, level: 'hard', seed: 2 }), a = performance.now(); let k = 0; while (s.t < 40) { s.step(1 / 120); s.ev.length = 0; k++; } console.log(`${n} planes: ${((performance.now() - a) / k).toFixed(3)} ms per step, ${((performance.now() - a) / 40 / 10).toFixed(1)}% of one core`); }
