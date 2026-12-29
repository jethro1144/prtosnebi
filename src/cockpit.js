// "Axe's View Mode": the fight through the eyes of the pilot. The cockpit is one small shape (about a thousand triangles) with its own colours and light in the corners, so it costs almost nothing, in the light mode too.
// Everything is measured in metres from the eye: x to the right, y up, the nose is -z. The real plane stays around it: nose, wings and tail are seen from the inside.
import * as THREE from 'three';
import { LIGHT } from './land.js';
import { geo, LOOKS } from './craft.js';
import { JETS } from './jets.js';
import { AXE } from './axe.js';

// hood: the dark roof over the instruments; wall: the paint inside; bow: a frame in front (the F-16 and the F-22 look through one clear bubble); dials: round clocks instead of screens
const GREY = { hood: '#24272a', wall: '#7b838a', panel: '#5d646a', bow: true }, CLEAR = { ...GREY, bow: false }, EAST = { hood: '#262a2a', wall: '#4fa3a9', panel: '#45979d', bow: true, dials: true };
const ROOM = { elva: CLEAR, qarishkhali: CLEAR, paskunji: EAST, su27: EAST, a10: { ...GREY, dials: true }, rafale: GREY, f14: { ...GREY, dials: true }, merani: { hood: '#292b22', wall: '#7d8c56', panel: '#4a4d42', bow: true, dials: true, old: true } };
// where the head is: a little under the top of the canopy, in its front half
const eyes = new Map(); export function eyeOf(kind) { let e = eyes.get(kind); if (!e) { const g = (JETS[kind]?.geo() || geo()).glass; g.computeBoundingBox(); const b = g.boundingBox; eyes.set(kind, e = new THREE.Vector3(0, b.max.y - .30, b.min.z + .42 * (b.max.z - b.min.z))); } return e; }

// how high the skin of the plane stands around the eye, z metres behind it: [x, y] from left to right
function shell(kind, z) {
  const g = (JETS[kind]?.geo() || geo()).body.getAttribute('position'), e = eyeOf(kind), X = [0, .16, .32, .46, .6, .76, .92, 1.1], Y = X.map(() => -1.05); for (let i = 0; i < g.count; i++) { const dz = Math.abs(g.getZ(i) - e.z - z); if (dz > .75) continue; const x = Math.abs(g.getX(i)), y = g.getY(i) - e.y; X.forEach((q, k) => { if (Math.abs(x - q) < .13 && y > Y[k] && y < .1) Y[k] = y; }); }
  const h = X.map((x, k) => [x, Math.min(-.06, Y[k] + .015)]); return [...h.slice(1).reverse().map(([x, y]) => [-x, y]), ...h];
}

