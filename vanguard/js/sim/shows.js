// What the Harrow Bowl does when nobody plays football in it: a concert with a stage, a light show and six hundred people
// on the grass, and Vanguard Day, where he is the show: rings to fly through, a flame to light with his eyes, a landing
// on the spot, all of it for the children's wing of St. Brigid.
import * as THREE from 'three/webgpu';
import { attribute, uniform, float, vec3, uv, smoothstep, normalView, abs, pow } from 'three/tsl';
import { Kit } from '../world/kit.js';
import { PSTATE as S } from './crowd.js';
import { P as PART } from '../gfx/particles.js';
import { G, PITCH, STAGE } from '../world/bowl.js';
import { StageSet, PLACES, TOP, RATE, FLOOR } from '../world/stageset.js';

const R = Math.random, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick = l => l[Math.floor(R() * l.length)];
export const ARTISTS = [{ name: 'NOVA LISK', col: '#ff5fb0', songs: ['Undertow', 'Glass Ferry', 'Hold the Light', 'Harrow After Dark'], cast: ['civ_f_dress', 'civ_f_skirt', 'civ_f_tee', 'civ_m_track', 'civ_m_denim'] }, { name: 'THE LONG QUAY', col: '#5fd0ff', songs: ['Salt', 'Rope and Tide', 'Last Tram Home', 'Everybody Swims'], cast: ['civ_m_denim', 'civ_m_shirt', 'civ_f_purple', 'civ_m_polo', 'civ_m_track'] }, { name: 'MAMA VOLT', col: '#ffd23d', songs: ['Copper Heart', 'Eleven Volts', 'Brass Rain', 'Up on the Roof'], cast: ['biz_f_red', 'civ_m_blazer', 'civ_f_pink', 'civ_m_denim', 'civ_f_skirt'] }];

