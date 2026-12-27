// Levels and what they open: planes, emblems, paints, missiles, an extra place, smoke. Pure rules, no picture here.
// A level never adds strength: every choice of missile or extra place takes something away for what it gives.
import { KINDS } from './planes.js';
import { MIS } from './missile.js';

export const XP = { kill: 60, help: 30, evade: 20, finish: 200, win: 200, task: 150 }, TOP = 20;
// experience needed for a level: all seven jets in about ten fights, level 20 in about fifty
export const need = (n) => 700 * (n - 1) + 75 * (n - 1) * (n - 2);
export const levelOf = (xp) => { let n = 1; while (n < TOP && xp >= need(n + 1)) n++; return n; };

export const EMBLEMS = [['ბორჯღალი', 1], ['ხუთი ჯვარი', 2], ['ვარსკვლავი', 2], ['ელვა', 2], ['ისრები', 2], ['სამიზნე', 2], ['მყინვარი', 2]];
export const PAINTS = [['ლაქები', 1], ['ზოლები', 4], ['ციფრული', 4], ['ორფერი', 4], ['მინანქარი', 12], ['ცეცხლი', 15], ['ქრომი', 18], ['ოქრო', 20]];
export const SMOKES = [['თეთრი', 1, '#ffffff'], ['წითელი', 10, '#e0303f'], ['ცისფერი', 11, '#35b9e6'], ['ოქროსფერი', 13, '#f0b030'], ['მწვანე', 14, '#3fc46a'], ['იისფერი', 17, '#9a62e0']];
export const FLIES = { elva: 1, merani: 1, a10: 2, paskunji: 3, rafale: 4, qarishkhali: 5, su27: 6, f14: 8 };
export const TITLES = [[20, 'ლეგენდა'], [15, 'ვეტერანი'], [10, 'ოსტატი']], titleOf = (n) => TITLES.find(([l]) => n >= l)?.[1] || '';
export const ARMS = [
  { name: 'ჩვეულებრივი', at: 1, say: 'საშუალო მანძილი, საშუალო მოსახვევი.', set: MIS },
  { name: 'მოქნილი', at: 7, say: 'მკვეთრად უხვევს და ჩქარა იკეტება, მაგრამ მხოლოდ 1200 მეტრზე აღწევს.', set: { ...MIS, lat: 205, grip: 240, top: 430, motor: 1.8, life: 4.5, near: 260, far: 1200, lock: 1.1 } },
  { name: 'შორი', at: 7, say: '2900 მეტრზე აღწევს, მაგრამ ზანტად უხვევს და ნელა იკეტება.', set: { ...MIS, lat: 165, top: 570, motor: 3.6, life: 9.5, near: 450, far: 2900, lock: 1.35 } },
];
export const EXTRA = [
  { name: 'არაფერი', at: 1, say: 'თვითმფრინავი ისეთია, როგორიც ქარხნიდან გამოვიდა.' },
  { name: '+1 რაკეტა', at: 9, say: 'სანაცვლოდ ერთი მახით ნაკლები და რაკეტა უფრო ნელა იტენება.', mis: 1, flares: -1, slow: 1.15 },
  { name: '+2 მახე', at: 9, say: 'სანაცვლოდ რაკეტა უფრო ნელა იტენება.', flares: 2, slow: 1.35 },
  { name: 'მეტი აჩქარება', at: 9, say: 'აჩქარების ავზი მესამედით დიდია, სანაცვლოდ ერთი მახით ნაკლები.', use: 1.35, flares: -1 },
];

// what one pilot has on: emblem, paint, missile, extra place, smoke, level. It travels between computers as six small numbers
const LIM = [EMBLEMS.length, PAINTS.length, ARMS.length, EXTRA.length, SMOKES.length, TOP + 1];
export const cleanGear = (g) => LIM.map((n, i) => { const v = Array.isArray(g) ? g[i] | 0 : 0; return v >= 0 && v < n ? v : 0; });
export const PLAIN = cleanGear();
// the numbers of a plane with this gear
const made = new Map();
export function tuned(spec, gear = PLAIN) {
  const m = spec.mis ? gear[2] : 0, x = spec.mis ? gear[3] : 0; if (!m && !x) return spec; const k = spec.id + m + x; let s = made.get(k); if (s) return s; const e = EXTRA[x];
  s = { ...spec, ms: ARMS[m].set, mis: spec.mis + (e.mis || 0), flares: Math.min(7, spec.flares + (e.flares || 0)), slow: e.slow || 1, use: spec.use * (e.use || 1) }; made.set(k, s); return s;
}

// a short code that carries the experience to another computer: 24 bits of experience and 16 bits that show a typing mistake
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', mix = (n) => { let h = n ^ 0x5f3759; for (let i = 0; i < 3; i++) h = Math.imul(h ^ h >>> 13, 0x5bd1e995) >>> 0; return (h ^ h >>> 16) & 0xffff; };
export function pack(xp) { let n = Math.min(0xffffff, Math.max(0, Math.round(xp))), v = n * 65536 + mix(n), s = ''; for (let i = 0; i < 9; i++) { s = ABC[v % 31] + s; v = Math.floor(v / 31); } return s.replace(/(...)(...)(...)/, '$1 $2 $3'); }
export function unpack(code) { const s = String(code).toUpperCase().replace(/[^0-9A-Z]/g, ''); if (s.length !== 9) return -1; let v = 0; for (const c of s) { const k = ABC.indexOf(c); if (k < 0) return -1; v = v * 31 + k; } const n = Math.floor(v / 65536); return n <= 0xffffff && mix(n) === v % 65536 ? n : -1; }
// the title stands before the name of a person
export const called = (p) => p.human && p.gear && titleOf(p.gear[5]) ? `${titleOf(p.gear[5])} ${p.name}` : p.name;
export const NEWS = { 2: 'თვითმფრინავი A-10 და ემბლემები', 3: 'თვითმფრინავი Su-25', 4: 'თვითმფრინავი Rafale და შეღებვები: ზოლები, ციფრული, ორფერი', 5: 'თვითმფრინავი F-22', 6: 'თვითმფრინავი Su-27', 7: 'რაკეტის არჩევანი: მოქნილი ან შორი', 8: 'თვითმფრინავი F-14', 9: 'დამატებითი ადგილი', 10: 'წითელი კვამლი და წოდება „ოსტატი“', 11: 'ცისფერი კვამლი', 12: 'შეღებვა „მინანქარი“', 13: 'ოქროსფერი კვამლი', 14: 'მწვანე კვამლი', 15: 'შეღებვა „ცეცხლი“ და წოდება „ვეტერანი“', 17: 'იისფერი კვამლი', 18: 'შეღებვა „ქრომი“', 20: 'შეღებვა „ოქრო“ და წოდება „ლეგენდა“' };
// the first level that opens this choice; k: 'kind' or the place in the gear
export const opens = (k, v) => k === 'kind' ? FLIES[v] || 1 : k < 2 ? [EMBLEMS, PAINTS][k][v][1] : k < 4 ? [ARMS, EXTRA][k - 2][v].at : SMOKES[v][1];
// only what this level has opened
export const allowed = (gear, level) => cleanGear(gear).map((v, k) => k < 5 && opens(k, v) > level ? 0 : v);
