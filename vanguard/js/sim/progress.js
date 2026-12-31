// What he keeps between visits: public image, suit, experience and the powers he has trained, his record and the front
// pages he made. Kept in this browser only (localStorage); nothing is sent anywhere.
//
// Every deed teaches him something, good or bad. Enough experience is a new rank, a rank is a training point, and
// points buy steps in six powers from the pause menu or at home.
import { EV } from '../core/events.js';
import { params } from '../core/config.js';
import { OLD_SUITS } from '../gfx/suits.js';
import { SKILLS, NEW, COST, NCOST, total, ntotal, PCOST, titleAt, rewardAt, BOOSTS, BOOST_MAX, POINT_CASH, ASCEND, HEAD, GLOWS, PERKS } from './training.js';

export const KEY = 'vanguard.save.v1';
export const POWERS = SKILLS;
const need = n => n <= 35 ? 100 * n + 15 * n * n : 21875 + 1150 * (n - 35);        // experience for rank n: harder up to 35, then always the same step
const XP = {
  [EV.RESCUE]: e => Math.min(300, 30 + 15 * (e.saved || 1)), [EV.CRIME_STOPPED]: e => e.detail?.by ? 15 : e.method === 'released' ? 0 : e.method === 'arrest' ? 80 : 55, [EV.CIVILIAN_HURT]: () => 6, [EV.ATTACK_POLICE]: () => 14, [EV.ATTACK_MILITARY]: () => 28,
  [EV.BUILDING_DOWN]: e => e.method === 'rival' ? 0 : 40, [EV.INTIMIDATE]: () => 10, [EV.SELFIE]: () => 12, [EV.PLANE]: e => /saved|landed/.test(e.outcome) ? 500 : e.outcome === 'hard_landing' ? 250 : 0,
  [EV.RIVAL]: e => ({ beaten: 300, spared: 200, killed: 200, humiliated: 200, ally: 300, peace: 200 }[e.outcome] || 0),
};
export const STATS = [['saved', 'People saved'], ['crimes', 'Criminals stopped'], ['arrests', 'Arrests'], ['planes', 'Airliners saved'], ['rival', 'Times he beat Halcyon'], ['press', 'Press conferences and fan meets'], ['selfies', 'Selfies'], ['km', 'Kilometres flown'], ['top', 'Fastest, km/h'], ['killed', 'People killed'], ['sun', 'Thrown into the sun'], ['buildings', 'Buildings brought down']];

export class Progress {
  constructor(app) {
    this.app = app; this.on = !params.nolock || params.save; this.xp = 0; this.spent = 0; this.lv = {}; this.stats = {}; this.pages = []; this.suit = 'sovereign'; this.time = 0; this.t = 0; this.lastPos = null;
    this.pr = this._pr(null); for (const k in POWERS) this.lv[k] = 0; for (const [k] of STATS) this.stats[k] = 0;
    this.k = {}; this._apply(); this.found = this.on && this._load(); this.rank0 = this.rank;
    app.log.on(e => this._event(e)); app.news.on(i => this._page(i));
    addEventListener('pagehide', () => this.save()); addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }
  _apply() { for (const k in POWERS) this.k[k] = SKILLS[k].k[this.lv[k]] * (this.app.mods?.mul(k) ?? 1) * (k === 'strength' ? this.app.skills?.fist || 1 : 1) * (this.pr.bo[k] ? k === 'tough' ? 1 / (1 + 0.01 * this.pr.bo[k]) : 1 + 0.01 * this.pr.bo[k] : 1); this.app.hero?.setAura?.(GLOWS[this.pr.glow]?.[1] ?? 0); }

