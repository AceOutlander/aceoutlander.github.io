// One business of the family while he is near it: the lookout across the street, two men at the door, the crew and the
// guests inside, the captain at the back table. And the night he walks in: a captain does not fight him, he makes him choose.
import { PSTATE as S } from './crowd.js';
import { M } from './traffic.js';
import { EV } from '../core/events.js';
import { placeName } from '../world/names.js';
import { SAY, POSTS, NEWS, DEAL, pick } from './famtext.js';
import { turn } from './family.js';

const FLOOR = 0.162, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), OUT = ['arrested', 'gone', 'surrender', 'down', 'out', 'cuffing'];

export class Front {
  constructor(fam, d, u) {
    this.fam = fam; this.d = d; this.u = u; this.app = fam.app; this.c = null; this.raid = null; this.alert = 0; this.squeeze = 0; this.extra = 0; this.heard = [0, 0, 0]; this.vanT = 12; if (!u) return;
    const [a, b] = this.app.shops.doorOut(u); this.door = { x: b[0], z: b[1] }; this.inDoor = { x: a[0], z: a[1] }; this.place = placeName(u.x, u.z); this.street = this.place.split(/ near | & /)[0];
  }
  // how much it takes to close this one: a bought councilman makes the judges ask for more
  get need() { return 2 + (this.d.boss && this.fam.s.bought.politician !== 'out' ? 1 : 0); }
  get words() { return this.d; }
  get s() { return this.fam.s.f[this.d.id]; }
  get kerb() { return this._kerb || (this._kerb = this.app.forces.kerb(this.door.x, this.door.z, 80) || { ...this.door, yaw: 0 }); }
  at(x, o) { const [a, b] = this.app.shops.at(this.u, x, o); return { x: a, z: b }; }

