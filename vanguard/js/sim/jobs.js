// The family's big jobs. Each one is two problems at a time, because one problem is nothing to him: the people on their
// knees or the car with the money, a boot with somebody in it that must not be smashed, two prison vans going two ways.
// Won: one of them talks, and that is a piece of evidence. Lost: money, guns, streets, or a captain out of his cell.
import { M } from './traffic.js';
import { placeName } from '../world/names.js';
import { pick } from './famtext.js';

const KINDS = ['heist', 'kidnap', 'truck', 'war', 'breakout'], ORDER = ['car', 'lookout', 'guns', 'wire'], cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const TALK = ['"All right, all right. The {name}. That is where it all goes. You did not hear it from me."', '"I want a deal. I drive for the {name}. I can draw you a map."', '"They left me there! They LEFT me! It is the {name}, everything goes to the {name}!"'];

export class Jobs {
  constructor(fam) { this.fam = fam; this.app = fam.app; this.timer = 200; this.live = null; this.vans = []; this.bag = []; this.count = { won: 0, lost: 0 }; }

  step(dt) {
    const fam = this.fam, J = this.live, hp = this.app.player.pos; for (let i = this.vans.length - 1; i >= 0; i--) { const v = this.vans[i]; if (v !== J?.van && (v.dead || Math.hypot(v.x - hp.x, v.z - hp.z) > 190 && v.mode !== M.HELD)) { this.vans.splice(i, 1); if (!v.dead) this.app.traffic.remove(v); } }
    if (J) { J.t += dt; const r = J.step(dt); if (r) this._end(J, r); return; }
    if (!fam.calm || fam.busy || fam.racket || fam.tail || fam.meet || fam.over || !fam.cur || (this.timer -= dt) > 0) return; const j = this.next(); this.timer = j ? 210 + Math.random() * 80 : 7;
  }
  next() { for (let i = 0; i < KINDS.length; i++) { if (!this.bag.length) this.bag = KINDS.slice().sort(() => Math.random() - 0.5); const k = this.bag.shift(); if (k === 'breakout' && this.fam.level < 1) continue; const j = this.start(k); if (j) return j; } return null; }
  start(kind) { const J = this['_' + kind](); if (!J) return null; J.kind = kind; J.t = 0; J.at = J.at || (() => J.c); this.live = J; return J; }
  _end(J, r) {
    const fam = this.fam, app = this.app, f = fam.cur, won = r === 'won'; this.live = null; this.count[won ? 'won' : 'lost']++; fam.s.jobs++; if (J.car && app.forces.units.includes(J.car)) J.car.own = false;
    if (won) {
      app.progress?.gain(140); app.rep.nudge(3, 0, J.good); if (f && !J.dead) { const id = ORDER.find(k => !f.s.clues[k]); if (id && fam.clues(f) < f.need) { fam.later(4, () => fam.toast('Suspect', pick(TALK).replaceAll('{name}', f.d.what))); fam.later(8, () => fam.clue(f, id)); return; } } if (f) { f.s.turf = Math.max(0.1, f.s.turf - 0.05); fam._turfs(); }
    } else if (r === 'lost') { fam.s.money += J.worth || 90; for (const q of fam.fronts) if (fam.open(q)) q.s.turf = Math.min(0.85, q.s.turf + 0.04); fam._turfs(); fam.later(3, () => fam.toast('Det. Amari', J.bad)); app.news?.push(J.head, 'bad'); }
    app.progress?.save();
  }
  _who() { return ['biz_m_navy', 'thug_m_beanie', 'thug_m_hood', 'thug_m_hoodie'].map(k => this.fam.char(k)); }
  // is it over, and how: nobody left who could do harm
  _state(c) { return !c || c.state === 'active' ? null : c.state === 'resolved' ? (c.method === 'lethal' ? 'dead' : 'ok') : 'bad'; }

