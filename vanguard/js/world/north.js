// The north, planned: the streets and blocks of Port Calder, a second downtown on the coast. What is not made of streets
// (beach, pier, farms, base, village, islands) is built in northside.js.
import { Lot, FILL } from './districts.js';
import { zAt, TOWN, FARM, BASE, HILL, ISLES, PIER, LANES, WALL_X, PROM_X } from './northland.js';

export const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// Places with a name of their own: [name, x0, z0, x1, z1]
export const NORTH_PLACES = [
  ['Calder Pier', PIER.x1 - 115, PIER.z - 56, PIER.x0, PIER.z + 56], ['Calder Sands', -330, TOWN.z0 - 60, PROM_X, TOWN.z1 - 120], ['Fort Tolliver', BASE.x0, BASE.z0, BASE.x1, BASE.z1 + 20], ['Tolliver Farms', FARM.x0, FARM.z0, FARM.x1, FARM.z1],
  ['Saint Orla', HILL.x - HILL.r - 40, HILL.z - HILL.r - 40, HILL.x + HILL.r + 40, HILL.z + HILL.r + 40], ...ISLES.map((I, i) => [['Gull Rock', 'Orla Island', 'Wreck Island'][i], I.x - I.r * 1.2, I.z - I.r * 1.2, I.x + I.r * 1.2, I.z + I.r * 1.2]),
];

export function northRoads(roads, node, xs, zs) {
  const A = 9, S = 5.5, { i0, i1, j0, j1 } = TOWN;
  for (let i = i0; i <= i1 + 1; i++) for (let j = j0; j <= j1; j++) roads.push({ axis: 0, a: node(i, j), b: node(i, j + 1), x0: xs[i], z0: zAt(j) + S, x1: xs[i], z1: zAt(j + 1) - S });
  for (let j = j0; j <= j1 + 1; j++) for (let i = i0; i <= i1; i++) roads.push({ axis: 1, a: node(i, j), b: node(i + 1, j), x0: xs[i] + A, z0: zAt(j), x1: xs[i + 1] - A, z1: zAt(j) });
  for (const i of [6, 9]) roads.push({ axis: 0, a: node(i, 0), b: node(i, j1 + 1), x0: xs[i], z0: zs[0] - S, x1: xs[i], z1: zAt(j1 + 1) + S, through: true });          /* the two avenues between the towns */
  roads.push({ axis: 0, a: node(3, j1 + 1), b: null, x0: xs[3], z0: zAt(j1 + 1) + S, x1: xs[3], z1: -1436, outer: true });          /* the coast road */
  roads.push({ axis: 0, a: node(6, j0), b: null, x0: xs[6], z0: zAt(j0) - S, x1: xs[6], z1: BASE.z1 - 120, outer: true });          /* to the base */
  for (const z of LANES) roads.push({ axis: 1, a: node(i1 + 1, Math.round((z + 287) / 82 + 7)), b: null, x0: xs[i1 + 1] + A, z0: z, x1: FARM.x1 + 4, z1: z, outer: true });
}

const PARKS = ['8,-12', '4,-17', '7,-10'], CORE = (i, j) => i >= 4 && i <= 7 && j >= -16 && j <= -11;
// blocks with something of their own on them, built in northside.js
export const SQUARES = { '6,-14': 'needle', '4,-13': 'mainsail', '8,-15': 'market' };