  // ---------------------------------------------------------------- who is there
  step(dt) {
    const s = this.s, p = this.app.player.pos, d = Math.hypot(p.x - this.u.x, p.z - this.u.z); this.squeeze = Math.max(0, this.squeeze - dt * 0.05); if (this.alert > 0) this.alert -= dt;
    if (this.u.gone || this.u.b.down || this.u.b.collapsed) { if (this.c) this._leave(); if (s.st !== 'shut') { s.st = 'shut'; if (['unknown', 'named'].includes(s.cap)) s.cap = 'free'; this.fam._turfs(); } return; }          /* the whole building came down */
    if (s.st === 'shut') { if (this.c && !this.raid && d > 230) this._leave(); return; }
    if (s.back > 0) { s.back -= dt; if (this.c && d > 230) this._leave(); return; }
    if (!this.fam.open(this)) return; if (!this.c && d < 190) this._enter(); if (!this.c) return; if (!this.raid && d > 270) return this._leave();
    if (!this.raid) { if (this.u.state && !this.in) this._inside(); else if (!this.u.state && this.in) this._empty(); if (s.st === 'hidden' && d < 34 && (this.seenT = (this.seenT || 0) + dt) > 4) { s.st = 'known'; this.fam.toast('Det. Amari', this.d.suspect); } this._quiet(); }
    else this._night(dt);
    if (this.look) this._talk(dt);
  }
  _add(role, o, yaw, act, char, x = {}) { const T = this.app.troubles, m = T._man(this.u.blk, o.x, o.z, yaw, act, { mode: 'post', char: this.fam.char(char), role, ...x }); if (!m) return null; m.home = { x: m.ag.x, z: m.ag.z, yaw }; m.see = 0; m.act = act; this.c.thugs.push(m); return m; }
  _enter() {
    const app = this.app, u = this.u, S0 = app.solids; this.c = { id: ++app.crimes.count, kind: 'front', fam: true, quiet: true, state: 'active', t: 0, x: this.door.x, z: this.door.z, y: 0, thugs: [], victims: [], limit: Infinity, seenHero: false, place: this.place, unit: u, think: (...a) => this._post(...a), onFree: c => this._free(c) }; app.crimes.list.push(this.c);
    const mid = (u.door.x0 + u.door.x1) / 2, half = (u.door.x1 - u.door.x0) / 2; for (const q of [-1, 1]) { let o = null; for (const [a, b] of [[0.85, 0.75], [1.1, 1.1], [1.5, 0.9], [0.9, 1.5]]) { const w = this.at(mid + q * (half + a), b); if (!S0.boxAt(w.x, 1.1, w.z)) { o = w; break; } } if (o) this._add('door', o, u.yaw + q * 0.25, q < 0 ? 'idle_a' : 'idle_look', 'biz_m_navy', { armed: false }); }
    // somebody at the station is on their payroll, and rings ahead
    if (this.fam.s.bought.cop === 'on' && this.fam.clues(this) >= this.need && Math.random() < 0.6) { this.alert = 70; this.extra = Math.min(2, this.extra + 1); this.fam.later(3, () => this.fam.toast('Det. Amari', 'They knew you were coming, before you did. Somebody in my own house is talking.')); }
    // the pavement on the far side of the street
    if (!(this.quietT > app.time)) { let road = false; find: for (let o = 6; o < 46; o++) for (const a of road ? [5, -5, 9, -9, 0] : [0]) { const w = this.at(u.W / 2 + a, o), g = S0.groundAt(w.x, w.z); if (g < 0.06) { road = true; break; } if (!road || g > 0.4) continue; const v = this.at(u.W / 2 + a, o + 0.9); if (S0.boxAt(v.x, 1.1, v.z)) continue; this.look = this._add('lookout', v, u.yaw + Math.PI, 'phone_text', 'thug_m_hood', { armed: false }); if (this.look) this.look.ag.brave = 0.5; break find; } }
    if (!this.car || !app.forces.units.includes(this.car) || this.car.c.dead) { const k = this.kerb, car = app.forces.errand({ x: k.x, z: k.z, yaw: k.yaw, b: k.b }); this.car = car; } else this.car.own = true;
    // what can be heard through the wall, whether or not anybody can be seen
    const D = u.D; this.voices = { room: { ...this.at(u.W * 0.78, -D * 0.3), y: 1.4 }, kitchen: { ...this.at(u.W * 0.5, -D - 2.6), y: 1.5 }, captain: { ...this.at(u.W * 0.2, -D * 0.82), y: 1.3 } };
  }
  _leave() {
    const C = this.app.crowd; this._empty(); if (this.c) { for (const th of this.c.thugs) if (!th.ag.custody && C.byPerson.get(th.ag.id) === th.ag) C.remove(th.ag); this.c.thugs = []; this.c.state = 'over'; this.c.t = 99; } this.c = null; this.look = null; this.voices = null; this.raid = null; this.squeeze = 0; if (this.car && this.car.c.mode === M.SCRIPT) this.car.own = false; this.car = null;
  }
  // the room is only furnished when he is close: crew and guests come with it
  _inside() {
    const app = this.app, u = this.u, C = app.crowd, armed = Math.max(1, this.d.crew - (this.s.clues.guns ? 2 : 0)) + this.extra, L = app.shops.spots(u, armed + 7, 0.95); if (L.length < 5) return; this.in = []; u.folk = u.folk || []; const face = o => Math.atan2(this.inDoor.x - o.x, this.inDoor.z - o.z), g = o => ({ inside: true, y: FLOOR, ...o });
    const b = L.shift(); this.cap = this._add('captain', b, face(b), 'talk_a', this.d.captain.char, g({ armed: false })); this.cap.hard = true; if (this.cap) this.in.push(this.cap); this.voices.captain = { x: b.x, y: 1.4, z: b.z }; this.table = L.shift();
    const big = L.shift(), e = this._add('enforcer', big, face(big), 'idle_angry', 'biz_m_navy', g({ armed: false, long: true })); if (e) { app.people.scale[e.ag.id] = 1.09; e.ag.brave = 0.9; this.in.push(e); }
    this.gunner = null; for (let i = 1; i < armed && L.length > 3; i++) { const o = L.splice(Math.floor(L.length / 2), 1)[0], m = this._add('soldier', o, face(o), i % 2 ? 'idle_look' : 'idle_b', i % 2 ? 'biz_m_navy' : 'thug_m_beanie', g({ armed: false })); if (m) { this.in.push(m); if (!this.gunner && this.d.tricks.includes('missile')) { this.gunner = m; m.long = true; } } }
    this.guests = []; for (const o of L.slice(0, 5)) { const ag = app.troubles._civ(u.blk, o.x, o.z, Math.random() * 6.28, pick(['talk_a', 'listen', 'laugh', 'idle_a', 'talk_b'])); if (!ag) continue; ag.y = FLOOR; ag.shop = u; ag.hx = o.x; ag.hz = o.z; u.folk.push(ag); this.guests.push(ag); this.c.victims.push(ag); } this._set(true); void C;
  }
  _set(v) { const P = this.app.people; for (const m of this.in || []) P.indoor[m.ag.id] = v ? 1 : 0; for (const g of this.guests || []) P.indoor[g.id] = v ? 1 : 0; }
  _empty() { const C = this.app.crowd; for (const m of this.in || []) { if (m.ag.custody) continue; if (C.byPerson.get(m.ag.id) === m.ag) C.remove(m.ag); const i = this.c?.thugs.indexOf(m) ?? -1; if (i >= 0) this.c.thugs.splice(i, 1); } for (const g of this.guests || []) if (C.byPerson.get(g.id) === g && g.shop === this.u) C.remove(g); if (this.c) this.c.victims = []; this.in = null; this.guests = null; this.cap = null; if (this.bomb && this.bomb.state === 'active' && this.bomb.still) { this.bomb.state = 'over'; this.bomb.t = 0; this.bomb.done?.(this.bomb); } this.bomb = null; }

