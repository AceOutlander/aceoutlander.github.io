// Sponsors: invented companies that pay Vanguard to be seen with them, give him small jobs, and drop him when he
// embarrasses them. Late on he can start a brand of his own. In-game money only. No company here exists, and none is
// modelled on one that does.
import { OFFER, DROP, STAY, HAGGLE, LINES, STYLES, TASTE, OFFSCRIPT, TAKES, SHOOT, MEMES, JOBS, THING, JOBDONE, JOBFAIL, HAPPY, STORE, FEARED, FEUD, EXPOSE, PRODUCTS, NAME_A, NAME_B, COLORS, OWNSLOGAN } from './brandtext.js';

// id, name, what they sell, slogan, colours, pay per period at full reputation, how they take bad behaviour:
//   nerve 0..1  how much fear they put up with (1 = likes him feared)   shady  pays most, a reporter may expose it
//   rival       brands in the same group will not share him            shop   the kinds of shop that are theirs
export const BRANDS = [
  { id: 'voltage', name: 'VOLTAGE RUSH', what: 'Energy drink', slogan: 'DRINK THE LIGHTNING.', col: '#e8ff2a', ink: '#141400', pay: 2600, nerve: 0.55, rival: 'drink', voice: 'loud', mark: 'bolt' },
  { id: 'calmcow', name: 'Calm Cow', what: 'Relaxation milk', slogan: 'Slow down. Moo.', col: '#cfe8ff', ink: '#16324a', pay: 1900, nerve: 0.15, rival: 'drink', voice: 'gentle', mark: 'drop' },
  { id: 'stridewell', name: 'Stridewell', what: 'Sneakers', slogan: 'Land softer.', col: '#ff6b3d', ink: '#fff', pay: 2200, nerve: 0.3, rival: 'wear', voice: 'cool', mark: 'wing' },
  { id: 'korva', name: 'KORVA Athletics', what: 'Sportswear', slogan: 'Sweat is a choice.', col: '#111318', ink: '#f2f2f2', pay: 2100, nerve: 0.45, rival: 'wear', voice: 'cool', mark: 'slash' },
  { id: 'aurelio', name: 'Aurelio', what: 'Watches', slogan: 'Time waits for one man.', col: '#c9a45c', ink: '#1a1407', pay: 3000, nerve: 0.25, voice: 'posh', mark: 'ring' },
  { id: 'glare', name: 'Glare & Co.', what: 'Sunglasses', slogan: 'Look away first.', col: '#2b2f3a', ink: '#ffd166', pay: 1800, nerve: 0.6, voice: 'cool', mark: 'bar' },
  { id: 'inevitable', name: 'INEVITABLE', what: 'Cologne', slogan: 'Smell like you already won.', col: '#3a1f4d', ink: '#f0d9ff', pay: 2400, nerve: 0.5, voice: 'posh', mark: 'diamond' },
  { id: 'oriel', name: 'Oriel', what: 'Phones', slogan: 'See further.', col: '#35c9b3', ink: '#04211d', pay: 2800, nerve: 0.3, voice: 'gentle', mark: 'ring' },
  { id: 'castellane', name: 'Castellane Motors', what: 'Cars', slogan: 'You do not need one. Want one anyway.', col: '#8c1c1c', ink: '#f7e9d7', pay: 3200, nerve: 0.35, voice: 'posh', mark: 'wing' },
  { id: 'harrowair', name: 'Harrow Air', what: 'Airline', slogan: 'Almost as fast as him.', col: '#1f5fa8', ink: '#fff', pay: 2700, nerve: 0.1, voice: 'gentle', mark: 'wing' },
  { id: 'bunworthy', name: 'Bunworthy', what: 'Fast food', slogan: 'Deserve it.', col: '#ffb703', ink: '#5a1a00', pay: 2000, nerve: 0.3, voice: 'loud', mark: 'drop' },
  { id: 'granite', name: 'Granite Bar', what: 'Protein bars', slogan: 'Chew harder.', col: '#5b6470', ink: '#fff', pay: 1700, nerve: 0.65, voice: 'loud', mark: 'bar' },
  { id: 'oakhold', name: 'Oakhold Mutual', what: 'Insurance', slogan: 'Covered. Unless it was him.', col: '#2f5d50', ink: '#e9f5ee', pay: 2300, nerve: 0.05, voice: 'posh', mark: 'diamond' },
  { id: 'calder', name: 'Calder Trust', what: 'Bank', slogan: 'Since 1887. We remember everything.', col: '#2a2d2b', ink: '#e6cf98', pay: 2900, nerve: 0.2, voice: 'posh', mark: 'ring' },
  { id: 'bingewell', name: 'Bingewell', what: 'Streaming', slogan: 'Just one more.', col: '#7b2cbf', ink: '#fff', pay: 2500, nerve: 0.5, voice: 'cool', mark: 'slash' },
  { id: 'halberd', name: 'Halberd Dynamics', what: 'Defence systems', slogan: 'Peace, delivered.', col: '#39424e', ink: '#ff5a3c', pay: 5200, nerve: 1, shady: 1, voice: 'cold', mark: 'slash' },
  { id: 'ironveil', name: 'Ironveil Group', what: 'Private security', slogan: 'We watch so you can sleep.', col: '#14161a', ink: '#9fb3c8', pay: 4800, nerve: 0.95, shady: 1, voice: 'cold', mark: 'diamond' },
  { id: 'honest', name: 'M&D Honest Construction', what: 'Construction', slogan: 'Building trust. Mostly concrete.', col: '#b5651d', ink: '#fff8e7', pay: 6000, nerve: 0.9, shady: 2, voice: 'cold', mark: 'bar' },
];
export const brand = id => BRANDS.find(b => b.id === id);
const SHOPS = { voltage: ['market_b'], calmcow: ['market'], stridewell: ['shoes'], korva: ['gym'], oriel: ['tech'], bunworthy: ['diner'], granite: ['gym'], calder: ['bank'], oakhold: ['bank'], bingewell: ['arcade'], inevitable: ['pharmacy'], aurelio: ['clothes'], glare: ['clothes_b'] };
const RIVALS = { bunworthy: 'food', granite: 'food', oakhold: 'money', calder: 'money', halberd: 'guard', ironveil: 'guard' };
for (const b of BRANDS) { b.shop = SHOPS[b.id] || []; b.rival = b.rival || RIVALS[b.id]; }

const fill = (t, b, pay = 0, x = {}) => t.replace(/\{(\w+)\}/g, (_, k) => k === 'pay' ? money(pay) : k === 'NAME' ? b.name.toUpperCase() : x[k] ?? b[k] ?? '');
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const r50 = n => Math.round(n / 50) * 50;
const num = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or;

export const PERIOD = 300;          // seconds of play between paydays
// how he signs. mul: pay against the plain offer; term: paydays it runs; end: paydays of money for finishing it; sign: share paid at once
export const CONTRACTS = [
  { id: 'hand', name: 'Handshake', mul: 1, term: 0, end: 0, sign: 0.5, text: 'No paper. Leave whenever you like.' },
  { id: 'season', name: 'One season', mul: 1.25, term: 8, end: 4, sign: 1, text: 'Better pay, extra for good work, and a bonus at the end. They think twice before dropping you.' },
  { id: 'face', name: 'Face of the brand', mul: 1.8, term: 12, end: 6, sign: 2, text: 'Only you, only them: no other sponsors while it runs. Hurt somebody where it is seen and it costs you a payday.' },
];
export const BONUSES = [
  { id: 'rescue', name: 'Rescues', k: 0.12, text: m => `${m} for every rescue the public sees.` },
  { id: 'arrest', name: 'Arrests', k: 0.1, text: m => `${m} for every criminal you stop without killing him.` },
  { id: 'fame', name: 'Being loved', k: 0.5, text: m => `${m} more every payday while Love is at 75 or higher.` },
  { id: 'fear', name: 'Being feared', k: 0.6, text: m => `${m} more every payday while Fear is at 60 or higher. Not every brand would put that in writing.` },
];
export const BRAND_COST = 40000, REBRAND_COST = 5000, WEAR_TIME = 240;
export { PRODUCTS, NAME_A, NAME_B, COLORS, STYLES, JOBS };

const fresh = () => ({ deals: [], offers: [], out: {}, next: 140, pay: PERIOD, n: 0, jobs: 0, patch: '', patchOn: true, own: null, story: null, quotes: [] });

export class Sponsors {
  constructor(os) { this.os = os; this.s = fresh(); this.rnd = Math.random; this.world = null; this.sh = null; this.con = null; }
  pick(a) { return a[Math.floor(this.rnd() * a.length) % a.length]; }

  // ---------------------------------------------------------------- saving
  data() {
    const s = this.s, R = Math.round;
    return {
      deals: s.deals.map(d => ({ b: d.b, pay: d.pay, got: d.got || 0, mood: R(d.mood), done: d.done || 0, jobT: R(d.jobT || 0), exp: R(d.exp || 0), asked: d.asked ? 1 : 0, exposed: d.exposed ? 1 : 0, last: d.last || '', kind: d.kind || 'hand', term: d.term || 0, bonus: d.bonus || '', job: d.job ? { k: d.job.k, left: R(d.job.left), prog: R(d.job.prog || 0), x: R(d.job.x || 0), y: R(d.job.y || 0), z: R(d.job.z || 0), label: d.job.label || '' } : null })),
      offers: s.offers.map(o => ({ b: o.b, pay: o.pay, left: R(o.left), hag: o.hag || 0 })), out: s.out, next: R(s.next), pay: R(s.pay), n: s.n, jobs: s.jobs, patch: s.patch, patchOn: s.patchOn ? 1 : 0,
      own: s.own ? { a: s.own.a, b: s.own.b, c: s.own.c, p: s.own.p, got: R(s.own.got || 0) } : null, story: s.story ? { b: s.story.b, t: R(s.story.t), hard: s.story.hard ? 1 : 0 } : null, quotes: s.quotes.slice(0, 4),
    };
  }
  load(d) {
    if (!d || typeof d !== 'object') return; const s = this.s = fresh(), arr = x => Array.isArray(x) ? x : [];
    s.deals = arr(d.deals).filter(q => brand(q?.b)).slice(0, 3).map(q => {
      const j = q.job && JOBS[q.job.k] ? { k: q.job.k, left: num(q.job.left, 0, 1e5, 300), prog: num(q.job.prog, 0, 1e5, 0), x: num(q.job.x, -1e6, 1e6, 0), y: num(q.job.y, -1e4, 1e4, 0), z: num(q.job.z, -1e6, 1e6, 0), label: String(q.job.label || '').slice(0, 60) } : null;
      return { b: q.b, pay: num(q.pay, 0, 1e6, 1000), got: num(q.got, 0, 1e9, 0), mood: num(q.mood, 0, 100, 60), done: num(q.done, 0, 1e6, 0), jobT: num(q.jobT, 0, 1e5, 60), exp: num(q.exp, 0, 1e6, 0), asked: !!q.asked, exposed: !!q.exposed, last: JOBS[q.last] ? q.last : '', job: j, kind: CONTRACTS.some(c => c.id === q.kind) ? q.kind : 'hand', term: num(q.term, 0, 60, 0), bonus: BONUSES.some(c => c.id === q.bonus) ? q.bonus : '' };
    });
    s.offers = arr(d.offers).filter(q => brand(q?.b)).slice(0, 4).map(q => ({ b: q.b, pay: num(q.pay, 0, 1e6, 1000), left: num(q.left, 0, 1e5, 300), hag: num(q.hag, 0, 9, 0) }));
    if (d.out && typeof d.out === 'object') for (const k in d.out) if (brand(k)) s.out[k] = num(d.out[k], 0, 99, 1);
    s.next = num(d.next, 0, 1e5, 140); s.pay = num(d.pay, 0, PERIOD, PERIOD); s.n = num(d.n, 0, 1e6, 0); s.jobs = num(d.jobs, 0, 1e6, 0);
    s.patch = brand(d.patch) || d.patch === 'own' ? d.patch : ''; s.patchOn = d.patchOn === undefined ? true : !!d.patchOn;
    if (d.own && typeof d.own === 'object') { const o = { a: num(d.own.a, 0, NAME_A.length - 1, 0) | 0, b: num(d.own.b, 0, NAME_B.length - 1, 0) | 0, c: num(d.own.c, 0, COLORS.length - 1, 0) | 0, p: num(d.own.p, 0, PRODUCTS.length - 1, 0) | 0, got: num(d.own.got, 0, 1e9, 0) }; s.own = o; }
    if (d.story && brand(d.story.b)) s.story = { b: d.story.b, t: num(d.story.t, 0, 1e5, 60), hard: !!d.story.hard };
    s.quotes = arr(d.quotes).filter(q => brand(q)).slice(0, 4);
    if (s.patch && s.patch !== 'own' && !this.has(s.patch)) s.patch = ''; if (s.patch === 'own' && !s.own) s.patch = '';
  }

