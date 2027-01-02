// His guards fight (sim/guards.js moves them, sim/guardroll.js holds the roll and the orders).
// Who they go for: only real enemies. Criminals at their crime, police and soldiers while those shoot at him, the army's vehicles and
// aircraft while those are hostile, rockets in the air, the drones of a siege, and the rival (there they only help).
// How: the spear is thrown and comes back, they strike in dives, they thrust when one is in reach. Nobody is killed by them: men are
// knocked down and kept for the police. A super soldier yields only to three of them together.
// What they take: bullets do nothing, shells and rockets only stagger them, the heavy blows of super soldiers and bosses count (about five),
// and so do his own fist (five) and his heat vision (seven seconds). At nothing left they are dazed for 15 to 20 s: they drop a little,
// kneel or hang there, shake it off and return. The third time in one fight they leave it. They dodge about one blow in three (captains
// one in two), never while dazed, surrounded or struck from behind. They never strike him.
import * as THREE from 'three';
import { S as ST } from './crowd.js';
import { P as PART } from '../gfx/particles.js';
import { EV } from '../core/events.js';

const HP = { guard: 100, veteran: 125, elite: 150, captain: 200 }, DODGE = { guard: 1 / 3, veteran: 1 / 3, elite: 1 / 3, captain: 0.5 };
const ATTACKING = new Set(['shoot', 'fight']), CRIME = new Set(['post', 'rob', 'shoot', 'fight', 'hold', 'cover', 'shield', 'run']);
const MOST = { man: 1, super: 4, car: 3, air: 3, drone: 1, rocket: 1, boss: 8 }, RAD = { man: 0.5, super: 0.7, car: 2.2, air: 3, drone: 0.8, rocket: 0.5, boss: 0.7 };
const A = new THREE.Vector3(), B = new THREE.Vector3(), LEAD = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), ZERO4 = new THREE.Vector4(0, 0, 0, 0), RV = {};
const BODY = [0.4, 0.95, 1.4, 1.75];
const rnd = (a, b) => a + Math.random() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const turnTo = (a, b, rate, dt) => { const d = wrap(b - a), s = rate * dt; return Math.abs(d) <= s ? b : a + Math.sign(d) * s; };

export class GuardFight {
  constructor(app, G) { this.app = app; this.G = G; this.foes = new Map(); this.scanT = 0; this.catchT = 0; this.spears = []; this.pool = []; this.quiet = 99; this.tally = {}; this.sayT = -99; this.E = []; }
  full(g) { return HP[g.rank] || 100; }
  _title(g) { return (g.who && this.app.guardroll?.title?.(g.who)) || 'Guard'; }
  _count(k, n = 1) { this.tally[k] = (this.tally[k] || 0) + n; this.quiet = 0; }

  /* ---------------- who is there ---------------- */
  _scan(cx, cy, cz, r, all) {
    const app = this.app, M = this.foes, r2 = r * r, seen = this._seen || (this._seen = new Set()); seen.clear();
    const put = (ref, kind, x, y, z, more) => { if ((x - cx) ** 2 + (z - cz) ** 2 > r2 || Math.abs(y - cy) > r) return; let f = M.get(ref); if (!f) { f = { ref, kind, n: 0, x, y: y, z, hits: 0, ...more }; M.set(ref, f); } seen.add(ref); };
    for (const c of app.crimes?.active || []) for (const th of c.thugs || []) { const a = th.ag; if (!a || a.dead || a.custody || a.state === ST.DOWN || a.state === ST.HELD || !(all ? CRIME : ATTACKING).has(th.mode)) continue; put(a, 'man', a.x, a.y + 1, a.z, { th, c }); }
    const E = app.escalation; if (E?.o?.fire) for (const u of E.units || []) { const a = u.ag; if (!a || a.dead || u.mode === 'leave' || u.mode === 'ours' || a.state === ST.DOWN || a.state === ST.HELD) continue; put(a, u.k === 'super' ? 'super' : 'man', a.x, a.y + 1, a.z, { u }); }
    const F = app.forces; if (F?.hostile) for (const u of F.units) { const c = u.c; if (!c || c.dead || c.burnt >= 1 || c.burnT >= 0 || u.out || u.mode === 'leave') continue; put(c, u.K?.air ? 'air' : 'car', c.x, c.y + 1, c.z, { u, hp0: Math.max(1, c.hp || 100) }); }
    if (F) for (const s of F.shots) if (s.k === 2) put(s, 'rocket', s.x, s.y, s.z, {});
    const sg = app.siege; if (sg?.on) for (const q of sg.drones || []) if (!q.fall) put(q, 'drone', q.x, q.y, q.z, {});
    const rv = app.rival; if (rv?.on && rv.fighting && !rv.visiting && rv.pos) put(rv, 'boss', rv.pos.x, rv.pos.y + 1, rv.pos.z, {});
    for (const [ref, f] of M) if (!seen.has(ref)) { f.gone = true; M.delete(ref); }
  }
  _alive(f) {
    if (f.gone) return false; const r = f.ref;
    switch (f.kind) {
      case 'man': case 'super': return !r.dead && !r.custody && r.state !== ST.DOWN && r.state !== ST.HELD && (f.th ? CRIME.has(f.th.mode) : f.u.mode !== 'leave' && f.u.mode !== 'ours');
      case 'car': case 'air': return !r.dead && !(r.burnt >= 1) && !(r.burnT >= 0) && !f.u.out;
      case 'drone': return !r.fall && !!this.app.siege?.on;
      case 'rocket': return this.app.forces.shots.includes(r);
      default: return !!(r.on && r.fighting);
    }
  }
  _at(f) { const r = f.ref; if (f.kind === 'boss') { f.x = r.pos.x; f.y = r.pos.y + 1; f.z = r.pos.z; } else if (f.kind === 'drone' || f.kind === 'rocket') { f.x = r.x; f.y = r.y; f.z = r.z; } else { f.x = r.x; f.y = r.y + 1; f.z = r.z; } return f; }
  _leave(g) { if (g.foe) { g.foe.n = Math.max(0, g.foe.n - 1); g.foe = null; } g.st = null; g.cap = 0; g.lookMax = 0; }

