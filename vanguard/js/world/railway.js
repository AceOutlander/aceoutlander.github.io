// The elevated line down the seventh avenue: a steel deck on columns at the kerbs, four stations, and a five-car train that
// runs up and down it all day. Sometimes its brakes fail (sim/bigs.js). Then somebody has to stand in front of it.
import * as THREE from 'three/webgpu';
import { Kit, kitMaterial } from './kit.js';
import { Groups } from './made.js';
import { EV } from '../core/events.js';
import { P as PART } from '../gfx/particles.js';

export const TOP = 9.5;                                      // the rails, metres above the street
const PITCH = 14.6, N = 5, HALF = PITCH * N / 2, CRUISE = 17, END_ROOM = 10, OFF = [14, 32, 50, 68], STOPS = [3, 8, 13, 17], cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), R = Math.random;
const STEEL = [0.06, 0.095, 0.085], DARK = [0.05, 0.05, 0.052], WOOD = [0.13, 0.095, 0.07];
const TURN = new THREE.Matrix4().makeRotationY(Math.PI);
export const SOFT = 5.2;                                     // m/s2: braking harder than this throws people about

export class Railway {
  constructor(app) { this.app = app; this.X = app.city.xs[6]; const zs = this.zs = app.city.zs; this.z0 = zs[0] + END_ROOM; this.z1 = zs[zs.length - 1] - END_ROOM; this.cols = []; for (let j = 0; j < zs.length - 1; j++) for (const o of OFF) this.cols.push(zs[j] + o); this.stops = STOPS.map(j => (zs[j] + zs[j + 1]) / 2); this.solids = []; this.cars = []; this.z = this.stops[1]; this.v = 0; this.dir = 1; this.next = 1; this.mode = 'dwell'; this.t = 6; this.accT = 0; this.ramT = 0; }
  get front() { return this.z + this.dir * HALF; }
  get end() { return this.dir > 0 ? this.z1 : this.z0; }

  // nothing may stand where the columns, the stairs or the stations are
  clears(x, z, type) {
    const dx = Math.abs(x - this.X); if (dx > 14 || z < this.z0 - 4 || z > this.z1 + 4) return true; const tree = /^tree_(?!grate)/.test(type); if (dx < 7.5) return !tree;
    for (const c of this.cols) if (Math.abs(z - c) < (tree ? 3.6 : 1.3)) return false; for (const s of this.stops) if (Math.abs(z - s) < (tree ? 41 : 0) || (Math.abs(z - s - 28) < 11 && dx < 11.8)) return false; return true;
  }

  // ---------------------------------------------------------------- what it is built of

