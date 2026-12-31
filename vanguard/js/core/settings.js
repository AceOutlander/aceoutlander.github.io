// Player settings, kept in localStorage.
const KEY = 'vanguard.settings.v1';
const DEFAULTS = { quality: 'high', dynRes: true, resScale: 1, sharp: 0.8, motionBlur: false, fpsShow: false, master: 0.8, sfx: 1, ambience: 0.8, music: 0.55, sensitivity: 1, invertY: false, hints: true, daytime: 'cycle', weather: 'changes', helmet: true, phoneNotify: 'important', apology: 'rare', chatter: 'some', showAll: false };          /* the phone: 'all' | 'important' | 'muted' */
export const settings = { ...DEFAULTS };
try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode: defaults */ }
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ } }
