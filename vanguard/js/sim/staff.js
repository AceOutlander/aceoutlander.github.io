// The people who work for him: eight jobs, two applicants for each. Everyone has a wage, a character, a place where they
// stand (his home or the Fortress) and something they really do. They can be thanked, paid extra, moved and dismissed, and they
// leave by themselves when he behaves in a way they cannot live with, or when the wages do not come.
import { DOWN } from '../world/downstairs.js';
import { PSTATE as S } from './crowd.js';
import { DISTRICTS } from '../world/city.js';

const pick = a => a[Math.floor(Math.random() * a.length)], cl = (v, a, b) => Math.max(a, Math.min(b, v)), num = (x, a, b, or) => Number.isFinite(x) ? cl(x, a, b) : or;
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
export const PAYDAY = 300;

// what each character likes and cannot stand. harm: how much it counts when he hurts people; each payday also brings `pay`
export const TRAITS = {
  proud: { name: 'Proud', text: 'Does everything right and expects to be told so. Sulks when nobody says thank you.', harm: 1, pay: -5 },
  nervous: { name: 'Nervous', text: 'Good at the job, bad at sirens. Hates it when the army is after you.', harm: 1, pay: 2 },
  dark: { name: 'Cold', text: 'Does not mind what you do to people. Gets bored when everybody loves you.', harm: -0.25, pay: 0 },
  loyal: { name: 'Loyal', text: 'Would forgive you almost anything. Almost.', harm: 0.4, pay: 3 },
  greedy: { name: 'Greedy', text: 'Asks for more money every few paydays. Works very hard for it.', harm: 0.5, pay: 1 },
  moral: { name: 'Decent', text: 'Took the job to help people. Leaves if you hurt them.', harm: 2, pay: 2 },
};
export const ROLES = [
  { id: 'assistant', name: 'Assistant', col: '#e9b24a', does: k => `Sponsor jobs give you ${Math.round(100 * k)} % more time, and you hear about trouble elsewhere in the city`, spot: 'map' },
  { id: 'publicist', name: 'Publicist', col: '#ff7eb6', does: k => `You lose ${Math.round(30 * k)} % less Love, and a statement wins back up to ${Math.round(6 * k)} of what a bad day cost`, spot: 'record' },
  { id: 'lawyer', name: 'Lawyer', col: '#9bb0c9', does: k => `Police and army lose interest ${Math.round(50 * k)} % sooner, and leaving a contract costs ${Math.round(70 * k)} % less`, spot: 'throne' },
  { id: 'pilot', name: 'Pilot', col: '#6fa8dc', does: k => `Flies you anywhere in the city, once every ${k > 0.8 ? 'minute' : 'two minutes'}`, spot: 'hangar' },
  { id: 'engineer', name: 'Engineer', col: '#ff9a4a', does: k => `Suit work costs ${Math.round(20 * k)} % less, the Fortress ${Math.round(10 * k)} % less, and your guard comes back ${Math.round(40 * k)} % faster`, spot: 'lab' },
  { id: 'medic', name: 'Medic', col: '#58c27a', does: k => `A team follows you and helps an injured person near you every ${Math.round(24 / k)} seconds`, spot: 'medbay' },
  { id: 'security', name: 'Security', col: '#7f8a99', does: k => `Every criminal you hand over alive pays ${usd(700 * k)}, and the Fortress is better defended`, spot: 'gate' },
  { id: 'housekeeper', name: 'Housekeeper', col: '#c9a45c', does: k => `A night at home rests you for ${Math.round(10 + 6 * k)} minutes instead of 10, and there is breakfast`, spot: 'arena' },
];
export const role = id => ROLES.find(r => r.id === id);
// id, name, job, wage each payday, how good (1 = best), character, body, a line about them, what they say (good mood, bad mood), how they leave
export const PEOPLE = [
  { id: 'iris', name: 'Iris Kettle', role: 'assistant', wage: 1500, k: 1, trait: 'proud', char: 'st_iris', alt: 'biz_f_red', bio: 'Ran the office of three mayors. None of them noticed.', up: ['"Your four o\'clock is a burning building. I moved the lunch."', '"I answered eleven hundred letters today. You are very kind in them."'], down: ['"No, no. It is fine. I only did all of it."', '"I will put your thank-you in the diary. It has never been used."'], bye: 'I have left the diary on the desk. You will find it is quite empty of thanks.' },
  { id: 'dexter', name: 'Dexter Pym', role: 'assistant', wage: 800, k: 0.6, trait: 'nervous', char: 'st_dexter', alt: 'biz_m_check', bio: 'First real job. Colour-codes everything, including lunch.', up: ['"I made a spreadsheet of the city. It has a tab for you."', '"Somebody rang. I said you were flying. It was true!"'], down: ['"Is that a siren? Is that one for us?"', '"My mother asked if this is safe. I said yes. I lied to my mother."'], bye: 'Sorry. I cannot do the tanks. The phones, yes. Not the tanks.' },
  { id: 'coral', name: 'Coral Vane', role: 'publicist', wage: 2600, k: 1, trait: 'dark', char: 'st_coral', alt: 'civ_f_dress', bio: 'Made a landslide look like a gift to hikers.', up: ['"They hate you in the north. Hate is attention. I can work with attention."', '"You broke a street. I am calling it urban renewal."'], down: ['"Everybody loves you. There is nothing for me to do. It is unbearable."', '"Another kitten. Wonderful. I went to university."'], bye: 'Nobody needs a publicist for a saint. Call me when you do something interesting.' },
  { id: 'toby', name: 'Toby Marsh', role: 'publicist', wage: 1400, k: 0.6, trait: 'loyal', char: 'st_toby', alt: 'civ_m_polo', bio: 'Started your first fan page. Still pays for it himself.', up: ['"I told the paper you were humble. Were you? I said you were."', '"The bakery named a bun after you. It is a good bun."'], down: ['"I can explain most of it. Not the last bit."', '"I keep telling them that was not the real you."'], bye: 'I believed in you longer than anyone. I just cannot say it out loud any more.' },
  { id: 'rook', name: 'Augustin Rook', role: 'lawyer', wage: 3000, k: 1, trait: 'greedy', char: 'st_rook', alt: 'biz_m_navy', bio: 'Has never lost a case. Has never sent a small bill.', up: ['"The city dropped it. I sent them flowers and an invoice."', '"Technically, the street hit you."'], down: ['"I charge by the minute. This is a minute."', '"My fee has not kept up with your week."'], bye: 'A better offer came in. It was not hard to beat.' },
  { id: 'nell', name: 'Nell Harbour', role: 'lawyer', wage: 1600, k: 0.6, trait: 'moral', char: 'st_nell', alt: 'civ_f_skirt', bio: 'Worked for free for ten years. Believes you are worth defending.', up: ['"I read the file. You did the right thing. That makes my job so easy."', '"The judge asked for a photo of you. For her son, she said."'], down: ['"I can defend a mistake. I will not defend a habit."', '"I met the family today. You should have been there, not me."'], bye: 'I read the names of the people you hurt. I will not be standing next to you when they are read out in court.' },
  { id: 'ada', name: 'Ada Torvik', role: 'pilot', wage: 2400, k: 1, trait: 'proud', char: 'st_ada', alt: 'civ_f_denim', bio: 'Landed a jet on a motorway. In the slow lane, she points out.', up: ['"Wheels up in thirty seconds. Twenty, if you stop talking."', '"You fly well. For somebody without instruments."'], down: ['"Another perfect landing. In case anybody was counting."', '"I could be flying people who say thank you."'], bye: 'Four hundred perfect landings and not one word. Fly yourself.' },
  { id: 'cole', name: 'Cole Penhallow', role: 'pilot', wage: 1300, k: 0.5, trait: 'loyal', char: 'st_cole', alt: 'soldier_m_03', bio: 'Crop dusters, rescue flights, one film. Do not ask about the film.', up: ['"She rattles, but she loves you."', '"I have never crashed. I have landed early."'], down: ['"I flew over it. What you did. It looks bigger from up there."', '"I am still here. That is all I have got today."'], bye: 'I have flown through worse. I have not flown for worse. Take care of yourself.' },
  { id: 'imke', name: 'Imke Sorrel', role: 'engineer', wage: 2800, k: 1, trait: 'greedy', char: 'st_imke', alt: 'civ_f_purple', bio: 'Builds satellites. Calls your suit "a nice little project".', up: ['"I made the seams quieter. You are welcome. It is on the bill."', '"Hit something hard and come back. I want to see what bends."'], down: ['"The people who build satellites pay better. And they do not get blood on them."', '"I quoted you a price. You heard a joke."'], bye: 'The satellite people doubled it. I took the good screwdriver.' },
  { id: 'fitz', name: 'Fitz Obando', role: 'engineer', wage: 1500, k: 0.6, trait: 'nervous', char: 'st_fitz', alt: 'civ_m_denim', bio: 'Fixes lifts, suits and, once, a submarine. Wears two pairs of gloves.', up: ['"It only sparked once! That is my best week."', '"I tested it on a melon. The melon was fine. Mostly."'], down: ['"If the army shoots at you, does it also shoot at the workshop?"', '"I heard helicopters. I hid in the cupboard. It is a good cupboard."'], bye: 'I am going back to lifts. Lifts do not get shelled.' },
  { id: 'hale', name: 'Dr. Yusuf Hale', role: 'medic', wage: 2500, k: 1, trait: 'moral', char: 'st_hale', alt: 'civ_m_shirt', bio: 'Twenty years in the emergency room. Keeps count of the ones who walked out.', up: ['"Six walked home today. That is a good day. Do that again."', '"You bring them in alive. I will do the rest."'], down: ['"I am treating people you put there. We both know it."', '"I signed up to follow you, not to clean up after you."'], bye: 'I took an oath. It is the opposite of what I saw you do.' },
  { id: 'bea', name: 'Bea Lindqvist', role: 'medic', wage: 1200, k: 0.6, trait: 'loyal', char: 'st_bea', alt: 'medic_f_01', bio: 'Drives the ambulance like it owes her money.', up: ['"Plaster, biscuit, home. Works on nearly everyone."', '"An old man told me you carried his dog too. I nearly crashed."'], down: ['"I ran out of bandages. We should talk about why."', '"I tell them it was an accident. It was, was it not?"'], bye: 'I said I would stay as long as I could look at them and say you meant well. I cannot say it now.' },
  { id: 'rox', name: 'Roxane Stroud', role: 'security', wage: 2200, k: 1, trait: 'dark', char: 'st_rox', alt: 'biz_f_black', bio: 'Guarded a president. Will not say which one, or whether it went well.', up: ['"Two men looked at the building. They do not look at it any more."', '"Fear keeps doors shut. I approve of your work."'], down: ['"A child brought you flowers. I had to search the flowers."', '"I guard dangerous people. When does that start?"'], bye: 'You do not need security. You need a florist.' },
  { id: 'benno', name: 'Benno Krall', role: 'security', wage: 1200, k: 0.6, trait: 'loyal', char: 'st_benno', alt: 'police_m_vest', bio: 'Night doorman at the Bowl for eleven years. Knows every face in the city.', up: ['"Quiet night, boss. I fed the pigeon."', '"Nobody gets past me. Except the pigeon."'], down: ['"I had to turn away a mother today. She had questions. So do I."', '"I stand at the door. Lately I stand facing in."'], bye: 'I have stood by worse men. They paid less, and slept better. Goodbye, boss.' },
  { id: 'odile', name: 'Odile Fennimore', role: 'housekeeper', wage: 900, k: 1, trait: 'proud', char: 'st_odile', alt: 'civ_f_skirt', bio: 'Three embassies, one palace. Irons newspapers.', up: ['"The cape is pressed. Kindly stop flying it through smoke."', '"I found a bullet in the wash. I have polished it."'], down: ['"Soot on the marble. Again. I am sure I imagined the word please."', '"The silver shines, the glass shines. One wonders who for."'], bye: 'The house is spotless. Do try to deserve the next person.' },
  { id: 'jonah', name: 'Jonah Quill', role: 'housekeeper', wage: 500, k: 0.6, trait: 'nervous', char: 'st_jonah', alt: 'civ_m_track', bio: 'Cooks very well. Cleans when somebody is watching.', up: ['"Pancakes. Do not ask how many, just start."', '"I dusted the statue. It is a lot of you."'], down: ['"There was a tank on the news. In our street. I burned the toast."', '"I sleep with my shoes on now. Is that normal here?"'], bye: 'The pancakes are in the freezer. I am at my sister\'s. Please do not come by air.' },
];
export const person = id => PEOPLE.find(p => p.id === id);
// where they stand at home, in the house's own frame: x, z, which way they look, what they do
const HOME = { assistant: [1.6, -4.2, 0.6, 'phone_text'], publicist: [9.4, -12.2, 0.2, 'phone_talk', 1], lawyer: [-2.6, -8.4, 1.2, 'idle_b'], pilot: [6.4, 1.6, 2.4, 'idle_look'], engineer: [-2.75, 0.9, -1.2, 'idle_look_b', 1], medic: [-5.4, -2.2, 0.4], security: [0.2, -1.2, 0, 'idle_look'], housekeeper: [-8.65, -13.85, 0] };
// what the city is flown to
export const STOPS = app => { const C = app.city, L = [['home', 'Home', 'The terrace']]; if (app.fort?.owned) L.push(['fort', 'The Fortress', 'The courtyard']); if (app.bowl) L.push(['bowl', 'Harrow Bowl', 'The north gate']); for (const k in DISTRICTS) if (C.nodesOf?.[k] || centre(app, k)) L.push(['d:' + k, DISTRICTS[k].name, ABOUT[k] || '']); return L; };
const ABOUT = { downtown: 'Towers, the avenue, the most trouble', north: 'Quiet streets under the hills', park: 'Trees, the lake, dogs without leads', ostler: 'Old brick and narrow roads', lantern: 'Signs, food, late nights', suburb: 'Houses, lawns, the school', east: 'Markets and workshops', docks: 'Cranes, ships, containers', calder: 'The city across the bridge', strand: 'Shops along the water', saltmarket: 'Stalls and side streets' };
// the crossing nearest to the middle of a district
const mid = {}; function centre(app, k) { if (mid[k] !== undefined) return mid[k]; const N = (app.traffic?.net?.nodes || []).filter(n => app.city.districtOf(n.x, n.z) === k); if (!N.length) return mid[k] = null; let x = 0, z = 0; for (const n of N) { x += n.x / N.length; z += n.z / N.length; } return mid[k] = N.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a); }

export class Staff {
  constructor(app) { this.app = app; this.s = { on: [], pay: PAYDAY, spin: 0, out: {} }; this.bodies = []; this.near = null; this.t = 0; this.fly = 0; this.medT = 5; this.tipT = 90; this.helped = 0; app.log.on(e => { try { this.event(e); } catch (x) { console.error(x); } }); }
  data() { const s = this.s; return { on: s.on.map(q => ({ ...q, mood: Math.round(q.mood) })), pay: Math.round(s.pay), spin: Math.round(s.spin), out: s.out }; }
  load(d) {
    const s = this.s = { on: [], pay: num(d?.pay, 0, PAYDAY, PAYDAY), spin: num(d?.spin, 0, 600, 0), out: {} }, seen = new Set(); this._clear();
    for (const q of Array.isArray(d?.on) ? d.on : []) { const p = person(q?.id); if (!p || seen.has(p.role)) continue; seen.add(p.role); s.on.push({ id: p.id, mood: num(q.mood, 0, 100, 65), wage: num(q.wage, 100, 1e6, p.wage), n: num(q.n, 0, 1e6, 0), at: q.at ? 1 : 0, th: q.th ? 1 : 0, ask: q.ask ? 1 : 0, got: num(q.got, 0, 1e9, 0) }); }
    for (const k in d?.out || {}) if (person(k)) s.out[k] = num(d.out[k], 0, 99, 1);
  }
  get os() { return this.app.phone?.os; }
  of(job) { return this.s.on.find(q => person(q.id).role === job) || null; }
  // how much of the job gets done: their skill, less when they are unhappy, 0 when nobody has it
  k(job) { const q = this.of(job); return q ? person(q.id).k * (q.mood < 30 ? 0.5 : 1) : 0; }
  get wages() { return this.s.on.reduce((n, q) => n + q.wage, 0); }
  mood(q) { return q.mood >= 75 ? ['Happy', 'green'] : q.mood >= 50 ? ['Content', 'text'] : q.mood >= 30 ? ['Unhappy', 'gold'] : ['About to leave', 'red']; }
  _say(p, t) { this.os?.text('crew', t, { from: p.name }); }