  /* ---------------- once a frame, before the guards move ---------------- */
  begin(dt, E, order, at, away) {
    const app = this.app, p = app.player.pos, G = this.G; this.E = E; this.quiet += dt;
    const on = !away && order !== 'home', all = order === 'attack', c = order === 'hold' && at ? A.set(at[0], at[1], at[2]) : A.copy(p), reach = all ? 240 : order === 'hold' ? 80 : 60;
    if ((this.scanT -= dt) <= 0) { this.scanT = 0.25; if (on) this._scan(c.x, c.y, c.z, reach, all); else { for (const f of this.foes.values()) f.gone = true; this.foes.clear(); } }
    for (const f of this.foes.values()) this._at(f);
    for (const g of E) { if (g.hp === undefined) { g.hp = this.full(g); g.downs = 0; g.cool = rnd(0.2, 1.2); } if (g.foe && (!on || !this._alive(g.foe))) this._leave(g); }
    if (on) {
      /* each free guard takes the nearest enemy that still wants one; a super soldier draws them first */
      for (const g of E) { if (g.foe || g.daze > 0 || g.carry || g.save) continue; let best = null, bs = 1e9; for (const f of this.foes.values()) { if (f.n >= MOST[f.kind] || !this._alive(f)) continue; const d = Math.hypot(f.x - g.pos.x, f.y - g.pos.y - 1, f.z - g.pos.z), s = d + f.n * 30 - (f.kind === 'super' && f.n < 3 ? 60 : 0) - (f.kind === 'rocket' ? 40 : 0); if (s < bs) { bs = s; best = f; } } if (best) { g.foe = best; best.n++; g.st = null; } }
      /* people falling from high up: the nearest free guard goes for each */
      if ((this.catchT -= dt) <= 0) { this.catchT = 0.2; const far = order === 'rescue' ? 260 : 90, R = app.ragdolls, S = app.solids; for (const ag of app.crowd.list) { if (ag.state !== ST.DOWN || ag.dead || ag.rising || ag._gc || (ag.kind && ag.kind !== 'staff') || ag.afloat || !R.flying(ag.id)) continue; if ((ag.x - p.x) ** 2 + (ag.z - p.z) ** 2 > far * far || ag.y - (S.groundAt(ag.x, ag.z) || 0) < 9 || app.powers?.held?.ag === ag) continue; const v = R.vel(ag.id, RV); if (!v || (v.y > 14 && ag.y - (S.groundAt(ag.x, ag.z) || 0) < 20)) continue;
        let best = null, bd = 1e9; for (const g of E) { if (g.daze > 0 || g.carry || g.save) continue; const d = Math.hypot(ag.x - g.pos.x, ag.y - g.pos.y, ag.z - g.pos.z); if (d < bd) { bd = d; best = g; } } if (best) { this._leave(best); best.save = ag; ag._gc = best; } } }
      /* the heavy blows of super soldiers and bosses, and the bullets that do nothing */
      for (const f of this.foes.values()) {
        if (f.kind === 'super' || f.kind === 'boss') { if ((f.sw = (f.sw ?? rnd(0.8, 1.8)) - dt) <= 0) { f.sw = rnd(1.3, 2.2); let who = null, bd = 3.6; for (const g of E) { if (g.daze > 0 || g.carry) continue; const d = Math.hypot(f.x - g.pos.x, f.y - g.pos.y - 1, f.z - g.pos.z); if (d < bd) { bd = d; who = g; } } if (who) this.blow(who, f.x, f.z, 20, 7, f); } }
        else if (f.kind === 'man' && f.n && (f.th ? f.th.armed : true) && (f.sh = (f.sh ?? rnd(0.3, 1.2)) - dt) <= 0) { f.sh = rnd(0.5, 1.5); const g = E.find(g => g.foe === f); if (g && Math.hypot(f.x - g.pos.x, f.z - g.pos.z) < 60) { app.particles?.sparks?.(g.pos.x, g.pos.y + 1.25, g.pos.z, f.x - g.pos.x, 0.4, f.z - g.pos.z, 3, [1, 0.85, 0.5]); if (Math.random() < 0.35) app.audio?.ricochet?.(g.pos.x, g.pos.y + 1.2, g.pos.z); } }
      }
      /* what the army fires: a bullet that meets a guard stops there; a shell or a rocket staggers him */
      const SH = app.forces?.shots; if (SH?.length) for (let i = SH.length - 1; i >= 0; i--) { const s = SH[i]; for (const g of E) { const dx = s.x - g.pos.x, dy = s.y - g.pos.y - 1, dz = s.z - g.pos.z, r = s.k ? 1.7 : 1.0; if (dx * dx + dy * dy + dz * dz > r * r) continue; SH.splice(i, 1); const l = Math.hypot(s.vx, s.vz) || 1;
        if (!s.k) { app.particles?.sparks?.(s.x, s.y, s.z, -s.vx / l, 0.4, -s.vz / l, 3, [1, 0.85, 0.5]); if (Math.random() < 0.2) app.audio?.ricochet?.(s.x, s.y, s.z); }
        else { this._bang(s.x, s.y, s.z, s.k === 2 ? 1.5 : 1.1); this.blow(g, g.pos.x - s.vx / l, g.pos.z - s.vz / l, 0, 9, null, true); if (s.k === 2) this._count('rockets'); } break; } }
    }
    this._spears(dt);
    /* after the fight: a short word of what they did; and whoever left it may be called again */
    if (this.quiet > 6 && Object.keys(this.tally).length) { const T = this.tally, n = (k, one, many) => T[k] ? `${T[k]} ${T[k] === 1 ? one : many}` : '', parts = [n('men', 'man put down', 'men put down'), n('supers', 'super soldier beaten', 'super soldiers beaten'), n('cars', 'vehicle out', 'vehicles out'), n('air', 'aircraft down', 'aircraft down'), n('drones', 'drone down', 'drones down'), n('rockets', 'rocket stopped', 'rockets stopped'), n('saved', 'person caught', 'people caught'), n('dazed', 'of us dazed', 'of us dazed')].filter(Boolean); this.tally = {}; if (parts.length && !(parts.length === 1 && T.dazed)) app.hud?.toast?.('The Guard', parts.join(', ') + '.', 'good'); }
    if (this.quiet > 20 && this.spent) { this.spent = false; for (const q of app.guardroll?.s.on || []) q.spent = 0; for (const g of G.list) g.downs = 0; }
  }
  _bang(x, y, z, k) { const P = this.app.particles; P?.sparks?.(x, y, z, 0, 1, 0, 14, [1, 0.7, 0.3]); for (let i = 0; i < 5; i++) P?.spawn?.(PART.FIRE, x, y, z, { vx: rnd(-4, 4), vy: rnd(-1, 4), vz: rnd(-4, 4), size: 0.5 * k, life: 0.3, grow: 2 }); this.app.audio?.impact?.(x, y, z, 1.4 * k); }

