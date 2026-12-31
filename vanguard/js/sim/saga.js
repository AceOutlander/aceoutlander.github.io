// The long story with HALCYON, and what beating them does to the city. Kept in the save (progress.js).
//
//   warned    they come first to talk, once things go wrong. Turn good after that and they become an uneasy ally
//   the fight in three parts (rival.js). Lose, and he may get up again or stay down
//   an ending he picks: finish them, spare them, or humiliate them live on every screen
//   after it  awe (0..100): nothing is left that could stop him. People kneel or hide, the police stay away, soldiers
//             hesitate, and fear does not fade by itself. Good deeds wear it down
//   and still somebody resists: LOW TIDE leaks footage and hides on roofs, the army tries Operation STILLWATER
//   and it is not over: spared or humiliated they come back, stronger, knowing how he fights; finished, another one comes
import * as THREE from 'three/webgpu';
import { vec3 } from 'three/tsl';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { placeName } from '../world/names.js';
import { FOES, WARN, COUNT, ALLY, CHOICE, PACTS, PACTSAY, END, RADIO, TIDE, SAY, HYP } from './sagatext.js';

const V = () => new THREE.Vector3(), pick = a => a[Math.floor(Math.random() * a.length)], cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), num = (x, a, b, or) => Number.isFinite(x) ? cl(x, a, b) : or;
export const MOVES = ['fist', 'heat', 'ram', 'car', 'shock'];
export const RULE = 25, AWE = { finished: 100, humiliated: 100, spared: 45 };
const RETURN = { finished: 600, humiliated: 420, spared: 540 };          // seconds of play until somebody comes
const fresh = () => ({ warned: 0, foe: 0, round: 1, outcome: '', awe: 0, last: '', used: {}, losses: 0, wins: 0, back: 0, ally: 0, good: 0, leak: 70, roof: 190, plan: 400, heard: 0, plans: 0, sins: 0, lied: 0, trust: 80, strikes: 0, heat3: 0, calm: 0, suspect: 0, sorry: 0, why: '', pact: '', mass: 0, pw: 0, mend: 0, asks: 0, done: [] });

export class Saga {
  constructor(app) {
    this.app = app; this.s = fresh(); this.panel = null; this.scene = null; this.react = null; this.op = null; this.nest = null; this.t = 0; this.allyT = 90; this.lastHit = -99; this.said = 0; this.doubt = this.late = 0;
    const d = this.el = document.createElement('div'); d.className = 'hud-ask foe'; app.hud.root.append(d); app.rep.on(ev => this._deed(ev)); app.player.on('land', () => { if (this.rules) this.bow(app.player.pos.x, app.player.pos.z, 36); });
  }
  get foe() { return FOES[this.s.foe] || FOES[0]; }
  get awe() { return this.s.awe; }
  // the city believes that nothing can stop him, and he has not talked it out of that
  get rules() { const r = this.app.rep; return this.s.awe >= RULE && !(r.love >= 60 && r.fear < 30); }
  get floor() { return this.s.awe * 0.75; }                                // fear does not fade below this by itself
  get hesitate() { return this.rules && this.app.time - this.lastHit > 20; }          // nobody fires first
  get busy() { return !!(this.panel || this.scene); }
  // is there anybody the government could send?
  get canSend() { const s = this.s; if (s.pact) return false; return !(s.outcome === 'finished' && s.back > 0) && !(s.outcome === 'peace'); }

  // ---------------------------------------------------------------- the save
  data() { const s = this.s; return { ...s, awe: +s.awe.toFixed(1), back: Math.round(s.back), leak: Math.round(s.leak), heat3: +(s.heat3 || 0).toFixed(2), calm: Math.round(s.calm || 0), roof: Math.round(s.roof), plan: Math.round(s.plan) }; }
  load(d, beat = 0) {
    const s = this.s = fresh(); this.doubt = 270; this.late = 0;          /* back in a city that is still afraid: half a minute, not five */
    if (d && typeof d === 'object') {
      for (const k of ['warned', 'foe', 'round', 'awe', 'losses', 'wins', 'back', 'ally', 'good', 'leak', 'roof', 'plan', 'heard', 'plans', 'broke', 'next', 'sins', 'lied', 'trust', 'suspect', 'sorry', 'strikes', 'heat3', 'calm']) s[k] = num(d[k], 0, k === 'foe' ? FOES.length - 1 : k === 'awe' || k === 'trust' ? 100 : 9999, s[k]); if (typeof d.why === 'string') s.why = d.why.slice(0, 160);
      s.round = Math.max(1, s.round); if (['finished', 'spared', 'humiliated', 'peace'].includes(d.outcome)) s.outcome = d.outcome; if (MOVES.includes(d.last)) s.last = d.last; if (PACTS.some(p => p[4] === d.pact)) s.pact = d.pact; for (const k of ['mass', 'pw', 'mend', 'asks']) s[k] = num(d[k], 0, 99, 0); s.done = (Array.isArray(d.done) ? d.done : []).filter(q => typeof q === 'string').slice(-12).map(q => q.slice(0, 40));
      if (d.sins === undefined && s.warned && !s.wins && !s.losses && this.app.rep.history?.some(h => /killed|crushed|to death|brought down a building/.test(h.why))) s.sins = s.warned === 1 ? 2 : 9;          /* a save from before promises counted: one more is enough */
    } else if (beat > 0) { s.warned = 1; s.outcome = 'spared'; s.wins = 1; s.round = 2; s.last = 'fist'; s.back = 240; }          /* beaten before there was a story: they lived, and they remember it */
  }
  calm() { this.s.awe = 0; this.s.good = 0; if (this.op) this._opEnd('called'); if (this.nest) this._nestEnd(); }
  forget() { this.s = fresh(); }

  // ---------------------------------------------------------------- a question with up to three answers
  // o: { who, text, a: [[button, small print]], t: seconds, def: answer when the time is up, pick(i) }
  ask(o) { this.panel = o; o.left = o.t || 16; o.t = o.left; o.wait = 0.35; const lab = this.app.input.usingPad ? ['◀', '▼', '▶', '▲'] : ['1', '2', '3', '4']; this.el.style.setProperty('--foe', o.css || this.foe.css); this.el.innerHTML = `<div class="q"><b>${o.who}</b>${o.text}</div><div class="a n${o.a.length}">${o.a.map((a, i) => `<button data-i="${i}"><kbd>${lab[i]}</kbd>${a[0]}${a[1] ? `<small>${a[1]}</small>` : ''}</button>`).join('')}</div><i><u></u></i>`; this.el.classList.add('on'); this.app.audio?.ui?.('radio'); }
  close() { this.panel = null; this.el.classList.remove('on'); }
  _panelStep(dt, input) {
    const q = this.panel; if (!q) return; q.left -= dt; q.wait -= dt; const u = this.el.querySelector('u'); if (u) u.style.width = cl(q.left / q.t) * 100 + '%'; if (this.app.phone?.isOpen) return;
    for (let i = 0; i < q.a.length; i++) if (q.wait <= 0 && (input.pressed('opt' + (i + 1)) || input.usingPad && input.pressed(['leftTap', 'down', 'rightTap', 'up'][i]))) { this.close(); q.pick(i); return; } if (q.left <= 0) { this.close(); q.pick(q.def ?? 0); }
  }