  // ---------------------------------------------------------------- hiring and letting go
  // '' when they would take the job, otherwise what they say
  refuses(p) {
    const r = this.app.rep, T = p.trait; if ((this.s.out[p.id] || 0) >= 2) return 'They will not work for you again.';
    if (T === 'moral' && (r.fear > 45 || r.love < 35)) return '"Not while people are afraid of you."'; if (T === 'nervous' && (this.app.escalation?.level || 0) >= 3) return '"There are tanks outside. Ask me when there are not."'; if (T === 'loyal' && r.love < 15) return '"I would like to believe in you. Give me a reason."'; return '';
  }
  hire(id) {
    const p = person(id), os = this.os; if (!p || this.of(p.role)) return false; const why = this.refuses(p); if (why) { os.say(why); return false; } if (!os.spend(p.wage, `${p.name}: first wage`)) return false;
    this.s.on.push({ id, mood: 65, wage: p.wage, n: 0, at: this.app.fort?.owned && ['pilot', 'engineer', 'medic'].includes(p.role) ? 1 : 0, th: 0, ask: 0, got: p.wage }); os.s.flags.boss = 1; this._clear();
    this._say(p, `${pick(p.up)} I start now. You will find me at ${this.s.on.at(-1).at ? 'the Fortress' : 'your place'}.`); this.app.audio?.ui('notify'); os.save(); return true;
  }
  // quiet = with three wages in the hand; without it they talk to the paper
  fire(q, quiet) {
    const p = person(q.id), os = this.os; if (!this.s.on.includes(q)) return false; if (quiet && !os.spend(q.wage * 3, `${p.name}: parting pay`)) return false; this.s.on.splice(this.s.on.indexOf(q), 1); this.s.out[p.id] = (this.s.out[p.id] || 0) + 1; this._clear();
    if (quiet) this._say(p, 'That is fair. Thank you. I was never here.'); else { this._say(p, 'No notice. No goodbye. I know a reporter who will find that interesting.'); os.news(`${p.name.toUpperCase()}, FORMER ${role(p.role).name.toUpperCase()}: "HE FIRED ME BY PHONE"`, 'bad'); os.rep(-2, 0, `fired ${p.name} without a cent`); for (const o of this.s.on) if (person(o.id).trait === 'moral' || person(o.id).trait === 'loyal') o.mood -= 8; }
    os.save(); return true;
  }
  quit(q, why) {
    const p = person(q.id), os = this.os; this.s.on.splice(this.s.on.indexOf(q), 1); this.s.out[p.id] = (this.s.out[p.id] || 0) + 1; this._clear(); this._say(p, p.bye); os.notify('Somebody has left you', `${p.name}, your ${role(p.role).name.toLowerCase()}, has quit: ${why}.`, 'crew');
    if (p.trait === 'moral' || p.role === 'publicist') { os.news(`${p.name.toUpperCase()} QUITS: "${p.bye.split('.')[0].toUpperCase()}"`, 'bad'); os.rep(-1.5, 0.5, `${p.name} quit and said why`); } os.save();
  }
  thank(q) { const p = person(q.id); if (q.th) { this.os.say(`${p.name} has heard it today.`); return false; } q.th = 1; q.mood = cl(q.mood + (p.trait === 'proud' ? 14 : 5), 0, 100); this.os.H.dirty = true; return true; }
  bonus(q) { const p = person(q.id); if (!this.os.spend(q.wage, `${p.name}: bonus`)) return false; q.got += q.wage; q.mood = cl(q.mood + (p.trait === 'greedy' ? 22 : 14), 0, 100); this.os.H.dirty = true; return true; }
  raise(q, yes) { const p = person(q.id); if (!q.ask) return; q.ask = 0; if (yes) { q.wage = Math.round(q.wage * 1.15 / 50) * 50; q.mood = cl(q.mood + 15, 0, 100); this._say(p, 'A pleasure, as ever.'); } else { q.mood -= 18; this._say(p, 'Noted. I am noting it in the other book.'); } this.os.save(); }
  move(q) { q.at = q.at ? 0 : 1; this._clear(); this.os.say(`${person(q.id).name} now works at ${q.at ? 'the Fortress' : 'home'}.`); this.os.save(); }

