// Everything of the city that is not the street grid itself: what lies inside the blocks outside downtown, the big
// park, the bridge, the airport, the hills with their road and houses, and the woods where the town ends.
import * as THREE from 'three/webgpu';
import { yardMesher, yardMaterial } from './yards.js';
import { Park } from './park.js';
import { Kit, kitMaterial } from './kit.js';
import { buildHouses } from './houses.js';
import { buildBridge } from './bridge.js';
import { buildAirport } from './airport.js';
import { dressBuildings } from './dress.js';
import { buildLandmarks } from './landmarks.js';
import { Bowl, PITCH } from './bowl.js';
import { OUT, BRIDGE, DISTRICTS } from './city.js';
import { North } from './northside.js';
import { buildMall } from './mall.js';
import { dice } from './north.js';
import { zAt, KNOLL } from './northland.js';

// A road laid over the land: a ribbon that follows the ground, cut into the slope on the high side.
class Strip {
  constructor(pts, half, land) {
    this.half = half; this.p = pts.map(([x, z]) => ({ x, z, y: 0 })); const P = this.p; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; P[i].nx = -(b.z - a.z) / l; P[i].nz = (b.x - a.x) / l; P[i].y = Math.max(...[-1, -0.5, 0, 0.5, 1].map(k => land.meshAt(P[i].x + P[i].nx * half * k, P[i].z + P[i].nz * half * k))) + 0.12; }
    for (let k = 0; k < 6; k++) { const y = P.map(q => q.y); for (let i = 1; i < P.length - 1; i++) P[i].y = Math.max(y[i], (y[i - 1] + y[i] * 2 + y[i + 1]) / 4); }
    this.cells = new Map(); for (let i = 0; i < P.length - 1; i++) for (const q of [P[i], P[i + 1]]) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const key = (Math.floor(q.x / 32) + a) * 8192 + Math.floor(q.z / 32) + b; let c = this.cells.get(key); if (!c) this.cells.set(key, c = new Set()); c.add(i); }
  }
  // height of the road here, or null beside it; d: also give the distance to its middle
  at(x, z, reach = this.half) { const c = this.cells.get(Math.floor(x / 32) * 8192 + Math.floor(z / 32)); if (!c) return null; let best = null, bd = reach; for (const i of c) { const a = this.p[i], b = this.p[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < bd) { bd = d; best = a.y + (b.y - a.y) * t; } } return best; }
  draw(k) {
    const h = this.half, P = this.p, W = (q, s, y) => [q.x + q.nx * s, y, q.z + q.nz * s]; for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1]; k.paint([0.07, 0.07, 0.073], 0, 0.93).quad(W(a, h, a.y), W(b, h, b.y), W(b, -h, b.y), W(a, -h, a.y)); k.paint([0.5, 0.36, 0.06], 0, 0.7); if (i % 3) k.quad(W(a, 0.07, a.y + 0.015), W(b, 0.07, b.y + 0.015), W(b, -0.07, b.y + 0.015), W(a, -0.07, a.y + 0.015)); k.paint([0.5, 0.49, 0.46], 0, 0.7); for (const s of [h - 0.3, -h + 0.42]) k.quad(W(a, s, a.y + 0.015), W(b, s, b.y + 0.015), W(b, s - 0.12, b.y + 0.015), W(a, s - 0.12, a.y + 0.015));
      k.paint([0.17, 0.15, 0.11], 1, 0.95); k.quad(W(b, h, b.y), W(a, h, a.y), W(a, h + 3.4, a.y - 3), W(b, h + 3.4, b.y - 3)); k.quad(W(a, -h, a.y), W(b, -h, b.y), W(b, -h - 3.4, b.y - 3), W(a, -h - 3.4, a.y - 3));
    }
  }
}

