// The airliner down on the water: it floats, the slides at its doors are life rafts, people in life vests slide down into
// them, the rafts drift clear, and harbour rescue boats come out from the city and take everybody home.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WATER_Y } from '../world/land.js';
import { P as PART } from '../gfx/particles.js';
import { PSTATE as S } from './crowd.js';

const R = Math.random, V = new THREE.Vector3(), V2 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M4 = new THREE.Matrix4(), SEATS = 7, VESTS = 48, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const col = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const box = (w, h, d, x, y, z, c, ry = 0) => col(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c), tube = (pts, r, c, closed = false, seg = 48, rad = 9) => col(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.35), seg, r, rad, closed), c), cyl = (r0, r1, h, x, y, z, c, n = 14) => col(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c);
const oval = (hw, hl, y, k = 0.75) => { const p = []; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, c = Math.cos(a), s = Math.sin(a); p.push([Math.sign(c) * Math.abs(c) ** k * hw, y, Math.sign(s) * Math.abs(s) ** (k * 0.8) * hl]); } return p; };

function raftGeo() {          /* 6.4 x 2.7 m, two tubes on top of each other, a floor, lifelines, an arch at each end */
  const L = [tube(oval(1.15, 2.95, 0.12), 0.21, '#d9a21b', true, 96), tube(oval(1.15, 2.95, 0.45), 0.19, '#e2b02a', true, 96), tube(oval(1.37, 3.17, 0.3), 0.017, '#f1f1ea', true, 96, 5), box(2.0, 0.06, 5.0, 0, 0.1, 0, '#3f4447'), box(1.5, 0.06, 5.7, 0, 0.1, 0, '#3f4447')];
  for (const z of [-1.4, 0, 1.4]) L.push(tube([[-1.1, 0.24, z], [0, 0.26, z], [1.1, 0.24, z]], 0.13, '#c98f16', false, 10)); for (const z of [-2.7, 2.7]) L.push(tube([[-1.05, 0.5, z], [-0.75, 1.2, z], [0, 1.42, z], [0.75, 1.2, z], [1.05, 0.5, z]], 0.055, '#d9a21b', false, 22, 7)); for (const s of [-1, 1]) for (const z of [-1.9, 0, 1.9]) L.push(box(0.03, 0.14, 0.5, s * 1.35, 0.4, z, '#e9e7dc'));
  return mergeGeometries(L, false);
}
function boatGeo() {          /* a harbour rescue launch, 10.5 m: a planing hull lofted from sections, wheelhouse, rails, seats on the after deck */
  const st = [], N = 14, H = 7; for (let i = 0; i <= N; i++) { const t = i / N, z = -5.2 + t * 10.6, w = 1.62 * (1 - Math.max(0, (t - 0.55) / 0.45) ** 2.3), sheer = 0.95 + 0.6 * t * t, keel = -0.55 + 0.95 * Math.max(0, (t - 0.72) / 0.28) ** 2, chine = 0.05 + 0.5 * Math.max(0, (t - 0.6) / 0.4) ** 1.5; st.push([[0, keel], [w * 0.5, keel + (chine - keel) * 0.55], [w * 0.88, chine], [w * 0.97, chine + (sheer - chine) * 0.4], [w * 1.02, chine + (sheer - chine) * 0.75], [w * 1.06, sheer], [w * 0.96, sheer]].map(([x, y]) => [x, y, z])); }
  const pos = [], cl = [], c1 = new THREE.Color('#c8441a'), c2 = new THREE.Color('#e8e6df'), c3 = new THREE.Color('#23272b'), tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) cl.push(k.r, k.g, k.b); }, mir = p => [-p[0], p[1], p[2]];
  for (let i = 0; i < N; i++) for (let j = 0; j < H - 1; j++) { const a = st[i][j], b = st[i + 1][j], c = st[i + 1][j + 1], d = st[i][j + 1], k = j < 2 ? c3 : j === 3 ? c2 : c1; tri(a, b, c, k); tri(a, c, d, k); tri(mir(a), mir(c), mir(b), k); tri(mir(a), mir(d), mir(c), k); }
  for (let j = 0; j < H - 1; j++) { const a = st[0][j], b = st[0][j + 1]; tri(a, b, mir(b), c1); tri(a, mir(b), mir(a), c1); }
  for (let i = 0; i < N; i++) { const a = st[i], b = st[i + 1], y0 = 0.62 + 0.5 * (i / N) ** 2, y1 = 0.62 + 0.5 * ((i + 1) / N) ** 2, k = new THREE.Color('#8d9396'); const A = [a[6][0], y0, a[6][2]], B = [b[6][0], y1, b[6][2]]; tri(A, mir(B), B, k); tri(A, mir(A), mir(B), k); }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); h.computeVertexNormals();
  const L = [h, tube([[-1.72, 0.98, -5.1], [-1.74, 1.08, -1], [-1.55, 1.28, 2.6], [-0.7, 1.5, 4.8], [0, 1.56, 5.35], [0.7, 1.5, 4.8], [1.55, 1.28, 2.6], [1.74, 1.08, -1], [1.72, 0.98, -5.1]], 0.11, '#1d2023', false, 60, 7)];
  L.push(box(2.1, 0.75, 2.6, 0, 1.15, 1.0, '#ecebe6'), box(1.98, 0.62, 2.35, 0, 1.83, 0.95, '#10181d'), box(2.2, 0.12, 2.8, 0, 2.2, 0.9, '#ecebe6')); for (const s of [-1, 1]) for (const z of [-0.22, 0.95, 2.12]) L.push(box(0.09, 0.64, 0.09, s * 0.98, 1.83, z, '#ecebe6'));
  L.push(cyl(0.035, 0.045, 1.5, 0, 2.95, 0.3, '#d8d8d2'), box(1.0, 0.07, 0.22, 0, 2.85, 0.3, '#d8d8d2'), cyl(0.12, 0.12, 0.16, 0.42, 2.96, 0.3, '#2a63c9'), cyl(0.12, 0.12, 0.16, -0.42, 2.96, 0.3, '#2a63c9'), cyl(0.22, 0.22, 0.12, 0, 3.72, 0.3, '#ecebe6')); for (const s of [-1, 1]) { L.push(box(0.42, 0.34, 3.4, s * 1.2, 0.82, -2.7, '#d8d4c8')); L.push(tube([[s * 1.62, 1.0, -4.9], [s * 1.62, 1.62, -4.7], [s * 1.62, 1.66, -0.6], [s * 1.5, 1.15, -0.4]], 0.026, '#c9ccce', false, 30, 6)); } L.push(box(0.5, 1.0, 0.55, -0.45, 0.75, -5.45, '#22262a'), box(0.5, 1.0, 0.55, 0.45, 0.75, -5.45, '#22262a'));
  for (const g of L) { if (g.attributes.uv) g.deleteAttribute('uv'); } return mergeGeometries(L, false);
}
function vestGeo() { const L = []; for (const s of [-1, 1]) L.push(col(new THREE.CapsuleGeometry(0.075, 0.24, 4, 9).scale(1, 1, 0.75).translate(s * 0.088, -0.02, 0.135), '#e2b417')); L.push(tube([[-0.09, 0.14, 0.13], [-0.12, 0.25, 0.03], [-0.07, 0.28, -0.09], [0.07, 0.28, -0.09], [0.12, 0.25, 0.03], [0.09, 0.14, 0.13]], 0.055, '#e2b417', false, 26, 8), box(0.36, 0.035, 0.012, 0, -0.1, 0.195, '#20242a'), box(0.05, 0.05, 0.02, 0, -0.1, 0.205, '#c8ccd0'), box(0.045, 0.02, 0.03, 0.1, 0.1, 0.2, '#c22a1c')); return mergeGeometries(L, false); }

