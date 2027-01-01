// The phone itself: a home screen of invented apps around HARK, a wallet, texts and calls that change things in the
// city, and what it remembers between visits. Everything is drawn on the same canvas HARK uses and runs offline.
import { C, SW, SH, TOP, BOT, PAD, W, icon, money, short } from './osui.js';
import { CONTACTS, BEATS, CALLS, ACH, pick } from './ostext.js';
import { Sponsors } from './sponsors.js';
import { APPS_TALK } from './apps_talk.js';
import { APPS_LIFE } from './apps_life.js';
import { APPS_CREW } from './apps_crew.js';
import { APPS_CAM, Live } from './apps_cam.js';
import { placeName } from '../world/names.js';

export const WALLS = [['Harbour night', '#0a1428', '#1d4a6b', 0], ['First light', '#3b2a4a', '#e39a6b', 0], ['Slate', '#15171c', '#2c303a', 0], ['Ember', '#1a0a08', '#a8361c', 0], ['Gold leaf', '#1c1508', '#c9a45c', 900], ['Aurora', '#06231f', '#7b2cbf', 1400]];
export const CASES = [['Graphite', 0x15161a, 0], ['Bone', 0xd9d4c7, 0], ['Signal red', 0xa8231c, 300], ['Deep sea', 0x0f3d5c, 300], ['Gold', 0xb08a3c, 2500], ['Fan-made (pink)', 0xff7eb6, 150]];
export const RINGS = [['Classic', [[880, 0], [1100, 0.16], [880, 0.32], [1100, 0.48]]], ['Harbour bell', [[523, 0], [392, 0.3]]], ['Fanfare', [[392, 0], [523, 0.12], [659, 0.24], [784, 0.4]]], ['Pager', [[1500, 0], [1500, 0.12], [1500, 0.24]]]];
const ORDER = ['hark', 'pings', 'dial', 'lens', 'roll', 'beam', 'map', 'calder', 'spons', 'crew', 'wire', 'spin', 'jot', 'skies', 'record', 'swoon', 'rise', 'storm', 'set'];
const GIFT = '6db9a2fcd61f1e63767fd505ce9df6d85fe5b52f8b07b721d9418ce30be3cea1';
const fresh = () => ({ v: 1, money: 0, seized: 0, tx: [], th: {}, un: {}, ask: {}, wall: 0, ring: 0, case: 0, own: {}, pics: [], notes: [], hi: { stack: 0, dodge: 0 }, ach: {}, flags: {}, suits: {}, marks: [], date: {}, tint: 0, best: 0, given: 0, asked: 0, dirty: 0 });
const cl = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or;

export class PhoneOS {
  constructor(app, phone, H) {
    this.app = app; this.phone = phone; this.H = H; this.cur = 'home'; this.view = ''; this.arg = null; this.stack = [];
    this.s = fresh(); this.sponsors = new Sponsors(this); this.live = new Live(this); this.pics = []; this.cd = {}; this.q = [];
    this.reg = { hark: { name: 'HARK', col: '#ff5a3c' }, map: { name: 'Waymark', col: '#2f8f5b' }, ...APPS_TALK, ...APPS_LIFE, ...APPS_CREW, ...APPS_CAM };
    this.call = null; this.banner = null; this.msgT = 50; this.callT = 210; this.achT = 5; this.t = 0; this.wired = false; this.badge = {};
  }
  get st() { return this.app.progress?.stats || {}; }
  get front() { return this.cur !== 'hark' || !!this.call; }
  get key() { return this.call ? 'call' : this.cur + ':' + this.view; }
  get quiet() { const a = this.app; return !a.playing || a.titleMode || a.paused || a.saga?.busy || a.home?.asleep; }