  /* ---------------- one guard, one frame: true when he is busy with this and has been moved ---------------- */
  busy(g, dt) {
    const G = this.G, S = this.app.solids, pos = g.pos; g.cool -= dt;
    if (g.sl) { const s = g.sl, nx = pos.x + s.x * dt, nz = pos.z + s.z * dt; if ((s.t -= dt) <= 0) g.sl = null; if (G._free(nx, pos.y, nz) && (g.air || S.raycast(nx, pos.y + 1, nz, 0, -1, 0, 1.6, this._ray || (this._ray = {})))) { pos.x = nx; pos.z = nz; } g.roll = (g.roll || 0) + (s.lean - (g.roll || 0)) * Math.min(1, dt * 14); }          /* a step aside, or shoved back: never through a wall, never off an edge */
    if (g.daze > 0) {
      g.daze -= dt; g.ts = 1; g.vel?.set(0, 0, 0); this.quiet = Math.min(this.quiet, 5);
      if (g.air) { const gy = S.groundAt(pos.x, pos.z) || 0; if (g.drop > 0) { const d = Math.min(g.drop, dt * 9); if (pos.y - d > gy && G._free(pos.x, pos.y - d, pos.z)) pos.y -= d; else if (pos.y - d <= gy) { pos.y = gy; g.air = false; } g.drop -= d; } g.clip = 'hover_idle'; g.pitch = (g.pitch || 0) + (0.55 - (g.pitch || 0)) * Math.min(1, dt * 3); g.roll = (g.roll || 0) * (1 - Math.min(1, dt * 3)); }
      else { g.clip = 'kneel'; g.pitch = g.roll = 0; }
      if (g.daze <= 0) { g.hp = this.full(g); g.pitch = 0; g.clip = g.air ? 'hover_idle' : 'at_ease'; if (g.downs >= 3 && g.who && !g.post) { g.who.spent = 1; this.spent = true; g.quit = true; this.app.hud?.toast?.('The Guard', `${this._title(g)} is out of this fight, sir.`); } }          /* the third time: he flies home and sits this one out */
      return true;
    }
    if (g.carry) return this._carry(g, dt);
    if (g.save) return this._catch(g, dt);
    const f = g.foe; if (!f) return false; if (!this._alive(f)) { this._leave(g); return false; }
    this._fight(g, f, dt); return true;
  }
  _fight(g, f, dt) {
    const G = this.G, S = this.app.solids, pos = g.pos, cx = pos.x, cy = pos.y + 1, cz = pos.z, dx = f.x - cx, dy = f.y - cy, dz = f.z - cz, d = Math.hypot(dx, dy, dz) || 1, flat = Math.hypot(dx, dz) || 1, ux = dx / flat, uz = dz / flat, face = Math.atan2(-dx, -dz), foot = f.kind === 'man' || f.kind === 'super' || f.kind === 'boss', P = A; this.quiet = 0; g.cap = 0; g.lookMax = g.st === 'dive' ? Math.max(2, d - 1.5) : 0;          /* in a dive he looks no further ahead than the one he dives at */
    if (g.st === 'throw') { g.yaw = turnTo(g.yaw, face, 9, dt); g.vel.multiplyScalar(Math.max(0, 1 - dt * 6)); if ((g.actT -= dt) <= 0) { this.throw(g, f); g.st = null; g.cool = rnd(1.6, 2.6); } return; }
    if (g.st === 'thrust') { g.yaw = turnTo(g.yaw, face, 12, dt); if ((g.actT -= dt) <= 0) { if (d < 3.4) this.strike(g, f, 1); g.st = null; g.cool = rnd(0.8, 1.3); } return; }
    if (g.st === 'dive') {
      const o = foot ? 12 : 22, lt = (g.lat || 0) * 0.3; P.set(f.x + ux * o - uz * lt, f.y - 0.9 + (foot ? 0 : 0.4), f.z + uz * o + ux * lt); G._fly(g, P, false, face, dt, null, this.E); g.diveT += dt;          /* each a little to his own side, so they do not come in as one */
      if (d < RAD[f.kind] + 2.0) { g.body.once(g.body.first('smash_down', 'punch_r'), 0.06, 1.4); this.strike(g, f, 2); g.st = 'back'; g.actT = foot ? 0.8 : 1.1; g.bx = ux; g.bz = uz; } else if (g.diveT > 6) { g.st = null; g.cool = 0.5; }
      return;
    }
    if (g.st === 'back') { P.set(f.x + g.bx * 12, f.y + 6, f.z + g.bz * 12); G._fly(g, P, false, face, dt, null, this.E); if ((g.actT -= dt) <= 0) { g.st = null; g.cool = rnd(0.5, 1.2); } return; }
    /* a little way off, facing him, until the next strike */
    if (g.lat === undefined) g.lat = (((this.nl = (this.nl || 0) + 1) % 5) - 2) * 2.6;
    const off = foot ? 8 : 20; P.set(f.x - ux * off - uz * g.lat, g.air || !foot ? f.y + (foot ? 2 : 5) + Math.abs(g.lat) * 0.3 : pos.y, f.z - uz * off + ux * g.lat);          /* spread out round the one they fight */ const ground = !g.air && foot && G._floor(P, pos, false); if (!ground && !g.air && foot) P.y = f.y + 2; G._fly(g, P, ground, face, dt, null, this.E);
    if (g.cool > 0) return;
    const sees = S.clear(cx, cy + 0.4, cz, f.x, f.y, f.z);
    if (foot && d < 3 && !g.air) { g.st = 'thrust'; g.actT = 0.16; g.body.once('punch_r', 0.06, 1.25); }
    else if (!g.noSpear && foot && sees && d > 5 && d < 70 && Math.random() < 0.6) { g.st = 'throw'; g.actT = 0.3; g.body.once(g.body.first('throw_one_hand', 'punch_r'), 0.08, 1.7); }
    else if (!g.noSpear && (sees || d > 30)) { g.st = 'dive'; g.diveT = 0; if (!g.air) { g.air = true; g.vel.set(0, 4, 0); g.body.once('takeoff', 0.1); } }
    else g.cool = 0.4;
  }

