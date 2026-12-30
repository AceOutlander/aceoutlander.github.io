// City layout. A street grid of avenues (north-south) and streets (east-west) with real districts on it: downtown in
// the middle by the bay, apartments and a large park to the north, an old brick quarter and shopping streets to the
// east, houses beyond them, docks, works and warehouses to the south, and an airport past those. Some blocks are
// joined into one (the park, the stadium, the container yards), and the roads between them go. The bay lies to the
// west (-X), where the low sun is.
import { Ground } from './ground.js';
import { Buildings } from './buildings.js';
import { fillDistrict } from './districts.js';
import { planNorth, northRoads } from './north.js';
import { zAt } from './northland.js';

export const AVE_HALF = 9;      // half the kerb-to-kerb width of an avenue
export const ST_HALF = 5.5;     // ... of a street
export const SIDEWALK = 4.6;
export const BLOCK_W = 116, BLOCK_D = 82;       // centre-to-centre spacing of avenues / streets
const COLS = 13, ROWS = 20, DOWN = 7;           // cells; the first row of downtown

// Which district a cell belongs to (column, row).
export function districtAt(i, j) {
  if (i <= 6 && j >= DOWN && j < DOWN + 7) return 'downtown';
  if (j < DOWN) return i >= 10 ? 'suburb' : i >= 7 && j >= 3 ? 'ostler' : 'north';
  if (j < 14) return i >= 10 ? (j < 10 ? 'suburb' : 'east') : j < 11 ? 'ostler' : 'lantern';
  return i <= 1 ? 'docks' : i <= 8 ? 'works' : 'east';
}
export const DISTRICTS = {
  downtown: { name: 'Downtown', map: '#262a33', bed: 'downtown' }, north: { name: 'Northgate', map: '#2b2c33', bed: 'quiet' }, park: { name: 'Harrow Common', map: '#2f5a35', bed: 'park' }, ostler: { name: 'Ostler Quarter', map: '#38292a', bed: 'quiet' },
  lantern: { name: 'Lantern Row', map: '#332b38', bed: 'shopping' }, suburb: { name: 'Ashby Fields', map: '#29342a', bed: 'suburb' }, east: { name: 'Eastmarket', map: '#2d2f2c', bed: 'quiet' }, docks: { name: 'Cormorant Docks', map: '#25313a', bed: 'harbour' }, works: { name: 'Brandt Works', map: '#322f2a', bed: 'industrial' },
  calder: { name: 'Port Calder', map: '#232c38', bed: 'downtown' }, strand: { name: 'The Strand', map: '#3b3530', bed: 'shopping' }, saltmarket: { name: 'Saltmarket', map: '#302b34', bed: 'quiet' },
};
// Cells joined into one block: [first column, first row, last column, last row, what stands there].
const JOINED = [
  [2, 2, 5, 6, 'park'], [10, 11, 11, 12, 'stadium'], [7, 12, 8, 12, 'arcade'], [0, 14, 0, 16, 'containers'], [0, 17, 0, 19, 'containers'], [3, 16, 4, 17, 'power'], [6, 15, 7, 16, 'factory'], [5, 18, 5, 19, 'tanks'],
  [2, 18, 4, 18, 'railyard'], [10, 16, 11, 17, 'mall'], [10, 0, 11, 0, 'houses'], [10, 2, 11, 2, 'houses'], [11, 4, 12, 4, 'houses'], [10, 6, 11, 6, 'houses'], [11, 8, 12, 8, 'houses'], [11, 1, 12, 1, 'school'],
];
// Roads that lead out of town: which avenues go on to the north and south, which streets to the east.
export const OUT = { n: [0, 12], s: [4, 10], e: [3, 9, 15] };
export const BRIDGE = { row: 4, len: 1600, half: 8.6, top: 38, end: 30, towers: [585, 1235], towerH: 158 };
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const bridgeHeight = s => BRIDGE.top * ease((s - 24) / 560) + (BRIDGE.end - BRIDGE.top) * ease((s - 1235) / 340);
const POCKET_PARKS = [[1, DOWN + 3], [1, DOWN + 4], [8, 6], [9, 1], [12, 6]];

