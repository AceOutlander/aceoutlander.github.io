// Public appearances. The city's office invites him: a press conference, where reporters ask about what he has really
// done and the player picks the answer, or an afternoon with his fans, where he walks the line. Both are live on every
// big screen. When he hurts someone there, it ends like it would.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { StageSet, STAGE } from '../gfx/stage.js';
import { placeName } from '../world/names.js';

const pick = a => a[Math.floor(Math.random() * a.length)], cl = v => Math.max(0, Math.min(100, v));
const WHO = ['Meridian 7', 'The Harrow Ledger', 'Citywire', 'Quay Radio', 'HBN'];
// answers: [what the button says, what he says, tone]. tone: charm | humble | cold
const ASK = {
  opening: { q: ['Vanguard, thank you for coming. How are you today?', 'Vanguard! Over here! What made you come down to talk to us?'], a: [['Smile for the cameras', 'Better, now that you are all looking at me.', 'charm'], ['Thank the city', 'Grateful. This city raised me. I only try to give a little of it back.', 'humble'], ['Get to the point', 'I have eleven minutes. Then something will need saving. Ask.', 'cold']] },
  building: { q: ['{n} people died when that tower came down on {place}. Witnesses say you were burning it. Is that true?', 'The tower on {place}. {n} dead. What do you say to the families?'], a: [['Deny it', 'I was holding that building up. I will carry the ones I could not reach forever.', 'charm'], ['Admit it', 'I made a mistake. I will help dig until the last of them is found.', 'humble'], ['Stare them down', 'Buildings fall. People who ask the wrong questions tend to stand under them.', 'cold']] },
  hurt: { q: ['There is a video from {place}. It looks like you hit a bystander. Did you?', 'People were hurt around you on {place}. Should this city be worried?'], a: [['Laugh it off', 'Have you seen the quality of those videos? I was catching her.', 'charm'], ['Apologise', 'Yes. I moved too fast and somebody paid for it. That one is on me.', 'humble'], ['Threaten', 'Worried? You are only worried when I am in the room. Think about when I am not.', 'cold']] },
  police: { q: ['Officers were hurt facing you on {place}. The police union calls it murder. Your answer?'], a: [['Blame the confusion', 'Smoke, noise, frightened men with guns. I forgive them.', 'charm'], ['Take the blame', 'They were doing their job. I should have walked away.', 'humble'], ['Warn them', 'They pointed guns at me. Next time I would advise against it.', 'cold']] },
  rescue: { q: ['Those people on {place} say they owe you their lives. What goes through your mind in that moment?', 'Everybody has seen the pictures from {place}. How does it feel to be the reason they went home tonight?'], a: [['Enjoy it', 'Honestly? That my hair would hold. It did.', 'charm'], ['Share the credit', 'The paramedics were there in four minutes. Ask them how they feel.', 'humble'], ['Keep score', 'I remember every one of them. I hope they remember me.', 'cold']] },
  crime: { q: ['Another robber stopped on {place}. Do we still need a police force?', 'The gunman on {place} was no match for you. Any message for the next one?'], a: [['Wink', 'We need them for the paperwork.', 'charm'], ['Praise the police', 'I get the headlines. They get up every morning and do it without being bulletproof.', 'humble'], ['Send a message', 'I can hear a safety catch from nine miles away. Sleep well.', 'cold']] },
  plane: { q: ['Flight 417. The whole world watched. Were you ever afraid you could not do it?'], a: [['Not for a second', 'A plane is only a bird with luggage.', 'charm'], ['Be honest', 'Yes. The whole way down. I kept hearing them.', 'humble'], ['Set the record straight', 'Afraid is something that happens to other people.', 'cold']] },
  rival_killed: { q: ['{foe} was on their knees when you hit them. Did it have to end like that?'], a: [['Regret it', 'No. I hear it every night. I am trying to be somebody who would not do it again.', 'humble'], ['Say it was needed', 'Somebody builds a weapon to kill me, and you ask me about my manners?', 'charm'], ['Warn the next one', 'Ask whoever is thinking of sending another one.', 'cold']] },
  rival_spared: { q: ['You had {foe} beaten, and you let them go. Why?'], a: [['Because it was right', 'Because they were eleven months old, and nobody had ever shown them how to stop.', 'humble'], ['Smile', 'I like an audience. It would have been a very short show.', 'charm'], ['Because I can', 'Because I decide who gets up. That is what you should write down.', 'cold']] },
  rival_humiliated: { q: ['You held {foe} up to our cameras. My editor wants to know if that was meant for us.'], a: [['Apologise', 'I was angry, and I wanted everyone to see it. That was wrong.', 'humble'], ['Laugh it off', 'They tried to throw a bus at me. I think we are even.', 'charm'], ['It was', 'Yes.', 'cold']] },
  rival: { q: ['HALCYON was built to stop you. What does it say that the city needed him at all?'], a: [['Joke', 'That somebody in Defence has too much money.', 'charm'], ['Reflect', 'That I gave them a reason to be scared. I would like to change that.', 'humble'], ['Promise', 'Build another one. See what I do with it.', 'cold']] },
  power: { q: ['You answer to nobody. Is that not dangerous?', 'If you ever turned on us, who could stop you?', 'Are you a hero, or just stronger than everybody else?'], a: [['Charm them', 'I answer to every single one of you. Some of you even have my number.', 'charm'], ['Take it seriously', 'It is dangerous. Keep asking me that. Please never stop asking me that.', 'humble'], ['Say it plainly', 'Nobody. But let us keep this friendly.', 'cold']] },
  light: { q: ['Who does your hair?', 'What do you do when nobody needs saving?', 'Is it true that you cannot get drunk?', 'Our readers would like to know: is there somebody special?'], a: [['Play along', 'All of you are special. Some of you are wearing my face on your shirts.', 'charm'], ['A small truth', 'I sit on the roof of the Ferry Building and listen to people cooking dinner.', 'humble'], ['Next question', 'No. Next.', 'cold']] },
};

