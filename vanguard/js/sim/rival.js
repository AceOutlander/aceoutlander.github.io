// HALCYON: what the government grew when nothing else worked. He comes at response level 6, flies as Vanguard flies and
// hits as hard. He circles, charges, dives and burns; everything he does has a tell. Punches, heat vision, ramming,
// thrown cars and shockwaves hurt him. Beaten, he kneels: arrest him, end him, or leave him.
import * as THREE from 'three/webgpu';
import { Hero } from './hero.js';
import { Fx } from '../gfx/fx.js';
import { EV } from '../core/events.js';
import { placeName } from '../world/names.js';

const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = (a, b, k, dt) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * (1 - Math.exp(-k * dt)); };
const SAY = {
  arrive: ['They told me about you. They kept the lights off while they did it.', 'Project number one. You were number zero. Come down.', 'I was made for one evening. This is it.'],
  hit: ['Is that what they were all afraid of?', 'You have never been hit before. I can tell.', 'Get up. I was promised more.'],
  half: ['Good. Good. I was starting to think they had lied to me.', 'It hurts. Nobody told me it would hurt.'],
  last: ['They will only build another one.', 'I can hear every camera in this city. They all want you to lose.'],
  won: ['Stay down. They only asked for this once.', 'That is what they wanted to see. Remember it.'],
  beaten: ['Finish it, then. That is what you do.', 'I have been alive for eleven months. Is it always like this?'],
  arrested: ['...Thank you. Nobody has said stop before.'], left: ['You just walk away? You really are what they said.'],
};

class Body extends Hero {
  _grip() {} _hold() {}
  _face(dt) { const r = this.r, k = Math.min(1, dt * 6); this.ang = (this.ang || 0) + ((r.state === 'beaten' || r.state === 'gone' ? 0 : 0.75) - (this.ang || 0)) * k; this.setMorph('angry', this.ang); for (const m of this.eyeMats) m.emissiveIntensity = r.glow * r.glow * 30; for (const m of this.stripes) m.emissiveIntensity = (r.state === 'beaten' ? 0.4 : 3 + r.glow * 12) * (r.state === 'tumble' ? 0.3 + Math.random() : 1); }
  update(dt) {
    const r = this.r, sp = r.vel.length(); this.root.position.copy(r.view); this.root.rotation.set(0, r.yaw, 0); this.pivot.rotation.set(r.pitch, r.spin, r.roll, 'YXZ'); this.root.scale.setScalar(1.04);
    if (!this.oneShot) { if (r.state === 'beaten') this.play(this.first('kneel'), 0.4); else if (r.state === 'tumble') this.play('stagger_back', 0.1); else if (r.state === 'pose') this.play('hover_arms_crossed', 0.4); else if (r.state === 'gloat') this.play('idle_angry', 0.3); else if (sp > 120) this.play('fly_fast', 0.2); else if (sp > 24) this.play('fly_cruise', 0.25); else this.play('hover_idle', 0.3); }
    this._face(dt); this.mixer.update(dt); this.root.updateMatrixWorld(true);
  }
}

export class Rival {
  constructor(app) { this.app = app; this.pos = V(); this.prev = V(); this.view = V(); this.vel = V(); this.aim = V(); this.state = 'none'; this.hp = 0; this.strain = 100; this.glow = 0; this.yaw = this.pitch = this.roll = this.spin = 0; this.t = 0; this.eyeL = V(); this.eyeR = V(); this.mid = V(); this.end = V(); this.beam = false; this._r = {}; this.met = 0; this.outT = 0; this.sinceHit = 9; this.log = []; }
  get on() { return this.state !== 'none'; }
  get fighting() { return this.on && !['beaten', 'gone', 'gloat'].includes(this.state); }

