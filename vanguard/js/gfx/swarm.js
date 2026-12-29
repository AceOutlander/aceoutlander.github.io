// Her orchestra: some hundred and fifty small machines that fly as one. Each has a place in a figure and is drawn to it by
// a spring; the figures breathe with the beat of the theme. He can tear holes in it with his hands, his body or his eyes;
// the holes close again, slowly. Place and attitude live in two instance attributes each, now and one picture ago, so
// that the picture in motion stays sharp.
import * as THREE from 'three/webgpu';
import { attribute, positionLocal, positionPrevious, normalLocal, vec3, cos, sin, Fn, uniform, float, step as tstep, abs, floor } from 'three/tsl';
import { Kit, kitMaterial } from '../world/kit.js';
import { P as PART } from './particles.js';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), TAU = 6.28318, FOOT = 14;

export class Swarm {
  constructor(app, n = 150) {
    this.app = app; this.n = n; this.on = false; this.center = new THREE.Vector3(); this.form = 'halo'; this.beat = 0; this.t = 0; this.pulse = uniform(0); this.size = uniform(1); this.lost = 0; this.arg = {}; this.cv = new THREE.Vector3(); this.only = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.yaw = new Float32Array(n); this.dead = new Float32Array(n); this.tx = [0, 0, 0];
    const k = new Kit(), cu = [0.55, 0.22, 0.08], dk = [0.035, 0.037, 0.042]; k.paint(dk, 0, 0.4, 0.6); k.box(-0.13, -0.05, -0.2, 0.13, 0.06, 0.2); k.box(-0.07, 0.06, -0.12, 0.07, 0.11, 0.1); k.paint(cu, 0, 0.3, 0.9); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { k.beam([x * 0.1, 0.02, z * 0.14], [x * 0.34, 0.05, z * 0.34], 0.035); k.lathe(x * 0.34, z * 0.34, [[0.2, 0.03], [0.215, 0.05], [0.2, 0.07]], 10); } k.paint([0.02, 0.02, 0.02], 0, 0.8); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(x * 0.34 - 0.19, 0.05, z * 0.34 - 0.02, x * 0.34 + 0.19, 0.058, z * 0.34 + 0.02);
    k.paint([1, 0.36, 0.08], 6); k.box(-0.05, -0.02, 0.2, 0.05, 0.03, 0.215); k.box(-0.09, -0.058, -0.03, 0.09, -0.05, 0.03);
    const src = k.mesh(null, 'x').geometry, g = this.geo = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); const A = (name, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; }; this.a0 = A('iP', 4); this.a1 = A('iQ', 4); this.b0 = A('iT', 4); g.instanceCount = 0;
    const m = this.mat = kitMaterial(app.env, false, true), at = attribute('iP', 'vec4'), was = attribute('iQ', 'vec4'), tl = attribute('iT', 'vec4');
    const place = (l, q, s) => { const c = cos(q.w), n0 = sin(q.w), r = vec3(l.x.mul(c).add(l.z.mul(n0)), l.y.add(l.x.mul(tl.x)).add(l.z.mul(tl.y)), l.z.mul(c).sub(l.x.mul(n0))); return s ? r.mul(this.size) : r; };
    m.positionNode = Fn((_, b) => { const l = positionLocal.toVar(); if (b.needsPreviousData && b.needsPreviousData()) positionPrevious.assign(place(l, was, true).add(was.xyz)); normalLocal.assign(place(normalLocal, at, false)); return place(l, at, true).add(at.xyz); })();
    const kd = attribute('kd', 'vec3'), lamp = tstep(abs(floor(kd.x.add(0.5)).sub(6)), 0.5); m.emissiveNode = attribute('kc', 'vec3').mul(lamp).mul(float(2.5).add(this.pulse.mul(14)));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.name = 'swarm'; this.mesh.visible = false; app.gfx.scene.add(this.mesh);
  }
  // out of the streets and off the roofs towards her
  show(at, spread = 90) { this.away = 0; if (this.on) return; this.on = true; this.lost = 0; this.center.copy(at); for (let i = 0; i < this.n; i++) { const a = Math.random() * TAU, r = spread * (0.4 + Math.random()); this.p[i * 3] = at.x + Math.sin(a) * r; this.p[i * 3 + 1] = Math.max(2, at.y + (Math.random() - 0.3) * 50); this.p[i * 3 + 2] = at.z + Math.cos(a) * r; this.v[i * 3] = this.v[i * 3 + 1] = this.v[i * 3 + 2] = 0; this.dead[i] = 0; this.yaw[i] = a; } this._write(true); this.mesh.visible = true; this.geo.instanceCount = this.n; }
  hide() { this.away = this.away || 5; }
  gone() { this.on = false; this.only = 0; this.away = 0; this.mesh.visible = false; this.geo.instanceCount = 0; }
  get left() { let k = 0; for (let i = FOOT; i < this.n; i++) if (this.dead[i] <= 0) k++; return k / (this.n - FOOT); }

  // where number i belongs. The first few carry her
  _place(i, o) {
    const b = this.beat, c = this.center, a = this.arg, T = this.tx; if (i < FOOT && a.foot) { const f = a.foot, r = i < 5 ? 0.42 : 0.98, w = i / (i < 5 ? 5 : 9) * TAU + this.t * 0.25; T[0] = f.x + Math.sin(w) * r; T[1] = f.y - 0.13; T[2] = f.z + Math.cos(w) * r; return 26; }
    const n = this.n - FOOT, j = i - FOOT, u = j / n, hit = Math.pow(1 - b % 1, 3), g = j * 2.39996;
    switch (a.form || this.form) {
      case 'stave': { const line = j % 5, s = ((j / 5 | 0) / (n / 5) - 0.5) * (a.w || 44), w = Math.sin(s * 0.16 + b * 0.785 + line * 0.12) * 2.2, yw = a.yaw || 0; T[0] = c.x + Math.cos(yw) * s; T[1] = c.y + (line - 2) * 1.5 + w + (((j * 7) % 23 === (Math.floor(b * 2) % 23)) ? 1.3 : 0); T[2] = c.z - Math.sin(yw) * s; return 9; }
      case 'shield': { const h = a.to || c, dx = h.x - c.x, dy = h.y - c.y, dz = h.z - c.z, l = Math.hypot(dx, dy, dz) || 1, r = Math.sqrt(u) * (a.r || 6), w = g + b * 0.2, ux = -dz / l, uz = dx / l, q = Math.hypot(ux, uz) || 1, sx = ux / q, sz = uz / q, vx = -dy * sz / l, vy = (dx * sz * -1 + dz * sx) / -l, vz = dy * sx / l, e = Math.min(a.d || 6, l * 0.5) + hit * 0.5; T[0] = c.x + dx / l * e + sx * Math.cos(w) * r + vx * Math.sin(w) * r; T[1] = c.y + dy / l * e + Math.abs(vy || 1) * Math.sin(w) * r; T[2] = c.z + dz / l * e + sz * Math.cos(w) * r + vz * Math.sin(w) * r; return 20; }
      case 'cage': { const h = a.to || c, y = 1 - 2 * (j + 0.5) / n, r = Math.sqrt(1 - y * y), R = (a.r || 9) - hit * 1.6, w = g + b * 0.35; T[0] = h.x + Math.cos(w) * r * R; T[1] = h.y + 1 + y * R; T[2] = h.z + Math.sin(w) * r * R; return 14; }
      case 'lance': { const h = a.to || c, f = (u + b * 0.5) % 1, w = g + b * 3, r = 0.5 + 2.6 * Math.sin(f * 3.14) * (0.4 + 0.6 * hit); T[0] = c.x + (h.x - c.x) * f * 1.15 + Math.cos(w) * r; T[1] = c.y + (h.y + 1 - c.y) * f * 1.15 + Math.sin(w) * r; T[2] = c.z + (h.z - c.z) * f * 1.15 + Math.sin(w * 1.3) * r; return 16; }
      case 'ring': { const w = u * TAU + b * 0.13, R = (a.r || 16) * (1 + 0.05 * hit); T[0] = c.x + Math.cos(w) * R; T[1] = c.y + Math.sin(w * 3 + b * 0.785) * 1.6 + (j % 3) * 0.9; T[2] = c.z + Math.sin(w) * R; return 9; }
      default: { const ring = j % 4, w = (j >> 2) / (n / 4) * TAU * (ring % 2 ? 1 : -1) + b * (0.2 + ring * 0.07) * (ring % 2 ? -1 : 1), R = 4.2 + ring * 1.5 + hit * 0.7, tilt = 0.35 + ring * 0.22; T[0] = c.x + Math.cos(w) * R; T[1] = c.y + 1.2 + Math.sin(w + ring) * R * tilt; T[2] = c.z + Math.sin(w) * R; return 12; }
    } void o;
  }
  step(dt) {
    if (!this.on) return; const app = this.app, S0 = app.solids, h = app.player.pos, hv = app.player.vel, fast = app.player.speed > 34, P = app.particles; this.t += dt; this.pulse.value = Math.pow(1 - this.beat % 1, 4); if (this.away > 0 && (this.away -= dt) <= 0) return this.gone(); let torn = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3, p = this.p, v = this.v; if (this.only && i >= this.only) { p[o + 1] = -60; continue; } if (this.dead[i] > 0) { this.dead[i] -= dt; if (this.dead[i] > 9) { v[o + 1] -= 14 * dt; p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; this.yaw[i] += dt * 14; if (p[o + 1] < S0.groundAt(p[o], p[o + 2])) { this.dead[i] = 9; p[o + 1] = -60; } } else if (this.dead[i] > 0) p[o + 1] = -60; else { const a = Math.random() * TAU; p[o] = this.center.x + Math.sin(a) * 60; p[o + 1] = this.center.y + 25; p[o + 2] = this.center.z + Math.cos(a) * 60; v[o] = v[o + 1] = v[o + 2] = 0; } continue; }
      let K = this._place(i); const T = this.tx; if (this.away > 0) { T[1] += 160; K = 3; } const cv = this.cv, ax = (T[0] - p[o]) * K - (v[o] - cv.x) * 2 * Math.sqrt(K) * 0.8, ay = (T[1] - p[o + 1]) * K - (v[o + 1] - cv.y) * 2 * Math.sqrt(K) * 0.8, az = (T[2] - p[o + 2]) * K - (v[o + 2] - cv.z) * 2 * Math.sqrt(K) * 0.8, al = Math.hypot(ax, ay, az), lim = 260, q = al > lim ? lim / al : 1;
      v[o] += ax * q * dt; v[o + 1] += ay * q * dt; v[o + 2] += az * q * dt; const s = Math.hypot(v[o], v[o + 1], v[o + 2]); if (s > 95) { const e = 95 / s; v[o] *= e; v[o + 1] *= e; v[o + 2] *= e; } p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; const g = S0.groundAt(p[o], p[o + 2]) + 0.4; if (p[o + 1] < g) { p[o + 1] = g; v[o + 1] = Math.abs(v[o + 1]) * 0.3; }
      if (Math.abs(v[o]) + Math.abs(v[o + 2]) > 3) { const w = Math.atan2(v[o], v[o + 2]), d = w - this.yaw[i]; this.yaw[i] += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); }
      if (fast) { const x = p[o] - h.x, y = p[o + 1] - h.y - 1, z = p[o + 2] - h.z; if (x * x + y * y + z * z < 3.4) { this._kill(i, hv.x * 0.4, hv.y * 0.3 + 2, hv.z * 0.4); torn++; } }
    }
    if (torn) { app.audio?.play?.('hit_metal', h.x, h.y, h.z, { gain: 0.5, ref: 12, rate: 1.3 }); app.cam.addShake(0.12); } void P; void cl;
  }
  _kill(i, x, y, z) { if (this.dead[i] > 0) return; const o = i * 3, p = this.p; this.dead[i] = 12 + Math.random() * 6; this.lost++; this.v[o] = x; this.v[o + 1] = y; this.v[o + 2] = z; this.app.particles.sparks(p[o], p[o + 1], p[o + 2], 0, 0.6, 0, 7, [1, 0.6, 0.25]); this.app.particles.spawn(PART.SMOKE, p[o], p[o + 1], p[o + 2], { vx: x * 0.2, vy: 1, vz: z * 0.2, size: 0.4, grow: 1.4, life: 1.1, alpha: 0.5, color: [0.1, 0.09, 0.09], drag: 1, gravity: -0.4 }); }
  // everything within r of a point; how many it took
  burst(x, y, z, r, v = 12) { if (!this.on) return 0; let k = 0; for (let i = 0; i < this.n; i++) { if (this.dead[i] > 0) continue; const o = i * 3, dx = this.p[o] - x, dy = this.p[o + 1] - y, dz = this.p[o + 2] - z, d = Math.hypot(dx, dy, dz); if (d < r) { this._kill(i, dx / (d || 1) * v, dy / (d || 1) * v + 3, dz / (d || 1) * v); k++; } } return k; }
  // heat vision through it
  ray(ox, oy, oz, dx, dy, dz, max) { if (!this.on) return 0; let k = 0; for (let i = 0; i < this.n && k < 2; i++) { if (this.dead[i] > 0) continue; const o = i * 3, x = this.p[o] - ox, y = this.p[o + 1] - oy, z = this.p[o + 2] - oz, t = x * dx + y * dy + z * dz; if (t < 0 || t > max) continue; if (Math.hypot(x - dx * t, y - dy * t, z - dz * t) < 0.4 + t * 0.006) { this._kill(i, dx * 5, 1, dz * 5); k++; } } return k; }
  _write(jump) { const a = this.a0.array, b = this.a1.array, t = this.b0.array; for (let i = 0; i < this.n; i++) { const o = i * 3, q = i * 4; b[q] = a[q]; b[q + 1] = a[q + 1]; b[q + 2] = a[q + 2]; b[q + 3] = a[q + 3]; a[q] = this.p[o]; a[q + 1] = this.p[o + 1]; a[q + 2] = this.p[o + 2]; a[q + 3] = this.yaw[i]; if (jump || Math.abs(a[q + 1] - b[q + 1]) > 30) { b[q] = a[q]; b[q + 1] = a[q + 1]; b[q + 2] = a[q + 2]; b[q + 3] = a[q + 3]; } const c = Math.cos(this.yaw[i]), s = Math.sin(this.yaw[i]), f = this.v[o] * s + this.v[o + 2] * c, r = this.v[o] * c - this.v[o + 2] * s; t[q] = cl(-r * 0.022, -0.5, 0.5); t[q + 1] = cl(-f * 0.022, -0.5, 0.5); } this.a0.needsUpdate = this.a1.needsUpdate = this.b0.needsUpdate = true; }
  frame() { if (this.on) this._write(false); }
  // a stand-in for the loader, so that its shader is ready before she comes
  warm() { this.mesh.visible = true; this.geo.instanceCount = 1; return () => { if (!this.on) { this.mesh.visible = false; this.geo.instanceCount = 0; } }; }
}
