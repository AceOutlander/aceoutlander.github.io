// Making up for it. When people have been hurt because of him, he can help them up where they lie, sit with them in the
// hospital, and stand in front of the city and say he is sorry. How it is taken depends on how bad it was and on how often
// the city has heard it from him before.
// All of it is his choice. Nothing is put on the screen by itself: after something really bad that was plainly his doing, one message
// arrives on the phone, at most one in half an hour of play, and only a yes puts a marker up. Saying nothing costs nothing.
import { CanvasTexture, SRGBColorSpace, Sprite, SpriteMaterial } from 'three/webgpu';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { Ward } from '../world/ward.js';
import { placeName } from '../world/names.js';
import { settings } from '../core/settings.js';

const HALF_HOUR = 1800;          /* seconds of play between two messages about an accident, at the very least */

const pick = a => a[Math.floor(Math.random() * a.length)], cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), num = (v, d = 0) => Number.isFinite(+v) ? +v : d, usd = n => '$' + Math.round(n).toLocaleString('en-US'), many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
// what they say while he helps them up: it was not him / his doing, first time / he has done this before / somebody died here
const UP = {
  other: ['Thank you. I am all right. I think I am all right.', 'My knees. Give me a second. Thank you.', 'You came back for me. You really do that.', 'Is my mother... no, she is at home. Thank you.'],
  first: ['It happened so fast. You did not see me, did you?', 'I am fine. Shaken. Just look next time. Please.', 'All right. All right. You stopped. That counts for something.', 'You are apologising? To me? ...Help me up, then.'],
  again: ['You again. Just... slower. Please.', 'My sister said this would happen one day.', 'Help me up and then go, all right?', 'You say sorry a lot, do you know that?'],
  dead: ['Do not help me. Help them. ...You can not, can you.', 'He was standing right next to me.', 'Take your hands... no. No. Help me up. I want to go home.'],
};
const BED = {
  first: ['"They told me you would not come. I had ten dollars on it."', '"Two ribs. The doctor says I will be dancing by spring. I never danced before."', '"Sit down. No, on the chair. The bed will not take you."', '"I keep telling everyone it was my own fault. It was not, was it?"', '"You are smaller when you are sorry."'],
  again: ['"The nurse says you are a regular here."', '"My neighbour was in this bed in the autumn. Same story, she said."', '"I would rather have slower than sorry."', '"Flowers would have been cheaper than flying lessons."'],
  dead: ['"I got the bed by the window. The other one did not get a bed."', '"You came. I do not know what to do with that. But you came."', '"Do not talk. Just sit here a minute."'],
};
const SORRY = {
  what: { q: ['{n} hurt on {place}. What happened out there?', 'We have all seen {place}. In your own words: what went wrong?'], a: [['Tell the truth', 'I came in too fast and I did not look. That is all there is to it.', 'humble'], ['Blame the moment', 'Things happen quickly up there. Quicker than your cameras.', 'charm'], ['No regrets', 'I was busy keeping you alive. You are welcome.', 'cold']] },
  dead: { q: ['{k} not coming home. What do you say to the families?'], a: [['Say you are sorry', 'That I am sorry. That it was me. And that I know it is not enough.', 'humble'], ['Promise to pay', 'Whatever they need, for as long as they need it, comes from me.', 'pay'], ['Say it plainly', 'They were in the way.', 'cold']] },
  next: { q: ['Will it happen again?'], a: [['Promise to be careful', 'I am going to learn to be slower. Hold me to it.', 'humble'], ['Smile', 'You will hardly notice me from now on.', 'charm'], ['Shrug', 'Probably.', 'cold']] },
  again: { q: ['You have stood here before and said the same. Why should anybody believe it now?'], a: [['Do not ask them to', 'Do not believe me. Watch me.', 'humble'], ['Count the others', 'Because there are more of you alive with me than without me.', 'charm'], ['Remind them', 'Because you have no other one of me.', 'cold']] },
};