// the paving of a yard, less the floors of the shops that stand on it (it lies a little higher than they do)
const clearOf = y => {
  let L = [[y.x0, y.z0, y.x1, y.z1]]; for (const b of y.blk?.lots || []) for (const u of b.units || []) { if (!u.open) continue; const c = (x, d) => [u.ox + u.tx * x - u.nx * d, u.oz + u.tz * x - u.nz * d], [ax, az] = c(0, 0.02), [bx, bz] = c(u.W, u.D + 0.16), r = [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)], out = [];
    for (const q of L) { const x0 = Math.max(q[0], r[0]), z0 = Math.max(q[1], r[1]), x1 = Math.min(q[2], r[2]), z1 = Math.min(q[3], r[3]); if (x1 - x0 < 0.02 || z1 - z0 < 0.02) { out.push(q); continue; } if (z0 > q[1]) out.push([q[0], q[1], q[2], z0]); if (z1 < q[3]) out.push([q[0], z1, q[2], q[3]]); if (x0 > q[0]) out.push([q[0], z0, x0, z1]); if (x1 < q[2]) out.push([x1, z0, q[2], z1]); } L = out; }
  return L;
};
export class Outland {
  constructor(app, rng) { this.app = app; this.rng = rng; this.queue = []; this.strips = []; this.add = (type, x, y, z, yaw, o) => { this.queue.push([type, x, y, z, yaw, o]); return true; }; }

  build(scene) {
    const { app, rng, add } = this, { city, env, land, buildings } = app, mat = this.mat = kitMaterial(env), yards = yardMesher();
    const bowl = city.spots.find(s => s.kind === 'stadium'), hole = (q, y) => { if (!bowl || y.kind !== 'plaza' || !(q[0] < bowl.x && q[2] > bowl.x && q[1] < bowl.z && q[3] > bowl.z)) return [q]; const X = bowl.w * 0.4, Z = bowl.d * 0.4; return [[q[0], q[1], q[2], bowl.z - Z], [q[0], bowl.z + Z, q[2], q[3]], [q[0], bowl.z - Z, bowl.x - X, bowl.z + Z], [bowl.x + X, bowl.z - Z, q[2], bowl.z + Z]]; };
    for (const y of city.yards) for (const [x0, z0, x1, z1] of clearOf(y).flatMap(q => hole(q, y))) yards.quad(y.kind, x0, z0, x1, z1, 0.15 + 0.03 + y.lift);
    this._hills(city, land, buildings, rng);
    this.places = buildLandmarks(city, rng, scene, mat, { made: app.made }); if (this.places.bowl) { const s = this.places.bowl; this.bowl = app.bowl = new Bowl(app, s, scene, mat); yards.quad('turf', s.x - PITCH.x - 2, s.z - PITCH.z - 1.5, s.x + PITCH.x + 2, s.z + PITCH.z + 1.5, 0.25); }
    buildHouses(city, rng, mat, scene, yards, add, this.app.made);
    this.north.build(scene, mat, env, land, add, yards); dressBuildings(city, rng, scene, mat, this.places.solids, this.app.made);
    /* stoops, balconies and fire escapes a kilometre away are smaller than a dot on the screen, and their shadows end at 450 m anyway */ for (const q of city.dressed || []) this.north.parts.push({ mesh: q.mesh, x: q.x, z: q.z, r: q.r, d: q.far ? 1000 : 1700, s: 520 });
    this.mall = buildMall(app, scene, mat, add, (...a) => this.north.box(...a), yards); if (this.mall) for (const [x, , z] of this.mall.lamps) this.north.glow.push([x, z, 15, 7, 6, 4.4]);
    this.bridge = buildBridge(city, scene, mat); this.airport = buildAirport(city, land, scene, mat, env, add);
    for (const [x, y, z, yaw] of this.bridge.lamps) add('street_light', x, y, z, yaw);
    scene.add(this.yards = yards.mesh(yardMaterial(env), 'yards'));
    this.park = new Park(city.blocks.find(b => b.common)); this.park.build(scene, env, land); this._plantPark(); this._woods(land); this._knoll(land);
    const k = new Kit(); for (const s of this.strips) s.draw(k); const m = k.mesh(kitMaterial(env, true), 'country_roads'); if (m) { m.castShadow = false; scene.add(m); }
    return this;
  }

