// Everything that goes wrong in the city besides the lone gunman: shop and bank robberies, hostages, gang fights, car
// chases, burning buildings and people about to fall. Each one becomes a call on the phone (missions.js) and a marker.
// Those with armed men live in crimes.list and share its rules (arrest, scare, throw, burn); `c.run` marks the ones that
// are driven from here instead. Limits are generous: he has to get there first.
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { P as PART } from '../gfx/particles.js';
import { M } from './traffic.js';
import { placeName } from '../world/names.js';

const KINDS = ['robbery', 'chase', 'fire', 'gang', 'fall', 'hostages'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const turnTo = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); };

export class Troubles {
  constructor(app) { this.app = app; this.bag = []; this._hit = {}; }

  // the next kind, each once before any comes back
  next() {
    for (let i = 0; i < KINDS.length; i++) { if (!this.bag.length) this.bag = KINDS.slice().sort(() => Math.random() - 0.5); const c = this.start(this.bag.shift()); if (c) return c; }
    return null;
  }
  start(kind, arg) { return this.begin(kind, this['_' + kind](arg)); }
  begin(kind, c) {
    if (!c) return null;
    const app = this.app; c.id = ++app.crimes.count; c.kind = kind; c.state = 'active'; c.t = 0; c.seenHero = false; c.victims = c.victims || []; c.thugs = c.thugs || []; c.place = placeName(c.x, c.z); app.crimes.list.push(c);
    app.hud?.toast('Police radio', c.radio.replace('{place}', c.place), 'radio');
    app.log.add({ type: EV.MISSION, pos: { x: c.x, y: 0, z: c.z }, detail: { kind, place: c.place, crime: c.id }, witnesses: 0 });
    return c;
  }

  // ---------------------------------------------------------------- who and where

