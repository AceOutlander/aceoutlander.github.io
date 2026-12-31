// The people in the seats of the Harrow Bowl. Far away each is a small jointed figure (one instanced draw per block of
// seats) that sits, gets up, claps, throws its arms up and does the wave, all in the vertex shader. The few hundred
// nearest to the camera are the same scanned people who walk the streets, drawn from a table of their own, so somebody
// he lands next to has a face. Both take the same seat, the same shirt and the same mood.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, vec3, float, mix, smoothstep, step, sin, cos, abs, time, exp, normalLocal, max, distance } from 'three/tsl';

const PW = 5, FPS = 30, NEAR = 500, REACH = 34, h = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const MOOD = { calm: 0, clap: 1, cheer: 2, boo: 3, fear: 4, sway: 5 };
const ACTS = [['sit', 'sit', 'sit', 'sit', 'sit', 'sit'], ['clap', 'sit', 'clap', 'cheer_a', 'sit', 'clap'], ['cheer_a', 'cheer_b', 'cheer_c', 'wave_b', 'clap', 'cheer_a'], ['refuse', 'talk_angry', 'idle_angry', 'sit', 'refuse', 'point'], ['scared', 'hands_up', 'scared', 'idle_nervous', 'cower', 'scared'], ['wave_b', 'cheer_a', 'wave', 'clap', 'film', 'cheer_c']];
const SKIN = [[0.5, 0.31, 0.22], [0.42, 0.25, 0.17], [0.24, 0.13, 0.08], [0.55, 0.36, 0.27], [0.13, 0.07, 0.045]], HAIR = [[0.03, 0.02, 0.015], [0.1, 0.055, 0.025], [0.26, 0.17, 0.07], [0.015, 0.012, 0.01], [0.3, 0.29, 0.28]];

// the little figure: seated, standing, and standing with the arms up
function figure() {
  const P = [], U = [], R = [], N = [], T = [], I = []; const box = (part, a, b, c) => {          /* a, b, c: [centre, half size, turn round x] in the three poses */
    const n0 = P.length / 3, F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]; for (const f of F) { const u = f[0] ? [0, 0, 1] : [1, 0, 0], v = f[1] ? [0, 0, 1] : [0, 1, 0], s = P.length / 3; for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { [a, b, c].forEach(([o, e, r, tp = 1], i) => { const t = [f[0] + u[0] * q + v[0] * w, f[1] + u[1] * q + v[1] * w, f[2] + u[2] * q + v[2] * w], k = t[1] < 0 ? tp : 1; let x = t[0] * e[0] * k, y = t[1] * e[1], z = t[2] * e[2] * k; const cs = Math.cos(r), sn = Math.sin(r); [P, U, R][i].push(o[0] + x, o[1] + y * cs - z * sn, o[2] + y * sn + z * cs); }); { const r = part === 1 ? [0.5, 0.25, 0.8] : [0.8, 0.12, 0.8], nx = f[0] + (u[0] * q + v[0] * w) * r[0], ny = f[1] + (u[1] * q + v[1] * w) * r[1], nz = f[2] + (u[2] * q + v[2] * w) * r[2], l = Math.hypot(nx, ny, nz); N.push(nx / l, ny / l, nz / l); } T.push(part); } const flip = f[0] + f[1] + f[2] > 0 !== (f[0] !== 0) !== (f[1] !== 0); I.push(...(flip ? [s, s + 1, s + 2, s, s + 2, s + 3] : [s, s + 2, s + 1, s, s + 3, s + 2])); } void n0; };
  // a head is round
  const blob = (part, a, b, c, rings) => { const n = 7, s0 = P.length / 3; for (const [h0, w] of rings) for (let k = 0; k <= n; k++) { const an = k / n * 6.2832, tx = Math.sin(an) * w, tz = Math.cos(an) * w; [a, b, c].forEach(([o, e, r], i) => { const y = h0 * e[1], z = tz * e[2], cs = Math.cos(r), sn = Math.sin(r); [P, U, R][i].push(o[0] + tx * e[0], o[1] + y * cs - z * sn, o[2] + y * sn + z * cs); }); const l = Math.hypot(tx, h0 * 0.9, tz) || 1; N.push(tx / l, h0 * 0.9 / l, tz / l); T.push(part); } for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < n; k++) { const q = s0 + r * (n + 1) + k, w = q + n + 1; I.push(q, q + 1, w + 1, q, w + 1, w); } };
  const HEAD = [[-1.35, 0.55], [-1, 0.6], [-0.75, 0.82], [0.1, 1], [0.8, 0.8], [1, 0.1]], CAP = [[-1.5, 0.9], [-0.2, 1.06], [0.6, 0.85], [1, 0.05]];
  box(1, [[0, 0.78, -0.06], [0.2, 0.28, 0.115], -0.06, 0.78], [[0, 1.2, 0], [0.2, 0.28, 0.115], 0, 0.78], [[0, 1.2, 0], [0.2, 0.28, 0.115], 0, 0.78]);
  blob(2, [[0, 1.2, -0.03], [0.083, 0.125, 0.1], 0], [[0, 1.63, 0.015], [0.083, 0.125, 0.1], 0], [[0, 1.63, 0], [0.083, 0.125, 0.1], -0.2], HEAD); blob(4, [[0, 1.275, -0.052], [0.092, 0.072, 0.1], -0.25], [[0, 1.705, -0.007], [0.092, 0.072, 0.1], -0.25], [[0, 1.7, -0.035], [0.092, 0.072, 0.1], -0.45], CAP);
  for (const s of [-1, 1]) {
    box(5, [[s * 0.245, 0.88, -0.04], [0.05, 0.15, 0.055], 0.25], [[s * 0.25, 1.3, 0], [0.05, 0.15, 0.055], 0.05], [[s * 0.255, 1.6, 0.02], [0.05, 0.15, 0.055], 0.05]); box(6, [[s * 0.2, 0.72, 0.13], [0.04, 0.14, 0.04], 1.25], [[s * 0.25, 1.02, 0.04], [0.04, 0.14, 0.04], 0.25], [[s * 0.26, 1.9, 0.03], [0.04, 0.15, 0.04], 0]);
    box(0, [[s * 0.105, 0.5, 0.17], [0.085, 0.24, 0.085], Math.PI / 2], [[s * 0.1, 0.68, 0], [0.085, 0.24, 0.085], 0], [[s * 0.1, 0.68, 0], [0.085, 0.24, 0.085], 0]); box(0, [[s * 0.105, 0.26, 0.38], [0.06, 0.24, 0.07], 0.04], [[s * 0.1, 0.24, 0], [0.06, 0.24, 0.07], 0], [[s * 0.1, 0.24, 0], [0.06, 0.24, 0.07], 0]);
  }
  const g = new THREE.BufferGeometry(), S = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); S('position', P, 3); S('pu', U, 3); S('pr', R, 3); S('normal', N, 3); S('part', T, 1); g.setIndex(I); return g;
}

