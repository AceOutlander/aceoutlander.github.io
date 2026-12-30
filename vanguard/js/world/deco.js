// Street decorations: what makes one street different from the next. Food carts, news kiosks, flower and market
// stalls, drinks machines, parked scooters and road works stand in the kerb strip with the other street furniture
// (furnish.js calls decoEdge for every side of a block). Cafe tables stand against the cafe's own front, scaffolding
// on a house front with no shops, dumpsters behind the houses, a fountain or a sculpture on an open square
// (decoBlock). Every district has its own mix and its own colours for canvas and bodywork.
// Nothing here stands in the walking strip (1.3 to 3.6 m from the kerb), within 8 m of a corner, or within 1.1 m of
// a shop door. No kind of stall stands twice on one side of a block, and never twice in one block in the same colour.
import { SIDEWALK } from './city.js';
import { LENS, tintOf } from '../gfx/props.js';

const PI = Math.PI;
// chance per side of a block (cart, news, flower, market, vend, scooter, works), per cafe front (cafe), per house (scaffold), dumpsters per block, per square (art)
export const MIX = {
  downtown: { cart: 0.20, news: 0.14, flower: 0.05, market: 0, vend: 0.10, scooter: 0.30, works: 0.05, cafe: 0.75, scaffold: 0.07, dumpster: 0.6, art: 0.8 },
  north:    { cart: 0.05, news: 0.07, flower: 0.16, market: 0, vend: 0.03, scooter: 0.24, works: 0.03, cafe: 0.85, scaffold: 0.05, dumpster: 0.3, art: 0.7 },
  park:     { cart: 0.45, news: 0.15, flower: 0.30, market: 0, vend: 0.05, scooter: 0.10, works: 0, cafe: 0.8, scaffold: 0, dumpster: 0, art: 1 },
  ostler:   { cart: 0.08, news: 0.05, flower: 0.07, market: 0.24, vend: 0.04, scooter: 0.36, works: 0.05, cafe: 0.55, scaffold: 0.12, dumpster: 1.3, art: 0.5 },
  lantern:  { cart: 0.24, news: 0.16, flower: 0.05, market: 0, vend: 0.32, scooter: 0.30, works: 0.03, cafe: 0.75, scaffold: 0.03, dumpster: 0.4, art: 0.9 },
  east:     { cart: 0.06, news: 0.04, flower: 0.02, market: 0.09, vend: 0.10, scooter: 0.16, works: 0.07, cafe: 0.4, scaffold: 0.08, dumpster: 1.0, art: 0.4 },
  docks:    { cart: 0, news: 0, flower: 0, market: 0, vend: 0.06, scooter: 0.04, works: 0.10, cafe: 0, scaffold: 0.05, dumpster: 1.6, art: 0 },
  works:    { cart: 0.03, news: 0, flower: 0, market: 0, vend: 0.08, scooter: 0.05, works: 0.12, cafe: 0.2, scaffold: 0.06, dumpster: 1.6, art: 0 },
  suburb:   { cart: 0, news: 0, flower: 0, market: 0, vend: 0, scooter: 0.03, works: 0.03, cafe: 0.3, scaffold: 0, dumpster: 0, art: 0 },
};
// canvas colours: sober downtown, soft in Northgate, loud in the Ostler Quarter and on Lantern Row
const PAL = {
  downtown: ['#1f3a5f', '#7a1f2b', '#1f4d3a', '#2b2d33', '#8a6a2a'], north: ['#6f8f6a', '#b5553c', '#4f7fa3', '#6b3a5b', '#c9a24a'], park: ['#2e6b3a', '#d9a521', '#b3261e', '#2a5d9f'],
  ostler: ['#c0392b', '#d19a1f', '#2f7d4f', '#2a5d9f', '#d9652a'], lantern: ['#c2185b', '#0e8fa8', '#f0b400', '#6a3fb5', '#e03a2f'], east: ['#1f7a78', '#7a5230', '#c9651f', '#4a6076'],
  docks: ['#d9652a', '#e0b020', '#2a4f8f'], works: ['#d9652a', '#e0b020', '#2a4f8f'], suburb: ['#4f7fa3', '#b5553c', '#2e6b3a'],
};
for (const T of [MIX, PAL]) { T.calder = T.downtown; T.strand = Array.isArray(T.lantern) ? T.lantern : { ...T.lantern }; T.saltmarket = T.ostler; }          /* the north borrows its habits from the old town */
if (MIX.strand.cart) { MIX.strand.cart = 0.34; MIX.strand.scooter = 0.4; }
const PAINT = ['#e8e6df', '#1c1c1f', '#b3261e', '#8fc9b5', '#e0b020', '#2a5d9f', '#d9652a', '#5a6b3a'];      // scooters
const TARP = ['#2a4f8f', '#2f6b4a', '#d9652a', '#e6e2d6', '#3a3d42'];
const HARD = new Set(['concrete', 'asphalt', 'gravel', 'parking', 'cobbles', 'plaza']);