  // ---------------------------------------------------------------- who and how much
  has(id) { return this.s.deals.some(d => d.b === id); }
  deal(id) { return this.s.deals.find(d => d.b === id); }
  get time() { return this.os.app.time || 0; }
  // what a brand would pay him today: more when he is loved, or, for the ones with nerve, when he is feared
  worth(b) { const r = this.os.app.rep, k = 0.35 + 0.65 * Math.max(r.love / 100, b.nerve > 0.8 ? r.fear / 100 : 0) + Math.min(0.4, (r.followers || 0) / 2.5e8); return r50(b.pay * k); }
  // would this brand be seen with him at all?
  wants(b) { const r = this.os.app.rep; if (this.s.out[b.id] >= 2) return false; if (b.shady) return r.fear >= 25 || r.crim >= 20 || this.s.n >= 3; return r.love >= 40 && r.fear <= 20 + b.nerve * 70; }
  hurry() { this.s.next = Math.min(this.s.next, 6); }
  author(b) { return { voice: 'O', name: b.name, handle: b.id + '_official', color: b.col, org: true, verified: true, reach: 30000, stance: 0 }; }
  post(b, text, tone = 'neutral', weight = 1.6) { this.os.app.phone?.feed?.post({ author: this.author(b), text, tone, weight }); }
  fan(text, tone = 'neutral', weight = 1.4) { const F = this.os.app.phone?.feed; if (F) F.post({ author: F._witness ? F._witness() : { voice: 'F', name: 'Somebody', handle: 'somebody', color: '#8fb7c9', reach: 400, stance: 0 }, text, tone, weight }); }
  // the brand of his own, shaped like the others so the same code can draw it
  get own() { const o = this.s.own; if (!o) return null; const col = COLORS[o.c], prod = PRODUCTS[o.p], dark = parseInt(col.slice(1, 3), 16) * 0.3 + parseInt(col.slice(3, 5), 16) * 0.6 + parseInt(col.slice(5, 7), 16) * 0.1 < 140; return { id: 'own', own: true, name: (NAME_A[o.a] + ' ' + NAME_B[o.b]).trim(), what: prod, slogan: OWNSLOGAN[prod], col, ink: dark ? '#ffffff' : '#111111', mark: 'vee', voice: 'loud', nerve: 1 }; }
  by(id) { return id === 'own' ? this.own : brand(id); }
  // every brand that shows his face around the city, the happiest first
  faces() { const L = this.s.deals.slice().sort((a, b) => b.mood - a.mood).map(d => brand(d.b)); if (this.s.own) L.unshift(this.own); return L; }
  // whose logo is on the suit right now
  get patch() { const s = this.s; return s.patchOn && s.patch ? this.by(s.patch) : null; }
  wear(id) { const s = this.s; if (id === s.patch && s.patchOn) s.patchOn = false; else { s.patch = id; s.patchOn = true; } this.world?.fresh(); this.os.save(); }
  // what he can drink or eat for a small lift
  drinks() { const L = this.s.deals.filter(d => THING[d.b]).map(d => brand(d.b)); if (this.s.own && PRODUCTS[this.s.own.p] === 'Energy drink') L.push(this.own); return L; }
  drink(b) { const why = this.world ? this.world.drink(b) : ''; if (why) this.os.say(why); return !why; }

