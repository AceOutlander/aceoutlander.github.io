// Her three fights. None of them is about hitting her. First: three singing machines on the roof of a runaway train, then
// the train itself, slowly. Second: a tower that leans over a full street, to be held until the last one is out. Third:
// the machine she built from everything he broke. Each has start(), step(dt), frame(), panel(), and says how it ended
// through K.ended(won, how).
import * as THREE from 'three/webgpu';
import { uniform, attribute, float, step as tstep, abs, floor } from 'three/tsl';
import { Kit, kitMaterial } from '../world/kit.js';
import { TOP } from '../world/railway.js';
import { PSTATE as S } from './crowd.js';
import { M } from './traffic.js';
import { P as PART } from '../gfx/particles.js';
import { SIZE } from '../gfx/colossus.js';
import { SAY, pick } from './condtext.js';
import { GENTLE, ROUGH } from './bigs.js';

const V = () => new THREE.Vector3(), A = V(), B = V(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), R = Math.random, turn = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + cl(d, -k, k); };
// a line from o along d against a ball: how far, or 0
const ball = (ox, oy, oz, dx, dy, dz, x, y, z, r, max) => { const ex = x - ox, ey = y - oy, ez = z - oz, t = ex * dx + ey * dy + ez * dz; return t > 0 && t < max && Math.hypot(ex - dx * t, ey - dy * t, ez - dz * t) < r + t * 0.006 ? Math.max(0.4, t - r * 0.6) : 0; };

// what a blow from her does to him. Says 'perfect', 'blocked', 'broke' or 'hit'
export function strike(app, dx, dy, dz, v, st, kind = 'charge') { const g = app.guard.on ? app.guard.take(kind, dx, dy, dz) : null; if (g?.perfect) return 'perfect'; const k = g ? g.k : 1; app.forces._shove(dx, Math.max(0.12, dy), dz, v * k, st * k); app.cam.addShake(0.7 * k); app.input.rumble?.(0.8 * k, 220); return g ? (g.broke ? 'broke' : 'blocked') : 'hit'; }

// ---------------------------------------------------------------- first movement

export class TrainFight {
  constructor(K) { this.K = K; this.app = K.app; this.relays = []; this.t = 0; this.bar = 0; this.pulse = uniform(0); }
  start() {
    const app = this.app, W = app.railway; W.secs = 96; const c = this.c = app.bigs.start('train'); W.secs = 0; if (!c) return false; c.blind = true; c.near = 160; c.tip = null; this.bar = Math.floor(this.K.theme.beat / 4) + 2;
    const mat = this.mat = kitMaterial(app.env, false, true), kd = attribute('kd', 'vec3'); mat.emissiveNode = attribute('kc', 'vec3').mul(tstep(abs(floor(kd.x.add(0.5)).sub(6)), 0.5)).mul(float(1.5).add(this.pulse.mul(16)));
    const k = new Kit(); k.paint([0.05, 0.05, 0.06], 0, 0.5, 0.6); k.box(-0.8, 0, -0.9, 0.8, 0.18, 0.9); for (const x of [-0.6, 0.6]) k.beam([x, 0.1, -0.5], [x * 0.3, 1.5, 0], 0.08); k.paint([0.62, 0.26, 0.1], 0, 0.28, 0.95); for (let i = 0; i < 6; i++) { const r = 0.62 - i * 0.075, y = 0.3 + i * 0.24; k.lathe(0, 0, [[r, y - 0.07], [r + 0.08, y], [r, y + 0.07], [r - 0.05, y], [r, y - 0.07]], 24); } k.paint([1, 0.36, 0.1], 6); k.lathe(0, 0, [[0.02, 1.62], [0.2, 1.75], [0.24, 1.92], [0.12, 2.1], [0.01, 2.14]], 16); const geo = k.mesh(mat, 'relay');
    for (const i of [0, 2, 4]) { const m = i ? new THREE.Mesh(geo.geometry, mat) : geo; m.castShadow = true; m.frustumCulled = false; app.gfx.scene.add(m); this.relays.push({ i, m, hp: 100, x: W.X, y: TOP + 3.98, z: 0 }); } this.geo = geo.geometry; this._place(); return true;
  }
  get left() { return this.relays.filter(r => r.hp > 0); }
  _place() { const W = this.app.railway; for (const r of this.relays) { const c = W.cars[r.i]; r.x = c.x; r.y = c.y + 3.98; r.z = c.z; } }
  // she conducts from behind the last car
  spot(o) { const W = this.app.railway, c = W.cars[W.dir > 0 ? 0 : W.cars.length - 1].m.position; o.set(W.X, TOP + 10.5, c.z - W.dir * 16); return W.dir > 0 ? 0 : Math.PI; }
  step(dt) {
    const app = this.app, K = this.K, W = app.railway, p = app.player, c = this.c; this.t += dt; this._place(); const sw = K.swarm; if (sw) { sw.center.set(W.X, TOP + 13, W.z); sw.cv.set(0, 0, W.dir * W.v); sw.arg.form = 'stave'; sw.arg.w = 62; sw.arg.yaw = Math.PI / 2; }
    if (c.state !== 'active') return K.ended(c.grade !== 'lost', c.grade);
    const L = this.left; if (!L.length) return; const near = Math.abs(p.pos.z - W.z) < 130 && Math.hypot(p.pos.x - W.X, p.pos.y - TOP) < 90; if (near && !this.told) { this.told = true; K.say('train', 1); } this.pulse.value = Math.pow(1 - (K.theme.beat / 4) % 1, 5);
    if (p.speed > 42) for (const r of L) if (Math.hypot(p.pos.x - r.x, p.pos.y + 0.9 - r.y - 1, p.pos.z - r.z) < 2.6) this._hurt(r, 100);
    const b = Math.floor(K.theme.beat / 4); if (b > this.bar) {
      this.bar = b; let done = false; for (const r of this.left) { app.fx.ring(r.x, r.y + 1.2, r.z, 15); app.audio?.play?.('energy_hit', r.x, r.y + 1, r.z, { gain: 0.55, ref: 18, rate: 0.7 }); const dx = p.pos.x - r.x, dy = p.pos.y + 1 - r.y - 1.2, dz = p.pos.z - r.z, d = Math.hypot(dx, dy, dz) || 1; if (done || d > 14) continue; done = true; const g = strike(app, dx / d, dy / d, dz / d, 46, 0.9, 'fist'); if (g === 'perfect') this._hurt(r, 60); else if (g === 'hit' && !this.hinted) { this.hinted = true; app.hud?.toast('Train driver', '"They beat in time! Block when they light up, or hit them in between!"', 'radio'); } }
    }
  }
  _hurt(r, n) {
    if (r.hp <= 0) return; const app = this.app, P = app.particles; r.hp -= n; P.sparks(r.x, r.y + 1.2, r.z, 0, 0.7, 0, 18, [1, 0.6, 0.25]); app.audio?.play?.('hit_metal', r.x, r.y + 1, r.z, { gain: 0.9, ref: 16 }); if (r.hp > 0) return;
    r.m.visible = false; app.fx.ring(r.x, r.y + 1, r.z, 12); app.audio?.glass?.(r.x, r.y + 1, r.z, 1.2); for (let i = 0; i < 14; i++) P.spawn(PART.SMOKE, r.x, r.y + 1, r.z, { vx: (R() - 0.5) * 9, vy: 2 + R() * 5, vz: (R() - 0.5) * 9, size: 0.6, grow: 2, life: 1.4, alpha: 0.5, color: [0.12, 0.1, 0.09], drag: 1.2, gravity: 0 }); app.cam.addShake(0.4);
    const n2 = this.left.length; this.K.say('relay', 2 - n2); if (!n2) { this.c.blind = false; this.K.theme.set(3); this.K.leaveStage(); app.hud?.toast('Train driver', '"They stopped! NOW! Get in front, fly along with us, take hold and push. Gently!"', 'radio'); }
  }
  ray(ox, oy, oz, dx, dy, dz, max) { let t = 0; this.hot = null; for (const r of this.left) { const q = ball(ox, oy, oz, dx, dy, dz, r.x, r.y + 1.1, r.z, 0.95, t || max); if (q) { t = q; this.hot = r; } } return t; }
  burned(dt) { if (this.hot) this._hurt(this.hot, dt * 85); }
  punched(x, y, z) { const r = this.left.find(q => Math.hypot(q.x - x, q.y + 1.1 - y, q.z - z) < 2.6); if (!r) return false; this._hurt(r, 55); return true; }
  shocked(x, y, z, rad) { for (const r of this.left) if (Math.hypot(r.x - x, r.y - y, r.z - z) < rad * 0.6) this._hurt(r, 60); }
  frame() { const W = this.app.railway; for (const r of this.relays) { const m = W.cars[r.i].m; r.m.position.set(m.position.x, m.position.y + 3.98, m.position.z); r.m.rotation.copy(m.rotation); } }
  panel() { const n = this.left.length, b = 4 - (this.K.theme.beat % 4); if (!n || !this.c.seenHero) return null; return { title: 'RESONATORS ON THE ROOF: ' + n, text: b < 1.3 ? 'NOW: block' : `They strike in ${Math.ceil(b)} · break them, then stop the train`, k: 1 - b / 4, hot: b < 1.3 }; }
  lead() { const r = this.left[0]; return r ? { x: r.x, y: r.y + 1, z: r.z, what: 'Resonator' } : null; }
  end() { for (const r of this.relays) r.m.removeFromParent(); this.geo?.dispose(); this.relays = []; }
}

