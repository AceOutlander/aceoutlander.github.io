// Walls, signs and rooftops: what makes one house front and one roof different from the next.
// Painted and pasted things (murals, graffiti, posters, ivy) are flat pieces drawn from one picture (gfx/wallart.js).
// They only go on wall that is blank: the ground floor of a front with no shops and no ground-floor windows, between
// the pavement and the first window sills, clear of doors, roller shutters, pipes and steps. Never over a window.
// Things with a shape (window air conditioners, flower boxes, washing lines, small balconies, hanging signs, neon,
// flags, banners; on roofs garden beds, pools, bars, helipads, solar panels, greenhouses, pigeon lofts, strings of
// lamps) are props like the street furniture: they break, burn and fall with the house they are on.
// Every district has its own mix (WMIX, RMIX), its own pictures and its own colours.
import * as THREE from 'three/webgpu';
import { LENS, tintOf } from '../gfx/props.js';
import { ART, wallArtTexture, wallArtMaterial } from '../gfx/wallart.js';
import { decoRng } from './deco.js';

const PI = Math.PI, YAW = [0, PI / 2, PI, -PI / 2], BIN = 0.25;
// per blank wall: a mural, graffiti, posters, ivy; per house: the habit of its windows (air conditioners, flower boxes, washing, balconies);
// per shop: a hanging sign, neon; per house front: a row of flags or banners
export const WMIX = {
  downtown: { mural: 0.55, tag: 0.25, poster: 0.5, ivy: 0.05, ac: 0.10, box: 0.14, laundry: 0, balcony: 0.16, sign: 0.22, neon: 0.22, flag: 0.22, banner: 0.24 },
  north:    { mural: 0.5, tag: 0.08, poster: 0.2, ivy: 0.5, ac: 0.06, box: 0.5, laundry: 0.05, balcony: 0.3, sign: 0.4, neon: 0.06, flag: 0.16, banner: 0.08 },
  park:     { mural: 0.5, tag: 0.05, poster: 0.2, ivy: 0.6, ac: 0, box: 0.4, laundry: 0, balcony: 0.2, sign: 0.3, neon: 0, flag: 0.3, banner: 0.2 },
  ostler:   { mural: 0.65, tag: 0.7, poster: 0.6, ivy: 0.25, ac: 0.3, box: 0.25, laundry: 0.3, balcony: 0.12, sign: 0.5, neon: 0.2, flag: 0.06, banner: 0.05 },
  lantern:  { mural: 0.65, tag: 0.5, poster: 0.8, ivy: 0.05, ac: 0.2, box: 0.08, laundry: 0.12, balcony: 0.08, sign: 0.3, neon: 0.65, flag: 0.1, banner: 0.3 },
  east:     { mural: 0.45, tag: 0.8, poster: 0.5, ivy: 0.15, ac: 0.35, box: 0.1, laundry: 0.3, balcony: 0.06, sign: 0.3, neon: 0.25, flag: 0.05, banner: 0.05 },
  docks:    { mural: 0.35, tag: 0.9, poster: 0.25, ivy: 0.1, ac: 0.15, box: 0, laundry: 0.05, balcony: 0, sign: 0.1, neon: 0.1, flag: 0.05, banner: 0 },
  works:    { mural: 0.35, tag: 0.8, poster: 0.3, ivy: 0.15, ac: 0.15, box: 0, laundry: 0.05, balcony: 0, sign: 0.1, neon: 0.1, flag: 0.03, banner: 0 },
  suburb:   { mural: 0.2, tag: 0.05, poster: 0.1, ivy: 0.5, ac: 0.05, box: 0.3, laundry: 0.1, balcony: 0.1, sign: 0.3, neon: 0.03, flag: 0.2, banner: 0 },
};
// what a roof is used for; the rest of the chance is a roof left as it was. heli: only on towers
export const RMIX = {
  downtown: { heli: 0.5, garden: 0.1, pool: 0.14, bar: 0.2, solar: 0.2, green: 0.04, coop: 0, lights: 0.05 },
  north:    { heli: 0.3, garden: 0.25, pool: 0.12, bar: 0.08, solar: 0.15, green: 0.15, coop: 0.03, lights: 0.07 },
  park:     { heli: 0, garden: 0.3, pool: 0.1, bar: 0.15, solar: 0.1, green: 0.2, coop: 0, lights: 0.05 },
  ostler:   { heli: 0, garden: 0.15, pool: 0.02, bar: 0.12, solar: 0.08, green: 0.08, coop: 0.22, lights: 0.12 },
  lantern:  { heli: 0.2, garden: 0.08, pool: 0.1, bar: 0.3, solar: 0.1, green: 0.02, coop: 0.05, lights: 0.15 },
  east:     { heli: 0, garden: 0.12, pool: 0, bar: 0.05, solar: 0.2, green: 0.06, coop: 0.15, lights: 0.08 },
  docks:    { heli: 0, garden: 0.02, pool: 0, bar: 0, solar: 0.25, green: 0, coop: 0.05, lights: 0.03 },
  works:    { heli: 0, garden: 0.02, pool: 0, bar: 0, solar: 0.3, green: 0.02, coop: 0.05, lights: 0.03 },
  suburb:   { heli: 0, garden: 0.15, pool: 0.05, bar: 0, solar: 0.25, green: 0.1, coop: 0.03, lights: 0.03 },
};
const MURALS = { downtown: [2, 9, 11, 0], north: [10, 3, 11, 5], park: [10, 6, 3], ostler: [4, 2, 3, 8, 1], lantern: [8, 1, 9, 11, 6], east: [4, 7, 2, 0, 6], docks: [7, 5, 4], works: [4, 7, 2, 0], suburb: [10, 3] };
const SPRAY = {
  downtown: ['#e8e6df', '#d7263d', '#2a5d9f', '#1c1c1f'], north: ['#e8e6df', '#6f8f6a', '#4f7fa3'], park: ['#e8e6df', '#2e6b3a'], ostler: ['#e0462f', '#f0b400', '#e8e6df', '#2f7d4f', '#d9652a'],
  lantern: ['#ff2e88', '#19c3e6', '#ffd000', '#8a5bff', '#e8e6df'], east: ['#19a39f', '#f08a24', '#e8e6df', '#c0392b'], docks: ['#f08a24', '#e0b020', '#e8e6df', '#2a4f8f'], works: ['#f08a24', '#e0b020', '#e8e6df', '#c0392b'], suburb: ['#e8e6df', '#4f7fa3'],
};
const CLOTH = {
  downtown: ['#1f3a5f', '#7a1f2b', '#1f4d3a', '#8a6a2a', '#b3541e'], north: ['#6f8f6a', '#b5553c', '#4f7fa3', '#6b3a5b', '#c9a24a'], park: ['#2e6b3a', '#d9a521', '#b3261e', '#2a5d9f'], ostler: ['#c0392b', '#d19a1f', '#2f7d4f', '#2a5d9f', '#d9652a'],
  lantern: ['#c2185b', '#0e8fa8', '#f0b400', '#6a3fb5', '#e03a2f'], east: ['#1f7a78', '#7a5230', '#c9651f', '#4a6076'], docks: ['#d9652a', '#e0b020', '#2a4f8f'], works: ['#d9652a', '#e0b020', '#2a4f8f'], suburb: ['#4f7fa3', '#b5553c', '#2e6b3a'],
};
const NEON = { lantern: ['#ff2e88', '#19c3ff', '#ffc400', '#8a5bff', '#ff5a1f', '#3dff8a'], downtown: ['#ff3b3b', '#2ea8ff', '#ffb300', '#ffffff'], ostler: ['#ff5a1f', '#ffc400', '#ff3b3b'], east: ['#19e0c8', '#ff5a1f', '#ff3b6b'] }, NEON_ANY = ['#ff3b3b', '#2ea8ff', '#ffb300', '#3dff8a'];
const FLOWER = ['#d7263d', '#f2c230', '#f4f1e8', '#e86a92', '#7b4bb0', '#f08a24'], WASH = ['#4f7fa3', '#b5553c', '#2e6b3a', '#c9a24a', '#6b3a5b', '#1f7a78'];
const FR = [[0, 1, -1, 1, 1, 0], [1, 0, 1, 1, 0, -1], [0, -1, 1, -1, -1, 0], [-1, 0, -1, -1, 0, 1]];          /* outward normal, the corner the wall starts at, the way it runs (to the right as seen from outside) */
const frame = (b, f) => { const [nx, nz, sx, sz, tx, tz] = FR[f]; return { f, nx, nz, tx, tz, ax: b.x + sx * b.w / 2, az: b.z + sz * b.d / 2, len: f % 2 ? b.d : b.w }; };
const lin = h => new THREE.Color(h).toArray();
export const districtOf = (app, b) => b.district || (b._dist !== undefined ? b._dist : (b._dist = app.city.districtOf(b.x, b.z) || ''));
const pick = (a, r) => a[Math.floor(r() * a.length) % a.length];

