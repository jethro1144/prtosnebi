// Homing missiles and flares: how a target is locked, how the missile flies, what it sees, and what a flare changes.
// The computer that flies the target decides whether the missile hits it. For the others the missile is only a picture that follows the messages.
import { Vector3 as V, Quaternion as Q } from 'three';
import { clamp } from './world.js';

// top, acc, motor: speed limit, push of the motor and how long it burns; lat: hardest turn (m/s²), grip: the speed from which it can turn that hard; nav: how strongly it leads; gate: half of the view of its eye (rad);
// fuse: how close it goes off; reload: seconds for one missile; lock: seconds to lock; cone, keep: how near to the cross the target must be to lock and to stay locked
export const MIS = { top: 500, acc: 250, motor: 2.6, drag: 2.2e-4, lat: 180, grip: 250, nav: 3.2, gate: .6, life: 7, fuse: 8, reload: 12, gap: .3, lock: 1.2, cone: .16, keep: .3, near: 340, far: 2000, dmg: 52.8, hull: 30, side: .75, tail: .75 };
// a person's missile against a bot: it turns harder and does not lose the engine so easily (bots react without a mistake, people do not)
export const HELP = { lat: 1.35, gate: 1.4 };
// a missile is worth its price from this share of its range on (1100 m of 2000): there it hits twice as often, because nearer it has no time to turn (tools/feel.mjs with MISS=2)
export const GOOD = .55, good = (p, r) => { const M = p.spec.ms || MIS; return r >= M.far * GOOD && r <= M.far * .97; };
// a flare is hotter than an engine, but only for a moment: thrown early it has burnt out before the missile comes
export const FLARE = { burn: .8, heat: 1.8, gap: .22, reload: 14, fuse: 7 };

const a = new V(), b = new V(), c = new V(), d = new V(), n = new V(), qi = new Q(), UP = new V(0, 1, 0);
// is there no mountain between two points?
export function sees(W, p, q) { const L = p.distanceTo(q), k = Math.min(24, Math.ceil(L / 90)); for (let i = 1; i < k; i++) { const t = i / k; if (p.y + (q.y - p.y) * t < W.ground(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t)) return false; } return true; }

export function arm(p) { const s = p.spec; p.mis = s.mis || 0; p.fla = s.flares || 0; p.misT = p.flaT = p.gapT = p.flaG = 0; p.sk = null; p.lk = 0; p.los = true; p.losT = 0; p.hand = 0; p.spike = 0; p.mq = p.fq = p.mqT = p.fqT = 0; }

// every step for every plane flown here: reloading, locking, launching
export function weapons(sim, p, dt) {
  const s = p.spec, K = p.ctl, M = s.ms || MIS; if (!s.mis) return; if (p.mis < s.mis && (p.misT += dt) >= MIS.reload * (s.slow || 1)) { p.mis++; p.misT = 0; } if (p.fla < s.flares && (p.flaT += dt) >= FLARE.reload) { p.fla++; p.flaT = 0; } p.gapT -= dt; p.flaG -= dt;
  let best = null, bx = 9; if (p.mis > 0 && !sim.over) for (const q of sim.planes) { if (q === p || q.dead || q.team === p.team || q.shield > 0) continue; const r = a.copy(q.p).sub(p.p).length(); if (r < M.near || r > M.far || q.cloud && r > 260) continue; a.divideScalar(r); const x = a.angleTo(K.aim), held = q === p.sk; if (x > (held && p.lk >= 1 ? MIS.keep : MIS.cone) || a.angleTo(b.set(0, 0, -1).applyQuaternion(p.q)) > .7) continue; const v = x - (held ? .06 : 0); if (v < bx) { bx = v; best = q; } }
  if (best !== p.sk) { p.sk = best; p.lk = 0; p.los = true; p.losT = 0; } if (best) { if ((p.losT -= dt) < 0) { p.losT = .12; p.los = sees(sim.world, p.p, best.p); } p.lk = p.los ? Math.min(1, p.lk + dt * (p.spec.eye || 1) / (M.lock * (best.spec.hide || 1))) : Math.max(0, p.lk - dt * 2.5); } else p.lk = 0;
  // every press waits for its turn, so quick presses send a salvo at the same target; a request is forgotten after a second
  if (K.mis) { p.mq = Math.min(p.mis, p.mq + 1); p.mqT = 1; } if (K.flare) { p.fq = Math.min(p.fla, p.fq + 1); p.fqT = 1; } if ((p.mqT -= dt) < 0 || !best) p.mq = 0; if ((p.fqT -= dt) < 0) p.fq = 0;
  if (p.mq > 0 && best && p.lk >= 1 && p.gapT <= 0) { p.mq--; p.mqT = 1; launch(sim, p, best); } if (p.fq > 0 && p.fla > 0 && p.flaG <= 0) { p.fq--; p.fqT = 1; p.fla--; p.flaG = FLARE.gap; drop(sim, p); sim.onFlare?.(p); } K.mis = K.flare = false;
}
export function launch(sim, p, tg) {
  const at = p.spec.at.rails; p.hand = (p.hand + 1) % at.length; p.mis--; p.gapT = MIS.gap; p.shield = 0; p.seq = (p.seq | 0) + 1 & 255; const m = shell(sim, p.id * 256 + p.seq, p, tg, new V(...at[p.hand]).applyQuaternion(p.q).add(p.p), new V(0, 0, -1).applyQuaternion(p.q).multiplyScalar(18).add(p.v)); sim.onLaunch?.(m); return m;
}
export function shell(sim, id, by, tg, p, v) { const m = { id, by, tg, from: p.distanceTo(tg.p), good: good(by, p.distanceTo(tg.p)), s: by.spec.ms || MIS, p, v, dir: v.clone().normalize(), p0: p.clone(), t: 0, life: tg.life, eye: tg, los: true, losT: 0, near: 1e9 }; sim.mis.push(m); sim.emit('launch', { m }); return m; }
// two flares, one to each side
export function drop(sim, p) { for (const s of [-1, 1]) { const f = { by: p, p: p.p.clone().add(a.set(s * 1.2, -.9, 4).applyQuaternion(p.q)), v: p.v.clone().multiplyScalar(.8).add(a.set(s * 16, -15, 6).applyQuaternion(p.q)), t: 0 }; sim.fla.push(f); } sim.emit('flare', { p }); }