export class Stands {
  // groups: { name: [{ x, y, z, yaw, side }] } in the world; side -1 or 1 says whose end it is
  constructor(app, bowl) {
    this.app = app; this.bowl = bowl; this.U = { fill: uniform(0), home: uniform(0), away: uniform(0), wave: uniform(-9), fear: uniform(0), near: uniform(new THREE.Vector4(0, -999, 0, 0)), jump: uniform(1), beat: uniform(0) }; this.mood = [0, 0]; this.moodT = [0, 0]; this.fill = 0; this.on = false; this.t = 0; this.shirts = [[0.05, 0.16, 0.4], [0.45, 0.04, 0.03]];
    this.root = new THREE.Group(); this.root.name = 'stands'; this.root.visible = false; app.gfx.scene.add(this.root); this.parts = []; this.fig = figure(); this.mat = this._mat();
    const L = bowl.seats.map((s, i) => { const x = s.x + bowl.x, z = s.z + bowl.z, r = h(i, 3), side = s.x > 0 ? 1 : -1, a = Math.atan2(s.z / bowl.B, s.x / bowl.A); return { x, y: s.y, z, yaw: s.yaw, r, side: Math.abs(s.x) < 24 ? (h(i, 9) < 0.75 ? -1 : side) : side, a, sec: Math.floor(s.i / 12), g: 0, i }; }); this.seats = L; this.floor = [];
    for (let n = 0; n < 8; n++) this._part(L.filter(s => s.sec === n), 0); this._nearInit();
  }
  // people standing on the pitch in front of a stage
  setFloor(list) { for (const p of this.parts.filter(p => p.g === 1)) { p.m.removeFromParent(); p.m.geometry.dispose(); } this.parts = this.parts.filter(p => p.g !== 1); this.floor = list.map((s, i) => ({ ...s, r: h(i, 5), side: -1, a: 0, g: 1, i: 20000 + i })); if (this.floor.length) this._part(this.floor, 1); this._slow = 0; }

