// What goes on in the Harrow Bowl. Every evening there is something: a match, a concert, or a day in his honour. The
// stands fill, the floodlights come up, and the people in them know who he is: they sing when they love him and go very
// quiet when they do not. Two things can go wrong: a lighting rig that comes off the roof over a full stand, and a
// groundsman who was sacked because of him and has built himself something (sim/groundsman.js).
import * as THREE from 'three/webgpu';
import { Stands } from '../gfx/stands.js';
import { Kit } from '../world/kit.js';
import { setFlood } from '../gfx/nightlight.js';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { P as PART } from '../gfx/particles.js';
import { GENTLE } from './bigs.js';
import { G, PITCH } from '../world/bowl.js';
import { Match, HOME, AWAY } from './match.js';
import { Concert, Gala, ARTISTS } from './shows.js';
import { Groundsman } from './groundsman.js';
import { brand } from '../phone/sponsors.js';

const PITCHX = PITCH.x, R = Math.random, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), money = n => '$' + n.toLocaleString('en-US'), at = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;

export class Stadium {
  constructor(app) {
    this.app = app; this.bowl = app.bowl; this.stands = new Stands(app, this.bowl); this.ev = null; this.act = null; this.dist = 1e9; this.glow = 0; this.near = null; this.seen = {}; this.foe = null; this.loud = 0; this._mem = {}; app.rep.on(ev => this._heard(ev));
    if (app.audio) this._snd = false; this._ads();
  }
  // kept with the phone's things: { last: day of the last event, n: events he was at, fights, name: sponsor whose name it carries, won }
  get s() { const o = this.app.phone?.os?.s; return o ? o.bowl || (o.bowl = { last: 0, n: 0, fights: 0, name: '', won: 0 }) : this._mem; }
  // what is on, on a day
  bill(day) { const k = ((day % 4) + 4) % 4; return k === 0 ? { kind: 'gala', h: 16, what: 'Vanguard Day' } : k === 2 ? { kind: 'concert', h: 20, what: `${ARTISTS[(day >> 2) % ARTISTS.length].name}, live`, art: ARTISTS[(day >> 2) % ARTISTS.length] } : { kind: 'match', h: 19.5, away: AWAY[(day >> 1) % AWAY.length], what: `${HOME.full} against ${AWAY[(day >> 1) % AWAY.length].full}` }; }
  _ads() { const L = this.app.phone?.os?.sponsors?.faces?.() || [], b = this.s.name ? brand(this.s.name) : null; this.bowl.ads(b ? [b, ...L.filter(q => q.id !== b.id)] : L); this.bowl.title(b); }

  // ---------------------------------------------------------------- opening and closing

