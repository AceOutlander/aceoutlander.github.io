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
import { attribute, uniform, select, vec3, float } from 'three/tsl';

const M = new THREE.Matrix4(), LIGHT = { sovereign: [1, 0.6, 0.12], saint: [1, 0.76, 0.4], monarch: [1, 0.33, 0.08], thunderhead: [0.4, 0.57, 1], baresteel: [1, 0.93, 0.8], standard: [1, 0.6, 0.12] };
/* how many serve him is on his roll: sim/guardroll.js */
/* where they stand, from the middle of the fortress: the gate, the throne, the lift, the stair, the cells; whoever is left stands in two ranks along the way from the gate */
/* the third number is where a guard looks, as the fortress gives it for its people (0 = out of the gate); his own body turns the other way round, so half a turn is added */
const POSTS = [[-3.9, 40.6, 0], [3.9, 40.6, 0], [-4.6, -20.6, 0], [4.6, -20.6, 0], [-6.6, -35.6, 0], [-3.0, -35.6, 0], [-31.6, -38.2, 1.57], [-39.2, -7.2, -1.57]];
export const SIZE = { guard: 0.985, veteran: 0.99, elite: 0.995, captain: 1 };          /* beside him: never more than 3 percent apart, and always the whole body evenly */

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
    const g = this.g; this.root.position.copy(g.pos); this.root.rotation.set(0, g.yaw, 0); this.pivot.rotation.set(0, 0, 0); this.root.scale.setScalar(g.k);
    if (!this.oneShot) this.play(this.first(g.clip, 'idle_a'), 0.3); if (!this.apart) { this.apart = true; this._mix(g.phase); }          /* each stands and breathes in his own time */ this._mix(dt); this.root.updateMatrixWorld(true);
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

