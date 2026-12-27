// A game with friends. Every computer flies its own plane, so the controls never wait for the network. The one who shoots says who was hit,
// the one who was hit counts the damage and says "I am down". The host flies the bots and keeps the clock, the score and the pick-ups.
import { Vector3 as V, Quaternion as Q } from 'three';
import { Sim, PARTS, MAX, roster, goalFor } from './sim.js';
import { KINDS, era, fits } from './planes.js';
import { cleanGear } from './gear.js';
import { clamp } from './world.js';
import { MIS, FLARE, shell, drop, late, put as mput, over } from './missile.js';

export const VER = 10, PEOPLE = 8, RATE = 1000 / 30, LOST = 6000, BOTS = 8, SIZE = 54, MSIZE = 27;
const MODES = ['ffa', 'coop', 'teams'], LEV = ['easy', 'normal', 'hard'], WHY = ['ground', 'ram', ...PARTS], num = (x, a, b, d = a) => Number.isFinite(x) ? clamp(x, a, b) : d;
export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();

// one plane in 54 bytes; the last two: whom it catches with a missile and how far it is (4 steps), missiles and flares left
export function put(d, o, p, t) {
  const i = (v, k) => { d.setInt16(o, clamp(Math.round(v * k), -32767, 32767), true); o += 2; }; d.setUint8(o, p.id); d.setUint8(o + 1, (p.firing ? 1 : 0) | (p.boosting ? 2 : 0) | (p.dead ? 4 : 0) | (p.shield > 0 ? 8 : 0) | (p.stall ? 16 : 0) | (p.dry ? 32 : 0) | (p.auto ? 64 : 0) | (p.fire > 0 ? 128 : 0)); d.setUint8(o + 2, p.life); d.setUint8(o + 3, Math.round(p.boost * 255)); d.setUint32(o + 4, Math.max(0, t) >>> 0, true); o += 8;
  for (const v of [p.p.x, p.p.y, p.p.z]) { d.setFloat32(o, v, true); o += 4; } for (const v of [p.v.x, p.v.y, p.v.z]) i(v, 64); for (const v of [p.q.x, p.q.y, p.q.z, p.q.w]) i(v, 32767); for (const v of [p.w.x, p.w.y, p.w.z]) i(v, 4096); for (const v of [p.ctl.aim.x, p.ctl.aim.y, p.ctl.aim.z]) i(v, 32767);
  for (const k of PARTS) d.setUint8(o++, Math.ceil(clamp(p.hp[k] / p.spec.hp[k]) * 255)); d.setUint8(o, Math.round(p.ctl.thr * 255)); d.setUint8(o + 1, p.sk && p.lk > .05 ? p.sk.id & 15 | Math.floor(clamp(p.lk) * 3) + 1 << 4 : 0); d.setUint8(o + 2, p.mis & 7 | (p.fla & 7) << 3 | (p.hand & 3) << 6);
}
export function get(d, o) {
  const i = (k) => { const v = d.getInt16(o, true) / k; o += 2; return v; }, f = d.getUint8(o + 1), s = { id: d.getUint8(o), f, life: d.getUint8(o + 2), boost: d.getUint8(o + 3) / 255, t: d.getUint32(o + 4, true) }; o += 8; const x = [0, 4, 8].map((k) => d.getFloat32(o + k, true)); o += 12; if (!x.every((v) => Math.abs(v) < 1e5)) return null;
  s.p = new V(...x); s.v = new V(i(64), i(64), i(64)); s.q = new Q(i(32767), i(32767), i(32767), i(32767)).normalize(); s.w = new V(i(4096), i(4096), i(4096)); s.aim = new V(i(32767), i(32767), i(32767)).normalize(); s.hp = PARTS.map(() => d.getUint8(o++) / 255); s.thr = d.getUint8(o) / 255; const k = d.getUint8(o + 1), w = d.getUint8(o + 2); s.sk = k ? k & 15 : -1; s.lk = k ? ((k >> 4) - 1) / 3 : 0; s.mis = w & 7; s.fla = w >> 3 & 7; s.hand = w >> 6; return s;
}
export const TUNE = { bend: .35, turn: .3 }; // seconds a plane is believed to keep bending its path and turning
const g0 = new V(), g1 = new V(), ax = new V(), qa = new Q(), qb = new Q(), I = new Q();
// where a plane of another computer is now, from its last two messages
function guess(n, clk, o) { const s = n.s, age = clamp((clk - s.t) / 1000, -.1, 2), h = clamp(age, 0, TUNE.bend); o.copy(s.p).addScaledVector(s.v, age).addScaledVector(n.a, h * h / 2 + Math.max(0, age - h) * h); return h; }
function turn(n, clk, o) { const s = n.s, m = s.w.length(), h = clamp((clk - s.t) / 1000, -.1, TUNE.turn); o.copy(s.q); if (m > 1e-4) o.multiply(qa.setFromAxisAngle(ax.copy(s.w).divideScalar(m), m * h)); return o; }

