// What stands where in every kind of room: shops, offices, homes. Plain data and arithmetic, no graphics, because two
// things read it: the game, which furnishes real rooms with it, and the build script that renders the same rooms into
// the pictures seen through far-away windows (tools/vanguard/rooms/).
//
// Room space: x runs 0..W from left to right as seen from the street, z runs 0 at the glass to -D at the back wall.
// yaw 0 faces the street, PI/2 faces right (+x), -PI/2 faces left.
//
// No two shops are furnished alike: every shop has a style (th: its colours, floor, wallpaper and lamps), a layout
// (v: 0, 1 or 2) and may be mirrored. Layouts are written for a door on the right or in the middle of the front; a shop
// with its door on the left is mirrored. fit() then keeps the way in free and everything inside the walls.
import { BIG, bigLayout } from './bigrooms.js';
const H = Math.PI / 2, PI = Math.PI;

export const CELLS = ['market', 'cafe', 'clothes', 'tech', 'bank', 'diner', 'books', 'florist', 'barber', 'laundry', 'shoes', 'lobby', 'bakery', 'market_b', 'clothes_b', 'lobby_b',
  'office_a', 'office_b', 'office_c', 'office_d', 'meeting', 'office_e', 'waiting', 'office_f', 'living_a', 'living_b', 'bedroom_a', 'bedroom_b', 'kitchen_a', 'dining_a', 'living_c', 'study',
  'gym', 'arcade', 'pharmacy', 'records', 'hotel', '', '', ''];
export const CELL_COLS = 8, CELL_ROWS = 5;
const FARAS = { casino: 'bank', club: 'clothes_b' };          /* rooms without a picture of their own */
for (const k in BIG) FARAS[k] = BIG[k].far; export const plainKind = k => BIG[k] ? BIG[k].far : k;
export const cellOf = k => Math.max(0, CELLS.indexOf(FARAS[k] || k));

// floor: wood | tile | check | carpet | stone | concrete | confetti (patterned carpet) | herring (herringbone wood) | rubber (gym tiles) | terrazzo.
// wk, bk: what the side walls and the back wall are made of: 0 paint, 7 small tiles, 8 wood panels, 12 striped paper, 13 dotted paper, 14 paint over a dark dado.
// ceil: panel | coffer | spots | dark (hanging shades under a black ceiling) | globe (hanging shades, white ceiling) | strip (tube lights) | plain. Colours are linear albedo.
const LOOK = {
  market: { floor: 'tile', fc: [0.5, 0.5, 0.47], wall: [0.66, 0.66, 0.62], back: [0.2, 0.42, 0.3], ceil: 'panel', lamp: [1, 0.97, 0.9], k: 1.15 },
  cafe: { floor: 'wood', fc: [0.24, 0.13, 0.065], wall: [0.58, 0.52, 0.43], back: [0.1, 0.17, 0.15], ceil: 'dark', lamp: [1, 0.78, 0.52], k: 0.85, bk: 7 },
  clothes: { floor: 'wood', fc: [0.42, 0.3, 0.19], wall: [0.72, 0.7, 0.66], back: [0.6, 0.55, 0.5], ceil: 'spots', lamp: [1, 0.92, 0.8], k: 1.1 },
  tech: { floor: 'stone', fc: [0.46, 0.46, 0.45], wall: [0.74, 0.75, 0.76], back: [0.13, 0.15, 0.18], ceil: 'panel', lamp: [0.95, 0.98, 1], k: 1.3 },
  bank: { floor: 'stone', fc: [0.4, 0.37, 0.32], wall: [0.6, 0.55, 0.47], back: [0.24, 0.13, 0.075], ceil: 'coffer', lamp: [1, 0.88, 0.7], k: 1.0, bk: 8 },
  diner: { floor: 'check', fc: [0.62, 0.62, 0.6], wall: [0.55, 0.66, 0.63], back: [0.5, 0.075, 0.06], ceil: 'panel', lamp: [1, 0.86, 0.68], k: 1.05, bk: 7 },
  books: { floor: 'wood', fc: [0.25, 0.14, 0.07], wall: [0.5, 0.45, 0.36], back: [0.36, 0.3, 0.22], ceil: 'dark', lamp: [1, 0.8, 0.56], k: 0.9, bk: 8 },
  florist: { floor: 'concrete', fc: [0.4, 0.39, 0.37], wall: [0.66, 0.68, 0.62], back: [0.24, 0.34, 0.26], ceil: 'spots', lamp: [1, 0.93, 0.82], k: 1.05 },
  barber: { floor: 'check', fc: [0.55, 0.55, 0.53], wall: [0.62, 0.6, 0.55], back: [0.12, 0.18, 0.26], ceil: 'panel', lamp: [1, 0.92, 0.8], k: 1.0, wk: 14 },
  laundry: { floor: 'tile', fc: [0.44, 0.47, 0.48], wall: [0.6, 0.67, 0.68], back: [0.7, 0.52, 0.16], ceil: 'panel', lamp: [0.92, 0.98, 1], k: 1.15 },
  shoes: { floor: 'concrete', fc: [0.36, 0.35, 0.34], wall: [0.7, 0.69, 0.66], back: [0.1, 0.1, 0.11], ceil: 'spots', lamp: [1, 0.94, 0.84], k: 1.1 },
  bakery: { floor: 'tile', fc: [0.52, 0.44, 0.34], wall: [0.7, 0.62, 0.5], back: [0.55, 0.36, 0.2], ceil: 'dark', lamp: [1, 0.82, 0.58], k: 1.0, bk: 7 },
  lobby: { floor: 'stone', fc: [0.44, 0.42, 0.39], wall: [0.62, 0.6, 0.56], back: [0.28, 0.17, 0.1], ceil: 'coffer', lamp: [1, 0.9, 0.76], k: 1.0, bk: 8 },
  office: { floor: 'carpet', fc: [0.12, 0.13, 0.15], wall: [0.7, 0.7, 0.68], back: [0.62, 0.62, 0.6], ceil: 'panel', lamp: [1, 0.97, 0.92], k: 0.95 },
  home: { floor: 'wood', fc: [0.32, 0.2, 0.11], wall: [0.7, 0.66, 0.58], back: [0.62, 0.58, 0.52], ceil: 'plain', lamp: [1, 0.76, 0.5], k: 0.6 },
  gym: { floor: 'rubber', fc: [0.075, 0.08, 0.085], wall: [0.62, 0.63, 0.64], back: [0.62, 0.16, 0.04], ceil: 'strip', lamp: [0.94, 0.98, 1], k: 1.2 },
  arcade: { floor: 'confetti', fc: [0.05, 0.035, 0.1], wall: [0.085, 0.06, 0.15], back: [0.16, 0.05, 0.24], ceil: 'spots', lamp: [0.8, 0.55, 1], k: 0.8, wk: 13 },
  pharmacy: { floor: 'tile', fc: [0.66, 0.67, 0.66], wall: [0.76, 0.77, 0.75], back: [0.5, 0.68, 0.56], ceil: 'panel', lamp: [0.95, 1, 0.98], k: 1.3 },
  records: { floor: 'wood', fc: [0.3, 0.19, 0.1], wall: [0.5, 0.42, 0.3], back: [0.42, 0.1, 0.07], ceil: 'dark', lamp: [1, 0.82, 0.58], k: 0.95 },
  hotel: { floor: 'stone', fc: [0.5, 0.46, 0.4], wall: [0.6, 0.52, 0.4], back: [0.26, 0.15, 0.085], ceil: 'coffer', lamp: [1, 0.86, 0.66], k: 1.0, wk: 12, bk: 8 },
};
LOOK.casino = { floor: 'carpet', fc: [0.3, 0.035, 0.03], wall: [0.3, 0.2, 0.11], back: [0.04, 0.16, 0.09], ceil: 'coffer', lamp: [1, 0.8, 0.48], k: 0.9 }; LOOK.club = { floor: 'stone', fc: [0.03, 0.028, 0.034], wall: [0.14, 0.02, 0.025], back: [0.3, 0.015, 0.02], ceil: 'spots', lamp: [1, 0.2, 0.16], k: 1.0 };
LOOK.market_b = { ...LOOK.market, fc: [0.42, 0.42, 0.41], back: [0.55, 0.16, 0.08] }; LOOK.clothes_b = { ...LOOK.clothes, floor: 'concrete', fc: [0.4, 0.39, 0.38], wall: [0.62, 0.62, 0.62], back: [0.06, 0.06, 0.07] }; LOOK.lobby_b = { ...LOOK.lobby, fc: [0.2, 0.2, 0.21], wall: [0.66, 0.66, 0.66], back: [0.3, 0.33, 0.32] };
LOOK.office_a = LOOK.office; LOOK.office_b = { ...LOOK.office, back: [0.16, 0.25, 0.34] }; LOOK.office_c = { ...LOOK.office, floor: 'wood', fc: [0.36, 0.25, 0.15], back: [0.5, 0.34, 0.2] }; LOOK.office_d = { ...LOOK.office, fc: [0.2, 0.19, 0.17] };
LOOK.meeting = { ...LOOK.office, back: [0.28, 0.32, 0.24] }; LOOK.office_e = { ...LOOK.office, fc: [0.09, 0.13, 0.19], back: [0.6, 0.42, 0.12] }; LOOK.waiting = { ...LOOK.office, floor: 'wood', fc: [0.3, 0.2, 0.12], back: [0.42, 0.46, 0.4] }; LOOK.office_f = { ...LOOK.office, back: [0.56, 0.54, 0.5], fc: [0.16, 0.12, 0.1] };
LOOK.living_a = LOOK.home; LOOK.living_b = { ...LOOK.home, wall: [0.5, 0.55, 0.55], back: [0.15, 0.24, 0.26] }; LOOK.living_c = { ...LOOK.home, back: [0.5, 0.25, 0.16] }; LOOK.bedroom_a = { ...LOOK.home, floor: 'carpet', fc: [0.45, 0.4, 0.34], back: [0.4, 0.44, 0.5] }; LOOK.bedroom_b = { ...LOOK.home, back: [0.5, 0.42, 0.44] };
LOOK.kitchen_a = { ...LOOK.home, floor: 'tile', fc: [0.5, 0.47, 0.42], k: 0.85 }; LOOK.dining_a = { ...LOOK.home, back: [0.24, 0.3, 0.2] }; LOOK.study = { ...LOOK.home, back: [0.28, 0.2, 0.13] };