  // ---- what is kept
  data() { const s = this.s; return { ...s, money: Math.round(s.money), tx: s.tx.slice(0, 24), pics: this.pics.slice(0, 8).map(p => ({ u: p.u, cap: p.cap, k: p.clip ? 1 : 0 })).filter(p => p.u), sp: this.sponsors.data(), crew: this.app.staff?.data(), gd: this.app.guardroll?.data(), ask: {} }; }
  load(d) {
    if (!d || typeof d !== 'object') return; const s = this.s = fresh(), str = (x, n) => String(x ?? '').slice(0, n);
    s.money = cl(d.money, -1e9, 9e15, 0); s.seized = cl(d.seized, 0, 99, 0); s.tx = (Array.isArray(d.tx) ? d.tx : []).slice(0, 24).map(t => ({ n: cl(t?.n, -1e12, 1e12, 0), w: str(t?.w, 60), c: str(t?.c, 8) }));
    if (d.th && typeof d.th === 'object') for (const k in CONTACTS) if (Array.isArray(d.th[k])) s.th[k] = d.th[k].slice(-30).map(m => ({ m: m?.m ? 1 : 0, t: str(m?.t, 400), f: m?.f ? str(m.f, 40) : undefined }));
    for (const k of ['wall', 'ring', 'case', 'tint']) s[k] = Math.round(cl(d[k], 0, 20, 0)); s.wall %= WALLS.length; s.ring %= RINGS.length; s.case %= CASES.length;
    for (const k of ['own', 'ach', 'flags', 'date', 'suits']) if (d[k] && typeof d[k] === 'object') for (const j in d[k]) if (j.length < 30) s[k][j] = typeof d[k][j] === 'number' ? cl(d[k][j], 0, 1e9, 0) : d[k][j] ? 1 : 0;
    s.notes = (Array.isArray(d.notes) ? d.notes : []).slice(0, 20).map(n => ({ t: str(n?.t, 300), d: str(n?.d, 12) })); s.marks = (Array.isArray(d.marks) ? d.marks : []).slice(0, 5).map(m => ({ x: cl(m?.x, -1e5, 1e5, 0), z: cl(m?.z, -1e5, 1e5, 0), label: str(m?.label, 40) }));
    s.hi.stack = cl(d.hi?.stack, 0, 1e6, 0); s.hi.dodge = cl(d.hi?.dodge, 0, 1e6, 0); s.best = cl(d.best, 0, 1e10, 0); s.given = cl(d.given, 0, 1e12, 0); s.asked = cl(d.asked, 0, 1e6, 0); s.dirty = cl(d.dirty, 0, 99, 0);
    if (Array.isArray(d.bonds)) s.bonds = d.bonds.slice(0, 20).map(q => cl(q, 0, 600, 600)); if (d.bowl && typeof d.bowl === 'object') s.bowl = { last: cl(d.bowl.last, 0, 1e6, 0), n: cl(d.bowl.n, 0, 1e6, 0), fights: cl(d.bowl.fights, 0, 1e6, 0), fightAt: cl(d.bowl.fightAt, 0, 1e6, 0), won: cl(d.bowl.won, 0, 1e6, 0), goals: cl(d.bowl.goals, 0, 1e6, 0), name: str(d.bowl.name, 20) };
    this.sponsors.load(d.sp); this.app.staff?.load(d.crew); this.app.guardroll?.load(d.gd); this.pics = [];
    for (const p of (Array.isArray(d.pics) ? d.pics : []).slice(0, 8)) if (typeof p?.u === 'string' && p.u.startsWith('data:image/jpeg')) { const c = document.createElement('canvas'); c.width = 448; c.height = 336; const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, 448, 336); this.H.dirty = true; }; im.src = p.u; this.pics.push({ c, u: p.u, cap: str(p.cap, 120), clip: null, was: !!p.k }); }
    this.applyCase();
  }
  save() { this.app.progress?.save?.(); }
  applyCase() { const m = this.phone.group?.children[0]?.material; if (m) m.color.setHex(CASES[this.s.case][1]); }

  // ---- moving about
  open(id, view = '', arg = null) {
    const H = this.H; this.badge[id] = 0; this.stack = [];
    if (id === 'map') { this.cur = 'hark'; H.tab = 'map'; H.detail = H.sheet = null; H.solo = true; }
    else if (id === 'hark') { this.cur = 'hark'; H.solo = false; if (H.tab === 'map') H.tab = 'feed'; }
    else { this.cur = id; this.view = view; this.arg = arg; H.sc[this.key] = H.scT[this.key] = 0; this.reg[id]?.opened?.(this); }
    H.dirty = true;
  }
  push(view, arg = null) { this.stack.push([this.view, this.arg]); this.view = view; this.arg = arg; this.H.sc[this.key] = this.H.scT[this.key] = 0; this.H.dirty = true; }
  home() { if (this.cur !== 'home') this.reg[this.cur]?.closed?.(this); this.cur = 'home'; this.view = ''; this.arg = null; this.stack = []; this.H.dirty = true; }
  back() { if (this.call) return true; if (this.stack.length) { [this.view, this.arg] = this.stack.pop(); this.H.dirty = true; return true; } if (this.cur !== 'home') { this.home(); return true; } return false; }
  say(text, t = 2.8) { this.H.note = { text, t }; this.H.dirty = true; }

  // ---- money
  pay(n, why) { n = Math.round(n); if (!n) return; this.s.money += n; this.s.tx.unshift({ n, w: why, c: this.app.daytime?.clock() || '' }); if (this.s.tx.length > 24) this.s.tx.length = 24; if (n > 0) this.notify('Calder', `${money(n)} · ${why}`, 'calder', { soft: true }); this.H.dirty = true; }
  spend(n, why) { if (this.s.money < n) { this.say(`Not enough money. You need ${money(n - this.s.money)} more.`); return false; } this.pay(-n, why); this.save(); return true; }

  // ---- things an answer can do
  rep(love, fear, why) { this.app.rep.nudge(love, fear, why); }
  threat(n) { const e = this.app.escalation; if (e) e.threat = (e.threat || 0) + n; }
  fans(n) { const r = this.app.rep; r.followers = Math.max(0, r.followers + n); }
  news(text, tone) { this.app.news?.push(text, tone); }
  award(flag) { this.s.flags[flag] = 1; }
  note(text) { this.s.notes.unshift({ t: text, d: this.app.daytime?.clock() || '' }); if (this.s.notes.length > 20) this.s.notes.length = 20; this.notify('Jot', 'A new note was saved.', 'jot', { soft: true }); }
  sagaGood(n) { const s = this.app.saga?.s; if (s) s.good = Math.max(0, (s.good || 0) + n); }
  place(c) { return c ? placeName(c.x, c.z) : 'the avenue'; }
  nearCrime(max = 1e9) { const p = this.app.player.pos; let best = null, bd = max; for (const c of this.app.crimes.active) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } } return best; }
  mark(x, z, label) { this.app.waypoint = { x, z, label, t: this.app.time }; this.say('Marked on your map: ' + label); }
  appear(kind) { const A = this.app.appearances; if (!A || A.state !== 'none' || !A.start(kind, { mine: true })) return 'There is no room for a stage near you right now. Ask me again from a wider street.'; }
  fanPost() { const F = this.phone.feed; F.post({ author: F._witness(), text: 'HE SHARED MY ART. I am never washing this phone. #Vanguard', tone: 'good', weight: 1.5 }); this.rep(0.6, 0, 'shared a fan\'s work'); }
  interview(kind) {
    const c = this.phone.feed.context().ctx; this.sponsors.mention(kind);
    if (kind === 'honest') { if (c === 'bad') { this.rep(0.6, -0.8, 'owned up to the Ledger'); this.news('VANGUARD: "I GOT IT WRONG TODAY"', 'neutral'); } else if (c === 'good') { this.rep(0.8, 0, 'gave the Ledger a straight answer'); this.news('VANGUARD: "ANYONE WOULD HAVE DONE THE SAME"', 'good'); } else { this.rep(0.3, 0, 'chatted with the Ledger'); this.news('VANGUARD ADMITS HE CANNOT COOK', 'good'); } }
    else if (kind === 'none') { if (c === 'bad') { this.rep(-0.6, 0, 'refused to comment'); this.news('VANGUARD DECLINES TO COMMENT ON TODAY', 'bad'); } }
    else { this.rep(-1.5, 3, 'threatened a reporter'); this.threat(4); this.news('VANGUARD THREATENS LEDGER REPORTER', 'bad'); }
  }
  // the police take a crime off his hands: the men give up to them a little later
  police(sure) {
    const app = this.app; if ((app.escalation?.level || 0) > 0) return 'They are not taking your calls. They are looking for you.'; const c = this.nearCrime(sure ? 1e9 : 500); if (!c) return 'Nothing is happening that they do not already know about.';
    this.q.push({ t: 16, f: () => { if (c.state !== 'active') return; for (const th of c.thugs) { const ag = th.ag; if (th.hard || ag.dead || ag.state !== 8 || ['arrested', 'gone', 'surrender', 'down', 'out', 'cuffing'].includes(th.mode)) continue; if (th.shield) app.crimes._freeShield(c, th); th.mode = 'surrender'; th.t = 0; th.armed = false; ag.speed = 0; app.people.play(ag.id, 'hands_up', 0.2); } app.hud?.toast('Police radio', `Officers on ${this.place(c)}. Suspects have their hands up.`, 'radio'); } });
    app.hud?.toast('Police radio', `Units rolling to ${this.place(c)}.`, 'radio');
  }
  ambulance() { const app = this.app, p = app.player.pos, hurt = app.crowd.around(p.x, p.z, 60).filter(a => a.hurt && !a.dead); if (!hurt.length) return 'Nobody near you needs one. The dispatcher thanks you for checking.'; this.q.push({ t: 12, f: () => { for (const a of hurt) a.hurt = false; this.rep(Math.min(2, 0.5 * hurt.length), 0, 'called an ambulance for the injured'); app.hud?.toast('Harrow Bay Ambulance', `${hurt.length} ${hurt.length === 1 ? 'person' : 'people'} treated at the scene.`, 'radio'); } }); return `An ambulance is on its way for ${hurt.length} ${hurt.length === 1 ? 'person' : 'people'}.`; }
  crew() { const app = this.app, p = app.player.pos, t = app.time; if (t - (this.cd.crew || -999) < 120) return 'The crew is still packing up from last time.'; this.cd.crew = t; let n = 0; for (let i = 0; i < 3; i++) { const a = app.player.yaw + (i - 1) * 0.6, x = p.x + Math.sin(a) * 9, z = p.z + Math.cos(a) * 9, ag = app.crowd._add(0, x, z, Math.atan2(p.x - x, p.z - z), 2, {}); if (ag) { ag.filming = true; ag.t = 90; ag.look = { x: p.x, z: p.z }; ag.despawnAt = t + 100; n++; } } if (!n) return 'No crew could reach you up here.'; this.news('MERIDIAN 7 CREW FOLLOWING VANGUARD LIVE', 'neutral'); return 'A news crew is setting up next to you. Whatever you do next is on television.'; }
  ally() { const app = this.app, s = app.saga?.s, R = app.rival; if (!s) return 'Nobody picks up.'; if (s.outcome === 'finished') return 'The number is no longer in service.'; if (s.pact && !R.on) return app.saga.ring() || 'Nobody picks up.'; if (!s.ally) return R.on ? '"You are ringing ME? Now?"' : '"We are not friends."'; if (app.conductor?.fight) { app.conductor.ally(); return '"On my way."'; } if (R.on) return '"I am right here."'; if (t(app) - (this.cd.ally || -999) < 240) return '"Give me a minute. I only just sat down."'; this.cd.ally = app.time; R.follow?.(70); return '"Finally. Something to do."'; }

  // ---- texts
  text(who, t, o = {}) {
    const s = this.s, L = s.th[who] || (s.th[who] = []); L.push({ m: o.me ? 1 : 0, t, f: o.from }); if (L.length > 30) L.shift();
    if (!o.me && !(this.phone.isOpen && this.cur === 'pings' && this.arg === who)) { s.un[who] = (s.un[who] || 0) + 1; if (!o.silent) this.notify(o.from || CONTACTS[who].name, t, 'pings', { arg: who, hush: o.hush }); }
    this.H.dirty = true;
  }
  // a question put to him by something other than the clock, in one quiet message
  ask(id) { const b = BEATS.find(q => q.id === id); if (b) this.beat(b, true); }
  beat(b, hush) { this.app.calm?.took(1); const t = typeof b.text === 'function' ? b.text(this) : pick(b.text); this.s.ask[b.who] = b.id; this.cd[b.id] = this.app.time + b.cd; this.text(b.who, t, { hush }); }
  answer(who, i) {
    const b = BEATS.find(q => q.id === this.s.ask[who]) || this.sponsors.beat(this.s.ask[who]), o = b?.opts[i]; if (!o) return; delete this.s.ask[who]; this.text(who, o.l, { me: 1 });
    const over = o.run?.(this), r = typeof over === 'string' ? over : o.r; if (r) this.q.push({ t: 1.1, f: () => this.text(who, r, { silent: this.phone.isOpen }) }); this.save();
  }

  // ---- money that is not from sponsors: the city's thanks, and a share of what is taken from the mafia. Paid in one lump now and then
  earn(e) {
    if (!e || e.theirs || !(e.witnesses > 0)) return; let n = 0;
    if (e.type === 'rescue') n = e.detail?.big ? 6000 : Math.min(2500, 250 * Math.max(1, e.saved || 1)); else if (e.type === 'crime_stopped' && !e.lethal && !e.killed) n = 200; else if (e.type === 'plane' && /landed|saved/.test(e.outcome || '')) n = 15000;
    if (n) { this.due = (this.due || 0) + n; this.dueT = Math.min(this.dueT ?? 20, 20); }
  }
  _earnings(dt) {
    if (this.due > 0 && (this.dueT -= dt) <= 0) { this.pay(this.due, 'City reward fund'); this.due = 0; this.dueT = 20; }
    const F = this.app.family?.s?.f; if (F) { const shut = Object.values(F).filter(f => f && f.st === 'shut').length; if (shut > this.s.seized) { for (let i = this.s.seized; i < shut; i++) this.pay(40000 * (i + 1), 'Seized mafia cash: your share'); this.s.seized = shut; this.save(); } }
    const el = this._nameEl || (this._nameEl = document.querySelector('.hud-name')), t = this.s.flags.goat ? 'VANGUARD · THE GOAT' : 'VANGUARD'; if (el && this._nameT !== t) { this._nameT = t; el.textContent = t; }
  }
  // a code typed in the pause menu. Returns what to tell him
  async redeem(text) {
    const t = String(text || '').trim().toLowerCase(); if (!t || !globalThis.crypto?.subtle) return 'That does nothing.';
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vg1|' + t)), h = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    if (h !== GIFT) return 'That does nothing.'; if (this.s.flags.goat) return 'Already used on this save.';
    this.s.flags.goat = 1; this.pay(999999999999, 'A gift'); this.news('WHO IS THE RICHEST MAN IN HARROW BAY? AS OF TODAY, VANGUARD', 'neutral'); this.save(); return 'THE GOAT. $999,999,999,999 is in your account, and there is something new at home.';
  }

  // ---- being told things
  notify(title, text, appId, o = {}) {
    const ph = this.phone, mode = ph.notify, A = this.app; if (appId) this.badge[appId] = (this.badge[appId] || 0) + 1;
    if (ph.isOpen) { if (this.cur !== appId || o.arg && this.arg !== o.arg) { this.banner = { title, text, app: appId, arg: o.arg, t: 3.4 }; if (mode !== 'muted') A.audio?.ui('notify'); } this.H.dirty = true; return; }
    if (mode === 'muted' || (o.soft && mode !== 'all')) return;
    A.hud?.toast(title, `${String(text).slice(0, 140)} <span style="opacity:.6">· ${A.input.label('phone')}</span>`); if (!o.hush) { A.audio?.ui('buzz'); A.input?.rumble?.(0.2, 120); }
  }
  ring() { const a = this.app.audio; if (!a?.ready || this.phone.notify === 'muted') return; for (const [f, d] of RINGS[this.s.ring][1]) a._tone(a.uiOut, { f0: f, gain: 0.05, decay: 0.14, delay: d }); }

  // ---- calls
  ringUp(c) { this.call = { c, st: 'ring', t: 0, ringT: 0, who: CONTACTS[c.who], line: typeof c.say === 'function' ? c.say(this) : c.say }; this.cd[c.id] = this.app.time + c.cd; this.H.dirty = true; if (!this.phone.isOpen && this.phone.notify !== 'muted') this.app.hud?.toast('Incoming call', `${this.call.who.name} · ${this.app.input.label('phone')} to answer`, 'radio'); }
  pickUp() { const k = this.call; if (k?.st === 'ring') { k.st = 'talk'; k.t = 0; this.H.dirty = true; } }
  choose(i) { const k = this.call, o = k?.c.opts[i]; if (!o || k.st !== 'talk') return; const over = o.run?.(this); k.st = 'reply'; k.t = 0; k.mine = o.l; k.line = typeof over === 'string' ? over : o.r; this.save(); this.H.dirty = true; }
  hangUp(missed) {
    const k = this.call; if (!k) return; const c = k.c, h = c.hang || {}, F = this.phone.feed; this.call = null; this.H.dirty = true; if (k.st === 'reply' || k.st === 'done') return;
    if (missed) { this.text(c.who === 'mayor' || c.who === 'warranty' ? 'mgr' : c.who, c.who === 'mayor' ? 'The Mayor rang you. You did not pick up. She rang me instead. Thanks for that.' : c.who === 'warranty' ? 'Someone keeps ringing about a cape warranty. Is that a real thing?' : 'Missed call. Ring me back when you have a hand free.', { silent: true }); return; }
    if (c.who === 'mayor') this.s.flags.mayor = 1; if (h.love || h.fear) this.rep(h.love || 0, h.fear || 0, `hung up on ${k.who.name}`);
    if (h.post) F.post({ author: F._author?.('N') || F._witness(), text: h.post, tone: 'bad', weight: 2.2 }); if (h.text && CONTACTS[c.who] && c.who !== 'mayor') this.text(c.who, h.text, { silent: true }); this.say('Call ended.');
  }

  // ---- once a frame, whether the phone is out or not
  wire() {
    const app = this.app, P = app.progress, rep = app.rep; if (!P || !rep) return; this.wired = true;
    const was = P.appeared.bind(P); P.appeared = good => { was(good); if (good) this.pay(2500 + Math.round(rep.love * 15), 'Appearance fee'); };
    const note = rep.note.bind(rep); rep.note = (why, love, fear, who) => { if (this.live.on && love && !this._in) { const x = love * 0.5, l = rep.love; rep.love = Math.max(0, Math.min(100, l + x)); love += rep.love - l; } return note(why, love, fear, who); };
    app.log.on(e => { try { this.earn(e); } catch (x) { console.error(x); } this.sponsors.event(e); this.live.event(e); this.reg.lens.event?.(this, e); });
    this.applyCase(); this.applyTint();
  }
  applyTint() { const T = TINTS[this.s.tint] || TINTS[0], w = this.app.wardrobe; for (const m of w?.mats || []) m.color?.setHex(T[1]); }
  tick(dt) {
    const app = this.app, H = this.H; this.t += dt; if (!this.wired) this.wire();
    if (this.banner && (this.banner.t -= dt) <= 0) { this.banner = null; H.dirty = true; }
    for (const j of this.q.slice()) if ((j.t -= dt) <= 0) { this.q.splice(this.q.indexOf(j), 1); try { j.f(); } catch (e) { console.error(e); } }
    if (this.quiet || this.t < 20) return;
    this.sponsors.step(dt); this.live.step(dt); if (!this._earnOff) try { this._earnings(dt); } catch (e) { this._earnOff = true; console.error(e); }
    const k = this.call;
    if (k) {
      k.t += dt; if (k.st === 'ring') { if ((k.ringT -= dt) <= 0) { k.ringT = 2.4; this.ring(); H.dirty = true; } if (k.t > 15) this.hangUp(true); }
      else if (k.st === 'reply' && k.t > (k.line ? 3.6 : 0.6)) { k.st = 'done'; this.call = null; H.dirty = true; }
    } else if ((this.callT -= dt) <= 0) {
      this.callT = 280 + Math.random() * 200; const ok = !app.snaps?.selfieOn && !app.rival?.fighting && !app.conductor?.busy && app.appearances?.state !== 'on' && (app.escalation?.level || 0) < 2;
      const L = ok ? CALLS.filter(c => (this.cd[c.id] || 0) <= app.time && c.when(this)) : []; if (!L.length) { } else if (app.calm && !app.calm.can(2)) this.callT = 30; else { app.calm?.took(2); this.ringUp(pick(L)); }
    }
    if ((this.msgT -= dt) <= 0) { this.msgT = 80 + Math.random() * 70; const L = BEATS.filter(b => !this.s.ask[b.who] && (this.cd[b.id] || 0) <= app.time && b.when(this)); if (L.length && !this.call) { if (app.calm && !app.calm.can(1)) this.msgT = 25; else this.beat(pick(L)); } }
    if ((this.achT -= dt) <= 0) { this.achT = 3; for (const [id, name, , test] of ACH) if (!this.s.ach[id] && test(this)) { this.s.ach[id] = 1; this.notify('Achievement', name, 'record'); app.audio?.ui('notify'); this.save(); } }
    if (this.phone.isOpen && !k) { const A = this.reg[this.cur]; if (A?.step?.(this, dt, H)) H.dirty = true; }
  }

  // ---- drawing
  status(H, clear) {
    const g = H.g, app = this.app; if (!clear) { g.fillStyle = this.cur === 'home' ? 'rgba(0,0,0,0)' : C.bg; if (this.cur !== 'home') g.fillRect(0, 0, SW, 60); }
    H.font(25, 700); g.fillStyle = C.text; g.fillText(app.daytime.clock(), 34, 42);
    if (this.live.on) { g.fillStyle = C.red; H.rr(118, 20, 78, 30, 15); g.fill(); g.fillStyle = '#fff'; H.font(18, 800); g.fillText('● LIVE', 128, 41); }
    for (let i = 0; i < 4; i++) { g.fillStyle = C.text; g.fillRect(SW - 150 + i * 9, 40 - 6 - i * 4, 6, 6 + i * 4); }
    H.font(20, 700); g.fillText('5G', SW - 108, 41); g.strokeStyle = C.text; g.lineWidth = 2; H.rr(SW - 70, 23, 38, 19, 5); g.stroke(); g.fillRect(SW - 67, 26, 26, 13); g.fillRect(SW - 30, 29, 3, 7);
  }
  pill(H) { const g = H.g; g.fillStyle = this.cur === 'home' ? 'rgba(255,255,255,0.35)' : '#3a3d48'; H.rr(SW / 2 - 90, SH - 16, 180, 7, 4); g.fill(); if (this.cur !== 'home') H.hit(SW / 2 - 150, SH - 46, 300, 46, () => this.home()); }
  wall(H) { const g = H.g, [, a, b] = WALLS[this.s.wall], gr = g.createLinearGradient(0, 0, SW * 0.4, SH); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, SW, SH); g.globalAlpha = 0.12; g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(SW * 0.2, SH * 0.3); g.lineTo(SW * 0.5, SH * 0.62); g.lineTo(SW * 0.8, SH * 0.3); g.stroke(); g.globalAlpha = 1; }
  bannerDraw(H) {
    const b = this.banner, g = H.g; if (!b) return; const a = Math.min(1, b.t * 4, (3.4 - b.t) * 6), y = 60 - (1 - a) * 90; H.rr(14, y, SW - 28, 84, 22); g.fillStyle = '#262a35'; g.fill();
    icon(H, b.app, this.reg[b.app]?.col || '#555', 28, y + 14, 56); H.font(23, 700); g.fillStyle = C.text; g.fillText(b.title, 98, y + 36, SW - 150); H.font(22, 400); g.fillStyle = C.dim; { let t = String(b.text).replace(/\n/g, ' '); if (g.measureText(t).width > SW - 140) { while (t.length > 8 && g.measureText(t + '…').width > SW - 140) t = t.slice(0, -2); t += '…'; } g.fillText(t, 98, y + 66, SW - 140); }          /* a long message is cut short, never squashed */
    H.hit(14, y, SW - 28, 84, () => { this.banner = null; if (b.app === 'pings' && b.arg) { this.open('pings'); this.push('thread', b.arg); this.s.un[b.arg] = 0; } else if (b.app) this.open(b.app); });
  }
  count(id) { if (id === 'pings') { let n = 0; for (const k in this.s.un) n += this.s.un[k] || 0; return n; } if (id === 'hark') return this.phone.feed.unread; if (id === 'spons') return this.sponsors.s.offers.length + this.sponsors.s.deals.filter(d => d.job).length; return this.badge[id] || 0; }
  drawHome(H) {
    const g = H.g, app = this.app; this.wall(H);
    g.fillStyle = '#fff'; H.font(92, 300); g.textAlign = 'center'; g.fillText(app.daytime.clock(), SW / 2, 196); H.font(24, 500); g.globalAlpha = 0.85; g.fillText(`Harrow Bay · ${app.weather?.rain > 0.4 ? 'Rain' : (app.env?.nightU?.value || 0) > 0.5 ? 'Clear night' : 'Clear'} · ${short(this.s.money)}`, SW / 2, 240); g.globalAlpha = 1; g.textAlign = 'left';
    const s = 104, cw = (SW - 40) / 4, y0 = 300;
    ORDER.forEach((id, i) => {
      const A = this.reg[id], x = 20 + (i % 4) * cw + (cw - s) / 2, y = y0 + Math.floor(i / 4) * 186; icon(H, id, A.col, x, y, s);
      H.font(20, 600); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(A.name, x + s / 2, y + s + 30, cw - 6); g.textAlign = 'left';
      const n = this.count(id); if (n) { H.font(19, 800); const t = n > 99 ? '99+' : String(n), bw = Math.max(32, g.measureText(t).width + 18); H.rr(x + s - bw + 10, y - 10, bw, 32, 16); g.fillStyle = C.red; g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, x + s - bw / 2 + 10, y + 13); g.textAlign = 'left'; }
      H.hit(x - 12, y - 8, s + 24, s + 48, () => this.open(id));
    });
  }
  drawCall(H) {
    const g = H.g, k = this.call, who = k.who, gr = g.createLinearGradient(0, 0, 0, SH); gr.addColorStop(0, '#12141b'); gr.addColorStop(1, '#1f2a3a'); g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
    const cx = SW / 2, pulse = k.st === 'ring' ? 1 + Math.sin(this.t * 6) * 0.05 : 1; g.fillStyle = who.color; g.beginPath(); g.arc(cx, 330, 96 * pulse, 0, 7); g.fill();
    g.fillStyle = 'rgba(10,11,14,0.82)'; H.font(76, 700); g.textAlign = 'center'; g.fillText(who.name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join(''), cx, 356);
    g.fillStyle = C.text; H.font(44, 700); g.fillText(who.name, cx, 500, SW - 60); H.font(25, 400); g.fillStyle = C.dim; g.fillText(k.st === 'ring' ? 'Incoming call · ' + who.role : who.role, cx, 542, SW - 60); g.textAlign = 'left';
    if (k.st === 'ring') {
      const b = (x, col, label, fn, rot) => { g.fillStyle = col; g.beginPath(); g.arc(x, 1130, 62, 0, 7); g.fill(); g.save(); g.translate(x, 1130); g.rotate(rot); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-24, 8); g.quadraticCurveTo(0, -18, 24, 8); g.stroke(); g.restore(); g.lineCap = 'butt'; H.font(23, 600); g.fillStyle = C.text; g.textAlign = 'center'; g.fillText(label, x, 1232); g.textAlign = 'left'; H.hit(x - 80, 1050, 160, 200, fn); };
      b(SW * 0.27, C.red, 'Hang up', () => this.hangUp(false), Math.PI); b(SW * 0.73, C.green, 'Answer', () => this.pickUp(), 0);
    } else {
      let y = 610; const box = (text, me) => { const ls = H.wrap(text, 28, 400, SW - 130), h = ls.length * 38 + 34; H.rr(me ? 90 : 40, y, SW - 130, h, 24); g.fillStyle = me ? '#2b5fd9' : 'rgba(255,255,255,0.09)'; g.fill(); H.font(28, 400); g.fillStyle = '#fff'; ls.forEach((l, i) => g.fillText(l, (me ? 90 : 40) + 24, y + 46 + i * 38)); y += h + 16; };
      if (k.st === 'talk') { box('"' + k.line + '"'); y = Math.max(y + 10, 900); k.c.opts.forEach((o, i) => { H.rr(40, y, SW - 80, 64, 22); g.fillStyle = C.card2; g.fill(); H.font(26, 600); g.fillStyle = C.text; g.fillText(o.l, 64, y + 42, SW - 130); H.hit(40, y, SW - 80, 64, () => this.choose(i)); y += 76; }); H.rr(40, y + 6, SW - 80, 60, 22); g.fillStyle = C.red; g.fill(); H.font(25, 700); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('Hang up', cx, y + 45); g.textAlign = 'left'; H.hit(40, y + 6, SW - 80, 60, () => this.hangUp(false)); }
      else { box(k.mine, true); if (k.line) box('"' + k.line + '"'); H.font(22, 500); g.fillStyle = C.dim; g.textAlign = 'center'; g.fillText('Call ended', cx, y + 30); g.textAlign = 'left'; }
    }
  }
  draw(H) {
    const g = H.g; if (this.call) { this.drawCall(H); this.status(H, true); return; }
    if (this.cur === 'home') { this.drawHome(H); this.status(H); this.pill(H); this.bannerDraw(H); return; }
    const A = this.reg[this.cur]; if (!A?.draw) { this.home(); return this.draw(H); }
    g.save(); g.beginPath(); g.rect(0, TOP, SW, BOT - TOP); g.clip(); A.draw(this, H); g.restore();
    g.fillStyle = C.bg; g.fillRect(0, 0, SW, TOP); g.fillRect(0, BOT, SW, SH - BOT); H.hit(0, 0, SW, TOP, () => {}); this.status(H);
    g.strokeStyle = C.text; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(46, 84); g.lineTo(30, 100); g.lineTo(46, 116); g.stroke(); g.lineCap = 'butt';
    H.font(32, 700); g.fillStyle = C.text; g.fillText(A.title?.(this) || A.name, 70, 111, SW - 240); H.hit(0, 60, 240, 84, () => this.back()); A.action?.(this, H);
    g.fillStyle = C.line; g.fillRect(0, TOP - 1, SW, 1); this.pill(H); this.bannerDraw(H);
  }
}
const t = app => app.time;
export const TINTS = [['Standard', 0xffffff, 0], ['Midnight', 0x8f9cc4, 1200], ['Ember wash', 0xffb09a, 1200], ['Gold wash', 0xffe2a0, 2000], ['Frost', 0xb8ecff, 1200], ['Ash', 0x9a9a9a, 800], ['Royal violet', 0xc9a8ff, 0, 1], ['Verdigris', 0xa8e6c8, 0, 1], ['Rose gold', 0xffc4b0, 0, 1]];          /* the last three: only his own suit designer makes them (sim/staff.js) */
export { PAD, W };
