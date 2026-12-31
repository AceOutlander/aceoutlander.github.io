// The sound of the place he is in: wind by speed, height and the walls around him; the bed of each district; engines,
// sirens and alarms that pass with a doppler shift; crowds, footsteps, fires, water. Runs on the mixer in audio.js.
import { S } from '../sim/crowd.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), C = 343;
const FEMALE = 1;

export class SoundWorld {
  constructor(A) {
    this.A = A; this.app = A.app; this.ctx = A.ctx; this.t = 0; this.tick = 0;
    this.loops = new Map();        // key -> placed looping voice
    this.beds = new Map(); this.lv = { x: 0, y: 0, z: 0 }; this.lp = null;
    this.space = { near: 40, encl: 0, up: 0, indoor: 0, l: 60, r: 60 }; this.calmT = 200; this.stepD = 0; this.npc = new Map(); this.farT = 8; this.gust = 0; this.gustT = 0; this.swishT = 0; this.wasNear = 60; this.sources = []; this._r = {};
  }

  // ---- placed loops: whoever wants one asks again every tick; the loudest get a voice, the others fade out ----
  // o: { gain, rate, ref, x,y,z, vx,vy,vz, roll, wet, lp }
  want(key, name, o) { o.key = key; o.name = name; const c = this.app.gfx.camera.position, d = Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z); o.d = d; o.loud = (o.gain || 1) * (o.ref || 6) / Math.max(o.ref || 6, d) * (this.loops.has(key) ? 1.25 : 1); if (o.loud > 0.004) this._want.push(o); }

  _apply(dt) {
    const W = this._want, A = this.A, ctx = this.ctx, t = ctx.currentTime, max = A.maxLoops; W.sort((a, b) => b.loud - a.loud); const keep = new Set();
    for (let i = 0; i < W.length && keep.size < max; i++) {
      const o = W[i]; let v = this.loops.get(o.key); if (v && v.name !== o.name) { this._drop(o.key, v); v = null; }
      if (!v) { const b = A.bank.get(o.name) || A.fallback(o.name); if (!b) continue; v = this._voice(o.name, b, o); this.loops.set(o.key, v); }
      keep.add(o.key); const c = this.app.gfx.camera.position, d = Math.max(0.5, o.d);
      // doppler: how fast source and listener approach each other
      const ux = (c.x - o.x) / d, uy = (c.y - o.y) / d, uz = (c.z - o.z) / d, vs = (o.vx || 0) * ux + (o.vy || 0) * uy + (o.vz || 0) * uz, vl = this.lv.x * ux + this.lv.y * uy + this.lv.z * uz;
      const dop = clamp((C - clamp(vl, -C, C * 0.75)) / (C - clamp(vs, -C, C * 0.75)), 0.35, 2.2);
      v.src.playbackRate.setTargetAtTime((o.rate || 1) * dop, t, 0.06); v.g.gain.setTargetAtTime((o.gain ?? 1) * A.trim(o.name), t, v.fresh ? 0.12 : 0.09); v.fresh = false;
      const px = v.pn; px.positionX.setTargetAtTime(o.x, t, 0.05); px.positionY.setTargetAtTime(o.y, t, 0.05); px.positionZ.setTargetAtTime(o.z, t, 0.05);
      if ((this.tick + v.n) % 3 === 0) { const occ = o.d < 160 ? A.occluded(o.x, o.y, o.z) : 0; v.f.frequency.setTargetAtTime(Math.min(o.lp || 20000, A.air(d)) * (occ ? 0.22 : 1) + 120, t, 0.18); v.occ.gain.setTargetAtTime(occ ? 0.5 : 1, t, 0.18); }
    }
    for (const [k, v] of this.loops) if (!keep.has(k)) this._drop(k, v);
    this._want.length = 0; void dt;
  }
  _voice(name, buffer, o) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), occ = ctx.createGain(), pn = this.A._panner(o.x, o.y, o.z, o.ref || 6, o.roll || 1.1); src.buffer = buffer; src.loop = true; f.type = 'lowpass'; f.frequency.value = 6000; f.Q.value = 0.3; g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(occ); occ.connect(pn); pn.connect(this.A.sfxOut); const w = ctx.createGain(); w.gain.value = o.wet ?? 0.18; pn.connect(w); w.connect(this.A.echo); src.start(0, (o.from ?? Math.random() * buffer.duration) % buffer.duration);
    return { name, src, f, g, occ, pn, w, n: Math.floor(Math.random() * 3), fresh: true };
  }
  _drop(k, v) { this.loops.delete(k); const t = this.ctx.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.1); v.src.stop(t + 0.6); v.src.onended = () => { v.src.disconnect(); v.pn.disconnect(); v.w.disconnect(); }; }

  // ---- beds: stereo loops that are everywhere ----
  bed(name, gain, k = 0.8, rate = 1, bus = this.A.ambOut) {
    let b = this.beds.get(name); const t = this.ctx.currentTime;
    if (!b) { if (gain < 0.004) return; const buf = this.A.bank.get(name) || this.A.fallback(name); if (!buf) return; const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); src.buffer = buf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.3; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(bus); src.start(0, Math.random() * buf.duration); this.beds.set(name, b = { src, f, g, idle: 0, trim: this.A.trim(name), real: this.A.bank.has(name) }); }
    if (!b.real && this.A.bank.has(name)) { b.src.stop(t + 0.2); this.beds.delete(name); return; }              // the recording has arrived
    b.g.gain.setTargetAtTime(gain * b.trim, t, k); b.src.playbackRate.setTargetAtTime(rate, t, 0.2);
    if (gain < 0.004) { if (++b.idle > 240) { b.src.stop(); b.g.disconnect(); this.beds.delete(name); } } else b.idle = 0;
    return b;
  }

  // the walls around the listener: how close, how much sky, and how far the nearest ones left and right (for the echo)
  _probe(cp, e) {
    const S0 = this.app.solids, o = this._r, sp = this.space; let sum = 0, near = 90; const fx = -e[8], fz = -e[10], l = Math.hypot(fx, fz) || 1, a0 = Math.atan2(fx / l, fz / l); let L = 90, R = 90;
    for (let i = 0; i < 8; i++) { const a = a0 + i / 8 * Math.PI * 2 + 0.2, h = S0.raycast(cp.x, cp.y, cp.z, Math.sin(a), 0, Math.cos(a), 90, o), d = h && !h.ground ? h.t : 90; sum += 1 - d / 90; near = Math.min(near, d); if (i === 2) L = d; if (i === 6) R = d; }
    sp.near = near; sp.encl = sum / 8; sp.l = L; sp.r = R; sp.indoor = this.app.shops?.roomAt(cp.x, Math.max(0.6, cp.y - 0.6), cp.z) || this.app.penthouse?.inside(cp.x, cp.y, cp.z) ? 1 : 0;
  }

  // what the ground under a point is made of, for footsteps and landings
  surface(x, y, z) {
    const app = this.app, flat = y < 1.2 || (app.solids.terrain && Math.abs(y - app.solids.groundAt(x, z)) < 0.5); for (const M of app.solids.mounds) if (!M.ground && x > M.x0 && x < M.x1 && z > M.z0 && z < M.z1 && app.solids.moundAt(x, z) > 0.2) return 'gravel';
    if (app.shops?.roomAt(x, y + 0.5, z)) return 'tile';
    if (app.traffic && app.traffic.topAt(x, z, y) !== null && y > 0.6) return 'metal';
    if (flat && app.landUse) { const u = app.landUse(x, z); return u === 'water' ? 'grass' : u; }
    if (y < 1.2) for (const b of app.city.blocks) if (b.park && x > b.x0 + 5 && x < b.x1 - 5 && z > b.z0 + 5 && z < b.z1 - 5) return 'grass';
    return 'concrete';
  }

  update(dt, cp, e, paused) {
    const A = this.A, app = this.app, ctx = this.ctx, t = ctx.currentTime, p = app.player; this._want = this._want || [];
    // the listener's own speed
    if (this.lp && dt > 0) { const x = (cp.x - this.lp.x) / dt, y = (cp.y - this.lp.y) / dt, z = (cp.z - this.lp.z) / dt; if (x * x + y * y + z * z < 1e6) { const k = Math.min(1, dt * 8); this.lv.x += (x - this.lv.x) * k; this.lv.y += (y - this.lv.y) * k; this.lv.z += (z - this.lv.z) * k; } }
    this.lp = { x: cp.x, y: cp.y, z: cp.z }; if (paused) return;
    this.t += dt; this.tick++;
    if (this.tick % 12 === 1) this._probe(cp, e); const sp = this.space;
    const speed = p.speed, alt = Math.max(0, cp.y), s1 = clamp(speed / 110, 0, 1), s2 = clamp((speed - 60) / 280, 0, 1), high = clamp((alt - 30) / 350, 0, 1), street = clamp(1 - (alt - 12) / 170, 0, 1), out = 1 - sp.indoor;
    // gusts, so that no wind ever stands still
    this.gustT -= dt; if (this.gustT <= 0) { this.gustT = 1.5 + Math.random() * 4; this.gustTo = 0.45 + Math.random() * 0.9; } this.gust += ((this.gustTo || 1) - this.gust) * Math.min(1, dt * 0.7); const gu = this.gust, rain = app.weather?.rain || 0, night = app.sky?.night || 0;
    this.bed('wind_soft', out * (0.06 + high * 0.5 + rain * 0.1) * gu * (1 - s1 * 0.5), 0.5, 0.92 + high * 0.1);
    this.bed('wind_strong', out * (Math.pow(s1, 0.8) * 0.95 + high * 0.28 * gu) * (1 - s2 * 0.35), 0.18, 0.85 + s1 * 0.35);
    this.bed('wind_rush', out * Math.pow(clamp((speed - 25) / 200, 0, 1), 1.1) * 1.15, 0.12, 0.9 + s2 * 0.45);
    // between buildings the wind finds a voice
    const canyon = clamp((22 - sp.near) / 20, 0, 1) * sp.encl; this.bed('wind_howl', out * canyon * (clamp((alt - 14) / 70, 0, 1) * 0.4 * gu + s1 * 0.75), 0.25, 0.85 + s1 * 0.4);
    // a wall or a tower going by at speed: the air slaps back
    this.swishT -= dt; if (speed > 38 && this.swishT <= 0 && this.wasNear > 14 && sp.near < 11) { this.swishT = 0.35; const side = sp.l < sp.r ? 1 : -1; A.play('whoosh', cp.x + e[0] * side * -5, cp.y, cp.z + e[2] * side * -5, { gain: 0.35 + s1 * 0.5, rate: 0.9 + s1 * 0.5, ref: 9, dry: true }) || 0; } this.wasNear = sp.near;

    // how long it has been quiet
    const threat = app.escalation?.threat || 0; this.calmT = threat > 18 || app.escalation?.quiet < 4 && threat > 6 ? 0 : this.calmT + dt; const life = clamp(this.calmT / 60, 0.25, 1);
    // district beds
    const D = app.districtMix ? app.districtMix(cp.x, cp.z) : this._mix(cp.x, cp.z), sm = street * (1 - s1 * 0.75) * (sp.indoor ? 0.16 : 1);
    for (const k of ['downtown', 'shopping', 'quiet', 'harbour', 'park', 'industrial', 'suburb', 'airport']) { const w = D[k] || 0, voices = k === 'shopping' || k === 'downtown'; this.bed('bed_' + k, w * sm * (voices ? life : 1) * (1 - night * (k === 'park' || k === 'suburb' || k === 'shopping' ? 0.85 : 0.45)) * 0.75, 1.2); }
    this.bed('bed_night', night * sm * 0.7, 1.5); this.bed('bed_crickets', night * sm * ((D.park || 0) + (D.suburb || 0)) * 0.5, 1.5);
    this.bed('bed_high', out * (1 - street) * clamp(1 - (alt - 250) / 700, 0.12, 1) * 0.6 * (1 - s1 * 0.7), 1);
    this.bed('bed_rain', rain * (sp.indoor ? 0.25 : 1) * (0.5 + street * 0.5) * (1 - s1 * 0.4) * 0.9, 0.8);
    this.bed('bed_interior', sp.indoor * life * 0.6, 0.25); this.bed('bed_hum', sp.indoor * 0.35, 0.25);
    // indoors the street is behind glass
    A.muffle.frequency.setTargetAtTime(sp.indoor && !A.app.phone?.isOpen ? 1100 : A.app.mistIn > 0.05 ? 20000 * Math.pow(0.075, Math.min(1, A.app.mistIn * 1.4)) : 20000, t, 0.12); A.setSpace(sp);

    if (this.tick % 2 === 0) { this._sources(cp, speed); this._apply(dt); }
    this._steps(dt, p, cp); this._far(dt, cp, life, street, threat);
  }

  _mix(x, z) { let park = 0; for (const b of this.app.city.blocks) if (b.park) { const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1); park = Math.max(park, 1 - Math.hypot(dx, dz) / 60); } return { downtown: 1 - park * 0.7, shopping: 0.4 * (1 - park), park }; }

  _sources(cp, speed) {
    const app = this.app, A = this.A;
    // cars: engine by revs, tyres by speed
    const cars = []; for (const c of app.traffic.cars) { if (c.burnt >= 1) continue; const d2 = (c.x - cp.x) ** 2 + (c.z - cp.z) ** 2 + (cp.y - c.y) ** 2; if (d2 < 95 * 95 && (c.mode === 0 || c.siren)) cars.push([d2, c]); if (c.alarmT > 0 && d2 < 170 * 170 && A.bank.has('alarm')) this.want('al' + c.id, 'alarm_' + (1 + Math.floor(c.r * 2.99)), { x: c.x, y: 1, z: c.z, gain: 0.55, ref: 7, wet: 0.4 }); if (c.siren && d2 < 900 * 900) this.want('si' + c.id, c.sirenKind || (c.r < 0.5 ? 'siren_wail' : 'siren_yelp'), { x: c.x, y: 1.6, z: c.z, vx: Math.sin(c.yaw) * c.v, vz: Math.cos(c.yaw) * c.v, gain: 0.8, ref: 14, roll: 0.9, wet: 0.5 }); }
    cars.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(9, cars.length); i++) {
      const c = cars[i][1], v = Math.abs(c.v), vx = Math.sin(c.yaw) * v, vz = Math.cos(c.yaw) * v, load = clamp(0.5 + c.acc * 0.22, 0.15, 1), gear = v < 5 ? v / 5 : v < 10 ? (v - 5) / 5 * 0.6 + 0.3 : (v - 10) / 8 * 0.5 + 0.35, big = c.big, own = 0.9 + c.r * 0.22;
      const name = big ? 'eng_truck' : v < 0.6 && c.acc < 0.3 ? 'eng_idle' : v < 6 ? 'eng_low' : 'eng_mid';
      this.want('en' + c.id, name, { x: c.x, y: 0.6, z: c.z, vx, vz, rate: (name === 'eng_idle' ? 1 : (big ? 0.75 : 0.8) + clamp(gear, 0, 1) * 0.5) * own, gain: (big ? 0.8 : 0.5) * (name === 'eng_idle' ? 0.45 : 0.45 + load * 0.55), ref: big ? 5 : 3.6 });
      if (v > 2.5 && i < 6) this.want('ty' + c.id, 'tyre_roll', { x: c.x, y: 0.2, z: c.z, vx, vz, rate: 0.75 + v * 0.03, gain: clamp(v / 15, 0, 1) * 0.6 * (1 + (app.weather?.wet || 0) * 0.8), ref: 3.6 });
    }
    // fires, broken hydrants
    const F = app.destruction.fires, hot = []; for (const f of F) { const d2 = (f.x - cp.x) ** 2 + (f.y - cp.y) ** 2 + (f.z - cp.z) ** 2; if (d2 < 3600) hot.push([d2, f]); } hot.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(3, hot.length); i++) { const f = hot[i][1]; if (!f._sid) f._sid = ++A.serial; this.want('fi' + f._sid, 'fire', { x: f.x, y: f.y, z: f.z, gain: 0.5 * Math.min(1.6, f.size), ref: 3.5, rate: 0.85 + (f._sid % 7) * 0.05 }); }
    for (const c of app.traffic.cars) if (c.burnT > 0 && (c.x - cp.x) ** 2 + (c.z - cp.z) ** 2 < 3600) this.want('fc' + c.id, 'fire', { x: c.x, y: 1, z: c.z, gain: 0.7, ref: 4 });
    for (const j of app.props.jets) { if (!j._sid) j._sid = ++A.serial; this.want('je' + j._sid, 'water_jet', { x: j.x, y: j.y + 1, z: j.z, gain: 0.55, ref: 4 }); }
    // people: one murmur and one panic, each where most of them stand
    let mx = 0, mz = 0, my = 0, mn = 0, px = 0, pz = 0, py = 0, pn = 0; for (const ag of app.crowd.list) { const dx = ag.x - cp.x, dz = ag.z - cp.z, d2 = dx * dx + dz * dz + (ag.y - cp.y) ** 2; if (d2 > 2500 || ag.state === S.DOWN) continue; const w = 1 - d2 / 2500; if (ag.state === S.FLEE || ag.state === S.COWER || ag.state === S.FROZEN) { px += ag.x * w; py += ag.y * w; pz += ag.z * w; pn += w; } else { mx += ag.x * w; my += ag.y * w; mz += ag.z * w; mn += w; } }
    this.scared = pn; this.around = mn; const fade = 1 - clamp(speed / 90, 0, 0.8);
    if (mn > 1.2) this.want('murmur', 'crowd_murmur', { x: mx / mn, y: my / mn + 1.5, z: mz / mn, gain: clamp(mn / 16, 0, 1) * 0.75 * fade, ref: 9, roll: 0.8 });
    if (pn > 1.5) this.want('panic', 'crowd_panic', { x: px / pn, y: py / pn + 1.5, z: pz / pn, gain: clamp(pn / 9, 0, 1) * 0.8 * fade, ref: 10, roll: 0.8, wet: 0.35 });
    // heat vision where it lands
    const pw = app.powers; if (pw.firing) this.want('sizzle', 'sizzle', { x: pw.hit.x, y: pw.hit.y, z: pw.hit.z, gain: 0.9, ref: 7, wet: 0.3 });
    for (const w of app.collapse.weak) if (w.fall && w.fall.s > 0.12 && !w.down) this.want('we' + (w._sid || (w._sid = ++A.serial)), 'rumble', { x: w.fall.x || w.x, y: w.fall.y || 8, z: w.fall.z || w.z, gain: w.fall.s * 0.9, ref: 18, rate: 0.7 + w.fall.s * 0.3, wet: 0.4 });
    for (const f of this.sources) f(this, cp);
  }

  _steps(dt, p, cp) {
    // his own: by the cycle of the walk, two steps in each
    const gt = this.app.hero.gait, act = gt?.on || this.app.hero.current, s = Math.hypot(p.vel.x, p.vel.z);
    if (p.mode === 'ground' && s > 0.4 && act) { const ph = gt?.on ? (gt.phi * 2) % 2 : ((act.time / act.getClip().duration) * 2) % 2, half = Math.floor(ph + 0.35) % 2; if (half !== this.half) { this.half = half; const f = this.surface(p.pos.x, p.pos.y, p.pos.z), run = s > 8; this.A.play('step_' + f, p.pos.x, p.pos.y, p.pos.z, { gain: run ? 0.85 : 0.42, rate: 0.86 + Math.random() * 0.1, ref: 3.5, prio: 0.6 }) || this.A._tap(p.pos.x, p.pos.y, p.pos.z, run ? 0.3 : 0.14); if (run && s > 30) this.A.play('whoosh', p.pos.x, p.pos.y + 1, p.pos.z, { gain: 0.12, rate: 1.4, ref: 5 }); } } else this.half = -1;
    // the four nearest people on foot
    if (this.tick % 20 === 0) { const l = []; for (const ag of this.app.crowd.list) { if (ag.state !== S.WALK && ag.state !== S.FLEE) continue; const d2 = (ag.x - cp.x) ** 2 + (ag.z - cp.z) ** 2 + (ag.y - cp.y) ** 2; if (d2 < 170) l.push([d2, ag]); } l.sort((a, b) => a[0] - b[0]); this.walkers = l.slice(0, 5).map(q => q[1]); }
    for (const ag of this.walkers || []) { ag._stT = (ag._stT ?? Math.random() * 0.4) - dt; if (ag._stT <= 0) { const run = ag.state === S.FLEE; ag._stT = run ? 0.3 : 0.5 + (ag.id % 7) * 0.012; this.A.play('step_' + this.surface(ag.x, ag.y, ag.z), ag.x, ag.y, ag.z, { gain: run ? 0.34 : 0.16, rate: 1.02 + (ag.id % 9) * 0.03, ref: 2, prio: 0.1 }); } }
  }

  // things far off that remind you how big it is; after an attack they become sirens
  _far(dt, cp, life, street, threat) {
    const A = this.A, app = this.app; this.farT -= dt;
    if (this.farT <= 0 && A.bank.has('horn')) { this.farT = 5 + Math.random() * 14; const a = Math.random() * 6.28, d = 130 + Math.random() * 180, x = cp.x + Math.sin(a) * d, z = cp.z + Math.cos(a) * d; if (street > 0.2 && life > 0.6 && Math.random() < 0.7) A.play('horn', x, 2, z, { gain: 0.8, ref: 22, lp: 1500, wet: 0.7, dur: 0.3 + Math.random() * 0.6 }); }
    // the city answering: one siren far off on a quiet day now and then, up to three closing in after an attack
    const n = threat > 90 ? 3 : threat > 30 ? 2 : threat > 10 ? 1 : 0; this.sir = this.sir || []; this.sirT = (this.sirT ?? 35) - dt;
    if (n === 0 && this.sirT <= 0) { this.sirT = 70 + Math.random() * 120; this.sir.push({ a: Math.random() * 6.28, d: 420, v: -14, life: 26, k: Math.random() < 0.5 ? 'siren_wail' : 'siren_hilo_or_fire' }); }
    while (this.sir.length < n) this.sir.push({ a: Math.random() * 6.28, d: 480 + Math.random() * 160, v: -20 - Math.random() * 10, life: 1e9, k: ['siren_wail', 'siren_yelp', 'siren_hilo_or_fire'][this.sir.length % 3] });
    for (let i = this.sir.length - 1; i >= 0; i--) { const s = this.sir[i]; s.life -= dt; s.d += s.v * dt; s.a += dt * 0.02; if (s.d < 150) s.v = Math.abs(s.v) * 0.3; if (n === 0 && s.life > 1e6) s.life = 12; if (s.life < 0 || s.d > 700) { this.sir.splice(i, 1); continue; } s.id = s.id || ++A.serial; const ux = Math.sin(s.a), uz = Math.cos(s.a); this.want('fs' + s.id, s.k, { x: cp.x + ux * s.d, y: 4, z: cp.z + uz * s.d, vx: ux * s.v, vz: uz * s.v, gain: 0.8 * clamp(s.life / 4, 0, 1), ref: 34, roll: 1, lp: 1400, wet: 0.7 }); }
    // a voice out of the panic
    this.scrT = (this.scrT ?? 0) - dt;
    if (this.scared > 1.2 && this.scrT <= 0) { this.scrT = 0.35 + Math.random() * 2.6 / Math.min(6, this.scared); const l = app.crowd.list.filter(ag => (ag.state === S.FLEE || ag.state === S.COWER || ag.state === S.FROZEN) && (ag.x - cp.x) ** 2 + (ag.z - cp.z) ** 2 < 2500); const ag = l[Math.floor(Math.random() * l.length)]; if (ag) A.scream(ag.x, ag.y + 1.5, ag.z, ag); }
  }
  sexOf(ag) { const P = this.app.people, ch = P.chars[P.char[ag.id]] || {}; return ch.skel === FEMALE ? 'f' : 'm'; }
}
