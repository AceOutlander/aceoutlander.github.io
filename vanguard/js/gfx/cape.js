// His cape: real cloth. The top edge is sewn to the suit itself (points on the skinned surface, over the shoulders and
// round the back of the neck), the sheet is gathered there so it falls in folds, and it lies against a body made of
// capsules that follow his bones. One sheet with a different cut for each suit: over one shoulder (SOVEREIGN), full
// (SAINT, MONARCH), split in two tails (THUNDERHEAD), or none (BARE STEEL).
import * as THREE from 'three/webgpu';
import { uniform, uv, sin, mix, float, vec3, time, smoothstep, faceDirection, step as tstep } from 'three/tsl';

const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), T = V();
const GRID = { low: [12, 20, 1], medium: [18, 30, 1], high: [24, 40, 2], ultra: [24, 40, 2] };          /* points across, points down, how much finer it is drawn */
// from/to: where the top edge is sewn on, along the line from the left shoulder (0) round the back of the neck to the right shoulder (1);
// below 0 and above 1 the line goes on over the shoulder and down the front. hem: width of the cloth at the bottom (m), far wider than the seam
export const CUTS = {
  shoulder: { from: 0.36, to: 1.16, hem: 0.75, len: 1.26, color: 0x24402e, lining: 0xc4ae7e, collar: 0x1c3024, trim: 0xb08a48, clasp: [0, 1] },          /* green outside, tan inside, as in the back view of the concept */
  full: { from: -0.08, to: 1.08, hem: 1.15, len: 1.3, color: 0xe9e2cf, lining: 0xd8cfb4, trim: 0xc9a04c, clasp: [1, 1] },
  burn: { from: -0.08, to: 1.08, hem: 1.1, len: 1.28, color: 0x141214, lining: 0x3a1410, collar: 0x141214, clasp: [1, 1] },
  split: { from: -0.06, to: 1.06, hem: 1.1, len: 1.24, color: 0x1b1d21, lining: 0x2a2d33, split: true, trim: 0xff7412, clasp: [1, 1] }
};
// the body the cloth lies against: [bone, end a, end b, radius], ends in the rest pose (m, he faces +z). The torso is
// wide and shallow, so it is built from capsules lying across it, fitted to the back of the real mesh
const BODY = [
  ['spine2', [-0.155, 1.445, -0.045], [0.155, 1.445, -0.045], 0.07],          /* shoulders */
  ['spine2', [-0.11, 1.47, -0.065], [0.11, 1.47, -0.065], 0.058],             /* the muscle from the neck to the shoulders */
  ['upperarm_l', [0.20, 1.40, -0.05], [0.25, 1.30, -0.055], 0.075], ['upperarm_r', [-0.20, 1.40, -0.05], [-0.25, 1.30, -0.055], 0.075],          /* the back of the shoulders */
  ['spine2', [-0.10, 1.40, -0.03], [0.10, 1.40, -0.03], 0.11],                /* upper back */
  ['spine2', [-0.12, 1.32, -0.045], [0.12, 1.32, -0.045], 0.088],             /* under the shoulder blades */
  ['spine1', [-0.07, 1.25, -0.025], [0.07, 1.25, -0.025], 0.105],
  ['spine', [-0.06, 1.10, 0.0], [0.06, 1.10, 0.0], 0.085],                    /* the small of the back */
  ['pelvis', [-0.075, 0.95, -0.003], [0.075, 0.95, -0.003], 0.105],           /* hips */
  ['pelvis', [-0.07, 0.88, -0.005], [0.07, 0.88, -0.005], 0.1],
  ['upperarm_l', [0.21, 1.428, -0.025], [0.416, 1.23, -0.019], 0.078], ['upperarm_r', [-0.21, 1.428, -0.025], [-0.416, 1.23, -0.019], 0.078],
  ['forearm_l', [0.416, 1.23, -0.019], [0.588, 1.046, 0.081], 0.055], ['forearm_r', [-0.416, 1.23, -0.019], [-0.588, 1.046, 0.081], 0.055],
  ['thigh_l', [0.088, 0.86, 0.0], [0.109, 0.497, 0.016], 0.092], ['thigh_r', [-0.088, 0.86, 0.0], [-0.109, 0.497, 0.016], 0.092],
  ['calf_l', [0.109, 0.497, 0.012], [0.117, 0.13, -0.005], 0.068], ['calf_r', [-0.109, 0.497, 0.012], [-0.117, 0.13, -0.005], 0.068],
  ['head', [0, 1.6, 0.0], [0, 1.7, 0.02], 0.1]
];
const THICK = 0.016;          /* how far the middle of the cloth stays off the body */

