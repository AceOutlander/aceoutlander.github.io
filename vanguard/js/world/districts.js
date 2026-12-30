// What stands on the blocks outside downtown. Every district has its own way of filling a block: tenements wall to
// wall round a yard, houses with gardens, apartment blocks round a court, sheds and tanks in the works, stacks of
// containers on the quay. Fills in city.yards (what the ground inside the pavement is), city.houses (roofs, porches,
// garages) and city.spots (places for landmarks and big machinery, see landmarks.js).
import { SIDEWALK } from './city.js';

const PI = Math.PI;

export function fillDistrict(city, blk, rng) {
  const c = new Lot(city, blk, rng), f = FILL[blk.kind] || FILL[blk.district]; f(c, rng);
}

export class Lot {
  constructor(city, blk, rng) {
    this.city = city; this.blk = blk; this.rng = rng; this.x0 = blk.x0 + SIDEWALK; this.x1 = blk.x1 - SIDEWALK; this.z0 = blk.z0 + SIDEWALK; this.z1 = blk.z1 - SIDEWALK; this.W = this.x1 - this.x0; this.D = this.z1 - this.z0; this.cx = blk.cx; this.cz = blk.cz;
  }
  r(a, b) { return a + (b - a) * this.rng(); }
  n(a, b) { return Math.floor(this.r(a, b + 0.999)); }
  pick(...l) { return l[Math.floor(this.rng() * l.length)]; }
  add(x, z, w, d, floors, style, extra = {}) { const b = this.city.buildings.add({ x, z, w, d, floors, style, ...extra }, this.rng); b.district = this.blk.district; b.noShops = !!extra.noShops; this.blk.lots.push(b); return b; }
  yard(kind, x0 = this.x0, z0 = this.z0, x1 = this.x1, z1 = this.z1, lift = 0) { const y = { kind, x0, z0, x1, z1, lift, blk: this.blk }; this.city.yards.push(y); (this.blk.yards || (this.blk.yards = [])).push(y); return y; }
  spot(kind, x, z, yaw = 0, o = {}) { this.city.spots.push({ kind, x, z, yaw, blk: this.blk, ...o }); }
}

