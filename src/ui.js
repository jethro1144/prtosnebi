// Menus: choosing a fight, the room with friends, pause and results. Names of other people go in only as text, never as HTML.
import { LOOKS } from './craft.js';
import { cleanCode } from './link.js';
import { cleanName } from './match.js';
export const $ = (s) => document.querySelector(s);
const HOME = 'https://jethro1144.github.io/prtosnebi/';
export const WHY = {
  room: 'ასეთი ოთახი ახლა არ არის. შეამოწმე კოდი ან სთხოვე მეგობარს ახალი ბმული.', full: 'ოთახი სავსეა: შიგნით უკვე რვა მოთამაშეა.', version: 'შენ და მასპინძელს სხვადასხვა ვერსია გაქვთ. ორივემ განაახლეთ გვერდი: Ctrl+F5.',
  network: 'პირდაპირი კავშირი ვერ დამყარდა. სცადეთ, რომ ოთახი სხვამ შექმნას, ან ერთმა ტელეფონის ინტერნეტი გამოიყენოს.', service: 'ვერ დავუკავშირდი. შეამოწმე ინტერნეტი და სცადე თავიდან.', browser: 'ეს ბრაუზერი პირდაპირ კავშირს ვერ ამყარებს. გახსენი თამაში Chrome-ში, Edge-ში ან Opera-ში.', host: 'მასპინძელი გავიდა და ოთახი დაიხურა.', taken: 'ამ ქსელში ოთახი უკვე შექმნილია: დააჭირე „ოთახში შესვლას“.',
};
const MODE = { ffa: 'ყველა ყველას წინააღმდეგ', coop: 'ბოტების წინააღმდეგ', teams: 'გუნდი გუნდზე' }, LEVEL = { easy: 'მსუბუქი', normal: 'საშუალო', hard: 'ძლიერი' }, TEAM = ['ცისფერი', 'წითელი'];
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) k === 'class' ? e.className = o[k] : k.startsWith('aria') || k === 'role' ? e.setAttribute(k, o[k]) : e[k] = o[k]; e.append(...kids); return e; };
const spaced = (c) => c.length === 6 ? c.slice(0, 3) + ' ' + c.slice(3) : c, swatch = (i) => { const [a, , c] = LOOKS[i]; return `linear-gradient(120deg,${a} 58%,${c} 58%)`; };

// one row of buttons where one is pressed
function pick(box, items, value, on) { box.replaceChildren(...Object.entries(items).map(([k, t]) => el('button', { type: 'button', textContent: t, 'aria-pressed': k === value, onclick: () => { for (const b of box.children) b.setAttribute('aria-pressed', b === bt[k]); on(k); } }))); const bt = Object.fromEntries(Object.keys(items).map((k, i) => [k, box.children[i]])); }
// kind of fight, strength and number of the bots
function rules(box, v, min, on) {
  const p1 = el('div', { class: 'pick' }), p2 = el('div', { class: 'pick' }), n = el('output', { textContent: v.bots }), step = (d) => el('button', { type: 'button', textContent: d < 0 ? '−' : '+', 'aria-label': d < 0 ? 'ერთით ნაკლები ბოტი' : 'ერთით მეტი ბოტი', onclick: () => { v.bots = Math.max(min, Math.min(8, v.bots + d)); n.textContent = v.bots; on('bots', v.bots); } });
  pick(p1, MODE, v.mode, (k) => on('mode', v.mode = k)); pick(p2, LEVEL, v.level, (k) => on('level', v.level = k)); box.replaceChildren(el('fieldset', {}, el('legend', { textContent: 'ბრძოლა' }), p1), el('div', { class: 'two' }, el('fieldset', {}, el('legend', { textContent: 'ბოტების სიძლიერე' }), p2), el('fieldset', {}, el('legend', { textContent: 'ბოტები' }), el('div', { class: 'step' }, step(-1), n, step(1)))));
}
async function copy(text, b) { let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { const t = el('textarea', { value: text }); document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch {} t.remove(); } const was = b.dataset.t ||= b.textContent; b.textContent = ok ? 'დაკოპირდა' : 'მონიშნე და დააკოპირე ხელით'; clearTimeout(b.tm); b.tm = setTimeout(() => b.textContent = was, 1800); }

