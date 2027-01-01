// What his cape lies against: every part of him, his helmet and the things he carries, each as a small block of distances to
// its surface (assets/cape), carried by its bone. A point of cloth is followed along the way it went since the last step, so
// it stops at the side it came from however fast he moves; if it is found inside, it goes back out where it went in.
import * as THREE from 'three/webgpu';

const PARTS = ['head', 'neck', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r', 'hand_l', 'hand_r', 'thumb2_l', 'thumb2_r', 'middle1_l', 'middle1_r', 'middle2_l', 'middle2_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'pelvis', 'spine', 'spine1', 'spine2'], M = new THREE.Matrix4();
const V = new Float64Array(8), O = new Float64Array(6);          /* the way out (0..2) and the place (3..5) of the last question asked: in one block, or every answer leaves a few numbers behind to be swept up */

/* one block: where it lies in its own frame, how it stands now (M), the way back (I), and the way back as it was a step ago (J) */
class Solid {
  constructor(I, data) { this.D = data.subarray(I.at, I.at + I.n[0] * I.n[1] * I.n[2]); [this.nx, this.ny, this.nz] = I.n; [this.ox, this.oy, this.oz] = I.o; [this.sx, this.sy, this.sz] = I.s; this.qx = 1 / I.s[0]; this.qy = 1 / I.s[1]; this.qz = 1 / I.s[2]; this.ex = (I.n[0] - 1) * I.s[0]; this.ey = (I.n[1] - 1) * I.s[1]; this.ez = (I.n[2] - 1) * I.s[2]; }
}
class Carried {
  constructor(id, S, soft) { this.id = id; this.S = S; this.soft = soft; this.M = new Float64Array(12); this.I = new Float64Array(12); this.J = new Float64Array(12); this.b = new Float64Array(6); this.on = false; this.k = 1; this.c = new Float64Array(3); }
  put(e, moved) {
    const m = this.M, I = this.I, J = this.J, S = this.S, was = this.on; if (was) { J.set(I); }
    m[0] = e[0]; m[1] = e[4]; m[2] = e[8]; m[3] = e[12]; m[4] = e[1]; m[5] = e[5]; m[6] = e[9]; m[7] = e[13]; m[8] = e[2]; m[9] = e[6]; m[10] = e[10]; m[11] = e[14];
    const a = m[5] * m[10] - m[6] * m[9], b = m[6] * m[8] - m[4] * m[10], c = m[4] * m[9] - m[5] * m[8], det = m[0] * a + m[1] * b + m[2] * c; if (!(Math.abs(det) > 1e-12)) { this.on = false; return; } const v = 1 / det; this.k = Math.cbrt(Math.abs(det));
    I[0] = a * v; I[1] = (m[2] * m[9] - m[1] * m[10]) * v; I[2] = (m[1] * m[6] - m[2] * m[5]) * v; I[4] = b * v; I[5] = (m[0] * m[10] - m[2] * m[8]) * v; I[6] = (m[2] * m[4] - m[0] * m[6]) * v; I[8] = c * v; I[9] = (m[1] * m[8] - m[0] * m[9]) * v; I[10] = (m[0] * m[5] - m[1] * m[4]) * v;
    I[3] = -(I[0] * m[3] + I[1] * m[7] + I[2] * m[11]); I[7] = -(I[4] * m[3] + I[5] * m[7] + I[6] * m[11]); I[11] = -(I[8] * m[3] + I[9] * m[7] + I[10] * m[11]); if (!was) J.set(I); this.on = true; this.isNew = !was;
    /* the box it fills in the world, grown by how far it swung since the last step */
    const hx = S.ex / 2, hy = S.ey / 2, hz = S.ez / 2, cx = S.ox + hx, cy = S.oy + hy, cz = S.oz + hz, B = this.b, C = this.c; let grow = 0;
    if (was && moved) for (let q = 0; q < 8; q++) { const lx = cx + (q & 1 ? hx : -hx), ly = cy + (q & 2 ? hy : -hy), lz = cz + (q & 4 ? hz : -hz), wx = m[0] * lx + m[1] * ly + m[2] * lz + m[3], wy = m[4] * lx + m[5] * ly + m[6] * lz + m[7], wz = m[8] * lx + m[9] * ly + m[10] * lz + m[11], c = this.corner || (this.corner = new Float64Array(24)), o = q * 3, r = moved(c[o], c[o + 1], c[o + 2]); if (!this.newC) { const d = Math.hypot(wx - r[0], wy - r[1], wz - r[2]); if (d > grow) grow = d; } c[o] = wx; c[o + 1] = wy; c[o + 2] = wz; }
    this.newC = !was; if (grow > 0.8) grow = 0.8; this.grow = grow;
    for (let r = 0; r < 3; r++) { const o = r * 4, w = m[o] * cx + m[o + 1] * cy + m[o + 2] * cz + m[o + 3], h = Math.abs(m[o]) * hx + Math.abs(m[o + 1]) * hy + Math.abs(m[o + 2]) * hz + grow; C[r] = w; B[r] = w - h; B[r + 3] = w + h; }
  }
}
/* distance (in the block's own measure, m) and the way out (gx, gy, gz); 9 outside the block */
function samp(S, x, y, z) {
  const fx = (x - S.ox) * S.qx, fy = (y - S.oy) * S.qy, fz = (z - S.oz) * S.qz; if (!(fx >= 0 && fy >= 0 && fz >= 0 && fx < S.nx - 1 && fy < S.ny - 1 && fz < S.nz - 1)) return 9;
  const ix = fx | 0, iy = fy | 0, iz = fz | 0, u = fx - ix, v = fy - iy, w = fz - iz, D = S.D, nx = S.nx, n2 = nx * S.ny, o = iz * n2 + iy * nx + ix, a = D[o], b = D[o + 1], c = D[o + nx], d = D[o + nx + 1], e = D[o + n2], f = D[o + n2 + 1], g = D[o + n2 + nx], h = D[o + n2 + nx + 1];
  const ab = a + (b - a) * u, cd = c + (d - c) * u, ef = e + (f - e) * u, gh = g + (h - g) * u, p = ab + (cd - ab) * v, q = ef + (gh - ef) * v; O[2] = (q - p) * S.qz; O[1] = ((cd - ab) * (1 - w) + (gh - ef) * w) * S.qy; O[0] = (((b - a) * (1 - v) + (d - c) * v) * (1 - w) + ((f - e) * (1 - v) + (h - g) * v) * w) * S.qx; const l = 1 / (Math.sqrt(O[0] * O[0] + O[1] * O[1] + O[2] * O[2]) || 1); O[0] *= l; O[1] *= l; O[2] *= l; return (p + (q - p) * w) * 0.001;
}

