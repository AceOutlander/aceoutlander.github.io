// Vanguard: movement. Walks, runs at super speed, hovers and flies up to supersonic. Nearly nothing stops him:
// walls stop him only when he is slow; fast enough and he goes through them.
import * as THREE from 'three/webgpu';

export const MACH1 = 343;
const RADIUS = 0.55, HALF_H = 0.55;            // body sphere for collisions; centre height above the feet
const STROLL = 1.65, BRISK = 2.15, WALK = 5.2, SPRINT = 62;                 // ground speeds, m/s
const HOVER_SPEED = 26, CRUISE = 95, MAX_SPEED = 520;
const SMASH_SPEED = 38;                        // faster than this, walls break instead of stopping him

const v3 = () => new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Player {
  constructor(app) {
    this.app = app;
    this.pos = new THREE.Vector3(-64, 0, 48);  // feet
    this.prev = this.pos.clone();              // position one step ago
    this.view = this.pos.clone();              // position to draw at (between steps, for smooth motion at any frame rate)
    this.vel = v3();
    this.yaw = 0.6;                            // body heading (radians, 0 = facing -Z)
    this.pitch = 0; this.roll = 0;             // body attitude in flight (visual)
    this.mode = 'ground';                      // ground | air
    this.onGround = true;
    this.speed = 0;
    this.throttle = 0;                         // 0..1 boost build-up in the air
    this.supersonic = false;
    this.inside = null;                        // the building box he is currently passing through
    this.slam = null;                          // { t } while diving for a shockwave landing
    this.landTimer = 0;                        // landing pose time left
    this.stagger = 0;                          // seconds of being knocked off course (tank shells, the rival)
    this.fwd = new THREE.Vector3(0, 0, -1);    // unit vector he faces (with pitch in flight)
    this.aim = new THREE.Vector3(0, 0, -1);    // where the camera looks: heat vision and throws go this way
    this.takeoffT = 0;
    this._wish = v3(); this._tmp = v3(); this._n = v3();
    this.altitude = 0;
    this.listeners = {};
  }

  on(name, fn) { (this.listeners[name] || (this.listeners[name] = [])).push(fn); }
  emit(name, data) { for (const fn of this.listeners[name] || []) fn(data); }

  get centre() { return this._tmp.set(this.pos.x, this.pos.y + HALF_H, this.pos.z); }
  get mach() { return this.speed / MACH1; }

  teleport(x, y, z) { this.pos.set(x, y, z); this.prev.copy(this.pos); this.view.copy(this.pos); this.vel.set(0, 0, 0); this.mode = y > 0.2 ? 'air' : 'ground'; this.inside = null; this.slam = null; this.charge = null; }

  // alpha: how far the current frame is between the last two simulation steps
  interpolate(alpha) { this.view.lerpVectors(this.prev, this.pos, alpha); }

  step(dt, input, cam) {
    const solids = this.app.solids;
    this.prev.copy(this.pos);
    if (this.app.saga?.scene) { this.vel.set(0, 0, 0); this.speed = 0; return; }          /* saga.js stands him where he belongs */
    const move = input.move;
    // camera basis: forward on the ground plane and the full look direction
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), spi = Math.sin(cam.pitch);
    const lookX = -sy * cp, lookY = spi, lookZ = -cy * cp;          // where the camera looks
    const flatX = -sy, flatZ = -cy, rightX = cy, rightZ = -sy;
    this.aim.set(lookX, lookY, lookZ);
    const G = this.app.guard, gd = !!G?.on, boost = input.down('boost') && !gd;
    if (this.stagger > 0) this.stagger -= dt / (this.app.progress?.k.tough || 1);
    const TH = this.app.fort?.throne; if (TH?.on) return TH.steer(dt, input, this);          /* he sits */
    if (this.app.powers?.held?.kind === 'plane') return this.app.airliners.steer(dt, input, cam, this);      // he goes where the airliner goes
    const big = this.app.powers?.held?.kind === 'big' ? this.app.powers.held.big : null; if (big?.steer) return big.steer(dt, input, cam, this);

    // in the water? The bed is what holds him up there, not the surface (sim/water.js)
    const W = this.app.water, wet = this._wet(W); solids.sub = !!wet; try { this._move(dt, input, cam, wet, big, { move, lookX, lookY, lookZ, flatX, flatZ, rightX, rightZ, G, gd, boost }); } finally { solids.sub = false; }
  }
  // the water he is in or right over, kept for this step
  // On foot he jogs. With the walk key, among people who are at ease and under a roof he walks; under a roof the walk key makes him jog.
  _pace(dt, input) {
    if ((this._pcT = (this._pcT || 0) - dt) <= 0) {
      this._pcT = 0.25; const a = this.app, x = this.pos.x, y = this.pos.y + 0.5, z = this.pos.z, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); this.roofed = !!(a.shops?.roomAt(x, y, z) || a.penthouse?.inside(x, y, z) || (a.fort?.F.model?.lightAt(x, y, z) || 0) > 0.2);
      let n = 0; if (!this.roofed) for (const g of a.crowd.list) { const dx = g.x - x, dz = g.z - z; if (dx * dx + dz * dz < 30 && Math.abs(g.y - this.pos.y) < 2 && dx * fx + dz * fz > -1 && g.fear !== 1 && !g.enemy && !a.crowd.scaredOf?.(g)) n++; } this.throng = n >= (this.throng ? 4 : 6);
    }
    const key = input.down('walk'), w = this.roofed ? (key ? WALK : BRISK) : key || this.throng ? STROLL : WALK; this.pace = damp(this.pace ?? w, w, 5, dt); return this.pace;
  }
  _wet(W) { const w = W?.at(this.pos.x, this.pos.z, this.pos.y, this._ww || (this._ww = { y: 0, bed: 0, kind: '' })); this.water = w && this.pos.y < w.y + (this.mode === 'ground' ? 0.3 : -0.35) ? w : null; return w && this.pos.y < w.y + 3 + Math.max(0, -this.vel.y) * 0.03 ? w : null; }
  // the way he goes, but never further than lim from the way he looks
  _towards(go, look, lim) { return look + Math.max(-lim, Math.min(lim, angleDiff(go, look))); }
  // Flying with his eyes on something: his chest stays towards it, whichever way he goes. Forward he lies on his front, away from it on his back,
  // across it on his side, and never bent further than a neck and a back can make up for.
  _lookFly(dt, cam, hs) {
    const v = this.vel, sp = this.speed, go = hs > 2 ? Math.atan2(-v.x, -v.z) : cam.yaw; this.yaw = angleDamp(this.yaw, this._towards(go, cam.yaw, 0.6), 18, dt);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), h = Math.max(hs, 0.01), f = hs > 2 ? (v.x * fx + v.z * fz) / h : 1, s = hs > 2 ? (v.x * -fz + v.z * fx) / h : 0;
    const a = Math.min(1.15, Math.acos(Math.max(-1, Math.min(1, v.y / Math.max(sp, 0.01)))) * Math.min(1, sp / 45)), e = Math.asin(Math.max(-1, Math.min(1, this.aim.y))), sa = Math.sin(a), roll = -Math.asin(Math.max(-0.9, Math.min(0.9, s * sa))), pitch = Math.max(e - 1.2, Math.min(e + 1.0, Math.atan2(-f * sa, Math.cos(a))));
    this.pitch = damp(this.pitch, pitch, 9, dt); this.roll = damp(this.roll, roll, 7, dt);
  }
  _swim(dt, input, wet, v) {
    const { move, lookX, lookY, lookZ, rightX, rightZ, boost } = v, S0 = this.app.water, top = boost ? 34 * (this.app.progress?.k.speed || 1) : 6.5, up = (input.down('ascend') ? 1 : 0) - (input.down('descend') ? 1 : 0), high = this.pos.y > wet.y - 1.9, dive = !high || lookY < -0.45 || up < 0;
    const w = this._wish.set(lookX * move.y + rightX * move.x, (dive || lookY > 0.2 ? lookY * move.y : 0) + up, lookZ * move.y + rightZ * move.x), l = w.length(); if (l > 1) w.multiplyScalar(1 / l); w.multiplyScalar(top); const go = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / 5);
    if (high && !dive && w.y <= 0.01) w.y = Math.max(-6, Math.min(5, (wet.y - 1.5 + 0.42 * go + Math.sin(this.app.time * 1.7) * 0.05 - this.pos.y) * 4));          /* he floats, head and shoulders out, flatter when he swims */
    if (!high && !up && l < 0.1) w.y = 1.8;          /* let go, and he rises */
    const k = this.speed > 60 ? 2.4 : 3.2; this.vel.x = damp(this.vel.x, w.x, k, dt); this.vel.y = damp(this.vel.y, w.y, k + 1, dt); this.vel.z = damp(this.vel.z, w.z, k, dt);
    if ((input.pressed('ascend') && high) || (this.vel.y > 7 && this.pos.y > wet.y - 0.9)) {          /* out of the water and up */
      const f = Math.min(1, this.speed / 34); this.mode = 'air'; this.water = null; this.vel.y = Math.max(this.vel.y * 1.2, 11 + 14 * f); this.takeoffT = 0.5; S0.splash(this.pos.x, wet.y, this.pos.z, 1 + 1.4 * f, this.vel.x, this.vel.z); this.emit('takeoff', { speed: this.speed, water: true }); return; }
    const hs = Math.hypot(this.vel.x, this.vel.z), sp = this.vel.length(), lean = Math.min(1, sp / 4.5) * (this.app.powers?.looking ? 0.45 : 1); if (this.app.powers?.looking) this.yaw = angleDamp(this.yaw, this._towards(hs > 1 ? Math.atan2(-this.vel.x, -this.vel.z) : Math.atan2(-lookX, -lookZ), Math.atan2(-lookX, -lookZ), 0.7), 14, dt); else this.yaw = angleDamp(this.yaw, hs > 1 ? Math.atan2(-this.vel.x, -this.vel.z) : Math.atan2(-lookX, -lookZ), 6, dt); this.pitch = damp(this.pitch, lean * (-Math.PI / 2 + 0.16) + lean * Math.atan2(this.vel.y, Math.max(hs, 0.01)) * (high && !dive ? 0.2 : 1), 5, dt); this.roll = damp(this.roll, 0, 5, dt);
  }
  _move(dt, input, cam, wet, big, v) {
    const solids = this.app.solids, { move, lookX, lookY, lookZ, flatX, flatZ, rightX, rightZ, G, gd, boost } = v, depth = wet ? wet.y - wet.bed : 0;
    // fast enough, and the water carries him
    const run = this.skim; this.skim = !!wet && depth > 0.1 && boost && wet.kind !== 'pool' && this.app.skills?.has('speed', 7) && !this.slam && !input.down('descend') && this.takeoffT <= 0 && (this.mode === 'ground' || (this.mode === 'air' && this.vel.y < 0.5 && lookY < 0.12)) && Math.hypot(this.vel.x, this.vel.z) > 22 && this.pos.y < wet.y + 0.7 && this.pos.y > wet.y - (run ? 2 : 1.2);
    if (this.skim) { if (this.mode === 'air') { this.mode = 'ground'; this.throttle = 0; } this.pos.y = wet.y; this.vel.y = 0; if ((this.skT = (this.skT || 0) - dt) <= 0) { this.skT = 0.13; this.app.water.splash(this.pos.x, wet.y, this.pos.z, 0.32, this.vel.x * 0.4, this.vel.z * 0.4); } if (!run) this.app.skills._tell('skim', 'As long as he is fast enough, the water carries him.', 'Speed'); }
    if (wet && !this.skim && this.mode !== 'swim' && depth > 1.2 && this.pos.y < wet.y - (this.mode === 'air' ? 0.75 : 1.15) + (wet.kind === 'pool' && this.mode === 'ground' ? 3 : 0) && !this.app.powers?.held?.big && this.takeoffT <= 0) {          /* in he goes */
      const hard = -this.vel.y, big = !!this.slam?.big; if (this.mode === 'air' || wet.kind === 'pool') { this.app.water.splash(this.pos.x, wet.y, this.pos.z, Math.min(3, 0.7 + this.speed / 30 + (big ? 1.5 : 0)), this.vel.x, this.vel.z); if (hard > 20) this.app.cam.addShake(Math.min(0.7, hard / 120)); } this.mode = 'swim'; this.onGround = false; this.slam = null; this.charge = null; this.throttle = 0; this.vel.multiplyScalar(0.55); }
    else if (this.mode === 'swim' && (!wet || (depth < 1.05 && this.pos.y < wet.bed + 0.5))) { this.mode = wet || this.pos.y - solids.groundAt(this.pos.x, this.pos.z) < 0.8 ? 'ground' : 'air'; if (this.mode === 'ground') this.pos.y = solids.groundAt(this.pos.x, this.pos.z); }
    if (this.mode === 'swim') this._swim(dt, input, wet, v);
    else if (this.mode === 'ground') {
      const wade = wet && depth > 0.15 && this.pos.y < wet.y ? 1 - 0.55 * Math.min(1, depth / 1.2) : 1;
      const top = wade * (boost ? SPRINT * (this.app.skills?.has('speed', 8) ? 1.25 : 1) * (this.app.progress?.k.speed || 1) : gd ? WALK * 0.5 : this._pace(dt, input)) * (this.pep || 1);          /* a sponsor's drink: a short, small lift */
      const wx = (flatX * move.y + rightX * move.x) * top, wz = (flatZ * move.y + rightZ * move.x) * top;
      const k = boost ? 3.2 : 9;
      this.vel.x = damp(this.vel.x, wx, k, dt); this.vel.z = damp(this.vel.z, wz, k, dt);
      this.vel.y = 0;
      const lk = !gd && this.app.powers?.looking; if (gd) this.yaw = angleDamp(this.yaw, G.yaw, 16, dt); else if (lk) this.yaw = angleDamp(this.yaw, this._towards(Math.hypot(this.vel.x, this.vel.z) > 1 ? Math.atan2(-this.vel.x, -this.vel.z) : cam.yaw, cam.yaw, 0.7), 18, dt); else if (Math.hypot(wx, wz) > 0.3) { const y = angleDamp(this.yaw, Math.hypot(this.vel.x, this.vel.z) > 0.5 ? Math.atan2(-this.vel.x, -this.vel.z) : Math.atan2(-wx, -wz), 11, dt), d = angleDiff(y, this.yaw), m = 7.5 * dt; this.yaw += Math.max(-m, Math.min(m, d)); }          /* he turns, he does not spin */
      this.pitch = damp(this.pitch, 0, 10, dt); this.roll = damp(this.roll, 0, 10, dt);
      if (input.pressed('ascend')) {                 // take off
        this.mode = 'air'; this.onGround = false; this.vel.y = 9; this.takeoffT = 0.5;
        this.emit('takeoff', { speed: this.speed });
      }
    } else {
      // ---- flight ----
      const up = (input.down('ascend') ? 1 : 0) - (input.down('descend') ? 1 : 0);
      if (this.slam && this.slam.big && (input.pressed('block') || input.pressed('cancel'))) { this.slam = null; this.vel.y *= 0.2; this.emit('slamCancel', { dive: true }); }          /* he pulls out of the dive */
      if (this.slam) {
        // dive for a shockwave landing: straight down, faster and faster
        this.slam.t += dt;
        this.vel.x = damp(this.vel.x, 0, 3, dt); this.vel.z = damp(this.vel.z, 0, 3, dt);
        this.vel.y = Math.max(this.vel.y - 260 * dt, this.slam.big ? -230 : -75);
      } else {
        // throttle builds while boost is held and he is pushing forward; it bleeds off otherwise
        const pushing = boost && (move.y > 0.3 || (big && up > 0.5));          /* straight up with something heavy: Space and Shift are enough */
        this.throttle = Math.max(0, Math.min(1, this.throttle + (pushing ? dt / (this.app.skills?.has('speed', 4) ? 2.25 : 4.5) * (this.app.progress?.k.speed || 1) : -dt / 1.2)));
        const fast = (boost ? CRUISE + (MAX_SPEED * (this.app.progress?.k.speed || 1) - CRUISE) * this.throttle * this.throttle : gd ? HOVER_SPEED * 0.5 : HOVER_SPEED) * (this.pep || 1);
        const lim = big?.top || 1e9; const w = this._wish.set(
          lookX * move.y + rightX * move.x,
          lookY * move.y + up * 0.9,
          lookZ * move.y + rightZ * move.x);
        const wl = w.length();
        if (wl > 1) w.multiplyScalar(1 / wl);
        w.multiplyScalar(Math.min(fast, lim));
        if (!boost) w.y = lookY * move.y * Math.min(fast, lim) + up * Math.min(20, lim * 0.5);
        // quick to respond when slow, heavier when fast
        const SK = this.app.skills; if (this.wasBoost && !boost && this.speed > 60 && SK?.has('speed', 9)) { this.brake = 0.7; this.app.fx.ring(this.pos.x, this.pos.y, this.pos.z, 9); this.app.audio?.whoosh(this.pos.x, this.pos.y, this.pos.z, 1); } this.wasBoost = boost; if (this.brake > 0) this.brake -= dt;
        const k = this.stagger > 0 ? 0.4 : this.brake > 0 ? 11 : (this.speed > 150 ? SK?.has('speed', 6) ? 3.2 : 1.6 : (boost ? 2.4 : 4.5));
        this.vel.x = damp(this.vel.x, w.x, k, dt); this.vel.y = damp(this.vel.y, w.y, k, dt); this.vel.z = damp(this.vel.z, w.z, k, dt);
        this._slamKey(dt, input);
      }
      // body attitude: lean into the direction of travel, bank in turns
      const hs = Math.hypot(this.vel.x, this.vel.z);
      const targetYaw = hs > 2 ? Math.atan2(-this.vel.x, -this.vel.z) : cam.yaw;
      const prevYaw = this.yaw;
      const lk = !gd && this.app.powers?.looking; if (lk) this._lookFly(dt, cam, hs); else {
      this.yaw = angleDamp(this.yaw, gd ? G.yaw : this.speed > 14 ? targetYaw : cam.yaw, gd ? 16 : 7, dt);
      const turn = angleDiff(this.yaw, prevYaw) / Math.max(dt, 1e-4);
      const lean = Math.min(1, this.speed / 45) * (1 - 0.8 * (G?.k || 0));                                // 0 upright hover, 1 fully prone
      const climb = Math.atan2(this.vel.y, Math.max(hs, 0.01));
      this.pitch = damp(this.pitch, lean * (-Math.PI / 2 + 0.12) + lean * climb, 6, dt);
      this.roll = damp(this.roll, Math.max(-0.9, Math.min(0.9, -turn * 0.35 * lean - move.x * 0.25 * (1 - lean))), 5, dt);
      }
    }

    // ---- move and collide ----
    const speedBefore = this.vel.length();
    const pool = this.mode === 'swim' && wet?.kind === 'pool' ? this.app.penthouse : null;
    const steps = Math.max(1, Math.min(8, Math.ceil(speedBefore * dt / 0.45)));
    const sdt = dt / steps;
    const c = { x: 0, y: 0, z: 0 };
    // on foot at a shop door or in a shop he is as wide as a man, not as wide as a flying one: a door is only a metre across
    const shop = this.mode === 'ground' && speedBefore < 16 && !this.inside && this.pos.y < 3 ? this.app.shops?.tight(this.pos.x, this.pos.z, this) : null, RAD = shop ? 0.32 : RADIUS;
    if (shop) this.app.shops.guide(shop, this, dt);
    for (let i = 0; i < steps; i++) {
      this.pos.addScaledVector(this.vel, sdt);
      if (pool) { this._inPool(pool, wet); continue; }
      c.x = this.pos.x; c.y = this.pos.y + HALF_H; c.z = this.pos.z;
      if (this.inside && !pointInBox(c, this.inside, RADIUS)) { const b = solids.boxAt(c.x, c.y, c.z); if (b && b.ref === this.inside.ref) this.inside = b; }      // still in the same building
      if (this.inside && !pointInBox(c, this.inside, RADIUS)) {      // came out the other side
        this.emit('smash', { box: this.inside, x: c.x, y: c.y, z: c.z, nx: -this.vel.x / (speedBefore || 1), ny: 0, nz: -this.vel.z / (speedBefore || 1), speed: speedBefore, exit: true });
        this.inside = null;
      }
      solids.stride = this.mode === 'ground'; let hit = solids.resolveSphere(c, RAD, this.inside); solids.stride = false;
      // his head counts too: upright in the air, a ceiling stops him before it goes through
      if (this.mode === 'air' && this.speed < 16 && !this.inside) { const h = this._head || (this._head = { x: 0, y: 0, z: 0 }); h.x = c.x; h.y = c.y + 0.88; h.z = c.z; const y = h.y, up = solids.resolveSphere(h, 0.42, null); if (up && up.box && h.y < y - 1e-4 && up.ny < -0.5) { c.y += h.y - y; if (this.vel.y > 0) this.vel.y = 0; } }
      const car = this.app.traffic && c.y < 30 ? this.app.traffic.resolve(c, RADIUS, this) : null;
      if (car) {
        const vn = this.vel.x * car.nx + this.vel.y * car.ny + this.vel.z * car.nz;
        if (vn < 0) { this.vel.x -= car.nx * vn; this.vel.y -= car.ny * vn; this.vel.z -= car.nz * vn; }
        if (car.ny > 0.7 && this.mode === 'air' && this.takeoffT <= 0) this._land(-vn, null);
        if (hit && hit.ground) hit = null;
      }
      const prop = this.app.props ? this.app.props.resolve(c, RAD, this) : null;
      if (prop) {
        if (prop.vn < 0) { this.vel.x -= prop.nx * prop.vn; this.vel.y -= prop.ny * prop.vn; this.vel.z -= prop.nz * prop.vn; }
        if (prop.ny > 0.7 && this.mode === 'air' && this.takeoffT <= 0) this._land(-prop.vn, null);
      }
      const rail = c.y > 8 && c.y < 16 && Math.abs(c.x - this.app.railway.X) < 4 ? this.app.railway.resolve(c, RADIUS, this) : null; if (rail) { if (rail.vn < 0) { this.vel.x -= rail.nx * rail.vn; this.vel.y -= rail.ny * rail.vn; this.vel.z -= rail.nz * rail.vn; } if (rail.ny > 0.7 && this.mode === 'air' && this.takeoffT <= 0) this._land(-rail.vn, null); }
      if (hit && hit.box && hit.box.glass) {                          // a shop window: gives way unless he only walks into it
        const vn = this.vel.x * hit.nx + this.vel.y * hit.ny + this.vel.z * hit.nz, u = hit.box.ref.u;
        if (-vn > 7) { c.x -= hit.nx * hit.depth; c.y -= hit.ny * hit.depth; c.z -= hit.nz * hit.depth; this.app.shops.shatter(c.x, c.y, c.z, 1.5, this.vel.x, this.vel.y, this.vel.z, 'hero'); hit.box.off = true; this.app.physics.refresh(hit.box); void u; }
        else if (vn < 0) { this.vel.x -= hit.nx * vn; this.vel.y -= hit.ny * vn; this.vel.z -= hit.nz * vn; }
        hit = null;
      }
      if (hit && hit.box) {
        const vn = this.vel.x * hit.nx + this.vel.y * hit.ny + this.vel.z * hit.nz;      // negative when moving into it
        const breakable = hit.box.ref && hit.box.ref.type === 'building' && Math.abs(hit.ny) < 0.5 && !hit.box.rim;
        if (hit.box.rim && Math.abs(hit.ny) < 0.5 && vn < -0.3 && hit.box.maxY - this.pos.y < 1.7 && hit.box.maxY - this.pos.y > -0.05) {
          // a parapet in his way: he is over it in one step up, and carries on
          if (this.mode === 'ground') { this.mode = 'air'; this.onGround = false; this.takeoffT = 0.25; } this.vel.y = Math.max(this.vel.y, 1.2 + (hit.box.maxY - this.pos.y) * 3.2);
        } else if (-vn > SMASH_SPEED && breakable) {
          // through the wall: undo the push-out, lose some speed, remember the building so it is ignored until he leaves
          c.x -= hit.nx * hit.depth; c.y -= hit.ny * hit.depth; c.z -= hit.nz * hit.depth;
          this.inside = hit.box;
          this.vel.multiplyScalar(0.72);
          this.throttle *= 0.6;
          this.emit('smash', { box: hit.box, x: c.x, y: c.y, z: c.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, speed: -vn, exit: false });
        } else {
          if (vn < 0) { this.vel.x -= hit.nx * vn; this.vel.y -= hit.ny * vn; this.vel.z -= hit.nz * vn; }
          if (-vn > 9) this.emit('bump', { box: hit.box, x: c.x, y: c.y, z: c.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, speed: -vn });
          if (hit.ny > 0.7 && this.mode === 'air' && (this.vel.y <= 0.5 || this.slam)) this._land(-vn, hit.box);
        }
      } else if (hit && hit.ground) {
        const vn = this.vel.y;
        if (vn < 0) this.vel.y = 0;
        if (this.mode === 'air' && (this.takeoffT <= 0)) this._land(-vn, null);
      }
      this.pos.set(c.x, c.y - HALF_H, c.z);
    }
    if (this.takeoffT > 0) this.takeoffT -= dt;
    if (this.landTimer > 0) this.landTimer -= dt;

    // coming down on a tiled house roof: the tiles stop him, not the flat box under them
    if (this.mode === 'air') { const hr = solids.roofAt(this.pos.x, this.pos.z); if (hr !== null && this.pos.y < hr && this.pos.y > hr - 1.3) { this.pos.y = hr; if (this.vel.y < 0) { const v = -this.vel.y; this.vel.y = 0; if (this.takeoffT <= 0) this._land(v, null); } } }
    // hanging a hand's width over something with nothing to do: he puts his feet down
    if (this.mode === 'air' && this.takeoffT <= 0 && !this.slam && this.speed < 1.5 && !input.down('ascend') && !this.app.powers?.held) { const lo = solids.raycast(this.pos.x, this.pos.y + 0.4, this.pos.z, 0, -1, 0, 1.0, this._ray2 || (this._ray2 = {})); if (lo && this.pos.y - lo.y < 0.6 && (this.lowT = (this.lowT || 0) + dt) > 0.5) { this.lowT = 0; this.pos.y = lo.ground ? solids.groundAt(this.pos.x, this.pos.z) : lo.y; this._land(1.2, lo.box || null); } else if (!lo) this.lowT = 0; } else this.lowT = 0;
    // standing on a roof or the ground? step off an edge and he simply hovers
    this.altitude = this.pos.y - solids.groundAt(this.pos.x, this.pos.z);
    if (this.skim && this.mode === 'ground') { this.pos.y = wet.y; this.onGround = true; }
    else if (this.mode === 'ground') {
      const below = solids.raycast(this.pos.x, this.pos.y + 0.6, this.pos.z, 0, -1, 0, 1.2, this._ray || (this._ray = {}));
      let roof = this.app.traffic ? this.app.traffic.topAt(this.pos.x, this.pos.z, this.pos.y) : null; const top = this.app.props ? this.app.props.topAt(this.pos.x, this.pos.z, this.pos.y) : null; if (top !== null && (roof === null || top > roof)) roof = top; if (roof === null) roof = this.app.railway.topAt(this.pos.x, this.pos.z, this.pos.y);
      { const hr = solids.roofAt(this.pos.x, this.pos.z); if (hr !== null && this.pos.y > hr - 0.8 && (roof === null || hr > roof)) roof = hr; }          /* the tiles of a house roof, slope and all */
      if (roof !== null && (!below || below.ground || roof > below.y)) { this.pos.y = roof; this.onGround = true; }
      else if (solids.groundAt(this.pos.x, this.pos.z) - solids.groundY > 0.2 && (!below || below.ground) && this.pos.y - solids.groundAt(this.pos.x, this.pos.z) < 1.1) { const gy = solids.groundAt(this.pos.x, this.pos.z); this.pos.y = damp(this.pos.y, gy, this.pos.y > gy ? 14 : 24, dt); this.onGround = true; }
      else if (!below) { this.mode = 'air'; this.onGround = false; }
      else { this.pos.y = below.ground ? solids.groundAt(this.pos.x, this.pos.z) : below.box?.step ? damp(this.pos.y, below.y, this.pos.y > below.y ? 14 : 22, dt) : below.y; this.onGround = true; }
    }

    const sp = this.vel.length();
    const wasSuper = this.supersonic;
    this.supersonic = sp > MACH1 * (wasSuper ? 0.94 : 1.0);
    if (this.supersonic && !wasSuper) this.emit('sonicBoom', { x: this.pos.x, y: this.pos.y, z: this.pos.z, altitude: this.altitude });
    this.speed = sp;
    const cpitch = Math.cos(this.pitch);
    this.fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    if (this.mode === 'air' && sp > 3) this.fwd.copy(this.vel).multiplyScalar(1 / sp);
  }

  // The pool is a basin let into the roof: its walls and floor hold him, and pushing on at the edge he climbs out.
  _inPool(H, wet) {
    const q = H.poolRect, l = H.local(this.pos.x, this.pos.y, this.pos.z), m = 0.35, x = Math.max(q.x0 + m, Math.min(q.x1 - m, l[0])), z = Math.max(q.z0 + m, Math.min(q.z1 - m, l[2])), out = Math.hypot(l[0] - x, l[2] - z); this.pos.y = Math.max(wet.bed + 0.05, this.pos.y);
    this.edgeT = out > 0.004 && this.pos.y > wet.y - 1.75 && this.speed > 0.8 ? (this.edgeT || 0) + 1 / 60 : 0; if (this.edgeT > 0.45) { this.edgeT = 0; const e = H.world(l[0] + Math.sign(l[0] - x) * 0.75, 0, l[2] + Math.sign(l[2] - z) * 0.75); this.pos.set(e[0], e[1] + 0.02, e[2]); this.mode = 'ground'; this.water = null; this.app.water.splash(e[0], wet.y, e[2], 0.5); return; } if (out > 0.001) { const e = H.world(x, l[1], z); this.pos.x = e[0]; this.pos.z = e[2]; }
  }

  // The landing key. A tap is the small, safe landing: people stumble and nobody is hurt. Held for half a second it charges the
  // shockwave, and letting go drops him; Block (or Backspace) calls it off.
  _slamKey(dt, input) {
    const c = this.charge;
    if (!c) { if (input.pressed('slam') && this.altitude > 6) this.charge = { t: 0 }; return; }
    if (input.pressed('block') || input.pressed('cancel')) { this.charge = null; this.emit('slamCancel', {}); return; }
    c.t += this.app.skills?.has('shock', 4) ? dt * 2 : dt; if (input.down('slam')) return;
    const big = c.t >= 0.5; this.charge = null; if (this.altitude > 6) { this.slam = { t: 0, from: this.pos.y, big }; this.emit('slamStart', { big }); }
  }

  _land(impact, box) {
    const slam = this.slam;
    this.slam = null; this.charge = null;
    this.mode = 'ground'; this.onGround = true;
    this.throttle = 0;
    const hard = slam ? (slam.big ? Math.max(impact, 60) : Math.min(Math.max(impact, 18), 24)) : impact;
    this.vel.set(slam ? 0 : this.vel.x * 0.4, 0, slam ? 0 : this.vel.z * 0.4);
    this.landTimer = hard > 25 ? 0.7 : 0.25;
    this.emit('land', { x: this.pos.x, y: this.pos.y, z: this.pos.z, impact: hard, slam: !!slam, big: !!(slam && slam.big), box });
  }
}

