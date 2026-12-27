// Missiles and flares on the screen: the body, the fire of the motor, the long white trail, the burning flares.
import * as THREE from 'three';
import { LIGHT } from './land.js';
import { MIS, FLARE } from './missile.js';
import { ROCKET } from './jets.js';
import { clamp } from './world.js';

const N = 92, POOL = 14, STEP = .034, OLD = 3.6, a = new THREE.Vector3(), b = new THREE.Vector3(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, -1);
export class Rockets {
  constructor(scene, fx) {
    this.fx = fx; this.now = 0; this.map = new Map(); 
    this.pool = Array.from({ length: POOL }, () => { const o = new THREE.Mesh(ROCKET()); o.frustumCulled = false; o.position.y = -900; scene.add(o); return { o, n: 0, x: new Float32Array(N * 5), t: 0, m: null, at: new THREE.Vector3() }; });
    const g = this.g = new THREE.BufferGeometry(), I = []; this.P = new THREE.BufferAttribute(new Float32Array(POOL * N * 6), 3); this.A = new THREE.BufferAttribute(new Float32Array(POOL * N * 8), 4); for (const x of [this.P, this.A]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('aA', this.A);
    for (let k = 0; k < POOL; k++) for (let i = 0; i < N - 1; i++) { const j = (k * N + i) * 2; I.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } g.setIndex(I);
    // aA: side of the ribbon, age 0..1, way along the trail in metres, thickness of the smoke
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'in vec4 aA;out vec4 vA;out vec3 vP;void main(){vA=aA;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `out highp vec4 O;${LIGHT}in vec4 vA;in vec3 vP;float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float w=.6+vA.y*3.,k=n2(vec2(vA.z/w*.42,vA.x*1.6+7.))*.62+n2(vec2(vA.z/w*1.1,vA.x*3.3+3.))*.38;float e=1.-smoothstep(.25,1.,abs(vA.x)+(.5-k)*(.35+.9*vA.y));float al=vA.w*e*pow(1.-vA.y,1.25)*mix(1.,.45+k*.9,smoothstep(0.,.35,vA.y));vec3 c=vec3(1.02,.99,.95)*(.72+.34*k+.12*vA.x);c=haze(c,vP,cameraPosition)+vec3(9.,3.6,.9)*(1.-smoothstep(0.,.022,vA.y))*step(.7,vA.w);O=vec4(c*al,al);}` })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
  }
  // m: the simple paint of the light mode, or none
  dress(m, env) { if (!m) m = this.own ||= new THREE.MeshStandardMaterial({ color: '#dfe0db', roughness: .45, metalness: .25, envMap: env }); for (const k of this.pool) k.o.material = m; }
  clear() { this.map.clear(); for (const k of this.pool) { k.m = null; k.n = 0; if (this.set) k.o.visible = false; } }
  slot(m) { let k = this.map.get(m); if (k) return k; k = this.pool.filter((x) => !x.m).sort((x, y) => x.n - y.n || y.end - x.end)[0]; if (!k) return null; k.m = m; k.n = 0; k.t = 0; k.way = 0; this.map.set(m, k); return k; }
  // al: how far the picture is between two steps of the rules
  update(dt, sim, al, cam) {
    if (!this.warm) { this.warm = true; return; } if (!this.set) { this.set = true; for (const k of this.pool) k.o.visible = false; } // drawn once under the ground at the start, so the first launch does not stop the picture
    this.now += dt; const c = cam.position, fx = this.fx, seen = new Set(); for (const m of sim.mis) {
      if (m.gone) continue; const k = this.slot(m); if (!k) continue; seen.add(k); k.at.lerpVectors(m.p0, m.p, al); const r = k.at.distanceTo(c), burn = m.t < m.s.motor; k.o.visible = true; k.o.position.copy(k.at); k.o.quaternion.setFromUnitVectors(Z, a.copy(m.v).normalize()); k.o.scale.setScalar(1 + clamp((r - 60) / 700) * 3);
      if (dt > 0) { this.point(k, a.copy(k.at).addScaledVector(b.copy(m.v).normalize(), -1.6), burn ? 1 : .22, dt); if (burn) { const f = a, z = Math.max(1, r * .0052); fx.add({ x: f.x, y: f.y, z: f.z, vx: m.v.x, vy: m.v.y, vz: m.v.z, s: z * (.9 + Math.random() * .4), life: .03, r: 9, g: 5, b: 2.2, a: 1, k: 1, drag: 0 }); fx.add({ x: f.x, y: f.y, z: f.z, vx: m.v.x * .9, vy: m.v.y * .9, vz: m.v.z * .9, s: z * .7, gs: 2, life: .07, r: 8, g: 3, b: .7, a: .8, k: 2, drag: 0 }); } }
    }
    for (const k of this.pool) if (k.m && !seen.has(k)) { this.map.delete(k.m); k.m = null; k.end = this.now; k.o.visible = false; }
    if (dt > 0) for (const f of sim.fla) { const r = f.p.distanceTo(c); if (r > 3500) continue; const h = f.t < FLARE.burn ? 1 : Math.max(0, 1 - (f.t - FLARE.burn) / 1.5) * .3, z = Math.max(1.5, r * .006) * (.6 + .7 * h); if (h > .02) { fx.add({ x: f.p.x, y: f.p.y, z: f.p.z, vx: f.v.x, vy: f.v.y, vz: f.v.z, s: z * (.8 + Math.random() * .6), life: .035, r: 13 * h, g: 8.5 * h, b: 5 * h, a: 1, k: 1, drag: 0 }); } f.sm = (f.sm || 0) + dt * (r < 1200 ? 34 : 14); while (f.sm > 1) { f.sm--; fx.smoke(f.p, f.v, .85, .8, .42 * (.35 + .65 * h), 1.7); } }
    this.draw(c);
  }
  point(k, p, d, dt) { k.t -= dt; if (!k.n || k.t <= 0) { k.x.copyWithin(5, 0, (N - 1) * 5); k.n = Math.min(N, k.n + 1); k.t = STEP; } const x = k.x; if (k.n > 1) k.way = x[5 + 4] + Math.hypot(p.x - x[5], p.y - x[6], p.z - x[7]); x[0] = p.x; x[1] = p.y; x[2] = p.z; x[3] = this.now * (d < 1 ? -1 : 1); x[4] = k.way; }
  draw(c) {
    const P = this.P.array, A = this.A.array; let any = false; this.pool.forEach((k, q) => { const o0 = q * N * 2; while (k.n && !k.m && this.now - Math.abs(k.x[(k.n - 1) * 5 + 3]) > OLD) k.n--; if (k.n < 2) { if (!k.z) { A.fill(0, o0 * 4, (o0 + N * 2) * 4); P.fill(0, o0 * 3, (o0 + N * 2) * 3); k.z = any = true; } return; } k.z = false; any = true; const x = k.x;
      for (let i = 0; i < N; i++) { const o = (q * N + i) * 2, j = Math.min(i, k.n - 1) * 5, h = Math.max(0, Math.min(i, k.n - 1) - 1) * 5, l = Math.min(i + 1, k.n - 1) * 5; a.set(x[j], x[j + 1], x[j + 2]); s.set(x[l] - x[h], x[l + 1] - x[h + 1], x[l + 2] - x[h + 2]).cross(b.copy(a).sub(c)); const L = s.length(); if (L > 1e-5) s.divideScalar(L); const age = clamp((this.now - Math.abs(x[j + 3])) / OLD), w = .28 + 3.1 * Math.sqrt(age) * (x[j + 3] < 0 ? .5 : 1), d = i >= k.n - 1 ? 0 : x[j + 3] < 0 ? .2 : .92; P.set([a.x + s.x * w, a.y + s.y * w, a.z + s.z * w, a.x - s.x * w, a.y - s.y * w, a.z - s.z * w], o * 3); A.set([1, age, x[j + 4], d, -1, age, x[j + 4], d], o * 4); } });
    if (any) this.P.needsUpdate = this.A.needsUpdate = true;
  }
}
