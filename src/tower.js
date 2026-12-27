// The voice of the tower: names the ace of a deathmatch over the radio. The browser itself speaks (speechSynthesis), nothing is downloaded.
// Windows has no Georgian voice, so an English one speaks, as real towers do, and a Georgian name is spelled for it by syllables. Where there is a Georgian voice (Edge), the whole call is Georgian.
const V = { 'ა': 'ah', 'ე': 'eh', 'ი': 'ee', 'ო': 'oh', 'უ': 'oo' }, C = { 'ბ': 'b', 'გ': 'g', 'დ': 'd', 'ვ': 'v', 'ზ': 'z', 'თ': 't', 'კ': 'k', 'ლ': 'l', 'მ': 'm', 'ნ': 'n', 'პ': 'p', 'ჟ': 'j', 'რ': 'r', 'ს': 's', 'ტ': 't', 'ფ': 'p', 'ქ': 'k', 'ღ': 'g', 'ყ': 'k', 'შ': 'sh', 'ჩ': 'ch', 'ც': 'ts', 'ძ': 'dz', 'წ': 'ts', 'ჭ': 'ch', 'ხ': 'h', 'ჯ': 'j', 'ჰ': 'h' };
const onset = (s) => [...s].map((c) => C[c]).join(''), coda = (s) => onset(s.replace(/ხ/g, 'კ'));
// one syllable the way an English reader says it right; the odd ones are syllables that the voices of Windows would otherwise read letter by letter
const ODD = { 'ნი': 'knee', 'კე': 'kehh', 'ქე': 'kehh', 'ყე': 'kehh', 'კო': 'coh', 'ქო': 'coh', 'ყო': 'coh', 'ჯა': 'djah', 'ჟა': 'djah', 'ი': 'e', 'უ': 'woo', 'არ': 'are' };
function syllable(a, v, b) {
  if (ODD[a + v + b]) return ODD[a + v + b]; let o = onset(a), n = V[v], e = coda(b); if (/g$/.test(o) && 'ეი'.includes(v)) o += 'h'; if (v === 'ო' && e[0] === 'r') n = 'o'; if (e[0] === 'k' && 'აეო'.includes(v)) { n = { 'ა': 'ah', 'ე': 'e', 'ო': 'o' }[v]; e = 'c' + e; } return (/ko$/.test(o + n) ? o.slice(0, -1) + 'c' : o) + n + e;
}
export function spell(name) {
  return String(name).toLowerCase().replace(/[_\-.]+/g, ' ').replace(/[ა-ჰ]+/g, (w) => {
    const S = []; let a = ''; for (const c of w) { if (!V[c]) { a += c; continue; } if (S.length && a.length > 1) { S.at(-1)[2] = a[0]; a = a.slice(1); } S.push([a, c, '']); a = ''; } if (!S.length) return [...w].map((c) => C[c] || '').join(''); S.at(-1)[2] = a; return S.map((s) => syllable(...s)).join('-'); }).replace(/\s+/g, ' ').trim();
}
// what the tower says. n: how many times it has already spoken; end: the fight is over
export function call(name, kills, { ka = false, n = 1, end = false, left = 0 } = {}) {
  if (ka) return end ? `ბრძოლა დასრულდა. გამარჯვებული: ${name}. ${kills} ჩამოგდება.` : name ? `ყურადღება, ყველა ეკიპაჟს! საუკეთესო მფრინავი: ${name}. ${kills} ჩამოგდება. დარჩა ${left} წუთი.` : `ყურადღება, ყველა ეკიპაჟს! ჯერ არავინ ჩამოუგდიათ. დარჩა ${left} წუთი.`;
  const k = `${kills} ${kills === 1 ? 'kill' : 'kills'}`, to = spell(name || ''); return end ? `Cease fire. The winner is ${to}. ${k}.` : name ? `Attention, all aircraft, ace player, ${to}, ${k}. ${n > 1 ? `${left} minutes left. ` : ''}Hunt the ace down.` : `Attention, all aircraft. No ace yet. ${left} minutes left.`;
}
// a Georgian voice first; then an English one that lives on this computer (a man's, if there is one); a voice from the net only when there is nothing else
export function choose(L) { const by = (f) => L.find(f), en = L.filter((v) => /^en/i.test(v.lang)), here = en.filter((v) => v.localService); return by((v) => /^ka/i.test(v.lang) && /giorgi/i.test(v.name)) || by((v) => /^ka/i.test(v.lang)) || here.find((v) => /david|mark|guy|george|daniel|alex/i.test(v.name)) || here[0] || en[0] || null; }

export class Tower {
  constructor(snd) { this.snd = snd; this.s = globalThis.speechSynthesis || null; this.last = null; try { this.s?.getVoices(); } catch {} } // the first question wakes the list up
  get voice() { try { return this.s ? choose(this.s.getVoices()) : null; } catch { return null; } }
  // says it if it can; returns the words, or '' when this computer has no voice or the sound is off
  say(name, kills, o = {}) {
    const v = this.voice, g = this.snd.L.vol * this.snd.L.vWarn; if (!v || g < .01) return ''; const text = call(name, kills, { ...o, ka: /^ka/i.test(v.lang) }), u = this.last = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = v.localService ? 1.4 : 1.1; /* the voices of Windows are slow by nature, those from the net are not */ u.pitch = .86; u.volume = Math.min(1, .35 + g);
    let done = false; const off = () => { if (done) return; done = true; clearTimeout(tm); if (this.last === u) this.snd.radio(false); }, tm = setTimeout(off, 14000); u.onstart = () => { if (!done) this.snd.radio(true); }; u.onend = u.onerror = off; try { this.s.cancel(); this.s.speak(u); } catch { off(); return ''; } return text;
  }
  hush() { try { this.s?.cancel(); } catch {} this.snd.radio(false); }
}