  /* ---------------- the blow lands ---------------- */
  strike(g, f, power) {
    const app = this.app, T = app.traffic, x = f.x, y = f.y, z = f.z; let dx = f.x - g.pos.x, dz = f.z - g.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; f.hits++; this.quiet = 0;
    app.particles?.sparks?.(x, y, z, -dx, 0.5, -dz, 8, [1, 0.8, 0.4]);
    switch (f.kind) {
      case 'man': { const a = f.ref, v = 7 + 5 * power; app.crowd.knock(a, dx * v, 2.5 + power, dz * v, { dead: false, lie: 30, spin: 1.5, by: 'guard' }); app.audio?.punch?.(x, y, z, 0.7); if (a.state === ST.DOWN && !f.done) { f.done = true; this._count('men'); if (f.th && f.c && !a.custody && !a.dead) app.custody?.keep?.(f.c, f.th); } break; }          /* down, and kept for the police */
      case 'super': { const a = f.ref; let team = 0; for (const o of this.E) if (o.foe === f && !(o.daze > 0) && Math.hypot(o.pos.x - x, o.pos.z - z) < 18) team++; app.audio?.play?.('hit_metal', x, y, z, { gain: 0.8, ref: 14, rate: 0.6 });
        if (team < 3) { f.sw = Math.min(f.sw ?? 1, 0.25); break; }          /* alone against him: it only makes him angry */
        app.crowd.knock(a, dx * 36, 3, dz * 36, { dead: false, lie: 30, spin: 1, by: 'guard' }); if ((a.state === ST.DOWN || a.dead) && !f.done) { f.done = true; this._count('supers'); } break; }
      case 'car': case 'air': { const c = f.ref; T.hurt(c, Math.min(36, f.hp0 * 0.09 * power), 'guard'); T.damage?.(c, x, y, z, 0.5, 'guard'); app.audio?.impact?.(x, y, z, 1.3); if (c.hp <= 0 && !f.done) { f.done = true; this._count(f.kind === 'air' ? 'air' : 'cars'); } break; }
      case 'drone': app.siege._hitDrone(f.ref, 1, { x: dx * 60, y: 6, z: dz * 60 }); this._count('drones'); break;
      case 'rocket': { const SH = app.forces.shots, i = SH.indexOf(f.ref); if (i >= 0) { SH.splice(i, 1); this._bang(x, y, z, 1.2); this._count('rockets'); if (!g.body.oneShot) g.body.once('stagger_back', 0.08, 1.4); } break; }
      default: f.ref.hurt?.(1.5 * power, dx, 0.2, dz, 8, 'guard'); app.audio?.punch?.(x, y, z, 0.9);          /* the rival: they only help */
    }
  }