  // ---------------------------------------------------------------- what he does counts
  // what he said to them the first time is held against him: warned is 1 when he promised to stop, 2 or 3 when he did not
  _word(ev) {
    const s = this.s; if (!s.warned || s.wins || s.losses || s.broke || this.app.rival.active) return; s.sins += ev.type === EV.BUILDING_DOWN ? 5 : ev.killed || 1; if (s.sins >= (s.warned === 1 ? 3 : 10)) this._enough(s.warned, ev);
  }
  // warned, not one good day since, and the city is still afraid of him: they do not wait for one more body
  _doubt(dt) { const s = this.s, r = this.app.rep; if (!s.warned || s.wins || s.losses || s.broke || s.ally || s.outcome || this.app.rival.active) return; if (s.good > 0 || r.fear < 45 && r.blood < 4) { this.doubt = Math.max(0, this.doubt - dt); return; } if ((this.doubt += dt) > 300) this._enough(2); }
  _enough(why, ev = null) {
    const s = this.s, up = t => t.replace(/^./, c => c.toUpperCase()); this.doubt = 0; s.sins = 0; s.broke = 1; s.lied = why; s.back = 30;
    /* why they are coming, in one line: it is shown when they arrive */
    s.why = ev ? (ev.type === EV.BUILDING_DOWN ? `You brought down a building on ${ev.place}, and ${ev.witnesses} ${ev.witnesses === 1 ? 'person' : 'people'} saw you do it.` : `${up(ev.why || 'People died')} on ${ev.place}, after they warned you.`) : `They warned you, and the city is still afraid of you (Fear ${Math.round(this.app.rep.fear)}).`;
    this.deed = ev ? { place: ev.place, n: ev.witnesses, what: ev.type === EV.BUILDING_DOWN ? 'You brought down a building' : up(ev.why || 'People died') } : null; this.app.hud.toast('Police radio', why === 1 ? 'Something just left the air base, fast. It is coming for you. You gave it your word.' : 'Something just left the air base, fast. The talking is over.', 'radio'); this.app.progress.save();
  }
  _deed(ev) {
    if (ev.theirs) return;          /* the other one did that */
    if (ev.unknown) { if (ev.type === EV.BUILDING_DOWN && this.s.warned && !this.app.rival.on) { this.s.suspect = 1; this.suspT = 0; this.deed = { place: ev.place }; } return; }          /* nobody can say it was him: they can suspect, not know */
    const s = this.s, by = ev.detail?.by, bad = ev.killed && ['punch', 'ram', 'throw', 'laser', 'shockwave', 'grab', 'wreck', 'car'].includes(ev.method) && ev.type !== EV.CRIME_STOPPED || ev.type === EV.BUILDING_DOWN && ev.method !== 'rival' && ev.method !== 'conductor'; if (ev.type === EV.ATTACK_POLICE || ev.type === EV.ATTACK_MILITARY) this.lastHit = this.app.time;
    if (this.s.pact) this._pact(ev);
    if (bad && !ev.witnesses) return;          /* nobody saw it: it is not counted against his word */
    if (bad) { if (ev.type === EV.CIVILIAN_HURT || ev.type === EV.BUILDING_DOWN || ev.type === EV.ATTACK_POLICE) s.good = Math.max(0, s.good - (ev.type === EV.BUILDING_DOWN ? 3 : 2));          /* one bad day does not wipe out every good one */ if (s.awe > 0) s.awe = Math.min(100, s.awe + Math.min(6, 2 * (ev.killed || 1))); if (s.ally || s.outcome === 'peace') this.break(); else this._word(ev); return; }
    if (!ev.witnesses || by) return; const arrest = ev.type === EV.CRIME_STOPPED && !ev.lethal && ['arrest', 'knockout'].includes(ev.method), plane = ev.type === EV.PLANE && /landed|saved/.test(ev.outcome || '');
    if (ev.type !== EV.RESCUE && !arrest && !plane) return; const was = this.rules; s.good += plane ? 3 : 1; if (s.strikes > 0 && (s.ally || s.outcome === 'peace') && this.app.rival.on && this.app.rival.visiting) this.app.rival.eased();          /* a good deed done together takes a strike off */ s.awe = Math.max(0, s.awe - (plane ? 22 : ev.type === EV.RESCUE ? 6 : 5));
    if (was && !this.rules) { this.app.hud.toast('Harrow Bay', 'Somebody on the street looked at you and did not look away. They are not kneeling any more.', ''); this.app.news.push('"He helped my neighbor up." Harrow Bay slowly comes out of hiding', 'good'); }
  }
  // ---- what they agreed on when he let them live. They keep it, whatever breaks by accident. Only many innocent people killed on purpose
  // counts, and even then they send one warning first and give him time.
  _pact(ev) {
    const s = this.s, app = this.app; if (s.pw && (ev.type === EV.RESCUE || ev.type === EV.CRIME_STOPPED && !ev.lethal) && --s.mend <= 0) { s.pw = s.mass = s.mend = 0; app.phone?.os?.text?.('rival', PACTSAY.mended); app.progress.save(); return; }
    if (ev.type !== EV.CIVILIAN_HURT || !ev.killed || ev.duel || ev.detail?.accident || !['punch', 'laser', 'throw', 'grab'].includes(ev.method) || ev.target === 'thug') return; s.mass += ev.killed;
    if (!s.pw && s.mass >= 10) { s.pw = 1; s.mass = 0; s.mend = 3; this.pwT = 120; app.phone?.os?.text?.('rival', PACTSAY.warn); app.hud.toast(app.rival.name, `"${PACTSAY.warn}" Three good deeds make it right.`, 'cold'); app.progress.save(); }
    else if (s.pw && this.pwT <= 0 && s.mass >= 10) { s.pact = ''; s.pw = s.mass = s.mend = 0; s.broke = 1; s.back = 40; s.why = 'You killed many innocent people, after they had kept their word and warned you.'; app.phone?.os?.text?.('rival', PACTSAY.broken); app.hud.toast(app.rival.name, `"${PACTSAY.broken}"`, 'cold'); app.progress.save(); }
  }
  // how it stands between them, for the phone
  get stand() { const s = this.s; return s.outcome === 'finished' ? 'Dead' : s.pw ? 'Warned you. Three good deeds make it right' : s.ally ? 'On your side' : s.pact === 'left' ? 'Left the city. Promised not to come back' : s.pact === 'alone' ? 'In the city. Promised to stay away from you' : s.pact === 'rematch' ? 'Training. Will ask before coming back' : s.pact === 'ally' ? 'Watching what you do. Might fly with you' : s.outcome === 'peace' ? 'At peace with you' : s.warned ? 'Not friends' : 'Never met'; }
  // the four things he can tell them; then(i) when he has chosen
  terms(who, text, then, t = 45) { this.ask({ who, text, a: PACTS.map(p => [p[0], p[1]]), t, def: 0, pick: i => { const s = this.s; s.pact = PACTS[i][4]; s.pw = s.mass = s.mend = s.asks = 0; s.broke = s.sins = s.suspect = 0; this.app.phone?.os?.text?.('rival', PACTS[i][3], { silent: true }); this.app.progress.save(); then(i); } }); }
  // he rings them himself
  ring() {
    const s = this.s, app = this.app, R = app.rival, c = R.name.charAt(0) + R.name.slice(1).toLowerCase(); if (!s.pact || R.on || this.busy) return null; const back = () => { s.pact = 'ally'; s.outcome = 'peace'; s.back = 0; app.progress.save(); };
    this.ask({ who: c + ', on the phone', text: 'You are ringing me. Did something happen?', a: [['Come back', 'They return to the city, at peace with you'], ['Help me', 'They fly with you for a minute'], ['Rematch', 'They come now, to fight'], ['Never mind', 'Everything stays as it is']], t: 25, def: 3, pick: i => {
      if (i === 3) return app.hud.say('Nothing. Forget it.', 'public', 2.4); if (i === 2) { s.pact = 'rematch'; this._rematch(); return; } back(); app.hud.toast(c, `"${PACTSAY.back}"`, 'cold'); if (i === 1) { R.visit('follow'); } } }); return '"...Yes?"';
  }
  _rematch() { const s = this.s; s.pact = ''; s.outcome = ''; s.broke = 0; s.back = 0; s.why = 'You said yes to a rematch.'; this.app.progress.save(); this.app.rival.start(); this.re = true; }
  // one clear line: why they are here
  reason() { const s = this.s, r = this.app.rep, E = this.app.escalation; return s.why || (E.level >= 6 ? 'The government sent them: the threat level is at its highest.' : s.wins ? `They came back for another round: Fear is ${Math.round(r.fear)}, Love is ${Math.round(r.love)}.` : s.losses ? `They beat you once, and the city is still afraid of you (Fear ${Math.round(r.fear)}).` : 'They were sent to stop you.'); }
  /* He is still loved and hardly feared: they do not attack on sight. They land and ask. sure: people saw him do it; otherwise
     they only suspect, and a lie holds. */
  question(sure) {
    const app = this.app, R = app.rival, s = this.s, d = this.deed || {}, place = d.place || 'downtown'; s.suspect = 0; this.suspT = 0; if (!sure) s.why = `A building fell on ${place} and nobody saw who did it. They suspect you.`;
    R.visit('ask', () => {
      app.hud.toast('Why ' + R.name + ' is here', this.reason(), 'cold'); s.why = '';
      this.ask({ who: R.name, text: sure ? `${d.what || 'What you did'} on ${place}. ${d.n ? d.n + (d.n === 1 ? ' person' : ' people') + ' watched you.' : 'People watched you.'} They still love you down there, so I am asking before I do anything else. Why?` : `A building fell on ${place}, and nobody saw who did it. I think it was you. Was it?`,
        a: [['Explain', 'Say what happened'], ['Apologize', 'Promise it stops here'], ['Lie', '"That was not me"'], ['Fight', 'No more talking']], t: 26, def: 1, pick: i => this._answer(i, sure) });
    });
  }
  _answer(i, sure) {
    const app = this.app, R = app.rival, s = this.s, r = app.rep, go = (line, fight) => this._later(2.6, () => { if (!R.talking) return; R.speak(line); this._later(3.4, () => { if (!R.talking) return; if (fight) { s.back = 0; R.turnOn(); } else { s.broke = 0; s.sins = 0; s.back = Math.max(s.back, 300); R.leave(); } app.progress.save(); }); });
    app.hud.say(['It was an accident. I was trying to stop something worse.', 'I am sorry. It will not happen again.', 'That was not me.', 'You came all this way. Let us not waste it.'][i], 'public', 3);
    if (i === 3) return go(pick(SAY.arrive), true);
    if (i === 0) { if (s.good >= 1 || r.love >= 70) { s.warned = s.warned || 1; return go('...I will check every word of that. If it holds, we are done here. If it does not, I come back without questions.'); } return go('That is not an explanation. That is a story you tell yourself.', true); }
    if (i === 1) { s.sorry = (s.sorry || 0) + 1; if (s.sorry <= 2) { s.warned = 1; return go('Then I have your word. I will hold you to it. Do not make me come back.'); } return go('You have been sorry before. I counted.', true); }
    if (!sure) return go('...I cannot prove it. I looked. I will keep looking.');
    return go(`${this.deed?.n || 'Too many'} people watched you do it. Do not lie to me.`, true);
  }
  // they broke something, or hurt somebody: he can say so, out loud
  hypocrite(ev) {
    const app = this.app, R = app.rival; if (this.panel || this.scene || app.time - (this.hypT ?? -99) < 30) return; this.hypT = app.time;
    this.ask({ who: 'Your move', css: '#f0b27a', text: `${ev.why}. They say they came to protect people.`, a: [['Call them a hypocrite', 'Say it where everyone can hear']], t: 8, def: 9, pick: i => {
      if (i !== 0 || !R.fighting) return; app.hud.say(pick(HYP), 'public', 3.2); const w = app.rep.witnessesOf(R.pos.x, R.pos.y, R.pos.z, 90).count; this.s.trust = cl((this.s.trust ?? 80) - (w ? 8 : 3), 0, 100); if (w) app.rep.nudge(1, 0, 'called ' + R.name.charAt(0) + R.name.slice(1).toLowerCase() + ' out in front of everyone');
      this._later(1.6, () => { if (!R.fighting) return; R.speak(pick(SAY.hyp)); if (!['tumble', 'haul', 'seize', 'drop', 'gloat'].includes(R.state)) { R.go('recover'); R.open = 1.6; } }); } });
  }
  get need() { return this.s.outcome === 'humiliated' ? 6 : 3; }
  get turned() { const s = this.s, r = this.app.rep; return s.warned && !s.ally && s.foe === 0 && s.outcome !== 'finished' && s.outcome !== 'peace' && s.good >= this.need && r.love >= 50 && r.fear <= 40; }

