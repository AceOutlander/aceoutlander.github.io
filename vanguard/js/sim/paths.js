// The two paths of his training: what each step does in the city. The words and costs are in sim/training.js.
import { EV } from '../core/events.js';
import { P as PART } from '../gfx/particles.js';
import { S } from './crowd.js';
import { PATHS, STEPS, PCOST, GATE, HOLD } from './training.js';

const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), OUT = ['gone', 'arrested', 'down', 'out'];

export class Paths {
  constructor(app) { this.app = app; this.n = { hero: 0, tyrant: 0 }; this.standT = this.kneelT = 0; this.t = 0; this.mates = []; this.also = []; this.heals = new Map(); app.log.on(e => this._event(e)); }
  has(k) { const s = STEPS[k]; return !!s && (this.n[s.path] > s.n || this.app.skills?.trial === k); }
  get spent() { let c = 0; for (const p in PATHS) for (let i = 0; i < this.n[p]; i++) c += PCOST[i]; return c; }
  load(d) { for (const p in PATHS) this.n[p] = Math.max(0, Math.min(6, Math.round(+d?.[p] || 0))); this.standT = this.kneelT = 0; this.also = []; this.mates = []; }
  price(k) { const s = STEPS[k]; return this.n[s.path] === s.n ? s.cost : 0; }
  // why the step cannot be bought yet, or ''
  lock(k) { const s = STEPS[k], D = PATHS[s.path], r = this.app.rep; if (this.n[s.path] < s.n) return `First learn ${D.steps[s.n - 1].label}`; if (s.n === 5 && this.n[s.path] === 5 && r[D.by] < GATE) return `Needs ${GATE} ${D.by === 'love' ? 'Love' : 'Fear'}. You have ${Math.floor(r[D.by])}`; return ''; }
  buy(k) { if (this.app.skills.trial) return false; const g = this.app.progress, c = this.price(k); if (!c || this.lock(k) || g.points < c) return false; this.n[STEPS[k].path]++; g.spent += c; if (k === 'stand' || k === 'kneel') this.app.skills.sel = k; g.save(); return true; }

  /* strength back, for either of them */
  feed(n) { const app = this.app; app.guard.power = Math.min(100, app.guard.power + n); if (app.rival?.fighting) app.rival.strain = Math.min(100, app.rival.strain + n * 0.4); }
  _event(e) {
    if (e.type !== EV.CRIME_STOPPED || !this.has('feast') || e.detail?.by) return;
    const c = this.app.crimes.list.find(q => q.id === e.detail?.crime); if (e.method !== 'scare' && !e.detail?.stared && !c?.scared) return; this._pay(Math.max(1, c ? c.thugs.filter(t => !t.ag.dead).length : 1));
  }
  _pay(n) { const app = this.app; app.phone?.os?.pay(2000 * n, 'tribute'); this.feed(12 * n); }

