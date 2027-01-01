// The authorities. Serious violence builds threat; threat sets the response (rep.heat), one step at a time:
//   1 ordinary police   2 riot police with shields and batons   3 soldiers and armour   4 the strike force, with aircraft
//   5 five bio-enhanced soldiers who can beat him.   HALCYON is not one of them: he comes for reasons of his own (saga.js)
// While the city still loves him the police cover for him: they clear the witnesses and call it a gas main, and everybody
// else takes a long time to be sent. squads.js has the people on foot and how they fight, forces.js the vehicles.
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { placeName } from '../world/names.js';
import { RADIO } from './sagatext.js';

import { Squads, SQUAD } from './squads.js';

const LEVELS = [0, 10, 45, 110, 200, 320], TOP = 420, LABEL = ['', 'POLICE', 'RIOT POLICE', 'MILITARY', 'STRIKE FORCE', 'BIO-SOLDIERS'];
const COVER = [
  'Dispatch, it is him. Stand down. Log it as a gas main.',
  'Move along, folks. Phones away. There is nothing to film here.',
  'Command says no report on this one. He was never here.',
  'Unit 12, clear the block and take statements. Our statements.',
  'Be advised: the Mayor\'s office wants the footage. All of it.',
];
const LINES = [[], ['All units: suspect is Vanguard. Talk to him. Nobody shoots first.', 'He is on foot. Keep people back. Keep your voices down.', 'Unit 12 on scene. He is just looking at us.'],
  ['Public order units on the way. Shields and batons. Form a line.', 'Clear the street behind the line. Gas is authorised.', 'Officers down. Send everybody with a helmet.'],
  ['Guard units crossing the river. Rules of engagement: weapons free.', 'Command to all callsigns: target can fly. Track him.', 'Evacuate the district. This is not a drill.'],
  ['This channel is closed. NIGHTFALL has the street.', 'Black helicopters over the bridge. They do not answer our calls.', 'Command to NIGHTFALL: no witnesses near him. Go.'],
  ['Release them. All of them.', 'Whatever comes out of that aircraft: do not stand near it.', 'Subjects are awake. God help him.']];
const ARMY = LINES[3], HOSTILE = LINES[2];
const NOTE = ['', 'police are called', 'riot police are sent', 'the army is sent', 'the strike force is sent', 'the bio-soldiers are let out'];

export class Escalation {
  constructor(app) {
    this.app = app; this.threat = 0; this.level = 0; this.quiet = 99; this.units = []; this.spawnT = 0; this.radioT = 0; this.cover = false; this.squads = new Squads(app); this.struckT = 99; this.upT = 0; this.warT = 0;
    const P = app.people;
    this.chars = { police: P.withTag('police'), military: P.withTag('soldier').concat(P.withTag('military')) };
    if (!this.chars.military.length) P.chars.forEach((c, i) => { if (c.id.startsWith('soldier')) this.chars.military.push(i); });
    app.rep.on(ev => this.onEvent(ev));
  }