  // ---------------------------------------------------------------- they come to talk
  warn(then = null) { const R = this.app.rival, n = this.app.progress.stats.killed; this._after = then; R.visit('warn', () => this._talk(WARN, 0, { count: n > 0 ? COUNT[0](n) : COUNT[1]() }, i => { this.s.warned = 1 + i; this.doubt = 0; R.report('warns'); this.app.progress.save(); if (then) then(); else R.leave(); })); }
  offer() { const R = this.app.rival; R.visit('ally', () => this._talk(ALLY, 0, {}, i => { const s = this.s; s.good = 0; s.awe = Math.min(s.awe, 10); if (ALLY[0].a[i][3] === 1) { s.ally = 1; s.outcome = ''; s.done.push('ally'); R.report('ally'); this.allyT = 200; R.follow(70); } else { s.outcome = 'peace'; s.done.push('peace'); R.report('peace'); R.leave(); } s.back = 0; this.app.progress.save(); })); }
  _talk(list, i, slots, done) {
    const app = this.app, R = app.rival, n = list[i], text = n.q.replace(/\{(\w+)\}/g, (_, k) => slots[k] ?? '').trim(); if (!R.on) return;
    const go = i === list.length - 1 && app.rep.love >= 60 && app.rep.fear < 30 ? [['Tell them to leave', 'For good. No fight']] : []; this.ask({ who: R.name, text, a: [...n.a.map(a => [a[0]]), ...go], t: 20, def: 1, pick: k => { if (k >= n.a.length) { const s = this.s; s.pact = 'left'; s.warned = s.warned || 1; s.broke = s.sins = s.suspect = 0; s.outcome = s.outcome || 'peace'; app.hud.say(PACTS[0][2], 'public', 3); this._later(2.6, () => { if (!R.talking) return; R.speak(PACTS[0][3]); this._later(3.6, () => R.leave()); }); app.progress.save(); return; } const a = n.a[k]; app.hud.say(a[1], 'public', 3.4); app.hero.once(app.hero.first('talk_a', 'present'), 0.2); this._later(2.6, () => { if (!R.talking) return; R.speak(a[2]); this._later(4.6, () => { if (!R.talking) return; if (i + 1 < list.length) this._talk(list, i + 1, slots, done); else done(k); }); }); } });
  }
  _later(t, f) { (this.q || (this.q = [])).push({ t, f }); }
  // he turned on people while they stood beside him
  break() { const s = this.s, R = this.app.rival; if (!s.ally && s.outcome !== 'peace') return; s.ally = 0; s.outcome = ''; s.good = 0; s.back = 0; if (R.active) { R.report('breaks'); R.turnOn(true); } else { s.back = 40; s.broke = 1; } this.app.progress.save(); }