// Styles: what a shop of this kind may look like instead. Style 0 is the look above (the one in the far picture).
const STY = {
  market: [{}, { floor: 'check', fc: [0.56, 0.56, 0.53], wall: [0.7, 0.66, 0.56], back: [0.56, 0.14, 0.08], lamp: [1, 0.92, 0.8] }, { floor: 'terrazzo', fc: [0.5, 0.48, 0.44], wall: [0.6, 0.66, 0.7], back: [0.12, 0.26, 0.46], ceil: 'strip', lamp: [0.92, 0.97, 1] }, { floor: 'concrete', fc: [0.36, 0.36, 0.35], wall: [0.72, 0.72, 0.7], back: [0.62, 0.46, 0.1], bk: 7 }],
  cafe: [{}, { floor: 'herring', fc: [0.36, 0.22, 0.11], wall: [0.68, 0.64, 0.56], back: [0.3, 0.12, 0.09], ceil: 'globe', bk: 0, wk: 14, lamp: [1, 0.84, 0.62] }, { floor: 'terrazzo', fc: [0.5, 0.47, 0.42], wall: [0.42, 0.52, 0.5], back: [0.72, 0.7, 0.64], lamp: [1, 0.9, 0.74], ceil: 'globe' }, { floor: 'concrete', fc: [0.3, 0.3, 0.3], wall: [0.6, 0.36, 0.26], back: [0.07, 0.07, 0.08], bk: 0, wk: 12 }],
  clothes: [{}, { floor: 'herring', fc: [0.3, 0.19, 0.1], wall: [0.6, 0.62, 0.58], back: [0.2, 0.26, 0.22], wk: 12 }, { floor: 'stone', fc: [0.5, 0.49, 0.47], wall: [0.74, 0.7, 0.7], back: [0.5, 0.2, 0.24], lamp: [1, 0.96, 0.9] }, { floor: 'carpet', fc: [0.16, 0.14, 0.13], wall: [0.66, 0.6, 0.5], back: [0.3, 0.2, 0.12], bk: 8, lamp: [1, 0.86, 0.68] }],
  tech: [{}, { floor: 'concrete', fc: [0.32, 0.33, 0.34], wall: [0.66, 0.68, 0.7], back: [0.56, 0.2, 0.04], ceil: 'strip' }, { floor: 'wood', fc: [0.44, 0.33, 0.2], wall: [0.76, 0.75, 0.72], back: [0.74, 0.74, 0.72], ceil: 'spots', lamp: [1, 0.95, 0.88] }, { floor: 'tile', fc: [0.13, 0.14, 0.16], wall: [0.5, 0.54, 0.6], back: [0.05, 0.2, 0.34], lamp: [0.9, 0.96, 1] }],
  bank: [{}, { floor: 'check', fc: [0.52, 0.5, 0.45], wall: [0.56, 0.6, 0.56], back: [0.1, 0.2, 0.16], wk: 14 }, { floor: 'carpet', fc: [0.1, 0.16, 0.24], wall: [0.68, 0.66, 0.6], back: [0.32, 0.2, 0.1], lamp: [1, 0.92, 0.78], wk: 12 }],
  diner: [{}, { floor: 'check', fc: [0.6, 0.2, 0.16], wall: [0.7, 0.68, 0.6], back: [0.1, 0.36, 0.4], lamp: [1, 0.9, 0.74] }, { floor: 'tile', fc: [0.5, 0.52, 0.5], wall: [0.66, 0.5, 0.3], back: [0.62, 0.62, 0.58], ceil: 'globe', wk: 14 }, { floor: 'terrazzo', fc: [0.42, 0.44, 0.46], wall: [0.5, 0.6, 0.68], back: [0.66, 0.5, 0.12], ceil: 'strip' }],
  books: [{}, { floor: 'herring', fc: [0.34, 0.2, 0.1], wall: [0.34, 0.42, 0.36], back: [0.26, 0.17, 0.1], ceil: 'globe', lamp: [1, 0.84, 0.6], wk: 14 }, { floor: 'carpet', fc: [0.28, 0.08, 0.07], wall: [0.6, 0.55, 0.44], back: [0.42, 0.34, 0.22], wk: 12, ceil: 'coffer', lamp: [1, 0.86, 0.66] }, { floor: 'concrete', fc: [0.34, 0.33, 0.32], wall: [0.72, 0.7, 0.66], back: [0.1, 0.18, 0.3], bk: 0, ceil: 'spots', lamp: [1, 0.93, 0.82] }],
  florist: [{}, { floor: 'tile', fc: [0.5, 0.42, 0.36], wall: [0.72, 0.66, 0.6], back: [0.5, 0.24, 0.26], ceil: 'globe' }, { floor: 'wood', fc: [0.36, 0.25, 0.15], wall: [0.5, 0.58, 0.5], back: [0.7, 0.68, 0.6], bk: 7 }, { floor: 'terrazzo', fc: [0.46, 0.46, 0.42], wall: [0.74, 0.74, 0.7], back: [0.14, 0.22, 0.16], wk: 13 }],
  barber: [{}, { floor: 'wood', fc: [0.26, 0.15, 0.08], wall: [0.24, 0.3, 0.28], back: [0.5, 0.42, 0.3], ceil: 'globe', lamp: [1, 0.84, 0.62], bk: 8, wk: 14 }, { floor: 'tile', fc: [0.6, 0.6, 0.58], wall: [0.72, 0.72, 0.7], back: [0.5, 0.08, 0.08], ceil: 'strip', lamp: [0.96, 0.98, 1], wk: 0, bk: 7 }, { floor: 'terrazzo', fc: [0.4, 0.4, 0.38], wall: [0.62, 0.52, 0.36], back: [0.08, 0.09, 0.1], ceil: 'spots', wk: 12 }],
  laundry: [{}, { floor: 'check', fc: [0.5, 0.56, 0.6], wall: [0.72, 0.7, 0.62], back: [0.16, 0.4, 0.5], ceil: 'strip' }, { floor: 'terrazzo', fc: [0.5, 0.46, 0.4], wall: [0.66, 0.6, 0.66], back: [0.6, 0.24, 0.4], lamp: [1, 0.95, 0.88] }, { floor: 'concrete', fc: [0.34, 0.35, 0.36], wall: [0.6, 0.7, 0.62], back: [0.72, 0.72, 0.68], bk: 7 }],
  shoes: [{}, { floor: 'wood', fc: [0.4, 0.28, 0.17], wall: [0.7, 0.66, 0.58], back: [0.42, 0.14, 0.08] }, { floor: 'carpet', fc: [0.2, 0.2, 0.22], wall: [0.74, 0.74, 0.74], back: [0.66, 0.5, 0.1], ceil: 'panel' }, { floor: 'herring', fc: [0.28, 0.17, 0.09], wall: [0.5, 0.52, 0.48], back: [0.2, 0.22, 0.18], wk: 14, lamp: [1, 0.88, 0.7] }],
  bakery: [{}, { floor: 'check', fc: [0.6, 0.56, 0.48], wall: [0.74, 0.7, 0.6], back: [0.2, 0.32, 0.36], ceil: 'globe' }, { floor: 'wood', fc: [0.34, 0.2, 0.1], wall: [0.66, 0.5, 0.5], back: [0.7, 0.68, 0.62], wk: 12, ceil: 'globe', lamp: [1, 0.86, 0.66] }, { floor: 'terrazzo', fc: [0.52, 0.48, 0.42], wall: [0.72, 0.72, 0.68], back: [0.5, 0.3, 0.1], ceil: 'spots', lamp: [1, 0.9, 0.74], wk: 14 }],
  lobby: [{}, { floor: 'check', fc: [0.5, 0.48, 0.44], wall: [0.66, 0.64, 0.58], back: [0.16, 0.2, 0.24] }, { floor: 'terrazzo', fc: [0.44, 0.44, 0.42], wall: [0.7, 0.68, 0.62], back: [0.34, 0.22, 0.12], ceil: 'spots', wk: 14 }, { floor: 'carpet', fc: [0.1, 0.16, 0.14], wall: [0.68, 0.64, 0.54], back: [0.12, 0.2, 0.16], wk: 12, lamp: [1, 0.86, 0.66] }, { floor: 'herring', fc: [0.34, 0.21, 0.11], wall: [0.5, 0.53, 0.56], back: [0.62, 0.6, 0.55], ceil: 'globe', bk: 7 }, { floor: 'tile', fc: [0.5, 0.5, 0.48], wall: [0.72, 0.7, 0.66], back: [0.42, 0.12, 0.1], ceil: 'panel', bk: 0, wk: 13 }],
  gym: [{}, { floor: 'wood', fc: [0.46, 0.34, 0.2], wall: [0.72, 0.72, 0.7], back: [0.06, 0.2, 0.4], lamp: [1, 0.96, 0.9] }, { floor: 'concrete', fc: [0.3, 0.3, 0.3], wall: [0.5, 0.2, 0.14], back: [0.07, 0.07, 0.08], ceil: 'dark', lamp: [1, 0.86, 0.66], k: 1.0 }, { floor: 'rubber', fc: [0.06, 0.09, 0.12], wall: [0.66, 0.7, 0.66], back: [0.56, 0.6, 0.1], ceil: 'panel' }],
  arcade: [{}, { floor: 'confetti', fc: [0.03, 0.06, 0.1], wall: [0.04, 0.1, 0.14], back: [0.02, 0.2, 0.22], lamp: [0.4, 0.9, 1], wk: 12 }, { floor: 'check', fc: [0.5, 0.1, 0.3], wall: [0.12, 0.05, 0.08], back: [0.3, 0.04, 0.12], lamp: [1, 0.5, 0.7], wk: 0 }, { floor: 'carpet', fc: [0.1, 0.04, 0.04], wall: [0.16, 0.1, 0.04], back: [0.3, 0.16, 0.03], lamp: [1, 0.74, 0.4], ceil: 'globe', wk: 13 }],
  pharmacy: [{}, { floor: 'terrazzo', fc: [0.56, 0.56, 0.54], wall: [0.74, 0.76, 0.78], back: [0.16, 0.4, 0.56], ceil: 'strip' }, { floor: 'wood', fc: [0.42, 0.3, 0.18], wall: [0.72, 0.68, 0.58], back: [0.1, 0.26, 0.2], ceil: 'globe', lamp: [1, 0.9, 0.74], bk: 8, wk: 14 }, { floor: 'check', fc: [0.6, 0.66, 0.62], wall: [0.7, 0.76, 0.72], back: [0.74, 0.74, 0.72], bk: 7 }],
  records: [{}, { floor: 'concrete', fc: [0.3, 0.3, 0.31], wall: [0.1, 0.1, 0.11], back: [0.6, 0.46, 0.06], ceil: 'spots', lamp: [1, 0.9, 0.76] }, { floor: 'check', fc: [0.56, 0.5, 0.36], wall: [0.56, 0.3, 0.2], back: [0.1, 0.2, 0.24], ceil: 'globe', wk: 12 }, { floor: 'carpet', fc: [0.2, 0.07, 0.1], wall: [0.44, 0.46, 0.4], back: [0.24, 0.16, 0.09], bk: 8, wk: 13 }],
  hotel: [{}, { floor: 'check', fc: [0.56, 0.54, 0.5], wall: [0.3, 0.38, 0.36], back: [0.22, 0.13, 0.08], wk: 14, lamp: [1, 0.84, 0.62] }, { floor: 'carpet', fc: [0.3, 0.05, 0.06], wall: [0.66, 0.6, 0.48], back: [0.3, 0.2, 0.11], wk: 13, ceil: 'globe' }, { floor: 'herring', fc: [0.32, 0.2, 0.1], wall: [0.7, 0.68, 0.64], back: [0.1, 0.16, 0.26], bk: 0, wk: 12, ceil: 'spots', lamp: [1, 0.9, 0.76] }],
};
for (const k in BIG) { LOOK[k] = BIG[k].look; STY[k] = BIG[k].sty; }
export const stylesOf = k => (STY[k] || STY[k.replace(/_b$/, '')] || [{}]).length;
export const lookOf = (k, th = 0) => { const L = LOOK[k] || LOOK.office, S = th ? STY[k] || STY[k.replace(/_b$/, '')] : null; return S ? { ...L, ...S[th % S.length] } : L; };
export const layoutsOf = k => /^(market|cafe|clothes|tech|bank|diner|florist|laundry|shoes|lobby)/.test(k) ? 2 : /^(barber|gym|arcade|books|bakery|pharmacy|records|hotel)$/.test(k) ? 3 : 1;

