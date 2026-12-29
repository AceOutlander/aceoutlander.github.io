// His cape: a small sheet of cloth pinned at the shoulders, moved by gravity, by his own speed and by the body it hangs
// against. One sheet with a different cut for each suit: over one shoulder (SOVEREIGN), full (SAINT, MONARCH), split in
// two tails (THUNDERHEAD), or none (BARE STEEL).
import * as THREE from 'three/webgpu';
import { uniform, uv, sin, mix, float, vec3, time, smoothstep, faceDirection, step as tstep } from 'three/tsl';

const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), U = V(), R = V(), F = V(), T = V();
const COLS = 7, ROWS = 13;
// from/to: where the top edge is pinned, as a fraction between the left shoulder (0) and the right shoulder (1); hem: width at the bottom (m)
export const CUTS = {
  shoulder: { from: 0.3, to: 1.1, hem: 0.6, len: 1.32, color: 0x24402e, lining: 0xc4ae7e, collar: 0x1c3024, trim: 0xb08a48 },          /* green outside, tan inside, as in the back view of the concept */
  full: { from: -0.06, to: 1.06, hem: 1.05, len: 1.38, color: 0xe9e2cf, lining: 0xd8cfb4, trim: 0xc9a04c },
  burn: { from: -0.06, to: 1.06, hem: 1.0, len: 1.36, color: 0x141214, lining: 0x3a1410, collar: 0x141214 },
  split: { from: -0.04, to: 1.04, hem: 0.95, len: 1.3, color: 0x1b1d21, lining: 0x2a2d33, split: true, trim: 0xff7412 }
};