  _man(blk, x, z, yaw, act, o = {}) {
    const app = this.app, C = app.crimes, ch = C.thugChars; if (!ch.length || app.solids.boxAt(x, (o.y ?? 0) + 1.1, z)) return null;
    const ag = app.crowd._add(blk, x, z, yaw, S.SCRIPT, { act, char: o.char ?? ch[Math.floor(Math.random() * ch.length)] }); if (!ag) return null;
    ag.kind = 'thug'; ag.brave = 0.3 + Math.random() * 0.7; app.people.play(ag.id, act, 0, { time: 'random' }); if (o.y !== undefined) ag.y = o.y;
    return { ag, mode: 'rob', shotT: Math.random(), t: 0, armed: true, ...o };
  }
  _civ(blk, x, z, yaw, act, y) {
    const app = this.app, ag = app.crowd._add(blk, x, z, yaw, S.SCRIPT, { act }); if (!ag) return null;
    ag.victim = true; if (y !== undefined) ag.y = y; app.people.play(ag.id, app.people.hasClip(ag.id, act) ? act : 'scared', 0, { time: 'random' }); app.people.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); return ag;
  }
  _far(x, z, a = 60, b = 230) { const p = this.app.player.pos, d = Math.hypot(x - p.x, z - p.z); return d > a && d < b; }
  _unit(re) {
    const app = this.app, p = app.player.pos, l = app.shops.around(p.x, p.z, 230).filter(u => u.door && u.open && !u.wrecked && !u.gone && re.test(u.kind) && this._far(u.x, u.z) && !app.crimes.list.some(c => Math.hypot(c.x - u.x, c.z - u.z) < 50)); return l.length ? pick(l) : null;
  }
  _house(lo, hi) {
    const app = this.app, p = app.player.pos, l = app.buildings.list.filter(b => b.height > lo && b.height < hi && b.w > 11 && b.d > 11 && !b.down && !b.collapsed && b.units?.length && this._far(b.x, b.z, 70, 260)); return l.length ? pick(l) : null;
  }
  // a point on the edge of the roof over the street: { x, y, z, nx, nz }
  _edge(b, inset, side = Math.floor(Math.random() * 4), along = Math.random()) {
    const S0 = this.app.solids, v = b.volumes[b.volumes.length - 1] || b, vx = v.x ?? b.x, vz = v.z ?? b.z, hw = (v.w || b.w) / 2, hd = (v.d || b.d) / 2, [nx, nz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][side], t = (along - 0.5) * 0.7 * 2, x = vx + nx * (hw - inset) + (nz ? t * hw : 0), z = vz + nz * (hd - inset) + (nx ? t * hd : 0);
    const r = S0.raycast(x, b.height + 40, z, 0, -1, 0, b.height + 45, this._hit); return r && r.y > 6 ? { x, y: r.y, z, nx, nz } : null;
  }

  // ---------------------------------------------------------------- armed men

  _robbery() {
    const u = this._unit(/bank|market|tech|clothes|pharmacy|arcade|records/); if (!u) return null; const S0 = this.app.shops, [, out] = S0.doorOut(u), bank = u.kind === 'bank', yaw = Math.atan2(u.nx, u.nz), blk = u.blk, thugs = [], victims = [];
    const at = (a, o) => [out[0] + u.tx * a + u.nx * o, out[1] + u.tz * a + u.nz * o];
    for (const [a, o, w] of bank ? [[-1.6, 0.2, 0.3], [1.5, 0.5, -0.2], [0.1, 1.5, 0]] : [[-1.2, 0.2, 0.2], [1.3, 0.5, -0.2]]) { const q = at(a, o), m = this._man(blk, q[0], q[1], yaw + w, 'aim_pistol'); if (m) thugs.push(m); } if (!thugs.length) return null;
    for (const a of [-3.4, 3.3]) { const q = at(a, 1.4), v = this.app.solids.boxAt(q[0], 1.1, q[1]) ? null : this._civ(blk, q[0], q[1], Math.atan2(out[0] - q[0], out[1] - q[1]), 'hands_up'); if (v) victims.push(v); }
    S0.breakPane(u, 15, -u.nx * 6, 0, -u.nz * 6); this.app.crowd.alarm(out[0], out[1], 30, 2);
    return { x: out[0], z: out[1], thugs, victims, unit: u, limit: 95, flee: true, what: `${bank ? 'Bank' : 'Shop'} robbery at ${u.name || 'the corner store'},`, radio: `${bank ? 'Bank robbery' : 'Armed robbery'} in progress, {place}. ${thugs.length} armed men, alarm is ringing.` };
  }
  _hostages() {
    const u = this._unit(/bank|market|cafe|diner|books|pharmacy|bakery|hotel|gym/); if (!u) return null; const [, out] = this.app.shops.doorOut(u), yaw = Math.atan2(u.nx, u.nz), thugs = [], victims = [], at = (a, o) => [out[0] + u.tx * a + u.nx * o, out[1] + u.tz * a + u.nz * o];
    for (const a of [-1.5, 0, 1.5]) { const q = at(a, 1.1); if (this.app.solids.boxAt(q[0], 1.1, q[1])) continue; const v = this._civ(u.blk, q[0], q[1], yaw, 'kneel'); if (v) victims.push(v); } if (victims.length < 2) return null;
    for (const a of [-0.8, 0.8]) { const q = at(a, 0.1), m = this._man(u.blk, q[0], q[1], yaw, 'aim_pistol', { mode: 'hold' }); if (m) thugs.push(m); } if (!thugs.length) { for (const v of victims) this.app.crowd.remove(v); return null; }
    return { x: out[0], z: out[1], thugs, victims, limit: 110, clock: 11, what: `Hostages outside ${u.name || 'a shop'}`, radio: `Hostage situation, {place}. ${victims.length} people on their knees. Do not rush them.` };
  }
  _gang() {
    const app = this.app, n = app.traffic.net, p = app.player.pos, thugs = []; let b = null; const near = app.crowd._nearBlocks(230).filter(k => this._far(k.cx, k.cz, 70, 230)); if (!near.length) return null; b = pick(near); void n; void p;
    const s = Math.floor(Math.random() * 4), a = app.crowd.corner(b, s, 0.4, {}), c = app.crowd.corner(b, (s + 1) % 4, 0.4, {}), L = Math.hypot(c.x - a.x, c.z - a.z), dx = (c.x - a.x) / L, dz = (c.z - a.z) / L, f = 0.35 + Math.random() * 0.3, mx = a.x + (c.x - a.x) * f, mz = a.z + (c.z - a.z) * f;
    for (const side of [0, 1]) for (let i = 0; i < 3; i++) { const o = (side ? 1 : -1) * (7.5 + i * 1.7), l = (i - 1) * 0.9, x = mx + dx * o - dz * l, z = mz + dz * o + dx * l, m = this._man(b, x, z, Math.atan2(dx, dz) + (side ? Math.PI : 0), 'aim_pistol', { mode: 'fight', side }); if (m) { m.shotT = 0.5 + Math.random() * 2; thugs.push(m); } }
    if (!thugs.some(t => t.side) || !thugs.some(t => !t.side)) { for (const t of thugs) app.crowd.remove(t.ag); return null; }
    return { x: mx, z: mz, thugs, limit: 100, what: 'Two gangs shooting at each other', radio: 'Shots fired, {place}. Two groups, at least six guns. Keep the public away.' };
  }

  // a man with a rule of his own; called by crimes.step for the modes it does not know
  think(c, th, dt, d, low) {
    const app = this.app, ag = th.ag, P = app.people, hp = app.player.pos;
    if (th.mode === 'fight') {
      if (d < 20 && low) { c.seenHero = true; th.t = 0; if (app.rep.dread > 55 || ag.brave < 0.4) { th.mode = 'surrender'; th.armed = false; c.scared = true; P.play(ag.id, 'hands_up', 0.2); } else th.mode = 'shoot'; return; }
      let foe = null, bd = 1e9; for (const o of c.thugs) if (o.side !== th.side && (o.mode === 'fight' || o.mode === 'shoot')) { const q = Math.hypot(o.ag.x - ag.x, o.ag.z - ag.z); if (q < bd) { bd = q; foe = o; } }
      if (!foe) { if (c.t > 6 && th.t > 5 && !c.seenHero) { th.mode = 'gone'; ag.state = S.WALK; ag.fx = c.x; ag.fz = c.z; app.crowd._flee(ag, 2, 0); ag.despawnAt = app.time + 25; } return; }
      ag.yaw = turnTo(ag.yaw, Math.atan2(foe.ag.x - ag.x, foe.ag.z - ag.z), dt * 6); th.shotT -= dt;
      if (th.shotT <= 0) { th.shotT = 0.5 + Math.random() * 1.6; const hit = c.t > 14 && Math.random() < 0.05; this._bullet(ag, foe.ag, hit); if (hit) app.crowd.knock(foe.ag, Math.sin(ag.yaw) * 2.5, 1.2, Math.cos(ag.yaw) * 2.5, { dead: true, spin: 1 }); if (Math.random() < 0.3) app.crowd.alarm(ag.x, ag.z, 45, 2); }
    } else if (th.mode === 'hold') {
      if (d < 34 && low) {
        if (!c.seenHero) { c.seenHero = true; app.hud?.toast('Gunman', pick(['"One more step and they die!"', '"Back off! I mean it! Back off!"', '"Stay where you are, or I shoot!"']), 'radio'); }
        ag.yaw = turnTo(ag.yaw, Math.atan2(hp.x - ag.x, hp.z - ag.z), dt * 4);
        if (th === c.thugs.find(t => t.mode === 'hold')) c.clock -= app.paths.standT > 0 ? 0 : dt * (d < 9 ? 1.6 : 1);
        if (app.rep.dread > 70 && ag.brave < 0.6 && th.t > 2) { th.mode = 'surrender'; th.t = 0; th.armed = false; c.scared = true; P.play(ag.id, 'hands_up', 0.2); return; }
        if (c.clock <= 0) { const v = c.victims.find(o => o.state === S.SCRIPT); c.clock = 7; if (v) { this._bullet(ag, v, true); app.crowd.knock(v, Math.sin(v.yaw) * 1.6, 0.6, Math.cos(v.yaw) * 1.6, { dead: true, spin: 0.6 }); c.lost = (c.lost || 0) + 1; app.crowd.alarm(c.x, c.z, 45, 2); app.hud?.toast('Police radio', 'He shot one of them. Get in there.', 'radio'); } else th.mode = 'shoot'; }
      }
    }
  }
  _bullet(ag, to, hit) {
    const app = this.app, P = app.people, V0 = this._v || (this._v = app.gfx.camera.position.clone()), g = app.arsenal?.fire(ag, V0) || P.jointPos(ag.id, 'hand_r', V0), dx = to.x - g.x, dy = to.y + 1.1 - g.y, dz = to.z - g.z, d = Math.hypot(dx, dy, dz) || 1, part = app.particles;
    part.sparks(g.x + dx / d * 0.2, g.y + 0.04, g.z + dz / d * 0.2, dx / d, dy / d, dz / d, 3, [1, 0.8, 0.45]); part.spawn(PART.SMOKE, g.x + dx / d * 0.25, g.y + 0.05, g.z + dz / d * 0.25, { size: 0.12, life: 0.5, alpha: 0.25, vx: dx / d, vy: 0.3, vz: dz / d, grow: 1.2 }); app.crimes.flash.position.set(g.x, g.y + 0.05, g.z); app.crimes.flash.intensity = 50; if (ag.holds?.G) app.audio?.gun?.(g.x, g.y, g.z, ag.holds.G); else app.audio?.shot(g.x, g.y, g.z, 'pistol');
    if (hit) { part.blood(to.x, to.y + 1.2, to.z); return; } const s = () => (Math.random() - 0.5) * 0.12, r = app.solids.raycast(g.x, g.y, g.z, dx / d + s(), dy / d + s(), dz / d + s(), 60, this._hit); if (r) { part.sparks(r.x, r.y, r.z, r.nx, r.ny, r.nz, 3); if (Math.random() < 0.4) app.audio?.ricochet(r.x, r.y, r.z); app.shops.shatter?.(r.x, r.y, r.z, 0.3); }
  }

  // ---------------------------------------------------------------- a car chase

  _chase(from = null) {
    const app = this.app, F = app.forces, u = from?.u || F.getaway(); if (!u) return null; for (let i = 0; i < (from?.police ?? 2); i++) F.chaser(u, i);
    return { x: u.c.x, z: u.c.z, y: 1, u, run: 'chase', move: true, limit: 120, still: 0, what: 'Car chase, they are driving on the pavement', radio: 'Vehicle pursuit, {place}. Armed suspects, speeds over ninety. Requesting anyone who can stop a car.', ...from?.more };
  }
  _runChase(c, dt) {
    const app = this.app, T = app.traffic, car = c.u.c, p = app.player, L = car.dead ? null : T.toLocal(car, p.pos.x, p.pos.y + 0.6, p.pos.z, this._w || (this._w = app.gfx.camera.position.clone())); c.x = car.x; c.z = car.z; c.y = car.y + 1;
    if (car.dead) return this._over(c, 'escaped'); const d = Math.hypot(p.pos.x - c.x, p.pos.y - car.y, p.pos.z - c.z); if (d < 60) c.seenHero = true;
    if (car.mode === M.SCRIPT) {
      // he stands in the road: the car folds up around him
      if (car.v > 5 && L && Math.abs(L.x) < car.hw + 0.35 && L.z > car.z1 - 0.6 && L.z < car.z1 + car.v * dt * 2 + 0.5 && L.y > -0.5 && L.y < car.h + 0.6 && p.speed < 25) { const v = car.v, fx = Math.sin(car.yaw), fz = Math.cos(car.yaw); T.damage(car, p.pos.x, 0.7, p.pos.z, 26, 'block'); T.V.dent(car.id, L.x, 0.6, car.z1, 0.5); const off = L.x / car.hw, k = Math.min(2.6, v * 0.1), sw = -Math.sign(off || 1) * v * 0.2; T.free(car, fx * v * 0.16 + fz * sw, 1.6 + v * 0.11, fz * v * 0.16 - fx * sw); car.body?.setAngvel({ x: k * fz, y: -(off * 1.6 + (Math.random() - 0.5)) * Math.min(1.6, v * 0.07), z: -k * fx }, true);          /* the nose stops dead against him, the tail comes up and swings round */
        app.audio?.crash?.(p.pos.x, 1, p.pos.z, 1.3); app.cam.addShake(0.8); app.particles.sparks(p.pos.x - fx * 0.5, 0.9, p.pos.z - fz * 0.5, -fx, 0.5, -fz, 24); app.particles.glassBurst(car.x, 1.3, car.z, fx, 0.3, fz, 0.8, { x: fx * v * 0.4, y: 1, z: fz * v * 0.4 }); app.hero.flinch?.(0.5); c.stopped = 'block'; }
      if (c.t > c.limit && !c.seenHero || c.t > c.limit + 60) { this._over(c, 'escaped'); c.u.own = false; c.u.mode = 'leave'; c.u.t = 0; } return;
    }
    if (car.burnt >= 1 || !car.occ?.alive) { c.method = 'lethal'; return this._over(c, 'resolved'); }
    const v = car.mode === M.HELD ? 9 : car.body ? Math.hypot(car.body.linvel().x, car.body.linvel().y, car.body.linvel().z) : 0; c.still = v < 1.2 && car.y < 2 ? c.still + dt : 0;
    if (c.still > 0.8) {
      // they crawl out with their hands up
      c.run = null; c.move = false; c.scared = true; const blk = app.crowd._nearBlocks(400)[0]; for (const [n, s] of [-1, 1].entries()) { const x = car.x + Math.cos(car.yaw) * s * (car.hw + 0.9), z = car.z - Math.sin(car.yaw) * s * (car.hw + 0.9), m = blk && this._man(blk, x, z, Math.atan2(p.pos.x - x, p.pos.z - z), 'hands_up', { mode: 'surrender', armed: false, char: c.chars?.[n] }); if (m) { m.role = c.roles?.[n]; c.thugs.push(m); } }
      car.occ = null; c.freed = true; if (!c.thugs.length) { app.rep.report({ type: EV.CRIME_STOPPED, x: c.x, y: 1, z: c.z, method: 'arrest', detail: { kind: 'chase', place: c.place } }); this._over(c, 'resolved'); }
    }
  }

  // ---------------------------------------------------------------- a burning building

  _fire() {
    const b = this._house(14, 48); if (!b) return null; const app = this.app, side = Math.floor(Math.random() * 4), fires = [], victims = [], blk = app.crowd._nearBlocks(400).sort((p, q) => Math.hypot(p.cx - b.x, p.cz - b.z) - Math.hypot(q.cx - b.x, q.cz - b.z))[0]; if (!blk) return null;
    for (let i = 0; i < 3; i++) { const e = this._edge(b, 2.1 + Math.random() * 0.5, side, 0.2 + i * 0.3); if (!e) continue; const v = this._civ(blk, e.x, e.z, Math.atan2(e.nx, e.nz), 'scared', e.y); if (v) { v.ry = e.y; victims.push(v); } } if (!victims.length) return null;
    const e0 = this._edge(b, 0.5, side, 0.5) || victims[0], nx = [0, 1, 0, -1][side], nz = [1, 0, -1, 0][side], w = nx ? b.d : b.w;
    const fl = Math.max(0, Math.floor(Math.random() * Math.max(1, b.floors - 4))), n = Math.max(1, Math.floor(w * 0.86 / b.bayW)), used = new Set(), ww = Math.max(1, Math.min(3.2, (b.bayW - 2 * (typeof b.marginX === 'number' ? b.marginX : 0.6)) * 0.9));
    // two neighbouring floors well alight, a few windows above them catching
    for (let i = 0; i < 26 && fires.length < 10; i++) { const k = Math.floor(Math.random() * n), row = Math.min(b.floors - 2, fl + (i < 14 ? i % 2 : 2 + i % 3)), id = k + ',' + row; if (used.has(id)) continue; used.add(id); const y = b.groundH + b.floorH * row + (b.sill || 0.5) + 0.35, a = (k + 0.5 - n / 2) * b.bayW, ox = b.x + nx * (b.w / 2 + 12) + (nz ? a : 0), oz = b.z + nz * (b.d / 2 + 12) + (nx ? a : 0), r = app.solids.raycast(ox, y, oz, -nx, 0, -nz, 24, this._hit); if (!r || r.box?.ref?.b !== b) continue; app.buildings.damageAt(r.box, r.x, r.y, r.z, r.nx, r.nz, 1.9, 0.1, 2.2); fires.push({ x: r.x + nx * 0.05, y: r.y - 0.3, z: r.z + nz * 0.05, s: 0.9 + Math.random() * 0.5, win: { nx, nz, w: ww, h: Math.min(2, b.floorH * 0.55) } }); }
    if (fires.length < 3) { for (const v of victims) app.crowd.remove(v); return null; } const back = this._edge(b, 6, (side + 2) % 4, 0.5); if (back) for (const [q, s] of [[0, 2.6], [2.4, 1.9], [-2, 1.6]]) fires.push({ x: back.x + q, y: back.y, z: back.z + q * 0.4, s }); this.app.crowd.alarm(b.x + nx * b.w / 2, b.z + nz * b.d / 2, 45, 1);
    return { x: b.x + nx * (b.w / 2 + 3), z: b.z + nz * (b.d / 2 + 3), y: e0.y + 2, run: 'fire', b, fires, victims, total: victims.length, saved: 0, lost: 0, limit: 150, what: `Building on fire, ${victims.length} people on the roof`, radio: `Structure fire, {place}. ${victims.length} people trapped on the roof, the stairs are gone.` };
  }
  _runFire(c, dt) {
    const app = this.app, D = app.destruction, p = app.player.pos; if (Math.hypot(p.x - c.x, p.z - c.z) < 45) { if (!c.seenHero) { c.seenHero = true; c.limit = Math.max(c.limit, c.t + 60); app.hud?.toast('Fire crew', 'Take them off the roof one by one. Set them down on the street.', 'radio'); } }
    if (Math.hypot(p.x - c.x, p.z - c.z) < 420) for (const f of c.fires) if (!f.on || f.on.t > f.on.life - 1 || !D.fires.includes(f.on)) { D.startFire(f.x, f.y, f.z, f.s, 26); f.on = D.fires[D.fires.length - 1]; f.on.win = f.win; }
    this._people(c, dt); if (c.b.down || c.b.collapsed) c.limit = 0;
    if (c.saved + c.lost >= c.total) return this._done(c);
    if (c.t > c.limit) { for (const v of c.victims) if (v.state === S.SCRIPT) { app.crowd.knock(v, 0, 1, 0, { dead: true, spin: 1 }); v.gone = true; c.lost++; } this._done(c); }
  }

  // ---------------------------------------------------------------- somebody about to fall

  _fall() {
    const b = this._house(42, 175), app = this.app; if (!b) return null; const e = this._edge(b, 0.12) || this._edge(b, 0.12), blk = app.crowd._nearBlocks(400)[0]; if (!e || !blk) return null;
    const v = this._civ(blk, e.x, e.z, Math.atan2(e.nx, e.nz), 'scared', e.y); if (!v) return null; v.ry = e.y;
    return { x: e.x + e.nx * 2, z: e.z + e.nz * 2, y: e.y, e, run: 'fall', victims: [v], total: 1, saved: 0, lost: 0, limit: 80, vy: 0, what: 'Somebody is on the ledge of a roof and slipping', radio: 'Person on a roof edge, {place}. They will not hold on much longer.' };
  }
  _runFall(c, dt) {
    const app = this.app, v = c.victims[0], p = app.player, d = Math.hypot(p.pos.x - v.x, p.pos.y - v.y, p.pos.z - v.z), pw = app.powers; if (v.state === S.SCRIPT) { c.y = v.y + 1; c.x = v.x; c.z = v.z; }
    if (!c.falling && d < 70) { c.seenHero = true; c.near = (c.near || 0) + dt; }
    if (!c.falling && v.state === S.SCRIPT && (c.t > c.limit || c.near > 4.5)) { c.falling = true; app.audio?.scream(v.x, v.y, v.z); app.hud?.toast('Falling', 'Catch them! Fly into them with empty hands.', 'radio'); }
    if (c.falling && v.state === S.SCRIPT) {
      c.vy = Math.max(-34, c.vy - 9.8 * dt); v.y += c.vy * dt; const k = Math.min(1.6, (c.out || 0) + dt * 1.8); v.x += c.e.nx * (k - (c.out || 0)); v.z += c.e.nz * (k - (c.out || 0)); c.out = k; v.yaw += dt * 0.7; if ((c.scr = (c.scr || 0) + dt) > 2.4) { c.scr = 0; app.audio?.scream(v.x, v.y, v.z); }
      if (d < 2.9 && (pw.held ? app.paths.hold(v) : app.crowd.hold(v))) this.caught(v, c.vy, c);
      else if (v.y < app.solids.groundAt(v.x, v.z) + 0.4) { v.y = app.solids.groundAt(v.x, v.z) + 0.3; app.crowd.knock(v, c.e.nx, 1, c.e.nz, { dead: true, spin: 1 }); app.particles.blood(v.x, v.y + 0.3, v.z); app.crowd.alarm(v.x, v.z, 40, 2); }
    }
    this._people(c, dt); if (c.saved + c.lost >= c.total) this._done(c);
  }

  // somebody in the air. How fast he comes at them decides whether the catch saves them or breaks them
  drop(v, dt, c) {
    const app = this.app, p = app.player, pw = app.powers; v.vy = Math.max(-34, (v.vy || 0) - 9.8 * dt); v.y += v.vy * dt; const k = Math.min(1.6, (v.out || 0) + dt * 1.8); v.x += v.nx * (k - (v.out || 0)); v.z += v.nz * (k - (v.out || 0)); v.out = k; v.yaw += dt * 0.7;
    const d = Math.hypot(p.pos.x - v.x, p.pos.y - v.y, p.pos.z - v.z), g = app.solids.groundAt(v.x, v.z); if (d < 2.9 && (pw.held ? app.paths.hold(v) : app.crowd.hold(v))) this.caught(v, v.vy, c); else if (v.y < g + 0.4) { v.y = g + 0.3; app.crowd.knock(v, v.nx, 1, v.nz, { dead: true, spin: 1 }); app.particles.blood(v.x, v.y + 0.3, v.z); app.crowd.alarm(v.x, v.z, 40, 2); }
  }
  caught(v, vy, c) {
    const app = this.app, p = app.player, r1 = Math.hypot(p.vel.x, p.vel.y - vy, p.vel.z), kmh = Math.round(r1 * 3.6), r = r1 * (app.paths.has('soft') ? 0.175 : 1); if (app.powers.held?.ag !== v && !app.paths.also.some(o => o.ag === v)) app.powers.held = { kind: 'person', ag: v, t0: app.time, x: v.x, y: v.y, z: v.z }; c.caught = true; app.audio?.whoosh?.(v.x, v.y, v.z, 0.7); p.vel.x *= 0.5; p.vel.z *= 0.5;
    if (r < 18) app.hud?.toast('Perfect catch', 'They hardly felt it. Bring them down to the street.'); else if (r < 42) { v.bruised = true; app.hud?.toast('Caught, roughly', `${kmh} km/h difference: that is a few ribs. Fall with them first, then catch.`); } else { v.bruised = true; app.cam.addShake(0.5); app.hud?.toast('Caught much too fast', `You hit them at ${kmh} km/h. They need a hospital. Fall with them first, then catch.`, 'radio'); } v.catchV = r;
  }

  // whoever had to be carried down: safe once set on the street, lost once they lie there
  _people(c) {
    const app = this.app; for (const v of c.victims) { if (v.safe || v.gone) continue; if (v.state === S.HELD) { v.taken = true; continue; } if (v.state === S.DOWN) { v.gone = true; c.lost++; continue; }
      if (v.state === S.SCRIPT) { if (!c.falling) v.y = v.ry; continue; }
      if (v.taken && v.y < app.solids.groundAt(v.x, v.z) + 1.5) { v.safe = true; v.victim = false; c.saved++; v.despawnAt = app.time + 70; app.rep.report({ type: EV.RESCUE, x: v.x, y: v.y + 1, z: v.z, saved: 1, hurt: v.bruised ? 1 : 0, detail: { kind: c.kind, place: c.place, crime: c.id, grade: v.bruised ? 'messy' : 'clean' } }); app.bigs.remember(v, c, !v.bruised); app.crowd.cheer(v.x, v.z, 24); if (c.total > 1) app.hud?.toast('Safe', c.saved + c.lost < c.total ? `${c.saved} of ${c.total} down. Go back up.` : `${c.saved} of ${c.total} saved.`); }
      else if (!v.taken) { v.state = S.SCRIPT; app.people.play(v.id, 'scared', 0.3); } }                       // a stare or a bang must not make them walk off the roof
  }
  _done(c) { this._over(c, c.saved > 0 ? 'resolved' : 'escaped'); c.method = 'rescue'; }
  _over(c, state) { c.state = state; c.t = 0; c.run = null; c.move = false; if (state === 'escaped') { const app = this.app, p = app.player.pos; app.log.add({ type: EV.MISSION, outcome: 'failed', pos: { x: c.x, y: 1, z: c.z }, place: c.place, public: true, witnesses: 6, killed: c.lost || 0, detail: { kind: c.kind, place: c.place, what: c.what, crime: c.id, near: Math.hypot(p.x - c.x, p.z - c.z) < 90 } }); } }

  run(c, dt) { if (c.big) this.app.bigs.run(c, dt); else if (c.run === 'chase') this._runChase(c, dt); else if (c.run === 'fire') this._runFire(c, dt); else this._runFall(c, dt); }
  // the shop's alarm bell rings while the robbers are at it
  sounds(W, cp) { for (const c of this.app.crimes.list) if (c.unit && c.state === 'active' && Math.hypot(c.x - cp.x, c.z - cp.z) < 170) W.want('ra' + c.id, 'alarm_2', { x: c.x, y: 4, z: c.z, gain: 0.55, ref: 9 }); }
}