  // ---------------------------------------------------------------- offers
  offer(b = null) {
    const s = this.s, list = BRANDS.filter(q => !this.has(q.id) && !s.offers.some(o => o.b === q.id) && this.wants(q)); b = b || this.pick(list); if (!b || s.offers.length >= 3) return null;
    const o = { b: b.id, pay: this.worth(b), left: 600, hag: 0 }; s.offers.push(o); s.n++;
    this.os.text('deals', fill(this.pick(OFFER[b.voice]), b, o.pay), { from: b.name }); this._ask(); this.os.H.dirty = true; return o;
  }
  // the newest offer can be answered straight from the message
  _ask() { const s = this.s, A = this.os.s.ask, o = s.offers[s.offers.length - 1]; if (o) A.deals = 'sp:offer:' + o.b; else if (String(A.deals || '').startsWith('sp:offer:')) delete A.deals; }
  // the replies under a message of theirs (os.answer and the Pings app ask for these by id)
  beat(id) {
    const [, kind, bid] = String(id || '').split(':'), b = brand(bid); if (!b) return null;
    if (kind === 'offer') {
      const o = this.s.offers.find(q => q.b === bid); if (!o) return null;
      return { id, who: 'deals', opts: [
        { l: `Sign for ${money(o.pay)} a payday`, run: () => { const why = this.blocked(b); if (why) { this._ask(); return why + ' Open Endorse to sort it out.'; } this.accept(o); } },
        { l: 'Ask for more money', run: () => { this.haggle(o); } },
        { l: 'Refuse', run: () => { this.refuse(o); } }] };
    }
    if (kind === 'expose') {
      const d = this.deal(bid); if (!d) return null;
      return { id, who: 'press', opts: [
        { l: `Drop ${b.name} today`, r: 'Then I have a smaller story. Good for you.', run: () => { this.cut(d); } },
        { l: 'No comment', r: 'That is a comment. It runs tonight.', run: () => { this.s.story = { b: bid, t: 90, hard: false }; } },
        { l: 'Threaten the reporter', r: 'I am writing that down too.', run: () => { this.os.rep(-1.5, 3, 'threatened a reporter'); this.os.threat(4); this.s.story = { b: bid, t: 240, hard: true }; } }] };
    }
    return null;
  }
  rivalOf(b) { return b.rival ? this.s.deals.find(d => brand(d.b).rival === b.rival) : null; }
  // why he cannot simply sign: three at most, and rivals will not share him
  blocked(b) { const s = this.s, x = this.only; if (x) return `You promised ${brand(x.b).name} to be theirs alone: ${x.term} paydays to go.`; if (s.deals.length >= 3) return 'You already have three sponsors. End a deal first.'; const r = this.rivalOf(b); return r ? `${brand(r.b).name} will not share you with ${b.name}.` : ''; }
  // ---- the contract page
  get only() { return this.s.deals.find(d => d.kind === 'face' && d.term > 0) || null; }
  contract(o) { const b = brand(o.b), x = this.only; if (x) { this.os.say(this.blocked(b)); return; } if (this.s.deals.length >= 3) { this.os.say('You already have three sponsors. End a deal first.'); return; } this.con = { o, k: 'season', b: b.nerve > 0.8 ? 'fear' : 'rescue' }; this.os.H.scT[this.os.key] = this.os.H.sc[this.os.key] = 0; this.os.H.dirty = true; }
  rate(o, c) { return r50(o.pay * c.mul); }
  extra(o, c, q) { return r50(this.rate(o, c) * q.k); }
  cannot(o, c) { return c.id === 'face' && this.s.deals.length ? 'End your other sponsor deals first.' : ''; }
  exitFee(d) { return d.term > 0 ? r50(d.pay * Math.min(3, d.term) * (1 - 0.7 * (this.os.app.staff?.k('lawyer') || 0))) : 0; }
  sign() { const N = this.con; if (!N) return; const c = CONTRACTS.find(q => q.id === N.k); if (this.cannot(N.o, c)) return; this.con = null; this.accept(N.o, true, c, c.term ? N.b : ''); }
  accept(o, force = false, c = CONTRACTS[0], bonus = '') {
    const s = this.s, os = this.os, b = brand(o.b); if (!s.offers.includes(o)) return false;
    if (s.deals.length >= 3) { os.say('You already have three sponsors. End a deal first.'); return false; }
    if (this.only) { os.say(this.blocked(b)); return false; } const r = this.rivalOf(b); if (r && !force) { os.say(`${brand(r.b).name} will not share you with ${b.name}.`); return false; } if (r) this.feud(r, b);
    s.offers.splice(s.offers.indexOf(o), 1); o.pay = this.rate(o, c); s.deals.push({ kind: c.id, term: c.term, bonus, b: o.b, pay: o.pay, got: 0, mood: 60, done: 0, job: null, jobT: 45 + this.rnd() * 40, exp: 0, last: '' }); os.s.flags.deal = 1; if (!s.patch) s.patch = o.b;
    os.text('deals', `Signed with ${b.name}: ${money(o.pay)} every payday. "${b.slogan}"`, { from: 'Lorna Vex' }); os.pay(Math.round(o.pay * c.sign), `${b.name} signing bonus`);
    this.post(b, `Proud to announce: Vanguard is the new face of ${b.name}. ${b.slogan} #ad`); this._ask(); this.world?.fresh(); os.save(); return true;
  }
  refuse(o) { const s = this.s, b = brand(o.b); if (!s.offers.includes(o)) return; s.offers.splice(s.offers.indexOf(o), 1); this.os.text('deals', `${b.name}: "A shame. The offer stays in a drawer."`, { from: b.name }); this._ask(); this.os.save(); }
  // ask for more: they pay up, hold the line, or lose patience. Better reputation, better odds
  haggle(o) {
    const s = this.s, os = this.os, b = brand(o.b), r = os.app.rep; if (!s.offers.includes(o)) return '';
    const p = 0.3 + Math.max(r.love, b.nerve > 0.8 ? r.fear : 0) / 220 + (b.shady ? 0.15 : 0) + (b.voice === 'loud' ? 0.1 : b.voice === 'posh' ? -0.08 : 0) - o.hag * 0.28, x = this.rnd(); o.hag++; let res;
    if (x < p) { o.pay = r50(o.pay * (1.15 + this.rnd() * 0.15)); o.left = Math.max(o.left, 300); res = 'up'; }
    else if (x < p + 0.4 && o.hag < 3) res = 'hold';
    else { s.offers.splice(s.offers.indexOf(o), 1); s.out[b.id] = (s.out[b.id] || 0) + 0.5; res = 'walk'; }
    os.text('deals', fill(HAGGLE[res][b.voice], b, o.pay), { from: b.name }); if (res === 'up') os.s.flags.haggle = 1; this._ask(); os.H.dirty = true; os.save(); return res;
  }
  // two brands in the same trade: the one he had walks out, loudly
  feud(d, nb) {
    const s = this.s, os = this.os, ob = brand(d.b); s.deals.splice(s.deals.indexOf(d), 1); s.out[ob.id] = (s.out[ob.id] || 0) + 1; if (s.patch === ob.id) s.patch = '';
    this.post(ob, fill(this.pick(FEUD), nb, 0, { old: ob.name }), 'bad', 2.4); os.news(`BRAND WAR: ${ob.name.toUpperCase()} WALKS OUT AS VANGUARD SIGNS WITH ${nb.name.toUpperCase()}`, 'neutral');
    os.text('deals', `${ob.name} has walked out over ${nb.name}. They are being very public about it.`, { from: 'Lorna Vex' }); this.fan(`${ob.name} vs ${nb.name} fighting over Vanguard is the best show in town right now`);
  }
  quit(d) { const s = this.s, b = brand(d.b); if (!s.deals.includes(d)) return; const fee = this.exitFee(d); if (fee && !this.os.spend(fee, `${b.name}: leaving early`)) return; s.deals.splice(s.deals.indexOf(d), 1); s.out[b.id] = (s.out[b.id] || 0) + 1; if (s.patch === b.id) s.patch = ''; this.os.text('deals', fee ? `You broke the contract with ${b.name}. It cost ${money(fee)}, and their lawyers framed the letter.` : `You ended the deal with ${b.name}. Their lawyers have sent a very long email.`, { from: 'Lorna Vex' }); this.world?.fresh(); this.os.save(); }
  drop(d, why) {
    const s = this.s, b = brand(d.b), os = this.os; if (!s.deals.includes(d)) return; s.deals.splice(s.deals.indexOf(d), 1); s.out[b.id] = (s.out[b.id] || 0) + 1; os.s.flags.dropped = 1; if (s.patch === b.id) s.patch = '';
    const t = fill(DROP[b.voice], b, 0); this.post(b, t, 'bad', 3); os.news(`${b.name.toUpperCase()} DROPS VANGUARD ${why ? 'AFTER ' + why.toUpperCase() : ''}`.trim(), 'bad');
    os.text('deals', `${b.name} has dropped you. Their statement: "${t}"`, { from: 'Lorna Vex' }); os.notify('Sponsor lost', `${b.name} has dropped you.`, 'spons'); this.world?.fresh(); os.save();
  }

