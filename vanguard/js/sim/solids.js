// Static solids of the city (building volumes and other boxes) in a 2D grid, for the queries the game makes all
// the time: ray casts (heat vision, bullets, lines of sight for witnesses, the camera) and sphere push-out
// (the hero, thrown things). Dynamic debris, cars and ragdolls live in the physics engine instead.

import { carveGround } from '../world/shops.js';

const EPS = 1e-6;

export class Solids {
  constructor(cell = 40) {
    this.cell = cell;
    this.boxes = [];
    this.grid = new Map();
    this.groundY = 0;
    this._stamp = 0;
    this.mounds = [];               // heaps lying on the ground (rubble): height maps, see addMound
    this.pads = [];                 // raised ground: sidewalk blocks { x0, z0, x1, z1, h }
  }

  // A tiled house roof over its box (world/houses.js draws it): eaves at y, the ridge `rise` above them along one axis, hipped or not.
  addRoof(h) {
    const b = h.b, o = 0.55, W = (h.axis ? b.d : b.w) / 2, D = (h.axis ? b.w : b.d) / 2, r = { b, x: b.x, z: b.z, axis: h.axis ? 1 : 0, W, D, o, X: W + (h.hip ? o : o * 0.8), y: b.base + b.height - b.parapet, rise: h.rise, rr: h.hip ? W - D * 0.75 : 1e9 }, R = Math.max(W, D) + 1, g = this.roofGrid || (this.roofGrid = new Map());
    for (let i = Math.floor((b.x - R) / 64); i <= Math.floor((b.x + R) / 64); i++) for (let j = Math.floor((b.z - R) / 64); j <= Math.floor((b.z + R) / 64); j++) { const k = i * 4096 + j; let c = g.get(k); if (!c) g.set(k, c = []); c.push(r); } return r;
  }
  // height of the tiles at a place, or null where no house roof is
  roofAt(x, z) {
    const l = this.roofGrid && this.roofGrid.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64)); if (!l) return null;
    for (let i = 0; i < l.length; i++) { const r = l[i]; if (r.b.down || r.b.collapsed) continue; const dx = Math.abs(x - r.x), dz = Math.abs(z - r.z), al = r.axis ? dz : dx, ac = r.axis ? dx : dz; if (al > r.X || ac > r.D + r.o) continue;
      let y = r.y + r.rise * (1 - ac / r.D); if (al > r.rr) y = Math.min(y, r.y - r.o * r.rise / r.D + (r.rise + r.o * r.rise / r.D) * (r.X - al) / (r.X - r.rr)); return y + 0.16; }
    return null;
  }

  // fn: height by place instead of one height (the park)
  addPad(x0, z0, x1, z1, h, fn = null) {
    const p = { x0, z0, x1, z1, h, fn }; this.pads.push(p); const g = this.padGrid || (this.padGrid = new Map());
    for (let i = Math.floor(x0 / 64); i <= Math.floor(x1 / 64); i++) for (let j = Math.floor(z0 / 64); j <= Math.floor(z1 / 64); j++) { const k = i * 4096 + j; let c = g.get(k); if (!c) g.set(k, c = []); c.push(p); } return p;
  }

  // A heap: n x m heights, `step` apart, first one at x0/z0. Ground for feet, beams, the camera and lines of sight.
  addMound(x0, z0, step, n, m, data, ref = null, stepZ = step) {
    let peak = 0; for (const v of data) if (v > peak) peak = v;
    const M = { x0, z0, step, stepZ, n, m, data, peak, ref, x1: x0 + (n - 1) * step, z1: z0 + (m - 1) * stepZ, k: 1 }; this.mounds.push(M); return M;
  }
  moundAt(x, z) {
    let best = 0;
    for (const M of this.mounds) {
      if (x <= M.x0 || x >= M.x1 || z <= M.z0 || z >= M.z1) continue;
      const u = (x - M.x0) / M.step, v = (z - M.z0) / M.stepZ, i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * M.n + i, d = M.data;
      const y = ((d[o] * (1 - a) + d[o + 1] * a) * (1 - b) + (d[o + M.n] * (1 - a) + d[o + M.n + 1] * a) * b) * M.k; if (y > best) best = y;
    }
    return best;
  }

  _landAt(x, z) { const F = this.flat; return F && x > F[0] && x < F[2] && z > F[1] && z < F[3] ? 0 : this.terrain(x, z); }

  // Height of the walkable ground at a point (road level, the top of a sidewalk block, a heap of rubble).
  groundAt(x, z) { const g = this._flatAt(x, z); if (!this.mounds.length) return g; if (this.sub && this.lakeBed) { const b = this.lakeBed(x, z); if (b !== null) return b; } const m = this.moundAt(x, z), h = this.groundY + m; return m > 0 && h > g ? h : g; }          /* no mound: no floor at street level out over the bay */
  _flatAt(x, z) {
    if (this.sub && this.lakeBed) { const b = this.lakeBed(x, z); if (b !== null) return b; }
    const pads = this.padGrid && this.padGrid.get(Math.floor(x / 64) * 4096 + Math.floor(z / 64));
    if (pads) for (let i = 0; i < pads.length; i++) { const p = pads[i]; if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return this.groundY + (p.fn ? p.fn(x, z) : p.h); }
    return this.groundY + (this.terrain ? this.terrain(x, z) : 0);
  }

  // box: { min: [x,y,z], max: [x,y,z], ref }  (ref says what it is: { type: 'building', b, vol })
  add(minX, minY, minZ, maxX, maxY, maxZ, ref) {
    const box = { minX, minY, minZ, maxX, maxY, maxZ, ref, stamp: 0, off: false };
    this.boxes.push(box);
    const c = this.cell;
    for (let ix = Math.floor(minX / c); ix <= Math.floor(maxX / c); ix++) {
      for (let iz = Math.floor(minZ / c); iz <= Math.floor(maxZ / c); iz++) {
        const k = ix * 65536 + iz;
        let list = this.grid.get(k);
        if (!list) this.grid.set(k, list = []);
        list.push(box);
      }
    }
    return box;
  }

  _cellList(ix, iz) { return this.grid.get(ix * 65536 + iz); }

  // Ray against all boxes and the ground. Returns the nearest hit or null. `out` is reused if given.
  // skip: a box to ignore (the building the hero is inside).
  raycast(ox, oy, oz, dx, dy, dz, maxT = 1e9, out = {}, skip = null) {
    let best = maxT, hitBox = null, nx = 0, ny = 0, nz = 0;
    // ground plane
    if (dy < -EPS) {
      const t = ((this.sub ? this._flatAt(ox, oz) : this.groundY) - oy) / dy;          /* sub: in the water, the bed under him */
      if (t >= 0 && t < best && (this.sub || !this.terrain || this._flatAt(ox + dx * t, oz + dz * t) > this.groundY - 0.25)) {          /* there is no floor at street level out over the bay */ best = t; hitBox = null; nx = 0; ny = 1; nz = 0; out.ground = true; }
    }
    // the land outside town: steps as long as the height above it allows
    if (this.terrain && best > 0 && !this.sub) {
      const F = this.flat, e = Math.min(best, 2600), ex = ox + dx * e, ez = oz + dz * e; if (!F || ox < F[0] || oz < F[1] || ox > F[2] || oz > F[3] || ex < F[0] || ez < F[1] || ex > F[2] || ez > F[3]) {
        let t = 0, was = 0; for (let n = 0; n < 160 && t <= e; n++) {
          const gap = oy + dy * t - this.groundY - this._landAt(ox + dx * t, oz + dz * t);
          if (gap <= 0) { if (n === 0) break; let a = was, b = t; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (oy + dy * m <= this.groundY + this._landAt(ox + dx * m, oz + dz * m)) b = m; else a = m; } if (b < best) { best = b; const X = ox + dx * b, Z = oz + dz * b, gx = (this._landAt(X - 0.6, Z) - this._landAt(X + 0.6, Z)) / 1.2, gz = (this._landAt(X, Z - 0.6) - this._landAt(X, Z + 0.6)) / 1.2, l = Math.hypot(gx, 1, gz); nx = gx / l; ny = 1 / l; nz = gz / l; hitBox = null; } break; }
          was = t; if (dy > 0 && oy + dy * t > 420) break; const st = Math.max(0.6, gap * 0.7); if (t < e && t + st > e) t = e; else t += st;
        }
      }
    }
    // heaps: walk along the ray in short steps while it is over one and below its top
    let mound = null, mx = 0, my = 1, mz = 0;
    for (const M of this.mounds) {
      let t0 = 0, t1 = best; const top = this.groundY + M.peak * M.k;
      for (const [o, d, lo, hi] of [[ox, dx, M.x0, M.x1], [oz, dz, M.z0, M.z1], [oy, dy, this.groundY - 1, top]]) { if (Math.abs(d) < EPS) { if (o < lo || o > hi) t1 = -1; continue; } let a = (lo - o) / d, e = (hi - o) / d; if (a > e) { const q = a; a = e; e = q; } if (a > t0) t0 = a; if (e < t1) t1 = e; }
      if (t0 >= t1) continue;
      let was = t0; if (oy + dy * t0 < this.groundY + this.moundAt(ox + dx * t0, oz + dz * t0)) continue;           // starts inside it: ignore
      for (let t = t0 + 0.35, st = 0.35; t < t1 + st; t += st = Math.max(0.35, (oy + dy * Math.min(t, t1) - this.groundY - this.moundAt(ox + dx * Math.min(t, t1), oz + dz * Math.min(t, t1))) * 0.55)) { const q = Math.min(t, t1); if (oy + dy * q <= this.groundY + this.moundAt(ox + dx * q, oz + dz * q)) { let a = was, e = q; for (let k = 0; k < 6; k++) { const m = (a + e) / 2; if (oy + dy * m <= this.groundY + this.moundAt(ox + dx * m, oz + dz * m)) e = m; else a = m; } if (e < best && this.moundAt(ox + dx * e, oz + dz * e) > 0.05) { best = e; mound = M; } break; } was = q; }
    }
    if (mound) { const X = ox + dx * best, Z = oz + dz * best; mx = (this.moundAt(X - 0.4, Z) - this.moundAt(X + 0.4, Z)) / 0.8; mz = (this.moundAt(X, Z - 0.4) - this.moundAt(X, Z + 0.4)) / 0.8; const l = Math.hypot(mx, 1, mz); mx /= l; my = 1 / l; mz /= l; nx = mx; ny = my; nz = mz; hitBox = null; }
    const c = this.cell, stamp = ++this._stamp;
    // 2D grid walk
    let ix = Math.floor(ox / c), iz = Math.floor(oz / c);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDX = Math.abs(dx) > EPS ? c / Math.abs(dx) : Infinity, tDZ = Math.abs(dz) > EPS ? c / Math.abs(dz) : Infinity;
    let tMaxX = Math.abs(dx) > EPS ? ((dx > 0 ? (ix + 1) * c - ox : ox - ix * c) / Math.abs(dx)) : Infinity;
    let tMaxZ = Math.abs(dz) > EPS ? ((dz > 0 ? (iz + 1) * c - oz : oz - iz * c) / Math.abs(dz)) : Infinity;
    let tCell = 0, hitGround = best < maxT;
    for (let guard = 0; guard < 400; guard++) {
      const list = this._cellList(ix, iz);
      if (list) {
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b.stamp === stamp || b.off || b.glass || b === skip || (skip && b.ref && b.ref === skip.ref)) continue;
          b.stamp = stamp;
          // slab test
          let t0 = 0, t1 = best, axis = -1, sign = 0;
          if (Math.abs(dx) < EPS) { if (ox < b.minX || ox > b.maxX) continue; }
          else { let a = (b.minX - ox) / dx, e = (b.maxX - ox) / dx, s = -1; if (a > e) { const q = a; a = e; e = q; s = 1; } if (a > t0) { t0 = a; axis = 0; sign = s; } if (e < t1) t1 = e; if (t0 > t1) continue; }
          if (Math.abs(dy) < EPS) { if (oy < b.minY || oy > b.maxY) continue; }
          else { let a = (b.minY - oy) / dy, e = (b.maxY - oy) / dy, s = -1; if (a > e) { const q = a; a = e; e = q; s = 1; } if (a > t0) { t0 = a; axis = 1; sign = s; } if (e < t1) t1 = e; if (t0 > t1) continue; }
          if (Math.abs(dz) < EPS) { if (oz < b.minZ || oz > b.maxZ) continue; }
          else { let a = (b.minZ - oz) / dz, e = (b.maxZ - oz) / dz, s = -1; if (a > e) { const q = a; a = e; e = q; s = 1; } if (a > t0) { t0 = a; axis = 2; sign = s; } if (e < t1) t1 = e; if (t0 > t1) continue; }
          if (axis < 0) continue;                 // origin inside the box: ignore
          if (t0 < best) { best = t0; hitBox = b; nx = axis === 0 ? sign : 0; ny = axis === 1 ? sign : 0; nz = axis === 2 ? sign : 0; hitGround = false; }
        }
      }
      // advance to the next cell; stop when the best hit lies before it
      if (tMaxX < tMaxZ) { tCell = tMaxX; tMaxX += tDX; ix += stepX; } else { tCell = tMaxZ; tMaxZ += tDZ; iz += stepZ; }
      if (tCell > best || tCell === Infinity) break;
    }
    if (best >= maxT) return null;
    out.t = best; out.box = hitBox; out.ground = hitGround;
    out.nx = nx; out.ny = ny; out.nz = nz;
    out.x = ox + dx * best; out.y = oy + dy * best; out.z = oz + dz * best;
    return out;
  }

  // True when nothing solid lies between two points.
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
    if (d < 1e-3) return true;
    return this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05, this._tmp || (this._tmp = {})) === null;
  }

  // Pushes a sphere out of every box it overlaps (and above the ground). p is { x, y, z } and is changed in place.
  // Returns the deepest contact { box, nx, ny, nz, depth } or null.
  resolveSphere(p, r, skip = null) {
    let contact = null;
    const c = this.cell;
    const x0 = Math.floor((p.x - r) / c), x1 = Math.floor((p.x + r) / c), z0 = Math.floor((p.z - r) / c), z1 = Math.floor((p.z + r) / c);
    const stamp = ++this._stamp;
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const list = this._cellList(ix, iz);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.stamp === stamp || b.off || b === skip || (skip && b.ref && b.ref === skip.ref) || b.step && this.stride && b.maxY - p.y + r < 0.56) continue;          /* step: a tread he can put his foot on */
        b.stamp = stamp;
        const qx = Math.max(b.minX, Math.min(p.x, b.maxX)), qy = Math.max(b.minY, Math.min(p.y, b.maxY)), qz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
        let dx = p.x - qx, dy = p.y - qy, dz = p.z - qz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > r * r) continue;
        let depth, nx, ny, nz;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; nz = dz / d; depth = r - d;
        } else {
          // centre inside the box: leave by the nearest face
          const px = Math.min(p.x - b.minX, b.maxX - p.x), py = b.maxY - p.y, pz = Math.min(p.z - b.minZ, b.maxZ - p.z);
          if (px <= py && px <= pz) { nx = p.x - b.minX < b.maxX - p.x ? -1 : 1; ny = 0; nz = 0; depth = px + r; }
          else if (pz <= py) { nz = p.z - b.minZ < b.maxZ - p.z ? -1 : 1; nx = 0; ny = 0; depth = pz + r; }
          else { ny = 1; nx = 0; nz = 0; depth = py + r; }
        }
        p.x += nx * depth; p.y += ny * depth; p.z += nz * depth;
        if (!contact || depth > contact.depth) contact = { box: b, nx, ny, nz, depth };
      }
    }
    const gy = this.groundAt(p.x, p.z);
    if (p.y - r < gy) {
      const depth = gy - (p.y - r);
      p.y += depth;
      if (!contact || depth > contact.depth) contact = { box: null, ground: true, nx: 0, ny: 1, nz: 0, depth };
    }
    return contact;
  }

  // The box containing a point, if any.
  boxAt(x, y, z) {
    const list = this._cellList(Math.floor(x / this.cell), Math.floor(z / this.cell));
    if (!list) return null;
    for (const b of list) if (!b.off && !b.glass && x > b.minX && x < b.maxX && y > b.minY && y < b.maxY && z > b.minZ && z < b.maxZ) return b;
    return null;
  }
}