  // ---------------------------------------------------------------- what they notice
  event(e) {
    if (!e || e.theirs || !this.s.on.length) return; const os = this.os;
    if (e.type === 'crime_stopped' && !e.lethal && !e.killed && this.k('security')) { const n = Math.round(700 * this.k('security') / 50) * 50; os.pay(n, 'Criminal handed over: city bounty'); }
    const bad = e.type === 'civilian_hurt' && !e.minor || e.killed > 0; if (!bad || e.method === 'rival' || e.duel) return;
    for (const q of this.s.on.slice()) { const T = TRAITS[person(q.id).trait]; q.mood = cl(q.mood - T.harm * (e.killed ? 4 + 3 * Math.min(4, e.killed) : 3), -5, 100); if (q.mood < 12) this.quit(q, 'they cannot watch this any more'); }
  }
  _payday() {
    const os = this.os, r = this.app.rep, L = this.s.on.slice(); let paid = 0, n = 0;
    for (const q of L) {
      const p = person(q.id), T = TRAITS[p.trait]; if (os.s.money >= q.wage + paid) { paid += q.wage; n++; q.got += q.wage; q.mood += T.pay + (q.th ? 3 : 0); } else { q.mood -= 30; this._say(p, 'The wages did not come. I am sure there is a reason. I would like to hear it.'); }
      if (p.trait === 'dark') q.mood += r.fear > 45 ? 6 : r.love > 80 ? -7 : 0; else if (p.trait === 'moral') q.mood += r.love > 60 ? 3 : r.fear > 55 ? -12 : 0; else if (p.trait === 'loyal' && r.love < 15) q.mood -= 6;
      if (p.trait === 'greedy' && ++q.n % 3 === 0) { if (q.ask) q.mood -= 15; q.ask = 1; this._say(p, `I have looked at my wage, and it is a sad thing. ${usd(Math.round(q.wage * 1.15 / 50) * 50)} would cheer it up. Open Crew to answer.`); } else if (p.trait !== 'greedy') q.n++;
      q.th = 0; q.mood = cl(q.mood, 0, 100); if (q.mood < 12) this.quit(q, 'they had enough');
    }
    if (paid) os.pay(-paid, `Wages: ${n} ${n === 1 ? 'person' : 'people'}`); os.save();
  }

