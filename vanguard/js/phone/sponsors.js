// Sponsors: invented companies that pay Vanguard to be seen with them, and drop him when he embarrasses them.
// In-game money only. No company here exists, and none is modelled on one that does.
const pick = a => a[Math.floor(Math.random() * a.length)];

// id, name, what they sell, slogan, colours, pay per period at full reputation, how they take bad behaviour:
//   nerve 0..1  how much fear they put up with (1 = likes him feared)   shady  pays most, a reporter may expose it
//   rival       brands in the same group will not share him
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

const OFFER = {
  loud: ['{name} WANTS YOU!!! {pay} every payday to be the FACE of {what}!!! Say YES!!!', 'BIG NEWS: {name} + VANGUARD = {pay} a payday. We already printed the shirts. Please say yes.'],
  gentle: ['Hello from {name}. We would be honoured to work with you. {pay} each payday, and no stunts, we promise.', '{name} would like to offer you {pay} a payday. We think you are very nice.'],
  cool: ['{name}. You. {pay} a payday. No speeches.', '{name} is offering {pay} a payday. We do not chase. This is us chasing.'],
  posh: ['{name} is prepared to offer {pay} per payday for a tasteful association. Our lawyers have approved the word "tasteful".', 'On behalf of {name}: {pay} each payday. Discretion expected. Yours, as a rule.'],
  cold: ['{name} has a proposal. {pay} per payday. We do not ask what you do in your own time.', '{name}: {pay} a payday. We value results. We are not sentimental about methods.'],
};
const DROP = {
  loud: '{name} is PAUSING our partnership with Vanguard. We are NOT yelling about this.',
  gentle: '{name} has ended its relationship with Vanguard. We wish everyone, and we do mean everyone, a safe week.',
  cool: '{name} no longer works with Vanguard. That is the statement.',
  posh: '{name} has concluded its association with Vanguard, effective immediately. We will not be taking questions.',
  cold: '{name} has reviewed the partnership and found it no longer represents value.',
};
const STAY = ['{name} stands by Vanguard. Strength sells.', '{name} sees no reason to review the partnership. Sales are up.'];
const fill = (t, b, pay) => t.replace(/\{(\w+)\}/g, (_, k) => k === 'pay' ? '$' + pay.toLocaleString('en-US') : b[k] ?? '');

export const PERIOD = 300;          // seconds of play between paydays

