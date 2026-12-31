// The country north of the city: where everything lies and how high the ground is. The new town stands on the same
// street grid as the old one (rows with negative numbers), so everything that works by streets works there too.
export const zAt = j => -287 + (j - 7) * 82;                       // the streets, on up to the north
export const TOWN = { i0: 3, i1: 9, j0: -18, j1: -9, x0: -92, x1: 832, z0: -2395, z1: -1290 };
export const FARM = { x0: 832, x1: 1290, z0: -2395, z1: -1290 };
export const BASE = { x0: 40, x1: 800, z0: -3130, z1: -2560 };
export const HILL = { x: 1690, z: -2330, r: 235, foot: 12, top: 66 };
export const ISLES = [{ x: -1010, z: -1740, r: 165, h: 27 }, { x: -1290, z: -2060, r: 110, h: 17 }, { x: -880, z: -2300, r: 85, h: 11 }];
export const WALL_X = -92, PROM_X = -67;                           // the seafront: from the beach wall to the kerb of the drive
export const PIER = { z: zAt(-13), x0: -92, x1: -470, half: 9, head: 52, y: 1.15 };
export const LANES = [zAt(-12), zAt(-16)];                          // the two streets that run on through the fields

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
export const beachK = z => ss(-1290, -1440, z) * ss(-2620, -2430, z);
export const northCoast = (z, x) => { if (z > -1445) x = lerp(x, Math.min(x, -442), ss(-1040, -1120, z)); const w = ss(-1338, -1440, z) * ss(-2620, -2430, z);          /* the shore keeps clear of the coast road, then swings in to the beach */ return w > 0 ? lerp(x, -214 + 9 * Math.sin(z / 118) + 5 * Math.sin(z / 47 + 1), w) : x; };
const rect = (R, x, z) => Math.hypot(Math.max(R.x0 - x, 0, x - R.x1), Math.max(R.z0 - z, 0, z - R.z1));
export const inRect = (R, x, z, m = 0) => x > R.x0 - m && x < R.x1 + m && z > R.z0 - m && z < R.z1 + m;
export const streets = (x, z) => x > WALL_X + 4 && x < 765 && z > zAt(-18) - 8 && z < zAt(-8) + 8;

// distance to the nearest level ground up here
export const northDist = (x, z, d) => { const n = Math.min(d, rect(TOWN, x, z), rect(FARM, x, z), rect(BASE, x, z)); return x < 1290 ? n : lerp(d, n, ss(-1970, -2060, z)); };          /* the road up Sable Hills, with its houses, stays as it was */

// Height of the bed and of the islands, where the bay is; `bed` is what it is without them.
export function northBed(x, z, d, bed, noise) {
  const w = beachK(z); let h = w > 0 ? lerp(bed, -1.72 - Math.min(16, d * 0.042), w) : bed;
  for (const I of ISLES) { const r = Math.hypot(x - I.x, z - I.z); if (r > I.r * 1.6) continue; const q = r / I.r + (noise(x / 60, z / 60, 3) - 0.45) * 0.35, k = ss(1.3, 0.92, q) * 13.2, t = ss(0.92, 0.25, q); h = Math.max(h, -14 + k + t * (I.h * (0.75 + 0.5 * noise(x / 34 + 5, z / 34, 3)))); }
  return h;
}

// The last farm before the fort stands on a hill, and the hill is not empty (world/silo.js). top: its flat top; dig: what is hollow
// under it, with the floor at `floor`; way: the tunnel out to the farm road; tubes: the shafts that come up under the grain silos.
export const SITE = { x: 1078, z: -2292, top: 22, floor: 0.3, flat: { x0: 1024, x1: 1132, z0: -2346, z1: -2244 }, dig: { x0: 1040, x1: 1116, z0: -2330, z1: -2254 }, way: { x0: 1071.5, x1: 1084.5, z0: -2254, z1: -2190 }, tubes: [[1076, -2318], [1090, -2318], [1104, -2318]], holes: [[1073, -2321, 1079, -2315], [1087, -2321, 1093, -2315], [1101, -2321, 1107, -2315], [1072, -2214, 1084, -2189]] };
export const rise = (x, z) => { const F = SITE.flat, a = Math.max(F.x0 - x, 0, x - F.x1) / 70, b = z < F.z0 ? (F.z0 - z) / 80 : Math.max(0, z - F.z1) / 52, d = Math.hypot(a, b); return d >= 1 ? 0 : ss(0, 1, 1 - d); };
// The hill between the two cities, clear of both roads north: a flat top for a fortress (sim/fort.js) and long slopes into the fields.
export const KNOLL = { x: 464, z: -1078, top: 22, flat: 57, ax: 100, az: 128 };
export const knoll = (x, z, noise) => { const K = KNOLL, a = Math.max(0, Math.abs(x - K.x) - K.flat) / K.ax, b = Math.max(0, Math.abs(z - K.z) - K.flat) / K.az, d = Math.hypot(a, b); if (d >= 1) return 0; const k = ss(0, 1, 1 - d); return K.top * k + (noise(x / 46 + 9, z / 46, 3) - 0.45) * 11 * k * (1 - k) * 2; };
export const under = (x, z) => inRect(SITE.dig, x, z) || inRect(SITE.way, x, z);

// Height of the ground on land, or null where the ordinary country is (h: that height).
export function northHeight(x, z, cx, h, noise) { const g = _north(x, z, cx, h, noise), k = g === null ? 0 : rise(x, z); return k > 0 ? lerp(g, SITE.top, k) : g; }
function _north(x, z, cx, h, noise) {
  if (z > -1290) return null; const w = beachK(z);
  if (x < WALL_X && w > 0) { const t = Math.max(0, Math.min(1, (x - cx) / (WALL_X - cx))), dune = ss(0.5, 0.85, t) * (noise(x / 13, z / 13, 2) - 0.45) * 0.5; return lerp(h, -1.72 + 1.3 * Math.pow(t, 0.8) + dune, w); }
  if (inRect(TOWN, x, z) || inRect(BASE, x, z)) return 0;
  if (inRect(FARM, x, z)) {
    const e = Math.min(x - FARM.x0, FARM.x1 - x, z - FARM.z0, FARM.z1 - z), roll = Math.max(0, noise(x / 150 + 3, z / 150, 3) * 11 - 3.4) * ss(0, 110, e); let k = 1; for (const L of LANES) k = Math.min(k, ss(9, 52, Math.abs(z - L)));
    return roll * k;
  }
  const r = Math.hypot(x - HILL.x, z - HILL.z), k = ss(HILL.r + 125, HILL.r + 10, r); if (k > 0) { const t = Math.max(0, 1 - r / HILL.r), hh = HILL.foot + (HILL.top - HILL.foot) * ss(0, 1.12, t * 1.04) * 1.02; h = lerp(h, Math.min(HILL.top, hh), k); }
  if (z < TOWN.z0 && z > BASE.z1) h *= ss(13, 60, Math.abs(x - 290));                       // the road to the base
  return h;
}