  // one Blender piece; z may be stretched
  _put(id, x, y, z, yaw = 0, s = 1) { this._g.add(id, [this.X + x, y, z, yaw, s, 1 / s, 1 / s]); }
  build(scene) {
    const mat = this.mat = kitMaterial(this.app.env), X = this.X, zs = this.zs, made = this.app.made, TILE = 164, nq = Math.ceil((this.z1 - this.z0) / TILE), Q = Array.from({ length: nq }, () => new Kit()), G = this._g = new Groups();
    /* seen from afar: these plain shapes, one mesh for each stretch of 164 m. Near him the Blender pieces stand there instead (world/made.js) */
    let k = null; const at = z => { k = Q[Math.max(0, Math.min(nq - 1, Math.floor((z - this.z0) / TILE)))]; G.open(k); return k; };
    for (let a = this.z0; a < this.z1; a += 82) {
      const b = Math.min(this.z1, a + 82); at(a + 1); { const n = Math.max(1, Math.round((b - a) / 6.15)), s = (b - a) / n; for (let i = 0; i < n; i++) this._put('q_rdeck', 0, 0, a + (i + 0.5) * s, 0, s / 6.15); } k.paint(STEEL, 0, 0.55, 0.25);
      for (const q of [-1, 1]) { const x = X + q * 2.3; k.box(x - 0.09, 8.15, a, x + 0.09, 9.2, b, 'fb'); k.box(x - 0.24, 9.12, a, x + 0.24, 9.2, b, 'fb'); k.box(x - 0.24, 8.15, a, x + 0.24, 8.23, b, 'fb'); for (let z = a + 1; z < b; z += 2.05) k.box(x - 0.2, 8.23, z - 0.05, x + 0.2, 9.12, z + 0.05, 'tu'); k.box(X + q * 0.72 - 0.12, 8.6, a, X + q * 0.72 + 0.12, 9.2, b, 'fb'); const w = X + q * 3.3; k.beam([w, TOP + 0.75, a], [w, TOP + 0.75, b], 0.06); k.beam([w, TOP + 0.3, a], [w, TOP + 0.3, b], 0.045); for (let z = a + 1; z < b; z += 2.05) k.beam([w, 9.1, z], [w, TOP + 0.78, z], 0.055); k.box(Math.min(x, w), 9.16, a, Math.max(x, w), 9.24, b, 'fb'); }
      for (let z = a + 4; z < b; z += 6.15) { k.beam([X - 2.3, 8.35, z], [X + 2.3, 8.35, z], 0.18, 0.3); k.beam([X - 2.3, 8.3, z], [X + 2.3, 8.3, Math.min(b, z + 6.15)], 0.1); }
      k.paint(WOOD, 5, 0.9); for (let z = a + 0.5; z < b; z += 1.15) k.box(X - 2.1, 9.2, z - 0.13, X + 2.1, 9.36, z + 0.13, 'u'); k.paint([0.3, 0.29, 0.28], 0, 0.3, 0.9); for (const q of [-1, 1]) k.box(X + q * 0.72 - 0.04, 9.36, a, X + q * 0.72 + 0.04, TOP, b, 'u'); k.paint([0.16, 0.13, 0.1], 0, 0.6, 0.6).box(X + 1.35, 9.4, a, X + 1.47, 9.56, b, 'u'); this.solids.push([X - 3.35, 8.15, a, X + 3.35, 9.36, b]);
    }
    this.cols.forEach(z => {
      at(z); this._put('q_rbent', 0, 0, z); this._put('q_rcol', 9.75, 0.06, z, Math.PI); this._put('q_rcol', -9.75, 0.06, z);
      for (const q of [-1, 1]) { const x = X + q * 9.75; k.paint(STEEL, 0, 0.55, 0.25); for (const e of [-1, 1]) { k.box(x - 0.27, 0.1, z + e * 0.25 - 0.03, x + 0.27, 7.1, z + e * 0.25 + 0.03, 'tu'); k.box(x + e * 0.24 - 0.03, 0.1, z - 0.25, x + e * 0.24 + 0.03, 7.1, z + 0.25, 'tu'); } k.box(x - 0.4, 0.1, z - 0.4, x + 0.4, 0.34, z + 0.4, 'u'); k.beam([x, 5.3, z], [x - q * 2.3, 7.3, z], 0.24, 0.3); k.paint([0.62, 0.45, 0.04], 0, 0.7); k.box(x - 0.3, 0.5, z - 0.31, x + 0.3, 0.72, z + 0.31, 'tu'); k.box(x - 0.3, 0.95, z - 0.31, x + 0.3, 1.17, z + 0.31, 'tu'); this.solids.push([x - 0.3, 0, z - 0.3, x + 0.3, 7.2, z + 0.3]); }
      k.paint(STEEL, 0, 0.55, 0.25); k.box(X - 10.1, 7.1, z - 0.06, X + 10.1, 8.15, z + 0.06); k.box(X - 10.1, 8.05, z - 0.3, X + 10.1, 8.15, z + 0.3); k.box(X - 10.1, 7.05, z - 0.3, X + 10.1, 7.15, z + 0.3); this.solids.push([X - 10.1, 7.05, z - 0.3, X + 10.1, 8.15, z + 0.3]);
    });
    for (const s of this.stops) this._station(at(s), s);
    for (const [z, d] of [[this.z0, 1], [this.z1, -1]]) { at(z - 0.01); this._put('q_buffer', 0, 0, z, d > 0 ? Math.PI : 0); k.paint([0.5, 0.06, 0.03], 0, 0.5); k.box(X - 1.7, 9.4, z - 0.3, X + 1.7, 10.7, z + 0.3); k.paint([0.7, 0.68, 0.62], 0, 0.5); k.box(X - 1.72, 9.9, z - 0.32, X + 1.72, 10.2, z + 0.32); k.paint(STEEL, 0, 0.5, 0.2); for (const q of [-1, 1]) k.beam([X + q * 1.2, 10.5, z], [X + q * 1.2, 9.4, z - d * 2.4], 0.2); k.paint([1, 0.05, 0.02], 6).box(X - 0.2, 10.75, z - 0.1, X + 0.2, 11, z + 0.1); }
    G.close(); for (const q of Q) { const m = q.mesh(mat, 'railway'); if (m) { scene.add(m); q.geo = m.geometry; } }
    made?.take(G.all, { near: id => id === 'q_rdeck' || id === 'q_rbent' ? [12, 28, 60] : /stair/.test(id) ? [23, 40, 70] : [12, 28, 60], reach: () => 74, shade: id => /deck|bent|col|plat|stair/.test(id) ? 70 : 0 }); this._g = null;
    this._train(scene); void zs;
  }
  _station(k, s) {
    const X = this.X, y = TOP + 1.05, L = 37;
    for (const q of [-1, 1]) {
      { const yaw = q > 0 ? 0 : Math.PI, n = 11, w = 2 * L / n, P = (id, z, s) => this._put(id, 0, y, z, yaw, s); for (let i = 0; i < n; i++) { const z = s - L + (i + 0.5) * w; P(i === n - 1 ? 'q_plato' : 'q_plat', z, w / 6.8); if (i === 2 || i === 5 || i === 8) P('q_pname', z); if (i === 3 || i === 7) P('q_psign', z + w / 2); } for (let z = s - 20; z <= s + 16; z += 12) P('q_pbench', z); P('q_pend', s - L + 0.05); P('q_pend', s + L - 0.05); this._put(q > 0 ? 'q_pstair' : 'q_pstairb', 0, y, s + 36); }
      const bx = (a, y0, z0, b, y1, z1, sk) => k.box(X + Math.min(q * a, q * b), y0, z0, X + Math.max(q * a, q * b), y1, z1, sk); k.paint([0.36, 0.35, 0.33], 1, 0.9); bx(1.66, y - 0.35, s - L, 5.7, y, s + L); k.paint([0.7, 0.52, 0.05], 0, 0.7); bx(1.66, y, s - L, 1.98, y + 0.012, s + L, 'u'); this.solids.push([X + Math.min(q * 1.66, q * 5.7), y - 0.35, s - L, X + Math.max(q * 1.66, q * 5.7), y, s + L]);
      k.paint(STEEL, 0, 0.55, 0.25); bx(2.4, 9.2, s - L, 2.6, y - 0.35, s + L, 'tu'); bx(5.3, 8.15, s - L, 5.5, y - 0.35, s + L); for (let z = s - L + 3; z < s + L; z += 6.8) { bx(4.9, y, z - 0.09, 5.08, y + 3.5, z + 0.09, 'tu'); k.beam([X + q * 5, y + 2.7, z], [X + q * 3.4, y + 3.5, z], 0.1); }
      k.paint([0.2, 0.24, 0.23], 2, 0.6, 0.2); k.quad(...(q > 0 ? [[X + 2.1, y + 3.55, s + L - 4], [X + 6, y + 3.9, s + L - 4], [X + 6, y + 3.9, s - L + 4], [X + 2.1, y + 3.55, s - L + 4]] : [[X - 6, y + 3.9, s + L - 4], [X - 2.1, y + 3.55, s + L - 4], [X - 2.1, y + 3.55, s - L + 4], [X - 6, y + 3.9, s - L + 4]])); k.paint(DARK, 0, 0.6); k.quad(...(q > 0 ? [[X + 6, y + 3.84, s + L - 4], [X + 2.1, y + 3.49, s + L - 4], [X + 2.1, y + 3.49, s - L + 4], [X + 6, y + 3.84, s - L + 4]] : [[X - 2.1, y + 3.49, s + L - 4], [X - 6, y + 3.84, s + L - 4], [X - 6, y + 3.84, s - L + 4], [X - 2.1, y + 3.49, s - L + 4]]));
      k.paint([1, 0.8, 0.55], 6); for (let z = s - L + 8; z < s + L - 6; z += 6.8) bx(3.5, y + 3.42, z - 1, 3.62, y + 3.47, z + 1);
      k.paint([0.05, 0.16, 0.2], 0, 0.5); for (let z = s - 24; z <= s + 24; z += 16) { bx(5.42, y + 1.5, z - 2.2, 5.5, y + 2.2, z + 2.2); } k.paint(STEEL, 0, 0.55, 0.25); k.beam([X + q * 5.6, y + 1.05, s - L], [X + q * 5.6, y + 1.05, s + L - 11], 0.07); k.beam([X + q * 5.6, y + 0.55, s - L], [X + q * 5.6, y + 0.55, s + L - 11], 0.05); for (let z = s - L; z < s + L - 11; z += 2.4) k.beam([X + q * 5.6, y, z], [X + q * 5.6, y + 1.05, z], 0.05);
      k.paint([0.3, 0.17, 0.08], 5, 0.7); for (let z = s - 20; z <= s + 16; z += 12) { bx(4.2, y + 0.42, z - 1.1, 4.7, y + 0.5, z + 1.1); bx(4.3, y, z - 0.9, 4.6, y + 0.42, z - 0.8, 'u'); bx(4.3, y, z + 0.8, 4.6, y + 0.42, z + 0.9, 'u'); }
      const top = s + 36, n = 30, run = 17 / n, rise = (y - 0.15) / n; k.paint([0.3, 0.29, 0.28], 1, 0.9); bx(5.7, y - 0.2, top - 1.4, 11.05, y, top); this.solids.push([X + Math.min(q * 5.7, q * 11.05), y - 0.2, top - 1.4, X + Math.max(q * 5.7, q * 11.05), y, top]); for (let i = 0; i < n; i++) bx(10.0, y - rise * (i + 1) - 0.06, top - 1.4 - run * (i + 1), 11.0, y - rise * (i + 1), top - 1.4 - run * i + 0.04); k.paint(STEEL, 0, 0.55, 0.25); for (const e of [9.97, 11.03]) { k.beam([X + q * e, y - 0.15, top - 1.4], [X + q * e, 0.1, top - 18.4], 0.08, 0.34); k.beam([X + q * e, y + 0.95, top - 1.4], [X + q * e, 1.1, top - 18.4], 0.06); for (let i = 0; i <= 6; i++) { const u = i / 6; k.beam([X + q * e, y - (y - 0.15) * u, top - 1.4 - 17 * u], [X + q * e, y + 0.95 - (y - 0.15) * u, top - 1.4 - 17 * u], 0.05); } }
    }
  }
  _train(scene) {
    const mat = kitMaterial(this.app.env, false, true), W = 1.42;
    for (let i = 0; i < N; i++) {
      const k = new Kit(), L = PITCH / 2 - 0.3, cab = i === 0 ? -1 : i === N - 1 ? 1 : 0; k.paint([0.42, 0.43, 0.44], 0, 0.35, 0.65); k.box(-W, 0.95, -L, W, 1.95, L, ''); k.box(-W, 3.05, -L, W, 3.75, L, 'u'); k.box(-W + 0.16, 3.75, -L + 0.1, W - 0.16, 3.98, L - 0.1, 'u'); k.paint([0.62, 0.2, 0.03], 0, 0.4); k.box(-W - 0.012, 1.55, -L, W + 0.012, 1.76, L, 'tufb'); k.paint([0.028, 0.034, 0.038], 4, 0.1); k.box(-W + 0.03, 1.95, -L + 0.02, W - 0.03, 3.05, L - 0.02, 'tu'); k.paint([0.05, 0.04, 0.026], 6); k.box(-W + 0.022, 2.78, -L + 0.4, W - 0.022, 2.92, L - 0.4, 'tufb');
      k.paint([0.36, 0.37, 0.38], 0, 0.35, 0.65); for (let z = -L; z <= L + 0.01; z += (2 * L) / 8) k.box(-W, 1.95, Math.max(-L, z - 0.11), W, 3.05, Math.min(L, z + 0.11), 'tu'); k.paint([0.2, 0.2, 0.21], 0, 0.5, 0.4); for (const z of [-4.2, 0, 4.2]) for (const q of [-1, 1]) for (const e of [-0.72, 0, 0.72]) k.box(q > 0 ? W : -W - 0.014, 1.0, z + e - 0.015, q > 0 ? W + 0.014 : -W, 3.1, z + e + 0.015, 'u');
      k.paint(DARK, 0, 0.8); k.box(-W + 0.12, 0.62, -L + 0.3, W - 0.12, 0.95, L - 0.3, 't'); for (const z of [-4.7, 4.7]) { k.box(-1.02, 0.3, z - 1.35, 1.02, 0.62, z + 1.35); for (const e of [-0.85, 0.85]) for (const q of [-0.72, 0.72]) for (let a = 0; a < 3; a++) { const A = a * Math.PI / 3, c = Math.cos(A) * 0.4, s = Math.sin(A) * 0.4; k.paint([0.16, 0.155, 0.15], 0, 0.4, 0.8).beam([q, 0.4 - s, z + e - c], [q, 0.4 + s, z + e + c], 0.44, 0.12); k.paint(DARK, 0, 0.8); } } k.paint([0.3, 0.31, 0.32], 0, 0.6, 0.3); for (const z of [-3.4, 3.4]) k.box(-0.8, 3.98, z - 1.3, 0.8, 4.22, z + 1.3, 'u');
      for (const e of [-1, 1]) if (e !== cab) { k.paint(DARK, 0, 0.9); k.box(-0.62, 1.0, Math.min(e * L, e * (L + 0.3)), 0.62, 3.2, Math.max(e * L, e * (L + 0.3))); }
      if (cab) { const z = cab * L, s = (a, b, y0, y1, d) => k.box(a, y0, Math.min(z, z + cab * d), b, y1, Math.max(z, z + cab * d)); k.paint([0.62, 0.2, 0.03], 0, 0.4); s(-W, W, 0.95, 1.9, 0.1); k.paint([0.36, 0.37, 0.38], 0, 0.35, 0.65); s(-W, W, 3.0, 3.75, 0.1); s(-W, -W + 0.16, 1.9, 3, 0.1); s(W - 0.16, W, 1.9, 3, 0.1); s(-0.09, 0.09, 1.9, 3, 0.1); k.paint([0.02, 0.026, 0.03], 4, 0.1); s(-W + 0.16, W - 0.16, 1.9, 3.0, 0.06); k.paint([1, 0.92, 0.75], 6); s(-1.12, -0.82, 1.2, 1.42, 0.13); s(0.82, 1.12, 1.2, 1.42, 0.13); k.paint([1, 0.5, 0.1], 6); s(-0.5, 0.5, 3.25, 3.5, 0.115); k.paint(DARK, 0, 0.8); s(-1.1, 1.1, 0.3, 0.95, 0.2); }
      const m = k.mesh(mat, 'train'); m.frustumCulled = true; scene.add(m); this.cars.push({ m, i, off: (i - (N - 1) / 2) * PITCH, z: 0, y: TOP, rx: 0, rz: 0, x: this.X, vy: 0, vz: 0, wx: 0, free: false, o: { x: this.X, y: TOP, z: 0, rx: 0, rz: 0 } });
    }
    this._place(true);
    /* near him the cars are the ones made in Blender: two with a driver's cab, three between */
    const made = this.app.made; if (made && made.app.gfx.preset?.label !== 'Low') { const at = c => [this.X, TOP, c.z, c.i === 0 ? Math.PI : 0], o = { near: [12, 32, 95], shade: 90, live: true }; this.fine = [[this.cars[0], this.cars[N - 1]], this.cars.slice(1, N - 1)].map((cars, i) => ({ cars, s: made.put(i ? 'q_tcar' : 'q_tcab', cars.map(at), 260, o) })); for (const f of this.fine) f.s.r = HALF; }
  }
  _fine() {
    const made = this.app.made, on = this.mode !== 'none' && this.fine.every(f => f.s.state === 2 && f.s.on); for (const f of this.fine) { const s = f.s; s.z = this.z; f.cars.forEach((c, i) => { const p = c.m.position, P = s.P[i]; P[0] = p.x; P[1] = p.y; P[2] = p.z; if (on) { c.m.updateMatrix(); s.M[i].copy(c.m.matrix); if (c.i === 0) s.M[i].multiply(TURN); c.m.visible = false; } }); if (on) made.flush(s); else if (this.mode === 'none' && s.on) for (const m of [...s.L, s.H]) if (m) m.visible = false; }
  }
  addSolids(S) { for (const s of this.solids) S.add(...s, { type: 'bridge' }); }