export class Sponsors {
  constructor(os) { this.os = os; this.s = { deals: [], offers: [], out: {}, next: 140, pay: PERIOD, n: 0 }; }
  data() { const s = this.s; return { deals: s.deals.map(d => ({ b: d.b, pay: d.pay, got: d.got || 0 })), offers: s.offers.map(o => ({ b: o.b, pay: o.pay, left: Math.round(o.left) })), out: s.out, next: Math.round(s.next), pay: Math.round(s.pay), n: s.n }; }
  load(d) {
    if (!d || typeof d !== 'object') return; const s = this.s, num = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or;
    s.deals = (Array.isArray(d.deals) ? d.deals : []).filter(q => brand(q?.b)).slice(0, 3).map(q => ({ b: q.b, pay: num(q.pay, 0, 1e6, 1000), got: num(q.got, 0, 1e9, 0) }));
    s.offers = (Array.isArray(d.offers) ? d.offers : []).filter(q => brand(q?.b)).slice(0, 4).map(q => ({ b: q.b, pay: num(q.pay, 0, 1e6, 1000), left: num(q.left, 0, 1e5, 300) }));
    s.out = {}; if (d.out && typeof d.out === 'object') for (const k in d.out) if (brand(k)) s.out[k] = num(d.out[k], 0, 99, 1);
    s.next = num(d.next, 0, 1e5, 140); s.pay = num(d.pay, 0, PERIOD, PERIOD); s.n = num(d.n, 0, 1e6, 0);
  }
  has(id) { return this.s.deals.some(d => d.b === id); }
  // what a brand would pay him today: more when he is loved, or, for the ones with nerve, when he is feared
  worth(b) { const r = this.os.app.rep, k = 0.35 + 0.65 * Math.max(r.love / 100, b.nerve > 0.8 ? r.fear / 100 : 0) + Math.min(0.4, r.followers / 2.5e8); return Math.round(b.pay * k / 50) * 50; }
  // would this brand be seen with him at all?
  wants(b) { const r = this.os.app.rep; if (this.s.out[b.id] >= 2) return false; if (b.shady) return r.fear >= 25 || r.crim >= 20 || this.s.n >= 3; return r.love >= 40 && r.fear <= 20 + b.nerve * 70; }
  hurry() { this.s.next = Math.min(this.s.next, 6); }
  offer(b = null) {
    const s = this.s, list = BRANDS.filter(q => !this.has(q.id) && !s.offers.some(o => o.b === q.id) && this.wants(q)); b = b || pick(list); if (!b || s.offers.length >= 3) return null;
    const o = { b: b.id, pay: this.worth(b), left: 600 }; s.offers.push(o); s.n++;
    this.os.text('deals', fill(pick(OFFER[b.voice]), b, o.pay), { from: b.name }); this.os.H.dirty = true; return o;
  }
  // why he cannot sign: three at most, and rivals will not share him
  blocked(b) { const s = this.s; if (s.deals.length >= 3) return 'You already have three sponsors. Drop one first.'; const r = b.rival && s.deals.find(d => brand(d.b).rival === b.rival); return r ? `${brand(r.b).name} will not share you with ${b.name}.` : ''; }
  accept(o) {
    const s = this.s, b = brand(o.b), why = this.blocked(b); if (why) { this.os.say(why); return false; }
    s.offers.splice(s.offers.indexOf(o), 1); s.deals.push({ b: o.b, pay: o.pay, got: 0 }); this.os.s.flags.deal = 1;
    this.os.text('deals', `Signed with ${b.name}: $${o.pay.toLocaleString('en-US')} every payday. "${b.slogan}"`, { from: 'Lorna Vex' }); this.os.pay(Math.round(o.pay * 0.5), `${b.name} signing bonus`);
    this.os.app.phone.feed.post({ author: this.author(b), text: `Proud to announce: Vanguard is the new face of ${b.name}. ${b.slogan} #ad`, tone: 'neutral', weight: 1.6 }); this.os.save(); return true;
  }
  refuse(o) { const s = this.s, b = brand(o.b); s.offers.splice(s.offers.indexOf(o), 1); this.os.text('deals', `${b.name}: "A shame. The offer stays in a drawer."`, { from: b.name }); }
  quit(d) { const s = this.s, b = brand(d.b); s.deals.splice(s.deals.indexOf(d), 1); s.out[b.id] = (s.out[b.id] || 0) + 1; this.os.text('deals', `You ended the deal with ${b.name}. Their lawyers have sent a very long email.`, { from: 'Lorna Vex' }); this.os.save(); }
  author(b) { return { voice: 'O', name: b.name, handle: b.id + '_official', color: b.col, org: true, verified: true, reach: 30000, stance: 0 }; }
  drop(d, why) {
    const s = this.s, b = brand(d.b), os = this.os; s.deals.splice(s.deals.indexOf(d), 1); s.out[b.id] = (s.out[b.id] || 0) + 1; os.s.flags.dropped = 1;
    const t = fill(DROP[b.voice], b, 0); os.app.phone.feed.post({ author: this.author(b), text: t, tone: 'bad', weight: 3 }); os.app.news?.push(`${b.name.toUpperCase()} DROPS VANGUARD ${why ? 'AFTER ' + why.toUpperCase() : ''}`.trim(), 'bad');
    os.text('deals', `${b.name} has dropped you. Their statement: "${t}"`, { from: 'Lorna Vex' }); os.notify('Sponsor lost', `${b.name} has dropped you.`, 'spons'); os.save();
  }
  // something the public saw him do
  event(e) {
    if (e.theirs) return;
    if (!e.public && !this.os.live) return; const bad = (e.killed || 0) > 0 || e.type === 'attack_police' || e.type === 'attack_military' || (e.type === 'civilian_hurt' && !e.minor) || (e.type === 'building_down' && e.method !== 'rival'); if (!bad) return;
    const sev = (e.killed ? 0.6 : 0.3) + (e.filmed || this.os.live ? 0.3 : 0), why = e.killed ? 'deaths on camera' : e.type === 'building_down' ? 'a building came down' : 'violence in the street';
    for (const d of this.s.deals.slice()) { const b = brand(d.b); if (Math.random() < sev * (1 - b.nerve)) this.drop(d, why); else if (b.nerve > 0.8 && Math.random() < 0.3) this.os.app.phone.feed.post({ author: this.author(b), text: fill(pick(STAY), b, 0), tone: 'neutral', weight: 1.5 }); }
  }
  step(dt) {
    const s = this.s, os = this.os, r = os.app.rep;
    for (const o of s.offers.slice()) if ((o.left -= dt) <= 0) { s.offers.splice(s.offers.indexOf(o), 1); os.H.dirty = true; }
    if ((s.next -= dt) <= 0) { s.next = 240 + Math.random() * 220; if (s.offers.length < 2 && s.deals.length + s.offers.length < 5) this.offer(); }
    if ((s.pay -= dt) <= 0) {
      s.pay = PERIOD;
      for (const d of s.deals.slice()) { const b = brand(d.b); if (!b.shady && (r.love < 25 || r.fear > 30 + b.nerve * 70)) { this.drop(d, r.fear > 50 ? 'the city turned on him' : 'his approval collapsed'); continue; } d.got += d.pay; os.pay(d.pay, `${b.name} payday`); }
    }
  }
}