export class Match {
  // on: room(), start(sim), add(p), gone(p), over(), end(reason), say(text)
  constructor(world, link, me, on, now = () => performance.now(), later = (f, ms) => setTimeout(f, ms)) {
    this.later = later; this.world = world; this.link = link; this.on = on; this.clock = now; this.off = 0; this.pings = []; this.ping = 0; this.me = { id: 0, name: cleanName(me.name) || 'მფრინავი', look: me.look | 0, gear: cleanGear(me.gear), kind: KINDS[me.kind] ? me.kind : '' }; this.host = false; this.players = []; this.cfg = { age: 'new', mode: 'coop', level: 'normal', bots: 4, ...me.cfg }; this.phase = 'join'; this.sim = null; this.heard = new Map(); this.sendT = this.scT = this.pingT = 0; this.hits = []; this.conn = new Map(); this.gen = 0; this.log = { rx: 0, tx: 0 };
    Object.assign(link.on ||= {}, { join: (c) => this.conn.set(c, { id: 0, at: this.clock() }), leave: (c) => this.left(c), text: (c, o) => { try { this.read(c, o); } catch (e) { console.warn('message', o?.k, e); } }, data: (c, b) => { try { this.fast(c, b); } catch (e) { console.warn('data', e); } }, fail: (r) => this.failed(r), ready: () => this.ready() });
  }
  now() { return this.clock() + this.off; }
  open() { this.host = true; this.phase = 'lobby'; this.players = [{ ...this.me, id: 0, team: 0 }]; this.link.host(0); }
  enter() { this.link.join(0); }
  ready() { if (this.moving) { this.moved(); return; } if (this.host) this.on.room?.(); else this.hello(); }
  hello(was) { this.hostAt = this.clock(); this.link.text(0, { k: 'hi', v: VER, name: this.me.name, look: this.me.look, gear: this.me.gear, kind: this.me.kind, was }); }
  failed(r) { if (this.moving) { this.retry(); return; } if (this.phase === 'end') return; if (this.host && this.phase !== 'join' && r === 'service' && this.players.length > 1) return; this.stop(r); }
  stop(r) { if (this.phase === 'end') return; this.phase = 'end'; this.link.close(); this.on.end?.(r); }
  leave() { if (this.phase === 'end') return; this.phase = 'end'; this.all({ k: 'bye' }); if (!this.host) this.link.text(0, { k: 'bye' }); this.later(() => this.link.close(), 150); }

  // sending
  all(o, but = -1) { for (const [c, x] of this.conn) if (x.id && x.id !== but) this.link.text(c, o); }
  to(id, o) { for (const [c, x] of this.conn) if (x.id === id) return this.link.text(c, o); }
  room() { this.all({ k: 'room', cfg: this.cfg, phase: this.phase, players: this.players }); this.on.room?.(); }

  // what the host decides in the room
  set(o) { if (!this.host) return; if ('age' in o) this.cfg.age = era(o.age); if (MODES.includes(o.mode)) this.cfg.mode = o.mode; if (LEV.includes(o.level)) this.cfg.level = o.level; if ('bots' in o) this.cfg.bots = num(o.bots | 0, 0, BOTS); this.room(); }
  // another plane or colour, chosen in the hangar while waiting in the room; it counts from the next fight
  wear(o) { Object.assign(this.me, o); if (this.host) { this.dressed(this.players.find((p) => p.id === this.me.id), o); } else if (this.phase !== 'end' && this.phase !== 'join') this.link.text(0, { k: 'me', look: this.me.look, gear: this.me.gear, kind: this.me.kind }); }
  dressed(p, o) { if (!p) return; if ('look' in o) { const used = new Set(this.players.filter((q) => q !== p).map((q) => q.look)), k = num(o.look | 0, 0, 7); if (!used.has(k)) p.look = k; } if (KINDS[o.kind]) p.kind = o.kind; if ('gear' in o) p.gear = cleanGear(o.gear); this.room(); }
  side(id, team) { const p = this.players.find((x) => x.id === id); if (!this.host || !p) return; p.team = team ? 1 : 0; this.room(); }
  start(seed = Math.random() * 1e9 | 0) {
    if (!this.host) return; const L = roster(this.cfg.mode, this.players, this.cfg.bots, this.cfg.age); if (new Set(L.map((p) => p.team)).size < 2) return 'alone';
    this.phase = 'fight'; this.build({ age: this.cfg.age, mode: this.cfg.mode, level: this.cfg.level, seed, goal: goalFor(this.cfg.mode, this.players.length) }, L); this.t0 = this.now(); for (const [c, x] of this.conn) if (x.id) this.link.text(c, this.whole()); this.room(); this.on.start?.(this.sim); return '';
  }
  lobby() { if (!this.host) return; this.phase = 'lobby'; this.sim = null; this.room(); }
  whole() { const s = this.sim, b = new ArrayBuffer(SIZE), d = new DataView(b); return { k: 'start', cfg: { age: s.age, mode: s.mode, level: s.lev, goal: s.goal, seed: 1 }, t: s.t, clk: s.clk, orbs: this.world.orbs.map((o) => +o.t.toFixed(1)), mis: s.mis.filter((m) => !m.gone).map((m) => this.shot(m)), over: s.over && { team: s.over.team, top: s.over.top.id }, planes: s.planes.map((p) => { put(d, 0, p, s.clk); return { id: p.id, owner: p.owner, name: p.name, look: p.look, gear: p.gear, kind: p.spec.id, team: p.team, human: p.human, torn: p.torn, gone: p.gone, sc: this.line(p), st: [...new Uint8Array(b)] }; }) }; }
  line(p) { return [p.id, p.kills, p.deaths, p.assists, p.shots, p.hits, p.killT, Math.round(p.dealt * 10) / 10]; }
  score(L) { for (const [id, k, d, a, s, h, t, dm] of L) { const p = this.sim.by(id); if (!p) continue; p.killT = num(t, 0, 1e4); p.kills = k | 0; p.deaths = d | 0; p.assists = a | 0; if (!p.mine) { p.shots = s | 0; p.hits = h | 0; p.dealt = num(dm, 0, 1e6, 0); } } }