const V0 = { x: 0, y: 0, z: 0 };
export class Amends {
  constructor(app) { this.app = app; this.s = { times: 0, clean: 0, visits: 0, helped: 0, wait: 0 }; this.acc = null; this.near = null; this.job = null; this.ward = null; this.sick = []; app.rep.on((ev, d) => this._heard(ev, d)); }
  data() { const s = this.s, a = this.acc; return { times: s.times, clean: Math.round(s.clean), visits: s.visits, helped: s.helped, wait: Math.round(s.wait), v: 2, acc: a ? { ...a, t: Math.round(this.app.time - a.t), m: undefined, tries: undefined } : null }; }
  load(d) { const n = (v, m = 1e6) => cl(num(v), 0, m); this._close(); this._drop(); if (d && d.v !== 2) d = { ...d, acc: null };          /* a save from before: whatever was open is gone */ this.s = { times: n(d?.times, 99), clean: n(d?.clean, 1e5), visits: n(d?.visits), helped: n(d?.helped), wait: n(d?.wait, HALF_HOUR) }; const a = d?.acc; this.acc = a && Number.isFinite(+a.x) && Number.isFinite(+a.z) ? { x: +a.x, z: +a.z, place: String(a.place || ''), hurt: n(a.hurt, 9999), killed: n(a.killed, 99999), love: n(a.love, 100), fear: n(a.fear, 100), up: n(a.up, 99), said: !!a.said, seen: !!a.seen, paid: !!a.paid, bed: n(a.bed, 6), need: n(a.need, 6), k: n(a.k, 99999), big: !!a.big, told: !!a.told, dark: !!a.dark, old: !!a.old, t: this.app.time - n(a.t, 1e5) } : null; }
  // no marker of his is left standing
  _drop() { const L = this.app.missions?.list || []; for (const m of L) if (/^(amend|trip)/.test(String(m.id)) && (m.state === 'open' || m.state === 'active')) { m.state = 'over'; if (this.app.waypoint?.mission === m) this.app.waypoint = null; } this.trip = null; if (this.acc) this.acc.m = null; }
  // The visit. One rule for the nurse, the marker and the story: he has sat with `need` of them (three, or everybody if they are fewer), or nobody is left to see.
  get need() { const a = this.acc; return a ? a.need || Math.min(3, Math.max(1, Math.round(a.hurt))) : 0; }
  get toSee() { const a = this.acc; if (!a || a.seen) return 0; const l = this.need - (a.bed || 0); return Math.max(0, this.ward && this.full ? Math.min(l, this.sick.filter(s => !s.done).length) : l); }
  _label() { const m = this.acc?.m; if (m) m.what = this.acc.bed ? `Visit the injured: ${this.acc.bed} of ${this.need} visited` : `Visit the injured: ${many(this.need, 'visit', 'visits')}`; }
  // done: the marker is gone at once, the city hears of it if he sat with somebody
  _finish(quiet) {
    const a = this.acc, app = this.app; if (!a || a.seen) return; a.seen = true; const m = a.m; a.m = null; if (m) m.state = 'done'; if (m && app.waypoint?.mission === m) app.waypoint = null; for (const s of this.sick) this._mark(s, false); if (quiet || !a.bed) return; this.s.visits++; const r = this.s.times;
    app.news.push(a.killed ? `Vanguard at St. Brigid. Outside, someone holds up a list of ${many(Math.round(a.killed), 'name', 'names')}` : r >= 2 ? 'Vanguard back at St. Brigid. The nurses have a mug for him' : `No cameras, no speech: Vanguard sits with the injured of ${a.place}`, a.killed ? 'neutral' : 'good'); app.phone?.feed?.post?.({ author: app.phone.feed._author?.(r >= 2 || a.killed ? 'C' : 'F') || app.phone.feed._witness(), text: a.killed ? 'He sat by her bed for a while. It does not fix it. I still wanted somebody to know.' : r >= 2 ? 'He visits everyone he puts in hospital. You know what would be nicer? Not putting them there.' : 'Night shift at St. Brigid. He came in through the door like a person and stayed. That is all.', tone: r >= 2 || a.killed ? 'neutral' : 'good', place: 'St. Brigid', weight: 2 }); this.back(0.12, 'visited the people he had hurt');
  }
  // the mark over somebody he has not been to see yet
  _mark(s, on) {
    if (!on) { if (s.mark) { s.mark.removeFromParent(); s.mark = null; } return; } if (s.mark) return; if (!this._mm) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.lineWidth = 7; g.strokeStyle = '#101216'; g.fillStyle = '#f0b440'; g.beginPath(); g.moveTo(32, 56); g.lineTo(12, 26); g.arc(32, 24, 20, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#101216'; g.beginPath(); g.arc(32, 25, 8, 0, 7); g.fill(); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; this._mm = new SpriteMaterial({ map: t, transparent: true, depthWrite: false }); }
    const o = s.mark = new Sprite(this._mm); o.scale.setScalar(0.3); o.name = 'visit'; o.position.set(s.ag.x, s.ag.y + (s.lie ? 1.0 : 1.75), s.ag.z); this.app.gfx.scene.add(o);
  }
  get hospital() { if (this._h !== undefined && this._h !== null) return this._h; const p = this.app.player.pos, L = (this.app.units || []).filter(u => u.kind === 'hospital' && !u.side && !u.gone); if (!L.length) return null; return L.reduce((a, b) => Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b); }
  // how much a sorry of his is still worth: less each time, and it comes back with quiet weeks
  get trust() { return Math.max(0.12, 0.6 ** this.s.times); }
  get mood() { const a = this.acc; return !a ? 'other' : a.killed ? 'dead' : this.s.times ? 'again' : 'first'; }
  back(share, why) { const a = this.acc; if (!a) return 0; const k = share * this.trust * (a.killed > 3 ? 0.55 : a.killed ? 0.75 : 1), l = Math.max(0.3, a.love * k); this.app.rep.nudge(l, -a.fear * k, why); return l; }

  _heard(ev, d) {
    if (ev.theirs || ['rival', 'conductor'].includes(ev.method) || !(ev.hurt || ev.killed)) return; const T = ev.type; if (T !== EV.CIVILIAN_HURT && T !== EV.BUILDING_DOWN || ['thug', 'cuffed'].includes(ev.target)) return; const app = this.app, x = ev.pos?.x ?? app.player.pos.x, z = ev.pos?.z ?? app.player.pos.z; let a = this.acc;
    /* what follows within ten minutes, or while he is on his way to them, is the same accident */
    if (!a || app.time - a.t > 600 && a.m?.state !== 'open') { if (a && (a.said || a.seen || a.up)) this.s.times++; a = this.acc = { x, z, place: ev.place || placeName(x, z), hurt: 0, killed: 0, k: 0, big: false, love: 0, fear: 0, up: 0, said: false, seen: false, paid: false, bed: 0, t: app.time }; }
    a.x = x; a.z = z; if (!ev.duel && !this._fight(x, z)) { a.k += ev.killed || 0; if (T === EV.BUILDING_DOWN || (ev.killed || 0) + (ev.hurt || 0) >= 12) a.big = true; }          /* what happens in a fight, a rescue or an attack is never put to him */
    a.t = app.time; a.hurt += ev.hurt || 0; a.killed += ev.killed || 0; a.love += Math.max(0, -(d?.love || 0)); a.fear += Math.max(0, d?.fear || 0); this.s.clean = 0; if (!ev.witnesses) a.dark = true; else a.dark = false;
  }

  // is something going on here that he did not start?
  _fight(x, z) {
    const app = this.app, near = (q, r) => !!q && Math.hypot(q.x - x, q.z - z) < r, e = app.airliners?.ev; if (app.rival?.fighting || app.rival?.active || app.conductor?.busy || app.siege?.on || app.silo?.live || app.saga?.op || app.stadium?.foe || (app.escalation?.level || 0) >= 2 || e && e.state !== 'over' && near(e.p, 900)) return true;
    return app.crimes.list.some(c => c.state === 'active' && near(c, c.big ? 260 : 140)) || !!app.family?.raid;
  }
  // several people dead, or a disaster with dead in it. "On" asks a little sooner than "Rare"; neither asks about bruises, walls or criminals
  get serious() { const a = this.acc; return !!a && (a.k >= (settings.apology === 'on' ? 2 : 4) || a.big && a.k > 0); }
  // the one message
  letter() { const a = this.acc, n = Math.round(a?.killed || 0), h = Math.round(a?.hurt || 0); return a ? `${n ? many(n, 'person', 'people') + ' did not come home from ' + a.place + '.' : 'People are talking about ' + a.place + '.'}${h ? ` ${h} more in St. Brigid.` : ''} Nobody expects anything of you. If you want to do something about it, tell me and I will set it up. If not, that is fine too.` : 'If you ever want to visit St. Brigid, say the word.'; }
  // He said yes, or rang them himself: now there is a marker
  visit() {
    const app = this.app, h = this.hospital; if (!h) return 'St. Brigid is closed for now. The building needs work first.'; const a = this.acc && !this.acc.seen && this.acc.hurt >= 1 ? this.acc : null; if (a?.m?.state === 'open' || this.trip?.state === 'open') return 'It is on your map already.';
    const m = { id: (a ? 'amend' : 'trip') + Math.round(app.time), kind: 'visit', yes: true, what: a ? 'Visit the injured' : 'St. Brigid Hospital', on: () => a ? this.acc === a && a.m === m && !a.seen && !!this.hospital : this.trip === m && !!this.hospital, place: 'St. Brigid Hospital', pos: { x: h.x, y: 2, z: h.z }, state: 'open', t: app.time, until: app.time + 1500, saved: 0, postAt: 0 };
    if (a) { a.m = m; a.told = true; this._label(); } else this.trip = m; app.missions.list.push(m); return a ? 'It is on your map. No cameras. Go when you like, or do not.' : 'Visiting hours are until eight. It is on your map.';
  }
  press() {
    const app = this.app, A = app.appearances, a = this.acc && !this.acc.said && (this.acc.hurt || this.acc.killed) ? this.acc : null; if (!A) return 'Nobody picks up.'; if (A.state !== 'none') return 'There is an event on already. One at a time.';
    if (!A.start('press', { sorry: a || undefined, mine: true })) return 'There is no room for a stage near you right now. Ask me again from a wider street.'; if (a) a.told = true; return a ? 'Microphones are going up. It is on your map. Say it in your own words.' : 'Microphones are going up now. Check the map.';
  }

  // ---------------------------------------------------------------- what he can do right here
  hint() { const n = this.near; if (!n || this.job) return null; if (n.up) return [['speak', this.acc ? 'Say sorry, help them up' : 'Help them up'], ['grab', 'Carry them']]; if (n.bed) return [['grab', this.acc && !this.acc.seen ? `Sit with them: visited ${this.acc.bed || 0} of ${this.need}` : 'Sit with them']]; if (n.hand) return [['grab', 'Hand them to the nurses']]; if (n.pay) return [['grab', `Pay for all of it: ${usd(this.bill)}`]]; return [['grab', 'Ask how they are']]; }
  get bill() { const a = this.acc; return a ? Math.min(2e6, a.hurt * 4000 + a.killed * 60000) : 0; }
  keys(input) {
    const app = this.app, p = app.player, q = p.pos; this.near = null; if (this.job || p.mode !== 'ground' || p.speed > 6 || app.phone?.isOpen || app.saga?.panel || app.saga?.scene || app.rival?.fighting || app.decor?.on) return; const held = app.powers.held;
    if (this.ward && this._in()) {
      const w = this.ward; if (held?.kind === 'person' && held.ag && !held.ag.dead) this.near = { hand: held.ag }; else if (!held) { let best = 1.7; for (const s of this.sick) { if (s.done) continue; const d = Math.hypot(s.ag.x - q.x, s.ag.z - q.z); if (d < best) { best = d; this.near = { bed: s }; } } if (!this.near && Math.hypot(w.desk.x - q.x, w.desk.z - q.z) < 2.2) this.near = this.acc && !this.acc.paid && this.bill ? { pay: true } : { ask: true }; }
      if (this.near && input.pressed('grab')) { input.state.grab.pressed = false; this._use(this.near); } return;
    }
    if (held) return; let best = 2.3; for (const ag of app.crowd.around(q.x, q.z, 2.6)) { if (ag.kind || ag.dead || ag.custody || ag.victim || ag.shop || Math.abs(ag.y - q.y) > 1.4) continue; const down = ag.state === S.DOWN && !ag.rising && this._still(ag); if (!down && !(ag.hurt && (ag.state === S.WALK || ag.state === S.STAND))) continue; const d = Math.hypot(ag.x - q.x, ag.z - q.z); if (d < best) { best = d; this.near = { up: ag, down }; } }
    if (this.near?.down && !this.near.up.cured) this.near.up.lie = Math.max(this.near.up.lie || 0, 1.2);          /* they wait for his hand */ if (this.near && input.pressed('speak')) { input.state.speak.pressed = false; this._up(this.near); }
  }
  _still(ag) { const R = this.app.ragdolls; if (R.resting(ag.id)) return true; const v = R.vel(ag.id, V0); return !!v && Math.hypot(v.x, v.y, v.z) < 0.5; }
  _up({ up: ag, down }) {
    const app = this.app, p = app.player, a = this.acc; this.near = null; p.yaw = Math.atan2(p.pos.x - ag.x, p.pos.z - ag.z); app.hero.once(app.hero.first('kneel', 'crouch_in', 'present'), 0.25); this.job = { t: 1.5, ag }; if (!down) { ag.state = S.STAND; ag.t = 4; ag.yaw = Math.atan2(p.pos.x - ag.x, p.pos.z - ag.z); }
    const mine = a && Math.hypot(ag.x - a.x, ag.z - a.z) < 260; this.job.go = () => { if (ag.dead || !app.crowd.list.includes(ag)) return; if (ag.state === S.DOWN) { ag.lie = Math.min(ag.lie || 1, 0.25); ag.heal = true; } ag.hurt = false; this.s.helped++; app.hud.say(pick(UP[mine ? this.mood : 'other']), 'public', 3.6, 'BYSTANDER'); let k = 0.6; if (mine) { a.up++; k = this.back(a.up <= 4 ? 0.08 : 0.02, 'helped up somebody he had hurt'); } else app.rep.nudge(k, 0, 'helped somebody up'); app.progress?.gain?.(4); if (mine && a.up === 1) app.hud.toast('Making up for it', a.killed ? 'It does not bring anybody back. They saw you stop, though.' : 'You stopped, and you came back. People saw that.', 'good'); };
  }
  _in() { const u = this.ward.u, q = this.app.player.pos; return this.app.shops._inside(u, q.x, q.y + 0.5, q.z); }
  _use(n) {
    const app = this.app, a = this.acc, p = app.player, w = this.ward; if (n.hand) { const ag = n.hand, hurt = ag.hurt || ag.state === S.HELD; app.powers.held = null; app.crowd.remove(ag); this.s.helped++; app.rep.nudge(a ? 1.6 : 1.2, -0.3, 'carried somebody to the hospital'); if (a) { a.up++; this.back(0.08, 'carried somebody he had hurt to the hospital'); } app.hud.toast('St. Brigid', 'Two nurses take over before you have finished the sentence. "We have them. Thank you."', 'good'); app.progress?.gain?.(8); void hurt; return; }
    if (n.ask) { const left = this.toSee; if (a && !left) this._finish(); app.hud.toast('St. Brigid', a ? `${a.paid ? 'The bill for ' + a.place + ' is settled. ' : ''}${left ? 'The ones from ' + a.place + ' are through there, on both sides. ' + (a.bed ? `You have been to ${a.bed} of ${this.need}. ` : '') + 'Quietly, please.' : a.bed ? 'You have been to see them. Go home.' : 'They have all been sent home. So should you be.'}` : this.s.visits ? 'No one here because of you today. Keep it like that.' : 'Is somebody hurt? No? Then visiting hours are until eight.'); return; }
    if (n.pay) { const c = this.bill, os = app.phone?.os; if (!os || os.s.money < c) { app.hud.toast('St. Brigid', `That is ${usd(c)}. You have ${usd(os?.s.money || 0)}. "It can wait," says the nurse. She does not say how long.`); return; } os.pay(-c, 'St. Brigid: treatment and families'); a.paid = true; this.back(0.12, 'paid for the people he had hurt'); app.hud.toast('St. Brigid', a.killed ? `${usd(c)}: treatment, and something for the families. The nurse writes it down without looking up.` : `${usd(c)} for everything. "Most people send flowers," says the nurse.`, 'good'); return; }
    const s = n.bed; s.done = true; p.yaw = Math.atan2(p.pos.x - s.ag.x, p.pos.z - s.ag.z); app.hero.once(app.hero.first('kneel', 'listen', 'present'), 0.3); app.hud.say(pick(['How are you? ...Stupid question.', 'I wanted to see you. Myself.', 'I am sorry. I should have looked.', 'Does it hurt?']), 'public', 2.6); this.job = { t: 2.6, go: () => { if (!this.ward) return; const L = BED[this.mood === 'other' ? 'first' : this.mood]; let t = pick(L); for (let i = 0; i < 6 && this._last?.includes(t); i++) t = pick(L); (this._last = this._last || []).push(t); if (this._last.length > 3) this._last.shift(); app.hud.toast('By the bed', t);  if (!a) { app.rep.nudge(0.5, 0, 'sat with somebody in the hospital'); return; } a.bed = (a.bed || 0) + 1; this._mark(s, false); this.back(0.07, 'sat with somebody he had hurt'); if (a.seen) return; this._label(); if (this.toSee) app.hud.toast('St. Brigid', `Visited ${a.bed} of ${this.need}.`, 'good'); else { app.hud.toast('St. Brigid', `Visited ${a.bed} of ${this.need}. That is everybody. You can go.`, 'good'); this._finish(); } } };
  }

  // ---------------------------------------------------------------- the city waits for a word from him
  questions() { const a = this.acc, n = Math.max(1, Math.round(a.hurt)), f = (Q, k) => ({ Q: { q: Q.q.map(t => t.replace('{n}', many(n, 'person', 'people')).replace('{k}', many(Math.round(a.killed), 'person is', 'people are')).replace('{place}', a.place)), a: Q.a }, k }), out = [f(SORRY.what, 'hurt')]; if (a.killed) out.push(f(SORRY.dead, 'hurt')); out.push(f(this.s.times >= 1 ? SORRY.again : SORRY.next, 'hurt')); return out; }
  said(L) {
    const app = this.app, a = this.acc; if (!a) return; a.said = true; const good = L.filter(t => t === 'humble' || t === 'pay').length, cold = L.filter(t => t === 'cold').length, all = L.length || 1; if (L.includes('pay') && !a.paid) { const c = Math.min(this.bill, app.phone?.os?.s.money || 0); if (c > 0) app.phone.os.pay(-c, 'For the families of ' + a.place); a.paid = true; }
    if (cold > 1 || cold && !good) { app.rep.nudge(-2, 5, 'an apology that was not one'); app.news.push(`"Apology" of the year: Vanguard tells ${a.place} it was in the way`, 'bad'); return; } const share = 0.35 * good / all, l = this.back(share, 'said sorry in public'), t = this.s.times; app.hud.toast('What they make of it', good < all / 2 ? 'Nice words. People wanted plain ones.' : t >= 2 ? 'They have heard it before. Some of them nod anyway.' : a.killed ? 'Nobody claps. Some of them stay, and that is something.' : 'It was quiet for a moment, and then somebody began to clap.', good < all / 2 ? '' : 'good'); app.news.push(good < all / 2 ? 'Vanguard smiles his way through an apology' : t >= 2 ? `Vanguard apologises. Again. City counts ${Math.ceil(t) + 1}` : a.killed ? `"It was me." Vanguard faces the families of ${a.place}` : `"I did not look." Vanguard apologises for ${a.place}, and means it`, good < all / 2 ? 'neutral' : 'good'); void l;
  }

  // ---------------------------------------------------------------- running
  step(dt) {
    const app = this.app, s = this.s, a = this.acc, p = app.player.pos; if (this.job) { this.job.t -= dt; if (this.job.t <= 0 || app.player.mode !== 'ground' || app.player.speed > 9) { const j = this.job; this.job = null; if (j.t <= 0) j.go(); } } s.clean += dt; if (s.times > 0 && s.clean > 1500) { s.clean = 0; s.times = Math.max(0, s.times - 1); } if (app.titleMode || app.intro?.on) return;
    if ((this._k = (this._k || 0) - dt) < 0) { this._k = 0.5; const h = this.hospital, d = h ? Math.hypot(h.x - p.x, h.z - p.z) : 1e9; if (this.ward && (this.ward.u !== h || d > 90 || h.wrecked || h.gone || !h.state)) this._close(); if (h && !this.ward && d < 60 && h.state && h.todo === -1 && !h.wrecked) this._open(h); else if (this.ward && !this.full) this._fill(); }
    s.wait = Math.max(0, s.wait - dt); if (this.trip && (this.trip.state !== 'open' || this.ward && this._in())) { if (this.trip.state === 'open') this.trip.state = 'done'; this.trip = null; }
    if (a?.m && app.time > a.m.until) { a.m.state = 'over'; a.m = null; } if (!a || app.debug?.noStory && !this.force) return; const age = app.time - a.t; if (age > 2400 && !a.m) { this.acc = null; return; }          /* he let it be: that is all right, and costs nothing */
    if (a.told || settings.apology === 'off' || a.dark || s.wait > 0 || age < 45 || age > 900 || !this.serious) return; const os = app.phone?.os; if (!os || os.call || os.quiet || this._fight(p.x, p.z) || app.appearances?.state !== 'none' || app.home?.asleep || !(app.calm?.can(2) ?? true)) return;
    a.told = true; s.wait = HALF_HOUR; this.sent = (this.sent || 0) + 1; app.calm?.took(2); os.ask('sorry');
  }
  // the people in the beds: the ones he put there first
  _open(h) {
    const app = this.app, w = this.ward = new Ward(app, h), P = app.people, C = app.crowd, a = this.acc; this.full = false; this.tries = 0; this._fill();
    void P; void C; void a; void h; this._staff(h); }
  // Everybody he hurt lies here, up to six. A place in the crowd can be missing for a moment: then somebody far away makes room, and after a few tries the visit counts as done.
  _fill() {
    const app = this.app, w = this.ward, h = w.u, P = app.people, C = app.crowd, a = this.acc, visit = a && !a.seen, open = w.beds.filter(b => !b.sleep).sort((x, y) => x.id - y.id), free = open.length ? open : w.beds, n = Math.min(free.length, visit ? Math.max(1, Math.min(6, Math.round(a.hurt))) : 2), civ = C.civ; if (visit && !a.need) a.need = Math.min(3, Math.max(1, n));
    for (let i = this.sick.length; i < n; i++) { const b = free[i], lie = i % 3 !== 1 && !b.sleep, yaw = lie ? Math.atan2(b.vx - b.lx, b.vz - b.lz) : b.yaw, x = lie ? b.lx : b.x, z = lie ? b.lz : b.z, ag = C._add(h.blk, x, z, yaw, S.SCRIPT, { act: 'sit', char: pick(civ) }); if (!ag) { let far = null, fd = 90; const q = app.player.pos; for (const o of C.list) if (!o.kind && o.state === S.WALK && !o.talk) { const d = Math.hypot(o.x - q.x, o.z - q.z); if (d > fd) { fd = d; far = o; } } if (far) C.remove(far); break; } ag.y = 0.16 + (lie ? 0.6 : 0.2); ag.kind = 'staff'; if (lie) P.play(ag.id, 'fall_back', 0, { time: 99 }); else P.play(ag.id, 'sit', 0, { time: 'random' }); P.place(ag.id, x, ag.y, z, yaw); P.indoor[ag.id] = 1; const s = { ag, lie, done: !!visit && i < (a.bed || 0) }; this.sick.push(s); if (visit && !s.done) this._mark(s, true); }
    if (this.sick.length >= n || ++this.tries > 8) { this.full = true; if (visit) { if (this.sick.length < a.need && this.sick.length) a.need = Math.max(a.bed || 0, Math.min(a.need, this.sick.length)); if (!this.toSee) this._finish(!this.sick.length); this._label(); } }
  }
  _staff(h) {
    const P = this.app.people, C = this.app.crowd, w = this.ward;
    const med = P.chars.findIndex(c => c.id === 'medic_f_01'); this.staff = []; for (const [i, b] of w.beds.filter((_, i) => i % 5 === 2).slice(0, 3).entries()) { const ag = C._add(h.blk, b.vx, b.vz, Math.atan2(b.x - b.vx, b.z - b.vz), S.SCRIPT, { act: ['listen', 'phone_text', 'talk_a'][i], char: med }); if (!ag) continue; ag.y = 0.16; ag.kind = 'staff'; P.place(ag.id, b.vx, 0.16, b.vz, ag.yaw); P.indoor[ag.id] = 1; this.staff.push(ag); }
  }
  _close() { const C = this.app.crowd; for (const s of this.sick) this._mark(s, false); this.full = false; for (const ag of [...this.sick.map(s => s.ag), ...(this.staff || [])]) if (C.list.includes(ag) && this.app.powers.held?.ag !== ag) C.remove(ag); this.sick = []; this.staff = []; this.ward?.gone(); this.ward = null; }
}