export class Rafts {
  constructor(app) {
    this.app = app; this.runs = []; const mat = this.mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.02 }); const add = m => { m.castShadow = m.receiveShadow = true; m.visible = false; app.gfx.scene.add(m); return m; };
    this.made = false; this._make = () => { this.made = true; const g = raftGeo(), b = boatGeo(); this.rafts = [0, 1, 2, 3].map(() => add(new THREE.Mesh(g, mat))); this.boats = [0, 1, 2, 3].map(() => add(new THREE.Mesh(b, mat))); this.vests = new THREE.InstancedMesh(vestGeo(), mat, VESTS); this.vests.frustumCulled = false; this.vests.castShadow = true; this.vests.count = 0; app.gfx.scene.add(this.vests); };
  }
  start(e) {
    if (!this.made) this._make(); const app = this.app, p = e.p, A = app.airliners, W = WATER_Y; if (this.run) this.stop();
    const run = this.run = { e, t: 0, sent: 0, next: 2.2, people: [], rafts: A.slides.map((q, i) => {
      const from = A._at(p, q.side * 1.95, -0.55, q.z, new THREE.Vector3()).clone(), foot = A._at(p, q.side * 4.4, 0, q.z, new THREE.Vector3()).clone(), c = A._at(p, q.side * 5.9, 0, q.z, new THREE.Vector3()).clone(); foot.y = W + 0.35; c.y = W; const ox = Math.sin(p.yaw + Math.PI / 2) * q.side, oz = Math.cos(p.yaw + Math.PI / 2) * q.side; void ox; const a = Math.atan2(c.x - from.x, c.z - from.z);
      return { i, q, from, foot, x: c.x, z: c.z, yaw: p.yaw, hx: Math.sin(a), hz: Math.cos(a), along: q.z > 0 ? 1 : -1, n: 0, off: 0, ph: R() * 6, state: 'dock', m: this.rafts[i], boat: null }; }) };
    app.hud?.toast('Harbor Rescue', 'We see them. Every launch we have is on its way out.', 'radio'); return run;
  }
  stop() { const r = this.run; if (!r) return; for (const m of [...this.rafts, ...this.boats]) m.visible = false; this.vests.count = 0; for (const s of r.e.p ? this.app.airliners.slides : []) s.m.visible = false; for (const g of r.people) if (this.app.crowd.byPerson.get(g.id) === g) this.app.crowd.remove(g); this.run = null; }
  _seat(o, i, kind) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), x = kind === 'raft' ? s * 0.62 : s * 1.08, z = kind === 'raft' ? -2.05 + k * 1.3 : -4.2 + k * 0.95, c = Math.cos(o.yaw), n = Math.sin(o.yaw); return { x: o.x + x * c + z * n, z: o.z - x * n + z * c, yaw: o.yaw - s * Math.PI / 2 }; }
  _bob(o, t) { return Math.sin(t * 1.3 + o.ph) * 0.07 + Math.sin(t * 0.71 + o.ph * 2) * 0.05; }

  step(dt) {
    const r = this.run; if (!r) return; const app = this.app, P = app.people, C = app.crowd, W = WATER_Y; r.t += dt; const T = r.t, e = r.e; if (app.airliners.ev !== e && e.state === 'over') { if (Math.hypot(app.player.pos.x - e.p.x, app.player.pos.z - e.p.z) > 420 || T > 260) return this.stop(); }
    // the slides fill, one end at the door, the other on the raft
    for (const f of r.rafts) {
      const k = sm(0.3 + f.i * 0.12, 1.4 + f.i * 0.12, T); f.m.visible = k > 0; if (f.state === 'dock') { f.q.m.visible = k > 0; f.q.m.position.copy(f.from); f.q.m.lookAt(f.foot); f.q.m.scale.set(0.5 + 0.5 * k, 0.4 + 0.6 * k, Math.max(0.05, f.from.distanceTo(f.foot) * k)); if ((f.n >= SEATS || r.sent >= 28) && T > 5 && !r.people.some(g => g.go?.f === f)) { f.state = 'adrift'; f.t = 0; f.q.m.visible = false; } }
      else if (f.state === 'adrift') { f.t += dt; const v = 1.5 * Math.exp(-f.t / 9) * dt; f.x += (f.hx * 0.9 + Math.sin(e.p.yaw) * 0.35 * f.along) * v; f.z += (f.hz * 0.9 + Math.cos(e.p.yaw) * 0.35 * f.along) * v; f.yaw += 0.05 * f.along * v; }
      f.y = W - 0.04 + this._bob(f, T); f.m.position.set(f.x, f.y, f.z); f.m.rotation.set(Math.sin(T * 0.9 + f.ph) * 0.02, f.yaw, Math.sin(T * 1.1 + f.ph) * 0.03, 'YXZ'); f.m.scale.setScalar(Math.max(0.05, k));
    }
    // people: out of the door, down, and a seat in the raft
    if (r.sent < 28 && (r.next -= dt) < 0) {
      r.next = 0.32 + R() * 0.25; const f = r.rafts[r.sent % 4]; if (f.state === 'dock' && f.n < SEATS) { const g = C._add(null, f.from.x, f.from.z, 0, S.SCRIPT, { act: 'crouch_idle' }); r.sent++; if (g) { g.aboard = true; g.raft = true; g.seat = f.n++; g.in = f; g.go = { f, t: 0 }; g.x = f.from.x; g.y = f.from.y; g.z = f.from.z; g.yaw = Math.atan2(f.hx, f.hz); P.play(g.id, 'sit', 0, { time: 'random' }); P.place(g.id, g.x, g.y, g.z, g.yaw); r.people.push(g); e.out.push(g); } } else r.sent++;
    }
    for (const g of r.people) {
      if (g.state !== S.SCRIPT) continue; const o = g.in, kind = o.deck ? 'boat' : 'raft', s = this._seat(o, g.seat, kind), y = kind === 'raft' ? o.y - 0.22 : o.y + 0.52;
      if (g.go) { const q = g.go; q.t += dt; if (q.f) { const k = Math.min(1, q.t / 0.95) ** 1.3; if (k < 1) { g.x = q.f.from.x + (q.f.foot.x - q.f.from.x) * k; g.z = q.f.from.z + (q.f.foot.z - q.f.from.z) * k; g.y = q.f.from.y + (q.f.foot.y - q.f.from.y) * k - 0.3; continue; } if (!q.a) { q.a = [g.x, g.y, g.z]; q.t0 = q.t; } } else if (!q.a) { q.a = [g.x, g.y, g.z]; q.t0 = q.t; P.play(g.id, 'walk', 0.15, {}); }
        const k = Math.min(1, (q.t - q.t0) / (q.f ? 0.7 : 1.1)), u = sm(0, 1, k); g.x = q.a[0] + (s.x - q.a[0]) * u; g.z = q.a[2] + (s.z - q.a[2]) * u; g.y = q.a[1] + (y - q.a[1]) * u + Math.sin(u * Math.PI) * 0.28; if (k >= 1) { g.go = null; P.play(g.id, R() < 0.3 ? 'cheer_a' : 'sit', 0.3, { time: 'random' }); g.cheer = P.current?.(g.id) === 'cheer_a' ? 2.5 : 0; } continue; }
      if (g.cheer > 0 && (g.cheer -= dt) <= 0) P.play(g.id, 'sit', 0.4, { time: 'random' }); g.x = s.x; g.z = s.z; g.y = y + (g.cheer > 0 ? 0.32 : 0); g.yaw = s.yaw;
    }
    this._boats(r, dt, T);
    if (e.col) return;
  }
  // from the city side, a wake behind them, alongside a raft, everybody over, and away
  _boats(r, dt, T) {
    const app = this.app, P = app.people, W = WATER_Y, e = r.e; if (T > 7 && !r.boats) { const sx = app.city.shoreX - 30; r.boats = r.rafts.map((f, i) => { const z = Math.max(app.city.bounds.z0, Math.min(app.city.bounds.z1, e.p.z + (i - 1.5) * 46)), far = Math.min(1, 330 / Math.max(1, Math.hypot(sx - f.x, z - f.z))), x = f.x + (sx - f.x) * far; return { i, f, x, z: f.z + (z - f.z) * far, hx: x, hz: z, yaw: Math.atan2(f.x - x, f.z - z), v: 0, ph: R() * 6, state: 'come', t: 0, n: 0, deck: true, y: W, m: this.boats[i] }; }); }
    for (const b of r.boats || []) {
      b.t += dt; const f = b.f, go = (tx, tz, top, stop) => { const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), want = Math.min(top, stop ? Math.sqrt(Math.max(0, d - 0.4) * 5) : top); b.v += (want - b.v) * Math.min(1, dt * 0.9); let a = Math.atan2(dx, dz) - b.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (d > 3) b.yaw += Math.max(-0.8, Math.min(0.8, a * 1.6)) * dt; const s = Math.min(1, d / 6); b.x += (Math.sin(b.yaw) * s + dx / (d || 1) * (1 - s)) * b.v * dt; b.z += (Math.cos(b.yaw) * s + dz / (d || 1) * (1 - s)) * b.v * dt; b.turn = a; return d; };
      if (b.state === 'come') { const c = Math.cos(f.yaw), n = Math.sin(f.yaw), s = (b.x - f.x) * c - (b.z - f.z) * n > 0 ? 1 : -1; b.side ??= f.hx * c - f.hz * n > 0 ? 1 : -1; void s; const tx = f.x + c * b.side * 3.3, tz = f.z - n * b.side * 3.3, d = go(tx, tz, f.state === 'dock' ? 9 : 17, true); if (d < 1.6 && f.state === 'adrift') { b.state = 'load'; b.t = 0; b.next = 0.8; b.v = 0; } if (d < 14) { let a = f.yaw - b.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > Math.PI / 2) a -= Math.sign(a) * Math.PI; b.yaw += a * Math.min(1, dt * 0.8); } }
      else if (b.state === 'load') { b.v = 0; if ((b.next -= dt) < 0) { b.next = 0.75; const g = r.people.find(g => g.in === f && !g.go && g.state === S.SCRIPT); if (g) { g.in = b; g.seat = b.n++; g.go = { t: 0 }; } else if (b.t > 3 && !r.people.some(g => g.in === b && g.go)) { b.state = 'home'; b.t = 0; if (!r.said) { r.said = true; app.hud?.toast('Harbor Rescue', 'We have them. Everybody is out of the water. Thank you, Vanguard.', 'radio'); } } } }
      else if (b.state === 'home') { go(b.hx, b.hz + (b.i - 1.5) * 20, 15, false); if (b.t > 34 || Math.hypot(b.x - b.hx, b.z - b.hz) < 14) { b.state = 'gone'; for (const g of r.people) if (g.in === b && this.app.crowd.byPerson.get(g.id) === g) { this.app.crowd.remove(g); g.state = -1; } r.people = r.people.filter(g => g.state !== -1); r.e.out = r.e.out.filter(g => g.state !== -1); } }
      const k = Math.min(1, b.v / 14); b.y = W - 0.12 + this._bob(b, T) + 0.14 * k; b.m.visible = b.state !== 'gone'; b.m.position.set(b.x, b.y, b.z); b.m.rotation.set(-0.085 * k + Math.sin(T * 1.2 + b.ph) * 0.015, b.yaw, Math.max(-0.14, Math.min(0.14, (b.turn || 0) * 0.12 * k)) + Math.sin(T + b.ph) * 0.02, 'YXZ');
      if (b.v > 2.5 && b.state !== 'gone' && (b.w = (b.w || 0) - dt) < 0) { b.w = 0.05; const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); for (const s of [-1, 1]) app.particles.spawn(PART.DUST, b.x + fx * 2.2 + fz * s * 1.6, 0.05, b.z + fz * 2.2 - fx * s * 1.6, { size: 0.35, grow: 1.4 * k + 0.3, life: 0.9, alpha: 0.4 * k, vx: fz * s * 4 * k, vy: 1.6 * k, vz: -fx * s * 4 * k, drag: 1, gravity: 5, color: [0.88, 0.92, 0.94] }); app.particles.spawn(PART.DUST, b.x - fx * 5.6, 0.05, b.z - fz * 5.6, { size: 0.8, grow: 1.6, life: 1.6, alpha: 0.42 * k, vy: 0.5, drag: 1.6, gravity: 1, color: [0.88, 0.92, 0.94] }); }
    }
  }
  // the vests, on the bodies as they are drawn
  frame() {
    const r = this.run; if (!r) return; const P = this.app.people, I = this.vests; let n = 0; for (const g of r.people) { if (n >= VESTS || g.state === -1) continue; P.jointPos(g.id, 'pelvis', V); P.jointPos(g.id, 'neck', V2); Y.copy(V2).sub(V); const L = Y.length(); if (L < 0.1 || L > 1) continue; Y.divideScalar(L); Z.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); M4.makeBasis(X, Y, Z); V.addScaledVector(Y, L - 0.27); M4.setPosition(V); I.setMatrixAt(n++, M4); } I.count = n; if (n) I.instanceMatrix.needsUpdate = true;
  }
}
