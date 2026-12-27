// The rules of the fight: flight, guns, damage by parts, bots, score. No drawing and no sound here.
import { Vector3 as V, Quaternion as Q } from 'three';
import { clamp, lerp, sstep, rng, R_WARN, R_END, CEIL, MOUNT } from './world.js';
import { think } from './bot.js';
import { MERANI, KINDS, ERAS, era, fits } from './planes.js';
import { tuned, cleanGear } from './gear.js';
import { arm, weapons, missiles, sees } from './missile.js';

export const G = 9.81, WIN = 10, TIME = 360, MAX = 16;
// in a deathmatch the tower names the ace every two minutes
export const CALL = 120;
// seconds on the ground after a fall: a person, a bot, and the moment from which a person may come back with a key
export const BACK = { person: 1.5, bot: 2.8, key: .35 };
export const PARTS = ['eng', 'wl', 'wr', 'tail', 'hull'];
export { MERANI };
export const TANK = .45; // below this share of the body's health the fuel tank burns
// the bots. fire: seconds between their missiles; see: how early they turn away from one, flare: how early they drop a flare (s before it comes), wit: how often they think of it
export const LEVELS = { easy: { err: .03, turn: .74, range: 600, react: .42, lead: .9, dodge: .45, hit: .5, soft: 1.35, fire: 55, salvo: 0, see: 1.3, flare: .9, wit: .5, hide: 0, brake: 0, pull: 0 }, normal: { err: .016, turn: .87, range: 800, react: .28, lead: .97, dodge: .75, hit: .75, soft: 1.2, fire: 17, salvo: .35, see: 1.9, flare: 1.5, wit: .7, hide: .45, brake: .5, pull: 0 }, hard: { err: .008, turn: 1, range: 920, react: .15, lead: 1, dodge: 1, hit: 1, soft: 1, fire: 9, salvo: .75, see: 2, flare: 1.7, wit: .75, hide: .8, brake: 1, pull: .5 } };
export const NAMES = ['ელვარე', 'გრიგალი', 'ნიავი', 'ზვირთი', 'მეხი', 'ქარბუქი', 'ალმასი', 'შევარდენი'];
// Help with aiming. cone: how far from the nose the guns can follow the cross (radians); how many metres around the mark count as "on it" is in planes.js (wide);
// stay: how much the aim turns together with the mark; pull: how much the guns correct the last bit.
export const AIM = { cone: .08, stay: .4, pull: .7 };
// The hands of the pilot. hold: near an enemy the bank stays where the turn left it (seconds it stays after the last one), calm: how fast the wings go level when nobody is near;
// pull: S pulls the nose up and W pushes it down this many times harder than the mouse, paid with speed; brake: what Ctrl takes off (m/s² at full speed, times the pace of the plane)
export const HANDS = { hold: 1.5, calm: .22, pull: 1.3, brake: 28 };

// Who flies: people and bots with their teams. ffa = everyone alone, coop = people against bots, teams = two sides, bots even them out.
// In a modern fight everybody flies a jet, in a classic one the P-51.
export function roster(mode, people, bots, age = 'new') {
  const L = people.map((p, i) => ({ id: i, owner: p.id, name: p.name, look: p.look, gear: p.gear, kind: fits(age, p.kind), human: true, team: mode === 'ffa' ? i : mode === 'coop' ? 0 : p.team ? 1 : 0 })), used = new Set(L.map((p) => p.look)), free = [1, 2, 3, 4, 5, 6, 7, 0].filter((k) => !used.has(k)); if (!free.length) free.push(1);
  for (let i = 0; i < evenBots(mode, people.length, bots) && L.length < MAX; i++) { const n = [0, 1].map((t) => L.filter((p) => p.team === t).length); L.push({ id: L.length, owner: 0, name: NAMES[i % NAMES.length], look: free[i % free.length], gear: [i % 7, [0, 1, 0, 2, 3, 0, 1, 2][i % 8]], kind: ERAS[era(age)][(i + 1) % ERAS[era(age)].length], human: false, team: mode === 'ffa' ? L.length : mode === 'coop' ? 1 : n[1] <= n[0] ? 1 : 0 }); } return L;
}
// two teams are never one plane short: with an odd number in the air one more bot comes (or one stays at home, when there are eight)
export const evenBots = (mode, people, bots) => mode !== 'teams' || !bots || (people + bots) % 2 === 0 ? bots : bots < 8 ? bots + 1 : bots - 1;
// is the ground coming? 0 = no, 1 = flat ground below, 2 = a wall ahead (told about earlier, because one has to turn away from it). Looks along the flight, along its bend, and where the mouse asks to go
export function ahead(W, p) {
  const v = p.speed, A = p.ctl.aim; for (const t of [.35, .7, 1.05, 1.4, 1.75, 2.1, 2.8, 3.5]) for (const k of [0, 1, 2]) { if (k && t > (k === 1 ? 1.8 : 2.9)) continue; const h = k === 1 ? t * t / 2 : 0, u = k === 2 ? Math.min(t, .6) : t, w = k === 2 ? (t - u) * v : 0, x = p.p.x + p.v.x * u + p.a.x * h + A.x * w, y = p.p.y + p.v.y * u + p.a.y * h + A.y * w, z = p.p.z + p.v.z * u + p.a.z * h + A.z * w, g = W.ground(x, z), wall = g > p.p.y - 40; if (y < g + 6 && (wall || !k && t < 2.2)) return wall ? 2 : 1; } return 0;
}
// how many kills end the fight; a deathmatch (ffa) has no such number, it always lasts six minutes
export const goalFor = (mode, n) => mode === 'ffa' ? 0 : WIN + 5 * Math.max(0, (mode === 'coop' ? n : Math.ceil(n / 2)) - 1);