  // ---------------------------------------------------------------- standing guard
  _post(c, th, dt, d, low) {
    const app = this.app, ag = th.ag, hp = app.player.pos, P = app.people, dy = hp.y - ag.y; if (th.role === 'captain' && this.raid) return this._captain(th, dt, d); if (this.raid) return;
    if (th.role === 'lookout') {
      ag.yaw = turn(ag.yaw, th.home.yaw + Math.sin(c.t * 0.32) * 1.15, dt * 1.6); if (th.call > 0) { th.call -= dt; if (th.call <= 0) { this.alert = 90; th.see = 0; P.play(ag.id, 'phone_text', 0.4); this.fam.toast('Lookout', pick(SAY.lookoutCall)); this._jumpy(); } return; }
    }
    const reach = th.role === 'lookout' ? 40 : th.inside ? 12 : 26, high = th.role === 'lookout' ? 15 : th.inside ? 4 : 9; if (d > reach || dy > high || dy < -3) { th.see = Math.max(0, th.see - dt * 0.4); return; }
    const a = Math.abs(Math.atan2(Math.sin(Math.atan2(hp.x - ag.x, hp.z - ag.z) - ag.yaw), Math.cos(Math.atan2(hp.x - ag.x, hp.z - ag.z) - ag.yaw))), front = a < 1.25 || d < 2.2, clear = front && app.solids.clear(ag.x, ag.y + 1.6, ag.z, hp.x, hp.y + 1.3, hp.z); if (!clear) { th.see = Math.max(0, th.see - dt * 0.4); return; }
    th.see += dt / (0.5 + d / 26); if (th.see < 1) return;
    if (th.role === 'lookout') { if (this.alert > 0) return; th.call = 2.6; P.play(ag.id, 'phone_talk', 0.25, {}); if (d < 45) this.fam.toast('Lookout', 'He has seen you. He is dialling. Stop him!'); return; }
    if (d < 12 || th.inside) this.start('seen'); else if (!th.told) { for (const m of c.thugs) if (m.role === 'door') m.told = true; ag.yaw = Math.atan2(hp.x - ag.x, hp.z - ag.z); P.play(ag.id, 'refuse', 0.3); this.fam.toast('Marchetti soldier', this.d.guard); th.see = 0.3; }
  }
  _jumpy() { for (const m of this.c.thugs) if (m.mode === 'post' && m.role === 'door') m.ag.brave = Math.min(1, m.ag.brave + 0.25); }
  // somebody in the crew was hit, scared, taken or cuffed: that is no longer a quiet evening
  _quiet() { for (const m of this.c.thugs) if (m.role !== 'lookout' && m.mode !== 'post') return this.start('touched'); if (this.app.crowd.byPerson.get(this.look?.ag.id) !== this.look?.ag) this.look = null; if (this.u.broken && !this._was) { this._was = true; if (this.in && Math.hypot(this.app.player.pos.x - this.u.x, this.app.player.pos.z - this.u.z) < 30) this.start('glass'); } if (!this.u.broken) this._was = false; }