// ---------------------------------------------------------------- second movement

export class TowerFight {
  constructor(K) { this.K = K; this.app = K.app; }
  start() {
    const app = this.app, S0 = app.solids, r = {}; let b = null, side = null; for (let i = 0; i < 12 && !side; i++) { b = app.troubles._house(60, 150); if (!b) return false; let far = 13; for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = nx ? b.w / 2 : b.d / 2, q = S0.raycast(b.x + nx * (h + 0.8), 9, b.z + nz * (h + 0.8), nx, 0, nz, 60, r), d = q ? q.t : 60; if (d > far) { far = d; side = [nx, nz]; } } } if (!side) return false;
    const [nx, nz] = side, half = nx ? b.w / 2 : b.d / 2, blk = app.crowd._nearBlocks(600).filter(q => !q.common).sort((p, q) => Math.hypot(p.cx - b.x, p.cz - b.z) - Math.hypot(q.cx - b.x, q.cz - b.z))[0]; Object.assign(this, { b, nx, nz, half, blk, lean: 0.2, f: 0.5, crack: 0, out: 0, total: 70 + Math.floor(Math.min(90, b.floors * 2.5)), civ: 0, civT: 0, ph: R() * 6, bar: Math.floor(this.K.theme.beat / 8) + 1, blk0: -9, upright: false });
    this.hy = Math.min(b.height * 0.5, 46); const c = this.c = app.bigs._begin('lean', { x: b.x + nx * (half + 3), z: b.z + nz * (half + 3), y: this.hy, near: 110, total: this.total, what: 'Tower leaning over a full street', radio: 'A tower is leaning over the street, {place}. It is humming, and it is still moving. There are people on every floor.', tip: ['Fire crew', `Get between it and the street, about ${Math.round(this.hy)} metres up. Hold it. Push as hard as it needs and no harder, until everybody is out.`] });
    c.grab = (x, y, z) => { const o = this._at(this.hy), a = (x - o.x) * nx + (z - o.z) * nz, s = Math.abs((x - o.x) * nz) + Math.abs((z - o.z) * nx); return a < -1 ? 99 : Math.hypot(Math.max(0, a), Math.max(0, Math.abs(y - this.hy) - 14), Math.max(0, s - half)) - 6; };
    c.hold = { pose: 'push', load: 5, hints: [['move', 'Push harder / softer'], ['block', 'Brace on the beat'], ['boost', 'Everything you have (it cracks)'], ['grab', 'Let go']], taken: () => { this.f = 0.4; const q = app.player.pos; this.from = { x: q.x, y: q.y, z: q.z }; this.k = 0; app.audio?.groan?.(c.x, c.y, c.z, 1.5); app.cam.addShake(0.6); this.K.say('tower', 1); }, release: () => { app.player.vel.set(nx * 16, 3, nz * 16); }, steer: (dt, input, cam, pl) => this._hold(dt, input, cam, pl) };
    c.panel = () => this._panel(); c.step = (q, dt) => this._step(dt); app.crowd.alarm(c.x, c.z, 70, 2); return true;
  }
  _disp(y) { return this.lean * Math.min(9, this.b.height * 0.1) * (y / this.b.height) ** 2; }
  _at(y) { const d = this.half + this._disp(y); return { x: this.b.x + this.nx * d, z: this.b.z + this.nz * d }; }
  get need() { const t = this.c.t; return 0.5 + 0.19 * Math.sin(t * 0.42 + this.ph) + 0.09 * Math.sin(t * 1.13); }
  _hold(dt, input, cam, pl) {
    const app = this.app, mv = input.move?.y || 0, want = input.down('boost') ? 1 : mv > 0.2 ? 0.9 : mv < -0.2 ? 0.1 : this.f, c = this.c; this.f += cl(want - this.f, -0.55 * dt, 0.55 * dt); this.k = Math.min(1, this.k + dt * 2.4); if (input.pressed('block')) this.blk0 = app.time; const d = this.f - this.need, W = 0.14;
    if (!this.clear) { if (d < -W) this.lean += (-d - W) * 0.42 * dt; else if (d > W) { this.crack += (d - W) * 0.34 * dt; this.lean = Math.max(0.2, this.lean - 0.02 * dt); } else this.lean = Math.max(0.2, this.lean - 0.006 * dt); }
    else { this.lean -= (this.f - 0.25) * 0.085 * dt; if (this.f > 0.93) this.crack += 0.03 * dt; }
    const o = this._at(this.hy), x = o.x + this.nx * 0.55, z = o.z + this.nz * 0.55, y = this.hy - 1.2, k = this.k * this.k * (3 - 2 * this.k), j = Math.sin(app.time * 37) * 0.01 * (1 + this.crack * 2); pl.pos.set(this.from.x + (x - this.from.x) * k, this.from.y + (y - this.from.y) * k + j, this.from.z + (z - this.from.z) * k); pl.vel.set(0, 0, 0); pl.mode = 'air'; pl.onGround = false; pl.yaw = Math.atan2(this.nx, this.nz); pl.pitch = -0.2 - 0.3 * this.f; pl.roll = 0; pl.throttle = 0; pl.speed = 0; pl.altitude = pl.pos.y; void cam;
    if ((this.gr = (this.gr || 0) - dt) <= 0) { this.gr = 1.1 + R() * 0.9; app.audio?.groan?.(x, y, z, 0.6 + this.lean * 0.6); app.particles.dustBurst(x + (R() - 0.5) * 6 * this.nz, y + R() * 5, z + (R() - 0.5) * 6 * this.nx, this.nx * 0.4, -0.6, this.nz * 0.4, 0.5, [0.55, 0.52, 0.47]); } if (d > W) app.cam.addShake(0.04); void c;
  }
  _step(dt) {
    const app = this.app, K = this.K, b = this.b, c = this.c, ally = app.rival?.visiting === 'follow' ? 1.5 : 1; c.x = this._at(this.hy).x + this.nx * 2; c.z = this._at(this.hy).z + this.nz * 2; if (c.state !== 'active' || this.over) return; if (b.down) return this._fell();
    if (!c.held) this.lean += dt * (this.clear ? 0.07 : c.seenHero ? 0.021 : 0.011) * (1 + this.lean);
    this.out = Math.min(1, this.out + dt * ally * (c.held ? 1 / 56 : 1 / 125)); c.saved = Math.floor(this.total * this.out); const u = Math.floor(K.theme.beat / 8); if (u > this.bar) this.bar = u, this.ring = app.time;
    // her note: he has to brace as it arrives
    if (this.ring && app.time - this.ring > 0.22) { const ok = Math.abs(this.blk0 - this.ring) < 0.4; this.ring = 0; if (!this.clear) { app.fx.ring(c.x, this.hy, c.z, 30); app.audio?.play?.('energy_hit', c.x, this.hy, c.z, { gain: 0.9, ref: 30, rate: 0.5 }); if (c.held && ok) { app.particles.sparks(c.x, this.hy, c.z, this.nx, 0.3, this.nz, 30, [1, 0.85, 0.5]); app.cam.addShake(0.25); } else { this.lean += c.held ? 0.09 : 0.03; app.cam.addShake(c.held ? 0.8 : 0.2); if (c.held && !this.hinted) { this.hinted = true; app.hud?.toast('Fire crew', 'It shakes in time with the music! Brace when it comes!', 'radio'); } } } }
    if (this.out >= 1 && !this.clear) { this.clear = true; K.say('towerWon', 0); K.theme.set(1); app.hud?.toast('Fire crew', 'That was the last one! Everybody is out, the street is clear! Push it upright if you can. Or let it come down.', 'radio'); }
    if ((this.civT -= dt) <= 0 && this.out < 1 && this.civ < 22 && this.blk) { this.civT = 2; const s = (R() - 0.5) * this.half * 1.4, x = b.x + this.nx * (this.half + 1.6) + this.nz * s, z = b.z + this.nz * (this.half + 1.6) + this.nx * s; if (!app.solids.boxAt(x, 1.1, z)) { const ag = app.troubles._civ(this.blk, x, z, Math.atan2(this.nx, this.nz), 'scared', app.solids.groundAt(x, z)); if (ag) { this.civ++; ag.victim = false; ag.state = S.WALK; ag.fx = b.x; ag.fz = b.z; app.crowd._flee(ag, 2, 0); ag.despawnAt = app.time + 40; } } } if ((this.alT = (this.alT || 0) - dt) <= 0) { this.alT = 7; app.crowd.alarm(c.x, c.z, 45, 1); }
    const q = Math.min(9, b.height * 0.1) * Math.max(0, this.lean) * (60 / b.height) ** 2 + 0.05 * Math.sin(K.theme.beat * 3.1416); app.buildings.hurt(b, { crack: cl(0.22 + 0.7 * this.crack), x: b.x + this.nx * this.half, y: b.base + b.groundH, z: b.z + this.nz * this.half, reach: 26 + this.crack * 40, sx: this.nx * q, sz: this.nz * q });
    if (this.clear && this.lean <= 0.015) { this.over = true; app.buildings.hurt(b, { sx: 0, sz: 0 }); app.bigs.finish(c, 'clean', { saved: this.total, at: { x: c.x, y: 1, z: c.z }, text: `It stands, a little crooked. ${this.total} people walked out of it.` }); K.ended(true, 'clean'); return; }
    if (this.lean >= 1 || this.crack >= 1) this._fall();
  }
  _fall() {
    const app = this.app, b = this.b, C = app.collapse, c = this.c, f = C._state(b), left = this.total - Math.floor(this.total * this.out); if (app.powers.held?.c === c) { app.powers.held = null; c.held = false; app.player.vel.set(this.nx * 30, 6, this.nz * 30); } C._point(f, b.x + this.nx * this.half, b.base + 3, b.z + this.nz * this.half, this.nx, this.nz, 9); f.by = 'conductor'; f.people = left; C.start(b, f); this._fell(left);
  }
  _fell(left = this.total - Math.floor(this.total * this.out)) { if (this.over) return; this.over = true; const app = this.app, c = this.c, n = this.total - left; if (!left) { app.bigs.finish(c, 'messy', { saved: this.total, at: { x: c.x, y: 1, z: c.z }, text: `It comes down into an empty street. ${this.total} people watch it from the corner.` }); this.K.ended(true, 'empty'); } else { app.bigs.finish(c, 'lost', { saved: n, lost: left, text: `It came down with ${left} people still inside. ${n} got out.` }); this.K.ended(false, 'lost'); } }
  _panel() { const c = this.c, W = 0.14, b = 8 - (this.K.theme.beat % 8), n = Math.floor(this.total * this.out); if (this.over) return null; if (this.clear) return { title: 'EVERYBODY IS OUT', text: c.held ? 'Push it upright (W), or let go' : 'Take hold to set it upright, or let it fall', k: 1 - this.lean, hot: false }; if (!c.held) return { title: 'THE TOWER IS LEANING', text: `${n} of ${this.total} out · take hold ${Math.round(this.hy)} m up, on the street side`, k: this.lean, hot: this.lean > 0.6 }; const d = this.f - this.need; return { title: b < 2.2 ? 'BRACE ON THE BEAT' : 'HOLD IT UP', text: `${n} of ${this.total} out${b < 4.2 ? ` · block in ${Math.max(1, Math.ceil(b - 0.2))}` : d > W ? ' · too hard, it is cracking' : d < -W ? ' · it is slipping, push' : ' · steady'}${this.lean > 0.7 ? ' · almost over!' : ''}`, k: this.f, dot: true, zone: [cl(this.need - W), cl(this.need + W)], hot: Math.abs(d) > W || b < 1.2 }; }
  spot(o) { const b = this.b; o.set(b.x - this.nx * b.w * 0.1, b.base + b.height + 7, b.z - this.nz * b.d * 0.1); return Math.atan2(this.nx, this.nz); }
  step() { const sw = this.K.swarm; if (sw) { sw.center.set(this.b.x, this.b.base + this.b.height * 0.8, this.b.z); sw.cv.set(0, 0, 0); sw.arg.form = 'ring'; sw.arg.r = Math.hypot(this.b.w, this.b.d) * 0.62 + 4; } }
  ray() { return 0; } burned() { /* nothing to burn */ } punched() { return false; } shocked() { /* nothing */ } frame() { /* the building moves by itself */ } panel() { return null; } lead() { return null; } end() { /* nothing left behind */ }
}