/* the north borrows its habits from the old town */
for (const T of [WMIX, RMIX, MURALS, SPRAY, CLOTH, NEON]) { T.calder = T.calder || T.downtown; T.strand = T.strand || T.lantern || T.downtown; T.saltmarket = T.saltmarket || T.ostler || T.downtown; }

// ---- what dress.js has bolted on: where it stands on the ground floor (g, quarter metres along the wall) and which window bays it fills (c) ----
function occupancy(list) {
  const geos = new Map(); for (const b of list) for (const [g, s, n] of b.parts || []) { if (!g || !g.index || !g.attributes) continue; let o = geos.get(g); if (!o) geos.set(g, o = []); o.push([s, s + n, b]); }
  for (const [g, R] of geos) {
    R.sort((a, c) => a[0] - c[0]); const P = g.attributes.position.array, I = g.index.array; let r = 0;
    for (let t = 0; t < I.length; t += 3) {
      const i = I[t]; while (r < R.length && i >= R[r][1]) r++; if (r >= R.length) break; if (i < R[r][0]) continue; const b = R[r][2], O = b._occ || (b._occ = { g: [], c: [] });
      const y0 = Math.min(P[i * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]) - b.base, y1 = Math.max(P[i * 3 + 1], P[I[t + 1] * 3 + 1], P[I[t + 2] * 3 + 1]) - b.base, top = blankTop(b);
      for (let f = 0; f < 4; f++) {
        const F = frame(b, f); let d0 = 1e9, d1 = -1e9, u0 = 1e9, u1 = -1e9; for (let k = 0; k < 3; k++) { const v = I[t + k] * 3, dx = P[v] - F.ax, dz = P[v + 2] - F.az, d = dx * F.nx + dz * F.nz, u = dx * F.tx + dz * F.tz; if (d < d0) d0 = d; if (d > d1) d1 = d; if (u < u0) u0 = u; if (u > u1) u1 = u; }
        if (d0 < -0.35 || d1 > 2.6 || d1 < 0.035 || u1 < 0 || u0 > F.len) continue;
        if (y0 < top) { const G = O.g[f] || (O.g[f] = new Uint8Array(Math.ceil(F.len / BIN) + 1)); for (let q = Math.max(0, Math.floor((u0 - 0.15) / BIN)); q <= Math.min(G.length - 1, Math.floor((u1 + 0.15) / BIN)); q++) G[q] = 1; }
        if (d1 > 0.3 && b.floors > 0) { const n = Math.max(1, Math.round(F.len / b.bayW)), w = F.len / n, C = O.c[f] || (O.c[f] = new Uint8Array(n * b.floors)), fl = Math.floor(((y0 + y1) / 2 - b.groundH) / b.floorH); if (fl >= 0 && fl < b.floors) for (let q = Math.max(0, Math.floor(u0 / w)); q <= Math.min(n - 1, Math.floor(u1 / w)); q++) C[fl * n + q] = 1; }
      }
    }
  }
}
// the blank wall of a ground floor ends a hand under the first window sills
const blankTop = b => Math.min(9, (b.floors > 0 ? b.groundH + b.sill : b.groundH + b.parapet) - 0.2);
const isBlank = (b, f) => !(b.units || []).some(u => u.f === f) && (b.noShops || !b.st.groundGlass);