// Colours for the parts of furniture that take one ('tint' in the models). EACH: every piece its own; otherwise one colour for the whole shop.
const TINT = {
  barber_bench: ['#7a1f24', '#1f4a4a', '#26262a', '#8a5a2a', '#2a3a5a'], gym_bench: ['#1c1c1e', '#a8281e', '#1f3f7a', '#2a2a2e'], punch_bag: ['#a8281e', '#1c1c1e', '#1f3f7a', '#c8a020', '#3a3a3e'], gym_lockers: ['#3a6a8a', '#a84a2a', '#5a6a3a', '#8a8a8e', '#c8a83a'],
  arcade_cabinet: ['#c8281e', '#1f4fb0', '#e8b820', '#1c1c20', '#7a2ab0', '#1f9a6a', '#e86a1e'], arcade_cabinet_b: ['#1f9a6a', '#e83a8a', '#1f4fb0', '#e8b820', '#c8281e', '#3ac8d8'], claw_machine: ['#e83a8a', '#3a8ae8', '#e8b820', '#c8281e'], pinball: ['#1c1c20', '#7a1f24', '#1f3f7a', '#3a2a1a'],
  cinema_seats: ['#8a1018', '#7a1420', '#16265a', '#8a1018'], food_stall: ['#b8321e', '#1f6a5a', '#d89a1a', '#2a4a8a', '#3a3a3e', '#8a4a7a'],
  listening_booth: ['#8a2a24', '#2a4a5a', '#c8a83a', '#3a3a3e', '#5a6a3a'], hotel_sofa: ['#6a1f24', '#1f3a34', '#2a3a5a', '#8a6a3a', '#3a3034', '#a89a80'], luggage_trolley: ['#7a1f24', '#1f3a5a', '#2a4a34'],
}, EACH = /^(food_stall|arcade_cabinet|pinball|claw_machine|punch_bag)/;
export const tintFor = (id, shop, rng) => { const T = TINT[id]; return T ? T[Math.floor((EACH.test(id) ? rng() : shop) * T.length) % T.length] : null; };
// a wash over the older furniture of a shop, so two shops with the same pieces are not the same colour ('' leaves it as it is)
export const FINISH = ['', '#e2d2ba', '#bcc6d2', '#aaa49e', '#d6d6d6', '#d8c0b0'];
// small things that stand about: what a kind of shop may have extra, by the wall or in a corner
const CLUTTER = {
  market: ['magazine_rack', 'plant_tall', 'freezer_chest'], cafe: ['plant_tall', 'plant_tall', 'floor_lamp', 'magazine_rack', 'water_cooler'], clothes: ['plant_tall', 'fitting_mirror', 'mannequin_f', 'floor_lamp', 'armchair'], tech: ['plant_tall', 'water_cooler', 'magazine_rack'],
  bank: ['plant_tall', 'water_cooler', 'floor_lamp'], diner: ['plant_tall', 'jukebox', 'magazine_rack'], books: ['plant_tall', 'floor_lamp', 'magazine_rack', 'armchair', 'plant_small'], florist: ['plant_tall', 'plant_tall', 'flower_stand'], barber: ['plant_tall', 'magazine_rack', 'water_cooler', 'floor_lamp'],
  laundry: ['plant_tall', 'magazine_rack', 'water_cooler', 'dining_chair'], shoes: ['plant_tall', 'fitting_mirror', 'armchair', 'floor_lamp'], bakery: ['plant_tall', 'magazine_rack', 'bakery_trolley', 'floor_lamp'], lobby: ['plant_tall', 'floor_lamp', 'magazine_rack', 'water_cooler'],
  gym: ['water_cooler', 'plant_tall', 'punch_bag', 'magazine_rack'], arcade: ['plant_tall', 'jukebox', 'water_cooler'], pharmacy: ['plant_tall', 'water_cooler', 'magazine_rack', 'dining_chair'], records: ['plant_tall', 'jukebox', 'floor_lamp', 'armchair', 'magazine_rack'], hotel: ['plant_tall', 'hotel_lamp', 'magazine_rack', 'armchair', 'plant_tall'],
};

