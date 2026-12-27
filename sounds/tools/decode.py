# mp3 -> mono float32 48 kHz (raw/*.f32), decoded by headless Chromium, because this PC has no ffmpeg
import base64, pathlib
from playwright.sync_api import sync_playwright
raw = pathlib.Path(__file__).resolve().parents[1] / 'raw'
JS = """async (b) => { const u = Uint8Array.from(atob(b), (c) => c.charCodeAt(0)), a = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(u.buffer), n = a.length, o = new Float32Array(n); for (let k = 0; k < a.numberOfChannels; k++) { const d = a.getChannelData(k); for (let i = 0; i < n; i++) o[i] += d[i] / a.numberOfChannels; } let s = ''; const y = new Uint8Array(o.buffer); for (let i = 0; i < y.length; i += 32768) s += String.fromCharCode(...y.subarray(i, i + 32768)); return btoa(s); }"""
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(); g.goto('about:blank')
    for f in (f for f in sorted(raw.glob('*.mp3')) if not f.with_suffix('.f32').exists()): f.with_suffix('.f32').write_bytes(base64.b64decode(g.evaluate(JS, base64.b64encode(f.read_bytes()).decode())))
    b.close()