  // The road that winds up Sable Hills with houses on both sides, the country roads, the lookout at the top.
  _hills(city, land, B, rng) {
    const b = city.bounds, z0 = city.zs[OUT.e[1]], pts = [[b.x1 + 150, z0], [b.x1 + 170, z0]]; let x = pts[1][0], z = z0, a = 0, side = -1, run = 0;
    for (let n = 0; n < 190; n++) {
      let best = null, bs = 1e9; const h = land.meshAt(x, z); for (let q = -4; q <= 4; q++) { const t = a + q * 0.13, nx = x + Math.cos(t) * 12, nz = z + Math.sin(t) * 12, g = (land.meshAt(nx, nz) - h) / 12, s = Math.abs(g - 0.085) * 9 + Math.abs(q) * 0.09 + (Math.sign(q) === side ? 0 : 0.16) + (nx < b.x1 + 190 ? 5 : 0) + Math.max(0, Math.abs(nz - z0) - 620) * 0.01 + (pts.length > 14 && pts.slice(0, -12).some(p => Math.hypot(p[0] - nx, p[1] - nz) < 46) ? 3 : 0); if (s < bs) { bs = s; best = [nx, nz, t]; } }
      [x, z, a] = best; pts.push([x, z]); if (++run > 22) { run = 0; side = -side; } if (land.meshAt(x, z) > 235) break;
    }
    const S = new Strip(pts, 4.2, land); this.strips.push(S); this.hillTop = { x, z, y: S.p[S.p.length - 1].y };
    { const go = L => { const p = []; for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 12); for (let k = i ? 1 : 0; k <= n; k++) p.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } for (let r = 0; r < 5; r++) for (let i = 1; i < p.length - 1; i++) { p[i][0] = (p[i - 1][0] + p[i][0] * 2 + p[i + 1][0]) / 4; p[i][1] = (p[i - 1][1] + p[i][1] * 2 + p[i + 1][1]) / 4; } this.strips.push(new Strip(p, 5, land)); };
      const X0 = city.xs[OUT.n[0]], X1 = city.xs[OUT.n[1]], e = b.z0 - 415; go([[X0, e], [X0 + 4, e - 30], [X0 + 70, e - 78], [city.xs[3] - 90, e - 112], [city.xs[3] - 4, e - 138], [city.xs[3], -1438]]);          /* the coast road */
      go([[X1, e], [X1, -1420], [X1 + 14, -1600], [X1 - 6, zAt(-12) + 60], [X1, zAt(-12)], [X1 + 4, -1960], [X1 - 8, zAt(-16)], [X1, -2380], [X1 - 30, -2540], [X1 - 110, -2660], [798, -2700]]); }          /* the farm road, on to the back gate of the base */
    for (const j of [OUT.e[0], OUT.e[2]]) { const p = []; for (let t = 0; t <= 60; t++) p.push([b.x1 + 145 + t * 11, city.zs[j] + Math.sin(t / 12) * t * (j === OUT.e[0] ? -1.6 : 1.6)]); this.strips.push(new Strip(p, 4.2, land)); }
    { const p = []; const xe = b.x0 + 16 - BRIDGE.len; for (let t = 0; t <= 46; t++) p.push([xe + 6 - t * 11, city.zs[BRIDGE.row] + Math.sin(t / 9) * t * 2.1]); const H = new Strip(p, 5, land); this.strips.push(H); H.p[0].y = Math.max(H.p[0].y, BRIDGE.end); }
    this.north = new North(this.app); this.north.village(land, B, pts => { const S2 = new Strip(pts, 3.8, land); this.strips.push(S2); return S2; });
    // houses beside it, dug into the slope on a footing
    let last = 0; for (let i = 8; i < S.p.length - 6; i++) for (const s of [-1, 1]) {
      const q = S.p[i], off = 17 + rng() * 5, hx = q.x + q.nx * s * off, hz = q.z + q.nz * s * off; if (rng() < 0.42 || city.houses.some(h => Math.hypot(h.b.x - hx, h.b.z - hz) < 24) || S.at(hx, hz, 13) !== null) continue;
      const w = 11 + rng() * 5, d = 9 + rng() * 3, C = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([u, v]) => land.meshAt(hx + u * w / 2, hz + v * d / 2)), hi = Math.max(...C), lo = Math.min(...C); if (hi - lo > 6.5) continue;
      const dir = q.z > hz ? 1 : -1, bld = B.add({ x: hx, z: hz, w, d, floors: rng() < 0.6 ? 1 : 0, style: rng() < 0.75 ? 'houseRender' : 'houseBrick', base: hi + 0.1, homes: true, roof: true }, rng); bld.noShops = true; bld.district = 'hills'; bld.foot = lo;
      city.houses.push({ b: bld, dir, face: dir > 0 ? 0 : 2, hill: true, axis: rng() < 0.6 ? 0 : 1, rise: 2 + rng() * 1.4, hip: rng() < 0.4, tone: Math.floor(rng() * 5), porch: rng() < 0.6, door: Math.floor(rng() * 6), left: rng() < 0.5 }); last = i;
    }
    void last; city.spots.push({ kind: 'mast', x: this.hillTop.x + 26, z: this.hillTop.z, y: land.meshAt(this.hillTop.x + 26, this.hillTop.z) }, { kind: 'observatory', x: this.hillTop.x - 6, z: this.hillTop.z - 26, y: Math.max(land.meshAt(this.hillTop.x - 6, this.hillTop.z - 26), land.meshAt(this.hillTop.x - 6, this.hillTop.z - 14)) }, { kind: 'lighthouse', x: b.x0 - 1575 - 40, z: city.zs[BRIDGE.row] + 330, y: 0 });
    const L = city.spots[city.spots.length - 1]; for (let t = -1600; t > -2300; t -= 12) if (land.meshAt(b.x0 + t, L.z) > 12) { L.x = b.x0 + t - 14; L.y = land.meshAt(L.x, L.z); break; }
  }

  _plantPark() {
    const { park: P, rng, add } = this, pick = a => a[Math.floor(rng() * a.length)], spots = [], free = (x, z, r) => { const c = Math.floor(x / 16) * 4096 + Math.floor(z / 16); for (const [a, b, q] of spots) if (Math.abs(a - x) < 20 && Math.hypot(a - x, b - z) < Math.max(r, q)) return false; void c; return true; };
    const meadow = (x, z) => ((x - P.cx + 10) / 82) ** 2 + ((z - P.cz - 118) / 38) ** 2 < 1; let n = 0;
    for (let t = 0; t < 9000 && n < 760; t++) {
      const x = P.x0 + 3 + rng() * (P.W - 6), z = P.z0 + 3 + rng() * (P.D - 6), wood = Math.sin(x * 0.021 + 2) + Math.cos(z * 0.027) + Math.sin((x + z) * 0.013) > 0.35; if (!wood && rng() < 0.86) continue; if (meadow(x, z) || P.lake(x, z) > -5 || P.pathDist(x, z) < 2.4) continue; const big = rng() < 0.55, r = wood ? (big ? 6.5 : 4.2) : 12; if (!free(x, z, r)) continue;
      spots.push([x, z, r]); add('tree_' + (big ? 'park' : rng() < 0.7 ? 'street' : 'orn') + '_' + pick(['a', 'b', 'c']), x, P.heightAt(x, z) - 0.05, z, rng() * 6.283, { scale: big ? 0.62 + rng() * 0.45 : 0.7 + rng() * 0.45 }); n++;
    }
    // benches, lamps and bins along the paths, beside the gravel and facing it
    for (const [p, w] of P.paths) { let s = 8 + rng() * 6, d = 0; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l; while (d + l > s) { const u = s - d, sd = rng() < 0.5 ? 1 : -1, x = ax + tx * u - tz * sd * (w / 2 + 0.8), z = az + tz * u + tx * sd * (w / 2 + 0.8), k = rng(); s += 9 + rng() * 9; if (!P.inside(x, z) || P.pathDist(x, z) < 0.5 || P.lake(x, z) > -3) continue; const yaw = Math.atan2(tz * sd, -tx * sd), y = P.heightAt(x, z); if (k < 0.45) { add('bench', x, y, z, yaw); if (rng() < 0.4) add('litter_bin', x + tx * 1.7, P.heightAt(x + tx * 1.7, z + tz * 1.7), z + tz * 1.7, yaw); } else add('street_light', x, y, z, yaw, { scale: 0.46 }); } d += l; } }
  }

  _woods(land) {
    const { app, rng } = this, { city } = app, b = city.bounds, pick = a => a[Math.floor(rng() * a.length)], A = b.z1, out = this.woods = [], hash = new Set(), hw = city.houses.filter(h => h.hill);
    const n2 = (x, z) => Math.sin(x * 0.0061 + 1.3) + Math.cos(z * 0.0073) + 0.8 * Math.sin((x - z) * 0.0113) + 0.6 * Math.cos(x * 0.019 + z * 0.023);
    const fits = (x, z) => { const h = land.meshAt(x, z); if (h < 0.15 && x < land.coastX(z) + 30) return null; if (h < 1 && x < land.coastX(z) + 12) return null; if (h < -0.5 || h > 330) return null; if (z > A + 280 && z < A + 830 && x < 1220) return null; if (z > A && z < A + 300 && Math.abs(x - city.xs[10]) < 16) return null; if (this.north.blocked(x, z)) return null; for (const i of [...OUT.n, 6, 9]) if (z < b.z0 && z > b.z0 - 430 && Math.abs(x - city.xs[i]) < 14) return null; for (const j of OUT.e) if (x < b.x1 + 170 && Math.abs(z - city.zs[j]) < 10) return null; for (const s of this.strips) if (s.at(x, z, s.half + 4.5) !== null) return null; return h; };
    const max = { low: 2500, medium: 5000, high: 9000, ultra: 14000 }[app.gfx.presetName] || 7000; let t = 0;
    while (out.length < max && t++ < max * 14) {
      let x, z; const k = rng(); if (k < 0.34) { x = b.x0 - 30 + rng() * 2300; z = b.z0 - 12 - rng() ** 1.4 * 1300; } else if (k < 0.72) { x = b.x1 + 14 + rng() ** 1.3 * 1500; z = -1500 + rng() * 2700; } else if (k < 0.86) { x = b.x0 + rng() * 2600; z = A + 14 + rng() * 270; } else { x = -3150 + rng() * 1200; z = -1450 + rng() * 1850; }
      if (x > b.x0 && x < b.x1 + 8 && z > b.z0 - 8 && z < b.z1 + 8) continue; const g = n2(x, z); if (g < 0.1 && rng() < 0.93) continue; const key = Math.floor(x / 5.4) * 8192 + Math.floor(z / 5.4); if (hash.has(key)) continue; const h = fits(x, z); if (h === null || hw.some(q => Math.abs(q.b.x - x) < 13 && Math.abs(q.b.z - z) < 11)) continue; hash.add(key);
      if (z < b.z0 - 420 && x < -40 && rng() < 0.6) continue; out.push(['tree_' + (rng() < 0.5 ? 'park' : 'street') + '_' + pick(['a', 'b', 'c']), x, h - 0.1, z, rng() * 6.283, 0.75 + rng() * 0.65]);
    }
    /* woods of the north: on the ridges round the farms, the village and the base, in clumps, with their own dice */
    { const R = dice(8181), more = Math.round(max * 0.34), key2 = new Set(); let n = 0, k = 0; while (n < more && k++ < more * 14) {
      const w = R(), x = w < 0.5 ? 1295 + R() ** 1.2 * 1250 : w < 0.62 ? 830 + R() * 500 : -330 + R() * 2100, z = w < 0.5 ? -1480 - R() * 1500 : w < 0.62 ? -2400 - R() * 700 : R() < 0.35 ? -2400 - R() * 150 : -3135 - R() ** 1.3 * 620; if (n2(x, z) + n2(z * 0.7, x * 1.3) * 0.5 < 0.35 && R() < 0.95) continue; const q = Math.floor(x / 5.2) * 8192 + Math.floor(z / 5.2); if (key2.has(q) || hash.has(q)) continue; const h = fits(x, z); if (h === null || h > 240) continue; key2.add(q); n++;
      out.push(['tree_' + (R() < 0.6 ? 'park' : 'street') + '_' + 'abc'[Math.floor(R() * 3)], x, h - 0.1, z, R() * 6.283, 0.75 + R() * 0.7]); } }
  }

  // The hill between the cities: the road that winds up to its flat top, lamps, low walls, banners and trees beside it.
  _knoll(land) {
    const K = KNOLL, R = dice(5151), L = [[634, -921], [612, -921], [570, -914], [520, -908], [470, -912], [424, -922], [402, -940], [410, -960], [440, -970], [486, -974], [520, -984], [526, -1000], [506, -1012], [480, -1016], [K.x + 3, -1020], [K.x, -1028]], p = [];
    for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 7); for (let k = i ? 1 : 0; k <= n; k++) p.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } for (let r = 0; r < 14; r++) for (let i = 1; i < p.length - 1; i++) { p[i][0] = (p[i - 1][0] + p[i][0] * 2 + p[i + 1][0]) / 4; p[i][1] = (p[i - 1][1] + p[i][1] * 2 + p[i + 1][1]) / 4; }
    const S = this.knollRoad = new Strip(p, 4.4, land); this.strips.push(S); const top = (x, z, m) => Math.abs(x - K.x) < K.flat + m && Math.abs(z - K.z) < K.flat + m;
    const keep = this.woods.filter(w => !(top(w[1], w[3], 5) || S.at(w[1], w[3], 9) !== null)); this.woods.length = 0; for (const w of keep) this.woods.push(w);
    let d = 0, wall = [], posts = [], ends = [], n = 0, ws = 0, wn = 0; const P = S.p, y = (x, z) => land.meshAt(x, z);
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], q = P[i], l = Math.hypot(q.x - a.x, q.z - a.z), s0 = d; d += l; const mx = (a.x + q.x) / 2, mz = (a.z + q.z) / 2, side = s => [mx + q.nx * s, mz + q.nz * s];
      if (Math.floor(d / 24) > Math.floor(s0 / 24)) { const s = n++ % 2 ? 1 : -1, [x, z] = side(s * 6.4); posts.push([x, y(x, z) - 0.05, z, Math.atan2(-q.nx * s, -q.nz * s)]); this.north.glow.push([mx + q.nx * s * 4.6, mz + q.nz * s * 4.6, 19, 6, 4.2, 2.1]); }
      /* the low wall stands on the side where it goes down; a banner on a pier every 36 m on both sides of the last stretch */
      if (i > 5) { const [x1, z1] = side(5.2), [x2, z2] = side(-5.2), s = y(x1, z1) < y(x2, z2) ? 1 : -1, e = s * 5.15, ax = a.x + a.nx * e, az = a.z + a.nz * e, bx = q.x + q.nx * e, bz = q.z + q.nz * e, w = Math.hypot(bx - ax, bz - az); if (s !== ws) { ws = s; wn = 0; } if (w > l * 0.8 && ++wn > 1) wall.push([(ax + bx) / 2, (a.y + q.y) / 2 - 0.12, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax), 1, w / 3 * 1.03]); }
    }
    /* every stretch of wall starts and ends at a small pier */
    for (let i = 0; i < wall.length; i++) { const w = wall[i], c = Math.cos(w[3]), s = Math.sin(w[3]), h = w[5] * 1.5, far = o => !o || Math.hypot(o[0] - w[0], o[2] - w[2]) > 6; if (far(wall[i - 1])) ends.push([w[0] - c * h, w[1] - 0.02, w[2] + s * h, w[3]]); if (far(wall[i + 1])) ends.push([w[0] + c * h, w[1] - 0.02, w[2] - s * h, w[3]]); } this.app.made?.put('q_hend', ends, 500, { near: [14, 40, 110], shade: 100 });
    for (const s of [-1, 1]) for (const z of [-1023]) posts.push([K.x + s * 9, y(K.x + s * 9, z) - 0.05, z, -s * Math.PI / 2]);
    const rocks = { q_hrock_a: [], q_hrock_b: [], q_hrock_c: [] }; for (let k = 0, t = 0; k < 74 && t < 1500; t++) { const c = R() < 0.55 && this._rk ? this._rk : [K.x + (R() - 0.5) * 2 * (K.flat + K.ax), K.z + (R() - 0.5) * 2 * (K.flat + K.az)], x = c === this._rk ? c[0] + (R() - 0.5) * 9 : c[0], z = c === this._rk ? c[1] + (R() - 0.5) * 9 : c[1], h = y(x, z); if (h < 1.5 || top(x, z, 6) || S.at(x, z, 8.5) !== null) continue; if (c !== this._rk) this._rk = c; k++; const s = c === this._rk && R() < 0.6 ? 0.35 + R() * 0.5 : 0.8 + R() * 0.9; rocks['q_hrock_' + 'abc'[Math.floor(R() * 3)]].push([x, h - 0.12 * s, z, R() * 6.283, s]); if (s > 0.8) (this.knollRocks = this.knollRocks || []).push([x, h, z, s]); }
    for (const k in rocks) this.app.made?.put(k, rocks[k], 500, { near: [16, 45, 130], shade: 90 });
    this.app.made?.put('q_hwall', wall, 420, { near: [14, 40, 110], shade: 120 }); this.app.made?.put('q_hpier', posts, 900, { near: [14, 40, 130], shade: 150 }); this.knollPosts = posts;
    for (let k = 0, t = 0; k < 70 && t < 900; t++) { const x = K.x + (R() - 0.5) * 2 * (K.flat + K.ax), z = K.z + (R() - 0.5) * 2 * (K.flat + K.az), h = y(x, z); if (h < 0.6 || top(x, z, 9) || S.at(x, z, 10) !== null || Math.sin(x * 0.05) + Math.cos(z * 0.043) < 0.1 && R() < 0.75) continue; k++; this.woods.push(['tree_' + (R() < 0.5 ? 'park' : 'street') + '_' + 'abc'[Math.floor(R() * 3)], x, h - 0.1, z, R() * 6.283, 0.55 + R() * 0.55]); }
  }

  mapNorth(g) { this.north.map(g); }

  // the trees, lamps and benches asked for above become real props once the models are loaded
  furnish(sim) { for (const [type, x, y, z, yaw, o] of this.queue) sim.add(type, x, y, z, yaw, { ...o }); for (const [type, x, y, z, yaw, s] of this.woods) sim.add(type, x, y, z, yaw, { scale: s, wood: true }); this.queue.length = 0; this.woods.length = 0; }

  // How much of each district is heard here (0 to 1 each), and what is underfoot.
  mix(x, z) {
    const c = this.app.city, b = c.bounds, out = {}, add = (k, w) => { out[k] = (out[k] || 0) + w; }; let sum = 0;
    for (const [dx, dz, w] of [[0, 0, 2], [55, 0, 1], [-55, 0, 1], [0, 55, 1], [0, -55, 1]]) { const X = x + dx, Z = z + dz, q = c.blockAt(X, Z); let k = null; if (q) k = q.common || q.park ? 'park' : q.kind === 'arcade' || q.kind === 'mall' ? 'shopping' : DISTRICTS[q.district]?.bed || 'quiet'; else if (Z > b.z1 + 250 && X > -1000 && X < 1300) k = 'airport'; else if (X < b.x0 + 14) k = 'harbour'; else k = 'park'; add(k, w); sum += w; }
    for (const k in out) out[k] /= sum; const shore = Math.max(0, 1 - Math.abs(x - this.app.land.coastX(z)) / 110); if (shore > 0) out.harbour = Math.max(out.harbour || 0, shore * 0.9); return out;
  }
  use(x, z) {
    const c = this.app.city, b = c.bounds, q = c.blockAt(x, z), P = this.park; if (P.inside(x, z)) return P.lake(x, z) > 0 ? 'water' : P.pathDist(x, z) < 0 ? 'gravel' : 'grass'; if (q) { if (x < q.x0 + 4.6 || x > q.x1 - 4.6 || z < q.z0 + 4.6 || z > q.z1 - 4.6) return 'concrete'; let k = q.park ? 'grass' : 'concrete'; for (const y of q.yards || []) if (x > y.x0 && x < y.x1 && z > y.z0 && z < y.z1) k = y.kind === 'garden' || y.kind === 'pitch' ? 'grass' : y.kind === 'gravel' ? 'gravel' : 'concrete'; return k; }
    if (x > b.x0 - 30 && x < b.x1 && z > b.z0 && z < b.z1) return 'concrete'; for (const s of this.strips) if (s.at(x, z) !== null) return 'concrete'; const A = this.airport; if (Math.abs(z - A.runway.z) < 24 || Math.abs(z - A.taxi) < 9 || (x > A.apron[0] && x < A.apron[2] && z > A.apron[1] && z < A.apron[3])) return 'concrete'; return 'grass';
  }

  addSolids(solids) {
    for (const [x, y, z, s] of this.knollRocks || []) solids.add(x - s * 0.8, y - 1, z - s * 0.7, x + s * 0.8, y + s * 0.85, z + s * 0.7, { type: 'place' });
    for (const [x, y, z] of this.knollPosts || []) solids.add(x - 0.5, y, z - 0.5, x + 0.5, y + 4.4, z + 0.5, { type: 'place' });
    const put = (l, type) => { for (const s of l) solids.add(...s, { type }); }; put(this.places.solids, 'place'); this.bowl?.addSolids(solids); put(this.airport.solids, 'place'); put(this.bridge.solids, 'bridge');
    for (const h of this.app.city.houses) if (h.gbox) { const [x, z, w, d] = h.gbox; solids.add(x - w / 2, 0, z - d / 2, x + w / 2, 2.9, z + d / 2, { type: 'place' }); }
    this.north.addSolids(solids); this.park.addSolids(solids); const base = solids.terrain, strips = this.strips; solids.terrain = (x, z) => { let y = base(x, z); if (y > -0.5) for (const s of strips) { const h = s.at(x, z); if (h !== null && h > y) y = h; } return y; };
  }
}
void THREE;
