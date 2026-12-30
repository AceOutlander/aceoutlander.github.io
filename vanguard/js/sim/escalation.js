// The authorities. Witnessed violence builds threat; threat sets the response level (rep.heat):
//   1 police arrive   2 police open fire   3 soldiers   4 armour and helicopters   5 jets   6 the rival
// While the city still loves him the police cover for him: they clear the witnesses and call it a gas main.
// Once Love has collapsed the ladder runs all the way up. Units here are the men on foot; vehicles join in
// world/vehicles when present.
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { placeName } from '../world/names.js';
import { RADIO } from './sagatext.js';

const LEVELS = [0, 8, 30, 70, 120, 190, 280];
const COVER = [
  'Dispatch, it is him. Stand down. Log it as a gas main.',
  'Move along, folks. Phones away. There is nothing to film here.',
  'Command says no report on this one. He was never here.',
  'Unit 12, clear the block and take statements. Our statements.',
  'Be advised: the Mayor\'s office wants the footage. All of it.',
];
const HOSTILE = [
  'All units: suspect is Vanguard. Repeat, suspect is Vanguard.',
  'Shots fired! Rounds have no effect. Requesting anything you have got.',
  'Officers down. He is killing us. Where is the Army?',
  'Do not engage alone. Hold the perimeter and pray.',
];
const ARMY = [
  'Guard units crossing the river. Rules of engagement: weapons free.',
  'Command to all callsigns: target is airborne-capable. Track him.',
  'Evacuate the district. This is not a drill.',
];

export class Escalation {
  constructor(app) {
    this.app = app; this.threat = 0; this.level = 0; this.quiet = 99; this.units = []; this.spawnT = 0; this.radioT = 0; this.cover = false;
    const P = app.people;
    this.chars = { police: P.withTag('police'), military: P.withTag('soldier').concat(P.withTag('military')) };
    if (!this.chars.military.length) P.chars.forEach((c, i) => { if (c.id.startsWith('soldier')) this.chars.military.push(i); });
    app.rep.on(ev => this.onEvent(ev));
  }

  onEvent(ev) {
    if (!ev || ev.theirs || (!ev.witnesses && ev.type !== EV.LEAK)) return;          /* what the other one broke is not held against him */
    let add = 0;
    switch (ev.type) {
      case EV.CIVILIAN_HURT: add = ev.minor ? 1.5 + (ev.hurt || 0) : 10 * (ev.killed || 0) + 4 * (ev.hurt || 0); break;          /* one accident brings nobody; the third in a row does */
      case EV.ATTACK_POLICE: add = 20; break;
      case EV.ATTACK_MILITARY: add = 14; break;
      case EV.PROPERTY: add = 1.5; break;
      case EV.BUILDING_DOWN: if (ev.method === 'rival' || ev.method === 'conductor') break; add = 28 + Math.min(110, (ev.killed || 0) * 1.2); break;
      case EV.INTIMIDATE: add = 2; break;
      case EV.CRIME_STOPPED: add = ev.lethal ? 3 : 0; break;
      case EV.LEAK: add = ev.killed ? 8 : 2; break;
    }
    if (ev.duel) add *= 0.25; if (add) { this.threat = Math.min(340, this.threat + add); this.quiet = 0; this.last = { x: ev.pos?.x ?? ev.x, z: ev.pos?.z ?? ev.z }; if (add >= 3 || !this.why) this.why = (ev.why || String(ev.type).replace(/_/g, ' ')) + (ev.place ? ' on ' + ev.place : ''); }
  }
  // who is after him, in words
  get who() { return this.cover ? 'Police are covering for you' : ['Nobody is', 'Police are looking for you', 'Police are searching for you', 'The army is searching for you', 'The army is hunting you', 'The air force is hunting you', 'Everything they have is hunting you'][this.level]; }
  // out of sight: at home, or a long way from where it happened and from anybody they sent
  get hidden() { const a = this.app, p = a.player.pos, h = a.home?.pos, L = this.last; if (h && Math.hypot(p.x - h.x, p.z - h.z) < 30 && Math.abs(p.y - h.y) < 12) return 'home'; if (L && Math.hypot(p.x - L.x, p.z - L.z) > 500 && !this.units.some(u => Math.hypot(u.ag.x - p.x, u.ag.z - p.z) < 150)) return 'far'; return ''; }
  get rate() { return (this.level >= 3 ? 0.8 : 1.6) * (this.hidden ? 3.5 : 1) * (1 + 0.5 * (this.app.staff?.k('lawyer') || 0)); }
  // seconds until nobody is looking any more, if nothing else happens
  get eta() { if (!this.level) return 0; const wait = Math.max(0, (this.hidden ? 8 : 25) - this.quiet); return Math.ceil(wait + Math.max(0, this.threat - LEVELS[1] * 0.6) / this.rate); }
  get falling() { return this.level > 0 && this.quiet > (this.hidden ? 8 : 25); }
  // the small sign on the main screen: level, reason, and whether it is going down. It looks different when they are on his side
  _sign() {
    const el = this.el || (this.el = (() => { const d = document.createElement('div'); d.className = 'hud-wanted'; this.app.hud.root.append(d); return d; })());
    const on = this.level > 0 && this.app.playing && !this.app.titleMode, key = on ? [this.level, this.cover, this.falling, this.hidden, Math.round(this.eta / 5), this.why].join('|') : ''; if (key === this._key) return; this._key = key; el.classList.toggle('on', on); if (!on) return;
    el.classList.toggle('cover', this.cover); const eta = this.eta, t = eta > 90 ? 'about ' + Math.round(eta / 60) + ' min' : 'about ' + Math.max(5, Math.round(eta / 5) * 5) + ' s';
    el.innerHTML = `<b>${this.cover ? 'COVERED' : 'WANTED'}<i>${'●'.repeat(this.level)}${'○'.repeat(Math.max(0, 6 - this.level))}</i></b><span>${this.who}${this.why ? ': ' + this.why : ''}.</span><em>${this.falling ? '▼ Clearing, ' + t + (this.hidden === 'home' ? ' (hidden at home)' : this.hidden ? ' (they have lost you)' : '') : this.cover ? 'They will tidy up and leave. Clear in ' + t : '■ Still looking. Stay out of sight: clear in ' + t}</em>`;
  }
  _unused() {
  }