// Every layout is written for a size and stretches to the room it gets. Returns [{ id, x, y, z, yaw }]. v: which layout.
export function layout(kind, W, D, rng = Math.random, v = 0) {
  const out = [], put = (id, x, z, yaw = 0, y = 0) => out.push({ id, x, y, z, yaw }), j = k => (rng() - 0.5) * 2 * k, pick = a => a[Math.floor(rng() * a.length)];
  const back = (id, x, w = 0) => { if (x - w / 2 >= 0.02 && x + w / 2 <= W - 0.02) put(id, x, -D); }, left = (id, z) => put(id, 0, z, H), right = (id, z) => put(id, W, z, -H);
  const along = (n0, step, fn) => { const n = Math.max(0, n0); for (let k = 0; k < n; k++) fn(k, k * step); };
  const table = (x, z, n = 2, chair = 'cafe_chair', t = 'cafe_table', r = 0.62) => { put(t, x, z, j(0.4)); const a0 = j(1.6); for (let k = 0; k < n; k++) { const a = a0 + k * 2 * PI / n + j(0.2); put(chair, x + Math.sin(a) * r, z + Math.cos(a) * r, a + PI + j(0.25)); } };
  if (bigLayout[kind]) { bigLayout[kind](W, D, rng, { put, back, left, right, out, v }); return out; }
  const fl = Math.floor, mx = Math.max, mn = Math.min;
  switch (kind) {
    case 'market': case 'market_b': {
      if (v === 1) {          /* fridges down the left wall, the aisles run from front to back */
        along(fl((D - 1.9) / 1.27), 1.27, (k, s) => put('fridge_wall', 0.4, -1.95 - s, H)); const cols = mx(1, fl((W - 4.4) / 2.0)), n = mx(1, fl((D - 4.4) / 1.22));
        for (let c = 0; c < cols; c++) along(n, 1.22, (k, s) => { const x = 2.75 + c * 2.0, z = -2.5 - s; put(pick(['gondola_a', 'gondola_b']), x - 0.23, z, -H); put(pick(['gondola_b', 'gondola_a', 'gondola_a']), x + 0.23, z, H); });
        for (let x = 1.9; x < W - 0.7; x += 1.22) back('gondola_c', x, 1.2); put('checkout', W - 1.35, -2.2, -H); if (D > 7) put('freezer_chest', W - 0.5, -D + 2.2, -H); break;
      }
      const fr = Math.floor((W - 0.6) / 1.27); along(fr, 1.27, (k, s) => put('fridge_wall', 0.3 + 0.63 + s, -D + 0.38));
      const z0 = -2.6, rows = Math.max(1, Math.floor((D - 4.6) / 2.05)), n = Math.max(2, Math.floor((W - 4.2) / 1.22)), x0 = 1.55;
      for (let r = 0; r < rows; r++) along(n, 1.22, (k, s) => { const z = z0 - r * 2.05; put(pick(['gondola_a', 'gondola_a', 'gondola_b']), x0 + 0.6 + s, z + 0.23); put(pick(['gondola_b', 'gondola_a']), x0 + 0.6 + s, z - 0.23, PI); });
      put('checkout', W - 1.35, -1.75, -H); if (W > 8) put('magazine_rack', 0.75, -0.75, H * 0.4); along(Math.floor((D - 4.4) / 1.25), 1.25, (k, s) => right('gondola_c', -3.6 - s)); if (W > 9) put('freezer_chest', 0.55, -3.3, H);
      break;
    }
    case 'cafe': {
      if (v === 1) {          /* the counter runs down the left side */
        const n = mx(1, mn(2, fl((D - 2.6) / 2.4))); along(n, 2.4, (k, s) => put('cafe_counter', 1.75, -2.5 - s, H)); put('espresso_machine', 1.75, -2.5 - (n - 1) * 2.4 - 0.55, -H, 1.1); along(mx(1, fl((D - 1.9) / 1.9)), 1.9, (k, s) => left('cafe_shelf', -2.5 - s));
        put('menu_board', mn(W - 1, mx(3.2, W / 2)), -D, 0, 2.25); for (let z = -2.2; z > -D + 1; z -= 1.75) { table(W - 1.25, z - 0.4, 2); if (W > 7.2) table(W - 3.0, z - 0.2, 2 + (rng() < 0.4)); } table(3.4, -D + 1.2, 2); put('plant_tall', 0.5, -0.9, j(2)); break;
      }
      const n = Math.max(1, Math.min(2, Math.floor((W - 2.4) / 2.4))), x0 = W - 0.5 - n * 2.4, z = -D + 1.95;
      along(n, 2.4, (k, s) => put('cafe_counter', x0 + 1.2 + s, z)); if (x0 > 1.2) put('espresso_machine', x0 + 0.62, z + 0.02, PI, 1.1);
      for (let x = W - 1.3; x > 1; x -= 1.95) back('cafe_shelf', x, 1.8); put('menu_board', Math.min(W - 1.2, x0 + 1.3), -D, 0, 2.25); if (x0 > 2.9) put('menu_board', x0 - 0.45, -D, 0, 2.25);
      table(1.15, -1.25, 2); if (W > 6.4) table(W - 1.3, -1.3, 2); if (D > 6) { table(1.2, -3.15, 2 + (rng() < 0.5)); if (W > 7) table(W / 2 + 0.4 + j(0.3), -3.25, 2); if (D > 7.5) table(1.25, -5.0, 3); }
      put('plant_tall', W - 0.45, -2.6, j(2)); put('plant_small', 0.35, -D + 0.5, j(2)); if (W > 9) table(W - 2.9, -3.1, 2);
      break;
    }
    case 'bakery': {
      if (v === 1) {          /* the cases run down the left side, bread on the wall behind them, tables on the right */
        const n = mx(1, mn(2, fl((D - 2.8) / 1.9))); along(n, 1.9, (k, s) => put('bakery_case', 1.85, -2.4 - s, H)); left('bread_rack', -2.4); if (D > 5.6) left('oven_wall', -4.05); if (D > 7.4) left('bread_rack', -5.7);
        for (let z = -2.4; z > -D + 1.1; z -= 1.8) table(W - 1.25, z, 2); if (W > 7) table(W / 2 + 0.6, -D + 1.3, 3); put('menu_board', mn(W - 1, mx(3.4, W / 2 + 0.4)), -D, 0, 2.25); put('bakery_trolley', 0.5, -D + 0.6, 0.2); break;
      }
      if (v === 2) {          /* the oven and the bread fill the back wall, one case, a big table to sit at */
        const xs = []; for (let x = 0.95; x < W - 0.8; x += 1.62) xs.push(x); xs.forEach((x, k) => back(k % 2 ? 'bread_rack' : 'oven_wall', x, 1.56)); put('bakery_case', W / 2 + (W > 6 ? 0.9 : 0), -D + 1.9); put('bakery_trolley', mx(0.6, W / 2 - 1.6), -D + 1.5, H);
        put('dining_table', 1.3, -2.3, H); for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) put('cafe_chair', 1.3 + s * 0.62, -2.3 + q, s > 0 ? -H : H); if (D > 6.2) table(1.2, -4.0, 2); put('plant_tall', 0.45, -0.7, 1); break;
      }
      const n = mx(1, mn(2, fl((W - 2.6) / 1.9))), x0 = W - 0.6 - n * 1.9, z = -D + 1.95; along(n, 1.9, (k, s) => put('bakery_case', x0 + 0.95 + s, z));
      { const xs = []; for (let x = W - 0.9; x > 0.8; x -= 1.62) xs.push(x); xs.forEach((x, k) => back(k === 1 ? 'oven_wall' : 'bread_rack', x, 1.56)); }
      if (x0 > 1.4) put('bakery_trolley', x0 - 0.5, z + 0.1, H); put('menu_board', mn(W - 1.2, x0 + 1), -D, 0, 2.3); table(1.15, -1.25, 2); if (D > 6) table(1.2, -3.1, 2); if (W > 7) table(W / 2 + 0.3, -3.2, 2); put('plant_tall', W - 0.45, -2.8, j(2));
      break;
    }
    case 'clothes': case 'clothes_b': {
      if (v === 1) {          /* rails across the room, the till on the left */
        put('mannequin_m', 0.9, -0.8, j(0.4)); put('mannequin_f', 1.7, -0.75, j(0.4)); along(mx(1, fl((D - 3.4) / 1.7)), 1.7, (k, s) => { put('clothes_rack_a', W / 2 - 0.9, -2.6 - s, j(0.05)); if (W > 6.6) put('clothes_rack_a', W / 2 + 0.9, -2.6 - s, j(0.05)); });
        along(fl((D - 2.2) / 1.7), 1.7, (k, s) => left('shoe_shelf', -2.4 - s)); put('checkout', 2.0, -D + 1.3, 0); put('fitting_mirror', W - 0.5, -D + 0.5, -0.6); put('clothes_table', W - 1.1, -D * 0.6, H); if (W > 8) put('clothes_rack_b', W - 1.4, -D + 1.6, j(1)); break;
      }
      put('mannequin_f', 0.9, -0.75, j(0.4)); put('mannequin_m', 1.75, -0.95, j(0.4)); if (W > 7) { put('mannequin_f', W - 1.0, -0.8, j(0.5)); }
      put('clothes_table', W / 2 + 0.2, -D * 0.42, j(0.06)); along(Math.floor((D - 2.6) / 1.8), 1.8, (k, s) => { put('clothes_rack_a', 0.45, -2.4 - s, H); put('clothes_rack_a', W - 0.45, -2.4 - s, -H); });
      put('clothes_rack_b', W * 0.3 + 0.2, -D * 0.68, j(1)); if (W > 7.5) put('clothes_rack_b', W * 0.72, -D * 0.66, j(1)); put('checkout', W * 0.62, -D + 1.35, 0); back('shoe_shelf', 1.1, 1.6); if (W > 6) back('shoe_shelf', 2.8, 1.6); put('fitting_mirror', W - 0.6, -D + 0.45, -0.5); if (W > 9) put('clothes_table', W * 0.28, -2.7, 0.04);
      break;
    }
    case 'tech': {
      if (v === 1) {          /* the screens on the left wall, tables lengthwise, shelves at the back */
        put('tv_wall', 0, -mn(D - 1.8, mx(2.4, D * 0.5)), H, 0.75); const n = mx(1, fl((D - 2.6) / 2.3)); along(n, 2.3, (k, s) => { put('tech_table', W / 2 - 0.3, -2.5 - s, H); if (W > 7.4) put('tech_table', W / 2 + 1.9, -2.5 - s, H); });
        for (let x = 1.0; x < W - 0.8; x += 1.68) back('tech_shelf', x, 1.6); along(fl((D - 3.2) / 1.68), 1.68, (k, s) => right('tech_shelf', -3 - s)); put('plant_tall', 0.5, -0.7, 2); break;
      }
      const n = Math.max(1, Math.floor((W - 1.6) / 2.9)); along(n, 2.9, (k, s) => { const x = W / 2 + (k - (n - 1) / 2) * 2.9; put('tech_table', x, -2.0); if (D > 5.6) put('tech_table', x, -4.1); if (D > 8.4) put('tech_table', x, -6.0); });
      put('tv_wall', W / 2, -D, 0, 0.75); along(Math.floor((D - 1.6) / 1.68), 1.68, (k, s) => { left('tech_shelf', -1.5 - s); if (k !== 1) right('tech_shelf', -1.5 - s); }); put('plant_tall', W - 0.5, -0.6, 1);
      break;
    }
    case 'bank': {
      if (v === 1) {          /* the counters down the left side, seats at the back */
        const n = mx(2, fl((D - 1.8) / 2.2)); along(n, 2.2, (k, s) => { put('bank_counter', 2.0, -1.9 - s, H); if (k % 2 === 0) put('queue_posts', 3.6, -1.9 - s, H); }); put('atm', W - 0.42, -2.6, -H); if (D > 6) put('atm', W - 0.42, -3.55, -H);
        if (W > 6.6) { put('sofa_lobby', W - 1.6, -D + 0.6, 0); put('coffee_table', W - 1.6, -D + 1.7); } put('plant_tall', W - 0.5, -D + 0.5, 1); put('plant_tall', 0.5, -0.6, 2); break;
      }
      const n = Math.max(2, Math.floor((W - 1.2) / 2.2)); along(n, 2.2, (k) => put('bank_counter', W / 2 + (k - (n - 1) / 2) * 2.2, -D + 2.1));
      const q = Math.min(3, n); for (let k = 0; k < q; k++) put('queue_posts', W / 2 + (k - (q - 1) / 2) * 1.75, -D + 3.8); put('atm', 0.42, -1.5, H); put('atm', 0.42, -2.45, H); if (D > 6.5) { put('sofa_lobby', W - 0.6, -2.4, -H); put('coffee_table', W - 1.75, -2.4, H); put('armchair', W - 1.7, -0.95, PI + 0.3); } put('plant_tall', W - 0.5, -0.65, 1); put('plant_tall', 0.5, -0.6, 2); put('plant_tall', 0.5, -D + 3.3, 0);
      break;
    }
    case 'casino': {          /* the family's own: card tables, a bar, machines along the wall, the cashier at the back */
      const n = Math.max(1, Math.floor((W - 1.4) / 2.3)); along(n, 2.2, (k) => put('bank_counter', W / 2 + (k - (n - 1) / 2) * 2.2, -D + 1.5)); table(W * 0.3, -2.1, 4, 'dining_chair', 'cafe_table', 0.8); table(W * 0.68, -3.6, 4, 'dining_chair', 'cafe_table', 0.8); if (D > 7) table(W * 0.3, -4.8, 3, 'dining_chair', 'cafe_table', 0.8);
      along(Math.max(1, Math.floor((D - 3.4) / 1.15)), 1.15, (k, s) => put('jukebox', W - 0.45, -1.2 - s, -H)); put('plant_tall', 0.5, -0.6); put('floor_lamp', 0.4, -D + 0.6); put('queue_posts', W / 2, -D + 3); break;
    }
    case 'club': {
      const m = Math.max(1, Math.floor((D - 3.2) / 2)); along(m, 2, (k, s) => { put('diner_counter', 0.95, -1.9 - s, H); for (const q of [-0.6, 0.05, 0.7]) put('diner_stool', 1.8, -1.9 - s + q, j(1)); }); put('cafe_shelf', 0.1, -2.6, H); put('sofa_lobby', W - 0.6, -2.3, -H); put('coffee_table', W - 1.65, -2.3, H); if (D > 6.4) { put('sofa_lobby', W - 0.6, -4.9, -H); put('coffee_table', W - 1.65, -4.9, H); }
      put('tv_wall', W / 2 + 0.4, -D, 0, 0.75); put('jukebox', W - 0.6, -D + 0.6, -0.5); put('armchair', W / 2, -D + 1.3, 0); break;
    }
    case 'diner': {
      if (v === 1) {          /* the counter down the left side, booths along the back */
        const m = mx(1, fl((D - 2.4) / 2)); along(m, 2, (k, s) => { put('diner_counter', 1.6, -2.3 - s, H); for (const q of [-0.62, 0.02, 0.66]) put('diner_stool', 2.42, -2.3 - s + q, j(1)); }); put('pie_case', 1.6, -2.3, H, 1.05); along(mx(1, fl((D - 1.6) / 1.9)), 1.9, (k, s) => left('cafe_shelf', -2.3 - s));
        const n = mx(1, fl((W - 3.6) / 1.95)); along(n, 1.95, (k, s) => { const x = W - 0.95 - s; put('diner_booth', x + 0.62, -D + 0.75, -H); put('diner_table', x - 0.12, -D + 0.75, H); put('diner_booth', x - 0.86, -D + 0.75, H); }); put('menu_board', mn(W - 1, 3.6), -D, 0, 2.3); put('jukebox', W - 0.5, -2.6, -H); break;
      }
      const n = Math.max(1, Math.floor((D - 1.7) / 1.95)); along(n, 1.95, (k) => { const z = -0.95 - k * 1.95; put('diner_booth', 0.72, z + 0.62, PI); put('diner_table', 0.75, z - 0.12); put('diner_booth', 0.72, z - 0.86, 0); });
      const m = Math.max(1, Math.floor((W - 3.4) / 2)), x0 = W - 0.4 - m * 2; along(m, 2, (k, s) => { const x = x0 + 1 + s; put('diner_counter', x, -D + 1.9); for (const q of [-0.62, 0.02, 0.66]) put('diner_stool', x + q, -D + 2.72, j(1)); }); put('pie_case', x0 + 0.8, -D + 1.9, 0, 1.05); put('menu_board', x0 + 1.4, -D, 0, 2.2); if (m > 1) put('cafe_shelf', x0 + 3.2, -D);
      put('jukebox', W - 0.5, -1.5, -H); if (W > 7.6) { put('diner_table', W - 2.3, -2.6, H); put('cafe_chair', W - 1.55, -2.45, -H); put('cafe_chair', W - 3.05, -2.75, H); }
      break;
    }
    case 'books': {
      if (v === 1) {          /* shelves on both walls, a reading table in the middle, stacks at the back */
        along(fl((D - 1.7) / 1.22), 1.22, (k, s) => { left('book_shelf_shop', -1.6 - s); if (k > 0) right('book_shelf_shop', -1.6 - s); }); put('book_ladder', 0.37, -1.6 - 1.22 * mn(2, mx(0, fl((D - 1.7) / 1.22) - 1)), H);
        put('book_table', 1.6, -1.2, j(0.1)); put('reading_table', W / 2, -D * 0.5, H); for (const s of [-1, 1]) for (const q of [-0.45, 0.45]) put('cafe_chair', W / 2 + s * 0.68, -D * 0.5 + q, s > 0 ? -H : H);
        along(mx(1, fl((W - 2.6) / 1.5)), 1.5, (k, s) => put('bookcase_double', 1.9 + s, -D + 1.1, 0)); put('checkout', W - 1.5, -2.7, -H); break;
      }
      if (v === 2) {          /* stacks across the back half, armchairs and a table up front */
        for (let x = 0.8; x < W - 0.6; x += 1.22) back('book_shelf_shop', x, 1.2); const rows = mx(1, fl((D - 3.6) / 1.5)), n = mx(1, fl((W - 2.8) / 1.25)); for (let r = 0; r < rows; r++) along(n, 1.25, (k, s) => put('bookcase_double', 0.9 + s, -D + 1.6 + r * 1.5, 0));
        put('book_ladder', mn(W - 0.8, 0.8 + 1.22), -D + 0.37, 0); put('reading_table', 1.5, -1.7, j(0.1)); put('armchair', 0.6, -2.8, H * 0.7); put('floor_lamp', 0.4, -3.6); put('rug', 1.5, -2.2); put('book_table', mn(W - 1.2, mx(3.2, W / 2 + 0.4)), -2.6 - (D > 6.5 ? 0.2 : 0), H); put('checkout', W - 1.5, -D + 1.3 + rows * 1.5 > -2.4 ? -2.4 : -D + 1.3 + rows * 1.5 + 0.9, -H); break;
      }
      along(fl((W - 0.3) / 1.22), 1.22, (k, s) => back('book_shelf_shop', 0.8 + s, 1.2)); along(fl((D - 1.6) / 1.22), 1.22, (k, s) => left('book_shelf_shop', -1.5 - s)); put('book_ladder', 0.37, -1.5 - 1.22 * mn(1, mx(0, fl((D - 1.6) / 1.22) - 1)), H);
      along(mx(1, fl((D - 4.2) / 1.3)), 1.3, (k, s) => { put('bookcase_double', 2.3, -2.9 - s, H); if (W > 7.2) put('bookcase_double', 4.0, -2.9 - s, H); }); put('book_table', 1.7, -1.25, j(0.1)); put('checkout', W - 1.5, -2.6, -H);
      put('armchair', W - 0.7, -D + 1.5, -0.5); put('floor_lamp', W - 0.45, -D + 0.75); put('rug', W - 1.2, -D + 1.6); put('plant_small', 0.6, -0.5);
      break;
    }
    case 'florist': {
      if (v === 1) {          /* an island of flowers in the middle, plants along the left wall */
        put('flower_stand', W / 2 - 0.2, -D * 0.45 + 0.5); put('flower_stand', W / 2 - 0.2, -D * 0.45 - 0.5, PI); put('flower_stand', 1.2, -0.85); along(mx(2, fl((D - 2) / 0.9)), 0.9, (k, s) => put('plant_tall', 0.5, -2 - s, k * 2)); put('checkout', W - 1.4, -D + 1.5, -0.4);
        put('clothes_table', W - 1.0, -D * 0.55, H); for (const [a, c] of [[-0.45, 0.1], [0, -0.1], [0.45, 0.12]]) put('plant_small', W - 1.0 + c, -D * 0.55 + a, a * 9, 0.8); back('cafe_shelf', W / 2, 1.8); break;
      }
      put('flower_stand', 1.2, -0.8); put('flower_stand', W - 1.3, -0.85, 0.05); put('flower_stand', 0.65, -3.2, H); put('checkout', W * 0.6, -D + 1.5); put('flower_stand', W - 0.65, -3.4, -H); for (let k = 0; k < 5; k++) put('plant_tall', 0.6 + k * (W - 1.2) / 4, -D + 0.45, k); put('plant_small', W * 0.45, -2.2); put('plant_small', W * 0.5, -2.7); put('clothes_table', W * 0.46, -3.0);
      for (const [a, b] of [[-0.45, 0.1], [0, -0.1], [0.45, 0.12]]) put('plant_small', W * 0.46 + a, -3.0 + b, a * 9, 0.8);
      break;
    }
    case 'barber': {
      const n = mx(2, mn(5, fl((D - 1.9) / 1.75)));
      if (v === 1) {          /* the mirrors along the back wall, the bench under the left wall */
        const m = mx(2, mn(4, fl((W - 0.8) / 1.7))), x0 = (W - m * 1.7) / 2 + 0.85; along(m, 1.7, (k, s) => { back('barber_station', x0 + s, 1.14); put('barber_chair', x0 + s, -D + 1.5, PI + j(0.2)); });
        put('barber_bench', 0.34, -2.7, H); if (D > 6.6) put('barber_bench', 0.34, -4.6, H); put('coffee_table', 1.35, -2.7, H); put('barber_pole', 0.5, -0.6); put('checkout', W - 1.2, -D * 0.5 - 0.4, -H); put('plant_tall', W - 0.5, -D + 2.4, 1);
      } else if (v === 2) {   /* mirrors on both walls, the bench at the back */
        along(n, 1.75, (k, s) => { left('barber_station', -1.75 - s); put('barber_chair', 1.35, -1.75 - s, -H + j(0.2)); if (k > 0 && W > 6) { right('barber_station', -1.75 - s); put('barber_chair', W - 1.35, -1.75 - s, H + j(0.2)); } });
        put('barber_bench', W / 2, -D + 0.34, 0); put('barber_pole', 0.5, -0.55); if (W > 6) put('checkout', W / 2 + 1.5, -D + 1.5, 0); else put('checkout', W - 1.1, -D * 0.5, -H); put('rug', W / 2, -D + 1.4);
      } else {                /* mirrors down the left wall, people wait on the right */
        along(n, 1.75, (k, s) => { left('barber_station', -1.75 - s); put('barber_chair', 1.35, -1.75 - s, -H + j(0.2)); });
        put('barber_bench', W - 0.34, -3.0, -H); put('coffee_table', W - 1.35, -3.0, H); put('barber_pole', 0.5, -0.55); put('checkout', W - 1.5, -D + 1.5); back('tech_shelf', W - 2.9, 1.6); put('plant_tall', W - 0.5, -D + 0.5);
      }
      break;
    }
    case 'laundry': {
      if (v === 1) {          /* machines down both walls, the folding table at the back */
        along(fl((D - 1.9) / 0.68), 0.68, (k, s) => { put('washer', 0.38, -1.6 - s, H); if (s > 1.2) put('washer', W - 0.38, -1.6 - s, -H); }); put('clothes_table', W / 2, -D + 0.6); put('clothes_table', W / 2, -D * 0.5, H); along(3, 0.62, (k, s) => put('dining_chair', W / 2 - 0.62 + s, -D + 1.5, PI)); break;
      }
      along(Math.floor((W - 0.4) / 0.68), 0.68, (k, s) => put('washer', 0.55 + s, -D + 0.38)); along(Math.floor((D - 1.6) / 0.68), 0.68, (k, s) => put('washer', 0.38, -1.4 - s, H)); put('clothes_table', W * 0.58, -D * 0.5); along(3, 0.62, (k, s) => put('dining_chair', W - 0.4, -1.5 - s, -H)); put('fridge_wall', W - 0.5, -D + 1.9, -H);
      break;
    }
    case 'shoes': {
      if (v === 1) {          /* shelves on the left and the back, two sofas to try things on */
        along(fl((D - 1.6) / 1.65), 1.65, (k, s) => left('shoe_shelf', -1.6 - s)); for (let x = 1.4; x < W - 0.8; x += 1.65) back('shoe_shelf', x, 1.6); put('sofa_lobby', W / 2 + 0.3, -D * 0.45, H); if (D > 6) put('sofa_lobby', W / 2 + 0.3, -D * 0.45 - 2.2, H); put('rug', W / 2 - 0.8, -D * 0.5, H);
        put('clothes_table', 1.9, -1.3); put('checkout', W - 1.2, -D + 1.6, -H); put('mannequin_f', 0.8, -0.7, 0.3); put('fitting_mirror', W - 0.45, -D * 0.5, -H); break;
      }
      along(Math.floor((W - 0.3) / 1.65), 1.65, (k, s) => back('shoe_shelf', 1.0 + s, 1.6)); along(Math.floor((D - 1.6) / 1.65), 1.65, (k, s) => { left('shoe_shelf', -1.6 - s); right('shoe_shelf', -1.6 - s); }); put('sofa_lobby', W / 2, -D * 0.5, 0); put('rug', W / 2, -D * 0.5 + 1); put('clothes_table', W * 0.36, -1.3); put('checkout', W * 0.66, -D + 1.7); put('mannequin_m', W - 0.8, -0.7, -0.3);
      break;
    }
    case 'lobby': case 'lobby_b': {
      if (v === 1) {          /* the desk on the left, seats at the back on the right */
        put('reception_desk', 1.9, -mn(D - 1.6, mx(2.6, D * 0.5)), H); put('sofa_lobby', W - 1.5, -D + 0.6, 0); put('coffee_table', W - 1.5, -D + 1.7); put('armchair', W - 0.6, -D + 2.0, -H * 0.9); put('rug', W - 1.5, -D + 1.6); put('plant_tall', 0.5, -0.6); put('plant_tall', W - 0.5, -D + 0.5, 2); put('plant_tall', 0.5, -D + 0.5, 1);
        if (D > 6.5) { put('sofa_lobby', W - 0.6, -2.9, -H); put('coffee_table', W - 1.7, -2.9, H); } break;
      }
      put('reception_desk', W / 2, -D + 1.9); put('sofa_lobby', 1.35, -2.0, H * 0.96); put('armchair', 3.0, -1.4, -H * 1.1); put('armchair', 3.0, -2.6, -H * 0.9); put('coffee_table', 2.15, -2.0, H); put('plant_tall', 0.5, -0.6); put('plant_tall', W - 0.5, -0.6, 2); put('plant_tall', W - 0.5, -D + 0.6, 1); put('plant_tall', 0.5, -D + 0.6, 3); put('rug', 2.1, -2, H); if (W > 8) { put('sofa_lobby', W - 1.2, -2.2, -H); put('coffee_table', W - 2.3, -2.2, H); }
      break;
    }
    case 'gym': {
      if (v === 1) {          /* bikes at the window, treadmills along the left wall, weights at the back */
        along(mx(1, fl((W - 2.8) / 0.95)), 0.95, (k, s) => put('exercise_bike', 0.8 + s, -0.95, j(0.05))); along(mx(1, fl((D - 3.4) / 1.15)), 1.15, (k, s) => put('treadmill', 1.2, -2.7 - s, -H));
        for (let x = 1.2; x < W - 1.0; x += 1.9) put('weight_rack', x, -D + 0.38, 0); put('gym_bench', W / 2 + 0.6, -D + 2.0, PI); if (W > 7.4) put('gym_bench', W / 2 + 2.6, -D + 2.0, PI);
        along(mx(1, fl((D - 4.6) / 1.1)), 1.1, (k, s) => right('gym_lockers', -3.2 - s)); put('punch_bag', W / 2 + 0.4, -D * 0.45, 0); put('checkout', W - 1.3, -2.1, -H);
      } else if (v === 2) {   /* a boxing gym: a row of bags down the middle, benches left, racks at the back */
        along(mx(2, fl((D - 2.6) / 1.5)), 1.5, (k, s) => put('punch_bag', W / 2 + 0.3, -2.0 - s, 0)); along(mx(1, fl((D - 3.2) / 2.2)), 2.2, (k, s) => put('gym_bench', 1.15, -2.6 - s, -H));
        for (let x = 1.2; x < W - 2.2; x += 1.9) put('weight_rack', x, -D + 0.38, 0); back('gym_lockers', W - 0.6, 0.96); along(mx(1, fl((D - 4.4) / 1.1)), 1.1, (k, s) => put('exercise_bike', W - 0.7, -3.0 - s, -H)); put('treadmill', 0.9, -1.1, 0); if (W > 6) put('treadmill', 1.85, -1.1, 0); put('checkout', W - 1.3, -2.0, -H);
      } else {                /* treadmills face the window, racks on the left wall, benches in the middle */
        along(mx(1, fl((W - 2.6) / 0.98)), 0.98, (k, s) => put('treadmill', 0.75 + s, -1.15, 0)); along(mx(1, fl((D - 3.0) / 1.9)), 1.9, (k, s) => put('weight_rack', 0.36, -3.2 - s, H));
        along(mx(1, fl((D - 4.2) / 2.3)), 2.3, (k, s) => { put('gym_bench', W / 2 - 0.2, -3.6 - s, H); }); for (let x = W - 0.62; x > 2.6; x -= 1.0) back('gym_lockers', x, 0.96);
        put('punch_bag', W - 0.75, -D + 2.0, 0); along(mx(1, fl((D - 5) / 1.0)), 1.0, (k, s) => put('exercise_bike', W - 0.7, -3.0 - s, -H)); put('checkout', W - 1.3, -2.0, -H);
      }
      break;
    }
    case 'arcade': {
      const cab = () => pick(['arcade_cabinet', 'arcade_cabinet', 'arcade_cabinet_b']);
      if (v === 1) {          /* an island of machines back to back, pinball down the left wall, prizes on the right */
        along(mx(1, fl((D - 3.4) / 0.8)), 0.8, (k, s) => { put(cab(), W / 2 - 0.47, -2.4 - s, -H); put(cab(), W / 2 + 0.47, -2.4 - s, H); }); along(mx(1, fl((D - 2.0) / 0.9)), 0.9, (k, s) => put('pinball', 0.8, -1.7 - s, H));
        put('prize_counter', W - 1.0, -mn(D - 1.4, mx(3.4, D * 0.6)), -H); for (let x = 2.0; x < W - 1.2; x += 0.98) put('claw_machine', x, -D + 0.5, 0);
      } else if (v === 2) {   /* machines along the back and the left wall, grabbers in the middle, the counter on the right */
        for (let x = 0.5; x < W - 0.5; x += 0.8) put(cab(), x, -D + 0.42, 0); along(mx(1, fl((D - 2.8) / 0.8)), 0.8, (k, s) => put(cab(), 0.42, -1.7 - s, H)); put('claw_machine', W / 2, -D * 0.5, j(0.3)); if (D > 6.4) put('claw_machine', W / 2 + 0.1, -D * 0.5 - 1.3, j(0.3));
        put('pinball', W / 2 + 0.2, -D * 0.5 + 1.5, 0); if (W > 6.4) put('pinball', W / 2 + 1.1, -D * 0.5 + 1.5, 0); put('prize_counter', W - 1.0, -mn(D - 2.2, mx(3.4, D * 0.6)), -H);
      } else {                /* machines down both walls, pinball in the middle, the prize counter at the back */
        along(mx(1, fl((D - 2.9) / 0.8)), 0.8, (k, s) => { put(cab(), 0.42, -1.7 - s, H); if (s > 0.7) put(cab(), W - 0.42, -1.7 - s, -H); }); put('claw_machine', 0.6, -0.65, 0.1); if (W > 7) put('claw_machine', 1.55, -0.65, -0.05);
        along(mx(1, fl((D - 4.6) / 0.9)), 0.9, (k, s) => { put('pinball', W / 2 - 0.1, -2.6 - s, -H); if (W > 6.2) put('pinball', W / 2 + 1.4, -2.6 - s, H); }); put('prize_counter', W / 2, -D + 1.4, 0);
      }
      break;
    }
    case 'pharmacy': {
      if (v === 1) {          /* the counter on the left with the dispensary behind it, shelves on the back and right */
        const z = -mn(D - 1.6, mx(2.8, D * 0.55)); put('pharm_counter', 1.9, z, H); put('pharm_cabinet', 0, z, H); for (let x = 2.2; x < W - 0.7; x += 1.22) back('pharm_shelf', x, 1.2); along(fl((D - 3.2) / 1.22), 1.22, (k, s) => right('pharm_shelf', -3.0 - s));
        along(mx(1, fl((W - 4.8) / 1.9)), 1.9, (k, s) => { put('pharm_gondola', 4.0 + s, -D * 0.5 - 0.3, H); }); along(2, 0.6, (k, s) => put('dining_chair', W - 0.4, -1.9 - s, -H));
      } else if (v === 2) {   /* two files of stands, the counter at the back on the right */
        const x1 = mn(W - 1.3, mx(3.2, W - 1.4)); put('pharm_counter', x1, -D + 1.9, 0); back('pharm_cabinet', x1, 1.63); for (let x = 0.7; x < x1 - 1.5; x += 1.22) back('pharm_shelf', x, 1.2); along(fl((D - 1.9) / 1.22), 1.22, (k, s) => left('pharm_shelf', -1.6 - s));
        along(mx(1, fl((D - 4.6) / 1.25)), 1.25, (k, s) => { put('pharm_gondola', 2.2, -2.6 - s, H); if (W > 7.4) put('pharm_gondola', 4.0, -2.6 - s, H); }); along(3, 0.56, (k, s) => put('dining_chair', W - 0.4, -2.6 - s, -H));
      } else {                /* shelves down the walls, stands across the room, the counter at the back */
        put('pharm_counter', W / 2, -D + 1.9, 0); back('pharm_cabinet', W / 2, 1.63); along(fl((D - 1.9) / 1.22), 1.22, (k, s) => { left('pharm_shelf', -1.6 - s); if (s > 1) right('pharm_shelf', -1.6 - s); });
        const rows = mx(1, fl((D - 4.8) / 1.5)), n = mx(1, fl((W - 3.4) / 1.25)); for (let r = 0; r < rows; r++) along(n, 1.25, (k, s) => put('pharm_gondola', (W - n * 1.25) / 2 + 0.625 + s, -2.7 - r * 1.5, 0)); for (const x of [0.7, W - 0.7]) if (W > 6) back('pharm_shelf', x, 1.2);
      }
      break;
    }
    case 'records': {
      if (v === 1) {          /* bins under the walls, sleeves on the back wall, a sofa in the middle */
        along(mx(1, fl((D - 2.0) / 1.35)), 1.35, (k, s) => { put('record_bin', 0.4, -1.9 - s, H); if (s > 1) put('record_bin', W - 0.4, -1.9 - s, -H); }); for (let x = 1.0; x < W - 2.0; x += 1.75) back('record_wall', x, 1.7); put('listening_booth', W - 0.6, -D + 0.42, 0);
        put('sofa_lobby', W / 2, -D * 0.5 - 0.6, 0); put('rug', W / 2, -D * 0.5 + 0.4); put('coffee_table', W / 2, -D * 0.5 + 0.5); put('record_counter', 1.5, -D + 1.5, 0);
      } else if (v === 2) {   /* bins across the room, sleeves on the left wall, the counter at the back */
        const rows = mx(1, fl((D - 4.4) / 1.5)), n = mx(1, fl((W - 3.0) / 1.35)); for (let r = 0; r < rows; r++) along(n, 1.35, (k, s) => put('record_bin', (W - n * 1.35) / 2 + 0.675 + s, -2.5 - r * 1.5, r % 2 ? PI : 0));
        along(mx(1, fl((D - 2.2) / 1.75)), 1.75, (k, s) => left('record_wall', -2.1 - s)); put('record_counter', W / 2 + 0.6, -D + 1.5, 0); put('listening_booth', 0.6, -D + 0.42, 0); if (W > 7) put('listening_booth', 1.65, -D + 0.42, 0); put('jukebox', W - 0.5, -D + 0.5, -0.6);
      } else {                /* two files of bins, sleeves down the left wall, booths at the back, the counter on the right */
        along(mx(1, fl((D - 3.6) / 1.35)), 1.35, (k, s) => { put('record_bin', W / 2 - 0.75, -2.4 - s, -H); if (W > 5.6) put('record_bin', W / 2 - 0.05, -2.4 - s, H); }); along(mx(1, fl((D - 2.2) / 1.75)), 1.75, (k, s) => left('record_wall', -2.1 - s));
        for (let x = 0.6; x < mn(W - 2.6, 3.0); x += 1.05) put('listening_booth', x, -D + 0.42, 0); put('record_counter', W - 1.0, -mn(D - 1.4, mx(3.0, D * 0.6)), -H); put('rug', W / 2 + 1.2, -D + 1.5);
      }
      break;
    }
    case 'hotel': {
      if (v === 1) {          /* the desk on the left, a lounge at the back on the right */
        const z = -mn(D - 1.7, mx(2.9, D * 0.55)); put('hotel_desk', 1.9, z, H); put('key_wall', 0, z, H); put('hotel_sofa', W - 1.6, -D + 0.55, 0); put('hotel_sofa', W - 0.55, -D + 2.2, -H); put('coffee_table', W - 1.8, -D + 1.9); put('rug', W - 1.8, -D + 1.9);
        put('hotel_lamp', W - 0.45, -D + 0.45); put('luggage_trolley', W - 0.7, -3.0 - (D > 7 ? 0.6 : 0), H); put('plant_tall', 0.5, -0.7, 1); put('armchair', W - 3.0, -D + 2.3, H * 0.8);
      } else if (v === 2) {   /* the desk at the back on the right, sofas round a table on the left */
        const x1 = mn(W - 1.6, mx(3.6, W - 1.8)); put('hotel_desk', x1, -D + 1.9, 0); back('key_wall', x1, 1.76); put('hotel_sofa', 0.55, -3.2, H); put('hotel_sofa', 1.9, -4.6 > -D + 0.6 ? -4.6 : -D + 0.6, 0); put('coffee_table', 1.9, -3.2, H); put('rug', 1.9, -3.2, H);
        put('armchair', 3.2, -3.0, -H); put('hotel_lamp', 0.45, -1.9); put('luggage_trolley', W - 0.7, -2.6, H); put('plant_tall', 0.5, -D + 0.5, 2); put('plant_tall', W - 0.5, -D + 0.5, 3);
      } else {                /* the desk at the back, sofas face each other on the left */
        put('hotel_desk', W / 2, -D + 1.9, 0); back('key_wall', W / 2, 1.76); put('hotel_sofa', 0.55, -2.7, H); put('hotel_sofa', 3.2, -2.7, -H); put('coffee_table', 1.9, -2.7, H); put('rug', 1.9, -2.7, H); put('hotel_lamp', 0.45, -1.45); put('hotel_lamp', 0.45, -3.95);
        put('luggage_trolley', W - 0.7, -2.8, H); put('plant_tall', W - 0.5, -D + 0.5, 1); put('plant_tall', 0.5, -D + 0.5, 3); if (W > 8.4) { put('armchair', W - 2.0, -D + 3.6, -H * 0.6); put('armchair', W - 0.7, -4.4 > -D + 2 ? -4.4 : -D + 2, -H); }
      }
      break;
    }
    case 'office_a': case 'office_b': case 'office_e': case 'office_f': case 'office_d': case 'office_c': {
      const v = 'abcdef'.indexOf(kind[7]);
      if (v === 2) { put('desk_office', W / 2, -D * 0.52, PI); put('office_chair', W / 2 + j(0.2), -D * 0.52 - 0.75, j(0.3)); put('bookcase_home', 0.8, -D); put('bookcase_home', 1.75, -D); put('armchair', W / 2 - 0.7, -1.2, PI + 0.3); put('armchair', W / 2 + 0.8, -1.25, PI - 0.3); put('plant_tall', W - 0.5, -D + 0.5); put('floor_lamp', 0.4, -1); put('rug', W / 2, -1.5); break; }
      const rows = Math.max(1, Math.floor((D - 0.9) / (v === 3 ? 1.75 : 2.2))), n = Math.max(1, Math.floor((W - 0.5) / 1.72));
      for (let r = 0; r < rows; r++) along(n, 1.72, (k, s) => { const x = (W - n * 1.72) / 2 + 0.86 + s, z = -1.15 - r * (v === 3 ? 1.75 : 2.2), f = v === 1 || v === 5 ? (r % 2 ? 0 : PI) : 0; put('desk_office', x, z, f + PI); put('office_chair', x + j(0.25), z - Math.cos(f) * 0.72, f + j(0.5)); if (v !== 0 && r < rows - 1) put('partition', x, z - (f ? -0.44 : 0.44) + (f ? 0 : 0), 0); });
      if (v !== 3) { put('file_cabinet', 0.35, -D + 0.35); put('file_cabinet', 0.85, -D + 0.35); } put(v % 2 ? 'whiteboard' : 'water_cooler', v % 2 ? W * 0.6 : W - 0.4, v % 2 ? -D : -D + 0.3, 0, v % 2 ? 0.95 : 0); if (v > 3) put('printer_stand', W - 0.5, -D + 0.45); put('plant_tall', W - 0.4, -0.5, 1);
      break;
    }
    case 'meeting': put('meeting_table', W / 2, -D * 0.5, 0); for (const s of [-1, 1]) for (const k of [-0.8, 0, 0.8]) put('office_chair', W / 2 + k + j(0.08), -D * 0.5 + s * 0.95, s > 0 ? PI + j(0.4) : j(0.4)); put('whiteboard', W / 2, -D, 0, 0.95); put('plant_tall', 0.5, -D + 0.5); put('tv_unit', W - 0.35, -D * 0.5, -H); break;
    case 'waiting': put('sofa_lobby', W / 2, -D + 0.55); put('coffee_table', W / 2, -D + 1.7); put('armchair', 0.6, -D + 1.9, H); put('armchair', W - 0.6, -D + 1.9, -H); put('plant_tall', 0.5, -0.6); put('floor_lamp', W - 0.4, -D + 0.5); put('rug', W / 2, -D + 1.7); put('bookcase_home', W - 1.4, -D); break;
    case 'living_a': put('sofa_home', W / 2 - 0.3, -D + 0.6); put('coffee_table', W / 2 - 0.3, -D + 1.8); put('rug', W / 2 - 0.3, -D + 1.8); put('floor_lamp', W / 2 + 1.1, -D + 0.45); put('bookcase_home', W - 0.6, -D); put('armchair', 0.7, -D + 1.9, H * 0.9); put('plant_tall', W - 0.4, -0.6); break;
    case 'living_b': put('tv_unit', W / 2, -D + 0.25); put('sofa_home', W / 2, -1.3, PI); put('coffee_table', W / 2, -2.4); put('rug', W / 2, -2.4); put('bookcase_home', 0.5, -D); put('floor_lamp', W - 0.4, -1.2); put('plant_tall', W - 0.4, -D + 0.45); break;
    case 'living_c': put('sofa_home', 0.55, -D * 0.55, H); put('rug', 1.9, -D * 0.55, H); put('coffee_table', 1.75, -D * 0.55, H); put('tv_unit', W - 0.3, -D * 0.55, -H); put('floor_lamp', 0.4, -D + 0.4); put('bookcase_home', W / 2, -D); put('plant_small', W / 2 + 1, -D + 0.4); put('plant_tall', 0.45, -0.5); break;
    case 'bedroom_a': put('bed_double', W / 2, -D + 1.08); put('nightstand', W / 2 - 1.15, -D + 0.25); put('nightstand', W / 2 + 1.15, -D + 0.25); put('wardrobe', 0.35, -1.3, H); put('rug', W / 2, -1.2); put('plant_tall', W - 0.4, -0.5); break;
    case 'bedroom_b': put('bed_double', 1.1, -D * 0.55, H); put('nightstand', 0.3, -D * 0.55 - 1.1, H); put('wardrobe', W - 0.35, -D + 1.2, -H); put('bookcase_home', W / 2, -D); put('floor_lamp', W / 2 + 0.8, -D + 0.4); put('rug', 2.6, -D * 0.5, H); break;
    case 'kitchen_a': put('kitchen_unit', W / 2 - 0.45, -D); put('fridge_home', W / 2 + 1.15, -D + 0.36); put('dining_table', W / 2, -1.6); for (const s of [-1, 1]) { put('dining_chair', W / 2 - 0.4, -1.6 + s * 0.6, s > 0 ? PI : 0); put('dining_chair', W / 2 + 0.4, -1.6 + s * 0.6, s > 0 ? PI + 0.1 : 0.1); } put('plant_small', W - 0.4, -0.5); break;
    case 'dining_a': put('dining_table', W / 2, -D * 0.5); for (const s of [-1, 1]) for (const k of [-0.42, 0.42]) put('dining_chair', W / 2 + k, -D * 0.5 + s * 0.62, s > 0 ? PI + j(0.2) : j(0.2)); put('rug', W / 2, -D * 0.5); put('bookcase_home', 0.7, -D); put('floor_lamp', W - 0.4, -D + 0.4); put('plant_tall', 0.4, -0.5); break;
    case 'study': put('desk_office', W / 2, -D + 0.45); put('office_chair', W / 2, -D + 1.25, PI + 0.3); put('bookcase_home', 0.55, -D); put('bookcase_home', W - 0.55, -D); put('armchair', 0.7, -1.3, H * 0.7); put('floor_lamp', 0.35, -2.1); put('rug', W / 2, -1.9); put('plant_tall', W - 0.4, -0.5); break;
  }
  return out;
}