  // ---------------------------------------------------------------- the hero
  hold(ag) { const app = this.app, h = app.powers.held; if (!this.has('three') || h?.kind !== 'person' || this.also.length > 1 || h.ag === ag || !app.crowd.hold(ag)) return false; ag.speed = 0; this.also.push({ ag, t0: app.time, x: ag.x, y: ag.y, z: ag.z }); app.hud?.toast(this.also.length > 1 ? 'Three at once' : 'Two at once', this.also.length > 1 ? 'His arms are full. Take them down to the street.' : 'One more fits.'); return true; }
  // the next one within reach of full hands
  more() {
    const app = this.app, p = app.player, q = p.pos; if (!this.has('three') || app.powers.held?.kind !== 'person' || this.also.length > 1) return null; let best = null, bd = 3.4; const threat = app.powers.held.ag.kind === 'thug';
    for (const o of app.crowd.around(q.x, q.z, 4)) { if (o === app.powers.held.ag || o.dead || [S.DOWN, S.HELD].includes(o.state) || o.custody || !(o.victim || o.hurt || threat && o.kind === 'thug')) continue; const d = Math.hypot(o.x - q.x, (o.y - q.y) * 0.8, o.z - q.z); if (d < bd && Math.abs(o.y - q.y) < 3) { bd = d; best = o; } } return best;
  }
  next() { const o = this.also.shift(); if (o) this.app.powers.held = { kind: 'person', ag: o.ag, t0: this.app.time, x: o.ag.x, y: o.ag.y, z: o.ag.z, caught: o.caught }; }
  // the others he carries: one on the left arm, one behind the first on the right
  carry(yaw) {
    const app = this.app, p = app.player, P = app.people, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = -fz, rz = fx; if (!app.powers.held && this.also.length) { this.next(); return; }
    this.also.forEach((o, i) => { if (o.ag.state !== S.HELD) return; const k = Math.min(1, (app.time - o.t0) / 0.25), s = i ? 1.15 : -1, b = i ? -0.3 : 0.12, x = p.view.x + rx * 0.62 * s + fx * b, z = p.view.z + rz * 0.62 * s + fz * b, y = Math.max(p.view.y + (i ? 0.2 : 0.12), app.solids.groundAt(x, z, p.view.y + 1)); app.crowd.carry(o.ag, o.x + (x - o.x) * k, o.y + (y - o.y) * k, o.z + (z - o.z) * k, yaw); P.place(o.ag.id, o.ag.x, o.ag.y, o.ag.z, o.ag.yaw); });
  }
  // nobody innocent dies beside him
  safe(ag) { if (!(this.standT > 0) || ag.kind === 'thug') return false; const q = this.app.player.pos; return Math.hypot(ag.x - q.x, ag.z - q.z) < 60; }
  stand() { const app = this.app, q = app.player.pos; this.standT = 20; app.fx.ring(q.x, q.y, q.z, 60); for (let i = 0; i < 60; i++) { const a = R(6.283), r = R(1, 8); app.particles.spawn(PART.SPARK, q.x + Math.cos(a) * r, q.y + R(2), q.z + Math.sin(a) * r, { vy: R(1, 4), size: 0.06, life: R(1, 2.4), color: [2, 1.5, 0.7], alpha: 1, drag: 0.4, gravity: -0.2, spin: 0 }); } app.crowd.cheer?.(q.x, q.z, 40); this.feed(40); app.hud?.toast('Stand with me', 'Nobody dies here. Not for the next twenty seconds.', 'good'); }

