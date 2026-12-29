// Free look: while its key is held the mouse turns only the eye. The plane keeps the course it had, and the cross stays where the pilot left it.
import * as THREE from 'three';
const v = new THREE.Vector3(), O = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), m = new THREE.Matrix4();
export const FREE = { speed: 2.2, top: 1.45, in: 14, out: 11 }; // faster than aiming, because the way to the tail is long; never quite over the head; how fast the eye leaves and comes back
// the three places of the eye, in the order of the key
export const VIEWS = { back: 'ახლოდან', far: 'შორიდან', axe: "Axe's View Mode" };
export const nextView = (k) => { const L = Object.keys(VIEWS); return L[(L.indexOf(k) + 1) % L.length]; };

export class FreeLook {
  constructor() { this.on = false; this.k = 0; this.yaw = 0; this.pitch = 0; this.in = false; this.dir = new THREE.Vector3(0, 0, -1); this.up = new THREE.Vector3(0, 1, 0); this.turned = new THREE.Quaternion(); }
  // inside the cockpit the head turns against the plane (body), outside against the horizon
  start(dir, body) { this.in = !!body; v.copy(dir); if (body) v.applyQuaternion(q.copy(body).invert()); v.normalize(); this.yaw = Math.atan2(-v.x, -v.z); this.pitch = Math.max(-FREE.top, Math.min(FREE.top, Math.asin(Math.max(-1, Math.min(1, v.y))))); }
  turn(dx, dy) { this.yaw -= dx * FREE.speed; this.pitch = Math.max(-FREE.top, Math.min(FREE.top, this.pitch - dy * FREE.speed)); }
  // look, up: where the eye is without it. Afterwards this.dir and this.up say where the eye looks now
  step(held, dt, look, up, body = null) {
    if (held && !this.on) this.start(this.k > .02 ? this.dir : look, body); else if (this.k > 0 && this.in !== !!body) this.start(this.dir, body); this.on = held;
    this.k += ((held ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (held ? FREE.in : FREE.out))); if (!held && this.k < .002) this.k = 0;
    if (!this.k) { this.dir.copy(look); this.up.copy(up); return false; }
    this.turned.setFromEuler(e.set(this.pitch, this.yaw, 0)); if (body) this.turned.premultiply(body);
    q.setFromRotationMatrix(m.lookAt(O, look, up)).slerp(this.turned, this.k); this.dir.set(0, 0, -1).applyQuaternion(q); this.up.set(0, 1, 0).applyQuaternion(q); return true;
  }
}