class Build {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; }
  // a flat piece; its front is the side that the eye sees. sun: how much daylight reaches it, glow: light of its own
  poly(L, col, sun = 0, glow = 0) {
    const a = new THREE.Vector3(...L[0]), n = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Color(col); for (let i = 1; i < L.length - 1; i++) n.add(new THREE.Vector3(...L[i]).sub(a).cross(t.set(...L[i + 1]).sub(a))); n.normalize(); const m = L.reduce((s, p) => s.add(t.set(...p)), new THREE.Vector3()).divideScalar(L.length), d = n.dot(m); if (Math.abs(d) < 1e-5) return; if (d > 0) n.negate();
    for (let i = 1; i < L.length - 1; i++) for (const p of [L[0], L[i], L[i + 1]]) { this.P.push(...p); this.N.push(n.x, n.y, n.z); this.C.push(c.r, c.g, c.b); this.K.push(sun, glow); }
  }
  // only the sides of a box that the eye can see
  box(x, y, z, w, h, d, col, sun = 0, glow = 0) { for (const [k, r] of [[0, w], [1, h], [2, d]]) for (const s of [-1, 1]) { const o = [x, y, z]; o[k] += s * r / 2; if (o[k] * s > 0) continue; const [i, j] = [0, 1, 2].filter((q) => q !== k), S = [w, h, d], L = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [...o]; p[i] += a * S[i] / 2; p[j] += b * S[j] / 2; return p; }); this.poly(L, col, sun, glow); } }
  // a bent tube through points
  tube(L, r, col, sun = 1) { const X = new THREE.Vector3(0, 0, 1), F = L.map((p, i) => { const d = new THREE.Vector3(...L[Math.min(L.length - 1, i + 1)]).sub(new THREE.Vector3(...L[Math.max(0, i - 1)])).normalize(), a = new THREE.Vector3().crossVectors(d, X).normalize(), b = new THREE.Vector3().crossVectors(d, a); return [0, 1, 2, 3, 4, 5].map((k) => new THREE.Vector3(...p).addScaledVector(a, Math.cos(k * Math.PI / 3) * r).addScaledVector(b, Math.sin(k * Math.PI / 3) * r * 1.7).toArray()); }); for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < 6; k++) this.poly([F[i][k], F[i][(k + 1) % 6], F[i + 1][(k + 1) % 6], F[i + 1][k]], col, sun); }
  done() { const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', this.P, 3], ['normal', this.N, 3], ['aC', this.C, 3], ['aK', this.K, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); return g; }
}