let A, lan = null, invite = '', roomSig = '';
export const ui = {
  async boot() { if (location.protocol === 'http:') try { const r = await fetch('/lan', { signal: AbortSignal.timeout(1500) }), j = await r.json(); if (j.lan === true) { lan = j; this.tab('lan'); setInterval(() => this.lan(), 2500); } } catch {} },
  init(a) {
    A = a; const o = A.opt; rules($('#solo'), { mode: o.mode, level: o.level, bots: o.bots }, 1, (k, v) => A.set(k, v));
    $('#looks').replaceChildren(...LOOKS.map((_, i) => el('button', { type: 'button', role: 'radio', 'aria-label': `ფერი ${i + 1}`, 'aria-checked': i === o.look, onclick: (e) => { for (const b of $('#looks').children) b.setAttribute('aria-checked', b === e.currentTarget); A.set('look', i); } }))); [...$('#looks').children].forEach((b, i) => b.style.background = swatch(i));
    const name = $('#name'); name.value = o.name; name.onchange = () => { name.value = cleanName(name.value); A.set('name', name.value); }; for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => this.tab(b.value);
    $('#go').onclick = A.play; $('#create').onclick = () => this.named() && A.create(); $('#joinf').onsubmit = (e) => { e.preventDefault(); const c = cleanCode($('#code').value.replace(/^.*#r=/, '')); if (c.length !== 6) return this.error('კოდი ექვსი ნიშნისგან შედგება: ლათინური ასოები და ციფრები.'); if (this.named()) A.join(c); }; $('#lango').onclick = () => this.named() && A.lan(!lan?.host);
    $('#start').onclick = () => { const e = A.match?.start(); if (e) this.say('მოწინააღმდეგე არ არის: დაამატე ბოტი ან დაელოდე მეგობარს'); }; $('#leave').onclick = A.leave; $('#cancel').onclick = A.leave; $('#resume').onclick = $('#ready button').onclick = A.resume; for (const b of document.querySelectorAll('.again')) b.onclick = A.rematch; for (const b of document.querySelectorAll('.home')) b.onclick = A.menu; $('#toroom').onclick = A.toRoom; for (const b of document.querySelectorAll('.copy')) b.onclick = () => copy(this.link(), b);
    for (const k of ['sens', 'vol']) { const e = $('#' + k); e.value = o[k]; e.oninput = () => A.set(k, +e.value); } $('#inv').checked = o.inv; $('#inv').onchange = (e) => A.set('inv', e.target.checked); pick($('#gfx'), { low: 'დაბალი', mid: 'საშუალო', high: 'მაღალი' }, o.gfx, (k) => A.set('gfx', k)); for (const d of document.querySelectorAll('.keys')) d.append($('#keys').content.cloneNode(true));
    const hash = () => { const m = /^#r=([A-Za-z0-9]{6})$/.exec(location.hash); invite = m ? cleanCode(m[1]) : ''; if (invite) { $('#code').value = spaced(invite); this.tab('net'); } this.invited(); }; addEventListener('hashchange', hash); this.tab(o.tab, true); hash();
  },
  named() { const n = $('#name'); n.value = cleanName(n.value); if (!n.value) { this.error('ჯერ სახელი ჩაწერე, რომ მეგობრებმა გიცნონ.'); n.focus(); return false; } A.set('name', n.value); return true; },
  invited() { const on = !!invite && $('#tabs [aria-selected=true]').value === 'net'; $('#invite').hidden = !on; $('#invite b').textContent = spaced(invite); $('#create').className = on ? 'quiet' : 'go'; $('#create').textContent = on ? 'ჩემი ოთახის შექმნა' : 'ოთახის შექმნა'; $('#joinf').className = on ? 'join main' : 'join'; $('#t-net').classList.toggle('asked', on); },
  tab(k, quiet) { if (!['solo', 'net', 'lan'].includes(k)) k = 'solo'; for (const b of document.querySelectorAll('#tabs button')) b.setAttribute('aria-selected', b.value === k); for (const t of ['solo', 'net', 'lan']) $('#t-' + t).hidden = t !== k; $('#named').hidden = k === 'solo'; $('#who').hidden = false; if (!quiet) { A.set('tab', k); this.error(''); } this.invited(); if (k === 'lan') this.lan(); },
  async lan() { if (lan && !$('#t-lan').hidden && !$('#menu').hidden) try { lan = await (await fetch('/lan')).json(); } catch { lan.host = false; } $('#lanhow').hidden = !!lan; $('#lanin').hidden = !lan; $('#who').hidden = !lan; if (lan) $('#lango').textContent = lan.host ? 'ოთახში შესვლა' : 'ოთახის შექმნა'; },
  error(t, code) { const e = $('#err'); e.textContent = t; e.hidden = !t; if (code) $('#code').value = spaced(code); },
  busy(t) { $('#wait h2').textContent = t; for (const e of document.querySelectorAll('.screen')) e.hidden = e.id !== 'wait'; roomSig = ''; $('#rsay').textContent = ''; },
  link() { const m = A.match; if (!m) return ''; if (m.lan) return `http://${lan?.ips?.[0] || location.hostname}:${lan?.port || location.port}/`; return (location.protocol.startsWith('http') && !lan ? location.origin + location.pathname : HOME) + '#r=' + m.code; },
  say(t) { $('#rsay').textContent = t; },
  room(m) {
    const h = m.host, sig = JSON.stringify([h, m.cfg, m.players, m.me.id, m.phase]); $('#rtitle').textContent = m.lan ? 'ოთახი ამ ქსელში' : `ოთახი ${spaced(m.code)}`; for (const e of document.querySelectorAll('.rlink')) e.textContent = this.link(); $('#rhow').textContent = h ? (m.lan ? 'მეგობარმა იმავე ქსელში ეს მისამართი უნდა გახსნას ბრაუზერში:' : 'გაუგზავნე მეგობარს ბმული. გახსნის, სახელს ჩაწერს და აქ გამოჩნდება.') : 'მეგობრების დამატებაც შეგიძლია: გაუგზავნე ბმული.'; if (sig === roomSig) return; roomSig = sig; const T = m.cfg.mode === 'teams', first = Math.min(...m.players.map((p) => p.id));
    $('#people').replaceChildren(...m.players.map((p) => { const li = el('li', {}, el('i', {}), el('span', { textContent: p.name + (p.id === m.me.id ? ' (შენ)' : '') })); li.firstChild.style.background = swatch(p.look % LOOKS.length); if (p.id === first) li.append(el('em', { textContent: 'მასპინძელი' })); if (T) li.append(h ? el('button', { type: 'button', class: 'team t' + p.team, textContent: TEAM[p.team], 'aria-label': `${p.name}: გუნდის შეცვლა`, onclick: () => m.side(p.id, 1 - p.team) }) : el('b', { class: 'team t' + p.team, textContent: TEAM[p.team] })); return li; }));
    $('#rset').hidden = !h; $('#rsum').hidden = h; $('#start').hidden = !h; $('#rwait').hidden = h; if (h) rules($('#rset'), { ...m.cfg }, 0, (k, v) => { A.set('room', { ...A.opt.room, [k]: v }); m.set({ [k]: v }); }); else $('#rsum').textContent = `${MODE[m.cfg.mode]}, ${m.cfg.bots ? `ბოტები: ${m.cfg.bots}, ${LEVEL[m.cfg.level]}` : 'ბოტების გარეშე'}`;
  },
  pause(m) { $('#pause h2').textContent = m ? 'მენიუ' : 'პაუზა'; $('#pnet').hidden = !m; $('#pause .again').hidden = !!m; $('#pause .home').textContent = m ? 'ოთახიდან გასვლა' : 'მთავარი მენიუ'; if (m) for (const e of document.querySelectorAll('.rlink')) e.textContent = this.link(); },
  over(m) { $('#over .again').hidden = !!m && !m.host; $('#toroom').hidden = !m?.host; $('#owait').hidden = !m || m.host; $('#over .home').textContent = m ? 'ოთახიდან გასვლა' : 'მთავარი მენიუ'; },
};
