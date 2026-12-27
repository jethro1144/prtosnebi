import numpy as np, sys; sys.path.insert(0, 'sounds/tools')
from spec import raw, SR, sheet
L = lambda n, a=0, b=None: np.fromfile(raw / f'{n}.f32', np.float32)[int(a * SR):None if b is None else int(b * SR)]
def env(x, ms=2): h = int(SR * ms / 1000); return np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1)) + 1e-6
def hits(n, a=0, gap=.12, k=2.5, lo=.12):
    e = env(L(n, a)); top = np.percentile(e, 99.7); r = np.array([e[i:i + 6].max() / e[max(0, i - 20):max(1, i - 1)].mean() for i in range(len(e))]); o = []
    for i in np.argsort(r)[::-1]:
        if r[i] > k and e[i:i + 8].max() > lo * top and all(abs(i - j) > gap / .002 for j in o): o.append(i)
    return [a + i * .002 for i in sorted(o)]
def about(x):
    n = min(len(x), 16384); S = np.abs(np.fft.rfft(x[:n] * np.hanning(n * 2)[n:], 32768)) ** 2; f = np.fft.rfftfreq(32768, 1 / SR); T = S.sum() + 1e-15; b = [round(100 * S[(f >= p) & (f < q)].sum() / T) for p, q in ((30, 200), (200, 600), (600, 2000), (2000, 6000), (6000, 20000))]; s = np.sqrt(S); m = np.convolve(s, np.ones(161) / 161, 'same'); t = [int(f[i]) for i in range(60, 9000) if s[i] == s[max(0, i - 40):i + 41].max() and s[i] > 4 * m[i] and s[i] > .12 * s.max()]
    e = env(x); p = e.argmax(); d = np.where(e[p:] < e[p] * .1)[0]; return b, t[:9], round(float(e.max()), 3), int((d[0] if len(d) else len(e) - p) * 2)
if __name__ == '__main__':
    for n, a in (('116645', 0), ('182263', 0), ('396686', 0), ('675944', 2.05)):
        o = hits(n, a); print(f'\n{n}: {len(o)} hits; [time] energy % <200 -600 -2k -6k -20k | tones | loud | ms to -20 dB')
        for i, t in enumerate(o[:44]): nx = o[i + 1] if i + 1 < len(o) else t + 1; b, tn, l, d = about(L(n, t - .002, min(t + .7, nx - .01))); print(f'  {t:6.3f} +{nx - t:.2f}', b, tn, l, d)
    sheet([(n, L(n, 0, 20)) for n in ('116645', '182263', '396686')], sys.argv[1])