export const decoRng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const state = b => b.deco || (b.deco = { n: {}, tint: {} });
// a colour this block has not used yet for this kind of thing
function colour(b, key, pal, rng) { const D = state(b), used = D.tint[key] || (D.tint[key] = []), free = pal.filter(c => !used.includes(c)), c = (free.length ? free : pal)[Math.floor(rng() * (free.length || pal.length))]; used.push(c); return c; }
const count = (b, type) => { const D = state(b); D.n[type] = (D.n[type] || 0) + 1; };

// One side of a block. T: put(type, along, depth, yaw, o), find(halfLength, lo, hi), face (yaw that looks at the road)
export function decoEdge(sim, b, e, T, rng) {
  const M = MIX[b.district] || MIX.downtown, pal = PAL[b.district] || PAL.downtown, D = state(b), { put, find, face } = T, back = face + PI, j = k => (rng() - 0.5) * 2 * k;
  if (e.L < 40 || b.park && !b.lawn) return;
  // stalls: backs to the road, the customer stands on the pavement
  const stalls = [['food_cart', M.cart, 1.5, 0.74], ['newsstand', M.news, 1.75, 0.82], ['flower_stall', M.flower, 1.5, 0.82], ['market_stall', M.market, 1.75, 0.9]].sort(() => rng() - 0.5); let n = 0;
  for (const [type, p, r, depth] of stalls) {
    if (n >= 2 || (D.n[type] || 0) >= 2 || rng() >= p) continue; const s = find(r, 10, e.L - 10); if (s === null) continue;
    if (put(type, s, depth, back + j(0.04), { b: tintOf(colour(b, type, pal, rng)), lens: type === 'newsstand' ? LENS.LAMP : 0 })) { count(b, type); n++; }
  }
  // drinks machines, one or two
  if (rng() < M.vend) { const k = rng() < 0.4 ? 2 : 1, s = find(0.6 * k + 0.3, 8, e.L - 8); if (s !== null) for (let i = 0; i < k; i++) if (put('vending_machine', s + (i - (k - 1) / 2) * 1.14, 0.66, back + j(0.02), { b: tintOf(colour(b, 'vend', PAINT, rng)), lens: LENS.LAMP })) count(b, 'vending_machine'); }
  // scooters parked at an angle
  if (rng() < M.scooter) { const k = 1 + Math.floor(rng() * 3), s = find(k * 0.6 + 0.5, 8, e.L - 8), yaw = face + (rng() < 0.5 ? 0 : PI) + (rng() < 0.5 ? 0.52 : -0.52); if (s !== null) for (let i = 0; i < k; i++) if (put('scooter', s + (i - (k - 1) / 2) * 1.16, 0.84 + j(0.04), yaw + j(0.07), { b: tintOf(colour(b, 'scooter', PAINT, rng)) })) count(b, 'scooter'); }
  // the pavement is up: a steel plate over the trench, the spoil beside it, signs both ways
  if (rng() < M.works) {
    const s = find(5.6, 14, e.L - 14); if (s !== null) {
      put('trench_plate', s + 0.5, 1.5, face + j(0.04)); put('works_pile', s - 2.1, 0.9, face + PI + j(0.15)); put('works_sign', s - 5.0, 0.72, Math.atan2(-e.dx, -e.dz) + j(0.1)); put('works_sign', s + 5.0, 0.72, Math.atan2(e.dx, e.dz) + j(0.1));
      put('barrier_construction', s - 3.9, 0.78, face + PI / 2 + j(0.15)); put('barrier_construction', s + 3.9, 0.78, face - PI / 2 + j(0.15)); for (let i = 0; i < 4; i++) put('traffic_cone', s - 0.7 + i * 0.85 + j(0.15), 0.32 + j(0.08), rng() * 6); count(b, 'works');
    }
  }
}