  async load() {
    const b = this.body = new Body(this.app); b.r = this; await b.load({ model: 'hero/rival.glb', anims: [] }); b.clips = this.app.hero.clips; b.stripes = []; for (const m of b.meshes) { if (m.material.name === 'glow' && !b.stripes.includes(m.material)) b.stripes.push(m.material); } for (const m of b.eyeMats) m.emissive.setRGB(0.12, 0.5, 1); b.root.visible = false;
    this.fx = new Fx(this.app.env, { cold: true });
    const d = document.createElement('div'); d.className = 'hud-duel'; d.innerHTML = '<div><b>VANGUARD</b><i><u></u></i></div><span>VS</span><div class="cold"><b>HALCYON</b><i><u></u></i></div>'; this.app.hud.root.append(d); this.el = d; this.bars = d.querySelectorAll('u'); return this;
  }

  say(k) { this.app.hud.toast('HALCYON', pick(SAY[k]), 'cold'); }
  report(phase, more = {}) { const p = this.pos; this.app.rep.report({ type: EV.RIVAL, x: p.x, y: p.y, z: p.z, public: true, outcome: phase, radius: 160, ...more, detail: { phase, place: placeName(p.x, p.z) } }); }

  start() {
    const p = this.app.player.pos, a = Math.random() * 6.28; this.pos.set(p.x + Math.sin(a) * 900, p.y + 320, p.z + Math.cos(a) * 900); this.prev.copy(this.pos); this.view.copy(this.pos); this.vel.set(0, 0, 0);
    this.state = 'arrive'; this.t = 0; this.hp = 100; this.strain = 100; this.inside = null; this.phase = 0; this.met++; this.lastSay = 0; this.body.root.visible = true; this.app.audio?.play('jet_flyby', this.pos.x, this.pos.y, this.pos.z, { gain: 1.2, ref: 90, wet: 0.4 }); this.report('arrives');
  }
  stop() { this.state = 'none'; this.body.root.visible = false; this.beam = false; this.fx.setBeam(null); this.fx.setEyes(this.eyeL, this.eyeR, 0); }
  callOff() { if (this.on && this.state !== 'gone') { this.beam = false; this.fx.setBeam(null); this.go('gone'); } }
  go(s) { this.state = s; this.t = 0; this.hitDone = false; }

  // ---------------------------------------------------------------- being hurt