// How much of the free floor can be walked from the door, and how deep into the room the walk gets. boxes: [x0, x1, z0, z1] of what stands on the floor.
export function walkable(boxes, W, D, door, skip = -1) {
  const nx = Math.max(4, Math.round(W * 10)), nz = Math.max(4, Math.round(D * 10)), G = new Uint8Array(nx * nz), R = 0.3;
  for (let k = 0; k < boxes.length; k++) { if (k === skip) continue; const b = boxes[k]; for (let q = Math.max(0, Math.floor((-b[3] - R) * 10)), q1 = Math.min(nz, Math.ceil((-b[2] + R) * 10)); q < q1; q++) G.fill(1, q * nx + Math.max(0, Math.floor((b[0] - R) * 10)), q * nx + Math.max(0, Math.min(nx, Math.ceil((b[1] + R) * 10)))); }
  for (let q = 0; q < nz; q++) { G.fill(1, q * nx, q * nx + 3); G.fill(1, q * nx + nx - 3, q * nx + nx); } G.fill(1, (nz - 3) * nx);
  let free = 0; for (let i = 0; i < G.length; i++) if (!G[i]) free++; const s = Math.min(nx - 4, Math.max(3, Math.round((door[0] + door[1]) * 5))) + 2 * nx; if (G[s]) return { share: 0, deep: 0 };
  const st = [s]; G[s] = 2; let n = 0, deep = 0; while (st.length) { const c = st.pop(), i = c % nx, q = (c - i) / nx; n++; if (q > deep) deep = q; if (i + 1 < nx && !G[c + 1]) { G[c + 1] = 2; st.push(c + 1); } if (i > 0 && !G[c - 1]) { G[c - 1] = 2; st.push(c - 1); } if (q + 1 < nz && !G[c + nx]) { G[c + nx] = 2; st.push(c + nx); } if (q > 0 && !G[c - nx]) { G[c - nx] = 2; st.push(c - nx); } }
  return { share: n / Math.max(1, free), deep: (deep + 4) / nz };
}
const KEYP = /checkout|counter|till_lane|popcorn|food_stall|bakery_case|hotel_desk|reception_desk/, SOFT = /chair|stool|rug|plant_small|booth|ladder|coffee_table/;
// Makes a layout safe for the room it is in. size(id) gives [x0, x1, z0, z1, hangs on the wall] of a piece (the model list knows).
// Pieces are pushed back inside the walls or left out if they do not fit; no two stand in each other; nothing stands in the way in
// (door: [x0, x1] of the door along the front) and the floor can be walked from the door to the back, or pieces go until it can;
// what stood on a piece that was left out goes too. Then a few small things are stood in free places.
export function fit(items, W, D, door, size, rng = Math.random, kind = '', extra = 0) {
  const boxOf = o => { const s = size(o.id); if (!s) return null; const c = Math.cos(o.yaw), n = Math.sin(o.yaw); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const lx of [s[0], s[1]]) for (const lz of [s[2], s[3]]) { const x = o.x + lx * c + lz * n, z = o.z + lz * c - lx * n; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, x1, z0, z1]; };
  const inDoor = b => door && b[1] > door[0] - 0.3 && b[0] < door[1] + 0.3 && b[3] > -2.35, hits = (b, q, m) => b[1] > q[0] + m && b[0] < q[1] - m && b[3] > q[2] + m && b[2] < q[3] - m;
  let out = [], boxes = [], who = []; const top = [], flat = [];
  for (const o of items) if (o.big) out.push(o);          /* the cinema's screen hangs where it was put */
  for (const o of [...items.filter(o => !o.big && KEYP.test(o.id)), ...items.filter(o => !o.big && !KEYP.test(o.id))]) {
    const b = boxOf(o); if (!b) continue; const s = size(o.id);
    if (o.y > 0.5) { if (s[4]) { if (b[0] > 0 && b[1] < W) out.push(o); } else top.push(o); continue; }
    const dx = b[0] < 0.012 ? 0.012 - b[0] : b[1] > W - 0.012 ? W - 0.012 - b[1] : 0, dz = b[2] < -D + 0.004 ? -D + 0.004 - b[2] : b[3] > -0.09 ? -0.09 - b[3] : 0;
    if (b[1] - b[0] > W - 0.03 || b[3] - b[2] > D - 0.1 || Math.abs(dx) > 0.5 || Math.abs(dz) > 0.5) continue;
    if (dx || dz) { o.x += dx; o.z += dz; b[0] += dx; b[1] += dx; b[2] += dz; b[3] += dz; }
    if (o.id === 'rug') { flat.push(o); continue; } if (inDoor(b)) continue;
    const soft = SOFT.test(o.id); let bad = false; for (let k = 0; k < boxes.length && !bad; k++) bad = hits(b, boxes[k], soft || SOFT.test(who[k].id) ? 0.22 : 0.03); if (bad) continue;
    out.push(o); boxes.push(b); who.push(o);
  }
  /* can the floor be walked from the door? if not, take out what is most in the way. Behind a counter is the clerk's side: what the counters alone cut off does not count */
  const w0 = door ? walkable(boxes.filter((b, k) => KEYP.test(who[k].id)), W, D, door) : null, needS = w0 ? Math.min(0.86, w0.share - 0.03) : 0, needD = w0 ? Math.min(0.72, w0.deep - 0.03) : 0;
  const huge = W * D > 240; if (door) for (let pass = 0; pass < (huge ? 10 : 40); pass++) {
    const w = walkable(boxes, W, D, door); if (w.share > needS && w.deep > needD) break; let best = -1, bs = w.share + w.deep * 0.5;
    if (!huge) for (let k = 0; k < boxes.length; k++) { if (KEYP.test(who[k].id)) continue; const t = walkable(boxes, W, D, door, k), sc = t.share + t.deep * 0.5; if (sc > bs + 0.004) { bs = sc; best = k; } }
    if (best < 0) { let bd = 1e9; const cx = (door[0] + door[1]) / 2; for (let k = 0; k < boxes.length; k++) { if (KEYP.test(who[k].id)) continue; const b = boxes[k], d = Math.hypot(Math.max(b[0] - cx, 0, cx - b[1]), b[3]); if (d < bd) { bd = d; best = k; } } }
    if (best < 0) break; const gone = who[best]; out = out.filter(o => o !== gone); boxes.splice(best, 1); who.splice(best, 1);
  }
  for (const o of top) if (boxes.some(b => o.x > b[0] && o.x < b[1] && o.z > b[2] && o.z < b[3])) out.push(o); for (const o of flat) out.push(o);
  const L = CLUTTER[kind] || CLUTTER[kind.replace(/_b$/, '')]; if (L && extra > 0) {
    const free = b => b[0] > 0.02 && b[1] < W - 0.02 && b[2] > -D + 0.02 && b[3] < -0.3 && !inDoor(b) && !boxes.some(q => hits(b, q, -0.12));
    for (let k = 0, tries = 0; k < extra && tries < 30; tries++) {
      const id = L[Math.floor(rng() * L.length)], s = size(id); if (!s) continue; const r = Math.max(s[1], -s[0], s[3], -s[2]) + 0.06, w = Math.floor(rng() * 3), t = rng();
      const o = w === 0 ? { id, x: r, y: 0, z: -1.7 - t * (D - 1.7 - r), yaw: H } : w === 1 ? { id, x: W - r, y: 0, z: -1.7 - t * (D - 1.7 - r), yaw: -H } : { id, x: r + t * (W - 2 * r), y: 0, z: -D + r, yaw: 0 };
      if (/plant|lamp|punch|cooler/.test(id)) o.yaw = rng() * 6.283; const b = boxOf(o); if (!free(b)) continue;
      if (door) { boxes.push(b); const q = walkable(boxes, W, D, door); if (q.share < needS || q.deep < needD) { boxes.pop(); continue; } boxes.pop(); }
      out.push(o); boxes.push(b); who.push(o); k++;
    }
  }
  return out;
}
// pieces that hang on a wall or lean on one: they may not be taken for free-standing
export const onWall = id => /^(tool_wall|produce_wall|vault_door|barber_station|gym_lockers|bread_rack|oven_wall|pharm_shelf|pharm_cabinet|record_wall|key_wall|book_ladder)$/.test(id);
// the same room seen in a mirror
export const mirror = (items, W) => { for (const o of items) { o.x = W - o.x; o.yaw = -o.yaw; } return items; };