/* the same without the way out */
function dist(S, x, y, z) {
  const fx = (x - S.ox) * S.qx, fy = (y - S.oy) * S.qy, fz = (z - S.oz) * S.qz; if (!(fx >= 0 && fy >= 0 && fz >= 0 && fx < S.nx - 1 && fy < S.ny - 1 && fz < S.nz - 1)) return 9;
  const ix = fx | 0, iy = fy | 0, iz = fz | 0, u = fx - ix, v = fy - iy, w = fz - iz, D = S.D, nx = S.nx, n2 = nx * S.ny, o = iz * n2 + iy * nx + ix, a = D[o], c = D[o + nx], e = D[o + n2], g = D[o + n2 + nx], ab = a + (D[o + 1] - a) * u, cd = c + (D[o + nx + 1] - c) * u, ef = e + (D[o + n2 + 1] - e) * u, gh = g + (D[o + n2 + nx + 1] - g) * u, p = ab + (cd - ab) * v; return (p + (ef + (gh - ef) * v - p) * w) * 0.001;
}

/* a place on the plume (up, forward; measured from the head bone) after it has been laid back by a */
export const PLUME = { max: 1.5, up: 0.17, back: -0.125 };
const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export function plume(y, z, a, out) { const w = a * ss(0.17, 0.08, y) * ss(-0.08, -0.125, z), s = Math.sin(w), c = Math.cos(w), u = y - PLUME.up, v = z - PLUME.back; out[0] = PLUME.up + u * c - v * s; out[1] = PLUME.back + v * c + u * s; }

