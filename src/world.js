// The map as the game rules see it: ground height, towers, clouds, pick-ups. No drawing here, so a server can use it too.
export const N = 1024, CELL = 20, HALF = N * CELL / 2, R_WARN = 6300, R_END = 7100, CEIL = 2500;
// the mountain in the lake: its middle, how wide it is at the water, and the gate between its two tops (tools/make-map.mjs raises it, tools/map-look.mjs measures it)
export const MOUNT = { x: 230, z: 200, r: 1450, gate: [808, 583, 550] };
const S = [-.68, .5, .56], L = Math.hypot(...S);
export const SUN = S.map((v) => v / L); // towards the sun

export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 16-bit heights stored as differences, then four half-size 8-bit layers
export function pack(H, layers) {
  const n = N * N, out = new Uint8Array(n * 2 + layers.length * n / 4), q = new Uint16Array(n);
  for (let i = 0; i < n; i++) q[i] = Math.round((H[i] + 100) * 8);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const a = i ? q[k - 1] : 0, b = j ? q[k - N] : 0, c = i && j ? q[k - N - 1] : 0, d = (q[k] - (i && j ? a + b - c : a || b)) | 0, z = (d << 1 ^ d >> 31) & 65535; out[k] = z & 255; out[n + k] = z >> 8;
  }
  layers.forEach((l, m) => out.set(l, n * 2 + m * n / 4)); return out;
}
export function unpack(u) {
  const n = N * N, q = new Int32Array(n), H = new Float32Array(n), layers = [];
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    const z = u[k] | u[n + k] << 8, d = z >>> 1 ^ -(z & 1), a = i ? q[k - 1] : 0, b = j ? q[k - N] : 0, c = i && j ? q[k - N - 1] : 0; q[k] = d + (i && j ? a + b - c : a || b); H[k] = q[k] / 8 - 100;
  }
  for (let m = 0; n * 2 + (m + 1) * n / 4 <= u.length; m++) layers.push(u.subarray(n * 2 + m * n / 4, n * 2 + (m + 1) * n / 4));
  return { H, layers };
}
export async function inflate(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }

const VILL = [[-2700, -900, 15], [2900, -500, 13], [900, -1900, 12], [-4300, 1500, 11], [4700, 900, 10], [-900, 2600, 9]];
export class World {
  constructor(H, layers = []) {
    this.H = H; this.layers = layers; const R = rng(11); this.towers = []; this.houses = []; this.clouds = []; this.orbs = [];
    for (const [cx, cz, n] of VILL) {
      for (let k = 0, t = 0; k < n && t < 400; t++) { const a = R() * 6.283, r = 60 + 330 * Math.sqrt(R()), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = this.h(x, z); if (y < 4 || this.slope(x, z) > .45 || this.towers.some((q) => Math.hypot(q.x - x, q.z - z) < 34)) continue; k++; this.towers.push({ x, z, y: y - 2, h: 25 + R() * 9, w: 3.3 + R() * .7, r: R() * 1.57 }); }
      for (let k = 0, t = 0; k < n * 3 && t < 900; t++) { const a = R() * 6.283, r = 40 + 400 * Math.sqrt(R()), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = this.h(x, z); if (y < 3 || this.slope(x, z) > .5 || this.towers.some((q) => Math.hypot(q.x - x, q.z - z) < 17) || this.houses.some((q) => Math.hypot(q.x - x, q.z - z) < 20)) continue; k++; this.houses.push({ x, z, y: y - 1.5, w: 9 + R() * 6, l: 12 + R() * 8, h: 6 + R() * 3, r: R() * 3.14 }); }
    }
    for (let k = 0, t = 0; k < 54 && t < 6000; t++) { // low enough to hide in; the first ones stand around the mountain, where the fights are
      const mid = k < 22, d = 1000 + 2400 * R(), an = R() * 6.283, x = mid ? MOUNT.x + Math.cos(an) * d : (R() * 2 - 1) * 8200, z = mid ? MOUNT.z + Math.sin(an) * d : (R() * 2 - 1) * 8200, y = 430 + R() * 520, r = 150 + R() * 210; if (this.h(x, z) > y - r * .7 || this.clouds.some((c) => Math.hypot(c.x - x, c.z - z) < (c.r + r) * 1.15)) continue; k++; this.clouds.push({ x, y, z, r, s: R() * 1e6 | 0 });
    }
    const orb = (type, x, z, up) => this.orbs.push({ type, x, z, y: this.ground(x, z) + up, t: 0 });
    orb('fix', MOUNT.gate[0], MOUNT.gate[2], 130); orb('fix', -3300, -1300, 230); orb('fix', 3300, 2500, 170); orb('fix', -2400, 3600, 130); orb('nitro', 2700, -1500, 260); orb('nitro', -900, 1500, 190); orb('nitro', -1000, 4150, 120); orb('nitro', -390, -3950, 160);
    this.bins = new Map(); for (const q of this.towers) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = this.key(q.x + i * 40, q.z + j * 40); if (!this.bins.has(k)) this.bins.set(k, new Set()); this.bins.get(k).add(q); }
  }
  key(x, z) { return Math.floor(x / 100) * 4096 + Math.floor(z / 100); }
  h(x, z) { const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i, H = this.H; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; }
  ground(x, z) { return Math.max(0, this.h(x, z)); }
  slope(x, z) { return Math.hypot(this.h(x + 20, z) - this.h(x - 20, z), this.h(x, z + 20) - this.h(x, z - 20)) / 40; }
  normal(x, z, o) { const g = 12; if (this.h(x, z) <= 0) return o.set(0, 1, 0); return o.set(this.h(x - g, z) - this.h(x + g, z), 2 * g, this.h(x, z - g) - this.h(x, z + g)).normalize(); }
  tower(p, r = 3) { const b = this.bins.get(this.key(p.x, p.z)); if (b) for (const q of b) if (p.y < q.y + q.h + r && Math.abs(p.x - q.x) < q.w + r && Math.abs(p.z - q.z) < q.w + r) return q; return null; }
  inCloud(p) { for (const c of this.clouds) { const dy = (p.y - c.y) * 1.9; if (Math.abs(p.x - c.x) < c.r && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 + dy * dy < c.r * c.r * .72) return true; } return false; }
}