  // the lookout in his hands, or under his eyes
  _talk(dt) {
    const th = this.look, ag = th.ag, app = this.app, fam = this.fam, h = app.powers.held, up = h?.kind === 'person' && h.ag === ag; if (ag.dead) { this.look = null; this.quietT = app.time + 400; return; } if (th.mode === 'arrested' || ag.custody?.cuffed) { if (!this.s.clues.lookout && !th.mute) { th.mute = true; fam.toast('Lookout', '"Lawyer." In handcuffs he feels safe. You get nothing out of him now.'); } this.look = null; this.quietT = app.time + 200; return; } if (th.mode === 'gone') { this.look = null; this.quietT = app.time + 160; return; }
    if (this.s.clues.lookout) { this.squeeze = 0; return; } const p = app.player.pos, d = Math.hypot(p.x - ag.x, p.z - ag.z), stare = !up && app.powers.stareAt === ag && d < 13 && Math.abs(p.y - ag.y) < 6; if (!up && !stare) return; const alt = up ? app.player.altitude : 0; if (up && alt < 18) { if (!th.tip) { th.tip = true; fam.toast('Lookout', '"You cannot make me say anything, man. I know you. You are the nice one."'); } return; }
    this.squeeze = cl(this.squeeze + dt * (0.05 + (up ? cl((alt - 10) / 160, 0.06, 0.55) : 0.34))); if (up && !th.scr && alt > 40) { th.scr = true; app.audio?.scream?.(ag.x, ag.y, ag.z); }
    if (this.squeeze >= 1) { this.squeeze = 0; fam.toast('Lookout', pick(SAY.talk).replace('{short}', this.d.captain.short).replace('{captain}', this.d.captain.name)); fam.clue(this, 'lookout'); fam.s.habit[up ? 'lift' : 'stare'] = (fam.s.habit[up ? 'lift' : 'stare'] || 0) + 1; this.quietT = app.time + 500; }
  }

