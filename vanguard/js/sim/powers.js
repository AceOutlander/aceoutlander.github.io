// Vanguard's powers: heat vision (with the glow that warns of it), the stare, the punch, grabbing and throwing,
// the shockwave landing, and simply running or flying through things. Each one reports what it did to the
// reputation system, which decides who saw it.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { segSeg, FIST_R } from './hits.js';

const v = () => new THREE.Vector3();

// the punch: seconds after letting go in which the arm is stretched out, and how far it reaches from his middle
export const ARM = { on: 0.03, off: 0.15, reach: 1.02 };
const BD = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.26 }, CP = new THREE.Vector3(), TP = new THREE.Vector3(), SH = new THREE.Vector3(), SS = {}, BA = new THREE.Vector3(), BB = new THREE.Vector3(), AX = new THREE.Vector3();
const HP = new THREE.Vector3(), NP = new THREE.Vector3(), CQ = new THREE.Quaternion(), CQ2 = new THREE.Quaternion(), CE = new THREE.Euler();

const GE = new THREE.Vector3(), GG = new THREE.Vector3();
const pickS = a => a[Math.floor(Math.random() * a.length)];
export class Powers {
  constructor(app) {
    this.app = app;
    this.glow = 0;                // 0..1 eye glow
    this.heatT = 0;               // seconds heat vision has been held
    this.firing = false;
    this.burnT = 0;               // seconds the beam has stayed on roughly the same spot
    this.burnAt = v();
    this.punchCd = 0; this.sw = null; this.punchSide = 0;
    this.held = null;             // { kind: 'person', ag }
    this.eyeL = v(); this.eyeR = v(); this.eyeMid = v(); this.hit = v();
    this._ray = {}; this._ray2 = {};
    this._acc = 0; this._alarmT = 0; this._stareT = 0; this._propT = 0; this._ramT = 0;
    this.stareCount = 0;
  }