export function solidsFromBuildings(buildings, solids = new Solids()) {
  for (const b of buildings.list) {
    for (const vol of b.volumes) {
      // The roof one stands on is the roof one sees: the top volume's deck lies inside its parapet (world/buildings.js draws it at
      // y1 - parapet + 0.25), so the box ends there and the parapet is four thin boxes of its own round the edge.
      const ref = { type: 'building', b, vol }, sunk = vol.last && !b.spec?.roof, top = b.base + vol.y1, deck = sunk ? top - b.parapet + 0.25 : top;
      const put = (x0, y0, z0, x1, y1, z1, r) => { const roof = sunk && y1 >= top - 1e-4, box = solids.add(x0, y0, z0, x1, roof ? deck : y1, z1, r); (b.boxes || (b.boxes = [])).push(box); if (roof) (b.roofBoxes || (b.roofBoxes = [])).push(box); return box; };
      if (vol.y0 === 0 && b.units && b.units.some(u => u.open)) carveGround(b, vol, put, ref);
      else put(b.x - vol.w / 2, b.base + vol.y0, b.z - vol.d / 2, b.x + vol.w / 2, b.base + vol.y1, b.z + vol.d / 2, ref);
      if (sunk && top - deck > 0.05) { const t = 0.3, hw = vol.w / 2, hd = vol.d / 2; for (const [ax, az, bx, bz] of [[-hw, hd - t, hw, hd], [-hw, -hd, hw, -hd + t], [-hw, -hd + t, -hw + t, hd - t], [hw - t, -hd + t, hw, hd - t]]) { const box = solids.add(b.x + ax, deck, b.z + az, b.x + bx, top, b.z + bz, ref); box.rim = true; b.boxes.push(box); (b.rim || (b.rim = [])).push(box); } }
    }
  }
  return solids;
}