export function cabin(kind, look = 0) {
  const R = ROOM[kind] || GREY, b = new Build(), skin = LOOKS[look]?.[0] || '#777', INK = '#0b0d0e', GOLD = '#e2ad4b', SY = -.29, both = (f) => { f(-1); f(1); };
  // the hood: rounded over the panel, lower towards the sides
  const hood = (u, v) => { const w = .30 + .15 * v; return [u * w, -.268 - .012 * v - .075 * Math.abs(u) ** 2.4, -.95 + .43 * v]; }; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const u = [i, i + 1].map((k) => k / 6 - 1), v = [j / 3, (j + 1) / 3]; b.poly([hood(u[0], v[0]), hood(u[1], v[0]), hood(u[1], v[1]), hood(u[0], v[1])], R.hood, .9); }
  for (let i = 0; i < 12; i++) { const a = hood(i / 6 - 1, 1), c = hood((i + 1) / 6 - 1, 1), low = (p) => [p[0], p[1] - .02, p[2] + .012]; b.poly([a, c, low(c), low(a)], '#2a2d30', .5); }
  // the panel under it leans towards the pilot
  const at = (x, s, up = 0) => [x, -.30 - .345 * s, -.515 + .075 * s + up], flat = (x0, s0, x1, s1, up, col, sun, glow) => b.poly([at(x0, s0, up), at(x1, s0, up), at(x1, s1, up), at(x0, s1, up)], col, sun, glow), disc = (x, s, r, up, col, sun, glow, n = 14) => b.poly([...Array(n).keys()].map((k) => at(x + Math.cos(k / n * 6.2832) * r, s + Math.sin(k / n * 6.2832) * r / .353, up)), col, sun, glow); flat(-.45, 0, .45, 1, 0, R.panel, .3);
  if (!R.old) both((s) => { const x = s * .185, w = .066; flat(x - w - .014, .10, x + w + .014, .56, .004, '#15181a', .12); flat(x - w, .14, x + w, .52, .006, '#04130f', 0, .4); for (let k = 1; k < 4; k++) flat(x - w + .008, .14 + k * .095, x - w + .008 + (.05 + .07 * ((k * 5 + (s > 0 ? 2 : 0)) % 4) / 3), .14 + k * .095 + .012, .007, '#3fe08f', 0, .55); for (let k = 0; k < 5; k++) flat(x - w + .006 + k * .026, .575, x - w + .022 + k * .026, .61, .006, '#6b7278', .2); });
  const clock = (x, s, r, a) => { disc(x, s, r, .005, '#0a0c0d', .15); disc(x, s, r * .9, .007, '#1b2022', .15); for (let k = 0; k < 8; k++) { const q = k * .7854, c = Math.cos(q), n = Math.sin(q); b.poly([[.70, -.05], [.86, -.05], [.86, .05], [.70, .05]].map(([e, f]) => at(x + (c * e - n * f) * r, s + (n * e + c * f) * r / .353, .008)), '#e9e2cc', .2, .25); } b.poly([[-.1, -.05], [.66, -.02], [.66, .02], [-.1, .05]].map(([e, f]) => at(x + (Math.cos(a) * e - Math.sin(a) * f) * r, s + (Math.sin(a) * e + Math.cos(a) * f) * r / .353, .009)), '#f3ecd6', .2, .4); };
  if (R.dials) { for (const [x, s, r, a] of R.old ? [[-.22, .24, .046, 2.2], [-.11, .24, .046, 4.1], [0, .24, .046, 5.2], [.11, .24, .046, 3.4], [.22, .24, .046, 1.1], [-.165, .58, .046, .4], [-.055, .58, .046, 3.9], [.055, .58, .046, 2.8], [.165, .58, .046, 5.6]] : [[-.055, .20, .036, 3.8], [.055, .20, .036, 5.1], [-.055, .47, .036, 2.4], [.055, .47, .036, .9], [-.33, .28, .032, 4.4], [.33, .28, .032, 2.1]]) clock(x, s, r, a); } else { flat(-.075, .10, .075, .34, .004, '#15181a', .12); flat(-.062, .13, .062, .20, .006, '#0b2a1e', 0, .5); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) flat(-.06 + i * .032, .225 + j * .055, -.036 + i * .032, .262 + j * .055, .006, '#59616a', .2); }
  // the sight on top of the hood, with the axe on its front
  const bz = -.555, by = R.old ? -.225 : -.238, bw = R.old ? .10 : .20, bh = R.old ? .10 : .074; b.box(0, by, bz - .05, bw, bh, .10, '#24282b', .55); const k = bh * .40, ax = (L) => b.poly(L.map(([x, y]) => [(x - .28) * k * .95, by + (y - .03) * k, bz + .001]), GOLD, .55, .16); ax(AXE.shaft); ax(AXE.blade); ax(AXE.back);
  const glass = new Build(), TOP = R.old ? .055 : .088, tilt = (x, y) => [x, y, -.60 - .28 * (y + .23)], HW = R.old ? .058 : .098; glass.poly([tilt(-HW, -.20), tilt(HW, -.20), tilt(HW * .92, TOP), tilt(-HW * .92, TOP)], '#7fe0b8'); both((s) => { b.poly([tilt(s * HW, -.20), tilt(s * (HW + .007), -.20), tilt(s * (HW * .92 + .004), TOP), tilt(s * HW * .92, TOP)], INK, .5); }); b.poly([tilt(-HW * .92, TOP), tilt(HW * .92, TOP), tilt(HW * .92, TOP + .0035), tilt(-HW * .92, TOP + .0035)], '#31383a', .6);
  // the edge of the tub: rails under the canopy, walls, consoles with levers, the floor
  both((s) => {
    const Z = [-1.0, -.55, 0, .55, 1.0], X = [.33, .455, .485, .465, .36]; for (let i = 0; i < 4; i++) { const p = (dx, y, j) => [s * (X[j] + dx), y, Z[j]]; b.poly([p(-.03, SY - .012, i), p(-.03, SY - .012, i + 1), p(.03, SY, i + 1), p(.03, SY, i)], '#22262a', 1); b.poly([p(.03, SY, i), p(.03, SY, i + 1), p(.10, SY - .035, i + 1), p(.10, SY - .035, i)], skin, 1); b.poly([p(-.03, SY - .012, i), p(-.03, SY - .012, i + 1), p(-.05, -.95, i + 1), p(-.05, -.95, i)], R.wall, .35); }
    b.box(s * .345, -.62, .02, .17, .20, 1.0, R.panel, .28); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b.box(s * (.30 + j * .042), -.515, -.38 + i * .075, .02, .012, .03, (i * 3 + j) % 7 === 2 ? '#c9402f' : (i + j) % 3 ? '#7d858b' : '#c9c3b0', .35);
    b.box(s * .335, -.465, -.24, .035, .11, .035, INK, .5); b.box(s * .335, -.405, -.245, .048, .05, .06, INK, .7);
  });
  b.poly([[-.5, -.95, -1], [.5, -.95, -1], [.5, -.95, 1], [-.5, -.95, 1]], '#101214', .1);
  // frames of the canopy: one behind the head for everybody, one in front where the real plane has it
  const arch = (z, w, h, lean, r) => b.tube([...Array(17).keys()].map((i) => { const a = i / 16 * Math.PI, y = Math.sin(a) ** .8; return [Math.cos(a) * w, SY + y * h, z + lean * y]; }), r, '#4a5258'); arch(.42, .47, .66, .05, .016); if (R.bow) arch(-.74, .47, .84, .50, .010);
  // the head-rest is low, so the way back stays open
  const back = shell(kind, .6); for (let i = 0; i < back.length - 1; i++) b.poly([[back[i][0], back[i][1], .62], [back[i + 1][0], back[i + 1][1], .62], [back[i + 1][0], -1.1, .62], [back[i][0], -1.1, .62]], '#565d64', .5); // the wall behind the seat reaches up to the skin of the real plane, otherwise one looks into its empty body
  b.box(0, -.34, .34, .24, .22, .10, '#2c3022', .7); b.box(0, -.70, .36, .40, .52, .12, '#23261d', .3);
  return { body: b.done(), glass: glass.done() };
}