  // ---------------------------------------------------------------- driving it

  _place(jump = false) { for (const c of this.cars) { const o = c.o; o.x = c.x; o.y = c.y; o.z = c.z; o.rx = c.rx; o.rz = c.rz; if (!c.free) { c.z = this.z + c.off; c.x = this.X; c.y = TOP; c.rx = c.rz = 0; } if (jump) { o.x = c.x; o.y = c.y; o.z = c.z; o.rx = c.rx; o.rz = c.rz; } } }
  frame(k) { for (const c of this.cars) { const o = c.o, L = (a, b) => a + (b - a) * k; c.m.visible = this.mode !== 'none'; c.m.position.set(L(o.x, c.x), L(o.y, c.y), L(o.z, c.z)); c.m.rotation.set(L(o.rx, c.rx), 0, L(o.rz, c.rz)); } if (this.fine) this._fine(); }
  step(dt) {
    if (this.mode === 'none') { if ((this.t -= dt) <= 0) this.reset(); return; } this.ramT -= dt; const p = this.app.player, on = this._riding(p); this._drive(dt); this._place(); if (on && p.mode === 'ground' && this.mode !== 'over') p.pos.z += this.dir * this.v * dt;
  }
  _drive(dt) {
    if (this.mode === 'dwell') { this.v = 0; if ((this.t -= dt) > 0) return; const n = this.next + this.dir; if (n < 0 || n >= this.stops.length) this.dir *= -1; this.next += this.dir; this.mode = 'run'; return; }
    if (this.mode === 'run') { const d = (this.stops[this.next] - this.z) * this.dir, top = Math.min(this.slow || CRUISE, Math.sqrt(2 * 1.15 * Math.max(0, d))); this.v += cl(top - this.v, -2 * dt, 1.1 * dt); this.z += this.dir * this.v * dt; if (d < 0.25) { this.mode = 'dwell'; this.t = 9; this.slow = 0; } return; }
    if (this.mode === 'still') { this.v = 0; if ((this.t -= dt) <= 0) { this.mode = 'run'; this.slow = 6; this.next = this.stops.findIndex(s => (s - this.z) * this.dir > 2); if (this.next < 0 || this.dir < 0) { let b = -1; this.stops.forEach((s, i) => { if ((s - this.z) * this.dir > 2 && (b < 0 || Math.abs(s - this.z) < Math.abs(this.stops[b] - this.z))) b = i; }); if (b < 0) { this.dir *= -1; b = this.dir > 0 ? 0 : this.stops.length - 1; } this.next = b; } } return; }
    if (this.mode === 'away') { this.v += this.acc * dt; this.z += this.dir * this.v * dt; if ((this.front - this.end) * this.dir > 0) this.over(); return; } if (this.mode === 'over') this._fall(dt);
  }
  reset() { for (const c of this.cars) c.free = false; this.mode = 'dwell'; this.t = 5; this.next = this.app.player.pos.z > 0 ? 0 : this.stops.length - 1; this.z = this.stops[this.next]; this.dir = 1; this.v = 0; this._place(true); }