  build(cfg, L) {
    const s = this.sim = new Sim(this.world, { ...cfg, list: L.map((p) => ({ ...p, mine: this.host ? !p.human || p.owner === this.me.id : p.human && p.owner === this.me.id })), auth: this.host, net: true }); s.clk = this.now(); s.me = s.planes.find((p) => p.human && p.owner === this.me.id) || null; this.hits = [];
    s.onLaunch = (m) => this.tell(this.shot(m)); s.onFlare = (p) => this.tell({ k: 'fla', id: p.id, t: s.clk }); s.onMend = (m, how, n) => this.tell({ k: 'mend', id: m.id, how, d: +(n || 0).toFixed(1), p: m.p.toArray().map((v) => +v.toFixed(1)) });
    s.pose = (p, dt) => this.pose(p, dt); s.onHit = (p, part, n, by, at) => this.hits.push([p.id, p.life, PARTS.indexOf(part), +n.toFixed(2), by.id, ...at.clone().sub(p.p).toArray().map((v) => +v.toFixed(1))]);
    s.onKill = (p, by, why, help) => { const m = { k: 'kill', id: p.id, life: p.life, by: by ? by.id : -1, why, torn: p.torn, gone: p.gone, spin: +p.spin.toFixed(2), help: help ? help.id : -1, w: p.lastW };
       if (this.host) this.all({ ...m, sc: s.planes.map((q) => this.line(q)) }); else this.link.text(0, m); };
    s.ram = (p, by) => { if (p.ramT > s.t) return; p.ramT = s.t + .5; this.to(p.owner, { k: 'ram', id: p.id, life: p.life, by: by.id }); }; s.ask = (i, p) => { if (p.askT > s.t) return; p.askT = s.t + .25; this.link.text(0, { k: 'orb', i, id: p.id }); }; s.onTake = (i, p) => { if (this.host) this.all({ k: 'orb', i, id: p.id }); }; s.onOver = (o) => { if (this.host) this.all({ k: 'over', team: o.team, top: o.top.id, sc: s.planes.map((q) => this.line(q)) }); }; return s;
  }