  // ---------------------------------------------------------------- jobs
  jobPay(d, k = d.job?.k) { return r50(d.pay * (JOBS[k]?.pay || 0.5)); }
  jobText(d) { const j = d.job, b = brand(d.b); return j ? fill(JOBS[j.k].d, b, 0, { thing: THING[b.id] || b.what.toLowerCase(), label: j.label || 'the square' }) : ''; }
  _job(d) {
    const b = brand(d.b), W = this.world, kinds = Object.keys(JOBS).filter(k => k !== d.last && (k !== 'drink' || THING[b.id])); let k = this.pick(kinds), at = null;
    if (k === 'launch') at = W?.spot(b) || { x: 0, y: 0, z: 0, label: 'the square' };
    if (k === 'stunt') { at = W ? W.board() : { x: 0, y: 40, z: 0, label: 'the avenue' }; if (!at) k = 'ad'; }
    d.job = { k, left: JOBS[k].time, prog: 0, x: at?.x || 0, y: at?.y || 0, z: at?.z || 0, label: at?.label || '' }; d.last = k; if (k === 'mention' && this.os.cd) { this.os.cd.press_q = 0; this.os.msgT = Math.min(this.os.msgT ?? 60, 25); }
    this.os.text('deals', `Job from ${b.name}: ${JOBS[k].t}. ${this.jobText(d)} Pays ${money(this.jobPay(d))}. Open Endorse to start.`, { from: b.name }); this.os.H.dirty = true;
  }
  finish(d, pay = this.jobPay(d), quiet = false) {
    const b = brand(d.b), os = this.os; d.job = null; d.jobT = 200 + this.rnd() * 120; d.done++; d.mood = Math.min(100, d.mood + 10); this.s.jobs++; os.s.flags.job = 1;
    os.pay(pay, `${b.name} job`); if (!quiet) os.text('deals', fill(JOBDONE[b.voice], b, pay), { from: b.name }); os.H.dirty = true; os.save();
  }
  fail(d) { const b = brand(d.b); d.job = null; d.jobT = 240; d.mood = Math.max(0, d.mood - 18); this.os.text('deals', fill(JOBFAIL[b.voice], b), { from: b.name }); this.os.H.dirty = true; }
  // the button on the job card: do it, or be told what it needs. Returns 'shoot' when the ad shoot opens
  go(d) {
    const j = d.job, os = this.os, b = brand(d.b), W = this.world; if (!j) return '';
    if (j.k === 'drink') { if (W && !W.roof()) { os.say('Get up on a rooftop first, then press this.'); return ''; } const why = W ? W.drink(b) : ''; if (why) { os.say(why); return ''; } this.fan(`Vanguard is on a roof having a ${THING[b.id] || b.name}. I can see him from my office. #ad`); this.finish(d); return 'done'; }
    if (j.k === 'ad') { this.shoot(d); return 'shoot'; }
    if (j.k === 'wear') { this.s.patch = d.b; this.s.patchOn = true; W?.fresh(); os.say(`${b.name} is on your suit. Keep it on while you are out.`); return ''; }
    if (j.k === 'launch' || j.k === 'stunt') { os.mark(j.x, j.z, j.k === 'launch' ? `${b.name} launch` : `${b.name} billboard`); return ''; }
    os.say('When the Ledger reporter next writes to you, give an honest answer. They have been told to ask.'); return '';
  }
  // he gave an interview: any brand waiting for a mention gets one
  mention(kind) {
    for (const d of this.s.deals.slice()) { if (d.job?.k !== 'mention') continue; const b = brand(d.b); if (kind !== 'honest') { if (kind !== 'none') d.mood = Math.max(0, d.mood - 10); continue; } this.os.news(`VANGUARD THANKS ${b.name.toUpperCase()} IN LEDGER INTERVIEW. NOBODY ASKED`, 'neutral'); this.fan(`reporter: "how do you feel?" Vanguard: "like a man who uses ${b.name}." I cannot`); this.finish(d); }
  }

