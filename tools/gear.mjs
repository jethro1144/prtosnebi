// Does a choice of missile or extra place add strength? Six bots of one jet, half with the choice and half without, long fights.
// Usage: node tools/gear.mjs <missile 0-2> <extra 0-3> [level] [jet] [seed] [fights]; ARM='{"lat":200}' tries other numbers for the missile
import { readFileSync } from 'fs'; import { inflateRawSync } from 'zlib'; import { World, unpack } from '../src/world.js'; import { Sim } from '../src/sim.js'; import { KINDS } from '../src/planes.js'; import { tuned, ARMS, EXTRA } from '../src/gear.js';
const m = unpack(new Uint8Array(inflateRawSync(readFileSync(new URL('../src/map.bin', import.meta.url))))), W = new World(m.H, m.layers), [, , mi = '1', ex = '0', level = 'normal', kind = 'elva', from = '1', fights = '10'] = process.argv;
if (process.env.ARM) Object.assign(ARMS[+mi].set, JSON.parse(process.env.ARM)); if (process.env.EXT) Object.assign(EXTRA[+ex], JSON.parse(process.env.EXT)); const G = [0, 0, +mi, +ex, 0, 0], K = [0, 0], D = [0, 0], M = [0, 0];
for (let seed = +from; seed < +from + +fights; seed++) { const s = new Sim(W, { human: false, bots: 6, mode: 'ffa', level, seed, goal: 9999 }); s.planes.forEach((p, i) => { p.side2 = (i + seed) % 2; p.spec = p.side2 ? tuned(KINDS[kind], G) : KINDS[kind]; p.fix(); s.wake(p); });
  while (s.t < 500) { s.step(1 / 60); s.over = null; for (const e of s.ev) if (e.type === 'kill') { D[e.p.side2]++; if (e.by && e.why !== 'ram') { K[e.by.side2]++; if (e.w === 'mis') M[e.by.side2]++; } } s.ev.length = 0; } }
console.log(JSON.stringify({ mi, ex, level, kind, K, D, M }));