  onEvent(ev) {
    if (!ev || ev.theirs || (!ev.witnesses && ev.type !== EV.LEAK)) return;          /* what the other one broke is not held against him */
    let add = 0, petty = 0;          /* petty things alone never bring more than the ordinary police */
    switch (ev.type) {
      case EV.CIVILIAN_HURT: if (ev.minor) petty = 1.5 + (ev.hurt || 0); else add = 12 * (ev.killed || 0) + 4 * (ev.hurt || 0); break;
      case EV.ATTACK_POLICE: add = ev.killed ? 22 : 13; this.struckT = 0; break;
      case EV.ATTACK_MILITARY: add = ev.killed ? 18 : 11; this.struckT = 0; break;
      case EV.PROPERTY: petty = 1; break;
      case EV.BUILDING_DOWN: if (ev.method === 'rival' || ev.method === 'conductor') break; add = 34 + Math.min(110, (ev.killed || 0) * 1.2); break;
      case EV.INTIMIDATE: petty = 0.5; break;
      case EV.CRIME_STOPPED: if (ev.lethal) petty = 3; else this.good(12); break;
      case EV.RESCUE: this.good(20); break;
      case EV.LEAK: add = ev.killed ? 8 : 0; break;
    }
    if (petty) add = Math.min(petty, Math.max(0, LEVELS[2] * 0.6 - this.threat)); if (this.app.rep.love > 55) add *= 0.6;          /* they would rather not believe it */
    if (ev.duel) add *= 0.25; if (add) { this.threat = Math.min(TOP, this.threat + add); this.quiet = 0; this.last = { x: ev.pos?.x ?? ev.x, z: ev.pos?.z ?? ev.z }; if (add >= 3 || !this.why) this.why = (ev.why || String(ev.type).replace(/_/g, ' ')) + (ev.place ? ' on ' + ev.place : ''); }
  }
  // a good deed in the middle of it all: some of them put their weapons down
  good(n) { if (this.level && this.level < 5) this.threat = Math.max(0, this.threat - n); }
  // who is after him, in words
  get who() { return this.cover ? 'Police are covering for you' : ['Nobody is', 'Police want to talk to you', 'Riot police are after you', 'The army is after you', 'The strike force is hunting you', 'Something they made is hunting you'][this.level]; }
  // out of sight: at home, or a long way from where it happened and from anybody they sent
  get hidden() { const a = this.app, p = a.player.pos, h = a.home?.pos, L = this.last; if (h && Math.hypot(p.x - h.x, p.z - h.z) < 30 && Math.abs(p.y - h.y) < 12) return 'home'; if (L && Math.hypot(p.x - L.x, p.z - L.z) > 500 && !this.units.some(u => Math.hypot(u.ag.x - p.x, u.ag.z - p.z) < 150)) return 'far'; return ''; }
  get rate() { return [1.6, 1.2, 1.1, 1.1, 1.3, 1.6][this.level] * (this.hidden ? 3.5 : 1) * (1 + 0.5 * (this.app.staff?.k('lawyer') || 0)) * (1 + 0.25 * (this.app.staff?.k('hacker') || 0)); }
  // seconds until nobody is looking any more, if nothing else happens
  get eta() { if (!this.level) return 0; const wait = Math.max(0, (this.hidden ? 8 : 25) - this.quiet); return Math.ceil(wait + Math.max(0, this.threat - LEVELS[1] * 0.6) / this.rate); }
  get falling() { return this.level > 0 && this.quiet > (this.hidden ? 8 : 25); }
  // the small sign on the main screen: level, reason, and whether it is going down. It looks different when they are on his side
  _sign() {
    const el = this.el || (this.el = (() => { const d = document.createElement('div'); d.className = 'hud-wanted'; this.app.hud.root.append(d); return d; })());
    const on = this.level > 0 && this.app.playing && !this.app.titleMode, key = on ? [this.level, this.cover, this.falling, this.hidden, Math.round(this.eta / 5), this.why, Math.round(this.squads.strain / 2), this.squads.downT > 0].join('|') : ''; if (key === this._key) return; this._key = key; el.classList.toggle('on', on); if (!on) return;
    el.classList.toggle('cover', this.cover); const eta = this.eta, t = eta > 90 ? 'about ' + Math.round(eta / 60) + ' min' : 'about ' + Math.max(5, Math.round(eta / 5) * 5) + ' s';
    const q = this.squads, low = q.strain < 99 && !this.cover, L = this.level; el.dataset.l = L; el.innerHTML = `<b>${this.cover ? 'COVERED' : LABEL[L]}<i>${[1, 2, 3, 4, 5].map(i => `<s class="${i <= L ? 'on' : ''}"></s>`).join('')}</i></b><span>${this.who}${this.why ? ': ' + this.why : ''}.</span>${low ? `<u class="${q.downT > 0 ? 'down' : ''}"><q style="width:${Math.round(q.strain)}%"></q></u>` : ''}<em>${this.falling ? '▼ Clearing, ' + t + (this.hidden === 'home' ? ' (hidden at home)' : this.hidden ? ' (they have lost you)' : '') : this.cover ? 'They will tidy up and leave. Clear in ' + t : '■ Still looking. Hide, wait, or do some good: clear in ' + t}</em>`;
  }
  // everybody goes home
  standDown() { this.why = ''; this.threat = 0; this.level = 0; this.quiet = 99; this.cover = false; this.struckT = 99; this.upT = 0; this.squads.strain = 100; this.squads.downT = 0; this.app.rep.heat = 0; this.app.crimes.extraArmed.length = 0; for (const u of this.units) if (u.mode !== 'leave' && u.ag.state === S.SCRIPT) { u.mode = 'leave'; u.ag.state = S.WALK; this.app.crowd._gait(u.ag); u.ag.despawnAt = this.app.time + 20; } }

