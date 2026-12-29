// Which picture a computer gets. Only names and numbers here, no drawing, so that it can be tested without a page.
// px: at most so many pixels inside; dpr: how much of a dense screen is used; far: how far the fine ground goes, wood: the trees, when it is not the same; msaa: smooth edges
export const GFX = { light: { px: 1280 * 720, dpr: 1, k: 1, far: .38, wood: .5, msaa: 0 }, low: { dpr: 1, k: .75, far: .55, msaa: 0 }, mid: { dpr: 1, k: 1, far: .8, msaa: 4 }, high: { dpr: 1.5, k: 1, far: 1, msaa: 4 } };
export const NAMES = { auto: 'ავტომატური', light: 'მსუბუქი', low: 'დაბალი', mid: 'საშუალო', high: 'მაღალი' };
// the size of the inner picture for a window of w x h points. The points of a phone are large, so there more of its dense screen is used
export function inner(g, w, h, dpr = 1, scale = 1, phone = false) { const S = GFX[g], k = Math.min(dpr || 1, phone ? Math.max(S.dpr, 1.6) : S.dpr) * S.k, n = w * h * k * k, p = k * (S.px && n > S.px ? Math.sqrt(S.px / n) : 1) * scale; return [Math.max(64, Math.round(w * p)), Math.max(64, Math.round(h * p))]; }
// no graphics card at work: the processor draws, because the acceleration is switched off or the driver is missing
export const soft = (n) => /swiftshader|basic render|llvmpipe|softpipe|software/i.test(n || '');
// the first choice by the name of the card; when it is wrong, the frames of the first seconds correct it (Pace)
export function pick(n) {
  n = n || ''; if (soft(n)) return 'light';
  if (/intel/i.test(n)) return /arc/i.test(n) ? 'mid' : /iris.{0,6} xe/i.test(n) ? 'low' : 'light';
  if (/mali|adreno|powervr|videocore/i.test(n)) return 'light';
  if (/nvidia|geforce|quadro/i.test(n)) return /\bGT ?\d{3,4}\b|(?<!GTX )\b[6-9]\d0MX?\b|\bMX ?[1-3]\d0\b|\bNVS\b|\bquadro (k|m|nvs|p[4-6]\d0\b)|\b(8|9)\d00\b|\b[23][1]\dM?\b/i.test(n) ? 'light' : 'high';
  if (/\bamd\b|\bati\b|radeon/i.test(n)) return /\b(RX|Pro W?\d|VII)\b/i.test(n) ? 'high' : /\b[678]\d0M\b/i.test(n) ? 'low' : /\bR9\b/i.test(n) ? 'mid' : 'light';
  return 'high';
}
export function cardName(gl) { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); } catch { return ''; } }
// the name without the words of the driver, for the settings screen
export const plainName = (n) => { const m = /^ANGLE \([^,]*, ?(.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D.*| OpenGL.*|, .*)?\)$/i.exec(n || ''); return (m ? m[1] : n || '').replace(/\((R|TM)\)/gi, '').replace(/,? or similar/i, '').replace(/\s+/g, ' ').trim().slice(0, 48); };

// Keeps 60 frames: makes the inner picture smaller when the card cannot keep up, larger again when it can. When the picture chose itself and gets
// smaller than auto (or there are fewer than 25 frames), it says 'light' once. A size that was too much once is tried again later and later, so the picture does not jump up and down. add(): the time of one frame in ms; returns '', 'size' or 'light'
export class Pace {
  constructor() { this.scale = 1; this.fps = 0; this.reset(); }
  reset() { this.scale = 1; this.need = 8; this.up = false; this.t = this.n = this.good = this.bad = 0; }
  skip() { this.t = this.n = 0; }
  add(d, auto) {
    this.t += d; this.n++; if (this.t <= 900) return ''; const f = this.fps = 1000 * this.n / this.t; this.t = this.n = 0; this.bad = f < 54 ? this.bad + 1 : 0;
    if (this.bad > 1 && auto && (f < 25 || this.scale < auto)) { this.reset(); return 'light'; }
    if (this.bad > 1 && this.scale > .55) { if (this.up) this.need *= 3; this.up = false; this.bad = this.good = 0; this.scale = Math.max(.55, this.scale - .12); return 'size'; }
    if (f > 58 && this.scale < 1 && ++this.good > this.need) { this.up = true; this.scale = Math.min(1, this.scale + .12); this.good = 0; return 'size'; }
    return '';
  }
}