  /* ---------------- a blow at a guard: from (fx,fz), n of his strength, pushed back by `push` ---------------- */
  blow(g, fx, fz, n, push, f, noBlock) {
    if (g.daze > 0 || g.carry) return false; const app = this.app, pos = g.pos; let dx = pos.x - fx, dz = pos.z - fz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; this.quiet = 0;
    /* a step aside: about one in three, never when surrounded or struck from behind */
    const fwdx = -Math.sin(g.yaw), fwdz = -Math.cos(g.yaw), behind = fwdx * -dx + fwdz * -dz < -0.2; let near = 0; for (const o of this.foes.values()) if ((o.kind === 'man' || o.kind === 'super' || o.kind === 'boss') && Math.hypot(o.x - pos.x, o.z - pos.z) < 4) near++;
    if (!behind && near < 2 && !g.sl && Math.random() < (DODGE[g.rank] || 1 / 3)) { const side = Math.random() < 0.5 ? 1 : -1; g.sl = { x: -dz * side * 3.6, z: dx * side * 3.6, t: 0.26, lean: side * 0.45 }; if (!g.air && !g.body.oneShot) g.body.once(g.body.first('crouch_in', 'hit'), 0.05, 2.6); app.audio?.whoosh?.(pos.x, pos.y + 1, pos.z, 0.3); return false; }
    /* a captain's shield beside him takes it, one time in two */
    if (!noBlock && n > 0) for (const o of this.E) if (o !== g && o.rank === 'captain' && !(o.daze > 0) && o.pos.distanceToSquared(pos) < 12 && Math.random() < 0.5) { app.particles?.sparks?.(pos.x - dx * 0.5, pos.y + 1.2, pos.z - dz * 0.5, -dx, 0.5, -dz, 12, [1, 0.8, 0.4]); app.audio?.play?.('hit_metal', pos.x, pos.y + 1.2, pos.z, { gain: 0.8, ref: 14 }); if (!o.body.oneShot) o.body.once('punch_l', 0.06, 1.5); return false; }
    g.hp = Math.min(this.full(g), g.hp ?? this.full(g)) - n; g.sl = { x: dx * push, z: dz * push, t: 0.22, lean: 0 }; if (g.air && g.vel) { g.vel.x += dx * push; g.vel.z += dz * push; g.vel.y += push * 0.2; }
    g.body.once(g.body.first('stagger_back', 'stagger', 'hit'), 0.06, 1.3); app.particles?.sparks?.(pos.x - dx * 0.4, pos.y + 1.2, pos.z - dz * 0.4, -dx, 0.5, -dz, 8, [1, 0.8, 0.4]); if (n > 0) app.audio?.punch?.(pos.x, pos.y + 1.2, pos.z, 0.9);
    if (g.hp <= 0) this._daze(g); return true;
  }
  _daze(g) { this._leave(g); if (g.save) { g.save._gc = null; g.save = null; } g.daze = rnd(15, 20); g.downs = (g.downs || 0) + 1; g.drop = g.air ? rnd(5, 9) : 0; g.hp = 0; this._count('dazed'); this.quiet = 0; }