  // ---------------------------------------------------------------- the ad shoot: read the line, pick a take
  shoot(d) { const T = TAKES.slice(), takes = []; while (takes.length < 3) takes.push(T.splice(Math.floor(this.rnd() * T.length) % T.length, 1)[0]); this.sh = { d, b: d.b, step: 0, style: '', said: '', takes, res: null }; return this.sh; }
  shootStyle(i) { const sh = this.sh; if (!sh || sh.step !== 0 || !STYLES[i]) return; sh.style = STYLES[i][0]; sh.said = sh.style === 'off' ? this.pick(OFFSCRIPT) : `"${LINES[sh.b]}"`; sh.step = 1; this.os.H.dirty = true; }
  shootTake(i) {
    const sh = this.sh, os = this.os, s = this.s; if (!sh || sh.step !== 1 || !sh.takes[i]) return null; const d = sh.d, b = brand(sh.b), off = sh.style === 'off';
    const score = TASTE[b.voice][sh.style] + sh.takes[i][1], tier = score >= 1 ? 'great' : score <= -1 ? 'bad' : 'fine', base = this.jobPay(d, 'ad'), pay = r50(base * { great: 1.5, fine: 1, bad: 0.4 }[tier]);
    d.mood = Math.max(0, Math.min(100, d.mood + { great: 20, fine: 8, bad: -15 }[tier] - 10));          /* finish() gives the usual ten back */
    os.fans({ great: 40000, fine: 8000, bad: 90000 }[tier] + (off ? 60000 : 0)); os.rep(tier === 'fine' ? 0.1 : 0.4, 0, tier === 'bad' ? `the ${b.name} outtakes leaked` : `the ${b.name} ad`);
    this.fan(fill(this.pick(MEMES[off ? 'off' : tier]), b, 0, { tag: '#VanguardBlooper' }), tier === 'bad' ? 'good' : 'neutral', 2.2); if (tier !== 'bad') this.post(b, `NEW: Vanguard for ${b.name}. ${b.slogan} #ad`);
    s.quotes = [sh.b, ...s.quotes.filter(q => q !== sh.b)].slice(0, 4); os.s.flags.shoot = 1;
    sh.res = { tier, pay, text: fill(this.pick(SHOOT[tier]), b) }; sh.step = 2; if (d.job?.k === 'ad' && s.deals.includes(d)) this.finish(d, pay, true); else os.pay(pay, `${b.name} ad`);
    os.text('deals', sh.res.text, { from: b.name, silent: true }); if (d.mood <= 0 && s.deals.includes(d)) this.drop(d, 'that ad shoot'); this.world?.fresh(); os.H.dirty = true; return sh.res;
  }
  shootEnd() { this.sh = null; this.os.H.dirty = true; }