  // ---------------------------------------------------------------- losing
  lost() {
    const R = this.app.rival; this.ask({ who: R.name, text: pick(['Stay down. Please. I am asking you.', 'It is over. Do not make me do that again.', 'You can stop now. Nobody is going to clap.']), a: [['Get up', `Try again from part ${R.stage + 1} of 3`], ['Stay down', 'You lose. They fly off, and the city has seen it']], t: 20, def: 1, pick: i => { if (i === 0) { R.again(); return; } const s = this.s; s.losses++; s.awe = Math.max(0, s.awe - 50); s.good = 0; s.back = 300; s.done.push('lost'); R.report('wins'); R.take(); this.app.escalation.standDown(); this.app.progress.save(); } });
  }

  // ---------------------------------------------------------------- the ending
  choose() { const R = this.app.rival; this.ask({ who: R.name, text: pick(R.T.beaten), a: CHOICE, t: 45, def: 1, pick: i => i === 1 ? this.terms('You let them live', 'What do you tell them?', k => { this.told = k; this.end('spared'); }) : this.end(['finished', 'spared', 'humiliated'][i]) }); }
  end(kind) {
    const app = this.app, R = app.rival, p = app.player; if (this.scene || R.state !== 'beaten') return; this.close(); let dx = p.pos.x - R.pos.x, dz = p.pos.z - R.pos.z, d = Math.hypot(dx, dz); if (d < 0.1) { dx = 1; dz = 0; d = 1; }
    app.powers.held && app.powers._putDown?.(); if (app.phone?.isOpen) app.phone.toggle(); app.airliners.ev && (app.airliners.ev.hush = true);
    // room for both of them, and a side to look at them from
    let a0 = Math.atan2(dx, dz); const C = app.solids; for (let i = 0; i < 12; i++) { const a = a0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.52, g = app.crowd.foot(R.pos.x + Math.sin(a) * 1.3, R.pos.z + Math.cos(a) * 1.3, R.pos.y); if (Math.abs(g - R.pos.y) < 0.35 && !C.raycast(R.pos.x, R.pos.y + 1, R.pos.z, Math.sin(a), 0, Math.cos(a), 1.9, this._r || (this._r = {}))) { a0 = a; break; } }
    const gap = kind === 'humiliated' ? 0.5 : kind === 'finished' ? 1.05 : 1.7, X = R.pos.x + Math.sin(a0) * gap, Z = R.pos.z + Math.cos(a0) * gap; R.yaw = Math.atan2(-Math.sin(a0), -Math.cos(a0));
    this.scene = { kind, t: 0, n: 0, x: X, z: Z, y: app.crowd.foot(X, Z, R.pos.y), yaw: Math.atan2(Math.sin(a0), Math.cos(a0)), a: a0, clip: 'idle_a', from: { ...p.pos } }; R.go('scene'); R.pose = 'kneel'; this._people(R.pos.x, R.pos.z); this._camera(); app.audio?.hush?.(kind === 'finished' ? 9 : 5); this.s.outcome0 = this.s.outcome;
  }
  // the fight has emptied the street. The ones in the doorways come out far enough to see
  _people(x, z) {
    const C = this.app.crowd, So = this.app.solids, y = this.app.rival.pos.y; let n = 0; for (const ag of C.around(x, z, 46)) if (this._free(ag)) { this._still(ag, x, z); n++; }
    for (let i = 0; i < 90 && n < 16; i++) { const a = Math.random() * 6.283, r = 9 + Math.random() * 20, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, g = C.foot(X, Z, y); if (Math.abs(g - y) > 1 || So.boxAt(X, g + 1, Z) || !So.clear(X, g + 1.6, Z, x, y + 1.2, z) || C.around(X, Z, 1.2).length) continue; const ag = C._add(null, X, Z, Math.atan2(x - X, z - Z), S.WALK, {}); if (!ag) break; this._still(ag, x, z); n++; }
  }
  _free(ag) { return !ag.dead && !ag.custody && !ag.victim && !ag.kind && !ag.shop && ![S.DOWN, S.HELD, S.SCRIPT, S.ARRESTED, S.INDOOR].includes(ag.state) && !ag.crossing; }
  _still(ag, x, z, t = 60, act = null) { const P = this.app.people, r = ag.brave; ag.state = S.FROZEN; ag.t = t; ag.speed = 0; ag.crossing = false; ag.cross = null; ag.knelt = false; ag.look = { x, z }; ag.act = act || (r > 0.5 ? 'film' : r > 0.3 ? 'idle_nervous' : 'scared'); ag.filming = ag.act === 'film'; P.play(ag.id, P.hasClip(ag.id, ag.act) ? ag.act : 'idle_nervous', 0.35, { time: 'random' }); }

