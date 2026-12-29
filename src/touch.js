// Flying with two thumbs: the left one moves a stick that appears where it lands, the right one presses the buttons, or slides over the screen to aim finely.
// Only numbers here: hud.js draws what this says, main.js turns it into flying.
import { clamp } from './world.js';

const DEAD = .1, TAP = 260, SLIP = 7; // the middle of the stick that does nothing; a press shorter than this (ms) switches the boost on for good; a finger that moves less than this (px) does not aim
export class Pad {
  constructor() { this.on = false; this.W = 844; this.H = 390; this.safe = [0, 0, 0, 0]; this.B = []; this.clear(); this.place(844, 390); }
  // safe: what the notch and the round corners take away [top, right, bottom, left]; jet: missiles and flares are there
  place(W, H, safe = this.safe, jet = true) {
    const t = this.t = clamp(Math.min(H / 390, W / 760), .78, 1.45), [a, r, b, l] = safe; this.W = W; this.H = H; this.safe = safe; this.jet = jet; this.R = 54 * t; this.home = { x: l + 98 * t, y: H - b - 94 * t };
    const at = (k, x, y, R) => ({ k, x: W - r - x * t, y: H - b - y * t, r: R * t }); this.B = [at('fire', 80, 82, 44), at('boost', 64, 182, 30), ...jet ? [at('flare', 164, 146, 27), at('mis', 178, 54, 33), at('brake', 256, 44, 26)] : [at('brake', 172, 52, 28)], { k: 'pause', x: W - r - 32 * t, y: a + 30 * t, r: 17 * t }, { k: 'view', x: W - r - 86 * t, y: a + 30 * t, r: 17 * t }];
  }
  clear() { this.ids = new Map(); this.held = new Set(); this.s = null; this.dx = this.dy = 0; this.latch = false; }
  has(k) { return this.held.has(k) || k === 'boost' && this.latch; }
  // which thing is under a finger: the nearest button (a little more than its circle counts), the score on top, the stick on the left, otherwise the free part on the right
  what(x, y) { let b = null, n = 1; for (const q of this.B) { const d = Math.hypot(x - q.x, y - q.y) / (q.r * 1.12 + 8 * this.t); if (d < n) { n = d; b = q.k; } } return b || (Math.abs(x - this.W / 2) < 125 * this.t && y < this.safe[0] + 62 * this.t ? 'table' : x < this.W * .46 ? 'stick' : 'look'); }
  down(id, x, y, now) {
    let k = this.what(x, y); if (k === 'stick' && this.s) k = 'look'; const o = { k, x, y, t: now, x0: x, y0: y, slip: false }; this.ids.set(id, o);
    // the stick stands under the finger, but far enough from the edge that it can be pushed all the way to every side
    if (k === 'stick') this.s = { x: clamp(x, this.safe[3] * .5 + this.R * .85, this.W), y: clamp(y, 0, this.H - this.safe[2] * .5 - this.R * .85), dx: 0, dy: 0 }, this.pull(x, y);
    else if (k === 'boost') { o.was = this.latch; this.latch = false; this.held.add(k); } else if (k !== 'look') { this.held.add(k); if (k === 'brake') this.latch = false; } return k;
  }
  pull(x, y) { const s = this.s, d = Math.hypot(x - s.x, y - s.y), m = this.R * 1.15; if (d > m) { s.x += (x - s.x) * (1 - m / d); s.y += (y - s.y) * (1 - m / d); } s.dx = (x - s.x) / this.R; s.dy = (y - s.y) / this.R; }
  move(id, x, y) {
    const o = this.ids.get(id); if (!o) return; if (o.k === 'stick') this.pull(x, y); else if (o.k === 'look' || o.k === 'fire') { if (!o.slip && Math.hypot(x - o.x0, y - o.y0) < SLIP) return; if (o.slip) { this.dx += x - o.x; this.dy += y - o.y; } o.slip = true; } o.x = x; o.y = y;
  }
  up(id, now) { const o = this.ids.get(id); if (!o) return ''; this.ids.delete(id); if (o.k === 'stick') this.s = null; else if (![...this.ids.values()].some((q) => q.k === o.k)) this.held.delete(o.k); if (o.k === 'boost') this.latch = !o.was && now - o.t < TAP; return o.k; }
  // the stick from -1 to 1, up is minus; a small push turns finely
  stick() { const s = this.s; if (!s) return { x: 0, y: 0, v: 0 }; const d = Math.hypot(s.dx, s.dy), v = clamp((d - DEAD) / (1 - DEAD)) ** 1.45; return v ? { x: s.dx / d * v, y: s.dy / d * v, v } : { x: 0, y: 0, v: 0 }; }
  // how far the right thumb has slid since the last question, in px
  slide() { const o = [this.dx, this.dy]; this.dx = this.dy = 0; return o; }
}