  // ---- ranks for ever: titles, rewards, small boosts and ascension
  _pr(d) { const n = (x, hi = 1e6) => Number.isFinite(+x) ? Math.max(0, Math.min(hi, Math.round(+x))) : 0, bo = {}; for (const k in BOOSTS) bo[k] = n(d?.bo?.[k], BOOST_MAX); return { base: n(d?.base), bonus: n(d?.bonus), used: n(d?.used), rwd: n(d?.rwd), asc: n(d?.asc, 999), glow: GLOWS[d?.glow] ? d.glow : '', perks: (Array.isArray(d?.perks) ? d.perks : []).filter(k => PERKS[k]), bo, tried: (Array.isArray(d?.tried) ? d.tried : []).filter(k => typeof k === 'string').slice(0, 40) }; }
  perk(k) { return this.pr.perks.includes(k); }
  get title() { return (this.pr.asc ? 'Ascended · ' : '') + titleAt(this.rank, this.app.rep.fear > this.app.rep.love); }
  get maxed() { const K = this.app.skills; if (!K) return false; for (const k in POWERS) if (this.lv[k] < 10) return false; for (const k in NEW) if ((K.real || K.pw)[k] < 3) return false; return true; }
  // what the ranks behind him still owe him
  settle() {
    const p = this.pr, app = this.app; let cash = 0, pts = 0, top = 0; while (p.rwd + 25 <= this.rank) { p.rwd += 25; top = p.rwd; const w = rewardAt(p.rwd); cash += w.money; pts += w.points; } if (!top) return false;
    p.bonus += pts; app.phone?.os?.pay(cash, `rank ${top} reward`); app.hud.toast(`Rank ${top} reward`, `$${cash.toLocaleString('en-US')} and ${pts} extra training points.`, 'rank'); app.audio?.ui?.('notify'); this.save(); return true;
  }
  boost(k) { const p = this.pr; if (!this.maxed || !(k in BOOSTS) || p.bo[k] >= BOOST_MAX || this.points < 1) return false; p.used++; p.bo[k]++; this._apply(); this.save(); return true; }
  cash() { if (!this.maxed || this.points < 1) return false; this.pr.used++; this.app.phone?.os?.pay(POINT_CASH, 'a training point turned into money'); this.save(); return true; }
  get canAscend() { return this.rank >= this.pr.base + ASCEND; }
  ascend(glow, perk) {
    if (!this.canAscend || !GLOWS[glow] || !PERKS[perk]) return false; const p = this.pr, K = this.app.skills; p.asc++; p.glow = glow; if (!p.perks.includes(perk)) p.perks.push(perk); p.base = this.rank; p.bonus = HEAD; p.used = 0; for (const k in POWERS) this.lv[k] = 0; this.spent = 0; K.load(null); this._apply(); this.save(); this.app.hud.toast('Ascended', `${GLOWS[glow][0]} light, and ${PERKS[perk][0].toLowerCase()}. ${this.points} points to begin again.`, 'rank'); return true;
  }

