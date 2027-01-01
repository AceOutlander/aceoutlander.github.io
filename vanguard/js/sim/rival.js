// HALCYON: what the government grew when nothing else worked. They fly as Vanguard flies and hit as hard. First they come
// to talk (saga.js decides when). The fight has three parts: a brawl in the street, a chase between the towers, and a
// last stand in which they bring buildings down on him. Everything they do has a tell; punches, heat vision, ramming,
// thrown cars and shockwaves hurt them. Beaten, they kneel, and he chooses. The next time they know how he fights.
import * as THREE from 'three/webgpu';
import { Hero } from './hero.js';
import { Fx } from '../gfx/fx.js';
import { EV } from '../core/events.js';
import { placeName } from '../world/names.js';
import { PIER } from '../world/northland.js';
import { SAY, ARGUE, ARGUESEA, ALLYSAY } from './sagatext.js';

const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), turn = (a, b, k, dt) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * (1 - Math.exp(-k * dt)); };
const FD = new THREE.Vector3();
const GATE = [66, 33, 0], TOP = [100, 66, 33], PART = ['STREET BRAWL', 'AIR CHASE', 'LAST STAND'], CALM = ['talk', 'follow', 'help', 'beaten', 'scene', 'down', 'gone', 'gloat'];

class Body extends Hero {
  _grip() {} _hold() {}
  _face(dt) { const r = this.r, k = Math.min(1, dt * 6); this.ang = (this.ang || 0) + ((CALM.includes(r.state) ? 0 : 0.75) - (this.ang || 0)) * k; this.setMorph('angry', this.ang); for (const m of this.eyeMats) m.emissiveIntensity = r.glow * r.glow * 30; for (const m of this.stripes) m.emissiveIntensity = (r.state === 'down' ? 0.02 : r.state === 'beaten' || r.state === 'scene' ? 0.4 : 3 + r.glow * 12) * (r.state === 'tumble' ? 0.3 + Math.random() : 1); }
  update(dt) {
    const r = this.r, sp = r.vel.length(); this.root.position.copy(r.view); this.root.rotation.set(0, r.yaw, 0); this.pivot.rotation.set(r.pitch, r.spin, r.roll, 'YXZ'); this.root.scale.setScalar(1.03);          /* never more than 3 percent beside him, and the whole body evenly */
    if (r.state === 'down') { /* lies as they fell */ } else if (!this.oneShot) { if (r.state === 'beaten' || (r.state === 'scene' && r.pose === 'kneel')) this.play(this.first('kneel'), 0.4); else if (r.state === 'scene') this.play(r.pose === 'held' ? this.first('scared', 'stagger_back') : this.first('idle_look', 'idle_a'), 0.35); else if (r.state === 'talk' || (r.state === 'follow' && sp < 6)) this.play('hover_arms_crossed', 0.4); else if (r.state === 'tumble') this.play('stagger_back', 0.1); else if (r.state === 'pose') this.play('hover_arms_crossed', 0.4); else if (r.state === 'gloat') this.play('idle_angry', 0.3); else if (sp > 120) this.play('fly_fast', 0.2); else if (sp > 24) this.play('fly_cruise', 0.25); else this.play('hover_idle', 0.3); }
    this._face(dt); this._mix(dt); this.look(r.aiming ? r.aim : null); this._gaze(dt); this.root.updateMatrixWorld(true);
  }
}

export class Rival {
  constructor(app) { this.app = app; this.pos = V(); this.prev = V(); this.view = V(); this.vel = V(); this.aim = V(); this.state = 'none'; this.hp = 0; this.strain = 100; this.glow = 0; this.yaw = this.pitch = this.roll = this.spin = 0; this.t = 0; this.eyeL = V(); this.eyeR = V(); this.mid = V(); this.end = V(); this.beam = false; this._r = {}; this.met = 0; this.outT = 0; this.sinceHit = 9; this.log = []; this.stage = 0; this.T = SAY; this.used = {}; this.falling = null; this.drops = 0; this.rest = 0; this.pose = 'kneel'; this.visiting = ''; }
  // eyes on what they are about to burn: the whole body comes round to it, and the beam waits for the face
  get aiming() { return this.beam || this.state === 'beam' && this.t > 0.05; }
  get facing() { return this.body.faceDir(FD).angleTo(this.aim) < 0.24; }
  get name() { return this.app.saga?.foe.name || 'HALCYON'; }
  get round() { return this.app.saga?.s.round || 1; }
  get counter() { return this.round > 1 ? this.app.saga?.s.last || '' : ''; }
  get active() { return this.on && this.state !== 'down'; }
  get talking() { return this.state === 'talk'; }
  get on() { return this.state !== 'none'; }
  get fighting() { return this.on && !CALM.includes(this.state) && !this.visiting; }

  async load() {
    const b = this.body = new Body(this.app); b.r = this; await b.load({ model: 'hero/rival.glb', anims: [] }); b.clips = this.app.hero.clips; b.stripes = []; for (const m of b.meshes) { if (m.material.name === 'glow' && !b.stripes.includes(m.material)) b.stripes.push(m.material); } for (const m of b.eyeMats) m.emissive.setRGB(0.12, 0.5, 1); b.root.visible = false;
    this.fx = new Fx(this.app.env, { cold: true });
    const d = document.createElement('div'); d.className = 'hud-duel'; d.innerHTML = '<div><b>VANGUARD</b><i><u></u></i><s><q></q></s></div><span>VS</span><div class="cold"><b>HALCYON</b><i><u></u></i></div>'; this.app.hud.root.append(d); this.el = d; this.bars = d.querySelectorAll('u'); this.grd = d.querySelector('q'); this.mark = d.querySelector('span'); this.title = d.querySelector('.cold b'); return this;
  }

