// His home: a glass penthouse on the roof of a downtown tower. It stands on a deck that covers the whole roof; one long
// side is open to a terrace with a landing mark and a pool, looking west over the bay.
//
// Frame of the house: x along its length, +z out over the terrace, y = 0 the floor. `yaw` values handed out are in the
// player's convention (0 looks along -Z of the world, and so does his model when it is turned by that angle).
import * as THREE from 'three/webgpu';
import { SetMesh } from './pentset.js';
import { PK, PLAN, AREA, SUIT_NAMES, PrintSheet, pentMaterials, levels } from '../gfx/pentmat.js';
import { Gfx } from '../gfx/renderer.js';
import { ALCOVES, CORNERS, DOWN, Downstairs, HOLES } from './downstairs.js';

const { hx: HX, zb: ZB, zf: ZF, ceil: CEIL } = PLAN, TOP = 4.08, OVER = { x: 12.6, z0: -17.0, z1: 0.5 }, PI = Math.PI;
const POOL = { x0: -17, z0: 10.6, x1: -3, z1: 15.6 }, WATER = -0.09, PAD = [3.6, 7.4], BAY = 1.14, POST = 0.12, ROW0 = -5.86;     // the row of alcoves starts here
const FAR_FIT = 350, FAR_GLASS = 700;
// colours
const BRONZE = '#2c2824', STEEL = '#8d8f92', BRASS = '#b59b6c', WALNUT = '#8c7059', DARKOAK = '#54433a', OAK = '#b3a087', CEDAR = '#b39272', TEAK = '#9c8467', STONE = '#b0a99c', MARBLE = '#d8d3c8', GREIGE = '#b3a998', LINEN = '#dcd5c8', RUST = '#9c4d2a', NAVY = '#22344a', COGNAC = '#7c4424';
const WARM = [1, 0.74, 0.46], COOL = [0.92, 0.96, 1];

export class Penthouse {
  // Before the physics start: choose the tower, make it safe, put down everything one can bump into.
  constructor(app) {
    this.app = app; const b = this.building = Penthouse.choose(app.buildings.list), v = b.volumes[b.volumes.length - 1]; b.immune = true;              // see sim/collapse.js
    for (const q of b.roofBoxes || []) q.maxY = b.base + v.y1; for (const q of b.rim || []) q.off = true;          /* his own roof is a floor laid over the parapet */
    this.x = b.x; this.y = b.base + v.y1 + 0.14; this.z = b.z; this.yaw = -PI / 2; this.cs = Math.cos(this.yaw); this.sn = Math.sin(this.yaw); this.RX = v.d / 2; this.RZ = v.w / 2;      // half the roof, in the house's frame
    this.L = levels(); this.night = -1; this.occ = []; this.lamps = []; this.trees = []; this.panes = []; this.props = [];
    this.shell = new SetMesh(31); this.fit = new SetMesh(77); this.down = new Downstairs(app, this); this.down.hollow(b); this._deck(); this._house(); this._terrace(); this._media(); this._living(); this._kitchen(); this._console(); this._reading();
    const at = (x, y, z, look = 0) => { const p = this.world(x, y, z); return { x: p[0], y: p[1], z: p[2], yaw: norm(look + this.yaw) }; };
    this.spawn = at(PAD[0], 0, PAD[1], 0);
    this.stations = [{ id: 'training', ...at(-7.75, 0, -5.4, PI / 2), r: 1.5 }, { id: 'screen', ...at(3.3, 0, -7.6, -PI / 2), r: 1.6 }, ...CORNERS.map(([id, x, z, yaw, r]) => ({ id, ...at(x, DOWN, z, yaw), r }))];          /* suits, bed and front pages are downstairs */
    this.alcoves = SUIT_NAMES.map((name, i) => ({ name, ...at(ALCOVES[i][0], DOWN + ALCOVES[i][1], ALCOVES[i][2], ALCOVES[i][3]) }));
  }
  // Always the same one: the tallest plain flat roof of at least 34 x 34 m within 130 m of where the game begins.
  static choose(list) { let best = null; for (const b of list) { const v = b.volumes[b.volumes.length - 1]; if (b.mast || b.spec.roof || b.style === 'shed' || Math.min(v.w, v.d) < 34 || v.d < 38 || Math.hypot(b.x + 58, b.z - 40) > 130) continue; if (!best || b.height > best.height) best = b; } return best || list.reduce((a, b) => b.floors > 20 && b.w * b.d > a.w * a.d ? b : a); }

  // the open corner of the terrace over the avenue, and which way it looks
  edge() { const a = this.world(this.RX - 1.7, 0, this.RZ - 1.7), b = this.world(-this.RX + 1.7, 0, this.RZ - 1.7), p = a[2] < b[2] ? a : b, x = 58, s = p[0] > this.x ? 1 : -1; void x; return { x: p[0], y: p[1] + 0.02, z: p[2], yaw: -s * 0.22 }; }

  // ---- frames ----
  world(x, y, z) { return [this.x + x * this.cs + z * this.sn, this.y + y, this.z - x * this.sn + z * this.cs]; }
  get poolRect() { return POOL; }
  local(x, y, z) { const a = x - this.x, b = z - this.z; return [a * this.cs - b * this.sn, y - this.y, a * this.sn + b * this.cs]; }
  inside(x, y, z) { if (Math.abs(x - this.x) > 20 || Math.abs(z - this.z) > 20) return false; if (y < this.y - 0.4) return this.down.inside(x, y, z); const p = this.local(x, y, z); return Math.abs(p[0]) < HX && p[1] > -0.3 && p[1] < CEIL && p[2] > ZB && p[2] < ZF; }
  onTerrace(x, y, z) { const p = this.local(x, y, z); return Math.abs(p[0]) < this.RX && Math.abs(p[2]) < this.RZ && p[1] > -0.4 && p[1] < 4 && !this.inside(x, y, z); }

  // ---- things in the way ----
  solid(x0, y0, z0, x1, y1, z1) { const a = this.world(x0, y0, z0), b = this.world(x1, y1, z1), m = Math.min, M = Math.max; return this.app.solids.add(m(a[0], b[0]), a[1], m(a[2], b[2]), M(a[0], b[0]), b[1], M(a[2], b[2]), { type: 'penthouse' }); }
  shade(x0, y0, z0, x1, y1, z1) { this.occ.push([x0, y0, z0, x1, y1, z1]); }
  // in the frame a mesh stands in at the moment; how: 's' solid, 'o' throws soft shade
  block(M, x0, y0, z0, x1, y1, z1, how = 'so') { const [ox, oy, oz, c, s] = M.o, X = [], Z = []; for (const x of [x0, x1]) for (const z of [z0, z1]) { X.push(ox + x * c + z * s); Z.push(oz - x * s + z * c); } const a = [Math.min(...X), oy + y0, Math.min(...Z), Math.max(...X), oy + y1, Math.max(...Z)]; if (how.includes('s')) this.solid(...a); if (how.includes('o')) this.shade(...a); }
  lamp(x, y, z, i, o = {}) { this.lamps.push({ x, y, z, i, ...o }); }