  // everybody goes home
  standDown() { this.why = ''; this.threat = 0; this.level = 0; this.quiet = 99; this.cover = false; this.app.rep.heat = 0; this.app.crimes.extraArmed.length = 0; for (const u of this.units) if (u.mode !== 'leave' && u.ag.state === S.SCRIPT) { u.mode = 'leave'; u.ag.state = S.WALK; this.app.crowd._gait(u.ag); u.ag.despawnAt = this.app.time + 20; } }

  step(dt) {
    const app = this.app, rep = app.rep, crowd = app.crowd, P = app.people, rng = crowd.rng, hero = app.player, hp = hero.pos;
    this.quiet += dt;
    if (this.quiet > (this.hidden ? 8 : 25)) this.threat = Math.max(0, this.threat - dt * this.rate);          /* out of sight at home, or far away: they lose him sooner */
    if (!this.level && this.threat <= 0) this.why = ''; this._sign();
    // level from threat; the police will not move against a man the city adores
    let want = 0; for (let i = 1; i < LEVELS.length; i++) if (this.threat >= LEVELS[i]) want = i;
    if (rep.fear > 72 && rep.love < 35 && want < 2 && !(rep.streak > 1 && rep.calmT > 45)) { this.threat = Math.max(this.threat, LEVELS[2]); want = 2; }        // by now they open fire on sight
    const G = app.saga, rules = !!G?.rules; if (rules && want < 3) { if (want && this.level === 0 && (this.downT = (this.downT || 0) - dt) <= 0) { this.downT = 45; app.hud?.toast('Police radio', pick(rng, RADIO.down), 'radio'); } want = 0; if (this.level > 0 && this.level < 3) { this.level = 0; this.cover = false; app.hud?.toast('Police radio', pick(rng, RADIO.down), 'radio'); } } if (want === 6 && G && !G.canSend) want = 5; if (app.rival?.fighting) want = Math.min(want, Math.max(1, Math.min(2, this.level))); const hold = this.hold = !!G?.hesitate;          /* they have seen what happens: the police stay away, soldiers wait for him to start it */
    const loved = rep.love > 55;
    if (loved && want > 1) want = 1;
    this.cover = loved && want >= 1;
    if (want > this.level) {
      this.level = want; app.rep.history.unshift({ at: app.daytime?.clock?.() || '', t: app.time, love: 0, fear: 0, n: 1, why: this.cover ? 'police arrive and cover for you' : ['', 'police are called', 'police open fire', 'the army is sent', 'armour and helicopters', 'fighter jets', 'they send ' + (app.rival?.name || 'HALCYON').replace(/(.)(.*)/, (_, a, b) => a + b.toLowerCase())][want], who: 'threat ' + Math.round(this.threat) });
      app.log.add({ type: EV.ESCALATION, x: hp.x, y: hp.y, z: hp.z, witnesses: 0, detail: { level: want, foe: app.rival?.name, cover: this.cover, place: placeName(hp.x, hp.z) } });
      app.hud?.toast(want >= 3 && hold ? 'Army radio' : 'Police radio', pick(rng, this.cover ? COVER : want >= 3 ? (hold ? RADIO.hold : ARMY) : HOSTILE), 'radio');
      this.radioT = 14;
    } else if (want < this.level && this.threat < LEVELS[this.level] * 0.6) this.level = want;
    rep.heat = this.level;
    this.radioT -= dt;
    if (this.level > 0 && this.radioT <= 0 && this.units.length) { this.radioT = 16 + rng() * 14; app.hud?.toast('Police radio', pick(rng, this.cover ? COVER : this.level >= 3 ? (hold ? RADIO.hold : ARMY) : HOSTILE), 'radio'); }

    // what is sent on wheels and wings
    const F = app.forces; if (F) { const L = this.level, W = F.want, news = L >= 2 || (app.airliners?.ev && app.airliners.ev.blown && app.airliners.ev.state !== 'over') || (this.newsT = (this.newsT || 0) - dt) > 0; W.police = L === 0 ? 0 : this.cover ? 2 : [0, 2, 4, 3, 2, 2, 0][L]; W.heli = !this.cover && (L === 2 || L === 3) ? 1 : 0; W.news = news ? 1 : 0; W.apc = this.cover ? 0 : [0, 0, 0, 2, 2, 2, 1][L]; W.tank = this.cover ? 0 : [0, 0, 0, 0, 2, 2, 0][L]; W.gunship = this.cover ? 0 : [0, 0, 0, 0, 2, 2, 0][L]; W.jet = this.cover ? 0 : [0, 0, 0, 0, 0, 2, 0][L]; F.hostile = !this.cover && L >= 2 && !hold; }
    // how many men on foot at this level
    const wantPolice = this.level === 0 ? 0 : this.cover ? 2 : this.level === 1 ? 3 : this.level === 2 ? 6 : 4;
    const wantArmy = this.level >= 4 ? 10 : this.level === 3 ? 6 : 0;
    let nP = 0, nA = 0; for (const u of this.units) if (u.mode !== 'leave' && u.ag.state !== S.DOWN) { if (u.kind === 'police') nP++; else nA++; }
    this.spawnT -= dt;
    if (this.spawnT <= 0 && hp.y < 60) {
      this.spawnT = 1.1 + rng();
      if (nP < wantPolice) this._spawn('police'); else if (nA < wantArmy) this._spawn('military');
    }
    const hostile = !this.cover && this.level >= 2 && !hold;
    const armed = app.crimes.extraArmed; armed.length = 0;
    for (let k = this.units.length - 1; k >= 0; k--) {
      const u = this.units[k], ag = u.ag; u.t += dt;
      if (ag.state === S.DOWN) { if (!u.down) { u.down = true; u.t = 0; } if (u.t > 60 && Math.hypot(hp.x - ag.x, hp.z - ag.z) > 80) { crowd.remove(ag); this.units.splice(k, 1); } continue; }
      if (ag.state === S.HELD) continue; if (u.mode === 'ours') { if (ag.state === S.SCRIPT) app.paths.mate(u, dt); else ag.state = S.SCRIPT; continue; } if (u.kneelT) { if (u.kneelT > app.time) continue; u.kneelT = 0; P.play(ag.id, u.aim, 0.4); }          /* his own now, or on their knees */
      if (ag.state !== S.SCRIPT) {
        if (app.paths.turn(u)) continue;
        // the stare got to him. Police break when the city is already afraid; soldiers hold.
        if (u.kind === 'police' && (rep.fear > 60 || ag.brave < 0.3) && u.mode !== 'leave') { u.mode = 'leave'; ag.despawnAt = app.time + 15; continue; }
        if (u.mode === 'leave') { if (!crowd.byPerson.has(ag.id)) this.units.splice(k, 1); continue; }
        ag.state = S.SCRIPT; u.mode = 'aim'; P.play(ag.id, u.aim, 0.2);
      }
      const dx = hp.x - ag.x, dz = hp.z - ag.z, d = Math.hypot(dx, dz), low = hp.y - ag.y < 40;
      const wantLeave = this.level === 0 || (u.kind === 'police' ? nP > wantPolice + 2 : wantArmy === 0);
      if (wantLeave && u.mode !== 'leave') { u.mode = 'leave'; ag.state = S.WALK; ag.fx = hp.x; ag.fz = hp.z; crowd._flee(ag, 1, 0); ag.despawnAt = app.time + 20; continue; }
      if (hostile || u.kind === 'military') armed.push(ag);
      if (u.mode === 'approach') {
        const yaw = Math.atan2(dx, dz); ag.yaw = turnTo(ag.yaw, yaw, dt * 6);
        const sp = u.speed * dt, nx = ag.x + Math.sin(ag.yaw) * sp, nz = ag.z + Math.cos(ag.yaw) * sp;
        if (d <= u.stand || !low || app.solids.boxAt(nx, ag.y + 1, nz) || u.t > 14) { u.mode = this.cover ? 'talk' : 'aim'; u.t = 0; P.play(ag.id, this.cover ? 'talk_a' : u.aim, 0.25, { time: 'random' }); }
        else { ag.x = nx; ag.z = nz; ag.y = app.solids.groundAt(nx, nz); }
      } else if (u.mode === 'talk') {
        // covering for him: send the cameras away
        if (!this.cover) { u.mode = 'aim'; P.play(ag.id, u.aim, 0.25); continue; }
        if (u.t > 2.5) {
          u.t = 0;
          for (const o of crowd.around(ag.x, ag.z, 12)) if (o.state === S.WATCH && o.filming) { o.filming = false; o.fx = ag.x; o.fz = ag.z; crowd._flee(o, 0, 0.5 + rng()); break; }
          P.play(ag.id, pick(rng, ['talk_a', 'talk_b', 'point', 'refuse']), 0.3);
        }
      } else if (u.mode === 'aim') {
        ag.yaw = turnTo(ag.yaw, Math.atan2(dx, dz), dt * 5);
        if (this.cover) { u.mode = 'talk'; continue; }
        if (!!u.hold !== hold) { u.hold = hold; P.play(ag.id, hold && ag.brave < 0.75 ? (P.hasClip(ag.id, 'idle_nervous') ? 'idle_nervous' : 'idle_a') : u.aim, 0.45); }          /* the rifle comes down */
        if (d > u.stand + 14 && low && u.t > 1.5) { u.mode = 'approach'; u.t = 0; P.play(ag.id, 'run', 0.2); continue; }
        u.shotT -= dt;
        if (hostile && u.shotT <= 0 && d < 90 && app.solids.clear(ag.x, ag.y + 1.5, ag.z, hp.x, hp.y + 1.2, hp.z)) {
          u.shotT = u.kind === 'military' ? 0.1 + rng() * 0.35 : 0.3 + rng() * 0.8;
          app.crimes._shot(ag, hero, u.kind === 'military' ? 'rifle' : 'pistol');
        }
      }
    }
  }