  speak(text) { this.app.hud.toast(this.name, text, 'cold'); }
  // what the public thinks of them: it starts high, and everything they break or anybody they hurt comes off it
  get trust() { return this.app.saga?.s.trust ?? 80; }
  blamed(ev, w) {
    const s = this.app.saga.s, n = ev.type === EV.BUILDING_DOWN ? 22 + Math.min(20, ev.killed || 0) : ev.type === EV.PROPERTY ? 1.5 : 6 * (ev.killed || 0) + 2 * (ev.hurt || 0); s.trust = cl((s.trust ?? 80) - n * (w.count ? 1 : 0.4), 0, 100);
    if (ev.type !== EV.PROPERTY || this.app.time - this.oopsT > 14) this._oops(ev);
  }
  // they see what they did, and it stops them for a moment
  _oops(ev) {
    const t = this.app.time; if (!this.fighting || t - this.oopsT < 5) return; this.oopsT = t; this.speak(pick(ev.type === EV.BUILDING_DOWN ? SAY.oops_tower : ev.killed || ev.hurt ? SAY.oops_hurt : SAY.oops));
    if (!['tumble', 'haul', 'seize', 'drop', 'gloat', 'arrive'].includes(this.state)) { this.beam = false; this._letCar(); this.haul = this.twice = false; this.go('recover'); this.open = 0.9; } this.app.saga.hypocrite(ev);
  }
  // a blow he took with people standing behind him
  _shielded() { const app = this.app, H = app.player.pos; if (app.time - (this._sh || -99) < 8) return; const n = app.crowd.around(H.x, H.z, 14).filter(a => !a.dead && !a.kind && Math.abs(a.y - H.y) < 6).length; if (!n) return; this._sh = app.time; app.rep.nudge(Math.min(1.5, 0.5 + 0.2 * n), 0, 'took a blow that was heading for bystanders'); }
  // somewhere nobody lives: no building within forty metres, as few people as possible, not too far
  _open() {
    const app = this.app, H = app.player.pos, B = app.buildings.list; let best = null, bs = -1e9;
    for (const r of [80, 140, 210, 290]) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + r, x = H.x + Math.sin(a) * r, z = H.z + Math.cos(a) * r; let nb = 0; for (const b of B) if (!b.down && Math.abs(b.x - x) < 40 + b.w / 2 && Math.abs(b.z - z) < 40 + b.d / 2) { nb = 1; break; } if (nb) continue; const s = -r * 0.4 - app.crowd.around(x, z, 30).length * 25 + Math.random() * 10; if (s > bs) { bs = s; best = { x, z, far: true }; } }
    return best;
  }
  say(k, more = '') { if (k === 'last' && this.sea(this.pos.x, this.pos.z)) k = 'lastSea'; const L = more ? this.T[k][more] || this.T[k][''] : this.T[k]; if (L) this.speak(pick(L)); }
  report(phase, more = {}) { const p = this.pos; return this.app.rep.report({ type: EV.RIVAL, x: p.x, y: p.y, z: p.z, public: true, outcome: phase, radius: 160, ...more, detail: { phase, foe: this.name, round: this.round, place: placeName(p.x, p.z) } }); }

  _come(far = 900) {
    this.app.rep.duelL = this.app.rep.duelF = 0;
    const p = this.app.player.pos, a = Math.random() * 6.28, f = this.app.saga.foe; this.pos.set(p.x + Math.sin(a) * far, p.y + far * 0.35, p.z + Math.cos(a) * far); this.prev.copy(this.pos); this.view.copy(this.pos); this.vel.set(0, 0, 0); this.state = 'arrive'; this.t = 0; this.hp = 100; this.strain = 100; this.inside = null; this.stage = this.phase = 0; this.lastSay = this.app.time; this.body.root.visible = true; this.body.oneShot = null; this.spin = this.roll = this.pitch = 0;
    this.downed = this.dead = this.left = false; this.fly = 0; this.pose = 'kneel'; this.outT = 0; this.falling = null; this.drops = 0; this.dropAt = 0; this.tosses = 0; this.arg = 0; this.argT = 12; this.toss = null; this.guard = 0; this.scars = new Set(); this.acc = 0; this.oopsT = -99; this.recalled = false; this.away = null; for (const m of [...this.body.stripes, ...this.body.eyeMats]) m.emissive.setRGB(...f.glow); this.title.textContent = f.name; this.el.style.setProperty('--foe', f.css); this.app.audio?.play('jet_flyby', p.x, p.y + 60, p.z, { gain: 1.0, ref: 90, wet: 0.4 });
  }
  // to fight
  start() { this.visiting = ''; this._come(); this.met++; this.used = {}; const s = this.app.saga.s; this.report(this.round > 1 && !s.next ? 'returns' : 'arrives'); this.mark.innerHTML = '<em>1 / 3</em>' + PART[0]; }
  // to talk, or to fly along. then: once they hover in front of him
  visit(kind, then = null) { this.visiting = kind; this.then = then; this._come(700); this.followT = 70; this.nudges = 0; }
  follow(sec) { this.visiting = 'follow'; this.followT = sec; this.go('follow'); this.speak(pick(ALLYSAY.join)); }
  leave() { this.visiting = 'leave'; this.fly = 0; this.go('gone'); }
  // the talking is over
  turnOn(broke = false) { const s = this.app.saga; s.close(); s.q = []; this.visiting = ''; this.hp = 100; this.strain = 100; this.stage = this.phase = 0; this.used = {}; this.met++; this.speak(pick(broke ? ALLYSAY.broke : SAY.arrive)); if (!broke) this.report('arrives'); this._part(0); this.go('circle'); this.wait = 1.2; }
  take() { this.outT = 0; this.strain = 100; this.rest = 45; this.fly = 0; this.app.player.stagger = 0; this.go('gone'); }
  // he gets up again: the same part of the fight from its beginning
  again() { this.app.guard.reset(); this.outT = 0; this.strain = 100; this.sinceHit = 9; this.guard = 2.5; this.hp = TOP[this.stage]; this.downed = false; this.falling = null; this.chaseT = 0; this.app.player.stagger = 0; this.app.hud.say(pick(['Again.', 'Is that all?', 'I am not finished with you.']), 'public', 2); this._part(this.stage); this.go('recover'); }
  _part(n) { this.haul = false; this.stage = this.phase = n; this.partT = 0; this.mark.innerHTML = `<em>${n + 1} / 3</em>${PART[n]}`; this.chaseT = 0; this.shotT = 0; this.wp = null; this.bay = null; this.healS = -1; }
  // knocked down for good by one blow
  fall(dir) { this.go('down'); this.body.once('fall_back', 0.06, 1.15); this.vel.set(dir.x * 2.4, 0, dir.z * 2.4); this.dead = true; this.app.fx.ring(this.pos.x, this.pos.y, this.pos.z, 7); }
  stop() { this.state = 'none'; this.visiting = ''; this.falling = null; this.body.root.visible = false; this.beam = false; this.fx.setBeam(null); this.fx.setEyes(this.eyeL, this.eyeR, 0); }
  callOff() { if (this.on && this.state !== 'gone' && this.state !== 'down') { this.beam = false; this.fx.setBeam(null); this.outT = 0; this.fly = 0; this.app.saga.close(); this.go('gone'); } }
  go(s) { this.state = s; this.t = 0; this.hitDone = false; this.open = 0; }
  // their blow was caught at the last moment: thrown back, wide open for a second
  _parried(dx, dz) { this._letCar(); this.haul = this.twice = false; this.go('recover'); this.open = 1.1; this.vel.set(-dx * 8, 1.5, -dz * 8); this.body.once('stagger_back', 0.04, 0.9); if (this.app.time - (this._pd || -99) > 12) { this._pd = this.app.time; this.speak(pick(SAY.parried)); } }

  // ---------------------------------------------------------------- being hurt

  hurt(n, dx, dy, dz, v, how) {
    if (this.visiting && this.on && this.state !== 'gone') { if (this._ally()) return; return this._struck(); }          /* an ally: only a fist or the beam counts (punched, burned); splash, debris and thrown cars are accidents */ if (this.state === 'haul') return; if (!this.fighting || this.state === 'arrive' || this.guard > 0 && how !== 'clash') return;
    { const K = this.app.skills; if (K) n *= (how === 'punch' ? K.fist : 1) / Math.pow(K.foe, 0.7); }          /* they have been training as well */
    n *= 0.66 / (1 + 0.2 * (Math.min(4, this.round) - 1)); if (this.stage === 1) n *= 1.2; const cut = this.state === 'drop' || (this.state === 'toss' && this.got); if (cut) { n *= 0.4; v = 0; }          /* busy with a building: he can hurt them, not stop them, except by being quick about it */ const key = { punch: 'fist', heat: 'heat', clash: 'heat', ram: 'ram', 'head-on': 'ram', car: 'car', shockwave: 'shock' }[how]; if (key) this.used[key] = (this.used[key] || 0) + n;
    const gate = GATE[this.stage]; this.hp = Math.max(gate, this.hp - n); this.log.push([+this.app.time.toFixed(1), how, +n.toFixed(1)]); if (this.log.length > 80) this.log.shift();
    if (v) { this.beam = false; this.toss = this._letCar(); this.vel.set(dx * v, dy * v + 4, dz * v); this.go('tumble'); this.body.oneShot = null; this.app.audio?.play('energy_hit', this.pos.x, this.pos.y, this.pos.z, { gain: 0.9, ref: 20, wet: 0.3 }); this.app.particles.sparks(this.pos.x, this.pos.y + 1.2, this.pos.z, dx, 0.4, dz, 26, [0.5, 0.8, 1]); }
    if (this.hp <= gate + 0.01) { if (this.stage < 2) { this._part(this.stage + 1); this.guard = 1.6; this.strain = Math.min(100, this.strain + 20); this.say(this.stage === 1 ? 'air' : 'last'); this.app.fx.ring(this.pos.x, this.pos.y, this.pos.z, 20); if (this.state !== 'tumble') { this.vel.set(0, 30, 0); this.go('tumble'); } } else { this.beam = false; this.downed = true; if (this.state !== 'tumble') this.go('tumble'); } }
  }
  // ---- on his side, and he hits them: three strikes, then it is over
  _ally() { const s = this.app.saga.s; return !!(s.ally || s.outcome === 'peace') && !!this.visiting && this.visiting !== 'leave' && this.on && this.state !== 'gone'; }
  _line(k) { const L = ALLYSAY[k], M = this._ln || (this._ln = {}); M[k] = ((M[k] ?? Math.floor(Math.random() * L.length)) + 1) % L.length; return L[M[k]]; }
  _strike(how, fx = 0, fz = 0) {
    const app = this.app, G = app.saga, s = G.s, T = app.time; if (how === 'punch') { if (T < (this._sk || 0)) return; this._sk = T + 0.5; }
    s.strikes = (s.strikes || 0) + 1; s.calm = 0; const n = s.strikes, w = app.rep.witnessesOf(this.pos.x, this.pos.y + 1, this.pos.z, 60);
    if (n >= 4) { s.strikes = 0; s.heat3 = 0; this.holdT = this.confT = 0; this.speak(this._line('strike4')); if (w.count) app.rep.nudge(-3, 2, 'turned on Halcyon, who was on his side'); s.warned = s.warned || 2; G.break(); app.progress?.save?.(); return; }
    this.speak(this._line('strike' + n)); this.body.once('stagger_back', 0.05, 1.1);          /* flinches; no health lost until it is a real fight */
    if (n === 1) this.vel.set(fx * 9, 4, fz * 9); else if (n === 2) { this.vel.set(0, 0, 0); this.holdT = 3; } else { this.holdT = 0; this.confT = 4.5; }
    if (w.count && T - (this._tp ?? -99) > 25) { this._tp = T; const F = app.phone?.feed; F?.post({ author: F._witness(), text: pick(ALLYSAY.gossip), tone: 'neutral', weight: 1.8 }); }          /* people talk; it costs him nothing yet */
    app.progress?.save?.();
  }
  // the beam on them: every three seconds in total is a strike. A graze under half a second is nothing
  _heat(dt) { const s = this.app.saga.s, was = this.hrun || 0; this.hgap = 0; this.hrun = was + dt; if (this.hrun < 0.5) return; s.heat3 = (s.heat3 || 0) + (was < 0.5 ? this.hrun : dt); s.calm = 0; if (s.heat3 >= 2.999) { s.heat3 = Math.max(0, s.heat3 - 3); this._strike('heat'); } }
  eased() { const s = this.app.saga.s; if (!(s.strikes > 0)) return; s.strikes--; s.calm = 0; this.speak(this._line('eased')); }
  forgiven() { const s = this.app.saga.s; s.strikes = 0; s.heat3 = 0; s.calm = 0; const t = this._line('forgiven'); if (this.on && this.visiting && this.state !== 'gone') this.speak(t); else this.app.phone?.os?.text?.('rival', t); this.app.progress?.save?.(); }
  // the three marks by their name, and the beam filling towards the next one
  _marks(dt) {
    const s = this.app.saga.s, n = s.strikes || 0, h = s.heat3 || 0; if (this.hrun > 0 && (this.hgap = (this.hgap || 0) + dt) > 0.3) this.hrun = 0;
    if ((n > 0 || h > 0) && (s.calm = (s.calm || 0) + dt) >= 180) { this.forgiven(); }
    const on = (n > 0 || h > 0.01) && !!(s.ally || s.outcome === 'peace'), key = on ? n + '|' + Math.round(h / 3 * 40) + '|' + (this.hrun > 0 ? 1 : 0) : ''; if (key === this._mk) return; this._mk = key;
    const el = this.sk || (this.sk = (() => { const d = document.createElement('div'); d.className = 'hud-strikes'; d.innerHTML = '<b></b><i></i><i></i><i></i><u><s></s></u>'; this.app.hud.root.append(d); return d; })());
    el.classList.toggle('on', on); if (!on) return; el.firstChild.textContent = this.name; el.querySelectorAll('i').forEach((m, i) => m.className = i < n ? (i === 2 ? 'on last' : 'on') : ''); const bar = el.querySelector('u'); bar.className = h > 0.01 || this.hrun > 0 ? 'on' : ''; bar.firstChild.style.width = Math.min(100, h / 3 * 100) + '%';
  }
  // hit while they only came to talk, or to help
  _struck() { if ((this._sk = (this._sk || 0)) > this.app.time) return; this._sk = this.app.time + 1.2; if (this.visiting === 'follow' && !this.nudges++) { this.speak(pick(ALLYSAY.hit)); this.vel.y += 12; return; } const s = this.app.saga; if (this.visiting === 'leave') return; s.s.warned = s.s.warned || 2; if (s.s.ally) s.break(); else this.turnOn(); }
  // his fist: called by the powers with where it is and which way it goes
  punched(x, y, z, fx, fy, fz) {
    if (!this.on || this.state === 'scene' || this.state === 'down' || this.state === 'gone') return false; const p = this.pos, dx = p.x - x, dy = p.y + 1.1 - y, dz = p.z - z, d = Math.hypot(dx, dy, dz); if (d > (this.state === 'flee' ? 3 : 2.3) || (d > 0.8 && (dx * fx + dy * fy + dz * fz) / d < 0.5) || !this.app.solids.clear(x, y, z, p.x, p.y + 1.1, p.z)) return false; const app = this.app;
    if (this.state === 'beaten') { app.saga.end('finished'); return true; }
    if (this._ally()) { if (d > 0.8 && (dx * fx + dy * fy + dz * fz) / d < 0.8) return false;          /* aimed at somebody else */ app.audio?.punch(p.x, p.y + 1, p.z, 1.2); app.cam.addShake(0.3); this._strike('punch', fx, fz); return true; }
    if (this.counter === 'fist' && !['tumble', 'haul', 'seize', 'drop'].includes(this.state) && Math.random() < (this.state === 'recover' ? (this.open ? 0 : 0.36) : 0.62)) { this._read('fist'); app.audio?.play('hit_metal', p.x, p.y + 1, p.z, { gain: 0.6, ref: 12 }); app.particles.sparks((x + p.x) / 2, y, (z + p.z) / 2, 0, 0.6, 0, 16, [0.6, 0.85, 1]); this.body.once('punch_l', 0.04, 1.5); this.strike(7, -fx, 0.15, -fz, 34); return true; }
    app.audio?.punch(p.x, p.y + 1, p.z, 1.6); app.cam.addShake(0.6); const s = app.player.speed; this.hurt(8 + Math.min(9, s * 0.08), fx, Math.max(fy, 0.08), fz, 52 + Math.min(50, s * 0.4), 'punch'); return true;
  }
  // they have seen this one before
  _read(k) { this.reads = (this.reads || 0) + 1; if (this.app.time - (this._rd || -99) > 16) { this._rd = this.app.time; this.speak(pick(SAY.counter[k])); } }
  rayHit(ox, oy, oz, dx, dy, dz, max) { if (!this.on || ['gone', 'scene', 'down'].includes(this.state)) return 0; const p = this.pos, ex = p.x - ox, ey = p.y + 1 - oy, ez = p.z - oz, t = ex * dx + ey * dy + ez * dz; if (t < 0 || t > max) return 0; return Math.hypot(ex - dx * t, (ey - dy * t) * 0.6, ez - dz * t) < 0.75 + t * 0.012 ? Math.max(0.4, t - 0.3) : 0; }
  // heat vision on him
  burned(dt, h) {
    this.burn = 0.15; if (this.clash) return; const app = this.app; if ((this._bt = (this._bt || 0) + dt) > 0.05) { this._bt = 0; app.particles.sparks(h.x, h.y, h.z, 0, 0.5, 0, 4, [1, 0.6, 0.3]); }
    if (this._ally()) return this._heat(dt);
    if (this.state === 'beaten') { if ((this.cook = (this.cook || 0) + dt) > 0.9) app.saga.end('finished'); return; } if (['scene', 'down', 'gone'].includes(this.state)) return; if (this.state === 'haul') return; let k = 1; if (this.counter === 'heat' && this.fighting) { k = 0.18; this.shield = 0.3; this._read('heat'); }
    this.hurt((this.state === 'tumble' ? 2 : 3.6) * dt * k, 0, 0, 0, 0, 'heat'); this.vel.addScaledVector(app.player.aim, 26 * dt);
  }
  shocked(x, y, z, R) { const p = this.pos, d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d < R && this.fighting && this.counter === 'shock' && this.state !== 'recover') { this._read('shock'); this.vel.y = 34; return; } if (d < R && this.fighting) this.hurt(9 * (1 - d / R) + 3, (p.x - x) / (d || 1), 0.5, (p.z - z) / (d || 1), 40, 'shockwave'); }

  // ---------------------------------------------------------------- hurting him

  strike(n, dx, dy, dz, v, by = '') {
    if (this.outT > 0 || this.guard > 0) return ''; let got = ''; const G = this.app.guard; if (by && G.on) { const g = G.take(by, dx, dy, dz); this._shielded(); if (g.perfect) return 'perfect'; n *= g.k; got = g.broke ? 'broke' : 'blocked'; if (g.broke) this.say('broke'); else v = Math.min(11.5, v * 0.25); } n *= 0.98 + 0.12 * (Math.min(4, this.round) - 1); const app = this.app, p = app.player; n *= Math.pow(app.skills?.foe || 1, 0.4) * (app.paths?.standT > 0 || app.paths?.kneelT > 0 ? 0.5 : 1); if (by && app.skills?.is('tough', 10, 1)) this.hurt(n * 0.5, -dx, 0.2, -dz, 0, 'thorns'); this.strain = Math.max(0, this.strain - n * (0.4 + 0.6 * app.progress.k.tough)); this.sinceHit = 0; app.hero.flinch?.(0.6); if (got !== 'blocked') { app.cam.addShake(0.9); app.audio?.play('energy_hit', p.pos.x, p.pos.y + 1, p.pos.z, { gain: 1, ref: 20, wet: 0.3 }); }
    if (app.powers.held?.kind === 'person') app.powers._putDown?.(); if (v) { app.forces._shove(dx, dy, dz, v, got === 'blocked' ? 0.12 : 0.7); if (p.mode === 'air' && !app.hero.oneShot && got !== 'blocked') app.hero.once('stagger_back', 0.05, 1); }
    if (this.app.time - this.lastSay > 14 && Math.random() < 0.6) { this.lastSay = app.time; this.say('hit'); }
    if (this.strain <= 0) { this.outT = 99; this._letCar(); this.go('gloat'); this.beam = false; this.say('won'); app.hero.oneShot = null; p.mode = 'air'; p.stagger = 4.2; this.asked = false; }
    return got;
  }

  // ---------------------------------------------------------------- every step

  step(dt, input) {
    const app = this.app, p = app.player, E = app.escalation; this.prev.copy(this.pos);
    if (!this.on) return;
    this.t += dt; const P = this.pos, H = p.pos, dx = H.x - P.x, dy = H.y - P.y, dz = H.z - P.z, d = Math.hypot(dx, dy, dz) || 0.01, S = this.state, fast = 1 + this.phase * 0.16 + 0.07 * (Math.min(4, this.round) - 1);
    if (this.fighting && this.trust <= 12 && !this.recalled && S !== 'gloat') { this.recalled = true; this.speak(pick(SAY.recalled)); app.news.push(`${this.name} recalled in the middle of a fight after public outcry over the damage on ${placeName(P.x, P.z)}`, 'neutral'); const s = app.saga.s; s.back = 600; s.broke = 0; s.sins = 0; s.trust = 35; this.callOff(); app.progress.save(); return; }          /* the people who sent them have seen enough */
    this.sinceHit += dt; this.partT = (this.partT || 0) + dt; this.guard = Math.max(0, (this.guard || 0) - dt); this.shield = Math.max(0, (this.shield || 0) - dt); if (this.sinceHit > 6 && this.outT <= 0) this.strain = Math.min(100, this.strain + dt * 4.5); if (this.fighting) this._war(dt, d); this.burn = Math.max(0, (this.burn || 0) - dt);
    let want = 0, wx = 0, wy = 0, wz = 0, k = 2.4, glow = 0.12; this.beam = false; const face = Math.atan2(-dx, -dz);
    if (this.outT > 0) { p.vel.x *= 1 - dt * 2; p.vel.z *= 1 - dt * 2; if (p.mode === 'air') p.vel.y = Math.max(-60, p.vel.y - 40 * dt); else p.vel.set(0, 0, 0); p.stagger = Math.max(p.stagger, 0.3); if (!this.asked && S === 'gloat' && this.t > 1.4 && (p.mode === 'ground' || this.t > 5)) { this.asked = true; app.saga.lost(); } }

    if (S === 'arrive') { if (d > 26) { const h = Math.hypot(dx, dz), up = dy + 4 + Math.min(240, h * 0.7), l = Math.hypot(dx, up, dz) || 1; want = Math.min(330, d * 1.6 + 20); wx = dx / l; wy = up / l; wz = dz / l; k = 5; } else if (this.visiting) { this.vel.multiplyScalar(0.1); if (this.visiting === 'follow') { this.go('follow'); this.speak(pick(ALLYSAY.join)); } else { this.go('talk'); this.then?.(); this.then = null; } } else { this.go('pose'); this.vel.multiplyScalar(0.1); app.fx.ring(P.x, P.y, P.z, 22); app.audio?.boom?.(P.x, P.y, P.z); app.cam.addShake(0.8); { const s = app.saga.s; if (s.foe > 0 && s.next) { s.next = 0; this.say('successor'); } else if (s.lied) { this.say(s.lied === 1 ? 'lied' : 'arrive'); s.lied = 0; } else if (this.round > 1) this.say('returns', s.outcome); else this.say('arrive'); app.hud.toast('Why ' + this.name + ' is here', app.saga.reason(), 'cold'); s.why = ''; } this._part(0); if (!this.told) { this.told = true; app.saga._later(4.2, () => { if (this.fighting) app.hud.toast('Block', `Hold ${app.input.label('block')} to block. Raise it just before the blow lands, and they are the one who staggers.`, 'radio'); }); } app.crowd.alarm(P.x, P.z, 90, 2); } if (this.t > 12) { this.pos.set(H.x + 20, H.y + 8, H.z); this.vel.set(0, 0, 0); } }
    else if (S === 'talk') { const l = Math.hypot(dx, dz) || 1; A.set(H.x - dx / l * 4.6, Math.max(H.y + 0.5, app.solids.groundAt(P.x, P.z) + 0.6), H.z - dz / l * 4.6).sub(P); const m = A.length(); want = Math.min(90, m * 3) ; wx = A.x / (m || 1); wy = A.y / (m || 1); wz = A.z / (m || 1); k = 5; if (d > 140) { app.saga.close(); app.saga.q = []; if (!app.saga.s.warned) app.saga.s.warned = 2; this.speak('Fly, then. I said what I came to say.'); this.leave(); } }
    else if (S === 'follow' && (this.confT > 0 || this.holdT > 0)) {          /* struck: they stop and face him, or come and stand right in front of him */
      this.followT -= dt; if (this.confT > 0) { this.confT -= dt; const a = p.aim, l = Math.hypot(a.x, a.z) || 1; A.set(H.x + a.x / l * 2.8, Math.max(H.y + 0.15, app.solids.groundAt(P.x, P.z) + 0.1), H.z + a.z / l * 2.8).sub(P); const m = A.length() || 1; want = Math.min(140, m * 5); wx = A.x / m; wy = A.y / m; wz = A.z / m; k = 7; this.glow = 1; } else { this.holdT -= dt; want = 0; wx = wy = wz = 0; k = 8; } this.yaw = Math.atan2(H.x - P.x, H.z - P.z); }
    else if (S === 'follow') { this.followT -= dt; const a = app.cam.yaw, f = p.speed > 20 ? 1.6 : 2.6, l = p.speed > 20 ? 3.4 : 2.7; A.set(H.x - Math.sin(a) * f - Math.cos(a) * l, Math.max(H.y + 0.9, app.solids.groundAt(P.x, P.z) + 0.5), H.z - Math.cos(a) * f + Math.sin(a) * l).sub(P).multiplyScalar(2.6); A.add(p.vel); want = Math.min(340, A.length()); wx = A.x / (want || 1); wy = A.y / (want || 1); wz = A.z / (want || 1); k = 6; if (d > 400) { this.pos.set(H.x - p.vel.x, H.y + 25, H.z - p.vel.z); this.prev.copy(this.pos); }
      if ((this._look = (this._look || 0) - dt) <= 0) { this._look = 1; const c = app.crimes.list.find(c => c.state === 'active' && c.thugs.some(th => !['arrested', 'gone', 'down'].includes(th.mode) && !th.ag.custody && !th.ag.dead) && Math.hypot(c.x - P.x, c.z - P.z) < 260 && !c.move); if (c && this.t > 4) { this.job = c; this.go('help'); } } if (this.followT <= 0) { this.speak(pick(ALLYSAY.leave)); this.leave(); } }
    else if (S === 'help') { const c = this.job; if (!c || c.state !== 'active' || this.t > 16) this.go('follow'); else { A.set(c.x, (c.y || 0) + (Math.hypot(c.x - P.x, c.z - P.z) > 25 ? 18 : 0.4), c.z).sub(P); const m = A.length() || 1; want = Math.min(120, m * 2.2 + 4); wx = A.x / m; wy = A.y / m; wz = A.z / m; k = 5; if (Math.hypot(c.x - P.x, c.z - P.z) < 5 && P.y - (c.y || 0) < 6) { c.by = 'ally'; this.helped = (this.helped || 0) + 1; for (const th of c.thugs) if (!['arrested', 'gone', 'down'].includes(th.mode) && !th.ag.dead && !th.ag.custody) { if (th.shield) app.crimes._freeShield(c, th); app.custody.arrest(c, th).bolt = false; } this.speak(pick(ALLYSAY.help)); this.body.once('point', 0.2); this.go('follow'); } } }
    else if (S === 'flee') {
      // above the roofs, then out over the bay, never quite out of reach. Now and then they turn round
      glow = 0.3; const after = this._follows(H), near = after && d < 420; if (near) { this.chaseT += dt; this.shotT += dt; this.callT = 7; } else if ((this.callT = (this.callT ?? 7) - dt) < 0 && !(this.wp?.up)) { this.callT = 13; this.say('call'); }          /* he does not follow: they wait up there and say so. Nothing heals meanwhile */
      if (!this.wp || Math.hypot(this.wp.x - P.x, this.wp.y - P.y, this.wp.z - P.z) < 20 || (this.wpT -= dt) < 0) this._way(H); const w = this.wp; A.set(w.x, w.y, w.z).sub(P); const m = A.length() || 1; want = this.wp.up ? 120 : d > 420 ? (this.sea(P.x, P.z) ? 16 : 85) : d > 260 ? 40 : d > 130 ? 66 : d < 28 ? 124 : 98; want *= 1 + 0.06 * (this.round - 1); wx = A.x / m; wy = A.y / m; wz = A.z / m; k = 3.4;
      if (this.shotT > 8.5 && d < 110 && d > 14 && near && this.sea(P.x, P.z)) { this.shotT = 0; this.cue = false; this.go(Math.random() < 0.5 ? 'charge' : 'beam'); } else if (this.chaseT > 50) { this.chaseT = 0; this.hp = Math.min(TOP[1], this.hp + 13); this.say('slow'); app.fx.ring(P.x, P.y, P.z, 18); this.cue = false; this.go('charge'); }
    } else if (S === 'toss') {
      // a car, picked up and thrown
      const c = this.toss; if (!c || c.dead || c.burnt >= 1) { this.toss = null; this.go('circle'); this.wait = 0.4; } else if (!this.got) { A.set(c.x, c.y + 1.6, c.z).sub(P); const m = A.length() || 1; want = Math.min(80, m * 5 + 5); wx = A.x / m; wy = A.y / m; wz = A.z / m; k = 8; if (m < 3.4) { if (c.occ) app.traffic.bail?.(c, P); app.traffic.lift(c); c.by = 'rival'; this.got = true; this.t = 0; this.body.once('grab_lift', 0.1, 1.6); app.crowd.alarm(P.x, P.z, 26, 2); } else if (this.t > 2.6) { this.toss = null; this.go('circle'); this.wait = 0.3; } }
      else { glow = 0.4; want = 9; wy = P.y < H.y + 7 ? 1 : 0; k = 5; app.traffic.carry(c, P.x, P.y + 2.5, P.z, c.q); if (this.t > 0.95 / fast) { const v = 58, tt = d / v; A.set(H.x + p.vel.x * tt - P.x, H.y + 0.6 + p.vel.y * tt + 4.9 * tt * tt - P.y - 2.5, H.z + p.vel.z * tt - P.z).normalize().multiplyScalar(v); app.traffic.drop(c, A.x, A.y, A.z, 4); c.by = 'rival'; this.thrown = { c, t: 0 }; this.toss = null; this.tosses++; this.body.once('throw_overhead', 0.05, 1.5); app.audio?.whoosh(P.x, P.y, P.z, 1.4); this.go('recover'); } }
    } else if (S === 'drop') {
      // they cut a building open on his side, and it comes down on that side
      const b = this.target; if (!b || b.down || this.t > 9) { this.target = null; this.go('circle'); this.wait = 0.6; } else { const f = this.cut; A.set(f.x + f.nx * 13, f.y + 6, f.z + f.nz * 13).sub(P); const m = A.length() || 1; want = Math.min(130, m * 4); wx = A.x / m; wy = A.y / m; wz = A.z / m; k = 6; glow = 1;
        if (m < 7) { this.burnT += dt; const st = app.collapse._state(b); if (!st.warnT) { st.warnT = app.time - 30; app.crowd.alarm(b.x, b.z, 80, 2); }          /* they shouted first: most of the people inside got out */ this.beam = true; const q = Math.sin(this.burnT * 5) * Math.min(b.w, b.d) * 0.28; this.end.set(f.x + f.nz * q, f.y, f.z - f.nx * q); this.aim.copy(this.end).sub(this.mid).normalize(); st.x = f.x; st.y = f.y; st.z = f.z; st.nx = f.nx; st.nz = f.nz; st.w = 9; st.quiet = 0; st.by = 'rival'; st.heat = Math.min(1, st.heat + dt / 1.5); st.s = Math.min(1.05, st.s + dt / 2.7); if (Math.random() < dt * 20) app.particles.sparks(this.end.x, this.end.y, this.end.z, f.nx, 0.2, f.nz, 6, [0.45, 0.75, 1]); if (b.down || st.s >= 1) { this.falling = { b, t: 0, nx: f.nx, nz: f.nz, hit: false }; this.drops++; this.target = null; this.go('recover'); } } }
    }
    else if (S === 'pose') { k = 4; if (this.t > 3.4 || this.hp < 100) this._next(); }
    else if (S === 'circle') {
      // round him, a little above, never through a wall
      this.side = this.side || 1; const r = 24 + Math.sin(this.t * 0.9) * 6, a = Math.atan2(P.x - H.x, P.z - H.z) + this.side * 0.5, y = Math.max(H.y + 3 + Math.sin(this.t * 1.7) * 3, app.solids.groundAt(P.x, P.z) + 2.5); A.set(H.x + Math.sin(a) * r - P.x, y - P.y, H.z + Math.cos(a) * r - P.z); const l = A.length() || 1, w = app.solids.raycast(P.x, P.y + 1, P.z, A.x / l, A.y / l, A.z / l, Math.min(l, 16), this._r); if (w) { A.y += 26; if (this.t > 0.6 && Math.random() < dt) this.side = -this.side; }
      A.normalize(); want = cl(l * 2.2, 0, 62 * fast) + p.speed * 0.8; wx = A.x; wy = A.y; wz = A.z; k = 3; if (this.stage === 0 && p.altitude < 25) wy -= P.y - app.solids.groundAt(P.x, P.z) > 14 ? 0.5 : 0; if (this.t > this.wait) this._next(true);
    } else if (S === 'charge') {
      const wind = 0.62 / fast; if (this.t < wind) { glow = 0.4 + this.t; want = 14; wx = -dx / d; wy = 0.2 - dy / d; wz = -dz / d; k = 6; this.aim.set(dx + p.vel.x * d / 170, dy + 0.4 + p.vel.y * d / 170, dz + p.vel.z * d / 170).normalize(); if (!this.cue) { this.cue = true; app.audio?.whoosh(P.x, P.y, P.z, 1.2); } }
      else { this.cue = false; glow = 0.6; want = 175 * fast; const q = cl(dt * (p.speed > 40 ? 0.7 : 1.5)); this.aim.x += (dx / d - this.aim.x) * q; this.aim.y += (dy / d - this.aim.y) * q; this.aim.z += (dz / d - this.aim.z) * q; this.aim.normalize(); wx = this.aim.x; wy = this.aim.y; wz = this.aim.z; k = 14; const near = this._sweep(H, dt); /* not through a wall to reach him */ if (!this.hitDone && near > 6) { const w = app.solids.raycast(P.x, P.y + 1, P.z, this.aim.x, this.aim.y, this.aim.z, 32, this._r); if (w && w.box?.ref?.type === 'building' && w.t < d - 1.5) { this.vel.multiplyScalar(0.2); this.haul = this.twice = false; this.go('recover'); if (app.time - (this._pl || -99) > 22) { this._pl = app.time; this.speak(pick(SAY.pull)); } return; } }
        if (!this.hitDone && near < 2.3) { this.hitDone = true; this.body.once('punch_r', 0.04, 1.3); const v = p.speed > 90 && !app.guard.on ? 1 : 0; if (v && p.fwd.dot(this.aim) < -0.6) { this.hurt(14, -this.aim.x, 0.2, -this.aim.z, 60, 'head-on'); this.strike(9, this.aim.x, 0.2, this.aim.z, 30); app.fx.ring(P.x, P.y, P.z, 30); app.audio?.boom?.(P.x, P.y, P.z); return; } const got = this.strike(11 + this.phase * 2, this.aim.x, 0.22, this.aim.z, 62, 'charge'); if (got === 'perfect') return this._parried(this.aim.x, this.aim.z); if (got === 'blocked') { this.haul = this.twice = false; this.vel.multiplyScalar(-0.06); return this.state === 'gloat' ? undefined : this.go('recover'); } app.fx.ring(H.x, H.y + 1, H.z, 14); this.vel.multiplyScalar(0.25); if (this.state !== 'gloat') { if (this.haul) { this.go('haul'); this.drag = this.away || app.traffic.net.nodeNear(P.x, P.z); this.away = null; } else if (this.round > 1 && Math.random() < 0.45) this.go('seize'); else this.go('recover'); } return; }
        if (this.t > wind + 1.3 || (dx * this.aim.x + dy * this.aim.y + dz * this.aim.z < -12)) { if (this.round > 1 && !this.twice && Math.random() < 0.6) { this.twice = true; this.go('charge'); this.t = wind * 0.45; } else { this.twice = false; this.go('recover'); } } }
    } else if (S === 'haul') {
      // the fight belongs in the street: over the nearest crossing, then straight down with him
      const n = this.drag, x = n ? n.x - P.x : 0, z = n ? n.z - P.z : 0, l = Math.hypot(x, z) || 1, g = app.solids.groundAt(P.x, P.z), far = l > 9; want = far ? 95 : 120; wx = far ? x / l : x * 0.02; wy = far ? 0 : -1; wz = far ? z / l : z * 0.02; k = 10; glow = 0.8; p.mode = 'air'; p.pos.set(P.x + this.aim.x * 0.7, P.y - 0.2, P.z + this.aim.z * 0.7); p.vel.copy(this.vel); p.stagger = Math.max(p.stagger, 0.25);
      if ((!far && P.y - g < 4) || this.t > (n && n.far ? 7 : 4.5)) { this.haul = false; if (P.y - g < 12) { app.fx.ring(P.x, g, P.z, 20); app.destruction.groundHit(P.x, g, P.z, 1.5); app.props.blast(P.x, g, P.z, 10, 0.7, { by: 'rival' }); app.cam.addShake(1); app.crowd.alarm(P.x, P.z, 70, 2); app.audio?.boom?.(P.x, g, P.z); } p.vel.set(0, 0, 0); this.vel.set(0, 8, 0); p.stagger = 0.7; this.strike(8, -this.aim.z, 0.12, this.aim.x, 30); if (this.state !== 'gloat') this.go('recover'); }
    } else if (S === 'seize') {
      // new: they do not let go of him. Up, and then down into the road
      if (this.t < 0.85) { want = 74; wy = 1; k = 9; glow = 0.7; p.mode = 'air'; p.pos.set(P.x - Math.sin(this.yaw) * 0.8, P.y + 0.1, P.z - Math.cos(this.yaw) * 0.8); p.vel.copy(this.vel); p.stagger = Math.max(p.stagger, 0.25); } else { p.stagger = 0.9; this.strike(9, this.aim.x * 0.3, -1, this.aim.z * 0.3, 85); app.fx.ring(P.x, P.y, P.z, 16); if (this.state !== 'gloat') this.go('recover'); }
    } else if (S === 'beam') {
      const wind = 0.8 / fast, len = 1.9 + this.phase * 0.5; glow = this.t < wind ? 0.3 + this.t / wind * 0.7 : 1; k = 3; A.set(H.x, H.y + 1.05, H.z).sub(this.mid).normalize(); if (this.t < wind) { this.aim.copy(A); } else { const q = 1 - Math.exp(-dt * (2.6 + this.phase * 0.6)); this.aim.lerp(A, q).normalize(); if (this.facing) this._beam(dt, d); } if (this.t > wind + len) this.go(this.stage === 1 ? 'flee' : 'circle'), this.wait = 0.8 + Math.random();
    } else if (S === 'dive') {
      const g = app.solids.groundAt(H.x, H.z); if (this.t < 0.7) { want = 60; wx = dx / d * 0.5; wy = 1; wz = dz / d * 0.5; glow = 0.5; this.aim.set(H.x, g, H.z); } else { A.copy(this.aim).sub(P); const l = A.length(); want = 210; wx = A.x / l; wy = A.y / l; wz = A.z / l; k = 12; if (l < 4 || this.t > 2.6 || P.y < g + 0.6) { app.fx.ring(P.x, g, P.z, 18); app.debris.blast?.(P.x, g, P.z, 14, 9); app.destruction.groundHit(P.x, g, P.z, 1.3); app.traffic.shock(P.x, g, P.z, 14, 1, 'rival'); app.props.blast(P.x, g, P.z, 14, 0.8, { by: 'rival' }); app.audio?.boom?.(P.x, P.y, P.z); app.cam.addShake(cl(1.2 - d / 60)); const h = Math.hypot(H.x - P.x, H.z - P.z); const hx = (H.x - P.x) / (h || 1), hz = (H.z - P.z) / (h || 1), got = h < 13 && H.y - g < 5 ? this.strike(16 * (1 - h / 16), hx, 0.7, hz, 40, 'dive') : ''; if (got === 'perfect') return this._parried(hx, hz); this.vel.set(0, 6, 0); if (this.state !== 'gloat') this.go('recover'); } }
    } else if (S === 'recover') { k = 2; if (this.t > (0.95 - this.phase * 0.18) + this.open) { this.go(this.stage === 1 ? 'flee' : 'circle'); this.wait = (0.9 + Math.random() * 1.1) / fast; this.side = Math.random() < 0.5 ? 1 : -1; } }
    else if (S === 'tumble') { k = 0; this.vel.multiplyScalar(1 - dt * 0.9); if (this.downed) { this.vel.x *= 1 - dt * 2.4; this.vel.z *= 1 - dt * 2.4; } this.vel.y -= (this.downed ? 60 : 9) * dt; this.spin += dt * 9 * (1 - cl(this.t / 1.6)); this.roll += dt * 7 * (1 - cl(this.t / 1.6)); if (!this.downed && this.t > 1.15 - this.phase * 0.2) { this.spin = this.roll = 0; this.go(this.stage === 1 ? 'flee' : 'circle'); this.wait = 0.7 + Math.random(); } if (this.downed && (this.t > (this.sea(P.x, P.z) ? 25 : 6) || P.y <= this._floor() + 0.15)) this._beaten(); }
    else if (S === 'gloat') { A.set(H.x - Math.sin(app.cam.yaw) * 5.5, Math.max(H.y + 0.9, this._floor() + 0.9), H.z - Math.cos(app.cam.yaw) * 5.5).sub(P); const l = A.length() || 1; want = Math.min(60, l * 2); wx = A.x / l; wy = A.y / l; wz = A.z / l; }
    else if (S === 'beaten') { this.vel.set(0, 0, 0); if (!this.asked && this.t > 1.3) { this.asked = true; app.saga.choose(); } if (input.pressed('arrest') && d < 6) app.saga.end('spared'); else if (d > 70 && this.t > 5) this._away(); }
    else if (S === 'scene') { this.vel.set(0, 0, 0); this.pitch = this.roll = this.spin = 0; const g = this._floor(); P.y += ((this.pose === 'held' ? g + 0.16 : g) - P.y) * Math.min(1, dt * 7); }
    else if (S === 'down') { this.vel.multiplyScalar(1 - Math.min(1, dt * 3)); this.vel.y = 0; P.y = this._floor(); this.pitch = this.roll = this.spin = 0; if (this.t > 45 && d > 90 || this.t > 240) { this.stop(); return; } }
    else if (S === 'gone') { { this.fly = Math.max(0, (this.fly || 0) - dt); if (!this.fly) { want = 40 + this.t * 60; wy = 0.9; wx = 0.4; k = 2; } if (this.t > 9) { this.stop(); return; } } }

    if (want || k > 1.9 && S !== 'tumble') { this.vel.x = damp(this.vel.x, wx * want, k, dt); this.vel.y = damp(this.vel.y, wy * want, k, dt); this.vel.z = damp(this.vel.z, wz * want, k, dt); }
    if (this.stage === 1 && this.fighting && S !== 'arrive') {
      /* never below the roofs of a city in this part, whatever knocks them about */
      if ((this._rt = (this._rt || 0) - dt) <= 0) { this._rt = 0.25; this._top = this.sea(P.x, P.z) ? -99 : this.roofs(P.x, P.z); } if (this._top > 0) { if (P.y > this._top && P.y + this.vel.y * 0.35 < this._top + 4) this.vel.y = Math.max(this.vel.y, 6); else if (P.y < this._top && S !== 'tumble' && S !== 'flee') { this.go('flee'); this.wp = null; } }
      const left = Math.ceil(50 - this.chaseT); if (left !== this.healS) { this.healS = left; this.mark.innerHTML = `<em>2 / 3</em>${PART[1]}<small style="display:block;font-size:11px;letter-spacing:.06em;opacity:.8">${this._follows(H) ? `heals in ${Math.max(0, left)} s` : 'waiting for you up there'}</small>`; }
    }
    if (this.downed && S === 'tumble' && this.sea(P.x, P.z)) { /* beaten over the water: they come down on the shore, not in the sea */ const C = app.city, B = this._sh || (this._sh = this._shore()), x = B.x - P.x, z = B.z - P.z, l = Math.hypot(x, z) || 1, v = Math.max(70, l * 0.9); this.vel.x = x / l * v; this.vel.z = z / l * v; this.vel.y = Math.max(this.vel.y, P.y < 30 ? 14 : -40); void C; } else if (this.downed) this._sh = null;
    this._move(dt); this.glow = damp(this.glow, glow, 9, dt); const sp = this.vel.length();
    if (S === 'scene' || S === 'down') { /* saga.js turns them */ } else if (S !== 'tumble') { const run = sp > 26 && S !== 'recover' && !this.aiming; this.yaw = turn(this.yaw, run && S !== 'circle' && S !== 'talk' && S !== 'drop' && S !== 'toss' ? Math.atan2(-this.vel.x, -this.vel.z) : this.aiming ? Math.atan2(-this.aim.x, -this.aim.z) : face, this.aiming ? 14 : 9, dt); const lean = cl(sp / 60) * (S === 'circle' || this.aiming ? 0.35 : 1); this.pitch = damp(this.pitch, S === 'beaten' ? 0 : lean * (-1.45 + Math.atan2(this.vel.y, Math.hypot(this.vel.x, this.vel.z) || 0.01)), 7, dt); this.roll = damp(this.roll, S === 'circle' ? this.side * -0.3 : 0, 5, dt); this.spin = damp(this.spin, 0, 8, dt); } else this.pitch = damp(this.pitch, -0.9, 3, dt);
    // he comes through: ramming him, or a car thrown at him
    if (this.fighting && S !== 'arrive' && S !== 'tumble') {
      if (this.counter === 'ram' && p.speed > 70 && d < 20 && d > 4 && !['recover', 'charge', 'seize'].includes(S) && (this.dodgeAt || 0) < app.time && (dx * p.vel.x + dy * p.vel.y + dz * p.vel.z) / d / p.speed < -0.85) { this.dodgeAt = app.time + 1.6; if (Math.random() < 0.72) { this._read('ram'); const q = Math.random() < 0.5 ? 1 : -1; this.vel.set(p.fwd.z * q * 95, 22, -p.fwd.x * q * 95); this.guard = 0.35; } }
      if (p.speed > 60 && d < (S === 'flee' ? 3.3 : 2.6) && S !== 'charge' && S !== 'seize' && this.guard <= 0) { const s = p.speed; app.audio?.boom?.(P.x, P.y, P.z); app.fx.ring(P.x, P.y, P.z, 16); this.hurt(cl(s * 0.11, 8, 24), p.fwd.x, Math.max(0.05, p.fwd.y), p.fwd.z, cl(s * 0.55, 40, 140), 'ram'); p.vel.multiplyScalar(0.45); app.cam.addShake(0.8); }
      for (const c of app.traffic.near) if (c.mode === 3 && c.body && c.by === 'hero' && Math.hypot(c.x - P.x, c.y - P.y - 1, c.z - P.z) < 3.2) { const v = c.body.linvel(), s = Math.hypot(v.x, v.y, v.z); if (s > 13 && this.counter === 'car' && S !== 'recover' && Math.random() < 0.7) { this._read('car'); const l = d || 1; c.body.setLinvel({ x: dx / l * 55, y: dy / l * 55 + 4, z: dz / l * 55 }, true); c.by = 'rival'; this.thrown = { c, t: 0 }; this.body.once('punch_r', 0.05, 1.4); app.audio?.punch(P.x, P.y + 1, P.z, 1.4); break; } if (s > 13) { this.hurt(cl(s * 0.45, 7, 20), v.x / s, 0.15, v.z / s, 38, 'car'); app.traffic.damage?.(c, P.x, P.y + 1, P.z, 40, 'hero'); break; } }
    }
    if (sp > 90 && (this._puff = (this._puff || 0) + dt) > 0.03) { this._puff = 0; app.particles.spawn(1, P.x, P.y + 0.9, P.z, { size: 0.6, grow: 2.2, life: 0.9, color: [0.75, 0.85, 1], alpha: 0.22, drag: 1.5, gravity: 0 }); }
  }

  // what goes on besides the moves: the car they threw, the building on its way down, the argument
  _war(dt, d) {
    const app = this.app, p = app.player, H = p.pos; if (this.thrown) { const T = this.thrown, c = T.c; T.t += dt; if (T.t > 3 || c.dead || !c.body) this.thrown = null; else if (Math.hypot(c.x - H.x, c.y + 0.7 - H.y - 1, c.z - H.z) < 2.9) { const v = c.body.linvel(), s = Math.hypot(v.x, v.y, v.z) || 1; this.thrown = null; if (s > 14) { const got = this.strike(12, v.x / s, 0.25, v.z / s, 36, 'car'), P = this.pos, l = Math.hypot(P.x - c.x, P.y + 1 - c.y, P.z - c.z) || 1; if (got === 'perfect') { c.body.setLinvel({ x: (P.x - c.x) / l * 52, y: (P.y + 1 - c.y) / l * 52 + 2, z: (P.z - c.z) / l * 52 }, true); c.by = 'hero'; return; } if (got === 'blocked') c.body.setLinvel({ x: -v.x * 0.2, y: 3, z: -v.z * 0.2 }, true); app.traffic.damage?.(c, H.x, H.y + 1, H.z, 60, 'rival'); } } }
    const F = this.falling; if (F) { F.t += dt; const x = H.x - F.b.x, z = H.z - F.b.z, al = x * F.nx + z * F.nz, ac = Math.abs(x * F.nz - z * F.nx), half = Math.abs(F.nx) * F.b.w / 2 + Math.abs(F.nz) * F.b.d / 2; if (!F.hit && F.t > 1.5 && F.t < 5.5 && al > -half - 3 && al < half + F.b.height * 0.75 && ac < Math.max(F.b.w, F.b.d) / 2 + 3 && H.y < F.b.height * (1 - Math.max(0, al - half) / (F.b.height * 0.8)) * cl(1.35 - F.t * 0.16)) { F.hit = true; this.buried = (this.buried || 0) + 1; this.strike(19, F.nx, -0.5, F.nz, 40); app.particles.dustBurst(H.x, H.y + 1, H.z, 0, 1, 0, 1.4, [0.55, 0.52, 0.47], 14); } if (F.t > 7) this.falling = null; }
    if ((this.argT -= dt) <= 0 && this.partT > 5 && this.outT <= 0 && this.stage < 3) { const L = this.stage === 2 && this.sea(this.pos.x, this.pos.z) ? ARGUESEA : ARGUE[this.stage], i = (this.arg = (this.arg || 0) + 1) % L.length; this.argT = 19 + Math.random() * 6; const [a, b] = L[i]; this.speak(a); app.saga._later(2.8, () => { if (this.fighting) app.hud.say(b, 'public', 3); }); } void d;
  }
  _letCar() { const c = this.toss; if (c && this.got && c.mode === 4) this.app.traffic.drop(c, 0, 0, 0, 0); this.toss = null; this.got = false; return null; }
  // the next crossing on the way out: away from him, never straight back
  // ---- the chase goes where they say: high over the roofs first, then out over the bay, and it stays there
  sea(x, z) { if (x > PIER.x1 - 90 && x < PIER.x0 + 40 && Math.abs(z - PIER.z) < 130) return false;          /* the pier is full of people */ return this.app.land?.meshAt ? this.app.land.meshAt(x, z) < -2.2 && x < this.app.city.shoreX + 200 : false; }
  // the height of the roofs round a place
  roofs(x, z) { let h = x > PIER.x1 - 90 && x < PIER.x0 + 40 && Math.abs(z - PIER.z) < 130 ? 85 : 34; for (const b of this.app.buildings.list) if (!b.down && Math.abs(b.x - x) < b.w / 2 + 46 && Math.abs(b.z - z) < b.d / 2 + 46) h = Math.max(h, b.base + b.height + 14); return Math.max(h, (this.sea(x, z) ? 0 : this.app.land?.meshAt?.(x, z) || 0) + 30); }
  // the middle of the water nearest to here
  _bay() { const P = this.pos, C = this.app.city; let x = Math.min(P.x, C.shoreX + 60); for (let i = 0; i < 40 && !(this.sea(x, P.z) && this.sea(x - 150, P.z) && this.sea(x - 300, P.z)); i++) x -= 60; return this.bay = { x: x - 520, z: P.z }; }
  _way(H) {
    const P = this.pos, R = Math.random, over = this.sea(P.x, P.z) && this.sea(P.x + 60, P.z), top = this.roofs(P.x, P.z); this.wpT = 6; const B = this.bay || this._bay();
    if (!over && P.y < top + 10) { const a = Math.atan2(B.x - P.x, B.z - P.z); this.wp = { x: P.x + Math.sin(a) * 6, y: top + 60, z: P.z + Math.cos(a) * 6, up: 1 }; return; }          /* straight up, clear of the roofs */
    if (!over) { const dx = B.x - P.x, dz = B.z - P.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, 260), x = P.x + dx / l * s, z = P.z + dz / l * s; this.wp = { x, y: Math.max(top, this.roofs(x, z)) + 40 + R() * 30, z }; return; }
    // out here there is room: low over the water, up through the clouds, round the cliffs, towards space
    const n = this.wpN = (this.wpN || 0) + 1, kind = ['low', 'up', 'round', 'high', 'low', 'round'][n % 6]; let best = null, bs = -1e9;
    for (let i = 0; i < 14; i++) { const a = R() * 6.283, r = 160 + R() * 330, x = B.x + Math.sin(a) * r, z = B.z + Math.cos(a) * r; if (!this.sea(x, z) || !this.sea((x + P.x) / 2, (z + P.z) / 2)) continue; const s = Math.hypot(x - H.x, z - H.z) * 0.5 - Math.abs(Math.hypot(x - P.x, z - P.z) - 260) * 0.6 + R() * 80; if (s > bs) { bs = s; best = [x, z]; } }
    best = best || [B.x, B.z]; this.wp = { x: best[0], y: { low: 5 + R() * 9, up: 420 + R() * 260, round: 60 + R() * 110, high: 900 + R() * 500 }[kind], z: best[1] };
  }
  // where they come down when they are beaten over the water: dry open ground, and never the pier
  _shore() { const P = this.pos, L = this.app.land, So = this.app.solids; let z = P.z; if (Math.abs(z - PIER.z) < 170 && P.x < PIER.x0 + 120) z = PIER.z + (z < PIER.z ? -190 : 190);
    for (let k = 0; k < 9; k++) { const Z = z + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 55 * (z < PIER.z ? -1 : 1), Q = Math.abs(Z - PIER.z) < 170; if (Q) continue; for (let x = P.x, i = 0; i < 90; i++, x += 12) { const g = So.groundAt(x, Z); if (L.meshAt(x, Z) > 0.1 && g > 0 && Math.abs(So.groundAt(x + 5, Z) - g) < 0.8) { if (!So.boxAt(x + 5, g + 1, Z)) return { x: x + 5, z: Z }; break; } } }
    return { x: this.app.city.shoreX + 30, z: P.z }; }
  // what is under their feet here: the ground, or a deck
  _floor() { const P = this.pos; return this.app.crowd.foot(P.x, P.z, P.y); }
  // is he coming after them, or still down between the houses?
  _follows(H) { return this.sea(H.x, H.z) || H.y > this.roofs(H.x, H.z) - 10; }
  // a building with him on the side it will fall to
  _tower() {
    const app = this.app, H = app.player.pos; let best = null, bs = 1e9; for (const b of app.buildings.list) { if (b.down || b.immune || b.height < 28 || b.height > 75) continue; const x = H.x - b.x, z = H.z - b.z, d = Math.hypot(x, z); if (d > 105 || d < 14) continue; const s = Math.abs(d - 34) + Math.random() * 14 + (d > b.height + 20 ? 40 : 0); if (s < bs) { bs = s; best = b; } } if (!best) return false;
    const b = best, x = H.x - b.x, z = H.z - b.z, side = Math.abs(x) / b.w > Math.abs(z) / b.d, nx = side ? Math.sign(x) : 0, nz = side ? 0 : Math.sign(z); this.target = b; this.burnT = 0; this.cut = { x: b.x + nx * b.w / 2, y: b.base + 5, z: b.z + nz * b.d / 2, nx, nz }; return true;
  }
  _next(any) {
    const app = this.app, S = app.player.pos, g = app.player.altitude, r = Math.random(), clear = app.solids.clear(this.pos.x, this.pos.y + 1.6, this.pos.z, S.x, S.y + 1, S.z), last = this.lastMove; this.cue = false; this.twice = false;
    if (this.stage === 1) return this.go('flee');
    if (this.stage === 0 && g > 32 && last !== 'haul') { this.lastMove = 'haul'; this.haul = true; return this.go('charge'); }          /* back down into the street with him */
    const crowd = app.crowd.around(S.x, S.z, 24).filter(a => !a.dead && Math.abs(a.y - S.y) < 12).length;          /* people near him: they hold back, or take it somewhere else */
    if (crowd >= 5 && last !== 'haul' && app.time > (this.moveAt || 0)) { this.moveAt = app.time + 25; const o = this._open(); if (o) { this.away = o; this.lastMove = 'haul'; this.haul = true; this.speak(pick(SAY.away)); return this.go('charge'); } }
    if (this.stage === 2 && this.drops < 1 && this.hp < 16 && !this.falling && app.time > (this.dropAt || 0) && g < 90 && this._tower()) {          /* one building, and only when they have nothing else left */ this.dropAt = app.time + 15; this.say('drop'); return this.go('drop'); }
    if (this.stage === 0 && g < 40 && r < 0.34 && last !== 'toss' && crowd <= 2) { let c = null, bd = 34; for (const q of app.traffic.near) { if (q.big || q.dead || q.burnt >= 1 || q.unit || q.mode > 2) continue; const e = Math.hypot(q.x - this.pos.x, q.z - this.pos.z); if (e < bd) { bd = e; c = q; } } if (c) { this.toss = c; this.got = false; this.lastMove = 'toss'; this.reps = 0; return this.go('toss'); } }
    let m = any && g < 4 && r < 0.6 && !crowd ? 'dive' : r < 0.78 || !clear || (crowd > 2 && g < 15) ? 'charge' : 'beam'; if (m === last && this.reps >= 1) m = m === 'charge' ? (clear ? 'beam' : 'circle') : 'charge'; if (m === 'circle') { this.go('circle'); this.wait = 0.9; this.side = -this.side || 1; this.reps = 0; return; } this.reps = m === last ? this.reps + 1 : 0; this.lastMove = m; this.go(m);
  }
  // how near he passes during this step
  _sweep(H, dt) { const v = this.vel, l = v.length() * dt, e = A.set(H.x - this.pos.x, H.y - this.pos.y, H.z - this.pos.z); if (l < 0.01) return e.length(); const t = cl(e.dot(B.copy(v).normalize()), 0, l); return C.copy(e).addScaledVector(B, -t).length(); }

  _beam(dt, d) {
    const app = this.app, o = this.mid, a = this.aim, p = app.player, w = app.solids.raycast(o.x, o.y, o.z, a.x, a.y, a.z, 500, this._r, this.inside), far = w ? w.t : 500; A.set(p.pos.x - o.x, p.pos.y + 1.05 - o.y, p.pos.z - o.z); const t = A.dot(a), miss = A.addScaledVector(a, -t).length(), hit = t > 0 && t < far && miss < 0.85; this.beam = true; this.end.copy(o).addScaledVector(a, hit ? t : far);
    // both burning at each other: the beams meet in the air and push
    const pw = app.powers, both = pw.firing && t > 6 && t < far && miss < 5 && this.burn > 0; if (both) { if (!this.clash) { this.clash = { m: 0.5 }; app.audio?.play('energy_hit', o.x, o.y, o.z, { gain: 1, ref: 30 }); } this.t -= dt * 0.6; const c = this.clash; c.m -= dt * (0.3 - this.phase * 0.05) * (0.7 + 0.6 * Math.sin(app.time * 9) ** 2); this.end.copy(o).lerp(pw.eyeMid, c.m); pw.hit.copy(this.end); app.particles.sparks(this.end.x, this.end.y, this.end.z, Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5, 5, Math.random() < 0.5 ? [1, 0.5, 0.2] : [0.4, 0.7, 1]); app.cam.addShake(0.05); if (c.m < 0.08) { this.clash = null; this.hurt(18, -a.x, 0.2, -a.z, 80, 'clash'); app.fx.ring(this.pos.x, this.pos.y, this.pos.z, 26); app.audio?.boom?.(this.pos.x, this.pos.y, this.pos.z); } return; }
    if (this.clash) { this.clash = null; }
    this._a = (this._a || 0) + dt; if (this._a < 0.05) return; const q = this._a; this._a = 0; const e = this.end;
    if (hit) { const gk = app.guard.soak(20 * q); this.strain = Math.max(1, this.strain - 17 * q * gk); this.sinceHit = 0; app.hero.flinch?.(0.2); app.cam.addShake(0.1 * gk); p.vel.addScaledVector(a, 1.8 * gk); app.particles.sparks(e.x, e.y, e.z, -a.x, 0.4, -a.z, 5, [0.45, 0.75, 1]); if (this.strain <= 1) this.strike(5, a.x, 0.2, a.z, 50); return; }
    if (w) { app.particles.sparks(e.x, e.y, e.z, w.nx, w.ny, w.nz, 4, [0.45, 0.75, 1]); if (w.box?.ref?.type === 'building') { const b = w.box.ref; if (this.scars.has(b) || this.scars.size < 2) { if (!this.scars.has(b)) { this.scars.add(b); app.rep.report({ type: EV.PROPERTY, x: e.x, y: e.y, z: e.z, method: 'rival', detail: { what: 'building' } }); } app.buildings.damageAt(w.box, e.x, e.y, e.z, w.nx, w.nz, 0.8, 0.7, 1.4); } else this.t += q * 3;          /* two buildings scarred in one fight is already too many: the beam goes out early */ } else if (e.y < 1) app.decals.add(1, e.x, e.z, 0.8, 0.9); app.crowd.alarm(e.x, e.z, 26, 2); }
    void d;
  }

  _move(dt) {
    const app = this.app, S = app.solids, v = this.vel, l = v.length(); if (l < 0.01) return; const P = this.pos, n = Math.max(1, Math.min(8, Math.ceil(l * dt / 0.6))), h = dt / n, c = this._c || (this._c = { x: 0, y: 0, z: 0 });
    for (let i = 0; i < n; i++) {
      P.addScaledVector(v, h); c.x = P.x; c.y = P.y + 1; c.z = P.z; const IN = b => c.x > b.minX - 0.5 && c.x < b.maxX + 0.5 && c.y > b.minY - 0.5 && c.y < b.maxY + 0.5 && c.z > b.minZ - 0.5 && c.z < b.maxZ + 0.5;
      if (this.inside && !IN(this.inside)) { this._wall(this.inside, c, l); this.inside = null; }
      /* through a wall only when he knocked them through it; under their own power they go round, and now and then they are too fast to */
      const hit = S.resolveSphere(c, 0.45, this.inside); if (hit?.box?.ref?.type === 'building' && Math.abs(hit.ny) < 0.5 && l > 34 && v.x * hit.nx + v.z * hit.nz < -20 && (this.state === 'tumble' || this.fighting && this.acc < 1 && l > 120 && Math.random() < 0.2 && ++this.acc)) { this.inside = hit.box; this._wall(hit.box, c, l, hit); v.multiplyScalar(0.8); if (this.state === 'tumble') this.hurt(2.5, 0, 0, 0, 0, 'wall'); continue; }
      if (hit) { const vn = v.x * hit.nx + v.y * hit.ny + v.z * hit.nz; if (vn < 0) { v.x -= hit.nx * vn * 1.1; v.y -= hit.ny * vn * 1.1; v.z -= hit.nz * vn * 1.1; if (vn < -24 && this.state === 'tumble') { app.destruction.groundHit(c.x, c.y - 1, c.z, 0.9); app.fx.ring(c.x, c.y - 1, c.z, 9); } } }
      P.set(c.x, Math.max(c.y - 1, S.groundAt(c.x, c.z)), c.z);
    }
  }
  _wall(box, c, l, hit) {
    const app = this.app, v = this.vel, s = Math.hypot(v.x, v.z) || 1, nx = hit ? hit.nx : v.x / s, nz = hit ? hit.nz : v.z / s, thrown = this.state === 'tumble'; app.destruction.wallHit(box, c.x, c.y, c.z, nx, 0, nz, { by: 'rival', light: true, outward: !hit, radius: 2.4, depth: 1.6, shatter: 9, vel: { x: v.x * 0.4, y: 2, z: v.z * 0.4 } }); void l;
    if (!hit || app.time - (this._kw || -99) < 2.5) return; this._kw = app.time;          /* he knocked them through it: that one is shared, and small. Their own mistake is theirs */
    app.rep.report(thrown ? { type: EV.PROPERTY, x: c.x, y: c.y, z: c.z, method: 'knock', detail: { what: 'building', foe: this.name } } : { type: EV.PROPERTY, x: c.x, y: c.y, z: c.z, method: 'rival', detail: { what: 'building' } });
  }
  _beaten() { const P = this.pos, g = this._floor(); P.y = g; this.downed = false; this.asked = false; this.spin = this.roll = this.pitch = 0; this.vel.set(0, 0, 0); this.app.destruction.groundHit(P.x, g, P.z, 1.6); this.app.fx.ring(P.x, g, P.z, 16); this.app.cam.addShake(0.9); this.go('beaten'); this.cook = 0; this.report('beaten'); }
  // he turned his back on them: that is an answer too
  _away() { const s = this.app.saga; s.close(); this.speak('You just walk away? ...I will remember that you did.'); const ev = this.report('spared'); s._ending({ kind: 'spared' }, ev); this.fly = 0; this.go('gone'); }

  interpolate(a) { if (this.on) this.view.lerpVectors(this.prev, this.pos, a); }
  frame(dt) {
    this._marks(dt); const show = this.fighting || this.state === 'gloat', k = show ? 1 : 0; if (this._show !== k) { this._show = k; this.el.classList.toggle('on', !!k); } if (show) { this.bars[0].style.width = this.strain + '%'; this.bars[1].style.width = this.hp + '%'; const G = this.app.guard; this.grd.style.width = G.power + '%'; const c = G.broken ? 'out' : G.on ? 'up' : ''; if (this._gc !== c) { this._gc = c; this.grd.parentNode.className = c; } }
    if (show) { const tt = this.name + ' · public trust ' + Math.round(this.trust) + '%'; if (this._tt !== tt) { this._tt = tt; this.title.textContent = tt; } }
    if (!this.on) return; this.body.setLod(this.app.gfx.camera); this.body.update(dt); this.body.eyes(this.eyeL, this.eyeR); this.mid.copy(this.eyeL).add(this.eyeR).multiplyScalar(0.5); this.fx.setEyes(this.eyeL, this.eyeR, this.glow > 0.2 ? this.glow : 0); this.fx.setBeam(this.beam && this.facing ? this.end : null, 1); if (this.shield > 0 && Math.random() < 0.5) this.app.particles.sparks(this.view.x, this.view.y + 1.1, this.view.z, Math.random() - 0.5, 0.3, Math.random() - 0.5, 2, [0.5, 0.8, 1]);
  }
}
