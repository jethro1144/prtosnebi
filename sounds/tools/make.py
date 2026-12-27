# Cuts and layers the real recordings in ../raw into src/sounds.bin (mono, 32 kHz, 8-bit mu-law) for the game.
# File: uint32 length of the JSON, the JSON [{n, at, len, r?, a?, b?}] (r = its own rate, 32000 if missing; a and b = loop points in seconds * 32000), then the bytes.
import numpy as np, pathlib, sys, json, struct
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from spec import raw, SR, sheet; from find import env, about
OUT = 32000; L = lambda n, a, b: np.fromfile(raw / f'{n}.f32', np.float32)[int(a * SR):int(b * SR)].astype(np.float64); db = lambda x: 10 ** (x / 20)
def filt(x, lo=0, hi=1e9, slope=2):  # soft band edges, done on the spectrum
    S = np.fft.rfft(x, len(x) + 4096); f = np.fft.rfftfreq(len(x) + 4096, 1 / SR); g = 1 / (1 + (f / hi) ** (2 * slope)); g = g * (1 - 1 / (1 + (f / max(lo, 1e-3)) ** (2 * slope)) if lo else 1); return np.fft.irfft(S * g)[:len(x)]
def rate(x, r): n = int(len(x) / r); return np.interp(np.arange(n) * r, np.arange(len(x)), filt(x, hi=min(1, 1 / r) * 21000, slope=6) if r > 1 else x)
def onset(x): e = env(x, 1); return max(0, int(np.argmax(e > .3 * e.max())) - 1) * SR // 1000
def cut(n, t, dur, fade=.06, r=1.0): x = rate(L(n, t - .02, t + dur * r + .05), r); x = x[max(0, onset(x) - 24):][:int(dur * SR)].copy(); k = int(fade * SR); x[-k:] *= np.linspace(1, 0, k) ** 1.5; x[:24] *= np.linspace(0, 1, 24); return x / abs(x).max()
def decay(x, ms): return x * np.exp(-np.arange(len(x)) / SR / (ms / 1000))
def crisp(x, lo): y = filt(x, lo); y = y + 1.6 * filt(y, 1500); return y / abs(y).max()
def mix(dur, *parts): y = np.zeros(int(dur * SR)); [y.__setitem__(slice(0, min(len(x), len(y))), y[:min(len(x), len(y))] + x[:len(y)] * g) for x, g in parts]; return y
def press(y, drive, top=.97): y = np.tanh(y / abs(y).max() * drive); k = int(.02 * SR); y[-k:] *= np.linspace(1, 0, k); return y / abs(y).max() * top
S = {}
# guns: a real burst of the 12.7 mm M3P, 15 shots a second; a low body from another real 12.7 mm under every shot
x = L('160355', .60, 3.06); e = env(x, 1); on = []
for i in range(3, len(e)):
    if e[i] > 2.0 * e[max(0, i - 9):i - 1].mean() and e[i] > .10 and i < 1690 and (not on or i - on[-1] > 45): on.append(i)
