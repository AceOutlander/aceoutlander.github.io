// The things he carries: one at a time, taken out with a key, thrown and coming back. Words and prices: sim/gearlist.js.
import * as THREE from 'three/webgpu';
import { P as PART } from '../gfx/particles.js';
import { EV } from '../core/events.js';
import { S } from './crowd.js';
import { GEAR, ORDER } from './gearlist.js';
import { bulwark, dawnspear } from '../gfx/gearmodels.js';

const V3 = () => new THREE.Vector3(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), A = V3(), B = V3(), C = V3(), X = V3(), Y = V3(), Z = V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), EAST = new THREE.Vector3(1, 0, 0), ray = {}, r2 = {};
const MAKE = { bulwark, dawnspear }, SPEED = { bulwark: 74, dawnspear: 120 }, FAR = { bulwark: 60, dawnspear: 170 };
const basis = (out, x, y, z) => out.setFromRotationMatrix(M.makeBasis(x, y, z));

export class Gear {
  constructor(app) { this.app = app; this.lv = {}; for (const k of ORDER) this.lv[k] = 0; this.sel = ''; this.out = ''; this.wind = 0; this.hot = 0; this.cd = 0; this.fly = null; this.hitT = 0; this.ride = false; this.rk = 0; this.held = 0; this.wheel = null; this.foeN = 0; this.foeAt = -99; this.pins = []; this.m = {}; this.k = 0; this.told = {}; }
  get owned() { return ORDER.filter(k => this.lv[k] > 0); }
  get evil() { return this.app.skills.evil; }
  get l() { return this.lv[this.out] || 0; }
  data() { return { lv: { ...this.lv }, sel: this.sel }; }
  load(d) { for (const k of ORDER) { const n = d?.lv?.[k]; this.lv[k] = Number.isFinite(n) ? cl(Math.round(n), 0, 3) : 0; } this.sel = this.lv[d?.sel] ? d.sel : this.owned[0] || ''; this.out = ''; this.fly = null; }
  price(k) { return GEAR[k].price[this.lv[k]] || 0; }
  buy(k) { const c = this.price(k), os = this.app.phone?.os; if (!c || !os || !os.spend(c, GEAR[k].label + (this.lv[k] ? `, level ${this.lv[k] + 1}` : ''))) return false; this.lv[k]++; this.sel = k; this.app.progress.save(); return true; }

  // ---- what others ask: is this person covered, does a shot stop here, how much of a blow gets through
  get cover() { return this.out === 'bulwark' && !this.fly && this.app.guard.on; }
  get area() { return [4, 6, 9][this.lv.bulwark - 1] || 0; }
  safe(ag) { if (!this.cover || ag.kind === 'thug') return false; const q = this.app.player.pos; return Math.hypot(ag.x - q.x, ag.z - q.z) < this.area; }
  shot(ag) { if (!this.cover) return false; const q = this.app.player.pos, dx = ag.x - q.x, dz = ag.z - q.z, d = Math.hypot(dx, dz) || 1; this.app.particles.sparks(q.x + dx / d * 0.75, q.y + 0.8 + Math.random() * 0.8, q.z + dz / d * 0.75, dx / d, 0.4, dz / d, 7, [1, 0.8, 0.4]); this.app.audio?.ricochet?.(q.x, q.y + 1, q.z); this.app.guard.jolt = Math.max(this.app.guard.jolt, 0.25); this.app.guard.yaw = Math.atan2(-dx, -dz); return true; }
  rides(input) { const p = this.app.player; return this.out === 'dawnspear' && !this.fly && p.mode === 'air' && !this.app.powers.held && !this.app.rival?.fighting && !this.app.saga?.scene && input.down('block'); }

  /* before he moves: the spear carries him forward by itself */
  drive(input) { if (!this.ride || !this.rides(input)) return; input.state.boost.down = true; if (!input.move.y && !input.move.x) input.move.y = 1; }