  // ---------------------------------------------------------------- a car waits outside with the engine running
  _holdup(u, at, o) {
    const app = this.app, F = app.forces, T = app.troubles, k = F.kerb(at.x, at.z, 60); if (!k || k.d > 26) return null; const W = this._who(), thugs = [], victims = [], put = (a, b) => [at.x + at.tx * a + at.nx * b, at.z + at.tz * a + at.nz * b];
    for (const [i, a, b, w] of o.men) { const q = put(a, b), m = T._man(at.blk, q[0], q[1], at.yaw + w, i % 2 ? 'aim_rifle' : 'aim_pistol', { char: W[i % 4], long: i % 2 === 1, mode: i === 0 ? 'hold' : 'rob' }); if (m) thugs.push(m); }
    for (const [a, b] of o.folk) { const q = put(a, b), v = app.solids.boxAt(q[0], 1.1, q[1]) ? null : T._civ(at.blk, q[0], q[1], at.yaw, 'kneel'); if (v) victims.push(v); } if (thugs.length < 2 || !victims.length) { for (const m of thugs) app.crowd.remove(m.ag); for (const v of victims) app.crowd.remove(v); return null; }
    const car = F.errand(k); if (!car) { for (const m of thugs) app.crowd.remove(m.ag); for (const v of victims) app.crowd.remove(v); return null; } app.crowd.alarm(at.x, at.z, 34, 2);
    const c = T.begin(o.kind, { x: at.x, z: at.z, thugs, victims, unit: u || undefined, clock: 14, limit: 100, fam: true, what: o.what, radio: o.radio }), J = { c, car, worth: o.worth, good: o.good, bad: o.bad, head: o.head, chase: null };
    J.step = dt => {
      const K = car.c, near = c.seenHero || c.t > 70; if (!J.chase && !J.stop && (K.dead || K.mode !== M.SCRIPT)) { J.stop = true; app.hud?.toast('Police radio', 'The getaway car is not going anywhere. Now the people.', 'radio'); }
      if (!J.chase && !J.stop && near && (J.go = (J.go || 0) + dt) > (c.seenHero ? 4 : 0)) {
        car.kind = 'getaway'; car.K = { ...car.K, v: 24 }; F.send(car, null); K.lights = 1; app.audio?.skid?.(K.x, 0, K.z, 1); const b = T._chase({ u: car, police: 1, more: { fam: true, limit: 85, chars: [W[0], W[1]], what: o.car, radio: o.carRadio } }); J.chase = b && T.begin('chase', b); if (!J.chase) J.stop = true;
      }
      const a = this._state(c), b = J.stop ? 'ok' : this._state(J.chase); if (!a || !b) return J.t > 400 ? 'over' : null; J.dead = a === 'dead' && b === 'dead'; return a !== 'bad' && b !== 'bad' ? 'won' : a !== 'bad' || b !== 'bad' ? 'half' : 'lost';
    };
    // people on their knees by the door and the money driving away: he has a sniper to think of as well, later on
    if (this.fam.level >= 2 && Math.random() < 0.6) this.fam.later(9, () => { if (c.state === 'active') app.snipers.post(at.x, at.z, { n: 1, char: W[3], wait: 16, every: 12, what: 'A rifleman covering the robbery', radio: 'There is a rifle on a roof over the robbery, {place}. They are learning.' }); });
    return J;
  }
  _door(u) { const [, out] = this.app.shops.doorOut(u); return { x: out[0], z: out[1], tx: u.tx, tz: u.tz, nx: u.nx, nz: u.nz, yaw: u.yaw, blk: u.blk }; }
  _heist() {
    const u = this.app.troubles._unit(/bank/) || this.app.troubles._unit(/tech|clothes/); if (!u) return null; const bank = u.kind === 'bank'; this.app.shops.breakPane(u, 15, -u.nx * 6, 0, -u.nz * 6);
    return this._holdup(u, this._door(u), { kind: 'heist', men: [[0, -0.7, 0.2, 0.1], [1, 0.9, 0.2, 0], [2, -2.4, 1.2, 0.3], [3, 2.5, 1.3, -0.3]], folk: [[-1.5, 1.2], [0, 1.3], [1.4, 1.2]], what: `${bank ? 'Bank' : 'Jewel'} heist, crew of four`, radio: `Marchetti crew at ${u.name}, {place}. Four guns, people on their knees, and a black car with the engine running.`, car: 'Getaway car with the money', carRadio: 'The money is leaving, {place}! The gunmen are still at the door. You decide.', worth: 220, good: 'broke up a Marchetti heist', bad: 'They got the money and nobody got a face. That buys them another ten doors.', head: 'MARCHETTI CREW CLEANS OUT ' + u.name.toUpperCase() });
  }
  _truck() {
    const app = this.app, s = app.bigs._spot(110, 380); if (!s) return null; const k = app.forces.kerb(s.x, s.z, 40); if (!k) return null; const v = app.traffic.make('van', 0.3); if (!v) return null; const d = app.traffic.V.data, o = v.id * 64; d[o + 16] = 0.05; d[o + 17] = 0.075; d[o + 18] = 0.06; const back = 11, x = k.x - Math.sin(k.yaw) * back, z = k.z - Math.cos(k.yaw) * back; v.x = v.px = x; v.z = v.pz = z; v.y = v.py = 0; v.yaw = k.yaw; v.q.setFromAxisAngle({ x: 0, y: 1, z: 0 }, k.yaw); v.pq.copy(v.q); v.mode = M.PARKED; v.occ = null; v.v = 0;
    const nx = Math.sin(Math.atan2(s.x - k.x, s.z - k.z)), nz = Math.cos(Math.atan2(s.x - k.x, s.z - k.z)), J = this._holdup(null, { x: s.x, z: s.z, tx: nz, tz: -nx, nx: -nx, nz: -nz, yaw: Math.atan2(-nx, -nz), blk: s.b }, { kind: 'truck', men: [[0, -0.8, 0.3, 0], [1, 1, 0.3, 0.2], [2, -2.3, 0.9, 0.4], [3, 2.4, 0.8, -0.3]], folk: [[-0.7, 1.4], [0.8, 1.4]], what: 'Armored truck held up', radio: 'Armored truck stopped at {place}. The two guards are on their knees and somebody is cutting the door.', car: 'Black car with the truck’s money', carRadio: 'The bags are in the car, {place}. The guards still have guns on them. Your call.', worth: 260, good: 'saved an armored truck and its crew', bad: 'An armored truck, in daylight. The insurance people are crying in my office.', head: 'ARMORED TRUCK EMPTIED IN BROAD DAYLIGHT' });
    if (!J) app.traffic.remove(v); else { J.van = v; this.vans.push(v); } return J;
  }