// who is better: more kills, then fewer falls, then who had this number of kills first
export const rank = (a, b) => b.kills - a.kills || a.deaths - b.deaths || a.killT - b.killT || a.id - b.id;

const a = new V(), b = new V(), c = new V(), d = new V(), e = new V(), qi = new Q(), dq = new Q();
export const fwd = (q, o) => o.set(0, 0, -1).applyQuaternion(q);

export class Plane {
  constructor(id, name, spec, human) { this.id = id; this.name = name; this.spec = spec; this.human = human; this.team = id; this.look = 0; this.owner = 0; this.mine = true; this.life = 0; this.net = null; this.a = new V(); this.ld = new V(); this.aimed = false; this.p = new V(); this.p0 = new V(); this.v = new V(0, 0, -100); this.q = new Q(); this.q0 = new Q(); this.w = new V(); this.hp = {}; this.ctl = { aim: new V(0, 0, -1), roll: 0, fire: false, boost: false, thr: 1, pull: false, brake: false, hard: false }; this.busy = 0; this.hid = new Set(); this.hidT = 0; this.kills = 0; this.deaths = 0; this.hits = 0; this.shots = 0; this.assists = 0; this.killT = 0; this.dealt = 0; this.ai = {}; this.dmgBy = new Map(); this.fix(); }
  fix() { arm(this); this.lastW = 'gun'; this.save = this.spec.save || 0; this.burnT = 0; for (const k of PARTS) this.hp[k] = this.spec.hp[k]; this.fire = 0; this.dead = false; this.gone = false; this.heat = 0; this.hot = false; this.gunT = 0; this.boost = 1; this.boostWait = 0; this.boosting = false; this.shield = 3; this.dry = false; this.firing = false; this.lock = null; this.fl = null; this.a.set(0, 0, 0); this.sinceHit = 99; this.g = 1; this.dmgBy.clear(); this.torn = ''; this.cloud = false; }
  get speed() { return this.v.length(); }
  get health() { let s = 0, m = 0; for (const k of PARTS) { s += Math.max(0, this.hp[k]); m += this.spec.hp[k]; } return s / m; }
  loss(k) { return 1 - clamp(this.hp[k] / this.spec.hp[k]); }
}

// how long a shot needs to meet the target, in the frame of the shooter
export function meet(from, fv, to, tv, speed) {
  const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z, u = tv.x - fv.x, v = tv.y - fv.y, w = tv.z - fv.z, A = u * u + v * v + w * w - speed * speed, B = 2 * (x * u + y * v + z * w), C = x * x + y * y + z * z, D = B * B - 4 * A * C; if (D < 0) return -1; const s = Math.sqrt(D), t1 = (-B - s) / (2 * A), t2 = (-B + s) / (2 * A), t = Math.min(t1 > 0 ? t1 : 1e9, t2 > 0 ? t2 : 1e9); return t < 1e8 ? t : -1;
}
export function leadPoint(p, t, o, k = 1) { const s = meet(p.p, p.v, t.p, t.v, p.spec.gun.speed); return s < 0 ? null : (o.copy(t.v).sub(p.v).multiplyScalar(s * k).add(t.p), s); }

// the same point with the target's turn in it: this is what the pilot sees as the yellow mark
export function aimPoint(p, t, o) { let s = leadPoint(p, t, o); if (s < 0) return -1; for (let k = 0; k < 3; k++) { o.copy(t.v).sub(p.v).multiplyScalar(s).add(t.p).addScaledVector(t.a, .42 * s * s); s = o.distanceTo(p.p) / p.spec.gun.speed; } return s; }

