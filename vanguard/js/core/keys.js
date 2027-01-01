// Which key does what. The standard keys, the ones he has changed, their names, and who else is using a key.
import { settings, saveSettings } from './settings.js';

export const GROUPS = [
  ['Moving', [['fwd', 'Forward'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['ascend', 'Take off / up'], ['descend', 'Down / land'], ['boost', 'Boost / super speed'], ['walk', 'Walk (hold); indoors: run']]],
  ['Powers', [['punch', 'Punch, throw what he holds'], ['heat', 'Heat vision'], ['block', 'Block (hold)'], ['grab', 'Grab / put down / use'], ['slam', 'In the air: tap for a soft landing, hold for the shockwave'], ['stare', 'Stare (eyes glow)'], ['arrest', 'Arrest'], ['speak', 'Speak'], ['power', 'Trained power (gamepad: hold for the next one)'], ['nextpower', 'Next trained power'], ['gear', 'Shield or spear: take out / put away (hold to choose)'], ['guards', 'Guards: call them / send them home (hold for orders)']]],
  ['Everyday', [['phone', 'Phone'], ['map', 'Map'], ['scan', 'Look around for clues and trouble (hold)'], ['helmet', 'Helmet on / off'], ['photo', 'Photo mode'], ['later', 'Skip to later in the day'], ['weather', 'Rain on / off'], ['mute', 'Mute the phone']]],
  ['Answers', [['opt1', 'First answer'], ['opt2', 'Second answer'], ['opt3', 'Third answer'], ['opt4', 'Fourth answer'], ['confirm', 'Confirm'], ['cancel', 'Cancel']]],
];
export const NAME = Object.fromEntries(GROUPS.flatMap(g => g[1]));
export const STD = {
  fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], ascend: ['Space'], descend: ['KeyC'], boost: ['ShiftLeft', 'ShiftRight'], walk: ['CapsLock', 'KeyK'],
  punch: ['Mouse0'], heat: ['Mouse2'], block: ['KeyB', 'KeyX'], grab: ['KeyE'], slam: ['KeyF'], stare: ['KeyQ', 'Mouse1'], arrest: ['KeyR'], speak: ['KeyV'], power: ['KeyZ'], nextpower: ['KeyL'], gear: ['KeyJ'], guards: ['KeyO'],
  phone: ['KeyP'], map: ['KeyM'], scan: ['Tab'], helmet: ['KeyH'], photo: ['KeyG'], later: ['KeyT'], weather: ['KeyY'], mute: ['KeyN'],
  opt1: ['Digit1'], opt2: ['Digit2'], opt3: ['Digit3'], opt4: ['Digit4'], confirm: ['Enter'], cancel: ['Backspace'],
};
// standard gamepad layout. The four directions of the D-pad also give the answers when somebody asks him something.
export const PAD_STD = { ascend: 0, descend: 1, punch: 2, grab: 3, block: 4, slam: 5, heat: 6, boost: 7, map: 8, speak: 10, arrest: 11, phone: 12, scan: 13, stare: 14, power: 15 };
export const PAD_NAME = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];

export const keysOf = a => settings.keys?.[a] || STD[a] || [];
export const padOf = a => { const v = settings.pad?.[a]; return v === undefined ? PAD_STD[a] ?? null : v; };
export const changed = () => !!(Object.keys(settings.keys || {}).length || Object.keys(settings.pad || {}).length);

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// put a key (or null) in one of the two places of an action
export function bind(a, slot, code) { const L = [keysOf(a)[0] || null, keysOf(a)[1] || null]; if (code && L[1 - slot] === code) L[1 - slot] = null; L[slot] = code; const n = L.filter(Boolean), K = { ...(settings.keys || {}) }; if (same(n, STD[a] || [])) delete K[a]; else K[a] = n; settings.keys = K; saveSettings(); }
export function bindPad(a, i) { const K = { ...(settings.pad || {}) }; if (i === (PAD_STD[a] ?? null)) delete K[a]; else K[a] = i; settings.pad = K; saveSettings(); }
export function reset() { delete settings.keys; delete settings.pad; saveSettings(); }
export const users = code => Object.keys(STD).filter(a => keysOf(a).includes(code));
export const padUsers = i => Object.keys(STD).filter(a => padOf(a) === i);
export function clashes() { const out = [], done = new Set(); for (const a in STD) { for (const c of keysOf(a)) { if (done.has(c)) continue; done.add(c); const u = users(c); if (u.length > 1) out.push([codeName(c), u, c]); } const p = padOf(a); if (p !== null && !done.has(p)) { done.add(p); const u = padUsers(p); if (u.length > 1) out.push([PAD_NAME[p] + ' on the gamepad', u, p]); } } return out; }
// a key that may not be used, and why
export function refuse(code) {
  if (/^(Control|Meta|Alt|OS|ContextMenu)/.test(code)) return 'Ctrl, Alt and the Windows key belong to the browser: with W, Ctrl would close the game.'; if (/^F\d+$/.test(code)) return 'The F1 to F12 keys belong to the browser.'; if (code === 'Mouse3' || code === 'Mouse4') return 'That mouse button makes the browser leave the page.'; if (!code || code === 'Unidentified') return 'The browser does not say which key that is.'; return '';
}

let layout = null; try { navigator.keyboard?.getLayoutMap?.().then(m => { layout = m; }).catch(() => {}); } catch { /* the letters as on an English keyboard */ }
const NAMES = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', Space: 'Space', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', CapsLock: 'Caps Lock', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'Page Up', PageDown: 'Page Down', Insert: 'Insert', Home: 'Home', End: 'End', NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadDecimal: 'Num .' };
const MARKS = { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '\\' };
export function codeName(c) { if (!c) return ''; if (NAMES[c]) return NAMES[c]; const l = layout?.get?.(c); if (l && l.trim() && /^(Key|Comma|Period|Slash|Semicolon|Quote|Bracket|Backslash|Minus|Equal|Backquote|Intl)/.test(c)) return l.length === 1 ? l.toUpperCase() : l; if (c.startsWith('Key')) return c.slice(3); if (c.startsWith('Digit')) return c.slice(5); if (c.startsWith('Numpad')) return 'Num ' + c.slice(6); return MARKS[c] || c; }

// for the input: from a key or button to everything it does
export function maps() { const key = new Map(), pad = new Map(), put = (m, k, a) => { if (k === null || k === undefined) return; const l = m.get(k); if (l) l.push(a); else m.set(k, [a]); }; for (const a in STD) { for (const c of keysOf(a)) put(key, c, a); put(pad, padOf(a), a); } put(key, 'Escape', 'pause'); for (const [i, a] of [[9, 'pause'], [12, 'up'], [13, 'down'], [14, 'leftTap'], [15, 'rightTap']]) put(pad, i, a); return { key, pad }; }
export function label(a, pad) {
  if (a === 'move') { if (pad) return 'L stick'; const n = ['fwd', 'left', 'back', 'right'].map(q => codeName(keysOf(q)[0])); return n.every(q => q.length === 1) ? n.join('') : n.join(' '); }
  if (a === 'look') return pad ? 'R stick' : 'Mouse'; if (a === 'wheel') return 'Wheel'; if (a === 'pause') return pad ? 'Start' : 'Esc'; if (a === 'leftTap') return 'D-pad left'; if (a === 'rightTap') return 'D-pad right';
  if (pad) { const i = padOf(a); return i !== null && i !== undefined ? PAD_NAME[i] : ({ later: 'Settings', weather: 'Settings', photo: 'Pause menu' })[a] || 'not set'; } return codeName(keysOf(a)[0]) || (STD[a] ? 'not set' : a);
}
