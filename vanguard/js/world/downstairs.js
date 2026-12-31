// The lower floor of his penthouse: the top storey of the tower, right under the glass house. Its rooms are made in Blender
// (tools/vanguard/fortress/pent.py) and shown with the machinery of the fortress (world/fortlook.js). This file adds what the
// models cannot do alone: walls to bump into, doors that slide, the round door of the vault, the lift, his front pages on the
// wall, the names over the suits, and which rooms have to be drawn at all.
//
// Everything here is in the frame of the house (world/penthouse.js) with y = 0 at THIS floor.
import * as THREE from 'three/webgpu';
import { float, mix, texture, uv } from 'three/tsl';
import { FortLook } from './fortlook.js';
import { AREA } from '../gfx/pentmat.js';

export const DOWN = -4.2;
const PI = Math.PI, H = 3.55, X0 = -19.5, X1 = 19.5, Z0 = -17.5, Z1 = 2.8;
// which model stands where: [chunk, x0, z0, x1, z1] ...
const ROOMS = [['p_gallery', -12, -10, X1, -5.8], ['p_foyer', -7.6, Z0, 4.8, -10], ['p_master', X0, Z0, -7.6, -10], ['p_office', 4.8, Z0, 11.4, -10], ['p_gym', 11.4, Z0, X1, -10], ['p_bath', X0, -10, -12, -3], ['p_wardrobe', X0, -3, -12, Z1], ['p_wardrobe', -12, -5.8, -6.6, Z1], ['p_vault', -6.6, -5.8, -2, Z1], ['p_cinema', -2, -5.8, 5.2, Z1], ['p_games', 5.2, -5.8, 12.4, Z1], ['p_guest', 12.4, -5.8, X1, Z1]];
// the doors: [axis the wall runs along, where the wall is, middle, width, the two models it joins]
const DOORS = [['z', -10, -9.8, 1.5, 'p_gallery', 'p_master', 1], ['z', -10, -15.6, 1.2, 'p_bath', 'p_master', 1], ['z', -10, 8.1, 1.5, 'p_gallery', 'p_office', 1], ['z', -10, 15.2, 1.5, 'p_gallery', 'p_gym', 1], ['z', -5.8, -9.3, 1.5, 'p_gallery', 'p_wardrobe', 1], ['z', -5.8, 1.6, 1.5, 'p_gallery', 'p_cinema', 1], ['z', -5.8, 8.8, 1.5, 'p_gallery', 'p_games', 1], ['z', -5.8, 15.6, 1.5, 'p_gallery', 'p_guest', -1], ['x', -12, -4.4, 1.2, 'p_bath', 'p_wardrobe', -1]];
const VAULT = { x: -4.3, z: -5.8, r: 1.12 }, LIFT = { x0: 2.4, x1: 4.3, z0: -16.35, z1: -14.45 }, PAGES = [-7.35, -1.65, 3.05, 4.35, 5.65, 6.95, 10.35, 11.5];
// where the floor upstairs is open: the stairs and the lift [x0, z0, x1, z1]
export const HOLES = [[-5.2, -16.4, 1.2, -14.4], [2.35, -16.4, 4.35, -14.4]];
// five suits in the wardrobe, and the corners that do something. The height is that of this floor
export const ALCOVES = Array.from({ length: 5 }, (_, i) => [-7.24, 0.162, -4.25 + 1.4 * i, PI / 2]);
export const CORNERS = [['suits', -8.55, -1.45, -PI / 2, 1.7], ['training', 17.2, -12.4, PI, 1.4], ['trophies', 5, -6.75, PI, 1.5]];
// what is useful down here: [what it is (sim/furnuse.js), x0, y0, z0, x1, y1, z1]; up: true for the floor above
export const USEFUL = [['bed', -10.1, 0, -14.8, -7.7, 0.6, -12.6], ['cinema', -14.3, 0.4, -10.65, -10.9, 2, -10.1], ['armchair', -18.3, 0, -16.3, -17.5, 0.8, -15.5], ['armchair', -16.4, 0, -16.7, -15.6, 0.8, -15.9], ['shower', -15.4, 0, -4.6, -13.4, 0.5, -3.2], ['tub', -18, 0, -7.4, -17, 0.7, -5.4], ['basin', -12.7, 0, -8.9, -12.1, 0.9, -6.3], ['mirror', -13.9, 0, -3, -12.7, 1.5, -2.8], ['wardrobe', -11.9, 0, 2.1, -6.9, 1.6, 2.7], ['sofa', -18.8, 0, -1.5, -17.8, 0.7, 0.7], ['armchair', -17, 0, 0.5, -16.2, 0.8, 1.3],
  ['desk', 6.5, 0, -14.8, 8.9, 0.8, -13.8], ['shelf2', 10.9, 0, -17, 11.3, 1.5, -10.4], ['globe', 4.95, 0, -13.4, 5.5, 0.9, -12.6], ['weights', 13.4, 0, -16.3, 15.4, 1.3, -14.2], ['treadmill', 16.6, 0, -16.8, 17.4, 1.1, -15], ['treadmill', 17.95, 0, -16.8, 18.75, 1.1, -15], ['bag', 13.4, 0.2, -12.1, 13.8, 1.8, -11.7], ['gearcase', -4.9, 0, -2.1, -3.7, 1.3, 0.3], ['war', -5.2, 0, 2.3, -3.4, 1.6, 2.8],
  ['cinema', -0.6, 0, -0.75, 3.8, 0.8, 0.2], ['cinema', -1.2, 0.2, -2.7, 4.4, 1, -1.75], ['popcorn', 4.4, 0, -5.25, 5.1, 1.5, -4.5], ['pool', 7.45, 0, -2.7, 10.15, 0.8, -1.1], ['arcade', 5.3, 0, -0.25, 6.3, 1.7, 0.6], ['arcade', 5.3, 0, 0.62, 6.3, 1.7, 1.45], ['arcade', 5.3, 0, 1.48, 6.3, 1.7, 2.4], ['darts', 11.9, 0.9, -1.95, 12.3, 2.1, -1.25], ['cards', 10.1, 0, 0.7, 11.2, 0.8, 1.8], ['bed', 12.5, 0, -1.6, 14.9, 0.6, 0.4], ['armchair', 17.5, 0, 1, 18.3, 0.8, 1.8], ['desk', 17.2, 0, -4.3, 18.6, 0.8, -3.7], ['cart', 4.1, 0, -13.4, 4.7, 0.8, -11.2],
  ['bar', 5.6, 4.2, -15, 9.95, 5.27, -14.2], ['dinner', 6.4, 4.2, -11.6, 9.4, 4.95, -10.5]];

