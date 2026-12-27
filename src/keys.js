// The keys of the pilot: what every action is called, which key does it, and how a new one is chosen. No picture here.
export const ACTIONS = { fire: ['სროლა', 'Mouse0'], zoom: ['მიახლოება', 'Mouse2'], mis: ['რაკეტა', 'Space'], flare: ['სითბური მახე', 'KeyF'], boost: ['აჩქარება', 'ShiftLeft'], left: ['გადახრა მარცხნივ', 'KeyQ'], right: ['გადახრა მარჯვნივ', 'KeyE'], up: ['ცხვირი ზევით', 'KeyS'], down: ['ცხვირი ქვევით', 'KeyW'], brake: ['მუხრუჭი', 'ControlLeft'], back: ['უკან გახედვა', 'KeyC'] };
export const PLAIN_KEYS = Object.fromEntries(Object.entries(ACTIONS).map(([a, [, c]]) => [a, c]));
// both Shift keys are one key, both Ctrl keys too
export const codeOf = (e) => e.type.startsWith('mouse') ? 'Mouse' + e.button : e.code === 'ShiftRight' ? 'ShiftLeft' : e.code === 'ControlRight' ? 'ControlLeft' : e.code;
const NAMES = { Mouse0: 'მარცხენა ღილაკი', Mouse1: 'შუა ღილაკი', Mouse2: 'მარჯვენა ღილაკი', Mouse3: 'მაუსის გვერდითა 1', Mouse4: 'მაუსის გვერდითა 2', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', ArrowUp: 'ისარი ზევით', ArrowDown: 'ისარი ქვევით', ArrowLeft: 'ისარი მარცხნივ', ArrowRight: 'ისარი მარჯვნივ', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
export const nameOf = (c) => NAMES[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
// these belong to the browser, to Windows or to the menu of the game
export const barred = (c) => !c || /^(Alt|Meta|Escape|Enter|NumpadEnter|Tab|ContextMenu|PrintScreen|Unidentified|F\d)/.test(c);
// keys saved before the brake had a key of its own: there W and S meant something else, so those two are taken anew
export const cleanKeys = (o) => { if (o && typeof o === 'object' && !('brake' in o)) { o = { ...o }; delete o.up; delete o.down; } const K = { ...PLAIN_KEYS }; if (o && typeof o === 'object') for (const a in K) if (typeof o[a] === 'string' && o[a].length < 24 && !barred(o[a])) K[a] = o[a]; return new Set(Object.values(K)).size === Object.keys(K).length ? K : { ...PLAIN_KEYS }; };
// a key does one thing only: if another action had it, the two change places
export function bind(K, a, c) { if (barred(c) || !(a in K)) return K; const N = { ...K }, had = Object.keys(N).find((x) => N[x] === c); if (had) N[had] = N[a]; N[a] = c; return N; }