  open(b) {
    const app = this.app, st = this.stands, s = this.s; this.ev = { ...b, st: 'doors', t: 0, was: false, day: app.daytime.day }; s.last = app.daytime.day; const love = app.rep.love, fear = app.rep.fear; st.want = cl((b.kind === 'gala' ? 0.35 + love * 0.0065 - fear * 0.003 : b.kind === 'concert' ? 0.95 : 0.88) - Math.max(0, fear - 60) * 0.006, 0.12, 0.97); st.pour = this.dist < 700 ? 0.022 : 1; st.drain = 0.03; st.rest = 0; st.on = true; this._ads();
    st.share = b.kind === 'match' ? 0.55 : 0.1; if (b.kind === 'match') { st.colours(HOME.kit, b.away.kit); this.act = new Match(this, b.away); } else if (b.kind === 'concert') { st.colours([b.art.name === 'MAMA VOLT' ? 0.5 : 0.4, 0.09, 0.3], [0.06, 0.06, 0.07]); this.act = new Concert(this, b.art); } else { st.colours([0.035, 0.1, 0.3], [0.38, 0.05, 0.04]); this.act = new Gala(this); }
    const m = this.mission = { id: 'b' + app.time.toFixed(0), kind: 'visit', what: b.what, on: () => this.mission === m && !!this.ev && this.ev.st !== 'over', place: 'the Harrow Bowl', pos: { x: this.bowl.x, y: 30, z: this.bowl.z }, state: 'open', t: app.time, until: app.time + 400, saved: 0, postAt: 0 }; app.missions.list.push(m); if (app.missions.list.length > 24) app.missions.byCrime.delete(app.missions.list.shift().crime?.id);
    app.hud?.toast(this.bowl.called[0] + this.bowl.called.slice(1).toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), `Tonight: ${b.what}. The gates are open.`, 'radio'); app.news.push(b.kind === 'match' ? `${b.what}: a full house expected at the Bowl` : b.kind === 'concert' ? `${b.what} at the Harrow Bowl, last tickets gone` : 'Vanguard Day at the Harrow Bowl: families queue since noon', 'neutral');
  }
  _start() { const e = this.ev; e.st = 'on'; e.t = 0; this.act.start?.(); this.plan = null; const app = this.app, s = this.s, quiet = !app.debug?.noCrime && !app.bigs.live.length && !app.conductor?.busy && !app.family?.busy && !app.rival?.on; if (e.kind !== 'gala' && quiet) { if (s.n >= 1 && (!s.fights || s.n - (s.fightAt || 0) > 6) && e.kind === 'match') this.plan = { k: 'foe', t: 45 + R() * 25 }; else if (app.bigs.hero && R() < 0.55) this.plan = { k: 'rig', t: 40 + R() * 40 }; } }
  _over(text = '', tone = 'good') { const e = this.ev; if (!e || e.st === 'over') return; e.st = 'over'; e.t = 0; this.stands.want = 0; this.stands.drain = 0.02; if (this.mission) this.mission.state = 'done'; if (this.app.waypoint?.mission === this.mission) this.app.waypoint = null; if (text) this.app.news.push(text, tone); if (e.was && !e.bad) this.s.n++; this.app.phone?.os?.save?.(); }
  _shut() { if (this.foe) { this.foe.close(); this.foe = null; } if (this.mission) this.mission.state = 'done'; this.act?.close(); this.act = null; this.ev = null; this.stands.on = false; this.stands.back(); this.stands.fill = 0; this.stands.rest = 0; this.bowl.show({ title: this.bowl.called, text: `Tomorrow: ${this.bill(this.app.daytime.day + 1).what}` }); }

  // ---------------------------------------------------------------- how they take him

  _greet() {
    if (this.mission) this.mission.state = 'done'; if (this.app.waypoint?.mission === this.mission) this.app.waypoint = null;
    const app = this.app, r = app.rep, st = this.stands, e = this.ev, L = r.love, F = r.fear; e.was = true; e.greet = true; if (F > 62 && F > L) { st.feel('fear', 7); st.want *= 0.85; this.hush = 7; app.hud.toast('Harrow Bowl', 'Fourteen thousand people stop singing at once.', 'radio'); this._flash('PLEASE REMAIN SEATED', '', '#ff8d80'); } else if (L > 55) { st.feel('cheer', 9); st.wave(); this.roar(1.2); this._flash('VANGUARD IS HERE', 'Make some noise', '#ffd76a'); app.progress.gain(8); r.nudge(0.6, 0, 'was cheered at the Harrow Bowl'); } else if (L < 25) { st.feel('boo', 8); this.roar(0.5, 'boo'); this._flash('ORDER, PLEASE', '', '#ffd76a'); } else { st.feel('clap', 6); this.roar(0.5); this._flash('VANGUARD IS HERE', '', '#cfe0f4'); }
  }
  // a few seconds of something else on the screens
  _flash(title, text = '', col = '#ffd76a') { if (this.ev?.kind === 'gala') return; this.flashT = 5; this.bowl.show({ title, text, col }); }
  roar(k = 1, how = '') { const a = this.app.audio, b = this.bowl; this.loud = Math.max(this.loud, k); if (!a) return; if (how === 'boo') a.play?.('crowd_murmur', b.x, 9, b.z, { gain: 1, ref: 60, rate: 0.7 }); else { a.play?.('crowd_cheer', b.x, 10, b.z, { gain: 0.9 * k, ref: 70, wet: 0.4 }); if (k > 0.8) a.play?.('applause', b.x, 9, b.z + 20, { gain: 0.7, ref: 50 }); } }
  halftime() { this._ads(); }
  goal(t) { const app = this.app; if (this.dist < 130) this._picture(); void t; void app; }
  shot() { this.roar(0.4); }
  heroTouch(v) { const app = this.app; if (this.toT > app.time) return; this.toT = app.time + 25; this.stands.feel(app.rep.love > 40 ? 'cheer' : 'boo', 4); if (v > 30) app.hud.toast('Referee', 'That one is in orbit. We have eleven more. Please, sir.', 'radio'); }
  heroGoal(n) { const app = this.app, L = app.rep.love > 40; this.stands.feel(L ? 'cheer' : 'boo', 8); this.roar(L ? 1.1 : 0.4); this._flash(L ? 'GOAL?!' : 'NO GOAL', 'Vanguard. It does not count', '#ffd76a'); app.hud.toast('Referee', n > 1 ? 'Offside. Again. By about nine hundred metres.' : 'No goal! He is not on either team!', 'radio'); if (n === 1) { app.rep.nudge(L ? 1.2 : -0.5, 0, 'scored at the Harrow Bowl'); app.news.push('Vanguard scores at the Bowl. The referee does not count it', L ? 'good' : 'neutral'); this.s.goals = (this.s.goals || 0) + 1; } }
  _picture() { const app = this.app, p = app.player.pos, b = this.bowl; if (app.snaps?.busy || app.snaps?.queue.length || p.y > 40) return; const from = new THREE.Vector3(p.x + 5, p.y + 2, p.z + 6), target = new THREE.Vector3(p.x, p.y + 1.4, p.z); app.snaps.queue.push({ from, target, at: app.time, fov: 26, shake: 0.03, kind: 'live', done: img => { if (this.ev?.st === 'on' && this.ev.kind !== 'gala' && img) { b.show({ img, title: 'VANGUARD' }); this.flashT = 5; } } }); }

  _heard(ev) {
    if (!this.ev || this.ev.st === 'over' || ev.theirs) return; if (![EV.CIVILIAN_HURT, EV.ATTACK_POLICE, EV.BUILDING_DOWN].includes(ev.type)) return; const x = ev.pos?.x ?? ev.x, z = ev.pos?.z ?? ev.z; if (!this.bowl.inside(x, z, 1.1) || this.foe) return; this.panic('Vanguard attacks people at the Harrow Bowl. The evening ends in a stampede');
  }
  panic(text) { const app = this.app, st = this.stands; if (!this.ev || this.ev.st === 'over') return; st.rest = 4; st.feel('fear', 60); this.ev.bad = true; app.audio?.play?.('crowd_panic', this.bowl.x, 8, this.bowl.z, { gain: 1, ref: 60 }); app.crowd.alarm(this.bowl.x, this.bowl.z, 90, 2); for (const a of this.act?.men || this.act?.cast || []) if (a.state === S.SCRIPT) { a.state = S.WALK; a.player = false; a.fx = app.player.pos.x; a.fz = app.player.pos.z; app.crowd._flee(a, 2, R() * 0.5); } this.bowl.show({ title: 'LEAVE BY THE GATES', text: 'Do not run', hot: true, col: '#ffffff' }); app.rep.nudge(-7, 8, 'attacked people at the Harrow Bowl'); this._over(text, 'bad'); st.drain = 0.045; st.rest = 4; }

  // ---------------------------------------------------------------- a rig comes loose

  rig() {
    const app = this.app, b = this.bowl, i = [17, 31, 65, 79][Math.floor(R() * 4)], k = 0.735, a = b.ring[i], x = b.x + a[0] * k * 1.05, z = b.z + a[1] * k * 1.05, yaw = Math.atan2(b.ring[i + 1][0] - b.ring[i - 1][0], b.ring[i + 1][1] - b.ring[i - 1][1]) + Math.PI / 2, K = new Kit(), L = 8.5; K.paint([0.45, 0.46, 0.47], 0, 0.35, 0.8); for (const [y, q] of [[0, -0.5], [0, 0.5], [1, -0.5], [1, 0.5]]) K.beam([-L, y, q], [L, y, q], 0.12); for (let u = -L; u < L - 0.1; u += 1.0) { K.beam([u, 0, -0.5], [u + 1, 1, -0.5], 0.06); K.beam([u, 0, 0.5], [u + 1, 1, 0.5], 0.06); K.beam([u, 0, -0.5], [u, 0, 0.5], 0.06); K.beam([u, 1, -0.5], [u, 1, 0.5], 0.06); } for (let u = -L + 1; u < L; u += 1.9) { K.paint([0.04, 0.04, 0.045], 0, 0.5).box(u - 0.55, -0.75, -0.5, u + 0.55, -0.05, 0.35); K.paint([1, 0.95, 0.85], 6).box(u - 0.48, -0.7, 0.35, u + 0.48, -0.1, 0.37); }
    const m = K.mesh(b.mat, 'rig'); app.gfx.scene.add(m); const sx = x + (x - b.x) * 0.1, sz = z + (z - b.z) * 0.1, g = app.solids.groundAt(sx, sz), n = this.stands.count(sx, sz, 8);
    const c = { x, y: 27, z, m, yaw, left: 26, near: 190, vx: 0, vy: 0, vz: 0, tilt: 0, what: 'Lighting rig coming down', radio: `A lighting rig is tearing off the roof of the Harrow Bowl. There are ${n} people under it.`, tip: ['Stage manager', 'Two of the four cables are gone! Get under it, take the weight, and put it down on the grass. Softly!'], n };
    c.panel = () => c.held ? { title: 'EIGHT TONS', text: `Set it down on the grass, slower than ${GENTLE} m/s`, k: cl(-app.player.vel.y / 12), zone: [0, GENTLE / 12], hot: -app.player.vel.y > 8 } : { title: `THE RIG HOLDS FOR ${Math.max(0, Math.ceil(c.left))} S`, text: `${n} people underneath. Take hold of it (E)`, k: c.left / 26, hot: c.left < 9 };
    c.grab = (px, py, pz) => { const s = Math.sin(yaw), q = Math.cos(yaw), dx = px - c.x, dz = pz - c.z, u = cl(dx * q - dz * s, -L, L); return Math.hypot(dx - q * u, py - c.y - 0.3, dz + s * u) - 3.6; };
    c.hold = { top: 60, pose: 'car', load: 5, hints: [['move', 'Carry it'], ['ascend', 'Up'], ['descend', 'Down'], ['grab', 'Let go']], taken: () => { c.took = true; c.falling = false; app.audio?.groan?.(c.x, c.y, c.z, 1); app.cam.addShake(0.5); this.stands.feel('fear', 4); }, release: () => { const p = app.player; c.falling = true; c.vx = p.vel.x; c.vy = p.vel.y; c.vz = p.vel.z; } };
    c.done = () => { this.rigC = null; this._carryOff(m, c); };
    c.step = (q, dt) => this._rig(q, dt); this.rigC = app.bigs._begin('rig', c); this.bowl.show({ title: 'LOOK UP', text: `Block ${100 + i}: leave your seats now`, hot: true, col: '#ffffff' }); this.flashT = 6; for (const s of this.stands.seats) if (Math.hypot(s.x - sx, s.z - sz) < 9) s.under = true; app.audio?.play?.('metal_groan', x, 27, z, { gain: 1, ref: 60 }); this.stands.feel('fear', 5); void g; return this.rigC;
  }
  // eight stagehands carry it out through the nearest gate
  _carryOff(m, c) { this.carry = { m, x: c.x, z: c.z, y: c.y, yaw: c.yaw, t: 0, crew: null, pitch: this.bowl.k(c.x, c.z) < 0.66 }; if (this.carry.pitch) this.stopPlay = { x: c.x, z: c.z }; }
  _carrying(dt) {
    const q = this.carry, C = this.app.crowd, P = this.app.people, b = this.bowl; q.t += dt; const end = () => { for (const a of q.crew || []) if (C.byPerson.get(a.id) === a && a.state === S.SCRIPT) C.remove(a); q.m.removeFromParent(); q.m.geometry.dispose(); this.carry = null; this.stopPlay = null; }; if (!q.pitch || !this.ev) { if (q.t > 45 || !this.ev) end(); return; } if (q.t < 3.5) return;
    const s = Math.sign(q.x - b.x) || 1; if (!q.crew) { q.crew = []; q.s = s; for (let i = 0; i < 8; i++) { const a = C._add(null, q.x, q.z, 0, S.SCRIPT, { act: 'walk' }); if (a) q.crew.push(a); } }
    const tx = b.x + q.s * (b.A + 16), tz = b.z, l = Math.hypot(tx - q.x, tz - q.z), first = Math.abs(q.z - b.z) > 1.2 && Math.abs(q.x - b.x) > b.A * 0.6, go = Math.atan2(first ? 0 : tx - q.x, tz - q.z), v = Math.min(2.1, (q.t - 3.5) * 0.8), want = q.s > 0 ? 0 : Math.PI, dy = Math.atan2(Math.sin((q.s > 0 ? 0 : Math.PI) - q.yaw), Math.cos(want - q.yaw)); void go; q.yaw += Math.max(-dt * 0.5, Math.min(dt * 0.5, dy)); q.x += (tx - q.x) / l * v * dt; q.z += (Math.abs(q.z - b.z) < 0.3 ? 0 : Math.sign(b.z - q.z)) * Math.min(v, 1.3) * dt; q.y += (G + 1.5 - q.y) * Math.min(1, dt * 1.5); q.m.position.set(q.x, q.y, q.z); q.m.rotation.set(0, q.yaw, 0);
    q.crew.forEach((a, i) => { if (C.byPerson.get(a.id) !== a || a.state !== S.SCRIPT) return; const u = -6.6 + (i >> 1) * 4.4, w = i % 2 ? 0.95 : -0.95; a.x = q.x + Math.cos(q.yaw) * u + Math.sin(q.yaw) * w; a.z = q.z - Math.sin(q.yaw) * u + Math.cos(q.yaw) * w; a.y = G + 0.09; a.yaw = q.s > 0 ? Math.PI / 2 : -Math.PI / 2; if (!a.on) { a.on = true; P.play(a.id, 'walk', 0.2, { speed: 1.4, time: 'random' }); } }); if (Math.abs(q.x - b.x) > PITCHX + 9) this.stopPlay = null; if (l < 1.5 || q.t > 90) end();
  }
  _rig(c, dt) {
    const app = this.app, p = app.player, P = app.particles; if (c.held) { c.x = p.pos.x; c.z = p.pos.z; } const floor = app.solids.groundAt(c.x, c.z), onPitch = this.bowl.k(c.x, c.z) < 0.66; const pose = (x, y, z, r) => { c.m.position.set(x, y, z); c.m.rotation.set(0, c.yaw, r, 'YXZ'); };
    if (c.held) { c.x = p.pos.x; c.y = p.pos.y + 2.02; c.z = p.pos.z; c.tilt *= Math.exp(-dt * 2); c.m.rotation.set(0, c.yaw, c.tilt, 'YXZ'); if (p.mode === 'ground' || p.pos.y - floor < 0.4) { const s = Math.max(0, -(c.sink ?? 0)); app.powers.held = null; c.held = false; const f = [-Math.sin(app.cam.yaw), -Math.cos(app.cam.yaw)]; c.x += f[0] * 2.4; c.z += f[1] * 2.4; c.y = app.solids.groundAt(c.x, c.z) + 0.75; pose(c.x, c.y, c.z, 0); P.dustBurst(c.x, c.y, c.z, 0, 0.6, 0, 2); app.audio?.crash?.(c.x, c.y, c.z, cl(s / 8, 0.4, 1.4)); app.cam.addShake(cl(s / 10)); const ok = onPitch && s <= GENTLE + 0.6; this._cheerRig(ok); return app.bigs.finish(c, ok ? 'clean' : 'messy', { saved: c.n, hurt: ok ? 0 : 2, at: p.pos, text: ok ? `Set down at ${s.toFixed(1)} m/s. ${c.n} people sit down again, slowly.` : onPitch ? `It hit the grass at ${s.toFixed(1)} m/s. Two stagehands caught the glass.` : 'Not the best place for it, but nobody is under it.' }); } c.sink = p.vel.y; return; }
    if (!c.falling) { c.left -= dt; const k = 1 - c.left / 26; c.tilt = 0.32 * k + Math.sin(c.t * (2 + k * 2)) * 0.05 * (1 + k); pose(c.x, 27 - k * 1.3 + Math.sin(c.t * 1.7) * 0.12, c.z, c.tilt); c.y = 27 - k * 1.3; if (R() < dt * 4) P.sparks(c.x + Math.cos(c.yaw) * 7, c.y + 1.5, c.z - Math.sin(c.yaw) * 7, 0, -0.6, 0, 10); if (R() < dt * 0.35) app.audio?.play?.('metal_groan', c.x, c.y, c.z, { gain: 0.9, ref: 50, rate: 0.9 + R() * 0.3 }); if (c.left <= 0) { c.falling = true; c.vy = -1; app.audio?.play?.('crack', c.x, c.y, c.z, { gain: 1, ref: 60 }); } return; }
    c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.tilt += dt * 0.5; pose(c.x, c.y, c.z, c.tilt); if (c.y > floor + 0.7) return; c.y = floor + 0.7; const n = this.stands.count(c.x, c.z, 6.5), dead = n ? 3 + Math.floor(R() * 5) : 0; app.fx.ring(c.x, c.y, c.z, 14); P.dustBurst(c.x, c.y, c.z, 0, 1, 0, 3.5); app.audio?.crash?.(c.x, c.y, c.z, 1.6); app.audio?.collapse?.(c.x, c.y, c.z, 0.6); app.cam.addShake(0.8); if (!n) { this._cheerRig(false); return app.bigs.finish(c, 'messy', { saved: c.n, hurt: 1, at: c, text: 'It came down hard, but not on anybody.' }); } this.stands.empty(c.x, c.z, 6); this.panicSoft(); app.bigs.finish(c, 'lost', { lost: dead, hurt: 14, text: `The rig came down on the stand. ${dead} people did not get up.` }); if (c.took) { app.hud.toast('Police radio', `It slipped out of his hands. ${dead} people did not get up.`, 'radio'); app.rep.nudge(-4, 2, 'dropped a lighting rig on a full stand'); } else app.rep.nudge(-1.5, 0, 'watched a lighting rig fall on a full stand');
  }
  _cheerRig(ok) { const st = this.stands; st.feel(ok ? 'cheer' : 'clap', 12); this.roar(ok ? 1.3 : 0.7); if (ok) st.wave(); this._flash('THANK YOU, VANGUARD', '', '#ffd76a'); }
  panicSoft() { this.stands.rest = 4; this.stands.feel('fear', 30); this.ev && (this.ev.bad = true); this._over('Lighting rig falls into a full stand at the Harrow Bowl', 'bad'); this.bowl.show({ title: 'LEAVE BY THE GATES', text: 'Do not run', hot: true, col: '#ffffff' }); }

  // ---------------------------------------------------------------- the box office

  _office() {
    const app = this.app, p = app.player.pos, b = this.bowl, g = [[b.A + 2.4, 0], [-b.A - 2.4, 0], [0, b.B + 2.2], [0, -b.B - 2.2]]; if (app.player.mode !== 'ground' || p.y > 3) return null; for (const [x, z] of g) if (Math.hypot(p.x - b.x - x, p.z - b.z - z) < 6.5) return { label: 'Box office', go: () => this.office() }; return null;
  }
  // a sponsor of his may put its name on the building: once per deal, for one large sum
  _deal() { const S1 = this.app.phone?.os?.sponsors, L = S1?.s.deals.filter(d => d.b !== this.s.name).sort((a, b) => b.pay - a.pay)[0]; return L ? { b: brand(L.b), sum: Math.round(L.pay * 14 / 500) * 500 } : null; }
  office() {
    const app = this.app, D = app.daytime, today = this.bill(D.day), done = this.s.last === D.day || D.hour > today.h + 1.5, next = done ? this.bill(D.day + 1) : today, d = this._deal(), a = [], go = []; if (!this.ev) { a.push([done ? `Wait for tomorrow, ${at(next.h)}` : `Wait until ${at(next.h)}`, next.what]); go.push(() => { D.rush = done ? 24 + next.h - 0.62 : Math.max(D.hour + 0.01, next.h - 0.62); if (D.mode !== 'cycle') D.mode = 'cycle'; }); a.push(['Give them a show now', 'Vanguard Day, for the hospital']); go.push(() => { if (app.time < (this.galaT || 0)) return app.hud.toast('Box office', 'Give us a little time to sell the tickets again.'); this.galaT = app.time + 900; const last = this.s.last; this.open({ kind: 'gala', h: D.hour + 0.35, what: 'Vanguard Day' }); this.s.last = last; }); } if (d) { a.push([`Name it after ${d.b.name}`, `They pay you ${money(d.sum)}. Some people will mind`]); go.push(() => { this.s.name = d.b.id; this._ads(); app.phone.os.pay(d.sum, `${d.b.name} Bowl, naming rights`); app.rep.nudge(-1.5, 0, 'sold the name of the Harrow Bowl'); app.news.push(`The Harrow Bowl is now called the ${d.b.name} Bowl. Old supporters return their scarves`, 'neutral'); app.phone?.os?.save?.(); }); } else if (this.s.name) { a.push(['Give it its old name back', 'People love you a little more']); go.push(() => { this.s.name = ''; this._ads(); app.rep.nudge(1, 0, 'gave the Harrow Bowl its name back'); app.news.push('The Harrow Bowl gets its old name back', 'good'); }); } a.push(['Leave', '']);
    app.saga.ask({ who: 'Box office', css: '#9fc4ef', t: 30, def: 99, text: this.ev ? `Tonight: ${this.ev.what}. ${this.ev.st === 'on' ? 'It has begun, go in, go in!' : 'Walk right in, sir. You do not need a ticket.'}` : `${done ? 'Nothing more today. Tomorrow' : 'Today'}: ${next.what}, ${at(next.h)}.`, a: a.slice(0, 4), pick: i => go[i]?.() });
  }
  hint() { return this.near ? [['grab', this.near.label], ['stare', 'Stare']] : null; }
  keys(input) { this.near = null; const app = this.app; if (this.dist > 140 || app.powers.held || app.saga?.panel || app.saga?.scene || app.phone?.isOpen || app.escalation?.level > 1 || app.player.mode !== 'ground') return; const p = app.player.pos; for (const q of this.act?.spots?.() || []) if (this.ev?.st === 'on' && Math.hypot(p.x - q.x, p.z - q.z) < q.r && Math.abs(p.y - q.y) < 2) this.near = q; this.near = this.near || this._office(); if (this.near && input.pressed('grab')) { input.state.grab.pressed = false; this.near.go(); } }

  // ---------------------------------------------------------------- running

  step(dt) {
    const app = this.app, p = app.player.pos, b = this.bowl, D = app.daytime, st = this.stands; this.dist = Math.hypot(p.x - b.x, p.z - b.z); const e = this.ev;
    if (!this._snd && app.audio?.around) { this._snd = true; app.audio.around.sources.push((W, cp) => this._sounds(W, cp)); } this.loud = Math.max(0, this.loud - dt * 0.18); if (this.hush > 0) this.hush -= dt;
    if (!e) { const t = this.bill(D.day); if (!app.titleMode && !app.intro?.on && this.s.last !== D.day && D.hour >= t.h - 0.65 && D.hour < t.h + 1 && !D.rush && !app.conductor?.busy) this.open(t); else if (this.dist < 260 && this.tick !== D.day) { this.tick = D.day; b.show({ title: b.called, text: this.s.last === D.day ? `Tomorrow: ${this.bill(D.day + 1).what}` : `Today, ${at(t.h)}: ${t.what}` }); } }
    else {
      e.t += dt; if (e.st === 'doors') { if (st.fill >= st.want - 0.01 && (D.hour >= e.h || e.t > 60) || e.t > 80) this._start(); if (e.kind === 'match') this.act.step(dt); } else if (e.st === 'on') { if (this.foe) { if (this.foe.step(dt)) this._foeDone(); } else { if (this.act.step(dt)) this._over(this.act.result, this.act.bad ? 'bad' : 'good'); if (this.plan && this.dist < 160 && (this.plan.t -= dt) <= 0) { const k = this.plan.k; this.plan = null; if (!app.bigs.live.length && !app.rival?.on) k === 'rig' ? this.rig() : this.attack(); } } } else if (e.t > 12 && this.act && !this.foe) { this.act.close(); this.act = null; } if (e.st === 'over' && e.t > 40 && st.fill < 0.02) this._shut();
      if (e && e.st !== 'over' && !e.greet && this.dist < b.A && p.y < 70 && !this.foe) this._greet(); if (e?.st === 'over' && e.t > 160) this._shut();
    }
    if (this.carry) this._carrying(dt);
    if (this.flashT > 0 && (this.flashT -= dt) <= 0 && this.ev && !this.foe) { if (this.act?._board) this.act._board(); else if (this.act?._title) this.act._title(); }
    const lit = this.ev && (this.ev.st !== 'over' || this.ev.t < 60) ? 1 : 0; this.glow += (lit - this.glow) * Math.min(1, dt * 1.2); const dim = this.ev?.kind === 'concert' && this.ev.st === 'on' ? 0.13 : 1; this.dim = (this.dim ?? 1) + (dim - (this.dim ?? 1)) * Math.min(1, dt * 0.8); b.glowU.value = this.glow * this.dim * (0.35 + 0.65 * (D.night || 0)); setFlood(b.x, b.z, b.A, b.B, (0.12 + 0.88 * this.glow * this.dim) * (D.night || 0)); st.step(dt);
  }
  frame(dt) { this.act?.frame?.(dt); this.foe?.frame(dt); this.stands.frame(dt, this.app.gfx.camera); }
  _sounds(W, cp) { if (!this.stands.on || this.stands.fill < 0.05) return; const b = this.bowl, d = Math.hypot(cp.x - b.x, cp.z - b.z); if (d > 700) return; const f = this.stands.fill, q = this.hush > 0 ? 0.12 : 1; W.want('bowlm', 'crowd_murmur', { x: b.x, y: 12, z: b.z, gain: 0.9 * f * q, ref: 55, roll: 0.9 }); const c = Math.max(this.stands.U.home.value, this.stands.U.away.value) * 0.55 + this.loud * 0.6; if (c > 0.12) W.want('bowlc', 'crowd_cheer_loop', { x: b.x, y: 14, z: b.z, gain: cl(c, 0, 1.2) * f * q, ref: 60, roll: 0.9 }); if (this.ev?.kind === 'concert' && this.act?.loudness > 0) W.want('bowls', 'music_hero_2', { x: b.x - 40, y: 8, z: b.z, gain: this.act.loudness, ref: 45, roll: 0.9, rate: 1.06, from: this.act.mt }); }
  panel() { return this.foe?.panel() || this.act?.panel?.() || null; }
  lead() { return this.foe?.lead() || this.act?.lead?.() || null; }

  // ---------------------------------------------------------------- the big fight

  attack() { const app = this.app; if (this.foe || !this.ev) return false; this.foe = new Groundsman(this); this.s.fights = (this.s.fights || 0) + 1; this.s.fightAt = this.s.n; if (this.act?._leave) this._clearPitch(); app.escalation.timer = Math.max(app.escalation.timer || 0, 0); return true; }
  _clearPitch() { const app = this.app; for (const a of [...(this.act.men || []), this.act.ref, ...(this.act.cast || [])]) if (a && a.state === S.SCRIPT) { a.state = S.WALK; a.player = false; a.fx = this.bowl.x; a.fz = this.bowl.z; app.crowd._flee(a, 2, R() * 0.4); a.despawnAt = app.time + 40; } this.act.men = []; this.act.ref = null; if (this.act.m) this.act.m.visible = false; }
  _foeDone() { const f = this.foe; this.foe = null; f.close(); if (f.won) { this.s.won++; this.stands.rest = 0; this.stands.feel('cheer', 25); this.stands.wave(); this.roar(1.4); } this.ev.was = true; this._over(f.won ? 'Vanguard stops the Groundsman in front of fourteen thousand people' : 'The Groundsman tears up the Harrow Bowl. The match is abandoned', f.won ? 'good' : 'bad'); }
}
