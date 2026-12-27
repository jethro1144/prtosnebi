// The diary of fights: sums, averages, one piece of advice, the task of the day. Pure rules, no picture here.
export const LAST = 20, add = (L, k) => L.reduce((n, g) => n + (typeof k === 'function' ? k(g) : g[k] | 0), 0);
const part = (a, b) => b > 0 ? a / b : 0;
// a fight that the pilot left does not count as lost
export function totals(L) { const F = L.filter((g) => g.end !== 'left'), kills = add(L, 'kills'), deaths = add(L, 'deaths'), wins = add(F, (g) => g.end === 'win'); return { n: L.length, ended: F.length, wins, rate: part(wins, F.length), kills, deaths, kd: kills / Math.max(1, deaths), acc: Math.min(1, part(add(L, 'hits'), add(L, 'shots'))) }; }
// what brings the pilot down, in shares that make 100 together
export function fallen(L) { const K = ['gun', 'mis', 'ground', 'ram'], n = K.map((k) => add(L, (g) => g.lost?.[k] | 0)), all = n.reduce((a, b) => a + b, 0); if (!all) return []; const p = n.map((x) => Math.floor(x / all * 100)); const R = K.map((_, i) => i).sort((a, b) => n[b] / all * 100 % 1 - n[a] / all * 100 % 1); for (let i = 0, d = 100 - p.reduce((a, b) => a + b, 0); i < d; i++) p[R[i]]++; return K.map((k, i) => [k, p[i], n[i]]); }
// the rows of the results: this fight against the usual one of this pilot (null while there is nothing to compare with)
export function compare(g, L) {
  const F = L.filter((x) => x.end !== 'left').slice(-LAST), T = totals(F), R = F.filter((x) => x.missiles > 0), mean = (k) => F.length ? add(F, k) / F.length : null, acc = Math.min(1, part(g.hits, g.shots)), rows = [['kills', g.kills, mean('kills')], ['deaths', g.deaths, mean('deaths')], ['acc', acc, F.length ? T.acc : null]];
  if (g.kind !== 'merani') rows.push(['mis', part(g.mhits, g.missiles), R.length ? part(add(R, 'mhits'), add(R, 'missiles')) : null], ['evaded', g.evaded, mean('evaded')]); return rows;
}
// one thing to do better next time; every rule stands on what was measured or on what the fight itself shows. key: names of the keys
export function advice(g, key) {
  const l = g.lost || {}, d = (l.gun | 0) + (l.mis | 0) + (l.ground | 0) + (l.ram | 0), of = (n) => n === d ? n > 1 ? `${n}-ჯერვე` : '' : `${d}-დან ${n}-ჯერ`, say = (n, t) => (of(n) + ' ' + t).trim();
  if (l.ground >= 2 || d && l.ground === d) return say(l.ground, 'მიწას დაეჯახე. როცა „აიღე სიმაღლე“ გამოჩნდება, მტერს მოეშვი და მაუსი ზევით ასწიე.');
  if (d >= 2 && l.mis * 2 >= d) return say(l.mis, `რაკეტამ ჩამოგაგდო. ჯერ მკვეთრად მოუხვიე, მერე, როცა 2 წამი რჩება, დააჭირე ${key('flare')}.`);
  { const [a, b, c] = g.from || [0, 0, 0, 0]; if (a >= 6 && a > c * 1.5 && b / a < .2) return `${a + c} რაკეტიდან ${a} ახლოდან გაუშვი და ${b ? `მხოლოდ ${b} მოხვდა` : 'არც ერთი მოხვდა'}. დაელოდე წარწერას „კარგი მანძილია“.`; }
  if (l.ram >= 2) return say(l.ram, 'სხვა თვითმფრინავს დაეჯახე. შუბლით მომავალ მტერს გვერდზე ადრე აუქციე.');
  if (g.shots >= 150 && g.hits / g.shots < .08) return `სიზუსტე ${Math.round(g.hits / g.shots * 100)}%. ისროლე მაშინ, როცა ყვითელი ნიშანი რგოლში დგას.`;
  if (d >= 3 && l.gun * 2 >= d) return say(l.gun, `ტყვიამ ჩამოგაგდო. როცა უკნიდან გესვრიან, სწორად ნუ იფრენ: მოუხვიე და ${key('boost')} დააჭირე.`);
  if (g.end === 'win' && d <= 1 && g.level !== 'hard' && g.bots) return 'ეს ბოტები უკვე გეადვილება. სცადე უფრო ძლიერი.'; return '';
}
// the task of the day: the same for everybody, a new one after midnight
export const TASKS = [{ n: 12, t: 'ჩამოაგდე 12 მტერი', of: (g) => g.kills }, { n: 6, t: 'მოახვედრე 6 რაკეტა', of: (g) => g.mhits }, { n: 2, t: 'მოიგე 2 ბრძოლა', of: (g) => g.end === 'win' ? 1 : 0 }, { n: 1, t: 'დაამთავრე ბრძოლა არაუმეტეს ერთი დაცემით', of: (g) => g.end !== 'left' && g.deaths <= 1 ? 1 : 0 }];
export const dayOf = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
export const taskOf = (day) => TASKS[day % TASKS.length];
// s = { d: day, n: done so far }; returns the new state and whether it was finished by this very fight
export function advance(s, g, day) { const T = taskOf(day), was = s?.d === day ? Math.max(0, s.n | 0) : 0, n = Math.min(T.n, was + Math.max(0, T.of(g) | 0)); return { d: day, n, now: was < T.n && n >= T.n }; }