  // ---------------------------------------------------------------- him and the train

  // on the roof, it carries him along
  _riding(p) { return this.mode !== 'over' && this.mode !== 'none' && Math.abs(p.pos.x - this.X) < 1.6 && Math.abs(p.pos.z - this.z) < HALF && Math.abs(p.pos.y - TOP - 3.98) < 0.6; }
  topAt(x, z, y) { return this.mode !== 'over' && this.mode !== 'none' && Math.abs(x - this.X) < 1.5 && Math.abs(z - this.z) < HALF && Math.abs(y - TOP - 3.98) < 0.6 ? TOP + 3.98 : null; }
  resolve(p, r, pl) {
    if (this.mode === 'over' || this.mode === 'none' || pl.app.powers.held?.c?.kind === 'train') return null; const dx = p.x - this.X, dy = p.y - TOP - 2.15, dz = p.z - this.z, ex = 1.45 + r - Math.abs(dx), ey = 1.83 + r - Math.abs(dy), ez = HALF + r - Math.abs(dz); if (ex <= 0 || ey <= 0 || ez <= 0) return null;
    let nx = 0, ny = 0, nz = 0, d; if (ey <= ex && ey <= ez) { ny = Math.sign(dy) || 1; d = ey; } else if (ex <= ez) { nx = Math.sign(dx) || 1; d = ex; } else { nz = Math.sign(dz) || 1; d = ez; } p.x += nx * d; p.y += ny * d; p.z += nz * d; const tv = this.dir * this.v, vn = pl.vel.x * nx + pl.vel.y * ny + (pl.vel.z - (nz ? tv : 0)) * nz;
    if (vn < -45 && this.ramT <= 0) this._rammed(p, -vn); if (nz && vn < 0) pl.vel.z -= nz * vn; return { nx, ny, nz, depth: d, vn: nz ? 0 : vn };
  }
  _rammed(p, v) {
    const app = this.app, n = 1 + Math.floor((v - 45) / 40); this.ramT = 1.5; app.cam.addShake(0.6); app.audio?.crash?.(p.x, p.y, p.z, 1.5); app.particles.sparks(p.x, p.y, p.z, 0, 0.6, 0, 40); app.particles.glassBurst(p.x, p.y, p.z, 0, 0.4, 0, 1.4); const c = this.ev; if (c && c.state === 'active') { c.hurt += n; app.hud?.toast('Inside the train', `That blow threw ${n} ${n === 1 ? 'person' : 'people'} off their feet.`, 'radio'); }
    else app.rep.report({ type: EV.CIVILIAN_HURT, x: p.x, y: p.y, z: p.z, hurt: n, killed: 0, method: 'ram' }); app.rep.report({ type: EV.PROPERTY, x: p.x, y: p.y, z: p.z, method: 'ram', detail: { what: 'train' } });
  }
  sounds(W, cp) {
    if (this.mode === 'over' || this.mode === 'none' || this.v < 0.8) return; const z = cl(cp.z, this.z - HALF, this.z + HALF), d = Math.hypot(cp.x - this.X, cp.y - TOP, cp.z - z); if (d > 260) return; const k = cl(this.v / 30, 0.15, 1.4), o = { x: this.X, y: TOP, z, vx: 0, vz: this.dir * this.v }; W.want('tr1', 'rumble', { ...o, gain: 0.55 * k, ref: 16, rate: 0.8 + k * 0.35 }); W.want('tr2', 'tyre_roll', { ...o, gain: 0.9 * k, ref: 10, rate: 0.55 + k * 0.3 });
    if (this.mode === 'away' || this.mode === 'held') { const f = this.front; if ((this._sq = (this._sq || 0) - 1 / 60) <= 0) { this._sq = 0.9; this.app.audio?.skid?.(this.X, TOP, f, this.mode === 'held' ? 1 : 0.5); } }
  }