export function planNorth(city, { make }) {
  const rng = dice(77041), r = (a, b) => a + (b - a) * rng(), n = (a, b) => Math.floor(r(a, b + 0.999)), pick = (...l) => l[Math.floor(rng() * l.length)]; city.north = { squares: [], twins: null };
  for (let i = TOWN.i0; i <= TOWN.i1; i++) for (let j = TOWN.j0; j <= TOWN.j1; j++) {
    const b = make(i, j, i, j), key = i + ',' + j; b.north = true; b.district = i === 3 ? 'strand' : CORE(i, j) ? 'calder' : 'saltmarket'; b.park = PARKS.includes(key); b.centre = false; if (b.park) continue;
    const c = new Lot(city, b, rng), { x0, x1, z0, z1, W, D, cx, cz } = c;
    if (SQUARES[key]) { b.square = SQUARES[key]; city.north.squares.push(b); c.yard('plaza'); if (key === '4,-13') { c.add(x1 - 13, cz, 24, D - 4, 6, 'glassTower'); } continue; }
    if (key === '5,-12') { c.yard('plaza'); const T = [-1, 1].map(s => c.add(cx + s * 25, cz - 2, 29, 34, 44, 'glassTower', { setbacks: [{ atFloor: 3, inset: 1.5 }] })); T[0].landmark = 'Twin Calders'; city.north.twins = T; continue; }
    if (key === '7,-15') { const t = c.add(cx - 14, cz, 48, 48, 57, 'graniteTower', { setbacks: [{ atFloor: 7, inset: 3 }, { atFloor: 30, inset: 3.5 }, { atFloor: 46, inset: 4 }, { atFloor: 53, inset: 4 }] }); t.landmark = 'Calder Exchange'; t.mast = 46; c.add(x1 - 13, cz, 25, D - 3, 8, 'brickBlock'); continue; }
    if (i === 3) {                                                    // hotels on the seafront, lower houses behind them
      const front = r(19, 23), g = r(8, 13), two = rng() < 0.45, st = () => pick('apartment', 'apartment', 'stripOffice', 'glassTower', 'officeConcrete');
      if (two) for (const s of [0, 1]) { const d = (D - 7) / 2; c.add(x0 + front / 2, s ? z1 - d / 2 : z0 + d / 2, front, d, n(7, 17), st(), { homes: rng() < 0.7 }); } else c.add(x0 + front / 2, cz, front, D - r(0, 8), n(11, 24), st(), { homes: rng() < 0.7, setbacks: rng() < 0.5 ? [{ atFloor: n(3, 5), inset: r(1.5, 2.6) }] : [] });
      const w = W - front - g; c.yard('plaza', x0 + front, z0, x0 + front + g, z1); if (rng() < 0.5) c.add(x1 - w / 2, cz, w, D, n(4, 8), pick('brickBlock', 'tenement', 'officeConcrete')); else { const d = (D - 6) / 2; for (const s of [0, 1]) c.add(x1 - w / 2, s ? z1 - d / 2 : z0 + d / 2, w, d, n(4, 10), pick('brickBlock', 'tenement', 'stripOffice', 'officeConcrete')); }
      continue;
    }
    if (b.district === 'calder') {
      const tower = () => pick('glassTower', 'glassTower', 'graniteTower', 'stripOffice', 'officeConcrete'), low = () => pick('brickBlock', 'officeConcrete', 'stripOffice', 'graniteTower'), core = 1 - Math.hypot(i - 5.6, (j + 13.6) * 0.8) / 4, tall = () => Math.round(20 + core * 24 * r(0.7, 1.25)), k = rng();
      if (k < 0.35) { const w = r(34, 42), d = r(34, 42), s = rng() < 0.5 ? -1 : 1; c.yard('plaza'); c.add(cx + s * (W / 2 - w / 2 - 3), cz + r(-4, 4), w, d, tall(), tower(), rng() < 0.7 ? { setbacks: [{ atFloor: n(4, 7), inset: r(2, 3.4) }, { atFloor: n(15, 19), inset: r(1.5, 3) }] } : {}); const o = W - w - 14; c.add(cx - s * (W / 2 - o / 2), cz, o, D - r(0, 8), n(5, 13), low()); }
      else if (k < 0.75) { const g = r(6, 9), w = (W - g) / 2, d = (D - g) / 2; for (const a of [-1, 1]) for (const e of [-1, 1]) { const big = rng() < 0.42; c.add(cx + a * (w + g) / 2, cz + e * (d + g) / 2, w - r(0, 3), d - r(0, 2), big ? tall() : n(6, 14), big ? tower() : low()); } }
      else { const w = 30; for (const a of [-1, 0, 1]) { const big = a === 0 || rng() < 0.4; c.add(cx + a * (w - 0.6), cz, w - r(4, 6), D - r(2, 12), big ? tall() : n(7, 15), big ? tower() : low()); } }
      continue;
    }
    /* the Saltmarket: brick streets with shops, apartment houses round a court */
    (rng() < 0.62 ? FILL.lantern : FILL.north)(c, rng);
  }
  /* shops on the lively sides only: every third house or so is lived in from the ground up */
  for (const b of city.blocks) if (b.north && !b.park) for (const q of b.lots) if (rng() < (b.district === 'strand' ? 0.16 : b.district === 'calder' ? 0.38 : 0.45)) q.noShops = true;
}