class Look extends FortLook {
  effects(L) { super.effects(L.filter(f => f.kind === 'pane')); for (const o of this.fx) o.frustumCulled = false; }          /* clear glass only: no shafts of dusty light in a flat */
  pick() { const D = this.down; if (!D || !this.at) return; D.pick(this); }
  _warm() { this.warm.length = 0; }
}
export class Downstairs {
  constructor(app, pent) { this.app = app; this.pent = pent; this.doors = []; this.vis = new Set(); this.lift = { y: 0, to: 0, v: 0, wait: 0, gate: [0, 0], ride: false }; this.vault = 0; this.ready = false; this.solids = []; this.night = -1; }
  world(x, y, z) { return this.pent.world(x, y + DOWN, z); }
  local(x, y, z) { const p = this.pent.local(x, y, z); p[1] -= DOWN; return p; }
  inside(x, y, z) { const P = this.pent; if (y > P.y - 0.4 || y < P.y + DOWN - 0.5 || Math.abs(x - P.x) > 20 || Math.abs(z - P.z) > 20) return false; const p = this.local(x, y, z); return p[0] > X0 && p[0] < X1 && p[2] > Z0 && p[2] < Z1; }
  room(x, z) { for (const r of ROOMS) if (x > r[1] && z > r[2] && x < r[3] && z < r[4]) return r[0]; return null; }
  solid(x0, y0, z0, x1, y1, z1, ref) { const a = this.world(x0, y0, z0), b = this.world(x1, y1, z1), m = Math.min, M = Math.max; return this.app.solids.add(m(a[0], b[0]), a[1], m(a[2], b[2]), M(a[0], b[0]), b[1], M(a[2], b[2]), ref || { type: 'penthouse' }); }
  // Before anything is loaded: the tower's own box ends under this floor; four walls and the block under the pool take the place of what is gone.
  hollow(b) {
    const P = this.pent, top = P.y - 0.14, low = P.y + DOWN - 0.5; let ref = null; for (const q of b.boxes || []) if (q.maxY > low) { ref ||= q.ref; q.maxY = Math.min(q.maxY, low); }
    const y0 = DOWN - 0.5 - DOWN, h = top - P.y - DOWN, ex = P.RX, ez = P.RZ, W = (...a) => (b.boxes ||= []).push(this.solid(...a, ref)); W(-ex, -0.5, -ez, ex, h, -ez + 0.3); W(-ex, -0.5, -ez, -ex + 0.3, h, ez); W(ex - 0.3, -0.5, -ez, ex, h, ez); W(-ex, -0.5, Z1 + 0.3, ex, h, ez); this.solid(X0, -0.5, Z0, X1, 0, Z1); void y0;
  }

