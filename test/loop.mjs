// Several computers in one process, with their own clocks and a network that is late, uneven and loses packets. Time is simulated, so it runs fast.
import { readFileSync } from 'fs'; import { inflateRawSync } from 'zlib';
import { World, unpack, rng } from '../src/world.js'; import { Match } from '../src/match.js';
const map = unpack(new Uint8Array(inflateRawSync(readFileSync(new URL('../src/map.bin', import.meta.url)))));
export class Lab {
  constructor({ lag = 35, jit = 10, loss = .01, seed = 1 } = {}) { Object.assign(this, { lag, jit, loss, t: 0, q: [], R: rng(seed), rooms: new Map(), pcs: [], bytes: 0, n: 0 }); }
  at(ms, f) { this.q.push({ t: this.t + ms, n: this.n++, f }); }
  pc(name, look = 0, cfg) { const pc = { name, off: this.R() * 5e5, says: [], ends: [], world: new World(map.H, map.layers), acc: 0, on: true }, on = { room() {}, start(s) { pc.starts = (pc.starts || 0) + 1; for (const p of s.planes) if (p.mine && p.human) p.auto = true; if (s.me) s.wake(s.me); }, say: (x) => pc.says.push(x), end: (x) => pc.ends.push(x) }; pc.link = new Loop(this, pc); pc.m = new Match(pc.world, pc.link, { name, look, cfg }, on, () => this.t + pc.off, (f, ms) => this.at(ms, () => pc.on && f())); this.pcs.push(pc); return pc; }
  run(ms, each) { const end = this.t + ms, F = 1000 / 60; while (this.t < end) { const next = this.t + F; this.q.sort((a, b) => a.t - b.t || a.n - b.n); while (this.q.length && this.q[0].t <= next) { const e = this.q.shift(); this.t = Math.max(this.t, e.t); e.f(); if (this.q.length > 1 && this.q[0].t > this.q[1].t) this.q.sort((a, b) => a.t - b.t || a.n - b.n); } this.t = next; for (const pc of this.pcs) if (pc.on && !pc.frozen) { const m = pc.m, s = m.sim; if (s && m.phase === 'fight') { pc.acc += F / 1000; m.before(pc.acc); while (pc.acc >= 1 / 120) { s.step(1 / 120); pc.acc -= 1 / 120; } if (s.me) s.me.auto = true; (pc.ev ||= []).push(...s.ev.filter((e) => ['kill', 'over', 'spawn', 'launch', 'mend', 'flare'].includes(e.type)).map((e) => ({ t: this.t, type: e.type, id: e.p?.id, m: e.m?.id, tg: e.m?.tg.id, how: e.how, w: e.w }))); s.ev.length = 0; } m.after(); } each?.(); } }
  kill(pc) { pc.on = false; pc.link.dead = true; for (const [k, l] of this.rooms) if (l === pc.link) this.rooms.delete(k); for (const l of pc.link.C.values()) l.lostTo(pc.link); pc.link.C.clear(); }
}
class Loop {
  constructor(lab, pc) { this.lab = lab; this.pc = pc; this.C = new Map(); this.moves = true; this.on = {}; this.last = new Map(); this.n = 0; }
  host(gen) { this.lab.at(60, () => { if (this.dead) return; if (this.lab.rooms.has(gen)) return this.up ? null : this.on.fail?.('taken'); this.lab.rooms.set(gen, this); if (!this.up) { this.up = true; this.on.ready?.(); } }); }
  over(gen) { this.C.clear(); this.up = false; this.host(gen); }
  join(gen) { this.C.clear(); this.lab.at(200, () => { const h = this.lab.rooms.get(gen); if (!h || h.dead || this.cut || h.cut) return this.on.fail?.('room'); const id = ++h.n; h.C.set(id, this); this.C.set(0, h); this.idAt = id; h.on.join?.(id); this.on.ready?.(); }); }
  lostTo(l) { for (const [k, x] of this.C) if (x === l) { this.C.delete(k); this.lab.at(300, () => !this.dead && this.on.leave?.(k)); } }
  send(id, sure, make) { const to = this.C.get(id), L = this.lab; if (!to) return; const back = id ? 0 : this.idAt; if (this.cut || to.cut) return; if (!sure && L.R() < L.loss) return; let t = L.t + L.lag + L.R() * L.jit + (sure && L.R() < L.loss ? L.lag * 2.5 : 0); if (sure) { t = Math.max(t, (this.last.get(id) || 0) + .01); this.last.set(id, t); } L.at(t - L.t, () => { if (!to.dead && (back ? to.C.get(back) === this : to.C.get(0) === this)) make(to, back); }); }
  text(id, o) { const j = JSON.stringify(o); this.send(id, true, (to, b) => to.on.text(b, JSON.parse(j))); } data(id, b) { this.lab.bytes += b.byteLength; this.send(id, false, (to, k) => to.on.data(k, b)); }
  drop(id) { const to = this.C.get(id); this.C.delete(id); to?.lostTo(this); } close() { this.dead = true; for (const x of [...this.C.values()]) x.lostTo(this); this.C.clear(); for (const [k, l] of this.lab.rooms) if (l === this) this.lab.rooms.delete(k); }
}
