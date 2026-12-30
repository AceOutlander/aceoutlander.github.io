// The big stores: what each kind looks like inside, how it is laid out at any size, who works there and how many people shop in it.
// Same rules as rooms.js (which reads this): room space, x 0..W from the left as seen from the street, z 0 at the glass to -D at the back.
const H = Math.PI / 2, PI = Math.PI, fl = Math.floor, mx = Math.max, mn = Math.min;

// far: the picture of an ordinary shop that stands in for it seen from afar. min: the smallest room it fits. staff: [piece they stand at, how far behind it]. crowd: square metres per shopper
export const BIG = {
  super: { far: 'market', min: [22, 15], staff: [['till_lane', -0.62], ['deli_counter', -0.85]], crowd: 34, look: { floor: 'tile', fc: [0.6, 0.6, 0.57], wall: [0.72, 0.73, 0.7], back: [0.14, 0.4, 0.22], ceil: 'strip', lamp: [0.98, 1, 0.98], k: 1.35 },
    sty: [{}, { fc: [0.5, 0.5, 0.5], back: [0.6, 0.1, 0.07], lamp: [1, 0.96, 0.88] }, { floor: 'terrazzo', fc: [0.54, 0.52, 0.48], back: [0.1, 0.22, 0.5], ceil: 'panel' }, { floor: 'concrete', fc: [0.4, 0.4, 0.39], wall: [0.66, 0.6, 0.5], back: [0.16, 0.12, 0.09], ceil: 'dark', lamp: [1, 0.88, 0.7], bk: 8 }] },
  depart: { far: 'clothes', min: [18, 14], staff: [['perfume_counter', -0.75], ['checkout', -0.7]], crowd: 42, look: { floor: 'stone', fc: [0.58, 0.55, 0.5], wall: [0.74, 0.71, 0.65], back: [0.46, 0.36, 0.26], ceil: 'coffer', lamp: [1, 0.93, 0.82], k: 1.15 },
    sty: [{}, { floor: 'herring', fc: [0.42, 0.29, 0.17], back: [0.1, 0.17, 0.15], lamp: [1, 0.9, 0.74] }, { floor: 'check', fc: [0.62, 0.61, 0.58], back: [0.3, 0.06, 0.08] }] },
  electro: { far: 'tech', min: [15, 12], staff: [['checkout', -0.7], ['tech_table', -0.85]], crowd: 40, look: { floor: 'tile', fc: [0.42, 0.43, 0.45], wall: [0.62, 0.64, 0.68], back: [0.04, 0.09, 0.18], ceil: 'strip', lamp: [0.92, 0.97, 1], k: 1.3 }, sty: [{}, { floor: 'carpet', fc: [0.1, 0.1, 0.12], wall: [0.7, 0.7, 0.7], back: [0.55, 0.2, 0.03] }] },
  furni: { far: 'clothes_b', min: [16, 12], staff: [['reception_desk', -0.8]], crowd: 60, look: { floor: 'wood', fc: [0.44, 0.33, 0.21], wall: [0.74, 0.72, 0.68], back: [0.5, 0.46, 0.4], ceil: 'spots', lamp: [1, 0.9, 0.76], k: 1.05 }, sty: [{}, { floor: 'concrete', fc: [0.42, 0.42, 0.41], back: [0.09, 0.16, 0.24] }] },
  hardware: { far: 'market_b', min: [18, 14], staff: [['till_lane', -0.62]], crowd: 60, look: { floor: 'concrete', fc: [0.36, 0.36, 0.35], wall: [0.6, 0.6, 0.58], back: [0.58, 0.2, 0.02], ceil: 'strip', lamp: [1, 0.98, 0.94], k: 1.25 }, sty: [{}, { back: [0.08, 0.2, 0.42] }] },
  bigbooks: { far: 'books', min: [14, 12], staff: [['checkout', -0.7]], crowd: 44, look: { floor: 'herring', fc: [0.34, 0.21, 0.11], wall: [0.5, 0.46, 0.38], back: [0.15, 0.23, 0.18], ceil: 'globe', lamp: [1, 0.84, 0.62], k: 1.0, bk: 8 }, sty: [{}, { floor: 'carpet', fc: [0.26, 0.08, 0.07], back: [0.3, 0.2, 0.12], ceil: 'coffer' }] },
  biggym: { far: 'gym', min: [15, 12], staff: [['reception_desk', -0.8]], crowd: 60, look: { floor: 'rubber', fc: [0.07, 0.075, 0.08], wall: [0.6, 0.61, 0.62], back: [0.52, 0.12, 0.03], ceil: 'strip', lamp: [0.95, 0.98, 1], k: 1.25 }, sty: [{}, { floor: 'wood', fc: [0.46, 0.34, 0.2], back: [0.05, 0.2, 0.36] }] },
  cinema: { far: 'arcade', min: [15, 14], staff: [['popcorn_stand', -0.75], ['prize_counter', -0.75]], crowd: 26, look: { floor: 'carpet', fc: [0.2, 0.025, 0.035], wall: [0.13, 0.03, 0.04], back: [0.02, 0.02, 0.025], ceil: 'dark', lamp: [1, 0.72, 0.46], k: 0.8 }, sty: [{}, { fc: [0.035, 0.05, 0.13], wall: [0.03, 0.045, 0.1] }] },
  bigpharm: { far: 'pharmacy', min: [14, 11], staff: [['pharm_counter', -0.75]], crowd: 46, look: { floor: 'tile', fc: [0.66, 0.67, 0.66], wall: [0.76, 0.77, 0.75], back: [0.3, 0.6, 0.46], ceil: 'panel', lamp: [0.96, 1, 0.98], k: 1.35 }, sty: [{}, { floor: 'terrazzo', fc: [0.56, 0.56, 0.54], back: [0.12, 0.34, 0.52] }] },
  dealer: { far: 'tech', min: [18, 12], staff: [['desk_office', 0.75]], crowd: 95, look: { floor: 'stone', fc: [0.62, 0.62, 0.61], wall: [0.76, 0.76, 0.75], back: [0.07, 0.08, 0.1], ceil: 'strip', lamp: [0.97, 0.99, 1], k: 1.4 }, sty: [{}, { floor: 'terrazzo', back: [0.3, 0.03, 0.03] }] },
  bigbank: { far: 'bank', min: [15, 12], staff: [['bank_counter', -0.85], ['desk_office', 0.75]], crowd: 55, look: { floor: 'stone', fc: [0.52, 0.48, 0.41], wall: [0.62, 0.57, 0.48], back: [0.2, 0.12, 0.07], ceil: 'coffer', lamp: [1, 0.9, 0.72], k: 1.05, bk: 8 }, sty: [{}, { floor: 'check', back: [0.08, 0.18, 0.14] }] },
  resto: { far: 'diner', min: [13, 11], staff: [['diner_counter', -0.75]], crowd: 18, look: { floor: 'wood', fc: [0.26, 0.15, 0.08], wall: [0.5, 0.42, 0.32], back: [0.1, 0.16, 0.13], ceil: 'dark', lamp: [1, 0.78, 0.5], k: 0.85, bk: 7 }, sty: [{}, { floor: 'check', wall: [0.62, 0.6, 0.54], back: [0.3, 0.07, 0.05], ceil: 'globe' }, { floor: 'terrazzo', wall: [0.5, 0.56, 0.6], back: [0.05, 0.16, 0.3], ceil: 'globe' }] },
  foodhall: { far: 'cafe', min: [18, 14], staff: [['food_stall', -0.35]], crowd: 13, look: { floor: 'terrazzo', fc: [0.5, 0.47, 0.42], wall: [0.56, 0.52, 0.44], back: [0.12, 0.13, 0.14], ceil: 'dark', lamp: [1, 0.86, 0.64], k: 1.05, bk: 7 }, sty: [{}, { floor: 'check', fc: [0.54, 0.54, 0.5], wall: [0.42, 0.5, 0.46], back: [0.3, 0.1, 0.05] }] },
  hospital: { far: 'pharmacy', min: [15, 17], staff: [['reception_desk', -0.8]], crowd: 1e9, look: { floor: 'tile', fc: [0.56, 0.6, 0.58], wall: [0.72, 0.76, 0.74], back: [0.16, 0.42, 0.42], ceil: 'panel', lamp: [0.95, 1, 0.98], k: 1.3 }, sty: [{}] },
};
export const isBig = k => !!BIG[k];