  hurt(n, dx, dy, dz, v, how) {
    if (!this.fighting || this.state === 'arrive') return; this.hp = Math.max(0, this.hp - n); this.log.push([+this.app.time.toFixed(1), how, +n.toFixed(1)]); if (this.log.length > 80) this.log.shift();
    if (v) { this.beam = false; this.vel.set(dx * v, dy * v + 4, dz * v); this.go('tumble'); this.body.oneShot = null; this.app.audio?.play('energy_hit', this.pos.x, this.pos.y, this.pos.z, { gain: 0.9, ref: 20, wet: 0.3 }); this.app.particles.sparks(this.pos.x, this.pos.y + 1.2, this.pos.z, dx, 0.4, dz, 26, [0.5, 0.8, 1]); }
    const ph = this.hp <= 30 ? 2 : this.hp <= 60 ? 1 : 0; if (ph > this.phase) { this.phase = ph; this.say(ph === 1 ? 'half' : 'last'); }
    if (this.hp <= 0) { this.beam = false; this.downed = true; if (this.state !== 'tumble') this.go('tumble'); }
  }
  // his fist: called by the powers with where it is and which way it goes
  punched(x, y, z, fx, fy, fz) {
    if (!this.on) return false; const p = this.pos, dx = p.x - x, dy = p.y + 1.1 - y, dz = p.z - z, d = Math.hypot(dx, dy, dz); if (d > 2.3 || (d > 0.8 && (dx * fx + dy * fy + dz * fz) / d < 0.5) || !this.app.solids.clear(x, y, z, p.x, p.y + 1.1, p.z)) return false; const app = this.app;
    app.audio?.punch(p.x, p.y + 1, p.z, 1.6); app.cam.addShake(0.6); if (this.state === 'beaten') { this.finish('punch', fx, fy, fz); return true; }
    const s = app.player.speed; this.hurt(8 + Math.min(9, s * 0.08), fx, Math.max(fy, 0.08), fz, 52 + Math.min(50, s * 0.4), 'punch'); return true;
  }
  rayHit(ox, oy, oz, dx, dy, dz, max) { if (!this.on || this.state === 'gone') return 0; const p = this.pos, ex = p.x - ox, ey = p.y + 1 - oy, ez = p.z - oz, t = ex * dx + ey * dy + ez * dz; if (t < 0 || t > max) return 0; return Math.hypot(ex - dx * t, (ey - dy * t) * 0.6, ez - dz * t) < 0.75 + t * 0.012 ? Math.max(0.4, t - 0.3) : 0; }
  // heat vision on him
  burned(dt, h) {
    this.burn = 0.15; if (this.clash) return; const app = this.app; if ((this._bt = (this._bt || 0) + dt) > 0.05) { this._bt = 0; app.particles.sparks(h.x, h.y, h.z, 0, 0.5, 0, 4, [1, 0.6, 0.3]); }
    if (this.state === 'beaten') { if ((this.cook = (this.cook || 0) + dt) > 0.9) this.finish('laser', app.player.aim.x, 0.2, app.player.aim.z); return; }
    this.hurt((this.state === 'tumble' ? 2.5 : 4) * dt, 0, 0, 0, 0, 'heat'); this.vel.addScaledVector(app.player.aim, 26 * dt);
  }
  shocked(x, y, z, R) { const p = this.pos, d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d < R && this.fighting) this.hurt(9 * (1 - d / R) + 3, (p.x - x) / (d || 1), 0.5, (p.z - z) / (d || 1), 40, 'shockwave'); }

  // ---------------------------------------------------------------- hurting him

  strike(n, dx, dy, dz, v) {
    if (this.outT > 0) return; const app = this.app, p = app.player; this.strain = Math.max(0, this.strain - n * (0.4 + 0.6 * app.progress.k.tough)); this.sinceHit = 0; app.hero.flinch?.(0.6); app.cam.addShake(0.9); app.audio?.play('energy_hit', p.pos.x, p.pos.y + 1, p.pos.z, { gain: 1, ref: 20, wet: 0.3 });
    if (app.powers.held?.kind === 'person') app.powers._putDown?.(); if (v) { app.forces._shove(dx, dy, dz, v, 0.7); if (p.mode === 'air' && !app.hero.oneShot) app.hero.once('stagger_back', 0.05, 1); }
    if (this.app.time - this.lastSay > 14 && Math.random() < 0.6) { this.lastSay = app.time; this.say('hit'); }
    if (this.strain <= 0) { this.outT = 4.2; this.go('gloat'); this.beam = false; this.say('won'); app.hero.oneShot = null; p.mode = 'air'; p.stagger = 4.2; this.report('wins'); }
  }

  finish(how, x, y, z) { this.app.particles.blood(this.pos.x, this.pos.y + 1.2, this.pos.z); this.app.audio?.boom?.(this.pos.x, this.pos.y, this.pos.z); this.app.fx.ring(this.pos.x, this.pos.y, this.pos.z, 12); this.report('killed', { killed: 1, method: how }); this.body.oneShot = null; this.go('gone'); this.dead = true; this.vel.set(x * 90, y * 90 + 30, z * 90); this.app.escalation.threat = 60; }

  // ---------------------------------------------------------------- every step

  step(dt, input) {
    const app = this.app, p = app.player, E = app.escalation; this.prev.copy(this.pos);
    if (!this.on) { if (E.level >= 6 && !this.dead && (this.rest || 0) <= 0) { this.start(); this.rest = 60; } else if (this.rest > 0 && E.level < 6) this.rest -= dt; return; }
    this.t += dt; const P = this.pos, H = p.pos, dx = H.x - P.x, dy = H.y - P.y, dz = H.z - P.z, d = Math.hypot(dx, dy, dz) || 0.01, S = this.state, fast = 1 + this.phase * 0.22;
    this.sinceHit += dt; if (this.sinceHit > 3.5 && this.outT <= 0) this.strain = Math.min(100, this.strain + dt * 7); this.burn = Math.max(0, (this.burn || 0) - dt);
    let want = 0, wx = 0, wy = 0, wz = 0, k = 2.4, glow = 0.12; this.beam = false; const face = Math.atan2(-dx, -dz);
    if (this.outT > 0) { this.outT -= dt; p.vel.x *= 1 - dt; p.vel.z *= 1 - dt; if (p.mode === 'air') p.vel.y = Math.max(-60, p.vel.y - 40 * dt); p.stagger = Math.max(p.stagger, 0.2); if (this.outT <= 0) this.strain = 55; }

    if (S === 'arrive') { if (d > 26) { const h = Math.hypot(dx, dz), up = dy + 4 + Math.min(240, h * 0.7), l = Math.hypot(dx, up, dz) || 1; want = Math.min(330, d * 1.6 + 20); wx = dx / l; wy = up / l; wz = dz / l; k = 5; } else { this.go('pose'); this.vel.multiplyScalar(0.1); app.fx.ring(P.x, P.y, P.z, 22); app.audio?.boom?.(P.x, P.y, P.z); app.cam.addShake(0.8); this.say('arrive'); app.crowd.alarm(P.x, P.z, 90, 2); } if (this.t > 12) { this.pos.set(H.x + 20, H.y + 8, H.z); this.vel.set(0, 0, 0); } }
    else if (S === 'pose') { k = 4; if (this.t > 3.4 || this.hp < 100) this._next(); }
    else if (S === 'circle') {
      // round him, a little above, never through a wall
      this.side = this.side || 1; const r = 24 + Math.sin(this.t * 0.9) * 6, a = Math.atan2(P.x - H.x, P.z - H.z) + this.side * 0.5, y = Math.max(H.y + 3 + Math.sin(this.t * 1.7) * 3, app.solids.groundAt(P.x, P.z) + 2.5); A.set(H.x + Math.sin(a) * r - P.x, y - P.y, H.z + Math.cos(a) * r - P.z); const l = A.length() || 1, w = app.solids.raycast(P.x, P.y + 1, P.z, A.x / l, A.y / l, A.z / l, Math.min(l, 16), this._r); if (w) { A.y += 26; if (this.t > 0.6 && Math.random() < dt) this.side = -this.side; }
      A.normalize(); want = cl(l * 2.2, 0, 62 * fast) + p.speed * 0.8; wx = A.x; wy = A.y; wz = A.z; k = 3; if (this.t > this.wait) this._next(true);
    } else if (S === 'charge') {
      const wind = 0.62 / fast; if (this.t < wind) { glow = 0.4 + this.t; want = 14; wx = -dx / d; wy = 0.2 - dy / d; wz = -dz / d; k = 6; this.aim.set(dx + p.vel.x * d / 170, dy + 0.4 + p.vel.y * d / 170, dz + p.vel.z * d / 170).normalize(); if (!this.cue) { this.cue = true; app.audio?.whoosh(P.x, P.y, P.z, 1.2); } }
      else { this.cue = false; glow = 0.6; want = 175 * fast; const q = cl(dt * (p.speed > 40 ? 0.7 : 1.5)); this.aim.x += (dx / d - this.aim.x) * q; this.aim.y += (dy / d - this.aim.y) * q; this.aim.z += (dz / d - this.aim.z) * q; this.aim.normalize(); wx = this.aim.x; wy = this.aim.y; wz = this.aim.z; k = 14; const near = this._sweep(H, dt);
        if (!this.hitDone && near < 2.3) { this.hitDone = true; this.body.once('punch_r', 0.04, 1.3); const v = p.speed > 90 ? 1 : 0; if (v && p.fwd.dot(this.aim) < -0.6) { this.hurt(14, -this.aim.x, 0.2, -this.aim.z, 60, 'head-on'); this.strike(9, this.aim.x, 0.2, this.aim.z, 30); app.fx.ring(P.x, P.y, P.z, 30); app.audio?.boom?.(P.x, P.y, P.z); return; } this.strike(11 + this.phase * 2, this.aim.x, 0.22, this.aim.z, 62); app.fx.ring(H.x, H.y + 1, H.z, 14); this.vel.multiplyScalar(0.25); if (this.state !== 'gloat') this.go('recover'); return; }
        if (this.t > wind + 1.3 || (dx * this.aim.x + dy * this.aim.y + dz * this.aim.z < -12)) this.go('recover'); }
    } else if (S === 'beam') {
      const wind = 0.8 / fast, len = 1.9 + this.phase * 0.5; glow = this.t < wind ? 0.3 + this.t / wind * 0.7 : 1; k = 3; A.set(H.x, H.y + 1.05, H.z).sub(this.mid).normalize(); if (this.t < wind) { this.aim.copy(A); } else { const q = 1 - Math.exp(-dt * (2.6 + this.phase * 0.6)); this.aim.lerp(A, q).normalize(); this._beam(dt, d); } if (this.t > wind + len) this.go('circle'), this.wait = 0.8 + Math.random();
    } else if (S === 'dive') {
      const g = app.solids.groundAt(H.x, H.z); if (this.t < 0.7) { want = 60; wx = dx / d * 0.5; wy = 1; wz = dz / d * 0.5; glow = 0.5; this.aim.set(H.x, g, H.z); } else { A.copy(this.aim).sub(P); const l = A.length(); want = 210; wx = A.x / l; wy = A.y / l; wz = A.z / l; k = 12; if (l < 4 || this.t > 2.6 || P.y < g + 0.6) { app.fx.ring(P.x, g, P.z, 18); app.debris.blast?.(P.x, g, P.z, 14, 9); app.destruction.groundHit(P.x, g, P.z, 1.3); app.traffic.shock(P.x, g, P.z, 14, 1); app.props.blast(P.x, g, P.z, 14, 0.8, {}); app.audio?.boom?.(P.x, P.y, P.z); app.cam.addShake(cl(1.2 - d / 60)); const h = Math.hypot(H.x - P.x, H.z - P.z); if (h < 13 && H.y - g < 5) this.strike(16 * (1 - h / 16), (H.x - P.x) / (h || 1), 0.7, (H.z - P.z) / (h || 1), 40); this.vel.set(0, 6, 0); if (this.state !== 'gloat') this.go('recover'); } }
    } else if (S === 'recover') { k = 2; if (this.t > (0.95 - this.phase * 0.18)) { this.go('circle'); this.wait = (1.5 + Math.random() * 1.6) / fast; this.side = Math.random() < 0.5 ? 1 : -1; } }
    else if (S === 'tumble') { k = 0; this.vel.multiplyScalar(1 - dt * 0.9); if (this.downed) { this.vel.x *= 1 - dt * 2.4; this.vel.z *= 1 - dt * 2.4; } this.vel.y -= (this.downed ? 60 : 9) * dt; this.spin += dt * 9 * (1 - cl(this.t / 1.6)); this.roll += dt * 7 * (1 - cl(this.t / 1.6)); if (!this.downed && this.t > 1.15 - this.phase * 0.2) { this.spin = this.roll = 0; this.go('circle'); this.wait = 0.7 + Math.random(); } if (this.downed && (this.t > 6 || P.y <= app.solids.groundAt(P.x, P.z) + 0.15)) this._beaten(); }
    else if (S === 'gloat') { A.set(H.x - dx / d * 9, Math.max(H.y + 4, app.solids.groundAt(P.x, P.z) + 3), H.z - dz / d * 9).sub(P); const l = A.length() || 1; want = Math.min(60, l * 2); wx = A.x / l; wy = A.y / l; wz = A.z / l; if (this.t > 5.5) { E.threat = Math.min(E.threat, 110); this.go('gone'); } }
    else if (S === 'beaten') { this.vel.set(0, 0, 0); if (input.pressed('arrest') && d < 6) { this.say('arrested'); this.report('arrested', { saved: 0 }); this.dead = true; E.threat = 0; this.body.once('hands_up', 0.3, 1); this.go('gone'); this.fly = 3; } else if ((d > 320 && this.t > 12) || this.t > 50) { if (!this.left) { this.left = true; this.say('left'); this.report('spared'); } E.threat = Math.min(E.threat, 40); this.go('gone'); } }
    else if (S === 'gone') { if (this.dead && this.vel.length() > 3 && !this.fly) { this.vel.y -= 24 * dt; this.vel.multiplyScalar(1 - dt * 0.25); this.spin += dt * 6; if (this.t > 5 || P.y < app.solids.groundAt(P.x, P.z)) { app.destruction.groundHit(P.x, P.y, P.z, 1.4); this.stop(); return; } } else { this.fly = Math.max(0, (this.fly || 0) - dt); if (!this.fly) { want = 40 + this.t * 60; wy = 0.9; wx = 0.4; k = 2; } if (this.t > 9) { this.stop(); return; } } }

    if (want || k > 1.9 && S !== 'tumble') { this.vel.x = damp(this.vel.x, wx * want, k, dt); this.vel.y = damp(this.vel.y, wy * want, k, dt); this.vel.z = damp(this.vel.z, wz * want, k, dt); }
    this._move(dt); this.glow = damp(this.glow, glow, 9, dt); const sp = this.vel.length();
    if (S !== 'tumble') { const run = sp > 26 && S !== 'recover'; this.yaw = turn(this.yaw, run && S !== 'circle' ? Math.atan2(-this.vel.x, -this.vel.z) : face, 9, dt); const lean = cl(sp / 60) * (S === 'circle' ? 0.35 : 1); this.pitch = damp(this.pitch, S === 'beaten' ? 0 : lean * (-1.45 + Math.atan2(this.vel.y, Math.hypot(this.vel.x, this.vel.z) || 0.01)), 7, dt); this.roll = damp(this.roll, S === 'circle' ? this.side * -0.3 : 0, 5, dt); this.spin = damp(this.spin, 0, 8, dt); } else this.pitch = damp(this.pitch, -0.9, 3, dt);
    // he comes through: ramming him, or a car thrown at him
    if (this.fighting && S !== 'arrive' && S !== 'tumble') {
      if (p.speed > 60 && d < 2.6 && S !== 'charge') { const s = p.speed; app.audio?.boom?.(P.x, P.y, P.z); app.fx.ring(P.x, P.y, P.z, 16); this.hurt(cl(s * 0.11, 8, 24), p.fwd.x, Math.max(0.05, p.fwd.y), p.fwd.z, cl(s * 0.55, 40, 140), 'ram'); p.vel.multiplyScalar(0.45); app.cam.addShake(0.8); }
      for (const c of app.traffic.near) if (c.mode === 3 && c.body && c.by === 'hero' && Math.hypot(c.x - P.x, c.y - P.y - 1, c.z - P.z) < 3.2) { const v = c.body.linvel(), s = Math.hypot(v.x, v.y, v.z); if (s > 13) { this.hurt(cl(s * 0.45, 7, 20), v.x / s, 0.15, v.z / s, 38, 'car'); app.traffic.damage?.(c, P.x, P.y + 1, P.z, 40, 'hero'); break; } }
    }
    if (sp > 90 && (this._puff = (this._puff || 0) + dt) > 0.03) { this._puff = 0; app.particles.spawn(1, P.x, P.y + 0.9, P.z, { size: 0.6, grow: 2.2, life: 0.9, color: [0.75, 0.85, 1], alpha: 0.22, drag: 1.5, gravity: 0 }); }
  }

  _next(any) { const g = this.app.player.altitude, r = Math.random(), S = this.app.player.pos, clear = this.app.solids.clear(this.pos.x, this.pos.y + 1.6, this.pos.z, S.x, S.y + 1, S.z); const last = this.lastMove; let m = any && g < 4 && r < 0.35 ? 'dive' : r < 0.6 || !clear ? 'charge' : 'beam'; if (m === last && this.reps >= 1) m = m === 'charge' ? (clear ? 'beam' : 'circle') : 'charge'; if (m === 'circle') { this.go('circle'); this.wait = 0.9; this.side = -this.side || 1; this.reps = 0; return; } this.reps = m === last ? this.reps + 1 : 0; this.lastMove = m; this.go(m); this.cue = false; }
  // how near he passes during this step
  _sweep(H, dt) { const v = this.vel, l = v.length() * dt, e = A.set(H.x - this.pos.x, H.y - this.pos.y, H.z - this.pos.z); if (l < 0.01) return e.length(); const t = cl(e.dot(B.copy(v).normalize()), 0, l); return C.copy(e).addScaledVector(B, -t).length(); }

  _beam(dt, d) {
    const app = this.app, o = this.mid, a = this.aim, p = app.player, w = app.solids.raycast(o.x, o.y, o.z, a.x, a.y, a.z, 500, this._r, this.inside), far = w ? w.t : 500; A.set(p.pos.x - o.x, p.pos.y + 1.05 - o.y, p.pos.z - o.z); const t = A.dot(a), miss = A.addScaledVector(a, -t).length(), hit = t > 0 && t < far && miss < 0.85; this.beam = true; this.end.copy(o).addScaledVector(a, hit ? t : far);
    // both burning at each other: the beams meet in the air and push
    const pw = app.powers, both = pw.firing && t > 6 && t < far && miss < 5 && this.burn > 0; if (both) { if (!this.clash) { this.clash = { m: 0.5 }; app.audio?.play('energy_hit', o.x, o.y, o.z, { gain: 1, ref: 30 }); } this.t -= dt * 0.6; const c = this.clash; c.m -= dt * (0.3 - this.phase * 0.05) * (0.7 + 0.6 * Math.sin(app.time * 9) ** 2); this.end.copy(o).lerp(pw.eyeMid, c.m); pw.hit.copy(this.end); app.particles.sparks(this.end.x, this.end.y, this.end.z, Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5, 5, Math.random() < 0.5 ? [1, 0.5, 0.2] : [0.4, 0.7, 1]); app.cam.addShake(0.05); if (c.m < 0.08) { this.clash = null; this.hurt(18, -a.x, 0.2, -a.z, 80, 'clash'); app.fx.ring(this.pos.x, this.pos.y, this.pos.z, 26); app.audio?.boom?.(this.pos.x, this.pos.y, this.pos.z); } return; }
    if (this.clash) { this.clash = null; }
    this._a = (this._a || 0) + dt; if (this._a < 0.05) return; const q = this._a; this._a = 0; const e = this.end;
    if (hit) { this.strain = Math.max(1, this.strain - 17 * q); this.sinceHit = 0; app.hero.flinch?.(0.2); app.cam.addShake(0.1); p.vel.addScaledVector(a, 1.8); app.particles.sparks(e.x, e.y, e.z, -a.x, 0.4, -a.z, 5, [0.45, 0.75, 1]); if (this.strain <= 1) this.strike(5, a.x, 0.2, a.z, 50); return; }
    if (w) { app.particles.sparks(e.x, e.y, e.z, w.nx, w.ny, w.nz, 4, [0.45, 0.75, 1]); if (w.box?.ref?.type === 'building') { app.buildings.damageAt(w.box, e.x, e.y, e.z, w.nx, w.nz, 0.8, 0.7, 1.4); if (Math.random() < 0.05) app.destruction.startFire(e.x + w.nx * 0.2, e.y - 0.3, e.z + w.nz * 0.2, 1, 25); } else if (e.y < 1) { app.decals.add(1, e.x, e.z, 0.8, 0.9); for (const ag of app.crowd.around(e.x, e.z, 1.2)) app.crowd.knock(ag, a.x * 5, 3, a.z * 5, { dead: false }); } app.crowd.alarm(e.x, e.z, 26, 2); }
    void d;
  }

  _move(dt) {
    const app = this.app, S = app.solids, v = this.vel, l = v.length(); if (l < 0.01) return; const P = this.pos, n = Math.max(1, Math.min(8, Math.ceil(l * dt / 0.6))), h = dt / n, c = this._c || (this._c = { x: 0, y: 0, z: 0 });
    for (let i = 0; i < n; i++) {
      P.addScaledVector(v, h); c.x = P.x; c.y = P.y + 1; c.z = P.z; const IN = b => c.x > b.minX - 0.5 && c.x < b.maxX + 0.5 && c.y > b.minY - 0.5 && c.y < b.maxY + 0.5 && c.z > b.minZ - 0.5 && c.z < b.maxZ + 0.5;
      if (this.inside && !IN(this.inside)) { this._wall(this.inside, c, l); this.inside = null; }
      const hit = S.resolveSphere(c, 0.45, this.inside); if (hit?.box?.ref?.type === 'building' && Math.abs(hit.ny) < 0.5 && l > 34 && v.x * hit.nx + v.z * hit.nz < -20) { this.inside = hit.box; this._wall(hit.box, c, l, hit); v.multiplyScalar(0.8); if (this.state === 'tumble') this.hurt(2.5, 0, 0, 0, 0, 'wall'); continue; }
      if (hit) { const vn = v.x * hit.nx + v.y * hit.ny + v.z * hit.nz; if (vn < 0) { v.x -= hit.nx * vn * 1.1; v.y -= hit.ny * vn * 1.1; v.z -= hit.nz * vn * 1.1; if (vn < -24 && this.state === 'tumble') { app.destruction.groundHit(c.x, c.y - 1, c.z, 0.9); app.fx.ring(c.x, c.y - 1, c.z, 9); } } }
      P.set(c.x, Math.max(c.y - 1, S.groundAt(c.x, c.z)), c.z);
    }
  }
  _wall(box, c, l, hit) { const v = this.vel, s = Math.hypot(v.x, v.z) || 1, nx = hit ? hit.nx : v.x / s, nz = hit ? hit.nz : v.z / s; this.app.destruction.wallHit(box, c.x, c.y, c.z, nx, 0, nz, { by: 'rival', outward: !hit, radius: 2.4, depth: 1.6, shatter: 9, vel: { x: v.x * 0.4, y: 2, z: v.z * 0.4 } }); void l; }
  _beaten() { const P = this.pos, g = this.app.solids.groundAt(P.x, P.z); P.y = g; this.downed = false; this.spin = this.roll = this.pitch = 0; this.vel.set(0, 0, 0); this.app.destruction.groundHit(P.x, g, P.z, 1.6); this.app.fx.ring(P.x, g, P.z, 16); this.app.cam.addShake(0.9); this.go('beaten'); this.cook = 0; this.left = false; this.say('beaten'); this.report('beaten'); this.app.hud.toast('Vanguard', 'R to arrest him. Strike him to end it. Or walk away.', ''); }

  interpolate(a) { if (this.on) this.view.lerpVectors(this.prev, this.pos, a); }
  frame(dt) {
    const show = this.on && this.state !== 'gone', k = show ? 1 : 0; if (this._show !== k) { this._show = k; this.el.classList.toggle('on', !!k); } if (show) { this.bars[0].style.width = this.strain + '%'; this.bars[1].style.width = this.hp + '%'; }
    if (!this.on) return; this.body.setLod(this.app.gfx.camera); this.body.update(dt); this.body.eyes(this.eyeL, this.eyeR); this.mid.copy(this.eyeL).add(this.eyeR).multiplyScalar(0.5); this.fx.setEyes(this.eyeL, this.eyeR, this.glow > 0.2 ? this.glow : 0); this.fx.setBeam(this.beam ? this.end : null, 1);
  }
}