// how long until it is here (s)
export function eta(m, p) { a.copy(p.p).sub(m.p); const r = a.length(); return r / Math.max(60, b.copy(m.v).sub(p.v).dot(a) / r); }

export function missiles(sim, dt) {
  const W = sim.world; let k = 0; for (const f of sim.fla) { f.t += dt; f.v.multiplyScalar(1 - 1.6 * dt); f.v.y -= 9.8 * dt; f.p.addScaledVector(f.v, dt); if (f.t < 2.6) sim.fla[k++] = f; } sim.fla.length = k; for (const p of sim.planes) p.spike = 0; for (const p of sim.planes) if (p.sk && p.lk > .12 && !p.dead) p.sk.spike = Math.max(p.sk.spike, p.lk);
  k = 0; for (const m of sim.mis) if (!fly(sim, m, dt, W)) sim.mis[k++] = m; sim.mis.length = k;
}
function fly(sim, m, dt, W) {
  const tg = m.tg, mine = tg.mine, MIS = m.s, help = m.by.human && !tg.human; m.p0.copy(m.p); m.t += dt; if (m.gone) return true; const sp = m.v.length(), burn = m.t < MIS.motor; a.copy(m.v).divideScalar(sp); m.dir.copy(a);
  // an engine is hottest from behind: after a hard turn it shows its side, and then a flare wins easily; the boost makes it hotter.
  // its eye follows the hottest thing near the middle of the view: the engine it was sent after, or a fresh flare
  let eye = null, pos = null, vel = null, bs = 0; const look = (q, v, heat, o, wide) => { const x = b.copy(q).sub(m.p).angleTo(a); if (x > wide) return; const s = heat * (1 - .8 * x / wide); if (s > bs) { bs = s; eye = o; pos = q; vel = v; } };
  const here = !tg.dead && tg.life === m.life; if (here && !m.blind) { if ((m.losT -= dt) < 0) { m.losT = .1; m.los = sees(W, m.p, tg.p); } if (m.los) look(tg.p, tg.v, (MIS.side + MIS.tail * Math.max(0, d.set(0, 0, -1).applyQuaternion(tg.q).dot(a))) * (tg.boosting ? 1.3 : 1), tg, m.t < .5 ? 1.2 : MIS.gate * (help ? HELP.gate : 1)); } if (!m.blind) for (const f of sim.fla) if (f.t < FLARE.burn && f.by === tg) look(f.p, f.v, FLARE.heat * (1 - .55 * f.t / FLARE.burn), f, MIS.gate);
  if (!eye) { if ((m.lost = (m.lost || 0) + dt) > .45) m.blind = true; } else m.lost = 0; m.eye = eye;
  if (burn) m.v.addScaledVector(a, MIS.acc * dt); else m.v.multiplyScalar(1 - MIS.drag * sp * dt); if (sp > MIS.top) m.v.multiplyScalar(MIS.top / sp);
  if (eye && m.t > .12) { c.copy(vel).sub(m.v); d.copy(pos).sub(m.p); n.crossVectors(d, c).divideScalar(Math.max(1, d.lengthSq())); n.cross(a).multiplyScalar(MIS.nav * Math.max(sp, 100)); const lim = MIS.lat * (help ? HELP.lat : 1) * Math.min(1, (sp / MIS.grip) ** 2); if (n.length() > lim) n.setLength(lim); m.v.addScaledVector(n, dt); }
  m.p.addScaledVector(m.v, dt); if (m.fix) { const k = 1 - Math.exp(-dt / .09); m.p.addScaledVector(m.fix, k); m.fix.multiplyScalar(1 - k); }
  if (here) { const r = m.p.distanceTo(tg.p); m.near = Math.min(m.near, r); if (!mine && r < 14 && (m.hold = (m.hold || 0) + dt) < .6) m.p.copy(tg.p).addScaledVector(a, -4); if (mine && r < MIS.fuse) { end(sim, m, 'hit'); return true; } } if (mine && eye && eye !== tg && m.p.distanceTo(eye.p) < FLARE.fuse) { end(sim, m, 'flare'); return true; }
  if (m.p.y < W.ground(m.p.x, m.p.z)) { if (mine) { end(sim, m, 'ground'); return true; } m.p.y = W.ground(m.p.x, m.p.z); m.sunk = (m.sunk || 0) + dt; if (m.sunk < 1) return false; m.gone = true; return true; } if (mine ? m.t > MIS.life || m.blind && m.t > MIS.motor + .6 && m.lost > 1.4 : m.t > MIS.life + 2) { if (mine) end(sim, m, 'out'); return true; } return false;
}
// messages about missiles of other computers. A launch that comes late is flown forward by the time it was on its way
export function late(sim, m, s) { const dt = 1 / 60, W = sim.world; for (let t = Math.min(s, .6); t > 0 && !m.gone; t -= dt) if (fly(sim, m, Math.min(dt, t), W)) { sim.mis = sim.mis.filter((x) => x !== m); return; } m.p0.copy(m.p); }
// the owner of the target says where the missile really is; the picture slides there. eye: 1 = follows the plane, 2 = a flare, 0 = nothing
export function put(m, p, v, eye) { m.fix = p.sub(m.p); if (m.fix.lengthSq() > 9e4) { m.p.add(m.fix); m.p0.copy(m.p); m.fix.set(0, 0, 0); } m.v.copy(v); m.blind = !eye; if (eye === 1) m.lost = 0; }
// n: the damage it did, told by the one who was hit
export function over(sim, m, how, at, n = 0) { if (m.gone) return; m.gone = true; sim.mis = sim.mis.filter((x) => x !== m); if (at) m.p.copy(at); if (how === 'hit') { m.by.mhits = (m.by.mhits | 0) + 1; m.tg.lastW = 'mis'; sim.emit('blast', { p: m.tg, by: m.by, n: sim.deal(m.by, n) }); } sim.emit('mend', { m, how, at: m.p.clone(), p: m.tg }); }
// the last word on a missile; how: hit, flare, ground, out
export function end(sim, m, how) {
  m.gone = true; const p = m.tg, B = how === 'hit' ? blow(sim, p, m) : null; sim.emit('mend', { m, how, at: m.p.clone(), p }); sim.onMend?.(m, how, B ? B.n : 0); if (how === 'hit') { if (B) strike(sim, p, m, B); } else if (!p.dead && p.life === m.life && m.near < 1500) { p.evaded = (p.evaded | 0) + 1; sim.emit('evade', { p, m }); }
}
// a hit tears at the part it came to and at the body next to it
function blow(sim, p, m) {
  if (p.dead || p.shield > 0 || !p.mine) return null; a.copy(m.v).sub(p.v).normalize().applyQuaternion(qi.copy(p.q).conjugate()); const part = Math.abs(a.x) > .62 ? a.x < 0 ? 'wr' : 'wl' : a.z < 0 ? sim.R() < .55 ? 'eng' : 'tail' : 'hull', k = (.85 + .3 * sim.R()) * (p.human && !m.by.human ? .4 + .6 * sim.level.hit : 1) * (m.k || 1), by = m.by === p ? null : m.by;
  const n = sim.worth(p, part, MIS.dmg * k), to = part === 'eng' && p.hp.eng <= 0 ? 'hull' : part, falls = to !== 'eng' && p.hp[to] <= n; return { part, k, by, n: n + (falls ? 0 : MIS.hull * k) };
}
function strike(sim, p, m, { part, k, by, n }) {
  p.sinceHit = 0; p.lastW = 'mis'; m.by.mhits = (m.by.mhits | 0) + 1; sim.emit('blast', { p, by, n: sim.deal(by, n) }); sim.hurt(p, part, MIS.dmg * k, by, m.p); if (!p.dead) sim.hurt(p, 'hull', MIS.hull * k, by, m.p);
}
// what comes at this plane: the nearest missile that still follows it
export function threat(sim, p) { let o = null, bt = 99; for (const m of sim.mis) if (m.tg === p && !m.gone && m.eye === p) { const t = eta(m, p); if (t < bt) { bt = t; o = m; } } return o ? { m: o, t: bt, r: o.p.distanceTo(p.p) } : null; }