function pointInBox(p, b, pad) {
  return p.x > b.minX - pad && p.x < b.maxX + pad && p.y > b.minY - pad && p.y < b.maxY + pad && p.z > b.minZ - pad && p.z < b.maxZ + pad;
}
function angleDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function angleDamp(a, b, k, dt) { return a + angleDiff(b, a) * (1 - Math.exp(-k * dt)); }

// Third-person camera: orbits the hero, pulls back and widens with speed, stays out of walls, shakes on impacts.
export class ChaseCamera {
  constructor(app) {
    this.app = app;
    this.yaw = 0.6; this.pitch = -0.05;
    this.dist = 5; this.fov = 62;
    this.shake = 0; this.shakeT = 0;
    this.pos = new THREE.Vector3(); this.target = new THREE.Vector3();
    this._ray = {};
    this.zoom = 1;
  }

  addShake(a) { this.shake = Math.min(1.6, this.shake + a); }

  update(dt, input, player, camera) {
    this.yaw -= input.look.x;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - input.look.y));
    this.app.solids.sub = player.mode === 'swim'; try { this._chase(dt, input, player, camera); } finally { this.app.solids.sub = false; }
  }
  _chase(dt, input, player, camera) {
    const sp = player.speed;
    const fast = Math.min(1, sp / 300);
    const wantDist = (player.mode === 'air' ? 5.6 : 4.4) + fast * 3.2;
    const load = (k => k === 'plane' ? 7.5 : k === 'big' ? this.app.powers.held.big.load || 0 : k === 'car' ? 1 : k === 'prop' && this.app.powers.held.p.long ? 0.9 : 0)(this.app.powers?.held?.kind); this.load = (this.load || 0) + (load - (this.load || 0)) * (1 - Math.exp(-4 * dt));
    this.dist += (wantDist + this.load * 3.4 - this.dist) * (1 - Math.exp(-3 * dt));
    const wantFov = 62 + Math.min(1, sp / 380) * 22;
    this.fov += (wantFov - this.fov) * (1 - Math.exp(-3.5 * dt));
    // look-at point: above the hips, shifted a little to the right so he does not block the view
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp_ = Math.sin(this.pitch);
    const pv = player.view;
    const tx = pv.x + cy * 0.55, ty = pv.y + 1.45 + (player.mode === 'air' ? 0.15 : 0) + (this.load > 1.2 ? -this.load * 0.5 : this.load * 0.5), tz = pv.z - sy * 0.55;
    const k = 1 - Math.exp(-14 * dt);
    this.target.x += (tx - this.target.x) * k; this.target.y += (ty - this.target.y) * k; this.target.z += (tz - this.target.z) * k;
    // never fall more than a short way behind, however fast he goes
    const lx = this.target.x - tx, ly = this.target.y - ty, lz = this.target.z - tz, ll = Math.hypot(lx, ly, lz), maxLag = 0.9 + fast * 1.6;
    if (ll > maxLag) { const s = maxLag / ll; this.target.set(tx + lx * s, ty + ly * s, tz + lz * s); }
    // the point it turns around stays on his side of walls and ceilings
    { const ox = pv.x, oy = pv.y + 1.05, oz = pv.z, ex = this.target.x - ox, ey = this.target.y - oy, ez = this.target.z - oz, l = Math.hypot(ex, ey, ez); if (l > 0.01 && l < 6) { const h = this.app.solids.raycast(ox, oy, oz, ex / l, ey / l, ez / l, l + 0.22, this._ray, player.inside); if (h) { const s = Math.max(0, h.t - 0.22) / l; this.target.set(ox + ex * s, oy + ey * s, oz + ez * s); } } }
    // camera sits behind the look direction
    let dx = sy * cp, dy = -sp_, dz = cy * cp;
    let d = this.dist * this.zoom;
    const hit = this.app.solids.raycast(this.target.x, this.target.y, this.target.z, dx, dy, dz, d + 0.4, this._ray, player.inside);
    if (hit) d = Math.max(0.6, hit.t - 0.35);
    // in a shop: out through the window or the door is fine, through the wall above them is not
    { const S = this.app.shops, u = S?.roomAt?.(pv.x, pv.y + 0.6, pv.z); if (u) { const o0 = S.local(u, this.target.x, this.target.z)[1], o1 = S.local(u, this.target.x + dx * d, this.target.z + dz * d)[1], lim = -0.42; if (o1 > lim && o1 > o0 + 1e-3) { const t = Math.max(0, (lim - o0) / (o1 - o0)) * d; if (this.target.y + dy * t > 2.9) d = Math.max(0.35, Math.min(d, t)); } } }
    this.pos.set(this.target.x + dx * d, this.target.y + dy * d, this.target.z + dz * d);
    { const W = this.app.water, w = W?.at(this.pos.x, this.pos.z, this.pos.y), hw = player.mode === 'swim' ? player.water : null, low = hw && pv.y + 1.5 < hw.y - 0.35; if (w && w.kind !== 'pool') { if (low) this.pos.y = Math.max(w.bed + 0.4, Math.min(w.y - 0.3, this.pos.y)); else if (this.pos.y < w.y + 0.35) this.pos.y = w.y + 0.35; } else if (this.pos.y < 0.25 && !w) this.pos.y = Math.max(this.pos.y, Math.min(0.25, this.app.solids.groundAt(this.pos.x, this.pos.z) + 0.25)); }
    // a car in the way: over its roof, not through it, and high enough to see him behind it
    let lift = 0; const T = this.app.traffic; if (T && this.pos.y < 6 && !player.inside) for (const c of T.cars) { if (c.dead || Math.abs(c.x - this.pos.x) > 7 || Math.abs(c.z - this.pos.z) > 7 || this.app.powers?.held?.c === c) continue; const L = T.toLocal(c, this.pos.x, this.pos.y, this.pos.z, this._w || (this._w = new THREE.Vector3())); if (Math.abs(L.x) < c.hw + 0.45 && L.z > c.z0 - 0.45 && L.z < c.z1 + 0.45 && L.y < c.h + 0.55 && L.y > -1) lift = Math.max(lift, c.h + 0.55 - L.y);
      const cxl = L.x, cyl = L.y, czl = L.z, H = T.toLocal(c, pv.x, pv.y + 1.15, pv.z, this._w), hx = c.hw + 0.05; let t0 = 0, t1 = 1; for (const [o, e, lo, hi] of [[H.x, cxl - H.x, -hx, hx], [H.z, czl - H.z, c.z0 * 0.9, c.z1 * 0.72]]) { if (Math.abs(e) < 1e-4) { if (o < lo || o > hi) t1 = -1; continue; } const a = (lo - o) / e, b = (hi - o) / e; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t0 < t1 && t0 > 0.02) { const roof = c.h + 0.12, need = Math.max(H.y + (roof - H.y) / t0, 0); if (need > cyl) lift = Math.max(lift, Math.min(2.1, need - cyl)); } }
    // the same for cabinets, bins and boxes on the pavement
    const PR = this.app.props; if (PR && this.pos.y < 6 && !player.inside) for (const c of PR.near((this.pos.x + pv.x) / 2, (this.pos.z + pv.z) / 2, 3.2, this._np || (this._np = []))) {
      if (c.pole || c.sp.flat || c.deco || c.hi < 0.9 || c.hi > 2.3 || c.x1 - c.x0 < 0.4 || this.app.powers?.held?.p === c) continue; const L = PR.local(c, this.pos.x, this.pos.y, this.pos.z, this._w || (this._w = new THREE.Vector3())), cx = L.x, cy = L.y, cz = L.z, H = PR.local(c, pv.x, pv.y + 1.15, pv.z, this._w); let t0 = 0, t1 = 1;
      for (const [o, e, lo, hi] of [[H.x, cx - H.x, c.x0 - 0.12, c.x1 + 0.12], [H.z, cz - H.z, c.z0 - 0.12, c.z1 + 0.12]]) { if (Math.abs(e) < 1e-4) { if (o < lo || o > hi) t1 = -1; continue; } const a = (lo - o) / e, b = (hi - o) / e; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t0 < t1 && t0 > 0.02) { const need = H.y + (c.hi + 0.14 - H.y) / t0; if (need > cy) lift = Math.max(lift, Math.min(1.7, need - cy)); } }
    this.lift = (this.lift || 0) + (lift - (this.lift || 0)) * (1 - Math.exp(-(lift > (this.lift || 0) ? 12 : 4) * dt)); if (this.lift > 0.01) { const h = this.app.solids.raycast(this.pos.x, this.pos.y, this.pos.z, 0, 1, 0, this.lift + 0.3, this._ray, player.inside); this.pos.y += h ? Math.max(0, Math.min(this.lift, h.t - 0.3)) : this.lift; }
    this.close = d;
    camera.position.copy(this.pos);
    if (this.shake > 0.001) {
      this.shakeT += dt * 38;
      const a = this.shake * this.shake * 0.5;
      camera.position.x += Math.sin(this.shakeT * 1.3) * a * 0.22;
      camera.position.y += Math.sin(this.shakeT * 1.7 + 1.1) * a * 0.22;
      this.shake *= Math.exp(-3.2 * dt);
    }
    // high speed: a constant small tremble
    if (sp > 200) {
      const a = Math.min(1, (sp - 200) / 250) * 0.03;
      camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a;
    }
    camera.lookAt(this.target.x - dx * 30, this.target.y - dy * 30, this.target.z - dz * 30);
    if (Math.abs(camera.fov - this.fov) > 0.01) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
  }
}
