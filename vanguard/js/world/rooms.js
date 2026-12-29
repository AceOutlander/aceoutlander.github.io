// What stands where in every kind of room: shops, offices, homes. Plain data and arithmetic, no graphics, because two
// things read it: the game, which furnishes real rooms with it, and the build script that renders the same rooms into
// the pictures seen through far-away windows (tools/vanguard/rooms/).
//
// Room space: x runs 0..W from left to right as seen from the street, z runs 0 at the glass to -D at the back wall.
// yaw 0 faces the street, PI/2 faces right (+x), -PI/2 faces left.
const H = Math.PI / 2, PI = Math.PI;

export const CELLS = ['market', 'cafe', 'clothes', 'tech', 'bank', 'diner', 'books', 'florist', 'barber', 'laundry', 'shoes', 'lobby', 'bakery', 'market_b', 'clothes_b', 'lobby_b',
  'office_a', 'office_b', 'office_c', 'office_d', 'meeting', 'office_e', 'waiting', 'office_f', 'living_a', 'living_b', 'bedroom_a', 'bedroom_b', 'kitchen_a', 'dining_a', 'living_c', 'study'];
export const CELL_COLS = 8, CELL_ROWS = 4;
const FARAS = { casino: 'bank', club: 'clothes_b' };          /* rooms without a picture of their own */
export const cellOf = k => Math.max(0, CELLS.indexOf(FARAS[k] || k));