  // missiles: the one who shoots tells of the launch, the one who is shot at tells how it ended
  tell(m) { this.host ? this.all(m) : this.link.text(0, m); }
  shot(m) { const f = (v) => v.toArray().map((x) => +x.toFixed(2)); return { k: 'mis', id: m.id, by: m.by.id, tg: m.tg.id, life: m.life, t: this.sim.clk, age: +m.t.toFixed(2), p: f(m.p), v: f(m.v) }; }
  soon(t) { return Math.abs(t - this.sim.clk) < 4000; } // the time in a message is believable; two messages may come together, but were not sent together
  comes(o, who = -1) {
    const s = this.sim, by = s.by(o.by), tg = s.by(o.tg); if (!by || !tg || by === tg || by.team === tg.team || s.mis.some((m) => m.id === o.id) || s.mis.length > 60 || !by.spec.mis) return false; if (who >= 0 && (by.owner !== who || !by.human || !this.soon(o.t) || o.t < (by.misOk || 0))) return false;
    const p = new V(num(o.p?.[0], -9e3, 9e3, 0), num(o.p?.[1], -100, 5e3, 0), num(o.p?.[2], -9e3, 9e3, 0)), v = new V(num(o.v?.[0], -600, 600, 0), num(o.v?.[1], -600, 600, 0), num(o.v?.[2], -600, 600, 0)); if (who >= 0 && p.distanceTo(by.p) > 400 || v.lengthSq() < 900) return false; if (who >= 0) by.misOk = o.t + MIS.gap * 900; const m = shell(s, o.id | 0, by, tg, p, v); m.life = o.life | 0; m.t = num(o.age, 0, m.s.life, 0); if (who >= 0) this.all(o, who); late(s, m, clamp((s.clk - o.t) / 1000, 0, .6) || 0); return true;
  }
  ended(o, who = -1) { const m = this.sim.mis.find((x) => x.id === o.id); if (!m || m.tg.mine || who >= 0 && m.tg.owner !== who) return false; over(this.sim, m, ['hit', 'flare', 'ground', 'out'].includes(o.how) ? o.how : 'out', new V(num(o.p?.[0], -1e4, 1e4, m.p.x), num(o.p?.[1], -100, 6e3, m.p.y), num(o.p?.[2], -1e4, 1e4, m.p.z)), num(o.d, 0, 300, 0)); return true; }
  flares(o, who = -1) { const s = this.sim, p = s.by(o.id); if (!p || p.mine || p.dead || who >= 0 && (p.owner !== who || !p.human || !this.soon(o.t) || o.t < (p.flaOk || 0))) return false; p.flaOk = o.t + FLARE.gap * 900; const n = s.fla.length; drop(s, p); const t = clamp((s.clk - o.t) / 1000, 0, .5) || 0; for (const f of s.fla.slice(n)) { f.t = t; f.p.addScaledVector(p.v, -t).addScaledVector(f.v, t); } return true; }
  // where the missiles that come at my planes are now, ten times a second
  tracks() { const s = this.sim, L = s.mis.filter((m) => m.tg.mine && !m.gone).slice(0, 30); if (!L.length) return null; const b = new ArrayBuffer(2 + L.length * MSIZE), d = new DataView(b); d.setUint8(0, 4); d.setUint8(1, L.length); L.forEach((m, i) => { let o = 2 + i * MSIZE; d.setUint32(o, m.id, true); d.setUint32(o + 4, Math.max(0, s.clk) >>> 0, true); o += 8; for (const v of m.p.toArray()) { d.setFloat32(o, v, true); o += 4; } for (const v of m.v.toArray()) { d.setInt16(o, clamp(Math.round(v * 60), -32767, 32767), true); o += 2; } d.setUint8(o, !m.eye ? 0 : m.eye === m.tg ? 1 : 2); }); return b; }
  track(d, who) { const s = this.sim, n = d.getUint8(1); if (d.byteLength < 2 + n * MSIZE) return false; let ok = true; for (let i = 0; i < n; i++) { let o = 2 + i * MSIZE; const m = s.mis.find((x) => x.id === d.getUint32(o, true)); if (!m || m.gone) continue; if (m.tg.mine || who >= 0 && m.tg.owner !== who) { ok = false; continue; } const t = d.getUint32(o + 4, true); if (t <= (m.fixT || 0)) continue; m.fixT = t; o += 8; const p = new V(d.getFloat32(o, true), d.getFloat32(o + 4, true), d.getFloat32(o + 8, true)), v = new V(d.getInt16(o + 12, true) / 60, d.getInt16(o + 14, true) / 60, d.getInt16(o + 16, true) / 60); if (![p.x, p.y, p.z].every((x) => Math.abs(x) < 2e4)) { ok = false; continue; } mput(m, p.addScaledVector(v, clamp((s.clk - t) / 1000, 0, .5)), v, d.getUint8(o + 18)); } return ok; }