  step(dt, input) {
    if (this.app.saga?.scene) { this.firing = false; this.glow *= 0.9; this.sw = null; return; }
    const app = this.app, p = app.player, crowd = app.crowd, rep = app.rep, P = app.particles;
    const aim = p.aim;
    const K = app.progress.k, hot = dt * K.heat;
    const wantHeat = input.down('heat') && !app.guard.on, wantStare = input.down('stare') && !wantHeat && !app.guard.on;
    const on = wantHeat || wantStare;
    this.glow += ((on ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * (on ? 9 : 5)));
    if (!wantHeat && this.heatT > 0.3) app.skills.released(this.heatT); this.heatT = wantHeat ? this.heatT + dt : 0;
    /* He looks where he shoots: eyes, head, chest, all of him. The beam waits until his face is there, and then goes where his face goes. */
    this.looking = on && !app.phone?.isOpen; app.hero.look(this.looking ? aim : null); const face = app.hero.faceDir(this.face || (this.face = v())), off = face.angleTo(aim), was = this.firing;
    const firing = this.firing = wantHeat && this.heatT > (app.skills.has('heat', 4) ? 0.02 : 0.3) && off < (was ? 1.2 : 0.2);
    const beam = this.beam || (this.beam = v()); if (off < 0.2) beam.copy(aim); else beam.copy(face).lerp(aim, 0.2 / off).normalize();
    app.hero.eyes(this.eyeL, this.eyeR);
    this.eyeMid.copy(this.eyeL).add(this.eyeR).multiplyScalar(0.5);
    const o = this.eyeMid;

    // ---- heat vision ----
    if (firing) { const aim = beam;
      const ray = app.solids.raycast(o.x, o.y, o.z, aim.x, aim.y, aim.z, 600, this._ray, p.inside);
      let t = ray ? ray.t : 600;
      const victim = crowd.rayHit(o.x, o.y, o.z, aim.x, aim.y, aim.z, t, this._ray2);
      if (victim) t = this._ray2.t;
      const car = app.traffic.rayHit(o.x, o.y, o.z, aim.x, aim.y, aim.z, t, this._ray3 || (this._ray3 = {})); if (car) t = this._ray3.t;
      { const g = app.shops.crossing(o.x, o.y, o.z, o.x + aim.x * t, o.y + aim.y * t, o.z + aim.z * t); if (g) { this._paneT = (this._paneT || 0) + dt; if (this._paneT > 0.12) { this._paneT = 0; app.shops.breakPane(g.u, g.k, aim.x * 6, 0, aim.z * 6, 'hero'); } } }
      const prop = app.props.rayHit(o.x, o.y, o.z, aim.x, aim.y, aim.z, t, this._ray4 || (this._ray4 = {})); if (prop) t = this._ray4.t;
      const rv = app.rival?.rayHit(o.x, o.y, o.z, aim.x, aim.y, aim.z, t); if (rv) t = rv; const cd = app.conductor?.rayHit(o.x, o.y, o.z, aim.x, aim.y, aim.z, t); if (cd) t = cd; const gm = app.stadium?.foe?.ray(o.x, o.y, o.z, aim.x, aim.y, aim.z, t); if (gm) t = gm; const sg = app.siege?.on ? app.siege.ray(o.x, o.y, o.z, aim.x, aim.y, aim.z, t) : 0; if (sg) t = sg; const gd = app.guards?.ray(o.x, o.y, o.z, aim.x, aim.y, aim.z, t) || 0; if (gd) t = gd;          /* his own guards: sim/guardfight.js */
      this.hit.set(o.x + aim.x * t, o.y + aim.y * t, o.z + aim.z * t);
      const h = this.hit; app.cameras?.beam(o, aim, t);
      this._acc += dt; app.skills.beam(dt, o, aim, h, ray && !victim && !car && !prop && !rv && !cd && !gm && !sg && !gd ? ray : null, hot);
      if (h.distanceToSquared(this.burnAt) > 1.2) { this.burnAt.copy(h); this.burnT = 0; } else this.burnT += hot;
      if (gd) app.guards.burned(dt, h);          /* seven seconds for a guard, whatever his eyes have learned */
      else if (sg) app.siege.burned(hot, h);
      else if (gm) app.stadium.foe.burned(hot, h);
      else if (cd) app.conductor.burned(hot, h);
      else if (rv) app.rival.burned(hot, h);
      else if (prop) {
        app.props.heat(prop, h.x, h.y, h.z, hot, aim);
        if (this._acc > 0.045) { this._acc = 0; P.sparks(h.x, h.y, h.z, -aim.x * 0.4, 0.5, -aim.z * 0.4, 3); if (Math.random() < 0.4) P.spawn(1, h.x, h.y, h.z, { vy: 1.5 + Math.random(), size: 0.4, grow: 0.9, life: 2.4, color: [0.1, 0.095, 0.09], alpha: 0.5, drag: 0.5, gravity: -0.4 }); }
      } else if (car) {
        app.traffic.heat(car, h.x, h.y, h.z, hot);
        if (this._acc > 0.045) { this._acc = 0; P.sparks(h.x, h.y, h.z, -aim.x * 0.4, 0.5, -aim.z * 0.4, 3); if (Math.random() < 0.4) P.spawn(1, h.x, h.y, h.z, { vy: 1.5 + Math.random(), size: 0.4, grow: 0.9, life: 2.4, color: [0.08, 0.075, 0.07], alpha: 0.5, drag: 0.4, gravity: -0.4 }); this._propT -= 0.045; if (this._propT <= 0) { this._propT = 2.5; rep.report({ type: EV.PROPERTY, x: h.x, y: h.y, z: h.z, method: 'laser', detail: { what: 'car' } }); } }
      } else if (victim && app.skills.touched(victim, dt)) { /* only the gun, so far */ }
      else if (victim) {
        if (crowd.knock(victim, aim.x * 3.5, 1.2, aim.z * 3.5, { dead: true, spin: 1.5 })) {
          victim.burned = true;
          P.blood(h.x, h.y, h.z);
          for (let i = 0; i < 4; i++) P.spawn(1, h.x, h.y, h.z, { vy: 1.5 + Math.random(), size: 0.5, grow: 0.8, life: 2.5, color: [0.1, 0.09, 0.08], alpha: 0.5, drag: 0.4, gravity: -0.4 });
          rep.report({ type: EV.CIVILIAN_HURT, x: h.x, y: h.y, z: h.z, killed: 1, method: 'laser', target: victim.kind || 'civilian', victim });
          crowd.alarm(h.x, h.z, 45, 2);
        }
      } else if (ray && this._acc > 0.045) {
        this._acc = 0;
        if (app.mine?.burn(h, ray)) { /* a wall of his own */ }
        else if (ray.box && ray.box.ref && ray.box.ref.type === 'building') {
          // the longer it stays on one place the deeper it cuts
          const depth = Math.min(1.1, 0.1 + this.burnT * 0.55);
          app.collapse.heat(ray.box.ref.b, h.x, h.y, h.z, ray.nx, ray.nz, 0.045 * K.heat); app.buildings.damageAt(ray.box, h.x, h.y, h.z, ray.nx, ray.nz, 0.5 + Math.min(0.9, this.burnT * 0.4), depth, 1.4);
          if (this.burnT > 1.6 && Math.random() < 0.04) app.destruction.startFire(h.x + ray.nx * 0.2, h.y - 0.3, h.z + ray.nz * 0.2, 0.9 + Math.random() * 0.6, 30 + Math.random() * 40);
          if (this.burnT > 0.9 && Math.random() < 0.25) app.destruction.chips(ray.box, h.x, h.y, h.z, ray.nx, ray.nz);
        }
        P.sparks(h.x, h.y, h.z, ray.nx, ray.ny, ray.nz, 3);
        if (ray.ground || ray.ny > 0.7) { if (!this._scorch || h.distanceToSquared(this._scorch) > 0.09) { (this._scorch || (this._scorch = v())).copy(h); if (h.y < 0.5) app.decals.add(1, h.x, h.z, 0.7 + Math.random() * 0.3, 0.9); } }
        if (Math.random() < 0.5) P.spawn(1, h.x + ray.nx * 0.2, h.y, h.z + ray.nz * 0.2, { vx: ray.nx * 1.5, vy: 1.4 + Math.random(), vz: ray.nz * 1.5, size: 0.5, grow: 1.1, life: 3 + Math.random() * 2, color: [0.12, 0.11, 0.1], alpha: 0.45, drag: 0.5, gravity: -0.5 });
        this._propT -= 0.045;
        if (this._propT <= 0) { this._propT = 2.5; rep.report({ type: EV.PROPERTY, x: h.x, y: h.y, z: h.z, method: 'laser', detail: { what: ray.box ? 'building' : 'street' } }); }
      }
      this._alarmT -= dt;
      if (this._alarmT <= 0) { this._alarmT = 0.5; crowd.alarm(h.x, h.z, 28, 2); crowd.alarm(p.pos.x, p.pos.z, 14, 1); }
    } else { this._propT = 0; this.burnT = 0; }

    // ---- the stare: one person, the one he is looking at ----
    this._stare(dt, o, aim, firing, K);

    // ---- punch ----
    this.punchCd -= dt;
    // a tap knocks somebody out; held back and let go, it is meant to kill
    if (input.pressed('punch')) this.wantPunch = 0.5; else this.wantPunch = (this.wantPunch || 0) - dt;          /* a click while the arm is still coming back is kept, not lost */
    if (this.held || app.guard.on) this.charge = this.wantPunch = 0; else if (this.wantPunch > 0 && this.punchCd <= 0 && !this.charge) { this.charge = 1e-4; this.wantPunch = 0; } else if (this.charge > 0 && input.down('punch')) this.charge = Math.min(1, this.charge + dt / 0.7);
    this._arc(dt, input);
    if (this.charge > 0 && !input.down('punch')) {
      this.heavy = this.charge > 0.5; this.charge = 0; this.punchCd = (this.heavy ? 0.5 : 0.3) * (app.skills.has('strength', 4) ? 0.6 : 1); app.skills.swung(this.heavy); this._swing();
    }
    this._stepIn(dt);

    // ---- grab and throw ----
    if (input.pressed('grab')) {
      let fl = null; const far0 = app.skills.has('strength', 6) ? 1.6 : 1, farV = far0 * (app.paths.has('quick') ? 2 : 1);
      if (this.held) { const m = app.paths.more(); if (!(m && app.paths.hold(m)) && this._putDown()) while (app.paths.also.length) { app.paths.next(); if (!this._putDown()) break; } }
      else if ((fl = crowd.catchable(p.pos.x, p.pos.y + 1.0, p.pos.z, (p.mode === 'air' ? 3.6 : 2.8) * far0))) {
        /* somebody in the air: he has them */
        const sv = crowd.caught(fl, p.vel); this.held = { kind: 'person', ag: fl, t0: app.time, x: fl.x, y: fl.y, z: fl.z, caught: sv }; app.audio?.whoosh(p.pos.x, p.pos.y + 1, p.pos.z, 0.5);
        if (sv.hard) { app.hud?.toast('Caught, but too fast', 'You hit them at ' + Math.round(sv.rel * 3.6) + ' km/h. Match their speed first. They are hurt.', 'bad'); rep.report({ type: EV.CIVILIAN_HURT, x: fl.x, y: fl.y, z: fl.z, killed: 0, hurt: 1, minor: true, method: 'catch', target: fl.kind || 'civilian', victim: fl }); }
        else app.hud?.toast('Caught', sv.by === 'hero' ? 'Unhurt, and terrified of you. Set them down.' : 'Unhurt. They cling to you, shaking. Set them down gently.');
      }
      else if (app.bigs.reach(p.pos.x, p.pos.y + 1.2, p.pos.z)) this.held = app.bigs.take(app.bigs.reach(p.pos.x, p.pos.y + 1.2, p.pos.z));
      else if (app.airliners.reach(p.pos.x, p.pos.y + 1.2, p.pos.z) < 5) { this.held = { kind: 'plane', t0: app.time }; app.airliners.take(); }
      else {
        const fx = p.mode === 'ground' ? -Math.sin(p.yaw) : aim.x, fz = p.mode === 'ground' ? -Math.cos(p.yaw) : aim.z;
        // the nearest one still on their feet (somebody lying there must not get in the way)
        let ag = null, bd = (1.9 * far0) ** 2; const gx = p.pos.x + fx, gy = p.pos.y + 0.1, gz = p.pos.z + fz;
        for (const o of crowd.list) { if (o.state === 5 || o.state === 7) continue; const d2 = (o.x - gx) ** 2 + (o.y - gy) ** 2 + (o.z - gz) ** 2; if (d2 >= bd) continue;
          const dx = o.x - p.pos.x, dz = o.z - p.pos.z, d = Math.hypot(dx, dz), hl = Math.hypot(fx, fz) || 1; if (d > 2.2 * far0 || Math.abs(o.y - p.pos.y) > 1.5 || (d > 0.5 && (dx * fx + dz * fz) / d / hl < 0.35) || !app.solids.clear(p.pos.x, p.pos.y + 1.2, p.pos.z, o.x, o.y + 1.1, o.z)) continue; bd = d2; ag = o; }
        // somebody waiting to be saved comes before everything else within reach, whichever way he happens to face
        { let sd = 3.2 * farV; for (const o of crowd.list) { if (!o.victim || (o.state !== 8 && o.state !== 9) || o.dead) continue; const dy = o.y - p.pos.y, d = Math.hypot(o.x - p.pos.x, dy * 0.8, o.z - p.pos.z); if (d < sd && Math.abs(dy) < 3 && (app.solids.clear(p.pos.x, p.pos.y + 1.4, p.pos.z, o.x, o.y + 1.5, o.z) || d < 1.6)) { sd = d; ag = o; bd = 0; } } }
        let car = app.traffic.reach(p.pos.x + fx * 0.8, p.pos.y + 0.8 + (p.mode === 'air' ? aim.y : 0), p.pos.z + fz * 0.8, 1.25 * far0);
        // a post or a tree right in front of him comes before the car beside it
        const carD = car ? app.traffic.reachD : 9; let prop = !ag ? app.props.reach(p.pos.x + fx * 0.7, p.pos.y + 0.8 + (p.mode === 'air' ? aim.y : 0), p.pos.z + fz * 0.7, far0) : null; if (prop && car) { if (app.props.reachD < carD - 0.08) car = null; else prop = null; }
        if (prop) {
          app.props.lift(prop); this.held = { kind: 'prop', p: prop, t0: app.time, x: prop.x, y: prop.y, z: prop.z, q: prop.q.clone(), low: p.mode === 'ground' && prop.mass > 60, T: (p.mode === 'ground' && prop.mass > 60 ? 0.75 : 0.35) * (app.skills.has('strength', 8) ? 0.45 : 1) };
          app.audio?.crash?.(prop.x, prop.y + 1, prop.z, 0.35); if (prop.mass > 60) crowd.alarm(p.pos.x, p.pos.z, 20, 1);
          rep.report({ type: EV.PROPERTY, x: prop.x, y: 1, z: prop.z, method: 'grab', detail: { what: prop.sp.tree ? 'tree' : 'street' } });
        } else if (ag && !(car && Math.sqrt(bd) > 1.3) && crowd.hold(ag)) {
          this.held = { kind: 'person', ag, t0: app.time, x: ag.x, y: ag.y, z: ag.z };
          crowd.alarm(p.pos.x, p.pos.z, 16, 1);
        } else if (car) {
          this.held = { kind: 'car', car, t0: app.time, x: car.x, y: car.y, z: car.z, q: car.q.clone(), low: p.mode === 'ground', T: (p.mode === 'ground' ? (car.big ? 1.7 : 1.15) : 0.6) * (app.skills.has('strength', 8) ? 0.45 : 1) };
          app.traffic.lift(car); app.audio?.crash?.(car.x, 1, car.z, 0.5); crowd.alarm(p.pos.x, p.pos.z, 26, 2);
          if (car.occ && !car.scared) { car.scared = 1; app.audio?.scream(car.x, 2, car.z); }
          rep.report({ type: EV.PROPERTY, x: car.x, y: 1, z: car.z, method: 'grab', detail: { what: 'car' } });
        }
      }
    }
    else if (this.held && this.held.kind === 'person' && !app.sun?.ready(aim)) { const h = this.held; if (input.pressed('punch') && !h.windT) h.windT = app.time; else if (h.windT && !input.down('punch')) { this.punchCd = 0.4; this._throw(Math.max(0, Math.min(1, (app.time - h.windT - 0.14) / 0.5))); } }
    else if (this.held && (input.pressed('punch') || this.held.want)) { this.punchCd = 0.4; if (this.held.T && app.time - this.held.t0 < this.held.T * 0.85) this.held.want = 1; else this._throw(); }
    /* he has to stand still to get a car off the ground */
    if (this.held?.low && p.mode === 'ground' && app.time - this.held.t0 < this.held.T * 0.8) { p.vel.x *= 0.6; p.vel.z *= 0.6; }

    // ---- going through people at speed ----
    if (p.speed > 4 && p.speed < (p.mode === 'ground' ? 95 : 42)) {          /* they see him coming */
      const c = p.pos, vx = p.vel.x / p.speed, vz = p.vel.z / p.speed, L = Math.min(48, 2 + p.speed * 0.6);
      if (Math.hypot(vx, vz) > 0.7) for (const ag of crowd.around(c.x + vx * L * 0.5, c.z + vz * L * 0.5, L * 0.5 + 1.5)) { const rx = ag.x - c.x, rz = ag.z - c.z, f = rx * vx + rz * vz; if (f < 0.3 || f > L || Math.abs(rx * vz - rz * vx) > 1.15 || Math.abs(ag.y - c.y - p.vel.y * f / p.speed) > 1.9) continue; crowd.jumpAside(ag, c.x, c.z, vx, vz); }
    }
    if (p.slam && !p.slam.big) { for (const ag of crowd.around(p.pos.x, p.pos.z, 1.6)) if (ag.state !== 5 && Math.abs(ag.y - p.pos.y) < 6) crowd.stagger(ag, p.pos.x, p.pos.z); }          /* the soft landing: whoever stands under him steps aside, nobody is run down */
    else if (p.speed > 9 && (Math.hypot(p.vel.x, p.vel.z) > 6 || p.vel.y < -9)) {          /* straight up he takes nobody with him */
      const c = p.pos, flung = p.stagger > 0, kill0 = !flung && p.speed > (p.mode === 'ground' ? 40 : 24);          /* thrown by a shell he is not to blame */
      const o = p.prev, mx = c.x - o.x, my = c.y - o.y, mz = c.z - o.z, go = Math.min(20, Math.hypot(mx, my, mz)), lean = p.mode === 'ground' ? 0 : Math.min(1, p.speed / 45); AX.set(p.vel.x / p.speed * lean, p.vel.y / p.speed * lean + 1 - lean, p.vel.z / p.speed * lean).normalize().multiplyScalar(0.62);
      for (const ag of crowd.around(c.x - mx / 2, c.z - mz / 2, go / 2 + 1.6).slice()) {
        if (ag.state === 5 || ag === (this.held && this.held.ag)) continue; app.hits.body(ag, BD); let near = 9; const n = Math.max(1, Math.ceil(go / 0.45));
        for (let i = 0; i <= n && near > 0; i++) { const u = i / n - 1; BA.set(c.x + mx * u, c.y + my * u + 0.95, c.z + mz * u); BB.copy(BA).add(AX); BA.sub(AX); near = Math.min(near, segSeg(BA, BB, BD.a, BD.b, SS) - BD.r - 0.27); }
        if (near > 0) continue; app.hits.swing({ kind: 'ran into', hit: ag, what: ag.kind || 'civilian' });
        const k = Math.min(1, 28 / p.speed), kill = kill0 && !(ag.kind && ag.kind !== 'police' && p.speed < 60);          /* arriving fast at a crime knocks a criminal out; only a real high-speed hit kills him */
        if (crowd.knock(ag, p.vel.x * 0.75 * k + (Math.random() - 0.5) * 4, Math.abs(p.vel.y) * 0.3 + 4 + p.speed * 0.03, p.vel.z * 0.75 * k + (Math.random() - 0.5) * 4, { dead: kill, lie: kill ? undefined : 26 })) {
          if (kill) P.blood(ag.x, ag.y + 1.1, ag.z);
          if (!flung) rep.report({ type: EV.CIVILIAN_HURT, x: ag.x, y: ag.y, z: ag.z, killed: kill ? 1 : 0, hurt: kill ? 0 : 1, method: 'ram', target: ag.kind || 'civilian', victim: ag });
          crowd.alarm(ag.x, ag.z, 35, 2);
          app.cam.addShake(0.15);
        }
      }
    }
  }