  // ---- once per step, before his fists
  step(dt, input) {
    const app = this.app, p = app.player; this.cd = Math.max(0, this.cd - dt); this.hitT = Math.max(0, this.hitT - dt);
    for (let i = this.pins.length - 1; i >= 0; i--) { const q = this.pins[i]; if ((q.t -= dt) <= 0 || q.c.gone) this.pins.splice(i, 1); else { q.c.stall = Math.max(q.c.stall || 0, 0.4); q.c.v *= Math.max(0, 1 - dt * 9); } }
    if (app.saga?.scene || app.trial?.on || app.powers.held || app.phone?.isOpen) { if (this.out && !this.fly) this._away(); this.wheel = null; this.held = 0; this._fly(dt); this.ride = false; return; }
    this._key(dt, input); if (this.fly) { this._fly(dt); if (this.fly && this.fly.back < 0.2 && input.pressed('punch') && this.fly.t > 0.35) { input.state.punch.pressed = false; this.fly.home = true; } }
    const ride = this.rides(input); if (ride && !this.ride) { this._tell('ride', 'He stands on the spear. Steer as always; let go of the key to fly by himself.', 'Riding'); app.audio?.whoosh(p.pos.x, p.pos.y, p.pos.z, 1); } this.ride = ride; if (ride) { app.guard.on = false; p.throttle = this.l > 2 ? 1 : Math.min(1, (p.throttle || 0) + dt * 0.25 * this.l); }
    if (!this.out || this.fly || app.guard.on) { this.wind = 0; this.hot = Math.max(0, this.hot - dt); return; }
    const st = input.state.punch; if (st.pressed) { st.pressed = false; app.powers.wantPunch = 0; if (this.cd <= 0 && !this.wind) this.wind = 1e-4; }
    if (this.wind > 0) {
      if (st.down) { this.wind = Math.min(1, this.wind + dt / 0.35); if (this.out === 'dawnspear' && this.wind > 0.6 && input.down('heat')) { input.state.heat.down = false; app.powers.glow = 1; if (this.hot < 1) { this.hot = Math.min(1, this.hot + dt / (this.l > 1 ? 0.8 : 1.4)); this._heat(); if (this.hot >= 1) { app.audio?.play?.('energy_hit', p.pos.x, p.pos.y + 2, p.pos.z, { gain: 0.5, rate: 1.5, ref: 12 }); } } } else if (this.hot > 0) this.hot = Math.max(0.2, this.hot - dt * 0.05); }
      else { const w = this.wind; this.wind = 0; if (w > 0.6) this._throw(); else { this.hot = 0; this._strike(); } }
    } else this.hot = Math.max(0, this.hot - dt);
  }
  _key(dt, input) {
    const O = this.owned, d = input.down('gear'); if (input.pressed('gear') && !O.length) { this._tell('none', 'A shield and a spear can be bought: pause and open Gear.', 'Nothing to carry yet'); this.told.none = 0; return; }
    if (!O.length) return; if (d) { this.held += dt; if (this.held > 0.28 && !this.wheel && O.length > 1) this.wheel = { x: 0, y: 0, i: Math.max(0, O.indexOf(this.sel)) }; }
    if (this.wheel) { const W = this.wheel; W.x = cl(W.x + input.look.x * -9, -1, 1); W.y = cl(W.y + input.look.y * -9, -1, 1); input.look.x = input.look.y = 0; if (Math.hypot(W.x, W.y) > 0.35) { const a = (Math.atan2(W.x, W.y) + 6.2832) % 6.2832, i = Math.round(a / 6.2832 * O.length) % O.length; if (i !== W.i) { W.i = i; this.app.audio?.ui?.('tap'); } } }
    if (!d && this.held > 0) { if (this.wheel) { const k = O[this.wheel.i]; this.wheel = null; if (k !== this.out) { if (this.fly) this._land(); this.sel = k; this.out = ''; this._take(); } } else if (this.out) { if (!this.fly) this._away(); else this.fly.home = true; } else this._take(); this.held = 0; }
  }
  _take() { const p = this.app.player.pos; this.out = this.lv[this.sel] ? this.sel : this.owned[0]; this.sel = this.out; this.k = 0; this.wind = this.hot = 0; this.app.audio?.play?.('hit_metal', p.x, p.y + 1, p.z, { gain: 0.35, rate: 1.4, ref: 8 }); this._tell(this.out, GEAR[this.out].use[0][1] + '.', GEAR[this.out].label); }
  _away() { const p = this.app.player.pos; this.out = ''; this.wind = this.hot = 0; this.app.audio?.whoosh(p.x, p.y + 1, p.z, 0.3); }
  _tell(id, text, head) { if (this.told[id]) return; this.told[id] = 1; this.app.hud?.toast(head, text); }
  _heat() { const app = this.app, m = this.m.dawnspear; if (!m || Math.random() > 0.6) return; A.set(0, 0, 1.25).applyMatrix4(m.matrixWorld); app.particles.sparks(A.x, A.y, A.z, 0, 0.6, 0, 2, [1, 0.55, 0.2]); }