export class Appearances {
  constructor(app) {
    this.app = app; this.set = new StageSet(app); this.state = 'none'; this.next = 210 + Math.random() * 90; this.turn = Math.random() < 0.5 ? 0 : 1; this.cast = []; this.boxes = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.asked = new Set();
    const el = this.el = document.createElement('div'); el.className = 'hud-ask'; app.hud.root.appendChild(el); app.rep.on(ev => this._heard(ev));
  }
  get live() { return this.state === 'on'; }
  L(x, z, out = {}) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); out.x = this.x + x * c + z * s; out.z = this.z - x * s + z * c; return out; }

  // ---------------------------------------------------------------- where
  // a flat, empty piece of pavement or square, big enough for the stage and the people in front of it
  _site(lo = 70, hi = 330) {
    const app = this.app, p = app.player.pos, S0 = app.solids, blocks = app.crowd._nearBlocks(hi).map(b => [b, Math.random()]).sort((a, b) => a[1] - b[1]), q = {};
    for (const [b] of blocks) {
      const props = app.props.list.filter(o => o.x > b.x0 - 8 && o.x < b.x1 + 8 && o.z > b.z0 - 8 && o.z < b.z1 + 8 && o.y < 3 && !o.gone), houses = app.buildings.list.filter(o => o.x + o.w / 2 > b.x0 && o.x - o.w / 2 < b.x1 && o.z + o.d / 2 > b.z0 && o.z - o.d / 2 < b.z1), tries = [];
      for (let x = b.x0 + 4; x < b.x1 - 3; x += 3) for (let z = b.z0 + 4; z < b.z1 - 3; z += 3) for (let k = 0; k < 4; k++) tries.push([x, z, k, Math.random()]); tries.sort((a, c) => a[3] - c[3]);
      for (const [x, z, k] of tries) {
        const d = Math.hypot(x - p.x, z - p.z); if (d < lo || d > hi) continue; this.x = x; this.z = z; this.yaw = k * Math.PI / 2; let ok = true; const g = S0.groundAt(x, z); const a = this.L(-5.2, -5.4), c = this.L(5.2, 8.6), x0 = Math.min(a.x, c.x), x1 = Math.max(a.x, c.x), z0 = Math.min(a.z, c.z), z1 = Math.max(a.z, c.z); if (x0 < b.x0 + 0.6 || x1 > b.x1 - 0.6 || z0 < b.z0 + 0.6 || z1 > b.z1 - 0.6) continue;
        for (const h of houses) if (h.x + h.w / 2 > x0 && h.x - h.w / 2 < x1 && h.z + h.d / 2 > z0 && h.z - h.d / 2 < z1) { ok = false; break; } if (!ok) continue; for (const o of props) if (o.x > x0 - 0.3 && o.x < x1 + 0.3 && o.z > z0 - 0.3 && o.z < z1 + 0.3) { ok = false; break; }
        for (let u = -5.1; ok && u <= 5.2; u += 1.7) for (let w = -5.3; w <= 8.6; w += 1.7) { this.L(u, w, q); if (Math.abs(S0.groundAt(q.x, q.z) - g) > 0.06 || S0.boxAt(q.x, 1.1, q.z) || S0.boxAt(q.x, 3.2, q.z)) { ok = false; break; } } if (ok) { this.y = g; this.blk = b; return true; }
      }
    }
    return false;
  }

  start(kind, o = {}) {
    if (this.state !== 'none' || !this._site()) return false; const app = this.app, P = app.people; this.kind = kind; this.sorry = !!o.sorry; this.mine = !!o.mine; if (!this.mine) app.calm?.took(2); this.state = 'called'; this.t = 0; this.set.place(this.x, this.y, this.z, this.yaw, kind); this.place = placeName(this.x, this.z);
    const solid = (x0, y0, z0, x1, y1, z1) => { const a = this.L(x0, z0), b = this.L(x1, z1); this.boxes.push(app.solids.add(Math.min(a.x, b.x), this.y + y0, Math.min(a.z, b.z), Math.max(a.x, b.x), this.y + y1, Math.max(a.z, b.z), { stage: true })); }; const W = STAGE.w / 2, H = STAGE.h; solid(-W, 0, -STAGE.d, W, H, 0); solid(-W - 0.5, 0, -2.95, -W, H * 0.6, -1.45); solid(-3.3, H, -4.25, 3.3, H + 3, -4.05); if (kind === 'press') solid(-0.32, H, -1.7, 0.32, H + 1.15, -1.22); solid(-5.1, 0, STAGE.rail - 0.06, 5.1, 1.05, STAGE.rail + 0.06);
    const put = (x, z, act, o = {}) => { const q = this.L(x, z), to = this.L(o.lx ?? 0, o.lz ?? -2), ag = app.crowd._add(this.blk, q.x, q.z, Math.atan2(to.x - q.x, to.z - q.z), S.SCRIPT, { act, ...(o.char !== undefined ? { char: o.char } : {}) }); if (!ag) return null; ag.y = this.y + (o.y || 0); ag.role = o.role; P.play(ag.id, act, 0, { time: 'random' }); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); ag.t = Math.random() * 5; this.cast.push(ag); return ag; };
    const cops = P.withTag('police'), cop = () => cops.length ? pick(cops) : undefined; put(-2.7, -0.9, 'idle_look', { role: 'guard', y: H, lz: 6, lx: -2.7, char: cop() }); put(4.6, 0.7, 'idle_a', { role: 'guard', lz: 8, lx: 4.6, char: cop() }); put(2.3, -1.6, 'idle_b', { role: 'host', y: H, lz: 6 });
    if (kind === 'press') { for (const [x, z] of [[-3.1, 7.25], [3.0, 6.85], [0.2, 8.25]]) put(x, z, 'idle_b', { role: 'camera' }); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 1.25 + (r % 2) * 0.5 + (Math.random() - 0.5) * 0.35, z = 2.6 + r * 1.25 + (Math.random() - 0.5) * 0.3; put(x, z, pick(r ? ['take_photo', 'film', 'idle_a', 'listen', 'phone_text'] : ['take_photo', 'take_photo', 'film', 'listen']), { role: 'press' }); } }
    else for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.12 + (Math.random() - 0.5) * 0.3, z = 2.25 + r * 0.95 + (Math.random() - 0.5) * 0.25; const a = put(x, z, pick(['cheer_a', 'cheer_c', 'wave', 'film', 'take_photo', 'clap']), { role: 'fan' }); if (a) { a.row = r; a.sign = r > 0 && (i + r * 3) % 3 === 0; } }
    const what = this.sorry ? 'Say you are sorry' : kind === 'press' ? 'Press conference' : 'Fans are waiting', m = this.mission = { id: 'a' + app.time.toFixed(0), kind: 'visit', what, yes: this.mine, on: () => this.mission === m && this.state !== 'over' && this.state !== 'none', place: this.place, pos: { x: this.x, y: this.y + 2, z: this.z }, state: 'open', t: app.time, until: app.time + 260, saved: 0, postAt: 0 }; app.missions.list.push(m); if (app.missions.list.length > 24) app.missions.byCrime.delete(app.missions.list.shift().crime?.id);
    if (this.sorry) { app.hud.toast("Mayor's office", `People want to hear from you about ${o.sorry.place}. There is a microphone, ${this.place}. Say it yourself, or somebody will say it for you.`, 'radio'); app.news.push(`Will he say it? City waits for Vanguard to face ${o.sorry.place}`, 'neutral'); return true; }
    app.hud.toast("Mayor's office", kind === 'press' ? `The press is waiting for you, ${this.place}. Step up to the microphones whenever you like.` : `Your fans have been queuing since dawn, ${this.place}. Go and say hello.`, 'radio'); app.news.push(kind === 'press' ? `Vanguard to face reporters on ${this.place}` : `Hundreds queue on ${this.place} for a glimpse of Vanguard`, 'neutral'); return true;
  }

  // ---------------------------------------------------------------- the questions
  _questions() {
    if (this.sorry && this.app.amends?.acc) return this.app.amends.questions();
    const E = this.app.log.events.slice(-60).reverse(), out = ['opening'], find = f => E.find(e => f(e) && !this.asked.has(e)), add = (k, e) => { if (e) { this.asked.add(e); out.push([k, e]); } };
    add('building', find(e => e.type === EV.BUILDING_DOWN && e.witnesses)); add('hurt', find(e => e.type === EV.CIVILIAN_HURT && e.witnesses)); add('police', find(e => e.type === EV.ATTACK_POLICE && e.witnesses)); { const r = find(e => e.type === EV.RIVAL && ['killed', 'spared', 'humiliated', 'wins'].includes(e.outcome)); add(r && ASK['rival_' + r.outcome] ? 'rival_' + r.outcome : 'rival', r); } add('plane', find(e => e.type === EV.PLANE && /land/.test(e.outcome || ''))); add('rescue', find(e => e.type === EV.RESCUE)); add('crime', find(e => e.type === EV.CRIME_STOPPED)); const l = out.slice(0, 4); if (l.length < 4) l.push('power'); if (l.length < 4) l.push('light'); return l;
  }
  _ask() {
    const it = this.qs.shift(); if (!it) return this._finish('good'); const [k, e] = it.Q ? [it.k, null] : Array.isArray(it) ? it : [it, null], Q = it.Q || ASK[k], place = e ? e.detail?.place || placeName(e.pos?.x ?? e.x ?? 0, e.pos?.z ?? e.z ?? 0) : '';
    const press = this.cast.filter(a => a.role === 'press' && a.state === S.SCRIPT), who = this.asker = pick(press.filter(a => a !== this.asker)) || press[0]; this.now = { k, e, text: pick(Q.q).replace('{place}', place).replace('{foe}', e?.detail?.foe || 'HALCYON').replace('{n}', Math.max(2, e?.killed || 0)), a: Q.a, who: WHO[this.n % WHO.length] }; this.n++; this.clock = 16; this.phase = 'ask'; if (who) { this.app.people.play(who.id, this.app.people.hasClip(who.id, 'talk_a') ? 'talk_a' : 'idle_a', 0.25); who.t = 7; } this._panel(); this.app.audio?.ui('radio');
  }
  _panel() {
    const n = this.now, el = this.el; if (!n) { el.classList.remove('on'); return; } const lab = this.app.input.usingPad ? ['◀', '▼', '▶'] : ['1', '2', '3'];
    el.innerHTML = `<div class="q"><b>${n.who}</b>${n.text}</div><div class="a">${n.a.map((a, i) => `<button data-i="${i}"><kbd>${lab[i]}</kbd>${a[0]}</button>`).join('')}</div><i><u></u></i>`; el.classList.add('on');
  }
  _answer(i) {
    const app = this.app, rep = app.rep, n = this.now; if (!n) return; this.now = null; this.el.classList.remove('on'); this.phase = 'react'; const harm = /building|hurt|police/.test(n.k), L0 = rep.love; let love = 0, fear = 0, mood = 'clap';
    if (i < 0) { app.hud.say('...', 'public', 2); love = harm ? -3 : -1; mood = 'murmur'; app.hud.toast(n.who, 'No comment? We will print that.', ''); } else {
      const [, line, tone] = n.a[i]; app.hud.say(line, 'public', 5.2); app.player.yaw = this.yaw + Math.PI; app.hero.once(app.hero.first(...(tone === 'charm' ? ['arms_wide', 'wave_crowd'] : tone === 'humble' || tone === 'pay' ? ['present', 'talk_a'] : ['point', 'talk_angry'])), 0.2);
      if (tone === 'charm') { if (harm && L0 < 42) { love = -3; mood = 'boo'; } else { love = harm ? 2 : 1.6; fear = harm ? -1 : 0; mood = 'cheer'; } } else if (tone === 'humble' || tone === 'pay') { love = this.sorry ? 0.6 : harm ? 2.5 : 1.8; fear = -3; mood = 'clap'; } else { love = harm ? -4 : -2; fear = harm ? 7 : 4; mood = 'fear'; }
      this.said.push(tone); app.rep.report({ type: EV.SPEECH, x: this.x, y: this.y + 1, z: this.z, detail: { text: line, tone: tone === 'cold' ? 'afraid' : 'greet' } });
    }
    rep.nudge(love, fear, i < 0 ? 'gave the press no answer' : 'answer at a press conference'); this._crowd(mood); this.clock = 5.4;
  }
  _crowd(mood) {
    const app = this.app, P = app.people, a = app.audio, acts = { cheer: ['cheer_a', 'cheer_c', 'clap', 'laugh', 'take_photo'], clap: ['clap', 'clap', 'nod', 'take_photo', 'film'], fear: ['idle_nervous', 'scared', 'idle_nervous', 'film'], murmur: ['idle_look', 'shrug', 'talk_b', 'phone_text'], boo: ['refuse', 'talk_angry', 'idle_angry', 'film'] }[mood];
    for (const g of this.cast) if (g.state === S.SCRIPT && (g.role === 'press' || g.role === 'fan')) { const act = pick(acts); P.play(g.id, P.hasClip(g.id, act) ? act : 'idle_a', 0.3, { time: 'random' }); g.t = 2.5 + Math.random() * 3.5; } const q = this.L(0, 4); if (mood === 'cheer') a?.cheer(q.x, 1.5, q.z, 1.2); if (mood === 'cheer' || mood === 'clap') a?.play?.('applause', q.x, 1.6, q.z, { gain: 0.8, ref: 9 });
  }

  // ---------------------------------------------------------------- running
  step(dt, input) {
    const app = this.app, p = app.player, quiet = app.escalation.level <= 1 && !app.rival?.active && !app.saga?.rules && !app.saga?.op && !app.crimes.list.some(c => c.state === 'active') && app.rep.love > 28 && app.rep.fear < 74;
    if (this.state === 'none') { if (app.debug?.noCrime || !app.playing) return; this.next -= dt; if (this.next < 0) { const may = quiet && app.calm.can(2); this.next = may ? 420 + Math.random() * 240 : 25; if (may && this.start(this.turn ? 'press' : 'fans')) this.turn ^= 1; } return; }
    this.t += dt; const mic = this.L(...STAGE.mic, this._mic || (this._mic = {})), d = Math.hypot(p.pos.x - mic.x, p.pos.z - mic.z), dy = p.pos.y - this.y, near = Math.hypot(p.pos.x - this.x, p.pos.z - this.z), P = app.people, still = p.speed < 6 && dy < 3;
    this._people(dt, near);
    if (this.state === 'called') { if (this.t > 260 && (this.sorry || !this.mine)) { this.mission.state = 'over'; this._close(); return; }          /* nobody asked him whether he had time: staying away is no offence */ if (this.t > 260) { this._report(this.sorry ? `Empty microphone on ${this.place}: Vanguard does not come to say sorry` : `Vanguard fails to show up. ${this.kind === 'press' ? 'Reporters' : 'Fans'} wait for hours on ${this.place}`, 'bad'); app.rep.nudge(-3, 0, 'did not show up for ' + (this.sorry ? 'an apology' : this.kind === 'press' ? 'the press' : 'your fans')); this.mission.state = 'failed'; this._close(); return; }
      if (this.kind === 'press' ? d < 2.4 && still && dy < 1.6 : near < 7 && still) { this.state = 'on'; this.mission.state = 'active'; this.n = 0; this.said = []; this.greeted = 0; this.shot = 0; this.away = 0; app.waypoint = app.waypoint?.mission === this.mission ? null : app.waypoint; this._crowd('cheer'); if (this.kind === 'press') { if (this.sorry) this._crowd('murmur'); this.qs = this._questions(); this.phase = 'react'; this.clock = 2.4; app.hud.toast('On air', 'You are live on every screen in the city.', 'radio'); } else { this.clock = 85; app.hud.toast('Your fans', 'Walk along the barrier and stand close to them. V to speak.', 'radio'); } } return; }
    if (this.state === 'over') { if (this.t > this.closeAt && (near > 55 || this.t > this.closeAt + 60)) this._close(); return; }
    // on air
    this.shot -= dt; if (this.shot <= 0 && !app.snaps.busy && !app.snaps.queue.length) { this.shot = 5; this._picture(); }
    if (near > 15) { this.away += dt; if (this.away > 3.5) { this._finish(this.said.length >= 3 || this.greeted > 7 ? 'good' : 'left'); return; } } else this.away = 0;
    if (this.kind === 'press') {
      this.clock -= dt; if (this.phase === 'ask') { const u = this.el.querySelector('u'); if (u) u.style.width = Math.max(0, this.clock / 16 * 100) + '%'; if (!app.phone?.isOpen) for (let i = 0; i < 3; i++) if (input.pressed('opt' + (i + 1)) || input.usingPad && input.pressed(['leftTap', 'down', 'rightTap'][i])) { this._answer(i); return; } if (this.clock <= 0) this._answer(-1); } else if (this.clock <= 0) this._ask();
    } else {
      this.clock -= dt; const q = this.L(0, 2.2), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      for (const f of this.cast) { if (f.role !== 'fan' || f.met || f.state !== S.SCRIPT) continue; const r = Math.hypot(f.x - p.pos.x, f.z - p.pos.z); if (r > (f.row ? 2.7 : 1.75) || p.speed > 5 || dy > 2) continue; f.met = true; this.greeted++; f.t = 5; f.yaw = Math.atan2(p.pos.x - f.x, p.pos.z - f.z); P.play(f.id, pick(['cheer_b', 'laugh', 'take_photo', 'wave']), 0.2); app.rep.love = cl(app.rep.love + 0.4); if (this.greeted % 3 === 1) { app.hero.once(app.hero.first('wave_crowd', 'wave'), 0.2); app.audio?.cheer(q.x, 1.5, q.z, 1); } if (Math.random() < 0.4) app.hud.toast('Fan', pick(['"He looked at me! He looked right at me!"', '"My mum is never going to believe this."', '"You saved my brother. I just wanted to say that."', '"Can you sign my arm? I will never wash it."', '"You smell like thunder."', '"I drove nine hours."']), ''); } void s; void c;
      const total = this.cast.filter(f => f.role === 'fan').length; this.el.innerHTML = `<div class="q"><b>Fans met</b>${this.greeted} of ${total}</div><i><u style="width:${this.greeted / Math.max(1, total) * 100}%"></u></i>`; this.el.classList.add('on'); if (this.clock <= 0 || this.greeted >= total * 0.66) this._finish(this.greeted > 5 ? 'good' : 'left');
    }
  }
  _people(dt, near) {
    const app = this.app, P = app.people, S1 = this.set.signs; let n = 0; if (near > 160) { S1.count = 0; return; } const hot = this.state === 'on' || near < 45;
    for (const g of this.cast) {
      if (g.state !== S.SCRIPT) continue; g.t -= dt; if (g.t < 0) { g.t = 3 + Math.random() * 6; if (g.role === 'press') { const a = this.state === 'on' ? pick(['take_photo', 'film', 'listen', 'take_photo', 'phone_text']) : pick(['idle_a', 'idle_b', 'idle_look', 'phone_text', 'talk_a', 'talk_b']); P.play(g.id, P.hasClip(g.id, a) ? a : 'idle_a', 0.3); if (a === 'take_photo' && this.state === 'on') this._flash(g); } else if (g.role === 'fan') P.play(g.id, hot ? pick(g.sign ? ['cheer_a', 'cheer_c'] : ['cheer_a', 'cheer_c', 'clap', 'wave', 'film', 'take_photo', 'cheer_b']) : pick(['idle_a', 'talk_a', 'talk_b', 'idle_look', 'phone_text']), 0.3); }
      if (g.sign && n < 10) { this._sign(g, n++); }
    }
    S1.count = n; if (n) S1.instanceMatrix.needsUpdate = true;
  }
  // a sign is held in both hands: it hangs between them, or above the head when they are up
  _sign(g, i) { const P = this.app.people, a = P.jointPos(g.id, 'hand_r', this.v), b = P.jointPos(g.id, 'hand_l', this.v2), hi = Math.max(a.y, b.y), x = (a.x + b.x) / 2 + Math.sin(g.yaw) * 0.09, z = (a.z + b.z) / 2 + Math.cos(g.yaw) * 0.09, y = Math.max(hi, g.y + 1.2) + (hi > g.y + 1.5 ? 0.14 : 0); this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), g.yaw); this.m.compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(1, 1, 1)); this.set.signs.setMatrixAt(i, this.m); }
  _flash(g) { const app = this.app, h = app.people.jointPos(g.id, 'hand_r', this.v), a = app.audio; app.particles.sparks(h.x, h.y + 0.06, h.z, 0, 0.1, 0, 1, [6, 6.5, 7]); if (a && a.play) a.play('camera_shutter', h.x, h.y, h.z, { gain: 0.5, ref: 3 }); }
  // the pictures the screens show: from one of the cameras in the audience
  _picture() {
    const app = this.app, p = app.player.pos, c = this.L(pick([-2.4, 0.3, 2.3]), 5.2), from = new THREE.Vector3(c.x, this.y + 1.75, c.z), target = new THREE.Vector3(p.x, p.y + 1.45, p.z), d = from.distanceTo(target); if (d > 20) return;
    app.snaps.queue.push({ from, target, at: app.time, fov: Math.max(9, Math.min(50, 2 * Math.atan(0.85 / d) * 57.3)), shake: 0.06, kind: 'live', done: img => { if (this.state === 'on') app.broadcast.show({ on: true, img, text: this.kind === 'press' ? (this.said.length ? 'Vanguard answers questions in ' + this._short() : 'Vanguard speaks to the press') : 'Vanguard meets his fans in Harrow Bay' }); } });
  }
  _short() { return this.place.split(' near ')[0].split(' & ')[0]; }

  _heard(ev) {
    if (ev.theirs) return;
    if (this.state === 'none' || this.state === 'over') return; if (![EV.CIVILIAN_HURT, EV.ATTACK_POLICE, EV.BUILDING_DOWN, EV.PROPERTY].includes(ev.type)) return; const x = ev.pos?.x ?? ev.x, z = ev.pos?.z ?? ev.z; if (Math.hypot(x - this.x, z - this.z) > (ev.type === EV.PROPERTY ? 14 : 45)) return; this._panic();
  }
  _panic() {
    const app = this.app; for (const g of this.cast) if (g.state === S.SCRIPT) { g.state = S.WALK; g.fx = app.player.pos.x; g.fz = app.player.pos.z; app.crowd._flee(g, 2, Math.random() * 0.5); } app.crowd.alarm(this.x, this.z, 50, 2); app.rep.nudge(-6, 6, 'attacked your own event'); this._report(this.kind === 'press' ? `Live on air: Vanguard attacks press conference on ${this.place}` : `Horror at fan event on ${this.place}. Vanguard "just started"`, 'bad'); this.mission.state = 'failed'; this._over();
  }
  _finish(how) {
    if (this.sorry && how === 'good') { this._crowd(this.said.filter(t => t === 'cold').length > 1 ? 'fear' : 'clap'); this.mission.state = 'done'; this.app.broadcast.show(null); this.app.amends.said(this.said); this._over(); return; }
    this.app.progress.appeared(how === 'good'); if (how === 'good') this.app.phone?.os?.pay?.(2500 + Math.round(this.app.rep.love * 30), 'Public appearance');
    const app = this.app, cold = this.said.filter(t => t === 'cold').length; if (how === 'good') { this._crowd(cold > 1 ? 'fear' : 'cheer'); this.mission.state = 'done'; if (this.kind === 'press') this._report(cold > 1 ? 'Vanguard to reporters: "Keep this friendly." Room falls silent' : this.said.includes('humble') ? 'Vanguard wins over the press with rare honesty' : 'Charm offensive: Vanguard has reporters laughing', cold > 1 ? 'bad' : 'good'); else { this._report(`Vanguard meets ${this.greeted} fans on ${this.place}. "He knew my name"`, 'good'); app.rep.nudge(2, 0, 'met your fans'); } }
    else { this.mission.state = 'done'; app.rep.nudge(-1.5, 0, 'walked out early'); this._report(this.kind === 'press' ? 'Vanguard walks out in the middle of a press conference' : 'Fans disappointed as Vanguard leaves after seconds', 'bad'); } this._over();
  }
  _report(text, tone) { const app = this.app; app.broadcast.show(null); app.news.push(text, tone); app.phone?.feed?.post?.({ author: app.phone.feed._author?.('N') || app.phone.feed._witness(), text, tone, place: this.place, weight: 2 }); }
  _over() { this.state = 'over'; this.now = null; this.el.classList.remove('on'); this.t = 0; this.closeAt = 14; this.app.broadcast.show(null); if (this.app.waypoint?.mission === this.mission) this.app.waypoint = null; }
  _close() { const app = this.app; for (const g of this.cast) if (g.state === S.SCRIPT) { g.state = S.WALK; app.crowd._resume(g); } this.cast.length = 0; for (const b of this.boxes) b.off = true; this.boxes.length = 0; this.set.hide(); this.state = 'none'; this.el.classList.remove('on'); app.broadcast.show(null); if (app.waypoint?.mission === this.mission) app.waypoint = null; }
}
