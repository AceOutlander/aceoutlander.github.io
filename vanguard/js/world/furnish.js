// Puts the street furniture, the trees and the rooftop plant where a real city has them: signals and signs at the
// corners, lights at a spacing, hydrants near the corners, a bus stop on some avenues, trees in pits with gaps where
// one died, clutter where people meet. Every street edge gets its own mix, so no two look alike.
import { SIDEWALK } from './city.js';
import { aveName, stName } from './names.js';
import { LENS } from '../gfx/props.js';
import { decoEdge, decoBlock, decoPark, decoRng } from './deco.js';
import { dressWalls, decoRoof } from './walls.js';

const PI = Math.PI;

export function furnish(sim, app, rng) {
  const base = rng, north = decoRng(5150), dice = z => { rng = z < -1400 ? north : base; };          /* the north rolls its own dice: the old streets keep their furniture where it was */
  const { city, land, buildings } = app, net = app.traffic.net, pick = a => a[Math.floor(rng() * a.length)], j = k => (rng() - 0.5) * 2 * k;
  const add = (type, x, y, z, yaw, o) => sim.add(type, x, y, z, yaw, o);
  const H = 0.15, signals = [], DECO = !(typeof location !== 'undefined' && /[?&]nodeco\b/.test(location.search));      /* ?nodeco: the city without its street decorations, for comparing */
  const WALLS = !(typeof location !== 'undefined' && /[?&]nowalls\b/.test(location.search));      /* ?nowalls: without what world/walls.js hangs on walls and stands on roofs */

  // ---- crossings ----
  for (const n of net.nodes) {
    dice(n.z);
    const near = 1.55;
    for (const [dx, dz] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) {
      // mast-arm signal on the far right corner for traffic heading (dx, dz)
      const rx = -dz, rz = dx, along = dx ? n.hx : n.hz, side = dx ? n.hz : n.hx, x = n.x + dx * (along + near) + rx * (side + near), z = n.z + dz * (along + near) + rz * (side + near);
      if (!inBlock(city, x, z)) continue;
      const axis = dx ? 1 : 0, a = add('traffic_signal', x, H, z, Math.atan2(-dx, -dz)); if (a) signals.push({ p: a, n, axis });
      const w = add('ped_signal', x + dx * 1.5 + rx * 0.2, H, z + dz * 1.5 + rz * 0.2, Math.atan2(-rx, -rz)); if (w) signals.push({ p: w, n, axis: 1 - axis, ped: true });
    }
    for (const [sx, sz] of rng() < 0.5 ? [[-1, -1], [1, 1]] : [[1, -1], [-1, 1]]) {
      const x = n.x + sx * (n.hx + 0.75), z = n.z + sz * (n.hz + 3.3); if (!inBlock(city, x, z)) continue;
      add('street_sign', x, H, z, 0, { a: sim.props.names.get(stName(n.z)), b: sim.props.names.get(aveName(n.x)) });
    }
  }

  // ---- block edges ----
  for (const b of city.blocks) {
    dice(b.cz);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, core = Math.max(0, 1 - Math.hypot(cx - (b.north ? 348 : 0), cz + (b.north ? 1970 : 0)) / 380), K = USE[b.district] || USE.downtown, leafy = b.district === 'suburb'; b.stops = [];
    const edges = [
      { x: b.x0, z: b.z0, dx: 1, dz: 0, ox: 0, oz: -1, L: b.x1 - b.x0, ave: false }, { x: b.x1, z: b.z0, dx: 0, dz: 1, ox: 1, oz: 0, L: b.z1 - b.z0, ave: true },
      { x: b.x1, z: b.z1, dx: -1, dz: 0, ox: 0, oz: 1, L: b.x1 - b.x0, ave: false }, { x: b.x0, z: b.z1, dx: 0, dz: -1, ox: -1, oz: 0, L: b.z1 - b.z0, ave: true },
    ];
    const drng = decoRng((b.i || 0) * 7919 + (b.j || 0) * 104729 + 17);                                  /* the decorations draw their own numbers, so the furniture stays where it was */
    for (const e of edges) {
      const used = [], face = Math.atan2(e.ox, e.oz), free = (s, r) => s - r > 5.5 && s + r < e.L - 5.5 && used.every(u => Math.abs(u[0] - s) > u[1] + r);
      const put = (type, s, depth, yaw = face, o = {}) => add(type, e.x + e.dx * s - e.ox * depth, H, e.z + e.dz * s - e.oz * depth, yaw, o);
      const claim = (s, r) => used.push([s, r]);
      const find = (r, lo = 6, hi = e.L - 6) => { for (let t = 0; t < 14; t++) { const s = lo + rng() * (hi - lo); if (free(s, r)) { claim(s, r); return s; } } return null; };
      // lights: both sides of an avenue, alternating sides of a street
      { const gap = e.ave ? 27 + rng() * 5 : 38 + rng() * 6; for (let s = (e.ave ? 11 : e.oz > 0 ? 10 : 28) + j(2.5); s < e.L - 7; s += gap + j(1.5)) { put('street_light', s, 0.62 + j(0.05)); claim(s, 0.7); } }
      // a bus stop
      if (e.ave && rng() < 0.42 * K.bus) { const s = find(3.2, 14, e.L - 14); if (s !== null) { put('bus_shelter', s, 1.32, face, { a: Math.floor(rng() * 8), lens: LENS.LAMP }); b.stops.push({ x: e.x + e.dx * s, z: e.z + e.dz * s, dx: e.dx, dz: e.dz, ox: e.ox, oz: e.oz }); const t = s + (rng() < 0.5 ? 3.3 : -3.3); if (free(t, 0.05)) { put('litter_bin', t, 0.62, face + j(0.3)); claim(t, 0.45); } } }
      // near the corners: hydrant, letter box, newspapers, a bin
      { const s = 6.2 + rng() * 6; const t = rng() < 0.5 ? s : e.L - s; if (rng() < 0.72 && free(t, 0.4)) { put('fire_hydrant', t, 0.55, face + j(0.15)); claim(t, 1.3); } }
      if (rng() < 0.42 * K.busy) { let s = rng() < 0.5 ? 6.6 + rng() * 4 : e.L - 9.6 - rng() * 4; const n = 1 + Math.floor(rng() * 3); if (free(s + n * 0.28, n * 0.32)) { claim(s + n * 0.28, n * 0.34); for (let k = 0; k < n; k++) put('news_box', s + k * 0.58 + j(0.03), 0.62 + j(0.03), face + PI + j(0.05)); } }
      if (rng() < 0.28) { const s = find(0.4, 6, 16); if (s !== null) put('mailbox', s, 0.6, face + PI + j(0.04)); }
      if (rng() < 0.6 * K.busy) { const s = rng() < 0.5 ? find(0.4, 6, 13) : find(0.4, e.L - 13, e.L - 6); if (s !== null) put('litter_bin', s, 0.62, face + j(0.4)); }
      if (rng() < 0.22) { const s = find(0.6, 6, 14); if (s !== null) put('utility_cabinet', s, 0.62, face + PI); }
      // street works
      if (rng() < 0.05) { const s = find(5.2, 14, e.L - 14); if (s !== null) { for (let k = -1; k <= 1; k++) put('barrier_concrete', s + k * 1.65, 1.0 + j(0.06), face + j(0.05)); put('barrier_construction', s - 3.9, 0.75, face + PI / 2 + j(0.2)); put('barrier_construction', s + 3.9, 0.75, face - PI / 2 + j(0.2)); for (let k = 0; k < 5; k++) put('traffic_cone', s - 3 + k * 1.5 + j(0.3), 0.3 + j(0.12), rng() * 6); } }
      // in front of towers: bollards or planters instead of trees
      const style = rng();
      if (style < (0.12 + core * 0.2) * K.busy) { const s0 = find(6.5, 9, e.L - 9); if (s0 !== null) { if (rng() < 0.55) for (let k = -4; k <= 4; k++) put('bollard', s0 + k * 1.45, 0.5, face); else for (let k = -1; k <= 1; k++) { put('planter', s0 + k * 4.2, 0.72, face); sim.shrub(e.x + e.dx * (s0 + k * 4.2) - e.ox * 0.72, H + 0.5, e.z + e.dz * (s0 + k * 4.2) - e.oz * 0.72, rng); } } }
      // trees, with missing ones
      if (rng() < (e.ave ? 0.82 : 0.6) * K.trees) {
        const orn = e.ave ? rng() < 0.12 : rng() < 0.6, sp = orn ? 'tree_orn_' : 'tree_street_', gap = (orn ? 6.5 + rng() * 2 : 8.5 + rng() * 3) * (leafy ? 1.35 : 1), dens = 0.62 + rng() * 0.36, age = 0.8 + rng() * 0.2;
        for (let s = 7.5 + rng() * 4; s < e.L - 7; s += gap + j(0.9)) {
          if (!free(s, orn ? 0.7 : 0.8)) continue; const alive = rng() < dens; if (!alive && rng() < 0.6) continue; claim(s, orn ? 0.8 : 0.95);
          if (!leafy) put('tree_grate', s, 0.82); if (!alive) continue;                                   // an empty pit, now and then
          const young = rng() < 0.16; put(sp + pick(['a', 'b', 'c']), s, 0.82, rng() * 6.283, { scale: orn ? (young ? 0.62 : 0.8 + rng() * 0.26) : (young ? 0.4 : 0.6 + rng() * 0.2) * age, y: H - 0.02 });
        }
      }
      // between them: seats, cycle stands, meters
      if (rng() < 0.4 * K.busy) { const n = 1 + (rng() < 0.4); for (let k = 0; k < n; k++) { const s = find(1.1, 9, e.L - 9); if (s !== null) put('bench', s, 0.72, face + PI + j(0.02)); } }
      if (rng() < 0.34 * K.busy) { const n = 2 + Math.floor(rng() * 4), s = find(n * 0.45 + 0.2, 9, e.L - 9); if (s !== null) for (let k = 0; k < n; k++) put('bike_rack', s + (k - (n - 1) / 2) * 0.9, 0.78, face + PI / 2 + j(0.02)); }
      if (rng() < 0.7 * K.busy) { const s = find(0.4, 14, e.L - 14); if (s !== null) put('pay_station', s, 0.55, face + PI); }
      if (rng() < 0.12) { const s = find(0.5); if (s !== null) for (let k = 0; k < 2; k++) put('traffic_cone', s + j(0.4), 0.3 + rng() * 0.4, rng() * 6); }
      // stalls, carts, kiosks, scooters, drinks machines, road works (deco.js)
      if (DECO) { const R = rng; rng = drng; decoEdge(sim, b, e, { put, find, face }, drng); rng = R; }
    }

    if (DECO) decoBlock(sim, app, b, drng);

    // ---- a park ----
    if (b.lawn) {
      const l = b.lawn, spots = [], W = l.x1 - l.x0, D = l.z1 - l.z0, clear = (x, z, r) => { const e = Math.min(x - l.x0, l.x1 - x, z - l.z0, l.z1 - z); return Math.abs(e - 5.5) > 1.5 + r && Math.abs(x - (l.x0 + l.x1) / 2) > 1.4 + r && Math.abs(z - (l.z0 + l.z1) / 2) > 1.4 + r && e > 0.6; };
      const plant = (n, sp, r, gap, s0, s1) => { for (let k = 0, t = 0; k < n && t < n * 30; t++) { const x = l.x0 + rng() * W, z = l.z0 + rng() * D; if (!clear(x, z, r) || spots.some(q => Math.hypot(q[0] - x, q[1] - z) < Math.min(gap, q[2] + gap * 0.5))) continue; spots.push([x, z, gap]); add(sp + pick(['a', 'b', 'c']), x, H, z, rng() * 6.283, { scale: s0 + rng() * (s1 - s0) }); k++; } };
      if (DECO) decoPark(sim, b, l, spots, clear, drng, H); plant(13, 'tree_park_', 0.8, 15, 0.62, 1.0); plant(12, 'tree_street_', 0.5, 8, 0.6, 0.95); plant(12, 'tree_orn_', 0.3, 5, 0.7, 1.1);
      // seats, bins and lamps along the loop path
      for (const [x0, z0, dx, dz, L, f] of [[l.x0 + 9, l.z0 + 7.6, 1, 0, W - 18, PI], [l.x0 + 9, l.z1 - 7.6, 1, 0, W - 18, 0], [l.x0 + 7.6, l.z0 + 9, 0, 1, D - 18, -PI / 2], [l.x1 - 7.6, l.z0 + 9, 0, 1, D - 18, PI / 2]])
        for (let s = 3 + rng() * 5; s < L; s += 9 + rng() * 9) { const x = x0 + dx * s, z = z0 + dz * s; if (spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.8) || Math.abs(x - (l.x0 + l.x1) / 2) < 3 || Math.abs(z - (l.z0 + l.z1) / 2) < 3) continue; const k = rng(); if (k < 0.55) { add('bench', x, H + 0.03, z, f + j(0.03)); if (rng() < 0.4) add('litter_bin', x + dx * 1.6, H + 0.03, z + dz * 1.6, 0); } else if (k < 0.85) add('street_light', x, H, z, f, { scale: 0.62 }); else add('litter_bin', x, H + 0.03, z, 0); }
    }
  }

  // ---- the waterfront ----
  dice(0);
  { const r = { ...land.promRect, z1: city.dockZ - 6 }, bridge = z => Math.abs(z - city.zs[4]) < 14, x = r.x0, w = r.x1 - r.x0; for (let z = r.z0 + 12; z < r.z1 - 8; z += 13 + rng() * 9) { if (bridge(z)) continue; const k = rng(); if (k < 0.55) { add('bench', x + 2.2, r.h, z, -PI / 2 + j(0.03)); if (rng() < 0.5) add('bench', x + 2.2, r.h, z + 2.3, -PI / 2 + j(0.03)); if (rng() < 0.5) add('litter_bin', x + 2.1, r.h, z - 1.6, 0); } else if (k < 0.8) { add('planter', x + w * 0.45, r.h, z, PI / 2); sim.shrub(x + w * 0.45, r.h + 0.5, z, rng, PI / 2); } }
    for (let z = r.z0 + 7; z < r.z1 - 6; z += 24 + j(2)) if (!bridge(z)) add('street_light', x + 0.9, r.h, z + j(0.6), PI / 2, { scale: 0.72 });
    for (let z = r.z0 + 10; z < r.z1 - 6; z += 9 + rng() * 5) if (rng() < 0.72 && !bridge(z)) { add('tree_grate', x + w - 3.4, r.h, z, 0); add('tree_street_' + pick(['a', 'b', 'c']), x + w - 3.4, r.h, z, rng() * 6.283, { scale: 0.6 + rng() * 0.25 }); } }

  // ---- roofs ----
  let boards = 0;
  for (const b of buildings.list) {
    dice(b.z);
    if (b.spec.roof || b.style === 'shed') continue; const brick = b.style === 'brickBlock' || b.style === 'tenement' || b.style === 'warehouse';
    b.volumes.forEach((vol, vi) => {
      const top = b.volumes[vi + 1], y = b.base + vol.y1 - (vol.last ? b.parapet - 0.25 : 0), hw = vol.w / 2 - 1.2, hd = vol.d / 2 - 1.2, taken = top ? [[0, 0, top.w / 2 + 0.6, top.d / 2 + 0.6]] : [];
      const fits = (x, z, a, c) => Math.abs(x) + a < hw && Math.abs(z) + c < hd && taken.every(t => Math.abs(t[0] - x) > t[2] + a || Math.abs(t[1] - z) > t[3] + c);
      const seat = (type, a, c, yaw = 0, near = 0, o = {}) => { for (let t = 0; t < 12; t++) { const x = near ? (rng() < 0.5 ? -1 : 1) * (hw - a - 0.4) * (0.75 + rng() * 0.25) : j(hw - a), z = j(hd - c); if (hw - a < 0 || hd - c < 0 || !fits(x, z, a, c)) continue; taken.push([x, z, a + 0.5, c + 0.5]); return add(type, b.x + x, y, b.z + z, yaw, { ...o, on: b }); } return null; };
      if (!vol.last) { if (rng() < 0.4) seat('roof_vent_stack', 0.8, 0.3); return; }
      const area = vol.w * vol.d, q = () => Math.floor(rng() * 4) * PI / 2;
      // a billboard on some of the middling roofs, over an avenue
      if (b.floors >= 4 && b.floors <= 15 && vol.d > 18 && vol.w > 12 && rng() < 0.34 && (boards < 60 || b.z < -1400)) { const s = b.x > blockCentre(city, b.x) ? 1 : -1; const x = s * (hw - 1.6); taken.push([x - s * 1.5, 0, 3, 8]); add('billboard_roof', b.x + x, y, b.z + j(1), s * PI / 2, { on: b, lens: LENS.LAMP }); if (b.z > -1400) boards++; }
      if (b.floors > 0) seat('roof_hut', 1.8, 2.4, q());
      if (brick && b.floors < 15 && rng() < 0.75) seat('roof_water_tank', 2.3, 2.3, q());
      if (b.floors > 16) { const n = rng() < 0.4 ? 2 : 1; for (let k = 0; k < n; k++) seat('roof_cooling_tower', 2.4, 2.2, q()); }
      // air handlers stand in line
      { const n = Math.min(5, 1 + Math.floor(area / 320 + rng() * 2)), yaw = rng() < 0.5 ? 0 : PI / 2, a = yaw ? 1 : 1.95, c = yaw ? 1.95 : 1, x0 = j(Math.max(0, hw - 5)), z0 = j(Math.max(0, hd - 5)); for (let k = 0; k < n; k++) { const x = x0 + (yaw ? k * 3.1 : 0), z = z0 + (yaw ? 0 : k * 3.1); if (fits(x, z, a, c)) { taken.push([x, z, a + 0.6, c + 0.6]); add('roof_hvac', b.x + x, y, b.z + z, yaw + (rng() < 0.12 ? PI : 0), { on: b }); } } }
      if (rng() < (b.floors > 20 ? 0.5 : 0.16)) seat('roof_antenna', 1.3, 1.2, q());
      if (rng() < 0.3) seat('roof_dish', 1, 1, PI * 0.8 + j(0.3));
      for (let k = Math.floor(rng() * 3 + area / 500); k > 0; k--) seat(pick(['roof_vent_gooseneck', 'roof_vent_mushroom', 'roof_vent_turbine', 'roof_vent_stack']), 0.7, 0.5, q());
      if (b.floors > 12 && rng() < 0.35) for (let u = -hw + 2; u < hw - 1; u += 5 + rng() * 0.01) for (const s of [-1, 1]) add('roof_parapet_light', b.x + u, y + b.parapet, b.z + s * (vol.d / 2 - 0.15), s > 0 ? 0 : PI, { on: b, lens: LENS.LAMP });
      if (WALLS) decoRoof(sim, app, b, y, { taken, fits, hw, hd });      /* what the roof is used for: a garden, a pool, a bar... (world/walls.js) */
    });
    // big screens on the walls of a few towers
    for (let n = b.spec.screens ? b.spec.screens * 2 : b.floors >= 7 && Math.min(Math.hypot(b.x, b.z), Math.hypot(b.x - 348, b.z + 1970)) < 260 && rng() < 0.34 ? 1 : 0; n > 0; n--) if (b.spec.screens) {
      const f = (n * 2 + 1 + b.index) % 4, a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][f], nx = Math.round(Math.sin(a)), nz = Math.round(Math.cos(a)), v = b.volumes[0], L = f % 2 ? v.d : v.w, y = b.base + b.groundH + b.floorH * (0.2 + rng()) ; if (L > 11 && y + 5 < b.base + v.y1) add('screen_wall', b.x + nx * (v.w / 2 + 0.02) + nz * j(Math.max(0, L / 2 - 6)), y, b.z + nz * (v.d / 2 + 0.02) + nx * j(Math.max(0, L / 2 - 6)), a, { on: b, lens: LENS.LAMP });
    } else { const s = b.x > blockCentre(city, b.x) ? 1 : -1, y = b.base + b.groundH + b.floorH * (1 + Math.floor(rng() * 3)) + 0.2, v = b.volumes[0]; if (v.d > 11 && y + 5 < b.base + v.y1) add('screen_wall', b.x + s * (v.w / 2 + 0.02), y, b.z + j(Math.max(0, v.d / 2 - 6)), s * PI / 2, { on: b, lens: LENS.LAMP }); }
  }
  if (WALLS) dressWalls(sim, app);
  return signals;
}

const inBlock = (city, x, z) => { const b = city.blockAt(x, z); return !!b && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; };
// how busy the pavements of each district are
const USE = { calder: { bus: 1, busy: 1.1, trees: 0.9 }, strand: { bus: 1, busy: 1.3, trees: 0.35 }, saltmarket: { bus: 0.7, busy: 0.9, trees: 0.7 }, downtown: { bus: 1, busy: 1, trees: 1 }, north: { bus: 0.9, busy: 0.7, trees: 1.15 }, park: { bus: 0.6, busy: 0.5, trees: 1.2 }, ostler: { bus: 0.6, busy: 0.8, trees: 0.45 }, lantern: { bus: 1, busy: 1.3, trees: 0.7 }, suburb: { bus: 0.25, busy: 0.05, trees: 1.3 }, east: { bus: 0.7, busy: 0.5, trees: 0.5 }, docks: { bus: 0.2, busy: 0.1, trees: 0.05 }, works: { bus: 0.4, busy: 0.15, trees: 0.15 } };
const blockCentre = (city, x) => (Math.floor((x - city.xs[0]) / city.blockW) + 0.5) * city.blockW + city.xs[0];
export { SIDEWALK };