// keeps the cross near the mark once it is on it: the aim turns with the mark halfway, the mouse does the rest
const l0 = new V(), qa = new Q(), qb = new Q();
export function follow(p, P, aim, up, k = AIM.stay) { const q = p.lock; if (!q) { p.fl = null; return; } l0.copy(p.ld); if (p.fl === q) { qa.setFromUnitVectors(p.fd, l0); qb.identity().slerp(qa, k); aim.applyQuaternion(qb).normalize(); up.applyQuaternion(qb); } else p.fd = new V(); p.fl = q; p.fd.copy(l0); }

export class Sim {
  // auth: this computer keeps the score, the clock and the pick-ups. In a game with friends only the host does.
  constructor(world, { mode = 'ffa', level = 'normal', bots = 4, seed = 1, human = true, name = 'შენ', look = 0, kind = '', gear = null, age = 'new', list = null, goal = 0, auth = true, net = false } = {}) {
    this.world = world; this.mode = mode; this.age = era(age); this.lev = level; this.level = LEVELS[level]; this.R = rng(seed); this.t = 0; this.clk = 0; this.ev = []; this.shots = []; this.mis = []; this.fla = []; this.over = null; this.planes = []; this.auth = auth; this.net = net; this.me = null; this.goal = goal || goalFor(mode, 1); this.ace = null; this.called = 0;
    for (const o of world.orbs) o.t = 0; const L = list || roster(mode, human ? [{ id: 0, name, look, gear, kind, team: 0 }] : [], bots, age); for (const d of L) this.add(d); if (human && !list) this.me = this.planes[0];
    if (!net || auth) { const n = {}; this.planes.forEach((p, i) => { const k = n[p.team] = (n[p.team] || 0) + 1; this.spawn(p, mode === 'ffa' ? i / this.planes.length * 6.283 + .6 : .6 + p.team * Math.PI + (k % 2 ? 1 : -1) * (k >> 1) * .2); }); }
  }
  add(d) { const g = cleanGear(d.gear), p = new Plane(d.id, d.name, tuned(KINDS[d.kind] || KINDS[fits(this.age, '')], g), d.human); p.gear = g; p.team = d.team; p.look = d.look; p.owner = d.owner; p.mine = d.mine ?? true; this.wake(p); this.planes.push(p); return p; }
  wake(p) { p.ai = { next: 0, mode: 'fly', until: 0, ph: this.R() * 100, tgt: null, hand: .86 + .2 * this.R() }; }
  by(id) { return this.planes.find((p) => p.id === id) || null; }
  // score of a side: in a free fight everybody is a side
  points(team) { let n = 0; for (const p of this.planes) if (p.team === team) n += p.kills; return n; }
  // the ace of a deathmatch: the best one so far, as soon as anybody has brought somebody down. Every computer finds the same one from the same numbers
  lead() {
    if (this.mode !== 'ffa' || this.over) return; let A = null; for (const p of this.planes) if (p.kills > 0 && (!A || rank(p, A) < 0)) A = p; if (A !== this.ace) { this.ace = A; if (A) this.emit('ace', { p: A }); }
    const k = Math.floor(this.t / CALL); if (k > this.called) { this.called = k; if (this.t - k * CALL < 3 && this.t < TIME) this.emit('call', { p: this.ace }); }
  }
  emit(type, o) { this.ev.push({ type, ...o }); }
  spawn(p, an = null) {
    if (an === null) { let best = 0, bd = -1; for (let i = 0; i < 12; i++) { const k = i / 12 * 6.283, x = Math.cos(k) * 2900, z = Math.sin(k) * 2300; let m = 1e9; for (const q of this.planes) if (q !== p && !q.dead && q.team !== p.team) m = Math.min(m, Math.hypot(q.p.x - x, q.p.z - z)); m = Math.min(m, 2600) + this.R() * 500; if (m > bd) { bd = m; best = k; } } an = best; }
    if (p.dead && !p.gone) this.emit('boom', { at: p.p.clone(), v: p.v.clone(), p, air: true }); // the wreck does not simply vanish
    const first = this.t === 0; p.fix(); p.life = p.life + 1 & 255; p.p.set(Math.cos(an) * 2900, 0, Math.sin(an) * 2300); let top = 0; for (let r = 1; r > 0; r -= .1) top = Math.max(top, this.world.ground(p.p.x * r, p.p.z * r) - 1200 * (1 - r)); p.p.y = Math.max(620, top + 220) + this.R() * 120;
    // at the start both sides fly to the same shore of the lake; later everybody comes back towards the nearest enemy, but always past the mountain
    let gx = MOUNT.x, gz = MOUNT.z, bd = 1e9; for (let i = 0; i < 12; i++) { const k = i / 12 * 6.283, x = MOUNT.x + Math.cos(k) * 1900, z = MOUNT.z + Math.sin(k) * 1900, dx = x - p.p.x, dz = z - p.p.z, L = Math.hypot(dx, dz), u = clamp(((MOUNT.x - p.p.x) * dx + (MOUNT.z - p.p.z) * dz) / L / L), off = Math.hypot(p.p.x + dx * u - MOUNT.x, p.p.z + dz * u - MOUNT.z); if (off < 1500 || L < 500) continue; let m = 0; if (first) m = Math.hypot(x - MOUNT.x, z - MOUNT.z - 1900) + L * .1; else { m = 9e3; for (const q of this.planes) if (q !== p && !q.dead && q.team !== p.team) m = Math.min(m, Math.hypot(q.p.x - x, q.p.z - z)); } if (m < bd) { bd = m; gx = x; gz = z; } }
    a.set(gx - p.p.x, 0, gz - p.p.z).normalize(); p.v.copy(a).multiplyScalar(p.spec.cruise); p.q.setFromUnitVectors(b.set(0, 0, -1), a); if (Math.abs(a.z - 1) < .001) p.q.setFromAxisAngle(b.set(0, 1, 0), Math.PI); { const h = Math.atan2(-a.x, -a.z); p.q.setFromAxisAngle(b.set(0, 1, 0), h); }
    p.w.set(0, 0, 0); p.p0.copy(p.p); p.q0.copy(p.q); p.ctl.aim.copy(a); p.ctl.thr = 1; p.ai.tgt = null; p.ai.mode = 'fly'; p.ai.mt = this.t + this.level.fire * (.3 + .7 * this.R()); this.emit('spawn', { p });
  }
  step(dt) {
    if (this.over && !this.net) dt *= .35; this.t += dt; this.clk += dt * 1000; const L = this.planes;
    for (const p of L) {
      p.p0.copy(p.p); p.q0.copy(p.q); if (p.dead) { this.wreck(p, dt); continue; } e.copy(p.v);
      if (p.mine) { if (!p.human || p.auto) { think(this, p, dt); if (p.auto === 'calm') p.ctl.fire = false; } this.fly(p, dt); if (!p.dead) { this.guns(p, dt); weapons(this, p, dt); } }
      else { this.pose?.(p, dt); p.sinceHit += dt; p.cloud = this.world.inCloud(p.p); p.g = 1 + p.w.x * p.speed / G * 58 / p.spec.gmax; this.ghost(p, dt); }
      p.a.lerp(e.sub(p.v).divideScalar(-dt).clampLength(0, p.spec.gmax * 1.23), 1 - Math.exp(-dt / .12)); // how the path bends, for the mark ahead of it
    }
    this.bullets(dt); if (this.mis.length || this.age === 'new') missiles(this, dt);
    if (this.auth) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const p = L[i], q = L[j]; if (!p.dead && !q.dead && p.p.distanceToSquared(q.p) < 90 && !(p.shield > 0 || q.shield > 0)) { p.mine ? this.kill(p, q, 'ram') : this.ram?.(p, q); q.mine ? this.kill(q, p, 'ram') : this.ram?.(q, p); } }
    this.world.orbs.forEach((o, i) => { if (o.t > 0) { o.t -= dt; return; } for (const p of L) if (p.mine && !p.dead && (p.p.x - o.x) ** 2 + (p.p.y - o.y) ** 2 + (p.p.z - o.z) ** 2 < p.spec.grab ** 2) { if (this.auth) this.take(i, p); else this.ask?.(i, p); break; } });
    this.lead(); if (this.auth && !this.over) { const top = L.reduce((m, p) => rank(p, m) < 0 ? p : m, L[0]); let team = top.team, n = top.kills; if (this.mode !== 'ffa') for (const t of [0, 1]) if (this.points(t) > n || t === 0) { n = this.points(t); team = t; } if (this.goal && n >= this.goal || this.t > TIME) this.end(team, top); }
  }
  end(team, top) { if (this.mode === 'ffa') this.ace = top.kills > 0 ? top : null; this.over = { team, top, t: this.t }; this.emit('over', { team, top }); this.onOver?.(this.over); }
  take(i, p) { const o = this.world.orbs[i]; o.t = 22; if (p.mine) { if (o.type === 'fix') { for (const k of PARTS) p.hp[k] = p.spec.hp[k]; p.fire = 0; } else { p.boost = 1; p.boostWait = 0; p.dry = false; p.heat = 0; p.hot = false; } } this.emit('orb', { p, o }); this.onTake?.(i, p); }
  fly(p, dt) {
    const s = p.spec, K = p.ctl, W = this.world, v = Math.max(1, p.speed), R = Math.hypot(p.p.x, p.p.z), aim = d.copy(K.aim); p.out = R > R_WARN; if (R > R_END) { aim.set(-p.p.x / R, .06, -p.p.z / R).normalize(); K.aim.lerp(aim, 1 - Math.exp(-dt * 3)).normalize(); }
    p.sinceHit += dt; p.shield = Math.max(0, p.shield - dt); p.cloud = W.inCloud(p.p);
    // an empty boost tank fills by itself, also while the key is still held; a new press or a full tank starts it again
    if (!K.boost) p.dry = false; p.boosting = K.boost && !K.brake && !p.dry && p.boost > 0 && p.hp.eng > 0; if (p.boosting) { p.boost = Math.max(0, p.boost - dt / s.use); p.boostWait = 1.1; if (p.boost === 0) { p.dry = true; p.boostWait = .3; } } else if ((p.boostWait -= dt) < 0) { p.boost = Math.min(1, p.boost + dt / s.fill); if (p.boost === 1) p.dry = false; }
    if (p.human && !p.auto) this.around(p, dt); else if (p.hid.size) p.hid.clear(); this.wings(p, dt, aim);
    p.p.addScaledVector(p.v, dt);
    if (p.fire > 0) { p.fire -= dt; this.hurt(p, 'hull', 4.5 * dt, null, null, true); if (p.save > 0 && !p.dead && (p.burnT = (p.burnT || 0) + dt) > 1.4) { p.save--; p.fire = p.burnT = 0; if (p.hp.eng <= 0) p.hp.eng = p.spec.hp.eng * .4; this.emit('saved', { p }); } }
    // the ground: a flat touch only scrapes, a steep one ends the flight
    const g = W.ground(p.p.x, p.p.z), tw = W.tower(p.p, 2.5); p.agl = p.p.y - g;
    if (!p.dead && p.agl < 2.6) { W.normal(p.p.x, p.p.z, c); const into = -p.v.dot(c); if (into > 21) return this.kill(p, null, 'ground'); p.p.y = g + 2.7; if (into > 0) { p.v.addScaledVector(c, into * 1.35); if (into > 3) { this.hurt(p, 'hull', into * 1.6, null, p.p); this.emit('scrape', { p }); } p.q.premultiply(dq.setFromAxisAngle(b.crossVectors(fwd(p.q, a), c).normalize(), .05)); } }
    if (!p.dead && tw) this.kill(p, null, 'ground');
  }
  // what the hands and the eyes of a person need to know: is anybody near, who is behind a mountain, is the ground coming
  around(p, dt) {
    p.busy = Math.max(0, p.busy - dt); if ((p.hidT -= dt) < 0) { p.hidT = .1; p.hid.clear(); for (const q of this.planes) { if (q === p || q.dead || q.team === p.team) continue; if (!sees(this.world, p.p, q.p)) p.hid.add(q); else if (q.p.distanceTo(p.p) < p.spec.sight * .95) p.busy = HANDS.hold; } } if (p.firing || p.sinceHit < 2 || p.spike > 0) p.busy = HANDS.hold;
    p.low = false; if (p.ctl.pull) for (const t of [.6, 1.3, 2.1]) if (this.world.ground(p.p.x + p.v.x * t, p.p.z + p.v.z * t) > p.p.y + p.v.y * t - 12) p.low = true;
  }
  // real flight: height, speed and lift
  wings(p, dt, aim) {
    const s = p.spec, K = p.ctl, v = Math.max(1, p.speed);
    // the instructor: turns the nose towards the aim, the way the mouse asks
    const t = aim.applyQuaternion(qi.copy(p.q).conjugate()), ang = Math.acos(clamp(-t.z, -1, 1)), phi = Math.atan2(t.x, t.y), pe = Math.atan2(t.y, -t.z), ye = Math.atan2(t.x, Math.max(.05, -t.z));
    const rt = a.set(1, 0, 0).applyQuaternion(p.q), up = b.set(0, 1, 0).applyQuaternion(p.q), bank = Math.atan2(-rt.y, up.y), dive = K.push && !K.pull, push = t.y < 0 && ang < .42 && Math.abs(phi) > 2.2, keep = p.human && !p.auto && p.busy > 0, w = push ? 0 : keep ? sstep(.015, .11, ang) : sstep(.05, .3, ang), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    const lossW = (p.loss('wl') + p.loss('wr')) / 2, tail = 1 - .6 * p.loss('tail') ** 1.5, auth = clamp((v - 14) / (s.corner - 14), .16, 1) * tail, skill = p.human ? 1 : lerp(.92, 1, this.level.turn);
    let roll = K.roll ? K.roll * s.roll : K.pull && !p.low || dive ? 0 : clamp(4.2 * (p.low ? -bank : lerp(keep ? 0 : wrap(clamp(ye * 2.6, -1.1, 1.1) - bank) * (p.human && !p.auto ? HANDS.calm : .75), phi, w)), -s.roll, s.roll); // S near the ground turns the wings level first, so it always pulls away from it
    roll = roll * Math.min(1, auth * 1.25) + (p.loss('wl') ** 2 - p.loss('wr') ** 2) * -.62;
    const wm = (K.pull || K.hard ? HANDS.pull : 1) * Math.min(s.pitch * auth, s.gmax * (1 - .4 * lossW) / v) * (p.human || p.ai.panic ? 1 : this.level.turn * p.ai.hand), pull = t.y < 0 && !push ? (ang > .42 ? 0 : 1) : 1; const pitch = K.pull ? p.low && up.y < .3 ? 0 : wm : dive ? -s.push * HANDS.pull * auth : clamp(5 * pe * pull, -s.push * auth, wm), yaw = clamp(3.2 * ye, -s.yaw, s.yaw) * auth * (1 - .9 * w);
    const k1 = 1 - Math.exp(-dt / .1), k2 = 1 - Math.exp(-dt / .075); p.w.x += (pitch - p.w.x) * k1; p.w.y += (-yaw - p.w.y) * k1; p.w.z += (-roll * skill - p.w.z) * k2;
    const m = p.w.length(); if (m > 1e-6) p.q.multiply(dq.setFromAxisAngle(c.copy(p.w).divideScalar(m), m * dt)).normalize();
    // energy: height, speed and hard turns are paid from one purse
    const f = fwd(p.q, a), n = b.copy(p.v).divideScalar(v), L = clamp((v / s.stall) ** 2, 0, 1); p.stall = v < s.stall * 1.12;
    const eng = (p.hp.eng <= 0 ? .3 : 1 - .35 * p.loss('eng')) * (1 - .75 * sstep(CEIL - 500, CEIL, p.p.y)), lat = Math.abs(p.w.x) * v; p.g = 1 + (p.w.x * v) / G * 58 / s.gmax;
    let sp = v + (K.thr * s.thrust * eng + (p.boosting ? s.boost : 0) - (K.brake && v > s.stall * 1.45 ? HANDS.brake * s.pace * (v / (146 * s.pace)) ** 1.5 : 0) - s.cd * v * v * (1 + .5 * lossW) - s.ci * lat * lat - G * 1.12 * n.y) * dt; sp = clamp(sp, 12, s.vmax);
    n.lerp(f, 1 - Math.exp(-dt * 3.4 * clamp(v / 90 / s.pace, .25, 1.4))); n.y -= G * (1 - L) * dt / v * 1.6; n.normalize(); p.v.copy(n).multiplyScalar(sp); if (L < 1) { c.crossVectors(f, b.set(0, -1, 0)); if (c.lengthSq() > 1e-4) p.q.premultiply(dq.setFromAxisAngle(c.normalize(), .5 * (1 - L) * dt)); }
  }
  // simple aiming: hold the cross on the yellow mark, where the enemy will be when the bullets get there
  sight(p) { p.lock = null; const far = p.spec.sight / 1050; let bx = 1; for (const q of this.planes) { if (q === p || q.dead || q.team === p.team || q.shield > 0) continue; const r = q.p.distanceTo(p.p); if (r > p.spec.sight || q.cloud && r > 260 || p.hid.has(q) || aimPoint(p, q, c) < 0) continue; c.sub(p.p).normalize(); const w = p.spec.wide, x = c.angleTo(p.ctl.aim) / clamp(w / r, w / 680 / far, .13); if (x < bx) { bx = x; p.lock = q; p.ld.copy(c); } } }
  guns(p, dt) {
    const pilot = p.human && !p.auto, f = fwd(p.q, a), K = p.ctl, g = p.spec.gun, cone = pilot ? AIM.cone : .05, off = f.angleTo(K.aim); if (pilot) this.sight(p); p.aimed = off < cone;
    p.gunT -= dt; const on = K.fire && !p.hot; p.firing = on; if (!on) { p.heat = Math.max(0, p.heat - g.cool * dt); if (p.heat < .25) p.hot = false; p.gunT = Math.max(p.gunT, 0); return; }
    p.heat += g.heat * dt; if (p.heat >= 1) { p.heat = 1; p.hot = true; this.emit('hot', { p }); } p.shield = 0;
    const dir = b.copy(f).lerp(K.aim, off < cone ? 1 : cone / off).normalize(); if (pilot && p.lock && f.angleTo(p.ld) < cone * 1.1) dir.lerp(p.ld, AIM.pull).normalize(); this.shoot(p, dir, 1.25 - (p.human ? .25 : 0));
  }
  // planes that fly on another computer: their bullets are only for the eye here
  ghost(p, dt) { p.gunT -= dt; if (!p.firing) { p.gunT = Math.max(p.gunT, 0); return; } this.shoot(p, b.copy(p.ctl.aim), 1, true); }
  shoot(p, dir, wide, ghost = false) {
    const g = p.spec.gun; while (p.gunT <= 0) { p.gunT += 1 / g.rate; const m = p.spec.muzzles[p.side = ((p.side | 0) + 1) % p.spec.muzzles.length]; if (!ghost) p.shots++; const o = new V(...m).applyQuaternion(p.q), x = new V().copy(dir).multiplyScalar(430).sub(o).normalize(), sp = g.spread * wide; x.x += (this.R() + this.R() - 1) * sp; x.y += (this.R() + this.R() - 1) * sp; x.z += (this.R() + this.R() - 1) * sp; o.add(p.p); this.shots.push({ p: o, v: x.multiplyScalar(g.speed).add(p.v), t: g.life, by: p, dmg: g.dmg, o: o.clone(), thru: this.R() < .5, ghost }); this.emit('shot', { p, side: p.side }); }
  }
  bullets(dt) {
    const L = this.shots; let n = 0; for (const s of L) { let hit = false; for (const p of this.planes) { if (p === s.by || p.dead || p.team === s.by.team) continue; if (s.ghost && p.mine) continue; const r = this.touch(s, p, dt); if (!r) continue; hit = true; if (s.ghost) { this.emit('spark', { p, at: r.at }); break; } if (p.shield > 0) { this.emit('ping', { p, at: r.at }); break; } s.by.hits++; const n = s.dmg * (p.human && !s.by.human ? this.level.hit : !p.human && s.by.human && this.age === 'new' ? this.level.soft : 1); this.emit('hit', { p, by: s.by, at: r.at, part: r.part, n: this.deal(s.by, this.worth(p, r.part, n)) }); if (p.mine) { p.lastW = 'gun'; this.hurt(p, r.part, n, s.by, r.at); } else this.onHit?.(p, r.part, n, s.by, r.at); break; } s.p.addScaledVector(s.v, dt); s.t -= dt; if (!hit && s.t > 0) { if (s.p.y < this.world.ground(s.p.x, s.p.z)) { this.emit('dust', { at: s.p, water: s.p.y < 1 }); continue; } L[n++] = s; } } L.length = n;
  }
  touch(s, p, dt) { // the bullet's path during this step against the parts of the plane
    a.copy(s.p).sub(p.p); b.copy(s.v).sub(p.v).multiplyScalar(dt); const k = clamp(-a.dot(b) / b.lengthSq()); if (c.copy(a).addScaledVector(b, k).lengthSq() > 130) return null; qi.copy(p.q).conjugate(); a.applyQuaternion(qi); b.applyQuaternion(qi); const f = s.by.human ? 1.75 : 1.1; let bt = 2, part = '';
    const box = (x, y, z, X, Y, Z, name) => { let t0 = 0, t1 = 1; for (const [o, r, lo, hi] of [[a.x, b.x, x, X], [a.y, b.y, y, Y], [a.z, b.z, z, Z]]) { if (Math.abs(r) < 1e-9) { if (o < lo || o > hi) return; continue; } let u = (lo - o) / r, v = (hi - o) / r; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return; } if (t0 < bt) { bt = t0; part = name; } }, r = 1 * f, h = .42 * f;
    if (p.spec.hit) { const m = s.by.human ? p.spec.easy : .1; for (const [n, x, y, z, X, Y, Z] of p.spec.hit) if (n !== 'tail' || !s.thru) box(x - m, y - m, z - m / 2, X + m, Y + m, Z + m / 2, n !== 'aft' ? n : s.thru ? 'hull' : p.hp.eng > 0 ? 'eng' : 'tail'); }
    else { box(-r, -r, -6.4, r, r, -2.2, 'eng'); box(-r, -r, -2.2, r, r * 1.15, 2.6, 'hull'); box(-r * .8, -r * .8, 2.6, r * .8, r, 7, s.thru ? 'hull' : 'tail'); if (!s.thru) { box(-3.2, -h * .8, 5, 3.2, h * .8, 7, 'tail'); box(-.3 * f, 0, 4.8, .3 * f, 2.3, 7, 'tail'); } box(-8.3, -h, -2.2 * Math.min(f, 1.2), -1, h + .5, 1.4 * Math.min(f, 1.2), 'wl'); box(1, -h, -2.2 * Math.min(f, 1.2), 8.3, h + .5, 1.4 * Math.min(f, 1.2), 'wr'); }
    return bt > 1 ? null : { part, at: new V().copy(s.p).addScaledVector(s.v, dt * bt) };
  }
  // how much a blow really takes: a dead engine passes a part of it on to the body
  worth(p, part, n) { return part === 'eng' && p.hp.eng <= 0 ? n * .55 : n; }
  // the damage points of a pilot are counted where that pilot sits, like the hits; the others hear of them with the score
  deal(by, n) { if (by?.mine && !this.over) by.dealt += n; return n; }
  hurt(p, part, n, by, at, burn) {
    if (p.dead || p.shield > 0) return; if (!burn) p.sinceHit = 0; if (by) { p.last = by; p.lastT = this.t; p.dmgBy.set(by, (p.dmgBy.get(by) || 0) + n); } if (part === 'eng' && p.hp.eng <= 0) part = 'hull', n *= .55; const was = p.hp[part]; p.hp[part] -= n; if (part === 'hull' && !burn && p.hp.hull > 0 && p.fire <= 0 && p.hp.hull < TANK * p.spec.hp.hull) { p.fire = 5; this.emit('burn', { p, fuel: true }); } if (p.hp[part] > 0 || was <= 0) return;
    if (part === 'eng') { p.fire = 9; this.emit('burn', { p }); return; } p.torn = part; this.kill(p, by, part);
  }
  kill(p, by, why) {
    if (p.dead) return; if (!by && p.last && this.t - p.lastT < 9) by = p.last; if (by === p) by = null; p.dead = true; p.deadT = 0; p.why = why; p.by = by; p.spin = (this.R() < .5 ? -1 : 1) * (2.4 + this.R() * 3) * (why === 'wl' ? -Math.sign(1) : 1); p.gone = why === 'hull' || why === 'ground' || why === 'ram'; p.boosting = p.firing = false; p.last = null;
    let help = null; for (const [q, n] of p.dmgBy) if (q !== by && q !== p && n > 45) help = q; if (this.auth) this.count(p, by, help); this.emit('kill', { p, by, why, help, w: p.lastW }); this.onKill?.(p, by, why, help); if (p.gone) this.emit('boom', { at: p.p.clone(), v: p.v.clone(), p, air: why !== 'ground' });
  }
  count(p, by, help) { if (this.over) return; p.deaths++; if (by && by.team !== p.team) { by.kills++; by.killT = Math.round(this.t * 10) / 10; } if (help) help.assists++; }
  // a plane of another computer went down: that computer has already decided how
  // late: its pilot is already back in the air (the news of the fall was slower than the return), so only the score changes
  fall(p, by, why, help, d, late) { if (late) { if (this.auth) this.count(p, by, help); this.emit('kill', { p, by, why, help, w: d.w === 'mis' ? 'mis' : 'gun', late }); return; } if (p.dead) return; p.lastW = d.w === 'mis' ? 'mis' : 'gun'; p.dead = true; p.deadT = 0; p.why = why; p.by = by; p.torn = d.torn || ''; p.gone = !!d.gone; p.spin = d.spin || 3; p.boosting = p.firing = false; p.fire = 0; if (this.auth) this.count(p, by, help); this.emit('kill', { p, by, why, help, w: p.lastW }); if (p.gone) this.emit('boom', { at: p.p.clone(), v: p.v.clone(), p, air: why !== 'ground' }); }
  wreck(p, dt) {
    p.deadT += dt; if (!p.gone) { p.v.y -= G * dt * 1.3; p.v.multiplyScalar(1 - .1 * dt); p.p.addScaledVector(p.v, dt); p.q.multiply(dq.setFromAxisAngle(c.set(0, 0, 1), p.spin * dt)); p.q.multiply(dq.setFromAxisAngle(c.set(1, 0, 0), -.35 * dt)); if (p.p.y < this.world.ground(p.p.x, p.p.z) + 1 || p.deadT > 5.5) { p.gone = true; this.emit('boom', { at: p.p.clone(), v: p.v.clone(), p }); } }
    if (p.mine && p.deadT > (p.human ? BACK.person : BACK.bot) && !this.over) this.spawn(p);
  }
  // the pilot does not want to wait. A key that was pressed for the last missile does not count
  hurry(p) { if (!p.dead || !p.mine || p.deadT < BACK.key || this.over) return false; this.spawn(p); return true; }
}
