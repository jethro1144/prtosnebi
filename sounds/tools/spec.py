# pictures of sounds (no image library on this PC, so the PNG is written by hand)
import numpy as np, pathlib, sys, zlib, struct
SR = 48000; raw = pathlib.Path(__file__).resolve().parents[1] / 'raw'
def spec(x, w, h, top=16000):
    n = 1024; hop = max(1, (len(x) - n) // w); F = np.array([np.abs(np.fft.rfft(x[i * hop:i * hop + n] * np.hanning(n))) for i in range(w)]).T; f = np.geomspace(60, top, h); idx = np.clip((f / SR * n), 1, n // 2 - 1); lo = idx.astype(int); M = 20 * np.log10(F[lo] + 1e-5); M = np.clip((M - M.max() + 75) / 75, 0, 1)[::-1]; return np.stack([np.clip(M * 2.2 - .5, 0, 1), np.clip(M * 1.6 - .7, 0, 1) + M * .15, np.clip(1 - abs(M - .4) * 2.5, 0, 1) * .7], -1)
def png(a, out):
    h, w, _ = a.shape; raw_ = b''.join(b'\0' + r.tobytes() for r in a); c = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d)); pathlib.Path(out).write_bytes(b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw_)) + c(b'IEND', b''))
def sheet(items, out, w=1500, h=190):
    rows = []
    for name, x in items:
        a = (spec(x, w, h) * 255).astype(np.uint8); e = np.zeros((60, w, 3), np.uint8); q = np.array_split(x, w); m = np.array([abs(v).max() for v in q]) / (abs(x).max() + 1e-9)
        for i, v in enumerate(m): e[59 - int(v * 58):, i] = (90, 220, 210)
        for t in np.arange(0, len(x) / SR, .5 if len(x) / SR > 3 else .1): i = int(t * SR / len(x) * w); e[:12, i] = 255
        rows += [e, a, np.full((8, w, 3), 90, np.uint8)]; print(name, f'{len(x) / SR:.2f}s, white ticks every', '.5s' if len(x) / SR > 3 else '.1s')
    png(np.concatenate(rows), out)
if __name__ == '__main__':
    L = lambda n, a=0, b=None: np.fromfile(raw / f'{n}.f32', np.float32)[int(a * SR):None if b is None else int(b * SR)]
    sheet([('675944 impacts', L(675944)), ('675602 receiving end', L(675602)), ('160355 avenger', L(160355)), ('239138 mg', L(239138)), ('668071 single shot', L(668071))], sys.argv[1])