export class Guards {
  constructor(app) { this.app = app; this.list = []; this.kits = null; this.suit = ''; }
  async _kit() {
    if (this.kits) return this.kits; const base = new URL('../../assets/guards/', import.meta.url).href, L = new GLTFLoader(), K = this.kits = {};
    /* ONE material for everything a guard wears: each corner knows what it is made of (0 plate, 1 gold, 2 light, 3 cloth, 4 dark, 5 shaft), so a guard's kit is one draw. */
    const U = this.U = { plate: uniform(new THREE.Color(0.02, 0.02, 0.02)), cloth: uniform(new THREE.Color(0.3, 0.02, 0.03)), light: uniform(new THREE.Color(1, 0.5, 0.1)) }, k = attribute('kind', 'float'), is = i => k.greaterThan(i - 0.5).and(k.lessThan(i + 0.5)), m = this.mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }); m.name = 'guardkit';
    m.colorNode = select(is(0), U.plate, select(is(1), vec3(1, 0.74, 0.3), select(is(2), vec3(0, 0, 0), select(is(3), U.cloth, select(is(4), vec3(0.004, 0.004, 0.005), vec3(0.012, 0.01, 0.009))))));
    m.metalnessNode = select(is(0), float(0.9), select(is(1), float(1), select(is(5), float(0.6), float(0)))); m.roughnessNode = select(is(0), float(0.3), select(is(1), float(0.25), select(is(3), float(0.9), float(0.5)))); m.emissiveNode = select(is(2), U.light.mul(6), vec3(0, 0, 0));
    const KIND = { plate: 0, gold: 1, light: 2, cloth: 3, dark: 4, shaft: 5 };
    /* One guard must cost little: the pieces of one material become ONE skinned mesh on his skeleton, every corner held by the one bone it rides on. */
    const names = this.app.hero.meshes[0].skeleton.bones.map(b => b.name);
    for (const r of ['guard', 'veteran', 'elite', 'captain', 'guard_lo', 'veteran_lo', 'elite_lo', 'captain_lo']) {          /* _lo: the simple version, for more than a few steps away */
      const g = await L.loadAsync(base + 'kit_' + r + '.glb'), list = []; g.scene.traverse(o => { if (o.isMesh) { const [bone, c0] = o.name.split('__'), c = c0.replace(/[._]\d+$/, ''), i = names.indexOf(bone); if (i >= 0) list.push({ i, kind: KIND[c] ?? 0, geo: o.geometry }); } });
      let nv = 0, ni = 0; for (const p of list) { nv += p.geo.attributes.position.count; ni += p.geo.index.count; } const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), kd = new Float32Array(nv), idx = new Uint32Array(ni); let v = 0, q = 0;
      for (const p of list) { const a = p.geo.attributes, n = a.position.count; pos.set(a.position.array.subarray(0, n * 3), v * 3); nrm.set(a.normal.array.subarray(0, n * 3), v * 3); for (let j = 0; j < n; j++) { si[(v + j) * 4] = p.i; sw[(v + j) * 4] = 1; kd[v + j] = p.kind; } const ix = p.geo.index.array; for (let j = 0; j < ix.length; j++) idx[q++] = ix[j] + v; v += n; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setAttribute('kind', new THREE.BufferAttribute(kd, 1)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); K[r] = geo;
    }
    return K;
  }
  _dress() {          /* the house colours of the suit he has on */
    const w = this.app.wardrobe, now = w?.now || 'sovereign'; if (now === this.suit) return; this.suit = now; const u = UNIFORM[now] || UNIFORM.sovereign, U = this.U, p = now === 'monarch' ? u[1] : u[0], l = LIGHT[now] || LIGHT.sovereign;
    U.plate.value.setRGB(p[0], p[1], p[2]); U.cloth.value.setRGB(Math.min(1, u[0][0] * 1.8), Math.min(1, u[0][1] * 1.8), Math.min(1, u[0][2] * 1.8)); U.light.value.setRGB(l[0], l[1], l[2]);
  }
  async add(rank = 'guard') {
    const K = await this._kit(), b = new Body(this.app), g = { rank, pos: new THREE.Vector3(), yaw: 0, k: SIZE[rank] || 1, clip: 'at_ease', body: b, parts: [], phase: Math.random() * 6 }; b.g = g;
    if (!this.gltf) this.gltf = new GLTFLoader().loadAsync(new URL('../../assets/hero/vanguard.glb', import.meta.url).href); const src0 = await this.gltf;          /* his model is read once; every guard is a copy of it with its own skeleton */
    await b.load({ gltf: { scene: copy(src0.scene), animations: [] }, anims: [] }); b.clips = this.app.hero.clips; g.own = [...new Set(b.meshes.map(x => x.material).filter(x => x.name === 'body'))];
    for (const m of b.meshes) if (m.isEyes) m.visible = false; b.lods = b.lods.map(l => l.filter(m => !m.isEyes));          /* the face is behind a closed helm */
    const sk = b.meshes[0].skeleton, kind = K[rank] ? rank : 'guard'; for (const lo of [false, true]) { const me = new THREE.SkinnedMesh(K[kind + (lo ? '_lo' : '')], this.mat); me.bind(sk, new THREE.Matrix4()); me.frustumCulled = false; me.visible = !lo; this.app.gfx.scene.add(me); g.parts.push({ me, lo }); }
    this.list.push(g); return g;
  }
  /* At the fortress: everyone on his roll (sim/guardroll.js) on a post, the highest ranks nearest to him: the gate, the throne, the lift, the stair,
     the cells, and whoever is left in two ranks along the way from the gate. Gone again when he leaves. */
  async _posts() {
    const f = this.app.fort, F = f?.F, R = this.app.guardroll, here = f?.here && F?.at && R; if (this.busy) return;
    if (!here) { if (this.key) { for (const g of this.list.filter(g => g.post)) this.remove(g); this.key = ''; } return; }
    const id = q => q.n + ':' + q.rank, roll = R.s.on.slice().sort((a, b) => b.rank - a.rank || a.n - b.n), key = roll.map(id).join(',') || '-'; if (key === this.key) return;
    this.busy = true; try {
      for (const ag of f.staff.slice()) if (ag.fort?.who === 'guard') { this.app.crowd.remove(ag); f.staff.splice(f.staff.indexOf(ag), 1); }          /* the old guards of the staff give up their posts */
      const have = new Map(); for (const g of this.list.filter(g => g.post)) { const k = id(g.who); if (roll.some(q => q === g.who) && !have.has(k)) have.set(k, g); else this.remove(g); }          /* released, or raised: the old armour goes */
      for (let i = 0; i < roll.length; i++) { const q = roll[i]; let g = have.get(id(q)); if (!g) { g = await this.add(RANKS[q.rank].id); g.who = q; g.post = true; g.clip = 'idle_a'; } const p = POSTS[i];
        if (p) { g.pos.set(F.at.x + p[0], F.at.y + 0.062, F.at.z + p[1]); g.yaw = p[2] + Math.PI; } else { const k = i - POSTS.length, side = k % 2 ? 1 : -1; g.pos.set(F.at.x + side * 4.3, F.at.y + 0.062, F.at.z + 33 - Math.floor(k / 2) * 2.4);          /* outside the ranks of eight in which a big crew stands behind the gate (staff.js, x up to 3.3) */ g.yaw = side > 0 ? Math.PI / 2 : -Math.PI / 2; }          /* the ranks look at the way between them */
        if (!f.here) return; }
      this.key = key; } finally { this.busy = false; }
  }
  remove(g) { const i = this.list.indexOf(g); if (i < 0) return; this.list.splice(i, 1); for (const p of g.parts) this.app.gfx.scene.remove(p.me); this.app.gfx.scene.remove(g.body.root); g.body.meshes[0]?.skeleton?.dispose?.(); g.body.mixer?.stopAllAction(); }
  step(dt) {
    this._posts(); if (!this.list.length) return; const me = this.app.player.pos; this._dress(); const src = this.app.wardrobe?.mats?.[0], cam = this.app.gfx.camera; let n = 0;
    for (const g of this.list) {
      g.at ||= g.pos.clone(); if (src) for (const m of g.own) if (m.map !== src.map) { m.map = src.map; m.normalMap = src.normalMap; m.roughnessMap = src.roughnessMap; m.metalnessMap = src.metalnessMap; if (m.aoMap) m.aoMap = src.aoMap; m.needsUpdate = true; }
      const d2 = cam.position.distanceToSquared(g.pos), far = d2 > 45 * 45, mid = d2 > 14 * 14, near = d2 < 81; g.wait = (g.wait || 0) + dt; const still = !g.body.oneShot && g.sal === undefined && g.clip === g.was && g.pos.distanceToSquared(g.at || (g.at = g.pos.clone())) < 1e-6 && g.yaw === g.wasYaw;
      if (!still || d2 < 64 || g.wait > (far ? 0.5 : 0.12) + (n % 5) * 0.01) { g.body.update(still ? g.wait : dt); g.wait = 0; g.was = g.clip; g.wasYaw = g.yaw; g.at.copy(g.pos); }          /* one who stands on a post a little way off breathes a few times a second, not on every picture */
      g.body.setLod(cam); n++; g.hail = Math.max(0, (g.hail || 0) - dt); if (g.post && !g.hail && g.sal === undefined && me.distanceToSquared(g.pos) < 30) { g.hail = 40; g.sal = -((n * 0.37) % 0.3); }          /* he passes: the spear on the floor and the fist on the chest, not all on the same beat */ for (const p of g.parts) { p.me.visible = p.lo !== near; p.me.castShadow = !far; } for (const m of g.body.meshes) m.castShadow = !far;          /* far away: no trim, and no shadow of what is too small to see */
    }
  }
}