// Deterministic: the same seeds, the same city.
export function buildCity(env, rng, rng2 = rng) {
  const ground = new Ground(env), buildings = new Buildings(env, 2048, 4096);
  const xs = [], zs = [];
  for (let i = 0; i <= COLS; i++) xs.push(-406 + i * BLOCK_W);
  for (let j = 0; j <= ROWS; j++) zs.push(-287 + (j - DOWN) * BLOCK_D);
  const nx = xs.length, nz = zs.length, ext = 420;                 // roads run on past the last intersection, out of town, but not into the bay
  const join = new Map(); JOINED.forEach((q, n) => { for (let i = q[0]; i <= q[2]; i++) for (let j = q[1]; j <= q[3]; j++) join.set(i + ',' + j, n); });
  const same = (i, j, k, l) => { const a = join.get(i + ',' + j); return a !== undefined && a === join.get(k + ',' + l); };

  // ---- roads: every stretch between two crossings, for the painted ground and for the traffic alike ----
  const roads = [], used = new Set(), node = (i, j) => (used.add(i + ',' + j), [i, j]);
  for (let i = 0; i < nx; i++) {
    if (OUT.n.includes(i)) roads.push({ axis: 0, a: node(i, 0), b: null, x0: xs[i], z0: zs[0] - ST_HALF, x1: xs[i], z1: zs[0] - ext, outer: true });
    for (let j = 0; j < nz - 1; j++) if (!same(i - 1, j, i, j)) roads.push({ axis: 0, a: node(i, j), b: node(i, j + 1), x0: xs[i], z0: zs[j] + ST_HALF, x1: xs[i], z1: zs[j + 1] - ST_HALF });
    if (OUT.s.includes(i)) roads.push({ axis: 0, a: node(i, nz - 1), b: null, x0: xs[i], z0: zs[nz - 1] + ST_HALF, x1: xs[i], z1: zs[nz - 1] + 322, outer: true });
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx - 1; i++) if (!same(i, j - 1, i, j)) roads.push({ axis: 1, a: node(i, j), b: node(i + 1, j), x0: xs[i] + AVE_HALF, z0: zs[j], x1: xs[i + 1] - AVE_HALF, z1: zs[j] });
    if (OUT.e.includes(j)) roads.push({ axis: 1, a: node(nx - 1, j), b: null, x0: xs[nx - 1] + AVE_HALF, z0: zs[j], x1: xs[nx - 1] + 150, z1: zs[j], outer: true });
  }
  // the bridge over the bay: it climbs from the waterfront drive
  { const z = zs[BRIDGE.row], r = { axis: 1, a: node(0, BRIDGE.row), b: null, x0: xs[0] - AVE_HALF, z0: z, x1: xs[0] - AVE_HALF - BRIDGE.len, z1: z, outer: true, half: BRIDGE.half, lanes: 2, h: bridgeHeight }; roads.push(r); }
  /* the north: its streets on the same grid, two avenues that join it to the old town, lanes through the fields, the road to the base */
  northRoads(roads, node, xs, zs);
  for (const r of roads) if (!r.h) ground.addRoad(r.x0, r.z0, r.x1, r.z1, r.axis ? ST_HALF : AVE_HALF, r.axis ? 1 : 2, { ends: [true, !r.outer], parking: !r.outer && !r.through });
  const nodes = [...used].map(k => k.split(',').map(Number)).map(([i, j]) => ({ i, j, x: xs[i], z: zAt(j) }));
  for (const n of nodes) ground.addIntersection(n.x, n.z, AVE_HALF, ST_HALF);

  // ---- blocks ----
  const blocks = [], cell = new Map(), done = new Set();
  const make = (i0, j0, i1, j1, kind) => {
    const x0 = xs[i0] + AVE_HALF, x1 = xs[i1 + 1] - AVE_HALF, z0 = zAt(j0) + ST_HALF, z1 = zAt(j1 + 1) - ST_HALF, blk = ground.addBlock(x0, z0, x1, z1, 3, kind === 'park' ? SIDEWALK : 0);
    Object.assign(blk, { i: i0, j: j0, i1, j1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, lots: [], district: kind === 'park' ? 'park' : j0 < 0 ? 'calder' : districtAt(i0, j0), kind: kind || null, common: kind === 'park' });
    blk.centre = Math.abs(blk.cx) < 1 && Math.abs(blk.cz) < 1; blk.park = POCKET_PARKS.some(p => p[0] === i0 && p[1] === j0);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cell.set(i + ',' + j, blk);
    blocks.push(blk); return blk;
  };
  // downtown first, in its own order, so it stays the place it always was
  for (let i = 0; i < 7; i++) for (let j = DOWN; j < DOWN + 7; j++) { const b = make(i, j, i, j); if (!b.park) { fillBlock(b, buildings, rng); landmarkBlock(b, buildings, rng2); } done.add(i + ',' + j); }
  const city = { ground, buildings, blocks, xs, zs, blockW: BLOCK_W, blockD: BLOCK_D, roads, nodes, yards: [], houses: [], spots: [] };
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    if (done.has(i + ',' + j)) continue; const q = JOINED[join.get(i + ',' + j)]; if (q) for (let a = q[0]; a <= q[2]; a++) for (let b = q[1]; b <= q[3]; b++) done.add(a + ',' + b);
    const b = q ? make(...q) : make(i, j, i, j); if (!b.park && !b.common) fillDistrict(city, b, rng2);
  }
  planNorth(city, { make });
  // who is across the road from each corner (0 NW, 1 NE, 2 SE, 3 SW): only where the corners face each other
  for (const b of blocks) {
    const at = (i, j, f) => { const o = cell.get(i + ',' + j); return o && f(o) ? o : null; };
    b.nb = [
      { ew: at(b.i - 1, b.j, o => o.i1 === b.i - 1 && o.j === b.j), ns: at(b.i, b.j - 1, o => o.j1 === b.j - 1 && o.i === b.i) }, { ew: at(b.i1 + 1, b.j, o => o.i === b.i1 + 1 && o.j === b.j), ns: at(b.i1, b.j - 1, o => o.j1 === b.j - 1 && o.i1 === b.i1) },
      { ew: at(b.i1 + 1, b.j1, o => o.i === b.i1 + 1 && o.j1 === b.j1), ns: at(b.i1, b.j1 + 1, o => o.j === b.j1 + 1 && o.i1 === b.i1) }, { ew: at(b.i - 1, b.j1, o => o.i1 === b.i - 1 && o.j1 === b.j1), ns: at(b.i, b.j1 + 1, o => o.j === b.j1 + 1 && o.i === b.i) },
    ];
  }
  computeNeighbours(buildings);
  city.shoreX = xs[0] - AVE_HALF - 16;                              // the seawall: west of the waterfront drive and its promenade
  city.bounds = { x0: city.shoreX, x1: xs[nx - 1] + AVE_HALF, z0: zs[0] - ST_HALF, z1: zs[nz - 1] + ST_HALF };
  city.blockAt = (x, z) => cell.get(Math.floor((x - xs[0]) / BLOCK_W) + ',' + Math.floor((z - zs[0]) / BLOCK_D)) || null;
  city.districtOf = (x, z) => { const b = city.blockAt(x, z); return b ? b.district : null; };
  city.dockZ = zs[14];                                              // south of here the waterfront is a working quay
  return city;
}