  // ---------------------------------------------------------------- the brakes fail

  runaway() {
    const app = this.app; if (this.mode === 'over' || this.mode === 'none' || this.ev) return null; const p = app.player.pos; this.dir = Math.abs(p.z - this.z0) > Math.abs(p.z - this.z1) ? 1 : -1; this.z = (this.dir > 0 ? this.z0 : this.z1) + this.dir * (HALF + 8); const D = Math.abs(this.end - this.front), T = this.secs || 64, v0 = T > 64 ? 6 : 11; this.v = v0; this.acc = 2 * (D - v0 * T) / (T * T); this.mode = 'away'; this._place(true);
    const self = this, X = this.X, c = this.ev = { x: X, y: TOP + 1.6, z: this.front, total: 54 + Math.floor(R() * 16), near: 90, f: 0, push: 0, what: 'Runaway train', radio: 'Runaway train on the elevated line, {place}. The brakes are gone and it is still speeding up. The line ends in a buffer.', tip: ['Train driver', '"I have nothing! No brakes!" Get in front of it, fly with it, then take hold and push. Too hard and you break everybody inside.'] };
    const left = () => Math.max(0, (self.end - self.front) * self.dir);
    c.panel = () => c.held ? { title: 'STOP THE TRAIN', text: `${Math.round(self.v * 3.6)} km/h · ${Math.round(left())} m of track left${c.f > SOFT ? ' · too hard, they are falling' : self.v * self.v / 2 / Math.max(0.5, left()) > c.f ? ' · not enough, push harder' : ''}`, k: c.f / 10, zone: [0.2, SOFT / 10], hot: c.f > SOFT || self.v * self.v / 2 / Math.max(0.5, left()) > c.f } : { title: 'RUNAWAY TRAIN', text: `${Math.round(self.v * 3.6)} km/h · ${Math.round(left())} m to the end of the line`, k: 1 - left() / D, hot: left() < 400 };
    c.grab = (x, y, z) => { const a = (z - self.front) * self.dir; return a < -1.5 ? 99 : Math.hypot(x - X, y - TOP - 1.6, z - self.front) - 4.6; };
    c.hold = { pose: 'push', load: 5, hints: [['move', 'Push harder / ease off'], ['boost', 'Everything you have (hurts them)'], ['grab', 'Let go']], taken: () => { const v = app.player.vel, r = Math.hypot(v.x, v.y, v.z - self.dir * self.v); self.mode = 'held'; c.f = 1.2; if (r > 28) { const n = 1 + Math.floor((r - 28) / 14); c.hurt += n; app.cam.addShake(0.9); app.audio?.crash?.(X, TOP + 1.5, self.front, 1.7); app.particles.glassBurst(X, TOP + 2.4, self.front, 0, 0.3, self.dir, 1.6); app.hud?.toast('Too fast', `You met it at ${Math.round(r * 3.6)} km/h. ${n} hurt inside. Fly along with it before you take hold.`, 'radio'); } }, release: () => { if (self.mode === 'held') self.mode = 'away'; app.player.vel.set(0, 6, self.dir * (self.v + 4)); }, steer: (dt, input, cam, pl) => self._brake(c, dt, input, pl) };
    c.step = () => { c.z = self.front; c.y = TOP + 1.6; }; c.done = () => { this.ev = null; }; return c;
  }
  _brake(c, dt, input, pl) {
    const app = this.app, mv = input.move?.y || 0, want = input.down('boost') ? 9.5 : mv > 0.2 ? 4.5 : mv < -0.2 ? 0.8 : 2.5, d = this.dir, X = this.X; c.f += cl(want - c.f, -7 * dt, 5 * dt); this.v = Math.max(0, this.v - c.f * dt); this.z += d * this.v * dt; const f = this.front, k = cl(this.v / 22) * cl(c.f / 4.5, 0.2, 1.6);
    if (c.f > SOFT) { c.push += (c.f - SOFT) * dt; while (c.push > 0.9) { c.push -= 0.9; c.hurt++; } } pl.pos.set(X, TOP - 0.1, f + d * 0.62); pl.vel.set(0, 0, d * this.v); pl.mode = 'air'; pl.onGround = false; pl.yaw = d > 0 ? 0 : Math.PI; pl.pitch = -0.2 - 0.05 * Math.min(6, c.f); pl.roll = 0; pl.throttle = 0; pl.speed = 2; pl.altitude = TOP; pl.fwd.set(0, 0, -d);
    if (this.v > 1.5) { app.cam.addShake(0.05 + 0.1 * k * dt * 60 * 0.16); if (R() < 0.75) for (const q of [-0.2, 0.2]) app.particles.sparks(X + q, TOP, f + d * 0.7, q * 2, 0.35, d, 2 + Math.round(4 * k)); if (R() < 0.5) app.particles.sparks(X + (R() < 0.5 ? -0.72 : 0.72), TOP + 0.05, this.z + (R() - 0.5) * 2 * HALF, 0, 0.3, -d, 4); if (R() < 0.3) app.particles.dustBurst(X, TOP, f + d * 0.7, 0, 0.4, d, 0.35 * k, WOOD); if ((this._gr = (this._gr || 0) - dt) <= 0) { this._gr = 0.8; app.audio?.groan?.(X, TOP, f, 0.7 * k); app.input.rumble?.(0.4 * k, 200); } }
    if (this.v <= 0.02) { this.mode = 'still'; this.t = 22; this.v = 0; app.bigs.finish(c, c.hurt ? 'messy' : 'clean', { saved: c.total, at: { x: X, y: 1, z: f }, text: c.hurt ? `It stands. ${c.total} people alive, ${c.hurt} of them hurt when it braked.` : `It stands, ${Math.round(Math.abs(this.end - f))} m before the end. ${c.total} people on board and nobody even fell over.` }); pl.vel.set(0, 0, 0); app.hero.once(app.hero.first('stretch', 'wave'), 0.3, 1.4); } else if ((f - this.end) * d > 0) this.over();
  }
  // off the end of the line
  over() { const app = this.app, c = this.ev; if (app.powers.held?.c === c) { app.powers.held = null; app.player.vel.set(0, 5, this.dir * 8); } if (c) c.held = false; this.mode = 'over'; this.t = 0; this.landed = 0; this.dead = 0; app.audio?.crash?.(this.X, TOP, this.end, 2); app.audio?.groan?.(this.X, TOP, this.end, 1.5); app.cam.addShake(0.5); this.vEnd = this.v; }
  _fall(dt) {
    const app = this.app, S = app.solids; this.t += dt; const lead = this.dir > 0 ? this.cars[N - 1] : this.cars[0]; if (this.v > 0.3 && this.t < 20) { this.z += this.dir * this.v * dt; this.v = Math.max(0, this.v - (this.landed ? 7 : 2) * dt); } void lead;
    for (const c of this.cars) {
      if (!c.free) { if ((c.z - this.end) * this.dir < 1) continue; c.free = true; c.vz = this.dir * Math.max(6, this.v) * (0.75 + R() * 0.3); c.vy = 0; c.wx = this.dir * (0.35 + R() * 0.3); c.wz = (R() - 0.5) * 0.5; c.vx = (R() - 0.5) * 3; }
      if (c.rest) continue; c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.rz += c.wz * dt; const g = S.groundAt(c.x, c.z), under = this.cars.filter(o => o !== c && o.hit && Math.hypot(o.x - c.x, o.z - c.z) < 7).length * 1.7, low = g + 0.1 + under + Math.abs(Math.sin(c.rx)) * 4.5 + Math.abs(Math.sin(c.rz)) * 1.2;
      if (c.y < low) { c.y = low; if (!c.hit) this._crash(c, g); c.vy = Math.abs(c.vy) * 0.12; c.vz *= 1 - 2.2 * dt; c.vx *= 1 - 2.2 * dt; const flat = under ? 0.16 * this.dir : 0; c.wx = (flat - c.rx) * 2.4; c.wz = (Math.sign(c.rz || 1) * 0.35 * (c.i % 3) - c.rz) * 1.6; if (Math.abs(c.vz) < 0.3 && Math.abs(c.wx) < 0.05) c.rest = true; if (R() < 0.4 && Math.abs(c.vz) > 2) app.particles.sparks(c.x, g + 0.2, c.z, 0, 0.5, -this.dir, 8); }
    }
    if (this.ev && (this.landed >= N - 1 && this.t > 5 || this.t > 9)) app.bigs.finish(this.ev, 'lost', { lost: Math.round(this.ev.total * 0.55) + this.dead, hurt: Math.round(this.ev.total * 0.4), text: 'The train went off the end of the line. They are still counting.' });
    const p = app.player.pos; if (this.t > 12 && this.t % 0.3 < dt && this.t < 200) { const c = this.cars[Math.floor(this.t * 3) % N]; if (c.free) app.particles.spawn(PART.SMOKE, c.x, c.y + 2.5, c.z, { vx: 0.6, vy: 2.4, vz: 0, size: 1.4, grow: 1.6, life: 5, alpha: 0.4, color: [0.1, 0.1, 0.1], drag: 0.3, gravity: -0.6 }); }
    if (this.t > 220 && Math.hypot(p.x - this.X, p.z - this.end) > 180 || this.t > 500) { this.mode = 'none'; this.t = 60; for (const c of this.cars) c.rest = c.hit = false; }
  }
  _crash(c, g) {
    const app = this.app; c.hit = true; this.landed++; app.particles.dustBurst(c.x, g + 0.5, c.z, 0, 1, 0, 3); app.particles.glassBurst(c.x, g + 2, c.z, 0, 0.6, 0, 2); app.audio?.crash?.(c.x, g + 1, c.z, 2); app.audio?.collapse && this.landed === 1 && app.audio.explosion?.(c.x, g + 1, c.z, 1.2); app.fx.ring(c.x, g + 0.3, c.z, 18); app.cam.addShake(cl(1.2 - Math.hypot(app.player.pos.x - c.x, app.player.pos.z - c.z) / 160)); app.traffic.shock(c.x, g, c.z, 14, 1.3, 'event'); app.props.blast(c.x, g, c.z, 12, 1, {}); app.crowd.alarm(c.x, c.z, 90, 2);
    for (const ag of app.crowd.around(c.x, c.z, 7).slice()) { const dx = ag.x - c.x, dz = ag.z - c.z, d = Math.hypot(dx, dz) || 1; if (app.crowd.knock(ag, dx / d * 8, 4, dz / d * 8, { dead: d < 5, spin: 3 }) && d < 5) this.dead++; }
  }
}
