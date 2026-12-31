// The stage of a concert at the Harrow Bowl: floor, frame, loudspeakers, lamps, amplifiers, drums, the instruments in the players'
// hands. Every piece is a model made in Blender (tools/vanguard/fortress/stage.py); this file only puts them where they belong.
// The band's movements (tools/vanguard/people/authored.py) are made for exactly these places and for 120 beats a minute.
import * as THREE from 'three/webgpu';
import { FortLook } from './fortlook.js';
import { G, STAGE } from './bowl.js';

const H = Math.PI / 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = V(), B = V(), C = V();
export const TOP = 12.5, RATE = 1.06, FLOOR = STAGE.y + 0.05;
const X0 = STAGE.x - STAGE.d / 2, X1 = STAGE.x + STAGE.d / 2, W = STAGE.w / 2;
// how a guitar hangs on its player, from the pelvis, in the player's own space (x: left, z: forward). The same numbers as in stage.py
const HOLD = V(-0.06, 0.13, 0.15), NECK = V(0.92, 0.36, 0.10).normalize(), FACE = V(0, 0, 1).addScaledVector(NECK, -NECK.z).normalize(), DOWN = V().crossVectors(NECK, FACE), HANG = new THREE.Matrix4().makeBasis(DOWN, NECK, FACE).setPosition(HOLD);
// where everybody stands: x, z on the stage, height over its floor, what they play, what they come on with
export const PLACES = [
  { x: X1 - 1.9, z: 0, y: 0, play: 'sing', hold: 'c_handmic', lead: true },
  { x: X1 - 3.4, z: 4.6, y: 0, play: 'play_guitar', hold: 'c_guitar' },
  { x: X1 - 3.4, z: -4.6, y: 0, play: 'play_bass', hold: 'c_bass' },
  { x: X1 - 6.2, z: 6.6, y: 0, play: 'play_keys' },
  { x: X0 + 3.6 - 0.52, z: 0, y: 0.6, play: 'play_drums', sit: 0.515 },
];
export class StageSet {
  constructor(app, bowl) {
    this.app = app; this.b = bowl; this.o = new THREE.Group(); this.o.name = 'stage_set'; this.o.position.set(bowl.x, 0, bowl.z); app.gfx.scene.add(this.o); this.put = {}; this.lamps = []; this.held = []; this.ready = this._fill(); this._lay();
  }
  // a piece: x, y, z on the pitch, r which way it looks (H: to the crowd), stretched by s, tipped forward by tip, rolled by roll
  P(id, x, y, z, r = H, s = null, tip = 0, roll = 0) { (this.put[id] ||= []).push([x, y, z, r, s, tip, roll]); }
  _lay() {
    const P = (...a) => this.P(...a), ky = (FLOOR + 0.002 - G) / 1.7;
    // ---- the floor: two metres a piece; its edges have a frame and a skirt
    { const nz = 12, nx = 7, sz = STAGE.w / nz / 2, sx = STAGE.d / nx / 2; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) P(i ? 'c_floor' : 'c_deck', X1 - i * 2 * sx, G, -W + (j + 0.5) * 2 * sz, H, [sz, ky, sx]); for (const s of [-1, 1]) for (let i = 0; i < nx; i++) P('c_deck', X0 + (i + 0.5) * 2 * sx, G - 0.004, s * W, s > 0 ? 0 : Math.PI, [sx, ky, 0.4]); }
    for (const s of [-1, 1]) P('c_steps', X0 + 2.2, G, s * (W + 1.62), s > 0 ? 0 : Math.PI, [1, ky, 1]);
    // ---- the frame: pieces of two metres, laid from a to c
    const span = (a, c) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = Math.round(L / 2), k = L / n / 2, up = Math.abs(c[1] - a[1]) > 1, deep = Math.abs(c[2] - a[2]) > 1; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; P('c_truss', a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u, deep ? H : 0, [k, 1.3, 1.3], 0, up ? H : 0); } };
    const xs = [X0 + 0.5, (X0 + X1) / 2, X1 - 0.5], zs = [-W - 0.7, W + 0.7]; for (const z of zs) for (const x of [xs[0], xs[2]]) span([x, G, z], [x, TOP - 0.33, z]); for (const x of xs) span([x, TOP, -W - 1.1], [x, TOP, W + 1.1]); for (const z of zs) span([X0, TOP, z], [X1, TOP, z]); for (const s of [-1, 1]) span([X1 - 0.5, TOP + 0.66, s * (W - 0.4)], [X1 - 0.5, TOP + 0.66, s * (W + 3.6)]);
    // ---- sound: two long lines of boxes that bend towards the front rows, the low ones on the ground
    for (const s of [-1, 1]) { let x = X1 - 0.1, y = TOP - 0.55, a = -0.02; for (let i = 0; i < 12; i++) { y -= 0.362 * Math.cos(a); x -= 0.362 * Math.sin(a) * 0.9; P('c_array', x, y, s * (W + 2.6), H - s * 0.06, null, a); a += 0.004 + i * 0.0032; } for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) P('c_sub', X1 + 0.75, G + j * 0.63, s * (W - 1.1 - i * 1.32)); }
    for (const z of [-5.6, -2, 2, 5.6]) P('c_wedge', X1 - 0.75, FLOOR, z, H + z * 0.02); P('c_wedge', X1 - 5.1, FLOOR, 7.5, H + 0.5);
    // ---- what they play on
    P('c_riser', X0 + 3.6, FLOOR, 0); P('c_drums', X0 + 3.6, FLOOR + 0.601, 0); for (const z of [4.1, 5.5]) P('c_amp', X0 + 3.0, FLOOR, z, H - 0.04); P('c_bassamp', X0 + 3.0, FLOOR, -4.4, H + 0.05); P('c_bassamp', X0 + 3.0, FLOOR, -5.2, H + 0.05); P('c_keys', X1 - 6.2 + 0.45, FLOOR, 6.6, H); P('c_stand', X0 + 3.3, FLOOR, 7.0, H + 0.3); P('c_stand', X0 + 3.3, FLOOR, -6.8, H - 0.3);
    for (const [x, z] of [[X1 - 0.95, 1.5], [PLACES[1].x + 0.52, PLACES[1].z], [PLACES[2].x + 0.52, PLACES[2].z]]) P('c_mic', x, FLOOR, z, -H);
    for (const [x, z, r] of [[X0 + 1.2, 9.6, 0.2], [X0 + 1.1, 11.2, -0.1], [X0 + 1.3, -10.2, 0.15]]) P('c_case', x, FLOOR, z, r); P('c_case', X0 - 1.6, G, 6, 0.4); P('c_case', X0 - 1.9, G, 4.1, 1.3);
    // ---- the fence in front, the sound desk in the middle of the crowd
    for (let i = 0; i < 26; i++) P('c_fence', X1 + 3.1, G, (i - 12.5) * 1.2); const d = this.desk = { x: X1 + 21, z: 0 }; P('c_riser', d.x, G, 0, H, [1, 0.35, 0.9]); P('c_desk', d.x - 0.2, G + 0.21, 0, -H); for (const s of [-1, 1]) { P('c_fence', d.x + s * 1.75, G, -0.61, s * H, [1, 1, 0.5]); P('c_fence', d.x + s * 1.75, G, 0.61, s * H, [1, 1, 0.5]); for (const q of [-0.6, 0.6]) P('c_fence', d.x + q, G, s * 1.98, s > 0 ? 0 : Math.PI, [1, 1, 0.5]); }
    // ---- the lamps
    for (let i = 0; i < 9; i++) this.lamps.push([X1 - 0.5, TOP - 0.34, (i - 4) * 2.7]); for (let i = 0; i < 7; i++) this.lamps.push([X0 + 0.5, TOP - 0.34, (i - 3) * 3.3]); for (const [x, y, z] of this.lamps) P('c_head', x, y, z);
  }
  async _fill() {
    const L = this.app._stageLook ||= new FortLook(this.app, { small: true, base: 'stage' }); try { await L.list(); await L.tiles(); } catch { return; } if (this.dead) return; const mat = L.material(false), far = this.app.gfx.preset.label === 'Low';
    const inner = (id) => { const I = L.index.chunks[id]; return new THREE.Matrix4().makeScale(I.s, I.s, I.s).setPosition(I.c[0], I.c[1], I.c[2]); };
    for (const id in this.put) {
      const g = await L.part(id), T = inner(id), P = this.put[id]; if (this.dead) return; const m = new THREE.InstancedMesh(g[far && g[1] ? 1 : 0], mat, P.length); m.name = id;
      P.forEach(([x, y, z, r, s, tip, roll], i) => { Q.setFromEuler(E.set(tip, r, roll, 'YXZ')); m.setMatrixAt(i, M.compose(A.set(x, y, z), Q, s ? B.set(...s) : B.set(1, 1, 1)).multiply(T)); });
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.o.add(m); await new Promise(r => setTimeout(r, 10)); if (this.dead) return;
    }
    for (const p of PLACES) if (p.hold) { const g = (await L.part(p.hold))[0]; if (this.dead) return; const m = new THREE.Mesh(g, mat); m.name = p.hold; m.matrixAutoUpdate = false; m.frustumCulled = false; m.castShadow = true; m.visible = false; m.userData.T = inner(p.hold); this.app.gfx.scene.add(m); this.held.push({ m, p }); }
    this.full = true;
  }
  // the instruments follow the people who hold them. who(i): the person at place i, or null
  frame(who) {
    const P = this.app.people; for (const { m, p } of this.held) {
      const a = who(PLACES.indexOf(p)); m.visible = !!a; if (!a) continue;
      if (p.hold === 'c_handmic') { P.jointPos(a.id, 'middle1_r', A); P.jointPos(a.id, 'hand_r', B); P.jointPos(a.id, 'head', C); C.y += 0.03; C.x += Math.sin(a.yaw) * 0.1; C.z += Math.cos(a.yaw) * 0.1; const palm = A.lerp(B, 0.3), up = C.sub(palm).normalize(); B.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); const x = V().crossVectors(up, B).normalize(), z = V().crossVectors(x, up); M.makeBasis(x, up, z).setPosition(palm.addScaledVector(B, 0.03)); }
      else { P.jointPos(a.id, 'pelvis', A); M.makeRotationY(a.yaw).setPosition(A).multiply(HANG); }
      m.matrix.copy(M).multiply(m.userData.T); m.matrixWorldNeedsUpdate = true;
    }
  }
  close() { this.dead = true; this.o.removeFromParent(); for (const m of this.o.children) m.dispose?.(); for (const { m } of this.held) m.removeFromParent(); this.held = []; }
}
void M2; void M3; void UP;
