// Bakes the Caucasus map once: shape, erosion, sun shadows, open sky, forest. Result: src/map.bin (+ a preview picture).
import { writeFileSync } from 'fs'; import { deflateRawSync, deflateSync, crc32 } from 'zlib';
import { N, CELL, HALF, SUN, clamp, lerp, sstep, rng, pack } from '../src/world.js';
const T0 = Date.now(), log = (s) => console.log(((Date.now() - T0) / 1000).toFixed(1) + 's', s), n2 = N * N, H = new Float32Array(n2);
// gradient noise
const R = rng(20261227), P = new Uint8Array(512); { const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const GX = new Float32Array(256), GY = new Float32Array(256); for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i * 6.28318 / 256); GY[i] = Math.sin(i * 6.28318 / 256); }
const gn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), I = i & 255, J = j & 255, A = P[I] + J, B = P[I + 1] + J, d = (h, p, q) => GX[h] * p + GY[h] * q; return 1.5 * lerp(lerp(d(P[A & 511], a, b), d(P[B & 511], a - 1, b), u), lerp(d(P[A + 1 & 511], a, b - 1), d(P[B + 1 & 511], a - 1, b - 1), u), v); };
const fbm = (x, y, o) => { let s = 0, a = .5; for (; o--; a *= .5, x = x * 2.03 + 17.1, y = y * 2.03 + 9.7) s += a * gn(x, y); return s; };
const ridge = (x, y, o) => { let s = 0, a = .55, w = 1; for (; o--; a *= .48, x = x * 2.07 + 5.3, y = y * 2.07 + 31.7) { let r = 1 - Math.abs(gn(x, y)); r *= r; r *= w; w = clamp(r * 1.7); s += a * r; } return s; };
// smooth path through points -> dense polyline, distance field by brushing
const path = (pts) => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const p = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]]; for (let t = 0; t < 1; t += .01) { const f = (k) => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3); o.push([f(0), f(1)]); } } return o; };
const dist = (poly, max) => { const D = new Float32Array(n2).fill(max), c = Math.ceil(max / CELL); for (const [x, z] of poly) { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); for (let b = Math.max(0, j - c); b <= Math.min(N - 1, j + c); b++) for (let a = Math.max(0, i - c); a <= Math.min(N - 1, i + c); a++) { const d = Math.hypot(a * CELL - HALF - x, b * CELL - HALF - z), k = b * N + a; if (d < D[k]) D[k] = d; } } return D; };
const canyon = path([[-8600, 4700], [-6700, 4300], [-5200, 3500], [-3900, 4350], [-2500, 3600], [-1000, 4250], [350, 3500], [1700, 4050], [2850, 3200], [3250, 2000], [2500, 900], [1500, 350]]), river = path([[-10200, -1200], [-7600, -300], [-5600, 700], [-3900, 100], [-2300, 500], [-900, 250]]), east = path([[1500, 0], [3600, 350], [5600, -300], [7600, 500], [10200, 100]]);
const DC = dist(canyon, 1700), DR = dist(river, 420), DE = dist(east, 420); log('paths');
const vc = (x) => 520 * Math.sin(x / 2700) + 220 * Math.sin(x / 1200 + 1);
// the mountain that stands in the lake: a high horn, a lower one, a gate between them (MOUNT in world.js knows the same places), long ribs that run down to the water
const rib = (x, z, X, Z, h, R, p, n, s) => { const a = Math.atan2(z - Z, x - X), d = Math.hypot(x - X, z - Z), t = d / R, k = 1 + (.15 * Math.sin(a * n + s) + .09 * Math.sin(a * (2 * n - 1) + s * 2.3)) * clamp(t * 2.2); return h * Math.pow(clamp(1 - t * k), p); };
const peaks = (x, z) => { const u = x + 150 * fbm(x / 420 + 21, z / 420 + 4, 4), v = z + 150 * fbm(x / 420 + 71, z / 420 + 33, 4); return Math.max(rib(u, v, 20, 120, 1960, 1290, 1.3, 5, 1), rib(u, v, 1080, 640, 1240, 760, 1.2, 4, 2.4), rib(u, v, -1560, 760, 470, 300, 1.1, 3, 0), rib(u, v, 420, -1330, 380, 260, 1.1, 3, 1.7)); };
const PK = new Float32Array(n2);
const horn = (x, z, X, Z, h, w) => { const d = Math.hypot(x - X, z - Z); return h * Math.exp(-Math.pow(d / w, .85)); };
for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
  const x0 = i * CELL - HALF, z0 = j * CELL - HALF, x = x0 + 420 * fbm(x0 / 2100, z0 / 2100, 3), z = z0 + 420 * fbm(x0 / 2100 + 50, z0 / 2100 + 9, 3), dv = z - vc(x), ad = Math.abs(dv), north = dv < 0 ? 1.18 : .8;
  const m = sstep(700, 4300, ad), rd = ridge(x / 3300, z / 3300, 7), hills = 34 + 46 * fbm(x / 900, z / 900, 5) + sstep(300, 1700, ad) * (90 + 120 * fbm(x / 1500 + 7, z / 1500, 5));
  let h = hills + m * (110 + 1020 * north * rd * rd * 1.2 + 130 * fbm(x / 700, z / 700, 4)); const r = Math.hypot(x0, z0); h += sstep(6400, 9400, r) * (160 + 420 * rd);
  if (h > 950) h = 950 + (h - 950) * .42; const up = Math.max(horn(x0, z0, -700, -4560, 1780, 700), horn(x0, z0, -60, -4720, 1660, 620)); h = Math.max(h, h * .4 + up * (.80 + .34 * ridge(x0 / 620 + 3, z0 / 620, 5) + .12 * fbm(x0 / 200, z0 / 200, 3)));
  // canyon country: a tilted plateau cut by a gorge
  const pl = 1 - sstep(700, 1650, DC[k]), low = sstep(900, 2500, z0); h = lerp(h, lerp(h, 330 + 70 * fbm(x / 1400, z / 1400, 4) + 40 * Math.max(0, fbm(x / 500, z / 500, 3)), .82), pl * low);
  const pk = PK[k] = peaks(x0, z0); if (pk > 0) h = Math.max(h * (1 - sstep(0, 120, pk)), pk * (.70 + .50 * ridge(x0 / 700 + 11, z0 / 700 + 3, 6)) + 34 * fbm(x0 / 170, z0 / 170, 4) * sstep(30, 260, pk)); H[k] = h;
}
log('shape');
{ // rain: droplets carry rock from the slopes to the valleys
  const S = 1 / CELL, M = Float32Array.from(H, (v) => v * S), F = globalThis.FLOW = new Float32Array(n2), rad = 2, br = []; let ws = 0; for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const w = Math.max(0, rad + .5 - Math.hypot(x, y)); if (w) { br.push([y * N + x, w]); ws += w; } } br.forEach((b) => b[1] /= ws);
  for (let d = 0; d < 420000; d++) {
    let x = 3 + R() * (N - 7), y = 3 + R() * (N - 7), dx = 0, dy = 0, sp = 1, wa = 1, se = 0;
    for (let s = 0; s < 46; s++) {
      const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * N + i, a = M[k], b = M[k + 1], c = M[k + N], e = M[k + N + 1], gx = (b - a) * (1 - v) + (e - c) * v, gy = (c - a) * (1 - u) + (e - b) * u, h = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v;
      dx = dx * .06 - gx * .94; dy = dy * .06 - gy * .94; const l = Math.hypot(dx, dy); if (l < 1e-6) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 3 || y < 3 || x > N - 5 || y > N - 5) break;
      const I = x | 0, J = y | 0, U = x - I, V = y - J, K = J * N + I, nh = M[K] * (1 - U) * (1 - V) + M[K + 1] * U * (1 - V) + M[K + N] * (1 - U) * V + M[K + N + 1] * U * V, dh = nh - h, cap = Math.max(-dh * sp * wa * 4, .008); F[k] += wa;
      if (se > cap || dh > 0) { const q = dh > 0 ? Math.min(dh, se) : (se - cap) * .28; se -= q; M[k] += q * (1 - u) * (1 - v); M[k + 1] += q * u * (1 - v); M[k + N] += q * (1 - u) * v; M[k + N + 1] += q * u * v; }
      else { const q = Math.min((cap - se) * .26, -dh); for (const [o, w] of br) M[k + o] -= q * w; se += q; }
      sp = Math.sqrt(Math.max(.01, sp * sp - dh * 4)); wa *= .985;
    }
  }
  for (let k = 0; k < n2; k++) H[k] = M[k] / S;
}
for (let it = 0; it < 26; it++) for (let k = N; k < n2 - N; k++) for (const o of [1, -1, N, -N]) { const d = H[k] - H[k + o], hold = PK[k] > 40 ? 31 : 23; if (d > hold) { const q = (d - hold) * .2; H[k] -= q; H[k + o] += q; } } // loose rock slides until it holds
log('erosion');
for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { // water after the rain, so nothing fills it up
  const x = i * CELL - HALF, z = j * CELL - HALF, w = fbm(x / 420, z / 420, 4); let h = Math.max(H[k], 5 + 5 * w);
  const cw = 62 + 26 * w, wall = 95 + 60 * w, low = sstep(1900, 3000, z); h = lerp(-7, h, lerp(sstep(26, 190, DC[k]), sstep(cw, cw + wall, DC[k]), low)); // steep walls in the south, soft banks in the valley
  h = lerp(-5, h, sstep(24, 230, DR[k] + 30 * w)); h = lerp(-5, h, sstep(24, 230, DE[k] + 30 * w));
  const lk = Math.hypot((x - 280) / 2900, (z - 200) / 2330) + .26 * w, pk = PK[k]; h = lerp(-32, h, Math.max(sstep(.74, 1.08, lk), sstep(6, 90, pk + 30 * w))); H[k] = h;
}
const slope = (i, j) => { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(N - 1, j + 1); return Math.hypot(H[j * N + b] - H[j * N + a], H[d * N + i] - H[c * N + i]) / 2 / CELL; }, at = (x, y) => { const i = clamp(x, 0, N - 1.001), j = clamp(y, 0, N - 1.001), a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * N + a; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v; };
const h2 = N / 2, sh = new Uint8Array(h2 * h2), ao = new Uint8Array(h2 * h2), fl = new Uint8Array(h2 * h2), fo = new Uint8Array(h2 * h2), sl = Math.hypot(SUN[0], SUN[2]), sx = SUN[0] / sl, sz = SUN[2] / sl, tan = SUN[1] / sl; let mx = 0; for (const v of H) mx = Math.max(mx, v);
for (let j = 0, k = 0; j < h2; j++) for (let i = 0; i < h2; i++, k++) {
  const X = i * 2 + .5, Y = j * 2 + .5, y0 = Math.max(0, at(X, Y)) + 3; let s = 1; for (let t = 1.5; t < 400 && s > 0; t *= 1.05, t += .5) { const y = y0 + t * CELL * tan; if (y > mx) break; s = Math.min(s, .5 + (y - at(X + sx * t, Y + sz * t)) / (t * CELL) * 26); } sh[k] = Math.round(clamp(s) * 31) * 8;
  let o = 0; for (let a = 0; a < 8; a++) { const c = Math.cos(a * .7854), d = Math.sin(a * .7854); let m = 0; for (let t = 2; t < 70; t *= 1.6) m = Math.max(m, (at(X + c * t, Y + d * t) - y0) / (t * CELL)); o += 1 - m / Math.sqrt(1 + m * m); } ao[k] = Math.round(o / 8 * 31) * 8;
  const F = FLOW, q = j * 2 * N + i * 2; fl[k] = Math.round(clamp(Math.log2(1 + (F[q] + F[q + 1] + F[q + N] + F[q + N + 1]) / 4) / 9) * 31) * 8;
  const x = X * CELL - HALF, z = Y * CELL - HALF, h = at(X, Y), g = slope(i * 2, j * 2), d = fbm(x / 640 + 3, z / 640, 5) + .5 * fbm(x / 150, z / 150, 3); fo[k] = Math.round(clamp(sstep(-.08, .16, d + .12 * sstep(.15, .5, g)) * sstep(8, 26, h) * (1 - sstep(560, 760, h + 160 * d)) * (1 - sstep(.75, 1.05, g))) * 31) * 8;
}
log('light and forest');
const raw = pack(H, [sh, ao, fl, fo]), z = deflateRawSync(raw, { level: 9 }); writeFileSync(new URL('../src/map.bin', import.meta.url), z); log(`map.bin ${(z.length / 1e6).toFixed(2)} MB, top ${mx.toFixed(0)} m`);
{ // preview
  const W = h2, rgb = Buffer.alloc(W * (W * 3 + 1)); for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k++) { const q = j * 2 * N + i * 2, h = H[q], nx = H[q] - H[q + 1], nz = H[q] - H[q + N], l = Math.hypot(nx, CELL, nz), li = clamp((nx * SUN[0] + CELL * SUN[1] + nz * SUN[2]) / l) * sh[k] / 248 + .35 * ao[k] / 248; let c = h <= 0 ? [40, 90, 120] : h > 950 ? [235, 240, 245] : slope(i * 2, j * 2) > .8 ? [130, 120, 110] : [120, 140, 80]; const f = h > 0 ? fo[k] / 248 : 0; c = c.map((v, m) => lerp(v, [45, 75, 45][m], f * .8) * (h <= 0 ? 1 : li)); const o = j * (W * 3 + 1) + 1 + i * 3; for (let m = 0; m < 3; m++) rgb[o + m] = clamp(c[m], 0, 255); }
  const ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); }, hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(W, 4); hd[8] = 8; hd[9] = 2;
  writeFileSync(new URL('../tools/map-preview.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(rgb)), ch('IEND', Buffer.alloc(0))]));
}