  // receiving, in order
  read(c, m) {
    if (!m || typeof m !== 'object') return; const s = this.sim; if (this.host) {
      const x = this.conn.get(c); if (!x) return; x.at = this.clock(); if (m.k === 'hi') return this.greet(c, x, m); const who = x.id; if (!who) return; if (m.k === 'bye') { this.link.drop(c); return this.left(c); } if (m.k === 'me') return this.dressed(this.players.find((p) => p.id === who), m); if (!s) return;
      if (m.k === 'hit') for (const h of (Array.isArray(m.h) ? m.h : []).slice(0, 60)) { const p = s.by(h[0]), by = s.by(h[4]); if (!p || !by || by.owner !== who || !by.human) continue; if (p.mine) this.struck(h); else this.to(p.owner, { k: 'hit', h: [h] }); }
      else if (m.k === 'kill') { const p = s.by(m.id); const late = p && p.life !== (m.life & 255); if (!p || p.owner !== who || p.mine || p.dead && !late || !WHY.includes(m.why)) return; s.fall(p, s.by(m.by), m.why, s.by(m.help), { torn: PARTS.includes(m.torn) ? m.torn : '', gone: m.gone, spin: num(m.spin, -8, 8, 3), w: m.w }, late); this.all({ ...m, sc: s.planes.map((q) => this.line(q)) }); }
      else if (m.k === 'orb') { const o = this.world.orbs[m.i], p = s.by(m.id); if (o && o.t <= 0 && p && p.owner === who && !p.dead) s.take(m.i, p); }
      else if (m.k === 'mis') { this.comes(m, who); } else if (m.k === 'mend') { if (this.ended(m, who)) this.all(m, who); } else if (m.k === 'fla') { if (this.flares(m, who)) this.all(m, who); }
      else if (m.k === 'st') { const p = s.planes.find((q) => q.owner === who && q.human); if (p) { p.shots = m.s | 0; p.hits = m.h | 0; p.dealt = num(m.d, 0, 1e6, 0); } }
      return;
    }
    this.hostAt = this.clock(); switch (m.k) {
      case 'no': this.stop(m.why === 'version' ? 'version' : 'full'); break; case 'bye': this.lost(true); break;
      case 'you': this.me.id = m.id; this.gen = m.gen | 0; this.me.name = cleanName(m.name) || this.me.name; if (this.moving) { this.moving = null; this.on.say?.('კავშირი აღდგა'); } if (this.phase === 'join') this.phase = 'lobby'; break;
      case 'room': this.cfg = m.cfg; this.players = m.players.map((p) => ({ id: p.id | 0, name: cleanName(p.name), look: p.look | 0, gear: cleanGear(p.gear), kind: KINDS[p.kind] ? p.kind : '', team: p.team ? 1 : 0 })); if (m.phase === 'lobby') { this.phase = 'lobby'; this.sim = null; } this.on.room?.(); break;
      case 'start': { this.phase = 'fight'; const q = this.build({ ...m.cfg }, m.planes); q.t = m.t; this.t0 = m.clk - m.t * 1000; this.world.orbs.forEach((o, i) => o.t = num(m.orbs[i], 0, 30)); m.planes.forEach((d) => { const p = q.by(d.id), st = get(new DataView(new Uint8Array(d.st).buffer), 0); this.score([d.sc]); if (p.mine) p.dealt = num(d.sc[7], 0, 1e6, 0); p.life = st.life; this.dress(p, st); p.p.copy(st.p); p.p0.copy(st.p); p.v.copy(st.v); p.q.copy(st.q); p.q0.copy(st.q); p.ctl.aim.copy(st.aim); p.torn = PARTS.includes(d.torn) ? d.torn : ''; if (p.mine) p.shield = 3; if (st.f & 4) { p.dead = true; p.deadT = 1; p.gone = !!d.gone; } }); for (const o of m.mis || []) this.comes(o); if (m.over) { q.over = { team: m.over.team, top: q.by(m.over.top) || q.planes[0], t: q.t }; } this.on.start?.(q); break; }
      case 'add': if (s) { const p = this.bring(m.p); this.on.add?.(p); } break; case 'own': if (s) this.pass(m); break; case 'hit': if (s) for (const h of m.h) this.struck(h); break; case 'mis': if (s) this.comes(m); break; case 'mend': if (s) this.ended(m); break; case 'fla': if (s) this.flares(m); break;
      case 'kill': if (s) { const p = s.by(m.id), late = p && p.life !== (m.life & 255); if (p && !p.mine && (late || !p.dead)) s.fall(p, s.by(m.by), m.why, s.by(m.help), m, late); this.score(m.sc); } break;
      case 'ram': if (s) { const p = s.by(m.id); if (p && p.mine && !p.dead && p.life === m.life && !(p.shield > 0)) s.kill(p, s.by(m.by), 'ram'); } break; case 'orb': { const p = s && s.by(m.id); if (p && this.world.orbs[m.i]) s.take(m.i, p); break; }
      case 'sc': if (s) { this.score(m.s); this.t0 = m.clk - m.t * 1000; m.o.forEach((t, i) => { if (Math.abs(this.world.orbs[i].t - t) > 1) this.world.orbs[i].t = t; }); } break; case 'over': if (s && !s.over) { this.score(m.sc); s.end(m.team, s.by(m.top) || s.planes[0]); this.scT = 0; } break;
    }
  }
  struck([id, life, part, n, by, x, y, z]) { const s = this.sim, p = s.by(id), b = s.by(by); if (!p || !p.mine || p.dead || p.life !== life || p.shield > 0 || b && b.team === p.team || !PARTS[part]) return; const at = new V(num(x, -12, 12, 0), num(y, -12, 12, 0), num(z, -12, 12, 0)).add(p.p); s.emit('hit', { p, by: b, at, part: PARTS[part] }); s.hurt(p, PARTS[part], num(n, 0, 20, 0), b, at); }

