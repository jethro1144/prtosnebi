// Computer pilots. They fly the same plane with the same controls as a person: an aim direction, roll, throttle, trigger.
import { Vector3 as V, Quaternion as Q } from 'three';
import { clamp, lerp, MOUNT } from './world.js';
import { leadPoint, fwd } from './sim.js';
import { threat, sees } from './missile.js';

const a = new V(), b = new V(), c = new V(), f = new V(), n = new V(), UP = new V(0, 1, 0);
// the way around the mountain: s = 1 or -1 (which way round); close to the rock, but not into it, and never far above its foot
function round(p, s, out) { const x = p.p.x - MOUNT.x, z = p.p.z - MOUNT.z, k = Math.atan2(z, x) + s * .62, r = clamp(MOUNT.r + 120 - p.p.y * .42, 760, 1500); return out.set(MOUNT.x + Math.cos(k) * r, clamp(p.p.y, 260, 760), MOUNT.z + Math.sin(k) * r).sub(p.p).normalize(); }
// which way round leads away from q (or, with -1, towards it)
const away = (p, q) => (p.p.x - MOUNT.x) * (q.z - MOUNT.z) - (p.p.z - MOUNT.z) * (q.x - MOUNT.x) > 0 ? -1 : 1;
// the ace of a deathmatch is worth a longer way: so many metres farther
const HUNT = 450;
const near = (p, m) => Math.hypot(p.p.x - MOUNT.x, p.p.z - MOUNT.z) < m;
export function think(sim, p, dt) {
  const A = p.ai, K = p.ctl, S = sim.level, W = sim.world, v = p.speed, far = p.spec.sight / 1050, sep = p.spec.sep; fwd(p.q, f); A.next -= dt; K.roll = 0; K.fire = K.mis = K.flare = K.boost = K.brake = K.hard = false; K.thr = 1;
  if (A.next <= 0) { // choose a target
    A.next = .5 + sim.R() * .4; let best = null, bs = 1e9; for (const q of sim.planes) { if (q === p || q.dead || q.team === p.team || q.shield > .5) continue; const r = a.copy(q.p).sub(p.p).length(); if (q.cloud && r > 260 && q !== A.tgt || q.cloud && r > 420) continue; let s = r + 750 * a.angleTo(f) / Math.PI + (q === A.tgt ? -350 : 0) + (p.last === q && p.sinceHit < 4 ? -600 : 0) + Math.max(0, q.p.y - 1100) * .8 - (q === sim.ace ? HUNT : 0); for (const o of sim.planes) if (o !== p && !o.dead && o.ai.tgt === q) s += sim.mode === 'coop' ? 0 : 700; if (s < bs) { bs = s; best = q; } }
    A.blind = !!best && !sees(W, p.p, best.p);
    if (sim.mode === 'coop' && best && !p.human) { const o = sim.planes.filter((x) => x.ai.tgt === best && !x.dead && x !== p && x.ai.mode === 'hunt').length; A.wait = o >= 2 && bs > 700; } A.tgt = best;
  }
  const t = A.tgt && !A.tgt.dead ? A.tgt : null;
  // somebody behind me?
  if (sim.t > A.until) { let th = null, td = 620 * far; for (const q of sim.planes) { if (q === p || q.dead || q.team === p.team) continue; const r = a.copy(p.p).sub(q.p).length(); if (r < td && a.divideScalar(r).dot(fwd(q.q, b)) > .965 && a.dot(f) > .2) { td = r; th = q; } } A.seen = th ? (A.seen || 0) + dt : 0;
    if (th && (A.seen > S.react * 5 || p.sinceHit < .3 && sim.R() < dt * 6 * S.dodge)) { A.mode = 'evade'; A.until = sim.t + 1.2 + sim.R() * 1.5; A.kind = sim.R() * 4 | 0; A.foe = th || p.last; if (A.foe && p.p.y < 1300 && near(p, 3000) && sim.R() < S.hide * (p.health < .6 ? 1 : .6)) { A.kind = 5; A.until = sim.t + 6; A.turn = away(p, A.foe.p); A.gone = 0; } // behind the mountain
      else if (th && td < 330 * far && v > p.spec.corner && sim.R() < S.brake * .5) { A.kind = 4; A.until = sim.t + 1.3; } // lets him fly past
      A.side = sim.R() < .5 ? -1 : 1; A.seen = 0; if (p.hp.wl < p.hp.wr * .6) A.side = 1; else if (p.hp.wr < p.hp.wl * .6) A.side = -1; }
    else { A.mode = t ? A.wait ? 'wait' : 'hunt' : 'fly'; if (t && a.copy(t.p).sub(p.p).angleTo(f) > .75) A.stuck = (A.stuck || 0) + dt; else A.stuck = Math.max(0, (A.stuck || 0) - dt * 2); if (A.stuck > 2.6 + (A.ph % 2)) { A.stuck = 0; A.mode = 'extend'; A.until = sim.t + 1.8 + sim.R() * 1.6; A.side = sim.R() < .5 ? -1 : 1; } } }
  const want = c, hurt = p.health < .5; want.copy(f); const T = p.spec.flares && sim.mis.length ? threat(sim, p) : null, run = T && T.t < S.see; if (T && A.mi !== T.m) { A.mi = T.m; A.wise = sim.R() < S.wit; A.fl = 0; }
  if (run) { // a missile: turn across its way, and drop a flare at the last moment
    a.copy(T.m.p).sub(p.p).normalize(); n.crossVectors(a, UP).normalize(); if (n.dot(f) < 0) n.negate(); want.copy(n); if (A.wise && T.t < S.flare && A.fl < (S.wit === 1 ? 2 : 1) && p.flaG <= 0 && p.fla > 0) { A.fl++; K.flare = true; }
  } else if (A.mode === 'evade') {
    a.set(1, 0, 0).applyQuaternion(p.q); n.crossVectors(f, UP).normalize(); if (A.kind === 0) want.copy(f).multiplyScalar(.2).addScaledVector(n, A.side).addScaledVector(UP, .25); // break turn
    else if (A.kind === 1) want.copy(f).multiplyScalar(.4).addScaledVector(n, A.side * .8).addScaledVector(UP, -.55); // spiral down
    else if (A.kind === 2) { want.copy(f).addScaledVector(UP, .1); K.roll = A.side; want.addScaledVector(b.set(0, 1, 0).applyQuaternion(p.q), .5); } // barrel roll
    else if (A.kind === 4) { want.copy(f).addScaledVector(UP, .5).addScaledVector(n, A.side * .5); K.brake = true; K.roll = A.side; }
    else if (A.kind === 5) { round(p, A.turn, want); const q = A.foe; if (!q || q.dead || !near(p, 3600) || (A.gone = sees(W, p.p, q.p) ? 0 : A.gone + dt) > 1.1) A.until = 0; } // he does not see me any more: back to the fight
    else want.copy(f).multiplyScalar(.35).addScaledVector(UP, v > 100 * p.spec.pace && p.p.y < 900 ? .9 : -.4).addScaledVector(n, A.side * .4); K.boost = p.boost > .25 && A.kind !== 2 && A.kind !== 4; want.normalize();
  } else if (A.mode === 'extend') { want.copy(f); want.y = p.agl > 600 ? -.18 : .1; n.crossVectors(f, UP).normalize(); want.addScaledVector(n, A.side * .18).normalize(); K.boost = p.boost > .3; // a circle nobody wins: leave it and come back with speed
  } else if (A.mode === 'hunt' && t) {
    const r = p.p.distanceTo(t.p), s = leadPoint(p, t, want, S.lead); if (s < 0) want.copy(t.p); want.sub(p.p).normalize(); const raw = n.copy(want), k = S.err * (1 + .8 * Math.min(1, t.w.length())); a.set(Math.sin(sim.t * 1.7 + A.ph), Math.sin(sim.t * 1.31 + A.ph * 2), Math.sin(sim.t * 2.1 + A.ph * 3)); want.addScaledVector(a, k).normalize(); if (A.los === t) { a.copy(raw).sub(A.lp).divideScalar(dt); if (a.lengthSq() < 9) A.lr.lerp(a, 1 - Math.exp(-dt * 9)); } else { A.los = t; A.lp = new V(); A.lr = new V(); } A.lp.copy(raw); want.addScaledVector(A.lr, .24 * S.lead).normalize(); // aims ahead of a target that crosses
    if (r < 1.1 * p.spec.gun.speed && r < S.range * (far > 1 ? 1.15 : 1) && raw.angleTo(f) < .05 + S.err + 8 / r && !A.blind) { A.trig = (A.trig || 0) + dt; if (A.trig > S.react * .5) K.fire = !p.hot && (sim.t * .55 + A.ph) % 1 < .72; } else A.trig = 0;
    if (p.lk >= 1 && sim.t > A.mt && r > 350 && r < 1700 && (A.two || !sim.mis.some((m) => m.tg === p.sk && !m.gone))) { K.mis = true; A.two = !A.two && sim.R() < S.salvo; A.mt = sim.t + (A.two ? .45 : S.fire * (.7 + .6 * sim.R())); }
    const closing = -(a.copy(t.p).sub(p.p).dot(b.copy(t.v).sub(p.v))) / r; if (r < 260 * far && closing > 25) { K.thr = .25; K.brake = closing > 45 && A.ph % 1 < S.brake; } K.hard = r < 700 * far && v > p.spec.corner * 1.15 && raw.angleTo(f) > .3 && A.ph % 1 < S.pull; if (A.blind && r > 500 && near(p, 2600) && p.p.y < 1100) round(p, -away(p, t.p), want); // the mountain stands between us: around it, on the shorter side
    if (r > 850 * far && p.boost > .5 && a.angleTo(f) < .5) K.boost = true; if (r < 70 && raw.dot(f) > .5) want.addScaledVector(b.set(0, 1, 0).applyQuaternion(p.q), .8).normalize();
    if (v < p.spec.stall * 1.48 && p.agl > 160) want.addScaledVector(UP, -.55).normalize();
  } else { if (A.mode === 'wait' && t) want.copy(t.p).add(a.set(Math.cos(sim.t * .1 + A.ph) * 900, 260, Math.sin(sim.t * .1 + A.ph) * 900)); else want.set(Math.cos(sim.t * .05 + A.ph) * 1900, 620, Math.sin(sim.t * .05 + A.ph) * 1500); want.sub(p.p).normalize(); want.y = clamp(want.y, -.4, .35); want.normalize(); K.thr = .85; }
  if (hurt && A.mode !== 'evade' && !run) { let o = null, bd = 2600; for (const q of W.orbs) if (q.type === 'fix' && q.t <= 0) { const r = a.set(q.x, q.y, q.z).distanceTo(p.p); if (r < bd) { bd = r; o = q; } } if (o) { want.set(o.x, o.y, o.z).sub(p.p).normalize(); K.fire = false; K.boost = p.boost > .3; } }
  // mountains and other planes: where the plane really goes now, and where it goes when the nose follows the wish
  let up = 0, side = 0, wall = 0; A.panic = false; for (const T of [.35, .7, 1.05, 1.4, 1.8, 2.3, 3.4, 4.8]) { const need = 38 + 13 * T; a.copy(p.p).addScaledVector(p.v, T * .55).addScaledVector(want, v * T * .45); let cl = a.y - W.ground(a.x, a.z); if (T < 2) { a.copy(p.p).addScaledVector(p.v, T); cl = Math.min(cl, a.y - W.ground(a.x, a.z)); } if (cl < need) { up = Math.max(up, (need - cl) / (70 + 26 * T)); if (T > 2) wall = Math.max(wall, -cl); else if (cl < 12 && T < 1.2) wall = -1e4; } }
  // a dive: is there still room to pull out of it?
  if (p.v.y < -v * .25) { const s = p.spec, r = v / Math.min(s.pitch, s.gmax / v), k = Math.sqrt(1 - (p.v.y / v) ** 2), gr = Math.max(W.ground(p.p.x, p.p.z), W.ground(p.p.x + p.v.x * .8, p.p.z + p.v.z * .8), W.ground(p.p.x + p.v.x * 1.6, p.p.z + p.v.z * 1.6)); if (p.p.y - gr < r * (1 - k) * 1.1 + (-p.v.y) * (.45 + .45 * Math.max(0, -b.set(0, 1, 0).applyQuaternion(p.q).y)) + 60) { up = Math.max(up, 2); wall = -1e4; } }
  if (up > 0) { n.set(-f.z, 0, f.x).normalize(); const L = W.ground(p.p.x + (f.x - n.x) * v * 3, p.p.z + (f.z - n.z) * v * 3), R = W.ground(p.p.x + (f.x + n.x) * v * 3, p.p.z + (f.z + n.z) * v * 3); side = clamp((L - R) / 160, -1, 1) * Math.min(1, up); const low = wall > 40 && Math.min(L, R) < p.p.y - 60; want.addScaledVector(UP, Math.min(2.4, up * 1.6) * (low ? .25 : 1)).addScaledVector(n, side * (low ? 2.2 : .9)).normalize(); // a high wall ahead and an open side: past it, not over it
    if (up > .5) { K.boost = p.boost > 0 && p.v.y > 0; K.brake = p.v.y < -v * .5; K.fire = false; } A.panic = up > .25; if (A.panic) K.roll = 0; }
  for (const q of sim.planes) if (q !== p && !q.dead) { a.copy(q.p).sub(p.p); const r = a.length(); if (r < sep.look) { b.copy(q.v).sub(p.v); const s = clamp(-a.dot(b) / Math.max(1, b.lengthSq()), 0, sep.t); b.multiplyScalar(s).add(a); if (b.length() < sep.gap) want.addScaledVector(b.normalize(), -sep.push).normalize(); } }
  K.aim.lerp(want, 1 - Math.exp(-dt / (A.panic ? .05 : S.react * .4))).normalize();
}