export class CapeSolids {
  constructor(app) { this.app = app; this.ready = false; this.act = []; this.mem = null; this.loading = this._load().catch(e => { console.warn('cape solids', e); }); }
  async _load() {
    const at = new URL('../../assets/cape/', import.meta.url).href, I = await (await fetch(at + 'solids.json', { cache: 'no-cache' })).json(), buf = await new Response((await fetch(at + 'solids.bin?v=' + (I.v || 0))).body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), D = new Int8Array(buf); this.S = {}; for (const k in I) if (I[k].n) this.S[k] = new Solid(I[k], D); this.ready = true;
  }
  /** sk: his skeleton, n: points of cloth */
  bind(sk, n, W) {
    this.list = []; let id = 1; const add = (S, soft, get) => { const c = new Carried(id++, S, soft); c.get = get; c.nm = id - 1; this.list.push(c); return c; }, bone = (name, key, soft, on) => { const i = sk.bones.findIndex(b => b.name === name); if (i >= 0 && this.S[key]) add(this.S[key], soft, () => !on || on() ? M.multiplyMatrices(sk.bones[i].matrixWorld, sk.boneInverses[i]) : null); };
    const app = this.app, G = () => app.gear?.m || {}, seen = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return !!o; }, thing = (key, f) => add(this.S[key], false, () => { const o = f(); if (!o || !seen(o)) return null; o.updateWorldMatrix(true, false); return o.matrixWorld; });          /* where it is now, not where it was drawn last */
    { const c = thing('bulwark', () => G().bulwark); c.held = c.rim = true; } for (const k of ['dawnspear', 'warhammer']) { const c = thing(k, () => G()[k]); c.held = true; } for (const k of ['sunblade', 'sheath']) { const c = thing(k, () => G()[k]); c.held = true; }          /* the cape hangs between him and his scabbard */ thing('skychain', () => G().skychain).held = true; thing('coil', () => app.gear?.hipG?.children[0]);
    for (const s of [0, 1]) { thing('glove', () => G().gauntlets?.tiers?.[0]?.[s]); thing('fist', () => G().gauntlets?.tiers?.[3]?.[s]); }
    const hel = this.hel = () => app.helmets?.on ? app.helmets.now : ''; for (const s of ['sovereign', 'saint', 'monarch', 'thunderhead']) bone('head', 'helmet_' + s, false, () => hel() === s); bone('neck', 'neckpiece', false, () => !!hel()); for (const c of this.list) if (c.S && Object.keys(this.S).some(k => /^helmet|neckpiece/.test(k) && this.S[k] === c.S)) c.collar = true;          /* the edge of the cape is tucked in under these */
    for (const p of PARTS) bone(p, p, true, p === 'head' ? () => !hel() : null); this.chest = this.list[this.list.length - 1]; { const N = PARTS.length, L = this.list.length; for (let i = 0; i < N; i++) this.list[L - N + i].arm = /arm|hand|thumb|middle/.test(PARTS[i]); }          /* an arm swings out from under the cape and does not take it along: cloth always comes to it from behind and outside */ this.mem = new Float32Array(n * 3); this.memk = new Uint8Array(n); this.tang = new Uint8Array(n); this.W = W; this.home = new Float32Array(W * 3); this.axis = new Float64Array(6); this.m0 = new Int32Array(n); this.m1 = new Int32Array(n); this.c0 = new Int32Array(n); this.c1 = new Int32Array(n); this.near = new Uint8Array(n);
  }
  reset() { this.tang?.fill(0); if (this.list) for (const c of this.list) { c.on = false; c.newC = true; } this.memk?.fill(0); }
  /** where everything is now. moved(x, y, z): where a place of the last frame has been carried to with him */
  frame(moved) {
    this.ground = this.app.player?.mode === 'ground';          /* swimming and in flight his hands do go behind him */
    this.act.length = 0; for (const c of this.list) { const m = c.get(); if (!m) { c.on = false; continue; } c.put(m.elements, moved); if (c.on) this.act.push(c); }
  }
  /** the long plume of a helmet is horsehair: where the cape on his back is in the way (he looks up, or ahead in flight) it lies back over it. How far, in radians. fp: the cape as it is drawn, FC across */
  plume(sk, dt, fp, FC) {
    if (this.hel?.() !== 'saint') { this.lay = 0; return; } const h = this.hd || (this.hd = (() => { const i = sk.bones.findIndex(b => b.name === 'head'); return { b: sk.bones[i], I: sk.boneInverses[i], at: new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()), L: new Float32Array(400) }; })()), e = M.multiplyMatrices(h.b.matrixWorld, h.I).invert().elements, L = h.L; let n = 0;
    for (let j = 0; j < 14; j++) for (let i = FC >> 2; i < FC - (FC >> 2) && n < 398; i++) { const o = (j * FC + i) * 3, x = fp[o], y = fp[o + 1], z = fp[o + 2], X = e[0] * x + e[4] * y + e[8] * z + e[12] - h.at.x; if (X > 0.045 || X < -0.045) continue; L[n++] = e[1] * x + e[5] * y + e[9] * z + e[13] - h.at.y - PLUME.up; L[n++] = e[2] * x + e[6] * y + e[10] * z + e[14] - h.at.z - PLUME.back; }
    let a = 0; for (; a < PLUME.max; a += 0.05) { const s = Math.sin(a), c = Math.cos(a); let ok = true; for (let i = 0; i < n; i += 2) { const u = L[i] * c + L[i + 1] * s + PLUME.up, v = L[i + 1] * c - L[i] * s + PLUME.back; if (u < 0.1 && u > -0.05 && v > -0.25 && v < -0.115 - Math.max(0, 0.03 - u) * 1.35) { ok = false; break; } } if (ok) break; }
    const was = this.lay || 0; this.lay = a > was ? was + (a - was) * Math.min(1, dt * 40) : was + (a - was) * Math.min(1, dt * 5);
  }
  /** a step is done: from here on "before" is now */
  settle() { for (const c of this.act) { c.J.set(c.I); c.isNew = false; const B = c.b; for (let r = 0; r < 3; r++) { B[r] += c.grow; B[r + 3] -= c.grow; } c.grow = 0; } }

  /* one point against one thing. (x, y, z) where it is, (a, b, c) where it was: true if it had to be moved, then (X, Y, Z) is the place. this.d: how far off it is */
  _one(C, i, path) {          /* V: x, y, z, a, b, c, off */
    const x = V[0], y = V[1], z = V[2], a = V[3], b = V[4], c = V[5], off = V[6];
    const S = C.S, I = C.I, J = C.J, k = C.k; let lx = I[0] * x + I[1] * y + I[2] * z + I[3], ly = I[4] * x + I[5] * y + I[6] * z + I[7], lz = I[8] * x + I[9] * y + I[10] * z + I[11], d = dist(S, lx, ly, lz) * k; this.d = d;
    if (C.rim && d < 8) {          /* round the rim of the shield: the cloth comes out from under it, it does not climb over the edge */
      const q = Math.abs(lx), top = 0.128 - 0.2 * q - 0.45 * q * q + Math.max(0, d) / k * 0.9 - 0.004; if (lz > top) { lz = top; d = samp(S, lx, ly, lz) * k; if (d >= off) { const m = C.M; O[3] = m[0] * lx + m[1] * ly + m[2] * lz + m[3]; O[4] = m[4] * lx + m[5] * ly + m[6] * lz + m[7]; O[5] = m[8] * lx + m[9] * ly + m[10] * lz + m[11]; this.d = d; return true; } }
    }
    if (!path) { if (d >= off) return false; samp(S, lx, ly, lz); } else { if (C.soft && d >= off && d > this.far + C.grow && !this.tang[i]) return false;          /* it cannot have come through it */
      let ax, ay, az; const T = !C.soft || C.arm && this.ground || this.tang[i] ? 1 : 0;
      if (T) { if (d > (C.soft && !(C.arm && this.ground) ? 8 : 0.07)) return false; const h = this.home, u = i % this.W * 3, A = this.axis; let wx = x + h[u], wy = y + h[u + 1], wz = z + h[u + 2]; if (C.held) { let v = (x - A[0]) * A[3] + (y - A[1]) * A[4] + (z - A[2]) * A[5]; v = v > -0.05 ? -0.05 : v < -0.9 ? -0.9 : v; wx = A[0] + A[3] * v; wy = A[1] + A[4] * v; wz = A[2] + A[5] * v; } ax = I[0] * wx + I[1] * wy + I[2] * wz + I[3]; ay = I[4] * wx + I[5] * wy + I[6] * wz + I[7]; az = I[8] * wx + I[9] * wy + I[10] * wz + I[11]; }          /* cloth is never on the far side of what he holds: seen from his body it comes first. Over what hangs at his hips, and where it got caught, it comes from behind him and from the outside */
      else { ax = J[0] * a + J[1] * b + J[2] * c + J[3]; ay = J[4] * a + J[5] * b + J[6] * c + J[7]; az = J[8] * a + J[9] * b + J[10] * c + J[11]; }
      let vx = lx - ax, vy = ly - ay, vz = lz - az, len = Math.sqrt(vx * vx + vy * vy + vz * vz) * k; if (d >= off && len <= d) return false;
      if (len > 0.004 || d < 0) {
        /* the part of the way inside the block */
        let t = 0, t1 = 1, d0 = dist(S, ax, ay, az) * k; if (!T && d0 < 0.0005 && this.memk[i] === C.id) { const m = this.mem, o = i * 3; ax = m[o]; ay = m[o + 1]; az = m[o + 2]; vx = lx - ax; vy = ly - ay; vz = lz - az; len = Math.sqrt(vx * vx + vy * vy + vz * vz) * k; d0 = samp(S, ax, ay, az) * k; }
        if (d0 >= 0.0005) {
          if (d0 > 8) { const f = (p, v, lo, e) => { if (Math.abs(v) < 1e-9) { if (p < lo || p > lo + e) t = 2; return; } let q = (lo - p) / v, r = (lo + e - p) / v; if (q > r) { const s = q; q = r; r = s; } if (q > t) t = q; if (r < t1) t1 = r; }; f(ax, vx, S.ox, S.ex); f(ay, vy, S.oy, S.ey); f(az, vz, S.oz, S.ez); if (t > t1) return false; t += 1e-6; }
          let hit = false, n = 0, e = 0; while (t <= t1 && n++ < 60) { e = dist(S, ax + vx * t, ay + vy * t, az + vz * t) * k; if (e < 0.002) { samp(S, ax + vx * t, ay + vy * t, az + vz * t); hit = true; break; } if (e > 8) e = 0.004; t += Math.max(e, C.rim ? 0.007 : 0.003) / (len || 1); }
          if (hit) {          /* it stops there, and slides on along the surface */
            const nx = O[0], ny = O[1], nz = O[2], hx = ax + vx * t, hy = ay + vy * t, hz = az + vz * t; let rx = lx - hx, ry = ly - hy, rz = lz - hz; const q = rx * nx + ry * ny + rz * nz; if (q < 0) { rx -= nx * q; ry -= ny * q; rz -= nz * q; } if (!T) { const m = this.mem, o = i * 3; m[o] = hx + nx * 0.004; m[o + 1] = hy + ny * 0.004; m[o + 2] = hz + nz * 0.004; this.memk[i] = C.id; }
            const rl = Math.sqrt(rx * rx + ry * ry + rz * rz) * k, cut = rl > 0.05 ? 0.05 / rl : 1; lx = hx + rx * cut; ly = hy + ry * cut; lz = hz + rz * cut; for (let r = 0; r < 3; r++) { d = samp(S, lx, ly, lz) * k; if (d >= off - 0.0005) break; const s = (off - d) / k; lx += O[0] * s; ly += O[1] * s; lz += O[2] * s; } if (d < 0) { const s = off / k; lx = hx + nx * s; ly = hy + ny * s; lz = hz + nz * s; }
            const m = C.M; O[3] = m[0] * lx + m[1] * ly + m[2] * lz + m[3]; O[4] = m[4] * lx + m[5] * ly + m[6] * lz + m[7]; O[5] = m[8] * lx + m[9] * ly + m[10] * lz + m[11]; this.d = off; return true;
          }
        }
        if (d >= off) return false; d = samp(S, lx, ly, lz) * k;
      } else if (d >= off) return false; else samp(S, lx, ly, lz);
    }
    for (let r = 0; r < 9; r++) { const s = (off - d) / k * (r > 2 ? 1.5 : 1); lx += O[0] * s; ly += O[1] * s; lz += O[2] * s; d = samp(S, lx, ly, lz) * k; if (d >= off - 0.0005) break; }
    const m = C.M; O[3] = m[0] * lx + m[1] * ly + m[2] * lz + m[3]; O[4] = m[4] * lx + m[5] * ly + m[6] * lz + m[7]; O[5] = m[8] * lx + m[9] * ly + m[10] * lz + m[11]; this.d = off; return true;
  }

  /** which things are near which points a..b of p: (or were on their way there from `from`): only those are looked at in the step */
  scan(p, from, a, b, grow) {
    const L = this.act, N = Math.min(64, L.length), m0 = this.m0, m1 = this.m1; let BB = this.BB; if (!BB || BB.length < N * 6) BB = this.BB = new Float32Array(64 * 6); const CP = this.CP || (this.CP = new Float32Array(64 * 8)); /* and a capsule round each: its box stands wide of a limb that lies at an angle */ for (let q = 0; q < N; q++) { const B = L[q].b, o = q * 6; BB[o] = B[0] - grow; BB[o + 1] = B[3] + grow; BB[o + 2] = B[1] - grow; BB[o + 3] = B[4] + grow; BB[o + 4] = B[2] - grow; BB[o + 5] = B[5] + grow; const K = L[q], S = K.S, m = K.M, h = [S.ex / 2, S.ey / 2, S.ez / 2], c = [S.ox + h[0], S.oy + h[1], S.oz + h[2]], ax = h[0] > h[1] && h[0] > h[2] ? 0 : h[1] > h[2] ? 1 : 2, r = Math.hypot(h[(ax + 1) % 3], h[(ax + 2) % 3]), l = h[ax], v = q * 8; for (let k = 0; k < 3; k++) { const w = k * 4; CP[v + k] = m[w] * c[0] + m[w + 1] * c[1] + m[w + 2] * c[2] + m[w + 3] - m[w + ax] * l; CP[v + 3 + k] = m[w + ax] * 2 * l; } CP[v + 6] = 1 / (CP[v + 3] ** 2 + CP[v + 4] ** 2 + CP[v + 5] ** 2 || 1e-9); CP[v + 7] = r * K.k + grow + K.grow; }
    for (let i = a, o = a * 3; i < b; i++, o += 3) {
      const x = p[o], y = p[o + 1], z = p[o + 2], u = from[o], v = from[o + 1], w = from[o + 2], x0 = x < u ? x : u, x1 = x < u ? u : x, y0 = y < v ? y : v, y1 = y < v ? v : y, z0 = z < w ? z : w, z1 = z < w ? w : z; const fx = x - u, fy = y - v, fz = z - w, far = Math.sqrt(fx * fx + fy * fy + fz * fz); let A = 0, C = 0;
      for (let q = 0, k = 0; q < N; q++, k += 6) if (y1 >= BB[k + 2] && y0 <= BB[k + 3] && x1 >= BB[k] && x0 <= BB[k + 1] && z1 >= BB[k + 4] && z0 <= BB[k + 5]) { const e = q * 8, bx = CP[e + 3], by = CP[e + 4], bz = CP[e + 5], px = x - CP[e], py = y - CP[e + 1], pz = z - CP[e + 2]; let s = (px * bx + py * by + pz * bz) * CP[e + 6]; s = s < 0 ? 0 : s > 1 ? 1 : s; const dx = px - bx * s, dy = py - by * s, dz = pz - bz * s, R = CP[e + 7] + far; if (dx * dx + dy * dy + dz * dz > R * R) continue; if (q < 32) A |= 1 << q; else C |= 1 << q - 32; }
      m0[i] = A; m1[i] = C;
    }
  }
  /** points a..b of p out of everything in their masks (m0, m1). off: how far off the surface; from: where they were a step ago (their way is followed); touch: what lies on him; close: note down what is close by; only: a mask; tuck: under the collar */
  clear(p, a, b, m0, m1, off0, from, touch, close, only, dist, tuck, rise) {
    const L = this.act, W = rise ? rise.length : 1, c0 = this.c0, c1 = this.c1, near = this.near, path = !!from, first = path && !close;          /* the pass in between looks at him only, the last one at what he carries too */
    for (let i = a; i < b; i++) {
      const M0 = m0[i], M1 = m1[i]; if (!(M0 | M1) || only && !only[i]) { if (dist) dist[i] = 9; if (close) c0[i] = c1[i] = near[i] = 0; continue; }
      const off = rise ? off0 + rise[i % W] : off0, o = i * 3; let x = p[o], y = p[o + 1], z = p[o + 2], best = 9, soft = 9, any = 0, n0 = 0, n1 = 0; if (path) { const q = this.car, u = x - q[o], v = y - q[o + 1], w = z - q[o + 2]; this.far = Math.sqrt(u * u + v * v + w * w) + 0.002; } const ax = path ? from[o] : x, ay = path ? from[o + 1] : y, az = path ? from[o + 2] : z;
      for (let round = 0; round < 3; round++) {
        let hits = 0; const N0 = round ? n0 : M0, N1 = round ? n1 : M1;          /* the second time round only what is close by */ for (let h = 0; h < 2; h++) for (let m = h ? N1 : N0; m; m &= m - 1) {
          const q = 31 - Math.clz32(m & -m), C = L[h ? q + 32 : q]; if (tuck && C.collar || first && !C.soft) continue; V[0] = x; V[1] = y; V[2] = z; V[3] = ax; V[4] = ay; V[5] = az; V[6] = off; if (this._one(C, i, path)) { x = O[3]; y = O[4]; z = O[5]; hits++; } const d = this.d; if (d < best) best = d; if (C.soft && d < soft) soft = d; if (d < 0.028) { if (h) n1 |= 1 << q; else n0 |= 1 << q; }
        }
        if (hits) any = 1; if (hits < 2) break;
      }
      if (dist) dist[i] = best; if (any) { p[o] = x; p[o + 1] = y; p[o + 2] = z; if (touch) touch[i] = 1; } if (close) { c0[i] = n0; c1[i] = n1; near[i] = soft < 0.028 ? 1 : 0; }
    }
  }
  /* how far one place is from the things in a mask, and what pushes it out the most (K, X, Y, Z) */
  _deep(M0, M1, tuck) { const x = V[0], y = V[1], z = V[2], off = V[6]; const L = this.act; let bd = 9; this.K = null; for (let h = 0; h < 2; h++) for (let m = h ? M1 : M0; m; m &= m - 1) { const q = 31 - Math.clz32(m & -m), C = L[h ? q + 32 : q]; if (tuck && C.collar) continue; const I = C.I, d = dist(C.S, I[0] * x + I[1] * y + I[2] * z + I[3], I[4] * x + I[5] * y + I[6] * z + I[7], I[8] * x + I[9] * y + I[10] * z + I[11]) * C.k; if (d < bd) { bd = d; if (d < off) this.K = C; } } return bd; }
  /** the cloth between its points: the middle of every little square, and where that is tight the middle of its edges and halves. What of him sticks through there pushes the corners out. dist: how far off the points themselves are; ga, gb, gr: the slit, where there is no cloth */
  between(p, W, H, m0, m1, dist, off, S, tuck, ga, gb, gr) {
    const G = this.tang, NW = this.W, W3 = W * 3;
    for (let j = 0; j < H - 1; j++) { const tk = j < tuck; for (let i = 0; i < W - 1; i++) {
      const v = j * W + i, a = dist[v], b = dist[v + 1], c = dist[v + W], d = dist[v + W + 1]; if ((a < b ? a : b) > 0.014 && (c < d ? c : d) > 0.014 || j >= gr && i >= ga && i < gb) continue;
      const A = v * 3, B = A + 3, C = A + W3, D = C + 3, M0 = m0[v] | m0[v + 1] | m0[v + W] | m0[v + W + 1], M1 = m1[v] | m1[v + 1] | m1[v + W] | m1[v + W + 1];
      const mx = (p[B] + p[C]) / 2, my = (p[B + 1] + p[C + 1]) / 2, mz = (p[B + 2] + p[C + 2]) / 2, dm = (V[0] = mx, V[1] = my, V[2] = mz, V[6] = off, this._deep(M0, M1, tk)); if (dm > off + 0.006) continue;
      for (let e = dm < off ? 0 : 1; e < 5; e++) {          /* the diagonal, the top edge, the left edge, and the middle of both halves */
        const P = e === 0 ? B : e === 4 ? C : A, Q = e === 1 || e === 4 ? B : C, R = e === 3 ? B : e === 4 ? D : -1; let x, y, z; if (R < 0) { x = (p[P] + p[Q]) / 2; y = (p[P + 1] + p[Q + 1]) / 2; z = (p[P + 2] + p[Q + 2]) / 2; } else { x = (p[P] + p[Q] + p[R]) / 3; y = (p[P + 1] + p[Q + 1] + p[R + 1]) / 3; z = (p[P + 2] + p[Q + 2] + p[R + 2]) / 3; }
        if ((V[0] = x, V[1] = y, V[2] = z, V[6] = off, this._deep(M0, M1, tk)) >= off) continue; const K = this.K; if (!K || !(V[0] = V[3] = x, V[1] = V[4] = y, V[2] = V[5] = z, V[6] = off, this._one(K, 0, false))) continue; const dx = O[3] - x, dy = O[4] - y, dz = O[5] - z; p[P] += dx; p[P + 1] += dy; p[P + 2] += dz; p[Q] += dx; p[Q + 1] += dy; p[Q + 2] += dz; if (R >= 0) { p[R] += dx; p[R + 1] += dy; p[R + 2] += dz; }
        if (K.soft && dx * dx + dy * dy + dz * dz > 0.0004) { const u = (j / S | 0) * NW + (i / S | 0); G[u] = G[u + 1] = 9; if (u + NW < G.length) G[u + NW] = G[u + NW + 1] = 9; }          /* a limb right through it: these points are caught on two sides of it */
      }
    } }
  }
}