  _shirt(s) { const q = h(s.i, 11), own = this.app; void own; if (q < (this.share || 0.55)) return s.side < 0 ? 0 : 1; return 2 + Math.floor(h(s.i, 13) * 8); }
  _colour(k) { return k < 2 ? this.shirts[k] : [[0.5, 0.5, 0.48], [0.03, 0.03, 0.035], [0.12, 0.13, 0.15], [0.28, 0.2, 0.12], [0.06, 0.09, 0.16], [0.3, 0.3, 0.32], [0.2, 0.05, 0.09], [0.09, 0.16, 0.1]][k - 2]; }
  _part(L, g) {
    const geo = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(this.fig.attributes)) geo.setAttribute(k, this.fig.attributes[k]); geo.setIndex(this.fig.index); const n = L.length, W = 19, F = new Float32Array(n * W), box = new THREE.Box3(), v = new THREE.Vector3(); L.forEach((s, i) => {
      F.set([s.x, s.y, s.z, s.yaw], i * W); const sk = SKIN[Math.floor(h(s.i, 21) * SKIN.length)], hr = HAIR[Math.floor(h(s.i, 23) * HAIR.length)], p = 0.02 + h(s.i, 25) * 0.09; F.set([sk[0], sk[1], sk[2], s.r, p * 0.8, p * 0.9, p * (1 + h(s.i, 27)), s.side, hr[0], hr[1], hr[2]], i * W + 4); box.expandByPoint(v.set(s.x, s.y, s.z)); });
    /* one interleaved buffer: a card allows eight vertex buffers, and the figure itself takes five */
    const ib = new THREE.InstancedInterleavedBuffer(F, W, 1), ai = (name, k, o) => geo.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, k, o)); ai('fa', 4, 0); ai('fb', 4, 4); ai('fc', 4, 8); ai('fd', 3, 12); ai('fe', 4, 15); geo.instanceCount = n; box.expandByScalar(2.5); geo.boundingBox = box; geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(geo, this.mat); m.name = 'fans'; m.receiveShadow = true; this.root.add(m); this.parts.push({ m, L, g, F, W, ib }); this._paint(this.parts[this.parts.length - 1]);
  }
  _paint(p) { p.L.forEach((s, i) => { const c = this._colour(s.shirt = this._shirt(s)), f = 0.8 + h(s.i, 31) * 0.4; p.F.set([c[0] * f, c[1] * f, c[2] * f, s.a], i * p.W + 15); }); p.ib.needsUpdate = true; }
  // the seats within r of a place stay empty from now on; back() fills them again
  empty(x, z, r) { for (const p of this.parts) if (!p.g) { let n = 0; p.L.forEach((s, i) => { if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) { s.r0 = s.r0 ?? s.r; s.r = 9; p.F[i * p.W + 7] = 9; n++; } }); if (n) p.ib.needsUpdate = true; } }
  back() { for (const p of this.parts) if (!p.g) { let n = 0; p.L.forEach((s, i) => { if (s.r0 !== undefined) { s.r = s.r0; delete s.r0; p.F[i * p.W + 7] = s.r; n++; } }); if (n) p.ib.needsUpdate = true; } }
  colours(home, away) { this.shirts = [home, away]; for (const p of this.parts) this._paint(p); const K = this.app.people.kits.array; K[5].set(...home); K[6].set(...away); for (let i = 0; i < 6; i++) K[7 + i].set(...this._colour(2 + i)); this._slow = 0; }

  _mat() {
    const U = this.U, m = new THREE.MeshStandardNodeMaterial(), a = attribute('fa', 'vec4'), b = attribute('fb', 'vec4'), c = attribute('fc', 'vec4'), e = attribute('fe', 'vec4'), part = attribute('part', 'float'), r = b.w, ph = r.mul(37.0), is = n => step(abs(part.sub(n)), 0.5);
    const ex = mix(U.home, U.away, step(0, c.w)), d0 = abs(e.w.sub(U.wave)), dw = d0.min(abs(d0.sub(6.2832))), wv = exp(dw.mul(dw).mul(-26)), up = max(smoothstep(r.mul(0.75), r.mul(0.75).add(0.22), max(ex, U.fear)), smoothstep(0.35, 0.7, wv)), t = time.mul(float(4.6).add(r.mul(2.4))).add(ph), arms = up.mul(max(wv, max(ex.mul(sin(t.mul(0.7)).mul(0.5).add(0.62)), U.fear))).clamp(0, 1), hop = abs(sin(t)).mul(0.16).mul(up).mul(ex).mul(U.jump);
    const body = mix(attribute('position', 'vec3'), mix(attribute('pu', 'vec3'), attribute('pr', 'vec3'), arms), up), lean = sin(time.mul(1.3).add(ph)).mul(0.03).mul(body.y), s = sin(a.w), k = cos(a.w), size = float(0.93).add(r.mul(0.12)), p = vec3(body.x.add(lean), body.y.add(hop), body.z).mul(size), here = step(r, U.fill).mul(step(U.near.w, distance(a.xyz, U.near.xyz)));
    const n = attribute('normal', 'vec3'); m.positionNode = Fn(() => { normalLocal.assign(vec3(n.x.mul(k).add(n.z.mul(s)), n.y, n.z.mul(k).sub(n.x.mul(s)))); return vec3(p.x.mul(k).add(p.z.mul(s)), p.y, p.z.mul(k).sub(p.x.mul(s))).mul(here).add(a.xyz); })();
    m.colorNode = c.rgb.mul(is(0)).add(e.rgb.mul(is(1).add(is(5)))).add(b.rgb.mul(is(2).add(is(6)))).add(attribute('fd', 'vec3').mul(is(4))).toVarying('fanC'); m.roughnessNode = float(0.85); return m;
  }

  // ---------------------------------------------------------------- the near ones

  _nearInit() {
    const P = this.app.people; this.data = new Float32Array(PW * NEAR * 4); this.tex = new THREE.DataTexture(this.data, PW, NEAR, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true; const mat = P.materialFor(this.tex); this.nearRoot = new THREE.Group(); this.root.add(this.nearRoot); this.civ = []; P.chars.forEach((c, i) => { if (/^civ_/.test(c.id)) this.civ.push(i); });
    this.lods = this.civ.map(ci => [1, 2].map(l => { const src = P.chars[ci].lods[l].geo, g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, src.attributes[k]); const pid = new THREE.InstancedBufferAttribute(new Float32Array(NEAR), 1); g.setAttribute('pid', pid); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; this.nearRoot.add(m); return { m, g, pid, n: 0 }; }));
    this.near = Array.from({ length: NEAR }, () => null); this.bySeat = new Map(); this._slow = 0;
  }
  _pick(cam) {
    const L = [], c = cam.position, R2 = REACH * REACH; for (const S of [this.seats, this.floor]) for (const s of S) { if (s.r > this.fill || s.gone) continue; const d = (s.x - c.x) ** 2 + (s.y - c.y) ** 2 + (s.z - c.z) ** 2; if (d < R2) { s.d = d; L.push(s); } } L.sort((a, b) => a.d - b.d); let R = REACH; if (L.length > NEAR) { R = Math.sqrt(L[NEAR].d) - 0.01; L.length = NEAR; } this.U.near.value.set(c.x, c.y, c.z, L.length ? R : 0);
    const keep = new Set(L); for (let i = 0; i < NEAR; i++) if (this.near[i] && !keep.has(this.near[i].s)) { this.bySeat.delete(this.near[i].s); this.near[i] = null; } let free = 0; for (const s of L) if (!this.bySeat.has(s)) { while (free < NEAR && this.near[free]) free++; if (free >= NEAR) break; const q = { s, ci: Math.floor(h(s.i, 41) * this.civ.length), t: h(s.i, 43) * 8, clip: null, next: 0, fresh: true }; this.near[free] = q; this.bySeat.set(s, free); }
  }
  frame(dt, cam) {
    if (!this.on) return; const P = this.app.people, d = this.data; for (const l of this.lods) for (const q of l) q.n = 0; if ((this._slow -= dt) <= 0) { this._slow = 0.15; this._pick(cam); } const wv = this.U.wave.value; let any = false;
    for (let i = 0; i < NEAR; i++) {
      const q = this.near[i]; if (!q) continue; any = true; const s = q.s, ch = P.chars[this.civ[q.ci]], C = P.clips[ch.skel], o = i * PW * 4; q.t += dt; q.next -= dt; const sideMood = s.g ? this.mood[0] : this.mood[s.side < 0 ? 0 : 1], inWave = wv > -8 && Math.abs(Math.atan2(Math.sin(s.a - wv), Math.cos(s.a - wv))) < 0.24;
      if (q.next <= 0 || q.m !== sideMood || inWave !== q.w) { q.m = sideMood; q.w = inWave; q.next = 2 + h(s.i, this.t | 0) * 4; const L = ACTS[inWave ? 2 : sideMood]; let a = L[Math.floor(h(s.i, 51 + (this.t | 0)) * L.length)]; if (s.g && a === 'sit') a = 'idle_a'; if (q.clip && C[a] !== q.clip) { q.c0 = q.clip; q.t0 = q.t; q.mix = 0; } q.clip = C[a] || C.sit; if (q.mix === 0) q.t = h(s.i, 61) * q.clip.dur; }
      for (let k = 0; k < 7; k++) d[o + 8 + k] = d[o + k]; const c = q.clip, f = (q.t % c.dur) * FPS, fi = Math.min(c.frames - 1, Math.floor(f)); let ra = c.row + fi, rb = c.row + Math.min(c.frames - 1, fi + 1), w = f - fi; if (q.c0 && q.mix < 1) { q.mix = Math.min(1, q.mix + dt * 3); ra = q.c0.row + Math.min(q.c0.frames - 1, Math.floor((q.t0 % q.c0.dur) * FPS)); rb = c.row + fi; w = q.mix * q.mix * (3 - 2 * q.mix); }
      const sit = c.name === 'sit' || (q.c0?.name === 'sit' && q.mix < 0.5), off = s.g ? 0 : c.name === 'sit' ? -0.02 : 0.2; q.off = q.fresh ? off : q.off + (off - q.off) * Math.min(1, dt * 5); void sit; d[o] = s.x + Math.sin(s.yaw) * q.off; d[o + 1] = s.y; d[o + 2] = s.z + Math.cos(s.yaw) * q.off; d[o + 3] = s.yaw; d[o + 4] = ra; d[o + 5] = rb; d[o + 6] = w; d[o + 7] = ch.layer; d[o + 15] = this.civ[q.ci] * 4 + Math.floor(h(s.i, 73) * 4); d[o + 16] = 1; d[o + 17] = ch.skel * 104; d[o + 18] = 0.95 + h(s.i, 71) * 0.08; d[o + 19] = s.shirt < 8 ? 6 + s.shirt : 0;
      if (q.fresh) { q.fresh = false; for (let k = 0; k < 7; k++) d[o + 8 + k] = d[o + k]; } const l = this.lods[q.ci][s.d < 90 ? 0 : 1]; l.pid.array[l.n++] = i;
    }
    for (const l of this.lods) for (const q of l) { q.m.visible = q.n > 0; q.g.instanceCount = q.n; if (q.n) q.pid.needsUpdate = true; } if (any) this.tex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- moods

  // side: -1 the home end, 1 the visitors', 0 everybody
  feel(mood, sec = 6, side = 0) { for (const i of side < 0 ? [0] : side > 0 ? [1] : [0, 1]) { this.mood[i] = MOOD[mood]; this.moodT[i] = sec; } }
  wave() { if (this.waving) return; this.waving = true; this.U.wave.value = -Math.PI; }
  step(dt) {
    const U = this.U; this.t += dt; this.root.visible = this.on; if (!this.on) return; const LV = [0.06, 0.42, 1, 0.5, 0, 0.85], go = (u, v, k) => { u.value += (v - u.value) * Math.min(1, dt * k); };
    for (let i = 0; i < 2; i++) { if (this.moodT[i] > 0 && (this.moodT[i] -= dt) <= 0) this.mood[i] = this.rest || 0; go(i ? U.away : U.home, LV[this.mood[i]], this.mood[i] === 2 ? 5 : 1.6); } go(U.fear, this.mood[0] === 4 || this.mood[1] === 4 ? 1 : 0, 4); go(U.jump, this.mood[0] === 3 ? 0.1 : 1, 2); this.fill += Math.max(-dt * (this.drain || 0.02), Math.min(dt * (this.pour || 0.02), this.want - this.fill)); U.fill.value = this.fill;
    if (this.waving) { U.wave.value += dt * 0.85; if (U.wave.value > Math.PI * 3) { this.waving = false; U.wave.value = -9; } else if (U.wave.value > Math.PI && !this._lap) { U.wave.value -= Math.PI * 2; this._lap = true; } else if (this._lap && U.wave.value > Math.PI) { this.waving = this._lap = false; U.wave.value = -9; } }
  }
  // how many people sit within r of a place
  count(x, z, r) { let n = 0; for (const s of this.seats) if (s.r < this.fill && !s.gone && (s.x - x) ** 2 + (s.z - z) ** 2 < r * r) n++; return n; }
}