  /* ---------------- he strikes them himself: they step aside or take it, and never strike back ---------------- */
  _training(g) { const app = this.app; if (app.time - this.sayT > 12) { this.sayT = app.time; app.hud?.say?.('Training, sir?', 'public', 3, this._title(g).toUpperCase()); } }
  struck(ox, oy, oz, dx, dy, dz) {
    const px = ox + dx * 1.1, py = oy + dy * 1.1, pz = oz + dz * 1.1; let best = null, bd = 1.3; for (const g of this.G.list) { const d = Math.hypot(g.pos.x - px, g.pos.y + 1.15 - py, g.pos.z - pz); if (d < bd) { bd = d; best = g; } } if (!best) return false;
    const g = best; if (g.hp === undefined) { g.hp = this.full(g); g.downs = 0; g.cool = 0; } this._training(g); if (g.daze > 0) return true; const q = this.quiet; this.blow(g, ox, oz, 20, 5, null, true); this.quiet = q; return true;
  }
  ray(ox, oy, oz, dx, dy, dz, t) { let best = null, bt = t; for (const g of this.G.list) { const mx = g.pos.x - ox, mz = g.pos.z - oz; if (mx * mx + mz * mz > (t + 2) * (t + 2)) continue; for (const h of BODY) { const my = g.pos.y + h - oy, k = mx * dx + my * dy + mz * dz; if (k < 0.6 || k > bt) continue; if (mx * mx + my * my + mz * mz - k * k < 0.2) { bt = k; best = g; } } } this.hot = best; return best ? Math.max(0.1, bt - 0.3) : 0; }          /* the whole of him, head to shin */
  burned(hot, h) {
    const g = this.hot; if (!g) return; if (g.hp === undefined) { g.hp = this.full(g); g.downs = 0; g.cool = 0; } this._training(g); if (g.daze > 0) return;
    if (Math.random() < 0.3) this.app.particles?.sparks?.(h.x, h.y, h.z, 0, 1, 0, 2, [1, 0.6, 0.2]); g.hp -= hot * 100 / 7; if (g.hp <= 0) { const q = this.quiet, T = this.tally.dazed; this._daze(g); this.quiet = q; if (T) this.tally.dazed = T; else delete this.tally.dazed; }          /* his own doing: no word of it in their report */
  }
  /* a guard on his post who is dazed: on one knee until it has passed */
  dazedPost(g, dt) { g.daze -= dt; if (!g.fly) g.clip = 'kneel'; if (g.daze <= 0) { g.hp = this.full(g); g.downs = 0; if (!g.fly) g.clip = 'at_ease'; } }

