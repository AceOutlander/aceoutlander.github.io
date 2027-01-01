// Every gun in the city, the riot shield and the baton: models made in Blender (tools/vanguard/props/guns.py), who has which, and
// arms that really hold them. Legs come from whatever the person is doing; from the hips up they aim, and both hands are brought
// to the grip and the fore end of that very gun. A shot kicks, flashes and throws a case; an empty magazine falls and a new one goes in.
import * as THREE from 'three/webgpu';
import { attribute, uv, vec3, float, step } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PSTATE as S } from '../sim/crowd.js';
import { P as PART } from './particles.js';

// grip: where the hand closes. left: where the other hand goes. butt: length behind the grip, up to the shoulder. All forward, up, left (m).
export const GUNS = {
  kessler: { name: 'Kessler 9', grip: [-0.014, -0.035], muzzle: [0.158, 0.035], port: [0.05, 0.045], mag: 'kessler_mag', n: 12, T: 1.7, kick: 0.8, snd: 'pistol', rate: 1.05, gain: 0.9 },
  marlo: { name: 'Marlo .38', grip: [-0.022, -0.028], muzzle: [0.195, 0.04], n: 6, T: 2.6, kick: 1.3, snd: 'pistol', rate: 0.8, gain: 1.1 },
  vesper: { name: 'Vesper', grip: [-0.012, -0.035], muzzle: [0.265, 0.04], port: [0.03, 0.05], mag: 'vesper_mag', n: 24, T: 1.9, kick: 0.45, snd: 'pistol', rate: 1.3, gain: 0.7, burst: 4, gap: 0.075 },
  stub: { name: 'Stub Twelve', grip: [-0.055, -0.02], muzzle: [0.302, 0.04], n: 2, T: 2.4, kick: 2, snd: 'rifle', rate: 0.62, gain: 1.3, left: [0.13, 0.014, 0.012], hip: 1, shot: 7 },
  tolland: { name: 'Tolland 12', grip: [-0.026, -0.04], muzzle: [0.602, 0.046], port: [0.04, 0.04], left: [0.29, -0.008, 0.016], butt: 0.31, n: 6, T: 3, kick: 1.9, snd: 'rifle', rate: 0.6, gain: 1.35, pump: 1, shot: 7, cart: 1 },
  tollandw: { name: 'Tolland Field', grip: [-0.09, 0.012], muzzle: [0.602, 0.046], port: [0.04, 0.04], left: [0.29, -0.008, 0.016], butt: 0.35, n: 6, T: 3, kick: 1.9, snd: 'rifle', rate: 0.58, gain: 1.35, pump: 1, shot: 7, cart: 1 },
  halden: { name: 'Halden C4', grip: [-0.028, -0.042], muzzle: [0.603, 0.042], port: [0.045, 0.05], left: [0.266, -0.022, 0.006], butt: 0.285, mag: 'halden_mag', n: 30, T: 2.3, kick: 0.6, snd: 'rifle', rate: 1.08, gain: 1, burst: 4, gap: 0.095 },
  nocturne: { name: 'Nocturne', grip: [0.022, -0.042], muzzle: [0.453, 0.046], port: [-0.15, 0.04], left: [0.165, -0.006, 0.012], butt: 0.262, mag: 'nocturne_mag', n: 36, T: 2, kick: 0.35, snd: 'pistol', rate: 0.72, gain: 0.42, burst: 5, gap: 0.07 },
  corvin: { name: 'Corvin', grip: [-0.044, -0.07], muzzle: [0.764, 0.044], port: [0.06, 0.02], left: [0.17, -0.04, 0.06], butt: 0.34, low: 0.24, mag: 'corvin_mag', n: 120, T: 4, kick: 0.5, snd: 'rifle', rate: 0.86, gain: 1.15, burst: 22, gap: 0.055 },
  ostler: { name: 'Ostler', grip: [-0.034, -0.04], muzzle: [0.423, 0.07], left: [0.275, -0.012, 0.012], butt: 0.282, n: 6, T: 3.4, kick: 1.6, snd: 'cannon', rate: 1.7, gain: 0.35 },
  harrow: { name: 'Harrow 30', grip: [-0.09, 0.004], muzzle: [0.722, 0.052], port: [0.02, 0.052], left: [0.28, 0.008, 0.012], butt: 0.34, n: 5, T: 3, kick: 1.8, snd: 'rifle', rate: 0.75, gain: 1.35, pump: 1 },
};
const ROWS = 24, NEAR = 62, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = k => k * k * (3 - 2 * k);
const a0 = V(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), t0 = V(), t1 = V(), q0 = Q(), q1 = Q(), q2 = Q(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), OUT = new THREE.Vector3(-1, -0.4, 0), LOW = new THREE.Vector3(0.45, -1.2, -0.1), LOWR = new THREE.Vector3(-0.45, -1.2, -0.1);
const LEGS = /pelvis|thigh|calf|foot|toe/;