function fillBlock(blk, B, rng) {
  const ax0 = blk.x0 + SIDEWALK, ax1 = blk.x1 - SIDEWALK, az0 = blk.z0 + SIDEWALK, az1 = blk.z1 - SIDEWALK;
  const W = ax1 - ax0, D = az1 - az0;
  const dist = Math.hypot(blk.cx, blk.cz);
  const core = Math.max(0, 1 - dist / 420);               // 1 downtown, 0 at the edge
  const tall = () => Math.round(14 + core * 34 * (0.55 + rng() * 0.6) + rng() * 6);
  const mid = () => Math.round(6 + rng() * 8 + core * 6);
  const towerStyle = () => ['glassTower', 'glassTower', 'graniteTower', 'officeConcrete', 'stripOffice'][Math.floor(rng() * 5)];
  const lowStyle = () => ['brickBlock', 'brickBlock', 'officeConcrete', 'stripOffice'][Math.floor(rng() * 4)];
  const add = (x, z, w, d, floors, style, extra = {}) => {
    const b = B.add({ x, z, w, d, floors, style, ...extra }, rng);
    blk.lots.push(b);
    return b;
  };

  if (blk.centre) {
    // The first block: a glass tower set back behind a small plaza, a stone-clad mid-rise, and a brick block.
    add(ax0 + 21, az0 + 21, 38, 38, 34, 'glassTower', { setbacks: [{ atFloor: 28, inset: 4 }] });
    add(ax1 - 22, az0 + 15, 44, 30, 14, 'graniteTower');
    add(ax1 - 16, az1 - 15, 32, 30, 8, 'brickBlock');
    add(ax0 + 30, az1 - 11, 26, 22, 6, 'officeConcrete');
    return;
  }
  const pattern = rng();
  if (pattern < 0.3) {
    // one tower with open ground around it, one lower neighbour
    const tw = 34 + rng() * 10, td = 32 + rng() * 8;
    const left = rng() < 0.5;
    add(left ? ax0 + tw / 2 + 2 : ax1 - tw / 2 - 2, blk.cz + (rng() - 0.5) * 6, tw, td, tall(), towerStyle(),
      rng() < 0.5 ? { setbacks: [{ atFloor: 4 + Math.floor(rng() * 3), inset: 2 + rng() * 3 }] } : {});
    const ow = W - tw - 12;
    add(left ? ax1 - ow / 2 : ax0 + ow / 2, blk.cz, ow, D - rng() * 10, mid(), lowStyle());
  } else if (pattern < 0.7) {
    // two by two
    const gx = 6 + rng() * 4, gz = 5 + rng() * 3;
    const w = (W - gx) / 2, d = (D - gz) / 2;
    for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
      const big = rng() < 0.3 + core * 0.4;
      add(ax0 + w / 2 + a * (w + gx), az0 + d / 2 + c * (d + gz), w - rng() * 3, d - rng() * 2, big ? tall() : mid(), big ? towerStyle() : lowStyle());
    }
  } else {
    // three across
    const gx = 5 + rng() * 3;
    const w = (W - gx * 2) / 3;
    for (let a = 0; a < 3; a++) {
      const big = rng() < 0.35 + core * 0.4;
      add(ax0 + w / 2 + a * (w + gx), blk.cz, w - rng() * 2, D - rng() * 12, big ? tall() : mid(), big ? towerStyle() : lowStyle());
    }
  }
}