export class Cape {
  constructor(app) {
    this.app = app; this.cut = null; this.kind = ''; this.fresh = true; this.last = V(); this.anch = null;
    const [NC, NR, S] = GRID[app.gfx?.presetName] || GRID.high; this.NC = NC; this.NR = NR; this.S = S; const n = this.n = NC * NR;
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.nr = new Float32Array(n * 3); this.pin = new Float32Array(NC * 3); this.pin0 = new Float32Array(NC * 3); this.pn = new Float32Array(NC * 3); this.touch = new Uint8Array(n);
    // the drawn sheet is finer than the simulated one
    const FC = this.FC = (NC - 1) * S + 1, FR = this.FR = (NR - 1) * S + 1, fn = FC * FR, uvs = new Float32Array(fn * 2);
    for (let j = 0; j < FR; j++) for (let i = 0; i < FC; i++) { uvs[(j * FC + i) * 2] = i / (FC - 1); uvs[(j * FC + i) * 2 + 1] = 1 - j / (FR - 1); }
    const g = this.geo = new THREE.BufferGeometry(); this.fp = new Float32Array(fn * 3); this.fnr = new Float32Array(fn * 3); this.mid = new Float32Array(FC * NR * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.fp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.fnr, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.slitRow = Math.round(NR * 0.16);          /* THUNDERHEAD: the two tails part from here down */
    this.cOut = uniform(new THREE.Color(0xffffff)); this.cIn = uniform(new THREE.Color(0x888888));
    this.mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
    const weave = float(0.93).add(sin(uv().x.mul(900)).mul(sin(uv().y.mul(980))).mul(0.07)), hemShade = mix(float(0.86), float(1), tstep(0.012, uv().y)), edge = mix(float(0.86), float(1), tstep(0.014, uv().x).mul(tstep(uv().x, 0.986)));          /* a weave, and a darker stitched hem and edges */
    this.cTrim = uniform(new THREE.Color(0xb08a48)); this.trim = uniform(0); this.slit = uniform(0);
    const gap = 0.5 / (NC - 1), slitV = 1 - this.slitRow / (NR - 1), along = float(1).sub(tstep(gap + 0.016, uv().x.sub(0.5).abs())).mul(tstep(uv().y, float(slitV))).mul(this.slit);          /* THUNDERHEAD: the same band down both sides of the slit */
    const band = float(1).sub(tstep(0.016, uv().x).mul(tstep(uv().x, 0.984)).mul(tstep(0.011, uv().y))).max(along).mul(this.trim);          /* a thin even band along the edges and the hem, on the suits that have one */
    this.mat.colorNode = mix(mix(this.cIn, this.cOut, tstep(0, faceDirection)).mul(weave).mul(hemShade).mul(edge), this.cTrim, band);
    // MONARCH: the hem is eaten ragged and glows, and embers drift off it; all of it brighter for a while after heat vision
    this.burn = uniform(0); this.heat = uniform(0); const ux = uv().x, flick = sin(ux.mul(37).add(time.mul(6))).mul(sin(ux.mul(91).sub(time.mul(9.3)).add(uv().y.mul(40)))).mul(0.5).add(0.5), rag = sin(ux.mul(53)).mul(0.5).add(0.5).mul(sin(ux.mul(17).add(1.3)).mul(0.5).add(0.5)).mul(0.075).mul(this.burn);
    this.mat.emissiveNode = vec3(1, 0.3, 0.05).mul(smoothstep(float(0.075), float(0.0), uv().y.sub(rag))).mul(flick.mul(0.6).add(0.4)).mul(this.burn).mul(this.heat.mul(3).add(1.1));
    this.mat.opacityNode = tstep(rag, uv().y.add(0.0001)); this.mat.alphaTest = 0.5;
    const NE = this.NE = 30, eg = new THREE.PlaneGeometry(0.024, 0.024); this.eCol = uniform(new THREE.Color(1, 0.38, 0.08)); const em = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); em.colorNode = this.eCol.mul(this.heat.mul(2.5).add(1.6));
    this.embers = new THREE.InstancedMesh(eg, em, NE); this.embers.frustumCulled = false; this.embers.visible = false; this.embers.name = 'embers'; app.gfx.scene.add(this.embers); this.eP = new Float32Array(NE * 7); this.eNext = 0; this.eM = new THREE.Matrix4();
    // the seam: a rolled edge along the line where the cloth is sewn to the suit, and a clasp at each end of it
    const RS = this.RS = 6, sg = this.sgeo = new THREE.BufferGeometry(), si = []; for (let i = 0; i < NC - 1; i++) for (let k = 0; k < RS; k++) { const a = i * RS + k, b = i * RS + (k + 1) % RS, c = a + RS, d = b + RS; si.push(a, b, c, b, d, c); }
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NC * RS * 3), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NC * RS * 3), 3)); sg.setIndex(si);
    this.smat = new THREE.MeshStandardMaterial({ color: 0x1c3024, roughness: 0.7, side: THREE.DoubleSide }); this.seam = new THREE.Mesh(sg, this.smat); this.seam.frustumCulled = false; this.seam.castShadow = true; this.seam.visible = false; this.seam.name = 'cape seam'; app.gfx.scene.add(this.seam);
    this.kmat = new THREE.MeshStandardMaterial({ color: 0xc9a04c, roughness: 0.32, metalness: 0.9 }); const kg = new THREE.SphereGeometry(1, 14, 10);
    this.clasps = [0, 1].map(() => { const m = new THREE.Mesh(kg, this.kmat); m.scale.set(0.023, 0.023, 0.009); m.frustumCulled = false; m.castShadow = true; m.visible = false; m.name = 'cape clasp'; app.gfx.scene.add(m); return m; });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.name = 'cape'; app.gfx.scene.add(this.mesh);
    this.caps = new Float32Array(BODY.length * 7); this.hPrev = 1 / 90; this.wind = V(); this.back = V(); this.bx = this.bz = 0; this.by = 1e9; this.fix = 0;
  }

  /** which cut he wears: a key of CUTS, or '' for none */
  set(kind) {
    this.kind = CUTS[kind] ? kind : ''; const cut = this.cut = CUTS[this.kind] || null; this.fresh = true; this.anch = null; this._show(!!cut); this.eP.fill(0); if (!cut) return;
    this.cOut.value.setHex(cut.color); this.cIn.value.setHex(cut.lining); this.burn.value = this.kind === 'burn' ? 1 : 0; this.trim.value = cut.trim ? 1 : 0; if (cut.trim) this.cTrim.value.setHex(cut.trim);
    this.split = !!cut.split; this.slit.value = this.split ? 1 : 0; this.smat.color.setHex(cut.collar || cut.trim || cut.color); this.seamR = cut.collar ? 0.014 : 0.009; this.kmat.color.setHex(cut.trim || 0xc9a04c);
    this.geo.setIndex(this._index());
  }
  _show(on) { this.mesh.visible = on; this.seam.visible = on; this.embers.visible = on && this.kind === 'burn'; for (let k = 0; k < 2; k++) this.clasps[k].visible = on && !!this.cut?.clasp[k]; }
  _cutAt(i) { return this.split && i === this.NC / 2 - 1; }          /* the slit runs between the two middle columns */
  _index() {
    const idx = [], FC = this.FC, FR = this.FR, S = this.S, c0 = (this.NC / 2 - 1) * S, c1 = c0 + S, r0 = this.slitRow * S;
    for (let j = 0; j < FR - 1; j++) for (let i = 0; i < FC - 1; i++) { if (this.split && j >= r0 && i >= c0 && i < c1) continue; const a = j * FC + i, b = a + 1, c = a + FC, d = c + 1; idx.push(a, c, b, b, c, d); }
    return idx;
  }

  /* where the cloth is sewn on: points on the surface of the suit, found once in the rest pose by looking down on the shoulders, and the
     sizes of the cloth that follow from the length of that line */
  _sew(H) {
    const mesh = H.lods?.[0]?.find(m => !m.isEyes) || H.meshes?.find(m => !m.isEyes); if (!mesh?.skeleton) return false;
    const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, I = g.index, sk = mesh.skeleton, cut = this.cut, NC = this.NC, NR = this.NR;
    const head = sk.bones.findIndex(b => b.name === 'head'), isHead = v => { let bi = 0, bw = -1; for (let c = 0; c < 4; c++) { const w = SW.getComponent(v, c); if (w > bw) { bw = w; bi = SI.getComponent(v, c); } } return bi === head; };
    const hv = this._hv || (this._hv = (() => { const a = new Uint8Array(P.count); for (let v = 0; v < P.count; v++) a[v] = isHead(v) ? 1 : 0; return a; })());
    const ray = (ox, oy, oz, dx, dy, dz) => {
      let bt = 1e9, hit = null;
      for (let t = 0; t < I.count; t += 3) {
        const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (hv[a] && hv[b] && hv[c]) continue;
        const ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), e1x = P.getX(b) - ax, e1y = P.getY(b) - ay, e1z = P.getZ(b) - az, e2x = P.getX(c) - ax, e2y = P.getY(c) - ay, e2z = P.getZ(c) - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * inv; if (tt > 0 && tt < bt) { bt = tt; hit = [a, b, c, 1 - u - v, u, v]; }
      }
      return hit && { x: ox + dx * bt, y: oy + dy * bt, z: oz + dz * bt, tri: hit };
    };
    const bind = mesh.bindMatrix, anch = [], SX = 0.17, TM = 50, TE = 20; let len = 0, prev = null;
    for (let i = 0; i < NC; i++) {
      const u = cut.from + (cut.to - cut.from) * i / (NC - 1), uc = Math.min(1, Math.max(0, u)), over = Math.abs(u - uc), e = Math.abs(uc - 0.5) * 2;
      let th = (TM - (TM - TE) * e * e) * Math.PI / 180; if (over > 0) th = (TE - over / 0.12 * 70) * Math.PI / 180;          /* over the back of the neck it looks from behind and above, at the shoulder from above, past it from the front */
      const dy = Math.cos(th), dz = -Math.sin(th), h = ray(SX - 2 * SX * uc, 1.42 + dy * 0.4, -0.03 + dz * 0.4, 0, -dy, -dz); if (!h) return false;
      if (prev) len += Math.hypot(h.x - prev.x, h.y - prev.y, h.z - prev.z); prev = h;
      // the point rides on its triangle: gather the bones of the three corners, each with the point (and a point just outside it) in that bone's own frame
      const terms = new Map();
      for (let c = 0; c < 3; c++) { const v = h.tri[c], bw = h.tri[3 + c]; for (let k = 0; k < 4; k++) { const w = SW.getComponent(v, k) * bw; if (w <= 0) continue; const bi = SI.getComponent(v, k); terms.set(bi, (terms.get(bi) || 0) + w); } }
      let sum = 0; for (const w of terms.values()) sum += w; const list = [];
      for (const [bi, w] of terms) { const a = new THREE.Vector3(h.x, h.y, h.z).applyMatrix4(bind).applyMatrix4(sk.boneInverses[bi]), o = new THREE.Vector3(h.x, h.y + dy * 0.1, h.z + dz * 0.1).applyMatrix4(bind).applyMatrix4(sk.boneInverses[bi]); list.push({ bone: sk.bones[bi], w: w / sum, a, o }); }
      anch.push(list);
    }
    this.anch = anch; this.seamLen = len;
    // the body, in the frames of its bones
    this.body = []; for (const [name, a, b, r] of BODY) { const bi = sk.bones.findIndex(x => x.name === name); if (bi < 0) continue; this.body.push({ bone: sk.bones[bi], a: new THREE.Vector3(...a).applyMatrix4(bind).applyMatrix4(sk.boneInverses[bi]), b: new THREE.Vector3(...b).applyMatrix4(bind).applyMatrix4(sk.boneInverses[bi]), r }); }
    this._skinPick(mesh, P, SI, SW, sk, bind);
    // the cloth: sewn on at the length of the seam, at once half as wide again (gathered), and widening to the hem
    const seg = this.seg = cut.len / (NR - 1), wAt = this.wAt = j => (len * (1 + 0.55 * Math.min(1, j / 3)) + (cut.hem - 1.55 * len) * (j / (NR - 1))) / (NC - 1);
    const la = [], lb = [], lr = [], ls = [], lc = [], add = (a, b, rest, s, c) => { la.push(a * 3); lb.push(b * 3); lr.push(rest); ls.push(s); lc.push(c); }, id = (i, j) => j * NC + i;
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC; i++) add(id(i, j - 1), id(i, j), seg, 1, 0.04);                                                              /* down the cloth: cannot stretch, can bunch */
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC - 1; i++) if (!(this._cutAt(i) && j >= this.slitRow)) add(id(i, j), id(i + 1, j), wAt(j), 1, 0.06);       /* across: cannot stretch, folds freely */
    const nStruct = la.length;
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC - 1; i++) { if (this._cutAt(i) && j >= this.slitRow) continue; const d = Math.hypot((wAt(j) + wAt(j - 1)) / 2, seg); add(id(i, j - 1), id(i + 1, j), d, 0.55, 0.03); add(id(i + 1, j - 1), id(i, j), d, 0.55, 0.03); }          /* diagonals: it does not shear like a net */
    const nShear = la.length;
    for (let j = 2; j < NR; j++) for (let i = 0; i < NC; i++) add(id(i, j - 2), id(i, j), seg * 2, 0, 0.05);                                                          /* bending down the cloth: folds run straight */
    for (let j = 2; j < NR; j++) for (let i = 0; i < NC - 2; i++) { if ((this._cutAt(i) || this._cutAt(i + 1)) && j >= this.slitRow) continue; add(id(i, j), id(i + 2, j), wAt(j) * 2, 0, 0.16); }          /* bending across: soft, so that folds are round and not creased */
    this.la = new Uint16Array(la); this.lb = new Uint16Array(lb); this.lr = new Float32Array(lr); this.ls = new Float32Array(ls); this.lc = new Float32Array(lc); this.nStruct = nStruct; this.nShear = nShear;
    return true;
  }

  /* The capsules keep the cloth out of him roughly. What decides in the end is his real surface: a point of skin every two or three
     centimetres (shoulder armour and all), carried by the same bones as the drawn suit, with the direction it faces. */
  _skinPick(mesh, P, SI, SW, sk, bind) {
    const N = mesh.geometry.attributes.normal, out = /head|neck|hand|finger|thumb|index|middle|ring|pinky|foot|toe|ball/i, seen = new Set(), pick = [], used = new Map(), v = V(), n = V(), nm = new THREE.Matrix3().getNormalMatrix(bind);
    for (let i = 0; i < P.count; i++) {
      let b = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; b = SI.getComponent(i, k); } } if (out.test(sk.bones[b].name)) continue;
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = y > 1.12 ? 0.021 : 0.034, key = Math.round(x / c) + ',' + Math.round(y / c) + ',' + Math.round(z / c); if (seen.has(key)) continue; seen.add(key); pick.push(i);
    }
    const m = this.sN = pick.length, sv = this.sv = new Float32Array(m * 6), sb = this.sb = new Uint8Array(m * 4), sw = this.sw = new Float32Array(m * 4); this.sBones = [];
    for (let q = 0; q < m; q++) {
      const i = pick[q]; v.fromBufferAttribute(P, i).applyMatrix4(bind); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); sv.set([v.x, v.y, v.z, n.x, n.y, n.z], q * 6); let sum = 0; for (let k = 0; k < 4; k++) sum += SW.getComponent(i, k);
      for (let k = 0; k < 4; k++) { const b = SI.getComponent(i, k), w = SW.getComponent(i, k) / sum; if (!used.has(b)) { if (w <= 0) continue; used.set(b, this.sBones.length); this.sBones.push([sk.bones[b], sk.boneInverses[b]]); } sb[q * 4 + k] = used.get(b); sw[q * 4 + k] = w; }
    }
    this.sm = new Float32Array(this.sBones.length * 12); this.sp = new Float32Array(m * 6); this.sNext = new Int32Array(m); this.sHead = new Int32Array(1 << 15); this.sM = new THREE.Matrix4();
  }
  _skin() {
    const m = this.sN, sm = this.sm, sv = this.sv, sb = this.sb, sw = this.sw, sp = this.sp, M = this.sM, nx = this.sNext, hd = this.sHead;
    for (let b = 0; b < this.sBones.length; b++) { const e = M.multiplyMatrices(this.sBones[b][0].matrixWorld, this.sBones[b][1]).elements, o = b * 12; for (let r = 0; r < 3; r++) { sm[o + r * 4] = e[r]; sm[o + r * 4 + 1] = e[r + 4]; sm[o + r * 4 + 2] = e[r + 8]; sm[o + r * 4 + 3] = e[r + 12]; } }
    let x0 = 1e9, y0 = 1e9, z0 = 1e9; const w9 = this._w9 || (this._w9 = new Float32Array(12)), Q = 1 / 0.05;
    for (let q = 0; q < m; q++) {
      w9.fill(0); for (let k = 0; k < 4; k++) { const w = sw[q * 4 + k]; if (w <= 0) continue; const o = sb[q * 4 + k] * 12; for (let r = 0; r < 12; r++) w9[r] += sm[o + r] * w; }
      const i = q * 6, x = sv[i], y = sv[i + 1], z = sv[i + 2], a = sv[i + 3], b = sv[i + 4], c = sv[i + 5]; const X = sp[i] = w9[0] * x + w9[1] * y + w9[2] * z + w9[3], Y = sp[i + 1] = w9[4] * x + w9[5] * y + w9[6] * z + w9[7], Z = sp[i + 2] = w9[8] * x + w9[9] * y + w9[10] * z + w9[11];
      const A0 = w9[0] * a + w9[1] * b + w9[2] * c, B0 = w9[4] * a + w9[5] * b + w9[6] * c, C0 = w9[8] * a + w9[9] * b + w9[10] * c, l = 1 / (Math.sqrt(A0 * A0 + B0 * B0 + C0 * C0) || 1); sp[i + 3] = A0 * l; sp[i + 4] = B0 * l; sp[i + 5] = C0 * l; if (X < x0) x0 = X; if (Y < y0) y0 = Y; if (Z < z0) z0 = Z;
    }
    this.sx = x0 - 0.1; this.sy = y0 - 0.1; this.sz = z0 - 0.1; hd.fill(-1); for (let q = 0; q < m; q++) { const i = q * 6, k = ((sp[i] - this.sx) * Q | 0) & 31 | (((sp[i + 1] - this.sy) * Q | 0) & 31) << 5 | (((sp[i + 2] - this.sz) * Q | 0) & 31) << 10; nx[q] = hd[k]; hd[k] = q; }
  }
  /* lift points of cloth that are under his skin, or closer to it than `off`, back out along the way the skin faces */
  _lift(p, a, b, off, touch) {
    const sp = this.sp, nx = this.sNext, hd = this.sHead, Q = 1 / 0.05, R2 = 0.05 * 0.05, X = this.sx, Y = this.sy, Z = this.sz;
    for (let o = a * 3; o < b * 3; o += 3) {
      const x = p[o], y = p[o + 1], z = p[o + 2], cx = (x - X) * Q, cy = (y - Y) * Q, cz = (z - Z) * Q; if (cx < 0 || cy < 0 || cz < 0 || cx > 60 || cy > 60 || cz > 60) continue; const fx = cx | 0, fy = cy | 0, fz = cz | 0; let sum = 0, nX = 0, nY = 0, nZ = 0, hh = 0;
      for (let k = fz - 1; k < fz + 2; k++) for (let j = fy - 1; j < fy + 2; j++) for (let i = fx - 1; i < fx + 2; i++) for (let q = hd[i & 31 | (j & 31) << 5 | (k & 31) << 10]; q >= 0; q = nx[q]) {
        const e = q * 6, dx = x - sp[e], dy = y - sp[e + 1], dz = z - sp[e + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > R2) continue; let w = 1 - d2 / R2; w = w * w / (d2 + 1e-5); sum += w; nX += sp[e + 3] * w; nY += sp[e + 4] * w; nZ += sp[e + 5] * w; hh += (dx * sp[e + 3] + dy * sp[e + 4] + dz * sp[e + 5]) * w;
      }
      if (sum === 0) continue; const h = hh / sum; if (h >= off) continue; const l = Math.sqrt(nX * nX + nY * nY + nZ * nZ); if (l < sum * 0.3) continue; const c = (off - h) / l; p[o] = x + nX * c; p[o + 1] = y + nY * c; p[o + 2] = z + nZ * c; if (touch) touch[o / 3] = 1;
    }
  }

  /* this frame's seam and body, from the pose as it will be drawn */
  _pose() {
    const NC = this.NC, pin = this.pin, pn = this.pn;
    for (let i = 0; i < NC; i++) {
      let x = 0, y = 0, z = 0, ox = 0, oy = 0, oz = 0;
      for (const t of this.anch[i]) { A.copy(t.a).applyMatrix4(t.bone.matrixWorld); B.copy(t.o).applyMatrix4(t.bone.matrixWorld); x += A.x * t.w; y += A.y * t.w; z += A.z * t.w; ox += B.x * t.w; oy += B.y * t.w; oz += B.z * t.w; }
      const d = Math.hypot(ox - x, oy - y, oz - z) || 1, o = i * 3; pn[o] = (ox - x) / d; pn[o + 1] = (oy - y) / d; pn[o + 2] = (oz - z) / d;
      pin[o] = x + pn[o] * 0.007; pin[o + 1] = y + pn[o + 1] * 0.007; pin[o + 2] = z + pn[o + 2] * 0.007;          /* the cloth lies on the suit: its middle is 7 mm off the surface */
    }
    const cp = this.caps; let k = 0; for (const c of this.body) { A.copy(c.a).applyMatrix4(c.bone.matrixWorld); B.copy(c.b).applyMatrix4(c.bone.matrixWorld); cp[k] = A.x; cp[k + 1] = A.y; cp[k + 2] = A.z; cp[k + 3] = B.x - A.x; cp[k + 4] = B.y - A.y; cp[k + 5] = B.z - A.z; cp[k + 6] = c.r; k += 7; }
    this._skin();
  }

  /* hang it afresh: straight down from the seam, a little off his back, already in folds */
  _hang(p = this.p, q = this.q) {
    const NC = this.NC, NR = this.NR, pin = this.pin, pn = this.pn, seg = this.seg, mid = (NC - 1) / 2;
    A.set(pin[(NC - 1) * 3] - pin[0], 0, pin[(NC - 1) * 3 + 2] - pin[2]).normalize();          /* across his back, level */
    /* over a shoulder it starts outside the arm, so that it comes to lie on the sleeve and never under it */
    const cp = this.caps, cx = cp[0] + cp[3] / 2, cz = cp[2] + cp[5] / 2; B.set(cp[3], 0, cp[5]).normalize(); const side = this.side0 || (this.side0 = new Float32Array(NC)); for (let i = 0; i < NC; i++) { const l = ((pin[i * 3] - cx) * B.x + (pin[i * 3 + 2] - cz) * B.z) / 0.17, k = Math.max(0, Math.min(1, (Math.abs(l) - 0.45) / 0.5)); side[i] = Math.sign(l) * k * k * (3 - 2 * k); }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
      const o = (j * NC + i) * 3, a = i * 3, hx = pn[a], hz = pn[a + 2], hl = Math.hypot(hx, hz) || 1, out = 0.012 + 0.0035 * j + (j ? Math.sin(i * Math.PI / 2) * 0.012 * Math.min(1, j / 5) : 0), sd = side[i] * 0.24 * Math.min(1, j / 4), keep = 1 - 0.8 * Math.abs(side[i]), wide = (i - mid) * Math.max(0, this.wAt(j) * 0.5 - this.wAt(0)) * Math.min(1, j / 6) * 0.5;
      p[o] = q[o] = pin[a] + (j ? hx / hl * out * keep + A.x * wide + B.x * sd : 0); p[o + 1] = q[o + 1] = pin[a + 1] - seg * j * 0.985; p[o + 2] = q[o + 2] = pin[a + 2] + (j ? hz / hl * out * keep + A.z * wide + B.z * sd : 0);
    }
    if (p !== this.p) return; this.pin0.set(pin); this.nr.fill(0); this.touch.fill(0);
  }
  /* how much of it hangs in front of his chest, where a cape has no business (0 to 1) */
  _astray(back, pl = 0) { const NC = this.NC, NR = this.NR, p = this.p, cp = this.caps, x = cp[0] + cp[3] / 2, z = cp[2] + cp[5] / 2; let n = 0, m = 0, a = 0, b = 0; const bl = 1 / (Math.hypot(cp[3], cp[5]) || 1), bx = cp[3] * bl, bz = cp[5] * bl;
    for (let j = 6; j < NR; j += 2) for (let i = 1; i < NC - 1; i++) { const o = (j * NC + i) * 3, s = this.side0?.[i] || 0; if (Math.abs(s) > 0.6) { b++; if (((p[o] - x) * bx + (p[o + 2] - z) * bz) * Math.sign(s) < 0.2) a++;          /* what hangs over a shoulder belongs outside the arm */ continue; } m++; if ((p[o] - x) * back.x + (p[o + 2] - z) * back.z < -0.06) n++; } return Math.max(m ? n / m : 0, b && pl < 9 ? a / b * 0.6 : 0); }

  frame(dt) {
    const cut = this.cut, H = this.app.hero, pl = this.app.player;
    if (H?.lines) { const want = this.lines ? 0.35 + 4.2 * Math.min(1, pl.speed / 85) : 0; H.lines.value += (want - H.lines.value) * Math.min(1, dt * 4); }          /* THUNDERHEAD: its lines brighten with speed */
    if (!cut || !H?.bones?.neck || !H.root.visible) { if (this.mesh.visible) this._show(false); return; }
    if (!this.anch && !this._sew(H)) { if (this.mesh.visible) this._show(false); return; }
    if (!this.mesh.visible) { this._show(true); this.fresh = true; }
    H.root.updateMatrixWorld(true);          /* the pose is final here: nothing moves a bone after this in the frame */
    const NC = this.NC, NR = this.NR, n = this.n, p = this.p, q = this.q, pin = this.pin, pin0 = this.pin0;
    this._pose();
    H.bones.neck.getWorldPosition(C); const moved = this.last.distanceTo(C), jump = this.fresh || moved > 3 + pl.speed * Math.min(dt, 0.05) * 2;
    if (jump) { this.fresh = false; this.last.copy(C); this._hang(); const f0 = (pl.view || pl.pos).y; let g0 = this.app.solids.groundAt(C.x, C.z); if (g0 > f0 + 0.25) g0 = pl.mode === 'ground' ? f0 : -1e9; this.wind.set(0, 0, 0); this.hPrev = 1 / 60; for (let k = 0; k < 30; k++) { this._draw(); this._step(1 / 60, 1, k / 60, 0, g0 + 0.02); }          /* it has been hanging there all along: let it fall into its folds before anybody sees it */ this._draw(); return; }
    if (dt <= 0) { this.last.copy(C); for (let o = 0; o < NC * 3; o++) p[o] = q[o] = pin0[o] = pin[o]; this._draw(); return; }
    if (this.app.debug?.capeDt) dt = this.app.debug.capeDt;          /* tests: the cloth at another frame rate */
    dt = Math.max(1 / 240, Math.min(dt, 1 / 20));          /* a sliver of a frame (the browser sends one now and then) counts as a short one: the step after it would otherwise blow small corrections up into a fling */
    // the cloth is carried along with him: what moves it is the air going past, and a small part of his own starts and stops
    { let mx = C.x - this.last.x, my = C.y - this.last.y, mz = C.z - this.last.z; this.last.copy(C); const keep = Math.min(0.3, 0.014 / (moved || 1)), r = 1 - keep; mx *= r; my *= r; mz *= r; for (let o = NC * 3; o < n * 3; o += 3) { p[o] += mx; q[o] += mx; p[o + 1] += my; q[o + 1] += my; p[o + 2] += mz; q[o + 2] += mz; } for (let o = 0; o < NC * 3; o += 3) { pin0[o] += mx; pin0[o + 1] += my; pin0[o + 2] += mz; } }
    // and it turns with him: a quick turn would otherwise leave it in front of his chest
    { const sx = pin[(NC - 1) * 3] - pin[0], sz = pin[(NC - 1) * 3 + 2] - pin[2], ox = pin0[(NC - 1) * 3] - pin0[0], oz = pin0[(NC - 1) * 3 + 2] - pin0[2]; let da = Math.atan2(ox * sz - oz * sx, ox * sx + oz * sz); if (Math.abs(da) > 0.02) { da *= Math.abs(da) > 0.3 ? 1 : 0.5; const c = Math.cos(da), s = Math.sin(da); for (let o = NC * 3; o < n * 3; o += 3) { let x = p[o] - C.x, z = p[o + 2] - C.z; p[o] = C.x + x * c - z * s; p[o + 2] = C.z + x * s + z * c; x = q[o] - C.x; z = q[o + 2] - C.z; q[o] = C.x + x * c - z * s; q[o + 2] = C.z + x * s + z * c; } for (let o = 0; o < NC * 3; o += 3) { const x = pin0[o] - C.x, z = pin0[o + 2] - C.z; pin0[o] = C.x + x * c - z * s; pin0[o + 2] = C.z + x * s + z * c; } } }
    const steps = dt > 1 / 50 ? 2 : 1, h = dt / steps, t = this.app.time || 0, sp = pl.speed || 0, air = pl.mode === 'air';
    // the air: his own speed, a breeze that comes and goes, and under a hover the wash that makes it billow
    const gust = 0.6 + 0.35 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1.7), hov = air ? Math.max(0, 1 - sp / 12) : 0, W = this.wind;
    W.set(Math.sin(t * 0.53) * gust - pl.vel.x, hov * (0.8 + 0.6 * Math.sin(t * 1.3)) - pl.vel.y, Math.sin(t * 0.41 + 0.6) * gust - pl.vel.z);
    const back = this.back.set(this.pn[Math.floor(NC / 2) * 3], 0, this.pn[Math.floor(NC / 2) * 3 + 2]).normalize(); W.addScaledVector(back, hov * (4.5 + 2 * Math.sin(t * 0.9 + 1) * Math.sin(t * 0.37)));
    const feet = (pl.view || pl.pos).y; let gy = this.app.solids.groundAt(C.x, C.z); if (gy > feet + 0.25) gy = pl.mode === 'ground' ? feet : -1e9;          /* a car or a roof edge beside him is not the floor under his cape */ gy += 0.02;
    /* a long fall throws it over his head: above the shoulders it is drawn to the back, and if it still comes down in front of him it is brought round */
    this.bx = back.x; this.bz = back.z; this.by = C.y + 0.02;
    if (this.fix > 0) { this.fix -= dt; const tg = this.tg || (this.tg = new Float32Array(n * 3)); this._hang(tg, tg); const k = 1 - Math.exp(-dt * 13); for (let o = NC * 3; o < n * 3; o++) { const d = (tg[o] - p[o]) * k; p[o] += d; q[o] += d; } }
    else if (sp < 30) { this.stray = this._astray(back, sp) > 0.3 ? (this.stray || 0) + dt : 0; if (this.stray > 0.12) { this.stray = 0; this.fix = 0.4; } } else this.stray = 0;
    for (let s = 0; s < steps; s++) this._step(h, (s + 1) / steps, t + s * h, sp, gy);
    pin0.set(pin);
    this.heat.value = this.app.powers?.firing ? Math.min(1, this.heat.value + dt * 2.5) : Math.max(0, this.heat.value - dt / 7);
    if (this.kind === 'burn') this._embers(dt, t, back);
    this._draw();
  }

  _step(h, f, t, sp, gy) {
    const NC = this.NC, NR = this.NR, n = this.n, p = this.p, q = this.q, nr = this.nr, pin = this.pin, pin0 = this.pin0, W = this.wind, touch = this.touch;
    const rate = Math.min(2, h / this.hPrev), damp = Math.exp(-1.3 * h) * rate, hh = h * h, ih = 1 / h, wx = W.x, wy = W.y, wz = W.z, flut = 0.15 + Math.min(4, sp * 0.07), om = 4.5 + Math.min(9, sp * 0.11), wl = Math.hypot(wx, wy, wz), wn = wl > 14 ? 14 / wl : 1, wt = wl > 100 ? 100 / wl : 1;          /* the push on the face of the cloth stops growing at a gale: past that it only streams */ this.hPrev = h;
    for (let j = 1; j < NR; j++) {
      const down = j / NR;
      for (let i = 0; i < NC; i++) {
        const o = (j * NC + i) * 3, x = p[o], y = p[o + 1], z = p[o + 2]; let vx = x - q[o], vy = y - q[o + 1], vz = z - q[o + 2];
        if (touch[j * NC + i]) { vx *= 0.55; vy *= 0.55; vz *= 0.55; }          /* cloth lying on him drags on him */
        // the air pushes on the face of the cloth, hardly at all along it
        const nx = nr[o], ny = nr[o + 1], nz = nr[o + 2], rx = wx - vx * ih * rate, ry = wy - vy * ih * rate, rz = wz - vz * ih * rate, an = (rx * nx + ry * ny + rz * nz) * wn;
        let push = 0.12 * an * Math.abs(an) + 0.25 * an; if (push > 40) push = 40; else if (push < -40) push = -40; push += Math.sin(t * om + i * 0.55 + j * 0.42) * flut * down;
        const along = 0.25 * wt, up = y > this.by ? Math.min(1, (y - this.by) * 6) * 34 : 0, ax = nx * push + rx * along + this.bx * up, ay = -9.8 + ny * push + ry * along, az = nz * push + rz * along + this.bz * up;
        p[o] = x + vx * damp + ax * hh; p[o + 1] = y + vy * damp + ay * hh; p[o + 2] = z + vz * damp + az * hh; q[o] = x; q[o + 1] = y; q[o + 2] = z;
      }
    }
    for (let o = 0; o < NC * 3; o++) p[o] = q[o] = pin0[o] + (pin[o] - pin0[o]) * f;          /* the seam, where his suit is at this moment */
    const la = this.la, lb = this.lb, lr = this.lr, ls = this.ls, lc = this.lc, top = NC * 3, nS = this.nStruct, nH = this.nShear, nL = la.length, cp = this.caps, nc = this.body.length * 7, seg = this.seg;
    const was = this.was && this.was.length === touch.length ? this.was : (this.was = new Uint8Array(touch.length)); was.set(touch); touch.fill(0);
    /* a box round each body shape, so that a point of cloth nowhere near it costs six comparisons and no more */
    const cb = this.cbox && this.cbox.length === nc ? this.cbox : (this.cbox = new Float32Array(nc));
    for (let k = 0; k < nc; k += 7) { const ax = cp[k], ay = cp[k + 1], az = cp[k + 2], bx = cp[k + 3], by = cp[k + 4], bz = cp[k + 5], R = cp[k + 6] + THICK; cb[k] = (bx < 0 ? ax + bx : ax) - R; cb[k + 1] = (bx > 0 ? ax + bx : ax) + R; cb[k + 2] = (by < 0 ? ay + by : ay) - R; cb[k + 3] = (by > 0 ? ay + by : ay) + R; cb[k + 4] = (bz < 0 ? az + bz : az) - R; cb[k + 5] = (bz > 0 ? az + bz : az) + R; cb[k + 6] = 1 / (bx * bx + by * by + bz * bz || 1e-9); }
    for (let it = 0; it < 4; it++) {
      const end = it & 1 ? nS : nL;          /* the threads on every pass, the diagonals and the bending on every other */
      for (let l = 0; l < end; l++) {
        const a = la[l], b = lb[l], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d2 = dx * dx + dy * dy + dz * dz, r2 = lr[l] * lr[l], k = d2 > r2 ? ls[l] : lc[l]; if (k === 0) continue;
        const c = (d2 - r2) / (d2 + r2) * k;          /* (d - rest) / d without the root: the same for a small error, and gentler for a big one */ if (a < top) { p[b] -= dx * c; p[b + 1] -= dy * c; p[b + 2] -= dz * c; } else { const c2 = c * 0.5; p[a] += dx * c2; p[a + 1] += dy * c2; p[a + 2] += dz * c2; p[b] -= dx * c2; p[b + 1] -= dy * c2; p[b + 2] -= dz * c2; }
      }
      // no thread is longer than it is: nothing is further from its place on the seam than the cloth between them
      for (let j = 1; j < NR; j++) { const max = seg * j * 1.015; for (let i = 0; i < NC; i++) { const o = (j * NC + i) * 3, a = i * 3, dx = p[o] - p[a], dy = p[o + 1] - p[a + 1], dz = p[o + 2] - p[a + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > max * max) { const c = max / Math.sqrt(d2); p[o] = p[a] + dx * c; p[o + 1] = p[a + 1] + dy * c; p[o + 2] = p[a + 2] + dz * c; } } }
      if (!(it & 1) || this.fix > 0.12) continue;
      // his body and the ground
      for (let j = 1; j < NR; j++) {
        const ease = j < 4 ? 0.012 * (1 - j / 4) : 0;          /* right under the seam the cloth is already on him */
        for (let i = 0; i < NC; i++) {
          if (it === 1 && !was[j * NC + i]) continue;          /* the pass in the middle only for cloth that lay on him a moment ago; the last pass is for all of it */
          const o = (j * NC + i) * 3; let x = p[o], y = p[o + 1], z = p[o + 2], hit = 0;
          for (let k = 0; k < nc; k += 7) {
            if (x < cb[k] || x > cb[k + 1] || y < cb[k + 2] || y > cb[k + 3] || z < cb[k + 4] || z > cb[k + 5]) continue;
            const ax = cp[k], ay = cp[k + 1], az = cp[k + 2], bx = cp[k + 3], by = cp[k + 4], bz = cp[k + 5], R = cp[k + 6] + THICK - ease, px = x - ax, py = y - ay, pz = z - az;
            let u = (px * bx + py * by + pz * bz) * cb[k + 6]; if (u < 0) u = 0; else if (u > 1) u = 1;
            const dx = px - bx * u, dy = py - by * u, dz = pz - bz * u, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-6, c = (R - d) / d; x += dx * c; y += dy * c; z += dz * c; hit = 1; }
          }
          if (y < gy) { y = gy; hit = 1; }
          if (hit) { p[o] = x; p[o + 1] = y; p[o + 2] = z; touch[j * NC + i] = 1; }
        }
      }
      if (it === 3 || it === 1) for (let j = 1; j < NR; j++) this._lift(p, j * NC, j * NC + NC, 0.006 + Math.min(4, j) * 0.002, touch);          /* and off his real surface */
    }
    // cloth that has all but stopped, stops: no shivering at rest
    for (let o = NC * 3; o < n * 3; o += 3) { const dx = p[o] - q[o], dy = p[o + 1] - q[o + 1], dz = p[o + 2] - q[o + 2]; if (dx * dx + dy * dy + dz * dz < 4e-9) { p[o] = q[o]; p[o + 1] = q[o + 1]; p[o + 2] = q[o + 2]; } }
  }

  _embers(dt, t, back) {
    const e = this.eP, N = this.NE, M = this.eM, p = this.p, NC = this.NC, NR = this.NR; this.eNext -= dt * (7 + 34 * this.heat.value);
    for (let k = 0; k < N; k++) {
      const o = k * 7;
      if (e[o + 6] <= 0 && this.eNext < 0) { this.eNext += 1; const s = ((NR - 1) * NC + Math.floor(Math.random() * NC)) * 3; e[o] = p[s]; e[o + 1] = p[s + 1] + 0.04; e[o + 2] = p[s + 2]; e[o + 3] = (Math.random() - 0.5) * 0.5 + back.x * 0.25; e[o + 4] = 0.35 + Math.random() * 0.8; e[o + 5] = (Math.random() - 0.5) * 0.5 + back.z * 0.25; e[o + 6] = 0.7 + Math.random() * 0.9; }
      if (e[o + 6] > 0) { e[o + 6] -= dt; e[o] += e[o + 3] * dt + Math.sin(t * 5 + k) * 0.25 * dt; e[o + 1] += e[o + 4] * dt; e[o + 2] += e[o + 5] * dt + Math.cos(t * 4.3 + k * 2) * 0.25 * dt; const sc = Math.max(0, Math.min(1, e[o + 6] * 1.6)) * (0.6 + 0.4 * Math.sin(t * 20 + k)); M.makeRotationY(k + t * 2); M.scale(A.set(sc, sc, sc)); M.setPosition(e[o], e[o + 1], e[o + 2]); } else { M.makeScale(0, 0, 0); }
      this.embers.setMatrixAt(k, M);
    }
    this.embers.instanceMatrix.needsUpdate = true;
  }

  /* the sheet as it is drawn: its normals, then a finer, rounder sheet through the simulated points, then the seam and the clasps */
  _draw() {
    const NC = this.NC, NR = this.NR, S = this.S, p = this.p, nr = this.nr, FC = this.FC, FR = this.FR, fp = this.fp, fnr = this.fnr, half = NC / 2, split = this.split, sr = this.slitRow;
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
      let i0 = i > 0 ? i - 1 : i, i1 = i < NC - 1 ? i + 1 : i; if (split && j >= sr) { if (i === half - 1) i1 = i; if (i === half) i0 = i; }
      const o = (j * NC + i) * 3, a = (j * NC + i0) * 3, b = (j * NC + i1) * 3, c = ((j > 0 ? j - 1 : j) * NC + i) * 3, d = ((j < NR - 1 ? j + 1 : j) * NC + i) * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[c], vy = p[d + 1] - p[c + 1], vz = p[d + 2] - p[c + 2];
      let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nr[o] = nx / l; nr[o + 1] = ny / l; nr[o + 2] = nz / l;
    }
    if (S === 1) { fp.set(p); fnr.set(nr); }
    else {
      // finer across, then finer down: a smooth curve through four neighbours, which stops at the edges and at the slit
      const m = this.mid, tap = (src, a, b, c, d, dst, o, k) => { dst[o] = (-src[a + k] + 9 * src[b + k] + 9 * src[c + k] - src[d + k]) / 16; };
      for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
        const s = (j * NC + i) * 3, o = (j * FC + i * 2) * 6; m[o] = p[s]; m[o + 1] = p[s + 1]; m[o + 2] = p[s + 2]; m[o + 3] = nr[s]; m[o + 4] = nr[s + 1]; m[o + 5] = nr[s + 2];
        if (i === NC - 1) continue; const cutHere = split && j >= sr, lo = cutHere && i >= half ? half : 0, hi = cutHere && i < half ? half - 1 : NC - 1, o2 = o + 6;
        if (cutHere && i === half - 1) { for (let k = 0; k < 3; k++) { m[o2 + k] = (p[s + k] + p[s + 3 + k]) / 2; m[o2 + 3 + k] = nr[s + k]; } continue; }          /* in the slit: nothing is drawn there */
        const a = (j * NC + Math.max(lo, i - 1)) * 3, d = (j * NC + Math.min(hi, i + 2)) * 3; for (let k = 0; k < 3; k++) { tap(p, a, s, s + 3, d, m, o2 + k, k); tap(nr, a, s, s + 3, d, m, o2 + 3 + k, k); }
      }
      for (let j = 0; j < NR; j++) for (let i = 0; i < FC; i++) {
        const s = (j * FC + i) * 6, o = (j * 2 * FC + i) * 3; fp[o] = m[s]; fp[o + 1] = m[s + 1]; fp[o + 2] = m[s + 2]; fnr[o] = m[s + 3]; fnr[o + 1] = m[s + 4]; fnr[o + 2] = m[s + 5];
        if (j === NR - 1) continue; const a = (Math.max(0, j - 1) * FC + i) * 6, b = s + FC * 6, d = (Math.min(NR - 1, j + 2) * FC + i) * 6, o2 = o + FC * 3;
        for (let k = 0; k < 3; k++) { fp[o2 + k] = (-m[a + k] + 9 * m[s + k] + 9 * m[b + k] - m[d + k]) / 16; fnr[o2 + k] = (-m[a + 3 + k] + 9 * m[s + 3 + k] + 9 * m[b + 3 + k] - m[d + 3 + k]) / 16; }
      }
    }
    this._lift(fp, FC, FC * FR, 0.0055, null);          /* what is drawn between the points of the cloth stays off him too */
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
    // the seam: a roll lying on the suit along the pinned edge
    const pin = this.pin, pn = this.pn, RS = this.RS, sp = this.sgeo.attributes.position.array, sn = this.sgeo.attributes.normal.array, r = this.seamR;
    for (let i = 0; i < NC; i++) {
      const o = i * 3, a = Math.max(0, i - 1) * 3, b = Math.min(NC - 1, i + 1) * 3; A.set(pin[b] - pin[a], pin[b + 1] - pin[a + 1], pin[b + 2] - pin[a + 2]).normalize(); B.set(pn[o], pn[o + 1], pn[o + 2]); T.crossVectors(A, B).normalize(); B.crossVectors(T, A).normalize();
      const end = i === 0 || i === NC - 1 ? 0.55 : 1;
      for (let k = 0; k < RS; k++) { const an = k / RS * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), w = (i * RS + k) * 3, nx = B.x * c + T.x * s, ny = B.y * c + T.y * s, nz = B.z * c + T.z * s; sp[w] = pin[o] + B.x * (r * 0.5 - 0.007) + nx * r * end; sp[w + 1] = pin[o + 1] + B.y * (r * 0.5 - 0.007) + ny * r * end; sp[w + 2] = pin[o + 2] + B.z * (r * 0.5 - 0.007) + nz * r * end; sn[w] = nx; sn[w + 1] = ny; sn[w + 2] = nz; }
    }
    this.sgeo.attributes.position.needsUpdate = true; this.sgeo.attributes.normal.needsUpdate = true;
    for (let k = 0; k < 2; k++) { const m = this.clasps[k]; if (!m.visible) continue; const o = (k ? NC - 1 : 0) * 3; B.set(pn[o], pn[o + 1], pn[o + 2]); m.position.set(pin[o] + B.x * 0.006, pin[o + 1] + B.y * 0.006, pin[o + 2] + B.z * 0.006); m.quaternion.setFromUnitVectors(A.set(0, 0, 1), B); }
  }

  /** for tests: how far the top of the cloth is from the suit, and how the cloth lies against the body (m) */
  probe() {
    if (!this.anch || !this.mesh.visible) return null; const NC = this.NC, NR = this.NR, p = this.p, pin = this.pin, pn = this.pn, cp = this.caps, nc = this.body.length * 7; let gap = 0, inside = 0, deep = 0, bad = 0, stretch = 0, where = '';
    for (let i = 0; i < NC; i++) { const o = i * 3, d = Math.hypot(p[o] - (pin[o] - pn[o] * 0.007), p[o + 1] - (pin[o + 1] - pn[o + 1] * 0.007), p[o + 2] - (pin[o + 2] - pn[o + 2] * 0.007)); if (d > gap) gap = d; }
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC; i++) {
      const o = (j * NC + i) * 3; if (!isFinite(p[o] + p[o + 1] + p[o + 2])) { bad++; continue; }
      const a = i * 3, far = Math.hypot(p[o] - p[a], p[o + 1] - p[a + 1], p[o + 2] - p[a + 2]) / (this.seg * j); if (j >= 8 && far > stretch) stretch = far;
      const ease = j < 4 ? 0.012 * (1 - j / 4) : 0;
      for (let k = 0; k < nc; k += 7) { const bx = cp[k + 3], by = cp[k + 4], bz = cp[k + 5], px = p[o] - cp[k], py = p[o + 1] - cp[k + 1], pz = p[o + 2] - cp[k + 2]; let u = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz); u = u < 0 ? 0 : u > 1 ? 1 : u; const d = Math.hypot(px - bx * u, py - by * u, pz - bz * u) - cp[k + 6] + ease; if (d < 0) { inside++; if (-d > deep) { deep = -d; where = this.body[k / 7].bone.name + ' row ' + j; } } }
    }
    return { gapAtSeam: gap, pointsInsideBody: inside, deepest: deep, notNumbers: bad, stretch, where, grid: [NC, NR], seam: this.seamLen };
  }
}
