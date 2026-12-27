// The numbers of a plane as bars. A gold line on each bar shows the plane it is compared with, or the average of all eight.
import { KINDS } from './planes.js';

const sum = (k) => Object.values(k.hp).reduce((a, b) => a + b, 0);
// [name, the number (more is always better), digits after the comma, the end of the scale: the best number that a plane can have, also with an extra place]
export const ROWS = [
  ['სიჩქარე, კმ/სთ', (k) => k.card.top, 0], ['მოხვევა, °/წმ', (k) => 360 / k.card.turn, 0], ['გამძლეობა', sum, 0], ['ცეცხლის ძალა', (k) => k.gun.dmg * k.gun.rate, 0], ['აჩქარება, წმ', (k) => k.use, 1, 10.8], ['რაკეტა', (k) => k.mis || 0, 0, 7], ['მახე', (k) => k.flares || 0, 0, 7],
].map(([name, get, digits, top]) => ({ name, get, digits, top: top || Math.max(...Object.values(KINDS).map(get)), mean: Object.values(KINDS).reduce((a, k) => a + get(k), 0) / Object.keys(KINDS).length }));
const text = (x, d) => { const s = x.toFixed(d).replace(/\.0$/, '').replace('.', ','); return s.length > 3 && !s.includes(',') ? s.replace(/\B(?=(\d{3})+$)/g, ' ') : s; };
// k: the plane with its gear; other: the plane it is compared with (nothing = the average)
export function chart(k, other) {
  const box = document.createElement('table'); box.className = 'stats'; box.innerHTML = '<thead><tr><th></th><th></th><th></th><th></th></tr></thead><tbody></tbody>'; const h = box.querySelectorAll('th'); h[2].textContent = k.name; h[3].textContent = other ? other.name : 'საშუალო';
  for (const r of ROWS) { const a = r.get(k), b = other ? r.get(other) : r.mean, tr = document.createElement('tr'); tr.innerHTML = '<th scope="row"></th><td><div class="vs"><i></i><u></u></div></td><td></td><td></td>'; const [n, bar, v, w] = tr.children; n.textContent = r.name; v.textContent = text(a, r.digits); w.textContent = text(b, other ? r.digits : r.top < 20 ? 1 : 0); bar.querySelector('i').style.width = Math.min(100, a / r.top * 100) + '%'; bar.querySelector('u').style.left = Math.min(100, b / r.top * 100) + '%'; box.tBodies[0].append(tr); }
  return box;
}
