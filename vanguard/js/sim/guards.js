// HIS GUARDS. Each one is his own body on his own skeleton (assets/hero/vanguard.glb): the same mesh, the same joints, nothing stretched.
// A guard is at most a few percent shorter, scaled evenly. What makes a guard is what is worn on top: a closed helm with a slit of light,
// plates on the shoulders, a cape, a spear; the captain a crest, a longer cape and a shield (assets/guards/kit_*.glb, made in Blender by
// tools/vanguard/people/guard.py). Every piece rides on a bone: bone.matrixWorld x boneInverse, like his own helmets.
// The suit they wear is the one he wears: their body takes its pictures from his, and the plates take the colours of the house.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Hero } from './hero.js';
import { clone as copy } from 'three/addons/utils/SkeletonUtils.js';
import { UNIFORM } from '../gfx/suits.js';
import { RANKS } from './guardroll.js';
import { attribute, uniform, select, vec3, float, positionLocal, userData, time, sin } from 'three/tsl';
import { P as PART } from '../gfx/particles.js';
import { GuardFight } from './guardfight.js';

const GATE = [5.6, 8, 58], ROUND = [80, 33, 13];          /* the pair over the gate: to the side, up, out in front; the patrol: how far out, how high, how fast */
const M = new THREE.Matrix4(), LIGHT = { sovereign: [1, 0.6, 0.12], saint: [1, 0.76, 0.4], monarch: [1, 0.33, 0.08], thunderhead: [0.4, 0.57, 1], baresteel: [1, 0.93, 0.8], standard: [1, 0.6, 0.12] };
/* how many serve him is on his roll: sim/guardroll.js */
/* where they stand, from the middle of the fortress: the gate, the throne, the lift, the stair, the cells; whoever is left stands in two ranks along the way from the gate */
/* the third number is where a guard looks, as the fortress gives it for its people (0 = out of the gate); his own body turns the other way round, so half a turn is added */
const POSTS = [[-3.9, 40.6, 0], [3.9, 40.6, 0], [-4.6, -20.6, 0], [4.6, -20.6, 0], [-6.6, -35.6, 0], [-3.0, -35.6, 0], [-31.6, -38.2, 1.57], [-39.2, -7.2, -1.57]];
export const SIZE = { guard: 0.985, veteran: 0.99, elite: 0.995, captain: 1 };          /* beside him: never more than 3 percent apart, and always the whole body evenly */

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turnTo = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt)), W3 = [0, 1, 2, 3].map(() => new THREE.Vector3());
const FAST = 135;          /* metres a second: slower than he can be, fast enough to stay with him at his usual flying speed */
const V = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => new THREE.Vector3()), Q = [0, 1, 2, 3, 4].map(() => new THREE.Quaternion()), ease = t => t * t * (3 - 2 * t);
/* turns a bone, in the world, so that what pointed along `from` points along `to` */
function turn(bone, from, to) { const r = Q[2].setFromUnitVectors(from.normalize(), to.normalize()), w = bone.getWorldQuaternion(Q[3]).premultiply(r), pw = bone.parent.getWorldQuaternion(Q[4]); bone.quaternion.copy(pw.invert().multiply(w)); bone.updateMatrixWorld(true); }
/* Bends an arm at the shoulder and the elbow so that the wrist comes to `to`. Nothing is stretched: what is out of reach is reached for as far as the arm goes.
   The elbow stays on the side it is on. With keep the hand goes on pointing the way it did (the spear stays upright). */
function reach(B, side, to, keep) {
  const up = B['upperarm_' + side], fo = B['forearm_' + side], ha = B['hand_' + side]; if (!up || !fo || !ha) return;
  const S = V[0].setFromMatrixPosition(up.matrixWorld), E = V[1].setFromMatrixPosition(fo.matrixWorld), W = V[2].setFromMatrixPosition(ha.matrixWorld), a = S.distanceTo(E), b = E.distanceTo(W), d = V[3].copy(to).sub(S); let L = d.length();
  const max = (a + b) * 0.998, min = Math.abs(a - b) + 0.01; if (L > max) { d.multiplyScalar(max / L); L = max; } if (L < min || a < 1e-4 || b < 1e-4) return;
  const n = V[4].copy(d).normalize(), pole = V[5].copy(E).sub(S); pole.addScaledVector(n, -pole.dot(n)); if (pole.lengthSq() < 1e-8) pole.set(0, -1, 0).addScaledVector(n, n.y); pole.normalize();
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x)), E2 = V[6].copy(S).addScaledVector(n, x).addScaledVector(pole, h), W2 = V[7].copy(S).add(d), hq = keep ? ha.getWorldQuaternion(Q[0]) : null;
  turn(up, V[8].copy(E).sub(S), E2.sub(S)); E.setFromMatrixPosition(fo.matrixWorld); W.setFromMatrixPosition(ha.matrixWorld); turn(fo, W.sub(E), W2.sub(E));
  if (hq) { ha.parent.getWorldQuaternion(Q[1]); ha.quaternion.copy(Q[1].invert().multiply(hq)); ha.updateMatrixWorld(true); }
}
export const SALUTE = 2.1;          /* seconds: the spear up, down on the floor, the fist on the chest, and back */
class Body extends Hero {
  _grip() {} _hold() {} _face() {}
  update(dt) {
    const g = this.g; this.root.position.copy(g.pos); this.root.rotation.set(0, g.yaw, 0); this.pivot.rotation.set(g.pitch || 0, 0, g.roll || 0, 'YXZ'); this.root.scale.setScalar(g.k);
    if (!this.oneShot) this.play(this.first(g.clip, g.clip === 'run' ? 'run_super' : 'idle_a', 'idle_a'), 0.3, g.ts || 1); if (!this.apart) { this.apart = true; this._mix(g.phase); }          /* each stands and breathes in his own time */ this._mix(dt); this.root.updateMatrixWorld(true);
    if (g.sal !== undefined) this._salute(g, dt);
  }
  /* He passes: the spear is lifted a hand and brought down on the floor, and the free fist goes to the chest. Done on the arms of the pose he stands in. */
  _salute(g, dt) {
    const t = Math.max(0, g.sal += dt), B = this.bones, k = g.k;
    const lift = t < 0.34 ? ease(t / 0.34) : t < 0.42 ? 1 - (t - 0.34) / 0.08 : 0; if (lift > 0.001 && B.hand_r) { const to = V[8].setFromMatrixPosition(B.hand_r.matrixWorld).clone(); to.y += 0.15 * k * lift; reach(B, 'r', to, true); }
    if (!g.struck && t >= 0.42) { g.struck = true; this.app.audio?.impact?.(g.pos.x, g.pos.y, g.pos.z, 0.35); }
    const fist = t < 0.28 ? 0 : t < 0.62 ? ease((t - 0.28) / 0.34) : t < 1.65 ? 1 : t < SALUTE ? 1 - ease((t - 1.65) / (SALUTE - 1.65)) : 0;
    if (fist > 0.001 && B.hand_l && B.spine2) { const c = new THREE.Vector3().setFromMatrixPosition(B.spine2.matrixWorld), fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw); c.x += fx * 0.19 * k - fz * 0.04 * k; c.z += fz * 0.19 * k + fx * 0.04 * k; c.y -= 0.07 * k; const w = new THREE.Vector3().setFromMatrixPosition(B.hand_l.matrixWorld); reach(B, 'l', w.lerp(c, fist), false); }
    if (t >= SALUTE) { g.sal = undefined; g.struck = false; }
  }
}