// floor: wood | tile | check | carpet | stone | concrete. Colours are linear albedo.
const LOOK = {
  market: { floor: 'tile', fc: [0.5, 0.5, 0.47], wall: [0.66, 0.66, 0.62], back: [0.2, 0.42, 0.3], ceil: 'panel', lamp: [1, 0.97, 0.9], k: 1.15 },
  cafe: { floor: 'wood', fc: [0.24, 0.13, 0.065], wall: [0.58, 0.52, 0.43], back: [0.1, 0.17, 0.15], ceil: 'dark', lamp: [1, 0.78, 0.52], k: 0.85 },
  clothes: { floor: 'wood', fc: [0.42, 0.3, 0.19], wall: [0.72, 0.7, 0.66], back: [0.6, 0.55, 0.5], ceil: 'spots', lamp: [1, 0.92, 0.8], k: 1.1 },
  tech: { floor: 'stone', fc: [0.46, 0.46, 0.45], wall: [0.74, 0.75, 0.76], back: [0.13, 0.15, 0.18], ceil: 'panel', lamp: [0.95, 0.98, 1], k: 1.3 },
  bank: { floor: 'stone', fc: [0.4, 0.37, 0.32], wall: [0.6, 0.55, 0.47], back: [0.24, 0.13, 0.075], ceil: 'coffer', lamp: [1, 0.88, 0.7], k: 1.0 },
  diner: { floor: 'check', fc: [0.62, 0.62, 0.6], wall: [0.55, 0.66, 0.63], back: [0.5, 0.075, 0.06], ceil: 'panel', lamp: [1, 0.86, 0.68], k: 1.05 },
  books: { floor: 'wood', fc: [0.25, 0.14, 0.07], wall: [0.5, 0.45, 0.36], back: [0.36, 0.3, 0.22], ceil: 'dark', lamp: [1, 0.8, 0.56], k: 0.9 },
  florist: { floor: 'concrete', fc: [0.4, 0.39, 0.37], wall: [0.66, 0.68, 0.62], back: [0.24, 0.34, 0.26], ceil: 'spots', lamp: [1, 0.93, 0.82], k: 1.05 },
  barber: { floor: 'check', fc: [0.55, 0.55, 0.53], wall: [0.62, 0.6, 0.55], back: [0.12, 0.18, 0.26], ceil: 'panel', lamp: [1, 0.92, 0.8], k: 1.0 },
  laundry: { floor: 'tile', fc: [0.44, 0.47, 0.48], wall: [0.6, 0.67, 0.68], back: [0.7, 0.52, 0.16], ceil: 'panel', lamp: [0.92, 0.98, 1], k: 1.15 },
  shoes: { floor: 'concrete', fc: [0.36, 0.35, 0.34], wall: [0.7, 0.69, 0.66], back: [0.1, 0.1, 0.11], ceil: 'spots', lamp: [1, 0.94, 0.84], k: 1.1 },
  bakery: { floor: 'tile', fc: [0.52, 0.44, 0.34], wall: [0.7, 0.62, 0.5], back: [0.55, 0.36, 0.2], ceil: 'dark', lamp: [1, 0.82, 0.58], k: 1.0 },
  lobby: { floor: 'stone', fc: [0.44, 0.42, 0.39], wall: [0.62, 0.6, 0.56], back: [0.28, 0.17, 0.1], ceil: 'coffer', lamp: [1, 0.9, 0.76], k: 1.0 },
  office: { floor: 'carpet', fc: [0.12, 0.13, 0.15], wall: [0.7, 0.7, 0.68], back: [0.62, 0.62, 0.6], ceil: 'panel', lamp: [1, 0.97, 0.92], k: 0.95 },
  home: { floor: 'wood', fc: [0.32, 0.2, 0.11], wall: [0.7, 0.66, 0.58], back: [0.62, 0.58, 0.52], ceil: 'plain', lamp: [1, 0.76, 0.5], k: 0.6 },
};
LOOK.casino = { floor: 'carpet', fc: [0.3, 0.035, 0.03], wall: [0.3, 0.2, 0.11], back: [0.04, 0.16, 0.09], ceil: 'coffer', lamp: [1, 0.8, 0.48], k: 0.9 }; LOOK.club = { floor: 'stone', fc: [0.03, 0.028, 0.034], wall: [0.14, 0.02, 0.025], back: [0.3, 0.015, 0.02], ceil: 'spots', lamp: [1, 0.2, 0.16], k: 1.0 };
LOOK.market_b = { ...LOOK.market, fc: [0.42, 0.42, 0.41], back: [0.55, 0.16, 0.08] }; LOOK.clothes_b = { ...LOOK.clothes, floor: 'concrete', fc: [0.4, 0.39, 0.38], wall: [0.62, 0.62, 0.62], back: [0.06, 0.06, 0.07] }; LOOK.lobby_b = { ...LOOK.lobby, fc: [0.2, 0.2, 0.21], wall: [0.66, 0.66, 0.66], back: [0.3, 0.33, 0.32] };
LOOK.office_a = LOOK.office; LOOK.office_b = { ...LOOK.office, back: [0.16, 0.25, 0.34] }; LOOK.office_c = { ...LOOK.office, floor: 'wood', fc: [0.36, 0.25, 0.15], back: [0.5, 0.34, 0.2] }; LOOK.office_d = { ...LOOK.office, fc: [0.2, 0.19, 0.17] };
LOOK.meeting = { ...LOOK.office, back: [0.28, 0.32, 0.24] }; LOOK.office_e = { ...LOOK.office, fc: [0.09, 0.13, 0.19], back: [0.6, 0.42, 0.12] }; LOOK.waiting = { ...LOOK.office, floor: 'wood', fc: [0.3, 0.2, 0.12], back: [0.42, 0.46, 0.4] }; LOOK.office_f = { ...LOOK.office, back: [0.56, 0.54, 0.5], fc: [0.16, 0.12, 0.1] };
LOOK.living_a = LOOK.home; LOOK.living_b = { ...LOOK.home, wall: [0.5, 0.55, 0.55], back: [0.15, 0.24, 0.26] }; LOOK.living_c = { ...LOOK.home, back: [0.5, 0.25, 0.16] }; LOOK.bedroom_a = { ...LOOK.home, floor: 'carpet', fc: [0.45, 0.4, 0.34], back: [0.4, 0.44, 0.5] }; LOOK.bedroom_b = { ...LOOK.home, back: [0.5, 0.42, 0.44] };
LOOK.kitchen_a = { ...LOOK.home, floor: 'tile', fc: [0.5, 0.47, 0.42], k: 0.85 }; LOOK.dining_a = { ...LOOK.home, back: [0.24, 0.3, 0.2] }; LOOK.study = { ...LOOK.home, back: [0.28, 0.2, 0.13] };
export const lookOf = k => LOOK[k] || LOOK.office;

