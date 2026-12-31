// How he goes on foot: one cycle of steps, shared by the walking, jogging, running and sprinting clips, mixed by how fast he moves. The length of a
// step and the time it takes come from his speed, so a clip is never played far from its own pace. A foot that is down stays where it is, on slopes,
// kerbs and stairs too, and standing he takes small steps when he turns.
import * as THREE from 'three/webgpu';

// clip, metres in one cycle (measured from the foot that is down), when the left foot is furthest forward (share of the cycle)
const CLIP = { walk: [1.58, 0.192], walk_fast: [1.6, 0.683], jog: [2.09, 0.742], run: [2.51, 0.258], sprint: [3.46, 0.717], run_super: [3.49, 0.925] };
// speed, seconds for one cycle, what is mixed
const PACE = [[0, 1.4, { walk: 1 }], [1.6, 1.06, { walk: 1 }], [2.2, 0.94, { walk: 0.35, walk_fast: 0.65 }], [3.1, 0.76, { jog: 1 }], [4.2, 0.72, { run: 0.75, sprint: 0.25 }], [5.4, 0.67, { run: 0.35, sprint: 0.65 }], [8, 0.58, { sprint: 1 }], [16, 0.5, { run_super: 1 }], [62, 0.38, { run_super: 1 }]];
const V = () => new THREE.Vector3(), H = V(), K = V(), A = V(), T = V(), D = V(), P = V(), F = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const wrap = a => a - Math.floor((a + Math.PI) / (2 * Math.PI)) * 2 * Math.PI, sm = u => u * u * (3 - 2 * u);