export function dressWalls(sim, app) {
  const city = app.city, B = app.buildings, S = app.solids, list = B.list.filter(b => WMIX[districtOf(app, b)] && !b.spec.roof && !/^house/.test(b.style));
  occupancy(list);
  const chunks = new Map(), art = [], stats = { mural: 0, tag: 0, poster: 0, ivy: 0, props: {}, byDistrict: {} }, murals = [];
  const tally = (d, k) => { const o = stats.byDistrict[d] || (stats.byDistrict[d] = {}); o[k] = (o[k] || 0) + 1; };
  const chunk = b => { const k = Math.floor(b.x / 232) + ',' + Math.floor(b.z / 205); let c = chunks.get(k); if (!c) chunks.set(k, c = { pos: [], nor: [], uv: [], kc: [], wd: [], idx: [], recs: [] }); return c; };
  // one flat piece on face F of b from (u0, y0) to (u1, y1), showing the part r of the picture
  const quad = (b, F, u0, y0, u1, y1, r, col, off, kind, id, flip = false) => {
    const c = chunk(b), base = c.pos.length / 3, ua = flip ? r[2] : r[0], ub = flip ? r[0] : r[2];
    for (const [u, y, tu, tv] of [[u0, y0, ua, r[3]], [u1, y0, ub, r[3]], [u1, y1, ub, r[1]], [u0, y1, ua, r[1]]]) { c.pos.push(F.ax + F.tx * u + F.nx * off, b.base + y, F.az + F.tz * u + F.nz * off); c.nor.push(F.nx, 0, F.nz); c.uv.push(tu, tv); c.kc.push(...col); c.wd.push(-1e5, 0, u, y); }
    c.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); c.recs.push([b, F.f, base]);
    art.push({ kind, id, b: b.index, f: F.f, u0, y0, u1, y1, x: F.ax + F.tx * (u0 + u1) / 2, z: F.az + F.tz * (u0 + u1) / 2 }); stats[kind]++; tally(districtOf(app, b), kind);
  };
  const put = (type, b, F, u, y, o = {}, off = 0.01) => {
    const x = F.ax + F.tx * u + F.nx * off, z = F.az + F.tz * u + F.nz * off; if (S.boxAt(x + F.nx * 0.6, b.base + y + 0.3, z + F.nz * 0.6)) return null;
    const p = sim.add(type, x, b.base + y, z, YAW[F.f], { ...o, on: b }); if (p) { p.wall = true; stats.props[type] = (stats.props[type] || 0) + 1; tally(districtOf(app, b), type); } return p;
  };
  const screens = sim.list.filter(p => p.type === 'screen_wall' || p.type === 'billboard_roof'), screenAt = (x, y, z) => screens.some(p => Math.hypot(p.x - x, p.z - z) < 6.5 && Math.abs(p.y + 2.5 - y) < 6.5);
  const open = (b, F, u, y, out) => !S.boxAt(F.ax + F.tx * u + F.nx * out, b.base + y, F.az + F.tz * u + F.nz * out);

  for (const b of list) {
    const d = districtOf(app, b), M = WMIX[d], rng = decoRng(b.index * 9973 + 4099), O = b._occ || { g: [], c: [] }, j = k => (rng() - 0.5) * 2 * k, blk = city.blockAt(b.x, b.z), mem = blk ? (blk.walls || (blk.walls = { tint: [], n: {} })) : { tint: [], n: {} };
    const fresh = pal => { const free = pal.filter(c => !mem.tint.includes(c)), c = pick(free.length ? free : pal, rng); mem.tint.push(c); if (mem.tint.length > 6) mem.tint.shift(); return c; };

    // ---- the blank ground-floor walls: paint, paper and ivy ----
    if (!b.gone) for (let f = 0; f < 4; f++) {
      if (!isBlank(b, f)) continue; const F = frame(b, f), top = blankTop(b), G = O.g[f]; if (F.len < 3) continue;
      const gy = S.groundAt(F.ax + F.tx * F.len / 2 + F.nx * 0.7, F.az + F.tz * F.len / 2 + F.nz * 0.7) - b.base; if (gy < -0.3 || gy > 0.8) continue;
      // free: no dress there, nothing solid in front of it, the ground where we think it is, room to stand back and look
      const nb = Math.floor(F.len / BIN), free = new Uint8Array(nb);
      for (let q = 0; q < nb; q++) { const u = (q + 0.5) * BIN; if (u < 0.35 || u > F.len - 0.35 || (G && G[q])) continue; if (q % 2 === 0 || !free[q - 1]) { const x = F.ax + F.tx * u, z = F.az + F.tz * u; if (!open(b, F, u, gy + 0.6, 0.6) || !open(b, F, u, gy + 2.2, 0.6) || !open(b, F, u, gy + 1.2, 1.3) || !open(b, F, u, gy + 1.5, 2.6) || Math.abs(S.groundAt(x + F.nx * 0.6, z + F.nz * 0.6) - b.base - gy) > 0.3) continue; if (sim.near(x + F.nx, z + F.nz, 2.4, []).some(p => p.type === 'scaffold')) continue; } free[q] = 1; }
      let q = 0, painted = false; const used = new Set();
      while (q < nb) {
        if (!free[q]) { q++; continue; } let e = q; while (e < nb && free[e]) e++; const u0 = q * BIN, u1 = e * BIN; q = e; let cur = u0 + 0.2 + rng() * 0.4;
        while (u1 - cur > 1.2) {
          const room = u1 - cur, r = rng(), H = top - gy;
          if (room > 4.4 && H > 3.2 && r < M.mural && !painted && !(mem.n.mural >= 2)) {
            let h = Math.min(H - 0.55, 5.4), w = Math.min(h * ART.muralAspect, room - 0.3, 9.5); h = w / ART.muralAspect; const x = F.ax + F.tx * (cur + w / 2), z = F.az + F.tz * (cur + w / 2);
            const ids = (MURALS[d] || MURALS.downtown).filter(i => !murals.some(m => m.id === i && Math.hypot(m.x - x, m.z - z) < 330));
            if (h >= 2.6 && ids.length && !sim.near(x + F.nx, z + F.nz, 2, []).some(p => p.type === 'dumpster')) { const id = pick(ids, rng), y0 = gy + 0.42 + rng() * Math.max(0, H - 0.55 - h) * 0.3; quad(b, F, cur, y0, cur + w, y0 + h, ART.mural[id], [0.96, 0.95, 0.93], 0.04, 'mural', id); murals.push({ id, x, z }); painted = true; mem.n.mural = (mem.n.mural || 0) + 1; cur += w + 0.5 + rng(); continue; }
          }
          if (r < M.tag) { const w = Math.min(room - 0.2, 1.5 + rng() * 1.6), h = w / 2, y0 = gy + 0.6 + rng() * Math.max(0, Math.min(1.4, H - h - 0.8)); if (used.size > 14) used.clear(); let id = Math.floor(rng() * 16); while (used.has(id)) id = (id + 1) % 16; used.add(id); if (y0 + h < top - 0.05) quad(b, F, cur, y0, cur + w, y0 + h, ART.tag[id], lin(pick(SPRAY[d] || SPRAY.downtown, rng)), 0.035, 'tag', id); cur += w + 1 + rng() * 4.5; continue; }
          if (r < M.tag + M.poster * 0.3 && H > 2.3) { const n = Math.min(Math.floor(room / 0.62), 2 + Math.floor(rng() * 4)), first = Math.floor(rng() * 16), y0 = gy + 1.0 + rng() * Math.min(0.5, H - 2.2); for (let k = 0; k < n; k++) quad(b, F, cur + k * 0.6, y0 + j(0.03), cur + k * 0.6 + 0.56, y0 + 0.84 + j(0.03), ART.poster[(first + k * 5) % 16], [0.93, 0.92, 0.9], 0.035 + (k % 2) * 0.004, 'poster', (first + k * 5) % 16); cur += n * 0.6 + 1 + rng() * 5; continue; }
          if (r < M.tag + M.poster * 0.3 + M.ivy * 0.5 && room > 2.2 && H > 2.2) { const s = Math.min(room - 0.1, H - 0.05, 2.6 + rng() * 3.6), tone = 0.8 + rng() * 0.35; quad(b, F, cur, gy - 0.04, cur + s, gy - 0.04 + s, ART.ivy[Math.floor(rng() * 4)], [tone, tone * (0.95 + rng() * 0.1), tone * 0.9], 0.05, 'ivy', 0, rng() < 0.5); cur += s + 0.5 + rng() * 2; continue; }
          cur += 2.5 + rng() * 5;
        }
      }
    }

    // ---- a front with ground-floor windows and no shops: a poster or two on the piers between the windows, where those are wide enough ----
    if (!b.gone && b.st.groundGlass && !b.noShops && b.marginX >= 0.72) for (let f = 0; f < 4; f++) {
      if ((b.units || []).some(u => u.f === f) || rng() >= M.poster * 0.5) continue; const F = frame(b, f), n = Math.max(1, Math.round(F.len / b.bayW)), w = F.len / n, G = O.g[f], gy = S.groundAt(F.ax + F.tx * F.len / 2 + F.nx * 0.7, F.az + F.tz * F.len / 2 + F.nz * 0.7) - b.base; if (gy < -0.3 || gy > 0.5 || n < 2) continue;
      for (let k = 1 + Math.floor(rng() * 3), m = 0; k < n && m < 3; k += 2 + Math.floor(rng() * 5)) { const u = k * w, q = Math.floor(u / BIN); if ((G && (G[q] || G[q - 1] || G[q + 1])) || !open(b, F, u, gy + 1.5, 0.6) || !open(b, F, u, gy + 1.5, 2.2)) continue; const id = Math.floor(rng() * 16), y0 = gy + 1.15 + rng() * 0.3; quad(b, F, u - 0.28, y0, u + 0.28, y0 + 0.84, ART.poster[id], [0.93, 0.92, 0.9], 0.035, 'poster', id); m++; }
    }

    // ---- windows of the houses people live in: one habit per house ----
    const st = b.style, homey = (b.homes || st === 'tenement' || st === 'apartment') && !/glassTower|stripOffice|shed|warehouse|workshop/.test(st), v0 = b.volumes[0];
    if (homey && b.floors > 0) {
      let kind = null, acc = 0; const r = rng(); for (const k of ['ac', 'box', 'laundry', 'balcony']) { acc += M[k]; if (r < acc) { kind = k; break; } }
      const share = 0.07 + rng() * 0.2, cap = kind === 'balcony' ? 8 : 14, tint = tintOf(pick(FLOWER, rng)); let n0 = 0;
      for (let f = 0; f < 4; f++) {
        const F = frame(b, f), n = Math.max(1, Math.round(F.len / b.bayW)), w = F.len / n, C = O.c[f], shop = (b.units || []).some(u => u.f === f); if (!open(b, F, F.len / 2, b.groundH + 1.5, 2.4)) continue;
        for (let fl = 0; fl < Math.min(b.floors, 9); fl++) for (let i = 0; i < n; i++) {
          const yf = b.groundH + fl * b.floorH, uc = (i + 0.5) * w, taken = C && C[fl * n + i]; if (yf + b.floorH > v0.y1 + 0.01 || n0 >= cap) continue;
          if (taken) { if (st === 'apartment' && rng() < 0.3) { if (rng() < 0.7) put('roof_pots', b, F, uc + j(w * 0.25), yf + 0.07, { b: tintOf(pick(FLOWER, rng)) }, 0.5 + rng() * 0.45); else put('wall_laundry', b, F, uc, yf + 0.3, { b: tintOf(pick(WASH, rng)) }, 0.5); n0++; } continue; }
          if (!kind || rng() >= share) continue; const x = F.ax + F.tx * uc, z = F.az + F.tz * uc; if (screenAt(x, b.base + yf + 1, z)) continue;
          if (kind === 'ac') put('wall_ac', b, F, uc + (rng() < 0.5 ? -1 : 1) * Math.max(0, w / 2 - b.marginX - 0.42) * 0.8, yf + b.sill - 0.02);
          else if (kind === 'box') put('wall_box', b, F, uc, yf + b.sill - 0.2, { b: rng() < 0.7 ? tint : tintOf(pick(FLOWER, rng)) });
          else if (kind === 'laundry') { if (fl === 0) continue; put('wall_laundry', b, F, uc, yf + b.sill - 0.99, { b: tintOf(pick(WASH, rng)) }); }
          else { if (fl === 0 && shop) continue; put('wall_balcony', b, F, uc, yf + 0.02, { b: tint }); }
          n0++;
        }
      }
    }

    // ---- shop fronts: a sign that hangs out over the pavement, neon over the door ----
    const placed = [], clear = (u, y, f, r = 1.3) => !placed.some(p => p[2] === f && Math.abs(p[0] - u) < r && Math.abs(p[1] - y) < 3.4);
    for (const u of b.units || []) {
      if (u.side || u.shop === undefined || u.open === false || !(u.gap >= 3.2) || u.vol !== v0) continue; const F = frame(b, u.f), n = Math.max(1, Math.round(F.len / b.bayW)), w = F.len / n, C = O.c[u.f];
      if (rng() < M.sign) { const us = u.u0 - 0.1, y = b.floors > 0 ? Math.min(b.shopH - 0.15, b.groundH + b.sill - 1.1) : b.shopH - 0.95; if (us > 1.2 && us < F.len - 1.2 && clear(us, y, u.f, 3.2)) { if (put(rng() < 0.5 ? 'wall_sign_a' : 'wall_sign_b', b, F, us, y, { b: tintOf(fresh(CLOTH[d] || CLOTH.downtown)) })) placed.push([us, y, u.f]); } }
      if (rng() < M.neon && b.floors > 0 && b.groundH + 2.7 < v0.y1 && b.marginX >= 0.2) {
        const k = Math.max(1, Math.min(n - 1, Math.round((u.u0 + u.u1) / 2 / w))), ub = k * w, y = b.groundH + 0.28; if (n < 2 || (C && (C[k - 1] || C[k])) || !clear(ub, y, u.f, 2) || screenAt(F.ax + F.tx * ub, b.base + y, F.az + F.tz * ub)) continue;
        const pier = b.marginX * 2, type = pier >= 1.62 && rng() < 0.5 ? 'wall_neon_b' : pier >= 1.32 && rng() < 0.6 ? 'wall_neon_c' : 'wall_neon_a';
        if (put(type, b, F, ub, y, { b: tintOf(fresh(NEON[d] || NEON_ANY)), lens: LENS.LAMP })) placed.push([ub, y, u.f]);
      }
    }
    // ---- a row of flags or banners along a front that has shops ----
    { const fs = [...new Set((b.units || []).filter(u => !u.side && u.gap >= 4 && u.vol === v0).map(u => u.f))], r = rng();
      if (fs.length && b.floors > 0 && b.marginX >= 0.2 && (r < M.flag + M.banner)) {
        const ban = r >= M.flag && b.groundH + 3.7 < v0.y1 - (b.volumes.length > 1 ? 0 : b.parapet - 0.6), f = pick(fs, rng), F = frame(b, f), n = Math.max(1, Math.round(F.len / b.bayW)), w = F.len / n, C = O.c[f], tint = tintOf(fresh(CLOTH[d] || CLOTH.downtown));
        const step = Math.max(1, Math.round((ban ? 5.5 : 7.5) / w)), y = b.groundH + (ban ? 0.34 : 0.5); let m = 0;
        if (r < M.flag || ban) for (let k = 1 + Math.floor(rng() * step); k < n && m < 7; k += step) { const ub = k * w; if ((C && (C[k - 1] || C[k])) || !clear(ub, y, f, 1.6) || screenAt(F.ax + F.tx * ub, b.base + y, F.az + F.tz * ub)) continue; if (put(ban ? 'wall_banner' : 'wall_flag', b, F, ub, y, { b: tint })) { placed.push([ub, y, f]); m++; } }
      }
    }
  }

  // ---- the flat pieces: one mesh per part of town ----
  const tex = wallArtTexture(app.gfx.preset.anisotropy || 8), mat = wallArtMaterial(app.env, tex, B.damageTex, B.damageSize), meshes = [];
  for (const c of chunks.values()) {
    const g = new THREE.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); set('position', c.pos, 3); set('normal', c.nor, 3); set('uv', c.uv, 2); set('kc', c.kc, 3); set('wd', c.wd, 4); g.setIndex(c.idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'wallart'; m.castShadow = false; m.receiveShadow = true; app.gfx.scene.add(m); meshes.push(m);
    for (const [b, f, v] of c.recs) { (b.parts || (b.parts = [])).push([g, v, 4]); const face = b.faces.find(q => q.vol === b.volumes[0] && q.fi === f); if (!face) continue; (face.art || (face.art = [])).push([g.attributes.wd, v, 4]); if (face.rect) { const A = g.attributes.wd.array; for (let k = v; k < v + 4; k++) { A[k * 4] = face.rect.x; A[k * 4 + 1] = face.rect.y; } } }
  }
  for (const b of list) b._occ = undefined;
  /* a part of town far from the camera is not drawn at all: from there its paint is a few dots, and every mesh costs a little in every pass */
  const update = cam => { const c = cam.position; for (const m of meshes) { const s = m.geometry.boundingSphere, d = Math.hypot(s.center.x - c.x, s.center.y - c.y, s.center.z - c.z) - s.radius; const v = d < 240; if (m.visible !== v) m.visible = v; } };
  app.wallArt = { list: art, stats, meshes, tex, update };
  return stats;
}