  // ---------------------------------------------------------------- deck, pool, railing
  _deck() {
    const S = this.shell, { RX, RZ } = this, P = POOL, ex = RX + 0.14, ez = RZ + 0.14, wood = [-18.7, 7.0, -1.3, RZ - 0.45], hole = (o, r) => [r[0] - o[0], o[1] - r[3], r[2] - o[0], o[1] - r[1]];
    // stone: slabs in half bond; boards round the pool
    const o = [-ex, ez], cut = [hole(o, [-HX, ZB, HX, ZF]), hole(o, wood)]; S.paint(STONE, PK.SLAB, 0.62, 0, 1.2); S.plane([-ex, 0, ez], [ex * 2, 0, 0], [0, 0, -ez * 2], [0, 1, 0], 0.62, 0.62, { holes: cut });
    const c = 0.32, w0 = [wood[0], wood[3]]; S.paint(TEAK, PK.PLANK, 0.68, 0, 0.14); S.plane([wood[0], 0, wood[3]], [wood[2] - wood[0], 0, 0], [0, 0, wood[1] - wood[3]], [0, 1, 0], 0.7, 0.7, { holes: [hole(w0, [P.x0 - c, P.z0 - c, P.x1 + c, P.z1 + c])] });
    S.paint(BRONZE, 0, 0.45, 0.8); for (const [a, b, d, e] of [[wood[0], wood[1], wood[2], wood[1]], [wood[2], wood[1], wood[2], wood[3]], [wood[0], wood[1], wood[0], wood[3]]]) S.slab(Math.min(a, d) - 0.02, -0.05, Math.min(b, e) - 0.02, Math.max(a, d) + 0.02, 0.004, Math.max(b, e) + 0.02, { r: 0.002 });
    // the rim of the pool
    S.paint('#cbc5b8', PK.CONCRETE, 0.55); const L = P.x1 - P.x0 + c * 2, n = 12; for (let i = 0; i < n; i++) for (const z of [P.z0 - c / 2, P.z1 + c / 2]) S.box(P.x0 - c + L * (i + 0.5) / n, -0.115, z, L / n - 0.006, 0.27, c, { r: 0.014 }); for (let i = 0; i < 4; i++) for (const x of [P.x0 - c / 2, P.x1 + c / 2]) S.box(x, -0.115, P.z0 + (P.z1 - P.z0) * (i + 0.5) / 4, c, 0.27, (P.z1 - P.z0) / 4 - 0.006, { r: 0.014 });
    // the edge of the roof: a dark band over the parapet with a line of light under its lip
    S.paint(BRONZE, PK.PANEL, 0.42, 0.75); for (const s of [-1, 1]) { S.box(0, -0.2, s * (ez + 0.03), ex * 2 + 0.12, 0.42, 0.12, { r: 0.02 }); S.box(s * (ex + 0.03), -0.2, 0, 0.12, 0.42, ez * 2, { r: 0.02 }); } S.paint(WARM, PK.LAMP, 0.5, 0, 2.2); for (const s of [-1, 1]) { S.box(0, -0.43, s * (ez + 0.03), ex * 2, 0.035, 0.05, { r: 0 }); S.box(s * (ex + 0.03), -0.43, 0, 0.05, 0.035, ez * 2, { r: 0 }); }
    // what he stands on
    { const [a, b] = HOLES, y = -0.6; this.solid(-ex, y, -ez, ex, 0, a[1]); this.solid(-ex, y, a[1], a[0], 0, a[3]); { const q = this.solid(a[2], y, a[1], b[0], 0, a[3]); if (q) q.step = true; } this.solid(b[2], y, a[1], ex, 0, a[3]); this.solid(-ex, y, a[3], ex, 0, P.z0); }          /* open where the stairs and the lift come up */ this.solid(-ex, -0.6, P.z1, ex, 0, ez); this.solid(-ex, -0.6, P.z0, P.x0, 0, P.z1); this.solid(P.x1, -0.6, P.z0, ex, 0, P.z1);
    // glass railing: a steel shoe, clear panes, a slim rail
    const gx = RX - 0.12, gz = RZ - 0.12, F = this.fit; const run = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, k = Math.round(len / 1.7); for (let i = 0; i < k; i++) { const a = len * i / k + 0.012, b = len * (i + 1) / k - 0.012; this.panes.push([[ax + ux * a, 0.05, az + uz * a], [ux * (b - a), 0, uz * (b - a)], 0.98, 1]); }
      F.paint(STEEL, 0, 0.32, 0.9); F.box((ax + bx) / 2, 0.05, (az + bz) / 2, ux ? len : 0.07, 0.1, uz ? len : 0.07, { r: 0.01 }); F.box((ax + bx) / 2, 1.055, (az + bz) / 2, ux ? len : 0.05, 0.035, uz ? len : 0.05, { r: 0.012 }); this.solid(Math.min(ax, bx) - 0.05, 0, Math.min(az, bz) - 0.05, Math.max(ax, bx) + 0.05, 1.08, Math.max(az, bz) + 0.05); };
    run(-gx, gz, gx, gz); run(-gx, -gz, gx, -gz); run(-gx, -gz, -gx, gz); run(gx, -gz, gx, gz);
  }

  // ---------------------------------------------------------------- the house
  _house() {
    const S = this.shell, F = this.fit, D = ZF - ZB, bronze = () => S.paint(BRONZE, 0, 0.4, 0.8);
    S.paint(OAK, PK.PLANK, 0.36, 0, 0.19); S.plane([-HX, 0, ZF], [HX * 2, 0, 0], [0, 0, -D], [0, 1, 0], 0.34, 0.34, { off: [0.4, 0.05], holes: HOLES.map(q => [q[0] + HX, ZF - q[3], q[2] + HX, ZF - Math.max(q[1], ZB + 0.001)]) });
    bronze(); S.slab(-HX, -0.03, ZF - 0.05, HX, 0.006, ZF + 0.05, { r: 0.004 });
    // ceiling and soffit in one: boards from the back wall out over the terrace
    S.paint(CEDAR, PK.PLANK, 0.55, 0, 0.12); S.plane([-OVER.x + 0.14, CEIL, OVER.z0 + 0.14], [0, 0, OVER.z1 - OVER.z0 - 0.28], [OVER.x * 2 - 0.28, 0, 0], [0, -1, 0], 0.42, 0.42, {});
    // the roof: a thin edge, thicker further in
    S.paint('#3a3733', PK.PANEL, 0.42, 0.7); const ox = OVER.x, z0 = OVER.z0, z1 = OVER.z1; for (const s of [-1, 1]) S.slab(s * ox - (s > 0 ? 0.14 : 0), CEIL - 0.03, z0, s * ox + (s > 0 ? 0 : 0.14), CEIL + 0.26, z1, { r: 0.018 }); S.slab(-ox + 0.14, CEIL - 0.03, z1 - 0.14, ox - 0.14, CEIL + 0.26, z1, { r: 0.018 }); S.slab(-ox + 0.14, CEIL - 0.03, z0, ox - 0.14, CEIL + 0.26, z0 + 0.14, { r: 0.018 });
    S.paint('#8f8b83', PK.CONCRETE, 0.9); S.plane([-ox + 0.12, CEIL + 0.22, z1 - 0.12], [ox * 2 - 0.24, 0, 0], [0, 0, z0 - z1 + 0.24], [0, 1, 0], 1.6, 1.6); S.paint('#716d66', PK.PANEL, 0.6, 0.2); S.slab(-ox + 1.6, CEIL + 0.2, z0 + 1.2, ox - 1.6, TOP, z1 - 2.4, { r: 0.03 });
    this.solid(-ox, CEIL, z0, ox, TOP, z1); this.shade(-ox, CEIL + 0.02, z0, ox, TOP, z1);
    // on top: solar panels in rows
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const x = -8.6 + i * 2.15, z = -13.2 + r * 3.3; F.paint('#0d1524', 0, 0.12, 0.35).box(x, TOP + 0.3, z, 2.05, 0.035, 1.55, { r: 0, rx: 0.2 }); F.paint(STEEL, 0, 0.4, 0.9).box(x, TOP + 0.13, z - 0.6, 1.9, 0.3, 0.04, { r: 0 }); }
    // columns, and the slim frame of the glass sides
    bronze(); for (const x of [-HX, -3.8, 3.8, HX]) { S.box(x, CEIL / 2, ZF, 0.13, CEIL, 0.13, { r: 0.016 }); S.box(x, 0.01, ZF, 0.24, 0.02, 0.24, { r: 0.004 }); this.solid(x - 0.07, 0, ZF - 0.07, x + 0.07, CEIL, ZF + 0.07); this.shade(x - 0.065, 0, ZF - 0.065, x + 0.065, CEIL, ZF + 0.065); }
    S.box(0, CEIL - 0.05, ZF, HX * 2, 0.1, 0.1, { r: 0.01 });
    for (const s of [-1, 1]) { const x = s * HX, k = 5, L = D - 0.07; bronze(); S.box(x, 0.035, (ZB + ZF) / 2, 0.09, 0.07, D, { r: 0.01 }); S.box(x, CEIL - 0.05, (ZB + ZF) / 2, 0.09, 0.1, D, { r: 0.01 }); for (let i = 1; i < k; i++) S.box(x, CEIL / 2, ZB + L * i / k, 0.1, CEIL, 0.05, { r: 0.008 }); for (let i = 0; i < k; i++) this.panes.push([[x, 0.07, ZB + L * i / k + 0.02], [0, 0, L / k - 0.04], CEIL - 0.17, 0]); this.solid(x - 0.07, 0, ZB, x + 0.07, CEIL, ZF); }
    // the back wall: concrete outside, timber panels inside with thin dark joints
    S.paint('#8c877e', PK.CONCRETE, 0.85); S.slab(-HX - 0.05, 0, ZB - 0.3, HX + 0.05, CEIL, ZB - 0.04, { r: 0.01 }); S.paint(DARKOAK, PK.PANEL, 0.8); S.slab(-HX, 0, ZB - 0.05, HX, CEIL, ZB - 0.02, { r: 0 }); for (let i = 0; i < 20; i++) { const w = HX * 2 / 20, x = -HX + w * (i + 0.5); for (let j = 0; j < 4; j++) { const h = (CEIL - 0.06) / 4; S.paint(WALNUT, PK.WOOD, 0.46); S.box(x, 0.03 + h * (j + 0.5), ZB - 0.012, w - (0.008), h - (j === 3 ? 0 : -0.001), 0.024, { r: 0.003, grain: 'y', skip: 'k' }); } } this.solid(-HX, 0, ZB - 0.3, HX, CEIL, ZB); this.shade(-HX, 0, ZB - 0.3, HX, CEIL, ZB - 0.01);
    // lines of light in the ceiling; small lamps under the overhang
    for (const z of PLAN.lines) { F.paint('#0e0d0c', 0, 0.6); F.box(0, CEIL - 0.006, z, PLAN.lineX * 2 + 0.06, 0.014, 0.1, { r: 0.002 }); F.paint(WARM, PK.LAMP, 0.5, 0, 7); F.box(0, CEIL - 0.012, z, PLAN.lineX * 2, 0.012, 0.045, { r: 0 }); for (let i = 0; i < 9; i++) this.lamp(-9.6 + i * 2.4, CEIL - 0.06, z, 1.05, { down: 0.8, r: 7.5 }); }
    for (let i = 0; i < 9; i++) { const x = -10.4 + i * 2.6; F.paint('#0e0d0c', 0, 0.5, 0.5); F.turn(x, CEIL - 0.012, -0.95, [[0.075, 0.013], [0.075, 0], [0.05, 0]], 18, true); F.paint(WARM, PK.LAMP, 0.5, 0, 9); F.turn(x, CEIL - 0.008, -0.95, [[0, 0], [0.05, 0]], 14); this.lamp(x, CEIL - 0.05, -0.95, 1.9, { down: 1.8, r: 7 }); this.lamp(x, 2.3, ZF + 0.02, 1.15, { r: 14, from: ZF + 0.03 }); }
  }

  // ---------------------------------------------------------------- outside
  _terrace() {
    const F = this.fit, { RX, RZ } = this;
    // the landing mark: a dark disc let into the stone, a ring of light, his sign in brass
    F.at(PAD[0], 0, PAD[1]); F.paint('#3a3a3c', PK.CONCRETE, 0.5); F.turn(0, 0.004, 0, [[2.5, -0.004], [2.49, 0.002], [1.2, 0.002], [0, 0.002]], 72); F.paint(BRASS, 0, 0.3, 0.95); F.turn(0, 0.004, 0, [[2.56, 0], [2.555, 0.006], [2.5, 0.006], [2.495, 0]], 72); F.paint(WARM, PK.LAMP, 0.5, 0, 2.4); F.turn(0, 0.004, 0, [[2.3, 0.003], [2.295, 0.0055], [2.24, 0.0055], [2.235, 0.003]], 72);
    F.paint(BRASS, 0, 0.28, 0.95); const st = (pts, w) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); F.box((a[0] + b[0]) / 2, 0.006, (a[1] + b[1]) / 2, L + w * 0.42, 0.007, w, { r: 0.002, ry: -Math.atan2(b[1] - a[1], b[0] - a[0]) }); } }; const k = 1.75; st([[-0.62 * k, -0.36 * k], [0, 0.5 * k], [0.62 * k, -0.36 * k]], 0.2); st([[-0.3 * k, -0.42 * k], [0, 0.02 * k], [0.3 * k, -0.42 * k]], 0.2); F.at(); this.lamp(PAD[0], 0.5, PAD[1], 0.35, { r: 5 });
    // two runs of small lamps in the stone lead inside
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { F.paint(WARM, PK.LAMP, 0.5, 0, 5); F.box(PAD[0] + s * 1.7, 0.003, 3.6 - i * 1.15, 0.05, 0.008, 0.34, { r: 0.002 }); }
    // planters: folded steel round dark earth, grasses, some with a tree
    const planter = (x, z, w, d, tree = 0, h = 0.58) => { F.paint('#45413c', PK.PANEL, 0.5, 0.55); const t = 0.035; F.slab(x - w / 2, 0.03, z - d / 2, x + w / 2, h, z - d / 2 + t, { r: 0.008 }); F.slab(x - w / 2, 0.03, z + d / 2 - t, x + w / 2, h, z + d / 2, { r: 0.008 }); F.slab(x - w / 2, 0.03, z - d / 2 + t, x - w / 2 + t, h, z + d / 2 - t, { r: 0.008 }); F.slab(x + w / 2 - t, 0.03, z - d / 2 + t, x + w / 2, h, z + d / 2 - t, { r: 0.008 });
      F.paint('#1f1712', PK.CONCRETE, 0.95); F.plane([x - w / 2 + t, h - 0.05, z + d / 2 - t], [w - t * 2, 0, 0], [0, 0, -d + t * 2], [0, 1, 0], 0.5, 0.5); F.paint(WARM, PK.LAMP, 0.5, 0, 2.6); for (const s of [-1, 1]) { F.box(x, 0.018, z + s * (d / 2 - 0.05), w - 0.12, 0.014, 0.02, { r: 0 }); F.box(x + s * (w / 2 - 0.05), 0.018, z, 0.02, 0.014, d - 0.12, { r: 0 }); }
      const G = ['#5d6b35', '#74793f', '#8a8250', '#4c5e36']; const n = Math.round(w * d * 4); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n, px = w > d ? x - w / 2 + 0.16 + a * (w - 0.32) : x + (F.rnd() - 0.5) * (w - 0.4), pz = w > d ? z + (F.rnd() - 0.5) * (d - 0.4) : z - d / 2 + 0.16 + a * (d - 0.32); F.paint(G[Math.floor(F.rnd() * 4)], PK.LEAF, 0.8); F.tuft(px, h - 0.06, pz, 15, 0.42 + F.rnd() * 0.3, 0.34); }
      this.solid(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2); this.shade(x - w / 2, 0.02, z - d / 2, x + w / 2, h, z + d / 2); this.lamp(x, 0.12, z + d / 2 + 0.2, 0.05, { r: 2 }); if (tree) this.trees.push([x + (w > d ? w * 0.18 : 0), h - 0.08, z + (d > w ? d * 0.14 : 0), tree]); };
    planter(RX - 1.05, 12.6, 1.1, 5.2, 0.62); planter(-RX + 0.95, 3.4, 1.0, 5.4, 0.58); planter(RX - 1.05, -9.4, 1.0, 9.5, 0.55); planter(-RX + 1.0, -9.4, 1.0, 9.5, 0.6); planter(12.6, RZ - 0.95, 7.4, 0.8, 0);
    // three loungers by the pool, towels, a low table
    [-14.4, -11.9, -9.4].forEach((x, i) => { F.at(x, 0, 8.55, 0); F.paint(TEAK, PK.WOOD, 0.6); for (const s of [-1, 1]) { F.box(s * 0.32, 0.2, 0, 0.05, 0.07, 1.95, { r: 0.012, grain: 'z' }); for (const z of [-0.8, 0.8]) F.box(s * 0.32, 0.09, z, 0.05, 0.18, 0.06, { r: 0.01, grain: 'y' }); } for (let q = 0; q < 9; q++) F.box(0, 0.235, 0.92 - q * 0.145, 0.62, 0.02, 0.11, { r: 0.006 }); F.box(0, 0.44, -0.66, 0.62, 0.025, 0.74, { r: 0.008, rx: 0.68 }); F.paint(LINEN, PK.FABRIC, 0.9); F.soft(0, 0.295, 0.34, 0.63, 0.1, 1.28, 0.045, { puff: 0.012 }); F.soft(0, 0.53, -0.62, 0.63, 0.1, 0.8, 0.045, { puff: 0.012, rx: 0.68 }); F.soft(0, 0.735, -0.75, 0.44, 0.09, 0.2, 0.042, { puff: 0.02, rx: 0.68 }); if (i !== 1) { F.paint(i ? NAVY : RUST, PK.FABRIC, 0.95); F.soft(0.02, 0.362, 0.72, 0.56, 0.035, 0.36, 0.016, { puff: 0.006, ry: 0.06 }); } this.block(F, -0.34, 0, -0.95, 0.34, 0.36, 0.98); F.at(); });
    for (const x of [-13.15, -10.65]) { F.paint(MARBLE, PK.MARBLE, 0.25); F.turn(x, 0, 8.2, [[0, 0.4], [0.2, 0.4], [0.215, 0.41], [0.215, 0.425], [0.2, 0.435], [0, 0.435]], 28); F.paint(BRONZE, 0, 0.4, 0.8); F.turn(x, 0, 8.2, [[0.14, 0], [0.14, 0.012], [0.02, 0.02], [0.018, 0.4]], 20, true); this.shade(x - 0.17, 0.38, 8.03, x + 0.17, 0.43, 8.37); }
    // round the fire: two outdoor sofas and a long table of stone with flames of glass
    const fx = 13.2, fz = 6.6; F.paint('#8d877c', PK.CONCRETE, 0.7); F.slab(fx - 0.95, 0.04, fz - 0.42, fx + 0.95, 0.4, fz + 0.42, { r: 0.02 }); F.paint('#15130f', 0, 0.7); F.slab(fx - 0.7, 0.39, fz - 0.17, fx + 0.7, 0.408, fz + 0.17, { r: 0.004 }); F.paint([1, 0.42, 0.1], PK.LAMP, 0.5, 0, 5); for (let i = 0; i < 16; i++) { const x = fx - 0.62 + i * 0.083, h = 0.07 + F.rnd() * 0.12, z = fz + (F.rnd() - 0.5) * 0.12; F.turn(x, 0.405, z, [[0.004, 0], [0.024, h * 0.25], [0.013, h * 0.65], [0, h]], 7); } this.block(F, fx - 0.95, 0, fz - 0.42, fx + 0.95, 0.42, fz + 0.42); this.lamp(fx, 0.85, fz, 2.6, { r: 8 });
    this._sofa(F, fx, fz + 2.05, PI, 2.7, '#7d7a74', [NAVY], TEAK); this._sofa(F, fx + 2.55, fz - 0.1, -PI / 2, 2.1, '#7d7a74', [RUST], TEAK);
  }

  // A long low sofa on a recessed plinth, looking along +z of its own frame.
  _sofa(F, x, z, yaw, w, col, accents = [], frame = null) {
    F.at(x, 0, z, yaw); const d = 1.0, n = Math.max(1, Math.round((w - 0.4) / 0.95)), sw = (w - 0.4) / n; if (frame) { F.paint(frame, PK.WOOD, 0.6); F.box(0, 0.16, 0, w, 0.07, d, { r: 0.015 }); for (const s of [-1, 1]) for (const q of [-1, 1]) F.box(s * (w / 2 - 0.08), 0.065, q * (d / 2 - 0.08), 0.06, 0.13, 0.06, { r: 0.008 }); } else { F.paint('#141312', 0, 0.6); F.box(0, 0.04, 0, w - 0.16, 0.08, d - 0.16, { r: 0.006 }); F.paint(col, PK.FABRIC, 0.92); F.soft(0, 0.165, 0, w, 0.19, d, 0.045, { puff: 0 }); }
    F.paint(col, PK.FABRIC, 0.92); for (const s of [-1, 1]) F.soft(s * (w / 2 - 0.1), 0.36, 0, 0.2, 0.42, d, 0.075, { puff: 0.012 }); F.soft(0, 0.42, -d / 2 + 0.11, w - 0.38, 0.54, 0.22, 0.08, { puff: 0.012 });
    for (let i = 0; i < n; i++) { const cx = -w / 2 + 0.2 + sw * (i + 0.5); F.soft(cx, 0.335, 0.09, sw - 0.012, 0.19, d - 0.2, 0.065, { puff: 0.028 }); F.soft(cx, 0.6, -0.2, sw - 0.02, 0.4, 0.2, 0.09, { puff: 0.02, rx: -0.2, side: 0.03 }); }
    accents.forEach((c, i) => { F.paint(c, PK.FABRIC, 0.95); const s = i % 2 ? -1 : 1; F.soft(s * (w / 2 - 0.46), 0.6, 0.06, 0.44, 0.44, 0.13, 0.06, { puff: 0.01, side: 0.045, rx: -0.38, rz: s * 0.1, ry: -s * 0.35 }); if (i > 1) F.soft(s * (w / 2 - 0.82), 0.56, 0.1, 0.38, 0.38, 0.12, 0.055, { puff: 0.01, side: 0.04, rx: -0.42, ry: -s * 0.2 }); });
    this.block(F, -w / 2, 0.02, -d / 2, w / 2, 0.42, d / 2); this.block(F, -w / 2, 0.42, -d / 2, w / 2, 0.76, -d / 2 + 0.3); F.at();
  }
  // a shell chair on a turned foot, looking along +z
  _chair(F, x, z, yaw, col) {
    F.at(x, 0, z, yaw); F.paint(BRONZE, 0, 0.35, 0.85); F.turn(0, 0, 0, [[0.27, 0], [0.27, 0.012], [0.05, 0.03], [0.026, 0.05], [0.026, 0.27]], 24, true); F.paint(WALNUT, PK.WOOD, 0.4); F.box(0, 0.285, 0, 0.62, 0.03, 0.6, { r: 0.012 });
    F.paint(col, PK.FABRIC, 0.5); F.soft(0, 0.37, 0.03, 0.62, 0.17, 0.62, 0.07, { puff: 0.03 }); F.soft(0, 0.68, -0.27, 0.64, 0.62, 0.17, 0.08, { puff: 0.01, rx: -0.24, side: 0.03 }); for (const s of [-1, 1]) F.soft(s * 0.34, 0.47, 0.0, 0.11, 0.3, 0.6, 0.053, { puff: 0.01, rz: -s * 0.12 }); this.block(F, -0.38, 0, -0.34, 0.38, 0.46, 0.34); this.block(F, -0.32, 0.46, -0.42, 0.32, 0.92, -0.2, 'o'); F.at();
  }
  _floorLamp(F, x, z, h = 1.62) { F.paint(BRASS, 0, 0.3, 0.95); F.turn(x, 0, z, [[0.15, 0], [0.15, 0.018], [0.02, 0.026], [0.011, 0.05], [0.011, h - 0.16]], 24, true); F.paint([1, 0.8, 0.56], PK.LAMP, 0.6, 0, 1.9); F.turn(x, h - 0.26, z, [[0.17, 0], [0.19, 0.02], [0.17, 0.26], [0.15, 0.275], [0, 0.28]], 28); F.turn(x, h - 0.262, z, [[0, 0], [0.17, 0]], 24); this.lamp(x, h - 0.12, z, 0.75, { r: 5 }); this.solid(x - 0.1, 0, z - 0.1, x + 0.1, h, z + 0.1); }
  _books(F, x0, x1, y, z, depth, dir = 1) {                              // a row of spines along x, looking along +z
    const C = ['#7a2f22', '#20384f', '#c9b993', '#2f3b2c', '#8b7450', '#1c1c1f', '#b9b2a4', '#5b3a4a', '#a5652d', '#3f5560']; let x = x0; while (x < x1 - 0.05) { const w = 0.018 + F.rnd() * 0.034, h = 0.19 + F.rnd() * 0.1, d = depth * (0.7 + F.rnd() * 0.25); if (F.rnd() < 0.07) { x += 0.08 + F.rnd() * 0.12; continue; } F.paint(C[Math.floor(F.rnd() * C.length)], 0, 0.62); F.box(x + w / 2, y + h / 2, z + dir * d / 2, w - 0.0015, h, d, { r: 0, skip: dir > 0 ? 'bk' : 'bf', rz: F.rnd() < 0.05 ? 0.09 : 0 }); x += w; }
  }
  _plantAt(x, z, yaw, s) { this.props.push(['plant_tall', x, 0.005, z, yaw, s]); const r = 0.17 * s; this.solid(x - r, 0, z - r, x + r, 1.1, z + r); this.shade(x - r * 0.8, 0, z - r * 0.8, x + r * 0.8, 0.36 * s, z + r * 0.8); }

  // ---------------------------------------------------------------- the five suits
  _suits() {
    const F = this.fit, z0 = ZB, z1 = -15.3, X0 = ROW0, W = 5 * BAY + 6 * POST, H = 2.55, T = 2.98;
    F.paint('#4a4a4d', PK.PANEL, 0.42, 0.35); for (let i = 0; i <= 5; i++) { const x = X0 + POST / 2 + i * (BAY + POST); F.box(x, T / 2, (z0 + z1) / 2, POST, T, z1 - z0, { r: 0.014 }); this.shade(x - POST / 2, 0, z0, x + POST / 2, T, z1); }
    F.paint(DARKOAK, PK.WOOD, 0.42); F.slab(X0 + 0.01, H, z0, X0 + W - 0.01, T, z1 + 0.03, { r: 0.014 }); this.shade(X0, H, z0, X0 + W, T, z1); F.paint(BRASS, 0, 0.28, 0.95); F.slab(X0 + 0.01, H - 0.012, z1 + 0.012, X0 + W - 0.01, H + 0.004, z1 + 0.036, { r: 0.003 });
    for (let i = 0; i < 5; i++) {
      const x = X0 + POST + BAY / 2 + i * (BAY + POST), a = x - BAY / 2, b = x + BAY / 2, zb = z0 + 0.05;
      // ribbed back in pale stone, softly curved light from both edges
      F.paint('#94979b', PK.PANEL, 0.62, 0); const n = 13; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const h = (H - 0.16) / 2; F.box(a + BAY * (k + 0.5) / n, 0.16 + h * (j + 0.5), zb, BAY / n - 0.004, h + 0.002, 0.045, { r: 0.012, grain: 'y', skip: 'btk' }); }
      F.paint('#26272a', PK.MARBLE, 0.2); F.slab(a, 0, z0 + 0.03, b, 0.14, z1 - 0.02, { r: 0.012 }); F.paint('#3b3c40', PK.PANEL, 0.3, 0.3); F.turn(x, 0.139, -15.78, [[0.4, 0], [0.4, 0.014], [0.385, 0.021], [0, 0.021]], 48); F.paint(COOL, PK.SPOT, 0.5, 0, 5); F.turn(x, 0.139, -15.78, [[0.43, 0.004], [0.405, 0.004]].reverse(), 48);
      for (const s of [-1, 1]) { F.paint(COOL, PK.SPOT, 0.5, 0, 5); F.box(x + s * (BAY / 2 - 0.012), H / 2 + 0.08, z1 - 0.09, 0.012, H - 0.24, 0.022, { r: 0 }); for (const y of [0.55, 1.35, 2.15]) this.lamp(x + s * (BAY / 2 - 0.05), y, z1 - 0.13, 0.32, { cool: 1, r: 3 }); }
      F.paint('#0f0f10', 0, 0.5); F.slab(a, H - 0.02, z0 + 0.06, b, H - 0.002, z1 - 0.02, { r: 0 }); F.paint(COOL, PK.SPOT, 0.5, 0, 9); F.turn(x, H - 0.026, -15.62, [[0, 0], [0.07, 0]], 20); this.lamp(x, H - 0.08, -15.62, 1.3, { cool: 1, down: 1.4, r: 4 });
      // the plate with its name
      F.paint('#2a1c0e', 0, 0.5, 0.4); F.box(x, 2.765, z1 + 0.036, 0.6, 0.128, 0.014, { r: 0.004 }); F.paint(BRASS, PK.PRINT, 0.34, 0.55, 0); F.print([x - 0.285, 2.708, z1 + 0.0445], [0.57, 0, 0], [0, 0.114, 0], [0, 0, 1], AREA.plate(i)); this.lamp(x, 3.12, z1 + 0.34, 0.09, { r: 1.2 });
    }
    F.paint(WARM, PK.LAMP, 0.5, 0, 3); F.slab(X0 + 0.05, T + 0.004, z1 - 0.12, X0 + W - 0.05, T + 0.02, z1 - 0.08, { r: 0 }); this.solid(X0, 0, z0, X0 + W, T, z1 + 0.02);
  }

  // ---------------------------------------------------------------- eight front pages
  _trophies() {
    const F = this.fit, X = 3.45, w = 0.66, h = 0.88, z = ZB; F.paint('#53585a', PK.PANEL, 0.82); F.slab(X - 1.95, 0.32, z, X + 1.95, 2.9, z + 0.05, { r: 0.008 }); this.shade(X - 1.95, 0.32, z, X + 1.95, 2.9, z + 0.05);
    for (let i = 0; i < 8; i++) { const x = X - 1.44 + (i % 4) * 0.96, y = i < 4 ? 2.17 : 1.09, f = 0.028, zz = z + 0.05; F.paint('#0f0e0d', PK.WOOD, 0.35); F.box(x, y + h / 2 + f / 2, zz + 0.024, w + f * 2, f, 0.048, { r: 0.004 }); F.box(x, y - h / 2 - f / 2, zz + 0.024, w + f * 2, f, 0.048, { r: 0.004 }); for (const s of [-1, 1]) F.box(x + s * (w / 2 + f / 2), y, zz + 0.024, f, h, 0.048, { r: 0.004, grain: 'y' }); F.paint(BRASS, 0, 0.3, 0.9); for (const s of [-1, 1]) F.box(x + s * (w / 2 - 0.002), y, zz + 0.03, 0.006, h, 0.012, { r: 0 }); for (const s of [-1, 1]) F.box(x, y + s * (h / 2 - 0.002), zz + 0.03, w, 0.006, 0.012, { r: 0 });
      F.paint('#ffffff', PK.PRINT, 0.6, 0, 0); const n = 3; const A = AREA.page(i); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) F.print([x - w / 2 + w * a / n, y - h / 2 + h * b / n, zz + 0.012], [w / n, 0, 0], [0, h / n, 0], [0, 0, 1], [A[0] + A[2] * a / n, A[1] + A[3] * (n - 1 - b) / n, A[2] / n, A[3] / n]); }
    // a picture light over them, a bench before them
    F.paint(BRASS, 0, 0.3, 0.95); F.box(X, 2.82, z + 0.36, 3.7, 0.045, 0.07, { r: 0.012 }); for (const s of [-1.5, 0, 1.5]) F.box(X + s, 2.845, z + 0.2, 0.02, 0.014, 0.3, { r: 0.003 }); F.paint(WARM, PK.LAMP, 0.5, 0, 9); F.box(X, 2.794, z + 0.355, 3.6, 0.008, 0.035, { r: 0 }); for (let i = 0; i < 6; i++) this.lamp(X - 1.6 + i * 0.64, 2.76, z + 0.5, 0.42, { r: 3.4 });
    F.paint(WALNUT, PK.WOOD, 0.4); F.slab(X - 1.95, 0.1, z, X + 1.95, 0.32, z + 0.34, { r: 0.012 }); F.paint(BRONZE, 0, 0.4, 0.8); F.slab(X - 1.85, 0, z, X + 1.85, 0.1, z + 0.26, { r: 0.004 }); this.solid(X - 1.95, 0, z, X + 1.95, 0.34, z + 0.34); this.shade(X - 1.95, 0, z, X + 1.95, 0.32, z + 0.33);
  }

  // ---------------------------------------------------------------- the wall between living room and bed
  _media() {
    const F = this.fit, x0 = 5.5, x1 = 5.86, z0 = -11.3, z1 = -4.2, n = 5, L = (z1 - z0) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { F.paint('#1b1c1f', PK.MARBLE, 0.2); const h = CEIL / 4; F.box((x0 + x1) / 2, h * (j + 0.5), z0 + L * (i + 0.5), x1 - x0, h + (j ? 0.002 : 0), L - 0.003, { r: 0.004, grain: 'z', skip: 'bt' }); }
    this.solid(x0, 0, z0, x1, CEIL, z1); this.shade(x0, 0, z0, x1, CEIL, z1);
    // the screen: 4.1 m of glass, a breath away from the stone, light behind it
    const w = 4.1, h = 1.9, cz = -7.6, cy = 1.98; F.paint('#0b0b0c', 0, 0.3, 0.4); F.box(x0 - 0.04, cy, cz, 0.045, h + 0.03, w + 0.03, { r: 0.008 }); F.paint('#ffffff', PK.SCREEN, 0.14); const v = (z, y, a, b) => F.vert(x0 - 0.064, y, z, -1, 0, 0, a, b), i = [v(cz - w / 2, cy - h / 2, 0, 1), v(cz + w / 2, cy - h / 2, 1, 1), v(cz + w / 2, cy + h / 2, 1, 0), v(cz - w / 2, cy + h / 2, 0, 0)]; F.tri(i[0], i[1], i[2], [-1, 0, 0]); F.tri(i[0], i[2], i[3], [-1, 0, 0]);
    F.paint(WARM, PK.LAMP, 0.5, 0, 3.5); for (const s of [-1, 1]) F.box(x0 - 0.01, cy + s * (h / 2 - 0.05), cz, 0.012, 0.02, w - 0.2, { r: 0 }); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) this.lamp(x0 - 0.12, cy + s * (h / 2 + 0.12), cz - 1.5 + k, 0.1, { r: 2 });
    // a long floating cabinet, a few things on it
    for (let k = 0; k < 4; k++) { F.paint(WALNUT, PK.WOOD, 0.4); F.box(x0 - 0.21, 0.42, z0 + 0.75 + 1.45 * (k + 0.5), 0.42, 0.36, 1.444, { r: 0.008, grain: 'z' }); } this.block(F, x0 - 0.42, 0.24, z0 + 0.75, x0, 0.6, z0 + 6.55); F.paint(WARM, PK.LAMP, 0.5, 0, 3); F.box(x0 - 0.2, 0.232, -7.65, 0.03, 0.01, 5.6, { r: 0 }); for (let k = 0; k < 5; k++) this.lamp(x0 - 0.2, 0.2, -10 + k * 1.2, 0.12, { r: 2 });
    F.at(x0 - 0.05, 0, -5.35, -PI / 2); this._books(F, -0.32, 0.12, 0.602, -0.02, 0.2); F.at(); F.paint('#3d5a55', 0, 0.25); F.turn(x0 - 0.22, 0.6, -10.15, [[0, 0], [0.07, 0], [0.12, 0.09], [0.1, 0.2], [0.035, 0.27], [0.045, 0.31]], 24); F.paint(BRASS, 0, 0.25, 1); F.turn(x0 - 0.2, 0.6, -9.85, [[0.05, 0], [0.045, 0.02], [0.012, 0.03], [0.012, 0.1], [0.06, 0.13], [0.065, 0.2], [0.055, 0.2], [0, 0.13]], 20);
    // on the bed side: shelves of books from the floor up
    const a = -10.9, b = -6.9, sx = x1, D = 0.32; F.paint(DARKOAK, PK.WOOD, 0.45); for (let k = 0; k <= 4; k++) { F.slab(sx, 0, a + (b - a) * k / 4 - 0.015, sx + D, 2.62, a + (b - a) * k / 4 + 0.015, { r: 0.004, grain: 'y' }); } const ys = [0.08, 0.52, 0.94, 1.36, 1.78, 2.2, 2.6]; for (const y of ys) F.slab(sx, y - 0.014, a, sx + D - 0.004, y + 0.014, b, { r: 0.003, grain: 'z' }); F.paint(WALNUT, PK.WOOD, 0.5); F.slab(sx, 0.05, a, sx + 0.012, 2.6, b, { r: 0 }); this.solid(sx, 0, a, sx + D, 2.62, b); this.shade(sx, 0, a, sx + D * 0.6, 2.6, b);
    F.at(sx + 0.03, 0, (a + b) / 2, PI / 2); for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) { const L0 = -2 + k + 0.03, q = F.rnd(); if (q < 0.17) { F.paint(['#c9c1b0', '#8a5a3a', '#40525a'][k % 3], 0, 0.4); F.turn(L0 + 0.45, ys[r] + 0.014, 0.14, [[0, 0], [0.06, 0], [0.1, 0.08], [0.07, 0.19], [0.03, 0.23], [0.04, 0.26]], 18); } else this._books(F, L0, L0 + (q < 0.5 ? 0.62 : 0.93), ys[r] + 0.014, 0, 0.27); } F.at(); for (let k = 0; k < 4; k++) this.lamp(sx + 0.9, 2.9, -10.4 + k, 0.35, { down: 0.8, r: 4 });
  }

  _living() {
    const F = this.fit; F.paint('#b8ad99', PK.RUG, 0.96); F.slab(-1.5, 0, -10.0, 4.0, 0.016, -5.2, { r: 0.007, grain: 'x' }); { const h = F; h.paint('#b8ad99', PK.RUG, 0.96); h.plane([-1.48, 0.0165, -5.22], [5.46, 0, 0], [0, 0, -4.76], [0, 1, 0], 0.32, 0.32); }
    this._sofa(F, -0.75, -7.6, PI / 2, 3.6, GREIGE, [RUST, NAVY, LINEN]); this._sofa(F, 1.55, -10.05, 0, 2.5, GREIGE, [NAVY, LINEN]); this._chair(F, 1.5, -5.05, PI + 0.25, COGNAC);
    // two round tables, one over the other
    F.paint(MARBLE, PK.MARBLE, 0.18); F.turn(1.35, 0, -7.75, [[0, 0.33], [0.52, 0.33], [0.55, 0.345], [0.55, 0.365], [0.53, 0.38], [0, 0.38]], 56); F.paint(BRONZE, 0, 0.35, 0.85); F.turn(1.35, 0, -7.75, [[0.3, 0.016], [0.3, 0.03], [0.2, 0.33]], 36); this.solid(0.95, 0, -8.15, 1.75, 0.38, -7.35); this.shade(0.9, 0.2, -8.2, 1.8, 0.37, -7.3);
    F.paint(WALNUT, PK.WOOD, 0.35); F.turn(2.02, 0, -7.15, [[0, 0.44], [0.34, 0.44], [0.36, 0.455], [0.36, 0.47], [0.345, 0.485], [0, 0.485]], 40); F.paint(BRONZE, 0, 0.35, 0.85); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; F.bar([[2.02 + Math.cos(a) * 0.3, 0.017, -7.15 + Math.sin(a) * 0.3], [2.02 + Math.cos(a) * 0.22, 0.45, -7.15 + Math.sin(a) * 0.22]], 0.011, 8); } this.solid(1.75, 0, -7.42, 2.29, 0.48, -6.88); this.shade(1.77, 0.4, -7.4, 2.27, 0.47, -6.9);
    F.paint('#23303a', 0, 0.6); F.box(1.18, 0.394, -7.62, 0.3, 0.026, 0.22, { r: 0.004, ry: 0.3 }); F.paint('#c8bda5', 0, 0.6); F.box(1.17, 0.417, -7.63, 0.26, 0.02, 0.19, { r: 0.004, ry: 0.42 }); F.paint(BRASS, 0, 0.25, 1); F.turn(1.55, 0.38, -7.95, [[0, 0.004], [0.05, 0], [0.13, 0.035], [0.15, 0.07], [0.142, 0.07], [0.12, 0.04], [0, 0.012]], 30); F.paint('#e6e0d3', 0, 0.35); F.turn(2.08, 0.485, -7.1, [[0, 0], [0.035, 0], [0.06, 0.05], [0.05, 0.13], [0.022, 0.18], [0.028, 0.21]], 22);
    // the arc lamp, reaching over the corner of the sofa
    F.paint(MARBLE, PK.MARBLE, 0.2); F.turn(-1.15, 0, -10.0, [[0.2, 0], [0.2, 0.05], [0.19, 0.06], [0, 0.06]], 32); F.paint(BRASS, 0, 0.28, 0.95); const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = PI * 0.62 * t; pts.push([-1.15 + (1 - Math.cos(a)) * 1.0, 0.05 + Math.min(1, t * 3.2) * 0.9 + Math.sin(a) * 1.15, -10.0 + t * 1.55]); } F.bar(pts, 0.013, 9); const e = pts[14]; F.paint(BRONZE, 0, 0.4, 0.7); F.turn(e[0], e[1] - 0.17, e[2], [[0.19, 0], [0.175, 0.08], [0.09, 0.155], [0.02, 0.175], [0, 0.175]], 28); F.paint(WARM, PK.LAMP, 0.5, 0, 5); F.turn(e[0], e[1] - 0.168, e[2], [[0, 0], [0.18, 0]], 24); this.lamp(e[0], e[1] - 0.24, e[2], 1.5, { down: 0.9, r: 5 }); this.solid(-1.33, 0, -10.2, -0.97, 1.6, -9.82);
    this._plantAt(4.85, -11.9, 0.4, 1.35); this._plantAt(-1.6, -4.75, 2.2, 1.25);
  }

  _kitchen() {
    const F = this.fit, z = ZB, x0 = -10.85, x1 = -6.15; const front = (a, b, y0, y1, d, col = WALNUT, k = PK.WOOD) => { F.paint(col, k, 0.42); F.slab(a + 0.002, y0 + 0.002, z + d - 0.022, b - 0.002, y1 - 0.002, z + d, { r: 0.004, grain: 'y' }); };
    F.paint('#1d1b19', 0, 0.6); F.slab(x0, 0.0, z, x1, 0.1, z + 0.56, { r: 0 }); F.paint(DARKOAK, PK.WOOD, 0.5); F.slab(x0, 0.1, z, x0 + 1.25, 2.6, z + 0.6, { r: 0.006, grain: 'y' }); F.slab(x0 + 1.25, 0.1, z, x1, 0.88, z + 0.58, { r: 0.004, grain: 'x' });
    // tall units: fridge behind timber, ovens
    front(x0, x0 + 0.62, 0.1, 1.5, 0.63); front(x0, x0 + 0.62, 1.5, 2.6, 0.63); front(x0 + 0.62, x0 + 1.25, 0.1, 0.75, 0.63); front(x0 + 0.62, x0 + 1.25, 1.9, 2.6, 0.63); F.paint('#0c0c0d', 0, 0.1, 0.3); for (const y of [0.76, 1.33]) F.slab(x0 + 0.63, y, z + 0.6, x0 + 1.24, y + 0.55, z + 0.628, { r: 0.004 }); F.paint(STEEL, 0, 0.3, 0.95); for (const y of [1.25, 1.82]) F.box(x0 + 0.935, y, z + 0.655, 0.5, 0.016, 0.016, { r: 0.005 });
    for (let i = 0; i < 5; i++) { const w = (x1 - x0 - 1.25) / 5, a = x0 + 1.25 + i * w; if (i % 2) for (let k = 0; k < 3; k++) front(a, a + w, 0.1 + k * 0.253, 0.353 + k * 0.253, 0.6, '#3b423d', PK.PANEL); else front(a, a + w, 0.1, 0.86, 0.6, '#3b423d', PK.PANEL); }
    F.paint(MARBLE, PK.MARBLE, 0.16); F.slab(x0 + 1.25, 0.88, z, x1 + 0.02, 0.92, z + 0.63, { r: 0.006 }); for (let i = 0; i < 4; i++) { const w = (x1 - x0 - 1.25) / 4; F.slab(x0 + 1.25 + i * w, 0.92, z, x0 + 1.25 + (i + 1) * w - 0.001, 1.52, z + 0.018, { r: 0.001, grain: 'x' }); }
    // an open shelf with a line of light under it, bottles, bowls
    F.paint(WALNUT, PK.WOOD, 0.42); F.slab(x0 + 1.25, 1.55, z, x1, 1.59, z + 0.3, { r: 0.005 }); F.slab(x0 + 1.25, 2.02, z, x1, 2.06, z + 0.3, { r: 0.005 }); F.paint(WARM, PK.LAMP, 0.5, 0, 6); F.box((x0 + 1.25 + x1) / 2, 1.544, z + 0.24, x1 - x0 - 1.5, 0.01, 0.025, { r: 0 }); F.box((x0 + 1.25 + x1) / 2, 2.014, z + 0.24, x1 - x0 - 1.5, 0.01, 0.025, { r: 0 }); for (let i = 0; i < 5; i++) { this.lamp(x0 + 1.6 + i * 0.7, 1.5, z + 0.3, 0.2, { r: 2.4 }); this.lamp(x0 + 1.6 + i * 0.7, 1.96, z + 0.3, 0.07, { r: 1.4 }); }
    const B = ['#1f3a26', '#5a2a12', '#a87b3c', '#21262c', '#7d8a86']; for (let i = 0; i < 13; i++) { const x = x0 + 1.45 + i * 0.255 + F.rnd() * 0.05; if (i % 5 === 3) { F.paint('#ddd6c8', 0, 0.3); F.turn(x, 1.59, z + 0.15, [[0.04, 0], [0.08, 0.03], [0.1, 0.07], [0.092, 0.07], [0.06, 0.03], [0, 0.02]], 18); } else { const h = 0.22 + F.rnd() * 0.09; F.paint(B[i % 5], 0, 0.12, 0.1); F.turn(x, 1.59, z + 0.14, [[0, 0], [0.035, 0], [0.037, 0.01], [0.037, h * 0.6], [0.013, h * 0.76], [0.013, h]], 14); } if (i % 2) { F.paint('#d8dcdc', 0, 0.1, 0.2); F.turn(x, 2.06, z + 0.15, [[0.03, 0], [0.032, 0.002], [0.005, 0.01], [0.005, 0.08], [0.035, 0.12], [0.032, 0.18]], 12); } }
    this.solid(x0, 0, z, x0 + 1.25, 2.6, z + 0.63); this.solid(x0 + 1.25, 0, z, x1, 0.92, z + 0.63); this.shade(x0, 0, z, x0 + 1.25, 2.6, z + 0.6); this.shade(x0 + 1.25, 0.06, z, x1, 0.9, z + 0.6); this.shade(x0 + 1.25, 1.55, z, x1, 1.58, z + 0.29);
    // the island: stone falling to the floor at both ends, timber between
    const ix = -8.65, iz = -12.55, w = 3.1, d = 0.95; F.paint(MARBLE, PK.MARBLE, 0.15); F.box(ix, 0.905, iz, w, 0.05, d, { r: 0.007 }); for (const s of [-1, 1]) F.box(ix + s * (w / 2 - 0.025), 0.44, iz, 0.05, 0.88, d, { r: 0.007, grain: 'z' }); F.paint(DARKOAK, PK.WOOD, 0.5); F.slab(ix - w / 2 + 0.05, 0.08, iz - d / 2 + 0.03, ix + w / 2 - 0.05, 0.88, iz + d / 2 - 0.3, { r: 0 }); const m = 22; F.paint(WALNUT, PK.WOOD, 0.45); for (let i = 0; i < m; i++) F.box(ix - w / 2 + 0.05 + (w - 0.1) * (i + 0.5) / m, 0.48, iz + d / 2 - 0.29, (w - 0.1) / m - 0.012, 0.8, 0.026, { r: 0.006, grain: 'y' }); this.block(F, ix - w / 2, 0, iz - d / 2, ix + w / 2, 0.93, iz + d / 2);
    F.paint('#1a1a1b', 0, 0.35, 0.6); F.slab(ix - 1.15, 0.925, iz - 0.27, ix - 0.55, 0.9335, iz + 0.13, { r: 0.002 }); F.paint(BRASS, 0, 0.25, 1); F.bar([[ix - 0.85, 0.93, iz - 0.34], [ix - 0.85, 1.22, iz - 0.34], [ix - 0.85, 1.28, iz - 0.31], [ix - 0.85, 1.3, iz - 0.24], [ix - 0.85, 1.28, iz - 0.15], [ix - 0.85, 1.22, iz - 0.13]], 0.012, 9); F.paint('#c9c0ae', 0, 0.4); F.turn(ix + 0.75, 0.93, iz, [[0, 0.01], [0.07, 0], [0.17, 0.06], [0.19, 0.1], [0.18, 0.1], [0.1, 0.03], [0, 0.02]], 28); for (let i = 0; i < 6; i++) { F.paint(['#c2571e', '#c98a22', '#9e2f1f'][i % 3], 0, 0.5); const a = i * 1.05; F.turn(ix + 0.75 + (i < 5 ? Math.cos(a) * 0.085 : 0), 0.975 + (i < 5 ? 0 : 0.045), iz + (i < 5 ? Math.sin(a) * 0.085 : 0), [[0, 0], [0.028, 0.008], [0.04, 0.035], [0.03, 0.065], [0, 0.074]], 12); }
    for (let i = 0; i < 3; i++) { const x = ix - 0.95 + i * 0.95, zz = iz + 0.72; F.paint(BRONZE, 0, 0.35, 0.85); F.turn(x, 0, zz, [[0.2, 0], [0.2, 0.012], [0.03, 0.022], [0.02, 0.05], [0.02, 0.6]], 24, true); F.paint(COGNAC, PK.FABRIC, 0.48); F.soft(x, 0.645, zz, 0.4, 0.09, 0.38, 0.044, { puff: 0.012 }); F.soft(x, 0.8, zz + 0.17, 0.38, 0.2, 0.05, 0.024, { puff: 0.004, rx: 0.12 }); F.paint(BRONZE, 0, 0.35, 0.85); F.box(x, 0.7, zz + 0.185, 0.03, 0.16, 0.012, { r: 0.003 }); this.solid(x - 0.2, 0, zz - 0.19, x + 0.2, 0.7, zz + 0.19); this.shade(x - 0.19, 0.6, zz - 0.18, x + 0.19, 0.69, zz + 0.18); }
    F.paint(BRONZE, 0, 0.35, 0.8); F.box(ix, 2.12, iz, 2.4, 0.05, 0.07, { r: 0.012 }); for (const s of [-0.9, 0.9]) F.bar([[ix + s, 2.14, iz], [ix + s, CEIL, iz]], 0.004, 6); F.paint(WARM, PK.LAMP, 0.5, 0, 8); F.box(ix, 2.093, iz, 2.34, 0.008, 0.04, { r: 0 }); for (let i = 0; i < 4; i++) this.lamp(ix - 0.9 + i * 0.6, 2.05, iz, 0.55, { down: 0.6, r: 4 });
  }

  _bed() {
    const F = this.fit, x = 8.55, z = ZB; // padded headboard the width of the corner
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { F.paint('#6d6459', PK.FABRIC, 0.92); F.soft(6.25 + 0.4 + i * 0.77, 0.42 + j * 0.62, z + 0.05, 0.765, 0.615, 0.11, 0.05, { puff: 0, side: 0.012 }); } this.shade(6.25, 0.1, z, 10.85, 1.34, z + 0.1);
    const w = 2.0, L = 2.15, z0 = z + 0.12, cz = z0 + L / 2; F.paint(WALNUT, PK.WOOD, 0.42); F.box(x, 0.2, cz + 0.03, w + 0.3, 0.12, L + 0.16, { r: 0.018 }); F.paint('#131211', 0, 0.7); F.box(x, 0.07, cz - 0.05, w - 0.3, 0.14, L - 0.35, { r: 0 }); F.paint(WARM, PK.LAMP, 0.5, 0, 2.4); F.box(x, 0.134, cz + L / 2 + 0.02, w + 0.1, 0.01, 0.02, { r: 0 }); for (const s of [-1, 1]) { F.box(x + s * (w / 2 + 0.08), 0.134, cz, 0.02, 0.01, L, { r: 0 }); this.lamp(x + s * 1.2, 0.1, cz, 0.08, { r: 1.8 }); }
    F.paint('#e4dfd5', PK.FABRIC, 0.9); F.soft(x, 0.36, cz, w, 0.22, L, 0.07, { puff: 0.01 });
    // the duvet: heavy cloth with folds, hanging over three sides
    const cloth = (v0, v1, U, lift, nu, nv) => { const E = 1.58, id = [], at = (px, pz) => { const ox = Math.max(0, Math.abs(px) - (w / 2 + 0.015)), oz = Math.max(0, pz - E), o = Math.max(ox, oz), f = Math.sin(px * 5.1 + pz * 3.3) * 0.011 + Math.sin(px * 2.2 - pz * 6.1 + 1) * 0.013 + Math.sin(px * 11 + pz * 9) * 0.004; return [x + Math.sign(px) * (Math.min(Math.abs(px), w / 2 + 0.015) + (ox > 0 ? ox * 0.12 + 0.02 + lift + Math.sin(pz * 13) * 0.012 : 0)), 0.515 + lift + f * (1 - Math.min(1, o * 5)) - o * 0.96, z0 + 0.62 + Math.min(pz, E) + (oz > 0 ? oz * 0.12 + 0.02 + lift + Math.sin(px * 12) * 0.012 : 0)]; };
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const px = (i / nu - 0.5) * U, pz = v0 + (v1 - v0) * j / nv, e = 0.02, p = at(px - e, pz), q = at(px + e, pz), k = at(px, pz - e), r = at(px, pz + e), A = q.map((t, n) => t - p[n]), B = r.map((t, n) => t - k[n]), n = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]], l = Math.hypot(...n) || 1; id.push(F.vert(...at(px, pz), ...n.map(t => t / l), px, pz)); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = id[i * (nv + 1) + j], q = id[(i + 1) * (nv + 1) + j]; F.idx.push(p, p + 1, q + 1, p, q + 1, q); } };
    F.paint('#d9d3c6', PK.FABRIC, 0.93); cloth(0, 1.78, w + 0.5, 0, 40, 28); F.paint(RUST, PK.FABRIC, 0.96); cloth(0.9, 1.36, w + 0.42, 0.014, 40, 7);
    F.paint('#e9e5dc', PK.FABRIC, 0.92); F.soft(x, 0.535, z0 + 0.64, w + 0.05, 0.09, 0.3, 0.044, { puff: 0.012 }); for (const s of [-1, 1]) { F.paint('#ece8e0', PK.FABRIC, 0.92); F.soft(x + s * 0.5, 0.66, z0 + 0.17, 0.78, 0.48, 0.19, 0.09, { puff: 0.02, side: 0.04, rx: -0.45, rz: s * 0.03 }); F.paint(s > 0 ? '#5d6a63' : '#5d6a63', PK.FABRIC, 0.92); F.soft(x + s * 0.44, 0.64, z0 + 0.36, 0.56, 0.4, 0.16, 0.075, { puff: 0.02, side: 0.04, rx: -0.55, rz: -s * 0.05 }); }
    this.solid(x - w / 2 - 0.12, 0, z, x + w / 2 + 0.12, 0.52, z0 + L + 0.08); this.shade(x - w / 2 - 0.12, 0.14, z0, x + w / 2 + 0.12, 0.44, z0 + L + 0.06);
    for (const s of [-1, 1]) { const nx = x + s * 1.52; F.paint(WALNUT, PK.WOOD, 0.42); F.box(nx, 0.36, z + 0.31, 0.52, 0.2, 0.4, { r: 0.012 }); F.paint(BRASS, 0, 0.3, 0.95); F.box(nx, 0.36, z + 0.516, 0.12, 0.012, 0.012, { r: 0.004 }); this.solid(nx - 0.26, 0, z, nx + 0.26, 0.46, z + 0.52); this.shade(nx - 0.26, 0.26, z, nx + 0.26, 0.45, z + 0.5);
      F.paint(BRASS, 0, 0.28, 0.95); F.bar([[nx, 1.95, z + 0.28], [nx, CEIL, z + 0.28]], 0.004, 6); F.paint([1, 0.8, 0.56], PK.LAMP, 0.4, 0, 3); F.turn(nx, 1.62, z + 0.28, [[0, 0], [0.04, 0.005], [0.075, 0.025], [0.1, 0.06], [0.11, 0.1], [0.105, 0.14], [0.085, 0.18], [0.05, 0.21], [0.02, 0.22], [0, 0.222]], 32); this.lamp(nx, 1.56, z + 0.32, 0.5, { r: 4 }); }
    F.paint('#23303a', 0, 0.6); F.box(x + 1.5, 0.475, z + 0.33, 0.2, 0.03, 0.14, { r: 0.004, ry: 0.2 }); F.paint('#8f8574', PK.RUG, 0.96); F.plane([6.75, 0.014, -12.1], [3.6, 0, 0], [0, 0, -2.4], [0, 1, 0], 0.4, 0.4); F.slab(6.74, 0, -14.5, 10.36, 0.013, -12.09, { r: 0.006 });
  }

  // ---------------------------------------------------------------- the training console
  _console() {
    const F = this.fit, X = -9.25, Z = -5.4; F.at(X, 0, Z, PI / 2);          // from here on: he stands at +z looking along -z
    // a foot that flares, a waist, and a top that wraps round him
    F.paint('#d4d0c8', PK.PANEL, 0.28, 0.05); const seg = 26, ring = (y, rx, rz, cz) => { const r = []; for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.62; r.push([Math.sign(c) * Math.abs(c) ** e * rx, y, cz + Math.sign(s) * Math.abs(s) ** e * rz]); } return r; }, rows = [[0, 0.62, 0.3, -0.05], [0.03, 0.61, 0.29, -0.05], [0.12, 0.44, 0.2, -0.07], [0.35, 0.3, 0.14, -0.1], [0.58, 0.34, 0.16, -0.08], [0.74, 0.55, 0.24, 0], [0.82, 0.78, 0.31, 0.03]].map(r => ring(...r)), ids = rows.map((r, j) => r.map((p, i) => { const q = r[(i + 1) % seg], o = r[(i + seg - 1) % seg], u = rows[Math.min(6, j + 1)][i], d = rows[Math.max(0, j - 1)][i], a = [q[0] - o[0], 0, q[2] - o[2]], b = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], n = [b[1] * a[2], b[2] * a[0] - b[0] * a[2], -b[1] * a[0]], l = Math.hypot(...n) || 1; return F.vert(...p, ...n.map(t => t / l), i / seg * 2, p[1]); })); for (let j = 0; j < 6; j++) for (let i = 0; i < seg; i++) { const a = ids[j][i], b = ids[j][i + 1], c = ids[j + 1][i + 1], d = ids[j + 1][i]; F.idx.push(a, d, c, a, c, b); }
    // the desk: a curved plate, tilted towards him, round the point where he stands
    const CZ = 1.02, arc = (t, r, y) => [Math.sin(t) * r, y, CZ - Math.cos(t) * r], lie = r => 0.845 + (r - 0.78) * 0.17, sweep = (prof, a0, a1, k) => { const m = prof.length, id = []; for (let i = 0; i <= k; i++) { const t = a0 + (a1 - a0) * i / k; for (let j = 0; j < m; j++) { const [r, y, nr, ny] = prof[j]; id.push(F.vert(...arc(t, r, y), Math.sin(t) * nr, ny, -Math.cos(t) * nr, t, r)); } } for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { const q = (j + 1) % m, p = prof[j], e = prof[q], t = a0 + (a1 - a0) * (i + 0.5) / k, nr = p[2] + e[2], ny = p[3] + e[3], o = [Math.sin(t) * nr, ny, -Math.cos(t) * nr]; F.tri(id[i * m + j], id[i * m + q], id[(i + 1) * m + q], o); F.tri(id[i * m + j], id[(i + 1) * m + q], id[(i + 1) * m + j], o); } for (const [i, sg] of [[0, -1], [k, 1]]) { const t = i ? a1 : a0, o = [Math.cos(t) * sg, 0, Math.sin(t) * sg], c = prof.map(([r, y]) => F.vert(...arc(t, r, y), ...o, r, y)); for (let j = 1; j < m - 1; j++) F.tri(c[0], c[j], c[j + 1], o); } };
    const r0 = 0.78, r1 = 1.38, th = 0.055; F.paint('#24262a', PK.PANEL, 0.3, 0.3); sweep([[r0 + 0.02, lie(r0), -0.2, 1], [r1 - 0.02, lie(r1), 0, 1], [r1, lie(r1) - 0.018, 1, 0.2], [r1 - 0.03, lie(r1) - th, 0.3, -1], [r0 + 0.05, lie(r0) - th, -0.3, -1], [r0, lie(r0) - 0.02, -1, 0]], -1.12, 1.12, 34);
    F.paint(COGNAC, PK.FABRIC, 0.5); sweep([[r0 + 0.035, lie(r0) + 0.004, 0, 1], [r0 + 0.075, lie(r0) + 0.022, 0, 1], [r0 + 0.12, lie(r0) + 0.018, 0.5, 1], [r0 + 0.12, lie(r0) + 0.004, 1, 0]], -1.08, 1.08, 34); F.paint([0.33, 0.85, 1], PK.SPOT, 0.4, 0, 4); sweep([[r0 - 0.002, lie(r0) - 0.03, -1, 0], [r0 + 0.012, lie(r0) - 0.026, 0, 1], [r0 + 0.012, lie(r0) - 0.036, 0, -1]], -1.1, 1.1, 34);
    // displays let into it, following the curve
    const inlay = (A, a0, a1, q0, q1, glow) => { F.paint('#fff', PK.PRINT, 0.12, 0, glow); const k = 14, id = []; for (let i = 0; i <= k; i++) { const t = a0 + (a1 - a0) * i / k; for (const r of [q0, q1]) id.push(F.vert(...arc(t, r, lie(r) + 0.003), 0, 1, 0.15, (A[0] + A[2] * i / k) / 2048, (A[1] + A[3] * (r === q0 ? 1 : 0)) / 2048)); } for (let i = 0; i < k; i++) { F.tri(id[i * 2], id[i * 2 + 2], id[i * 2 + 3], [0, 1, 0]); F.tri(id[i * 2], id[i * 2 + 3], id[i * 2 + 1], [0, 1, 0]); } }; inlay(AREA.console, -0.4, 0.4, 0.93, 1.34, 1.5); inlay(AREA.side2, -0.86, -0.5, 0.97, 1.27, 1.3); inlay(AREA.side, 0.5, 0.86, 0.97, 1.27, 1.3);
    // three thin panes standing behind, turned to face him
    for (const [t, A, w, h] of [[-0.62, AREA.side, 0.68, 0.386], [0.62, AREA.side2, 0.68, 0.386], [0, AREA.console, 0.86, 0.484]]) { const r = 1.42, yaw = -t, c = Math.cos(yaw), q = Math.sin(yaw), [cx, , zz] = arc(t, r, 0), y = 1.07; F.paint('#101215', 0, 0.2, 0.5); F.box(cx - q * 0.012, y + h / 2, zz - 0.012 * c, w + 0.022, h + 0.022, 0.014, { r: 0.006, ry: yaw }); F.box(cx - q * 0.03, 0.98, zz - 0.03 * c, 0.09, 0.26, 0.016, { r: 0.005, ry: yaw }); F.paint('#fff', PK.PRINT, 0.12, 0, 1.7); F.print([cx - c * w / 2, y, zz + q * w / 2], [c * w, 0, -q * w], [0, h, 0], [q, 0, c], A); }
    this.block(F, -1.12, 0, -0.42, 1.12, 1.0, 0.38, 's'); for (const s of [-1, 1]) this.block(F, s * 0.95 - 0.3, 0, 0.3, s * 0.95 + 0.3, 1.0, 0.68, 's'); this.block(F, -0.8, 0.82, -0.3, 0.8, 0.9, 0.33, 'o'); this.block(F, -0.4, 0, -0.25, 0.4, 0.82, 0.1, 'o');
    // a round mat of dark rubber with a line of light where he stands
    F.paint('#1c1d20', PK.CONCRETE, 0.85); F.turn(0, 0.001, 1.5, [[0.95, 0], [0.94, 0.012], [0, 0.012]], 56); F.paint([0.33, 0.85, 1], PK.SPOT, 0.4, 0, 2.5); F.turn(0, 0.0135, 1.5, [[0.86, 0], [0.845, 0]], 56); F.at();
    this.lamp(X + 0.35, 1.25, Z, 0.3, { cool: 1, r: 3.5 }); this.lamp(X + 0.5, 0.35, Z, 0.08, { cool: 1, r: 2 });
  }

  _reading() {
    const F = this.fit; this._chair(F, 9.35, -4.6, 0.35 - PI * 0.25, COGNAC); this._chair(F, 7.8, -3.95, 0.75, '#5d6a63'); this._floorLamp(F, 10.4, -5.6); F.paint(MARBLE, PK.MARBLE, 0.2); F.turn(8.4, 0, -5.1, [[0, 0.46], [0.21, 0.46], [0.225, 0.47], [0.225, 0.485], [0.21, 0.495], [0, 0.495]], 28); F.paint(BRONZE, 0, 0.4, 0.8); F.turn(8.4, 0, -5.1, [[0.15, 0], [0.15, 0.012], [0.018, 0.02], [0.018, 0.46]], 20, true); this.solid(8.2, 0, -5.3, 8.6, 0.49, -4.9); this.shade(8.23, 0.42, -5.27, 8.57, 0.48, -4.93); F.paint('#7a2f22', 0, 0.6); F.box(8.42, 0.51, -5.08, 0.16, 0.028, 0.23, { r: 0.004, ry: 0.4 });
    F.paint('#6f6a5e', PK.RUG, 0.96); F.turn(8.45, 0, -4.75, [[1.75, 0], [1.74, 0.012], [1.2, 0.013], [0.6, 0.013], [0, 0.013]], 48); this._plantAt(10.3, -8.0, 1.7, 1.4);
    // a print over the reading corner's side of the stone wall
    F.paint('#0f0e0d', PK.WOOD, 0.4); F.box(5.88, 1.75, -5.55, 0.04, 1.5, 1.16, { r: 0.005 }); F.paint('#fff', PK.PRINT, 0.7); F.print([5.9015, 1.03, -4.99], [0, 0, -1.12], [0, 1.44, 0], [1, 0, 0], AREA.art); this.lamp(6.9, 3.4, -5.5, 0.8, { down: 0.8, r: 4 });
  }

  // ---------------------------------------------------------------- after the props are there
  build() {
    const app = this.app, scene = app.gfx.scene, b = this.building, P = app.props, t0 = performance.now(); this.sheet = new PrintSheet();
    // clear the roof: what the city had put there goes
    for (const p of P.list.slice()) if (p.on === b && p.y > this.y - 3) P.remove(p);
    const roofed = (x, z) => Math.abs(x) < OVER.x && z > OVER.z0 && z < OVER.z1;
    this.shell.bake(this.occ, this.lamps, roofed); this.fit.bake(this.occ, this.lamps, roofed); this.bakeMs = Math.round(performance.now() - t0);
    const M = this.materials = pentMaterials(app.env, { at: this, pool: POOL, sheet: this.sheet.tex, news: app.propGfx.news, L: this.L }), root = this.group = new THREE.Group(); root.name = 'penthouse'; root.position.set(this.x, this.y, this.z); root.rotation.y = this.yaw;
    const mesh = (g, m, name, shadow) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = shadow; o.receiveShadow = shadow; root.add(o); return o; };
    this.meshes = { shell: mesh(this.shell.geometry(), M.solid, 'penthouse_shell', true), fit: mesh(this.fit.geometry(), M.solid, 'penthouse_fit', true) }; Gfx.shadowRange(this.meshes.fit, 'near');
    { const g = new THREE.BufferGeometry(), pos = [], nor = [], uv = [], gk = [], idx = []; for (const [o, u, h, k] of this.panes) { const i = pos.length / 3, L = Math.hypot(...u), n = [u[2] / L, 0, -u[0] / L]; for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(o[0] + u[0] * a, o[1] + h * c, o[2] + u[2] * a); nor.push(...n); uv.push(L * a, h * c); gk.push(k); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); } for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['gk', gk, 1]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(idx); const o = this.meshes.glass = mesh(g, M.glass, 'penthouse_glass', false); o.renderOrder = 2; }
    { const w = POOL.x1 - POOL.x0, d = POOL.z1 - POOL.z0, g = new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-PI / 2); g.translate((POOL.x0 + POOL.x1) / 2, WATER, (POOL.z0 + POOL.z1) / 2); this.meshes.water = mesh(g, M.water, 'penthouse_pool', false); }
    root.updateMatrixWorld(true); for (const o of root.children) { o.matrixAutoUpdate = false; } root.matrixAutoUpdate = false; scene.add(root);
    // trees and big plants from the city's own stock; they stand still when he brushes past
    const add = (type, x, y, z, yaw, scale, indoor) => { const p = this.world(x, y, z); return { type, at: [p[0], p[1], p[2], yaw], o: { scale, on: b, seed: ((x * 13.7 + z * 7.1) % 1 + 1) % 1, indoor }, p: null }; }; this.plants = [...this.trees.map(([x, y, z, s], i) => add('tree_orn_' + 'abc'[i % 3], x, y, z, i * 1.9, s, 0)), ...this.props.map(([t, x, y, z, yaw, s]) => add(t, x, y, z, yaw, s, 0.6))]; this._plant();
    this.tris = Math.round((this.shell.idx.length + this.fit.idx.length + this.panes.length * 6 + 6) / 3); this.shell = this.fit = this.occ = this.lamps = null; this.frame(0); return this;
  }
  _plant() { for (const q of this.plants) { const d = q.p; if (d && !d.dead && d.st === 0 && !d.burnt) continue; if (d && d.st === 3) continue; if (d && !d.dead) this.app.props.remove(d); q.p = this.app.props.add(q.type, ...q.at, q.o); if (q.p) q.p.deco = true; } }

  // Hang a front page: { headline, outlet, img, date }; img: anything a canvas can draw (picture, canvas, bitmap) or nothing. null empties the frame.
  setPage(i, page) { if (i >= 0 && i < 8) this.sheet.page(i, page); return this; }

  frame(dt) {
    const app = this.app, c = app.gfx.camera.position, M = this.meshes, d = Math.hypot(c.x - this.x, c.y - this.y, c.z - this.z), n = app.env.nightU.value, L = this.L; if (!M) return;
    const steep = this.y - c.y > 0.9 * Math.max(8, Math.hypot(c.x - this.x, c.z - this.z) - 18);          // from the street the edge of the roof hides everything on it
    if (!app.warming) { M.fit.visible = d < FAR_FIT && !steep; M.water.visible = d < FAR_GLASS && !steep; M.glass.visible = d < FAR_GLASS; } else M.fit.visible = M.glass.visible = M.water.visible = true;
    if (Math.abs(n - this.night) > 0.004) { this.night = n; L.warm.value = 0.62 + 0.3 * n; L.lamp.value = 0.42 + 0.3 * n; L.cool.value = 1.15 - 0.45 * n; L.pool.value = 0.55 * n; L.screen.value = 1.5 - 0.72 * n; for (const q of this.plants) if (q.p && q.o.indoor) app.propGfx.indoor(q.p.i, 0.45 + 0.5 * n); }
    // out of sight, whatever got knocked over is put back
    this._t = (this._t || 0) + dt; if (this._t > 4) { this._t = 0; if (d > 260) this._plant(); }
    // a soft shadow under him indoors, as in the shops
    const p = app.player.view, K = app.contact; if (K && d < 60 && this.inside(p.x, p.y + 0.5, p.z) && p.y - this.y < 1.4) { const f = p.y > this.y - 0.4 ? this.y : this.y + DOWN, u = Math.max(0, p.y - f); if (u < 1.4) { K.put(p.x, f + 0.02, p.z, 0, 0.2, 0.2, 0.26 + u * 0.4, Math.max(0, 0.7 - u * 0.45)); K.end(); } }
    this.down.frame(dt);
  }
}
const norm = a => { while (a > PI) a -= PI * 2; while (a < -PI) a += PI * 2; return a; };