  // ---------------------------------------------------------------- the night he walks in
  start(why) {
    if (this.raid || !this.c) return; const app = this.app, s = this.s, fam = this.fam, c = this.c, n = fam.clues(this), known = !!s.clues.wire, H = fam.s.habit; if (!this.in && this.u.state) this._inside(); s.tries++; if (s.st === 'hidden') s.st = 'known'; if (s.cap === 'unknown') s.cap = 'named'; c.seenHero = true; c.kind = 'raid'; c.t = 0; this.raid = { t: 0, phase: 'greet', why, n, crew: c.thugs.filter(m => m.role !== 'lookout').length, love: app.rep.love, clean: true };
    app.crowd.alarm(this.door.x, this.door.z, 30, 1); app.audio?.hush?.(1.2); fam.dirtyUi();
    // they remember how he did it last time
    if (H.stare >= 3 && H.stare >= (H.fist || 0)) { for (const m of c.thugs) m.ag.brave = Math.min(1, m.ag.brave + 0.3); fam.later(2.2, () => fam.toast('Marchetti soldier', '"Do not look at his eyes! Look at the floor!"')); }
    for (const m of c.thugs) { if (m.mode !== 'post' || m === this.cap) continue; const P = app.people; if (m.role === 'lookout') { m.mode = 'gone'; m.ag.state = S.WALK; m.ag.fx = this.door.x; m.ag.fz = this.door.z; app.crowd._flee(m.ag, 2, 0); m.ag.despawnAt = app.time + 25; continue; } if (m.role === 'door' && s.clues.lookout) m.ag.brave *= 0.45; m.mode = 'rob'; m.t = 0; m.armed = true; P.play(m.ag.id, m.long ? 'aim_rifle' : 'aim_pistol', 0.15 + Math.random() * 0.2, {}); } this.look = null;
    for (const g of this.guests || []) if (g.state === S.SCRIPT) app.people.play(g.id, pick(['scared', 'cower', 'hands_up']), 0.3, {});
    this.tricks = this.d.tricks.map(k => this['_t_' + k](known)).filter(Boolean);
    if (n < this.need) fam.toast('Det. Amari', 'You do not have enough on them! Whatever you drag out of there walks by supper.'); if (this.cap?.mode === 'post') fam.later(0.6, () => fam.toast(this.d.captain.name, pick(this.d.greet)));
  }
  // ---- the tricks. Each: { live(): still going, beat: taken away beforehand, arm(seconds, quick) }
  _t_bomb(known) {
    const app = this.app, T = { live: () => !!this.bomb && this.bomb.state === 'active' && !this.bomb.still, arm: sec => this._armBomb(sec) }; if (!this.in) { T.beat = true; return T; }
    { const o = this.table || this.cap?.home || this.inDoor, m = app.bigs.plant({ x: o.x, y: FLOOR, z: o.z }, { time: 58, more: { still: true, blind: !known, quiet: true, fam: true, crowdN: 0, near: 60, what: `Bomb in the ${this.d.what}`, radio: '', tip: ['Bomb squad', 'Out of the window with it and straight up. Above 1500 metres. The harder you fly, the faster it counts.'] } }); this.bomb = m; if (m) { m.m.visible = known; m.m.scale.setScalar(0.62); const pan = m.panel; m.panel = q => q.still ? { title: this.d.boss ? 'BEHIND THE BAR' : 'UNDER TABLE NINE', text: 'Not armed yet. Take it now, before he can use it.', k: 0 } : pan(q); const take = m.hold.taken; m.hold.taken = () => { take?.(); if (m.still) this._took(T); }; } } return T;
  }
  // the first helicopter his man sees. No man, no shot
  _t_missile() {
    const app = this.app, T = { live: () => !!T.c && T.c.state === 'active', check: () => { if (!T.fired && this.gunner && (OUT.includes(this.gunner.mode) || this.gunner.ag.dead)) this._beat(T); } }; if (!this.gunner) { T.beat = !this.in; return T; } T.mark = known => known ? this.gunner : null;
    T.arm = () => { if (T.beat || T.fired) return; T.fired = true; const a = this.gunner.ag, dx = this.u.nx * 0.5, dz = this.u.nz * 0.5; app.shops.breakPane?.(this.u, 15, this.u.nx * 9, 1, this.u.nz * 9); for (let i = 0; i < 26; i++) app.particles.spawn(1, this.door.x + dx * i, 1.5 + i * 1.1, this.door.z + dz * i, { vx: dx, vy: 2, vz: dz, size: 0.7, grow: 2, life: 2.5, alpha: 0.6 }); app.audio?.play?.('missile', this.door.x, 3, this.door.z, { gain: 1, ref: 40, wet: 0.3 }); app.audio?.explosion?.(this.door.x, 160, this.door.z, 1.2); T.c = app.bigs.start('heli'); void a; }; return T;
  }
  // two bags in two streets, one of them only ticks
  _t_bets(known) {
    const app = this.app, T = { live: () => !!T.a && (T.a.state === 'active' || T.b?.state === 'active') };
    T.arm = sec => { const s = [app.bigs._spot(70, 260), null]; for (let i = 0; i < 12 && s[0]; i++) { const q = app.bigs._spot(120, 480); if (q && Math.hypot(q.x - s[0].x, q.z - s[0].z) > 210) { s[1] = q; break; } } if (!s[1]) s[1] = app.bigs._spot(120, 480); if (!s[0] || !s[1]) return; const real = Math.random() < 0.5 ? 0 : 1, mk = i => app.bigs.plant(s[i], { time: sec + 6, more: { fam: true, quiet: true, dud: i !== real, what: known ? (i === real ? 'The real bomb,' : 'The empty bag,') : i ? 'Black bag,' : 'Red bag,', radio: '', near: 70, tip: known && i === real ? ['Bomb squad', 'That is the real one. Straight up, above 1500 metres.'] : ['Bomb squad', 'It could be this one, it could be the other one. Take it and find out.'] } }); T.a = mk(0); T.b = mk(1); for (const c of [T.a, T.b]) if (c?.dud) { const t = c.hold.taken; c.hold.taken = () => { t?.(); this.fam.later(0.9, () => { if (c.state === 'active') app.bigs._dud(c); }); }; } }; return T;
  }
  _t_snipers(known) {
    const app = this.app, T = { live: () => !!T.c && T.c.state === 'active' && app.snipers.left(T.c) > 0, check: () => { if (T.early && T.c && this.cap?.mode === 'post' && !T.live()) this._beat(T); } }; T.arm = (sec, quick) => { if (T.c) return; T.c = app.snipers.post(this.door.x + this.u.nx * 12, this.door.z + this.u.nz * 12, { n: this.d.boss ? 2 : 3, known, char: this.fam.char('thug_m_hoodie'), wait: known && !quick ? 32 : quick ? 9 : 14, every: 10, seen: true }); }; if (known) { T.early = true; T.arm(0, false); } return T;
  }
  // one of his tricks is off the table before he could use it
  _beat(T) { if (T.beat) return; T.beat = true; const m = this.cap, r = this.raid; if (!this.tricks.every(t => t.beat)) { this.fam.toast(this.d.captain.name, 'One trick less. The smile gets smaller.'); return; } if (r) r.phase = 'won'; if (m && m.mode === 'post') { m.mode = 'surrender'; m.t = 0; this.app.people.play(m.ag.id, 'hands_up', 0.4); } this.fam.later(0.8, () => this.fam.toast(this.d.captain.name, this.d.beat)); }
  // he knew where it was: the evening is over before it began
  _took(T) { const b = this.bomb; b.still = b.blind = false; const g = (this.guests || []).length + 4; this.fam.later(0.05, () => this.app.bigs.finish(b, 'clean', { saved: g, at: this.door, text: 'It was never armed. The bomb squad takes it from here.' })); this._beat(T); }
  _arm(sec, quick) {
    const r = this.raid; if (r.phase === 'won') return; r.phase = 'run'; r.armed = true; const L = this.tricks.filter(t => !t.beat); if (!L.length) return; this.fam.toast(this.d.captain.name, quick ? this.d.dropped : this.d.threat); for (const t of L) if (!t.armed) { t.armed = true; t.arm(sec, quick); }
  }
  _armBomb(sec) {
    const b = this.bomb, app = this.app; if (!b || b.state !== 'active' || !b.still) return; b.still = b.blind = b.quiet = false; b.left = sec; b.seenHero = true; b.m.visible = true; b.place = this.place; app.audio?.ui?.('buzz'); for (const g of this.guests || []) if (g.state === S.SCRIPT) app.people.play(g.id, 'cower', 0.3, {});
  }
  // the captain himself: he talks, then he goes
  _captain(th, dt, d) {
    const r = this.raid, app = this.app, ag = th.ag, hp = app.player.pos, P = app.people; if (r.phase === 'greet') { ag.yaw = turn(ag.yaw, Math.atan2(hp.x - ag.x, hp.z - ag.z), dt * 4); if (!th.bow) { th.bow = true; P.play(ag.id, 'present', 0.3); } return; } if (r.phase === 'won') return; void d;
    if (!th.path) { const inX = this.at((this.u.door.x0 + this.u.door.x1) / 2, -0.75), k = this.car?.c; th.path = [inX, this.at((this.u.door.x0 + this.u.door.x1) / 2, 1.5), ...(k ? [{ x: k.x, z: k.z, car: true }] : [{ ...this.kerb }])]; ag.shop = this.u; ag.leaving = { path: [], t: 0 }; if (!this.u.folk.includes(ag)) this.u.folk.push(ag); P.play(ag.id, 'run', 0.2, {}); }
    const q = th.path[0], dx = q.x - ag.x, dz = q.z - ag.z, e = Math.hypot(dx, dz), near = q.car ? this.car.c.hw + 0.9 : 0.4; if (e < near) { th.path.shift(); if (th.path.length) return; return this._atCar(th); }
    ag.yaw = turn(ag.yaw, Math.atan2(dx, dz), dt * 10); const v = 3.6 * dt; ag.x += dx / e * v; ag.z += dz / e * v; if (app.shops._inside(this.u, ag.x, 1, ag.z)) ag.y = FLOOR; else { ag.y = app.solids.groundAt(ag.x, ag.z); P.indoor[ag.id] = 0; th.inside = false; }
  }
  _atCar(th) {
    const app = this.app, fam = this.fam, u = this.car, k = u?.c, ok = k && !k.dead && k.mode === M.SCRIPT && k.burnt < 1 && app.forces.units.includes(u) && Math.hypot(k.x - th.ag.x, k.z - th.ag.z) < 6; const f = this.u.folk?.indexOf(th.ag) ?? -1; if (f >= 0) this.u.folk.splice(f, 1); th.ag.shop = null; th.ag.leaving = null;
    if (ok && fam.startFlight(this, u)) { app.crowd.remove(th.ag); th.mode = 'gone'; th.fled = true; this.car = null; app.audio?.play?.('door_car', k.x, 1, k.z, { gain: 0.5, ref: 6 }); return; }
    th.mode = 'surrender'; th.t = 0; app.people.play(th.ag.id, 'hands_up', 0.4); fam.toast(this.d.captain.name, this.d.noCar);
  }