export class Cape {
  constructor(app) {
    this.app = app; this.cut = null; this.kind = ''; this.n = COLS * ROWS; this.p = new Float32Array(this.n * 3); this.q = new Float32Array(this.n * 3); this.sign = 0; this.last = V(); this.fresh = true;
    const g = this.geo = new THREE.BufferGeometry(), idx = [], uvs = new Float32Array(this.n * 2);
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { uvs[(j * COLS + i) * 2] = i / (COLS - 1); uvs[(j * COLS + i) * 2 + 1] = 1 - j / (ROWS - 1); }
    for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < COLS - 1; i++) { const a = j * COLS + i, b = a + 1, c = a + COLS, d = c + 1; idx.push(a, c, b, b, c, d); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx);
    this.cOut = uniform(new THREE.Color(0xffffff)); this.cIn = uniform(new THREE.Color(0x888888));
    this.mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
    const weave = float(0.93).add(sin(uv().x.mul(520)).mul(sin(uv().y.mul(980))).mul(0.07)), hemShade = mix(float(0.86), float(1), tstep(0.012, uv().y)), edge = mix(float(0.86), float(1), tstep(0.02, uv().x).mul(tstep(uv().x, 0.98)));          /* a weave, and a darker stitched hem and edges */
    this.cTrim = uniform(new THREE.Color(0xb08a48)); this.trim = uniform(0); const band = float(1).sub(tstep(0.022, uv().x).mul(tstep(uv().x, 0.978)).mul(tstep(0.011, uv().y))).mul(this.trim);          /* a thin even band along the edges and the hem, on the suits that have one */
    this.mat.colorNode = mix(mix(this.cIn, this.cOut, tstep(0, faceDirection)).mul(weave).mul(hemShade).mul(edge), this.cTrim, band);
    // MONARCH: the hem is eaten ragged and glows, and embers drift off it; all of it brighter for a while after heat vision
    this.burn = uniform(0); this.heat = uniform(0); const ux = uv().x, flick = sin(ux.mul(37).add(time.mul(6))).mul(sin(ux.mul(91).sub(time.mul(9.3)).add(uv().y.mul(40)))).mul(0.5).add(0.5), rag = sin(ux.mul(53)).mul(0.5).add(0.5).mul(sin(ux.mul(17).add(1.3)).mul(0.5).add(0.5)).mul(0.075).mul(this.burn);
    this.mat.emissiveNode = vec3(1, 0.3, 0.05).mul(smoothstep(float(0.075), float(0.0), uv().y.sub(rag))).mul(flick.mul(0.6).add(0.4)).mul(this.burn).mul(this.heat.mul(3).add(1.1));
    this.mat.opacityNode = tstep(rag, uv().y.add(0.0001)); this.mat.alphaTest = 0.5;
    const NE = this.NE = 30, eg = new THREE.PlaneGeometry(0.024, 0.024); this.eCol = uniform(new THREE.Color(1, 0.38, 0.08)); const em = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); em.colorNode = this.eCol.mul(this.heat.mul(2.5).add(1.6));
    this.embers = new THREE.InstancedMesh(eg, em, NE); this.embers.frustumCulled = false; this.embers.visible = false; this.embers.name = 'embers'; app.gfx.scene.add(this.embers); this.eP = new Float32Array(NE * 7); this.eNext = 0; this.eM = new THREE.Matrix4();
    const NC = 11, cg = this.cgeo = new THREE.BufferGeometry(), ci = []; this.NC = NC; for (let i = 0; i < NC - 1; i++) ci.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NC * 6), 3)); cg.setIndex(ci);
    this.cmat = new THREE.MeshStandardMaterial({ color: 0x1c3024, roughness: 0.7, side: THREE.DoubleSide }); this.collar = new THREE.Mesh(cg, this.cmat); this.collar.frustumCulled = false; this.collar.castShadow = true; this.collar.visible = false; app.gfx.scene.add(this.collar);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.name = 'cape'; app.gfx.scene.add(this.mesh);
  }
  /** which cut he wears: a key of CUTS, or '' for none */
  set(kind) { this.kind = CUTS[kind] ? kind : ''; this.cut = CUTS[this.kind] || null; this.mesh.visible = !!this.cut; this.fresh = true; this.collar.visible = !!this.cut?.collar; this.embers.visible = this.kind === 'burn'; this.eP.fill(0); if (this.cut) { this.cOut.value.setHex(this.cut.color); this.cIn.value.setHex(this.cut.lining); this.burn.value = this.kind === 'burn' ? 1 : 0; this.trim.value = this.cut.trim ? 1 : 0; if (this.cut.trim) this.cTrim.value.setHex(this.cut.trim); if (this.cut.collar) this.cmat.color.setHex(this.cut.collar); this.split = !!this.cut.split; this.mesh.geometry.setIndex(this._index()); } }
  _index() { const idx = [], mid = (COLS - 1) / 2; for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < COLS - 1; i++) { if (this.split && j > 2 && i === Math.floor(mid - 0.5)) continue; const a = j * COLS + i, b = a + 1, c = a + COLS, d = c + 1; idx.push(a, c, b, b, c, d); } return idx; }

  frame(dt) {
    const cut = this.cut, H = this.app.hero, bn = H?.bones; if (H?.lines) { const want = this.lines ? 0.35 + 4.2 * Math.min(1, this.app.player.speed / 85) : 0; H.lines.value += (want - H.lines.value) * Math.min(1, dt * 4); }          /* THUNDERHEAD: its lines brighten with speed */ if (!cut || !bn?.clavicle_l || !H.root.visible) { if (this.mesh.visible) this.mesh.visible = this.collar.visible = this.embers.visible = false; return; } if (!this.mesh.visible) { this.mesh.visible = true; this.collar.visible = !!cut.collar; this.embers.visible = this.kind === 'burn'; this.fresh = true; }
    const p = this.p, q = this.q, pl = this.app.player; dt = Math.min(dt, 1 / 30);
    // his frame: shoulders, spine, and which way his back points
    bn.upperarm_l.getWorldPosition(A); bn.upperarm_r.getWorldPosition(B); bn.neck.getWorldPosition(C); bn.pelvis.getWorldPosition(T);
    R.copy(B).sub(A); const sw = R.length() || 0.4; R.multiplyScalar(1 / sw); U.copy(C).sub(T).normalize(); F.crossVectors(U, R).normalize();
    if (!this.sign) { const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw); this.sign = F.x * fx + F.z * fz >= 0 ? 1 : -1; } F.multiplyScalar(-this.sign);          /* F now points out of his back */
    const jump = this.last.distanceTo(C) > 2.5 || this.fresh, mx = (C.x - this.last.x) * 0.88, my = (C.y - this.last.y) * 0.88, mz = (C.z - this.last.z) * 0.88; this.last.copy(C);
    if (!jump) for (let o = COLS * 3; o < this.n * 3; o += 3) { p[o] += mx; q[o] += mx; p[o + 1] += my; q[o + 1] += my; p[o + 2] += mz; q[o + 2] += mz; }          /* the cloth rides with him: his steps do not whip it. The air does the rest, below */
    const top = i => { const u = cut.from + (cut.to - cut.from) * i / (COLS - 1); return T.copy(A).addScaledVector(R, u * sw).addScaledVector(U, 0.075 - 0.05 * Math.abs(u - 0.5)).addScaledVector(F, 0.105); };
    const wRow = j => (cut.to - cut.from) * sw + (cut.hem - (cut.to - cut.from) * sw) * (j / (ROWS - 1)), seg = cut.len / (ROWS - 1);
    if (jump) { this.fresh = false; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const o = (j * COLS + i) * 3; top(i); const mid = (cut.from + cut.to) / 2, u = cut.from + (cut.to - cut.from) * i / (COLS - 1), x = (u - mid) * (wRow(j) / ((cut.to - cut.from) || 1)) - (u - mid) * sw; p[o] = q[o] = T.x + R.x * x - U.x * seg * j + F.x * 0.02 * j; p[o + 1] = q[o + 1] = T.y + R.y * x - U.y * seg * j + F.y * 0.02 * j; p[o + 2] = q[o + 2] = T.z + R.z * x - U.z * seg * j + F.z * 0.02 * j; } }
    // verlet: gravity, the air he moves through, a little wind
    const vx = pl.vel.x, vy = pl.vel.y, vz = pl.vel.z, sp = Math.hypot(vx, vy, vz), t = this.app.time || 0, damp = Math.exp(-2.2 * dt), air = Math.min(70, sp * (0.35 + sp * 0.05)) / (sp || 1);          /* air: at a walk it trails a little, at speed it streams */
    for (let j = 1; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const o = (j * COLS + i) * 3, fl = Math.sin(t * (5 + sp * 0.12) + i * 0.9 + j * 0.55) * (0.6 + Math.min(9, sp * 0.22)) * (j / ROWS);
      const ax = F.x * fl - vx * air, ay = -9.8 - vy * air, az = F.z * fl - vz * air;
      const x = p[o], y = p[o + 1], z = p[o + 2]; p[o] += (x - q[o]) * damp + ax * dt * dt; p[o + 1] += (y - q[o + 1]) * damp + ay * dt * dt; p[o + 2] += (z - q[o + 2]) * damp + az * dt * dt; q[o] = x; q[o + 1] = y; q[o + 2] = z;
    }
    for (let i = 0; i < COLS; i++) { top(i); const o = i * 3; q[o] = p[o] = T.x; q[o + 1] = p[o + 1] = T.y; q[o + 2] = p[o + 2] = T.z; }
    const link = (a, b, rest) => { const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - rest) / d * 0.5, pa = a < COLS * 3 ? 0 : 1, pb = b < COLS * 3 ? 0 : 1, s = pa + pb ? 2 / (pa + pb) : 0; p[a] += dx * k * pa * s; p[a + 1] += dy * k * pa * s; p[a + 2] += dz * k * pa * s; p[b] -= dx * k * pb * s; p[b + 1] -= dy * k * pb * s; p[b + 2] -= dz * k * pb * s; };
    bn.pelvis.getWorldPosition(T); const gy = this.app.solids.groundAt(C.x, C.z);
    for (let it = 0; it < 6; it++) {
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const o = (j * COLS + i) * 3; if (j < ROWS - 1) link(o, o + COLS * 3, seg); if (i < COLS - 1 && !(this.split && j > 2 && i === Math.floor((COLS - 1) / 2 - 0.5))) link(o, o + 3, wRow(j) / (COLS - 1)); }
      // it hangs behind him: never through the back, the hips or the ground
      for (let j = 1; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
        const o = (j * COLS + i) * 3, dx = p[o] - T.x, dy = p[o + 1] - T.y, dz = p[o + 2] - T.z, h = dx * U.x + dy * U.y + dz * U.z, back = dx * F.x + dy * F.y + dz * F.z, need = h > -0.95 ? 0.13 + 0.02 * Math.max(0, -h) : -1;
        if (need > 0 && back < need) { const k = need - back; p[o] += F.x * k; p[o + 1] += F.y * k; p[o + 2] += F.z * k; }
        if (p[o + 1] < gy + 0.03) { p[o + 1] = gy + 0.03; q[o] = p[o]; q[o + 2] = p[o + 2]; }
      }
    }
    if (cut.collar) { const a = this.cgeo.attributes.position.array, N = this.NC; for (let i = 0; i < N; i++) { const an = (i / (N - 1) - 0.5) * 4.3, s = Math.sin(an), c = Math.cos(an), o = i * 6, hi = 0.105 - 0.035 * (1 - c) * 0.5; a[o] = C.x + R.x * s * 0.078 + F.x * (c * 0.07 + 0.012) + U.x * 0.012; a[o + 1] = C.y + R.y * s * 0.078 + F.y * (c * 0.07 + 0.012) + U.y * 0.012; a[o + 2] = C.z + R.z * s * 0.078 + F.z * (c * 0.07 + 0.012) + U.z * 0.012; a[o + 3] = C.x + R.x * s * 0.1 + F.x * (c * 0.092 + 0.02) + U.x * hi; a[o + 4] = C.y + R.y * s * 0.1 + F.y * (c * 0.092 + 0.02) + U.y * hi; a[o + 5] = C.z + R.z * s * 0.1 + F.z * (c * 0.092 + 0.02) + U.z * hi; } this.cgeo.attributes.position.needsUpdate = true; this.cgeo.computeVertexNormals(); }
    this.heat.value = this.app.powers?.firing ? Math.min(1, this.heat.value + dt * 2.5) : Math.max(0, this.heat.value - dt / 7);
    if (this.kind === 'burn') { const e = this.eP, N = this.NE, M = this.eM; this.eNext -= dt * (7 + 34 * this.heat.value);
      for (let k = 0; k < N; k++) { const o = k * 7; if (e[o + 6] <= 0 && this.eNext < 0) { this.eNext += 1; const s = ((ROWS - 1) * COLS + Math.floor(Math.random() * COLS)) * 3; e[o] = p[s]; e[o + 1] = p[s + 1] + 0.04; e[o + 2] = p[s + 2]; e[o + 3] = (Math.random() - 0.5) * 0.5 + F.x * 0.25; e[o + 4] = 0.35 + Math.random() * 0.8; e[o + 5] = (Math.random() - 0.5) * 0.5 + F.z * 0.25; e[o + 6] = 0.7 + Math.random() * 0.9; }
        if (e[o + 6] > 0) { e[o + 6] -= dt; e[o] += e[o + 3] * dt + Math.sin(t * 5 + k) * 0.25 * dt; e[o + 1] += e[o + 4] * dt; e[o + 2] += e[o + 5] * dt + Math.cos(t * 4.3 + k * 2) * 0.25 * dt; const sc = Math.max(0, Math.min(1, e[o + 6] * 1.6)) * (0.6 + 0.4 * Math.sin(t * 20 + k)); M.makeRotationY(k + t * 2); M.scale(A.set(sc, sc, sc)); M.setPosition(e[o], e[o + 1], e[o + 2]); } else { M.makeScale(0, 0, 0); }
        this.embers.setMatrixAt(k, M); } this.embers.instanceMatrix.needsUpdate = true; }
    const P = this.geo.attributes.position; P.array.set(p); P.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