/* the spear alone, for when it is thrown: standing on its middle, point up */
const spearOf = (pos, nrm, kd, sp, idx) => {
  const map = new Int32Array(sp.length).fill(-1), P = [], N = [], K = [], I = []; let n = 0, cx = 0, cz = 0, lo = 1e9, hi = -1e9; for (let j = 0; j < sp.length; j++) if (sp[j]) { map[j] = n++; cx += pos[j * 3]; cz += pos[j * 3 + 2]; lo = Math.min(lo, pos[j * 3 + 1]); hi = Math.max(hi, pos[j * 3 + 1]); } if (!n) return null; cx /= n; cz /= n; const my = (lo + hi) / 2;
  for (let j = 0; j < sp.length; j++) if (sp[j]) { P.push(pos[j * 3] - cx, pos[j * 3 + 1] - my, pos[j * 3 + 2] - cz); N.push(nrm[j * 3], nrm[j * 3 + 1], nrm[j * 3 + 2]); K.push(kd[j]); } for (let j = 0; j < idx.length; j += 3) if (map[idx[j]] >= 0 && map[idx[j + 1]] >= 0 && map[idx[j + 2]] >= 0) I.push(map[idx[j]], map[idx[j + 1]], map[idx[j + 2]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); g.setAttribute('sway', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); g.setAttribute('sp', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); g.setIndex(I); return g;
};
export class Guards {
  constructor(app) { this.app = app; this.list = []; this.kits = null; this.suit = ''; this.fight = new GuardFight(app, this); }
  /* he turns his fist or his eyes on them (sim/powers.js asks): see sim/guardfight.js */
  struck(ox, oy, oz, dx, dy, dz) { return this.fight.struck(ox, oy, oz, dx, dy, dz); }
  ray(ox, oy, oz, dx, dy, dz, t) { return this.fight.ray(ox, oy, oz, dx, dy, dz, t); }
  burned(hot, h) { this.fight.burned(hot, h); }
  async _kit() {
    if (this.kits) return this.kits; const base = new URL('../../assets/guards/', import.meta.url).href, L = new GLTFLoader(), K = this.kits = {};
    /* ONE material for everything a guard wears: each corner knows what it is made of (0 plate, 1 gold, 2 light, 3 cloth, 4 dark, 5 shaft), so a guard's kit is one draw. */
    const U = this.U = { plate: uniform(new THREE.Color(0.02, 0.02, 0.02)), cloth: uniform(new THREE.Color(0.3, 0.02, 0.03)), light: uniform(new THREE.Color(1, 0.5, 0.1)) }, k = attribute('kind', 'float'), is = i => k.greaterThan(i - 0.5).and(k.lessThan(i + 0.5)), m = this.mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); m.name = 'guardkit';
    m.colorNode = select(is(0), U.plate, select(is(1), vec3(1, 0.74, 0.3), select(is(2), vec3(0, 0, 0), select(is(3), U.cloth, select(is(4), vec3(0.004, 0.004, 0.005), vec3(0.012, 0.01, 0.009))))));
    m.metalnessNode = select(is(0), float(0.9), select(is(1), float(1), select(is(5), float(0.6), float(0)))); m.roughnessNode = select(is(0), float(0.3), select(is(1), float(0.25), select(is(3), float(0.9), float(0.5)))); m.emissiveNode = select(is(2), U.light.mul(6), vec3(0, 0, 0));
    /* the cape moves: a wave runs down it, and it lifts off his back the faster he flies (wind: which way and how much, and each guard's own beat) */
    const sway = attribute('sway', 'float'), wind = userData('wind', 'vec4'); m.positionNode = positionLocal.add(wind.xyz.mul(sway.mul(sin(time.mul(8).add(wind.w).sub(sway.mul(6)))).add(sway.mul(sway).mul(1.2)))).mul(float(1).sub(attribute('sp', 'float').mul(userData('hide', 'float'))));          /* sp: the spear; hidden in the hand while it is in the air */
    const KIND = { plate: 0, gold: 1, light: 2, cloth: 3, dark: 4, shaft: 5 };
    /* One guard must cost little: the pieces of one material become ONE skinned mesh on his skeleton, every corner held by the one bone it rides on. */
    const names = this.app.hero.meshes[0].skeleton.bones.map(b => b.name);
    for (const r of ['guard', 'veteran', 'elite', 'captain', 'guard_lo', 'veteran_lo', 'elite_lo', 'captain_lo']) {          /* _lo: the simple version, for more than a few steps away */
      const g = await L.loadAsync(base + 'kit_' + r + '.glb'), list = []; g.scene.traverse(o => { if (o.isMesh) { const [bone, c0] = o.name.split('__'), c = c0.replace(/[._]\d+$/, ''), i = names.indexOf(bone); if (i >= 0) list.push({ i, kind: KIND[c] ?? 0, geo: o.geometry }); } });
      let nv = 0, ni = 0; for (const p of list) { nv += p.geo.attributes.position.count; ni += p.geo.index.count; } const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), kd = new Float32Array(nv), sy = new Float32Array(nv), spA = new Float32Array(nv), sb = (list.find(p => p.kind === 5) || {}).i, idx = new Uint32Array(ni); let v = 0, q = 0;          /* sb: the bone the shaft rides on, so everything on it is the spear */
      for (const p of list) { const a = p.geo.attributes, n = a.position.count; pos.set(a.position.array.subarray(0, n * 3), v * 3); nrm.set(a.normal.array.subarray(0, n * 3), v * 3); for (let j = 0; j < n; j++) { si[(v + j) * 4] = p.i; sw[(v + j) * 4] = 1; kd[v + j] = p.kind; spA[v + j] = p.i === sb ? 1 : 0; } const ix = p.geo.index.array; for (let j = 0; j < ix.length; j++) idx[q++] = ix[j] + v; v += n; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); { let lo = 1e9, hi = -1e9; for (let j = 0; j < nv; j++) if (kd[j] === 3) { lo = Math.min(lo, pos[j * 3 + 1]); hi = Math.max(hi, pos[j * 3 + 1]); } for (let j = 0; j < nv; j++) if (kd[j] === 3) sy[j] = Math.max(0, Math.min(1, (hi - 0.06 - pos[j * 3 + 1]) / Math.max(0.05, hi - 0.06 - lo))); }          /* 0 at the shoulders, 1 at the hem */
      geo.setAttribute('kind', new THREE.BufferAttribute(kd, 1)); geo.setAttribute('sway', new THREE.BufferAttribute(sy, 1)); geo.setAttribute('sp', new THREE.BufferAttribute(spA, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); K[r] = geo; if (r === 'guard') this.spearGeo = spearOf(pos, nrm, kd, spA, idx);
    }
    return K;
  }
  _dress() {          /* the house colours of the suit he has on */
    const w = this.app.wardrobe, now = w?.now || 'sovereign'; if (now === this.suit) return; this.suit = now; const u = UNIFORM[now] || UNIFORM.sovereign, U = this.U, p = now === 'monarch' ? u[1] : u[0], l = LIGHT[now] || LIGHT.sovereign;
    U.plate.value.setRGB(p[0], p[1], p[2]); U.cloth.value.setRGB(Math.min(1, u[0][0] * 1.8), Math.min(1, u[0][1] * 1.8), Math.min(1, u[0][2] * 1.8)); U.light.value.setRGB(l[0], l[1], l[2]);
  }
  async add(rank = 'guard') {
    const K = await this._kit(), b = new Body(this.app), g = { rank, pos: new THREE.Vector3(), yaw: 0, k: SIZE[rank] || 1, clip: 'at_ease', body: b, parts: [], phase: Math.random() * 6, wind: new THREE.Vector4(0, 0, 0, Math.random() * 6) }; b.g = g;
    if (!this.gltf) this.gltf = new GLTFLoader().loadAsync(new URL('../../assets/hero/vanguard.glb', import.meta.url).href); const src0 = await this.gltf;          /* his model is read once; every guard is a copy of it with its own skeleton */
    await b.load({ gltf: { scene: copy(src0.scene), animations: [] }, anims: [] }); b.clips = this.app.hero.clips; g.own = [...new Set(b.meshes.map(x => x.material).filter(x => x.name === 'body'))];
    for (const m of b.meshes) if (m.isEyes) m.visible = false; b.lods = b.lods.map(l => l.filter(m => !m.isEyes));          /* the face is behind a closed helm */
    const sk = b.meshes[0].skeleton, kind = K[rank] ? rank : 'guard'; for (const lo of [false, true]) { const me = new THREE.SkinnedMesh(K[kind + (lo ? '_lo' : '')], this.mat); me.bind(sk, new THREE.Matrix4()); me.frustumCulled = false; me.visible = !lo; me.userData.wind = g.wind; me.userData.hide = 0; this.app.gfx.scene.add(me); g.parts.push({ me, lo }); }
    this.list.push(g); return g;
  }
  /* At the fortress: everyone on his roll (sim/guardroll.js) on a post, the highest ranks nearest to him: the gate, the throne, the lift, the stair,
     the cells, and whoever is left in two ranks along the way from the gate. Gone again when he leaves. */
  async _posts() {
    const f = this.app.fort, F = f?.F, R = this.app.guardroll, here = f?.here && F?.at && R; if (this.busy) return;
    if (!here) { if (this.key) { for (const g of this.list.filter(g => g.post)) this.remove(g); this.key = ''; } return; }
    const id = q => q.n + ':' + q.rank, roll = R.s.on.filter(q => !q.out).sort((a, b) => b.rank - a.rank || a.n - b.n), key = roll.map(id).join(',') || '-'; if (key === this.key) return;
    this.busy = true; try {
      for (const ag of f.staff.slice()) if (ag.fort?.who === 'guard') { this.app.crowd.remove(ag); f.staff.splice(f.staff.indexOf(ag), 1); }          /* the old guards of the staff give up their posts */
      const have = new Map(); for (const g of this.list.filter(g => g.post)) { const k = id(g.who); if (g.who.out && R.s.on.includes(g.who)) { this._join(g, g.who, true); continue; }          /* called from his post: he takes off from it */ if (roll.some(q => q === g.who) && !have.has(k)) have.set(k, g); else this.remove(g); }          /* released, or raised: the old armour goes */
      for (let i = 0; i < roll.length; i++) { const q = roll[i]; let g = have.get(id(q)); if (!g) { g = await this.add(RANKS[q.rank].id); g.who = q; g.post = true; g.clip = 'idle_a'; } const p = POSTS[i];
        g.fly = null; g.air = false; g.pitch = g.roll = 0; if (g.clip !== 'idle_a') g.clip = 'at_ease';
        if (p) { g.pos.set(F.at.x + p[0], F.at.y + 0.062, F.at.z + p[1]); g.yaw = p[2] + Math.PI; }
        else if (i < POSTS.length + 2) { const k = i - POSTS.length; g.fly = { hover: 1, y: F.at.y + GATE[1] }; g.pos.set(F.at.x + (k ? GATE[0] : -GATE[0]), g.fly.y, F.at.z + GATE[2]); g.yaw = Math.PI; g.clip = 'hover_idle'; g.air = true; }          /* a pair hovers over the gate */
        else if (i < POSTS.length + 6) { const k = i - POSTS.length - 2, n = Math.min(4, roll.length - POSTS.length - 2); g.fly = { a: k / n * 6.2832 }; g.clip = 'fly_cruise'; g.air = true; }          /* up to four fly round the fortress, over its towers */
        else { const k = i - POSTS.length - 6, side = k % 2 ? 1 : -1; g.pos.set(F.at.x + side * 4.3, F.at.y + 0.062, F.at.z + 33 - Math.floor(k / 2) * 2.4);          /* outside the ranks of eight in which a big crew stands behind the gate (staff.js, x up to 3.3) */ g.yaw = side > 0 ? Math.PI / 2 : -Math.PI / 2; }          /* the ranks look at the way between them */
        if (!f.here) return; }
      this.key = key; } finally { this.busy = false; }
  }
  /* ---------------- those who are out with him: up to eight, in a V behind him; or holding a place; or on the way home ---------------- */
  _join(g, q, keep) {
    const app = this.app, p = app.player.pos, S = app.solids; g.who = q; g.post = false; g.vel = new THREE.Vector3(); g.air = !!g.fly; g.fly = null; g.pitch = g.roll = 0; g.sal = undefined; g.clip = 'at_ease'; g.tn = null; g.lost = 0; g.roof = false;
    if (keep) { if (S.boxAt(g.pos.x, g.pos.y + 1, g.pos.z)) this._late(g); return g; }          /* a post inside the lift or a stair: he comes by the way round */
    if (q._at) { g.pos.copy(q._at); q._at = null; g.air = true; return g; }
    const F = app.fort?.F?.at, k = this.list.filter(x => !x.post).length, late = q._late, free = () => { for (let t = 0; t < 8 && (S.raycast(g.pos.x, g.pos.y + 1, g.pos.z, 0, 1, 0, 60, this._ray || (this._ray = {})) || S.boxAt(g.pos.x, g.pos.y + 1, g.pos.z)); t++) { g.pos.z += F && app.fort.here ? 5 : 0; g.pos.y += 4; } for (let t = 0; t < 12 && this.list.some(o => o !== g && o.pos.distanceToSquared(g.pos) < 3); t++) g.pos.y += 1.2; return g; };          /* under the open sky, and not on top of another */ q._late = 0;
    if (F && app.fort.here) { g.pos.set(F.x + (k % 2 ? 1 : -1) * (2 + (k >> 1) * 1.7), F.y + 24 + (k >> 1) * 0.9, F.z + 47); g.air = true; g.yaw = 0; return free(); }          /* at the fortress: they come down from over the gate, higher than its towers */
    if (late) { const hd = this.hd ?? app.player.yaw; g.pos.set(p.x + Math.sin(hd) * 55 + (k % 3 - 1) * 4, p.y + 24 + k, p.z + Math.cos(hd) * 55); g.air = true; g.yaw = hd; return free(); }          /* by the way round: he comes in from behind, a little way off */
    /* called from far away: they come from the side of the fortress, high up */
    const dx = F ? F.x - p.x : 1, dz = F ? F.z - p.z : 0, d = Math.hypot(dx, dz) || 1, far = Math.min(d, 240), x = p.x + dx / d * far + (k % 3 - 1) * 5, z = p.z + dz / d * far + ((k >> 1) % 3 - 1) * 5;
    g.pos.set(x, Math.max(p.y, S.groundAt(x, z) || 0) + 45 + k * 1.5, z); g.air = true; g.yaw = Math.atan2(dx, dz); return free();
  }
  /* is there room for a body here (feet at y)? */
  _free(x, y, z) { const S = this.app.solids; return !S.boxAt(x, y + 1, z) && !S.boxAt(x, y + 0.35, z); }
  /* he cannot get to him from where he stands: he leaves by the way round and joins him under the open sky */
  _late(g) { g.who._late = 1; this.remove(g); }
  /* the floor under a place beside `ref`: the land if that is what ref stands on, else what a ray finds. false: nothing to stand on there */
  _floor(T, ref, open = true) {
    const S = this.app.solids, gy = S.groundAt(T.x, T.z) || 0, h = S.raycast(T.x, T.y + 1.3, T.z, 0, -1, 0, 3, this._ray || (this._ray = {})), room = () => this._free(T.x, T.y, T.z) && !S.boxAt(T.x, T.y + 1.85, T.z) && (!open || S.clear(T.x, T.y + 0.5, T.z, T.x, T.y + 7, T.z)); if (h && h.y - T.y < 0.5) { T.y = h.y; return room(); }          /* not up on a hedge or a plinth */
    if (h) return false; if ((Math.abs((S.groundAt(ref.x, ref.z) || 0) - ref.y) < 0.08 && Math.abs(gy - ref.y) < 6) || Math.abs(gy - T.y) < 1.7) { T.y = gy; return room(); } return false;
  }
  _escort(dt) {
    const app = this.app, R = app.guardroll, pl = app.player, S = app.solids, p = pl.pos, ray = this._ray || (this._ray = {}); if (!R) return; const out = R.s.on.filter(q => q.out);
    for (const g of this.list.slice()) if (!g.post && g.who && (!out.includes(g.who) || RANKS[g.who.rank].id !== g.rank)) { g.who._at = out.includes(g.who) ? g.pos.clone() : null; this.remove(g); }          /* sent to his post from the phone, released, or raised: the new armour is put on where he is */
    if (!out.length) { this.hd = undefined; this.trail = null; return; }
    /* is he under a roof? (kept for a second after he is out again, so the file does not break up in a doorway) */
    if ((this.roofT = (this.roofT || 0) - dt) <= 0) { this.roofT = 0.15; this.roof = S.raycast(p.x, p.y + 1, p.z, 0, 1, 0, 40, ray) ? 1 : Math.max(0, (this.roof || 0) - 0.15); }
    if (!this.busyE) { const q = out.find(q => !this.list.some(g => g.who === q) && !(q._late && this.roof > 0)); if (q) { this.busyE = true; this.add(RANKS[q.rank].id).then(g => this._join(g, q)).catch(e => console.error(e)).finally(() => { this.busyE = false; }); } }
    /* the way he went: those under a roof follow it in single file */
    const sp = pl.vel.length(), air = pl.mode !== 'ground', T = this.trail || (this.trail = []), last = T[T.length - 1], moved = last ? Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) : 1e9;
    if (last && moved > 6 + sp * 0.5) { T.length = 0; for (const g of this.list) g.tn = null; }          /* he was put somewhere else: a new way begins */
    if (!T.length || moved >= Math.max(0.6, sp * 0.1)) { T.push({ x: p.x, y: p.y, z: p.z, air, s: T.length ? last.s + moved : 0 }); if (T.length > 140) T.shift(); }
    const E = this.list.filter(g => !g.post && g.who && g.vel).sort((a, b) => b.who.rank - a.who.rank || a.who.n - b.who.n); if (!E.length) return;
    { const L = E.filter(g => g.tn && T.includes(g.tn)).map(g => { g.left = T[T.length - 1].s - g.tn.s + Math.hypot(g.tn.x - g.pos.x, g.tn.y - g.pos.y, g.tn.z - g.pos.z); return g; }).sort((a, b) => a.left - b.left); let n = 0; for (const g of E) if (!L.includes(g)) { g.fi = L.length + n++; g.ahead = -1e9; } L.forEach((g, j) => { g.fi = j; g.ahead = j ? L[j - 1].left : -1e9; }); }          /* the file: who is nearest to him goes first, nobody passes the one in front */
    /* which way the V points: the way he goes, turned smoothly */
    const wantHd = sp > 3 ? Math.atan2(-pl.vel.x, -pl.vel.z) : pl.yaw; this.hd = this.hd === undefined ? wantHd : turnTo(this.hd, wantHd, 2.4, dt); const hd = this.hd, fx = -Math.sin(hd), fz = -Math.cos(hd), rx = Math.cos(hd), rz = -Math.sin(hd);
    const order = R.s.order || 'follow', at = R.s.at, F = app.fort?.F?.at, wide = 1 + Math.min(1, sp / 90) * 0.9, away = !!app.home?.asleep || !!app.saga?.scene; this.tick = (this.tick || 0) + 1; this.fight.begin(dt, E, order, at, away);
    for (let i = 0; i < E.length; i++) {
      const g = E[i], P = W3[0]; let ground = false, face = hd, lead = null; if ((this.tick + i * 3) % 18 === 0) g.roof = !!S.raycast(g.pos.x, g.pos.y + 1, g.pos.z, 0, 1, 0, g.air && !g.tn ? 9 : 40, ray);          /* in the air only what is close over him counts: a tower's overhang far above is no roof */
      if (!g.quit && this.fight.busy(g, dt)) continue;          /* dazed, fighting, or catching somebody: sim/guardfight.js moves him */
      g.inW = S.boxAt(g.pos.x, g.pos.y + 1, g.pos.z) ? (g.inW || 0) + dt : 0; if (g.inW > 0.8) { g.inW = 0; this._late(g); continue; }          /* he got into a wall all the same: out, and in again by the way round */
      if (order === 'hold' && at && !g.quit) { const a = i / E.length * 6.2832, r = 2.2 + E.length * 0.35; P.set(at[0] + Math.sin(a) * r, at[1], at[2] + Math.cos(a) * r); if (this._hat !== at) { this._hat = at; this._hroof = !!S.raycast(at[0], at[1] + 1, at[2], 0, 1, 0, 40, ray); } ground = !at[3] && this._floor(P, W3[3].set(at[0], at[1], at[2]), !this._hroof); if (!ground && !at[3]) P.set(at[0], at[1] + 2.4 + i * 0.7, at[2]);          /* his place in the ring is inside a wall: he hovers over the middle */ face = Math.atan2(-Math.sin(a), -Math.cos(a)); }          /* in a ring, looking outwards */
      else if (order === 'home' || g.quit) {
        if (F) P.set(F.x + (i % 2 ? 3 : -3), F.y + 7 + (i >> 1) * 1.5, F.z + 54 + (i >> 1) * 2.5); else P.copy(g.pos).addScaledVector(W3[1].set(fx, 0.3, fz), 300);
        g.homeT = g.roof ? (g.homeT || 0) + dt : 0; if (P.distanceToSquared(g.pos) < 144 || p.distanceToSquared(g.pos) > 420 * 420 || g.homeT > 3) { R.home(g.who); this.remove(g); continue; }          /* there, or out of sight; one who stands under a roof walks out by the way round */
      } else if (away) { const w = g.wait2 || (g.wait2 = g.pos.clone()); P.set(w.x, w.y, w.z); ground = this._floor(P, w, false); }          /* he sleeps, or a scene plays: they wait where they were */
      else {
        g.wait2 = null; if (g.pos.distanceToSquared(p) > 1500 * 1500) { g.pos.set(p.x - fx * 400 + rx * (i - 3.5) * 4, p.y + 30, p.z - fz * 400 + rz * (i - 3.5) * 4); g.vel.set(0, 0, 0); g.air = true; g.tn = null; }          /* left far behind by his full speed: they are a little way behind him again */
        if (this.roof > 0 || g.roof) { if (this._file(g, i, dt, sp)) { g.stuck = !(this.roof > 0) && g.roof && g.vel.lengthSq() < 0.01 ? (g.stuck || 0) + dt : 0; if (g.stuck > 1.5) this._late(g); continue; }          /* he is out, they stand under something with nowhere to go on: by the way round */ if (g.lost > 4) { this._late(g); continue; } g.clip = g.air ? 'hover_idle' : 'at_ease'; g.vel.set(0, 0, 0); continue; }          /* under a roof: in single file, the way he went */
        { const fd = g.pos.distanceTo(p); g.farT = sp < 110 && fd > 60 && fd > (g.fd ?? fd) - 12 * dt ? (g.farT || 0) + dt : 0; g.fd = fd; } if (g.farT > 6)          /* far off and not getting nearer */ { g.farT = 0; this._late(g); continue; }          /* he cannot get to him (shut in by walls): by the way round */
        g.tn = null; g.lost = 0; const row = (i >> 1) + 1, side = i & 1 ? 1 : -1, w = (air ? 2.5 : 1.45) * wide * row * side, b = (air ? 3.0 : 1.8) * wide * row; P.set(p.x + rx * w - fx * b, p.y + (air ? row * 0.35 : 0), p.z + rz * w - fz * b); ground = !air && this._floor(P, p); lead = pl.vel;
        if (!air && !ground) {          /* a lantern, a hedge or a plinth stands at his place: he takes the nearest free place beside it */
          const sx = p.x + rx * w - fx * b, sz = p.z + rz * w - fz * b; if (!g.alt || (g.altT = (g.altT || 0) - dt) <= 0) { g.altT = 0.5; g.alt = null; look: for (const r of [1.1, 1.9, 2.8, 3.8]) for (let k = 0; k < 8; k++) { const a = k * 0.7854 + i; P.set(sx + Math.sin(a) * r, p.y, sz + Math.cos(a) * r); if ((P.x - p.x) ** 2 + (P.z - p.z) ** 2 > 2 && this._floor(P, p)) { g.alt = [P.x - sx, P.z - sz]; break look; } }
            if (!g.alt) for (const k of [0.7, 0.45, 0.25]) { P.set(p.x + (sx - p.x) * k, p.y, p.z + (sz - p.z) * k); if ((P.x - p.x) ** 2 + (P.z - p.z) ** 2 > 2 && this._floor(P, p)) { g.alt = [P.x - sx, P.z - sz]; break; } } }          /* his place is inside a house: closer in to him then */
          if (g.alt) { P.set(sx + g.alt[0], p.y, sz + g.alt[1]); ground = this._floor(P, p); } if (!ground) { const hy = p.y + 2.3 + row * 0.9; let okH = false; for (const [kw, kb] of [[0.45, 0.4], [-0.45, 0.4], [0.45, -0.4], [-0.45, -0.4], [0.12, 0.1]]) { P.set(p.x + rx * w * kw - fx * b * kb, hy, p.z + rz * w * kw - fz * b * kb); if (!S.boxAt(P.x, hy + 1, P.z) && !S.boxAt(P.x, hy + 0.35, P.z) && S.clear(p.x, p.y + 1.5, p.z, P.x, hy + 1, P.z)) { okH = true; break; } } if (!okH) P.set(p.x, p.y + 2.6 + i * 0.8, p.z); g.hov = 1; } else g.hov = 0;          /* nowhere to stand: he hovers near him, above head height, at a place in free air that Vanguard can see; each at his own */
        } else g.alt = null;
      }
      if (!ground && !air && !g.hov && order !== 'hold' && order !== 'home' && !g.quit && !away) P.y += 2.2;          /* nothing to stand on at his place (a hedge, a plinth, the edge of a roof): he hovers over it */
            this._fly(g, P, ground, face, dt, lead, E);
    }
    /* never inside each other, nor inside him: whoever is too close is moved apart, unless that would put him into a wall */
    const apart = (a, b, both) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, q = dx * dx + dy * dy + dz * dz; if (q >= 0.81) return; const r = Math.sqrt(q), k = r > 0.02 ? (0.9 - r) / r * (both ? 0.5 : 1) : 0, ox = r > 0.02 ? dx * k : 0.45, oy = r > 0.02 ? dy * k : 0, oz = r > 0.02 ? dz * k : 0;
      if (both && !S.boxAt(a.x - ox, a.y + 1, a.z - oz)) { a.x -= ox; a.z -= oz; } if (!S.boxAt(b.x + ox, b.y + 1, b.z + oz)) { b.x += ox; b.z += oz; } return oy; };
    for (let i = 0; i < E.length; i++) { const A = E[i]; if (A.gone) continue; for (let j = i + 1; j < E.length; j++) { const B = E[j]; if (B.gone) continue; const oy = apart(A.pos, B.pos, true); if (oy && A.air && B.air) { A.pos.y -= oy; B.pos.y += oy; } } apart(p, A.pos, false); }
  }
  /* under a roof: along the very way he went, one behind the other, so nobody meets a wall. false: he cannot see that way from where he is */
  _file(g, i, dt, sp) {
    const S = this.app.solids, T = this.trail, n = T.length, pos = g.pos; if (!n) return false; let k = g.tn ? T.indexOf(g.tn) : -1;
    if (k < 0) { g.tn = null; let best = 1e9; for (let j = n - 1; j >= 0 && j > n - 70; j--) { const q = T[j], d = Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z); if (d < best && (d < 1 || S.clear(pos.x, pos.y + 1.1, pos.z, q.x, q.y + 1.1, q.z))) { best = d; g.tn = q; k = j; } } if (!g.tn) { g.lost = (g.lost || 0) + dt; return false; } }
    g.lost = 0; const each = 1.4 + Math.min(12, sp * 0.08), gap = Math.max(this.roof > 0 ? ((g.fi ?? i) + 1) * each : 0.9, (g.ahead ?? -1e9) + each),          /* he is out in the open already: they come on along his way until they are out too */ left = T[n - 1].s - g.tn.s + Math.hypot(g.tn.x - pos.x, g.tn.y - pos.y, g.tn.z - pos.z), lag = left - gap, fly = !!g.tn.air, v = lag <= 0.05 ? 0 : Math.min(fly ? FAST : 7, Math.max(1.2, lag * 2.5)); let step = v * dt, dx = 0, dy = 0, dz = 0;
    while (step > 0) { const q = g.tn; dx = q.x - pos.x; dy = q.y - pos.y; dz = q.z - pos.z; const d = Math.hypot(dx, dy, dz); if (d > step) { pos.x += dx / d * step; pos.y += dy / d * step; pos.z += dz / d * step; break; } pos.set(q.x, q.y, q.z); step -= d; if (k >= n - 1) break; g.tn = T[++k]; }
    if (v > 0.1 && Math.hypot(dx, dz) > 0.03) g.yaw = turnTo(g.yaw, Math.atan2(-dx, -dz), 10, dt); const d3 = Math.hypot(dx, dy, dz) || 1; g.vel.set(dx / d3 * v, dy / d3 * v, dz / d3 * v);
    if (fly && !g.air) g.body.once('takeoff', 0.12); if (!fly && g.air && v < 9) { g.body.once('land_impact', 0.08); this.landed = (this.landed || 0) + 1; } g.air = fly; g.roll = damp(g.roll || 0, 0, 6, dt); g.pitch = damp(g.pitch || 0, fly ? Math.min(1, v / 45) * (-Math.PI / 2 + 0.12) : 0, 6, dt); g.ts = 1;
    if (fly) g.clip = v < 22 ? 'hover_idle' : 'fly_cruise'; else if (v > 3.8) { g.clip = 'run'; } else if (v > 0.1) { g.clip = 'walk_proud'; g.ts = Math.max(0.6, Math.min(2.4, v / 1.5)); } else g.clip = 'at_ease';
    return true;
  }
  _fly(g, T, ground, face, dt, lead, E) {
    const app = this.app, S = app.solids, pos = g.pos, v = g.vel, to = W3[1].copy(T).sub(pos), d = to.length(), flat = Math.hypot(to.x, to.z); g.ts = 1;
    if (!g.air) {
      if ((g.pt = (g.pt || 0) + dt) > 0.7) { g.stall = flat > 0.9 && g.pd !== undefined && g.pd - flat < 0.25 ? (g.stall || 0) + 1 : 0; g.pd = flat; g.pt = 0; }
      if (!ground || d > 14 || Math.abs(to.y) > 1.4 || g.stall > 1) { g.stall = 0; g.pd = undefined; g.air = true; v.set(0, 3.5, 0); g.body.once('takeoff', 0.12); }          /* too far to walk, or up there: he takes off */
      else {
        const sp = Math.min(9.5, Math.max(1.2, flat * 2.2 + (lead ? Math.hypot(lead.x, lead.z) * 0.9 : 0))), s = Math.min(flat, sp * dt), pp = app.player.pos, hx = pos.x - pp.x, hz = pos.z - pp.z, hd = Math.hypot(hx, hz) || 1;
        if (flat > 1e-3 && hd < 1.8 && Math.abs(pp.y - pos.y) < 2 && to.x * hx + to.z * hz < 0) { let tx = -hz / hd, tz = hx / hd; if (tx * to.x + tz * to.z < 0) { tx = -tx; tz = -tz; } to.x = (tx + hx / hd * 0.35) * flat; to.z = (tz + hz / hd * 0.35) * flat; const n = Math.hypot(to.x, to.z) / flat; to.x /= n; to.z /= n; }          /* he stands in the way: round him, not through him */
        const nx = flat > 1e-3 ? pos.x + to.x / flat * s : pos.x, nz = flat > 1e-3 ? pos.z + to.z / flat * s : pos.z;
        if (flat > (g.mv ? 0.25 : 0.9) && this._free(nx + to.x / flat * 0.35, pos.y, nz + to.z / flat * 0.35)) { pos.x = nx; pos.z = nz; g.yaw = turnTo(g.yaw, Math.atan2(-to.x, -to.z), 10, dt); if (sp > 3.8) g.clip = 'run'; else { g.clip = 'walk_proud'; g.ts = Math.max(0.6, Math.min(2.4, sp / 1.5)); } g.mv = 1; }
        else { g.mv = 0; g.clip = 'at_ease'; g.yaw = turnTo(g.yaw, face, 5, dt); }
        pos.y = damp(pos.y, T.y, 10, dt); v.set(0, 0, 0); g.pitch = damp(g.pitch, 0, 10, dt); g.roll = damp(g.roll, 0, 10, dt); return;
      }
    }
    /* in the air: towards his place, and along with him */
    const want = W3[2].copy(to).multiplyScalar(ground && d < 12 ? 1.4 : 1.9), wl = want.length(); if (wl > FAST) want.multiplyScalar(FAST / wl);
    if (lead) { want.add(lead); const l = want.length(); if (l > FAST) want.multiplyScalar(FAST / l); }
    if (g.cap) { const l = want.length(); if (l > g.cap) want.multiplyScalar(g.cap / l); }          /* carrying somebody: gently */
    if (g.dive > 0) { g.dive -= dt; if (pos.y - T.y > 4) { want.x *= 0.05; want.z *= 0.05; want.y = -Math.min(40, (pos.y - T.y) * 1.5 + 4); } }          /* something hung between him and his place (a helicopter, a lamp): down beside it first, then in under it */
    else if (ground && flat > 2.5 && want.y < 0) want.y *= 0.35;          /* first over the place, then down */
    /* not through each other, nor through him */
    for (const o of E) if (o !== g) { const dx = pos.x - o.pos.x, dy = pos.y - o.pos.y, dz = pos.z - o.pos.z, q = dx * dx + dy * dy + dz * dz; if (q < 3.24 && q > 1e-4) { const r = Math.sqrt(q), k = (1.8 - r) * 6 / r; want.x += dx * k; want.y += dy * k; want.z += dz * k; } }
    { const pp = app.player.pos, dx = pos.x - pp.x, dy = pos.y - pp.y, dz = pos.z - pp.z, q = dx * dx + dy * dy + dz * dz; if (q < 2.56 && q > 1e-4) { const r = Math.sqrt(q), k = (1.6 - r) * 8 / r; want.x += dx * k; want.y += dy * k; want.z += dz * k; } }
    /* never through a wall: what stands in the way is flown over */
    const s0 = v.length(), ray = this._ray || (this._ray = {}); if (s0 > 2) { const look = Math.min(g.lookMax || 90, Math.max(3, s0 * 0.7)), h = S.raycast(pos.x, pos.y + 1, pos.z, v.x / s0, v.y / s0, v.z / s0, look, ray); if (h && !(ground && flat < 6 && h.y < T.y + 0.4)) { const t = 1 - h.t / look,          /* the floor he is coming down to is not a wall */ brake = 1 - 0.75 * t; want.y = Math.max(want.y, 10 + 40 * t); want.x *= brake; want.z *= brake; } }
    const k = 1 - Math.exp(-dt * 3.2); v.x += (want.x - v.x) * k; v.y += (want.y - v.y) * k; v.z += (want.z - v.z) * k;
    let nx = pos.x + v.x * dt, ny = pos.y + v.y * dt, nz = pos.z + v.z * dt;
    const can = (x, y, z) => S.clear(pos.x, pos.y + 1, pos.z, x, y + 1, z) && this._free(x, y, z);
    if (can(nx, ny, nz)) { g.over = 0; g.oa = undefined; }
    else if ((v.y < 0 || want.y < 0) && flat < 14 && (g.over = (g.over || 0) + dt) > 0.5) {          /* a roof or a helicopter lies between him and his place under it: across it towards Vanguard, who stands in the open, and down there */
      const pp = app.player.pos; if (g.oa === undefined) g.oa = Math.hypot(pp.x - pos.x, pp.z - pos.z) > 1 ? Math.atan2(pp.x - pos.x, pp.z - pos.z) : g.yaw; v.set(0, 0, 0); nx = pos.x; nz = pos.z; ny = pos.y + (S.boxAt(pos.x, pos.y + 0.35, pos.z) ? 2 * dt : 0);
      const ox = nx + Math.sin(g.oa) * 11 * dt, oz = nz + Math.cos(g.oa) * 11 * dt; if (S.clear(pos.x, pos.y + 1, pos.z, ox, ny + 1, oz) && !S.boxAt(ox, ny + 1, oz)) { nx = ox; nz = oz; g.dive = 6; } else g.oa += 1.3;
    }
    else if (v.y < 0 && can(nx, pos.y, nz)) { ny = pos.y; v.y = 0; }          /* something under him: he stays over it */
    else { v.x *= 0.1; v.z *= 0.1; v.y = Math.max(v.y, 12); nx = pos.x; nz = pos.z; ny = pos.y + v.y * dt; if (!can(nx, ny, nz)) { ny = pos.y; v.y = 0; } }          /* a wall: up and over */
    const gy = S.groundAt(nx, nz) || 0; if (ny < gy) { ny = gy; if (v.y < 0) v.y = 0; } pos.set(nx, ny, nz);
    if (ground && flat < 1.1 && pos.y - T.y > 0.3 && Math.abs(v.y) < 0.2) { if ((g.hang = (g.hang || 0) + dt) > 1.2) g.clip = 'hover_idle'; } else g.hang = 0;
    /* down: on one knee */
    if (ground && flat < 1.1 && Math.abs(pos.y - T.y) < 0.3 && s0 < 9) { g.air = false; pos.y = T.y; v.set(0, 0, 0); g.clip = 'at_ease'; g.mv = 0; g.pitch = g.roll = 0; g.body.once('land_impact', 0.08); this.landed = (this.landed || 0) + 1; app.particles?.dustBurst?.(pos.x, pos.y + 0.05, pos.z, 0, 1, 0, 0.18, undefined, 3); return; }
    const hs = Math.hypot(v.x, v.z), sp = v.length(), prev = g.yaw; g.yaw = turnTo(g.yaw, hs > 3 ? Math.atan2(-v.x, -v.z) : face, 6, dt); const turn = wrap(g.yaw - prev) / Math.max(dt, 1e-4), lean = Math.min(1, sp / 45), climb = Math.atan2(v.y, Math.max(hs, 0.01));
    g.pitch = damp(g.pitch, lean * (-Math.PI / 2 + 0.12) + lean * climb, 6, dt); g.roll = damp(g.roll, Math.max(-0.9, Math.min(0.9, -turn * 0.35 * lean)), 5, dt); g.clip = sp < 22 ? 'hover_idle' : sp < 230 ? 'fly_cruise' : 'fly_fast';
    /* a soft trail of gold behind each */
    if (sp > 18 && (g.tr = (g.tr || 0) - dt) <= 0) { g.tr = 0.045; app.particles?.spawn?.(PART.SPARK, pos.x - v.x * 0.012, pos.y + 0.9, pos.z - v.z * 0.012, { vx: v.x * 0.15, vy: v.y * 0.15, vz: v.z * 0.15, size: 0.05 + Math.random() * 0.05, life: 0.55 + Math.random() * 0.4, color: [1, 0.78, 0.36], alpha: 0.5, drag: 2.5, gravity: 0, spin: 0 }); }
  }
  remove(g) { const i = this.list.indexOf(g); if (i < 0) return; g.gone = true; this.fight.gone(g); this.list.splice(i, 1); for (const p of g.parts) this.app.gfx.scene.remove(p.me); this.app.gfx.scene.remove(g.body.root); g.body.meshes[0]?.skeleton?.dispose?.(); g.body.mixer?.stopAllAction(); }
  step(dt) {
    this._posts(); this._escort(dt); if (!this.list.length) return; const me = this.app.player.pos; this._dress(); const src = this.app.wardrobe?.mats?.[0], cam = this.app.gfx.camera; let n = 0;
    const FA = this.app.fort?.F?.at, now = this.app.time || 0;
    for (const g of this.list) {
      if (g.post && g.daze > 0) this.fight.dazedPost(g, dt);
      if (g.fly && g.post && FA) { g.vel ||= new THREE.Vector3(); if (g.fly.hover) { g.pos.y = g.fly.y + Math.sin(now * 0.9 + g.phase) * 0.12; g.vel.set(0, 0, 0); } else { const a = g.fly.a += dt * ROUND[2] / ROUND[0], s = Math.sin(a), c = Math.cos(a); g.pos.set(FA.x + s * ROUND[0], FA.y + ROUND[1] + Math.sin(a * 3 + g.phase) * 1.5, FA.z + c * ROUND[0]); g.vel.set(c * ROUND[2], 0, -s * ROUND[2]); g.yaw = Math.atan2(-c, s); g.pitch = -0.42; g.roll = 0.1; } }
      g.at ||= g.pos.clone(); if (src) for (const m of g.own) if (m.map !== src.map) { m.map = src.map; m.normalMap = src.normalMap; m.roughnessMap = src.roughnessMap; m.metalnessMap = src.metalnessMap; if (m.aoMap) m.aoMap = src.aoMap; m.needsUpdate = true; }
      const d2 = cam.position.distanceToSquared(g.pos), far = d2 > 45 * 45, mid = d2 > 14 * 14, near = d2 < 81; g.wait = (g.wait || 0) + dt; const still = !g.body.oneShot && g.sal === undefined && g.clip === g.was && g.pos.distanceToSquared(g.at || (g.at = g.pos.clone())) < 1e-6 && g.yaw === g.wasYaw;
      if (!still || d2 < 64 || g.wait > (far ? 0.5 : 0.12) + (n % 5) * 0.01) { g.body.update(still ? g.wait : dt); g.wait = 0; g.was = g.clip; g.wasYaw = g.yaw; g.at.copy(g.pos); }          /* one who stands on a post a little way off breathes a few times a second, not on every picture */
      { const sp = g.vel && g.air ? g.vel.length() : 0, a = 0.006 + Math.min(1, sp / 60) * 0.05, cp = Math.cos(g.pitch || 0), sn = -Math.sin(g.pitch || 0); g.wind.set(Math.sin(g.yaw) * cp * a, sn * a, Math.cos(g.yaw) * cp * a, g.wind.w); }          /* the cape is blown off his back: behind him when he stands, upwards when he lies in the air */
      g.body.setLod(cam); n++; g.hail = Math.max(0, (g.hail || 0) - dt); if (g.post && !g.fly && !g.hail && g.sal === undefined && me.distanceToSquared(g.pos) < 30) { g.hail = 40; g.sal = -((n * 0.37) % 0.3); }          /* he passes: the spear on the floor and the fist on the chest, not all on the same beat */ for (const p of g.parts) { p.me.visible = p.lo !== near; p.me.castShadow = !far; p.me.userData.hide = g.noSpear ? 1 : 0; } for (const m of g.body.meshes) m.castShadow = !far;          /* far away: no trim, and no shadow of what is too small to see */
    }
  }
}
