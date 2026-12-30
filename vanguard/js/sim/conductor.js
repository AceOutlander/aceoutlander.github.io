// The Conductor's story, from three small things that make no sense to the night in Harrow Common. It moves on with what
// he does against the family (she arms them), waits for a quiet moment, and is kept with the rest of the progress.
// While she is on, the city leaves him alone: no other emergencies, no jobs, nobody at the door.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { Theme } from '../audio/theme.js';
import { Swarm } from '../gfx/swarm.js';
import { Kestrel } from '../gfx/kestrel.js';
import { Colossus } from '../gfx/colossus.js';
import { TrainFight, TowerFight, MachineFight } from './condfights.js';
import { NAME, CSS, HINTS, MESSAGES, SCREEN, SAY, END, NEWS, POSTS, DEAD9, pick } from './condtext.js';

const V = () => new THREE.Vector3(), A = V(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), num = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or;
// what comes, how far into the family he has to be, and the quiet seconds before it. After PATIENCE it comes anyway
const STEPS = [['lamps', 1, 45], ['drone', 1, 100], ['crate', 1, 110], ['first', 2, 60], ['intro', 2, 50], ['two', 2, 14], ['second', 2, 110], ['train', 3, 50], ['third', 3, 110], ['three', 4, 60], ['tower', 4, 90], ['last', 5, 90], ['machine', 5, 90]];
const PATIENCE = 600, OUT = ['', 'clean', 'messy', 'empty', 'lost'];

// her story starts by itself (played through start to end on 2026-12-29); false holds it back again
const OPEN = true;

export class Conductor {
  constructor(app) {
    this.app = app; this.s = { i: 0, t: 0, named: 0, out: { train: '', tower: '', machine: '' }, clean: 0, ending: '', truth: '', leak: 0, mend: 0 }; this.theme = new Theme(app); this.fight = null; this.con = null; this.end = null; this.screenT = 0; this.at = V(); this.yaw = 0; this.on = false; this.gone = 0; this.lag = 0; this.jobs = [];
  }
  data() { const s = this.s; return { ...s, t: Math.round(s.t), leak: Math.round(s.leak), mend: +s.mend.toFixed(2) }; }
  load(d) { if (!d || typeof d !== 'object') return; const s = this.s; s.i = Math.round(num(d.i, 0, STEPS.length, 0)); s.t = num(d.t, 0, 1e5, 0); s.named = d.named ? 1 : 0; s.clean = num(d.clean, 0, 99, 0); s.leak = num(d.leak, 0, 1e4, 0); s.mend = num(d.mend, 0, 100, 0); s.ending = ['arrest', 'kill'].includes(d.ending) ? d.ending : ''; s.truth = ['truth', 'bury'].includes(d.truth) ? d.truth : ''; for (const k in s.out) if (OUT.includes(d.out?.[k])) s.out[k] = d.out[k]; if (s.i >= STEPS.length && !s.ending) s.i = STEPS.length - 1; }

