// The name of the ace stands in the sky for a few seconds as solid letters cut out of the font of the game, one shape for all, one draw call.
import * as THREE from 'three';
import { mat } from './land.js';

const PX = 96, PAD = 6, DEEP = .34, FONT = '"Noto Sans Georgian",sans-serif', CROWN = '\u0001';
// the crown is a sign of its own, drawn into the same letters
export const crown = (g, x, y, s) => { g.beginPath(); for (const [i, [a, b]] of [[-13, 8], [-15, -7], [-7.2, -.6], [0, -12], [7.2, -.6], [15, -7], [13, 8]].entries()) i ? g.lineTo(x + a * s, y + b * s) : g.moveTo(x + a * s, y + b * s); g.closePath(); };
// the outlines of what a canvas shows: walks along the edge of the ink, half way between a full and an empty point
export function outlines(A, w, h) {
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : A[(y * w + x) * 4 + 3] / 255, next = new Map(), key = (p) => p[0].toFixed(3) + ',' + p[1].toFixed(3), I = .5;
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1), k = (a > I) | (b > I) << 1 | (c > I) << 2 | (d > I) << 3; if (!k || k === 15) continue; const T = [x + (I - a) / (b - a || 1), y], R = [x + 1, y + (I - b) / (c - b || 1)], B = [x + (I - d) / (c - d || 1), y + 1], L = [x, y + (I - a) / (d - a || 1)], go = (p, q) => next.set(key(p), [p, q]);
    switch (k) { case 1: go(L, T); break; case 2: go(T, R); break; case 3: go(L, R); break; case 4: go(R, B); break; case 5: go(L, T); go(R, B); break; case 6: go(T, B); break; case 7: go(L, B); break; case 8: go(B, L); break; case 9: go(B, T); break; case 10: go(T, R); go(B, L); break; case 11: go(B, R); break; case 12: go(R, L); break; case 13: go(R, T); break; case 14: go(T, L); break; }
  }
  const out = []; while (next.size) { const s = next.keys().next().value, P = []; let k = s; while (next.has(k)) { const [p, q] = next.get(k); next.delete(k); P.push(p); k = key(q); } if (P.length > 6) { const S = thin(P, .32); if (S.length > 2) out.push(S); } } return out;
}
// fewer points where the line is straight
function thin(P, e) {
  const keep = new Uint8Array(P.length + 1), Q = [...P, P[0]], far = Q.reduce((m, p, i) => Math.hypot(p[0] - Q[0][0], p[1] - Q[0][1]) > Math.hypot(Q[m][0] - Q[0][0], Q[m][1] - Q[0][1]) ? i : m, 0), S = [[0, far], [far, P.length]]; keep[0] = keep[far] = 1; while (S.length) { const [a, b] = S.pop(), dx = Q[b][0] - Q[a][0], dy = Q[b][1] - Q[a][1], l = Math.hypot(dx, dy) || 1; let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = Math.abs((Q[i][0] - Q[a][0]) * dy - (Q[i][1] - Q[a][1]) * dx) / l; if (d > m) { m = d; k = i; } } if (m > e) { keep[k] = 1; S.push([a, k], [k, b]); } } return P.filter((_, i) => keep[i]);
}
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > p[1] !== P[j][1] > p[1] && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// one letter: front and side faces, 1 = the height of the font; back faces are never seen, so they are left out
const cache = new Map(); let cv;
function glyph(ch) {
  if (cache.has(ch)) return cache.get(ch); cv ||= document.createElement('canvas'); const w = cv.width = PX * 1.6 | 0, h = cv.height = PX * 1.5 | 0, g = cv.getContext('2d', { willReadFrequently: true }), y0 = PX * 1.08; g.font = `900 ${PX}px ${FONT}`; g.fontStretch = 'condensed'; g.fillStyle = '#000'; let adv; if (ch === CROWN) { adv = PX; crown(g, PAD + PX * .44, PX * .74, PX / 34); g.fill(); } else { adv = g.measureText(ch).width; g.fillText(ch, PAD, y0); }
  const L = outlines(g.getImageData(0, 0, w, h).data, w, h).map((P) => P.map(([x, y]) => [(x + .5 - PAD) / PX, (y0 - y - .5) / PX])), pos = [], nor = [], outer = L.filter((P) => area(P) < 0), sign = outer.length && Math.max(...L.map((P) => Math.abs(area(P)))) === Math.max(...outer.map((P) => -area(P))) ? -1 : 1, big = L.filter((P) => area(P) * sign > 0), holes = L.filter((P) => area(P) * sign < 0), z = DEEP / 2;
  for (const B of big) { const own = holes.filter((H) => inside(H[0], B) && !big.some((X) => X !== B && inside(X[0], B) && inside(H[0], X))), v = (P) => P.map(([x, y]) => new THREE.Vector2(x, y)), all = [B, ...own].flat(); for (const T of THREE.ShapeUtils.triangulateShape(v(B), own.map(v))) { const t = T.map((i) => all[i]), s = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]); for (const p of s < 0 ? [t[0], t[2], t[1]] : t) { pos.push(p[0], p[1], z); nor.push(0, 0, 1); } } }
  for (const P of L) P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l * -sign, ny = (p[0] - q[0]) / l * -sign; for (const [r, d] of [[p, z], [p, -z], [q, z], [q, z], [p, -z], [q, -z]]) { pos.push(r[0], r[1], d); nor.push(nx, ny, 0); } });
  const o = { pos, nor, adv: adv / PX }; cache.set(ch, o); return o;
}
// lines of letters around one middle; aL: middle of the letter, its number (the letters turn in one after another), its colour
export function build(rows) {
  const P = [], N = [], A = [], K = []; let n = 0, wide = 0; for (const { text, size, y, col } of rows) { const G = [...text].map((c) => c === ' ' ? { pos: [], nor: [], adv: .26 } : glyph(c)), w = G.reduce((s, g) => s + g.adv, 0) * size; wide = Math.max(wide, w); let x = -w / 2; for (const g of G) { const m = x + g.adv * size / 2; for (let i = 0; i < g.pos.length; i += 3) { P.push(x + g.pos[i] * size, y + g.pos[i + 1] * size, g.pos[i + 2] * size); N.push(g.nor[i], g.nor[i + 1], g.nor[i + 2]); A.push(m, n); K.push(...col); } x += g.adv * size; n++; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(A, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(K, 3)); return { g, n, wide };
}

const GOLD = [.80, .43, .085], IVORY = [.92, .84, .66], FAR = 1500, D = new THREE.Vector3(), A = new THREE.Vector3(); export const LAST = 10; // seconds in the sky
const speck = () => { const g = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['aL', 2], ['aC', 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(3 * k), k)); return g; };
export class SkyName {
  constructor(scene) {
    this.t = 99; this.cold = true; this.u = { uT: { value: 0 }, uE: { value: 0 } }; this.o = new THREE.Mesh(speck(), mat({ side: THREE.DoubleSide, uniforms: this.u, vertexShader: `in vec2 aL;in vec3 aC;uniform float uT,uE;out vec3 vP,vN,vC;void main(){float s=smoothstep(0.,1.,clamp((uT-aL.y*.07)/.8,0.,1.))*(1.-smoothstep(0.,1.,clamp((uE-aL.y*.03)/.6,0.,1.))),a=(1.-s)*1.5708,c=cos(a),k=sin(a);vec3 p=position,n=normal;p.x-=aL.x;p=vec3(p.x*c+p.z*k,p.y,p.z*c-p.x*k)*smoothstep(0.,.12,s);p.x+=aL.x;n=vec3(n.x*c+n.z*k,n.y,n.z*c-n.x*k);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=aC;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: 'in vec3 vP,vN,vC;void main(){vec3 n=normalize(vN),v=normalize(vP-cameraPosition);if(dot(n,v)>0.)n=-n;vec3 r=reflect(v,n);r.y=abs(r.y);vec3 c=vC*(SUNC*max(dot(n,SUN),0.)*.42+amb(n)*1.05+.30)+sky(normalize(r))*.10;O=vec4(haze(c,vP,mix(vP,cameraPosition,.45)),1.);}' })); this.o.frustumCulled = false; this.o.visible = false; scene.add(this.o);
  }
  // cuts one new letter a frame, long before anybody is the ace: a slow computer needs some milliseconds for each
  learn(planes) { const one = (s) => { for (const c of s) if (c !== ' ' && !cache.has(c)) { glyph(c); return true; } }; if (!one(CROWN + 'Ace Player')) for (const p of planes) if (one(p.name)) return; }
  // gets the letters ready before they are needed, so that the picture does not stop
  ready(name) { if (this.name === name) return; this.name = name; const { g, wide } = build([{ text: CROWN + ' Ace Player', size: .52, y: 1.02, col: GOLD }, { text: name, size: 1, y: 0, col: IVORY }]); this.o.geometry.dispose(); this.o.geometry = g; this.wide = wide; }
  // The name hangs in the sky like the moon: always the same way off, above the horizon and above the cross, higher where a mountain would hide it. It drifts after the look of the pilot, so that nobody misses it in a turn.
  // clear(a, b) tells if b can be seen from a
  show(name, cam, clear) { this.ready(name); this.clear = clear; this.size = Math.min(235, 1250 / this.wide); this.t = this.look = 0; this.high = this.want = .15; this.az = null; this.o.rotation.order = 'YXZ'; this.o.scale.setScalar(this.size); this.o.visible = true; this.hang(0, cam); }
  at(cam, az, e, o) { return o.set(Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)).multiplyScalar(FAR).add(cam.position); }
  hang(dt, cam) {
    cam.getWorldDirection(D); const flat = Math.hypot(D.x, D.z), h = Math.atan2(D.x, D.z), over = Math.min(1.3, Math.asin(Math.max(-1, Math.min(1, D.y))) + .15); this.az ??= h; if (flat > .35) this.az += Math.atan2(Math.sin(h - this.az), Math.cos(h - this.az)) * (1 - Math.exp(-dt * 1.7));
    if ((this.look -= dt) <= 0) { this.look = .25; const w = this.wide * this.size / FAR / 2; this.want = [.15, .27, .4, .52, .65].find((k) => [-w, 0, w].every((x) => this.clear(cam.position, this.at(cam, this.az + x, k, A)))) || .15; } this.high += (Math.max(this.want, over) - this.high) * (dt ? 1 - Math.exp(-dt * 3) : 1);
    this.at(cam, this.az, this.high, this.o.position); this.o.rotation.set(this.high, this.az + Math.PI, 0);
  }
  // cold: the first picture with these letters makes the graphics card build their program, so a speck is drawn once while the game is loading
  update(dt, cam) {
    if (this.cold) { this.cold = false; if (this.t > LAST) { this.o.visible = true; return; } } if (!this.o.visible) return; this.t += dt; this.u.uT.value = this.t; this.u.uE.value = Math.max(0, this.t - LAST + 1.4); if (this.t > LAST) { this.o.visible = false; return; } this.hang(dt, cam);
  }
  hide() { this.t = 99; this.o.visible = false; }
}