  _load() {
    let d; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return false; } if (!d || d.v !== 1) return false;
    const n = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or, rep = this.app.rep;
    rep.love = n(d.love, 0, 100, rep.love); rep.fear = n(d.fear, 0, 100, rep.fear); rep.followers = n(d.followers, 0, 8e9, rep.followers); rep.owed = n(d.owed, 0, 15, 0); rep.crim = n(d.crim, 0, 100, 0); rep.blood = n(d.blood, 0, 40, 0); rep.history = (Array.isArray(d.hist) ? d.hist : []).filter(h => h && typeof h.why === 'string').slice(0, 40).map(h => ({ at: String(h.at || '').slice(0, 8), t: -1e9, love: n(h.love, -100, 100, 0), fear: n(h.fear, -100, 100, 0), why: h.why.slice(0, 90), who: String(h.who || '').slice(0, 40), n: n(h.n, 1, 9999, 1) }));
    // Saves made while punches still hit people they never touched: nothing in them says which hits were real, so the
    // reputation starts again from neutral, once. Everything else stays, and the old numbers are kept in the save.
    if (d.r !== 2) { this.before = { love: rep.love, fear: rep.fear, followers: rep.followers }; rep.history = []; rep.reset('repaired: punches had counted hits that never happened'); this.repaired = true; } else this.before = d.before || null;
    // Saves from the time when scaring a criminal frightened the whole street: that fear comes off again, once, and goes where it belonged.
    if (d.r === 2 && d.c !== 1) { let l = 0, fe = 0; for (const h of rep.history) if (/\(rubble\)/.test(h.why)) { l -= Math.min(0, h.love); fe += Math.max(0, h.fear); h.love = h.fear = 0; } fe = Math.min(fe, rep.fear); l = Math.min(l, 100 - rep.love); if (l > 0.05 || fe > 0.05) { rep.love += l; rep.fear -= fe; rep.history.unshift({ at: '', t: -1e9, love: l, fear: -fe, why: 'repaired: people under the rubble were counted against him a second time', who: '', n: 1 }); this.repairedRubble = { love: l, fear: fe }; } }          /* a collapse nobody saw was blamed on him by whoever found the rubble: what the record still shows of that is given back */
    if (d.r === 2 && d.h !== 1) { let l = 0, fe = 0; for (const h of rep.history) if (/Halcyon brought down a building|hit by what Halcyon brought down|the fight with Halcyon/.test(h.why)) { l -= Math.min(0, h.love); fe += Math.max(0, h.fear); h.love = h.fear = 0; } fe = Math.min(fe, rep.fear); l = Math.min(l, 100 - rep.love); if (l > 0.05 || fe > 0.05) { rep.love += l; rep.fear -= fe; rep.history.unshift({ at: '', t: -1e9, love: l, fear: -fe, why: 'repaired: what Halcyon broke had been counted against him', who: '', n: 1 }); this.repairedRival = { love: l, fear: fe }; } }          /* what the other flier broke was charged to him: what the record still shows of that is given back */
    if (d.r === 2 && d.m !== 1) { let l = 0, fe = 0; for (const h of rep.history) if (/^damaged property|never said a word about|did not show up for an apology/.test(h.why)) { l -= Math.min(0, h.love); fe += Math.max(0, h.fear); h.love = h.fear = 0; } fe = Math.min(fe, rep.fear); l = Math.min(l, 100 - rep.love); if (l > 0.05 || fe > 0.05) { rep.love += l; rep.fear -= fe; rep.history = rep.history.filter(h => h.love || h.fear); rep.history.unshift({ at: '', t: -1e9, love: l, fear: -fe, why: 'given back: your own walls, and apologies nobody was owed', who: '', n: 1 }); this.repairedMine = { love: l, fear: fe }; } }          /* he paid for walls of his own. The record does not say whose they were, so all of it that is still there is given back */
    if (d.r === 2 && d.f !== 1) { let cut = 0; for (const h of rep.history) if (/scared off|frightened people/.test(h.why) && h.fear > 0) { cut += h.fear; h.fear = 0; } cut = Math.min(cut, rep.fear); if (cut > 0.05) { rep.fear -= cut; rep.crim = Math.min(100, rep.crim + cut); rep.history.unshift({ at: '', t: -1e9, love: 0, fear: -cut, why: 'repaired: scaring criminals never frightened the public', who: '', n: 1 }); } }
    /* people used to sink through the deck of the pier when they made way for him, and it was put down to him */
    if (d.r === 2 && d.w !== 1) { let l = 0, fe = 0, dead = 0; for (const h of rep.history) if (/landing shockwave|by flying into them|^ran into/.test(h.why)) { if (/killed/.test(h.why)) dead += h.n || 1; l -= Math.min(0, h.love); fe += Math.max(0, h.fear); h.love = h.fear = 0; } fe = Math.min(fe, rep.fear); l = Math.min(l, 100 - rep.love); if (l > 0.05 || fe > 0.05) { rep.love += l; rep.fear -= fe; rep.blood = Math.max(0, rep.blood - dead); if (d.stats) d.stats.killed = Math.max(0, (d.stats.killed || 0) - dead); rep.history.unshift({ at: '', t: -1e9, love: l, fear: -fe, why: 'repaired: people fell through the pier, and that was never you', who: '', n: 1 }); this.repaired3 = true; } }
    this.app.saga.load(d.saga, n(d.stats?.rival, 0, 1e9, 0)); this.app.family.load(d.fam); this.app.conductor.load(d.cond); this.decorSaved = d.dec || null; this.app.decor?.load(d.dec); this.fortSaved = d.fort || null; this.app.siloSaved = d.silo || null; this.app.silo?.load(d.silo); this.app.siegeSaved = d.siege || null; this.app.siege?.load(d.siege); this.app.amendsSaved = d.amends || null; this.app.amends?.load(d.amends); this.app.talkSaved = d.talk || null; this.app.talk?.load(d.talk); this.app.fort?.load(d.fort); this.app.rewards?.load(d.rw); this.app.phone?.os?.load(d.ph); this.xp = n(d.xp, 0, 1e7, 0); this.time = n(d.time, 0, 1e9, 0); this.suit = typeof d.suit === 'string' ? d.suit : 'sovereign'; this.suit = OLD_SUITS[this.suit] || this.suit;          /* saves from before the new suits: the old default becomes the new one */
    for (const k in POWERS) this.lv[k] = Math.round(n(d.lv?.[k], 0, 10, 0)); this.gearSaved = d.gear || null; this.app.gear?.load(d.gear); this.trailSaved = d.trail || null; this.app.trails?.load(d.trail); this.skSaved = d.sk || null; this.pr = this._pr(d.pr); this.app.skills?.load(d.sk); for (const [k] of STATS) this.stats[k] = n(d.stats?.[k], 0, 1e9, 0);
    this.spent = 0; for (const k in POWERS) this.spent += total(this.lv[k]); for (const k in NEW) this.spent += ntotal(Math.round(n(d.sk?.pw?.[k], 0, 3, 0))); for (const p of ['hero', 'tyrant']) for (let i = 0; i < Math.round(n(d.sk?.pa?.[p], 0, 6, 0)); i++) this.spent += PCOST[i]; if (this.points < 0) { for (const k in POWERS) this.lv[k] = 0; this.spent = 0; this.skSaved = null; this.app.skills?.load(null); }
    this.pages = (Array.isArray(d.pages) ? d.pages : []).filter(p => p && typeof p.headline === 'string').slice(-8).map(p => ({ headline: p.headline.slice(0, 200), outlet: String(p.outlet || '').slice(0, 40), date: String(p.date || '').slice(0, 30), img: typeof p.img === 'string' && p.img.startsWith('data:image/jpeg') ? p.img : null }));
    this._apply(); return true;
  }
  // everything that is kept, as plain data (sim/slots.js puts the same thing into its saves)
  pack() {
    const r = this.app.rep; return { talk: this.app.talk ? this.app.talk.data() : this.app.talkSaved || undefined, trail: this.app.trails ? this.app.trails.data() : this.trailSaved || undefined, gear: this.app.gear ? this.app.gear.data() : this.gearSaved || undefined, pr: this.pr, sk: this.app.skills ? this.app.skills.data() : this.skSaved || undefined, dec: this.app.decor ? this.app.decor.data() : this.decorSaved || undefined, fort: this.app.fort ? this.app.fort.data() : this.fortSaved || undefined, silo: this.app.silo ? this.app.silo.data() : this.app.siloSaved || undefined, siege: this.app.siege ? this.app.siege.data() : this.app.siegeSaved || undefined, amends: this.app.amends ? this.app.amends.data() : this.app.amendsSaved || undefined, v: 1, r: 2, f: 1, c: 1, h: 1, m: 1, w: 1, crim: +r.crim.toFixed(1), before: this.before || undefined, owed: +r.owed.toFixed(2), blood: +r.blood.toFixed(2), hist: r.history.slice(0, 40).map(h => ({ at: h.at, love: +h.love.toFixed(2), fear: +h.fear.toFixed(2), why: h.why, who: h.who, n: h.n })), love: +r.love.toFixed(2), fear: +r.fear.toFixed(2), followers: r.followers, xp: this.xp, time: Math.round(this.time), suit: this.suit, sv: 2, lv: this.lv, stats: this.stats, pages: this.pages, saga: this.app.saga.data(), fam: this.app.family.data(), cond: this.app.conductor.data(), rw: this.app.rewards?.data(), ph: this.app.phone?.os?.data() };
  }
  save() {
    if (!this.on || this.gone) return; const d = this.pack();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { try { d.pages = d.pages.map(p => ({ ...p, img: null })); localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* no storage: play on */ } }
  }
  wipe() { this.gone = true; try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

  get rank() { if (this.xp >= 21875) return 35 + Math.floor((this.xp - 21875) / 1150); let n = 0; while (this.xp >= need(n + 1)) n++; return n; }
  get points() { const p = this.pr; return this.rank - p.base + p.bonus - p.used - this.spent; }
  get toNext() { const r = this.rank; return (this.xp - (r ? need(r) : 0)) / (need(r + 1) - (r ? need(r) : 0)); }
  gain(n) {
    if (!n) return; const r = this.rank; this.xp += Math.round(n * (1 + 0.01 * this.pr.bo.xp) * (this.perk('scholar') ? 1.5 : 1)); if (this.rank > r) { if (Math.floor(this.rank / 10) > Math.floor(r / 10)) this.app.hud.toast('New title', this.title, 'rank'); this.settle(); this.app.hud.toast(`Rank ${this.rank}`, `${this.points === 1 ? 'A training point' : this.points + ' training points'} to spend. Pause and open Training.`, 'rank'); this.app.audio?.ui?.('notify'); this.save(); }
  }
  cost(k) { return COST[this.lv[k]] ?? 0; }
  buy(k) { const c = this.cost(k); if (!c || this.points < c) return false; this.lv[k]++; this.spent += c; this._apply(); this.save(); return true; }

  _event(e) {
    const s = this.stats; this.gain(XP[e.type]?.(e) || 0); if (e.saved) s.saved += e.saved;
    if (e.type === EV.CRIME_STOPPED && e.method !== 'released' && !e.detail?.by) { s.crimes++; if (e.method === 'arrest') s.arrests++; } if (e.type === EV.PLANE && /saved|landed|hard_landing/.test(e.outcome)) s.planes++; if (e.type === EV.SELFIE) s.selfies++;
    if (e.type === EV.RIVAL && e.outcome === 'beaten') s.rival++; if (e.method !== 'rival') { s.killed += e.type === EV.LEAK ? 0 : e.killed || 0; if (e.type === EV.BUILDING_DOWN) s.buildings++; }
  }
  appeared(good) { if (good) { this.stats.press++; this.gain(120); } }

  // the big stories are kept for the wall at home
  _page(item) {
    const e = item.ev, big = item.keep || (e && ([EV.PLANE, EV.BUILDING_DOWN, EV.LEAK, EV.RIVAL].includes(e.type) || (e.type === EV.RESCUE && e.saved > 2) || e.killed > 2 || (e.type === EV.CRIME_STOPPED && this.pages.length < 4))); if (!big) return;
    const p = { headline: item.text, outlet: item.outlet, date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), img: null, ev: e }; Object.defineProperty(p, 'ev', { enumerable: false }); this.pages.push(p); if (this.pages.length > 8) this.pages.shift(); this.onPage?.();
  }
  picture(ev, img) {                                       // the photo of that story has been developed
    const p = this.pages.find(q => q.ev === ev); if (!p) return; const c = document.createElement('canvas'), w = img.width, h = img.height, k = Math.min(w / 16, h / 9); c.width = 320; c.height = 180; c.getContext('2d').drawImage(img, (w - k * 16) / 2, (h - k * 9) / 2, k * 16, k * 9, 0, 0, 320, 180); try { p.img = c.toDataURL('image/jpeg', 0.72); } catch { return; } this.onPage?.();
  }

  step(dt) {
    if (!this.owed0 && this.app.time > 16) { this.owed0 = true; if (this.found) this.settle(); }
    this.time += dt; const p = this.app.player, s = this.stats; if (p.mode === 'air') s.km += p.speed * dt / 1000; s.top = Math.max(s.top, Math.round(p.speed * 3.6)); if ((this.t += dt) > 10) { this.t = 0; this.save(); }
  }
  record() { const f = v => v >= 1000 ? Math.round(v).toLocaleString('en-US') : v % 1 ? v.toFixed(1) : String(v), m = Math.round(this.time / 60); return [['Time played', m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'], ...STATS.map(([k, l]) => [l, f(this.stats[k])]), ...this._duel()]; }
  _duel() { const s = this.app.saga.s, F = this.app.saga.foe.name; if (!s.warned && !s.wins) return []; return [['How it stands with ' + F.charAt(0) + F.slice(1).toLowerCase(), s.ally ? 'uneasy ally' : { finished: 'dead', spared: 'spared, will be back', humiliated: 'humiliated, will be back', peace: 'at peace' }[s.outcome] || (s.losses && !s.wins ? 'beat you' : 'watching you')], ['Hold over the city', this.app.saga.rules ? 'they kneel (' + Math.round(s.awe) + ')' : s.awe > 1 ? 'fading (' + Math.round(s.awe) + ')' : 'none']]; }
}