  // ---------------------------------------------------------------- the reporter and the dodgy ones
  cut(d) { const s = this.s, b = brand(d.b), os = this.os; if (!s.deals.includes(d)) return; s.deals.splice(s.deals.indexOf(d), 1); s.out[b.id] = 2; if (s.patch === b.id) s.patch = ''; os.rep(1.5, 0, `cut ties with ${b.name}`); os.news(fill(EXPOSE.cut, b), 'good'); os.text('deals', `${b.name}: "You will regret the tone of that."`, { from: b.name }); this.world?.fresh(); os.save(); }
  story(st) {
    const s = this.s, os = this.os, b = brand(st.b), d = this.deal(st.b); s.story = null; if (!d) return;
    os.news(EXPOSE.story[b.id] || `LEDGER: WHO IS PAYING VANGUARD? ${b.name.toUpperCase()}`, 'bad'); os.rep(st.hard ? -8 : -5, 1, `the Ledger: paid by ${b.name}`); os.s.flags.exposed = 1; d.exposed = true;
    this.fan(`so the "${b.slogan}" people are who we thought they were. and he took the money.`, 'bad', 2.6);
    for (const q of s.deals.slice()) { if (q === d) continue; const qb = brand(q.b); if (qb.shady) continue; q.mood = Math.max(0, q.mood - 25); if (qb.nerve < 0.3 || q.mood <= 0) this.drop(q, 'the Ledger story'); }
    if (b.id === 'honest') { s.deals.splice(s.deals.indexOf(d), 1); s.out[b.id] = 2; if (s.patch === b.id) s.patch = ''; os.text('deals', 'M&D Honest Construction: the police have the books. This number will stop working. You never heard of us.', { from: b.name }); }
    this.world?.fresh(); os.save();
  }

  // ---------------------------------------------------------------- a brand of his own
  // '' when he may start one, otherwise what is still missing
  canBrand() { const s = this.s, r = this.os.app.rep; if (s.own) return ''; if (s.jobs < 3) return `Finish three sponsor jobs first (${s.jobs} of 3).`; if (r.love < 65 && r.fear < 65) return 'The city has to care about you first, one way or the other: Love or Fear at 65.'; return ''; }
  ownIncome() { const r = this.os.app.rep; return r50(1200 + Math.max(r.love, r.fear * 0.8) * 45 + Math.min(3000, (r.followers || 0) / 2e4)); }
  brandStart(a, b, c, p) {
    const s = this.s, os = this.os, why = this.canBrand(); if (why) { os.say(why); return false; } if (!NAME_A[a] || NAME_B[b] === undefined || !COLORS[c] || !PRODUCTS[p]) return false;
    const re = !!s.own; if (re && s.own.a === a && s.own.b === b && s.own.c === c && s.own.p === p) return false; if (!os.spend(re ? REBRAND_COST : BRAND_COST, re ? 'Rebrand' : 'Starting your brand')) return false;
    s.own = { a, b, c, p, got: re ? s.own.got : 0 }; const o = this.own; os.s.flags.brand = 1;
    os.news(re ? `VANGUARD'S BRAND IS NOW ${o.name}: ${o.what.toUpperCase()}` : `VANGUARD LAUNCHES ${o.name}: ${o.what.toUpperCase()}. "${o.slogan.toUpperCase()}"`, 'neutral');
    this.fan(`${o.name} ${o.what.toLowerCase()} is real and I have already pre-ordered two`, 'good', 2.4); this.fan(`he made his own ${o.what.toLowerCase()}. of course he did. "${o.slogan}"`, 'neutral', 1.6);
    os.text('deals', `${o.name} is live. Your face is going up all over the city. Sales land every payday.`, { from: 'Lorna Vex' }); this.world?.fresh(); os.save(); return true;
  }

  // ---------------------------------------------------------------- something the public saw him do
  event(e) {
    if (!e || e.theirs) return; const s = this.s, os = this.os, r = os.app.rep, T = this.time;
    // one of their own shops, wrecked
    if (e.type === 'property' && e.detail?.what === 'shop') { for (const d of s.deals.slice()) { const b = brand(d.b); if (!(b.shop.includes(e.detail.kind) || b.name === e.detail.name) || T - (d.storeT ?? -99) < 20) continue; d.storeT = T; d.mood = Math.max(0, d.mood - 45); os.text('deals', this.pick(STORE), { from: b.name }); if (d.mood <= 0) this.drop(d, 'he wrecked their store'); } return; }
    // what the contract pays extra for
    if ((e.witnesses || 0) > 0) for (const d of s.deals) if (d.term > 0 && (d.bonus === 'rescue' && e.type === 'rescue' || d.bonus === 'arrest' && e.type === 'crime_stopped' && !e.lethal && !e.killed)) { const n = r50(d.pay * BONUSES.find(q => q.id === d.bonus).k); d.got += n; os.pay(n, `${brand(d.b).name}: ${d.bonus}`); }
    // saving people with their logo on his arm
    if ((e.type === 'rescue' || (e.type === 'crime_stopped' && !e.lethal && !e.killed)) && (e.witnesses || 0) > 0) { const d = s.patchOn && this.deal(s.patch); if (d && T - (d.hapT ?? -99) > 45) { const b = brand(d.b), n = Math.max(1, e.saved || 1), bonus = r50(d.pay * 0.1 * Math.min(n, 5)); d.hapT = T; d.mood = Math.min(100, d.mood + 12); os.pay(bonus, `${b.name}: their logo on a rescue`); this.post(b, fill(this.pick(HAPPY), b, 0, { n: n === 1 ? 'someone' : n + ' people' }), 'good', 2); os.s.flags.logo = 1; } return; }
    if (!e.public && !os.live) return; const bad = (e.killed || 0) > 0 || e.type === 'attack_police' || e.type === 'attack_military' || (e.type === 'civilian_hurt' && !e.minor) || (e.type === 'building_down' && e.method !== 'rival'); if (!bad) return;
    const sev = (e.killed ? 0.6 : 0.3) + (e.filmed || os.live ? 0.3 : 0), why = e.killed ? 'deaths on camera' : e.type === 'building_down' ? 'a building came down' : 'violence in the street';
    for (const d of s.deals.slice()) {
      const b = brand(d.b);
      if (d.kind === 'face' && d.term > 0 && T - (d.fineT ?? -99) > 60) { d.fineT = T; const n = Math.min(d.pay, Math.max(0, os.s.money)); if (n) os.pay(-n, `${b.name}: clean image clause`); os.text('deals', `Page four, paragraph two: you do not hurt people where our customers can see it. That was a payday.`, { from: b.name }); }
      if (this.rnd() < sev * (1 - b.nerve) * (d.term > 0 ? 0.5 : 1)) { this.drop(d, why); continue; }
      if (b.nerve > 0.8) {          /* a few like him better this way */
        d.mood = Math.min(100, d.mood + 6);
        if (r.fear >= 50 && T - (d.raiseT ?? -1e9) > PERIOD) { d.raiseT = T; d.pay = r50(d.pay * 1.1); os.text('deals', fill(this.pick(FEARED), b), { from: b.name }); }
        else if (this.rnd() < 0.3) this.post(b, fill(this.pick(STAY), b), 'neutral', 1.5);
      } else d.mood = Math.max(0, d.mood - 6);
    }
  }