  // ---------------------------------------------------------------- what they do when he asks
  // the publicist: '' when it goes out, otherwise why not
  statement() {
    const k = this.k('publicist'), r = this.app.rep, q = this.of('publicist'); if (!k) return 'You have no publicist.'; if (this.s.spin > 0) return `The last one is still in the papers. ${Math.ceil(this.s.spin / 60)} more minutes.`; const n = Math.min(6 * k, r.owed || 0); if (n < 0.5) return 'There is nothing to explain right now.';
    this.s.spin = 480; r.owed = Math.max(0, r.owed - n); this.app.rep.nudge(n, 0, 'his publicist explained it'); this.os.news(pick(['VANGUARD: "I WISH IT HAD GONE DIFFERENTLY. SO DO THE WINDOWS"', 'STATEMENT FROM VANGUARD: "I AM SORRY, AND I AM PAYING FOR THE STREET"', '"WE ARE TALKING TO EVERYBODY WHO WAS HURT," SAYS VANGUARD\'S OFFICE']), 'neutral'); this._say(person(q.id), `It is out. ${n.toFixed(1)} back. Try not to make me write another.`); return '';
  }
  // the pilot: '' when they take off
  flyTo(id) {
    const app = this.app, k = this.k('pilot'); if (!k) return 'You have no pilot.'; if (this.fly > 0) return `They are refuelling. ${Math.ceil(this.fly)} seconds.`; if (app.powers.held || app.rival?.fighting || app.saga?.scene || app.conductor?.busy) return 'Not right now.'; if ((app.escalation?.level || 0) >= 3) return 'Nobody flies while the army is shooting at you.';
    const at = this._stop(id); if (!at) return 'No room to land there.'; this.fly = k > 0.8 ? 60 : 120; this.flights = (this.flights || 0) + 1; app.phone.close?.(); app.audio?.whoosh?.(app.player.pos.x, app.player.pos.y + 4, app.player.pos.z, 1); const p = person(this.of('pilot').id);
    app.home.dark(() => { app.player.teleport(at.x, at.y, at.z, 'ground'); app.player.mode = 'ground'; if (at.yaw !== undefined) app.player.yaw = app.cam.yaw = at.yaw; app.cam.pitch = 0; app.daytime.set((app.daytime.hour + 0.15) % 24); app.hud.toast(p.name, `${pick(['Mind the step.', 'We are here. Engine stays warm.', 'Smooth as butter. You may clap.'])} ${app.placeName?.(at.x, at.z) || ''}`); }, 500); return '';
  }
  _stop(id) {
    const app = this.app; if (id === 'home') { const s = app.home.pos; return { x: s.x, y: s.y + 0.02, z: s.z, yaw: s.yaw }; } if (id === 'fort') { app.fort._build(); const s = app.fort.F.spawn; return s && { ...s }; } if (id === 'bowl') { const b = app.bowl; return b && { x: b.x, y: 0.12, z: b.z - (b.rz || b.R || 110) - 22 }; }
    const b = centre(app, id.slice(2)); if (!b) return null; const x = b.x + 12, z = b.z + 12; return { x, y: (app.solids.groundAt(x, z) || 0) + 0.2, z };
  }

