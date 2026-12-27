# Does the tower speak? Starts a deathmatch, lets the clock pass 2:00, 4:00 and the end, and writes down what the browser was asked to say and whether it really spoke. tower_test.py [head]
import pathlib, sys
from playwright.sync_api import sync_playwright
url = (pathlib.Path(__file__).parent.parent / 'dist' / 'index.html').resolve().as_uri(); bad = []
def check(n, ok, x=''): print('ok ' if ok else 'BAD', n, x); ok or bad.append(n)
SPY = "window.said = []; if (window.speechSynthesis) { const s = speechSynthesis, was = s.speak.bind(s); s.speak = (u) => { u.volume *= .001; /* the test must not talk to the people in the room */ const r = { text: u.text, voice: u.voice?.name, vol: +(u.volume * 1000).toFixed(2), how: '' }; said.push(r); const t = performance.now(); u.addEventListener('start', () => r.how += 'start '); u.addEventListener('end', () => { r.how += 'end'; r.ms = Math.round(performance.now() - t); }); u.addEventListener('error', (e) => r.how += 'error ' + e.error); was(u); }; }"
with sync_playwright() as p:
    b = p.chromium.launch(headless='head' not in sys.argv, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 1280, 'height': 720}); er = []; pg.on('pageerror', lambda e: er.append(str(e))); pg.add_init_script(SPY); pg.add_init_script("localStorage.setItem('prtosnebi', JSON.stringify({name:'გიორგი',full:false,gfx:'light',mode:'ffa',bots:5}))"); pg.goto(url); pg.wait_for_function('window.__fr && window.__fr.load')
    print('voices', pg.evaluate("() => new Promise((r) => { const f = () => { const L = speechSynthesis.getVoices(); L.length || n++ > 20 ? r(L.map((v) => `${v.name} ${v.lang} ${v.localService ? 'here' : 'net'}`)) : setTimeout(f, 100); }; let n = 0; f(); })"))
    pg.mouse.click(700, 300); pg.evaluate("() => { __fr.nolock = true; __fr.play(); __fr.auto(); }"); pg.wait_for_timeout(1500); voice = pg.evaluate('!!__fr.tower.voice'); check('a voice is there', voice, pg.evaluate('__fr.tower.voice?.name'))
    for t, kills in [(119.5, 5), (239.5, 9), (359.5, 12)]:
        pg.evaluate("([t, k]) => { const s = __fr.sim; s.me.kills = k; s.me.killT = 1; s.t = t; }", [t, kills]); pg.wait_for_timeout(1500); print('  ', round(pg.evaluate('__fr.sim.t')), pg.evaluate('[__fr.hud.radio?.s, __fr.sky.o.visible, __fr.snd.low, __fr.state]')); pg.wait_for_timeout(9500)
    S = pg.evaluate('said'); [print('  ', x) for x in S]; check('three calls', len(S) == 3 or not voice, len(S)); check('all were spoken to the end', all(x['how'] == 'start end' for x in S)); check('the other sounds are back', pg.evaluate('__fr.snd.low') in (1, None)); check('no errors', not er, er[:3])
    pg.evaluate("() => { __fr.opt.vWarn = 0; __fr.snd.levels(__fr.opt); }"); check('silent when the warnings are off', pg.evaluate("__fr.tower.say('ნიკა', 3)") == '' and len(pg.evaluate('said')) == len(S)); b.close()
print('all right' if not bad else f'BAD: {bad}'); sys.exit(1 if bad else 0)
