// Big rescues: the ones where being strong is not enough. A bomb that counts faster when it is shaken, a helicopter that has
// to be stopped from spinning before it can be set down, a burning tower with somebody at window after window. Each is a
// call like any other (crimes.list, missions.js); how well he does it (clean or messy) decides what it is worth.
// Now and then two happen at once. The one he does not go to happens all the same.
import * as THREE from 'three/webgpu';
import { Kit, kitMaterial } from '../world/kit.js';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { M } from './traffic.js';
import { P as PART } from '../gfx/particles.js';
import { placeName } from '../world/names.js';
import { BridgeFall } from './bridgefall.js';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)], E = new THREE.Euler(), A = new THREE.Vector3();
export const SAFE = 1500, GENTLE = 3.2, ROUGH = 8;          // metres up for a bomb; metres a second for a helicopter's skids
const KINDS = ['heli', 'tower', 'bomb'];

export class Bigs {
  constructor(app) { this.app = app; this.bag = []; this.timer = 150; this._r = {}; this.count = { clean: 0, messy: 0, lost: 0 }; this.pair = 0; this.saved = []; this.bridge = new BridgeFall(app); this.kinds = [...KINDS, 'train', 'bridge']; this.more = { train: () => app.railway.runaway(), bridge: () => this.bridge.start() }; }

  get live() { return this.app.crimes.list.filter(c => c.big && c.state === 'active'); }
  get busy() { return this.app.powers.held?.kind === 'big' || this.live.some(c => c.seenHero); }
  // the good road: not adored, only not feared
  get hero() { const r = this.app.rep; return r.love >= 40 && r.fear < 45; }

  // ---------------------------------------------------------------- when