print('shots', len(on), 'gaps ms', np.diff(on).tolist())
low = filt(cut('239138', 1.27, .11, .03), 55, 260); y = filt(x, 70); y += .55 * (filt(x, 2200) * 1.0)
for i in on: k = i * SR // 1000; m = min(len(low), len(y) - k); y[k:k + m] += low[:m] * .30
a, b = on[5], on[-2]; w = int(.012 * SR); A = a * SR // 1000 - 60; near = [np.dot(y[A:A + 900], y[B:B + 900]) for B in range(b * SR // 1000 - 160, b * SR // 1000 + 40)]; B = b * SR // 1000 - 160 + int(np.argmax(near)); k = np.linspace(0, 1, w); y1 = y.copy(); y1[B - w:B] = y[B - w:B] * (1 - k) + y[A - w:A] * k
s0 = on[0] * SR // 1000 - 60; g = np.tanh(y1 / abs(y1).max() * 2.1); g /= abs(g).max(); S['gun'] = (g[s0:B + 480] * .95, (A - s0) / SR, (B - s0) / SR); t0 = on[-1] * SR // 1000 - 60; tail = g[t0:t0 + int(.75 * SR)].copy(); tail *= np.linspace(1, 0, len(tail)) ** 1.3; S['tail'] = (tail * .95,)
# my bullets in their metal: the heavy blow of a car bonnet, a pierced plate, and the ring of a small steel piece slowed down until it rings like a big one.
# Most of it lies at 150-2500 Hz: my own cannon covers this place, and a sound that is only bright is left as a thin click
tick = [.1, 4.452, 7.284, 10.564, 12.41, 14.374, 17.52]; plate = [.148, .548, 1.164, 3.414, 4.052, 7.956, 6.32]; hood = [2.552, 6.42, 8.784, 4.356, 11.794, 17.2, 13.442]; steel = [12.41, 14.374, 17.52, 12.824, 14.836, 18.146]
for i in range(6): r = 1 + (i % 3 - 1) * .06; S[f'hit{i}'] = (press(mix(.42, (filt(cut('396686', hood[i], .26, .1, .80 * r), 100, 900), .42), (filt(decay(cut('116645', plate[i], .36, .12, .70 * r), 130), 380, 4800), 1.15), (filt(decay(cut('182263', steel[i], .40, .15, .38 * r), 150), 600, 5000), 1.9), (filt(decay(cut('116645', plate[i], .05, .02, 1.0), 9), 1200, 7000), .75)), 2.2),)
# their bullets in my plane: the same metal, closer, lower and longer
for i in range(5): r = .80 + (i % 3) * .05; S[f'slam{i}'] = (press(mix(.52, (crisp(decay(cut('116645', plate[i + 2], .4, .15, r), 170), 90), 1.0), (filt(cut('396686', hood[i + 2], .3, .12, r), 40, 900), .55), (cut('182263', tick[(i + 3) % 7], .5, .2, r), .8)), 1.9),)
# a bullet passing close by
for i, t in enumerate((2.38, 3.006, 3.592, 4.208)): S[f'zip{i}'] = (press(decay(filt(cut('675602', t, .16, .08), 500), 38), 1.3, .9),)
# the fuel tank goes up: a real blast in the open with falling bits, the body of the same blast an octave lower, a ball of real fire, and metal parts
def swell(n, up, down): t = np.arange(n) / SR; return np.minimum(1, t / up) ** 1.5 * np.exp(-np.maximum(0, t - up) / down)
def at(x, t): return np.concatenate([np.zeros(int(t * SR)), x])
for i, r in enumerate((.84, .94, .76)):
    dur = 3.0; w = rate(L('530163', 0, dur * r + .1), r)[:int(dur * SR)]; w[:96] *= np.linspace(0, 1, 96); w /= abs(w).max(); deep = filt(rate(L('530163', 0, 1.0), .5), 28, 130); deep *= swell(len(deep), .012, .45); deep /= abs(deep).max(); fire = filt(L('674903', 6 + 5 * i, 6 + 5 * i + 2.8), 45, 5000); fire *= swell(len(fire), .16, .62); fire /= abs(fire).max()
    bits = [(at(S[f'slam{(i + j) % 5}'][0], t), g) for j, (t, g) in enumerate(((.03, .5), (.31 + .05 * i, .26), (.74, .16), (1.22 + .07 * i, .10)))]; y = mix(dur, (w, 1.0), (deep, .95), (fire, .62), *bits); y *= np.minimum(1, (dur - np.arange(len(y)) / SR) / .8) ; S[f'blast{i}'] = (press(y, 2.2),)