  /* ---------------- catching the falling ---------------- */
  _catch(g, dt) {
    const app = this.app, ag = g.save, R = app.ragdolls, S = app.solids, ok = ag && ag.state === ST.DOWN && !ag.dead && R.flying(ag.id) && ag.y - (S.groundAt(ag.x, ag.z) || 0) > 1.2 && app.powers?.held?.ag !== ag;
    if (!ok) { if (ag) ag._gc = null; g.save = null; return false; }
    const v = R.vel(ag.id, RV) || { x: 0, y: 0, z: 0 }; LEAD.set(v.x, v.y, v.z); const t = Math.min(0.6, g.pos.distanceTo(A.set(ag.x, ag.y, ag.z)) / 90); A.set(ag.x + v.x * t, ag.y + v.y * t - 0.5, ag.z + v.z * t); g.cap = 0; g.lookMax = Math.max(2, g.pos.distanceTo(A)); this.quiet = Math.min(this.quiet, 5);
    let way = 0; const ex = ag.x - g.pos.x, ey = ag.y - 0.1 - g.pos.y, ez = ag.z - g.pos.z, near = Math.hypot(ex, ey, ez), high = ag.y - (S.groundAt(ag.x, ag.z) || 0);
    if (near < 12 && g.air) {          /* alongside: he falls with them, closes in, and only then takes them */
      const k = Math.min(1, dt * 7), c = near < 3 ? 5 : 3.2; g.vel.x += (v.x + ex * c - g.vel.x) * k; g.vel.y += (v.y + ey * c - g.vel.y) * k; g.vel.z += (v.z + ez * c - g.vel.z) * k;
      A.copy(g.pos).addScaledVector(g.vel, dt); if (!S.boxAt(A.x, A.y + 1, A.z)) g.pos.copy(A); else g.vel.set(0, 0, 0); g.clip = 'fly_cruise'; g.tilt = 0; if (Math.hypot(ex, ez) > 0.5) g.yaw = Math.atan2(-ex, -ez);
    } else if (g.air && (way = this._way(g.pos, A))) {          /* a clear way to them, or else over whatever stands between: as fast as he can fly */
      if (way < 1) way = 0;
      const dx = A.x - g.pos.x, dy = A.y - g.pos.y, dz = A.z - g.pos.z, l = Math.hypot(dx, dy, dz) || 1, sp = Math.min(160, l * 3 + 20), k = Math.min(1, dt * 4.5); g.vel.x += (dx / l * sp + v.x * way - g.vel.x) * k; g.vel.y += (dy / l * sp + v.y * way - g.vel.y) * k; g.vel.z += (dz / l * sp + v.z * way - g.vel.z) * k;
      g.pos.addScaledVector(g.vel, dt); g.clip = g.vel.length() > 110 ? 'fly_fast' : 'fly_cruise'; if (Math.hypot(dx, dz) > 0.5) g.yaw = Math.atan2(-dx, -dz); g.pitch = -Math.PI / 2 + 0.12 + Math.max(-0.9, Math.min(0.9, dy / l)) * 0.8; this.G.trailOf?.(g, dt);
    } else this.G._fly(g, A, false, g.yaw, dt, LEAD, this.E);
    const rel = Math.hypot(v.x - g.vel.x, v.y - g.vel.y, v.z - g.vel.z);
    if (near < 2.2 && (rel < 9 || high < 7)) { const sv = app.crowd.caught(ag, g.vel); g.save = null; g.lookMax = 0; g.carry = { ag, sv, to: null }; app.audio?.whoosh?.(g.pos.x, g.pos.y + 1, g.pos.z, 0.5); }
    return true;
  }
  /* the way to someone who falls: 1 straight there; 0.5 by a point over them, or straight up first (T is moved there); 0 none */
  _way(pos, T) {
    const S = this.app.solids, y = pos.y + 1, H = T.y + 12; if (S.clear(pos.x, y, pos.z, T.x, T.y + 1, T.z)) return 1;
    if (S.clear(pos.x, y, pos.z, T.x, H, T.z) && S.clear(T.x, H, T.z, T.x, T.y + 1, T.z)) { T.y = H; return 0.5; }
    if (pos.y < H - 2 && S.clear(pos.x, y, pos.z, pos.x, H + 1, pos.z)) { T.set(pos.x, H, pos.z); return 0.5; }
    return 0;
  }
  _carry(g, dt) {
    const app = this.app, G = this.G, S = app.solids, c = g.carry, ag = c.ag, pos = g.pos, crowd = app.crowd;
    if (!c.to) { let x = pos.x, z = pos.z; for (let i = 0; i < 14; i++) { const gy = S.groundAt(x, z) || 0; if (!S.boxAt(x, gy + 1, z) && !S.boxAt(x, gy + 3, z)) break; const a = i * 2.4; x = pos.x + Math.sin(a) * (6 + i * 5); z = pos.z + Math.cos(a) * (6 + i * 5); } c.to = new THREE.Vector3(x, S.groundAt(x, z) || 0, z); }          /* down to the street, not onto a roof */
    c.t = (c.t || 0) + dt; if (c.t > 9 && !c.again) { c.again = 1; const p = app.player.pos; c.to.set(pos.x + (p.x - pos.x) * 0.5, 0, pos.z + (p.z - pos.z) * 0.5); c.to.y = S.groundAt(c.to.x, c.to.z) || 0; }          /* he cannot get down there: towards Vanguard then */
    if (c.t > 16 && g.air) { const gy = S.groundAt(pos.x, pos.z) || 0; g.vel.set(0, 0, 0); pos.y = Math.max(gy, pos.y - 9 * dt); if (pos.y <= gy + 0.02) { g.air = false; g.clip = 'at_ease'; } }          /* the last way out: straight down where he is */
    else { g.cap = 16; if (g.air) G._fly(g, c.to, true, g.yaw, dt, null, this.E); } this.quiet = Math.min(this.quiet, 5);
    const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw); crowd.carry(ag, pos.x + fx * 0.42, pos.y + 0.28, pos.z + fz * 0.42, g.yaw + Math.PI);
    if (!g.air) {
      g.cap = 0; g.carry = null; ag._gc = null; ag.x = pos.x + fx * 0.8; ag.z = pos.z + fz * 0.8; ag.y = crowd.foot(ag.x, ag.z, pos.y); crowd.release(ag); if (ag.custody || ag.kind) return true; ag.fx = pos.x; ag.fz = pos.z; const sv = c.sv || {};
      if (sv.by === 'hero') { crowd._flee?.(ag, 1, 0.2); return true; }          /* he threw them himself: no thanks for that */
      ag.prev = 0; ag.state = 2; ag.t = 7; ag.speed = 0; ag.act = 'cry'; const P = app.people; P.play(ag.id, P.hasClip(ag.id, 'cry') ? 'cry' : P.hasClip(ag.id, 'scared') ? 'scared' : 'idle_nervous', 0.3); if (!sv.hard) app.rewards?.saved(ag, { kind: 'catch' }, true);
      app.rep?.report?.({ type: EV.RESCUE, x: ag.x, y: ag.y + 1, z: ag.z, saved: 1, hurt: sv.hard ? 1 : 0, killed: 0, detail: { kind: 'fall', grade: sv.hard ? 'messy' : 'clean' } }); this._count('saved');
    }
    return true;
  }

  /* ---------------- the spear in the air ---------------- */
  throw(g, f) {
    const G = this.G, app = this.app; if (!G.spearGeo || g.noSpear) return; const h = g.body.root?.getObjectByName?.('hand_r'), at = h ? h.getWorldPosition(B) : B.set(g.pos.x, g.pos.y + 1.4, g.pos.z);
    const me = this.pool.pop() || new THREE.Mesh(G.spearGeo, G.mat); me.userData.wind = ZERO4; me.userData.hide = 0; me.frustumCulled = false; me.castShadow = false; me.visible = true; if (!me.parent) app.gfx.scene.add(me);
    me.position.copy(at); this.spears.push({ g, f, me, out: true, t: 0, tr: 0 }); g.noSpear = true; app.audio?.whoosh?.(at.x, at.y, at.z, 0.7);
  }
  _spears(dt) {
    const app = this.app; for (let i = this.spears.length - 1; i >= 0; i--) {
      const s = this.spears[i], me = s.me, p = me.position, g = s.g; s.t += dt; const back = () => { g.noSpear = false; me.visible = false; this.pool.push(me); this.spears.splice(i, 1); };
      if (g.gone || s.t > 7) { back(); continue; }
      if (s.out && !this._alive(s.f)) s.out = false;
      const T = s.out ? A.set(s.f.x, s.f.y, s.f.z) : A.set(g.pos.x, g.pos.y + 1.3, g.pos.z), d = p.distanceTo(T), v = s.out ? 80 : 95, step = v * dt, reach = s.out ? RAD[s.f.kind] + 0.3 : 0.9;
      if (d <= step + reach) { if (s.out) { this.strike(g, s.f, 1.4); s.out = false; continue; } back(); continue; }
      B.copy(T).sub(p).multiplyScalar(1 / d); p.addScaledVector(B, step); me.quaternion.copy(Q.setFromUnitVectors(UP, s.out ? B : B.negate()));          /* point first on the way out; on the way back the shaft comes to the hand */
      if ((s.tr -= dt) <= 0) { s.tr = 0.02; app.particles?.spawn?.(PART.SPARK, p.x, p.y, p.z, { vx: 0, vy: 0, vz: 0, size: 0.06, life: 0.35, color: [1, 0.78, 0.36], alpha: 0.6, drag: 2, gravity: 0, spin: 0 }); }
    }
  }
  /* a guard is taken away: nothing of his is left behind */
  gone(g) { this._leave(g); for (let i = this.spears.length - 1; i >= 0; i--) if (this.spears[i].g === g) { const me = this.spears[i].me; me.visible = false; this.pool.push(me); this.spears.splice(i, 1); } if (g.save) { g.save._gc = null; g.save = null; } if (g.carry) { const ag = g.carry.ag; ag._gc = null; ag.y = this.app.crowd.foot(ag.x, ag.z, ag.y); this.app.crowd.release(ag); g.carry = null; } }
}