  step(dt) {
    const app = this.app, rep = app.rep, crowd = app.crowd, P = app.people, rng = crowd.rng, hero = app.player, hp = hero.pos;
    this.quiet += dt;
    if (this.quiet > (this.hidden ? 8 : 25)) this.threat = Math.max(0, this.threat - dt * this.rate);          /* out of sight at home, or far away: they lose him sooner */
    if (!this.level && this.threat <= 0) this.why = ''; this._sign();
    // level from threat; the police will not move against a man the city adores
    const loved = rep.love > 55; let want = 0; for (let i = 1; i < LEVELS.length; i++) if (this.threat >= LEVELS[i] * (loved && i > 1 ? 1.5 : 1)) want = i; this.struckT += dt; if (this.threat > 3) this._load();
    const G = app.saga, rules = !!G?.rules; if (rules && want < 3) { if (want && this.level === 0 && (this.downT = (this.downT || 0) - dt) <= 0) { this.downT = 45; app.hud?.toast('Police radio', pick(rng, RADIO.down), 'radio'); } want = 0; if (this.level > 0 && this.level < 3) { this.level = 0; this.cover = false; app.hud?.toast('Police radio', pick(rng, RADIO.down), 'radio'); } } if (app.rival?.fighting) want = Math.min(want, Math.max(1, Math.min(2, this.level))); const hold = this.hold = !!G?.hesitate;          /* they have seen what happens: the police stay away, soldiers wait for him to start it */
    this.cover = loved && want === 1;
    /* one step after another, and never at once: it takes time to send anybody, and longer while he is loved */
    if (want > this.level) { this.upT += dt; if (this.upT < (this.level === 0 ? (loved ? 6 : 1.5) : loved ? 16 : 5)) want = this.level; else { want = this.level + 1; this.upT = 0; } } else this.upT = 0;
    if (this.level === 5 && this.threat > 1) this.warT += dt;
    if (want > this.level) {
      this.level = want; app.rep.history.unshift({ at: app.daytime?.clock?.() || '', t: app.time, love: 0, fear: 0, n: 1, why: this.cover ? 'police arrive and cover for you' : NOTE[want], who: 'threat ' + Math.round(this.threat) });
      app.log.add({ type: EV.ESCALATION, x: hp.x, y: hp.y, z: hp.z, witnesses: 0, detail: { level: want, cover: this.cover, place: placeName(hp.x, hp.z) } });
      app.hud?.toast(want >= 3 ? 'Army radio' : 'Police radio', pick(rng, this.cover ? COVER : want === 3 && hold ? RADIO.hold : LINES[want]), 'radio');
      this.radioT = 14; this.squads.voice(['police', 'police', 'riot', 'soldier', 'strike', 'super'][want], hp.x, hp.y + 2, hp.z);
    } else if (want < this.level && this.threat < LEVELS[this.level] * 0.6) this.level = want;
    rep.heat = this.level;
    this.radioT -= dt;
    if (this.level > 0 && this.radioT <= 0 && this.units.length) { this.radioT = 16 + rng() * 14; app.hud?.toast(this.level >= 3 ? 'Army radio' : 'Police radio', pick(rng, this.cover ? COVER : this.level === 3 && hold ? RADIO.hold : LINES[this.level]), 'radio'); }

    // what is sent on wheels and wings
    const F = app.forces; if (F) { const L = this.level, W = F.want, news = L >= 2 || (app.airliners?.ev && app.airliners.ev.blown && app.airliners.ev.state !== 'over') || (this.newsT = (this.newsT || 0) - dt) > 0; W.police = L === 0 ? 0 : this.cover ? 2 : [0, 2, 3, 1, 0, 0][L]; W.riotvan = this.cover ? 0 : [0, 0, 2, 1, 0, 0][L]; W.heli = !this.cover && L === 2 ? 1 : 0; W.news = news ? 1 : 0; W.apc = [0, 0, 0, 2, 0, 0][L]; W.tank = [0, 0, 0, 1, 1, 2][L]; W.gunship = [0, 0, 0, 1, 0, 0][L]; W.blackcar = [0, 0, 0, 0, 2, 1][L]; W.blackhawk = [0, 0, 0, 0, 2, 1][L]; W.jet = [0, 0, 0, 0, 2, 2][L]; F.hostile = !this.cover && L >= 3 && !hold; }
    // how many on foot at this level
    const L = this.level, W2 = this.wantFoot = this.cover ? { police: 2 } : [{}, { police: 3 }, { riot: 7, riotgun: 2, police: 2 }, { soldier: 8, riotgun: 0 }, { strike: 8 }, { super: app.rep.fear > 80 ? 4 : 3, strike: 3 }][L], n = {}; for (const u of this.units) if (u.mode !== 'leave' && u.ag.state !== S.DOWN) n[u.k] = (n[u.k] || 0) + 1;
    this.spawnT -= dt; if (this.spawnT <= 0 && (hp.y < 60 || L === 5)) { this.spawnT = L >= 4 ? 0.7 : 1 + rng() * 0.7; for (const k in W2) if ((n[k] || 0) < W2[k] && !((this.backT ||= {})[k] > app.time)) { this._spawn(k); break; } }
    const hostile = !this.cover && L >= 2 && !hold, o = this.o || (this.o = {}); o.hold = hold; o.hostile = hostile; o.fire = !this.cover && !hold && (L >= 2 || L === 1 && this.struckT < 14); this.squads.step(dt, this.units, o);
    const armed = app.crimes.extraArmed; armed.length = 0;
    for (let k = this.units.length - 1; k >= 0; k--) {
      const u = this.units[k], ag = u.ag; u.t += dt;
      if (ag.state === S.DOWN) { if (!u.down) { u.down = true; u.t = 0; if (ag.holds?.shield) app.arsenal?.tear(ag, 0, 0); if (u.k === 'super') { (this.backT ||= {}).super = app.time + 14; } } if (u.t > 60 && Math.hypot(hp.x - ag.x, hp.z - ag.z) > 80) { crowd.remove(ag); this.units.splice(k, 1); } continue; }
      if (ag.state === S.HELD) { if (u.k === 'super' && ag.tough > 1 && (u.heldT = (u.heldT || 0) + dt) > 0.9) { u.heldT = 0; app.powers.letGo?.(); this.squads.say('super', 3); app.player.stagger = Math.max(app.player.stagger, 0.6); } continue; } if (u.mode === 'ours') { if (ag.state === S.SCRIPT) app.paths.mate(u, dt); else ag.state = S.SCRIPT; continue; } if (u.kneelT) { if (u.kneelT > app.time) continue; u.kneelT = 0; }          /* his own now, or on their knees */
      if (ag.state !== S.SCRIPT) {
        if (app.paths.turn(u)) continue;
        // the stare got to him. Police break when the city is already afraid; the others hold.
        if (u.k === 'police' && (rep.fear > 60 || ag.brave < 0.3) && u.mode !== 'leave') { u.mode = 'leave'; ag.despawnAt = app.time + 15; continue; }
        if (u.mode === 'leave') { if (!crowd.byPerson.has(ag.id)) this.units.splice(k, 1); continue; }
        if (ag.state === S.COWER && ag.t > 0) { ag.t -= dt; continue; } ag.state = S.SCRIPT; u.mode = 'fight'; ag.stunT = 0;
      }
      const dx = hp.x - ag.x, dz = hp.z - ag.z, d = Math.hypot(dx, dz), wantLeave = L === 0 || !W2[u.k] && u.t > 6 || (n[u.k] || 0) > (W2[u.k] || 0) + 2;
      if (wantLeave && u.mode !== 'leave') { n[u.k]--; u.mode = 'leave'; if (u.air) { ag.y = app.solids.groundAt(ag.x, ag.z); u.air = false; } ag.state = S.WALK; ag.fx = hp.x; ag.fz = hp.z; crowd._flee(ag, 1, 0); ag.despawnAt = app.time + 20; continue; }
      if (d > 230 && u.t > 20) { crowd.remove(ag); this.units.splice(k, 1); continue; }          /* he is far away: they do not run after him for ever */
      if (ag.holds?.G && (u.kind === 'military' || !this.cover)) armed.push(ag); else if (!ag.holds) armed.push(ag);
      if (this.cover) this._cover(u, dt, d); else { if (u.mode === 'talk') u.mode = 'fight'; this.squads.fight(u, dt, o); }
    }
  }
  // covering for him: send the cameras away
  _cover(u, dt, d) {
    const app = this.app, crowd = app.crowd, ag = u.ag, P = app.people, rng = crowd.rng, hp = app.player.pos; if (u.mode !== 'talk') { if (d > u.stand && u.t < 14 && this.squads._go(u, hp.x, hp.z, 4.2, dt, 'jog')) return; u.mode = 'talk'; u.t = 0; P.play(ag.id, 'talk_a', 0.25, { time: 'random' }); }
    if (u.t > 2.5) { u.t = 0; for (const o of crowd.around(ag.x, ag.z, 12)) if (o.state === S.WATCH && o.filming) { o.filming = false; o.fx = ag.x; o.fz = ag.z; crowd._flee(o, 0, 0.5 + rng()); ag.yaw = Math.atan2(o.x - ag.x, o.z - ag.z); break; } P.play(ag.id, pick(rng, ['talk_a', 'talk_b', 'point', 'refuse']), 0.3); }
  }
  // their models are fetched the first time somebody might be sent
  _load() { if (this._asked) return; this._asked = true; const P = this.app.people; P.force?.().then(ok => { if (!ok) return; const f = l => l.map(id => P.byId[id]?.layer).filter(v => v >= 0); this.squad = {}; for (const k in SQUAD) this.squad[k] = f(SQUAD[k].ids); this.chars.police = this.squad.police; this.chars.military = this.squad.soldier; this.chars.riot = this.squad.riot; this.chars.strike = this.squad.strike; this.chars.super = this.squad.super; }); }