  async build() {
    const app = this.app, P = this.pent, L = this.look = new Look(app, { base: 'pent', small: true, calm: 0.58 }); L.down = this; const at = new THREE.Vector3(P.x, P.y + DOWN, P.z); await L.list(); const I = L.index.chunks;
    for (const n in I) if (!/^p_(leaf|vdoor|cab|glassdoor)$/.test(n)) for (let i = 0, S = I[n].solids; i < S.length; i += 6) { const q = S.slice(i, i + 6), b = this.solid(...q); if (q[4] > 0.02 && (q[4] < 0.32 || q[2] === -16 && q[5] === -14.45 && q[4] < 4.1)) b.step = true; this.solids.push(b); }          /* treads and low plinths: he steps onto them */
    this.upBoxes = []; for (let i = 0, S = I.p_up.solids; i < S.length; i += 6) if (S[i + 1] > 4.1) this.upBoxes.push(S.slice(i, i + 6));
    L.g.rotation.y = P.yaw; L.wants = () => Object.keys(I).filter(n => !/^p_(leaf|vdoor|cab|glassdoor)$/.test(n)); this.pick(L); await this._moving(); await L.show(5, at); L.g.rotation.y = P.yaw; this._prints(); this.ready = true; return this;
  }
  // doors, lift: one model each, drawn as often as needed
  async _moving() {
    const L = this.look, app = this.app; await L.list(); await L.tiles(); const I = L.index.chunks, mat = L.material(true), make = async n => { const g = (await L.part(n)), c = I[n]; return () => { const o = new THREE.Group(), m = new THREE.Mesh(g[0], mat); m.position.set(...c.c); m.scale.setScalar(c.s); m.name = n; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); o.add(m); L.g.add(o); return o; }; };
    const leaf = await make('p_leaf'), vd = await make('p_vdoor'), cab = await make('p_cab'), gd = await make('p_glassdoor');
    for (const [ax, c, m, w, a, b, s] of DOORS) { const o = leaf(), z = ax === 'z'; o.scale.x = w / 1.5; o.rotation.y = z ? 0 : -PI / 2; const t = 0.1, q = this.solid(...(z ? [m - w / 2, 0, c - t, m + w / 2, 2.55, c + t] : [c - t, 0, m - w / 2, c + t, 2.55, m + w / 2])); this.doors.push({ o, z, c, m, w, a, b, s, k: 0, q }); }
    this.vd = vd(); this.vd.children[0].position.x += VAULT.r + 0.1; this.vd.children[0].updateMatrix(); this.vd.position.set(VAULT.x - VAULT.r - 0.1, 1.3, VAULT.z); this.vq = this.solid(VAULT.x - 0.9, 0.18, VAULT.z - 0.14, VAULT.x + 0.9, 2.4, VAULT.z + 0.14);
    this.cab = cab(); this.cab.position.set((LIFT.x0 + LIFT.x1) / 2, 0, (LIFT.z0 + LIFT.z1) / 2); this.gates = [0, 1].map(k => { const y = k ? -DOWN : 0, p = [-1, 1].map(s => { const o = gd(); o.userData.s = s; return o; }), q = this.solid(LIFT.x0, y, LIFT.z1 - 0.02, LIFT.x1, y + 2.42, LIFT.z1 + 0.08); return { p, y, q, k: 0 }; }); this.cq = this.solid(LIFT.x0, -0.12, LIFT.z0, LIFT.x1, 0, LIFT.z1); this.cy = this.cq.maxY; this._pose(); void app;
  }
  // the front pages, and a plate with its name over every suit
  _prints() {
    const P = [], U = [], I = [], S = 2048, quad = (c, ux, w, h, A) => { const o = P.length / 3; for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { P.push(c[0] + ux[0] * a * w, c[1] + b * h, c[2] + ux[1] * a * w); U.push((A[0] + (a + 0.5) * A[2]) / S, (A[1] + (0.5 - b) * A[3]) / S); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    PAGES.forEach((x, i) => quad([x, 1.72, -5.94], [-1, 0], 0.65, 0.87, AREA.page(i))); const g = new THREE.BufferGeometry(); for (let i = 0; i < 5; i++) quad([-7.815, 2.71, -4.25 + 1.4 * i], [0, 1], 0.5, 0.1, AREA.plate(i));
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const t = this.pent.sheet.tex, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'pent_prints'; m.colorNode = texture(t, uv()).rgb.mul(mix(float(0.62), float(0.5), this.app.env.nightU)); const o = this.prints = new THREE.Mesh(g, m); o.name = 'pent_prints'; o.frustumCulled = false; this.look.g.add(o);
  }
  // What can be seen from where the eye is: the room it is in, and on through every door that is open. From upstairs: only what the stairs show.
  pick(L) {
    const c = this.app.gfx.camera.position, p = this.local(c.x, c.y, c.z), V = this.vis; V.clear(); const warm = this.app.warming; L.g.visible = true; const flat = Math.hypot(p[0], p[2]);
    if (warm) for (const n in L.index.chunks) V.add(n); else if (p[1] < 4.0 && p[1] > -1 && p[0] > X0 - 0.6 && p[0] < X1 + 0.6 && p[2] > Z0 - 0.6 && p[2] < Z1 + 0.6) { const q = [this.room(Math.max(X0 + 0.1, Math.min(X1 - 0.1, p[0])), Math.max(Z0 + 0.1, Math.min(Z1 - 0.1, p[2]))) || 'p_gallery']; const go = n => { if (!V.has(n)) { V.add(n); q.push(n); } }; V.add(q[0]); V.add('p_shell'); while (q.length) { const n = q.pop(); if (n === 'p_gallery') go('p_foyer'); if (n === 'p_foyer') { go('p_gallery'); V.add('p_up'); } for (const d of this.doors) if (d.k > 0.02) { if (d.a === n) go(d.b); else if (d.b === n) go(d.a); } if (this.vault > 0.02) { if (n === 'p_gallery') go('p_vault'); else if (n === 'p_vault') go('p_gallery'); } } }
    else if (p[1] >= 4.0 && p[1] < 30 && flat < 60) { V.add('p_up'); if (p[1] < 9 && Math.hypot(p[0] + 1, p[2] + 15) < 13) { V.add('p_foyer'); V.add('p_shell'); if (Math.hypot(p[0] + 1, p[2] + 15) < 7) V.add('p_gallery'); } }
    if (this.app.gfx.preset?.label === 'Low' && !warm) void 0;
    for (const q of L.parts) { const d = Math.hypot(Math.max(q.lo[0] - p[0], p[0] - q.hi[0], 0), Math.max(q.lo[1] - p[1], p[1] - q.hi[1], 0), Math.max(q.lo[2] - p[2], p[2] - q.hi[2], 0)), l = !V.has(q.n) ? -1 : d < 7 || q.n === 'p_shell' ? 0 : 1; if (l !== q.l) { q.l = l; const u = l < 0 ? -1 : Math.min(l, q.lods.length - 1); q.lods.forEach((m, i) => { m.visible = i === u; }); } }
    for (const f of L.fx) f.visible = V.size > 0; const low = V.has('p_shell'); for (const d of this.doors) d.o.visible = low && (V.has(d.a) || V.has(d.b)); if (this.vd) { this.vd.visible = low; const near = V.has('p_foyer') || V.has('p_up'); this.cab.visible = near; for (const g of this.gates) for (const o of g.p) o.visible = near; } if (this.prints) this.prints.visible = V.has('p_gallery') || V.has('p_wardrobe');
  }

  _pose() {
    for (const d of this.doors) { const k = d.k * d.k * (3 - 2 * d.k), m = d.m + d.s * d.w * 0.985 * k; if (d.z) d.o.position.set(m, 0, d.c); else d.o.position.set(d.c, 0, m); d.q.off = d.k > 0.55; }
    if (this.vd) { const k = this.vault * this.vault * (3 - 2 * this.vault); this.vd.rotation.y = k * 1.8; this.vq.off = this.vault > 0.5; }
    if (!this.cab) return; this.cab.position.y = this.lift.y; const P = this.pent; this.cq.maxY = P.y + DOWN + this.lift.y; this.cq.minY = this.cq.maxY - 0.12; const W = (LIFT.x1 - LIFT.x0) / 2 - 0.05, X = (LIFT.x0 + LIFT.x1) / 2; for (const g of this.gates) { const k = g.k * g.k * (3 - 2 * g.k), w = W * (0.5 - 0.44 * k); for (const o of g.p) { o.scale.x = w / 0.89; o.position.set(X + o.userData.s * (W - w), g.y, LIFT.z1 + 0.06); o.rotation.y = o.userData.s > 0 ? PI : 0; } g.q.off = g.k > 0.6; }
  }
  _in(p) { return p[0] > LIFT.x0 && p[0] < LIFT.x1 && p[2] > LIFT.z0 && p[2] < LIFT.z1; }
  // what E does at the lift: null when he is not there
  hint() { const s = this.spot; return !s || this.lift.v || this.lift.go ? null : [['grab', s === 'in' ? this.lift.y > 2 ? 'Lift: down' : 'Lift: up' : 'Call the lift']]; }
  use() { const l = this.lift, s = this.spot; if (!s || l.go) return false; l.to = s === 'in' ? (l.y > 2 ? 0 : -DOWN) : s === 'top' ? -DOWN : 0; l.go = 0.01; this.app.audio?.ui?.('tap'); return true; }
  step(dt) {
    if (!this.cab) return; const app = this.app, pl = app.player, p = this.local(pl.pos.x, pl.pos.y, pl.pos.z), l = this.lift, near = Math.abs(p[0]) < 24 && Math.abs(p[2]) < 24 && p[1] > -2 && p[1] < 12; if (!near && !this.moved) return; let moved = false;
    const at = (x, z, r) => { if (p[1] > -0.5 && p[1] < 3 && Math.hypot(p[0] - x, p[2] - z) < r) return true; for (const b of app.staff?.bodies || []) if (b.down && Math.hypot(b.lx - x, b.lz - z) < r * 0.6) return true; return false; };
    for (const d of this.doors) { const o = near && at(d.z ? d.m : d.c, d.z ? d.c : d.m, d.k > 0.5 ? 2.5 : 1.9) ? 1 : 0; if (o !== d.want) { d.want = o; if (near && app.time > 2) this._sound(d.z ? d.m : d.c, 1.2, d.z ? d.c : d.m, 0.32, 1.7); } if (d.k !== o) { d.k = o > d.k ? Math.min(1, d.k + dt * 2.6) : Math.max(0, d.k - dt * 1.7); moved = true; } }
    { const o = near && at(VAULT.x, VAULT.z, this.vault > 0.5 ? 3.4 : 2.7) ? 1 : 0; if (o !== this.vw) { this.vw = o; if (near && app.time > 2) { this._sound(VAULT.x, 1.3, VAULT.z, 0.5, 0.55); app.audio?.metal?.(...this.world(VAULT.x, 1.3, VAULT.z), 0.25); } } if (this.vault !== o) { this.vault = o ? Math.min(1, this.vault + dt * 0.95) : Math.max(0, this.vault - dt * 0.8); moved = true; } }
    // the lift: shut, go, open
    const IN = this._in(p) && Math.abs(p[1] - l.y) < 0.6, F = p[0] > LIFT.x0 - 0.5 && p[0] < LIFT.x1 + 0.6 && p[2] > LIFT.z1 - 0.3 && p[2] < LIFT.z1 + 1.5; this.spot = pl.mode !== 'ground' ? null : IN ? 'in' : F && Math.abs(p[1]) < 0.6 && l.y > 0.1 ? 'low' : F && Math.abs(p[1] + DOWN) < 0.6 && l.y < -DOWN - 0.1 ? 'top' : null;
    const shut = !!l.go || !!l.v; this.gates.forEach((g, i) => { const o = !shut && Math.abs(l.y - g.y) < 0.02 && (IN || Math.abs(p[1] - g.y) < 1.5 && Math.hypot(p[0] - 3.35, p[2] + 14.9) < 2.6) ? 1 : 0; if (g.k !== o) { g.k = o > g.k ? Math.min(1, g.k + dt * 2) : Math.max(0, g.k - dt * 2.4); moved = true; } void i; });
    if (l.go && this.gates.every(g => g.k === 0)) { const s = Math.sign(l.to - l.y), left = Math.abs(l.to - l.y); if (left < 0.001) { l.y = l.to; l.go = 0; l.v = 0; this._sound(3.35, l.y + 1.5, -15, 0.3, 2.1); } else { l.v = Math.min(1.9, l.v + dt * 2.2, 0.12 + Math.sqrt(2 * 1.9 * left)); const y = Math.min(left, l.v * dt); l.y += s * y; if (l.go < 1) { l.go = 1; this._sound(3.35, l.y + 1, -15, 0.35, 0.6); } if (IN) { const w = this.pent.y + DOWN + l.y; pl.pos.y = w + 0.004; if (pl.prev) pl.prev.y = Math.max(pl.prev.y, w - 0.2); pl.vel.y = 0; pl.onGround = true; } } moved = true; }
    this.moved = moved; if (moved) { this._pose(); this.look.t = Math.min(this.look.t || 0, 0.02); }
  }
  _sound(x, y, z, g, rate) { this.app.audio?.play?.('whoosh', ...this.world(x, y, z), { gain: g, rate, ref: 3, wet: 0.2 }); }
  frame(dt) { const n = this.app.env.nightU.value; if (this.look?.at) this.look.step(dt); if (Math.abs(n - this.night) > 0.004 && this.look) { this.night = n; this.look.U.lampK.value = 1 - 0.66 * n; }          /* the eye opens wide at night: the lamps are turned down */ }
}