// Two towers everybody knows stand in place of what those blocks had: the tallest in the city, stepped stone with a
// mast, and a slim glass one by the water.
function landmarkBlock(blk, B, rng) {
  const halden = blk.i === 4 && blk.j === DOWN + 5, meridian = blk.i === 1 && blk.j === DOWN + 1; if (!halden && !meridian) return;
  B.list.length -= blk.lots.length; blk.lots = []; const ax0 = blk.x0 + SIDEWALK, ax1 = blk.x1 - SIDEWALK, az0 = blk.z0 + SIDEWALK, az1 = blk.z1 - SIDEWALK, D = az1 - az0;
  const add = (x, z, w, d, floors, style, extra = {}) => { const b = B.add({ x, z, w, d, floors, style, ...extra }, rng); blk.lots.push(b); return b; };
  if (halden) {
    const b = add(blk.cx - 18, blk.cz, 50, 50, 68, 'graniteTower', { setbacks: [{ atFloor: 8, inset: 3 }, { atFloor: 34, inset: 3.5 }, { atFloor: 52, inset: 4 }, { atFloor: 62, inset: 4 }] }); b.landmark = 'Halden Building'; b.mast = 58;
    add(ax1 - 14, blk.cz, 28, D - 4, 9, 'brickBlock');
  } else {
    const b = add(ax0 + 22, blk.cz, 36, 36, 58, 'glassTower', { setbacks: [{ atFloor: 40, inset: 3 }, { atFloor: 52, inset: 5 }] }); b.landmark = 'Meridian Tower'; b.mast = 30;
    add(ax1 - 20, az0 + 14, 38, 27, 7, 'officeConcrete'); add(ax1 - 20, az1 - 14, 38, 27, 11, 'stripOffice');
  }
}

// For each wall face: the height of, and distance to, the nearest building standing in front of it.
// The facade shader uses this to reflect a stand-in facade in the glass where the sky is blocked.
function computeNeighbours(B) {
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]], S = 128, grid = new Map(), key = (i, j) => i * 4096 + j;
  for (const b of B.list) for (let i = Math.floor((b.x - b.w / 2) / S); i <= Math.floor((b.x + b.w / 2) / S); i++) for (let j = Math.floor((b.z - b.d / 2) / S); j <= Math.floor((b.z + b.d / 2) / S); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); }
  for (const b of B.list) {
    b.nH = [0, 0, 0, 0]; b.nD = [60, 60, 60, 60]; const near = new Set(), ci = Math.floor(b.x / S), cj = Math.floor(b.z / S); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const o of grid.get(key(i, j)) || []) near.add(o);
    for (let f = 0; f < 4; f++) {
      const [dx, dz] = dirs[f];
      let best = 90, h = 0;
      for (const o of near) {
        if (o === b) continue;
        const gap = dx !== 0 ? (o.x - b.x) * dx - (o.w + b.w) / 2 : (o.z - b.z) * dz - (o.d + b.d) / 2;
        if (gap < -0.3 || gap > best) continue;
        const lateral = dx !== 0 ? Math.abs(o.z - b.z) - (o.d + b.d) / 2 : Math.abs(o.x - b.x) - (o.w + b.w) / 2;
        if (lateral > -4 && !(gap < 0.5 && lateral < -1)) continue;
        best = Math.max(0, gap); h = o.height;
      }
      if (h > 0) { b.nH[f] = h; b.nD[f] = best; }
    }
  }
}