export class Gait {
  constructor(hero) {
    this.hero = hero; this.app = hero.app; this.k = 0; this.on = false; this.phi = 0; this.w = {}; this.ik = 0; this.drop = 0; this.lean = 0; this.bank = 0; this.speed = 0; this.used = false; this.names = Object.keys(CLIP).filter(n => hero.has(n));
    const foot = s => ({ s, m: s === 'l' ? 0 : 0.5, down: false, x: 0, z: 0, yaw: 0, ox: 0, oz: 0, oy: 0, off: 0, step: -1, fx: 0, fz: 0, fy: 0, th: hero.bones['thigh_' + s], ca: hero.bones['calf_' + s], fo: hero.bones['foot_' + s], to: hero.bones['toe_' + s], q: new THREE.Quaternion(), a: V(), t: V(), h: 0 }); this.feet = [foot('l'), foot('r')];
  }
  get ready() { return this.names.length > 3; }
  // this picture he walks or runs: s m/s, back -1 when he goes backwards
  go(dt, s, back) {
    const h = this.hero; this.used = true; if (!this.on) { this.on = true; if (h.current) { h.current.fadeOut(0.2); h.current = null; } if (this.k < 0.05) { /* start with the foot that is behind */ this.phi = this.feet[0].a.z > this.feet[1].a.z ? 0.12 : 0.62; for (const n of this.names) this.w[n] = 0; } }
    let i = 0; while (i < PACE.length - 2 && s > PACE[i + 1][0]) i++; const a = PACE[i], b = PACE[i + 1], u = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))), first = this.k < 0.05; let sum = 0, len = 0;
    for (const n of this.names) { const g = (a[2][n] || 0) * (1 - u) + (b[2][n] || 0) * u, c = this.w[n] || 0; this.w[n] = first ? g : c + (g - c) * (1 - Math.exp(-dt * 9)); sum += this.w[n]; } for (const n of this.names) { this.w[n] /= sum || 1; len += this.w[n] * CLIP[n][0]; }
    const T0 = a[1] + (b[1] - a[1]) * u; this.amp = Math.max(0.55, Math.min(1.22, s * T0 / len)); this.rate = Math.min(3, s / (len * this.amp)); this.phi = (this.phi + back * this.rate * dt + 1) % 1; this.speed = s; this.len = len;
  }
  // before the mixer runs: weights and times of the clips
  mix(dt) {
    if (!this.used) this.on = false; this.k = Math.max(0, Math.min(1, this.k + (this.on ? dt / 0.18 : -dt / 0.22))); const h = this.hero;
    for (const n of this.names) { const w = (this.w[n] || 0) * this.k, a = h.actions[n]; if (w < 0.004) { if (a && a.isRunning() && a._gait) { a.stop(); a._gait = false; } continue; } const c = h._action(n); if (!c._gait) { c.reset(); c.setLoop(THREE.LoopRepeat); c.play(); c._gait = true; } c.enabled = true; c.timeScale = 0; c.setEffectiveWeight(w); c.time = ((this.phi + CLIP[n][1]) % 1) * c.getClip().duration; }
    this.used = false;
  }
  // leaning into a start, a stop and a bend; told by the hero before he places himself
  attitude(dt, p) {
    const v = Math.hypot(p.vel.x, p.vel.z), fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), f = p.vel.x * fx + p.vel.z * fz, on = p.mode === 'ground' && !this.app.photo?.on; const acc = dt > 0 ? (f - (this.f0 ?? f)) / dt : 0, turn = dt > 0 ? wrap(p.yaw - (this.y0 ?? p.yaw)) / dt : 0; this.f0 = f; this.y0 = p.yaw;
    const wl = on ? Math.max(-0.1, Math.min(0.17, acc * 0.012 + Math.min(0.07, Math.max(0, v - 6) * 0.006))) : 0, wb = on ? Math.max(-0.2, Math.min(0.2, turn * Math.min(v, 14) * 0.011)) : 0; this.lean += (wl - this.lean) * (1 - Math.exp(-dt * 7)); this.bank += (wb - this.bank) * (1 - Math.exp(-dt * 7));
  }
  ground(x, y, z) { const S = this.app.solids, g = S.groundAt(x, z), h = S.raycast(x, y + 0.55, z, 0, -1, 0, 1.2, this._r || (this._r = {})); let o = g; if (h && h.y > o) o = h.y; return Math.abs(o - y) < 0.5 ? o : y; }
  // after the mixer: put the feet down. on: his feet carry him (standing, walking, running)
  plant(dt, p, on) {
    const h = this.hero, s = Math.hypot(p.vel.x, p.vel.z), want = on && s < 11 ? 1 : 0; this.ik += (want - this.ik) * (1 - Math.exp(-dt * (want ? 9 : 14))); if (this.ik < 0.01) { this.ik = 0; this.drop = 0; for (const f of this.feet) { f.down = false; f.step = -1; f.ox = f.oz = f.off = 0; } if (on) { h.root.updateMatrixWorld(true); this._where(); const lo = Math.min(this.feet[0].h, this.feet[1].h) - 0.012; if (lo < 0) { h.root.position.y -= lo; h.root.updateMatrixWorld(true); } } return; }
    const k = this.ik, stand = s < 0.3 && !this.on, y0 = p.view.y; h.root.position.y -= this.drop * k; h.root.updateMatrixWorld(true); this._where(); const yaw = p.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), amp = this.on || this.k > 0.4 ? 1 + ((this.amp || 1) - 1) * this.k : 1; let low = 0, busy = this.feet.some(f => f.step >= 0);
    for (const f of this.feet) {
      f.fo.getWorldQuaternion(f.q); A.setFromMatrixPosition(f.fo.matrixWorld); H.setFromMatrixPosition(f.th.matrixWorld);
      // a longer or shorter step than the clip's: the foot goes further out before and behind the hip
      const along = (A.x - H.x) * fx + (A.z - H.z) * fz, more = along * (amp - 1); A.x += fx * more; A.z += fz * more; const up = f.h; let tx, tz, ty = A.y + this.drop * k, dy = 0;
      if (stand) {
        if (!f.down) { f.down = true; f.x = A.x + f.ox; f.z = A.z + f.oz; f.yaw = yaw; f.step = -1; }
        const far = Math.hypot(A.x - f.x, A.z - f.z), tw = Math.abs(wrap(yaw - f.yaw)); if (f.step < 0 && !busy && (far > 0.13 || tw > 0.5)) { f.step = 0; f.fx = f.x; f.fz = f.z; f.fy = f.yaw; busy = true; }
        if (f.step >= 0) { f.step += dt / 0.27; const u = sm(Math.min(1, f.step)); f.x = f.fx + (A.x - f.fx) * u; f.z = f.fz + (A.z - f.fz) * u; f.yaw = f.fy + wrap(yaw - f.fy) * u; dy = Math.sin(Math.min(1, f.step) * Math.PI) * 0.065; if (f.step >= 1) f.step = -1; }
        tx = f.x; tz = f.z;
      } else {
        const low_ = up < 0.03 + Math.min(0.03, s * 0.004); f.step = -1; if (low_ && !f.down) { f.down = true; f.x = A.x + f.ox; f.z = A.z + f.oz; f.yaw = yaw + (f.oy || 0); } else if (!low_) f.down = false;
        if (f.down) { let ex = f.x - A.x, ez = f.z - A.z; const l = Math.hypot(ex, ez), m = 0.2; if (l > m) { ex *= m / l; ez *= m / l; f.x = A.x + ex; f.z = A.z + ez; } f.ox = ex; f.oz = ez; } else { const d = Math.exp(-dt * 13); f.ox *= d; f.oz *= d; f.yaw = yaw + wrap(f.yaw - yaw) * d; }
        tx = A.x + f.ox; tz = A.z + f.oz;
      }
      f.oy = Math.max(-0.75, Math.min(0.75, wrap(f.yaw - yaw)));
      const g = this.ground(tx, y0, tz) - y0; f.off += (g - f.off) * (1 - Math.exp(-dt * 22)); low = Math.min(low, f.off); f.t.set(tx, ty + f.off + dy, tz);
    }
    this.drop += (Math.min(0.42, -low) - this.drop) * (1 - Math.exp(-dt * 14));
    for (const f of this.feet) this._leg(f, k, fx, fz);
  }
  _where() { const r = this.hero.root.position.y; for (const f of this.feet) { f.a.setFromMatrixPosition(f.fo.matrixWorld); const o = this.hero.root; P.copy(f.a).sub(o.position).applyAxisAngle(UP, -o.rotation.y); f.a.z = P.z; f.h = T.setFromMatrixPosition(f.to.matrixWorld).y - r; } }
  _leg(f, k, fx, fz) {
    H.setFromMatrixPosition(f.th.matrixWorld); K.setFromMatrixPosition(f.ca.matrixWorld); A.setFromMatrixPosition(f.fo.matrixWorld); T.copy(A).lerp(f.t, k); const a = H.distanceTo(K), b = K.distanceTo(A); D.copy(T).sub(H); let d = D.length(); D.multiplyScalar(1 / d); d = Math.min(d, (a + b) * 0.996); T.copy(H).addScaledVector(D, d);
    P.copy(K).sub(H).addScaledVector(D, -P.dot(D)); P.x += fx * 0.03; P.z += fz * 0.03; P.addScaledVector(D, -P.dot(D)).normalize(); const u = (a * a - b * b + d * d) / (2 * d), v = Math.sqrt(Math.max(0, a * a - u * u)); K.copy(H).addScaledVector(D, u).addScaledVector(P, v);
    const h = this.hero; h._aimBone(f.th, f.ca, F.copy(K).sub(H).normalize(), 1); K.setFromMatrixPosition(f.ca.matrixWorld); h._aimBone(f.ca, f.fo, F.copy(T).sub(K).normalize(), 1);
    Q.setFromAxisAngle(UP, (f.oy || 0) * k).multiply(f.q); f.fo.quaternion.copy(f.fo.parent.getWorldQuaternion(Q2).invert().multiply(Q)); f.fo.updateMatrixWorld(true);
  }
}