  // people coming and going (host)
  greet(c, x, m) {
    if (m.v !== VER) { this.link.text(c, { k: 'no', why: 'version' }); this.later(() => this.link.drop(c), 400); return; } let name = cleanName(m.name) || 'მფრინავი'; const s = this.sim, back = m.was !== undefined && this.players.find((p) => p.id === m.was && p.id !== this.me.id && p.name === name);
    if (!back && this.players.length >= PEOPLE) { this.link.text(c, { k: 'no', why: 'full' }); this.later(() => this.link.drop(c), 400); return; } let me = back; if (back) { delete back.away; for (const [k, y] of this.conn) if (k !== c && y.id === back.id) { this.conn.delete(k); this.link.drop(k); } } else {
      const names = new Set(this.players.map((p) => p.name)); if (names.has(name)) { let k = 2; while (names.has(`${name.slice(0, 11)} ${k}`)) k++; name = `${name.slice(0, 11)} ${k}`; } const used = new Set(this.players.map((p) => p.look)); let look = num(m.look | 0, 0, 7); for (let k = 0; k < 8 && used.has(look); k++) look = (look + 1) % 8; this.seq = Math.max(this.seq || 1, ...this.players.map((p) => p.id + 1)); const n = [0, 1].map((t) => this.players.filter((p) => p.team === t).length); this.players.push(me = { id: this.seq++, name, look, gear: cleanGear(m.gear), kind: KINDS[m.kind] ? m.kind : '', team: n[1] < n[0] ? 1 : 0 });
    }
    x.id = me.id; this.link.text(c, { k: 'you', id: me.id, name: me.name, gen: this.gen }); if (s && this.phase === 'fight' && back) for (const p of s.planes) this.link.text(c, { k: 'own', id: p.id, owner: p.owner, human: p.human }); // came back to a fight that still runs on their side
    else if (s && this.phase === 'fight') {
      let p = s.planes.find((q) => q.owner === me.id && q.human) || s.planes.find((q) => q.left === me.name && !q.human); if (p) this.hand(p, me.id, true);
      else { const ids = new Set(s.planes.map((q) => q.id)); let id = 0; while (ids.has(id)) id++; if (id < MAX) { p = s.add({ id, owner: me.id, name: me.name, look: me.look, gear: me.gear, kind: fits(s.age, me.kind), human: true, team: s.mode === 'ffa' ? id : s.mode === 'coop' ? 0 : me.team, mine: false }); s.spawn(p); this.on.add?.(p); this.all({ k: 'add', p: this.card(p) }, me.id); } else { p = s.planes.find((q) => !q.human && q.left) || s.planes.find((q) => !q.human && (s.mode !== 'coop' || q.team === 0)); if (p) this.hand(p, me.id, true, me); } } this.link.text(c, this.whole());
    } this.room(); this.on.say?.(`შემოვიდა: ${me.name}`);
  }
  card(p) { return { id: p.id, owner: p.owner, name: p.name, look: p.look, gear: p.gear, kind: p.spec.id, human: p.human, team: p.team }; }
  bring(d) { const p = this.sim.add({ ...d, name: cleanName(d.name), mine: false }); p.p.set(0, -900, 0); p.dead = p.gone = true; p.deadT = 9; return p; }
  // a plane changes hands: a friend left (a bot takes it) or came back
  hand(p, owner, human, who) { const m = { k: 'own', id: p.id, owner, human }; if (who) { m.name = who.name; m.look = who.look; } this.pass(m); this.all(m); }
  pass(m) { const s = this.sim, p = s.by(m.id); if (!p) return; const was = p.mine; if (p.human && !m.human) p.left = p.name; else if (m.human) p.left = ''; p.owner = m.owner; p.human = !!m.human; if (m.name) { p.name = cleanName(m.name); p.look = m.look | 0; this.on.add?.(p); } p.mine = this.host ? !p.human || p.owner === this.me.id : p.human && p.owner === this.me.id; if (p.mine && !was) { s.wake(p); p.net = null; p.ctl.fire = false; if (p.dead) p.deadT = Math.min(p.deadT, 3); } }
  left(c) {
    if (!this.host) { if (c === 0) this.lost(); return; } const x = this.conn.get(c); this.conn.delete(c); if (!x || !x.id) return; const p = this.players.find((q) => q.id === x.id); this.players = this.players.filter((q) => q.id !== x.id); if (this.sim) for (const q of this.sim.planes) if (q.owner === x.id && q.human) this.hand(q, this.me.id, false); this.room(); if (p) this.on.say?.(`გავიდა: ${p.name}`);
  }

  // the connection broke. First try the same host again; if the host is really gone, the next one in the list takes the game over
  lost(bye) {
    if (this.moving || this.phase === 'end') return; if (this.phase === 'join') return this.stop('network'); const old = Math.min(...this.players.map((p) => p.id)); this.moving = { queue: this.players.filter((p) => p.id !== old).map((p) => p.id).sort((a, b) => a - b), again: !bye };
    if (bye) this.next(); else { this.on.say?.('კავშირი გაწყდა, ვცდილობ დაბრუნებას'); this.later(() => this.moving?.again && this.link.join(this.gen, 5000), 300); }
  }
  next() {
    const m = this.moving; if (!m) return; if (!this.link.moves || !m.queue.length) return this.stop('host'); if (!m.told) { m.told = true; this.on.say?.('მასპინძელი გავიდა, ვაგრძელებთ'); } this.gen++; m.first = m.queue.shift(); m.until = this.clock() + 16000;
    if (m.first === this.me.id) this.link.over(this.gen); else this.later(() => this.moving === m && this.link.join(this.gen, 6000), 1200);
  }
  retry() { const m = this.moving; if (m.again) { m.again = false; return this.next(); } if (m.first === this.me.id || this.clock() > m.until) return this.next(); this.later(() => { if (this.moving === m) this.link.join(this.gen, 6000); }, 900); }
  moved() {
    const m = this.moving; if (m.again || m.first !== this.me.id) { this.hello(this.me.id); return; } this.moving = null; this.host = true; this.conn.clear(); this.players = this.players.filter((p) => p.id >= this.me.id); for (const p of this.players) if (p.id !== this.me.id) p.away = this.clock(); this.seq = Math.max(...this.players.map((p) => p.id)) + 1; this.later(() => this.phase !== 'end' && this.link.host(0), 1500);
    const s = this.sim; if (s) { s.auth = true; for (const p of s.planes) if (!p.human || !this.players.some((q) => q.id === p.owner)) this.pass({ id: p.id, owner: this.me.id, human: false }); } this.on.say?.('ახლა შენ ხარ მასპინძელი'); this.on.room?.();
  }

