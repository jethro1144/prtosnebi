// Building blocks for the bodies of the planes: a smooth body through sections, a wing through stations, a rod.
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;
// how finely the shapes are cut: 1 = as they were drawn, less = fewer corners (the light mode). fine(k, f): f() with this fineness
let Q = 1; export const fine = (k, f) => { const was = Q; Q = k; try { return f(); } finally { Q = was; } }; const cut = (n, least) => Q === 1 ? n : Math.max(least, Math.round(n * Q));
export function mesh(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
export function join(list) { const P = [], NN = [], I = []; let o = 0; for (const g of list) { const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index ? g.index.array : [...Array(p.count).keys()]; P.push(...p.array); NN.push(...n.array); for (const i of ix) I.push(i + o); o += p.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setIndex(I); return g; }
// smooth body through sections [z, half width, half height, centre y, squareness]
export function loft(S, R = 40, sub = 4) {
  R = cut(R / 2, 4) * 2; sub = cut(sub, 1);
  const F = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < sub; j++) { const p0 = S[Math.max(0, i - 1)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(S.length - 1, i + 2)], t = j / sub; F.push(p1.map((v, k) => k === 0 ? lerp(v, p2[0], t) : .5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))); } F.push(S.at(-1));
  const P = [], I = []; F.forEach(([z, w, h, y, n]) => { for (let k = 0; k < R; k++) { const a = k / R * 6.28318, c = Math.cos(a), s = Math.sin(a); P.push(Math.sign(c) * Math.abs(c) ** (2 / n) * w, y + Math.sign(s) * Math.abs(s) ** (2 / n) * h, z); } });
  for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + (k + 1) % R; I.push(a, b, a + R, b, b + R, a + R); } const e = P.length / 3; P.push(0, S[0][3], S[0][0], 0, S.at(-1)[3], S.at(-1)[0]); const l = (F.length - 1) * R; for (let k = 0; k < R; k++) { I.push(e, (k + 1) % R, k); I.push(e + 1, l + k, l + (k + 1) % R); } return mesh(P, I);
}
// wing through stations [x, y, leading z, chord, thickness]; vertical = a fin (x and y swap)
export function wing(S, side, { vertical = false, from = 0, to = 1, sub = 5 } = {}) {
  sub = cut(sub, 1); const F = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < sub; j++) F.push(S[i].map((v, k) => lerp(v, S[i + 1][k], j / sub))); F.push(S.at(-1)); const M = cut(12, 3), P = [], I = [], th = (u) => 5 * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4), us = [...Array(M + 1).keys()].map((k) => from + (to - from) * (1 - Math.cos(k / M * Math.PI)) / 2), ring = [...us.map((u) => [u, 1]), ...us.slice(1, -1).reverse().map((u) => [u, -1])], R = ring.length;
  for (const [x, y, z, c, t] of F) for (const [u, s] of ring) { const h = s * th(u) * c * t + (vertical ? 0 : .018 * c * Math.sin(u * 3.1416)); vertical ? P.push(h, y, z + u * c) : P.push(x * side, y + h, z + u * c); }
  const flip = vertical ? true : side < 0; for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + (k + 1) % R; flip ? I.push(a, a + R, b, b, a + R, b + R) : I.push(a, b, a + R, b, b + R, a + R); }
  for (const [o, d] of [[0, !flip], [(F.length - 1) * R, flip]]) for (let k = 1; k < R - 1; k++) d ? I.push(o, o + k + 1, o + k) : I.push(o, o + k, o + k + 1); const g = mesh(P, I); return g;
}
export const rod = (x, y, z0, z1, r) => { const g = new THREE.CylinderGeometry(r, r, z1 - z0, cut(8, 4)); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g; };
// both wings, a thing on both sides, a thing moved and turned about the length of the plane, a body that is drawn only when it is needed (once for every fineness)
export const both = (S, o) => [wing(S, 1, o), wing(S, -1, o)], mirror = (f) => [f(1), f(-1)], once = (f) => { const v = {}; return () => v[Q] ||= f(); };
export const moved = (g, x, y, z, rz = 0) => { if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