// long soft cones of light, additive
export class Beams {
  constructor(app, n) {
    const g = new THREE.CylinderGeometry(0.16, 2.6, 1, 14, 1, true); g.translate(0, -0.5, 0); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); this.k = uniform(1); m.colorNode = attribute('bc', 'vec3').mul(this.k); m.opacityNode = pow(abs(normalView.z), float(1.6)).mul(smoothstep(0, 0.9, uv().y).mul(0.24).add(0.015)); m.fog = false; void vec3;
    this.n = n; this.c = new Float32Array(n * 3); g.setAttribute('bc', this.a = new THREE.InstancedBufferAttribute(this.c, 3)); this.m = new THREE.InstancedMesh(g, m, n); this.m.frustumCulled = false; this.m.renderOrder = 5; app.gfx.scene.add(this.m); this._q = new THREE.Quaternion(); this._d = new THREE.Vector3(); this._u = new THREE.Vector3(0, -1, 0); this._M = new THREE.Matrix4(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  set(i, x, y, z, dx, dy, dz, len, w, r, g, b) { this._d.set(dx, dy, dz).normalize(); this.m.setMatrixAt(i, this._M.compose(this._p.set(x, y, z), this._q.setFromUnitVectors(this._u, this._d), this._s.set(w, len, w))); this.c.set([r, g, b], i * 3); }
  done() { this.m.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; }
  close() { this.m.removeFromParent(); this.m.geometry.dispose(); }
}

// An evening: the crew carries and checks (from the opening of the gates), somebody with a guitar plays for those who are early, the
// lights go out, the band walks on, the singer comes last, four songs, a bow. Everybody moves on the beat of the recording one hears.
const CREW = ['civ_m_denim', 'civ_m_polo', 'civ_f_tee'], BPS = 2 * RATE;
export class Concert {
  constructor(st, art) {
    this.st = st; this.app = st.app; this.b = st.bowl; this.art = art; this.t = 0; this.song = -1; this.songT = 0; this.cast = []; this.crew = []; this.c = new THREE.Color(art.col); this.sung = false; this.ph = 'check'; this.phT = 0; this.mt = 0; this.loudness = 0; const b = this.b, K = new Kit(), { x: X, y: Y, w: W, d: D } = STAGE, x0 = X - D / 2, x1 = X + D / 2, T = TOP; this.front = b.x + x1;
    // what nobody comes near: the dark under the floor and the cloth over the frame. Everything else is modelled (world/stageset.js)
    K.paint([0.03, 0.031, 0.035], 0, 0.9).box(x0 + 0.1, G, -W / 2 + 0.12, x1 - 0.12, Y - 0.06, W / 2 - 0.12); K.paint([0.05, 0.05, 0.055], 0, 0.9).box(x0 - 0.3, T + 0.42, -W / 2 - 1.3, x1 + 0.1, T + 0.5, W / 2 + 1.3).box(x0 + 0.15, Y + 0.05, -W / 2 + 0.2, x0 + 0.22, T - 0.4, W / 2 - 0.2);
    this.root = new THREE.Group(); this.root.position.set(b.x, 0, b.z); const m = K.mesh(b.mat, 'stage'); this.root.add(m); this.boxes = []; const S0 = this.app.solids, add = (a, c, d, e, f, g) => this.boxes.push(S0.add(b.x + a, c, b.z + d, b.x + e, f, b.z + g, { type: 'place' })); add(x0, 0, -W / 2, x1, FLOOR, W / 2); add(x0, T - 0.4, -W / 2 - 1, x1, T + 0.6, W / 2 + 1); for (const s of [-1, 1]) for (const x of [x0 + 0.5, x1 - 0.5]) add(x - 0.35, 0, s * (W / 2 + 0.7) - 0.35, x + 0.35, T, s * (W / 2 + 0.7) + 0.35);
    add(x0 + 1.9, FLOOR, -1.7, x0 + 5.1, FLOOR + 0.6, 1.7); add(x1 + 3.0, 0, -15.6, x1 + 3.2, 1.2, 15.6); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = s * (W / 2 + 1.62 - i * 0.27); add(x0 + 1.6, 0, Math.min(z, z - s * 0.3), x0 + 2.8, G + 0.283 * (i + 1), Math.max(z, z - s * 0.3)); } add(x1 + 19.2, 0, -2, x1 + 22.8, 1.25, 2);
    // the wall of light behind them shows what the big screens show
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(17, 7.4), this._wallMat()); wall.position.set(x0 + 0.9, Y + 5.6, 0); wall.rotation.y = Math.PI / 2; this.root.add(wall); this.app.gfx.scene.add(this.root); this.lamps = []; for (let i = 0; i < 9; i++) this.lamps.push([x1 - 0.35, T - 0.9, (i - 4) * 2.7]); for (let i = 0; i < 7; i++) this.lamps.push([x0 + 0.65, T - 0.9, (i - 3) * 3.3]); this.beams = new Beams(this.app, this.lamps.length + 8); this._floorCrowd(); this._title();
    this.set = new StageSet(this.app, b);
  }
  _wallMat() { const c = this.wall = document.createElement('canvas'); c.width = 512; c.height = 224; this.wt = new THREE.CanvasTexture(c); this.wt.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: this.wt }); m.color.setScalar(1.6); return m; }
  // the people on the grass: closest in front of the fence, everybody turned to the one who sings, a way round the sound desk
  _floorCrowd() {
    const L = [], b = this.b, x0 = STAGE.x + STAGE.d / 2 + 4.1, tx = STAGE.x + STAGE.d / 2 - 1.9; for (let r = 0; r < 30; r++) { const x = x0 + r * (0.78 + r * 0.008), w = Math.min(27, 13 + r * 1.0), gap = 0.62 + r * 0.017; for (let z = -w + (r % 2) * gap / 2; z <= w; z += gap) if (R() < 0.97 - r * 0.012) { const px = x + (R() - 0.5) * 0.34, pz = z + (R() - 0.5) * 0.26, k = px - STAGE.x - STAGE.d / 2; if (k > 18.6 && k < 23.4 && Math.abs(pz) < 2.5) continue; L.push({ x: b.x + px, y: G + 0.1, z: b.z + pz, yaw: Math.atan2(tx - px, -pz) + (R() - 0.5) * 0.3 }); } }
    this.st.stands.setFloor(L);
  }
  _title() { this.b.show({ title: this.art.name, text: this.song < 0 ? 'Live tonight at the Harrow Bowl' : this.art.songs[this.song], col: this.art.col }); }
  // ---------------------------------------------------------------- who is on the stage
  ok(a) { return a && a.state === S.SCRIPT && !a.dead && this.app.crowd.byPerson.get(a.id) === a; }
  _man(ch, x, z, yaw, y, act) { const app = this.app, P = app.people, b = this.b, k = P.chars.findIndex(c => c.id === ch), a = app.crowd._add(null, b.x + x, b.z + z, yaw, S.SCRIPT, { act, ...(k >= 0 ? { char: k } : {}) }); if (!a) return null; a.y = y; P.indoor[a.id] = 0; P.play(a.id, act, 0, { time: 'random' }); return a; }
  _off(L) { for (const a of L) if (this.ok(a)) this.app.crowd.remove(a); L.length = 0; }
  // walks a person along points [x, z] on the pitch; true when there
  _walk(a, path, v, dt) {
    const P = this.app.people, b = this.b; a.wp ??= 0; const q = path[a.wp]; if (!q) return true; const dx = b.x + q[0] - a.x, dz = b.z + q[1] - a.z, l = Math.hypot(dx, dz); if (l < 0.12) { a.wp++; return a.wp >= path.length; }
    const go = Math.atan2(dx, dz), d = Math.atan2(Math.sin(go - a.yaw), Math.cos(go - a.yaw)), n = v > 2.2 ? 'jog' : 'walk', c = P.clip(a.id, n), s = Math.min(l, v * dt * Math.max(0.15, Math.cos(d))); a.yaw += Math.max(-dt * 6, Math.min(dt * 6, d)); a.x += dx / l * s; a.z += dz / l * s; if (P.current(a.id) !== n) P.play(a.id, n, 0.2, { rate: v / (c?.speed || 1.35) });
    const X = a.x - b.x, Z = Math.abs(a.z - b.z) - STAGE.w / 2; a.y = Z > 1.62 || X < STAGE.x - STAGE.d / 2 ? G : Z > 0 ? G + (FLOOR - G) * (1 - Z / 1.62) : FLOOR; return false;
  }
  _turn(a, yaw, dt) { const d = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)); a.yaw += Math.max(-dt * 5, Math.min(dt * 5, d)); return Math.abs(d) < 0.06; }
  // the crew: two with a case, one at the microphones, one at the desk
  _crewOn() { const x0 = STAGE.x - STAGE.d / 2, x1 = x0 + STAGE.d; this.crewOn = true; const L = [[CREW[0], x0 + 2.4, 9, 0, FLOOR, 'walk'], [CREW[1], PLACES[1].x, PLACES[1].z, Math.PI / 2, FLOOR, 'talk_a'], [CREW[2], x1 + 21.9, 0.2, -Math.PI / 2, G + 0.21, 'idle_look'], ['civ_m_track', PLACES[4].x, 0, Math.PI / 2, FLOOR + 0.6, 'play_drums']]; L.forEach(([ch, x, z, yaw, y, act], i) => { const a = this._man(ch, x, z, yaw, y, act); if (!a) return; a.job = i; a.jt = 2 + i; if (i === 3) this._sit(a, PLACES[4]); this.crew.push(a); }); }
  _crewStep(dt) {
    const P = this.app.people, x0 = STAGE.x - STAGE.d / 2; for (const a of this.crew) {
      if (!this.ok(a)) continue; if (a.job === 0) { if (a.wait > 0) { a.wait -= dt; continue; } if (this._walk(a, a.leg ? [[x0 + 2.4, 9]] : [[x0 + 5.6, 6], [x0 + 9, 9.5]], 1.35, dt)) { a.leg = !a.leg; a.wp = 0; a.wait = 3 + R() * 3; P.play(a.id, pick(['idle_look', 'crouch_idle', 'scratch', 'nod']), 0.3); } }
      else if (a.job === 1 && (a.jt -= dt) < 0) { a.jt = 7; a.mic = !a.mic; const p = PLACES[a.mic ? 2 : 1]; a.way = [[p.x, p.z]]; a.wp = 0; }
      if (a.job === 1 && a.way) { if (this._walk(a, a.way, 1.35, dt)) { if (this._turn(a, Math.PI / 2, dt)) { a.way = null; P.play(a.id, 'talk_b', 0.3); if (this.st.dist < 70 && !this.said) { this.said = true; this.app.hud.toast('Stage', 'One, two. One, two. A little more of me on the left, please.', 'radio'); } } } }
      else if (a.job === 2 && (a.jt -= dt) < 0) { a.jt = 4 + R() * 4; P.play(a.id, pick(['idle_look', 'point', 'nod', 'idle_look_b']), 0.3); }
      if (a.job === 3) this._beat(a, 'play_drums', this.app.time % 9 < 5 ? 1 : 0);
    }
  }
  // sitting: the pose is made for a chair, the drummer's seat is a little higher
  _sit(a, p) { const P = this.app.people; void P; a.y = FLOOR + p.y + 0.02; }
  // on the beat of the music, all of them on the same one
  _beat(a, clip, on = 1) {
    const P = this.app.people; if (!P.hasClip(a.id, clip)) clip = 'clap'; if (P.current(a.id) !== clip) P.play(a.id, clip, 0.35, { rate: RATE, time: this.mt % 4 }); P.rate1[a.id] = on * RATE; if (!on) return;
    const c = P.clip(a.id, clip), want = this.mt % c.dur, d = want - P.t1[a.id], e = d - Math.round(d / c.dur) * c.dur; if (Math.abs(e) > 0.3) P.t1[a.id] = want; else P.t1[a.id] = (P.t1[a.id] + e * 0.1 + c.dur) % c.dur;
  }
  _bandOn(at) {
    this.live = true; const x0 = STAGE.x - STAGE.d / 2; PLACES.forEach((p, i) => { const s = p.z < 0 || i === 4 ? -1 : 1, z = s * (STAGE.w / 2 + 3.4 + i * 1.1), a = this._man(this.art.cast[i], at ? p.x : x0 + 2.2, at ? p.z : z, at ? Math.PI / 2 : s > 0 ? Math.PI : 0, at ? FLOOR + p.y : G, at ? p.play : 'idle_a'); if (!a) return; a.i = i; a.p = p; a.lead = !!p.lead; a.there = !!at; a.hold = at ? 0 : i ? i * 0.7 : 7.5; a.wp = 0; a.t = 6; a.way = [[x0 + 2.2, s * (STAGE.w / 2 - 0.9)], ...(i === 4 ? [[x0 + 1.35, -2.2], [p.x - 0.1, -0.4]] : i === 0 ? [[p.x - 3.2, 2.4]] : []), [p.x, p.z]]; if (at && i === 4) this._sit(a, p); this.cast.push(a); });
  }
  _bandStep(dt, play) {
    const P = this.app.people; for (const a of this.cast) {
      if (!this.ok(a)) continue; const p = a.p; if (a.hold > 0) { a.hold -= dt; if (a.lead && a.hold <= 0) { this.st.stands.feel('cheer', 9); this.st.roar?.(1.2); } continue; }
      if (!a.there) { if (!this._walk(a, a.way, a.lead ? 2.9 : 1.6, dt)) { if (p.y && Math.hypot(a.x - this.b.x - STAGE.x + STAGE.d / 2 - 3.6, a.z - this.b.z) < 1.9) a.y = FLOOR + p.y; continue; } if (!this._turn(a, Math.PI / 2, dt)) continue; a.there = true; a.y = FLOOR + p.y; if (a.i === 4) this._sit(a, p); if (!play) P.play(a.id, a.lead ? 'wave_b' : 'idle_a', 0.3); }
      if (a.busy > 0) { a.busy -= dt; continue; } if (!play) { if (a.i === 4) this._beat(a, 'play_drums', 0); else if (a.p.hold && !a.lead) this._beat(a, p.play, 0); continue; } this._beat(a, p.play);
      // the singer uses the front of the stage, the two with guitars lean and step
      if (a.i === 0) { if ((a.t -= dt) < 0) { a.t = 3 + R() * 4; a.to = [p.x + R() * 0.7 - 0.3, (R() - 0.5) * 6]; } if (a.to) { const dz = this.b.z + a.to[1] - a.z, dx = this.b.x + a.to[0] - a.x, v = Math.min(0.75, Math.hypot(dx, dz)), l = Math.hypot(dx, dz) || 1; a.x += dx / l * v * dt; a.z += dz / l * v * dt; } a.yaw = Math.PI / 2 + Math.sin(this.t * 0.45) * 0.55; }
      else if (a.i < 3) { a.yaw = Math.PI / 2 + Math.sin(this.t * 0.3 + a.i) * 0.28 - (a.i === 1 ? -0.15 : 0.15); } else a.yaw = Math.PI / 2 + (a.i === 3 ? 0 : 0);
    }
  }
  _who(i) { const a = this.cast[i] || null; return this.ok(a) && a.i === i ? a : this.cast.find(q => q.i === i && this.ok(q)) || (this.warm && i === 1 && this.ok(this.warm) ? this.warm : null); }
  _leave() { this._off(this.cast); this._off(this.crew); if (this.warm) { this._off([this.warm]); this.warm = null; } this.live = this.crewOn = false; }
  // ---------------------------------------------------------------- the evening
  start() { this.ph = 'dark'; this.phT = 0; this.b.show({ title: '', text: '', col: this.art.col }); this.st.stands.rest = 5; this.st.stands.feel('cheer', 8); this.st.roar?.(0.8); }
  // before it begins: called every frame, because the bowl only runs its evening from the first song on
  _before(dt) {
    const st = this.st; this.t += dt; this.phT += dt; const near = st.dist < 260; if (!near) { if (st.dist > 300) this._leave(); return; }
    if (this.ph === 'check') { if (!this.crewOn) this._crewOn(); this._crewStep(dt); if (this.t > 32) { this.ph = 'warm'; this.phT = 0; const d = this.crew.find(a => a.job === 3), m = this.crew.find(a => a.job === 1); for (const a of [d, m]) if (a) { this._off([a]); this.crew.splice(this.crew.indexOf(a), 1); } } }
    if (this.ph === 'warm') { if (!this.crewOn) { this._crewOn(); this._off(this.crew.splice(3, 1)); this._off(this.crew.splice(1, 1)); } this._crewStep(dt); if (!this.warm || !this.ok(this.warm)) { this.warm = this._man('civ_f_purple', PLACES[0].x - 0.6, 0.4, Math.PI / 2, FLOOR, 'play_guitar'); this.b.show({ title: 'IDA MARSH', text: `Before ${this.art.name}`, col: '#ffe2a8' }); } if (this.warm) this._beat(this.warm, 'play_guitar'); this.loudness = Math.min(0.4, this.loudness + dt * 0.2); if ((this.clapT = (this.clapT || 0) - dt) < 0) { this.clapT = 14; st.stands.feel(this.phT < 3 ? 'clap' : 'sway', this.phT < 3 ? 5 : 12); } }
  }
  step(dt) {
    const st = this.st; this.t += dt; this.phT += dt; if (this.live && st.dist > 300) { this._leave(); }
    if (this.over) { this.loudness = Math.max(0, this.loudness - dt * 0.6); this._bandStep(dt, false); return this.phT > 11; }
    if (this.ph === 'dark') { this.loudness = Math.max(0, this.loudness - dt * 0.5); if (this.phT > 3.5) { if (this.warm) { this._off([this.warm]); this.warm = null; } this._off(this.crew); this.crewOn = false; this.ph = 'enter'; this.phT = 0; if (st.dist < 260) this._bandOn(false); this._title(); } return false; }
    if (this.ph === 'enter') { this._bandStep(dt, false); if (this.phT > 17 || !this.live || (this.phT > 9 && this.cast.every(a => a.there || !this.ok(a)))) { this.ph = 'play'; this.song = 0; this.songT = 0; this.mt = 0; this.loudness = 1; this._title(); this.fire = 1; st.stands.feel('cheer', 8); st.roar?.(1.2); } return false; }
    if (!this.live && st.dist < 260) this._bandOn(true); this.songT += dt; this._bandStep(dt, this.songT < 36); this._lookAtHim(dt);
    if (this.songT > 38) { this.song++; this.songT = 0; this.mt = 0; st.stands.feel('cheer', 6); st.roar?.(1); if (this.song >= this.art.songs.length) return this._end(); this._title(); } this.loudness = this.songT > 36 ? Math.max(0, this.loudness - dt * 0.8) : Math.min(1, this.loudness + dt);
    if (this.songT < 30 && Math.floor(this.songT / 9) !== this._k) { this._k = Math.floor(this.songT / 9); st.stands.feel(this._k === 2 ? 'cheer' : 'sway', 9); }
    return false;
  }
  // he comes down among them, or stands on the stage: they see it
  _lookAtHim(dt) {
    const app = this.app, p = app.player, b = this.b, X = p.pos.x - b.x, Z = p.pos.z - b.z, on = p.mode === 'ground' && X > STAGE.x - STAGE.d / 2 && X < STAGE.x + STAGE.d / 2 && Math.abs(Z) < STAGE.w / 2 && Math.abs(p.pos.y - FLOOR) < 1.2, by = p.mode === 'ground' && Math.hypot(X - STAGE.x - 12, Z) < 22; void dt;
    if (on && !this.saw) { this.saw = true; const L = app.rep.love, F = app.rep.fear, bad = F > 62 && F > L; for (const a of this.cast) if (this.ok(a) && a.there && a.i < 3) { a.busy = 2.6; a.yaw = Math.atan2(p.pos.x - a.x, p.pos.z - a.z); app.people.play(a.id, bad ? 'scared' : a.lead ? 'wave_b' : 'cheer_a', 0.25); } this.st.stands.feel(bad ? 'fear' : 'cheer', 7); this.st.roar?.(bad ? 0.3 : 1.1); app.hud.toast(this.art.name, bad ? 'Everybody stay calm. Please. Sir, we are only playing music.' : L > 45 ? 'You are not going to believe who is standing next to me!' : 'We have a guest. I think.', 'radio'); }
    else if (by && !on && !this.saw2) { this.saw2 = true; const a = this.cast[0]; if (this.ok(a) && a.there) { a.busy = 2.2; a.yaw = Math.atan2(p.pos.x - a.x, p.pos.z - a.z); app.people.play(a.id, 'point', 0.25); } this.st.stands.feel(app.rep.love > 40 ? 'cheer' : 'fear', 5); }
  }
  _end() { this.over = true; this.phT = 0; this.st.stands.rest = 0; this.st.stands.feel('cheer', 9); this.b.show({ title: 'GOOD NIGHT, HARROW BAY', col: this.art.col }); for (const a of this.cast) if (this.ok(a) && a.i !== 4) { a.busy = 12; this.app.people.play(a.id, pick(['wave_b', 'wave', 'cheer_a']), 0.3); } this.result = `${this.art.name} plays to a full Bowl`; this.fire = 3; return false; }
  // the song he interrupts: he takes the microphone
  sing() { if (this.sung) return; this.sung = true; const app = this.app, L = app.rep.love, st = this.st; app.hero.once(app.hero.first('arms_wide', 'wave_crowd'), 0.2); if (L > 45) { app.hud.say('Harrow Bay! I can hear you from the moon!', 'public', 4); st.stands.feel('cheer', 12); st.roar?.(1.2); app.rep.nudge(2.5, 0, 'took the stage at the Harrow Bowl'); app.news.push(`Vanguard joins ${this.art.name} on stage, the Bowl goes wild`, 'good'); this.b.show({ title: 'VANGUARD', text: `with ${this.art.name}`, col: '#ffd76a' }); } else { app.hud.say('Sing for me.', 'public', 4); st.stands.feel('boo', 8); app.rep.nudge(-1, 1.5, 'took a microphone nobody offered'); app.news.push(`Vanguard takes the microphone from ${this.art.name}. Nobody claps`, 'bad'); } for (const a of this.cast) if (this.ok(a) && a.i !== 4) { a.busy = 5; app.people.play(a.id, L > 45 ? 'clap' : 'idle_nervous', 0.3); } this.songT = Math.min(this.songT, 28); }
  spots() { return this.sung || this.over || this.ph !== 'play' ? [] : [{ x: this.b.x + STAGE.x + STAGE.d / 2 - 1, z: this.b.z + 1.5, y: STAGE.y, r: 2.2, label: 'Take the microphone', go: () => this.sing() }]; }
  frame(dt) {
    const b = this.b, t = this.app.time; if (this.ph === 'check' || this.ph === 'warm') this._before(dt); if (this.loudness > 0) this.mt += dt * RATE; this.set.frame(i => this._who(i)); const beat = 0.35 + 0.65 * Math.pow(1 - (this.mt * 2) % 1, 2), on = this.ph === 'play' && !this.over ? 1 : this.ph === 'warm' ? 0.35 : this.ph === 'enter' ? 0.22 : this.ph === 'dark' ? 0 : 0.12, B = this.beams, c = this.c, alt = [[c.r, c.g, c.b], [0.25, 0.45, 1], [1, 0.95, 0.85]]; const night = 0.05 + 0.95 * (this.app.daytime.night || 0);          /* by day a beam is all but lost in the light */ this.lamps.forEach(([x, y, z], i) => { const front = i < 9, a = t * (0.5 + (i % 3) * 0.17) + i * 0.8, col = alt[(i + Math.floor(t / 4.7)) % 3], k = on * night * (front ? 1 : beat); B.set(i, b.x + x, y, b.z + z, front ? 0.9 + Math.sin(a) * 0.7 : 0.7 + 0.5 * Math.sin(a), -0.75 + 0.35 * Math.sin(a * 0.7), Math.sin(a * 0.9) * 0.9, front ? 34 : 26, 1, col[0] * k * 1.5, col[1] * k * 1.5, col[2] * k * 1.5); }); for (let i = 0; i < 8; i++) { const q = b.lamps[Math.floor(i * b.lamps.length / 8)], a = t * 0.4 + i, k = on * night; B.set(this.lamps.length + i, b.x + q[0], q[1], b.z + q[2], -q[0] + Math.sin(a) * 26 - 10, -30, -q[2] + Math.cos(a * 1.3) * 20, 62, 1.1, k * 0.9, k * 0.85, k * 0.75); } B.done();
    if ((this.wT = (this.wT || 0) - dt) <= 0 && this.st.dist < 320) { this.wT = 0.07; const g = this.wall.getContext('2d'); g.fillStyle = `rgba(3,4,12,${0.35})`; g.fillRect(0, 0, 512, 224); const n = 24; for (let i = 0; i < n; i++) { const h = on * (30 + 150 * Math.abs(Math.sin(t * (2 + i % 5 * 0.7) + i * 1.7)) * beat); g.fillStyle = i % 3 ? this.art.col : '#f4f6ff'; g.globalAlpha = 0.75; g.fillRect(12 + i * 20.5, 112 - h / 2, 13, h); } g.globalAlpha = 1; if (Math.floor(t / 5) % 3 === 0) { g.fillStyle = '#fff'; g.font = '800 74px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.art.name, 256, 116, 490); } this.wt.needsUpdate = true; }
    if (this.fire > 0 && (this.fT = (this.fT || 0) - dt) <= 0) { this.fT = 0.35; this.fire -= 0.12; const a = R() * 6.28; firework(this.app, b.x + Math.cos(a) * 60, 62 + R() * 40, b.z + Math.sin(a) * 42, pick([[c.r, c.g, c.b], [1, 0.75, 0.3], [0.5, 0.8, 1]])); }
  }
  close() { this._leave(); this.set.close(); this.st.stands.rest = 0; this.st.stands.setFloor([]); this.beams.close(); this.root.removeFromParent(); this.root.traverse(o => o.geometry?.dispose()); this.wt.dispose(); for (const q of this.boxes) q.off = true; }
  panel() { return null; }
}
export function firework(app, x, y, z, c) { const P = app.particles, n = 70, v = 17 + R() * 9; for (let i = 0; i < n; i++) { const a = R() * 6.283, q = Math.acos(2 * R() - 1), s = v * (0.75 + R() * 0.25); P.spawn(PART.SPARK, x, y, z, { vx: Math.sin(q) * Math.cos(a) * s, vy: Math.cos(q) * s, vz: Math.sin(q) * Math.sin(a) * s, size: 0.55, life: 1.4 + R() * 0.9, color: [c[0] * 7, c[1] * 7, c[2] * 7], drag: 1.1, gravity: 4 }); } app.audio?.play?.('explosion_far', x, y, z, { gain: 0.7, ref: 90 }); }

// ---------------------------------------------------------------- Vanguard Day

export class Gala {
  constructor(st) {
    this.st = st; this.app = st.app; this.b = st.bowl; this.phase = 'wait'; this.t = 0; this.left = 150; this.got = 0; const b = this.b; this.mat = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.95 }); this.mat.color.multiplyScalar(2.2); this.dim = new THREE.MeshBasicMaterial({ color: 0x6f86a8, transparent: true, opacity: 0.45 }); const g = this.g = new THREE.TorusGeometry(4.2, 0.16, 10, 56); this.rings = [[-38, 9, 0, 0], [-20, 17, -22, 0.9], [12, 24, -26, 1.5], [42, 15, -10, 2.6], [40, 8, 16, 3.6], [10, 20, 26, 4.6], [-26, 40, 12, 5.2], [0, 58, 0, 0]].map(([x, y, z, a], i) => { const m = new THREE.Mesh(g, this.dim); m.position.set(b.x + x, y, b.z + z); m.rotation.set(i === 7 ? Math.PI / 2 : 0, i === 7 ? 0 : a + Math.PI / 2, 0); m.visible = false; this.app.gfx.scene.add(m); return { m, x: b.x + x, y, z: b.z + z, done: false }; });
    // the bowl on its column, at the east end
    const K = new Kit(); K.paint([0.45, 0.44, 0.41], 1, 0.8).lathe(0, 0, [[1.5, G], [1.5, 0.5], [0.8, 0.9], [0.55, 6.2], [0.7, 6.5]], 24); K.paint([0.5, 0.3, 0.1], 0, 0.3, 0.9).lathe(0, 0, [[0.5, 6.5], [1.6, 7.1], [2.1, 7.9], [2.0, 7.95], [1.5, 7.3], [0, 7.15]], 32); this.bowl = K.mesh(b.mat, 'flame'); this.f = { x: b.x + PITCH.x + 7.5, y: 7.6, z: b.z + 17 }; this.bowl.position.set(this.f.x, 0, this.f.z); this.app.gfx.scene.add(this.bowl); this.box = this.app.solids.add(this.f.x - 1.2, 0, this.f.z - 1.2, this.f.x + 1.2, 7.4, this.f.z + 1.2, { type: 'place' }); b.show({ title: 'VANGUARD DAY', text: "For the children's wing of St. Brigid" });
  }
  start() { this.st.stands.feel('clap', 8); this.app.hud.toast('Harrow Bowl', 'They are waiting for you on the centre spot. Land there and begin whenever you are ready.', 'radio'); }
  spots() { return this.phase === 'wait' ? [{ x: this.b.x, z: this.b.z, y: G, r: 6, label: 'Begin the show', go: () => this.begin() }] : []; }
  begin() { this.phase = 'rings'; this.t = 0; for (const r of this.rings) r.m.visible = true; this._next(); this.st.stands.feel('cheer', 7); this.st.roar?.(1); this.app.hud.say('Ready? Count with me!', 'public', 3); this.b.show({ title: '0 / 8', text: 'Fly through the rings' }); }
  _next() { this.now = this.rings.find(r => !r.done) || null; for (const r of this.rings) r.m.material = r === this.now ? this.mat : this.dim; if (!this.now) { this.phase = 'flame'; this.b.show({ title: 'LIGHT THE FLAME', text: 'With your eyes' }); this.app.hud.toast('Harrow Bowl', 'Now the bowl at the east end: light it with your eyes.', 'radio'); this.burn = 0; } }
  step(dt) {
    const p = this.app.player, h = p.pos, st = this.st; this.t += dt; if (this.phase === 'wait') { this.left -= dt; if (this.left <= 0) { this.result = 'Vanguard misses his own day at the Bowl'; this.bad = true; this.app.rep.nudge(-2, 0, 'did not turn up for Vanguard Day'); this.phase = 'end'; this.t = 0; st.stands.feel('boo', 6); this.b.show({ title: 'THANK YOU FOR COMING', text: 'He did not' }); } return false; }
    if (this.phase === 'end') return this.t > 10; if (st.dist > 420 && this.t > 20) { this.phase = 'end'; this.t = 0; this.result = 'Vanguard leaves in the middle of his own show'; this.bad = true; this.app.rep.nudge(-1.5, 0, 'left Vanguard Day halfway'); st.stands.feel('boo', 6); return false; }
    if (this.phase === 'rings') { const r = this.now; r.m.scale.setScalar(1 + 0.05 * Math.sin(this.app.time * 6)); if (Math.hypot(h.x - r.x, h.y + 1 - r.y, h.z - r.z) < 4.6) { r.done = true; r.m.visible = false; this.got++; this.app.fx.ring(r.x, r.y, r.z, 11); this.app.audio?.play?.('energy_hit', r.x, r.y, r.z, { gain: 0.5, ref: 30, rate: 1.6 + this.got * 0.05 }); this.b.show({ title: `${this.got} / 8`, text: 'Fly through the rings' }); st.stands.feel(this.got % 3 ? 'clap' : 'cheer', 4); this._next(); } return false; }
    if (this.phase === 'flame') { const w = this.app.powers, q = w.hit, f = this.f; if (w.firing && q && Math.hypot(q.x - f.x, q.y - f.y, q.z - f.z) < 3) this.burn += dt; if (this.burn > 0.5) { this.phase = 'land'; this.lit = true; this.app.audio?.play?.('explosion_far', f.x, f.y, f.z, { gain: 0.8, ref: 40 }); st.stands.feel('cheer', 8); st.roar?.(1); this.b.show({ title: 'TAKE A BOW', text: 'Land on the centre spot' }); } return false; }
    const d = Math.hypot(h.x - this.b.x, h.z - this.b.z); if (p.mode === 'ground' && h.y < 1 && st.dist < 60) { const s = this.t, best = s < 75 ? 3 : s < 130 ? 2 : 1, on = d < 3.5, love = best + (on ? 1.5 : 0) + 1, sum = 40000 * best + (on ? 35000 : 0); this.phase = 'end'; this.t = 0; this.fire = 3; this.app.rep.nudge(love, -2, "gave a show for the children's hospital"); this.app.progress.gain(40 + best * 20); this.app.phone?.os?.pay?.(1500 * best, 'Harrow Bowl, your fee'); this.result = `Vanguard Day raises $${sum.toLocaleString('en-US')} for St. Brigid`; this.b.show({ title: '$' + sum.toLocaleString('en-US'), text: `for St. Brigid, in ${Math.round(s)} seconds` }); this.app.hud.toast('Harrow Bowl', `${on ? 'Right on the spot. ' : ''}$${sum.toLocaleString('en-US')} for the children's wing.`); st.stands.feel('cheer', 14); st.stands.wave(); st.roar?.(1.2); this.app.hero.once(this.app.hero.first('arms_wide', 'wave_crowd'), 0.2); }
    return false;
  }
  frame(dt) { const f = this.f, P = this.app.particles; if (this.lit && (this.pT = (this.pT || 0) - dt) <= 0) { this.pT = 0.04; for (let i = 0; i < 2; i++) P.spawn(PART.FLAME, f.x + (R() - 0.5) * 1.8, 7.7, f.z + (R() - 0.5) * 1.8, { vy: 3 + R() * 3, size: 1.1, grow: 0.7, life: 0.7, drag: 0.6, gravity: -2 }); } if (this.fire > 0 && (this.fT = (this.fT || 0) - dt) <= 0) { this.fT = 0.3; this.fire -= 0.12; const a = R() * 6.28; firework(this.app, this.b.x + Math.cos(a) * 60, 60 + R() * 40, this.b.z + Math.sin(a) * 42, pick([[1, 0.75, 0.3], [0.4, 0.65, 1], [1, 0.3, 0.25]])); } }
  close() { for (const r of this.rings) r.m.removeFromParent(); this.g.dispose(); this.bowl.removeFromParent(); this.bowl.geometry.dispose(); this.box.off = true; }
  panel() { if (this.phase === 'rings') return { title: `RING ${this.got + 1} OF 8`, text: `${Math.round(this.t)} s`, k: this.got / 8 }; if (this.phase === 'flame') return { title: 'LIGHT THE FLAME', text: 'The bowl on the column, east end. Heat vision', k: cl(this.burn / 0.5) }; if (this.phase === 'land') return { title: 'TAKE A BOW', text: 'Land on the centre spot', k: 1 }; return null; }
  lead() { if (this.phase === 'rings' && this.now) return { pos: this.now, what: 'Ring ' + (this.got + 1) }; if (this.phase === 'flame') return { pos: this.f, what: 'The flame' }; return null; }
}