  _night(dt) {
    const r = this.raid, c = this.c, app = this.app, p = app.player.pos, d = Math.hypot(p.x - this.u.x, p.y, p.z - this.u.z), cap = this.cap, b = this.bomb; r.t += dt; if (d < 60) r.away = 0; else r.away = (r.away || 0) + dt;
    if (this.u.state && !this.in && r.t < 20 && !r.over) this._inside(); if (!this.in && !r.filled && (r.w = (r.w || 0) + dt) < 15 && Math.hypot(this.app.player.pos.x - this.door.x, this.app.player.pos.z - this.door.z) < 90) { r.t = 0; return; } r.filled = true;          /* the ones inside are not there yet: it is not over with the doormen */
    for (const m of c.thugs) if (m.mode === 'out' || m.mode === 'arrested') { if (!m.count) { m.count = true; const H = this.fam.s.habit, k = c.scared ? 'stare' : 'fist'; H[k] = (H[k] || 0) + 1; } }
    if (r.phase === 'greet') { if (cap && cap.mode !== 'post') this._arm(32, true); else if (r.t > (this.tricks.some(t => t.early && !t.beat) ? 22 : 9) || r.away > (this.tricks.some(t => t.early && !t.beat) ? 20 : 5)) this._arm(58, false); else if (!cap && r.t > 2) r.phase = 'run'; }
    // the guests run for the door as soon as nobody holds a gun on them
    if (!c.freed && r.phase !== 'greet' && c.thugs.every(m => m === cap || !m.inside || OUT.includes(m.mode))) { c.freed = true; this._free(c); }
    for (const t of this.tricks) t.check?.(); const live = this.tricks.some(t => t.live()), done = c.thugs.every(m => OUT.includes(m.mode) && m.mode !== 'cuffing' || m.ag.dead || (m.mode === 'run' && Math.hypot(m.ag.x - this.door.x, m.ag.z - this.door.z) > 45)); if (done && r.phase === 'run' && this.tricks.some(t => !t.beat && !t.armed)) this._arm(30, true); void b;
    if (done && !live && r.phase !== 'greet' && !r.over) { r.over = true; r.overAt = r.t; if (c.state === 'active' && c.thugs.length) { for (const m of c.thugs) if ((m.mode === 'surrender' || m.mode === 'out') && !m.ag.dead && !m.ag.custody) { app.custody.keep(c, m); m.kept = true; } app.crimes._resolve(c, c.lethal ? 'lethal' : 'arrest'); } }
    if (r.over && r.t > r.overAt + 1.5 && !this.fam.flight) { if (this.d.boss && cap && !r.dealt) return this._deal(cap); if (!r.asking) return this._end(); } if (!r.over && (r.away > 150 || r.t > 420)) { r.fail = true; return this._end(); }
  }
  // the last of them has something to sell
  _deal(cap) {
    const r = this.raid, app = this.app, f = this.fate(cap); if (f !== 'arrested' && this.s.cap !== 'arrested') { r.dealt = true; return; }          /* at the door or in the wrecked car, she makes the same offer */ r.dealt = r.asking = true; const known = !!this.s.clues.wire, end = (t, k) => { this.fam.toast(this.d.captain.name, t); this.fam.s.deal = k; if (k !== 'took') app.conductor?.named?.(); if (k === 'gone') { r.let = true; app.rep.nudge(-3, 0, 'you let Donna Marchetti go'); } r.asking = false; };
    app.saga.ask({ who: this.d.captain.name, text: DEAL.text, css: '#e0453a', t: 25, def: 0, a: [['Take her in', 'No deals'], ['Let her go', 'You get the name'], ...(known ? [['"You will tell me in a cell."', 'You heard everything']] : [])], pick: i => i === 2 ? end(DEAL.cell, 'cell') : i === 1 ? end(DEAL.gone, 'gone') : end(DEAL.took, 'took') });
  }
  // out by the door, one after the other
  _free(c) { void c; for (const [i, g] of (this.guests || []).entries()) { if (g.state !== S.SCRIPT) continue; g.victim = false; this.fam.later(0.3 + i * 0.7, () => { if (this.app.crowd.byPerson.get(g.id) !== g || g.state !== S.SCRIPT) return; g.state = S.INDOOR; this.app.crowd._bolt(g, 2, false); g.despawnAt = this.app.time + 90; }); } }

