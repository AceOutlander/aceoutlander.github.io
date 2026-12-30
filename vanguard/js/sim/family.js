// THE MARCHETTI FAMILY. They live off a district through a front: money, guns, closed shops. Nobody in it is a match for
// him, so the work is finding out: follow the money from the sky, make a lookout talk, listen through a wall, stop the gun
// van. Every piece of evidence takes something away from them on the night he walks in. Two are enough to go in; without
// evidence the whole crew is out by supper.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { M } from './traffic.js';
import { placeName } from '../world/names.js';
import { Shutters } from '../gfx/shutters.js';
import { Front } from './front.js';
import { Jobs } from './jobs.js';
import { FRONTS, CLUES, SAY, POSTS, NEWS, BOUGHT, clueText, pick } from './famtext.js';

const V = () => new THREE.Vector3(), A = V(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), num = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or;
const TRADE = /market|cafe|bakery|books|florist|barber|clothes|shoes|laundry|diner|tech|pharmacy|gym|arcade|records|hotel/;
const fresh = () => ({ st: 'hidden', clues: {}, cap: 'unknown', back: 0, turf: 0.34, tries: 0 });

export class Family {
  constructor(app) {
    this.app = app; this.s = { on: false, money: 0, cur: '', habit: {}, bought: { cop: 'off', politician: 'off' }, deal: '', jobs: 0, f: {} }; for (const d of FRONTS) this.s.f[d.id] = fresh();
    this.shut = new Shutters(app.gfx.scene); this.fronts = FRONTS.map(d => new Front(this, d, app.units.find(u => u.fam === d.id))).filter(f => f.u);
    this.wait = 70; this.racketT = 0; this.jobs = new Jobs(this); this.meetT = 60; this.tail = null; this.racket = null; this.van = null; this.flight = null; this.marks = []; this.ear = 0; this.track = true; this._turfs();
  }
  char(id) { return this.app.people.byId[id]?.layer ?? this.app.people.chars.findIndex(c => c.id === id); }

  // ---------------------------------------------------------------- what is kept
  data() { const s = this.s; return { on: s.on, money: Math.round(s.money), cur: s.cur, habit: s.habit, bought: s.bought, deal: s.deal, jobs: s.jobs, f: Object.fromEntries(Object.entries(s.f).map(([k, f]) => [k, { ...f, turf: +f.turf.toFixed(3), back: Math.round(f.back) }])) }; }
  load(d) {
    if (!d || typeof d !== 'object') return; const s = this.s; s.on = !!d.on; s.money = num(d.money, 0, 1e9, 0); for (const k of ['stare', 'fist', 'lift']) s.habit[k] = num(d.habit?.[k], 0, 999, 0); s.cur = FRONTS.some(f => f.id === d.cur) ? d.cur : ''; for (const k in s.bought) if (['off', 'on', 'out'].includes(d.bought?.[k])) s.bought[k] = d.bought[k]; s.deal = ['gone', 'cell', 'took'].includes(d.deal) ? d.deal : ''; s.jobs = num(d.jobs, 0, 9999, 0);
    for (const F of FRONTS) { const f = d.f?.[F.id]; if (!f) continue; const o = s.f[F.id]; o.st = ['hidden', 'known', 'shut'].includes(f.st) ? f.st : 'hidden'; o.cap = ['unknown', 'named', 'free', 'arrested', 'dead'].includes(f.cap) ? f.cap : 'unknown'; o.back = num(f.back, 0, 600, 0); o.turf = num(f.turf, 0, 0.9, 0.34); o.tries = num(f.tries, 0, 999, 0); for (const c in CLUES) if (f.clues?.[c]) o.clues[c] = 1; } this.wait = Math.min(this.wait, 40); this._turfs(true);
  }

  // ---------------------------------------------------------------- who is on what
  get hero() { return this.app.bigs.hero; }
  get calm() { const a = this.app; return this.force || (this.hero && !a.conductor?.busy && !a.debug?.noCrime && !(a.rival?.active && !a.rival._ally?.()) && !a.saga?.op && a.escalation.level <= 2 && !a.airliners.ev?.blown && !a.bigs.busy); }
  get raid() { return this.fronts.find(f => f.raid) || null; }
  // the city leaves him alone while he is in the middle of it
  get busy() { return !!(this.jobs?.live && this.jobs.live.c.seenHero || this.meet && this._near(this.meet, 200) || this.raid || this.flight || (this.tail && this.tail.close) || this.ear > 0.5); }
  // two houses at a time; the Donna's only once all her captains have lost theirs
  open(f) { if (f.s.st === 'shut' || !this.s.on) return false; const kids = this.fronts.filter(q => !q.d.boss), n = kids.filter(q => q.s.st === 'shut').length; return f.d.boss ? n === kids.length : kids.indexOf(f) < n + 2 || f.s.st === 'known'; }
  // the one he is working on: his own pick on the phone, or the next one
  get cur() { const l = this.fronts.filter(f => this.open(f)); return l.find(f => f.d.id === this.s.cur) || l.find(f => f.s.st === 'known') || l[0] || null; }
  get level() { return this.fronts.filter(f => f.s.st === 'shut').length; }
  get over() { return this.s.on && this.fronts.every(f => f.s.st === 'shut'); }
  clues(f) { return Object.keys(f.s.clues).length; }