  // ---- close by: the shield shoves, the spear thrusts
  _strike() {
    const app = this.app, p = app.player, q = p.pos, k = this.out, sh = k === 'bulwark', a = p.aim, bad = this.evil, F = app.progress.k.strength, reach = sh ? 2.6 : 3.4, dot = sh ? 0.55 : 0.88; this.cd = sh ? 0.6 : 0.42; this.sw = { t: 0, side: sh ? 'l' : 'r', dir: V3().copy(a) }; app.hero.once(app.hero.first(sh ? 'punch_l' : 'punch_r'), 0.05, 1.4); app.audio?.whoosh(q.x, q.y + 1.2, q.z, sh ? 0.8 : 0.6); app.skills.swung(false); let hit = 0;
    if (this._foe(q.x, q.y + 1.2, q.z, a, reach + 0.6, sh ? 5 : 4.5, 0.6)) return;
    for (const ag of app.crowd.around(q.x, q.z, reach).slice()) { const dx = ag.x - q.x, dy = ag.y - q.y, dz = ag.z - q.z, d = Math.hypot(dx, dz) || 0.1; if (Math.abs(dy) > 2 || ag.dead || ag.state === S.HELD || d > 0.8 && (dx * a.x + dz * a.z) / d / (Math.hypot(a.x, a.z) || 1) < dot || !app.solids.clear(q.x, q.y + 1.1, q.z, ag.x, ag.y + 1.1, ag.z)) continue; if (this._person(ag, dx / d, 0.2, dz / d, sh ? 1.25 : 0.8, false)) hit++; if (!sh && hit) break; }
    const x = q.x + a.x * 1.4, y = q.y + 1.1 + a.y, z = q.z + a.z * 1.4; if (app.shops.shatter(x, y, z, 0.6, a.x * 20, 2, a.z * 20, 'hero')) hit++;
    if (!hit) { const car = app.traffic.reach(x, y - 0.4, z, sh ? 1 : 1.2); if (car) { hit++; if (sh && bad) app.traffic.punch(car, x, y, z, a.x, Math.max(0, a.y), a.z, F * 0.9); else if (sh) app.traffic.dent(car, x, y, z, F); else this._pin(car, x, y, z); app.audio?.punch(x, y, z, 1.1); } }
    if (hit) app.cam.addShake(sh ? 0.35 : 0.2);
  }
  /* somebody is hit by it. Innocent people are never hurt by the hero's; the tyrant's does not ask */
  _person(ag, fx, fy, fz, pow, thrown) {
    const app = this.app, bad = this.evil, foe = ag.kind === 'thug'; if (!bad && !foe) { if (!thrown && !ag.kind) app.crowd.stagger(ag, ag.x - fx, ag.z - fz); return false; }
    const th = foe ? app.skills.thugs(ag.x, ag.y, ag.z, 0.5)[0] : null; if (th) app.skills.lose(th); const v = (bad ? 17 : 8) * pow; if (!app.crowd.knock(ag, fx * v, (bad ? 5 : 2.8) + fy * 5, fz * v, { dead: false, by: 'hero', method: 'punch', spin: bad ? 5 : 2, lie: foe ? 32 : 9 })) return false;
    if (ag.flung && !bad) ag.flung.mild = true; app.particles.dustBurst(ag.x, ag.y + 1.2, ag.z, fx, 0.3, fz, 0.12, [0.7, 0.6, 0.4], 3); app.hits.swing?.({ kind: 'gear', what: GEAR[this.out]?.label });
    if (!foe) { app.rep.report({ type: EV.CIVILIAN_HURT, x: ag.x, y: ag.y, z: ag.z, killed: 0, hurt: 1, method: 'punch', target: ag.kind || 'civilian', cause: app.rep.cause(ag.x, ag.y, ag.z) }); app.crowd.alarm(ag.x, ag.z, 26, 2); } return true;
  }
  /* it holds a car to the road. Whoever sits in it is fine */
  _pin(c, x, y, z) { const t = [5, 9, 15][this.lv.dawnspear - 1] || 5, app = this.app; app.particles.sparks(x, y + 0.3, z, 0, 1, 0, 20, [1, 0.8, 0.4]); app.audio?.play?.('hit_metal', x, y, z, { gain: 0.9, ref: 16 }); if (this.evil) { app.traffic.damage(c, x, y, z, 45, 'hero'); app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'throw', detail: { what: 'car' } }); } else app.traffic.dent(c, x, y, z, 0.5); const o = this.pins.find(q => q.c === c); if (o) o.t = t; else this.pins.push({ c, t }); }
  /* those of his own size. They learn: the third in a row is turned aside, so nobody wins with this alone */
  _foe(x, y, z, a, reach, n, heat) {
    const app = this.app, R = app.rival; let t = R?.rayHit(x, y, z, a.x, a.y, a.z, reach);
    if (t) { const T = app.time; if (T - this.foeAt > 14) this.foeN = 0; this.foeAt = T; const P = R.pos; if (++this.foeN > 2) { app.particles.sparks(P.x, P.y + 1.3, P.z, -a.x, 0.5, -a.z, 24, [0.6, 0.85, 1]); app.audio?.play?.('hit_metal', P.x, P.y + 1, P.z, { gain: 0.8, ref: 16 }); this._tell('read', 'Halcyon has seen that before and turns it aside. Something else first, then again.', 'Turned aside'); return true; } R.hurt(n, a.x, Math.max(0.08, a.y), a.z, 40, 'gear'); app.audio?.punch(P.x, P.y + 1, P.z, 1.5); app.cam.addShake(0.5); return true; }
    C.set(x, y, z); const D = app.conductor; t = D?.rayHit(x, y, z, a.x, a.y, a.z, reach); if (t) { D.burned(heat, C.addScaledVector(a, t)); return true; } const G = app.stadium?.foe; t = G?.ray(x, y, z, a.x, a.y, a.z, reach); if (t) { G.burned(heat, C.addScaledVector(a, t)); return true; }
    if (app.siege?.on && (t = app.siege.ray(x, y, z, a.x, a.y, a.z, reach))) { app.siege.burned(heat, C.addScaledVector(a, t)); return true; } return false;
  }

  // ---- thrown
  _throw() {
    const app = this.app, p = app.player, k = this.out, l = this.l, a = p.aim, q = p.pos; app.hero.once(app.hero.first('throw_overhead', 'throw_one_hand'), 0.05, 1.8); app.audio?.whoosh(q.x, q.y + 1.5, q.z, 1.3); app.cam.addShake(0.2); app.skills.swung(true);
    const f = this.fly = { k, p: V3().set(q.x + a.x * 0.6, q.y + 1.5, q.z + a.z * 0.6), v: V3().copy(a).multiplyScalar(SPEED[k] + p.speed * 0.9), t: 0, back: 0, stuck: 0, home: false, got: new Set(), spin: 0, hot: this.hot >= 0.95, q: new THREE.Quaternion(), list: [], evil: this.evil }; this.hot = 0; this.cd = 0.3;
    if (k === 'dawnspear') { let best = 0.984; for (const ag of app.crowd.around(q.x, q.z, 90)) { if (ag.dead || ag.state === S.DOWN || ag.state === S.HELD || ag.custody || !(ag.kind === 'thug' || f.evil && ag.kind)) continue; A.set(ag.x, ag.y + 1.1, ag.z).sub(f.p); const d = A.length() || 1, c = A.dot(a) / d; if (d > 3 && c > best && app.solids.clear(f.p.x, f.p.y, f.p.z, ag.x, ag.y + 1.2, ag.z)) { best = c; f.v.copy(A).multiplyScalar((SPEED[k] + p.speed * 0.9) / d); } } }          /* a little help: somebody right beside the line gets it */
    if (k === 'bulwark') { const n = [2, 4, 6][l - 1], L = []; for (const ag of app.crowd.around(q.x, q.z, 48)) { if (ag.dead || ag.state === S.DOWN || ag.state === S.HELD || ag.custody || !(ag.kind === 'thug' || f.evil && ag.kind)) continue; const dx = ag.x - q.x, dy = ag.y - q.y, dz = ag.z - q.z, d = Math.hypot(dx, dy, dz) || 1; if ((dx * a.x + dy * a.y + dz * a.z) / d < 0.45 || !app.solids.clear(q.x, q.y + 1.5, q.z, ag.x, ag.y + 1.2, ag.z)) continue; L.push([d - 20 * (dx * a.x + dz * a.z) / d, ag]); } L.sort((u, w) => u[0] - w[0]); f.list = L.slice(0, n).map(u => u[1]); }
  }
  _fly(dt) {
    const f = this.fly; if (!f) return; const app = this.app, p = app.player, k = f.k, h = B.set(p.pos.x, p.pos.y + 1.3, p.pos.z); f.t += dt; f.spin += dt * 17;
    if (f.stuck > 0) { f.stuck -= dt; if (f.car && !f.car.gone) f.p.set(f.car.x, f.car.y + f.car.h * 0.8, f.car.z); if (f.home || f.stuck <= 0 || f.p.distanceTo(h) > 160) { f.stuck = 0; f.home = true; f.car = null; } return; }
    if (f.home) { f.back += dt; const v = (this.lv.bulwark > 2 && k === 'bulwark' ? 130 : 78) + f.back * 90 + p.speed * 1.1; A.copy(h).sub(f.p); const d = A.length(); if (d < v * dt + 1 || f.back > 4) { this._land(); return; } f.v.copy(A).multiplyScalar(v / d); f.p.addScaledVector(f.v, dt); return; }
    const to = f.list[0]; if (to) { if (to.dead || to.state === S.DOWN || to.state === S.HELD) { f.list.shift(); if (!f.list.length) f.home = true; return; } A.set(to.x, to.y + 1.2, to.z).sub(f.p); const d = A.length(); f.v.copy(A).multiplyScalar(SPEED[k] / (d || 1)); }
    const s = f.v.length(), step = s * dt; A.copy(f.v).multiplyScalar(1 / (s || 1)); const o = f.p; f.run = (f.run || 0) + step;
    let t = step + 0.4; const wall = to ? null : app.solids.raycast(o.x, o.y, o.z, A.x, A.y, A.z, t, ray, p.inside); if (wall) t = wall.t; if (this._foe(o.x, o.y, o.z, A, t, k === 'bulwark' ? 7 : f.hot ? 13 : 9, f.hot ? 1.1 : 0.7)) { if (f.hot) this._burst(f, o.x + A.x * 2, o.y, o.z + A.z * 2); f.home = true; return; }
    const ag = app.crowd.rayHit(o.x, o.y, o.z, A.x, A.y, A.z, t, r2); if (ag && !f.got.has(ag) || to && o.distanceTo(C.set(to.x, to.y + 1.2, to.z)) < step + 0.7) { const w = ag && !f.got.has(ag) ? ag : to; f.got.add(w); const hit = this._person(w, A.x, 0.15, A.z, k === 'bulwark' ? 1.3 : 1.5, true); if (hit) { app.audio?.play?.('hit_metal', w.x, w.y + 1, w.z, { gain: 0.6, ref: 14, rate: 1.2 }); app.particles.sparks(w.x, w.y + 1.2, w.z, -A.x, 0.5, -A.z, 14, [1, 0.8, 0.4]); if (f.hot) { this._burst(f, w.x, w.y + 0.5, w.z); f.home = true; return; } if (to) { f.list = f.list.filter(u => u !== w); if (!f.list.length) f.home = true; } else if (k === 'dawnspear') { f.home = true; return; } } }
    const c = app.traffic.rayHit(o.x, o.y, o.z, A.x, A.y, A.z, t, r2); if (c && !to && !f.got.has(c)) { f.got.add(c); const x = o.x + A.x * r2.t, y = o.y + A.y * r2.t, z = o.z + A.z * r2.t; if (f.hot) { this._burst(f, x, y, z); f.home = true; } if (k === 'dawnspear') { this._pin(c, x, y, z); if (!f.hot) { if (f.evil) return void f.p.addScaledVector(f.v, dt); f.car = c; f.stuck = Math.min(3, [5, 9, 15][this.lv.dawnspear - 1]); f.p.set(x, y, z); basis(f.q, X.set(1, 0, 0), Y.set(0, 0.35, 0.94), Z.set(0, -0.94, 0.35)); } } else { if (f.evil) app.traffic.punch(c, x, y, z, A.x, 0.1, A.z, 1); else app.traffic.dent(c, x, y, z, 0.8); f.home = true; } return; }
    if (f.evil) app.shops.shatter(o.x, o.y, o.z, 1.2, A.x * 20, 2, A.z * 20, 'hero');
    if (wall) { const { x, y, z } = wall; app.particles.sparks(x, y, z, wall.nx || 0, 0.5, wall.nz || 0, 22, [1, 0.8, 0.4]); app.audio?.play?.('hit_metal', x, y, z, { gain: 0.9, ref: 20 }); if (f.hot) { this._burst(f, x, y, z); f.home = true; return; } if (f.evil && wall.box?.ref?.type === 'building') { app.destruction.wallHit(wall.box, x, y, z, wall.nx, 0, wall.nz, { radius: 1.2, depth: 0.5, shatter: 4, vel: { x: A.x * 20, y: 2, z: A.z * 20 } }); app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'throw', detail: { what: 'building' } }); } if (k === 'dawnspear') { f.stuck = 0.7; f.p.set(x - A.x * 1.35, y - A.y * 1.35, z - A.z * 1.35); this._along(f.q, A); } else f.home = true; return; }
    f.p.addScaledVector(f.v, dt); if (f.run > FAR[k]) f.home = true;
  }
  _land() { const f = this.fly, p = this.app.player.pos; this.fly = null; this.cd = 0.25; if (!f) return; this.app.audio?.play?.('hit_metal', p.x, p.y + 1.2, p.z, { gain: 0.5, rate: 1.25, ref: 9 }); this.app.cam.addShake(0.08); }
  /* full of heat: for the hero a piece of daylight, for the tyrant a bomb */
  _burst(f, x, y, z) {
    const app = this.app, r = [7, 10, 14][this.lv.dawnspear - 1] || 7; f.hot = false; app.fx.ring(x, y, z, r * 1.2); app.audio?.boom?.(x, y, z); app.cam.addShake(0.5); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, u = Math.random(); app.particles.spawn(PART.SPARK, x, y + 0.5, z, { vx: Math.cos(a) * r * (0.6 + u), vy: 3 + u * 9, vz: Math.sin(a) * r * (0.6 + u), size: 0.14, life: 0.7 + u * 0.6, color: [2.4, 1.6, 0.6], gravity: 5 }); }
    if (f.evil) { app.powers.shockwave(x, app.solids.groundAt(x, z), z, r / 15); return; }
    let n = 0; for (const th of app.skills.thugs(x, y, z, r)) { app.skills.lose(th); const a = th.ag, d = Math.hypot(a.x - x, a.z - z) || 1; if (app.crowd.knock(a, (a.x - x) / d * 3, 2, (a.z - z) / d * 3, { dead: false, spin: 1, lie: 34 })) { if (a.flung) a.flung.mild = true; n++; } } if (n) app.hud?.toast('Daylight', `${n} ${n === 1 ? 'criminal has' : 'criminals have'} had enough.`);
  }

  // ---- how he holds it: called by the hero after everything else has moved his arms
  _aim(H, a, b, f, r, u, w) { const n = H.bones; if (!n[a] || !n[b]) return; const yaw = H.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); H._aimBone(n[a], n[b], C.set(fx * f + rx * r, u, fz * f + rz * r).normalize(), w); }
  _fingers(H, s, w) { const F = this.fing || (this.fing = {}); if (!F[s]) { F[s] = []; for (const t of H.clips['punch_' + s]?.tracks || []) { const m = /^((?:thumb|index|middle|ring|pinky)\d_([lr]))\.quaternion$/.exec(t.name), b = m && m[2] === s && H.bones[m[1]]; if (b) { const i = Math.floor(t.times.length * 0.4) * 4; F[s].push([b, new THREE.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3])]); } } } for (const [b, q] of F[s]) b.quaternion.slerp(q, w); }
  pose(H, dt) {
    const p = this.app.player, s = this.sw; if (s && (s.t += dt) > 0.3) this.sw = null; this.rk += ((this.ride ? 1 : 0) - this.rk) * (1 - Math.exp(-dt * 7)); if (this.rk < 0.01 && !this.ride) this.rk = 0;
    if (this.rk > 0) { const w = this.rk; H.pivot.rotation.x *= 1 - w; H.pivot.rotation.z = H.pivot.rotation.z * (1 - w) + p.roll * 0.4 * w; H.root.rotation.y += 1.05 * w; H.root.position.y += 0.02; H.root.updateMatrixWorld(true); const t = this.app.time, b = Math.sin(t * 2.1) * 0.03; this._aim(H, 'thigh_l', 'calf_l', 0.5, -0.5, -1, w); this._aim(H, 'calf_l', 'foot_l', -0.45, -0.12, -1, w); this._aim(H, 'foot_l', 'toe_l', 1, -0.3, -0.15, w); this._aim(H, 'thigh_r', 'calf_r', 0.5, 0.5, -1, w); this._aim(H, 'calf_r', 'foot_r', -0.45, 0.12, -1, w); this._aim(H, 'foot_r', 'toe_r', 1, 0.3, -0.15, w); this._aim(H, 'upperarm_l', 'forearm_l', 0.25, -1, -0.5 + b, w * 0.9); this._aim(H, 'forearm_l', 'hand_l', 0.45, -1, 0 + b, w * 0.9); this._aim(H, 'upperarm_r', 'forearm_r', 0.1, 1, -0.7 - b, w * 0.9); this._aim(H, 'forearm_r', 'hand_r', 0.5, 0.9, -0.1 - b, w * 0.9); H.root.updateMatrixWorld(true); return; }
    if (!this.out || this.fly && this.fly.t > 0.25) return; const sh = this.out === 'bulwark', side = sh ? 'l' : 'r', k = sh ? -1 : 1; this._fingers(H, side, 0.95); if (this.app.guard.k > 0.02 && sh || H.app.phone?.isOpen) return;
    H.root.updateMatrixWorld(true);
    if (s) { const t = s.t, w = t < 0.05 ? t / 0.05 : t < 0.16 ? 1 : Math.max(0, 1 - (t - 0.16) / 0.12); H._aimBone(H.bones['upperarm_' + s.side], H.bones['forearm_' + s.side], s.dir, w); H._aimBone(H.bones['forearm_' + s.side], H.bones['hand_' + s.side], s.dir, w); }
    else if (this.wind > 0.25) { const w = cl((this.wind - 0.25) / 0.5); if (sh) { this._aim(H, 'upperarm_l', 'forearm_l', 0.55, 0.65, -0.35, w); this._aim(H, 'forearm_l', 'hand_l', 0.55, 0.85, 0.1, w); } else { this._aim(H, 'upperarm_r', 'forearm_r', -0.55, 0.85, 0.35, w); this._aim(H, 'forearm_r', 'hand_r', 0.35, 0.15, 1, w); this._aim(H, 'upperarm_l', 'forearm_l', 1, -0.45, 0.1, w * 0.8); this._aim(H, 'forearm_l', 'hand_l', 1, -0.2, 0.2, w * 0.8); } }
    else if (p.speed < 22 && !H.oneShot && p.mode !== 'swim') { if (sh) { this._aim(H, 'upperarm_l', 'forearm_l', 0.12, -0.42, -1, 0.85); this._aim(H, 'forearm_l', 'hand_l', 0.75, -0.18, -0.55, 0.85); } else { this._aim(H, 'upperarm_r', 'forearm_r', 0.1, 0.45, -1, 0.85); this._aim(H, 'forearm_r', 'hand_r', 0.8, 0.3, -0.1, 0.85); } } void k;
  }
  _along(q, d) { Z.copy(d).normalize(); X.crossVectors(Math.abs(Z.y) > 0.98 ? EAST : UP, Z).normalize(); Y.crossVectors(Z, X); return basis(q, X, Y, Z); }

  // ---- once per picture: where the thing itself is
  _make(k) { const m = this.m[k] = MAKE[k](); m.visible = false; m.name = 'gear ' + k; this.app.gfx.scene.add(m); if (k === 'dawnspear') { const g = new THREE.CylinderGeometry(0.05, 0.004, 1, 10, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2); this.tail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.tail.visible = false; this.app.gfx.scene.add(this.tail); } else { const g = new THREE.CylinderGeometry(1, 1, 1.7, 48, 10, true, -1.15, 2.3), U = g.attributes.uv, D = new Float32Array(U.count * 3); for (let i = 0; i < U.count; i++) { const u = Math.abs(U.getX(i) * 2 - 1), h = Math.abs(U.getY(i) * 2 - 1), b = (1 - u * u) * (0.35 + 1.1 * h ** 6) * (h > 0.99 ? 0.4 : 1); D[i * 3] = b; D[i * 3 + 1] = b * 0.66; D[i * 3 + 2] = b * 0.26; } g.setAttribute('color', new THREE.BufferAttribute(D, 3)); this.wing = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.wing.visible = false; this.app.gfx.scene.add(this.wing); } return m; }
  frame(dt) {
    const app = this.app, p = app.player, H = app.hero, k = this.fly?.k || this.out; for (const n in this.m) this.m[n].visible = n === k; if (this.tail) this.tail.visible = false; if (this.wing) this.wing.visible = false; this._hud();
    if (!k) { this.k = 0; return; } const m = this.m[k] || this._make(k), sh = k === 'bulwark', f = this.fly, n = H.bones, yaw = H.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); this.k = Math.min(1, this.k + dt * 7); m.scale.setScalar(sh ? 0.3 + 0.7 * this.k : 0.2 + 0.8 * this.k); if (H.root.visible === false && !f) { m.visible = false; return; }
    const hot = f ? f.hot ? 1 : 0 : this.hot, lv = this.lv[k]; m.glow.emissiveIntensity = sh ? (lv - 1) * 0.22 * (0.7 + 0.6 * app.env.nightU.value) + 0.9 * app.guard.jolt * (this.cover ? 1 : 0) : 0.12 * (lv - 1) + hot * 3.2;
    if (f) {
      const e = f.stuck > 0 ? 0 : 1; m.position.copy(f.p).addScaledVector(f.v, e * dt * 0.5);
      if (sh) { X.set(Math.cos(f.spin), 0, Math.sin(f.spin)); Y.set(Math.sin(f.spin), 0, -Math.cos(f.spin)); basis(m.quaternion, X, Y, Z.crossVectors(X, Y)); m.quaternion.premultiply(Q2.setFromAxisAngle(A.copy(f.v).setY(0).normalize(), 0.35)); }
      else if (f.stuck > 0) m.quaternion.copy(f.q); else { this._along(m.quaternion, f.home ? A.copy(f.v).negate() : f.v); this.tail.visible = true; this.tail.position.copy(m.position); this._along(this.tail.quaternion, f.v); this.tail.scale.set(1.4, 1.4, 1.2 + Math.min(9, f.t * 40)); this.tail.material.opacity = f.hot ? 0.9 : 0.4; } return;
    }
    const s = this.sw, side = sh ? 'l' : 'r', hand = n['hand_' + side].getWorldPosition(A), el = n['forearm_' + side].getWorldPosition(B);
    if (this.rk > 0.02) { /* under his feet, pointing where he goes */ const a = p.speed > 3 ? C.copy(p.vel).normalize() : C.copy(p.aim); X.copy(a); const y = Math.min(n.foot_l.getWorldPosition(Y).y, n.foot_r.getWorldPosition(Z).y), cx = (Y.x + Z.x) / 2, cz = (Y.z + Z.z) / 2; this._along(Q, X); m.position.lerpVectors(hand, C.set(cx, y - 0.1, cz).addScaledVector(X, -0.1), this.rk); m.quaternion.slerp(Q, this.rk > 0.6 ? 1 : 0.4); if (p.speed > 20) { this.tail.visible = true; this.tail.position.copy(m.position); m.quaternion.normalize(); this.tail.quaternion.copy(m.quaternion); this.tail.scale.set(2, 2, Math.min(12, p.speed / 14)); this.tail.material.opacity = 0.45; } return; }
    if (sh) {
      /* strapped to the forearm, its face away from his body; raised, it stands before him */
      Y.copy(el).sub(hand).normalize(); Z.set(-rx + fx * 0.55, 0, -rz + fz * 0.55); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); if (this.wind > 0.3) Z.set(fx, 0, fz).addScaledVector(Y, -(fx * Y.x + fz * Y.z)).normalize(); X.crossVectors(Y, Z); if (Y.y < 0.6) { /* arm forward: the shield still stands more or less upright */ Y.lerp(UP, 0.72).normalize(); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); } basis(m.quaternion, X, Y, Z); m.position.lerpVectors(hand, el, 0.4).addScaledVector(Z, 0.09).addScaledVector(Y, -0.05);
      const g = Math.max(app.guard.k, s ? Math.max(0, 1 - Math.abs(s.t - 0.1) / 0.16) : 0); if (g > 0.01) { const w = g * g * (3 - 2 * g), a = s ? s.dir : null, dx = a ? a.x : fx, dz = a ? a.z : fz, l = Math.hypot(dx, dz) || 1, out = 0.56 + (s ? 0.35 * g : 0) - app.guard.jolt * 0.14; Z.set(dx / l, 0.04, dz / l).normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); basis(Q, X, Y, Z); m.quaternion.slerp(Q, w); m.position.lerp(C.set(p.view.x + dx / l * out, p.view.y + 0.98, p.view.z + dz / l * out), w); }
      if (this.cover && lv > 1 && this.wing) { const w = this.wing, R = this.area * 0.42; w.visible = true; w.position.set(p.view.x + fx * (0.6 - R), p.view.y + 1, p.view.z + fz * (0.6 - R)); w.rotation.y = yaw + Math.PI; w.scale.set(R, 1 + 0.12 * lv, R); w.material.opacity = app.guard.k * (0.3 + 0.4 * app.guard.jolt + 0.02 * Math.sin(app.time * 5)); }
    } else {
      /* in the hand: upright when he stands, along his way when he flies, along his aim when he is about to throw */
      const d = cl((p.speed - 14) / 14); Z.set(fx * 0.14 + rx * 0.05, 1, fz * 0.14 + rz * 0.05).normalize(); if (p.mode === 'air' && d > 0) Z.lerp(C.copy(p.vel).normalize(), d).normalize(); let slide = 0; if (this.wind > 0.25 || s) { const w = s ? 1 : cl((this.wind - 0.25) / 0.4); Z.lerp(s ? s.dir : p.aim, w).normalize(); slide = s ? 0.45 * Math.max(0, 1 - Math.abs(s.t - 0.1) / 0.12) : -0.1 * w; } else if (app.guard.k > 0.02) { Z.lerp(C.set(-rx, 0.15, -rz), app.guard.k).normalize(); }
      this._along(m.quaternion, Z); m.position.copy(hand).addScaledVector(C.copy(hand).sub(el).normalize(), 0.075).addScaledVector(Z, slide);
      if (p.mode === 'ground' && !this.wind && !s) { const low = m.position.y - 1.2 * Z.y - p.view.y; if (low < 0.02) m.position.y += 0.02 - low; }          /* the butt does not go into the ground */
    }
  }
  _hud() {
    const app = this.app; if (!this.el) { if (!this.owned.length) return; this.el = document.createElement('div'); this.el.className = 'hud-gear'; app.hud.root.append(this.el); this.we = document.createElement('div'); this.we.className = 'hud-wheel'; app.hud.root.append(this.we); }
    const W = this.wheel, O = this.owned, key = app.menu?.screen || !this.sel ? '' : [this.sel, this.out, !!this.fly, this.ride, this.hot > 0.95, app.input.label('gear'), app.player.mode].join(); if (key !== this._k) { this._k = key; const G = GEAR[this.sel], L = q => app.input.label(q), o = this.out; this.el.style.display = key ? '' : 'none'; if (key) this.el.innerHTML = `<b class="${o ? 'on' : ''}">${G.icon}</b><span><kbd>${L('gear')}</kbd> ${this.fly ? 'Call it back' : o ? G.label : 'Take out: ' + G.label}${o && !this.fly ? `<small>${this.ride ? 'Riding' : this.hot > 0.95 ? 'Charged. Let go to throw' : `Hold ${L('punch')}: throw${o === 'dawnspear' ? app.player.mode === 'air' ? ` · hold ${L('block')}: ride` : ` · then ${L('heat')}: charge` : ` · hold ${L('block')}: cover`}`}</small>` : ''}</span>`; }
    const w = W ? O.join() + W.i : ''; if (w !== this._w) { this._w = w; this.we.style.display = W ? 'block' : 'none'; if (W) this.we.innerHTML = O.map((k, i) => { const a = i / O.length * 6.2832; return `<i class="${i === W.i ? 'on' : ''}" style="left:${50 + 34 * Math.sin(a)}%;top:${50 - 34 * Math.cos(a)}%"><b>${GEAR[k].icon}</b></i>`; }).join('') + `<span>${GEAR[O[W.i]].label}<small>level ${this.lv[O[W.i]]}</small></span>`; }
  }
}