  // the fast channel: states of the planes and the clock
  fast(c, b) {
    const d = new DataView(b), k = d.getUint8(0); this.log.rx += b.byteLength; if (this.host) { const x = this.conn.get(c); if (!x) return; x.at = this.clock(); if (k === 2) { const o = new DataView(new ArrayBuffer(17)); o.setUint8(0, 3); o.setFloat64(1, d.getFloat64(1)); o.setFloat64(9, this.now()); this.link.data(c, o.buffer); if (b.byteLength > 9) x.ping = d.getUint16(9); return; } if (k === 1 && this.sim) this.states(d, x.id); if (k === 4 && this.sim && x.id && this.track(d, x.id)) for (const [e, y] of this.conn) if (y.id && y.id !== x.id) this.link.data(e, b); return; }
    this.hostAt = this.clock(); if (k === 3) { const n = this.clock(), rtt = n - d.getFloat64(1); this.pings.push({ rtt, off: d.getFloat64(9) + rtt / 2 - n }); if (this.pings.length > 12) this.pings.shift(); const best = this.pings.reduce((m, p) => p.rtt < m.rtt ? p : m); this.ping = this.pings.map((p) => p.rtt).sort((x, y) => x - y)[this.pings.length >> 1]; this.off = this.synced ? this.off + clamp(best.off - this.off, -8, 8) : best.off; if (this.pings.length > 4) this.synced = true; } else if (k === 1 && this.sim) this.states(d, -1); else if (k === 4 && this.sim) this.track(d, -1);
  }
  states(d, who) { const n = d.getUint8(1); if (d.byteLength < 2 + n * SIZE) return; for (let i = 0; i < n; i++) { const s = get(d, 2 + i * SIZE); if (!s) continue; const p = this.sim.by(s.id); if (!p || p.mine || who >= 0 && p.owner !== who) continue; this.take(p, s); } }
  take(p, s) {
    const n = p.net ||= { s: null, a: new V(), off: new V(), qo: new Q(), t: 0 }, fresh = p.life !== s.life, clk = this.sim.clk; if (n.s && s.t <= n.s.t) return; if (p.dead && !fresh) return; if (s.f & 4) { if (fresh && !p.dead) return; if (!p.dead) return; }
    if (fresh) { if (s.f & 4) return; const seen = !n.s; n.s = s; n.a.set(0, 0, 0); n.off.set(0, 0, 0); n.qo.identity(); if (p.dead && !p.gone) this.sim.emit('boom', { at: p.p.clone(), v: p.v.clone(), p, air: true }); p.fix(); p.life = s.life; p.p.copy(s.p); p.p0.copy(s.p); p.v.copy(s.v); p.q.copy(s.q); p.q0.copy(s.q); this.dress(p, s); this.sim.emit('spawn', { p, first: seen }); return; }
    const o = n.s; if (o) { const dt = (s.t - o.t) / 1000; guess(n, clk, g0); turn(n, clk, qb); n.s = s; if (dt > .004 && dt < .3) n.a.copy(s.v).sub(o.v).divideScalar(dt).clampLength(0, p.spec.gmax * 1.23); else n.a.set(0, 0, 0); guess(n, clk, g1); n.off.add(g0.sub(g1)); if (n.off.lengthSq() > 3600) n.off.set(0, 0, 0); n.qo.multiply(qb).multiply(turn(n, clk, new Q()).invert()).normalize(); if (Math.abs(n.qo.w) < .7) n.qo.identity(); } else n.s = s; this.dress(p, s);
  }
  dress(p, s) { PARTS.forEach((k, i) => p.hp[k] = s.hp[i] * p.spec.hp[k]); p.firing = !!(s.f & 1); p.boosting = !!(s.f & 2); p.shield = s.f & 8 ? .25 : 0; p.stall = !!(s.f & 16); p.away = !!(s.f & 64); p.boost = s.boost; p.ctl.thr = s.thr; p.ctl.fire = p.firing; p.ctl.aim.copy(s.aim); p.fire = s.f & 128 || p.hp.eng <= 0 ? 1 : 0; p.sk = s.sk < 0 ? null : this.sim.by(s.sk); p.lk = Math.max(s.lk, p.sk ? .2 : 0); p.mis = s.mis; p.fla = s.fla; p.hand = s.hand; }
  pose(p, dt) { const n = p.net; if (!n || !n.s) return; const clk = this.sim.clk, h = guess(n, clk, p.p), k = Math.exp(-dt / .08); n.off.multiplyScalar(k); n.qo.slerp(I, 1 - k); p.p.add(n.off); p.v.copy(n.s.v).addScaledVector(n.a, h); p.w.copy(n.s.w); turn(n, clk, p.q).premultiply(n.qo).normalize(); const g = this.world.ground(p.p.x, p.p.z); p.agl = p.p.y - g; if (p.agl < 2) p.p.y = g + 2; if (p.shield > 0 && clk - n.s.t > 400) p.shield = 0; }