// ---------------------------------------------------------------- finale

const JOINTS = ['kneel', 'kneer', 'shl', 'shr'], HAND = { shl: ['upperl', 'forel', 'fistl', 'shl'], shr: ['upperr', 'forer', 'fistr', 'shr'] };
export class MachineFight {
  constructor(K) { this.K = K; this.app = K.app; this.C = K.col; }
  start() {
    const app = this.app, C = this.C.make(), blk = app.city.blocks.find(b => b.common); if (!blk) return false; this.home = { x: blk.cx + 46, z: blk.cz + 74, x0: blk.x0 + 40, x1: blk.x1 - 40, z0: blk.z0 + 40, z1: blk.z1 - 40 }; const g = (x, z) => app.solids.groundAt(x, z); C.on = true; C.root.visible = true; C.off = {}; C.loose = []; for (const n in C.parts) { C.off[n] = true; C.parts[n].visible = false; }
    this.x = this.home.x; this.z = this.home.z; C.yaw = Math.atan2(app.player.pos.x - this.x, app.player.pos.z - this.z); C.sink = 21; C.lean = 0; C.twist = 0; for (const s of ['l', 'r']) this._foot(s, this.x, this.z, C.foot[s]); this.j = Object.fromEntries(JOINTS.map(n => [n, { hp: 100, open: 0 }])); this.strain = 100; this.st = 'wait'; this.t = 0; this.a = null; this.beat0 = 0; this.steps = null; this.cool = 6; this.hurtP = 0; this.lost = 0; for (const s of ['l', 'r']) this._rest(s, C.hand[s]); C.solve();
    const v = app.traffic.make('bus', R()); if (v) { v.mode = M.HELD; v.big = true; v.unit = { kind: 'rescue', K: {} }; v.occ = null; v.x = this.x; v.y = -40; v.z = this.z; this.bus = { v, n: 14, on: false }; } this.order = ['footl', 'footr', 'shinl', 'shinr', 'kneel', 'kneer', 'thighl', 'thighr', 'pelvis', 'chest', 'heart', 'shl', 'shr', 'upperl', 'upperr', 'forel', 'forer', 'fistl', 'fistr', 'head']; void g; return true;
  }
  _foot(s, x, z, o) { const y = this.C.yaw, q = s === 'l' ? 1 : -1, rx = Math.cos(y), rz = -Math.sin(y); o.x = x + rx * q * (SIZE.hipW + 1.2); o.z = z + rz * q * (SIZE.hipW + 1.2); o.y = this.app.solids.groundAt(o.x, o.z); return o; }
  // where a hand hangs when it has nothing to do
  _rest(s, o) { const C = this.C, y = C.yaw + C.twist, q = s === 'l' ? 1 : -1, w = Math.sin(this.K.theme.beat * 0.785 + q) * 1.4; const b = C.J.pelvis.y || 20; o.set(this.x + Math.cos(y) * q * 13 + Math.sin(y) * (4 + w), b - 4 + Math.abs(w), this.z - Math.sin(y) * q * 13 + Math.cos(y) * (4 + w)); return o; }
  spot(o) { const p = this.C.J.podium; o.copy(p); return this.C.yaw; }
  get alive() { return JOINTS.filter(n => this.j[n].hp > 0); }