  toast(who, text, cls = 'radio') { this.app.hud?.toast(who, text, cls); }
  post(list, o = {}) { const F = this.app.phone?.feed; if (!F) return; const t = pick(list).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? ''); return F.post({ author: F._witness(), text: t, tone: o.tone || 'neutral', place: o.place, pos: o.pos, weight: o.weight || 2, cat: 'family' }); }
  head(list, o = {}, tone = 'good') { this.app.news?.push(pick(list).replace(/\{(\w+)\}/g, (_, k) => String(o[k] ?? '').toUpperCase()), tone); }

  clue(f, id) {
    if (f.s.clues[id] || f.s.st === 'shut') return; f.s.clues[id] = 1; if (f.s.st === 'hidden') f.s.st = 'known'; if (id !== 'guns' && f.s.cap === 'unknown' && id !== 'car') f.s.cap = 'named'; const n = this.clues(f), T = clueText(f.d, id); this.s.cur = f.d.id;
    this.app.audio?.ui?.('notify'); this.toast('Evidence ' + n + ' of 4', T.done + ' ' + T.gain, 'rank'); this.app.progress?.gain(60); this.app.progress?.save();
    if (n === f.need) setTimeoutSafe(this, 5, () => this.toast('Det. Amari', `That is enough for a warrant. Go in when you are ready. More evidence makes it easier, and it is your call.`)); this.dirtyUi();
  }
  dirtyUi() { const u = this.app.phone?.ui; if (u) u.dirty = true; }

  // ---------------------------------------------------------------- the streets that pay
  _turfs(now = false) {
    for (const f of this.fronts) { const shut = f.s.st === 'shut' || !this.s.on, own = f.units || (f.units = this.app.shops.around(f.u.x, f.u.z, f.d.near).filter(u => u.open && u.door && !u.fam && TRADE.test(u.kind)).sort((a, b) => (a.id * 0.618) % 1 - (b.id * 0.618) % 1)); const n = shut ? 0 : Math.round(own.length * f.s.turf); own.forEach((u, i) => { if (u.gone || u.wrecked) return; const want = i < n ? 1 : 0; if (!!u.closed !== !!want || now) this.shut.set(u, want, now || !this._near(u, 160)); }); f.shutN = n; if (!f.u.gone && !f.u.wrecked && (f.s.st === 'shut' || f.u.closed)) this.shut.set(f.u, f.s.st === 'shut' ? 1 : 0, now); }
  }
  // a house has fallen: what the others make of it
  closed(f) {
    const n = this.level, b = this.s.bought; if (this.s.cur === f.d.id) this.s.cur = ''; if (n >= 1 && b.cop === 'off') { b.cop = 'on'; this.meetT = 100; } if (n >= 4 && b.politician === 'off') { b.politician = 'on'; this.meetT = 45; }
    if (this.over) { this.later(12, () => { this.head(NEWS.over, {}); this.toast('Det. Amari', 'Thirty years. My father had a drawer for that family. I am going to go and empty it.'); this.app.progress?.unlock?.('family_over'); }); this.app.conductor?.wake?.(); }
    else if (n === 4) this.later(14, () => this.toast('Det. Amari', 'All four captains\' houses are shut. The money has only one door left to go through now. A red one.'));
    else this.later(14, () => this.toast('Det. Amari', pick(['One down. The others are going to be angrier, and more careful.', 'They are moving things around tonight. Look at the Family page, I sent you what I have.', 'You are on their wall now. With a red circle.'])));
  }
  _near(o, r) { const p = this.app.player.pos; return Math.hypot(o.x - p.x, o.z - p.z) < r; }

  // ---------------------------------------------------------------- every step
  step(dt) {
    const app = this.app, s = this.s; for (const q of this._later || []) if ((q.t -= dt) <= 0 && !q.done) { q.done = true; q.fn(); } if (this._later?.length) this._later = this._later.filter(q => !q.done);
    this.shut.step(dt, o => app.audio?.play?.('metal_groan', o.u.x, 2, o.u.z, { gain: 0.25, ref: 7, rate: 1.7 + Math.random() * 0.4 })); if (app.titleMode || app.intro?.on) return;
    if (!s.on) { if (!this.calm || (this.wait -= dt) > 0) { this._listen(dt); return; }          /* his ears work before the family war too */ s.on = true; this.racketT = 0; this._turfs(); app.log.add({ type: EV.MISSION, witnesses: 0, detail: { kind: 'family', place: '' } }); this.jobs.timer = 150; this.head(NEWS.open, { place: placeName(this.fronts[0].u.x, this.fronts[0].u.z).split(/ near | & /)[0] }, 'bad'); }
    for (const f of this.fronts) f.step(dt);
    if (this.racket) this._racketStep(dt); if (this.tail) this._tail(dt); if (this.van) this._van(dt); if (this.flight) this._flight(dt); this._listen(dt);
    this.jobs.step(dt); if (this.meet) this._meetStep(dt); const f = this.cur; for (const q of this.fronts) if (q.s.cap === 'free' && !q.d.boss && this.calm && !this.flight && !this.raid && (q.capT = (q.capT ?? 150) - dt) <= 0) this._sighting(q); if (!f) return;
    // left alone, they grow: another shop every few minutes
    if (this.hero && !this.raid && !app.paused) { for (const q of this.fronts) if (this.open(q)) { s.money += q.d.take * dt / 60; q.s.turf = Math.min(0.85, q.s.turf + dt * (q === f ? 0.00026 : 0.00012)); } if ((this._tt = (this._tt || 0) + dt) > 20) { this._tt = 0; const n = f.shutN; this._turfs(); if (f.shutN > n) { const u = f.units[f.shutN - 1]; this.post(POSTS.closed, { shop: u.name, n: f.shutN, place: placeName(u.x, u.z).split(/ near | & /)[0], tone: 'bad' }); } } }
    if (this.calm && !this.raid && !this.racket && !this.tail && !this.flight && !this.meet && !this.jobs.live && (this.racketT -= dt) <= 0 && this.app.calm.room) { const q = !f.s.clues.car && f.s.back <= 0 ? f : this.fronts.find(o => this.open(o) && o.s.st === 'hidden'); if (!q || !this._racket(q)) this.racketT = q ? 8 : 40; }
    if (this.calm && !this.raid && !this.racket && !this.tail && !this.flight && !this.meet && !this.jobs.live && (s.bought.cop === 'on' || s.bought.politician === 'on') && (this.meetT -= dt) <= 0) { if (!this._meet(s.bought.politician === 'on' ? 'politician' : 'cop')) this.meetT = 10; }
    if (this.calm && !this.raid && !this.van && !this.tail) for (const q of this.fronts) if (this.open(q) && q.s.st === 'known' && !q.s.clues.guns && (q.s.clues.lookout || q.s.clues.wire) && this._near(q.u, 420) && (q.vanT -= dt) <= 0) { this._sendVan(q); break; }
  }
  later(t, fn) { (this._later || (this._later = [])).push({ t, fn }); }

  // ---------------------------------------------------------------- a shop pays, or else
  _racket(f) {
    const app = this.app, p = app.player.pos, F = app.forces, S0 = app.shops; let l = app.units.filter(u => u.open && u.door && !u.closed && !u.fam && !u.wrecked && !u.gone && TRADE.test(u.kind)).map(u => ({ u, d: Math.hypot(u.x - p.x, u.z - p.z), q: Math.hypot(u.x - f.u.x, u.z - f.u.z) })).filter(o => o.d > 75 && o.d < 620 && o.q > 230 && o.q < 1500 && !app.crimes.list.some(c => Math.hypot(c.x - o.u.x, c.z - o.u.z) < 60));
    l = l.sort((a, b) => (a.d + Math.max(0, a.q - 700)) - (b.d + Math.max(0, b.q - 700))).slice(0, 14); const o = l.length ? pick(l) : null; if (!o) return null; const u = o.u, [, out] = S0.doorOut(u), k = F.kerb(out[0], out[1], 70); if (!k || k.d > 24) return null;
    const yaw = Math.atan2(u.nx, u.nz), at = (a, b) => [out[0] + u.tx * a + u.nx * b, out[1] + u.tz * a + u.nz * b], T = app.troubles, navy = this.char('biz_m_navy'), thugs = [], hood = this.char('thug_m_beanie');
    const v = T._civ(u.blk, ...at(0, -0.7), yaw, 'refuse'); if (!v) return null; for (const [a, b, act, ch] of [[-0.75, 0.75, 'talk_angry', navy], [0.95, 0.9, 'idle_angry', hood]]) { const q = at(a, b), m = T._man(u.blk, q[0], q[1], Math.atan2(v.x - q[0], v.z - q[1]), act, { mode: 'post', char: ch, armed: false }); if (m) thugs.push(m); }
    const car = thugs.length ? F.errand(k) : null; if (!car) { app.crowd.remove(v); for (const t of thugs) app.crowd.remove(t.ag); return null; }
    const c = { id: ++app.crimes.count, kind: 'racket', fam: true, quiet: true, state: 'active', t: 0, x: out[0], z: out[1], y: 0, thugs, victims: [v], limit: Infinity, seenHero: false, place: placeName(u.x, u.z), unit: u, think: (...a) => this._lean(...a) }; app.crimes.list.push(c);
    this.racket = { c, u: car, f, phase: 'lean', t: 0 }; const st = c.place.split(/ near | & /)[0]; this.post(POSTS.racket, { shop: u.name, place: st, tag: st.replace(/\W/g, ''), pos: { x: c.x, y: 0, z: c.z }, tone: 'call' });
    this.toast('Det. Amari', this._told ? `They are collecting again, at ${u.name}. The black car, same as before.` : `Off the record: the Marchetti family is squeezing ${u.name}. You can stop those two. Or stay high, let them drive off, and see where the money goes.`); this._told = true; return c;
  }
  // the two at the door. Seen up close they fight or fold like anybody else, and the car is gone
  _lean(c, th, dt, d, low) {
    const app = this.app, R = this.racket, ag = th.ag, hp = app.player.pos, P = app.people; if (!R || R.c !== c) return;
    if (th.go) { const k = R.u.c, dx = k.x - ag.x, dz = k.z - ag.z, e = Math.hypot(dx, dz); if (e < k.hw + 0.9 || th.t > 9) { app.crowd.remove(ag); th.mode = 'gone'; th.armed = false; app.audio?.play?.('door_car', k.x, 1, k.z, { gain: 0.4, ref: 5 }); if (c.thugs.every(t => t.mode === 'gone')) { c.paid = true; c.state = 'over'; c.t = 0; } return; } ag.yaw = turn(ag.yaw, Math.atan2(dx, dz), dt * 7); ag.x += dx / e * 1.9 * dt; ag.z += dz / e * 1.9 * dt; ag.y = app.solids.groundAt(ag.x, ag.z); return; }
    if (d < 19 && low && hp.y - ag.y < 8 && app.solids.clear(ag.x, ag.y + 1.5, ag.z, hp.x, hp.y + 1.2, hp.z)) { if (!c.seenHero) { c.seenHero = true; this.toast('Marchetti soldier', pick(SAY.seen)); this._carGone(R); } th.armed = true; th.mode = app.crimes._plan(c, th); th.t = 0; if (th.mode === 'surrender') { th.armed = false; P.play(ag.id, 'hands_up', 0.2); } else if (th.mode === 'shoot') P.play(ag.id, 'aim_pistol', 0.15, {}); return; }
    if ((th.say = (th.say || 2 + Math.random() * 3) - dt) <= 0) { th.say = 6 + Math.random() * 4; if (this._near(c, 70)) this.toast('Marchetti soldier', pick(SAY.lean)); }
  }
  _carGone(R) { if (R.gone) return; R.gone = true; this.app.forces.send(R.u, null); this.app.audio?.skid?.(R.u.c.x, 0, R.u.c.z, 0.7); this.later(14, () => { R.u.own = false; }); }
  _racketStep(dt) {
    const R = this.racket, c = R.c, app = this.app, k = R.u.c; R.t += dt; const end = (t = 130) => { this.racket = null; this.racketT = t; };
    if (c.state !== 'active' && !c.paid) { this._carGone(R); if (c.state === 'resolved' && c.method !== 'lethal') this.toast(c.unit.name, '"They will be back on Friday. But tonight I sleep. Thank you."'); return end(); }
    if ((k.dead || k.mode !== M.SCRIPT) && !R.gone) { R.gone = true; if (!c.seenHero) { c.seenHero = true; for (const th of c.thugs) if (th.mode === 'post') { th.mode = 'surrender'; th.t = 0; c.scared = true; app.people.play(th.ag.id, 'hands_up', 0.2); } } }
    if (c.seenHero && !c.paid) { if (R.t > 200) end(); return; }
    if (R.phase === 'lean' && ((c.t > 15 && this._near(c, 420)) || c.t > 95)) { R.phase = 'go'; const v = c.victims[0]; app.people.play(v.id, 'nod', 0.4); for (const th of c.thugs) { th.go = true; th.t = 0; app.people.play(th.ag.id, 'walk_fast', 0.3, {}); } }
    if (c.paid) {
      app.crimes._freed(c); c.state = 'over'; c.t = 0; app.forces.send(R.u, { x: R.f.kerb.x, z: R.f.kerb.z }); if (R.u.goal) { const d = Math.hypot(k.x - R.f.u.x, k.z - R.f.u.z); R.u.K = { ...R.u.K, v: cl(d / 42, 13, 21) }; this.tail = { u: R.u, f: R.f, sus: 0, lost: 0, t: 0, close: this._near(k, 420) }; if (this.tail.close) this.toast('Det. Amari', 'They are moving. Stay above the roofs and keep the car in sight.'); } end(200);
    }
    if (!app.forces.units.includes(R.u) && this.racket) { for (const th of c.thugs) if (app.crowd.byPerson.get(th.ag.id) === th.ag) app.crowd.remove(th.ag); app.crimes._freed(c); c.thugs.length = 0; c.state = 'over'; c.t = 0; end(20); }
  }

  // ---------------------------------------------------------------- the ones they have bought
  // two men by a parked patrol car, or a councilman on foot. He has to hear it without being seen
  _meet(who) {
    const app = this.app, p = app.player.pos, B = BOUGHT[who], S0 = app.solids; let s = null; for (let i = 0; i < 8 && !s; i++) { const q = app.bigs._spot(130, 420); if (q && app.forces.kerb(q.x, q.z, 30)?.d < 14) s = q; } if (!s) return null; const a = Math.random() * 6.28, T = app.troubles, x2 = s.x + Math.sin(a) * 1.15, z2 = s.z + Math.cos(a) * 1.15; if (S0.boxAt(x2, 1.1, z2)) return null;
    const m1 = T._man(s.b, s.x, s.z, a, 'talk_a', { mode: 'post', char: this.char(B.char), armed: false, role: 'bought' }), m2 = m1 && T._man(s.b, x2, z2, a + Math.PI, 'listen', { mode: 'post', char: this.char('thug_m_beanie'), armed: false, role: 'soldier' }); if (!m2) { if (m1) app.crowd.remove(m1.ag); return null; } const k = app.forces.kerb(s.x, s.z, 30), car = app.forces.errand(k, 'errand'); void p;
    const c = { id: ++app.crimes.count, kind: 'meet', fam: true, quiet: true, state: 'active', t: 0, x: s.x, z: s.z, y: 0, thugs: [m1, m2], victims: [], limit: Infinity, seenHero: false, place: placeName(s.x, s.z), think: (cc, th, dt, d, low) => this._chat(cc, th, dt, d, low) }; app.crimes.list.push(c); const M0 = this.meet = { who, c, car, x: s.x, z: s.z, sus: 0, t: 0 };
    M0.src = { heard: [0, 0, 0], hint: 'Two voices down there. Aim at them.', alert: 0, got: false, list: [{ who: B.who, line: B.line, key: true, q: { x: s.x, y: 1.6, z: s.z } }, { who: 'Marchetti soldier', line: B.other, q: { x: x2, y: 1.6, z: z2 } }], done: () => this._caught(who) }; this.toast('Det. Amari', B.radio.replace('{place}', c.place)); return c;
  }
  _chat(c, th, dt, d, low) { const p = this.app.player.pos, M0 = this.meet; if (!M0 || M0.c !== c || M0.off) return; const dy = p.y - th.ag.y, seen = (d < 24 && dy < 20 || d < 11 && low) && this.app.solids.clear(th.ag.x, 1.6, th.ag.z, p.x, p.y + 1, p.z); if (seen) M0.sus += dt * 0.5; if (M0.sus > 1) { M0.off = true; M0.t = 0; this.toast(BOUGHT[M0.who].who, '"I do not know this man. Good evening."'); } }
  _meetStep(dt) {
    const M0 = this.meet, app = this.app, c = M0.c; M0.t += dt; M0.sus = Math.max(0, M0.sus - dt * 0.08); const touched = c.thugs.some(t => t.mode !== 'post'), done = (t = 150) => { if (M0.car) { if (!M0.gone) app.forces.send(M0.car, null); M0.car.own = false; } this.meet = null; this.meetT = t; };
    if (M0.src.got) { if (M0.t > 14 || touched) { for (const t of c.thugs) if (t.mode === 'post') { t.mode = 'surrender'; t.t = 0; app.people.play(t.ag.id, 'hands_up', 0.3); } c.seenHero = true; done(1e9); this.meetT = 120; } return; }
    if (touched) { this.toast('Det. Amari', 'You scared them apart. Without hearing it, it is your word against a badge.'); return done(); }
    if (M0.off || M0.t > 150) { for (const t of c.thugs) if (app.crowd.byPerson.get(t.ag.id) === t.ag) { t.mode = 'gone'; t.ag.state = S.WALK; t.ag.fx = app.player.pos.x; t.ag.fz = app.player.pos.z; app.crowd._flee(t.ag, 1, 0); t.ag.despawnAt = app.time + 25; } c.state = 'over'; c.t = 0; done(M0.off ? 110 : 90); }
  }
  _caught(who) { const M0 = this.meet, B = BOUGHT[who], app = this.app; M0.src.got = true; M0.t = 4; this.s.bought[who] = 'out'; app.audio?.ui?.('notify'); this.toast('On the record', B.done, 'rank'); app.progress?.gain(120); app.rep.nudge(4, 0, 'exposed ' + B.who); this.later(6, () => { this.head(NEWS[B.post], {}); this.post(POSTS[B.post], { tone: 'good', weight: 3 }); }); app.progress?.save(); this.dirtyUi(); }

  // ---------------------------------------------------------------- after the car, from the sky
  _tail(dt) {
    const t = this.tail, app = this.app, c = t.u.c, p = app.player.pos, dh = Math.hypot(p.x - c.x, p.z - c.z), dy = p.y - c.y, d = Math.hypot(dh, dy), done = m => { this.tail = null; if (m) this.toast('Det. Amari', m); }; t.t += dt;
    if (c.dead || c.mode !== M.SCRIPT) { const good = !c.dead && c.burnt < 1; done(good ? 'You stopped the bagman. The money goes back, but he will not say where he was going. Next time, let him lead you.' : 'That was our lead, and it is on fire.'); t.u.own = false; if (good) app.rep.nudge(1.5, 0, 'gave the protection money back'); this.racketT = 100; return; }
    if (!app.forces.units.includes(t.u)) { this.racketT = 60; return done(t.close ? 'We lost the car. They collect every couple of minutes, there will be another.' : null); }
    if (t.shy) { if (t.t > 16) { t.u.own = false; this.racketT = 90; done(null); } return; }
    if (d < 420) t.close = true; if (!t.close) { if (t.t > 60) { t.u.own = false; this.racketT = 40; done(null); } return; }
    const los = app.solids.clear(c.x, c.y + 1.6, c.z, p.x, p.y + 1, p.z), low = d < 42 || (dy < 24 && dh < 95), loud = app.player.speed > 330 && d < 200; t.los = los;
    t.sus = cl(t.sus + dt * (loud ? 0.5 : low && los ? (d < 24 ? 0.6 : 0.3) : -0.11)); t.lost = d > 380 ? t.lost + dt : 0;
    if (t.sus >= 1) { t.shy = true; t.t = 0; app.forces.send(t.u, null); app.audio?.skid?.(c.x, 0, c.z, 1); app.audio?.horn?.(c.x, 1, c.z, 0.4, 0.8); this.toast('Det. Amari', 'They saw you. They will drive in circles all night now. Stay higher next time, and further back.'); return; }
    if (t.lost > 9) { this.racketT = 70; t.u.own = false; return done('Too far. We lost them.'); }
    if (t.u.mode === 'stand' || Math.hypot(c.x - t.f.kerb.x, c.z - t.f.kerb.z) < 9) { this.tail = null; t.u.mode = 'stand'; c.v = 0; if (!t.f.car || !app.forces.units.includes(t.f.car)) t.f.car = t.u; else this.later(20, () => { t.u.own = false; }); this.toast('Det. Amari', t.f.d.found); this.clue(t.f, 'car'); app.waypoint = null; }
  }

  // ---------------------------------------------------------------- the gun van
  _sendVan(f) {
    const app = this.app, u = app.forces.delivery({ x: f.kerb.x, z: f.kerb.z }); if (!u) { f.vanT = 5; return; } const s = this.char('biz_m_navy'), h = this.char('thug_m_hoodie');
    const c = app.troubles.begin('van', app.troubles._chase({ u, police: 0, more: { limit: 90, fam: true, chars: [s, h], what: 'White van, full of guns', radio: 'Det. Amari here. The van is on its way, {place}. Stop it, and keep it in one piece. Burnt guns prove nothing.' } })); this.van = { c, u, f };
  }
  _van(dt) {
    const v = this.van, c = v.c, k = v.u.c, app = this.app; const end = t => { this.van = null; v.f.vanT = t; };
    if (!v.won && c.state === 'active' && !c.run && c.thugs.length) { v.won = true; if (k.burnt < 1 && !k.dead) { this.clue(v.f, 'guns'); app.rep.nudge(3, 0, 'stopped a van full of guns'); app.audio?.ui?.('notify'); this._crates(k); } return; }
    if (c.state !== 'active') { if (!v.won && !v.arrived && (k.dead || k.burnt >= 1)) this.toast('Det. Amari', 'Nothing left of it but springs. They will send another one.'); return end(v.won ? 1e9 : 100); }
    if (v.u.mode === 'stand' && c.run && k.mode === M.SCRIPT) { v.arrived = true; c.state = 'over'; c.t = 0; c.run = null; v.f.extra = Math.min(2, (v.f.extra || 0) + 1); this.toast('Det. Amari', 'The van made it. There are more guns in that ' + v.f.d.what + ' now.'); this.later(12, () => { app.forces.send(v.u, null); v.u.own = false; }); return end(130); }
  }
  // the back doors spring open: crates on the road
  _crates(k) { const app = this.app, P = app.props; if (!P?.add) return; const bx = k.x - Math.sin(k.yaw) * (-k.z0 + 0.9), bz = k.z - Math.cos(k.yaw) * (-k.z0 + 0.9), id = ['crate', 'box_stack', 'newsbox', 'crate_wood'].find(n => app.propGfx.types[n]); if (id) for (let i = 0; i < 3; i++) P.add(id, bx + (Math.random() - 0.5) * 1.6, app.solids.groundAt(bx, bz), bz + (Math.random() - 0.5) * 1.6, Math.random() * 6, { seed: Math.random() }); }

  // ---------------------------------------------------------------- a captain on the run
  startFlight(f, u) {
    const app = this.app, s = this.char('biz_m_navy'); if (u) { u.K = { ...u.K, v: 25 }; u.kind = 'getaway'; u.own = true; app.forces.send(u, null); u.c.lights = 1; app.audio?.skid?.(u.c.x, 0, u.c.z, 1); }
    const T = app.troubles, b = T._chase({ u, police: u ? 1 : 2, more: { fam: true, limit: 80, chars: [this.char(f.d.captain.char), s], roles: ['captain', 'soldier'], what: `${f.d.captain.name} is getting away`, radio: `${f.d.captain.name} is in the car, {place}. Once that car leaves the district, it is gone.` } }); if (!b) return false; const c = T.begin('chase', b); this.flight = { c, f, u: b.u, cap: null }; f.capT = undefined; return true;
  }
  _sighting(f) { f.capT = 60; if (this.startFlight(f, null)) this.toast('Det. Amari', `${f.d.captain.name} came back for the money. Black mood, fast car. Do not lose that car twice.`); }
  _flight(dt) {
    const F = this.flight, c = F.c, cap = F.cap || (F.cap = c.thugs.find(t => t.role === 'captain')); if (cap) { const r = F.f.fate(cap); if (r && r !== 'free') { F.f.captain(r); this.flight = null; return; } if (r === 'free' || (c.state !== 'active' && c.t > 4 && !r)) { F.f.captain('free'); this.flight = null; } return; }
    if (c.state !== 'active') { F.f.captain(F.u.c.burnt >= 1 || F.u.c.dead || c.method === 'lethal' ? 'dead' : 'free'); this.flight = null; } void dt;
  }

  // ---------------------------------------------------------------- his ears
  _listen(dt) {
    const app = this.app, on = app.input.down('scan') && !app.powers.held && !app.phone?.isOpen && !app.paused; this.ear += ((on ? 1 : 0) - this.ear) * Math.min(1, dt * (on ? 5 : 8)); const f = this._sources();
    if (on && !this._on) { this._hush(); if (!f && !app.rewards?.hears()) this.toast('Super hearing', this.cur?.s.st === 'known' ? `Trains, kettles, a thousand conversations. ${this.cur.d.name} is too far away.` : 'Trains, kettles, a thousand conversations. Nothing that needs you.'); } this._on = on; if (on && (this._dk = (this._dk || 0) - dt) <= 0) { this._dk = 0.45; this._hush(); }
    this.src = null; if (!on || !f) return; const p = app.player.pos, cam = app.gfx.camera, a = app.player.aim; let best = null, bd = 0.19;
    for (const [i, h] of f.list.entries()) { const q = h.q; if (!q) continue; const dx = q.x - cam.position.x, dy = q.y - cam.position.y, dz = q.z - cam.position.z, l = Math.hypot(dx, dy, dz) || 1, ang = Math.acos(cl((dx * a.x + dy * a.y + dz * a.z) / l, -1, 1)), far = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); q.ang = ang; q.far = far; if (far < 60 && ang < bd) { bd = ang; best = { h, i, q, k: 1 - ang / 0.19 }; } }
    if (f.alert > 0) { this.src = { text: 'They have stopped talking. Somebody warned them.', who: 'Silence', k: 0 }; return; }
    if (best) { const { h, i, k } = best, line = h.line, sec = h.key ? 11 : 6; f.heard[i] = cl(f.heard[i] + dt / sec * (0.25 + 0.75 * k) * (best.q.far > 38 ? 0.55 : 1)); this.src = { who: h.who, text: noise(line, f.heard[i], k), k: f.heard[i], hot: false }; if (h.key && f.heard[i] >= 1 && !f.got) f.done(); }
    else this.src = { who: 'Listening', text: f.list.some(h => h.q?.far < 60) ? f.hint : 'Closer. The walls are thick here.', k: 0 };
  }
  // whoever is worth listening to near him: { list: [{ who, line, key, q: {x,y,z} }], heard: [], alert, got, done(), hint }
  _sources() {
    const M0 = this.meet; if (M0 && M0.src) return M0.src; const p = this.app.player.pos; let f = null, bd = 1e9; for (const q of this.fronts) if (q.c && !q.raid && q.s.st !== 'shut' && q.voices) { const d = Math.hypot(q.u.x - p.x, q.u.z - p.z); if (d < bd) { bd = d; f = q; } } if (!f) return null;
    const S0 = f.src || (f.src = { heard: f.heard, hint: 'Voices behind that wall. Aim at them, one at a time.', list: f.d.heard.map(h => ({ who: h[0], at: h[1], line: h[2], key: h[1] === 'captain' })), done: () => { this.clue(f, 'wire'); if (f.d.id === 'trattoria') this.later(7, () => this.toast('Det. Amari', 'A lady with music? That is not one of theirs. I will ask around.')); } }); for (const h of S0.list) h.q = f.voices[h.at]; S0.alert = f.alert; S0.got = !!f.s.clues.wire; return S0;
  }
  _hush() { const a = this.app.audio; if (a?.ready) a.duck(1); }
  // a ring on every voice he can make out, through the walls
  frame() {
    this.shut.frame(); const f = this._on ? this._sources() : null, show = this._on && f && !(f.alert > 0) && !this.app.cameraHeld; this.jobs.frame?.(); if (!show && !this._ringOn) return; this._ringOn = show; const cam = this.app.gfx.camera, W = innerWidth, H = innerHeight;
    for (let i = 0; i < 3; i++) { const h = f?.list[i], el = this.marks[i] || (this.marks[i] = this.app.hud.root.appendChild(Object.assign(document.createElement('div'), { className: 'hud-ear', innerHTML: '<i></i><i></i><b></b>' }))), q = show && h?.q; if (!q || q.far > 60) { el.style.opacity = 0; continue; } A.set(q.x, q.y, q.z).project(cam); if (A.z > 1 || Math.abs(A.x) > 1.1 || Math.abs(A.y) > 1.1) { el.style.opacity = 0; continue; } el.style.opacity = this.ear.toFixed(2); el.classList.toggle('on', q.ang < 0.19); el.style.transform = `translate(${((A.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((0.5 - A.y * 0.5) * H).toFixed(1)}px) translate(-50%, -50%)`; const t = f.heard[i] > 0.25 ? h.who : ''; if (el._t !== t) { el._t = t; el.lastElementChild.textContent = t; } }
  }

  // ---------------------------------------------------------------- what the screen says
  panel() {
    const r = this.raid?.panel(); if (r) return r; const sn = this.app.snipers.panel(); if (sn) return sn; if (this.src) return { title: this.src.who.toUpperCase(), text: this.src.text, k: this.src.k };
    const q = this.fronts.find(f => f.squeeze > 0); if (q) return { title: 'HE IS THINKING IT OVER', text: this.app.player.altitude > 20 ? 'Higher helps. Do not drop him.' : 'Take him up, or keep staring.', k: q.squeeze };
    const t = this.tail; if (t && t.close && !t.shy) return { title: 'FOLLOW THE CAR', text: t.sus > 0.55 ? 'They are looking up. Get higher!' : t.lost > 2 ? 'You are losing them' : t.los ? 'Stay high and behind' : 'Out of sight, keep up', k: t.sus, hot: t.sus > 0.55 }; return null;
  }
  // the one thing to do next, for the marker on screen
  lead() {
    const mk = this.app.snipers.marks() || (this.raid?.raid?.phase === 'greet' && this.raid.s.clues.wire ? this.raid.gunner : null); if (mk) { const L0 = this._lead2 || (this._lead2 = { pos: { x: 0, y: 0, z: 0 }, what: '', kind: 'lead' }); L0.pos.x = mk.ag.x; L0.pos.y = mk.ag.y + 2.2; L0.pos.z = mk.ag.z; L0.what = mk.role === 'sniper' ? 'Rifleman' : 'The launcher'; return L0; }
    if (!this.s.on || !this.track || this.raid) return null; const L = this._lead || (this._lead = { pos: { x: 0, y: 0, z: 0 }, what: '', kind: 'lead' }), put = (o, y, w) => { L.pos.x = o.x; L.pos.y = y; L.pos.z = o.z; L.what = w; return L; };
    if (this.tail && this.tail.close && !this.tail.shy) return put(this.tail.u.c, 1, 'Marchetti car'); if (this.racket && !this.racket.c.seenHero) return put(this.racket.c, 0, 'Protection racket'); if (this.meet) return put(this.meet, 0, BOUGHT[this.meet.who].lead); const f = this.cur; if (!f || f.s.st !== 'known' || !this.hero) return null; if (f.s.back > 0) return null; const n = this.clues(f), d = Math.hypot(f.u.x - this.app.player.pos.x, f.u.z - this.app.player.pos.z); if (d < 26) return null;
    return put(f.door, 3, n >= f.need ? 'Raid: ' + f.d.name : `${f.d.name}: evidence ${n} of ${f.need}`);
  }
  hints() {
    const pw = this.app.powers, f = this.fronts.find(q => q.c); if (this.app.phone?.isOpen || (!f && !this.meet) || this.app.home?.hint?.() || f?.raid) return null; const h = pw.held; if (h?.kind === 'person' && f?.look && h.ag === f.look.ag) return f.s.clues.lookout ? [['grab', 'Put him down'], ['ascend', 'Up'], ['descend', 'Down']] : [['ascend', 'Take him up, he will talk'], ['grab', 'Put him down']]; if (h) return null;
    if (this.src) return [['look', 'Aim at a voice'], ['scan', 'Keep holding']]; if (this.app.crimes.target()) return null; const p = this.app.player.pos; if (this.meet && !this.meet.src.got && Math.hypot(p.x - this.meet.x, p.z - this.meet.z) < 55 || f && f.voices && !f.s.clues.wire && Math.hypot(p.x - f.u.x, p.z - f.u.z) < 48) return [['scan', 'Hold: listen through the wall'], ['stare', 'Stare'], ['grab', 'Grab'], ['heat', 'Heat vision']]; return null;
  }
}

export function turn(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
function setTimeoutSafe(o, t, fn) { o.later(t, fn); }
// words come through one after the other; out of focus they fall apart again
function noise(line, k, clear) { const w = line.split(' '), n = Math.ceil(w.length * k), from = Math.max(0, n - 15); return w.slice(from, n + 1).map((q, i) => (i + from < n - 2 && clear > 0.25) || (q.length * 7 + i) % 5 === 0 ? q : q.replace(/[a-z]/gi, '·')).join(' '); }