export const FILL = {
  // ---- Northgate: apartment houses round a garden court, a few towers by the water and the park ----
  north(c, rng) {
    const { x0, x1, z0, z1, W, D, cx, cz } = c, water = c.blk.i === 0, byPark = c.blk.i >= 1 && c.blk.i <= 6 && c.blk.j >= 1;
    c.yard('garden', x0 + 1, z0 + 1, x1 - 1, z1 - 1); const st = () => c.pick('apartment', 'apartment', 'brickBlock', 'graniteTower', 'officeConcrete');
    const k = rng();
    if (water && k < 0.55 || k < 0.2) {                                                          // two slim towers in a garden
      for (const s of [-1, 1]) c.add(cx + s * W * 0.27, cz + s * D * c.r(0.02, 0.12), c.r(22, 27), c.r(22, 27), c.n(18, 32), c.pick('apartment', 'glassTower', 'apartment'), { homes: true });
      c.yard('plaza', cx - 5, z0, cx + 5, z1, 0.01);
    } else if (k < 0.6) {                                                                         // a perimeter block, open in the middle of one side
      const t = 15, h = c.n(6, 11), s = st(); c.add(cx, z0 + t / 2, W, t, h, s, { homes: true }); c.add(x0 + t / 2, (z0 + t + z1) / 2 + 0.5, t, D - t - 1, h + c.n(-1, 3), st(), { homes: true }); c.add(x1 - t / 2, (z0 + t + z1) / 2 + 0.5, t, D - t - 1, h + c.n(-1, 3), st(), { homes: true });
    } else {                                                                                      // four houses, two deep
      const gx = c.r(4, 7), w = (W - gx * 2) / 3; for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const d = c.r(20, 24); c.add(x0 + w / 2 + a * (w + gx), s ? z1 - d / 2 : z0 + d / 2, w, d, c.n(byPark ? 8 : 5, byPark ? 16 : 11), st(), { homes: true }); }
    }
  },

  // ---- Ostler Quarter: narrow brick tenements shoulder to shoulder, workshops in the yard behind ----
  ostler(c, rng) {
    const { x0, x1, z0, z1, cx, cz, D } = c, { i, j } = c.blk;
    if (i === 8 && j === 8) {                                                                     // the market square with its clock tower
      c.yard('cobbles'); c.spot('clocktower', cx, cz + 4); for (const [x, z] of [[-24, -12], [-14, -12], [14, -12], [24, -12], [-24, 14], [24, 14]]) c.spot('stall', cx + x, cz + z, z < 0 ? 0 : PI); return;
    }
    if (i === 7 && j === 5) { c.yard('garden'); c.spot('church', cx, cz, 0); return; }
    c.yard('cobbles', x0 + 1, z0 + 1, x1 - 1, z1 - 1);
    const lane = rng() < 0.45, row = (z, d, dir, a, b) => { let x = a; while (x < b - 5) { let w = c.r(7.4, 12.5); if (b - x - w < 6) w = b - x; if (rng() < 0.045 && x > a + 10) { x += 4; continue; } c.add(x + w / 2, z + dir * d / 2, w - 0.02, d + c.r(-1, 0.6), c.n(3, 6), 'tenement', { homes: true, escape: dir }); x += w; } };
    const d = c.r(14, 16.5); row(z0, d, 1, x0, lane ? cx - 3 : x1); if (lane) row(z0, d, 1, cx + 3, x1); row(z1, d, -1, x0, lane ? cx - 3 : x1); if (lane) row(z1, d, -1, cx + 3, x1);
    // the ends of the block along the avenues
    for (const s of [0, 1]) { const a = z0 + d + 1.2, b = z1 - d - 1.2; let z = a; const w = c.r(12, 15); while (z < b - 6) { let l = c.r(8, 13); if (b - z - l < 6) l = b - z; c.add(s ? x1 - w / 2 : x0 + w / 2, z + l / 2, w, l - 0.02, c.n(3, 5), 'tenement', { homes: true }); z += l; } }
    for (let k = c.n(1, 3); k > 0; k--) c.add(cx + c.r(-22, 22) * (k / 3), cz + c.r(-3, 3), c.r(8, 12), c.r(6, 8), c.n(0, 1), 'workshop', { noShops: true });
  },

  // ---- Lantern Row: big stores, side by side, with screens on them ----
  lantern(c, rng) {
    const { x0, x1, W, D, cx, cz, z0, z1 } = c; c.yard('plaza'); const k = rng(), st = () => c.pick('graniteTower', 'glassTower', 'stripOffice', 'brickBlock');
    if (c.blk.i === 9 && c.blk.j === 11) {                                                        // Lantern Circus: a square under the screens
      c.add(x0 + 15, cz, 30, D, 9, 'glassTower', { screens: 2 }); c.add(x1 - 15, cz, 30, D, 7, 'graniteTower', { screens: 2 }); c.spot('fountain', cx, cz); return;
    }
    if (k < 0.35) { c.add(x0 + W * 0.33, cz, W * 0.64, D, c.n(5, 8), st(), { screens: 2 }); c.add(x1 - W * 0.155, cz, W * 0.31, D - 1, c.n(7, 14), st(), { screens: 1 }); }
    else for (const s of [0, 1]) { const n = c.n(2, 3), w = (W - (n - 1) * 0.6) / n; for (let a = 0; a < n; a++) c.add(x0 + w / 2 + a * (w + 0.6), s ? z1 - D * 0.24 : z0 + D * 0.24, w - 0.4, D * 0.47, c.n(4, 9), st(), { screens: rng() < 0.5 ? 1 : 0 }); }
  },
  // a street for walking: shops on both sides under strings of lights
  arcade(c, rng) {
    const { x0, x1, z0, z1, cz } = c; c.yard('plaza'); const gap = 15;
    for (const s of [0, 1]) { let x = x0; const d = (c.D - gap) / 2; while (x < x1 - 8) { let w = c.r(15, 24); if (x1 - x - w < 12) w = x1 - x; const b = c.add(x + w / 2, s ? z1 - d / 2 : z0 + d / 2, w - 0.02, d, c.n(2, 5), c.pick('brickBlock', 'tenement', 'graniteTower', 'officeConcrete', 'stripOffice'), { homes: false }); b.open = [s ? 2 : 0]; x += w; } }
    for (let x = x0 + 12; x < x1 - 8; x += 13) c.spot('lights', x, cz, 0, { span: gap }); c.blk.mall = { z: cz, w: gap };
  },

  // ---- Ashby Fields: houses with gardens, along both long sides of the block ----
  suburb(c, rng) { FILL.houses(c, rng); },
  houses(c, rng) {
    const { x0, x1, z0, z1, D, cz } = c; c.yard('garden', c.blk.x0 + 3.2, c.blk.z0 + 3.2, c.blk.x1 - 3.2, c.blk.z1 - 3.2);
    for (const s of [0, 1]) {
      const dir = s ? 1 : -1, front = s ? z1 : z0; let x = x0 + 1; const n = Math.floor((x1 - x0 - 2) / c.r(16.5, 19)), plot = (x1 - x0 - 2) / n;
      for (let k = 0; k < n; k++, x += plot) {
        const w = Math.min(plot - 5.8, c.r(9.5, 12.5)), d = c.r(8.6, 10.5), left = rng() < 0.5, back = c.r(6, 8.4), hx = left ? x + 1.6 + w / 2 : x + plot - 1.6 - w / 2, hz = front - dir * (back + d / 2), two = rng() < 0.66;
        const b = c.add(hx, hz, w, d, two ? 1 : 0, c.pick('houseRender', 'houseRender', 'houseBrick'), { homes: true, noShops: true, roof: true });
        const gx = left ? x + 1.6 + w + 1.7 : x + plot - 1.6 - w - 1.7;
        c.city.houses.push({ b, dir, face: s ? 0 : 2, plot: [x, x + plot], front, drive: gx, garage: rng() < 0.6, axis: rng() < 0.62 ? 0 : 1, rise: c.r(2.2, 3.4), hip: rng() < 0.3, tone: Math.floor(rng() * 5), porch: rng() < 0.7, door: Math.floor(rng() * 6), fence: rng() < 0.55, blk: c.blk, mid: cz, left });
      }
    }
  },
  school(c) {
    const { x0, x1, z0, z1, cx, cz } = c; c.yard('garden'); c.yard('pitch', x0 + 6, z0 + 6, x0 + 88, z1 - 6, 0.012); c.add(x1 - 40, z0 + 11, 70, 17, 1, 'brickBlock', { noShops: true }); c.add(x1 - 13, cz + 6, 17, 34, 2, 'officeConcrete', { noShops: true }); c.yard('asphalt', x1 - 74, z0 + 22, x1 - 24, z1 - 3, 0.012); void cx;
  },

  // ---- Eastmarket: low shops set back behind their car parks ----
  east(c, rng) {
    const { x0, x1, z0, z1, W, D, cx, cz } = c, k = rng(); c.yard('asphalt');
    if (k < 0.45) {                                                                               // a strip of shops, cars in front
      const s = rng() < 0.5 ? 1 : -1, d = c.r(16, 20), z = s > 0 ? z0 + d / 2 : z1 - d / 2; let x = x0; while (x < x1 - 8) { let w = c.r(22, 34); if (x1 - x - w < 16) w = x1 - x; const b = c.add(x + w / 2, z, w - 0.02, d, c.n(0, 1), c.pick('stripLow', 'stripLow', 'brickBlock')); b.open = [s > 0 ? 0 : 2]; x += w; }
      c.yard('parking', x0 + 2, s > 0 ? z0 + d + 5 : z0 + 2, x1 - 2, s > 0 ? z1 - 2 : z1 - d - 5, 0.012); c.spot('polesign', x1 - 5, s > 0 ? z1 - 4 : z0 + 4, 0);
    } else if (k < 0.62) { c.spot('fuel', cx - 14, cz, 0); const b = c.add(x1 - 13, cz, 20, 26, 0, 'stripLow'); b.open = [3]; }
    else if (k < 0.8) { const h = c.n(4, 8); c.add(x0 + 22, cz, 40, D - 8, h, c.pick('officeConcrete', 'stripOffice')); c.yard('parking', x0 + 46, z0 + 2, x1 - 2, z1 - 2, 0.012); }
    else for (const s of [0, 1]) for (let a = 0; a < 3; a++) { const w = W / 3; c.add(x0 + w / 2 + a * w, s ? z1 - 11 : z0 + 11, w - 4, 21, c.n(1, 4), c.pick('brickBlock', 'tenement', 'officeConcrete'), { homes: rng() < 0.6 }); }
  },
  mall(c) {
    const { x0, x1, z0, z1, cx } = c; c.yard('asphalt'); const b = c.add(cx, z0 + 30, c.W - 24, 54, 1, 'stripLow', { screens: 2 }); b.open = [0]; c.add(x0 + 20, z0 + 76, 34, 30, 2, 'stripOffice'); c.yard('parking', x0 + 3, z0 + 96, x1 - 3, z1 - 3, 0.012); c.yard('parking', x0 + 42, z0 + 63, x1 - 3, z0 + 92, 0.012); c.spot('polesign', x1 - 8, z1 - 6, 0);
  },
  stadium(c) { c.yard('plaza'); c.spot('stadium', c.cx, c.cz, 0, { w: c.W - 12, d: c.D - 10 }); },

  // ---- Cormorant Docks ----
  docks(c, rng) {
    const { x0, x1, z0, z1, W, D, cx, cz } = c; c.yard('concrete'); const two = rng() < 0.6;
    if (two) for (const s of [0, 1]) c.add(cx, s ? z1 - D * 0.23 : z0 + D * 0.23, W - c.r(2, 10), D * 0.42, c.n(1, 3), c.pick('warehouse', 'warehouse', 'shed'), { noShops: true });
    else { c.add(cx - W * 0.16, cz, W * 0.62, D - 6, c.n(1, 4), 'warehouse', { noShops: true }); c.spot('stack', x1 - 15, cz, PI / 2, { n: 8, m: 2 }); }
    c.spot('truck', cx + c.r(-20, 20), cz, PI / 2);
  },
  containers(c) { const { x0, x1, z0, z1, W, D } = c; c.yard('concrete'); for (let z = z0 + 16; z < z1 - 14; z += 23) c.spot('stack', x0 + W / 2 + 6, z, 0, { n: 9, m: 2, wide: W - 22 }); void x1; void D; c.blk.quay = true; },

  // ---- Brandt Works ----
  works(c, rng) {
    const { x0, x1, z0, z1, W, D, cx, cz } = c, k = rng(); c.yard(rng() < 0.5 ? 'concrete' : 'asphalt');
    if (k < 0.4) { const w = W * c.r(0.5, 0.66); c.add(x0 + w / 2 + 1, cz, w, D - 6, 0, 'shed', { noShops: true, saw: true }); c.add(x1 - (W - w - 8) / 2, z0 + 12, W - w - 8, 22, c.n(1, 3), 'brickBlock', { noShops: true }); c.spot('truck', x1 - 16, z1 - 12, 0); }
    else if (k < 0.7) for (const s of [0, 1]) c.add(cx, s ? z1 - D * 0.23 : z0 + D * 0.23, W - c.r(2, 12), D * 0.42, c.n(0, 2), c.pick('shed', 'warehouse'), { noShops: true });
    else { c.add(x0 + 20, cz, 38, D - 8, c.n(2, 4), 'warehouse', { noShops: true }); c.spot('chimney', x0 + 46, z0 + 9, 0, { h: c.r(34, 48) }); for (let a = 0; a < 3; a++) c.spot('silo', x1 - 9 - a * 9.4, z0 + 9, 0, { r: 4.2, h: 17 }); c.spot('stack', x1 - 20, z1 - 14, 0, { n: 3, m: 1 }); }
  },
  power(c) { const { x0, x1, z0, z1, cz } = c; c.yard('concrete'); c.add(x0 + 62, cz + 8, 112, 46, 5, 'warehouse', { noShops: true }); for (let k = 0; k < 3; k++) c.spot('chimney', x0 + 28 + k * 34, z0 + 20, 0, { h: 92, r: 4.2, big: true }); c.spot('cooling', x1 - 38, z0 + 42, 0, { r: 30, h: 74 }); c.spot('cooling', x1 - 38, z1 - 36, 0, { r: 30, h: 74 }); },
  factory(c) { const { x0, z0, z1, x1, cx, cz } = c; c.yard('asphalt'); c.add(cx - 20, cz, 150, 74, 0, 'shed', { noShops: true, saw: true }); c.add(x0 + 30, z0 + 13, 50, 20, 3, 'brickBlock', { noShops: true }); c.yard('parking', cx + 60, z0 + 4, x1 - 4, z1 - 4, 0.012); c.spot('chimney', cx - 60, z1 - 14, 0, { h: 55 }); c.spot('watertower', cx + 30, z1 - 12); },
  tanks(c) { const { x0, z0, cx, D } = c; c.yard('gravel'); for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) c.spot('tank', x0 + 22 + a * 43, z0 + D * (b + 0.5) / 3, 0, { r: 16, h: 13 }); void cx; },
  railyard(c) { const { x0, x1, z0, cz } = c; c.yard('gravel'); for (let k = 0; k < 6; k++) c.spot('track', x0, z0 + 9 + k * 9, 0, { len: x1 - x0, train: k % 3 !== 1 }); void cz; },
};