  step(dt) {
    const app = this.app, K = this.K, C = this.C, p = app.player, T = K.theme, h = p.pos, J = C.J, dx = h.x - this.x, dz = h.z - this.z, dh = Math.hypot(dx, dz); this.t += dt; const sw = K.swarm; if (sw) { sw.cv.set(0, 0, 0); if (!this.a || this.a.k !== 'beam') { sw.center.copy(J.chest); sw.center.y += 6; sw.arg.form = this.st === 'rise' ? 'cage' : 'ring'; sw.arg.to = sw.center; sw.arg.r = this.st === 'rise' ? 20 : 19; } }
    C.pulse.value = Math.pow(1 - T.beat % 1, 4) * 0.8; for (const n of JOINTS) this.j[n].open = Math.max(0, this.j[n].open - dt); this._loose(dt); this._bus(dt);
    if (this.st === 'wait') { if (dh < 150 || this.t > 90 && dh < 400) { this.st = 'rise'; this.t = 0; K.say('rise'); K.theme.set(3); app.crowd.alarm(this.x, this.z, 160, 2); app.phone?.isOpen || app.cam.addShake(0.5); K.ally(); } return; }
    if (this.st === 'rise') { const n = Math.min(this.order.length, Math.floor(this.t / 0.55)); while ((this.built || 0) < n) { const q = this.order[this.built = (this.built || 0) + 1, this.built - 1], at = J[q] || J[{ shinl: 'kneel', shinr: 'kneer', thighl: 'hipl', thighr: 'hipr', upperl: 'shl', upperr: 'shr', forel: 'elbl', forer: 'elbr', fistl: 'handl', fistr: 'handr' }[q]] || J.pelvis; delete C.off[q]; app.particles.dustBurst(at.x, at.y, at.z, 0, 0.6, 0, 2.6, [0.5, 0.47, 0.42]); app.particles.sparks(at.x, at.y, at.z, 0, 0.8, 0, 24, [1, 0.6, 0.25]); app.audio?.groan?.(at.x, at.y, at.z, 1.2); app.audio?.play?.('hit_metal', at.x, at.y, at.z, { gain: 1, ref: 40, rate: 0.5 }); app.cam.addShake(cl(0.6 - dh / 300)); } const k = cl((this.t - 8) / 4); C.sink = 21 * (1 - k * k * (3 - 2 * k)); if (this.t > 12.5) { this.st = 'fight'; this.t = 0; C.sink = 0; app.audio?.explosion?.(this.x, 20, this.z, 1.4); app.fx.ring(this.x, 1, this.z, 60); app.hud?.toast('Det. Amari', 'Leave the plates alone! The copper rings, at the knees and the shoulders! They open after it swings.', 'radio'); } this._pose(dt); return; }
    if (this.st === 'done') return; if (this.st === 'heart') { this._pose(dt); return this._heart(dt); }
    // fight
    if (this.down > 0) { this.down -= dt; p.stagger = Math.max(p.stagger, 0.2); if (this.down <= 0) { this.strain = 60; if (sw) sw.arg.form = 'ring'; } } else this.strain = Math.min(100, this.strain + 3.5 * dt);
    if (dh > 420) { if ((this.far = (this.far || 0) + dt) > 40) { this.far = 0; this.strain = 100; const n = 2 + Math.floor(R() * 4); this.lost += n; app.hud?.toast('Police radio', `It walked over the wall on the east side. ${n} people. Where are you?`, 'radio'); app.rep.nudge(-2, 0, 'left the machine alone in the park'); } } else this.far = 0;
    this._ram(p, dt); if (!this.a) { const limp = this.j.kneel.hp <= 0 || this.j.kneer.hp <= 0; C.yaw = turn(C.yaw, Math.atan2(dx, dz), dt * (limp ? 0.25 : 0.42)); }
    const bt = Math.floor(T.beat); if (bt !== this.beat0) { this.beat0 = bt; if (!this.a && --this.cool <= 0) this._pickMove(dh, h); else if (!this.a && !this.steps && bt % 2 === 0 && dh > 26 && this._legs()) this._walk(dx / dh, dz / dh, Math.min(8, dh - 20)); } if (this.steps) this._stepFoot(dt); if (this.a) this._act(dt, dx, dz, dh); this._pose(dt); if (K.withHim && (this.aT = (this.aT || 7) - dt) <= 0) this._ally();
    if (!this.alive.length) this._kneel();
  }
  _legs() { return this.j.kneel.hp > 0 || this.j.kneer.hp > 0; }
  _pose(dt) {
    const C = this.C, k = Math.min(1, dt * 3), kn = (this.j.kneel.hp <= 0) + (this.j.kneer.hp <= 0); if (this.st === 'fight') { C.sink += ((kn === 2 ? 14 : kn * 5) - C.sink) * k * 0.6; if (!this.a) { C.lean += (0.06 + kn * 0.05 - C.lean) * k; C.twist *= 1 - k; } }
    for (const s of ['l', 'r']) if (!(this.a && this.a.hand === s)) { this._rest(s, A); C.hand[s].lerp(A, this.st === 'rise' ? 1 : k * 0.7); } C.solve();
  }
  _walk(x, z, n) { const H = this.home, nx = cl(this.x + x * n, H.x0, H.x1), nz = cl(this.z + z * n, H.z0, H.z1); this.steps = { x0: this.x, z0: this.z, x1: nx, z1: nz, i: 0, t: 0, s: this.last = this.last === 'l' ? 'r' : 'l', from: this.C.foot[this.last].clone() }; }
  _stepFoot(dt) {
    const q = this.steps, C = this.C; q.t += dt / 0.95; const k = Math.min(1, q.t), e = k * k * (3 - 2 * k); this.x = q.x0 + (q.x1 - q.x0) * (q.i + e) / 2; this.z = q.z0 + (q.z1 - q.z0) * (q.i + e) / 2; this._foot(q.s, q.x1, q.z1, A); const f = C.foot[q.s]; f.lerpVectors(q.from, A, e); f.y += Math.sin(k * 3.1416) * 3.4;
    if (k >= 1) { f.copy(A); this._stamp(f, 0.7); if (++q.i > 1) { this.steps = null; return; } q.s = q.s === 'l' ? 'r' : 'l'; q.t = 0; q.from.copy(C.foot[q.s]); }
  }
  // a foot comes down
  _stamp(f, k) {
    const app = this.app, p = app.player, d = Math.hypot(p.pos.x - f.x, p.pos.z - f.z); app.particles.dustBurst(f.x, f.y + 0.4, f.z, 0, 0.8, 0, 2.4 * k); app.audio?.boom?.(f.x, f.y, f.z); app.cam.addShake(cl(0.9 * k - d / 120)); app.fx.ring(f.x, f.y + 0.3, f.z, 22 * k); app.props.blast(f.x, f.y, f.z, 7 * k, 1.1, {}); app.traffic.shock(f.x, f.y, f.z, 10 * k, 1, 'event');
    for (const ag of app.crowd.around(f.x, f.z, 6).slice()) { const x = ag.x - f.x, z = ag.z - f.z, l = Math.hypot(x, z) || 1; if (app.crowd.knock(ag, x / l * 9, 5, z / l * 9, { dead: l < 2.6, spin: 3 }) && l < 2.6) this.lost++; }
    if (d < 17 * k && p.pos.y - f.y < 7) { const l = d || 1; return this._blow((p.pos.x - f.x) / l, 0.5, (p.pos.z - f.z) / l, 44 * k, 0.7 * k, 16 * k, 'dive'); } return '';
  }
  _blow(x, y, z, v, st, dmg, kind) {
    if (this.down > 0) return 'down'; const r = strike(this.app, x, y, z, v, st, kind); if (r === 'perfect') { this.strain = Math.min(100, this.strain + 12); return r; } this.strain -= dmg * (r === 'blocked' ? 0.2 : r === 'broke' ? 0.6 : 1);
    if (this.strain <= 0) { this.strain = 0; this.down = 4; const app = this.app, p = app.player, n = 2 + Math.floor(R() * 4); p.stagger = 4; this.lost += n; this.K.say('down'); app.hud?.toast('Police radio', `He is down! It threw half a wall into the avenue. ${n} people are under it!`, 'radio'); app.audio?.explosion?.(p.pos.x + 60, 2, p.pos.z, 1.2); if (this.K.swarm) { this.K.swarm.arg.form = 'cage'; this.K.swarm.arg.to = p.pos; } } return r;
  }
  _pickMove(dh, h) {
    const C = this.C, J = this.j, l = [], up = h.y - C.foot.l.y, arm = J.shr.hp > 0 ? 'r' : J.shl.hp > 0 ? 'l' : ''; if (dh < 27 && up < 9 && this._legs()) l.push('stomp', 'stomp'); if (arm && dh < 34 && up > 6 && up < 48) l.push('sweep', 'sweep'); if (arm && dh > 30) l.push('throw'); if (dh < 170) l.push('beam'); let k = pick(l.length ? l : ['beam']); if (k === this.lastK && l.some(q => q !== k)) k = l.find(q => q !== k); this.lastK = k; this.steps && (this.steps = null); this.a = { k, b: Math.floor(this.K.theme.beat), t: 0, hand: k === 'sweep' || k === 'throw' ? (k === 'sweep' && J.shl.hp > 0 && J.shr.hp > 0 && R() < 0.5 ? 'l' : arm) : '', hit: false }; this.cool = 4;
    if (k === 'stomp') { const s = J.kneel.hp > 0 && J.kneer.hp > 0 ? (R() < 0.5 ? 'l' : 'r') : J.kneel.hp > 0 ? 'l' : 'r'; this.a.foot = s; this.a.from = C.foot[s].clone(); this.a.to = V().set(h.x, 0, h.z); } if (k === 'beam') { this.app.hud?.toast(' ', SAY.song[0], 'cond'); this.app.audio?.groan?.(C.J.heart.x, C.J.heart.y, C.J.heart.z, 1.6); }
    const at = k === 'sweep' ? C.J.handl : C.J.chest; this.app.audio?.play?.('metal_groan', at.x, at.y, at.z, { gain: 1, ref: 45, rate: 0.6 });
  }
  _open(n, sec) { const j = this.j[n]; if (!j || j.hp <= 0) return; j.open = Math.max(j.open, sec); const q = this.C.J[n]; this.app.fx.ring(q.x, q.y, q.z, 10); this.app.audio?.play?.('energy_hit', q.x, q.y, q.z, { gain: 0.6, ref: 30, rate: 1.4 }); }
  _act(dt, dx, dz, dh) {
    const a = this.a, C = this.C, app = this.app, p = app.player, h = p.pos, T = this.K.theme, b = T.beat - a.b, end = n => { this.a = null; this.cool = 3 + Math.floor(this.alive.length * 0.8) + (n || 0); C.hot.value = 0; }; a.t += dt; const fx = dx / (dh || 1), fz = dz / (dh || 1);
    if (a.k === 'stomp') {
      const f = C.foot[a.foot]; if (b < 2) { const e = cl(b / 1.8), k = e * e * (3 - 2 * e); if (b < 1.3) { A.set(h.x, 0, h.z); const d = Math.hypot(h.x - this.x, h.z - this.z), m = Math.min(d, 21); A.set(this.x + (h.x - this.x) / (d || 1) * m, 0, this.z + (h.z - this.z) / (d || 1) * m); a.to.lerp(A, Math.min(1, dt * 5)); } f.x = a.from.x + (a.to.x - a.from.x) * k; f.z = a.from.z + (a.to.z - a.from.z) * k; f.y = a.from.y + 9.5 * Math.sin(Math.min(1, k * 1.05) * 1.7); C.lean += (0.16 - C.lean) * dt * 3; return; }
      const g = app.solids.groundAt(f.x, f.z), k = cl((b - 2) / 0.35); f.y += (g - f.y) * Math.min(1, k * k + dt); if (k >= 1 && !a.hit) { a.hit = true; f.y = g; this._stamp(f, 1.25); this._open('knee' + a.foot, 4); } if (b > 5) { this.x = (C.foot.l.x + C.foot.r.x) / 2; this.z = (C.foot.l.z + C.foot.r.z) / 2; end(); } return;
    }
    if (a.k === 'sweep') {
      const s = a.hand === 'l' ? 1 : -1, q = C.hand[a.hand], sh = C.J['sh' + a.hand], y = cl(h.y + 1, sh.y - 21, sh.y + 14); let w; if (b < 2) { w = 1.9 * s; C.twist += (0.75 * s - C.twist) * dt * 3; } else { const k = cl((b - 2) / 1.15), e = k * k * (3 - 2 * k); w = (1.9 - 3.4 * e) * s; C.twist += (-0.8 * s - C.twist) * dt * 7; } const ang = C.yaw + w, r = cl(dh + 2, 12, 22); A.set(this.x + Math.sin(ang) * r, b < 1.6 ? y + 4 : y, this.z + Math.cos(ang) * r); q.lerp(A, Math.min(1, dt * (b < 2 ? 3.2 : 15)));
      if (b > 2 && b < 3.4) { const f = C.J['hand' + a.hand]; if (!a.hit) for (const [u, r2] of [[f, 4.6], [C.J['elb' + a.hand], 2.6]]) if (Math.hypot(u.x - h.x, u.y - h.y - 1, u.z - h.z) < r2) { a.hit = true; const tx = -Math.cos(ang) * s, tz = Math.sin(ang) * s, g = this._blow(tx, 0.3, tz, 85, 1.1, 26, 'charge'); app.audio?.crash?.(h.x, h.y, h.z, 1.4); if (g === 'perfect') { this._open('sh' + a.hand, 5.5); a.b -= 1; } break; } if ((a.w = (a.w || 0) - dt) <= 0) { a.w = 0.16; app.audio?.whoosh?.(f.x, f.y, f.z, 1.3); } }
      if (b > 3.3 && !a.o) { a.o = true; this._open('sh' + a.hand, 4); } if (b > 6) end(); return;
    }
    if (a.k === 'throw') {
      const q = C.hand[a.hand], s = a.hand === 'l' ? 1 : -1; if (b < 2) { A.set(this.x + Math.cos(C.yaw) * s * 11 + fx * 6, C.foot.l.y + 5, this.z - Math.sin(C.yaw) * s * 11 + fz * 6); q.lerp(A, Math.min(1, dt * 4)); C.lean += (0.3 - C.lean) * dt * 3; return; }
      if (!a.car) { const v = app.traffic.make(pick(['sedan', 'taxi', 'van', 'suv'].filter(t => app.traffic.V.types?.[t] || t === 'sedan')), R()); if (!v) return end(); a.car = v; v.mode = M.HELD; v.occ = null; app.audio?.crash?.(q.x, q.y, q.z, 0.8); app.particles.dustBurst(q.x, q.y - 2, q.z, 0, 1, 0, 1.6); }
      if (b < 4) { const k = cl((b - 2) / 1.7); A.set(this.x + Math.cos(C.yaw) * s * 9 - fx * 9, C.J.chest.y + 21 * k, this.z - Math.sin(C.yaw) * s * 9 - fz * 9); q.lerp(A, Math.min(1, dt * 5)); C.lean += (-0.12 - C.lean) * dt * 4; const v = a.car, j = C.J['hand' + a.hand]; v.px = v.x; v.py = v.y; v.pz = v.z; v.pq.copy(v.q); v.x = j.x; v.y = j.y - 3.4; v.z = j.z; return; }
      if (!a.gone) { a.gone = true; const v = a.car, j = C.J['hand' + a.hand], vx = h.x + p.vel.x * 0.4 - j.x, vy = h.y + p.vel.y * 0.3 + 1 - j.y, vz = h.z + p.vel.z * 0.4 - j.z, d = Math.hypot(vx, vy, vz) || 1, sp = 62, tt = d / sp; app.traffic.drop(v, vx / d * sp, vy / d * sp + 4.9 * tt, vz / d * sp, 5); v.by = 'conductor'; this.shot = { v, t: 0 }; app.audio?.whoosh?.(j.x, j.y, j.z, 1.6); }
      A.copy(C.J['sh' + a.hand]); A.x += fx * 21; A.z += fz * 21; A.y -= 4; q.lerp(A, Math.min(1, dt * 10)); C.lean += (0.3 - C.lean) * dt * 7; if (b > 4.8 && !a.o) { a.o = true; this._open('sh' + a.hand, 3.6); } if (b > 7) end(); return;
    }
    // the song: four beats of light, then everything at once
    const c = C.J.heart, sw = this.K.swarm; C.hot.value = b < 4 ? cl(b / 4) : 0; if (sw) { sw.center.copy(c); sw.arg.form = 'lance'; sw.arg.to = h; } if (b < 4) { if (Math.floor(b) !== a.n) { a.n = Math.floor(b); app.audio?.play?.('energy_hit', c.x, c.y, c.z, { gain: 0.5 + 0.15 * a.n, ref: 40, rate: 0.6 + 0.2 * a.n }); app.fx.ring(c.x, c.y, c.z, 8 + 5 * a.n); } return; }
    if (!a.hit) { a.hit = true; const x = h.x - c.x, y = h.y + 1 - c.y, z = h.z - c.z, d = Math.hypot(x, y, z) || 1, hid = !app.solids.clear(c.x + x / d * 9, c.y + y / d * 9, c.z + z / d * 9, h.x, h.y + 1, h.z); app.audio?.boom?.(c.x, c.y, c.z); app.audio?.explosion?.(c.x, c.y, c.z, 1.1); for (let i = 0; i < 26; i++) { const u = i / 26 * Math.min(1, 150 / d); app.fx.ring && i % 5 === 0 && app.fx.ring(c.x + x * u, c.y + y * u, c.z + z * u, 6); app.particles.sparks(c.x + x * u, c.y + y * u, c.z + z * u, x / d, y / d, z / d, 6, [1, 0.6, 0.25]); } if (!hid && d < 190) { const g = this._blow(x / d, y / d, z / d, 95, 1.5, 32, 'charge'); if (g === 'perfect') { for (const n of this.alive) this._open(n, 5); app.hud?.toast(' ', 'Right on the beat. Its own song tears it open!', 'cond'); a.b -= 1; } } }
    if (b > 5.5) end(1);
  }
  // what flies at him or at it, and what he flies into
  _ram(p, dt) {
    const app = this.app, C = this.C, h = p.pos; if (this.shot) { const q = this.shot, v = q.v; q.t += dt; if (q.t > 4 || v.dead || !v.body || v.by !== 'conductor') this.shot = null; else if (Math.hypot(v.x - h.x, v.y - h.y - 0.3, v.z - h.z) < 3) { const l = v.body.linvel(), s = Math.hypot(l.x, l.y, l.z) || 1; this.shot = null; if (s > 14) { const g = this._blow(l.x / s, 0.25, l.z / s, 42, 0.7, 15, 'car'), J = C.J.chest; if (g === 'perfect') { const x = J.x - v.x, y = J.y + 8 - v.y, z = J.z - v.z, d = Math.hypot(x, y, z) || 1; v.body.setLinvel({ x: x / d * 60, y: y / d * 60 + 3, z: z / d * 60 }, true); v.by = 'hero'; } else app.traffic.damage?.(v, h.x, h.y + 1, h.z, 60, 'conductor'); } } }
    for (const c of app.traffic.near) if (c.mode === M.DYN && c.body && c.by === 'hero' && c !== this.lastCar) { const n = C.near(c.x, c.y + 0.7, c.z); if (n && n.d < 1.6) { const l = c.body.linvel(), s = Math.hypot(l.x, l.y, l.z); if (s > 12) { this.lastCar = c; this.hit(this._joint(c.x, c.y, c.z, 7) || n.n, 45, c.x, c.y, c.z); app.traffic.damage?.(c, c.x, c.y, c.z, 80, 'hero'); c.body.setLinvel({ x: -l.x * 0.2, y: 3, z: -l.z * 0.2 }, true); } } }
    if (Math.abs(h.x - this.x) > 45 || Math.abs(h.z - this.z) > 45) return; const n = C.near(h.x, h.y + 1, h.z); if (!n || n.d > 0.7) return; const x = h.x - n.x, y = h.y + 1 - n.y, z = h.z - n.z, l = Math.hypot(x, y, z) || 1, out = 0.7 - n.d, vn = (p.vel.x * x + p.vel.y * y + p.vel.z * z) / l; h.x += x / l * out; h.y = Math.max(app.solids.groundAt(h.x, h.z), h.y + y / l * out); h.z += z / l * out;
    if (vn < -42 && (this.rT || 0) < app.time) { this.rT = app.time + 0.5; this.hit(this._joint(n.x, n.y, n.z, 4.2) || n.n, cl(-vn * 0.4, 14, 55), h.x, h.y + 1, h.z); app.audio?.crash?.(h.x, h.y, h.z, 1.5); app.fx.ring(h.x, h.y + 1, h.z, 14); app.cam.addShake(0.6); p.vel.multiplyScalar(0.3); } else if (vn < 0) { p.vel.x -= x / l * vn; p.vel.y -= y / l * vn; p.vel.z -= z / l * vn; }
  }
  _joint(x, y, z, r) { let b = '', bd = r; for (const n of this.alive) { const q = this.C.J[n], d = Math.hypot(q.x - x, q.y - y, q.z - z); if (d < bd) { bd = d; b = n; } } return b; }
  hit(n, dmg, x, y, z, quiet) {
    const app = this.app, P = app.particles, j = this.j[n]; if (this.st !== 'fight') return; if (!quiet) { P.sparks(x, y, z, 0, 0.6, 0, j ? 26 : 8, [1, 0.6, 0.25]); P.dustBurst(x, y, z, 0, 0.3, 0, 0.8, [0.5, 0.47, 0.42]); } if (!j) { if (!quiet && (this.no = (this.no || 0) + 1) === 3) app.hud?.toast('Det. Amari', 'You are only breaking what was broken already. Go for the copper.', 'radio'); return; }
    j.hp -= dmg * (j.open > 0 ? 1 : 0.15); if (!quiet && j.open <= 0 && (this.shut = (this.shut || 0) + 1) === 2) app.hud?.toast('Det. Amari', 'The rings are closed! Wait until it has swung, then they glow open. Or block its song right on the beat.', 'radio'); if (j.hp <= 0) this._break(n);
  }
  _break(n) {
    const app = this.app, C = this.C, q = C.J[n]; this.j[n].hp = 0; this.j[n].open = 0; app.audio?.explosion?.(q.x, q.y, q.z, 1.5); app.fx.ring(q.x, q.y, q.z, 34); app.cam.addShake(1); for (let i = 0; i < 40; i++) { const a = R() * 6.283, v = 6 + R() * 16; app.particles.spawn(i % 3 ? PART.SMOKE : PART.FIRE, q.x, q.y, q.z, { vx: Math.sin(a) * v, vy: 3 + R() * 10, vz: Math.cos(a) * v, size: 1.6 + R() * 2.4, grow: 4, life: 0.8 + R() * 1.4, drag: 1.6, gravity: 1, color: [0.3, 0.28, 0.25], alpha: 0.7 }); }
    this.a = null; this.cool = 6; C.hot.value = 0; this._drop(HAND[n] || [n], q); if (n === 'shl') this._busFalls(); this.K.say('joint', JOINTS.length - 1 - this.alive.length); this.strain = Math.min(100, this.strain + 25); this.app.phone?.feed && this.alive.length === 2 && this.K.post('rise');
  }
  // pieces that no longer belong to it
  _drop(names, q) { const C = this.C; for (const n of names) { const m = C.parts[n]; if (!m || C.off[n]) continue; C.off[n] = true; m.visible = true; const p = V(), r = new THREE.Quaternion(), s = V(); m.matrix.decompose(p, r, s); C.loose.push({ m, p, q: r, v: V().set((p.x - this.x) * 0.25 + (R() - 0.5) * 3, 2 + R() * 3, (p.z - this.z) * 0.25 + (R() - 0.5) * 3), w: V().set((R() - 0.5) * 0.9, (R() - 0.5) * 0.5, (R() - 0.5) * 0.9), rest: false }); } void q; }
  _loose(dt) {
    const app = this.app; for (const o of this.C.loose) { if (o.rest) continue; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); const a = o.w.length(); if (a > 0.001) o.q.premultiply(this.Q.setFromAxisAngle(A.copy(o.w).divideScalar(a), a * dt)); const g = app.solids.groundAt(o.p.x, o.p.z) + 1.6; if (o.p.y < g) { o.p.y = g; if (o.v.y < -5) { app.particles.dustBurst(o.p.x, g, o.p.z, 0, 0.8, 0, 3.2); app.audio?.crash?.(o.p.x, g, o.p.z, 1.6); app.cam.addShake(cl(0.7 - Math.hypot(app.player.pos.x - o.p.x, app.player.pos.z - o.p.z) / 120)); } o.v.set(o.v.x * 0.4, -o.v.y * 0.1, o.v.z * 0.4); o.w.multiplyScalar(0.35); if (o.v.length() < 1.2) o.rest = true; } }
  }
  get Q() { return this._q || (this._q = new THREE.Quaternion()); }

  // ---- fourteen people in its left hand
  _bus(dt) {
    const u = this.bus; if (!u || u.c || u.v.dead) return; const v = u.v, C = this.C; if (C.off.fistl || !C.parts.fistl.visible && this.st !== 'rise') return; u.on = true; const j = C.J.handl; v.px = v.x; v.py = v.y; v.pz = v.z; v.pq.copy(v.q); if (v.y < -20) { v.px = j.x; v.py = j.y - 3.6; v.pz = j.z; } v.x = j.x; v.y = j.y - 3.6; v.z = j.z; v.yaw = C.yaw; v.q.setFromAxisAngle(A.set(0, 1, 0), v.yaw); void dt;
    if (!u.told && this.st === 'fight' && this.t > 9) { u.told = true; this.app.hud?.toast('Police radio', 'There are people in that bus! Fourteen of them, in its left hand! If you take the arm off, be ready to catch it!', 'radio'); }
  }
  _busFalls() {
    const u = this.bus, app = this.app, K = this.K; if (!u || u.v.dead || !u.on) return; const v = u.v, c = u.c = { x: v.x, y: v.y, z: v.z, v, own: true, vy: 1, near: 400, yaw: v.yaw, total: u.n, quiet: true, what: 'Bus falling, 14 people on board', radio: '' }; c.panel = () => { const s = Math.max(0, -app.player.vel.y); return c.held ? { title: 'SET THE BUS DOWN', text: `Sinking ${s.toFixed(1)} m/s · touch down under ${GENTLE}`, k: s / 12, zone: [0, GENTLE / 12], hot: s > ROUGH } : { title: 'CATCH THE BUS', text: `${Math.max(0, Math.round(c.y - app.solids.groundAt(c.x, c.z)))} m, ${u.n} people on board`, k: 1, hot: true }; };
    c.grab = (x, y, z) => Math.hypot(x - c.x, Math.max(0, Math.abs(y - c.y - 1) - 1.5), z - c.z) - 7; c.hold = { top: 46, pose: 'car', load: 5, hints: [['move', 'Fly it'], ['ascend', 'Up'], ['descend', 'Down'], ['grab', 'Let go']], taken: () => { app.player.vel.multiplyScalar(0.3); c.vy = 0; }, release: () => { c.vy = Math.min(0, app.player.vel.y); } };
    c.step = (q, dt) => { const p = app.player, g = app.solids.groundAt(c.x, c.z); if (v.dead) return app.bigs.finish(c, 'lost', { lost: u.n }); if (c.held) { c.x = p.pos.x; c.y = p.pos.y + 2.02; c.z = p.pos.z; c.yaw = p.yaw; if (p.mode === 'ground' || p.pos.y - g < 0.35) { const s = Math.max(0, -(c.sink || 0)); app.powers.held = null; c.held = false; c.x = p.pos.x - Math.sin(p.yaw) * 5; c.z = p.pos.z - Math.cos(p.yaw) * 5; c.y = app.solids.groundAt(c.x, c.z); return this._busDown(c, u, s); } c.sink = p.vel.y; } else { const slow = K.swarm && K.swarm.left > 0.25 ? 9 : 40; c.vy = Math.max(-slow, c.vy - 9.8 * dt); c.y += c.vy * dt; if (c.y <= g) { c.y = g; return this._busDown(c, u, -c.vy); } } v.px = v.x; v.py = v.y; v.pz = v.z; v.pq.copy(v.q); v.x = c.x; v.y = c.y; v.z = c.z; v.yaw = c.yaw; v.q.setFromAxisAngle(A.set(0, 1, 0), c.yaw); };
    app.bigs._begin('bus', c); c.seenHero = true; app.hud?.toast('THE BUS', 'It is falling. Catch it!', 'cond'); app.audio?.scream?.(c.x, c.y, c.z);
  }
  _busDown(c, u, s) { const app = this.app, v = u.v; v.unit = null; v.x = c.x; v.y = c.y; v.z = c.z; app.traffic.drop?.(v, 0, 0, 0); app.particles.dustBurst(c.x, c.y + 0.3, c.z, 0, 0.7, 0, 2); const dead = s > ROUGH ? Math.min(u.n, Math.round(u.n * cl((s - 6) / 16))) : 0, hurt = s > GENTLE ? Math.min(u.n - dead, Math.ceil(s)) : 0; if (s > GENTLE) app.audio?.crash?.(c.x, c.y, c.z, 1.5); this.lost += dead; app.bigs.finish(c, dead >= u.n ? 'lost' : dead || hurt ? 'messy' : 'clean', { saved: u.n - dead, lost: dead, hurt, at: { x: c.x, y: c.y + 1, z: c.z }, text: dead || hurt ? `The bus came down at ${s.toFixed(1)} m/s. ${hurt} hurt${dead ? ', ' + dead + ' dead' : ''}.` : `The bus stands on the grass. ${u.n} people press their hands against the windows.` }); this.K.post('trainWon', 'good'); }

  // ---- nothing left to stand on
  _kneel() { const app = this.app; this.st = 'heart'; this.t = 0; this.a = null; this.sink0 = this.C.sink; this.K.theme.set(3); app.audio?.collapse?.(this.x, 10, this.z, 1.2); this.K.say('heart'); }
  _heart(dt) {
    const app = this.app, C = this.C, k = cl(this.t / 2.6), e = k * k; C.sink = this.sink0 + (22 - this.sink0) * e; C.lean = 0.06 + 0.42 * e; C.hot.value = 0.4 + 0.4 * Math.sin(app.time * 9); if (k >= 1 && !this.boom) { this.boom = true; app.fx.ring(this.x, 1, this.z, 50); app.cam.addShake(1); app.audio?.explosion?.(this.x, 3, this.z, 1.5); for (let i = 0; i < 6; i++) app.particles.dustBurst(this.x + (R() - 0.5) * 20, 1, this.z + (R() - 0.5) * 20, 0, 1, 0, 4); C.solve(); const q = C.J.heart, c = this.bomb = app.bigs.plant({ x: q.x, y: q.y - 0.6, z: q.z }, { time: 58, more: { near: 300, quiet: true, what: 'The heart of the machine', radio: '', tip: ['Det. Amari', 'That thing in its chest is going to blow! Tear it out and take it up, above the clouds!'] } }); if (c) { c.m.removeFromParent(); c.m = new THREE.Mesh(C.parts.heart.geometry.clone(), C.mat); c.m.frustumCulled = false; c.m.position.set(c.x, c.y, c.z); app.gfx.scene.add(c.m); C.off.heart = true; c.seenHero = true; app.hud?.toast(...c.tip, 'radio'); } }
    const c = this.bomb; if (this.boom && (!c || c.state !== 'active')) { this.st = 'done'; this.won = !c || c.grade !== 'lost'; if (!this.won) this.lost += c.lost || 0; this._drop(Object.keys(C.parts), null); this.K.leaveStage(); this.K.ended(true, this.won ? 'clean' : 'messy', { x: this.x, z: this.z }); }
  }
  _ally() { this.aT = 8 + R() * 4; const l = this.alive, n = l.find(q => this.j[q].open > 0) || pick(l); if (!n) return; const q = this.C.J[n], app = this.app, V0 = app.rival; if (V0?.on) { V0.pos.set(q.x + 3, q.y, q.z + 3); V0.vel?.set?.(0, 6, 0); V0.body?.once?.('punch_r', 0.05, 1.4); } app.fx.ring(q.x, q.y, q.z, 18); app.audio?.boom?.(q.x, q.y, q.z); app.particles.sparks(q.x, q.y, q.z, 0, 0.6, 0, 30, [0.6, 0.85, 1]); const j = this.j[n]; if (j.hp > 22) j.hp -= 20; this._open(n, 3); }

  ray(ox, oy, oz, dx, dy, dz, max) { if (this.st !== 'fight') return 0; let t = 0; this.hot = ''; for (const n of this.alive) { const q = this.C.J[n], d = ball(ox, oy, oz, dx, dy, dz, q.x, q.y, q.z, 2.5, t || max); if (d) { t = d; this.hot = n; } } const r = this.C.ray(ox, oy, oz, dx, dy, dz, t || max); if (r && (!t || r.t < t - 3)) { t = r.t; this.hot = this.j[r.n] ? r.n : r.n; } return t; }
  burned(dt, h) { const loud = (this.sp = (this.sp || 0) - dt) <= 0; if (loud) this.sp = 0.09; if (this.j[this.hot]) { if (loud) this.app.particles.sparks(h.x, h.y, h.z, 0, 0.6, 0, 6, [1, 0.6, 0.25]); this.hit(this.hot, dt * 32, h.x, h.y, h.z, true); } else if (loud) this.app.particles.sparks(h.x, h.y, h.z, 0, 0.6, 0, 3); }
  punched(x, y, z, fx, fy, fz) { if (this.st !== 'fight') return false; const n = this.C.near(x + fx, y + fy, z + fz); if (!n || n.d > 1.1) return false; const j = this._joint(x + fx, y + fy, z + fz, 4.4); this.hit(j || n.n, 26 * (this.app.progress.k.strength || 1), x + fx, y + fy, z + fz); this.app.audio?.play?.('hit_metal', x, y, z, { gain: 1, ref: 24, rate: 0.6 }); this.app.cam.addShake(0.4); return true; }
  shocked(x, y, z, r) { for (const n of this.alive) { const q = this.C.J[n]; if (Math.hypot(q.x - x, q.y - y, q.z - z) < r) this.hit(n, 30, q.x, q.y, q.z); } }
  frame() { this.C.frame(); for (const o of this.C.loose) { o.m.matrix.compose(o.p, o.q, A.set(1, 1, 1)); o.m.matrixWorldNeedsUpdate = true; } }
  panel() {
    if (this.st === 'wait') return null; if (this.st === 'rise') return { title: 'FINALE', text: 'It is standing up', k: cl(this.t / 12.5) }; if (this.st !== 'fight') return null; const a = this.a, b = a ? this.K.theme.beat - a.b : 0; if (this.down > 0) return { title: 'GET UP', text: 'You are down', k: 1 - this.down / 4, hot: true };
    if (a?.k === 'beam' && b < 4.2) return { title: b > 3 ? 'BLOCK NOW' : 'IT IS ABOUT TO SING', text: `Block right on the beat: ${Math.max(1, Math.ceil(4 - b))}`, k: b / 4, hot: b > 3 }; const o = this.alive.filter(n => this.j[n].open > 0); return { title: o.length ? 'OPEN: ' + o.map(n => NAMES[n]).join(' AND ') : 'THE MACHINE · ' + this.alive.length + ' rings left', text: o.length ? 'Hit the glowing ring!' : 'Dodge or block, then strike. Your strength:', k: o.length ? this.j[o[0]].hp / 100 : this.strain / 100, hot: this.strain < 30 };
  }
  lead() { if (this.st === 'wait') return { x: this.x, y: 8, z: this.z, what: 'Harrow Common' }; if (this.st !== 'fight') return null; const h = this.app.player.pos, l = this.alive.sort((a, b) => (this.j[b].open > 0) - (this.j[a].open > 0) || Math.hypot(this.C.J[a].x - h.x, this.C.J[a].y - h.y, this.C.J[a].z - h.z) - Math.hypot(this.C.J[b].x - h.x, this.C.J[b].y - h.y, this.C.J[b].z - h.z)), q = l[0] && this.C.J[l[0]]; return q ? { x: q.x, y: q.y, z: q.z, what: (this.j[l[0]].open > 0 ? 'OPEN: ' : '') + NAMES[l[0]].toLowerCase() } : null; }
  // the wreck stays until he is far away
  end() { /* K.tidy() clears it */ }
  clear() { const C = this.C; C.on = false; C.root.visible = false; C.loose = []; C.off = {}; if (this.bus && !this.bus.c && !this.bus.v.dead) this.app.traffic.remove(this.bus.v); }
}
const NAMES = { kneel: 'LEFT KNEE', kneer: 'RIGHT KNEE', shl: 'LEFT SHOULDER', shr: 'RIGHT SHOULDER' };