  // ---------------------------------------------------------------- the tyrant
  kneel() {
    const app = this.app, q = app.player.pos, C = app.crowd, P = app.people; this.kneelT = 15; app.fx.ring(q.x, q.y, q.z, 60); app.cam.addShake(0.5); app.audio?.boom?.(q.x, q.y + 1, q.z); let n = 0, first = null;
    for (const a of C.around(q.x, q.z, 60)) { if (a.kind || a.dead || a.custody || a.iced || ![S.WALK, S.STAND, S.WATCH, S.FLEE, S.COWER].includes(a.state) || Math.abs(a.y - q.y) > 30) continue; C.freeze(a, q.x, q.z); if (a.state !== S.FROZEN) continue; a.t = 15; a.knelt = app.time + 15; P.play(a.id, P.hasClip(a.id, 'kneel') ? 'kneel' : 'cower', 0.35); n++; first = first || a; }
    for (const th of app.skills.thugs(q.x, q.y, q.z, 60, 30)) if (!th.hard) app.skills.lose(th); for (const u of app.escalation.units) { const a = u.ag; if (a.dead || a.state !== S.SCRIPT || Math.hypot(a.x - q.x, a.z - q.z) > 60) continue; u.kneelT = app.time + 15; P.play(a.id, P.hasClip(a.id, 'kneel') ? 'kneel' : 'cower', 0.35); n++; }
    app.skills.stall(q.x, q.y, q.z, 60, 9); if (app.rival?.fighting && app.rival.pos.distanceTo(q) < 60) { app.rival.vel.multiplyScalar(0.2); app.rival.hurt(8, 0, 0, 0, 0, 'fear'); } this.feed(40);
    if (first) app.rep.nudge(-1.5, 2.5, 'made a whole street kneel'); app.hud?.toast('Kneel', n ? `${n} people go down. Nobody looks up.` : 'There is nobody here to kneel.');
  }
  // the end of a fight: called when a full punch has met a criminal
  blow(s) {
    const app = this.app; if (!this.has('finish') || !s.heavy || s.rec.what !== 'thug') return; const q = app.player.pos, L = app.skills.thugs(q.x, q.y, q.z, 60, 14); app.slowT = Math.max(app.slowT || 0, 0.55); app.cam.addShake(0.8); app.fx.ring(q.x, q.y, q.z, 10); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; app.particles.dustBurst(q.x + Math.cos(a) * 1.6, q.y + 0.15, q.z + Math.sin(a) * 1.6, Math.cos(a), 0.35, Math.sin(a), 0.5, [0.55, 0.53, 0.5], 4); } if (q.y < 3) app.traffic.shock(q.x, q.y, q.z, 7, 0.2);
    let n = 0; for (const th of L) if (!th.hard && th.ag !== s.rec.hit) { app.skills.lose(th); n++; } this.feed(15); if (n) { app.rep.nudge(0, Math.min(2, 0.5 * n), 'ended a fight with one blow'); app.hud?.toast('The last blow', n > 1 ? `The other ${n} have stopped fighting.` : 'The other one has stopped fighting.'); }
  }
  // the stare holds a criminal: he turns on his own
  broken(ag, hold) {
    const app = this.app; if (ag.kind === 'police' && hold > 0.7 && this.has('turn')) { const u = app.escalation.units.find(q => q.ag === ag); if (u && !u.ours) this.turn(u); return; } if (!this.has('mind') || hold < 0.8 || ag.turned || ag.kind !== 'thug') return; const c = app.crimes.active.find(q => q.thugs.some(t => t.ag === ag)), th = c?.thugs.find(t => t.ag === ag); if (!th || th.role === 'captain' || th.toldHard || OUT.includes(th.mode)) return; ag.turned = true; const L = c.thugs.filter(t => t !== th && !OUT.includes(t.mode) && !t.ag.dead && t.ag.state !== S.DOWN && t.ag.state !== S.HELD && t.role !== 'captain').sort((a, b) => Math.hypot(a.ag.x - ag.x, a.ag.z - ag.z) - Math.hypot(b.ag.x - ag.x, b.ag.z - ag.z)).slice(0, 3);
    if (L.length) { this.turns = this.turns || []; this.turns.push({ ag, th, L, t: 0.5 }); ag.iced = 1; ag.spooked = false; ag.staredAt = app.time; if (th.armed) app.people.play(ag.id, 'aim_pistol', 0.2); app.hud?.toast('One of them', '"Get out of my head! It was them! It was always them!"'); } else if (th.hard) { th.hard = false; ag.spooked = true; app.hud?.toast('One of them', 'The hard man sits down on the kerb and does not get up.'); }
  }
  _turns(dt) {
    const app = this.app; if (!this.turns?.length) return; for (let i = this.turns.length - 1; i >= 0; i--) { const q = this.turns[i], a = q.ag; if (a.dead || a.state === S.DOWN || a.state === S.HELD || a.custody || !q.L.length) { this.turns.splice(i, 1); a.iced = 0; if (!a.dead && a.state !== S.DOWN) { q.th.hard = false; a.spooked = true; } continue; } if ((q.t -= dt) > 0) continue; q.t = 0.7; const t = q.L.shift().ag; if (t.dead || t.state === S.DOWN) continue; a.yaw = Math.atan2(t.x - a.x, t.z - a.z); const d = Math.hypot(t.x - a.x, t.z - a.z) || 1; if (q.th.armed) { app.audio?.shot?.(a.x, a.y + 1.4, a.z, 'pistol'); app.particles.sparks(a.x + Math.sin(a.yaw) * 0.7, a.y + 1.4, a.z + Math.cos(a.yaw) * 0.7, Math.sin(a.yaw), 0, Math.cos(a.yaw), 5, [2, 1.4, 0.5]); } app.crowd.knock(t, (t.x - a.x) / d * 5, 2, (t.z - a.z) / d * 5, { dead: false, spin: 1.5, lie: 30 }); }
  }
  // police who have changed sides (escalation.js asks; true = this officer is his now)
  turn(u) { const app = this.app; if (u.kind !== 'police' || !this.has('turn') || u.ours || this.mates.filter(m => !m.ag.dead && m.ag.state !== S.DOWN).length > 3) return !!u.ours; u.ours = true; u.mode = 'ours'; u.t = 0; u.ag.state = S.SCRIPT; this.mates.push(u); app.people.play(u.ag.id, 'idle_look', 0.3); app.hud?.toast('Police', ['"What are your orders?"', '"We work for him now. Everybody does."', '"Do not make me choose. Fine. I choose him."'][Math.floor(R(3))]); app.rep.nudge(-0.6, 1.6, 'an officer changed sides'); return true; }
  mate(u, dt) {
    const app = this.app, a = u.ag, q = app.player.pos, P = app.people, i = this.mates.indexOf(u), dx = q.x - a.x, dz = q.z - a.z, d = Math.hypot(dx, dz); if (i < 0) { u.ours = false; u.mode = 'leave'; return; } u.shotT -= dt; let foe = null, bd = 34;
    for (const th of app.skills.thugs(a.x, a.y, a.z, 34)) { const e = Math.hypot(th.ag.x - a.x, th.ag.z - a.z); if (th.mode !== 'surrender' && e < bd) { bd = e; foe = th.ag; } } for (const o of app.escalation.units) if (!o.ours && o.mode !== 'leave' && !o.ag.dead && o.ag.state === S.SCRIPT) { const e = Math.hypot(o.ag.x - a.x, o.ag.z - a.z); if (e < bd) { bd = e; foe = o.ag; } }
    const act = foe ? u.aim : d > 8 && q.y - a.y < 25 && u.t > 0.6 ? 'run' : 'idle_look'; if (act !== u.act) { u.act = act; P.play(a.id, act, 0.22); }
    if (foe) { a.yaw = Math.atan2(foe.x - a.x, foe.z - a.z); if (u.shotT <= 0) { u.shotT = R(0.8, 1.6); app.audio?.shot?.(a.x, a.y + 1.4, a.z, 'pistol'); app.particles.sparks(a.x + Math.sin(a.yaw) * 0.7, a.y + 1.4, a.z + Math.cos(a.yaw) * 0.7, Math.sin(a.yaw), 0, Math.cos(a.yaw), 5, [2, 1.4, 0.5]); if (Math.random() < 0.55 && app.solids.clear(a.x, a.y + 1.4, a.z, foe.x, foe.y + 1.2, foe.z)) app.crowd.knock(foe, Math.sin(a.yaw) * 4, 2, Math.cos(a.yaw) * 4, { dead: false, spin: 1.5, lie: 30 }); } }
    else if (act === 'run') { a.yaw = Math.atan2(dx, dz); const nx = a.x + Math.sin(a.yaw) * u.speed * dt, nz = a.z + Math.cos(a.yaw) * u.speed * dt; if (!app.solids.boxAt(nx, a.y + 1, nz)) { a.x = nx; a.z = nz; a.y = app.solids.groundAt(nx, nz, a.y + 1); } }
    if (d > 140) { this.mates.splice(i, 1); u.ours = false; u.mode = 'leave'; a.state = S.WALK; app.crowd._flee(a, 0, 0); a.despawnAt = app.time + 15; }
  }

  // ---------------------------------------------------------------- every step
  step(dt) {
    const app = this.app, p = app.player, q = p.pos, C = app.crowd; if (this.standT > 0) this.standT -= dt; if (this.kneelT > 0) this.kneelT -= dt; this._turns(dt); if (this.mates.length) this.mates = this.mates.filter(u => !u.ag.dead && app.escalation.units.includes(u));
    if (this.has('quick')) for (const c of app.crimes.active) if (!c.eased) { c.eased = true; if (c.limit) c.limit *= 1.5; if (c.clock) c.clock *= 1.5; }
    if ((this.t -= dt) > 0) return; if (this.kneelT > 0) for (const c of app.crimes.active) for (const th of c.thugs) if (th.mode === 'surrender' && !th.knelt && !th.ag.iced && th.t > 0.3) { th.knelt = true; app.people.play(th.ag.id, app.people.hasClip(th.ag.id, 'kneel') ? 'kneel' : 'cower', 0.35); } const D = 0.3; this.t = D; const evil = app.skills.evil;
    if (this.has('aura') && p.speed < 60) { for (const th of app.skills.thugs(q.x, q.y, q.z, 12, 8)) { const a = th.ag; if (th.hard || !th.armed || a.awed || a.iced) continue; a.awed = true; app.skills.lose(th); } if (evil && p.mode === 'ground') for (const a of C.around(q.x, q.z, 7)) if (!a.kind && [S.WALK, S.STAND].includes(a.state) && !a.fort && Math.abs(a.y - q.y) < 3 && !(app.time - a.shyAt < 12)) { a.shyAt = app.time; a.fx = q.x; a.fz = q.z; C._flee(a, 0, 0.4); } }
    if (this.has('calm') && !evil && p.speed < 4 && p.mode === 'ground' && !app.perks?.hurts?.some(h => app.time - h.t < 12)) { let n = 0; for (const a of C.around(q.x, q.z, 25)) if (!a.kind && !a.hurt && a.b && [S.FLEE, S.COWER, S.FROZEN].includes(a.state) && !a.iced && Math.abs(a.y - q.y) < 8 && Math.random() < 0.5) { C._resume(a); a.fleeAfter = false; a.seen = 0; n++; } if (n && app.time - (this.calmAt || -99) > 20) { this.calmAt = app.time; app.rep.nudge(Math.min(1, 0.15 * n), -0.2, 'calmed a frightened street'); } }
    if (this.has('heal') && p.speed < 6) this._heal(D, q);
  }
  _heal(D, q) {
    const app = this.app, C = app.crowd; for (const a of C.around(q.x, q.z, 5)) {
      const lying = a.state === S.DOWN && !a.dead && !a.rising && app.ragdolls.resting(a.id); if (a.kind || a.dead || Math.abs(a.y - q.y) > 2.5 || !(lying || a.hurt && a.state !== S.HELD) || a.cured) continue; const t = (this.heals.get(a) || 0) + D; this.heals.set(a, t); for (let i = 0; i < 4; i++) app.particles.spawn(PART.SPARK, a.x + R(-0.4, 0.4), a.y + R(0.1, 1), a.z + R(-0.4, 0.4), { vy: R(0.4, 1.2), size: 0.045, life: R(0.7, 1.4), color: [1.6, 1.5, 0.7], alpha: 1, drag: 0.6, gravity: -0.3, spin: 0 });
      if (t < 1.5) continue; this.heals.delete(a); a.hurt = false; a.bruised = false; if (lying) { a.lie = 0; a.cured = true; } this.feed(25); app.rep.nudge(0.8, -0.2, 'healed somebody with his hands'); if (app.time - (this.healSaid || -99) > 8) { this.healSaid = app.time; app.hud?.toast('Healing hands', ['"It does not hurt any more. How did you do that?"', '"I can feel my legs. I can feel my legs!"', '"Your hands are warm."'][Math.floor(R(3))], 'good'); }
    } if (this.heals.size > 40) this.heals.clear();
  }
}