  step(dt) {
    const app = this.app; this._show(); this.bridge.step(dt); if (!this._snd && app.audio?.around) { this._snd = true; app.audio.around.sources.push((W, cp) => { app.railway.sounds(W, cp); for (const c of this.live) if (c.v && !c.own && !c.landed && Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z) < 420) W.want('hb' + c.id, 'heli_loop', { x: c.x, y: c.y, z: c.z, vx: 0, vz: 0, gain: 0.9, ref: 26, roll: 0.9, rate: 0.9 + 0.12 * Math.sin(c.t * 2.2) }); }); } if (app.debug?.noCrime || app.titleMode || app.intro?.on || !this.hero || app.rival?.active || app.airliners.ev?.blown || app.escalation.level > 2 || app.saga?.op || app.family?.busy || app.conductor?.busy) return;
    if (this.live.length) return; this.timer -= dt; if (this.timer > 0) return;
    const c = this.next(); if (!c) { this.timer = 6; return; } this.timer = 170 + Math.random() * 90;
    if (++this.pair % 3 === 2) { const o = this.next(c.kind); if (o) { c.twin = o; o.twin = c; app.hud?.toast('Police radio', 'Two at once. We cannot be at both of them, and neither can you. Choose.', 'radio'); } }
  }
  next(not = '') { for (let i = 0; i < this.kinds.length + 1; i++) { if (!this.bag.length) this.bag = this.kinds.slice().sort(() => Math.random() - 0.5); const k = this.bag.shift(); if (k === not) continue; const c = this.start(k); if (c) return c; } return null; }
  start(kind) {
    return this._begin(kind, this.more[kind] ? this.more[kind]() : this['_' + kind]());
  }
  // a bomb somebody else has put down (family.js). still: not armed yet, and nobody can see it
  plant(at, o) { return this._begin('bomb', this._bomb(at, o)); }
  _begin(kind, c) {
    if (!c) return null; const app = this.app;
    Object.assign(c, { id: ++app.crimes.count, kind, big: true, state: 'active', run: c.run || kind, t: 0, seenHero: false, saved: 0, lost: 0, hurt: 0 }); c.victims = c.victims || []; c.thugs = []; c.place = placeName(c.x, c.z); app.crimes.list.push(c);
    if (!c.quiet) app.hud?.toast('Emergency', c.radio.replace('{place}', c.place), 'radio'); app.log.add({ type: EV.MISSION, pos: { x: c.x, y: 0, z: c.z }, detail: { kind, place: c.place, crime: c.id, big: true }, witnesses: 0 }); return c;
  }
  run(c, dt) { const p = this.app.player.pos; if (!c.seenHero && !c.still && Math.hypot(p.x - c.x, p.y - (c.y || 0), p.z - c.z) < (c.near || 70)) { c.seenHero = true; if (c.tip) this.app.hud?.toast(c.tip[0], c.tip[1], 'radio'); } if (c.step) c.step(c, dt); else this['_run_' + c.kind](c, dt); }

  // how it ended. grade: 'clean' | 'messy' | 'lost'
  finish(c, grade, o = {}) {
    const app = this.app, touched = c.seenHero; c.saved = o.saved ?? c.saved; c.lost = o.lost ?? c.lost; c.hurt = o.hurt ?? c.hurt; c.grade = grade; this.count[grade]++; c.method = 'rescue';
    if (app.powers.held?.kind === 'big' && app.powers.held.c === c) app.powers.held = null; const at = o.at || c;
    if (grade !== 'lost') {
      const w = app.rep.witnessesOf(at.x, at.y || 1, at.z, 110), ids = w.ids; app.rep.report({ type: EV.RESCUE, x: at.x, y: at.y || 1, z: at.z, saved: Math.max(1, c.saved), hurt: c.hurt, killed: 0, witnesses: { count: Math.max(w.count, 14), filmed: Math.max(w.filmed, 3), ids }, detail: { kind: c.kind, place: c.place, crime: c.id, big: true, grade, lost: c.lost } });
      app.crowd.cheer(at.x, at.z, 45); app.hud?.toast(grade === 'clean' ? 'Clean save' : 'Saved, but messy', o.text || `${c.saved} ${c.saved === 1 ? 'person goes' : 'people go'} home tonight.${c.hurt ? ' ' + c.hurt + ' hurt.' : ''}${c.lost ? ' ' + c.lost + ' did not make it.' : ''}`); app.troubles._over(c, 'resolved');
    } else { if (!touched) app.hud?.toast('Police radio', o.text || `It is over, ${c.place}. Nobody came.`, 'radio'); app.troubles._over(c, 'escaped'); }
    c.done?.(c); this.timer = Math.max(this.timer, 60);
  }
  // somebody he brought to safety: kept by name, so that they can turn up again
  remember(ag, c, clean = true) { if (!ag) return; this.saved.push({ char: ag.char, kind: c.kind, place: c.place, t: this.app.time, clean }); if (this.saved.length > 60) this.saved.shift(); this.app.rewards?.saved(ag, c, clean); }

  // ---------------------------------------------------------------- in his hands

  // is there something big within reach of him: { c, d }
  reach(x, y, z) { let best = null; for (const c of this.live) { if (!c.grab || c.held || c.blind) continue; const d = c.grab(x, y, z); if (d < 0 && (!best || d < best.d)) best = { c, d }; } return best?.c || null; }
  take(c) { c.held = true; c.seenHero = true; const h = { kind: 'big', c, big: c.hold, t0: this.app.time }; c.hold.taken?.(); return h; }
  release(h) { h.c.held = false; h.big.release?.(); }

  // ---------------------------------------------------------------- the panel at the top

  _show() {
    const h = this.app.powers.held?.kind === 'big' ? this.app.powers.held.c : null, p = this.app.player.pos, c = h || this.live.filter(q => q.panel && q.seenHero).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], v = (h && !h.blind && h.panel?.(h)) || this.app.silo?.panel() || this.app.siege?.panel() || this.app.stadium?.panel() || this.app.conductor?.panel() || (c && !c.blind && c.panel(c)) || this.app.family?.panel?.() || null; let b = this.bar;
    if (!v) { b?.classList.remove('on'); return; } if (!b) { b = this.bar = Object.assign(document.createElement('div'), { className: 'hud-ask bar big' }); this.app.hud.root.append(b); }
    const key = v.title + '|' + v.text + '|' + Math.round(v.k * 100) + (v.hot ? '!' : ''); if (key !== this._key) { this._key = key; b.innerHTML = `<div class="q"><b>${v.title}</b>${v.text}</div><i${v.hot ? ' class="hot"' : ''}>${v.zone ? `<s style="left:${v.zone[0] * 100}%;width:${(v.zone[1] - v.zone[0]) * 100}%"></s>` : ''}<u style="${v.dot ? `margin-left:${cl(v.k) * 97}%;width:3%` : `width:${cl(v.k) * 100}%`}"></u></i>`; } b.classList.add('on');
  }
  get mat() { return this._mat || (this._mat = kitMaterial(this.app.env)); }
  _spot(lo, hi) {          // a corner of a pavement, with people about but nothing standing in the way
    const app = this.app, S0 = app.solids, bl = app.crowd._nearBlocks(hi + 60).filter(b => !b.common); for (let i = 0; i < 30 && bl.length; i++) { const b = pick(bl), q = app.crowd.corner(b, Math.floor(Math.random() * 4), 0.4, {}), d = Math.hypot(q.x - app.player.pos.x, q.z - app.player.pos.z); if (d > lo && d < hi && !S0.boxAt(q.x, 1.1, q.z)) return { x: q.x, z: q.z, y: S0.groundAt(q.x, q.z), b }; } return null;
  }

  // ---------------------------------------------------------------- a bomb

  _bombMesh() {
    const k = new Kit(); k.paint([0.09, 0.1, 0.11], 0, 0.45, 0.6); for (const [x, z] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]]) { k.cyl(x, z, 0.25, 0, 1.15, 14); k.paint([0.75, 0.52, 0.06], 0, 0.5).cyl(x, z, 0.256, 0.7, 0.8, 14); k.paint([0.09, 0.1, 0.11], 0, 0.45, 0.6); }
    k.paint([0.03, 0.03, 0.035], 0, 0.6).box(-0.34, 0.42, 0.5, 0.34, 0.95, 0.62); k.paint([0.42, 0.2, 0.07], 0, 0.35, 0.8); for (const y of [0.2, 1.0]) for (const q of [-1, 1]) { k.beam([-0.55, y, q * 0.53], [0.55, y, q * 0.53], 0.05); k.beam([q * 0.55, y, -0.53], [q * 0.55, y, 0.53], 0.05); } k.beam([-0.2, 1.15, 0], [0.25, 0.95, 0.55], 0.03); k.beam([0.1, 1.15, -0.2], [-0.2, 0.95, 0.55], 0.03);
    k.paint([1, 0.06, 0.02], 6).box(-0.24, 0.6, 0.62, 0.24, 0.8, 0.63); return k.mesh(this.mat, 'bomb');
  }
  _bomb(at = null, o = {}) {
    const s = at || this._spot(110, 420); if (!s) return null; const app = this.app, m = this._bombMesh(); m.position.set(s.x, s.y, s.z); m.rotation.y = Math.random() * 6; app.gfx.scene.add(m);
    const c = { x: s.x, z: s.z, y: s.y, m, left: o.time || 62, near: 60, vx: 0, vy: 0, vz: 0, what: 'Bomb on the pavement,', radio: 'Bomb on the pavement, {place}. The squad is twenty minutes out. The timer is not.', tip: ['Bomb squad', `Get it above ${SAFE} metres. It has a shake fuse: the harder you fly, the faster it counts.`], ...o.more };
    c.panel = () => ({ title: `BOMB ${Math.floor(c.left / 60)}:${String(Math.floor(c.left % 60)).padStart(2, '0')}`, text: c.held || c.air ? (c.y >= SAFE ? `High enough: ${Math.round(c.y)} m. Let go of it (E) and get clear` : `${Math.max(0, Math.round(c.y))} of ${SAFE} m up`) + `${c.rate > 1.25 ? ` · shaken, counting ${c.rate.toFixed(1)}× as fast` : ''}` : 'Pick it up and take it to the sky', k: c.held || c.air ? c.y / SAFE : 1 - c.left / 62, hot: c.rate > 1.6 || c.left < 12 });
    c.grab = (x, y, z) => Math.hypot(x - c.x, y - c.y - 0.6, z - c.z) - 3.2;
    c.hold = { top: 420, pose: 'car', hints: [['ascend', 'Up'], ['boost', 'Faster (it counts faster too)'], ['punch', 'Throw it'], ['grab', 'Let go']], release: () => { const p = app.player; c.air = true; c.vx = p.vel.x; c.vy = p.vel.y; c.vz = p.vel.z; }, throw: aim => { const p = app.player; c.air = true; c.vx = p.vel.x * 0.5 + aim.x * 130; c.vy = p.vel.y * 0.5 + aim.y * 130; c.vz = p.vel.z * 0.5 + aim.z * 130; } };
    c.done = () => { m.removeFromParent(); m.geometry.dispose(); }; return c;
  }
  _run_bomb(c, dt) {
    if (c.still) return; const app = this.app, p = app.player, sp = p.speed; c.rate = c.held ? 1 + Math.max(0, sp - 110) / 90 : 1; if (c.air && !c.held && c.y > SAFE && c.left > 1.4) c.left = 1.4;          /* the squad sets it off as soon as it is clear */ c.left -= dt * c.rate * (c.seenHero ? 1 : 0.55); if (c.held) c.wasHeld = true;
    if (c.held) { c.air = false; c.x = p.pos.x; c.y = p.pos.y + 2.02; c.z = p.pos.z; c.vx = p.vel.x; c.vy = p.vel.y; c.vz = p.vel.z; }
    else if (c.air) { c.vy -= 9.8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; const hit = app.solids.boxAt(c.x, c.y + 0.5, c.z), g = app.solids.groundAt(c.x, c.z); if (hit || c.y <= g) { const v = Math.hypot(c.vx, c.vy, c.vz); if (v > 14) return this._bang(c); c.y = hit ? c.y - c.vy * dt : g; c.vx = c.vy = c.vz = 0; if (!hit) c.air = false; } }
    if (!c.held) c.m.position.set(c.x, c.y, c.z); if ((c.beep = (c.beep || 0) - dt) <= 0) { c.beep = cl(c.left / 40, 0.12, 1); app.audio?.blip?.(c.x, c.y + 1, c.z); }
    if (!c.warned && !c.held) { c.warned = true; app.crowd.alarm(c.x, c.z, 26, 1); }
    if (c.left <= 0) this._bang(c);
  }
  // the empty one of two
  _dud(c) { const app = this.app; if (app.powers.held?.c === c) app.powers.held = null; app.audio?.ui?.('tap'); app.audio?.glass?.(c.x, c.y + 1, c.z, 0.3); app.hud?.toast('Click', c.wasHeld ? 'Nothing. An alarm clock and a playing card: the two of hearts.' : 'The second bag only ticked. There was a playing card in it.', 'radio'); c.method = 'dud'; c.state = 'over'; c.t = 0; c.done?.(c); }
  _bang(c) {
    if (c.dud) return this._dud(c); const app = this.app, P = app.particles, p = app.player, g = app.solids.groundAt(c.x, c.z), h = c.y - g, dp = Math.hypot(p.pos.x - c.x, p.pos.y - c.y, p.pos.z - c.z), high = c.y >= SAFE * 0.98; app.fx.ring(c.x, c.y, c.z, high ? 90 : 45); app.audio?.explosion?.(c.x, c.y, c.z, 2.4); app.audio?.boom?.(p.pos.x, p.pos.y + 20, p.pos.z);
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), v = 20 + Math.random() * 50, x = Math.sin(b) * Math.cos(a), y = Math.cos(b), z = Math.sin(b) * Math.sin(a); P.spawn(i % 3 ? PART.FIRE : PART.SMOKE, c.x, c.y, c.z, { vx: x * v, vy: y * v, vz: z * v, size: 4 + Math.random() * 6, grow: 12, life: 0.6 + Math.random() * 1.2, drag: 1.8, gravity: 0 }); }
    if (dp < 60) { const l = dp || 1, k = 1 - dp / 60; app.forces._shove((p.pos.x - c.x) / l, (p.pos.y - c.y) / l, (p.pos.z - c.z) / l, 90 * k, 1.4 * k); app.cam.addShake(1.2); }
    const nPeople = 40 + (c.crowdN || 0); if (high) return this.finish(c, 'clean', { saved: nPeople, at: p.pos, text: `A flash above the clouds, and ${nPeople} people who will never know how close it was.` });
    if (h > 260) { this._panes(c.x, c.z, 120); const n = 2 + Math.floor(Math.random() * 6 * (1 - h / SAFE)); return this.finish(c, 'messy', { saved: nPeople - n, hurt: n, at: { x: c.x, y: g + 1, z: c.z }, text: `Too low. Every window for three blocks came down, ${n} people are cut.` }); }
    // down among them
    let dead = 0, hurt = 0; app.forces.blast(c.x, Math.max(c.y, g + 1), c.z, 3.2, false); app.traffic.shock(c.x, g, c.z, 26, 1.6, 'event'); app.props.blast(c.x, g, c.z, 30, 1.4, {}); app.destruction.groundHit?.(c.x, g, c.z, 2.2); for (const ag of app.crowd.around(c.x, c.z, 34).slice()) { if (ag.state === S.DOWN || Math.abs(ag.y - c.y) > 25) continue; const dx = ag.x - c.x, dz = ag.z - c.z, d = Math.hypot(dx, dz) || 1, die = d < 17; if (app.crowd.knock(ag, dx / d * 15, 7, dz / d * 15, { dead: die, spin: 5 })) die ? dead++ : hurt++; }
    this._panes(c.x, c.z, 60); for (const b of app.buildings.list) if (!b.down && !b.immune && Math.hypot(b.x - c.x, b.z - c.z) < 14 + Math.max(b.w, b.d) / 2) { const nx = Math.sign(c.x - b.x) * (Math.abs(c.x - b.x) / b.w > Math.abs(c.z - b.z) / b.d ? 1 : 0), nz = nx ? 0 : Math.sign(c.z - b.z), r = app.solids.raycast(b.x + nx * (b.w / 2 + 6), 4, b.z + nz * (b.d / 2 + 6), -nx, 0, -nz, 14, this._r); if (r?.box?.ref?.type === 'building') app.destruction.wallHit(r.box, r.x, r.y, r.z, r.nx, 0, r.nz, { by: 'bomb', radius: 5, depth: 2, shatter: 16, vel: { x: -nx * 12, y: 3, z: -nz * 12 } }); }
    app.crowd.alarm(c.x, c.z, 120, 2); this.finish(c, 'lost', { lost: Math.max(3, dead), hurt });
  }
  _panes(x, z, r) { const app = this.app; let n = 0; for (const u of app.shops.around(x, z, r)) if (!u.gone && !u.wrecked && n++ < 14) app.shops.breakPane(u, 15, 0, -2, 0); app.audio?.glass?.(x, 6, z, 1.6); }

  // ---------------------------------------------------------------- a helicopter that has lost its tail rotor

  _heli() {
    const app = this.app, T = app.traffic, net = T.net, p = app.player.pos, l = []; for (const n of net.nodes || []) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d > 120 && d < 420) l.push(n); } const n = l.length ? pick(l) : net.nodeNear(p.x + 200, p.z); if (!n) return null;
    const v = T.make('helicopter', Math.random()); if (!v) return null; const d = T.V.data, o = v.id * 64, med = Math.random() < 0.5; [d[o + 16], d[o + 17], d[o + 18], d[o + 19]] = med ? [0.75, 0.74, 0.7, 0.15] : [0.62, 0.3, 0.05, 0.15]; v.mode = M.HELD; v.big = true; v.unit = { kind: 'rescue', K: {} }; v.occ = null; v.hp = 60;
    const c = { x: n.x, z: n.z, y: 210, cx: n.x, cz: n.z, v, near: 90, a: 0, yaw: Math.random() * 6, w: 2.6, vy: -1.2, rot: 0, roll: 0, total: med ? 4 : 3, med, what: med ? 'Air ambulance spinning out of control' : 'Helicopter spinning out of control', radio: `${med ? 'Air ambulance' : 'Tour helicopter'} in trouble over {place}. Tail rotor is gone, ${med ? 'a patient and three crew' : 'three people'} on board.`, tip: [med ? 'Air ambulance' : 'Pilot', '"Mayday, I cannot stop the spin!" Take hold of it, match its fall first, and set it down softly.'] }; v.x = c.x; v.y = c.y; v.z = c.z;
    c.panel = () => { const s = Math.max(0, -app.player.vel.y); return c.held ? { title: c.w > 0.5 ? 'HOLD IT STEADY' : 'SET IT DOWN', text: c.w > 0.5 ? 'The spin is slowing' : `Sinking ${s.toFixed(1)} m/s · touch down under ${GENTLE}`, k: c.w > 0.5 ? 1 - c.w / 7 : s / 12, zone: c.w > 0.5 ? null : [0, GENTLE / 12], hot: c.w <= 0.5 && s > ROUGH } : { title: 'FALLING HELICOPTER', text: `${Math.max(0, Math.round(c.y - app.solids.groundAt(c.x, c.z)))} m and coming down`, k: c.y / 210, hot: c.y < 60 }; };
    c.grab = (x, y, z) => Math.hypot(x - c.x, y - c.y - 0.6, z - c.z) - 6;
    c.hold = { top: 46, pose: 'car', load: 4, hints: [['move', 'Fly it'], ['ascend', 'Up'], ['descend', 'Down'], ['grab', 'Let go']], taken: () => { const pl = app.player, r = Math.hypot(pl.vel.x, pl.vel.y - c.vy, pl.vel.z); c.jolt = r; pl.vel.multiplyScalar(0.25); if (r > 34) { c.hurt = Math.min(c.total, 1 + Math.floor((r - 34) / 22)); app.cam.addShake(0.8); app.audio?.crash?.(c.x, c.y, c.z, 1.2); app.hud?.toast('Too fast', `You hit it at ${Math.round(r * 3.6)} km/h. ${c.hurt} hurt inside. Match its speed before you take hold.`, 'radio'); } }, release: () => { c.vy = Math.min(0, app.player.vel.y); } };
    c.done = () => { v.unit = null; }; return c;
  }
  _run_heli(c, dt) {
    const app = this.app, T = app.traffic, v = c.v, p = app.player, S0 = app.solids; if (v.dead) { if (c.state === 'active') this.finish(c, 'lost', { lost: c.total }); return; }
    if (c.landed) return this._heliOut(c, dt); c.rot = (c.rot + dt * 30) % 6.28318;
    if (c.held) { c.w *= Math.exp(-dt * 0.9); if (c.w > 0.4) { const f = c.w * 0.9; p.vel.x += Math.sin(c.a * 3) * f * dt * 6; p.vel.z += Math.cos(c.a * 3) * f * dt * 6; c.a += dt * c.w; } c.x = p.pos.x; c.y = p.pos.y + 2.02; c.z = p.pos.z; c.vy = p.vel.y; c.roll *= Math.exp(-dt * 2); }
    else { const late = cl(c.t / 60); c.w += (2.6 + 4.4 * late - c.w) * dt * 0.4; c.vy += (-(1.1 + 7 * late * late) - c.vy) * dt * 0.8; c.a += dt * 0.5; const r = 26 * (1 - 0.4 * late); c.x += (c.cx + Math.sin(c.a) * r - c.x) * dt * 0.8; c.z += (c.cz + Math.cos(c.a) * r - c.z) * dt * 0.8; c.y += c.vy * dt; c.roll = Math.sin(c.t * 1.9) * (0.12 + 0.2 * late); }
    c.yaw += c.w * dt; const g = S0.groundAt(c.x, c.z);
    if (c.t % 0.1 < dt) app.particles.spawn(PART.SMOKE, c.x - Math.sin(c.yaw) * 6, c.y + 2, c.z - Math.cos(c.yaw) * 6, { size: 0.9, grow: 2.4, life: 2.2, alpha: 0.5, color: [0.2, 0.2, 0.2], drag: 0.8, gravity: -1 });
    const wall = S0.boxAt(c.x, c.y + 1.2, c.z), rip = !c.held && Math.hypot(p.pos.x - c.x, p.pos.y - c.y - 0.8, p.pos.z - c.z) < 3 && Math.hypot(p.vel.x, p.vel.y - c.vy, p.vel.z) > 110;          /* he went straight through it */
    if (c.held) {
      if ((p.mode === 'ground' || p.pos.y - g < 0.35) && c.w < 1.2) { const s = Math.max(-(c.sink || 0), 0), n = c.sink === undefined ? 0 : s; return this._heliDown(c, n); } c.sink = p.vel.y; return;
    }
    if (rip) app.hud?.toast('Pilot', 'He came straight through us.', 'radio'); if (wall || rip || c.y <= g + 0.2) { app.powers.held?.c === c && (app.powers.held = null); T.free(v, 0, 0, 0); T.explode(v); app.forces.blast(c.x, c.y + 1, c.z, 2, false); let dead = c.total; for (const ag of app.crowd.around(c.x, c.z, 9).slice()) if (app.crowd.knock(ag, 4, 5, 4, { dead: true, spin: 4 })) dead++; app.crowd.alarm(c.x, c.z, 90, 2); this.finish(c, 'lost', { lost: dead }); }
  }
  // after the traffic has moved, so that both ends of the step are known when the frames in between are drawn
  late() { for (const c of this.live) if (c.v && !c.own && !c.v.dead) this._heliPose(c); }
  frame() { const h = this.app.powers.held; if (h?.kind === 'big' && h.c.m) { const v = this.app.player.view; if (h.c.pose) return h.c.pose(v); h.c.m.position.set(v.x, v.y + 2.02, v.z); } }
  _heliPose(c) { const v = c.v; v.px = v.x; v.py = v.y; v.pz = v.z; v.pq.copy(v.q); v.x = c.x; v.y = c.y; v.z = c.z; v.yaw = c.yaw; v.q.setFromEuler(E.set(c.held ? 0 : 0.12, c.yaw, c.roll, 'YXZ')); this.app.traffic.V.rotor(v.id, c.rot); }
  _heliDown(c, s) {
    const app = this.app, p = app.player; app.powers.held = null; c.held = false; c.landed = 0.01; c.sinkAt = s; const f = -Math.sin(app.cam.yaw), h = -Math.cos(app.cam.yaw); let x = p.pos.x + f * 4.6, z = p.pos.z + h * 4.6; if (app.solids.boxAt(x, p.pos.y + 1, z)) { x = p.pos.x; z = p.pos.z; } c.x = x; c.z = z; c.y = app.solids.groundAt(x, z); c.roll = 0; c.w = 0; app.particles.dustBurst(x, c.y + 0.2, z, 0, 0.6, 0, 1.4); app.audio?.groan?.(x, c.y + 1, z, 0.6); app.cam.addShake(cl(s / 12));
    if (s > GENTLE) { c.hurt = Math.min(c.total, c.hurt + (s > ROUGH ? c.total : 1)); app.audio?.crash?.(x, c.y + 1, z, cl(s / 8, 0.4, 1.6)); } for (const ag of app.crowd.around(x, z, 6)) app.crowd._flee(ag, 1, 0); app.hero.once(app.hero.first('grab_lift', 'wave'), 0.1, 1.5);
  }
  _heliOut(c, dt) {
    const app = this.app; c.landed += dt; c.rot = (c.rot + dt * 30 * Math.max(0, 1 - c.landed / 7)) % 6.28318; 
    if (c.landed > 1.2 && !c.out) { c.out = []; const blk = app.crowd._nearBlocks(500)[0]; for (let i = 0; i < c.total; i++) { const s = i % 2 ? 1 : -1, a = c.yaw + s * (1.2 + i * 0.25), x = c.x + Math.sin(a) * (3 + i * 0.4), z = c.z + Math.cos(a) * (3 + i * 0.4), ag = blk && !app.solids.boxAt(x, c.y + 1, z) && app.troubles._civ(blk, x, z, Math.atan2(app.player.pos.x - x, app.player.pos.z - z), i < c.hurt ? 'crouch_idle' : pick(['clap', 'cheer_a', 'wave', 'cheer_b']), app.solids.groundAt(x, z)); if (ag) { ag.victim = false; ag.despawnAt = app.time + 60; c.out.push(ag); this.remember(ag, c, !c.hurt); } } }
    if (c.landed > 1.8) { const v = c.v; app.traffic.drop?.(v, 0, 0, 0); this.finish(c, c.hurt ? 'messy' : 'clean', { saved: c.total, at: { x: c.x, y: c.y + 1, z: c.z }, text: c.hurt ? `Everybody is alive, ${c.hurt} hurt. ${c.sinkAt > GENTLE ? 'It came down at ' + c.sinkAt.toFixed(1) + ' m/s.' : 'The first jolt did that.'}` : `Set down at ${c.sinkAt.toFixed(1)} m/s. ${c.total} people climb out and look at each other.` }); }
  }

  // ---------------------------------------------------------------- a burning tower

  _tower() {
    const app = this.app, T = app.troubles, b = T._house(55, 150); if (!b) return null; const blk = app.crowd._nearBlocks(600).sort((p, q) => Math.hypot(p.cx - b.x, p.cz - b.z) - Math.hypot(q.cx - b.x, q.cz - b.z))[0]; if (!blk) return null;
    const side = Math.floor(Math.random() * 4), nx = [0, 1, 0, -1][side], nz = [1, 0, -1, 0][side], w = nx ? b.d : b.w, H = b.height, victims = [], fires = [], ledges = new Kit(), rows = [0.3, 0.42, 0.55, 0.66, 0.78]; ledges.paint([0.3, 0.29, 0.27], 1, 0.9);
    for (let i = 0; i < rows.length; i++) { const row = Math.round((H * rows[i] - b.groundH) / b.floorH), y = b.groundH + b.floorH * row + 0.25, a = ((i * 0.37 + Math.random() * 0.2) % 0.8 - 0.4) * w, r = app.solids.raycast(b.x + nx * (b.w / 2 + 14) + (nz ? a : 0), y + 1, b.z + nz * (b.d / 2 + 14) + (nx ? a : 0), -nx, 0, -nz, 30, this._r); if (!r || r.box?.ref?.b !== b) continue; const x = r.x + nx * 0.42, z = r.z + nz * 0.42; ledges.box(x - (nx ? 0.5 : 0.95), y - 0.16, z - (nz ? 0.5 : 0.95), x + (nx ? 0.5 : 0.95), y, z + (nz ? 0.5 : 0.95)); app.buildings.damageAt(r.box, r.x, y + 1, r.z, r.nx, r.nz, 1.4, 0.3, 1.6); const v = T._civ(blk, x, z, Math.atan2(nx, nz), 'scared', y); if (v) { v.ry = y; v.left = 62 + rows.length * 5 - i * 4 + Math.random() * 26; v.nx = nx; v.nz = nz; victims.push(v); fires.push({ x: r.x + nx * 0.05 + (nz ? 2.2 : 0), y: y + 0.6, z: r.z + nz * 0.05 + (nx ? 2.2 : 0), s: 1.1 }, { x: r.x + nx * 0.05 - (nz ? 2 : 0), y: y - b.floorH + 0.9, z: r.z + nz * 0.05 - (nx ? 2 : 0), s: 1.4 }); } }
    if (victims.length < 3) { for (const v of victims) app.crowd.remove(v); return null; } const m = ledges.mesh(this.mat, 'ledges'); app.gfx.scene.add(m); app.crowd.alarm(b.x + nx * b.w / 2, b.z + nz * b.d / 2, 60, 1);
    const c = { x: b.x + nx * (b.w / 2 + 4), z: b.z + nz * (b.d / 2 + 4), y: H * 0.5, b, m, fires, victims, total: victims.length, near: 80, what: `Tower on fire, ${victims.length} people at the windows`, radio: `High-rise fire, {place}. ${victims.length} people are standing outside their windows. Our ladders do not reach.`, tip: ['Fire crew', 'The ones with the fire closest cannot wait. Take them one by one, put them on the street. If somebody jumps, match their fall before you catch them.'] };
    c.next = () => c.victims.filter(v => !v.safe && !v.gone && v.state !== S.HELD).sort((p, q) => p.left - q.left)[0]; c.panel = () => { const v = c.next(); return { title: 'TOWER FIRE', text: `${c.saved} of ${c.total} down${c.lost ? ` · ${c.lost} lost` : ''}${v ? ` · the next one can hold on for ${Math.max(0, Math.round(v.left))} s` : ''}`, k: (c.saved + c.lost) / c.total, hot: v && v.left < 15 }; };
    c.done = () => { app.troubles; setTimeout(() => { m.removeFromParent(); m.geometry.dispose(); }, 60000); }; return c;
  }
  _run_tower(c, dt) {
    const app = this.app, D = app.destruction, p = app.player, pw = app.powers; if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 520) for (const f of c.fires) if (!f.on || f.on.t > f.on.life - 1 || !D.fires.includes(f.on)) { D.startFire(f.x, f.y, f.z, f.s, 26); f.on = D.fires[D.fires.length - 1]; }
    const nxt = c.next(); if (nxt) { c.y = nxt.y + 1; c.x = nxt.x; c.z = nxt.z; } const down = c.b.down || c.b.collapsed;
    for (const v of c.victims) {
      if (v.safe || v.gone) continue; if (v.state === S.HELD) { v.taken = true; v.fall = 0; continue; } if (v.state === S.DOWN) { v.gone = true; c.lost++; continue; }
      if (v.state === S.SCRIPT && !v.fall) { v.y = v.ry; v.left -= dt * (c.seenHero ? 1 : 0.6); if (v.left <= 0 || down) { v.fall = 0.01; v.vy = 1.5; app.audio?.scream(v.x, v.y, v.z); app.hud?.toast('Somebody jumped', 'Match their fall, then catch them with empty hands.', 'radio'); } continue; }
      if (v.state === S.SCRIPT) { v.fall += dt; this.app.troubles.drop(v, dt, c); continue; }
      if (v.taken && v.y < app.solids.groundAt(v.x, v.z) + 1.5) { v.safe = true; v.victim = false; c.saved++; v.despawnAt = app.time + 70; if (v.bruised) c.hurt++; this.remember(v, c, !v.bruised); app.crowd.cheer(v.x, v.z, 26); app.hud?.toast('Safe', `${c.saved} of ${c.total} down.`); }
      else if (!v.taken) { v.state = S.SCRIPT; app.people.play(v.id, 'scared', 0.3); }
    } void pw;
    if (c.saved + c.lost >= c.total) this.finish(c, !c.saved ? 'lost' : c.lost || c.hurt ? 'messy' : 'clean', { at: p.pos });
  }
}