  // ---- the punch ----
  // A swing lasts a fraction of a second. The arm is laid along the blow (hero._strike), and only while it is stretched out
  // can the fist touch anything: its path from the last picture to this one is swept against the bodies as they are drawn,
  // so a slow computer or a fast flight past somebody neither misses nor invents a hit. Empty air costs nothing.
  _swing() {
    const app = this.app, p = app.player, H = app.hits, heavy = this.heavy; this.heavy = false; this.punchSide ^= 1;
    app.hero.once(app.hero.first(this.punchSide ? 'punch_r' : 'punch_l', 'punch_r') || 'wave', 0.05, 1.4); app.audio?.whoosh(p.pos.x, p.pos.y + 1.3, p.pos.z, heavy ? 0.75 : 0.45);
    const s = this.sw = { t: 0, t0: 0, side: this.punchSide ? 'r' : 'l', heavy, dir: v(), prev: null, target: null, step: 0, rec: H.swing({}), objects: false }; this._aimSwing(s);
    // a little help: somebody close, in front, at his height and in plain view gets the fist, and he steps into it
    if (p.speed < 14) {
      let bd = 1.55; const c = CP.set(p.pos.x, p.pos.y + 1.3, p.pos.z);
      for (const ag of app.crowd.around(p.pos.x, p.pos.z, 2.2)) {
        if (ag.state === 7 || ag.dead) continue; H.body(ag, BD); if (c.y < BD.a.y - 0.45 || c.y > BD.b.y + 0.4) continue;
        const dx = (BD.a.x + BD.b.x) / 2 - c.x, dz = (BD.a.z + BD.b.z) / 2 - c.z, d = Math.hypot(dx, dz), hl = Math.hypot(s.dir.x, s.dir.z); if (d > bd || (d > 0.35 && (dx * s.dir.x + dz * s.dir.z) / d / Math.max(hl, 0.01) < 0.72) || hl < 0.5) continue;
        TP.set(BD.a.x, Math.max(BD.a.y, Math.min(BD.b.y, c.y)), BD.a.z); if (!H.clear(c, TP)) continue; bd = d; s.target = ag; s.step = Math.max(0, d - 0.85);
      }
      // or a wall, a car, a post just beyond his reach
      if (!s.target) { const o = c, d = s.dir, r = app.solids.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 1.5, this._ray, p.inside), q = {}, car = app.traffic.rayHit(o.x, o.y - 0.45, o.z, d.x, d.y, d.z, 1.5, q), w = {}, pr = app.props.rayHit(o.x, o.y - 0.2, o.z, d.x, d.y, d.z, 1.5, w), t = Math.min(r ? r.t : 9, car ? q.t : 9, pr ? w.t : 9); if (t < 9) s.step = Math.max(0, t - 0.72); }
    }
  }
  // somebody hostile in front of the fist, in plain view
  _enemyAhead(ox, oy, oz, fx, fz, reach) {
    const app = this.app, hl = Math.hypot(fx, fz) || 1; for (const ag of app.crowd.around(ox, oz, reach + 0.5)) { if (ag.kind !== 'thug' || ag.state === 5 || ag.state === 7 || ag.dead || ag.custody || Math.abs(ag.y - (oy - 1.25)) > 1.6) continue; const dx = ag.x - ox, dz = ag.z - oz, d = Math.hypot(dx, dz); if (d > reach || d < 0.05 || (dx * fx + dz * fz) / d / hl < 0.55) continue; if (app.solids.clear(ox, oy, oz, ag.x, ag.y + 1.2, ag.z)) return ag; }
    const rv = app.rival; if (rv?.fighting && rv.view) { const dx = rv.view.x - ox, dz = rv.view.z - oz, d = Math.hypot(dx, dz); if (d < reach + 0.6 && (dx * fx + dz * fz) / (d || 1) / hl > 0.5) return rv; } return null;
  }
  // the path a car would take: worked out, and drawn while he winds up
  _arcOut(car, fx, fy, fz, power) { const A = this.arcD || (this.arcD = { pts: Array.from({ length: 16 }, () => v().clone()), n: 0, people: 0 }); return this.app.traffic.flight(car, fx, fy, fz, power, A); }
  _arc(dt, input) {
    const app = this.app, p = app.player, on = this.charge > 0.2 && input.down('punch') && !this.held; let car = null, fx = 0, fy = 0, fz = 0;
    if (on) { const aim = p.aim, ox = p.pos.x, oy = p.pos.y + 1.25, oz = p.pos.z; if (p.mode === 'ground') { fx = -Math.sin(p.yaw); fy = Math.max(-0.2, Math.min(0.5, aim.y)); fz = -Math.cos(p.yaw); const l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; } else { fx = aim.x; fy = aim.y; fz = aim.z; }
      if (!this._enemyAhead(ox, oy, oz, fx, fz, ARM.reach + 0.7)) { const ray = app.solids.raycast(ox, oy, oz, fx, fy, fz, ARM.reach + 0.8, this._ray, p.inside), far = ray ? ray.t : ARM.reach + 0.8; car = app.traffic.rayHit(ox, oy - 0.45, oz, fx, fy, fz, far, {}) || (!ray && app.traffic.reach(ox + fx * 0.75, oy - 0.5, oz + fz * 0.75, 0.3)) || null; } }
    let G = this.arcG; if (!car) { if (G && G.visible) G.visible = false; this.arcRed = false; this.arcCar = null; return; }
    if (!G) { G = this.arcG = new THREE.Group(); const g = new THREE.SphereGeometry(0.2, 10, 8), m = this.arcM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }); for (let i = 0; i < 16; i++) { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 31; G.add(q); } const ring = this.arcRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 28).rotateX(-Math.PI / 2), m); ring.frustumCulled = false; ring.renderOrder = 31; G.add(ring); app.gfx.scene.add(G); }
    const A = this._arcOut(car, fx, fy, fz, app.progress.k.strength * 1.4), red = A.people > 0, full = this.charge > 0.5; G.visible = true; this.arcM.color.setHex(red ? 0xff3a2a : full ? 0xffffff : 0x9aa4b0); this.arcM.opacity = full ? 0.95 : 0.5;
    for (let i = 0; i < 16; i++) { const q = G.children[i]; q.visible = i < A.n; if (i < A.n) { q.position.copy(A.pts[i]); const s = 0.7 + i * 0.05; q.scale.set(s, s, s); } } const e = A.pts[Math.max(0, A.n - 1)]; this.arcRing.position.set(e.x, app.solids.groundAt(e.x, e.z) + 0.08, e.z); this.arcRing.visible = A.n > 1;
    if (red && !this.arcRed) app.hud?.toast('People in the way', 'Let go now and the car lands on them. Turn, or tap instead.', 'bad'); this.arcRed = red; this.arcCar = car;
  }
  _aimSwing(s) {
    const app = this.app, p = app.player, aim = p.aim;
    if (s.target) { app.hits.body(s.target, BD); TP.copy(BD.b).lerp(BD.a, 0.22); s.dir.set(TP.x - p.pos.x, TP.y - (p.pos.y + 1.36), TP.z - p.pos.z); if (Math.hypot(s.dir.x, s.dir.z) > 0.2) { s.dir.normalize(); return; } }
    if (p.mode === 'ground') s.dir.set(-Math.sin(p.yaw) * 1, s.heavy && aim.y < -0.6 && app.skills.has('strength', 9) ? -3 : Math.max(-0.2, Math.min(0.5, aim.y)), -Math.cos(p.yaw)).normalize(); else s.dir.copy(aim).normalize();
  }
  // per simulation step: turn to them and take the half step
  _stepIn(dt) { const s = this.sw, p = this.app.player; if (!s || s.done || s.t > ARM.off) return; this._aimSwing(s); if (s.target && p.speed < 14) p.yaw += Math.atan2(Math.sin(Math.atan2(-s.dir.x, -s.dir.z) - p.yaw), Math.cos(Math.atan2(-s.dir.x, -s.dir.z) - p.yaw)) * Math.min(1, dt * 22); if (s.step > 0) { const h = Math.hypot(s.dir.x, s.dir.z) || 1, k = Math.min(s.step, 9 * dt); s.step -= k; const x = p.pos.x + s.dir.x / h * k, z = p.pos.z + s.dir.z / h * k; if (this.app.solids.clear(p.pos.x, p.pos.y + 0.9, p.pos.z, x + s.dir.x / h * 0.4, p.pos.y + 0.9, z + s.dir.z / h * 0.4)) { p.pos.x = x; p.pos.z = z; } else s.step = 0; } }
  // per picture, after his arm has moved
  _fist() {
    const s = this.sw, app = this.app, h = app.hero; if (!s) return; if (s.t === s.t0) return; const hand = h.root.getObjectByName('hand_' + s.side), arm = h.root.getObjectByName('upperarm_' + s.side); if (!hand || !arm) { this.sw = null; return; }
    const at = hand.getWorldPosition(v()).addScaledVector(s.dir, 0.07), sh = arm.getWorldPosition(SH), live = s.t > ARM.on && s.t0 < ARM.off; if (!s.prev) s.prev = sh.clone();
    if (live && !s.done) {
      // a long picture can jump over the moment the arm is straight: that point is put back into the path
      const path = [s.prev]; if (s.t0 < 0.06 && s.t > 0.06) path.push(sh.clone().addScaledVector(s.dir, 0.72)); path.push(at); if (!s.rec.path.length) s.rec.path.push(s.prev); s.rec.path.push(...path.slice(1));
      const hit = this._touch(path, sh); if (hit) { s.done = true; s.rec.hit = hit; s.rec.what = hit.kind || 'civilian'; this._land(hit, s); }
      else if (app.rival?.on && !s.rv) { s.rv = true; const o = app.player.pos; if (app.rival.punched(o.x, o.y + 1.25, o.z, s.dir.x, s.dir.y, s.dir.z)) { s.done = true; s.rec.what = 'Halcyon'; } }
      if (!s.done && !s.cd) { const o = app.player.pos; s.cd = true; if (app.stadium?.foe?.punched(o.x, o.y + 1.25, o.z) || app.siege?.punched(o.x, o.y + 1.25, o.z, s.dir.x, s.dir.y, s.dir.z) || app.conductor?.punched(o.x, o.y + 1.25, o.z, s.dir.x, s.dir.y, s.dir.z) || app.guards?.struck(o.x, o.y + 1.25, o.z, s.dir.x, s.dir.y, s.dir.z)) { s.done = true; s.rec.what = 'machine'; } }
      if (!s.done && !s.objects && s.t > 0.07) { s.objects = true; const what = this._objects(s); if (what) { s.done = true; s.rec.what = what; } }
    }
    if (s.done && !s.perk) { s.perk = true; app.perks?.struck(at, s); app.skills.struck(s.rec.what, s); }
    s.prev = at;
    if (s.t > ARM.off && !s.over) { s.over = true; if (!s.done && app.player.speed < 14) { const o = app.player.pos; for (const ag of app.crowd.around(o.x + s.dir.x, o.z + s.dir.z, 1.7).slice()) if (ag.state < 3 && Math.abs(ag.y - o.y) < 1.5) app.crowd.jumpAside(ag, o.x, o.z, s.dir.x, s.dir.z); } }          /* a fist past the ear: they step back, nothing more */
    if (s.t > 0.3) this.sw = null;
  }
  // the first body along the path, or null
  _touch(path, from) {
    const app = this.app, H = app.hits; let best = null, bk = 9;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], L = a.distanceTo(b); if (best) break;
      for (const ag of app.crowd.around((a.x + b.x) / 2, (a.z + b.z) / 2, L / 2 + 1.2)) {
        if (ag.state === 7 || (this.held && this.held.ag === ag)) continue; H.body(ag, BD); const o = SS; if (segSeg(a, b, BD.a, BD.b, o) > BD.r + FIST_R) continue; if (o.s >= bk) continue;
        TP.copy(BD.a).lerp(BD.b, o.t); if (L < 1.5 && !H.clear(from, TP)) continue; bk = o.s; best = ag;          /* never through a wall */
      }
    }
    return best;
  }
  _land(ag, s) {
    const app = this.app, p = app.player, crowd = app.crowd, rep = app.rep, F = app.progress.k.strength, fx = s.dir.x, fy = s.dir.y, fz = s.dir.z, heavy = s.heavy, thug = ag.kind === 'thug';
    if (ag.dead) { crowd.knock(ag, fx * 10, 3, fz * 10); app.audio?.punch(ag.x, ag.y + 1, ag.z, 0.6); s.rec.what = 'body'; return; }
    const was = ag.state === 5; if (was) app.audio?.punch(ag.x, ag.y + 0.4, ag.z, 0.7);
    if (!heavy) {
      // pulled, by his standards: they fly a few metres and stay down for a while
      if (crowd.knock(ag, fx * 7.5 + p.vel.x * 0.4, 2.6 + fy * 6, fz * 7.5 + p.vel.z * 0.4, { dead: false, spin: 2.5, lie: thug ? 26 : 5 + Math.random() * 4 })) { app.cam.addShake(0.16); app.particles.dustBurst(ag.x, ag.y + 1.2, ag.z, fx, 0.3, fz, 0.12, [0.6, 0.58, 0.55], 3); if (!thug && !was) { const ev = rep.report({ type: EV.CIVILIAN_HURT, x: ag.x, y: ag.y, z: ag.z, killed: 0, hurt: 1, method: 'punch', target: ag.kind || 'civilian', victim: ag }); crowd.alarm(ag.x, ag.z, ev?.minor ? 5 : 22, 1); } else crowd.alarm(ag.x, ag.z, 6, 1); }
      return;
    }
    if (crowd.knock(ag, fx * 24 * F + p.vel.x * 0.5, 7 + fy * 20, fz * 24 * F + p.vel.z * 0.5, { dead: true, spin: 6 })) {
      app.particles.blood(ag.x, ag.y + 1.3, ag.z); app.cam.addShake(0.35);
      rep.report({ type: EV.CIVILIAN_HURT, x: ag.x, y: ag.y, z: ag.z, killed: 1, method: 'punch', target: ag.kind || 'civilian', victim: ag }); crowd.alarm(ag.x, ag.z, 40, 2);
    }
  }
  // glass, posts, cars, walls and the ground: within arm's length only. Returns what it was.
  _objects(s) {
    const app = this.app, p = app.player, rep = app.rep, F = app.progress.k.strength, fx = s.dir.x, fy = s.dir.y, fz = s.dir.z, heavy = s.heavy, ox = p.pos.x, oy = p.pos.y + 1.25, oz = p.pos.z, reach = heavy && fy < -0.8 ? 1.7 : ARM.reach;
    if (this._enemyAhead(ox, oy, oz, fx, fz, reach + 0.7)) return null;          /* somebody who means harm is within reach: the fist is for him, not for the car beside him */
    if (app.shops.shatter(ox + fx * 0.7, oy, oz + fz * 0.7, 0.35, fx * 22, fy * 22 + 2, fz * 22, 'hero')) { app.cam.addShake(0.25); return 'shop window'; }
    const ray = app.solids.raycast(ox, oy, oz, fx, fy, fz, reach, this._ray, p.inside), far = ray ? ray.t : reach; if (ray?.box?.ref?.type === 'siege') { app.siege.strike(heavy); return 'machine'; } if (ray?.box?.ref?.type === 'bunker') { app.silo?.strike(ray.box.ref, heavy ? 1 : 0.35); app.particles.sparks(ray.x, ray.y, ray.z, ray.nx, 0.2, ray.nz, 8); app.audio?.punch(ox, oy, oz, 1); app.cam.addShake(0.3); return 'wall'; }
    const hit = {}, car = app.traffic.rayHit(ox, oy - 0.45, oz, fx, fy, fz, far, hit) || (!ray && app.traffic.reach(ox + fx * 0.75, oy - 0.5, oz + fz * 0.75, 0.3));
    const ph = {}, prop = app.props.rayHit(ox, oy - 0.2, oz, fx, fy, fz, car ? Math.min(far, hit.t || far) : far, ph) || (!car && !ray && app.props.reach(ox + fx * 0.75, oy - 0.4, oz + fz * 0.75, 0.3));
    if (prop) {
      const v = (prop.mass > 500 ? 26 : 38) * F * (heavy ? 1.4 : 0.45);          /* a tap knocks it over; full power sends it down the street */ if (ph.x === undefined) { ph.x = prop.x; ph.y = oy - 0.3; ph.z = prop.z; }
      app.props.strike(prop, ph.x, ph.y, ph.z, fx * v, Math.max(0, fy) * v + 3, fz * v, { by: 'hero' }); app.cam.addShake(0.4); app.audio?.punch(ox, oy, oz, 1); return 'street furniture';
    }
    if (car) {
      if (hit.x === undefined) { hit.x = ox + fx * 0.8; hit.y = oy - 0.5; hit.z = oz + fz * 0.8; }
      if (!heavy) { app.traffic.dent(car, hit.x, hit.y, hit.z, F); app.cam.addShake(0.25); app.audio?.punch(ox, oy, oz, 0.9); return 'car'; }          /* a tap dents it and it stays where it is */
      const A0 = this._arcOut(car, fx, fy, fz, F * 1.4); car.warned = A0.people > 0; app.traffic.punch(car, hit.x, hit.y, hit.z, fx, fy, fz, F * 1.4); app.cam.addShake(0.7); app.audio?.punch(ox, oy, oz, 1.5);
      if (A0.people > 0) { app.slowT = 1.5; app.hud?.toast('It is going to land on people', 'Catch it: fly to it and grab it.', 'bad'); } return 'car';
    }
    if (ray?.box && app.mine?.strike(ray, heavy ? 1.2 : 0.62, 'punch')) { app.cam.addShake(heavy ? 0.55 : 0.3); app.audio?.punch(ox, oy, oz, heavy ? 1.4 : 0.9); return 'wall'; }
    if (ray && ray.box && ray.box.ref && ray.box.ref.type === 'building') {
      app.destruction.wallHit(ray.box, ray.x, ray.y, ray.z, ray.nx, 0, ray.nz, { radius: 1.6 * Math.sqrt(F), depth: 0.9 * F, shatter: 5 * F, vel: { x: fx * 30, y: fy * 30, z: fz * 30 } });
      app.cam.addShake(0.5); rep.report({ type: EV.PROPERTY, x: ray.x, y: ray.y, z: ray.z, method: 'punch', detail: { what: 'building' } }); return 'wall';
    }
    if (ray && ray.ground) { app.destruction.groundHit(ray.x, ray.y, ray.z, 0.8); app.cam.addShake(0.4); return 'ground'; }
    return null;
  }

  // Set them back on their feet, unharmed. Not from a height: that would be a different thing.
  letGo() { return this.held ? this._putDown() : false; }
  _putDown() {
    const app = this.app, p = app.player, ag = this.held.ag, crowd = app.crowd, isCar = this.held.kind === 'car';
    if (this.held.kind === 'plane') { this.held = null; app.airliners.letGo(); return true; }
    if (this.held.kind === 'big') { const h = this.held; this.held = null; app.bigs.release(h); return true; }
    if (this.held.kind === 'prop') { const o = this.held.p; this.held = null; app.props.release(o, p.vel.x * 0.5 - Math.sin(p.yaw) * 1.2, 0, p.vel.z * 0.5 - Math.cos(p.yaw) * 1.2); app.hero.once(app.hero.first('grab_lift', 'wave'), 0.1, 1.6); return true; }
    if (p.altitude > 2.5 && !(isCar && p.mode === 'ground')) { app.hud?.toast('Too high', isCar ? 'Come down near the ground to set it down gently.' : 'Come down near the ground to put them down safely.'); return false; }
    if (isCar) {
      // laid down in front of him, softly
      const c = this.held.car, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), d = c.z1 - c.z0; this.held = null;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(fx, fz) + Math.PI / 2), room = c.hw + 1.1; void d;
      app.traffic.carry(c, p.pos.x + fx * room, p.pos.y + 0.12, p.pos.z + fz * room, q); app.traffic.drop(c, 0, 0, 0); c.by = null; c.daze = 0;
      app.hero.once(app.hero.first('grab_lift', 'wave'), 0.1, 1.6); return true;
    }
    if (app.solids.boxAt(p.pos.x, app.solids.groundAt(p.pos.x, p.pos.z) + 1, p.pos.z)) { app.hud?.toast('Not here', 'There is only a roof below you. Take them down to the street.'); return false; }
    this._saved = this.held.caught || null; this.held = null;
    // against a wall there is no room in front of him: beside him then
    if (!app.solids.clear(p.pos.x, p.pos.y + 1, p.pos.z, ag.x, p.pos.y + 1, ag.z)) { ag.x = p.pos.x; ag.z = p.pos.z; }
    ag.y = crowd.foot(ag.x, ag.z, p.pos.y);
    const sv = this._saved; this._saved = null; crowd.release(ag); if (ag.custody) return true; ag.fx = p.pos.x; ag.fz = p.pos.z;
    if (sv && !ag.kind) {
      /* out of the air and back on the ground: the one he threw wants to be anywhere else; anybody else cannot thank him enough */
      if (sv.by === 'hero') { crowd._flee(ag, 1, 0.2); app.hud?.toast('"Get away from me!"', 'You threw them. They will not forget it.'); app.audio?.scream(ag.x, ag.y + 1, ag.z, ag); app.rep.nudge(-1.5, 2.5, 'threw somebody into the air and caught them'); }
      else { ag.prev = 0; ag.state = 2; ag.t = 7; ag.speed = 0; ag.act = 'cry'; app.people.play(ag.id, app.people.hasClip(ag.id, 'cry') ? 'cry' : app.people.hasClip(ag.id, 'scared') ? 'scared' : 'idle_nervous', 0.3); if (!sv.hard) app.rewards?.saved(ag, { kind: 'catch' }, true); app.hud?.toast(sv.hard ? '"It hurts... but I am alive."' : ['"Thank you. Oh God, thank you."', '"I thought that was it. Thank you."', '"You caught me. You actually caught me."'][Math.floor(Math.random() * 3)], 'Caught in mid-air and set down safe.', 'good'); app.rep.report({ type: EV.RESCUE, x: ag.x, y: ag.y + 1, z: ag.z, saved: 1, hurt: sv.hard ? 1 : 0, killed: 0, detail: { kind: sv.hung ? 'ledge' : sv.wet ? 'sea' : 'fall', grade: sv.hard ? 'messy' : 'clean' } }); }
      return true;
    }
    const mood = app.rep.mood;
    if (!ag.kind && (mood === 'adored' || mood === 'liked')) { ag.prev = ag.state; ag.state = 2; ag.t = 5; ag.speed = 0; ag.act = 'laugh'; app.people.play(ag.id, 'laugh', 0.35); }
    else crowd._flee(ag, 1, 0.5);
    return true;
  }

  // Whoever he holds hangs from his hand by the collar. Done per drawn frame, after his arm has moved.
  _carry() {
    if (this.held.kind === 'plane' || this.held.kind === 'big') return;
    if (this.held.kind === 'car') return this._carryCar();
    if (this.held.kind === 'prop') return this._carryProp();
    const app = this.app, p = app.player, h = this.held, ag = h.ag, P = app.people, hand = app.hero.handR;
    if (!hand) return;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), yaw = Math.atan2(-fx, -fz);
    hand.getWorldPosition(HP);
    P.jointPos(ag.id, 'neck', NP);
    const nx = NP.x - P.px[ag.id], ny = NP.y - P.py[ag.id], nz = NP.z - P.pz[ag.id];
    const k = Math.min(1, (app.time - h.t0) / 0.22), e = k * k * (3 - 2 * k);
    const x = HP.x + fx * 0.13 - nx, y = Math.max(HP.y - ny - 0.02, app.solids.groundAt(ag.x, ag.z)), z = HP.z + fz * 0.13 - nz;
    app.crowd.carry(ag, h.x + (x - h.x) * e, h.y + (y - h.y) * e, h.z + (z - h.z) * e, yaw);
    P.place(ag.id, ag.x, ag.y, ag.z, yaw);
  }

  // Anything else he tears out of the street: long things lie across his hands pointing ahead.
  _carryProp() {
    const app = this.app, p = app.player, h = this.held, hr = app.hero.handR, hl = app.hero.handL; if (!hr || !hl) return;
    hr.getWorldPosition(HP); hl.getWorldPosition(NP); HP.add(NP).multiplyScalar(0.5); const k = Math.max(0, Math.min(1, ((app.time - h.t0) / h.T - (h.low ? 0.28 : 0)) / (h.low ? 0.68 : 1))), e = k * k * (3 - 2 * k);
    CQ.setFromEuler(CE.set(Math.max(-0.35, Math.min(0.35, p.vel.y * 0.004)), Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)), 0, 'YXZ')); app.props.hold(h.p, HP.x, HP.y + (h.p.long ? h.p.pole : 0.02), HP.z, CQ, e, h);
  }

  // A car goes over his head, held up by both hands.
  _carryCar() {
    const app = this.app, p = app.player, h = this.held, c = h.car, hr = app.hero.handR, hl = app.hero.handL; if (!hr || !hl) return;
    hr.getWorldPosition(HP); hl.getWorldPosition(NP); HP.add(NP).multiplyScalar(0.5);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), u = Math.min(1, (app.time - h.t0) / h.T), ss = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, a0 = h.low ? 0.28 : 0, up = ss((u - a0) / (0.94 - a0)), e = ss((u - a0 - 0.1) / (0.88 - a0)), mid = (c.z0 + c.z1) / 2;
    /* first the side nearest him comes up on its springs, then the whole of it leaves the ground */
    const tip = h.low ? Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.1) / 0.72))) * (c.big ? 0.13 : 0.2) + (u > 0.08 && u < 0.42 ? (Math.random() - 0.5) * 0.012 : 0) : 0;
    if (h.low && !h.off && u > 0.36) { h.off = 1; app.cam.addShake(0.16); app.audio?.crash?.(c.x, 0.5, c.z, 0.25); for (let i = 0; i < 6; i++) app.particles.dustBurst(c.x + (Math.random() - 0.5) * 3.4, c.y + 0.15, c.z + (Math.random() - 0.5) * 3.4, 0, 0.3, 0, 0.12, [0.5, 0.48, 0.44], 2); }
    CQ.setFromEuler(CE.set(-Math.max(-0.35, Math.min(0.35, p.vel.y * 0.004)), Math.atan2(fx, fz), 0, 'YXZ')); CQ2.copy(h.q).slerp(CQ, e); if (tip) CQ2.premultiply(CQ.setFromAxisAngle(NP.set(fz, 0, -fx), tip));
    const x = HP.x - fx * mid, y = Math.max(HP.y - 0.1, app.solids.groundAt(HP.x, HP.z)), z = HP.z - fz * mid;
    app.traffic.carry(c, h.x + (x - h.x) * e, h.y + (y - h.y) * up + Math.max(0, tip) * 0.9 * (1 - up), h.z + (z - h.z) * e, CQ2);
  }

  _throw(pow = 1) {
    const app = this.app, p = app.player, h = this.held, aim = app.skills.aim(p.aim), F = app.progress.k.strength * app.skills.arm;
    this.held = null;
    if (h.kind === 'plane') { app.airliners.letGo(); return; }
    if (h.kind === 'big') { h.c.held = false; if (h.big.throw) { h.big.throw(aim); app.hero.once(app.hero.first('throw_overhead', 'throw_one_hand'), 0.05, 1.7); app.audio?.whoosh(p.pos.x, p.pos.y, p.pos.z, 1.2); } else h.big.release?.(); return; }
    if (h.kind === 'prop') {
      const o = h.p, up = p.mode === 'ground' ? Math.max(aim.y + 0.06, 0.05) : aim.y, s = (o.mass > 900 ? 34 : o.mass > 250 ? 48 : 62) * F; app.props.release(o, aim.x * s + p.vel.x, up * s + 1.5 + p.vel.y, aim.z * s + p.vel.z, o.long ? 0.6 : 5); o.causeT = -9; app.rep.tag(o, p.pos.x, p.pos.y, p.pos.z);
      app.hero.once(app.hero.first('throw_overhead', 'throw_one_hand'), 0.05, 1.7); app.audio?.whoosh(o.x, o.y, o.z, 1.2); app.cam.addShake(0.18);
      app.rep.report({ type: EV.PROPERTY, x: p.pos.x, y: p.pos.y, z: p.pos.z, method: 'throw', cause: o.cause, detail: { what: o.sp.tree ? 'tree' : 'street' } }); app.crowd.alarm(p.pos.x, p.pos.z, 32, 2);
      return;
    }
    if (h.kind === 'car') {
      const c = h.car, up = p.mode === 'ground' ? Math.max(aim.y + 0.1, 0.06) : aim.y, s = (c.big ? 30 : 46) * F; c.by = 'hero'; c.causeT = -9; app.rep.tag(c, p.pos.x, p.pos.y, p.pos.z);
      app.traffic.drop(c, aim.x * s + p.vel.x, up * s + 1.5 + p.vel.y, aim.z * s + p.vel.z, 1.6);
      app.hero.once(app.hero.first('throw_overhead', 'throw_one_hand'), 0.05, 1.7); app.audio?.whoosh(c.x, c.y, c.z, 1.4); app.cam.addShake(0.25);
      app.rep.report({ type: EV.PROPERTY, x: p.pos.x, y: p.pos.y, z: p.pos.z, method: 'throw', cause: c.cause, detail: { what: 'car' } }); app.crowd.alarm(p.pos.x, p.pos.z, 45, 2);
      return;
    }
    if (h.kind === 'person') {
      const ag = h.ag; this.held = h; if (app.sun?.ready(aim)) { this.held = null; return app.sun.throwIt(h); } this.held = null;
      const up = p.mode === 'ground' ? Math.max(aim.y, 0.12) : aim.y;
      app.crowd.release(ag);
      const s = 10 + (36 * F - 10) * pow;          /* a tap is a toss; holding the button puts his arm into it */
      app.crowd.knock(ag, aim.x * s + p.vel.x, up * s + (pow < 0.3 ? 2 : 3) + p.vel.y, aim.z * s + p.vel.z, { alive: true, by: 'hero', method: 'throw', spin: 2 + 6 * pow });
      app.hero.once(app.hero.first('throw_one_hand', 'wave'), 0.05, 1.6);
      app.crowd.alarm(p.pos.x, p.pos.z, pow < 0.3 ? 18 : 40, 2);          /* what it costs him is decided where they come down */
    }
  }

  // The small landing: everybody near stumbles, nobody is hurt, nothing breaks.
  stomp(x, y, z) {
    const app = this.app, R = 8; for (const ag of app.crowd.around(x, z, R).slice()) { if (this.held && this.held.ag === ag || ag.state === 5 || Math.abs(ag.y - y) > 2.5) continue; app.crowd.stagger(ag, x, z); }
    app.fx.ring(x, y, z, R);
  }
  // Who a shockwave landing at (x, y, z) would knock down or kill: the same test as shockwave() below.
  slamWho(x, y, z, power = 1) {
    const app = this.app, R = 15 * power, o = { hit: 0, civ: 0, kill: 0 };
    for (const ag of app.crowd.around(x, z, R)) {
      if (this.held && this.held.ag === ag || ag.state === 5 || ag.dead) continue; const d = Math.hypot(ag.x - x, ag.z - z) || 0.01;
      if (Math.abs(ag.y - y) > 2.5 || d >= R * 0.55 || (d > 1.5 && !app.solids.clear(x, y + 1.1, z, ag.x, ag.y + 1.2, ag.z))) continue;
      o.hit++; if (d < R * 0.3) o.kill++; if (!['thug', 'cuffed'].includes(ag.kind) && !ag.armed) o.civ++;
    }
    return o;
  }

  // A shockwave landing at (x, y, z): power 1 is an ordinary slam.
  shockwave(x, y, z, power = 1) {
    const app = this.app, crowd = app.crowd, W = app.skills.wave(); app.cameras?.hit(x, y, z, 9 * power); if (!app.skills.echo) app.skills.slammed(x, y, z, power);
    const R = 15 * power;
    let hurt = 0, killed = 0; const by = {};
    for (const ag of crowd.around(x, z, R).slice()) {
      if (this.held && this.held.ag === ag) continue;        // safe in his hand
      if (ag.state === 5 && !app.ragdolls.active.some(r => r.person === ag.id)) continue;
      const dx = ag.x - x, dz = ag.z - z, d = Math.hypot(dx, dz) || 0.01;
      if (Math.abs(ag.y - y) > 2.5 || d > R || (d > 1.5 && !app.solids.clear(x, y + 1.1, z, ag.x, ag.y + 1.2, ag.z))) continue;
      const k = 1 - d / R, th = ag.kind === 'thug'; if (!th && W.pass) { if (d < R * 0.6) crowd.stagger(ag, x, z); continue; }          /* it knows whom it is meant for */
      if (d < R * 0.55 || (th && W.soft)) {
        const dead = !W.soft && !W.mild && d < R * 0.3 && !(th && W.up), side = W.up ? 0.25 : W.soft ? 0.2 : 1;
        if (crowd.knock(ag, dx / d * (6 + 22 * k) * side, W.up && !W.soft ? W.up + 4 * k : (5 + 10 * k) * (W.soft ? 0.4 : 1), dz / d * (6 + 22 * k) * side, { dead, spin: W.soft ? 1 : 5, lie: W.soft || W.up ? 24 : undefined })) { if (W.kind && ag.flung) ag.flung.mild = true; const k = ag.kind || 'civilian', g = by[k] || (by[k] = [0, 0]); if (dead) { killed++; g[0]++; } else { hurt++; g[1]++; } }
      } else crowd.stagger(ag, x, z);
    }
    app.fx.ring(x, y, z, R * 1.15); app.rival?.shocked(x, y, z, R); app.conductor?.shocked(x, y, z, R); app.stadium?.foe?.shocked(x, y, z, R);
    if (W.glass) for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, q = R * (0.5 + 0.35 * (i % 3)); app.shops.shatter(x + Math.cos(a) * q, y + 1.4, z + Math.sin(a) * q, 3.4, Math.cos(a) * 14, 2, Math.sin(a) * 14, 'hero'); }
    app.debris.blast?.(x, y, z, R, 9 * power);
    if (!W.soft && app.skills.echo) { app.traffic.shock(x, y, z, R * 0.7, power * 0.6); app.props.blast(x, y, z, R, 0.3, { by: 'hero', breaks: false }); }          /* what stood loose fell over in the first wave */
    else if (!W.soft) { app.traffic.shock(x, y, z, R, power); app.props.blast(x, y, z, R, power * 0.8, { by: 'hero' }); }
    if (hurt || killed) { app.hits.swing({ kind: 'landing', what: `${hurt} knocked over${killed ? ', ' + killed + ' killed' : ''}` }); for (const k in by) app.rep.report({ type: EV.CIVILIAN_HURT, x, y, z, killed: by[k][0], hurt: by[k][1], method: 'shockwave', target: k, cause: app.rep.cause(x, y, z) }); }
    else app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'shockwave', cause: app.rep.cause(x, y, z), detail: { what: 'street' } });
  }

  // The stare has one target: whoever he looks at. A criminal loses his nerve, and the street knows whose side he is on.
  // An innocent person is simply frightened, and that is what the city remembers.
  _stare(dt, o, aim, firing, K) {
    const app = this.app, crowd = app.crowd, rep = app.rep, T = this.st || (this.st = { ag: null, hold: 0, idle: 0, scan: 0, wide: false, said: 0 });
    if (this.glow <= 0.45) { T.ag = null; T.hold = T.idle = 0; this.stareAt = null; return; }
    if ((T.scan -= dt) <= 0) { T.scan = 0.1; const t = crowd.stareTarget(o.x, o.y, o.z, aim.x, aim.y, aim.z, (firing ? 30 : 46) * K.presence, app.gfx?.camera?.position); if (t !== T.ag) { T.ag = t; T.hold = 0; T.wide = false; } }
    const ag = T.ag; this.stareAt = ag;
    if (!ag) {          /* eyes alight with nobody in them: in a crowd that is unsettling, if he keeps it up */
      if (firing || crowd.count(o.x, o.z, 16) < 4 || app.crimes.active.some(c => Math.hypot(c.x - o.x, c.z - o.z) < 45)) { T.idle = 0; return; }
      if ((T.idle += dt) > 5) { T.idle = -7; crowd.uneasy(o.x, o.z, 16); rep.nudge(-0.4, 0.8, 'kept his eyes glowing in a crowd'); } return;
    }
    T.hold += dt; T.idle = 0; app.paths.broken(ag, T.hold); const fresh = app.time - (ag.staredAt ?? -99) > 20;
    if (ag.kind === 'thug') {
      const need = (0.3 + ag.brave * 1.4) / (1 + rep.dread / 45) * (app.perks?.nerve || 1) * (app.skills.has('presence', 4) ? 0.5 : 1);          /* tough ones hold out longer; the more they have heard about him, the shorter */
      if (T.hold > need && fresh) { ag.staredAt = app.time; if (ag.brave > 0.93 && Math.random() < 0.3) { ag.panic = true; app.hud?.toast('Gunman', pickS(['He drops the gun, picks it up again, and drops it again.', '"I am not scared! I am NOT..." He is backing into a lamp post.'])); } ag.spooked = true; app.perks?.gaveUp(ag); crowd.sideWith(ag, o.x, o.z); if (app.time - T.said > 9) { T.said = app.time; const q = crowd.lineFor(ag); if (q) app.hud?.toast('Bystander', q); } }
      const all = app.skills.has('presence', 9); if (T.hold > need + (all ? 0 : 1.1) && !T.wide) { T.wide = true; for (const q of crowd.around(ag.x, ag.z, all ? 16 : 4.5)) if (q !== ag && q.kind === 'thug' && q.state === 8 && app.time - (q.staredAt ?? -99) > 20) { q.staredAt = app.time; q.spooked = true; } }
    } else if (fresh && T.hold > 0.3) {
      ag.staredAt = app.time; crowd.freeze(ag, o.x, o.z);
      rep.report({ type: EV.INTIMIDATE, x: ag.x, y: ag.y + 1, z: ag.z, hurt: 0, victim: ag, target: ag.kind || 'civilian', detail: { people: 1, who: ag.kind ? 'an officer' : 'a bystander' }, radius: 60 });
    }
  }

  // where the drawn beam ends: at what it hits, along the way his face points now
  _end() { const o = this.eyeMid.copy(this.eyeL).add(this.eyeR).multiplyScalar(0.5), d = GE.copy(this.hit).sub(o), l = d.length() || 1; d.multiplyScalar(1 / l); const f = this.app.hero.faceDir(GG), a = f.angleTo(d); if (a <= 0.22) return this.hit; return d.copy(f.lerp(d, 0.22 / a).normalize()).multiplyScalar(Math.min(l, 600)).add(o); }
  // Per rendered frame: put the glow and the beams where his eyes are now.
  frame() {
    const app = this.app;
    if (this.held) this._carry(); if (app.paths.also.length) app.paths.carry(Math.atan2(Math.sin(app.player.yaw), Math.cos(app.player.yaw))); this._fist();
    app.hero.eyes(this.eyeL, this.eyeR);
    app.fx.setEyes(this.eyeL, this.eyeR, this.glow);
    app.fx.wide.value = app.skills.is('heat', 5, 0) ? 3 : app.skills.is('heat', 5, 1) ? 0.45 : 1; app.fx.setBeam(this.firing ? this._end() : null, 1);
  }
}