  _camera() {                                              // from the side with the most room
    const c = this.scene, R = this.app.rival.pos, C = this.app.solids, mx = (c.x + R.x) / 2, mz = (c.z + R.z) / 2, T = this.app.traffic, q = {}; let best = -1; for (const up of [0, 0.75, 1.7]) for (const o of [1.25, -1.25, 1.0, -1.0, 1.6, -1.6, 0.7, -0.7, 2.0, -2.0]) { const a = c.a + o, y = c.y + 1.15, l = Math.hypot(4.2, up), sx = Math.sin(a) * 4.2 / l, sy = up / l, sz = Math.cos(a) * 4.2 / l, h = C.raycast(mx, y, mz, sx, sy, sz, 5, this._r || (this._r = {})); let d = h ? h.t : 5; for (const k of [0, -0.45]) { const v = T.rayHit(mx, y + k, mz, sx, sy, sz, 5, q); if (v) d = Math.min(d, q.t); } const e = Math.max(1.6, Math.min(3.9, d - 0.6)); if (T.reach(mx + sx * e, y + sy * e, mz + sz * e, 1.5)) d -= 2.2; d -= up * 0.35; if (d > best + 0.35) { best = d; c.cam = a; c.up = up; } } c.dist = Math.min(3.9, Math.max(1.6, best + c.up * 0.35 - 0.6)); c.side = Math.sin(c.cam - c.a) > 0 ? 1 : -1;
  }
  camera(cam) {
    const c = this.scene; if (!c) { if (this._held) { this._held = false; this.app.cameraHeld = !!this.app.debug?.held; } return; } const R = this.app.rival.view, up = c.kind === 'humiliated' ? 0.1 : 0; this._held = true; this.app.cameraHeld = true;
    const k = c.t * 0.035, a = c.cam + c.side * (k - 0.1), d = c.dist * (1 - Math.min(0.18, c.t * 0.02)), mx = (c.x + R.x) / 2, mz = (c.z + R.z) / 2; cam.up.set(0, 1, 0); if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } cam.position.set(mx + Math.sin(a) * d, c.y + 1.22 + up + c.up * d / 4.2, mz + Math.cos(a) * d); cam.lookAt(mx, c.y + 1.08 + up, mz);
  }
  _sceneStep(dt) {
    const c = this.scene; if (!c) return; const app = this.app, R = app.rival, p = app.player, T = END[c.kind], at = (n, t, f) => { if (c.n === n && c.t >= t) { c.n++; f(); } }; c.t += dt; const k = cl(c.t / 0.45), e = k * k * (3 - 2 * k);
    p.pos.set(c.from.x + (c.x - c.from.x) * e, c.from.y + (c.y - c.from.y) * e, c.from.z + (c.z - c.from.z) * e); p.vel.set(0, 0, 0); p.speed = 0; p.mode = k < 1 ? 'air' : 'ground'; p.onGround = k >= 1; p.yaw = c.yaw; p.pitch = p.roll = 0; p.stagger = 0; p.slam = null; R.strain = 100; for (const q of app.traffic.near) if (q.mode === 0 && Math.hypot(q.x - c.x, q.z - c.z) < 45) q.v = 0;          /* nobody drives through this */
    if (c.kind === 'finished') {
      at(0, 0.8, () => app.hud.say(pick(T.hero), 'public', 2.6)); at(1, 3.1, () => { app.hero.once('punch_r', 0.06, 1.1); }); at(2, 3.36, () => { const q = R.pos; app.particles.blood(q.x, q.y + 1.0, q.z); app.audio?.punch(q.x, q.y + 1, q.z, 1.7); app.cam.addShake(0.3); R.fall(p.fwd); c.ev = R.report('killed', { killed: 1, method: 'punch' }); this._ending(c, c.ev); }); at(3, 6.4, () => { app.hud.say(T.after, 'public', 2.4); this._over(); });
    } else if (c.kind === 'spared') {
      at(0, 0.7, () => { app.hud.say(this.told >= 0 ? PACTS[this.told][2] : pick(T.hero), 'public', 3); app.hero.once(app.hero.first('present', 'talk_a'), 0.25); }); at(1, 2.8, () => { R.pose = 'up'; }); at(2, 4.4, () => { R.pose = 'stand'; R.speak(this.told >= 0 ? PACTS[this.told][3] : pick(T.foe)); this.told = -1; c.ev = R.report('spared'); this._ending(c, c.ev); }); at(3, 7.6, () => { R.fly = 0; R.go('gone'); }); at(4, 8.6, () => this._over());
    } else {
      at(0, 0.5, () => { c.clip = 'hold_one_hand'; R.pose = 'held'; R.yaw = c.cam + Math.PI - c.side * 0.35; app.hero.once('grab_one_hand', 0.1); app.audio?.punch(R.pos.x, R.pos.y + 1, R.pos.z, 0.6); }); at(1, 1.5, () => { app.hud.say(pick(T.hero), 'public', 3.4); this._live(c); }); at(2, 4.6, () => { R.speak(pick(T.foe)); }); at(3, 5.4, () => { c.ev = R.report('humiliated'); this._ending(c, c.ev); }); at(4, 7.4, () => { app.hud.say(T.after, 'public', 2); }); at(5, 8.8, () => { c.clip = 'idle_a'; R.pose = 'kneel'; R.yaw = Math.atan2(-Math.sin(c.a), -Math.cos(c.a)); app.broadcast.show(null); }); at(6, 10.2, () => { R.fly = 0; R.go('gone'); this._over(); });
      if (c.n > 1 && c.n < 5 && (c.shot = (c.shot || 0) - dt) <= 0) { c.shot = 1.7; this._live(c); }
    }
  }
  // the picture every screen shows: from a phone held by one of the people watching
  _live(c) {
    const app = this.app, R = app.rival.pos, a = c.cam + c.side * 0.35, from = new THREE.Vector3((c.x + R.x) / 2 + Math.sin(a) * 4.4, c.y + 1.6, (c.z + R.z) / 2 + Math.cos(a) * 4.4), target = new THREE.Vector3((c.x + R.x) / 2, c.y + 1.35, (c.z + R.z) / 2);
    if (app.snaps.queue.length < 3) app.snaps.queue.unshift({ from, target, at: app.time, fov: 34, shake: 0.25, kind: 'live', done: img => { if (this.scene === c && c.t < 8.8) { app.broadcast.show({ on: true, img, text: `Live from ${placeName(R.x, R.z).split(' & ')[0]}: Vanguard holds up a beaten ${app.rival.name}` }); c.img = img; } } });
  }
  _over() { this.scene = null; const p = this.app.player; p.prev.copy(p.pos); this.app.cam.yaw = p.yaw; this.app.cam.pitch = -0.08; }

  // it is decided: into the save, the city goes quiet, then it reacts
  _ending(c, ev) {
    const app = this.app, s = this.s, R = app.rival, kind = c.kind; s.outcome = kind; s.wins++; s.round++; s.awe = Math.max(s.awe, AWE[kind]); s.good = 0; s.ally = 0; s.leak = 70; s.roof = 190; s.plan = 400; s.back = RETURN[kind]; if (kind !== 'spared') s.pact = ''; s.done.push(R.name.toLowerCase() + ' ' + kind); if (s.done.length > 12) s.done.shift();
    s.last = MOVES.reduce((a, b) => (R.used[b] || 0) > (R.used[a] || 0) ? b : a); if (kind === 'finished') { s.foe0 = s.foe; } this.react = { kind, t: 0, n: 0, x: R.pos.x, z: R.pos.z, ev }; app.escalation.standDown(); this._photos(ev, kind === 'finished' ? 'rival_killed' : 'rival_' + kind, 6); app.progress.save();
  }
  // the phones that were up: every picture is taken now, from where somebody stands, and posted over the next half minute
  _photos(ev, cat, n) {
    const app = this.app, C = app.crowd, F = app.phone.feed, R = app.rival.pos; void C; const mid = new THREE.Vector3((R.x + app.player.pos.x) / 2, R.y + 1.05, (R.z + app.player.pos.z) / 2), from = app.snaps.vantage(ev, mid, n); let k = 0;
    for (const a of from.slice(0, n)) { const i = k++, f = a, t = mid.clone(), d = f.distanceTo(t); app.snaps.queue.push({ from: f, target: t, at: app.time + 0.35 + i * 0.5, fov: cl(2 * Math.atan((2 + Math.random() * 2) / d) * 57.3, 12, 58), shake: 0.5 + Math.random() * 0.7, kind: 'witness', done: img => F._later(2.5 + i * 3.2 + Math.random() * 2, () => { const text = F._write(F._voiceList(cat, 'P'), F._slots(ev)); if (text) F.post({ ev, cat, author: F._witness(), text, tone: 'bad', image: img, weight: 6 }); }, 5) }); }
  }
  _city(dt) {
    const r = this.react; if (!r) return; r.t += dt; const app = this.app, at = (n, t, f) => { if (r.n === n && r.t >= t) { r.n++; f(); } }, near = (R, f) => { for (const ag of app.crowd.around(r.x, r.z, R).slice()) if (this._free(ag) && Math.hypot(ag.x - r.x, ag.z - r.z) < R) f(ag, Math.hypot(ag.x - r.x, ag.z - r.z)); }, N = app.news, e = { ...r.ev, detail: { ...r.ev.detail } }, foe = app.rival.name;
    at(0, 0.1, () => near(70, ag => this._still(ag, r.x, r.z, 40)));                 // silence
    at(1, r.kind === 'finished' ? 4.2 : 4.6, () => {
      if (r.kind === 'finished') { let s = 0; near(70, (ag, d) => { if (d < 34 && ag.brave < 0.55) this._kneel(ag, 14); else { ag.fx = r.x; ag.fz = r.z; ag.state = S.WALK; app.crowd._flee(ag, 2, Math.random() * 0.8); if (s++ < 4) app.audio?.scream(ag.x, ag.y + 1.5, ag.z, ag); } }); app.crowd.alarm(r.x, r.z, 1, 2); app.traffic.alarm(r.x, r.z, 110, 2); }
      else if (r.kind === 'humiliated') near(70, (ag, d) => { if (d < 48 && ag.brave < 0.8) this._kneel(ag, 16 + Math.random() * 6); else { ag.fx = r.x; ag.fz = r.z; ag.state = S.WALK; app.crowd._flee(ag, 1, Math.random() * 2); } });
      else { near(70, ag => { const b = ag.brave; this._still(ag, r.x, r.z, 7 + Math.random() * 6, b > 0.6 ? 'clap' : b > 0.4 ? 'film' : 'idle_nervous'); }); app.audio?.play?.('applause', r.x, 1.6, r.z, { gain: 0.5, ref: 9 }); }
    });
    at(2, 16, () => N.push({ finished: `Hospitals ask for calm. ${foe} was the last thing between Vanguard and everyone else`, spared: `"He let them stand up." Harrow Bay replays the moment Vanguard spared ${foe}`, humiliated: `Vanguard held ${foe} up to our cameras for nine seconds. We apologise for showing it` }[r.kind], r.kind === 'spared' ? 'neutral' : 'bad', e));
    at(3, 45, () => N.push({ finished: 'Governor: "We will not be sending anyone else. We have no one else"', spared: 'Pentagon silent on why a beaten weapon was allowed to fly away', humiliated: 'Police chief tells officers: "If he lands, look at the ground"' }[r.kind], 'bad', e));
    at(4, 85, () => { N.push({ finished: 'Flowers appear where ' + foe + ' fell. By morning somebody has burned them', spared: 'Opinion: he could have killed them. That is not the same as being good', humiliated: 'Streets empty by nine. Shops hang his picture in the window, "to be safe"' }[r.kind], 'neutral', e); this.react = null; });
  }

  // ---------------------------------------------------------------- the rule
  _kneel(ag, t = 6) { const P = this.app.people; if (!this._free(ag)) return; ag.state = S.FROZEN; ag.speed = 0; ag.t = t + Math.random() * 2; ag.knelt = true; ag.filming = false; ag.look = null; ag.act = 'kneel'; P.play(ag.id, P.hasClip(ag.id, 'kneel') ? 'kneel' : 'cower', 0.45); }
  // he comes down among them: the ones close by go to their knees, the rest find a door
  bow(x, z, r) { let n = 0; for (const ag of this.app.crowd.around(x, z, r).slice()) { const d = Math.hypot(ag.x - x, ag.z - z); if (d > r || ag.knelt || !this._free(ag)) continue; this.meet(ag, d); n++; } if (n > 2 && this.app.time - this.said > 45) { this.said = this.app.time; this.app.audio?.gasp?.(x, 1.6, z); } return n; }
  meet(ag, d) { if (ag.brave < 0.62 && d < 24) return this._kneel(ag); const h = this.app.player.pos; ag.fx = h.x; ag.fz = h.z; if (ag.state === S.FROZEN) ag.state = S.WALK; this.app.crowd._flee(ag, d < 12 ? 2 : 1, Math.random() * 0.5); }

  // ---------------------------------------------------------------- somebody always resists
  _resist(dt) {
    const s = this.s, app = this.app, quiet = !app.rival.active && !this.busy && !app.airliners.ev?.blown && !this.react; if (this.nest) this._nestStep(dt); if (this.op) this._opStep(dt); if (this.leakT > 0 && (this.leakT -= dt) <= 0) app.broadcast.show(null); if (!this.rules || !quiet) return;
    if ((s.leak -= dt) <= 0) { s.leak = 210 + Math.random() * 60; this.leak(); } if (!this.nest && (s.roof -= dt) <= 0) { s.roof = this._nestStart() ? 420 : 20; } if (!this.op && app.escalation.level <= 3 && (s.plan -= dt) <= 0) { s.plan = this._opStart() ? 600 + 240 * s.plans : 15; }
  }
  // LOW TIDE takes over the screens with something that somebody filmed
  leak() {
    const app = this.app, E = app.log.events.filter(e => e.snapshot && (e.killed || e.type === EV.RIVAL || e.type === EV.BUILDING_DOWN || e.type === EV.CIVILIAN_HURT)), src = E[E.length - 1], text = pick(TIDE.leak), p = app.player.pos;
    app.broadcast.show({ on: true, img: src?.snapshot || null, text, outlet: TIDE.who }); this.leakT = 9; const ev = app.log.add({ type: 'lowtide', outcome: 'leak', pos: src?.pos || { x: p.x, y: p.y, z: p.z }, place: src?.place || placeName(p.x, p.z), witnesses: 60, filmed: 1, detail: { text } }); if (src) ev.snapshot = src.snapshot; app.rep.nudge(-2, -3, 'LOW TIDE took over the screens'); app.hud.toast('LOW TIDE', 'Every screen in the city just cut to somebody else\'s footage.', 'radio'); return ev;
  }
  // three of them on a roof with a transmitter
  _nestStart() {
    const app = this.app, p = app.player.pos, C = app.solids, B = app.buildings.list.filter(b => { const d = Math.hypot(b.x - p.x, b.z - p.z); return !b.down && !b.immune && b.height > 16 && b.height < 60 && d > 90 && d < 420 && Math.min(b.w, b.d) > 13; }); for (let i = 0; i < 12 && B.length; i++) {
      const b = pick(B), v = b.volumes[b.volumes.length - 1], w = Math.min(v?.w || b.w, b.w), D = Math.min(v?.d || b.d, b.d), x = b.x + w * 0.18, z = b.z + D * 0.18, top = (o, q) => { const h = C.raycast(x + o, b.height + 14, z + q, 0, -1, 0, 40, this._r2 || (this._r2 = {})); return h ? h.y : -1; }, y = top(0, 0); if (y < 12 || [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1.6, 1.6], [-1.6, -1.6]].some(o => Math.abs(top(...o) - y) > 0.12)) continue;
      const g = this.mast || (this.mast = this._mast()); g.position.set(x, y, z); g.visible = true; const cast = []; for (const [ox, oz, act] of [[1.2, 0.2, 'phone_talk'], [-0.9, 0.9, 'talk_angry'], [0.2, -1.3, 'film']]) { const a = app.crowd._add(null, x + ox, z + oz, Math.atan2(-ox, -oz), S.SCRIPT, {}); if (!a) continue; a.y = y; a.kind = 'tide'; a.act = act; app.people.play(a.id, app.people.hasClip(a.id, act) ? act : 'idle_a', 0, { time: 'random' }); cast.push(a); }
      const m = { id: 'tide' + Math.round(app.time), kind: 'visit', what: 'LOW TIDE transmitter', on: () => this.nest?.m === m && this.nest.state !== 'over', place: placeName(x, z), pos: { x, y: y + 1.5, z }, state: 'open', t: app.time, until: app.time + 260, saved: 0, postAt: 0 }; app.missions.list.push(m); this.nest = { b, x, y, z, cast, m, t: 0, state: 'on' }; app.hud.toast('Police radio', `We have a pirate signal from a roof near ${m.place}. We are not going up there. Just telling you.`, 'radio'); return true;
    } return false;
  }
  _mast() { const g = new THREE.Group(), m = this.app.custody.cuffs.material, add = (geo, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; add(new THREE.CylinderGeometry(0.035, 0.05, 3.4, 8), 0, 1.7, 0); for (const y of [2.2, 2.6, 3.0]) add(new THREE.BoxGeometry(0.9 - (y - 2.2) * 0.4, 0.025, 0.025), 0, y, 0); add(new THREE.BoxGeometry(0.62, 0.5, 0.42), 0.35, 0.25, 0.3); add(new THREE.BoxGeometry(0.5, 0.36, 0.36), -0.35, 0.18, 0.25); for (let i = 0; i < 3; i++) { const l = add(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), Math.sin(i * 2.09) * 0.36, 0.65, Math.cos(i * 2.09) * 0.36); l.rotation.set(Math.cos(i * 2.09) * -0.5, 0, Math.sin(i * 2.09) * 0.5); } this.app.gfx.scene.add(g); return g; }
  _nestStep(dt) {
    const n = this.nest, app = this.app, p = app.player, P = app.people, d = Math.hypot(p.pos.x - n.x, p.pos.z - n.z), dy = Math.abs(p.pos.y - n.y); n.t += dt; const hurt = n.cast.some(a => a.state === S.DOWN || a.state === S.HELD);
    if (n.state === 'on') {
      if (hurt || n.b.down) { this._nestDone('crushed', true); return; } if (n.t > 260) { n.m.state = 'failed'; this.s.leak = Math.min(this.s.leak, 5); this._nestEnd(); return; }
      if (d < 7 && dy < 4 && p.speed < 9 && !this.panel) { n.state = 'talk'; n.m.state = 'active'; for (const a of n.cast) { a.yaw = Math.atan2(p.pos.x - a.x, p.pos.z - a.z); P.play(a.id, a.brave > 0.5 ? 'idle_angry' : 'hands_up', 0.3); } this.ask({ who: TIDE.who, text: TIDE.q, css: '#f0b27a', a: TIDE.a.map(a => [a[0]]), t: 22, def: 1, pick: i => { app.hud.say(TIDE.a[i][1], 'public', 3); this._later(2.4, () => app.hud.toast(TIDE.who, TIDE.a[i][2], '')); this._nestDone(['crushed', 'heard', 'jailed'][i]); } }); }
    } else if (n.state === 'talk') { if (hurt) { this.close(); this._nestDone('crushed', true); } else if (d > 30 && this.panel) { this.close(); n.state = 'on'; } } else if (n.t > n.end && (d > 60 || n.t > n.end + 40)) this._nestEnd();
  }
  _nestDone(how, hurt = false) {
    const n = this.nest, s = this.s, app = this.app, P = app.people; n.state = 'over'; n.end = n.t + 20; n.m.state = 'done'; s.heard = how === 'heard' ? 1 : 0; s.done.push('low tide ' + how); s.leak = how === 'heard' ? 900 : how === 'jailed' ? 480 : 560; s.roof = 540;
    if (how === 'crushed') { this.mast.visible = false; app.particles.sparks(n.x, n.y + 1.6, n.z, 0, 1, 0, 40, [1, 0.6, 0.2]); app.particles.dustBurst(n.x, n.y + 0.5, n.z, 0, 1, 0, 0.8, [0.3, 0.3, 0.3], 8); app.audio?.play('energy_hit', n.x, n.y + 1, n.z, { gain: 0.7, ref: 12 }); s.awe = Math.min(100, s.awe + 6); if (!hurt) app.rep.nudge(-3, 4, 'destroyed LOW TIDE\'s transmitter'); } else if (how === 'heard') { s.awe = Math.max(0, s.awe - 18); app.rep.nudge(5, -8, 'let LOW TIDE speak'); } else { s.awe = Math.min(100, s.awe + 2); app.rep.nudge(-2, 2, 'had LOW TIDE arrested'); }
    for (const a of n.cast) if (a.state === S.SCRIPT) P.play(a.id, how === 'heard' ? (a.act === 'film' ? 'film' : 'talk_a') : how === 'jailed' ? 'kneel_arrest' : 'cower', 0.3); app.log.add({ type: 'lowtide', outcome: how, pos: { x: n.x, y: n.y, z: n.z }, place: n.m.place, witnesses: 3, filmed: 1, detail: {} }); app.news.push({ crushed: 'Pirate broadcaster LOW TIDE goes silent after Vanguard visits a roof', heard: 'LOW TIDE airs eleven minutes with Vanguard. He mostly listens', jailed: 'Three arrested over pirate broadcasts. Hundreds wait outside the court' }[how], how === 'heard' ? 'good' : 'bad'); app.progress.save();
  }
  _nestEnd() { const n = this.nest; if (!n) return; if (n.state === 'talk') this.close(); for (const a of n.cast) if (this.app.crowd.byPerson.has(a.id) && a.state !== S.DOWN && a.state !== S.HELD) this.app.crowd.remove(a); if (this.mast) this.mast.visible = false; if (n.m.state === 'open' || n.m.state === 'active') this.app.missions._end(n.m, 'failed'); this.nest = null; }

  // Operation STILLWATER: three trucks whose beams take the strength out of him
  _opStart() {
    const app = this.app, F = app.forces, net = app.traffic.net, p = app.player.pos, near = net.nodeNear(p.x, p.z); if (!near || Math.hypot(near.x - p.x, near.z - p.z) > 150) return false; const seen = new Set([near]), q = [near], ok = []; while (q.length) { const n = q.shift(); for (const l of Object.values(n.out)) { const o = l.b; if (!o || l.h || l.outer || seen.has(o) || Math.hypot(o.x - p.x, o.z - p.z) > 260) continue; seen.add(o); q.push(o); const d = Math.hypot(o.x - p.x, o.z - p.z); if (d > 55) ok.push({ n: o, d, a: Math.atan2(o.x - p.x, o.z - p.z) }); } } if (ok.length < 3) return false;
    const got = []; for (let i = 0; i < 3; i++) { const free = ok.filter(o => !got.includes(o) && got.every(g => Math.hypot(g.n.x - o.n.x, g.n.z - o.n.z) > 60)).sort((a, b) => a.d - b.d); if (!free.length) return false; got.push(free[Math.floor(Math.random() * Math.min(3, free.length))]); }
    const units = []; for (const g of got) { const l = Object.values(g.n.in).find(l => l.a && !l.h && !l.outer), a = l ? l.a : near, yaw = Math.atan2(g.n.x - a.x, g.n.z - a.z), u = F._spawn('apc', { x: g.n.x - Math.sin(yaw) * 26, z: g.n.z - Math.cos(yaw) * 26, yaw }); if (!u) continue; u.own = true; u.op = true; u.c.hp = 190; const m = { id: 'op' + units.length + Math.round(app.time), kind: 'visit', what: 'STILLWATER emitter', on: () => !!this.op?.units.some(q => q.m === m && !q.dead), place: placeName(g.n.x, g.n.z), pos: { x: g.n.x, y: 3, z: g.n.z }, state: 'open', t: app.time, until: app.time + 999, saved: 0, postAt: 0 }; app.missions.list.push(m); units.push({ u, m, dead: false }); } if (!units.length) return false;
    this.op = { units, t: 0, drain: 0, state: 'on' }; this.s.plans++; app.hud.toast('STILLWATER', 'Three emitters around you. Whatever that light is, it is taking the strength out of you. Destroy them.', 'radio'); app.hud.toast('Army radio', 'Emitters hot. Keep him in the light. Do not fire unless he does.', 'radio'); app.log.add({ type: 'stillwater', outcome: 'starts', pos: { ...p }, place: placeName(p.x, p.z), witnesses: 40, filmed: 1, detail: {} }); app.news.push('Army cordon closes around Vanguard. A leaked order calls it "Operation STILLWATER"', 'bad', { x: p.x, z: p.z }); app.escalation.newsT = 90; return true;
  }
  _opStep(dt) {
    const o = this.op, app = this.app, p = app.player; o.t += dt; let live = 0, lit = 0, far = 1e9; const rays = this._rays(); rays.count = 0;
    for (const e of o.units) { const c = e.u.c; if (!e.dead && (c.dead || e.u.out || c.burnt >= 1 || !app.forces.units.includes(e.u))) { e.dead = true; e.m.state = 'done'; app.audio?.play('energy_hit', c.x, 2, c.z, { gain: 1, ref: 25 }); app.hud.toast('STILLWATER', `Emitter down. ${o.units.filter(q => !q.dead).length} left.`, 'radio'); } if (e.dead) continue; live++; e.m.pos.x = c.x; e.m.pos.z = c.z; e.m.pos.y = 2; const dx = p.pos.x - c.x, dy = p.pos.y + 1.1 - c.y - 3, dz = p.pos.z - c.z, d = Math.hypot(dx, dy, dz); far = Math.min(far, d); if (d < 190 && app.solids.clear(c.x, c.y + 3, c.z, p.pos.x, p.pos.y + 1.1, p.pos.z)) { lit++; this._ray1(rays, c.x, c.y + 3, c.z, dx, dy, dz, d); } }
    rays.instanceMatrix.needsUpdate = true; o.drain = cl(o.drain + dt * (lit ? 2.6 + lit * 1.5 : -5), 0, 100); o.lit = lit; const top = 420 - o.drain * 3.7; if (p.speed > top) p.vel.multiplyScalar(1 - Math.min(0.5, dt * 5)); if (lit && Math.random() < dt * 6) app.hero.flinch?.(0.15);
    this._bar(`<div class="q"><b>Operation STILLWATER</b>${live} ${live === 1 ? 'emitter' : 'emitters'} left${lit ? ` · ${lit} on you` : ''}. Strength</div><i><u style="width:${100 - o.drain}%"></u></i>`);
    if (!live) return this._opEnd('broken'); if (o.drain >= 100) return this._opEnd('worked'); if (far > 700 || o.t > 200) return this._opEnd('ran');
  }
  _rays() { if (this.rays) return this.rays; const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(0.35, 1.8, 6); m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; m.fog = false; const r = this.rays = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 1), m, 3); r.count = 0; r.frustumCulled = false; r.name = 'stillwater'; this.app.gfx.scene.add(r); return r; }
  _ray1(r, x, y, z, dx, dy, dz, d) { const M = this._m || (this._m = new THREE.Matrix4()), q = this._q || (this._q = new THREE.Quaternion()); q.setFromUnitVectors(V().set(0, 0, 1), V().set(dx / d, dy / d, dz / d)); M.compose(V().set(x + dx / 2, y + dy / 2, z + dz / 2), q, V().set(1, 1, d)); r.setMatrixAt(r.count++, M); }
  _bar(html) { const b = this.bar || (this.bar = Object.assign(document.createElement('div'), { className: 'hud-ask bar' })); if (!b.parentNode) this.app.hud.root.append(b); if (html) { b.innerHTML = html; b.classList.add('on'); } else b.classList.remove('on'); }
  _opEnd(how) {
    const o = this.op, app = this.app, s = this.s, p = app.player.pos; if (!o) return; this.op = null; this._bar(''); if (this.rays) this.rays.count = 0; for (const e of o.units) { if (e.m.state === 'open' || e.m.state === 'active') e.m.state = how === 'broken' ? 'done' : 'failed'; e.u.own = false; } if (how === 'called') return; s.done.push('stillwater ' + how);
    if (how === 'broken') { s.awe = Math.min(100, s.awe + 10); app.rep.nudge(-1, 6, 'broke Operation STILLWATER'); app.news.push('Operation STILLWATER ends in burning trucks. "That was the plan," says a general', 'bad', { x: p.x, z: p.z }); } else if (how === 'worked') { s.awe = Math.max(0, s.awe - 40); app.rep.nudge(1, -14, 'brought down by Operation STILLWATER'); app.player.stagger = 3.5; app.player.vel.y -= 25; app.news.push('IT WORKS. Vanguard falls out of the sky as Operation STILLWATER holds for ten full seconds', 'neutral', { x: p.x, z: p.z }); app.hud.say('What... did you do to me?', 'public', 3); } else { s.awe = Math.max(0, s.awe - 12); app.rep.nudge(0, -6, 'fled from Operation STILLWATER'); app.news.push('Vanguard runs from Army trucks. Nobody has seen him run before', 'neutral', { x: p.x, z: p.z }); }
    app.log.add({ type: 'stillwater', outcome: how, pos: { x: p.x, y: p.y, z: p.z }, place: placeName(p.x, p.z), witnesses: 40, filmed: 2, detail: {} }); app.progress.save();
  }

  // ---------------------------------------------------------------- every step
  step(dt, input) {
    const app = this.app, s = this.s, R = app.rival, E = app.escalation; this.t += dt; if (this.q) for (let i = this.q.length - 1; i >= 0; i--) if ((this.q[i].t -= dt) <= 0) this.q.splice(i, 1)[0].f();
    this._panelStep(dt, input); this._sceneStep(dt); this._city(dt); if (!app.playing || app.titleMode || app.intro?.on || app.debug?.noStory) return; if (s.awe > 0) s.awe = Math.max(0, s.awe - dt * 0.006); this._resist(dt); this._doubt(dt);
    if (s.back > 0) s.back -= dt; if (R.rest > 0) R.rest -= dt; this.allyT -= dt; if (R.active || this.busy || this.react || app.powers.held?.kind === 'plane' || app.bigs.live.length || app.conductor?.busy || app.powers.held?.kind === 'big' || app.airliners.ev?.blown || (R.rest || 0) > 0 || this.op || this.nest?.state === 'talk') return;
    if (this.pwT > 0) this.pwT -= dt;
    if (s.pact) {          /* they gave their word: nobody comes on their own account */
      if (s.pact === 'ally' && s.good >= 2 && app.rep.love >= 50 && app.rep.fear <= 45 && E.level <= 1 && s.back <= 480) { s.pact = ''; return this.offer(); }
      if (s.pact === 'rematch' && s.back <= 0 && s.asks < 3 && E.level <= 1 && !app.crimes.active.length) { s.asks++; s.back = 900; const c = R.name.charAt(0) + R.name.slice(1).toLowerCase(); app.phone?.os?.text?.('rival', PACTSAY.rematch[s.asks % 2], { silent: true }); this.ask({ who: c + ', on the phone', text: PACTSAY.rematch[s.asks % 2], a: [['Yes', 'They come now'], ['Not now', 'They ask again another day'], ['Never', 'They stay away for good']], t: 30, def: 1, pick: i => { if (i === 0) this._rematch(); else if (i === 2) { s.pact = 'left'; app.progress.save(); } } }); }
      return;
    }
    if (s.outcome === 'spared' && !s.ally && E.level <= 1 && !app.crimes.active.length && (this.oldT = (this.oldT || 0) + dt) > 45) { this.oldT = 0; const c = R.name.charAt(0) + R.name.slice(1).toLowerCase(); return this.terms(c + ', on the phone', 'You let me live, and never said what you want from me. So I am asking.', i => app.hud.toast(c, `"${PACTS[i][3]}"`, 'cold')); }          /* spared before there was a choice: asked once */
    if (this.turned && E.level <= 1) return this.offer(); if (s.ally && this.allyT <= 0 && E.level <= 1) { this.allyT = 210 + Math.random() * 80; return R.visit('follow'); }
    /* they do not come back on a timer alone: after a fight they need a reason he gave them */
    const r = app.rep, cause = r.fear >= 30 || r.love < 50 || r.blood >= 3 || E.level >= 3;
    if (s.suspect && s.warned && !s.ally && s.outcome !== 'peace' && s.back <= 0 && E.level < 3 && (this.suspT = (this.suspT || 0) + dt) > 25) return this.question(false);
    const grave = this.canSend && s.warned && s.back <= 0 && (r.blood >= 7 || r.fear >= 66 && r.love < 38), due = grave || (s.broke || (s.wins > 0 || s.losses > 0 && app.rep.fear > 35) && cause) && !s.ally && s.outcome !== 'peace' && s.back <= 0 && (s.broke || app.crimes.active.length === 0 || (this.late += dt) > 40);          /* there is nearly always a crime somewhere: wait a little for a quiet moment, not for ever */
    if (!s.warned && (E.level >= 3 || app.rep.blood >= 4 || app.rep.fear >= 45)) return this.warn(null); if (!due) return; this.late = 0; if (!grave && r.love > 60 && r.fear < 20) { s.back = 90; return this.question(true); }          /* loved and not feared: they land and talk first */ if (s.outcome === 'finished' && s.back <= 0) { s.foe = Math.min(FOES.length - 1, s.foe + 1); s.outcome = ''; s.next = 1; } s.broke = 0; if (grave && s.ally) return this.break(); R.start();
  }
}