  // every frame, before and after the steps of the rules. left = time not yet stepped (s)
  before(left) { const s = this.sim; if (!s) return; s.clk = this.now() - left * 1000; if (!this.host && this.t0 !== undefined && !s.over) { const t = (s.clk - this.t0) / 1000; if (Math.abs(t - s.t) > .02) s.t = t; } }
  after() {
    const n = this.clock(), s = this.sim; if (this.phase === 'end') return; if (s && s.mis.length && !this.moving && n > (this.misT || 0)) { this.misT = n + 100; const b = this.tracks(); if (b) { if (!this.host) this.link.data(0, b); else for (const [c, x] of this.conn) if (x.id) this.link.data(c, b); } }
    if (!this.host) {
      if (this.moving) return; if (this.phase !== 'join' && n - this.hostAt > LOST) return this.lost(); if (n > this.pingT) { this.pingT = n + (this.synced ? 1000 : 120); const o = new DataView(new ArrayBuffer(11)); o.setUint8(0, 2); o.setFloat64(1, n); o.setUint16(9, clamp(this.ping, 0, 9999)); this.link.data(0, o.buffer); }
      if (s && s.me && n - this.sendT >= RATE - 2) { this.sendT = n; const b = new ArrayBuffer(2 + SIZE), d = new DataView(b); d.setUint8(0, 1); d.setUint8(1, 1); put(d, 2, s.me, s.clk); this.link.data(0, b); this.log.tx += b.byteLength; if (this.hits.length) this.link.text(0, { k: 'hit', h: this.hits.splice(0) }); if (n > this.scT) { this.scT = n + 1000; this.link.text(0, { k: 'st', s: s.me.shots, h: s.me.hits, d: Math.round(s.me.dealt * 10) / 10 }); } } return;
    }
    for (const [c, x] of this.conn) if (n - x.at > LOST) { this.link.drop(c); this.left(c); } for (const p of this.players) if (p.away && n - p.away > 20000) { this.players = this.players.filter((q) => q !== p); if (s) for (const q of s.planes) if (q.owner === p.id && q.human) this.hand(q, this.me.id, false); this.room(); break; }
    if (!s) { if (n > this.scT) { this.scT = n + 1000; this.all({ k: 'hey' }); } return; } if (this.hits.length) { const by = new Map(); for (const h of this.hits.splice(0)) { const o = s.by(h[0])?.owner; by.has(o) ? by.get(o).push(h) : by.set(o, [h]); } for (const [o, h] of by) this.to(o, { k: 'hit', h }); }
    if (n - this.sendT >= RATE - 2) { this.sendT = n; for (const [c, x] of this.conn) { if (!x.id) continue; const L = s.planes.filter((p) => p.owner !== x.id || !p.human).filter((p) => p.mine || p.net?.s), b = new ArrayBuffer(2 + SIZE * L.length), d = new DataView(b); d.setUint8(0, 1); d.setUint8(1, L.length); L.forEach((p, i) => p.mine ? put(d, 2 + i * SIZE, p, s.clk) : this.again(d, 2 + i * SIZE, p)); this.link.data(c, b); this.log.tx += b.byteLength; } }
    if (n > this.scT) { this.scT = n + 1000; this.all({ k: 'sc', t: s.t, clk: s.clk, s: s.planes.map((p) => this.line(p)), o: this.world.orbs.map((o) => +o.t.toFixed(1)) }); }
  }
  // the state of a guest's plane goes on to the others exactly as it came
  again(d, o, p) { const s = p.net.s, f = { id: p.id, firing: s.f & 1, boosting: s.f & 2, dead: p.dead, shield: s.f & 8 ? 1 : 0, stall: s.f & 16, dry: s.f & 32, auto: s.f & 64, fire: s.f & 128, life: s.life, boost: s.boost, p: s.p, v: s.v, q: s.q, w: s.w, ctl: { aim: s.aim, thr: s.thr }, spec: p.spec, hp: {}, sk: s.sk < 0 ? null : { id: s.sk }, lk: s.lk + .06, mis: s.mis, fla: s.fla, hand: s.hand }; PARTS.forEach((k, i) => f.hp[k] = s.hp[i] * p.spec.hp[k]); put(d, o, f, s.t); }
}