  // ---------------------------------------------------------------- their bodies: there while he is
  _clear() { const C = this.app.crowd; for (const b of this.bodies) if (C?.list.includes(b.ag)) C.remove(b.ag); this.bodies = []; this.near = null; this.here = ''; }
  grumble(q, t) { this._say(person(q.id), t); }
  _place(q) {
    const app = this.app, p = person(q.id), P = app.people; if (app.loyal?.gone(q)) return null;          /* thrown far off: back in a minute */ let x, y, z, yaw, act = 'idle_a';
    if (q.at) { const F = app.fort.F, s = F.stations.find(o => o.id === role(p.role).spot) || F.spawn, c = F.at; if (!s) return null; const a = Math.atan2((c.x || 0) - s.x, (c.z || 0) - s.z), sx = Math.cos(a), sz = -Math.sin(a); x = s.x + sx * 1.9 + Math.sin(a) * 0.8; z = s.z + sz * 1.9 + Math.cos(a) * 0.8; y = s.y; yaw = a; act = 'at_ease'; }
    else { const h = HOME[p.role], w = app.penthouse.world(h[0], h[4] ? DOWN : 0, h[1]); x = w[0]; y = w[1]; z = w[2]; yaw = h[2] + app.penthouse.yaw; act = h[3] || act; if (act === 'idle_a' || act === 'idle_b') act = 'at_ease'; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = i * 0.09, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!(app.decor?.items || []).some(o => Math.hypot(o.x - X, o.z - Z) < 0.95 && Math.abs(o.y - y) < 1.5)) { x = X; z = Z; break; } } }
    const down = !q.at && HOME[p.role][4], l = down ? app.penthouse.local(x, y, z) : null; const k = P.byId[p.char]?.layer ?? P.byId[p.alt]?.layer, ag = app.crowd._add(null, x, z, yaw, S.SCRIPT, { act, char: k }); if (!ag) return null; ag.y = y; ag.kind = 'staff'; ag.crew = q; P.play(ag.id, P.hasClip(ag.id, act) ? act : 'idle_a', 0, { time: 'random' }); P.place(ag.id, x, y, z, yaw); if (!q.at) P.indoor[ag.id] = down ? 0.8 : 0.55; const b = { q, ag, p, x, y, z, yaw, down, lx: l?.[0], lz: l?.[2], act: P.hasClip(ag.id, act) ? act : 'idle_a' }; this.bodies.push(b); return b;
  }
  hint() { if (!this.near || this.app.decor?.on || this.app.saga?.panel) return null; return [['grab', 'Talk to ' + this.near.p.name.split(' ').slice(0, this.near.p.name.startsWith('Dr.') ? 3 : 1).join(' ')]]; }
  keys(input) {
    this.near = null; const app = this.app, p = app.player.pos; if (!this.bodies.length || app.player.mode !== 'ground' || app.powers.held || app.decor?.on || app.home.asleep || app.saga?.panel) return; let best = 1.7;
    for (const b of this.bodies) { if (b.ag.dead || b.ag.state !== S.SCRIPT || Math.abs(p.y - b.y) > 1.5) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < best) { best = d; this.near = b; } } if (this.near && input.pressed('grab')) { input.state.grab.pressed = false; this.talk(this.near); }
  }
  talk(b) {
    const app = this.app, q = b.q, p = b.p, r = role(p.role), P = app.people; b.look = 6; if (P.hasClip(b.ag.id, 'talk_a')) P.play(b.ag.id, 'talk_a', 0.25); const A = [['Thank them', q.th ? 'They have heard it today' : p.trait === 'proud' ? 'They have been waiting for this' : 'It costs nothing']];
    if (p.role === 'pilot') A.push(['Fly me somewhere', 'Pick the place on your phone']); else if (p.role === 'publicist') A.push(['Explain it to the papers', `Win back up to ${Math.round(6 * this.k('publicist'))} Love`]); else A.push(['Ask how it is going', r.name]);
    A.push(['Give a bonus', usd(q.wage)], ['That is all', '']);
    app.saga.ask({ who: `${p.name}, ${r.name.toLowerCase()}`, css: r.col, t: 25, def: 3, text: pick(q.mood >= 45 ? p.up : p.down), a: A, pick: i => {
      const say = t => app.hud.toast(p.name, t);
      if (i === 0) { if (this.thank(q)) say(pick(['"Oh. Well. You are welcome."', '"I will write that down. With the date."', '"That is all anybody wants, you know."'])); else say('"Twice in one day? Are you ill?"'); }
      else if (i === 1 && p.role === 'pilot') { app.phone.open(); this.os.open('crew', 'fly'); }
      else if (i === 1 && p.role === 'publicist') { const w = this.statement(); if (w) say(`"${w}"`); }
      else if (i === 1) say(`"${this.report(p.role, q)}"`);
      else if (i === 2) { if (this.bonus(q)) say(pick(['"I will not argue."', '"This is going straight into something sensible. Or shoes."'])); else say('"The account is empty. I will pretend you did not say it."'); }
    } });
  }
  report(job, q) {
    const app = this.app, n = this.os.sponsors.s.deals.length, D = this.tips || 0; if (job === 'assistant') return n ? `${n} sponsor${n > 1 ? 's' : ''}, all still speaking to you. I sent you ${D} tip${D === 1 ? '' : 's'} so far.` : `No sponsors yet. I have tidied the desk for when there are. ${D} tips sent.`;
    if (job === 'lawyer') { const e = app.escalation; return e.level ? `They want you for: ${e.why || 'the usual'}. Lie low and I will have it gone.` : 'Nobody is suing you today. Enjoy it, it is expensive.'; } if (job === 'engineer') return `Suit work is ${Math.round(20 * this.k('engineer'))} % cheaper while I am here. Bring me something bent.`;
    if (job === 'medic') return this.helped ? `We have patched up ${this.helped} ${this.helped === 1 ? 'person' : 'people'} behind you.` : 'Nobody needed us yet. Best job in the world.'; if (job === 'security') return `${this.handed || 'No'} criminals handed over. The door is locked, the roof is watched.`; void q; return `The place is worth ${app.home.furn.comfort('Home') || app.home.furn.comfort()} in comfort, by my count. Sleep in it.`;
  }

  // their own faces and clothes come when he employs somebody
  _dress() { const P = this.app.people; if (this.dressed || !(this.s.on.length || this.app.fort?.owned)) return; this.dressed = 1; P.staff().then(ok => { if (!ok) return; this._clear(); const F = this.app.fort; if (F?.here) { F._leave(); } }); }
  step(dt) {
    this._dress();
    const app = this.app, os = this.os, s = this.s; if (!os || !app.playing || app.titleMode) return; this.fly = Math.max(0, this.fly - dt); s.spin = Math.max(0, s.spin - dt);
    if (s.on.length && (s.pay -= dt) <= 0) { s.pay = PAYDAY; this._payday(); } else if (!s.on.length) s.pay = PAYDAY;
    if ((this.t -= dt) <= 0) {
      this.t = 0.5; const p = app.player.pos, h = app.penthouse, fort = app.fort?.at, near = h && Math.hypot(p.x - h.x, p.z - h.z) < 45 && Math.abs(p.y - h.y) < 25, D = app.daytime.hour, night = D < 6.5 || D > 22.8, key = (fort ? 'f' : near ? 'h' : '') + (night ? 'n' : '');
      if (key !== this.here) { this._clear(); this.here = key; if (fort || near) for (const q of s.on) if (!!q.at === !!fort && (!night || ['security', 'pilot'].includes(person(q.id).role) || fort)) this._place(q); }
      if (this.k('medic')) this._medic(0.5); if (this.k('assistant')) this._tips(0.5);
      if ((app.escalation?.level || 0) >= 3 && !app.escalation.cover) for (const q of s.on.slice()) if (person(q.id).trait === 'nervous') { q.mood = cl(q.mood - 0.12, 0, 100); if (q.mood < 12) this.quit(q, 'the army was at the door'); }
    }
    for (const b of this.bodies) { if (b.ag.loy || b.ag.state !== S.SCRIPT) continue;          /* dazed, or on the way back (sim/loyal.js) */ const p = app.player.pos, d = Math.hypot(p.x - b.x, p.z - b.z), want = d < 4.5 ? Math.atan2(p.x - b.x, p.z - b.z) : b.yaw, a = Math.atan2(Math.sin(want - b.ag.yaw), Math.cos(want - b.ag.yaw)); if (Math.abs(a) > 0.02) { b.ag.yaw += a * Math.min(1, dt * 3); app.people.place(b.ag.id, b.x, b.y, b.z, b.ag.yaw); } if (b.look && (b.look -= dt) <= 0) { b.look = 0; app.people.play(b.ag.id, b.act, 0.4); } }
  }
  // the medic's team: whoever lies or limps nearby is seen to, one at a time
  _medic(dt) {
    if ((this.medT -= dt) > 0) return; const app = this.app, p = app.player.pos; for (const ag of app.crowd.around(p.x, p.z, 70)) { if (ag.kind || ag.dead) continue; const down = ag.state === 5 && !ag.rising && app.ragdolls.resting(ag.id); if (!down && !(ag.hurt && ag.state !== 5)) continue; if (down) ag.lie = Math.min(ag.lie || 1, 0.4); ag.hurt = false; ag.heal = true; this.helped++; this.medT = 24 / this.k('medic'); app.rep.nudge(0.4, 0, 'his medics helped somebody'); if (this.helped === 1 || this.helped % 10 === 0) this._say(person(this.of('medic').id), this.helped === 1 ? 'We got to one of the people near you. Walking, talking, very grateful.' : `That makes ${this.helped} people we have patched up behind you.`); return; }
  }
  _tips(dt) {
    if ((this.tipT -= dt) > 0) return; const app = this.app, p = app.player.pos; this.tipT = 20; if (app.rival?.fighting || app.saga?.busy || (app.escalation?.level || 0) >= 2) return; const L = app.crimes.active.filter(c => Number.isFinite(c.x) && Math.hypot(c.x - p.x, c.z - p.z) > 220); if (!L.length) return;
    const c = pick(L), d = Math.hypot(c.x - p.x, c.z - p.z); this.tipT = 150; this.tips = (this.tips || 0) + 1; this._say(person(this.of('assistant').id), `Trouble: ${(c.what || { mugging: 'a mugging' }[c.kind] || 'something ugly').toLowerCase()}, ${this.os.place(c)}, ${Math.round(d / 10) * 10} metres from you. It is on your map.`);
  }
}