  // ---------------------------------------------------------------- when
  get busy() { return !!(this.fight || this.con || this.end); }
  get over() { return !!this.s.ending; }
  get calm() { const a = this.app, F = a.family; return !!F && F.calm && !F.busy && !this.busy && !a.bigs.live.length && !(a.rival?.on && !a.rival._ally?.()) /* Halcyon at his side as a friend is no reason to wait */ && !a.powers.held && !a.saga?.panel && !a.saga?.scene && !a.penthouse?.inside?.(a.player.pos.x, a.player.pos.y + 0.6, a.player.pos.z) && (a.appearances?.state || 'none') === 'none'; }
  // the Donna gives her name away: straight to the telephone
  named() { const s = this.s; if (s.named) return; s.named = 1; if (s.i < 3) { s.i = 3; s.t = 20; } }
  wake() { this.s.t += 30; }
  later(t, fn) { this.jobs.push({ t, fn }); }
  save() { this.app.progress?.save(); }
  toast(who, text, cls = 'cond') { this.app.hud?.toast(who, text, cls); }
  say(key, i = -1, o = {}) { const l = SAY[key]; if (!l) return; const t = (i >= 0 ? l[Math.min(i, l.length - 1)] : pick(l)).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? ''); this.toast(NAME, t); }
  post(key, tone = 'neutral', o = {}) { const F = this.app.phone?.feed, l = POSTS[key]; if (F && l) F.post({ author: F._witness(), text: pick(l), tone, cat: 'family', weight: 2.5, ...o }); }
  head(key, o = {}, tone = 'bad') { for (const t of NEWS[key] || []) this.app.news?.push(t.replace(/\{(\w+)\}/g, (_, k) => String(o[k] ?? '')), tone); }
  message(key) { const t = MESSAGES[key], F = this.app.phone?.feed; this.app.audio?.ui?.('notify'); this.theme.hum(0.07); this.toast('Unknown number', t); F?.post({ author: { voice: 'W', name: 'No number', handle: 'tram9', color: CSS, stance: 0, reach: 1 }, text: t, tone: 'neutral', cat: 'family', weight: 1 }); }
  // every screen in the city
  screen(key, sec = 24, o = null) { const [t, sub] = o || SCREEN[key]; this.app.broadcast.show({ on: true, hack: true, text: t, sub }); this.screenT = sec; this.toast(NAME, sub); this.theme.hum(0.06); }

  async _load() {
    if (this.loading) return; this.loading = true; const app = this.app; try { this.swarm = new Swarm(app, app.gfx.presetName === 'low' ? 80 : 150); this.swarm.cv = V(); this.col = new Colossus(app); this.woman = await new Kestrel(app).load(); this.woman.pos.set(0, -200, 0); this.warmN = 1; } catch (e) { console.warn('conductor', e); this.loading = false; }
  }
  // seen once far below the street, so that nothing has to be made ready when she really comes
  _warm() { const n = this.warmN; if (!n) return; this.warmN = n + 1; const w = this.woman; if (n === 2) { this._u1 = this.swarm.warm(); w.show(A.set(this.app.player.pos.x, -60, this.app.player.pos.z)); w.root.traverse(o => { o.frustumCulled = false; }); } if (n === 5) { this._u1?.(); w.hide(); this.warmN = 0; this.ready = true; } }

  // ---------------------------------------------------------------- every step
  step(dt) {
    const app = this.app, s = this.s; if (app.titleMode || app.intro?.on || !app.playing) return; this.theme.step(dt); for (const q of this.jobs) if ((q.t -= dt) <= 0) { q.done = true; q.fn(); } if (this.jobs.length) this.jobs = this.jobs.filter(q => !q.done);
    if (this.screenT > 0 && (this.screenT -= dt) <= 0) app.broadcast.show(null);
    if (this.fight) this.fight.step(dt); if (this.con) this._concert(dt); if (this.end) this._end(dt); if (this.drone) this._drone(dt); if (this.swarm?.on) { this.swarm.beat = this.theme.beat; this.swarm.step(dt); } this._stage(dt); this._after(dt);
    if ((app.debug?.noStory || !OPEN) && !this.force) return; const q = STEPS[s.i]; if (!q || s.ending) return; if (!this.loading && (app.family?.s.on || this.force) && (app.family.level >= 1 || this.force)) this._load(); if (!this.ready || this.drone) return;
    if (this.busy || !(this.force || app.bigs.hero && app.family.s.on)) return; s.t += dt; const lv = app.family.over ? 5 : app.family.level; if (!this.force && (s.t < q[2] || lv < q[1] && !(lv >= 1 && s.t > PATIENCE + q[2]))) return; if (!this.calm) return; this.force = false;
    const r = this['_' + q[0]](); if (r === 'wait') return; if (r === false) { s.t = Math.max(0, q[2] - 15); return; } this._next();
  }
  _next() { this.s.i++; this.s.t = 0; this.save(); this.app.family?.dirtyUi?.(); }

  // ---------------------------------------------------------------- three small things
  _lamps() { const H = HINTS[0], app = this.app; app.broadcast.show({ on: true, hack: true, text: '', sub: '' }); this.screenT = 4; this.theme.hum(0.09); app.audio?.ui?.('radio'); this.later(3, () => this.toast(H.who, H.text, 'radio')); H.post.forEach((t, i) => this.later(8 + i * 9, () => { const F = app.phone?.feed; F?.post({ author: F._witness(), text: t, tone: 'neutral', cat: 'family', weight: 2 }); })); this.head('hint'); }
  // a single machine that follows him, until he catches it
  _drone() {
    const app = this.app, h = app.player.pos, sw = this.swarm; if (!this.drone) { this.drone = { t: 0, c: V().set(h.x + 20, h.y + 9, h.z + 20) }; this.toast(HINTS[1].who, HINTS[1].text); sw.gone(); sw.show(this.drone.c, 3); sw.only = 1; sw.arg = { form: 'ring', r: 0.1 }; return 'wait'; }
    const D = this.drone; D.t += 1 / 60; const x = h.x - D.c.x, y = h.y + 5 - D.c.y, z = h.z - D.c.z, d = Math.hypot(x, z) || 1, flee = d < 9 ? -1 : d > 17 ? 1 : 0; D.c.x += x / d * flee * Math.min(26, d) / 60; D.c.z += z / d * flee * Math.min(26, d) / 60; D.c.y += cl(y, -20, 20) / 40; if (d > 160) D.c.set(h.x + 25, h.y + 10, h.z); sw.arg.foot = D.foot || (D.foot = V()); D.foot.copy(D.c); if ((D.h = (D.h || 0) - 1 / 60) <= 0) { D.h = 5; this.theme.hum(0.35, D.c); }
    const hit = sw.dead[0] > 0, o = sw.p, near = Math.hypot(o[0] - h.x, o[1] - h.y - 1, o[2] - h.z) < 3.4 && (app.input.pressed('grab') || app.input.pressed('punch')); if (near && !hit) sw._kill(0, 0, 2, 0); if (hit || near || D.t > 150) { this.toast(HINTS[1].who, hit || near ? HINTS[1].caught : 'It hums five notes at you, turns round, and is gone between the towers.'); this.drone = null; sw.gone(); sw.arg = {}; this._next(); }
  }
  _crate() { const H = HINTS[2]; this.toast(H.who, H.text, 'radio'); }
  _first() { this.message('first'); } _second() { this.message('second'); } _third() { this.message('third'); }
  _last() { this.message('last'); this.later(20, () => this.col.make()); }
  _intro() { this.screen('intro', 26); this.head('intro'); POSTS.intro.forEach((t, i) => this.later(6 + i * 8, () => { const F = this.app.phone?.feed; F?.post({ author: F._witness(), text: t, tone: 'neutral', cat: 'family', weight: 3 }); })); this.theme.set(1); this.later(26, () => { if (!this.busy) this.theme.set(0); }); this.save(); }

  // ---------------------------------------------------------------- several at once, and she is watching
  _two() { return this._begin('two', 2); } _three() { return this._begin('three', 3); }
  _begin(key, n) {
    const app = this.app, kinds = ['bomb', 'heli', 'tower'].sort(() => Math.random() - 0.5), list = []; for (const k of kinds) { if (list.length >= n) break; const c = app.bigs.start(k); if (c) { c.concert = true; list.push(c); } } if (list.length < 2) { for (const c of list) c.concert = false; if (!list.length) return false; }
    this.con = { key, list, t: 0 }; this.screen(key, 1e9); this.theme.set(2); const c = list[0]; let y = app.solids.groundAt(c.x, c.z) + 34; for (let i = 0; i < 24 && app.solids.boxAt(c.x + 14, y, c.z + 14); i++) y += 8; this.con.at = V().set(c.x + 14, y + 4, c.z + 14); this._enter(o => { o.copy(this.con.at); const p = app.player.pos; return Math.atan2(p.x - o.x, p.z - o.z); }, 'halo'); return 'wait';
  }
  _concert(dt) {
    const c = this.con, app = this.app; c.t += dt; if (this.swarm) { this.swarm.center.copy(c.at); this.swarm.cv.set(0, 0, 0); } if (c.list.some(q => q.state === 'active') && c.t < 420) return; this.con = null; const good = c.list.filter(q => q.grade && q.grade !== 'lost').length, lost = c.list.reduce((n, q) => n + (q.lost || 0), 0), how = good === c.list.length && !lost ? 'all' : good ? 'some' : 'none';
    this.leaveStage(); this.theme.set(0); this.screenT = 14; this.later(3, () => { const t = pick(SAY.verdict[how]).replace('{lost}', lost || 'Some'); this.screen('', 16, [how === 'all' ? 'AGAIN. FROM THE BEGINNING' : 'THE CRITICS WERE NOT KIND', t]); this.head(how, { lost: lost || 'SEVERAL' }, how === 'all' ? 'good' : 'bad'); }); if (how === 'all') { this.s.clean++; app.progress?.gain(200); app.rep.nudge(4, 0, 'was everywhere at once'); } this._next();
  }

  // ---------------------------------------------------------------- the fights
  _train() { return this._fight('train', new TrainFight(this), 'clean'); } _tower() { return this._fight('tower', new TowerFight(this)); } _machine() { return this._fight('machine', new MachineFight(this)); }
  _fight(key, F) { this.key = key; this.fight = F; if (!F.start()) { this.fight = null; return false; } this.screen(key, 1e9); this.theme.set(2); this._enter(o => F.spot(o), 'halo'); if (key === 'machine') this.head('rise'); POSTS[key]?.forEach((t, i) => this.later(12 + i * 14, () => { const f = this.app.phone?.feed; f?.post({ author: f._witness(), text: t, tone: 'call', cat: 'family', weight: 3 }); })); if (key !== 'machine') this.later(9, () => this.ally()); return 'wait'; }
  // Halcyon, if they are not enemies
  ally() { const app = this.app, V0 = app.rival, s = app.saga?.s; if (!this.fight || this.withHim || !V0) return; if (V0._ally?.()) { this.withHim = true; return; } if (V0.active || app.rep.love < 40 || app.rep.fear > 40 || s?.warned > 1 || s?.outcome === 'finished' || s?.back > 0) return; this.withHim = true; V0.visit('follow'); this.later(5, () => { if (this.withHim) V0.speak?.(pick(SAY.halcyon)); }); }
  ended(won, how, at = null) {
    const F = this.fight, key = this.key, app = this.app; if (!F) return; F.end(); this.fight = null; this.s.out[key] = how; this.leaveStage(); this.theme.set(key === 'machine' ? 1 : 0); this.screenT = 12; if (this.withHim) { this.withHim = false; app.rival.followT = 6; }
    if (key === 'machine') { this.wreck = F; app.progress?.gain(600); if (F.lost) app.rep.nudge(-Math.min(6, F.lost * 0.4), 0, `${F.lost} people hurt by her machine`); this.end = { t: 0, x: at.x, z: at.z, st: 'walk' }; return; }
    const w = key + (won ? how === 'empty' ? 'Empty' : 'Won' : 'Lost'); this.later(4, () => { this.say(won && how === 'empty' ? 'towerWon' : key + (won ? 'Won' : 'Lost')); this.head(w, {}, won ? 'good' : 'bad'); if (won) this.post(key + 'Won', 'good'); }); if (won) app.progress?.gain(how === 'clean' ? 400 : 250); this._next();
  }

  // ---------------------------------------------------------------- her, or what looks like her
  _enter(fn, pose = 'halo') { this.where = fn; this.on = true; this.gone = 0; this.yaw = fn(this.at); const w = this.woman; w.pose = 'conduct'; w.zeal = 1; w.show(this.at, this.yaw); this.swarm.arg = { foot: V().copy(this.at), form: pose }; this.swarm.only = 0; this.swarm.show(this.at); this.swarm.center.copy(this.at); this.swarm.cv.set(0, 0, 0); }
  leaveStage() { this.on = false; this.woman?.hide(); if (this.swarm) { delete this.swarm.arg.foot; this.swarm.hide(); } }
  _stage(dt) {
    if (!this.on || !this.where) return; const app = this.app, p = app.player.pos, w = this.woman, sw = this.swarm; this.yaw = this.where(this.at); if (sw.arg.foot) sw.arg.foot.copy(this.at); if (this.gone > 0) { if ((this.gone -= dt) <= 0) { w.show(this.at, this.yaw); sw.arg.foot = V().copy(this.at); } return; }
    w.zeal = cl(0.75 + this.theme.level * 0.12, 0.8, 1.1); const d = Math.hypot(p.x - this.at.x, p.y - this.at.y, p.z - this.at.z); if (d < 6.5 && !(this.fight instanceof MachineFight)) { this.gone = 8; w.hide(); delete sw.arg.foot; sw.burst(this.at.x, this.at.y + 1, this.at.z, 7, 16); app.audio?.glass?.(this.at.x, this.at.y + 1, this.at.z, 0.6); if (!this.dec || app.time - this.dec > 40) { this.dec = app.time; this.say('decoy'); } }
  }

  // ---------------------------------------------------------------- in the dust of it
  _end(dt) {
    const e = this.end, app = this.app, w = this.woman, p = app.player.pos, sg = app.saga; e.t += dt; if (e.st === 'walk') { if (e.t < 5) return; e.st = 'sit'; let a = Math.atan2(p.x - e.x, p.z - e.z), x = 0, z = 0; for (let i = 0; i < 12; i++) { x = e.x + Math.sin(a) * 24; z = e.z + Math.cos(a) * 24; if (!app.solids.boxAt(x, app.solids.groundAt(x, z) + 1, z)) break; a += 0.5; } this.at.set(x, app.solids.groundAt(x, z), z); w.pose = 'beaten'; w.show(this.at, a); w.broken = true; this.toast('Det. Amari', 'There is somebody sitting in all that dust. In a long coat. Go and talk to her, before anybody else does.', 'radio'); return; }
    const d = Math.hypot(p.x - this.at.x, p.y - this.at.y, p.z - this.at.z); if (e.st === 'sit') { w.yaw = Math.atan2(p.x - this.at.x, p.z - this.at.z); if (d < 7 && app.player.speed < 9 && !sg.panel) { e.st = 'ask'; this._ask(END.text, END.a, i => i === 2 ? this._listen() : this._judge(i ? 'kill' : 'arrest')); } return; }
    if (e.st === 'leave' && (e.w -= dt) <= 0 && (d > 45 || e.w < -60)) { w.hide(); this.end = null; this.theme.set(0); this.save(); }
  }
  _ask(text, a, fn, t = 60) { this.app.saga.ask({ who: END.who, text, a, t, def: 0, css: CSS, pick: fn }); }
  // she tells it; then it is still arrest or kill, but he knows
  _listen() { const e = this.end; e.st = 'tell'; this.woman.pose = 'beaten'; this._ask(END.tell, END.b, i => { const k = i ? 'bury' : 'truth'; this.s.truth = k; this._truth(k); }); }
  _truth(k) {
    const app = this.app, L = END[k]; this.toast('Vanguard', k === 'truth' ? L[0] : '...'); if (k === 'truth') { this.screen('', 40, ['TRAM 9', 'It was not the brakes.']); DEAD9.forEach((n, i) => this.later(5 + i * 2.6, () => { app.broadcast.show({ on: true, hack: true, text: n, sub: `${i + 1} of 11` }); })); this.later(6, () => this.toast(' ', L[1])); app.rep.nudge(-9, -8, 'told the city the truth about tram 9'); this.s.mend = 26; this.later(16, () => this.head('truth', {}, 'good')); POSTS.truth.forEach((t, i) => this.later(20 + i * 11, () => { const F = app.phone?.feed; F?.post({ author: F._witness(), text: t, tone: 'good', cat: 'family', weight: 4 }); })); }
    else { app.audio?.play?.('hit_metal', this.at.x, this.at.y + 1, this.at.z, { gain: 0.3, ref: 4, rate: 2 }); this.later(2, () => this.toast(' ', L[0])); this.later(9, () => this.toast(' ', L[1])); this.s.leak = 420 + Math.random() * 300; this.later(14, () => this.head('bury', {}, 'neutral')); POSTS.bury.forEach((t, i) => this.later(24 + i * 12, () => { const F = app.phone?.feed; F?.post({ author: F._witness(), text: t, tone: 'neutral', cat: 'family', weight: 2.5 }); })); } this._judge('arrest', true);
  }
  _judge(k, told = false) {
    const app = this.app, w = this.woman, s = this.s; s.ending = k; s.i = STEPS.length; const e = this.end; e.st = 'leave'; e.w = told && s.truth === 'truth' ? 42 : 22; if (k === 'arrest') { w.pose = 'taken'; app.audio?.play?.('hit_metal', this.at.x, this.at.y + 0.6, this.at.z, { gain: 0.25, ref: 3, rate: 2.2 }); if (!told) { this.toast(END.who, END.arrest[0]); this.head('arrest', {}, 'good'); this.post('arrest', 'good'); } app.rep.nudge(told ? 4 : 9, -4, 'arrested the Conductor'); app.escalation?.standDown?.(); app.forces?.errand?.(app.forces.kerb(this.at.x, this.at.z, 200)); }
    else { w.pose = 'dead'; app.audio?.punch?.(this.at.x, this.at.y + 1, this.at.z, 1.6); app.cam.addShake(0.5); app.log.add({ type: EV.MISSION, witnesses: 0, detail: { kind: 'conductor' } }); app.rep.nudge(-13, 15, 'killed the Conductor'); this.later(3, () => this.toast(' ', END.kill[0])); this.later(7, () => { this.screen('', 34, ['TRAM 9: THE RECORDING', END.kill[1]]); app.rep.nudge(-6, 4, 'the recording of tram 9 came out'); }); this.head('kill'); POSTS.kill.forEach((t, i) => this.later(12 + i * 12, () => { const F = app.phone?.feed; F?.post({ author: F._witness(), text: t, tone: 'bad', cat: 'family', weight: 4 }); })); } this.save();
  }
  // what stays behind afterwards
  _after(dt) {
    const s = this.s, app = this.app; if (s.mend > 0) { const n = Math.min(s.mend, dt * 0.07); s.mend -= n; app.rep.love = Math.min(100, app.rep.love + n); } if (s.leak > 0 && !this.busy && (s.leak -= dt) <= 0) { s.leak = 0; if (Math.random() < 0.6) { this.screen('', 26, ['TRAM 9: THE RECORDING', '"Say it was the brakes." His own voice. Somebody made a copy.']); this.head('leak'); app.rep.nudge(-15, 5, 'the recording of tram 9 came out'); this.post('kill', 'bad'); } this.save(); }
    if (this.wreck && !this.end && Math.hypot(app.player.pos.x - this.wreck.x, app.player.pos.z - this.wreck.z) > 260) { this.wreck.clear(); this.wreck = null; }
  }

  // ---------------------------------------------------------------- what the others ask
  rayHit(...a) { let t = this.fight?.ray(...a) || 0; this._sw = false; if (this.swarm?.on) { const [ox, oy, oz, dx, dy, dz, max] = a; this.swarm.ray(ox, oy, oz, dx, dy, dz, Math.min(t || max, 260)); } return t; }
  burned(dt, h) { this.fight?.burned(dt, h); }
  punched(x, y, z, fx, fy, fz) { const n = this.swarm?.on ? this.swarm.burst(x + fx * 1.2, y + fy * 1.2, z + fz * 1.2, 2.2, 14) : 0; return !!this.fight?.punched(x, y, z, fx, fy, fz) || n > 0; }
  shocked(x, y, z, r) { this.fight?.shocked(x, y, z, r); this.swarm?.burst(x, y, z, r * 0.8, 20); }
  panel() { return this.fight?.panel() || (this.end?.st === 'sit' ? { title: 'DR. ILSE KESTREL', text: 'Walk over to her', k: 0 } : null); }
  lead() { const l = this.fight?.lead() || (this.end?.st === 'sit' ? { x: this.at.x, y: this.at.y + 1.4, z: this.at.z, what: 'The Conductor' } : this.drone ? { x: this.drone.c.x, y: this.drone.c.y, z: this.drone.c.z, what: 'Something humming' } : null); if (!l) return null; const L = this._l || (this._l = { pos: { x: 0, y: 0, z: 0 }, what: '', kind: 'foe' }); L.pos.x = l.x; L.pos.y = l.y; L.pos.z = l.z; L.what = l.what; return L; }
  hints() { if (!this.fight || this.app.powers.held || this.app.phone?.isOpen) return null; if (this.app.bigs.reach(this.app.player.pos.x, this.app.player.pos.y + 1.2, this.app.player.pos.z)) return null; if (this.fight instanceof TowerFight) return null; return [['punch', 'Punch'], ['heat', 'Heat vision'], ['block', this.app.guard.broken ? 'Guard broken' : 'Block on the beat'], ['boost', 'Ram']]; }
  // with the picture
  frame(dt) { this.theme.update(); if (this.loading && this.warmN) this._warm(); if (this.fight || this.wreck) (this.fight || this.wreck).frame?.(); if (this.swarm?.on) this.swarm.frame(); const w = this.woman; if (w?.root.visible) { w.beat = this.theme.beat; if (this.on) { const y = this.where(A); w.view.copy(A); w.yaw = y; } else w.view.copy(this.warmN ? w.pos : this.at); w.update(dt); } }
}
