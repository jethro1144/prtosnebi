import numpy as np, pathlib
raw = pathlib.Path(__file__).resolve().parents[1] / 'raw'; SR = 48000
def onsets(x, gap=.045, k=3.2):
    h = 96; e = np.sqrt(np.add.reduceat(x[:len(x) // h * h] ** 2, np.arange(0, len(x) // h * h, h)) / h) + 1e-6; past = np.array([e[max(0, i - 12):max(1, i - 1)].mean() for i in range(len(e))]); r = e / past; out = []
    for i in range(2, len(e)):
        if r[i] > k and e[i] > .25 * np.percentile(e, 99) and (not out or (i - out[-1]) * h / SR > gap): out.append(i)
    return [i * h / SR for i in out], e
def bands(y):
    S = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2; f = np.fft.rfftfreq(len(y), 1 / SR); T = S.sum() + 1e-12; return [round(100 * S[(f >= a) & (f < b)].sum() / T) for a, b in ((0, 120), (120, 400), (400, 1200), (1200, 3500), (3500, 8000), (8000, 24000))]
if __name__ == '__main__':
    for f in sorted(raw.glob('*.f32')):
        x = np.fromfile(f, np.float32); o, e = onsets(x); d = np.diff(o); print(f"\n{f.stem}: {len(x) / SR:.1f}s peak {abs(x).max():.2f} clipped {np.mean(abs(x) > .985) * 100:.2f}% floor {np.percentile(e, 5):.4f} loud {np.percentile(e, 99):.3f} | {len(o)} onsets, fast gaps {np.round(np.median(d[d < .3]), 3) if (d < .3).any() else '-'}s, long gaps {np.sum(d > .35)}"); print('  bands <120,-400,-1.2k,-3.5k,-8k,+ :', bands(x)); print('  times', np.round(o[:40], 2).tolist())