  _spawn(kind) {
    const app = this.app, crowd = app.crowd, rng = crowd.rng, hp = app.player.pos, cam = app.env.gfx.camera, S0 = app.solids;
    const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10];
    let best = null;
    for (let i = 0; i < 16; i++) {
      const a = rng() * 6.283, r = 36 + rng() * 30, x = hp.x + Math.sin(a) * r, z = hp.z + Math.cos(a) * r;
      const gy = S0.groundAt(x, z);
      if (S0.boxAt(x, gy + 1, z) || !S0.clear(x, gy + 1.5, z, hp.x, Math.min(hp.y, 40) + 1.2, hp.z)) continue;
      const behind = (x - cam.position.x) * fx + (z - cam.position.z) * fz < 0;
      if (behind || i > 10) { best = { x, z }; break; }
      best = best || { x, z };
    }
    // out of a car door when one of theirs has arrived; while one is still on its way nobody appears out of thin air
    const F = app.forces, dr = F?.door(kind); let yaw0 = 0; if (dr) { best = dr; yaw0 = 1; } else if (F?.units.some(u => u.K.side === kind && !u.K.air && u.doors > 0 && u.t < 40)) return; void yaw0;
    if (!best) return;
    const list = this.chars[kind]; if (!list.length) return;
    const ag = crowd._add(0, best.x, best.z, Math.atan2(hp.x - best.x, hp.z - best.z), S.SCRIPT, { act: 'run', char: list[Math.floor(rng() * list.length)] });
    if (!ag) return;
    ag.kind = kind; ag.brave = 0.3 + rng() * 0.7;
    const P = app.people, aim = kind === 'military' && P.hasClip(ag.id, 'aim_rifle') ? 'aim_rifle' : 'aim_pistol';
    P.play(ag.id, 'run', 0, { time: 'random' });
    this.units.push({ ag, kind, mode: 'approach', t: 0, shotT: 1 + rng() * 2, aim, speed: (P.clip(ag.id, 'run') || { speed: 4 }).speed, stand: kind === 'military' ? 20 + rng() * 14 : 11 + rng() * 9 });
  }
}

function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
function turnTo(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