export const bigLayout = {
  super(W, D, r, o) {
    const { put, back, right } = o, prod = W > 26, tills = mx(2, fl((W - 7) / 2.45)), x0 = (W - (tills - 1) * 2.45) / 2; for (let k = 0; k < tills; k++) put('till_lane', x0 + k * 2.45, -5.1, H);
    put('trolley_row', 0.75, -1.7); put('trolley_row', 1.75, -1.7); put('trolley_row', W - 0.75, -1.7); put('magazine_rack', W - 2.4, -0.4, PI); put('plant_tall', W - 0.6, -3.6);
    /* the back wall: meat and cheese on the left, cold shelves on the right */
    const del = mn(3, mx(1, fl(W * 0.35 / 2.5))); for (let k = 0; k < del; k++) put('deli_counter', 1.7 + k * 2.42, -D + 2.0); for (let k = 0; k < fl(del * 2.42 / 1.7); k++) back('bread_rack', 1.3 + k * 1.7, 1.4);
    for (let x = 2.2 + del * 2.42 + 0.9; x < W - 0.75; x += 1.28) put('fridge_wall', x, -D + 0.42);
    let ax = 2.6; if (prod) { ax = 8.3; for (let z = -9.2; z > -D + 5.4; z -= 2.45) put('produce_wall', 0.01, z, H); for (let z = -9.6; z > -D + 5; z -= 2.9) { put('produce_island', 3.6, z, H); } put('flower_stand', 2.8, -6.9, H); } else for (let z = -8.6; z > -D + 5.2; z -= 2.45) put('produce_wall', 0.01, z, H);
    /* the aisles run from front to back, with a way across in the middle; the last one on the right is frozen food */
    const step = 2.75, cols = mx(1, fl((W - ax - 4.4) / step) + 1), z0 = -8.9, L = D - 8.9 - 3.9, n = fl(L / 1.22), mid = n > 10 ? fl(n / 2) : -1, A = [['gondola_a', 'gondola_b'], ['gondola_b', 'gondola_a'], ['gondola_a', 'gondola_a'], ['gondola_c', 'gondola_c'], ['gondola_b', 'pharm_gondola']];
    for (let c = 0; c < cols; c++) { const x = ax + c * step, T = A[c % A.length]; for (let k = 0; k < n; k++) { if (k === mid || k === mid + 1) continue; const z = z0 - k * 1.22; put(r() < 0.75 ? T[0] : T[1], x - 0.24, z, -H); put(r() < 0.75 ? T[1] : T[0], x + 0.24, z, H); } if (c % 2 === 0) put('pallet_stack', x, z0 + 1.35, r() * 0.2 - 0.1); }
    for (let z = -9.6; z > -D + 3.4; z -= 2.7) put('freezer_island', W - 1.15, z, H); for (let k = 0; k < 4; k++) put('trolley', 2 + r() * (W - 4), -7.3 - r() * 0.4, r() * 6.28); void right;
  },
  depart(W, D, r, o) {
    const { put, left, right, back } = o, cx = W / 2; for (const s of [-1, 1]) for (let k = 0; k < mx(1, fl((W / 2 - 3) / 3.2)); k++) for (let q = 0; q < 2; q++) put('perfume_counter', cx + s * (2.6 + k * 3.1), -3.6 - q * 2.1, q ? PI : 0);
    const z0 = -8.6, rows = mx(1, fl((D - 11) / 2.6)); for (let q = 0; q < rows; q++) for (let x = 2.2; x < W * 0.62; x += 2.35) put(r() < 0.55 ? 'clothes_rack_a' : r() < 0.5 ? 'clothes_rack_b' : 'clothes_table', x, z0 - q * 2.6, r() < 0.3 ? H : 0);
    for (let q = 0; q < rows + 1; q++) { put(q % 2 ? 'mannequin_f' : 'mannequin_m', W * 0.655, z0 + 0.9 - q * 2.6, r() - 0.5); } for (let z = -8.4; z > -D + 1.4; z -= 1.75) { right('shoe_shelf', z); } for (let z = -8.8; z > -D + 2.2; z -= 2.6) { put('clothes_table', W - 3.1, z, H); put('armchair', W - 4.9, z - 0.4, H); }
    for (let z = -3; z > -D + 1.4; z -= 2.8) { left('fitting_mirror', z); } for (let x = 1.6; x < W - 1.2; x += 2.4) back(x % 4.8 < 2.4 ? 'shoe_shelf' : 'tech_shelf', x, 1.6); put('checkout', W * 0.4, -D + 2.4); put('checkout', W * 0.4 + 2.2, -D + 2.4); put('plant_tall', 0.7, -1.4); put('plant_tall', W - 0.7, -1.4);
  },
  electro(W, D, r, o) {
    const { put, back, left, right } = o; for (let x = 1.9; x < W - 1.7; x += 3.35) back('tv_wall', x, 3.2); for (let z = -3.2; z > -D + 2.2; z -= 1.72) { left('tech_shelf', z); } for (let z = -3.4; z > -D + 2.4; z -= 1.0) right(z > -D * 0.55 ? 'fridge_home' : 'washer', z);
    for (let z = -3.9; z > -D + 3.2; z -= 2.7) for (let x = 3.4; x < W - 4.6; x += 3.2) put('tech_table', x, z, (x * 7 | 0) % 2 ? PI : 0); put('checkout', W - 3.6, -2.9, -H); put('arcade_cabinet', W - 2.4, -D + 1.6, -0.5); put('sofa_lobby', 3.4, -D + 2.6, PI); put('sofa_lobby', 6.4, -D + 2.6, PI);
  },
  furni(W, D, r, o) {
    const { put, back } = o, cw = 5.4, cd = 4.9, nx = fl((W - 0.6) / cw), nz = fl((D - 4.4) / cd), gx = (W - nx * cw) / 2; put('reception_desk', W * 0.5 + (W > 20 ? 4 : 3.2), -2.4); put('plant_tall', W - 0.8, -1.2);
    const S = [(x, z) => { put('rug', x, z, 0); put('sofa_home', x, z - 1.25); put('coffee_table', x, z - 0.05); put('armchair', x + 1.7, z - 0.1, -H); put('floor_lamp', x - 1.5, z - 1.3); put('tv_unit', x, z + 1.45, PI); }, (x, z) => { put('bed_double', x, z - 0.6); put('nightstand', x - 1.3, z - 1.5); put('nightstand', x + 1.3, z - 1.5); put('wardrobe', x + 2, z + 0.3, -H); },
      (x, z) => { put('dining_table', x, z); for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) put('dining_chair', x + q, z + s * 0.68, s > 0 ? PI : 0); put('bookcase_home', x - 1.9, z - 1.5); put('plant_tall', x + 1.7, z - 1.4); }, (x, z) => { put('kitchen_unit', x - 0.6, z - 1.6); put('fridge_home', x + 1.2, z - 1.55); put('dining_table', x, z + 0.4); put('bar_stool', x - 0.5, z + 1.2, PI); put('bar_stool', x + 0.5, z + 1.2, PI); },
      (x, z) => { put('desk_office', x, z - 0.8, PI); put('office_chair', x, z - 1.6); put('bookcase_home', x - 1.6, z - 1.8); put('bookcase_home', x - 0.65, z - 1.8); put('floor_lamp', x + 1.4, z - 1.3); }, (x, z) => { put('hotel_sofa', x, z - 1.2); put('hotel_sofa', x - 1.8, z + 0.3, H); put('coffee_table', x + 0.1, z + 0.2, H); put('hotel_lamp', x + 1.6, z - 1.3); }];
    for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) { const x = gx + (a + 0.5) * cw, z = -4.2 - (c + 0.5) * cd; S[(a * 2 + c * 3 + (o.v || 0)) % S.length](x, z); if (a) put('partition', x - cw / 2, z, H); } void back; void r;
  },
  hardware(W, D, r, o) {
    const { put, back, left, right } = o, n = W > 26 ? 3 : 2; for (let k = 0; k < n; k++) put('till_lane', W - 2.4 - k * 2.5, -4.6, H); put('trolley_row', 0.9, -1.8); for (let x = 1.4; x < W - 1.2; x += 2.45) back('tool_wall', x, 2.4); for (let z = -4.2; z > -D + 3; z -= 3.1) left('tool_wall', z);
    for (let z = -8.4; z > -D + 3.6; z -= 1.22) right('gondola_c', z); const third = W * 0.42; for (let z = -8.6; z > -D + 3.4; z -= 2.5) { put('timber_rack', 4.1, z); if (third > 9) put('timber_rack', 7.8, z); }
    for (let x = mx(6.8, third + 1.8), c = 0; x < W - 2.6; x += 3, c++) for (let z = -8.8; z > -D + 3.2; z -= c % 2 ? 2.1 : 1.22) if (c % 2) put('paint_rack', x, z, H); else { put('gondola_c', x - 0.24, z, -H); put('gondola_c', x + 0.24, z, H); }
    for (let k = 0; k < 4; k++) put('pallet_stack', 4 + k * (W - 11) / 3.5, -6.6, r() * 0.3); put('works_sign', 2.6, -2.2, 0.4);
  },
  bigbooks(W, D, r, o) {
    const { put, back, left, right } = o; for (let x = 0.7; x < W - 0.6; x += 1.22) back('book_shelf_shop', x, 1.2); for (let z = -2.6; z > -D + 0.9; z -= 1.22) { left('book_shelf_shop', z); if (z < -4.4) right('book_shelf_shop', z - 2); } put('checkout', W - 2.4, -4.4, -H);
    for (let k = 0; k < fl((W - 5) / 2.6); k++) put('book_table', 2.8 + k * 2.6, -3.4 - (k % 2) * 0.5, r() * 0.3); for (let z = -6.6; z > -D + 3.6; z -= 2.5) for (let x = 2.8; x < W * 0.66; x += 1.26) put('bookcase_double', x, z); for (let z = -6.8; z > -D + 2.6; z -= 2.9) { put('reading_table', W * 0.66 + 2.2, z, H); put('armchair', W * 0.66 + 3.7, z + 0.2, -H); put('armchair', W * 0.66 + 0.8, z - 0.2, H); }
    put('book_ladder', 3.4, -D + 0.5); put('plant_tall', 0.8, -1.3); put('floor_lamp', W - 2.2, -D + 1.4);
  },
  biggym(W, D, r, o) {
    const { put, back, right } = o; for (let x = 1.2; x < W - 4.6; x += 1.25) put('treadmill', x, -2.6); for (let x = 1.2; x < W - 4.6; x += 1.1) put('exercise_bike', x, -5.2); put('reception_desk', W - 2.4, -4.6, -H); for (let x = 0.7; x < W * 0.4; x += 1.02) back('gym_lockers', x, 1);
    for (let z = -7.8; z > -D + 2.6; z -= 2.3) for (let x = 1.7; x < W * 0.62; x += 2.6) put('gym_bench', x, z, 0); for (let z = -7.6; z > -D + 1.5; z -= 1.75) right('weight_rack', z); for (let k = 0; k < 6; k++) put('punch_bag', W * 0.68 + (k % 2) * 1.7, -8 - fl(k / 2) * 1.9); put('water_cooler', W - 0.6, -6.4, -H); put('plant_tall', 0.6, -0.9);
  },
  cinema(W, D, r, o) {
    const { put, left, right } = o, cx = W / 2, S = mn(1, (W - 3) / 8.6, 3.75 / 4.85), hall = 6.8; put('popcorn_stand', 2.5, -3.6, 0.5); if (W > 19) put('popcorn_stand', 5.2, -4.6, 0.2); put('prize_counter', W - 2.4, -3.4, -0.5); put('queue_posts', W - 3.4, -2.2, 0.4); put('arcade_cabinet', 0.6, -1.4, H); put('arcade_cabinet_b', W - 0.6, -1.5, -H); put('claw_machine', W - 0.7, -5.3, -H);
    o.out.push({ id: 'screen_wall', x: cx, y: 0.25, z: -D + 0.25, yaw: 0, s: S, big: true });
    for (let z = -D + 5.2; z < -hall; z += 1.32) for (let x = 1.7; x < W - 1.4; x += 2.6) { if (Math.abs(x - cx) < 0.9 && W > 20) continue; put('cinema_seats', x, z, PI); } for (let z = -hall + 0.4; z > -D + 2; z -= 3) { left('hotel_lamp', z); right('hotel_lamp', z); } put('plant_tall', cx - 2.6, -0.8); put('plant_tall', cx + 2.6, -0.8);
  },
  bigpharm(W, D, r, o) {
    const { put, back, left, right } = o; for (let x = 0.9; x < W - 0.8; x += 1.64) back('pharm_cabinet', x, 1.6); for (let k = 0; k < mx(1, fl((W - 3) / 2.3)); k++) put('pharm_counter', 1.8 + k * 2.24, -D + 2.1); for (let z = -2.6; z > -D + 3.2; z -= 1.22) { left('pharm_shelf', z); right('pharm_shelf', z); }
    for (let x = 3; x < W - 2.4; x += 2.5) for (let z = -3.6; z > -D + 4.4; z -= 1.22) { put('pharm_gondola', x - 0.24, z, -H); put('pharm_gondola', x + 0.24, z, H); } put('perfume_counter', W / 2 + 2.6, -2.2); put('magazine_rack', 0.8, -0.8, 0.5);
  },
  /* the reception of the hospital; the ward behind it is world/ward.js */
  hospital(W, D, r, o) {
    const { put } = o; put('reception_desk', W / 2, -5); for (const s of [0, 1]) { const x = s ? W - 0.7 : 0.7; put('sofa_lobby', x, -2.6, s ? -H : H); put('sofa_lobby', x, -5, s ? -H : H); put('coffee_table', s ? W - 1.8 : 1.8, -3.8, H); put('plant_tall', x, -7.4); } put('water_cooler', W * 0.24, -7.8); put('magazine_rack', W * 0.76, -7.8); void r; void D;
  },
  dealer(W, D, r, o) {
    const { put, right } = o; for (let k = 0; k < 2; k++) { put('desk_office', W - 2.2, -D + 2.2 + k * 3.4, H); put('office_chair', W - 1.2, -D + 2.2 + k * 3.4, -H); put('dining_chair', W - 3.4, -D + 2 + k * 3.4, H); } put('sofa_lobby', 2, -D + 1); put('coffee_table', 2, -D + 2.2); put('water_cooler', 3.6, -D + 0.4); for (const [x, z] of [[0.7, -1.2], [W - 0.7, -1.2], [0.7, -D + 0.9]]) put('plant_tall', x, z); right('magazine_rack', -3.6); void r;
  },
  bigbank(W, D, r, o) {
    const { put, back } = o, n = mx(2, fl((W * 0.62) / 2.25)), z = -D + 4.4; for (let k = 0; k < n; k++) put('bank_counter', 1.6 + k * 2.24, z); back('vault_door', W * 0.31, 3.4); for (let k = 0; k < mn(4, n); k++) put('queue_posts', 2.4 + k * 2.2, z + 2.2); for (let q = 0; q < 2; q++) { put('desk_office', W - 2.6, -5 - q * 3.6, H); put('office_chair', W - 1.6, -5 - q * 3.6, -H); put('dining_chair', W - 3.8, -5.2 - q * 3.6, H); }
    for (let k = 0; k < 3; k++) put('atm', 0.4, -1.9 - k * 1.1, H); for (const f of W > 24 ? [0.2, 0.42, 0.62] : [0.42]) { put('sofa_lobby', W * f, -4.2); put('sofa_lobby', W * f, -6.9, PI); put('coffee_table', W * f, -5.5); put('plant_tall', W * f + 1.9, -5.5); } put('reception_desk', W * 0.5, -D + 9.4); for (let k = 0; k < fl(W / 6); k++) put('hotel_lamp', 1.2 + k * 6, -D + 1); for (let k = 0; k < 3; k++) back('file_cabinet', W * 0.6 + k * 0.6, 0.5); put('plant_tall', W - 0.8, -1.2); put('plant_tall', 0.8, -D + 0.9); void r;
  },
  resto(W, D, r, o) {
    const { put, back, left, right } = o, n = mx(2, fl((W - 5) / 2.05)); for (let k = 0; k < n; k++) { put('diner_counter', 2 + k * 2.02, -D + 2); for (const q of [-0.5, 0.5]) put('diner_stool', 2 + k * 2.02 + q, -D + 2.9); } for (let x = 1.6; x < W - 1; x += 1.95) back('cafe_shelf', x, 1.8); put('menu_board', W * 0.5, -D, 0, 2.25); put('espresso_machine', 2 + n * 2.02 - 0.6, -D + 1.98, PI, 1.1);
    for (let z = -2.9; z > -D + 4.6; z -= 2.5) { for (const s of [0, 1]) { const x = s ? W - 1.0 : 1.0; put('diner_booth', x, z + 0.85, PI); put('diner_booth', x, z - 0.85, 0); put('diner_table', x, z, 0); } } const nx = mx(1, fl((W - 6.2) / 2.9)), g = (W - (nx - 1) * 2.9) / 2; for (let a = 0; a < nx; a++) for (let z = -3.4; z > -D + 4.8; z -= 2.75) { const x = g + a * 2.9; put('dining_table', x, z, 0); for (const s of [-1, 1]) for (const q of [-0.38, 0.38]) put('dining_chair', x + q, z + s * 0.68, s > 0 ? PI : 0); }
    put('plant_tall', 0.7, -1.1); put('plant_tall', W - 0.7, -1.1); void left; void right; void r;
  },
  foodhall(W, D, r, o) {
    const { put } = o; for (let z = -4.6; z > -D + 4.4; z -= 3.6) { put('food_stall', 1.0, z, H); put('food_stall', W - 1.0, z, -H); } for (let x = 4.6; x < W - 4; x += 3.6) put('food_stall', x, -D + 1.0); const tx = fl((W - 8.4) / 2.7), g = (W - (tx - 1) * 2.7) / 2;
    for (let a = 0; a < tx; a++) for (let z = -3.7, q = 0; z > -D + 4.2; z -= 2.5, q++) { const x = g + a * 2.7; if ((a + q) % 5 === 3) { put('plant_tall', x, z); continue; } if ((a + q) % 2) { put('dining_table', x, z, 0); for (const s of [-1, 1]) for (const c of [-0.38, 0.38]) put('cafe_chair', x + c, z + s * 0.66, s > 0 ? PI : 0); } else { put('cafe_table', x, z, r()); for (let k = 0; k < 3; k++) { const w = k * 2.09 + r() * 0.4; put('cafe_chair', x + Math.sin(w) * 0.66, z + Math.cos(w) * 0.66, w + PI); } } }
  },
};