// The cockpit lies nearer than anything else: it measures its own depth (0.15 to 3 m) and keeps it in a thin slice in front, where nothing else may write. So it needs no nearer eye, and the skin of the plane never cuts through it
const SLICE = .0002, range = (r, a, b) => r.getContext().depthRange(a, b);
const NEAR = /* glsl */`vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);p.z=-p.w+2.*(1.05263*p.w-.157895);gl_Position=p;`;
const VERT = /* glsl */`${LIGHT}attribute vec3 aC;attribute vec2 aK;varying vec3 vC;void main(){vec3 n=normalize(mat3(modelMatrix)*normal);vC=aC*(SUNC*max(dot(n,SUN),0.)*aK.x+amb(n)*(.62+.38*aK.x)+aK.y);${NEAR}}`;
export class Cockpit {
  constructor() {
    this.o = new THREE.Group(); this.o.visible = false; this.body = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}' })); this.body.renderOrder = -10; // drawn first: what lies behind it is not painted at all
    this.glass = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: `void main(){${NEAR}}`, fragmentShader: 'void main(){gl_FragColor=vec4(.32,.62,.50,.07);}' })); this.glass.renderOrder = 90; for (const m of [this.body, this.glass]) { m.frustumCulled = false; m.onBeforeRender = (r) => range(r, 0, SLICE); m.onAfterRender = (r) => range(r, SLICE, 1); this.o.add(m); } this.key = '';
  }
  wear(kind, look) { const k = kind + look; if (k === this.key) return; this.key = k; const g = cabin(kind, look); this.body.geometry.dispose(); this.glass.geometry.dispose(); this.body.geometry = g.body; this.glass.geometry = g.glass; }
  leave(r) { this.o.visible = false; range(r, 0, 1); }
  // P, q: where the plane is; the answer is the place of the eye
  sit(r, p, P, q, at) { range(r, SLICE, 1); this.wear(p.spec.id, p.look); at.copy(eyeOf(p.spec.id)).applyQuaternion(q).add(P); this.o.position.copy(at); this.o.quaternion.copy(q); this.o.visible = true; return at; }
}