  _spawn(k) {
    const app = this.app, crowd = app.crowd, rng = crowd.rng, hp = app.player.pos, cam = app.env.gfx.camera, S0 = app.solids, q = SQUAD[k], kind = q.kind; if (!this.squad && this._asked && k !== 'police') return;
    const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], F = app.forces; let best = null, y = null, drop = 0;
    if (k === 'super') { /* out of the sky */ const a = rng() * 6.283, r = 14 + rng() * 14, x = hp.x + Math.sin(a) * r, z = hp.z + Math.cos(a) * r; if (S0.boxAt(x, S0.groundAt(x, z) + 1, z)) return; best = { x, z }; y = Math.max(hp.y, S0.groundAt(x, z)) + 70; }
    if (k === 'strike') { /* down a line under one of their helicopters */ const h = F?.units.find(u => u.kind === 'blackhawk' && u.mode !== 'leave' && Math.hypot(u.c.x - hp.x, u.c.z - hp.z) < 95 && (u.ropes = u.ropes ?? 6) > 0); if (h) { const g = S0.groundAt(h.c.x, h.c.z); if (!S0.boxAt(h.c.x, g + 1, h.c.z) && g < 3) { h.ropes--; best = { x: h.c.x, z: h.c.z }; y = h.c.y - 1.5; drop = 1; } } }
    // out of a car door when one of theirs has arrived; while one is still on its way nobody appears out of thin air
    if (!best) { const dr = F?.door(q.side); if (dr) best = dr; else if (F?.units.some(u => u.K.side === q.side && !u.K.air && u.doors > 0 && u.t < 40) && this.units.filter(u => u.k === k).length >= { police: 1, riot: 4, soldier: 4, strike: 3 }[k]) return; }          /* the first of them come round the corner on foot */
    for (let i = 0; i < 16 && !best; i++) {
      const a = rng() * 6.283, r = 36 + rng() * 30, x = hp.x + Math.sin(a) * r, z = hp.z + Math.cos(a) * r, gy = S0.groundAt(x, z);
      if (S0.boxAt(x, gy + 1, z) || !S0.clear(x, gy + 1.5, z, hp.x, Math.min(hp.y, 40) + 1.2, hp.z)) continue; if ((x - cam.position.x) * fx + (z - cam.position.z) * fz < 0 || i > 10) best = { x, z };
    }
    if (!best) return; const list = this.squad?.[k]?.length ? this.squad[k] : this.chars[kind]; if (!list.length) return; let c = list[Math.floor(rng() * list.length)]; const fists = k === 'super' && !this.units.some(u => u.k === 'super' && u.fists && u.mode !== 'leave' && u.ag.state !== S.DOWN) || k === 'super' && rng() < 0.4; if (k === 'super') c = list[fists ? 0 : 1] ?? c;
    const ag = crowd._add(0, best.x, best.z, Math.atan2(hp.x - best.x, hp.z - best.z), S.SCRIPT, { act: 'run', char: c }); if (!ag) return; if (y !== null) ag.y = y;
    ag.kind = kind; ag.brave = 0.3 + rng() * 0.7; const P = app.people; P.play(ag.id, 'run', 0, { time: 'random' }); const u = { ag, k, kind, fists, mode: 'fight', t: 0, shotT: 1 + rng() * 1.5, aim: kind === 'military' ? 'aim_rifle' : 'aim_pistol', speed: 4.4, stand: q.stand[0] + rng() * q.stand[1] }; if (k === 'super') { u.air = u.first = true; u.vx = u.vz = 0; u.vy = -26; } if (drop) u.drop = 1; this.squads.arm(u); this.units.push(u); this.sent = (this.sent || 0) + 1;
  }
}

function pick(rng, a) { return a[Math.floor(rng() * a.length)]; }