// ---------------------------------------------------------------- roofs
// T: what furnish.js knows about this roof: taken (rectangles in use), fits(x, z, halfX, halfZ), hw, hd (half sizes inside the parapet)
export function decoRoof(sim, app, b, y, T) {
  const d = districtOf(app, b), M = RMIX[d]; if (!M) return null; const { taken, fits, hw, hd } = T, rng = decoRng(b.index * 7477 + 311), j = k => (rng() - 0.5) * 2 * k, pal = CLOTH[d] || CLOTH.downtown;
  if (hw < 2.6 || hd < 2.6) return null; const blk = app.city.blockAt(b.x, b.z), mem = blk ? (blk.roofs || (blk.roofs = { n: {}, last: '' })) : { n: {}, last: '' };
  const add = (type, x, z, yaw = 0, o = {}) => sim.add(type, b.x + x, y, b.z + z, yaw, { ...o, on: b });
  const done = t => { mem.n[t] = (mem.n[t] || 0) + 1; mem.last = t; b.roofUse = t; const S = app.wallRoofs || (app.wallRoofs = {}), o = S[d] || (S[d] = {}); o[t] = (o[t] || 0) + 1; return t; };
  // a helicopter pad on a tower is its own landing place
  if (b.floors >= 16 && hw > 6 && hd > 6 && rng() < M.heli && !(mem.n.heli >= 1)) for (let t = 0; t < 10; t++) { const x = t ? j(hw - 5.2) : 0, z = t ? j(hd - 5.2) : 0; if (!fits(x, z, 5.1, 5.1)) continue; taken.push([x, z, 5.6, 5.6]); add('roof_helipad', x, z, Math.floor(rng() * 4) * PI / 2, { lens: LENS.LAMP }); return done('heli'); }
  // room to land stays free: a clear square near the middle that nothing of ours may stand in. A roof with no such room is left alone.
  const pad = Math.max(1.5, Math.min(3.2, Math.min(hw, hd) * 0.4)); let land = null; for (let t = 0; t < 16 && !land; t++) { const x = t ? j(hw - pad) * 0.7 : 0, z = t ? j(hd - pad) * 0.7 : 0; if (fits(x, z, pad, pad)) land = [x, z, pad, pad]; } if (!land) return null; taken.push(land); b.roofLand = [b.x + land[0], b.z + land[1], pad];
  let theme = null, acc = 0; const r = rng(); for (const k of ['garden', 'pool', 'bar', 'solar', 'green', 'coop', 'lights']) { acc += M[k]; if (r < acc) { theme = k; break; } } if (!theme || theme === mem.last || mem.n[theme] >= 2) return null;
  // a group of things that belong together: a free rectangle of half size (A, C), turned a quarter or not
  const group = (A, C) => { for (let t = 0; t < 18; t++) { const turn = rng() < 0.5, a = turn ? C : A, c = turn ? A : C; if (hw - a < 0 || hd - c < 0) continue; const x = j(hw - a), z = j(hd - c); if (!fits(x, z, a, c)) continue; taken.push([x, z, a + 0.4, c + 0.4]); const q = (turn ? PI / 2 : 0) + (rng() < 0.5 ? PI : 0), cs = Math.cos(q), sn = Math.sin(q); return (type, lx, lz, yaw = 0, o) => add(type, x + lx * cs + lz * sn, z - lx * sn + lz * cs, q + yaw, o); } return null; };
  const lights = n => { let m = 0; for (let k = 0; k < n; k++) { const g = group(3.4, 0.45); if (g) { g('roof_lights', 0, 0, 0, { lens: LENS.LAMP }); m++; } } return m; };
  const flower = () => ({ b: tintOf(pick(FLOWER, rng)) }), cloth = tintOf(pick(pal, rng));
  if (theme === 'garden') {
    const n = 2 + Math.floor(rng() * 3), g = group(2.1, n * 0.75 + 0.1); if (!g) return null; for (let k = 0; k < n; k++) g('roof_bed', -0.5, (k - (n - 1) / 2) * 1.5, 0, flower()); g('roof_pots', 1.45, -n * 0.4, PI / 2, flower()); if (n > 2) g('roof_pots', 1.45, n * 0.4, PI / 2, flower()); if (rng() < 0.5) lights(1);
  } else if (theme === 'pool') {
    const g = group(3.9, 3.9); if (!g) return null; g('roof_pool', 0.35, -2.0); const n = 2 + Math.floor(rng() * 2); for (let k = 0; k < n; k++) g('roof_lounger', -3.1 + k * 1.3, 1.3, 0, { b: cloth }); g('roof_shade', 1.9, 2.1, 0, { b: cloth });
  } else if (theme === 'bar') {
    const g = group(2.7, 2.9); if (!g) return null; g('roof_bar', 0, -1.5, 0, { b: cloth }); for (const x of [-1.05, -0.35, 0.35, 1.05]) if (rng() < 0.85) g('roof_stool', x + j(0.05), -0.72, rng() * 6);
    for (const [x, z] of [[-1.5, 1.6], [1.4, 1.75]]) { g('roof_table', x, z, rng() * 6); for (const s of [-1, 1]) if (rng() < 0.8) g('roof_stool', x + s * 0.62, z + j(0.2), rng() * 6); } g('roof_shade', -1.5, 1.6, 0, { b: cloth }); lights(1 + (rng() < 0.4 ? 1 : 0));
  } else if (theme === 'solar') {
    const cols = 1 + Math.floor(rng() * Math.min(3, hw / 2.6)), rows = 1 + Math.floor(rng() * Math.min(3, hd / 2.2)); let g = group(cols * 1.85, rows * 1.3), c = cols, rw = rows; if (!g) { c = 1; rw = 1; g = group(1.85, 1.3); } if (!g) return null;
    for (let i = 0; i < c; i++) for (let k = 0; k < rw; k++) g('roof_solar', (i - (c - 1) / 2) * 3.7, (k - (rw - 1) / 2) * 2.6 + 0.1);
  } else if (theme === 'green') {
    const g = group(1.75, 1.35); if (!g) return null; g('roof_greenhouse', 0, 0, 0, flower()); for (let k = rng() < 0.6 ? 2 : 1; k > 0; k--) { const q = group(1.3, 0.6); if (q) q('roof_bed', 0, 0, 0, flower()); }
  } else if (theme === 'coop') {
    const g = group(1.75, 1.1); if (!g) return null; g('roof_coop', -0.5, 0); g('roof_pots', 1.15, 0.2, PI / 2, flower());
  } else if (!lights(1 + Math.floor(rng() * 2))) return null;
  return done(theme);
}