export class Arsenal {
  constructor(app) {
    this.app = app; this.on = new Map(); this.mesh = {}; this.rows = new Array(ROWS).fill(-1); this.at = new Map(); this.pA = { q: new Float32Array(208), p: new Float32Array(156) }; this.pB = { q: new Float32Array(208), p: new Float32Array(156) }; this.up = [null, null]; this.cases = []; this.fallen = []; this.armed = new Set(); app.people.arms = this; this.fired = 0; this.reloads = 0;
    this.load();
  }
  async load() {
    try {
      const g = await new GLTFLoader().loadAsync(new URL('../../assets/guns/guns.glb', import.meta.url).href), c = attribute('color', 'vec4'), m = new THREE.MeshStandardNodeMaterial(); m.name = 'guns'; m.colorNode = c.rgb.mul(step(0.5, c.a)); m.roughnessNode = uv().x; m.metalnessNode = uv().y.oneMinus(); m.emissiveNode = c.rgb.mul(step(c.a, 0.5)).mul(2.2);
      const w = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); w.name = 'shieldglass'; w.colorNode = vec3(0.5, 0.58, 0.62); w.roughnessNode = float(0.06); w.metalnessNode = float(0); w.opacityNode = float(0.2);
      g.scene.traverse(o => { if (!o.isMesh) return; const n = o.name, cap = n === 'shell' ? 60 : n === 'cart' ? 16 : 24, I = new THREE.InstancedMesh(o.geometry, n === 'shieldglass' ? w : m, cap); I.count = 0; I.visible = false; I.frustumCulled = false; I.castShadow = n !== 'shieldglass' && n !== 'shell'; I.receiveShadow = true; I.name = 'gun_' + n; this.app.gfx.scene.add(I); this.mesh[n] = I; }); this.ready = true;
    } catch (e) { console.warn('guns', e); }
  }
  // what a person carries. opt: shield, baton, fists
  give(ag, id, opt = {}) { const h = { id, G: GUNS[id] || null, left: GUNS[id]?.n || 0, kick: 0, rl: 0, pitch: 0, ready: 0, ...opt, ag }; this.on.set(ag.id, h); ag.holds = h; return h; }
  drop(ag) { this.on.delete(ag.id); ag.holds = null; }
  // the usual thing for whoever turns up with a gun and was given none
  _any(ag, long) { const k = (ag.id * 7 + (ag.seed || 0) * 13) % 10; return ag.kind === 'police' ? 'kessler' : ag.kind === 'military' ? 'halden' : long ? (k < 5 ? 'harrow' : 'tollandw') : k < 4 ? 'kessler' : k < 7 ? 'marlo' : k < 9 ? 'vesper' : 'stub'; }

  has(i) { return this.at.has(i); }
  // once per picture, before the people are drawn: who has one in their hands
  frame(dt) {
    if (!this.ready) return; const app = this.app, P = app.people, cam = app.gfx.camera.position, L = this.armed; this.dt = dt; L.clear(); this.n = {}; for (const h of this.on.values()) h.seen = false;
    const add = (ag, long, on) => { if (P.hidden[ag.id] || ag.state === S.DOWN && !ag.rising || P.dyn[ag.id]) return; let h = this.on.get(ag.id); if (!h || h.ag !== ag) h = this.give(ag, this._any(ag, long)); h.seen = true; if (on !== undefined) h.on = on; L.add(h); };
    for (const c of app.crimes.list) for (const th of c.thugs) if (th.armed) add(th.ag, th.long);
    for (const ag of app.crimes.extraArmed) add(ag, ag.kind === 'military'); for (const u of app.escalation.units) if (u.ag.holds?.shield || u.ag.holds?.fists) add(u.ag);
    for (const [i, h] of this.on) if (!h.seen && !h.keep && (h.gone = (h.gone || 0) + dt) > 3 && !(h.ag.squad && app.escalation.units.some(u => u.ag === h.ag))) {          /* a squad member out of sight keeps what he holds: his fight goes on */ this.on.delete(i); if (h.ag.holds === h) h.ag.holds = null; } else if (h.seen) h.gone = 0;
    /* the nearest get arms of their own, the rest the ordinary pose */
    const near = []; for (const h of L) { const a = h.ag, d = (a.x - cam.x) ** 2 + (a.y - cam.y) ** 2 + (a.z - cam.z) ** 2; h.d = d; const c = P.current(a.id) || ''; h.aim = c.startsWith('aim_') || !!h.up; h.kick *= Math.exp(-dt * 15); if (h.rl > 0) this._reload(h, dt); h.ready += ((h.aim ? 1 : 0) - h.ready) * Math.min(1, dt * 9); if (d < NEAR * NEAR && (h.aim || h.ready > 0.03 || h.shield || h.fists || h.rl > 0)) near.push(h); }
    near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, ROWS); this.at.clear(); const keep = new Set(near.map(h => h.ag.id)); for (let r = 0; r < ROWS; r++) if (this.rows[r] >= 0 && !keep.has(this.rows[r])) this.rows[r] = -1; for (const h of near) { let r = this.rows.indexOf(h.ag.id); if (r < 0) { r = this.rows.indexOf(-1); this.rows[r] = h.ag.id; } h.row = r; this.at.set(h.ag.id, h); }
  }
  _reload(h, dt) {
    const G = h.G; if (!G) { h.rl = 0; return; } const was = h.rl; h.rl = Math.max(0, h.rl - dt / G.T); const k = 1 - h.rl, w = 1 - was, p = h.ag, A = this.app.audio, at = v => w < v && k >= v; if (h.d < 1600) { if (at(0.22)) { if (G.mag && h.M) this.fallen.push({ n: G.mag, m: h.M.clone(), v: -0.4, y: p.y + 0.03, t: 0, g: p }); A?.play?.('hit_metal', p.x, p.y + 1.2, p.z, { gain: 0.16, ref: 3, rate: 1.9 }); } if (at(0.66)) A?.play?.('hit_metal', p.x, p.y + 1.2, p.z, { gain: 0.24, ref: 3, rate: 1.5 }); if (at(0.86)) A?.play?.('hit_metal', p.x, p.y + 1.2, p.z, { gain: 0.2, ref: 3, rate: 2.2 }); }
    if (!h.rl) { h.left = G.n; this.reloads++; } else if (G.n < 7 && !G.mag && k > 0.3 && k < 0.85 && Math.floor(k * 14) !== Math.floor(w * 14) && h.d < 1600) A?.play?.('hit_metal', p.x, p.y + 1.2, p.z, { gain: 0.12, ref: 3, rate: 2.4 });
  }

  // ------------------------------------------------------------ the arms
  _get(o, j, v) { return v.set(o.p[j * 3], o.p[j * 3 + 1], o.p[j * 3 + 2]); }
  _put(o, j, v) { o.p[j * 3] = v.x; o.p[j * 3 + 1] = v.y; o.p[j * 3 + 2] = v.z; }
  _turn(o, j, q) { q2.set(o.q[j * 4], o.q[j * 4 + 1], o.q[j * 4 + 2], o.q[j * 4 + 3]).premultiply(q); o.q[j * 4] = q2.x; o.q[j * 4 + 1] = q2.y; o.q[j * 4 + 2] = q2.z; o.q[j * 4 + 3] = q2.w; }
  _sets(s) {
    if (this.up[s]) return this.up[s]; const sk = this.app.people.skel[s], I = sk.index, n = Object.keys(I), U = { I, all: n.filter(k => !LEGS.test(k)).map(k => I[k]), over: n.filter(k => !LEGS.test(k) && k !== 'spine').map(k => I[k]) }; for (const q of ['l', 'r']) U[q] = { a: I['upperarm_' + q], b: I['forearm_' + q], c: I['hand_' + q], h: n.filter(k => k.endsWith('_' + q) && /hand|thumb|index|middle|ring|pinky/.test(k)).map(k => I[k]) }; return (this.up[s] = U);
  }
  // shoulder, elbow, wrist: bring the wrist to T, the elbow stays on the side it is on (pole: pull it that way)
  _ik(o, L, T, pole = null, fist = false) {
    const a = this._get(o, L.a, a0), b = this._get(o, L.b, a1), c = this._get(o, L.c, a2), l1 = a.distanceTo(b), l2 = b.distanceTo(c), d = a3.subVectors(T, a); let D = d.length(); const M = (l1 + l2) * 0.995; if (D > M) { d.multiplyScalar(M / D); D = M; } if (D < 0.09) return; const n = d.clone().divideScalar(D), e = a4.subVectors(b, a); if (pole) e.addScaledVector(pole, 0.5); e.addScaledVector(n, -e.dot(n)); if (e.lengthSq() < 1e-6) e.set(0, -1, 0).addScaledVector(n, n.y); e.normalize();
    const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), B = a5.copy(a).addScaledVector(n, x).addScaledVector(e, y), C = t0.copy(a).add(d); q0.setFromUnitVectors(t1.subVectors(b, a).normalize(), a4.subVectors(B, a).normalize()); this._turn(o, L.a, q0); q0.setFromUnitVectors(t1.subVectors(c, b).normalize(), a4.subVectors(C, B).normalize()); this._turn(o, L.b, q0); this._put(o, L.b, B); if (fist) { /* the hand goes on where the lower arm points */ for (const j of L.h) { this._get(o, j, t1).sub(c).applyQuaternion(q0).add(C); this._put(o, j, t1); this._turn(o, j, q0); } return; } const mx = C.x - c.x, my = C.y - c.y, mz = C.z - c.z; for (const j of L.h) { o.p[j * 3] += mx; o.p[j * 3 + 1] += my; o.p[j * 3 + 2] += mz; }
  }
  // the fingers of one hand closed to a fist
  _curl(o, U, s) {
    const I = U.I, i1 = I['index1_' + s], p1 = I['pinky1_' + s], th = I['thumb3_' + s] ?? I['thumb2_' + s]; if (i1 === undefined || p1 === undefined) return; const ax = V().subVectors(this._get(o, i1, t0), this._get(o, p1, t1)).normalize(), m = this._get(o, I['middle1_' + s], V()), f = this._get(o, I['middle2_' + s] ?? i1, V()).sub(m).normalize(), n = V().crossVectors(ax, f); let g = 1; if (th !== undefined && n.dot(this._get(o, th, t1).sub(m)) < 0) g = -1;
    for (const name of ['index', 'middle', 'ring', 'pinky']) { const J = [1, 2, 3].map(k => I[name + k + '_' + s]).filter(j => j !== undefined); J.forEach((j, k) => { const c = this._get(o, j, a0).clone(); q0.setFromAxisAngle(ax, g * [1.15, 1.45, 0.9][k]); for (const q of J.slice(k)) { if (q !== j) { this._get(o, q, t1).sub(c).applyQuaternion(q0).add(c); this._put(o, q, t1); } this._turn(o, q, q0); } }); }
  }
  // called by the people while they are drawn: the pose of i from what the legs do. Says which row holds it
  pose(i, rowA, rowB, w) {
    const h = this.at.get(i), P = this.app.people, s = P.chars[P.char[i]].skel, U = this._sets(s), A = this.pA, B = this.pB, G = h.G, sc = P.scale[i]; P.rowPose(s, rowA, rowB, w, A); const c = P.clips[s][G?.butt || h.shield && !G ? 'aim_rifle' : 'aim_pistol'] || P.clips[s].aim_pistol; h.t = ((h.t ?? i * 0.37) + (this.dt || 0)) % c.dur; const f = h.t * 30, r = c.row + Math.min(c.frames - 1, Math.floor(f)); P.rowPose(s, r, c.row + Math.min(c.frames - 1, Math.floor(f) + 1), f % 1, B);
    /* from the hips up: aiming, wherever the hips are now */
    const j0 = U.I.spine, k = h.fists ? (h.guard = (h.guard || 0) + ((h.sw > 0 || !/run|jog|sprint/.test(P.current(i) || '') ? 1 : 0) - (h.guard || 0)) * Math.min(1, (this.dt || 0) * 8)) : h.shield ? 1 : sm(cl(Math.max(h.ready, h.rl > 0 ? 1 : 0))), dx = A.p[j0 * 3] - B.p[j0 * 3], dy = A.p[j0 * 3 + 1] - B.p[j0 * 3 + 1], dz = A.p[j0 * 3 + 2] - B.p[j0 * 3 + 2];
    for (const j of U.all) { const o = j * 3, q = j * 4; A.p[o] += (B.p[o] + dx - A.p[o]) * k; A.p[o + 1] += (B.p[o + 1] + dy - A.p[o + 1]) * k; A.p[o + 2] += (B.p[o + 2] + dz - A.p[o + 2]) * k; q0.set(A.q[q], A.q[q + 1], A.q[q + 2], A.q[q + 3]).slerp(q1.set(B.q[q], B.q[q + 1], B.q[q + 2], B.q[q + 3]), k); A.q[q] = q0.x; A.q[q + 1] = q0.y; A.q[q + 2] = q0.z; A.q[q + 3] = q0.w; }
    const rl = h.rl > 0 ? 1 - h.rl : -1, down = rl >= 0 ? sm(cl(rl / 0.14)) * sm(cl((1 - rl) / 0.12)) : 0, pitch = (h.pitch || 0) * k; if (Math.abs(pitch) > 0.01 && !h.fists) { const o = this._get(A, j0, a0).clone(); q0.setFromAxisAngle(X, -pitch * 0.85); for (const j of U.over) { this._get(A, j, a1).sub(o).applyQuaternion(q0).add(o); this._put(A, j, a1); this._turn(A, j, q0); } }
    h.O ||= V(); h.R ||= Q(); if (h.shield || h.baton || h.fists && k > 0.3) this._melee(h, A, U); if (G) this._hold(h, A, U, k, pitch, down, rl); void sc; return P.writeArms(i, h.row, A);
  }
  _hold(h, A, U, k, pitch, down, rl) {
    const G = h.G, tilt = -pitch - h.kick * 0.045 * G.kick - down * 0.42, F = V().set(0, -Math.sin(tilt), Math.cos(tilt)), W = V().set(0, Math.cos(tilt), Math.sin(tilt)), O = h.O, back = h.kick * 0.028 * G.kick, hr = this._get(A, U.r.c, V()), pr = this._get(A, U.I.middle1_r, V());
    if (G.butt) { /* the stock in the shoulder, and the hands where this gun wants them */ const sh = this._get(A, U.r.a, O); sh.x += 0.045; sh.y += -0.012 - (G.low || 0) - down * 0.16; sh.z += 0.055 + (G.low ? -0.12 : 0); O.addScaledVector(F, G.butt - back).addScaledVector(W, -0.012); }
    else { O.copy(hr).lerp(pr, 0.72); O.y -= down * 0.1 + (G.hip ? 0.2 : 0); O.z -= down * 0.1 + (G.hip ? 0.12 : 0); O.addScaledVector(F, -G.grip[0] - back).addScaledVector(W, -G.grip[1] - 0.012); }
    if (k < 0.5) return; const palm = V().copy(pr).sub(hr).multiplyScalar(0.72), at = (f, u, x, o) => o.copy(O).addScaledVector(F, f).addScaledVector(W, u).addScaledVector(X, x); at(G.grip[0], G.grip[1], 0, t1).sub(palm); this._ik(A, U.r, t1.clone());
    const pump = G.pump && h.pumpT > 0 ? Math.sin(h.pumpT * 3.14159) * 0.09 : 0; if (G.left || down > 0.01) {
      const hl = this._get(A, U.l.c, V()), pl = this._get(A, U.I.middle1_l, V()).sub(hl).multiplyScalar(0.62), T = V(); if (G.left) at(G.left[0] - pump, G.left[1], G.left[2], T).sub(pl); else T.copy(hl);
      if (rl >= 0) { const M = at((G.mag ? G.grip[0] : 0.1) + (G.id2 || 0), G.mag ? (G.butt ? -0.12 : -0.13) : -0.02, 0.01, V()).sub(pl), Bt = this._get(A, U.I.pelvis, V()); Bt.x += 0.2; Bt.y += 0.06; Bt.z += 0.1; if (G.mag === 'halden_mag') M.addScaledVector(F, 0.13); if (G.mag === 'nocturne_mag') M.addScaledVector(F, -0.13); const e = (a, b) => sm(cl((rl - a) / (b - a))); if (G.mag) { T.lerp(M, e(0.08, 0.2)); T.lerp(Bt, e(0.22, 0.4)); T.lerp(M, e(0.44, 0.64)); if (G.left) T.lerp(at(G.left[0], G.left[1], G.left[2], V()).sub(pl), e(0.72, 0.92)); else T.lerp(hl, e(0.72, 0.92)); } else { const n = (rl * 6) % 1, go = 0.5 - 0.5 * Math.cos(n * 6.283); T.lerp(M, e(0.08, 0.18) * (1 - e(0.86, 1))); if (rl > 0.16 && rl < 0.86) T.lerp(Bt, go * 0.75); } }
      this._ik(A, U.l, T);
    }
    if (G.pump && h.pumpT > 0) h.pumpT = Math.max(0, h.pumpT - this.dt * 3.2); h.R.setFromAxisAngle(X, tilt);
  }
  // shield on the left arm, baton or fist on the right: `sw` runs from 0 to 1 through a blow
  _melee(h, A, U) {
    const y = this._get(A, U.I.spine2, V()).y, T = V(), sw = h.sw > 0 ? h.sw : 0, z0 = this._get(A, U.I.spine2, V()).z; if (h.sw > 0) { h.sw += this.dt / (h.swT || 0.62); if (h.sw >= 1) h.sw = 0; }
    const wind = sm(cl(sw / 0.42)) * (1 - sm(cl((sw - 0.42) / 0.16))), hit = sm(cl((sw - 0.42) / 0.16)) * (1 - sm(cl((sw - 0.68) / 0.32)));
    if (h.shield) { const up = cl(h.pitch || 0, 0, 0.9); T.set(0.15 + wind * 0.1, y - 0.1 + up * 0.28, z0 + 0.36 - up * 0.1 + h.bash * 0.12 || z0 + 0.36); this._ik(A, U.l, T, X); (h.SO ||= V()).copy(this._get(A, U.l.c, a0)); h.SO.x -= 0.09; h.SO.z += 0.05; h.SO.y -= 0.02; (h.SR ||= Q()).setFromAxisAngle(X, -up * 0.75 + 0.05); }
    if (h.fists) { T.set(0.12, y + 0.2, z0 + 0.34); this._ik(A, U.l, T, LOW, true); }
    T.set(h.fists ? -0.14 : -0.27, h.fists ? y + 0.16 : y - 0.06, z0 + (h.fists ? 0.25 : 0.24)); T.lerp(a3.set(-0.34, h.fists ? y + 0.02 : y + 0.36, z0 - (h.fists ? 0.16 : 0.02)), wind); T.lerp(a3.set(-0.02, h.fists ? y + 0.05 : y - 0.02, z0 + 0.62), hit); if (!h.G) this._ik(A, U.r, T, h.fists ? LOWR : OUT, h.fists);
    if (h.fists) { this._curl(A, U, 'l'); if (!h.G) this._curl(A, U, 'r'); }
    if (h.fists && hit > 0.02) for (const j of U.over) A.p[j * 3 + 2] += hit * 0.1; if (h.baton) { this._get(A, U.r.c, h.O).lerp(this._get(A, U.I.middle1_r, a0), 0.72); h.R.setFromAxisAngle(X, -0.95 - wind * 1.1 + hit * 1.25); }
  }

  // once the people have been drawn: put the things where the hands are
  draw() {
    if (!this.ready) return; const P = this.app.people, dt = this.dt || 0, N = {}, put = (n, m) => { const I = this.mesh[n], k = N[n] || 0; if (!I || k >= I.instanceMatrix.count) return; I.setMatrixAt(k, m); N[n] = k + 1; };
    for (const h of this.armed) {
      const i = h.ag.id, G = h.G, sc = P.scale[i]; if (P.dyn[i] || h.d > 26000) continue; q1.setFromAxisAngle(Y, P.yaw[i]); const world = (o, r) => m0.compose(a0.copy(o).multiplyScalar(sc).applyQuaternion(q1).add(a1.set(P.px[i], P.py[i], P.pz[i])), q2.copy(q1).multiply(r), a2.set(sc, sc, sc)); const own = this.at.has(i) && (h.ready > 0.5 || h.rl > 0 || !G || h.shield);
      if (own && h.O) { if (G) world(h.O, h.R); }
      else if (G) { /* in a hand that swings: the barrel goes on from the lower arm, thumb up */ P.jointPos(i, 'hand_r', a0); P.jointPos(i, 'middle1_r', a1); P.jointPos(i, 'index1_r', a2); P.jointPos(i, 'pinky1_r', a3); const aim = (P.current(i) || '').startsWith('aim_'); if (aim) { a4.set(Math.sin(P.yaw[i]), 0, Math.cos(P.yaw[i])); a5.set(0, 1, 0); } else { a4.subVectors(a1, a0).normalize(); a5.subVectors(a2, a3); a5.addScaledVector(a4, -a5.dot(a4)).normalize(); } t0.crossVectors(a5, a4).normalize(); m0.makeBasis(t0, a5, a4); a0.lerp(a1, 0.72).addScaledVector(a4, -G.grip[0]).addScaledVector(a5, -G.grip[1] - 0.01); m0.setPosition(a0); if (sc !== 1) m0.scale(a2.set(sc, sc, sc)); }
      if (G) { (h.M ||= new THREE.Matrix4()).copy(m0); put(h.id, m0); if (G.mag && !(h.rl > 0 && h.rl < 0.78 && h.rl > 0.36)) put(G.mag, m0); }
      if (h.shield && h.SO) { world(h.SO, h.SR); (h.SM ||= new THREE.Matrix4()).copy(m0); put('shield', m0); put('shieldglass', m0); } if (h.baton && h.O) { world(h.O, h.R); put('baton', m0); }
    }
    for (const g of this.app.custody.dropped) put(g.gun || 'kessler', m0.compose(a0.set(g.x, g.y, g.z), q1.setFromAxisAngle(Y, g.yaw).multiply(q2.setFromAxisAngle(a1.set(0, 0, 1), Math.PI / 2)), ONE));
    for (let i = this.fallen.length - 1; i >= 0; i--) { const f = this.fallen[i]; f.t += dt; if (f.t > (f.life || 9)) { this.fallen.splice(i, 1); continue; } if (!f.lies) { f.v -= 9.8 * dt; f.m.elements[13] += f.v * dt; f.m.elements[12] += (f.vx || 0) * dt; f.m.elements[14] += (f.vz || 0) * dt; if (f.w) { q1.setFromAxisAngle(a0.set(f.vz, 0, -f.vx).normalize(), f.w * dt); const p = a1.setFromMatrixPosition(f.m); f.m.setPosition(0, 0, 0); f.m.premultiply(m1.makeRotationFromQuaternion(q1)); f.m.setPosition(p); } if (f.m.elements[13] < f.y) { f.lies = true; const p = a1.setFromMatrixPosition(f.m), y = Math.atan2(f.m.elements[8], f.m.elements[10]); q1.setFromAxisAngle(Y, y).multiply(f.flat ? q2.setFromAxisAngle(X, Math.PI / 2) : q2.setFromAxisAngle(a0.set(0, 0, 1), Math.PI / 2)); f.m.compose(p.setY(f.y), q1, a2.set(1, 1, 1)); if (f.w) this.app.audio?.play?.('hit_metal', p.x, p.y, p.z, { gain: 0.35, ref: 6, rate: 0.8 }); } } put(f.n, f.m); if (f.n === 'shield') put('shieldglass', f.m); }
    for (let i = this.cases.length - 1; i >= 0; i--) { const c = this.cases[i]; c.t += dt; if (c.t > 6) { this.cases.splice(i, 1); continue; } if (c.vy || c.y > c.g) { c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt; if (c.y < c.g) { c.y = c.g; if (c.vy < -1.2) { c.vy *= -0.32; c.vx *= 0.5; c.vz *= 0.5; c.w *= 0.5; } else { c.vy = 0; c.r = 0; } } } q1.setFromAxisAngle(Y, c.a).multiply(q2.setFromAxisAngle(X, c.r)); put(c.n, m0.compose(a0.set(c.x, c.y, c.z), q1, ONE)); }
    for (const n in this.mesh) { const I = this.mesh[n], k = N[n] || 0; I.count = k; I.visible = k > 0; if (k) I.instanceMatrix.needsUpdate = true; } this.drawn = N;
  }

  // ------------------------------------------------------------ shooting
  // one shot by this person: where the barrel ends, or null while there is nothing in it
  fire(ag, out) {
    const h = this.on.get(ag.id), G = h?.G; if (!G || !this.ready) return this.app.people.jointPos(ag.id, 'hand_r', out); if (h.rl > 0) return null; if (h.left <= 0) { h.rl = 1; return null; } h.left--; h.kick = Math.min(1.6, h.kick + 1); this.fired++; if (G.pump) h.pumpT = 1; if (h.left <= 0) h.rl = 1;
    if (!h.M || h.d > 26000) { this.app.people.jointPos(ag.id, 'hand_r', out); return out; } out.set(0, G.muzzle[1], G.muzzle[0]).applyMatrix4(h.M); const e = h.M.elements, fx = e[8], fy = e[9], fz = e[10];
    if (h.d < 3600) { const p = this.app.particles, big = 0.17 + 0.09 * G.kick; for (let i = 0; i < 3; i++) p.spawn(PART.FIRE, out.x + fx * i * big * 0.45, out.y + fy * i * big * 0.45, out.z + fz * i * big * 0.45, { size: big * (1.1 - i * 0.28), life: 0.035 + Math.random() * 0.02, grow: 1.6 }); }
    if (G.port && h.d < 900 && this.cases.length < 58) { a0.set(-0.02, G.port[1], G.port[0]).applyMatrix4(h.M); const v = 1.6 + Math.random() * 1.2; this.cases.push({ n: G.cart ? 'cart' : 'shell', x: a0.x, y: a0.y, z: a0.z, vx: -e[0] * v + fx * 0.2, vy: 1.5 + Math.random(), vz: -e[2] * v + fz * 0.2, r: Math.random() * 6, w: 18 + Math.random() * 20, a: Math.random() * 6, g: ag.y + 0.012, t: 0 }); }
    return out;
  }
  busy(ag) { return (ag.holds?.rl || 0) > 0; }
  // the shield is torn out of the hand
  tear(ag, vx, vz) { const h = ag.holds; if (!h?.shield) return; h.shield = false; if (h.SM) this.fallen.push({ n: 'shield', m: h.SM.clone(), v: 3.5, vx, vz, w: 7, flat: true, y: ag.y + 0.1, t: 0, life: 40 }); this.app.audio?.play?.('hit_metal', ag.x, ag.y + 1, ag.z, { gain: 0.9, ref: 14, rate: 0.7 }); }
}