  // what became of a man: arrested, dead, free, or not decided yet
  fate(m) { if (!m) return null; if (m.ag.dead) return 'dead'; if (m.mode === 'arrested' || m.kept || m.ag.custody) return 'arrested'; if (m.mode === 'gone') return 'free'; return null; }
  _end() {
    const fam = this.fam, s = this.s, app = this.app, c = this.c, r = this.raid, men = c.thugs.filter(m => m.role !== 'lookout'), inn = men.filter(m => ['arrested'].includes(this.fate(m))).length, dead = men.filter(m => m.ag.dead).length, m = men.find(q => q.role === 'captain'); const cf = this.fate(m); this.raid = null; if (m && !m.fled && cf) this.captain(r.let ? 'free' : cf, true); if (r.let && this.s.cap === 'arrested') { this.s.cap = 'jailed'; this.captain('free', true); } if (r.let && m && !m.ag.dead) { this.app.custody._forget?.(m.ag.custody || { call: { men: [] } }); m.ag.custody = null; this.app.crowd.remove(m.ag); m.mode = 'gone'; }
    const took = !r.fail && (inn + dead) >= Math.max(1, men.length * 0.5), n = r.n + (took ? 1 : 0); this.bomb = null; if (r.fail || n < this.need + 1) { s.back = r.fail ? 120 : 200; if (s.cap === 'arrested') s.cap = 'named'; if (!r.fail) { fam.toast('Det. Amari', `${r.n ? 'Not enough evidence' : 'No evidence'}, no case. Their lawyer had them out before the paperwork was dry. Find out more and go back.`); fam.head(NEWS.walked, {}, 'bad'); fam.post(POSTS.walk, { tone: 'bad' }); } else fam.toast('Det. Amari', 'They cleared the place out while you were gone. They will be back in a few minutes.'); app.progress?.save(); return fam.dirtyUi(); }
    this.close(inn, dead);
  }
  close(inn = 0, dead = 0) {
    const fam = this.fam, s = this.s, app = this.app, n = fam.app.shops ? this.shutN || 0 : 0; s.st = 'shut'; this.extra = 0; fam.head(NEWS.shut, { front: this.d.name, n: inn, place: this.street }); app.rep.nudge(dead ? 4 : 9, 0, `you shut down ${this.d.name}`); app.progress?.gain(300); fam.toast('Front shut down', `${this.d.name} is finished. $${this.d.take},000 a week and the guns that came with it, gone.`, 'rank');
    fam.later(3.5, () => { fam._turfs(); fam.toast(this.street, n > 1 ? `The shutters are going up. ${n} shops open again.` : 'The street is its own again.'); const p = app.player.pos; app.crowd.cheer(p.x, p.z, 60); for (const u of (this.units || []).slice(0, n)) if (Math.hypot(u.x - p.x, u.z - p.z) < 120) app.crowd.cheer(u.x + u.nx * 3, u.z + u.nz * 3, 14); }); fam.later(9, () => fam.post(POSTS.open, { place: this.street, shop: this.units?.[0]?.name || 'The bakery', tone: 'good', weight: 3 })); fam.later(20, () => fam.post(POSTS.open, { place: this.street, shop: this.units?.[1]?.name || 'The corner shop', tone: 'good', weight: 3 })); app.progress?.save(); fam.dirtyUi(); app.log.add({ type: EV.MISSION, witnesses: 0, detail: { kind: 'family', place: this.place, done: true } }); fam.closed(this);
  }
  captain(how, quiet = false) {
    const s = this.s, fam = this.fam, N = this.d.captain; if (s.cap === 'arrested' || s.cap === 'dead') return; s.cap = how; if (how === 'arrested') { fam.toast(N.name, this.d.caught); fam.head(NEWS.captain, { alias: N.alias, captain: N.name }); this.app.progress?.gain(150); if (!quiet) this.app.rep.nudge(4, 0, `you caught ${N.name}`); } else if (how === 'free' && this.d.boss) fam.toast('Det. Amari', 'She is on a plane. I will tell myself that is the same as winning.'); else if (how === 'free') { fam.toast('Det. Amari', `${N.name} got away. That one will be back for the money, they always are.`); this.capT = 150; } else fam.toast('Det. Amari', `${N.name} is dead. The Donna will want to know why.`); this.app.progress?.save(); fam.dirtyUi();
  }

  // ---------------------------------------------------------------- the panel at the top
  panel() {
    const r = this.raid; if (!r || r.over) return null; const men = this.c.thugs.filter(m => m.role !== 'lookout' && m.role !== 'captain'), left = men.filter(m => !OUT.includes(m.mode) && !m.ag.dead).length, g = (this.guests || []).filter(q => q.state === S.SCRIPT).length; if (r.phase === 'greet') return { title: this.d.name.toUpperCase(), text: `${left} armed men, ${g} guests. ${this.d.captain.name} wants to talk.`, k: cl(r.t / 9) }; const sn = this.app.snipers.panel(); if (sn && !left) return sn;
    return { title: left ? `${left} STILL ARMED` : 'THE ROOM IS YOURS', text: g ? `${g} guests inside` : 'The guests are out', k: 1 - left / Math.max(1, men.length) };
  }
}