  // ---------------------------------------------------------------- somebody is in the boot
  _kidnap() {
    const app = this.app, W = this._who(), who = pick([['the baker’s daughter', 'civ_f_tee'], ['a judge', 'biz_f_red'], ['a witness', 'civ_m_polo'], ['a bank manager', 'civ_m_shirt'], ['a reporter from the Ledger', 'civ_f_purple']]), b = app.troubles._chase({ police: 0, more: { fam: true, limit: 130, chars: [W[2], W[3]], what: `Kidnapped: ${who[0]}, in the boot of a car`, radio: `They took ${who[0]}, {place}. In the BOOT. Stop that car, but do not wreck it.` } }); if (!b) return null; const c = app.troubles.begin('kidnap', b), K = c.u.c, hp = K.hp;
    const J = { c, worth: 120, good: `brought ${who[0]} home`, bad: 'They paid. The family always pays. We found them on a bench, alive, thank God.', head: `RANSOM PAID FOR ${who[0].toUpperCase()}`, name: who[0], hard: 0 };
    J.step = dt => {
      const v = K.mode === M.SCRIPT ? K.v : K.body ? Math.hypot(K.body.linvel().x, K.body.linvel().y, K.body.linvel().z) : 0; if (K.mode !== M.HELD && J.v !== undefined && !J.out) { const j = Math.abs(v - J.v); if (j > 7) J.hard += (j - 7) * 0.06; } J.v = v; void dt;
      if (!J.out && c.state === 'active' && !c.run && !K.dead && K.burnt < 1) {
        J.out = true; J.hard = Math.max(J.hard, cl((hp - K.hp) / hp * 1.1)); const bx = K.x - Math.sin(K.yaw) * (Math.abs(K.z0) + 0.8), bz = K.z - Math.cos(K.yaw) * (Math.abs(K.z0) + 0.8), blk = app.crowd._nearBlocks(400)[0], bad = J.hard > 0.75, ag = blk && app.crowd._add(blk, bx, bz, K.yaw + Math.PI, 8, { act: bad ? 'crouch_idle' : 'scared', char: this.fam.char(who[1]) });
        if (ag) { ag.victim = true; app.people.play(ag.id, bad ? 'crouch_idle' : 'scared', 0, {}); c.victims.push(ag); app.bigs.remember(ag, { kind: 'kidnap', place: c.place }, !bad); J.ag = ag; } app.hud?.toast(bad ? 'Alive, but hurt' : 'Out of the boot', bad ? `The car took a beating, and so did ${who[0]}. An ambulance is on its way.` : `${who[0][0].toUpperCase() + who[0].slice(1)}, without a scratch. "I heard them say your name. They were scared."`); app.audio?.play?.('door_car', bx, 1, bz, { gain: 0.6, ref: 6 }); if (bad) app.rep.nudge(-2, 0, 'the kidnapped person was hurt');
      }
      const s = this._state(c); if (!s) return J.t > 300 ? 'over' : null; if (K.dead || K.burnt >= 1) { if (!J.out) { app.hud?.toast('Police radio', 'The car is burning. The boot... nobody got out.', 'radio'); app.rep.nudge(-6, 2, `${who[0]} died in the car`); app.log.add({ type: 'civilian_hurt', pos: { x: K.x, y: 1, z: K.z }, place: placeName(K.x, K.z), public: true, witnesses: 8, killed: 1, method: 'car', detail: { kind: 'kidnap', by: 'hero' } }); return 'half'; } } return s === 'ok' ? 'won' : J.out ? 'half' : 'lost';
    }; return J;
  }