  step(dt) {
    const s = this.s, os = this.os, r = os.app.rep, p = os.app.player;
    { const A = os.s.ask; for (const k of ['deals', 'press']) if (String(A[k] || '').startsWith('sp:') && !this.beat(A[k])) delete A[k]; }          /* a reply to an offer that is gone */
    for (const o of s.offers.slice()) if ((o.left -= dt) <= 0) { s.offers.splice(s.offers.indexOf(o), 1); this._ask(); os.H.dirty = true; }
    if ((s.next -= dt) <= 0) { s.next = 240 + this.rnd() * 220; if (s.offers.length < 2 && s.deals.length + s.offers.length < 5) this.offer(); }
    let jobs = 0; for (const d of s.deals) if (d.job) jobs++;
    for (const d of s.deals.slice()) {
      const b = brand(d.b), j = d.job;
      if (!j) { if ((d.jobT -= dt) <= 0) { if (jobs < 2) { this._job(d); jobs++; } else d.jobT = 30; } }
      else {
        if (j.k === 'wear') { if (s.patchOn && s.patch === d.b) { j.prog += dt; if (j.prog >= WEAR_TIME) { this.finish(d); continue; } } }
        else if (j.k === 'launch' && p) { const near = Math.hypot(p.pos.x - j.x, p.pos.z - j.z) < 30 && p.mode === 'ground' && (p.speed || 0) < 4; if (near) { j.prog += dt; if (j.prog >= 4) { this.world?.cheer?.(j.x, j.z); this.fan(`Vanguard just LANDED at the ${b.name} launch. I got a photo. I am shaking.`, 'good', 1.8); this.finish(d); continue; } } else j.prog = 0; }
        else if (j.k === 'stunt' && p) { if (Math.hypot(p.pos.x - j.x, p.pos.z - j.z) < 55 && Math.abs(p.pos.y - j.y) < 45 && (p.speed || 0) > 45) { this.fan(`he just buzzed the ${b.name} billboard at about a thousand miles an hour. ad of the year`, 'good', 1.8); this.finish(d); continue; } }
        if ((j.left -= dt / (1 + (os.app.staff?.k('assistant') || 0))) <= 0) this.fail(d);
      }
      // the dodgy ones: sooner or later the Ledger reads the accounts
      if (b.shady && !d.exposed && !s.story) { d.exp = (d.exp || 0) + dt; if (!d.asked && d.exp > 420 && !os.s.ask.press) { d.asked = true; os.text('press', fill(EXPOSE.ask, b)); os.s.ask.press = 'sp:expose:' + d.b; } else if (d.asked && d.exp > 720) { if (os.s.ask.press === 'sp:expose:' + d.b) delete os.s.ask.press; s.story = { b: d.b, t: 5, hard: false }; } }
    }
    if (s.story && (s.story.t -= dt) <= 0) this.story(s.story);
    if ((s.pay -= dt) <= 0) {
      s.pay = PERIOD;
      for (const d of s.deals.slice()) {
        const b = brand(d.b);
        if (!b.shady && (r.love < 25 || r.fear > 30 + b.nerve * 70)) { this.drop(d, r.fear > 50 ? 'the city turned on him' : 'his approval collapsed'); continue; }
        if (d.mood < 15) { this.drop(d, 'he never showed up'); continue; }
        d.got += d.pay; os.pay(d.pay, `${b.name} payday`); const q = d.term > 0 && BONUSES.find(z => z.id === d.bonus); if (q && (q.id === 'fame' && r.love >= 75 || q.id === 'fear' && r.fear >= 60)) { const n = r50(d.pay * q.k); d.got += n; os.pay(n, `${b.name}: ${q.name.toLowerCase()}`); }
        if (d.term > 0 && --d.term === 0) { const c = CONTRACTS.find(z => z.id === d.kind), n = r50(d.pay * (c?.end || 0)); d.kind = 'hand'; d.bonus = ''; d.mood = Math.min(100, d.mood + 20); d.got += n; os.pay(n, `${b.name}: contract finished`); os.text('deals', `You saw the whole contract through. ${money(n)} is on its way, and we would like to carry on without paperwork.`, { from: b.name }); this.post(b, `A whole season with Vanguard. Nobody else can say that. ${b.slogan} #ad`, 'good', 1.8); }
      }
      if (s.own) { const n = this.ownIncome(); s.own.got += n; os.pay(n, `${this.own.name} sales`); }
    }
  }
}