// The lawn of a park block: a fountain and a sculpture where the paths leave room. spots: the list the trees keep clear of.
export function decoPark(sim, b, l, spots, clear, rng, H) {
  const W = l.x1 - l.x0, Dp = l.z1 - l.z0, flip = rng() < 0.5;
  for (const [type, fx, fz, r] of [['fountain', flip ? 0.27 : 0.73, 0.29, 2.4], ['statue', flip ? 0.73 : 0.27, 0.71, 1.4]]) { const x = l.x0 + W * fx, z = l.z0 + Dp * fz; if (!clear(x, z, r)) continue; if (sim.add(type, x, H, z, type === 'statue' ? Math.atan2(l.x0 + W / 2 - x, l.z0 + Dp / 2 - z) : 0)) { spots.push([x, z, 7]); count(b, type); } }
}

// The rest of a block, once its kerbs are furnished.
export function decoBlock(sim, app, b, rng) {
  const M = MIX[b.district] || MIX.downtown, pal = PAL[b.district] || PAL.downtown, S = app.solids, j = k => (rng() - 0.5) * 2 * k, lots = b.lots || [];
  const N = [[0, 1], [1, 0], [0, -1], [-1, 0]], faceOf = (lot, f) => { const v = lot.volumes[0], hw = v.w / 2, hd = v.d / 2, n = N[f]; return { n, t: [n[1], -n[0]], L: f % 2 ? v.d : v.w, x: lot.x + n[0] * hw, z: lot.z + n[1] * hd, gap: [b.z1 - (lot.z + hd), b.x1 - (lot.x + hw), (lot.z - hd) - b.z0, (lot.x - hw) - b.x0][f] }; };
  // every shop door of the block and the way out of it: nothing may stand within reach of these
  const doors = []; for (const lot of lots) for (const u of lot.units || []) if (u.door) { const m = (u.door.x0 + u.door.x1) / 2; for (const k of [0, 1.2, 2.4]) doors.push([u.ox + u.tx * m + u.nx * k, u.oz + u.tz * m + u.nz * k]); }
  const offDoors = (x, z, r) => !doors.some(d => Math.hypot(d[0] - x, d[1] - z) < r);
  const empty = (x, z, r) => !sim.near(x, z, r, []).some(p => Math.hypot(p.x - x, p.z - z) < r + (p.pole || 0.3));
  // ---- tables in front of cafes: against the glass on a narrow pavement, under a parasol where there is room ----
  for (const lot of lots) for (const u of lot.units || []) {
    if (!/^(cafe|diner|bakery)$/.test(u.kind) || !u.door || u.side || !(u.gap >= 4.5) || rng() >= M.cafe) continue;
    const wide = u.gap >= 5.7, out = wide ? 1.42 : 0.52, half = wide ? 1.35 : 0.95, tint = tintOf(colour(b, 'cafe', pal, rng)), y = S.groundAt(u.x + u.nx * out, u.z + u.nz * out); let n = 0;
    for (const [a, c] of [[0.6, u.door.x0 - 1.1], [u.door.x1 + 1.1, u.W - 0.6]]) for (let s = a + half; s <= c - half && n < 3; s += half * 2 + 0.3 + rng() * 0.6) {
      const x = u.ox + u.tx * s + u.nx * out, z = u.oz + u.tz * s + u.nz * out; if (!empty(x, z, wide ? 1.3 : 0.9)) continue;
      sim.add('bistro_table', x, y, z, rng() * 6); if (wide) sim.add('parasol', x, y, z, rng() * 6, { b: tint });
      for (const d of [-1, 1]) if (rng() < 0.92) sim.add('bistro_chair', x + u.tx * d * 0.62 + u.nx * j(0.05), y, z + u.tz * d * 0.62 + u.nz * j(0.05), Math.atan2(-u.tx * d, -u.tz * d) + j(0.25));
      if (wide && rng() < 0.5) sim.add('bistro_chair', x - u.nx * 0.62, y, z - u.nz * 0.62, Math.atan2(u.nx, u.nz) + j(0.25));
      n++; count(b, 'cafe_set');
    }
  }
  // ---- scaffolding with a pavement shed on a front that has no shops ----
  for (const lot of lots) {
    if (!(lot.floors >= 4) || !(lot.height >= 13) || !(lot.volumes[0].y1 > 9.5) || /shed|warehouse|workshop|house|glass/i.test(lot.style) || rng() >= M.scaffold) continue;
    const fs = [0, 1, 2, 3].map(f => faceOf(lot, f)).filter((F, f) => F.gap > 4.4 && F.gap < 6.3 && F.L > 7 && !(lot.units || []).some(u => u.f === f)); if (!fs.length) continue;
    const F = fs[Math.floor(rng() * fs.length)], k = Math.min(7, Math.floor((F.L - 0.6) / 2.4)), tint = tintOf(TARP[Math.floor(rng() * TARP.length)]), yaw = Math.atan2(F.n[0], F.n[1]); let put = 0;
    for (let i = 0; i < k; i++) { const a = (i - (k - 1) / 2) * 2.4, x = F.x + F.t[0] * a + F.n[0] * 0.72, z = F.z + F.t[1] * a + F.n[1] * 0.72; if (!empty(x, z, 1.5) || S.boxAt(x + F.n[0] * 0.5, S.groundAt(x, z) + 3, z + F.n[1] * 0.5)) continue; if (sim.add('scaffold', x, S.groundAt(x, z), z, yaw, { b: tint })) put++; }
    if (put) count(b, 'scaffold');
  }
  // ---- dumpsters against the back walls, in the yard ----
  { let want = Math.floor(M.dumpster) + (rng() < M.dumpster % 1 ? 1 : 0);
    for (let t = 0; t < 16 && want > 0 && lots.length; t++) {
      const lot = lots[Math.floor(rng() * lots.length)], f = Math.floor(rng() * 4), F = faceOf(lot, f); if (F.gap < 11 || F.L < 5 || lot.open || !/brick|warehouse|shed|tenement|workshop/.test(lot.style) || (lot.units || []).some(u => u.f === f)) continue;      /* plain back walls only: never against a glazed front */
      const a = j(Math.max(0, F.L / 2 - 1.6)), spot = d => [F.x + F.t[0] * (a + d) + F.n[0] * 0.72, F.z + F.t[1] * (a + d) + F.n[1] * 0.72];
      const ok = ([x, z]) => { if (x < b.x0 + SIDEWALK + 3 || x > b.x1 - SIDEWALK - 3 || z < b.z0 + SIDEWALK + 3 || z > b.z1 - SIDEWALK - 3) return false; const y = S.groundAt(x, z); const yd = (b.yards || []).filter(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1).pop(); if (yd && !HARD.has(yd.kind)) return false;
        for (const [u, v] of [[0, 0], [1.05, 0], [-1.05, 0], [0, 0.6], [0, 1.5], [1.05, 1.5], [-1.05, 1.5]]) { const px = x + F.t[0] * u + F.n[0] * v, pz = z + F.t[1] * u + F.n[1] * v; if (S.boxAt(px, y + 0.7, pz) || Math.abs(S.groundAt(px, pz) - y) > 0.2) return false; } return empty(x, z, 1.3) && offDoors(x, z, 2.6); };
      const p = spot(0); if (!ok(p)) continue; sim.add('dumpster', p[0], S.groundAt(p[0], p[1]), p[1], Math.atan2(F.n[0], F.n[1]) + j(0.05)); count(b, 'dumpster'); want--;
      if (rng() < 0.35) { const q = spot(2.15); if (ok(q)) { sim.add('dumpster', q[0], S.groundAt(q[0], q[1]), q[1], Math.atan2(F.n[0], F.n[1]) + j(0.08)); count(b, 'dumpster'); } }
    }
  }
  // ---- an open square: a fountain or a sculpture, turn and turn about ----
  for (const yd of b.yards || []) {
    if (yd.kind !== 'plaza' || rng() >= M.art || b.kind === 'stadium') continue; const spots = app.city.spots || [];
    for (let t = 0; t < 10; t++) {
      const x = t ? yd.x0 + (0.15 + rng() * 0.7) * (yd.x1 - yd.x0) : (yd.x0 + yd.x1) / 2, z = t ? yd.z0 + (0.15 + rng() * 0.7) * (yd.z1 - yd.z0) : (yd.z0 + yd.z1) / 2, y = S.groundAt(x, z);
      if (x < b.x0 + SIDEWALK + 4 || x > b.x1 - SIDEWALK - 4 || z < b.z0 + SIDEWALK + 4 || z > b.z1 - SIDEWALK - 4 || spots.some(q => Math.hypot(q.x - x, q.z - z) < 16) || !empty(x, z, 4) || !offDoors(x, z, 4.5)) continue;
      let free = true; for (let a = 0; a < 16 && free; a++) for (const r of [0, 2.2, 4.4]) { const px = x + Math.sin(a * PI / 8) * r, pz = z + Math.cos(a * PI / 8) * r; if (S.boxAt(px, y + 1, pz) || Math.abs(S.groundAt(px, pz) - y) > 0.15) { free = false; break; } } if (!free) continue;
      const type = (decoBlock.art = (decoBlock.art || 0) + 1) % 2 ? 'statue' : 'fountain'; if (sim.add(type, x, y, z, Math.floor(rng() * 4) * PI / 2)) count(b, type); break;
    }
  }
}