  // ---------------------------------------------------------------- the others in town want a share
  _war() {
    const app = this.app, T = app.troubles, b0 = T._gang(); if (!b0) return null; const W = this._who(), other = [this.fam.char('civ_m_track'), this.fam.char('thug_m_hoodie')]; const men = []; for (const t of b0.thugs) { const { x, z, yaw } = t.ag, blk = t.ag.b; app.crowd.remove(t.ag); const m = T._man(blk, x, z, yaw, t.side ? 'aim_pistol' : 'aim_rifle', { mode: 'fight', side: t.side, long: !t.side, char: t.side ? pick(other) : pick(W.slice(0, 2)) }); if (m) { m.shotT = 0.5 + Math.random() * 2; men.push(m); } } b0.thugs = men; if (men.length < 4) { for (const m of men) app.crowd.remove(m.ag); return null; }
    const folk = app.crowd.around(b0.x, b0.z, 26).filter(a => !a.kind && (a.state === 0 || a.state === 1)).slice(0, 3); for (const a of folk) { a.state = 8; a.speed = 0; a.victim = true; app.people.play(a.id, 'cower', 0.2, {}); }
    const c = T.begin('war', { ...b0, victims: folk, fam: true, limit: 90, what: 'Gang war: Marchetti against Sable Street', radio: `The Marchettis and the Sable Street crew are shooting it out, {place}.${folk.length ? ` ${folk.length} people are lying between them.` : ''}` });
    return { c, worth: 60, good: 'stopped a gang war', bad: 'Sable Street is Marchetti now. Same shops, new collectors.', head: 'GANG WAR ENDS: ONE GANG LEFT', step: () => { const s = this._state(c); return !s ? (c.t > 300 ? 'over' : null) : s === 'bad' ? 'lost' : 'won'; } };
  }

  // ---------------------------------------------------------------- two vans, two directions
  _breakout() {
    const app = this.app, T = app.troubles, W = this._who(), fam = this.fam, cap = fam.fronts.find(f => f.s.cap === 'arrested' && !f.d.boss), l = []; for (let i = 0; i < 2; i++) { const b = T._chase({ police: i ? 0 : 1, more: { fam: true, limit: 95, chars: i === 0 && cap ? [fam.char(cap.d.captain.char), W[1]] : [W[2], W[3]], roles: i === 0 && cap ? ['captain', 'soldier'] : undefined, what: i === 0 && cap ? `Prison van: ${cap.d.captain.name}` : 'Prison van: the others', radio: i ? 'Second van going the other way, {place}. We cannot follow both.' : `Prison break! ${cap ? cap.d.captain.name + ' is' : 'Marchetti men are'} out, {place}. Two cars, two directions.` } }); if (!b) continue; l.push(T.begin('breakout', b)); }
    if (!l.length) return null; if (cap) app.news?.push(`PRISON BREAK: ${cap.d.captain.name.toUpperCase()} ON THE RUN`, 'bad');
    return { c: l[0], l, worth: 80, good: 'stopped a prison break', bad: 'Two cars, two directions, and we have an empty cell.', head: 'PRISON BREAK: THE CELLS ARE EMPTY', step: () => {
      const s = l.map(c => this._state(c)); if (s.some(q => !q)) return l[0].t > 400 ? 'over' : null; if (cap && s[0] === 'bad') { cap.s.cap = 'free'; cap.capT = 170; fam.toast('Det. Amari', `${cap.d.captain.name} is out. That one will want to see you again.`); fam.dirtyUi(); } if (cap && s[0] === 'dead') cap.s.cap = 'dead'; return s.every(q => q === 'bad') ? 'lost' : s.some(q => q === 'bad') ? 'half' : 'won'; } };
  }
}