# fuel burning on a plane: a loop of the same real fire
x = filt(L('674903', 24, 26.3), 60, 6000); w = int(.3 * SR); n = int(1.9 * SR); k = np.linspace(0, 1, w); y = x[w:n + w].copy(); y[-w:] = y[-w:] * np.sqrt(1 - k) + x[:w] * np.sqrt(k); y = np.tanh(y / abs(y).max() * 1.6); S['burn'] = (y / abs(y).max() * .8,)
# the cannon of the jets: a real burst of the A-10, 63 shots a second, with a crisp blow of the 12.7 mm under every shot, so it is heard from the cockpit too
def ring(x, n, w): k = np.linspace(0, 1, w); y = x[w:n + w].copy(); y[-w:] = y[-w:] * np.sqrt(1 - k) + x[:w] * np.sqrt(k); return y  # a loop without a seam
one = filt(cut('239138', 1.27, .05, .02), 160, 9000); one = one + 2.4 * filt(one, 2000); one /= abs(one).max(); gap = SR // 63; n = gap * 57; c0 = filt(L('205582', 79.62, 79.62 + n / SR + .1), 60); c0 = ring(c0, n, int(.06 * SR)); c0 /= np.percentile(abs(c0), 99.5); y = np.concatenate([c0, c0[:gap * 4]]); rn = np.random.default_rng(3)
for i in range(len(y) // gap): k = i * gap; m = min(len(one), len(y) - k); y[k:k + m] += one[:m] * (.75 + .25 * rn.random()) * 1.1
g = np.tanh(y / np.percentile(abs(y), 99.5) * 1.7); S['cannon'] = (g / abs(g).max() * .95, gap * 2 / SR, (gap * 2 + n) / SR); t1 = filt(L('205582', 81.0, 81.62), 60, 3000); t1 = np.concatenate([t1, np.zeros(int(.25 * SR))]); far = filt(np.convolve(t1[:int(.12 * SR)], rn.normal(size=int(.7 * SR)) * np.exp(-np.arange(int(.7 * SR)) / SR / .16)), 60, 1500)[:len(t1)]; far = np.concatenate([far, np.zeros(len(t1) - len(far))]); t1 = t1 / abs(t1).max() * np.exp(-np.arange(len(t1)) / SR / .05) + far / abs(far).max() * .55 * np.exp(-np.arange(len(t1)) / SR / .22); S['ctail'] = (press(t1, 1.4, .9),)
# the jet engine: a real F/A-18 at power, the whistle of its turbine, and the deep tearing roar of the afterburner from a fly-by
def level(y, drive=0, top=.8): y = y / abs(y).max(); y = np.tanh(y * drive) if drive else y; return y / abs(y).max() * top  # for loops: no fade at the end
def steady(x): h = int(.05 * SR); e = np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same')) + 1e-6; return x / e * e.mean()
x = steady(filt(L('162445', 49.4, 52.6), 45)); S['jet'] = (level(ring(x, int(2.5 * SR), int(.5 * SR))),); x = steady(filt(L('162445', 24.6, 27.4), 300)); S['whine'] = (level(ring(x, int(2.1 * SR), int(.5 * SR))),)
x = filt(L('147819', 2.2, 5.1), 30, 260); x = steady(x); x /= abs(x).max(); q = steady(filt(L('162445', 85.4, 88.3), 60, 2600)); q /= abs(q).max(); rag = filt(rn.normal(size=len(x)), 0, 24); rag = np.clip(rag / rag.std(), -1.5, 2.5) * .28 + 1; hiss = filt(rn.normal(size=len(x)), 400, 2600); hiss /= abs(hiss).max(); m = min(len(x), len(q)); x = x[:m] + q[:m] * .8 + hiss[:m] * rag[:m] ** 3 * .55; S['burner'] = (level(ring(x, int(2.2 * SR), int(.5 * SR)), 1.3, .85),)
for k in ('jet', 'whine', 'burner'): y = S[k][0]; e = abs(y[-1] - y[0]); print(k, 'jump at the seam', round(float(e), 3), 'typical step', round(float(abs(np.diff(y)).mean()), 3))
# a missile leaves the wing: a real Hellfire launch in front, the roar of a real Tomahawk start behind it; and a flare: a dull thump and the hiss of real fire
q = L('162380', .5, 3.1); q = filt(q, 35, 7000); q /= abs(q).max(); q *= swell(len(q), .05, .62); w = L('162368', 0, 2.3); w = filt(w, 120); w /= abs(w).max(); w *= swell(len(w), .004, .55); snap = filt(cut('396686', 2.552, .2, .1, .8), 60, 1800); hiss = filt(rn.normal(size=len(q)), 1500, 9000); hiss *= swell(len(hiss), .03, .38); hiss /= abs(hiss).max()
y = mix(2.4, (q, 1.0), (w, .8), (snap, .5), (hiss, .30)); y *= np.minimum(1, (2.4 - np.arange(len(y)) / SR) / .7); S['launch'] = (press(y, 1.9),)
f = filt(L('674903', 11, 12.2), 700, 9000); f = steady(f); f *= swell(len(f), .02, .3); f /= abs(f).max(); th = filt(cut('396686', 6.42, .22, .12, .62), 40, 700); y = mix(1.1, (th, .55), (crisp(at(f, .01), 1300), .95)); y *= np.minimum(1, (1.1 - np.arange(len(y)) / SR) / .4); S['flare'] = (press(y, 1.5, .9),)
SLOW = {'launch': 22050, 'flare': 22050, 'jet': 12000, 'whine': 16000, 'burner': 8000, 'burn': 16000, 'blast0': 16000, 'blast1': 16000, 'blast2': 16000}  # low sounds do not need more, and the page stays small
def ulaw(x): m = np.log1p(255 * np.minimum(1, abs(x))) / np.log(256); return np.round(np.sign(x) * m * 127 + 128).clip(0, 255).astype(np.uint8)
J, D, at = [], [], 0
for n, v in S.items():
    o = SLOW.get(n, OUT); z = rate(v[0], SR / o); q = ulaw(z); d = {'n': n, 'at': at, 'len': len(q), **({'r': o} if o != OUT else {})}
    if len(v) > 1: d['a'], d['b'] = round(v[1] * OUT), round(v[2] * OUT)
    J.append(d); D.append(q.tobytes()); at += len(q); bnd, tn, l, ms = about(v[0]); e10 = env(v[0], 10); print(f'{n:6} {len(q) / o:.2f}s  energy % <200 -600 -2k -6k -20k {bnd}  rms first 80 ms {20 * np.log10(np.sqrt((v[0][:3840] ** 2).mean())):.1f} dB  tones {tn[:5]}  -20 dB after {ms} ms', d.get('a', ''), d.get('b', ''))
j = json.dumps(J, separators=(',', ':')).encode(); out = pathlib.Path(__file__).resolve().parents[2] / 'src' / 'sounds.bin'; out.write_bytes(struct.pack('<I', len(j)) + j + b''.join(D)); print('sounds.bin', round(out.stat().st_size / 1024), 'KB')
if len(sys.argv) > 1: g, a_, b_ = S['gun']; sheet([('gun, looped twice, then tail', np.concatenate([g[:int(b_ * SR)], g[int(a_ * SR):int(b_ * SR)], S['tail'][0]])), ('hits', np.concatenate([S[f'hit{i}'][0] for i in range(6)])), ('slams', np.concatenate([S[f'slam{i}'][0] for i in range(5)])), ('zips', np.concatenate([S[f'zip{i}'][0] for i in range(4)])), *[(f'blast{i}', S[f'blast{i}'][0]) for i in range(3)], ('launch', S['launch'][0]), ('flare', S['flare'][0]), ('burn twice', np.concatenate([S['burn'][0]] * 2)), ('cannon, looped twice, then tail', np.concatenate([S['cannon'][0]] * 2 + [S['ctail'][0]])), *[(k + ' twice', np.concatenate([S[k][0]] * 2)) for k in ('jet', 'whine', 'burner')]], sys.argv[1])