// Every layout is written for a size and stretches to the room it gets. Returns [{ id, x, y, z, yaw }].
export function layout(kind, W, D, rng = Math.random) {
  const out = [], put = (id, x, z, yaw = 0, y = 0) => out.push({ id, x, y, z, yaw }), j = k => (rng() - 0.5) * 2 * k, pick = a => a[Math.floor(rng() * a.length)];
  const back = (id, x, w = 0) => { if (x - w / 2 >= 0.02 && x + w / 2 <= W - 0.02) put(id, x, -D); }, left = (id, z) => put(id, 0, z, H), right = (id, z) => put(id, W, z, -H);
  const along = (n0, step, fn) => { const n = Math.max(0, n0); for (let k = 0; k < n; k++) fn(k, k * step); };
  const table = (x, z, n = 2, chair = 'cafe_chair', t = 'cafe_table', r = 0.62) => { put(t, x, z, j(0.4)); const a0 = j(1.6); for (let k = 0; k < n; k++) { const a = a0 + k * 2 * PI / n + j(0.2); put(chair, x + Math.sin(a) * r, z + Math.cos(a) * r, a + PI + j(0.25)); } };
  switch (kind) {
    case 'market': case 'market_b': {
      const fr = Math.floor((W - 0.6) / 1.27); along(fr, 1.27, (k, s) => put('fridge_wall', 0.3 + 0.63 + s, -D + 0.38));
      const z0 = -2.6, rows = Math.max(1, Math.floor((D - 4.6) / 2.05)), n = Math.max(2, Math.floor((W - 4.2) / 1.22)), x0 = 1.55;
      for (let r = 0; r < rows; r++) along(n, 1.22, (k, s) => { const z = z0 - r * 2.05; put(pick(['gondola_a', 'gondola_a', 'gondola_b']), x0 + 0.6 + s, z + 0.23); put(pick(['gondola_b', 'gondola_a']), x0 + 0.6 + s, z - 0.23, PI); });
      put('checkout', W - 1.35, -1.75, -H); if (W > 8) put('magazine_rack', 0.75, -0.75, H * 0.4); along(Math.floor((D - 4.4) / 1.25), 1.25, (k, s) => right('gondola_c', -3.6 - s)); if (W > 9) put('freezer_chest', 0.55, -3.3, H);
      break;
    }
    case 'cafe': case 'bakery': {
      const n = Math.max(1, Math.min(2, Math.floor((W - 2.4) / 2.4))), x0 = W - 0.5 - n * 2.4, z = -D + 1.95;
      along(n, 2.4, (k, s) => put('cafe_counter', x0 + 1.2 + s, z)); if (x0 > 1.2) put('espresso_machine', x0 + 0.62, z + 0.02, PI, 1.1);
      for (let x = W - 1.3; x > 1; x -= 1.95) back('cafe_shelf', x, 1.8); put('menu_board', Math.min(W - 1.2, x0 + 1.3), -D, 0, 2.25); if (x0 > 2.9) put('menu_board', x0 - 0.45, -D, 0, 2.25);
      table(1.15, -1.25, 2); if (W > 6.4) table(W - 1.3, -1.3, 2); if (D > 6) { table(1.2, -3.15, 2 + (rng() < 0.5)); if (W > 7) table(W / 2 + 0.4 + j(0.3), -3.25, 2); if (D > 7.5) table(1.25, -5.0, 3); }
      put('plant_tall', W - 0.45, -2.6, j(2)); put('plant_small', 0.35, -D + 0.5, j(2)); if (W > 9) table(W - 2.9, -3.1, 2);
      break;
    }
    case 'clothes': case 'clothes_b': {
      put('mannequin_f', 0.9, -0.75, j(0.4)); put('mannequin_m', 1.75, -0.95, j(0.4)); if (W > 7) { put('mannequin_f', W - 1.0, -0.8, j(0.5)); }
      put('clothes_table', W / 2 + 0.2, -D * 0.42, j(0.06)); along(Math.floor((D - 2.6) / 1.8), 1.8, (k, s) => { put('clothes_rack_a', 0.45, -2.4 - s, H); put('clothes_rack_a', W - 0.45, -2.4 - s, -H); });
      put('clothes_rack_b', W * 0.3 + 0.2, -D * 0.68, j(1)); if (W > 7.5) put('clothes_rack_b', W * 0.72, -D * 0.66, j(1)); put('checkout', W * 0.62, -D + 1.35, 0); back('shoe_shelf', 1.1, 1.6); if (W > 6) back('shoe_shelf', 2.8, 1.6); put('fitting_mirror', W - 0.6, -D + 0.45, -0.5); if (W > 9) put('clothes_table', W * 0.28, -2.7, 0.04);
      break;
    }
    case 'tech': {
      const n = Math.max(1, Math.floor((W - 1.6) / 2.9)); along(n, 2.9, (k, s) => { const x = W / 2 + (k - (n - 1) / 2) * 2.9; put('tech_table', x, -2.0); if (D > 5.6) put('tech_table', x, -4.1); if (D > 8.4) put('tech_table', x, -6.0); });
      put('tv_wall', W / 2, -D, 0, 0.75); along(Math.floor((D - 1.6) / 1.68), 1.68, (k, s) => { left('tech_shelf', -1.5 - s); if (k !== 1) right('tech_shelf', -1.5 - s); }); put('plant_tall', W - 0.5, -0.6, 1);
      break;
    }
    case 'bank': {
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
      const n = Math.max(1, Math.floor((D - 1.7) / 1.95)); along(n, 1.95, (k) => { const z = -0.95 - k * 1.95; put('diner_booth', 0.72, z + 0.62, PI); put('diner_table', 0.75, z - 0.12); put('diner_booth', 0.72, z - 0.86, 0); });
      const m = Math.max(1, Math.floor((W - 3.4) / 2)), x0 = W - 0.4 - m * 2; along(m, 2, (k, s) => { const x = x0 + 1 + s; put('diner_counter', x, -D + 1.9); for (const q of [-0.62, 0.02, 0.66]) put('diner_stool', x + q, -D + 2.72, j(1)); }); put('pie_case', x0 + 0.8, -D + 1.9, 0, 1.05); put('menu_board', x0 + 1.4, -D, 0, 2.2); if (m > 1) put('cafe_shelf', x0 + 3.2, -D);
      put('jukebox', W - 0.5, -1.5, -H); if (W > 7.6) { put('diner_table', W - 2.3, -2.6, H); put('cafe_chair', W - 1.55, -2.45, -H); put('cafe_chair', W - 3.05, -2.75, H); }
      break;
    }
    case 'books': {
      along(Math.floor((W - 0.3) / 1.22), 1.22, (k, s) => back('book_shelf_shop', 0.8 + s, 1.2)); along(Math.floor((D - 1.6) / 1.22), 1.22, (k, s) => { left('book_shelf_shop', -1.5 - s); if (k > 0) right('book_shelf_shop', -1.5 - s); });
      put('clothes_table', W * 0.44, -1.7, 0); put('magazine_rack', W - 1.2, -0.7, -0.3); put('checkout', W - 1.5, -2.6, -H); put('armchair', W * 0.42, -D + 1.5, 0.4); put('floor_lamp', W * 0.42 + 0.85, -D + 0.9); put('rug', W * 0.45, -D + 2.0); put('plant_small', 0.6, -0.5);
      break;
    }
    case 'florist': {
      put('flower_stand', 1.2, -0.8); put('flower_stand', W - 1.3, -0.85, 0.05); put('flower_stand', 0.65, -3.2, H); put('checkout', W * 0.6, -D + 1.5); put('flower_stand', W - 0.65, -3.4, -H); for (let k = 0; k < 5; k++) put('plant_tall', 0.6 + k * (W - 1.2) / 4, -D + 0.45, k); put('plant_small', W * 0.45, -2.2); put('plant_small', W * 0.5, -2.7); put('clothes_table', W * 0.46, -3.0);
      for (const [a, b] of [[-0.45, 0.1], [0, -0.1], [0.45, 0.12]]) put('plant_small', W * 0.46 + a, -3.0 + b, a * 9, 0.8);
      break;
    }
    case 'barber': {
      const n = Math.max(2, Math.floor((D - 1.8) / 1.7)); along(n, 1.7, (k, s) => { put('barber_chair', 1.35, -1.7 - s, H * 0.85 + j(0.2)); put('fitting_mirror', 0.2, -1.7 - s, H); }); put('sofa_lobby', W - 0.6, -2.2, -H); put('coffee_table', W - 1.7, -2.2, H); put('checkout', W - 1.5, -D + 1.6); back('tech_shelf', W - 2.6, 1.6); put('plant_tall', W - 0.5, -0.6);
      break;
    }
    case 'laundry': {
      along(Math.floor((W - 0.4) / 0.68), 0.68, (k, s) => put('washer', 0.55 + s, -D + 0.38)); along(Math.floor((D - 1.6) / 0.68), 0.68, (k, s) => put('washer', 0.38, -1.4 - s, H)); put('clothes_table', W * 0.58, -D * 0.5); put('bench_none', 0, 0); out.pop(); along(3, 0.62, (k, s) => put('dining_chair', W - 0.4, -1.5 - s, -H)); put('vending', 0, 0); out.pop(); put('fridge_wall', W - 0.5, -D + 1.9, -H);
      break;
    }
    case 'shoes': {
      along(Math.floor((W - 0.3) / 1.65), 1.65, (k, s) => back('shoe_shelf', 1.0 + s, 1.6)); along(Math.floor((D - 1.6) / 1.65), 1.65, (k, s) => { left('shoe_shelf', -1.6 - s); right('shoe_shelf', -1.6 - s); }); put('sofa_lobby', W / 2, -D * 0.5, 0); put('rug', W / 2, -D * 0.5 + 1); put('clothes_table', W * 0.36, -1.3); put('checkout', W * 0.66, -D + 1.7); put('mannequin_m', W - 0.8, -0.7, -0.3);
      break;
    }
    case 'lobby': case 'lobby_b': {
      put('reception_desk', W / 2, -D + 1.9); put('sofa_lobby', 1.35, -2.0, H * 0.96); put('armchair', 3.0, -1.4, -H * 1.1); put('armchair', 3.0, -2.6, -H * 0.9); put('coffee_table', 2.15, -2.0, H); put('plant_tall', 0.5, -0.6); put('plant_tall', W - 0.5, -0.6, 2); put('plant_tall', W - 0.5, -D + 0.6, 1); put('plant_tall', 0.5, -D + 0.6, 3); put('rug', 2.1, -2, H); if (W > 8) { put('sofa_lobby', W - 1.2, -2.2, -H); put('coffee_table', W - 2.3, -2.2, H); }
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

// Ceiling lights: positions in the room, and how they look.
export function lamps(kind, W, D, ceilH) {
  const L = lookOf(kind), out = [], nx = Math.max(1, Math.round(W / (L.ceil === 'panel' ? 2.6 : 2.2))), nz = Math.max(1, Math.round(D / (L.ceil === 'panel' ? 2.7 : 2.4)));
  const shape = L.ceil === 'panel' ? [1.2, 0.6] : L.ceil === 'coffer' ? [0.9, 0.9] : L.ceil === 'plain' ? [0.36, 0.36] : [0.17, 0.17];
  if (L.ceil === 'plain') return [{ x: W / 2, z: -D / 2, y: ceilH, w: shape[0], d: shape[1] }];
  for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) out.push({ x: (a + 0.5) * W / nx, z: -(c + 0.5) * D / nz, y: L.ceil === 'dark' ? ceilH - 0.75 : ceilH, w: shape[0], d: shape[1], hang: L.ceil === 'dark' });
  return out;
}
// Size each kind is rendered at for the far picture.
export const bakeSize = k => /^(living|bedroom|kitchen|dining|study)/.test(k) ? [5.4, 4.6, 2.75] : /^(office|meeting|waiting)/.test(k) ? [6.2, 6.2, 3.2] : /^lobby/.test(k) ? [9, 8, 4.4] : [8.4, 8, 3.7];