// Ceiling lights: positions in the room, and how they look.
export function lamps(kind, W, D, ceilH, th = 0) {
  const L = lookOf(kind, th), wide = L.ceil === 'panel' || L.ceil === 'strip', hang = L.ceil === 'dark' || L.ceil === 'globe', out = [], nx = Math.max(1, Math.round(W / (wide ? 2.6 : 2.2))), nz = Math.max(1, Math.round(D / (wide ? 2.7 : 2.4)));
  const shape = L.ceil === 'panel' ? [1.2, 0.6] : L.ceil === 'strip' ? [1.5, 0.16] : L.ceil === 'coffer' ? [0.9, 0.9] : L.ceil === 'plain' ? [0.36, 0.36] : L.ceil === 'globe' ? [0.24, 0.24] : [0.17, 0.17];
  if (L.ceil === 'plain') return [{ x: W / 2, z: -D / 2, y: ceilH, w: shape[0], d: shape[1] }];
  for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) out.push({ x: (a + 0.5) * W / nx, z: -(c + 0.5) * D / nz, y: hang ? ceilH - (L.ceil === 'globe' ? 0.62 : 0.75) : ceilH, w: shape[0], d: shape[1], hang });
  return out;
}
// Size each kind is rendered at for the far picture.
export const bakeSize = k => /^(living|bedroom|kitchen|dining|study)/.test(k) ? [5.4, 4.6, 2.75] : /^(office|meeting|waiting)/.test(k) ? [6.2, 6.2, 3.2] : /^(lobby|hotel)/.test(k) ? [9, 8, 4.4] : [8.4, 8, 3.7];
