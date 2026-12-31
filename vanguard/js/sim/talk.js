// People who talk. Who they are (355 named residents, the same ones every day), what they say (talk/*.js, all written by hand), what he
// answers with V, and what they remember of it. Only people near him say anything: the rest of the crowd costs nothing.
// A line comes back only when every other line that fits the moment has been used; what he has heard is kept in the save.
import { Vector3 } from 'three/webgpu';
import { BOOK, LOOK_IDS, fits } from '../talk/book.js';
import { brand } from '../phone/sponsors.js';
import { settings } from '../core/settings.js';
import { EV } from '../core/events.js';

const PACE = { lots: [2.5, 5], some: [6, 12], few: [18, 34], off: null };          /* seconds between two people who say something by themselves */
const FRESH = 480;          /* seconds that something he did stays the talk of the town */
const CALLED = { grump: ['A grumpy old man', 'A grumpy woman'], fan: ['A fan', 'A fan'], nurse: ['A tired nurse', 'A tired nurse'], teen: ['A teenager', 'A teenager'], tourist: ['A tourist', 'A tourist'], plot: ['A man with a theory', 'A woman with a theory'], jogger: ['A jogger', 'A jogger'], shop: ['A shop owner', 'A shop owner'], date: ['A man on a bad date', 'A woman on a bad date'], suit: ['A man in a suit', 'A woman in a suit'], parent: ['A father', 'A mother'], worker: ['A worker', 'A worker'], cop: ['Officer', 'Officer'], medic: ['Paramedic', 'Paramedic'], reporter: ['Reporter', 'Reporter'], any: ['A passer-by', 'A passer-by'] };
const WORK = new Set(['cop', 'medic', 'fire', 'soldier', 'thug', 'staff', 'prisoner', 'patient', 'reporter', 'clerk', 'crowd']);          /* they speak for their work, not for the street */
const STRANGER = { civ_m_polo: ['fan', 'tourist', 'parent', 'any', 'teen'], civ_m_blazer: ['grump', 'grump', 'plot', 'any'], civ_m_denim: ['worker', 'any', 'date', 'parent'], civ_m_track: ['jogger', 'jogger', 'teen', 'any'], civ_m_shirt: ['grump', 'shop', 'worker', 'any'], biz_m_navy: ['suit', 'suit', 'any'], biz_m_check: ['suit', 'date', 'any', 'fan'], civ_f_pink: ['fan', 'nurse', 'parent', 'any'], civ_f_purple: ['teen', 'nurse', 'date', 'any'], civ_f_tee: ['teen', 'jogger', 'any', 'tourist'], civ_f_dress: ['date', 'tourist', 'any', 'shop'], civ_f_skirt: ['teen', 'any', 'date', 'fan'], biz_f_black: ['suit', 'suit', 'any'], biz_f_red: ['grump', 'shop', 'any', 'tourist'] };
const LEADS = {
  stash: { label: 'What they hid', pay: 400, say: ['Under the grate', 'A tin box, wrapped in a bag. $400 and a note: "Not for bread."'] },
  secret1: { label: 'The stone face', pay: 900, roof: 60, say: ['Behind the stone face', 'A mason\'s tin. A wedding ring, a letter he never sent, and $900 in very old notes.'] },
  secret3: { label: 'Above the last floor', pay: 1500, roof: 110, say: ['The floor that is not counted', 'One chair, one window, and an envelope with $1,500. On it: "For whoever flies this high."'] },
};
const V = new Vector3(), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), one = L => L[Math.floor(Math.random() * L.length)], esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const near = p => String(p || '').split(/ near | & |,/)[0] || 'the corner';
const long = t => cl(1.5 + t.length * 0.052, 2.3, 7);

export class Talk {
  constructor(app) {
    this.app = app; this.heard = new Map(); this.mem = {}; this.st = {}; this.got = {}; this.post = []; this.news = {}; this.here = new Map(); this.has = new Set(); this.ctxT = 0; this.wait = 4; this.chatWait = 6; this.chat = null; this.now = null; this.target = null; this.lookT = 0; this.storyT = 40; this.thugT = 0; this.busyT = -99; this.log = null; this.find = null; this.ear = false; this.earT = 0;
    this.byLook = {}; for (const f of BOOK.folk) (this.byLook[f.look] || (this.byLook[f.look] = [])).push(f);
    this.root = document.createElement('div'); this.root.className = 'talk'; app.hud.root.append(this.root);
    this.bubbles = Array.from({ length: 3 }, () => { const el = document.createElement('div'); el.className = 'say'; this.root.append(el); return { el, ag: null, t: 0, y: 0 }; });
    this.tags = Array.from({ length: 6 }, () => { const el = document.createElement('div'); el.className = 'who'; this.root.append(el); return { el, ag: null }; });
    app.rep.on(ev => this._happened(ev)); this.load(app.talkSaved); for (const ag of app.crowd.list) this.placed(ag);
  }

  // ---------------------------------------------------------------- saving
  data() {
    const h = {}; for (const [id, n] of this.heard) h[n] = (h[n] || '') + id; const m = {}; for (const k in this.mem) { const q = this.mem[k]; m[k] = [q.n, Math.round(q.op), q.r || 0, q.pl || '', q.d ? 1 : 0, q.back || '', q.keys || [], q.s ? 1 : 0, BOOK.folk[k].w || 0]; }
    return { v: 1, h, m, st: this.st, got: this.got, post: this.post.map(p => [Math.max(0, Math.round(p.at - this.app.time)), p.name, p.t]).slice(0, 12) };
  }
  load(d) {
    this.heard = new Map(); this.mem = {}; this.st = {}; this.got = {}; this.post = []; if (!d || typeof d !== 'object') return; const num = (x, a, b, or = 0) => Number.isFinite(x) ? cl(x, a, b) : or, str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
    for (const n in d.h || {}) { const s = str(d.h[n], 60000), c = num(+n, 1, 999, 1); for (let i = 0; i + 4 <= s.length; i += 4) this.heard.set(s.slice(i, i + 4), c); }
    for (const k in d.m || {}) { const q = d.m[k]; if (!BOOK.folk[k] || !Array.isArray(q)) continue; this.mem[k] = { n: num(q[0], 0, 9999), op: num(q[1], -100, 100), r: num(q[2], 0, 2), pl: str(q[3], 60), d: !!q[4], back: str(q[5], 240), keys: (Array.isArray(q[6]) ? q[6] : []).map(x => str(x, 24)).slice(0, 12), s: !!q[7], w: Number.isFinite(q[8]) ? cl(Math.round(q[8]), 0, 3) : undefined }; BOOK.folk[k].w = this.mem[k].w; }
    for (const s of BOOK.stories) { const q = d.st?.[s.id]; if (q) this.st[s.id] = { i: Math.round(num(q.i, 0, s.m.length)), at: num(q.at, 0, 1e9) }; } for (const k in LEADS) if (d.got?.[k]) this.got[k] = 1; for (const p of Array.isArray(d.post) ? d.post.slice(0, 12) : []) if (Array.isArray(p)) this.post.push({ at: this.app.time + num(p[0], 0, 900), name: str(p[1], 40), t: str(p[2], 300) });
  }
  _m(f) { return this.mem[f.i] || (this.mem[f.i] = { n: 0, op: 0, r: 0, pl: '', d: false, back: '', keys: [], s: false }); }

  // ---------------------------------------------------------------- who is who
  // where this person is at this hour: work, home, or out for the evening
  _where(f) {
    const h = this.app.daytime.hour, on = f.hours === 'n' ? h >= 17 || h < 4 : f.hours === 's' ? h >= 8 && h < 20 : f.hours === 'f' ? h >= 9 && h < 18 : h >= 7.5 && h < 18; if (on) return f.work; if (h >= 18 && h < 23 && f.i % 3 === 0) return f.i % 2 ? 'lantern' : 'strand'; return f.home;
  }
  _free(f) { return !this.here.has(f.i) && !this.mem[f.i]?.d; }
  _is(ag, f, keep = false) { const w = this.app.people.look; if (w) { if (keep && !this.mem[f.i]) f.w = w[ag.id]; else w[ag.id] = f.w ?? (f.w = this.mem[f.i]?.w ?? f.i * 7 % 4); } ag.folk = f; ag.voice = f.voice; this.here.set(f.i, ag); }
  _left(ag) { if (ag.folk) { if (this.here.get(ag.folk.i) === ag) this.here.delete(ag.folk.i); ag.folk = null; } ag.voice = ag.mate = null; ag.saidAt = -99; }
  _alive(ag) { return !!ag && this.app.crowd.byPerson.get(ag.id) === ag && !ag.dead; }
  // Somebody was put down on a street near him, out of his sight. About one in three is a resident whose day brings them here; those with
  // something to tell him come first, then the ones he knows.
  placed(ag, event = false) {
    if (ag.kind || ag.clerk) return; this._left(ag); const look = this.app.people.chars[ag.char]?.id, L = this.byLook[look]; if (!L) return;
    if (event && Math.random() < 0.5) { const K = L.filter(f => this.mem[f.i]?.n && this.mem[f.i].op > -10 && this._free(f)); if (K.length) { this._is(ag, one(K)); return; } }          /* somebody added on purpose (fans, a crowd at an event): often a face he knows */
    const story = this._due(look); if (story) { this._is(ag, BOOK.folk[story.who]); return; }
    if (Math.random() > 0.36) return; const d = this.app.city.districtOf(ag.x, ag.z); let best = null, bs = 0; for (let i = 0; i < 9; i++) { const f = one(L); if (!this._free(f) || f.story && !this._over(f.story)) continue; const s = (this._where(f) === d ? 3 : 0) + (this.mem[f.i]?.n ? 1.2 : 0) + Math.random(); if (s > bs) { bs = s; best = f; } } if (best) this._is(ag, best);
  }
  gone(ag) { if (ag.folk && ag.dead) this._m(ag.folk).d = true; this._left(ag); }
  // whoever speaks to him has a name: a stranger turns out to be a resident with this face he has not met yet
  who(ag) {
    if (ag.kind || ag.clerk || ag.fort) { if (ag.folk) this._left(ag); return null; } if (ag.folk) return ag.folk; const L = this.byLook[this.app.people.chars[ag.char]?.id]; if (!L) return null; const d = this.app.city.districtOf(ag.x, ag.z); let best = null, bs = -1;
    for (const f of L) { if (!this._free(f) || this.mem[f.i]?.n || f.story) continue; const s = (this._where(f) === d ? 2 : 0) + (ag.voice === f.voice ? 2.5 : 0) + ((f.i * 7 + ag.id * 13) % 10) / 10; if (s > bs) { bs = s; best = f; } } if (best) this._is(ag, best, true); return ag.folk || null;
  }
  voice(ag) {
    if (ag.folk && (ag.fort || ag.kind || ag.clerk)) this._left(ag);          /* at work here: they speak for their work */
    if (ag.voice) return ag.voice; const id = this.app.people.chars[ag.char]?.id || ''; let v = 'any';
    if (ag.kind === 'thug' || ag.kind === 'cuffed') v = 'thug'; else if (ag.fort) v = ag.fort.who === 'prisoner' || ag.fort.who === 'patient' ? ag.fort.who : 'staff'; else if (ag.kind === 'police' || id.startsWith('police')) v = 'cop'; else if (id.startsWith('medic')) v = 'medic'; else if (id.startsWith('fire')) v = 'fire'; else if (id.startsWith('soldier')) v = 'soldier'; else if (ag.kind === 'staff') v = 'staff'; else if (ag.clerk) v = 'clerk'; else if (this.app.appearances?.kind === 'press' && this.app.appearances.cast?.includes(ag)) v = 'reporter'; else if (this.app.stadium?.ev && this.app.stadium.dist < 130 && Math.random() < 0.5) v = 'crowd'; else { const L = STRANGER[id]; v = L ? ag.gait === 'jog' ? 'jogger' : L[(ag.id * 31 + 7) % L.length] : 'any'; }
    return ag.voice = v;
  }
  name(ag) { const f = ag.folk; if (f) return f.name; const c = CALLED[this.voice(ag)]; return c ? c[this.app.people.chars[ag.char]?.sex === 'female' || /_f_/.test(this.app.people.chars[ag.char]?.id) ? 1 : 0] : 'Somebody'; }
  _knows(ag) { return !!(ag.folk && this.mem[ag.folk.i]?.n); }

  // ---------------------------------------------------------------- what is going on
  _ctx() {
    const app = this.app, H = this.has, h = app.daytime.hour, w = app.weather?.rain || 0, p = app.player.pos, on = (k, y) => { if (y) H.add(k); }; H.clear(); H.add('life');
    on('morning', h >= 5 && h < 11); on('noon', h >= 11 && h < 14); on('day', h >= 11 && h < 17); on('evening', h >= 17 && h < 21); on('night', h >= 21 || h < 5); on('rain', w > 0.25); on('storm', w > 0.75);
    const d = app.city.districtOf(p.x, p.z) || ''; on(d, d); H.add(/^(calder|strand|saltmarket)$/.test(d) ? 'pc' : 'hb');
    on('suit:' + app.wardrobe?.now, app.wardrobe?.now); on('helmet', app.helmets?.on && app.helmets.now); on('gear:' + app.gear?.out, app.gear?.out); on('fort', app.fort?.owned); on('fort:' + app.fort?.s.site, app.fort?.owned);
    const s = app.saga?.s, sp = app.phone?.os?.sponsors?.s?.deals; this.brand = sp?.length ? brand(one(sp).b)?.name : ''; on('spons', this.brand); if (s) { const dead = s.outcome === 'finished'; on('foedead', dead); on('ally', s.ally && !dead); on('wonfoe', s.wins && !dead && !s.ally); on('foe', (s.warned || s.wins || s.losses) && !dead && !s.ally); }
    const c = app.conductor?.s; if (c) { on('cond', c.i > 0 && !c.ending); if (c.ending) H.add('cond:' + c.ending); if (c.truth) H.add('cond:' + c.truth); } on('bowl', app.stadium?.ev && app.stadium.ev.st !== 'over'); on('wanted', (app.rep.heat || 0) >= 2);
    for (const k in this.news) if (app.time - this.news[k].at < FRESH) H.add('did:' + k); else delete this.news[k];
  }
  get street() { const m = this.app.rep.mood; return m === 'adored' || m === 'liked' ? 'loved' : m === 'wary' ? 'neutral' : 'feared'; }
  // how this one feels: like the street, unless he has given them a reason of their own
  mood(ag) { const q = ag.folk && this.mem[ag.folk.i], op = q ? q.op : 0; if (op >= 12) return 'loved'; if (op <= -12) return this.street === 'loved' ? 'neutral' : 'feared'; return this.street; }

  // something was logged: the talk of the town, and the people it happened to
  _happened(ev) {
    const app = this.app; if (ev.theirs || ev.detail?.by === 'rival' || !this.root) return; let k = ''; const t = ev.type, bad = ev.outcome && !/saved|landed|hard_landing/.test(ev.outcome);
    if (t === EV.RESCUE) k = 'rescue'; else if (t === EV.CRIME_STOPPED) k = ev.killed || ev.method === 'lethal' || ev.method === 'sun' ? 'kill' : ev.method === 'arrest' ? 'arrest' : ''; else if (t === EV.CIVILIAN_HURT) k = ev.minor && !ev.killed ? '' : 'hurt'; else if (t === EV.BUILDING_DOWN) k = 'building'; else if (t === EV.PROPERTY) k = 'property'; else if (t === EV.FLYBY) k = 'flyby'; else if (t === EV.ATTACK_POLICE) k = 'cops'; else if (t === EV.PLANE) k = bad ? 'plane_bad' : 'plane'; else if (t === EV.SELFIE) k = 'selfie'; else if (t === EV.SPEECH && !ev.detail?.small) k = 'speech';
    if (k && ev.witnesses) this.news[k] = { at: app.time, place: near(ev.place) }; if (t === EV.CIVILIAN_HURT || t === EV.ATTACK_POLICE || t === EV.ATTACK_MILITARY || t === EV.PROPERTY || t === EV.BUILDING_DOWN) this.busyT = app.time;
    if (!ev.pos) return; const good = t === EV.RESCUE || t === EV.CRIME_STOPPED && k !== 'kill', hurt = t === EV.CIVILIAN_HURT; if (!good && !hurt) return; let best = null, bd = good ? 30 : 16;
    for (const ag of app.crowd.around(ev.pos.x, ev.pos.z, 30)) { if (ag.kind || ag.clerk || ag.fort) continue; if (ag.dead) { if (hurt && ag.folk) this._m(ag.folk).d = true; continue; } if (hurt ? ag.state !== app.crowd.S.DOWN : !(ag.victim || ag.hurt || ag.freed || t === EV.RESCUE)) continue; const d = Math.hypot(ag.x - ev.pos.x, ag.z - ev.pos.z); if (d < bd) { bd = d; best = ag; } }
    if (!best) return; const f = this.who(best); if (!f) return; const q = this._m(f); if (q.r === (good ? 1 : 2) && q.s === false) return; q.r = good ? 1 : 2; q.pl = near(ev.place); q.s = false; q.op = cl(q.op + (good ? 30 : -26), -100, 100); if (Math.random() < 0.6) this._letter(f, good ? 'savedText' : 'hurtText', 70 + Math.random() * 150);
  }
  _letter(f, set, wait) { const t = this._own(set, f); if (t && this.post.length < 6 && !this.post.some(p => p.name === f.name)) this.post.push({ at: this.app.time + wait, name: f.name, t }); }
  _own(set, f) { const L = BOOK.own[set]; if (!L) return ''; const t = this._least(L.map(q => ({ id: '.' + set.slice(0, 1) + set.slice(-1) + String.fromCharCode(48 + L.indexOf(q)), t: q, w: 1 }))); return t ? this._fill(t.t, f) : ''; }
  _fill(t, f = null, did = '') {
    const N = this.app.saga?.foe?.name || 'Halcyon', foe = N.charAt(0) + N.slice(1).toLowerCase(), q = f && this.mem[f.i]; return t.replace(/\{place\}/g, () => did && this.news[did]?.place || q?.pl || Object.values(this.news)[0]?.place || 'the corner').replace(/\{foe\}/g, foe).replace(/\{brand\}/g, this.brand || 'that stuff').replace(/\{name\}/g, f?.name || 'Somebody').replace(/\{first\}/g, f?.first || 'Me').replace(/\{job\}/g, f?.job || 'neighbor');
  }

  // ---------------------------------------------------------------- choosing a line
  // of everything that fits, only what has been used least; among those, the ones about this very moment more often
  _least(L, keep = false) {
    let min = 1e9; for (const q of L) { const n = this.heard.get(q.id) || 0; if (n < min) min = n; } let sum = 0; for (const q of L) if ((this.heard.get(q.id) || 0) === min) sum += q.w || 1; let r = Math.random() * sum; for (const q of L) if ((this.heard.get(q.id) || 0) === min && (r -= q.w || 1) <= 0) { if (!keep) this.heard.set(q.id, min + 1); return q; } return null;
  }
  // roles: 'you' to his face, 'him' about him, 'over' he is up there
  line(ag, roles, extra = null) {
    const v = this.voice(ag), work = WORK.has(v), H = this.has, add = [this.mood(ag), ...roles, ...(extra || [])].filter(k => !H.has(k)); for (const k of add) H.add(k); if (extra) H.delete('life');
    const L = BOOK.lines.filter(q => (q.v.has(v) || !work && q.v.has('any')) && (!extra || q.n.some(a => extra.includes(a[0]))) && fits(q.n, H)); for (const k of add) H.delete(k); H.add('life');
    const q = L.length ? this._least(L) : null; if (!q) return ''; const did = q.n.find(a => /^did:/.test(a[0])); this.last = { id: q.id, v, fit: L.length, used: this.heard.get(q.id), need: q.n.map(a => a.join('/')).join(' ') }; return this._fill(q.t, null, did ? did[0].slice(4) : '');
  }

  // ---------------------------------------------------------------- bubbles
  say(ag, text, o = {}) {
    if (!text || !ag) return null; let b = this.bubbles.find(q => q.ag === ag) || this.bubbles.find(q => !q.ag); if (!b) { if (!o.first) return null; b = this.bubbles.reduce((a, q) => (q.first ? 99 : q.t) < (a.first ? 99 : a.t) ? q : a); }
    b.ag = ag; b.t = o.t || long(text); b.first = !!o.first; b.far = o.far || 34; b.quiet = !!o.quiet; b.lost = 0; b.clearT = 0; b.hid = false; b.text = text; const nm = o.name === false ? '' : this._knows(ag) || o.name ? ag.folk?.name || '' : '';
    b.el.className = 'say' + (o.quiet ? ' quiet' : '') + (o.call ? ' call' : ''); b.el.innerHTML = (nm ? `<b>${esc(nm)}</b>` : '') + esc(text); b.w = 0; ag.saidAt = this.app.time; if (this.log) this.log.push({ t: +this.app.time.toFixed(1), text, who: ag.folk?.name || this.name(ag), voice: this.voice(ag), mood: this.mood(ag), kind: o.kind || 'line', d: +Math.hypot(ag.x - this.app.player.pos.x, ag.z - this.app.player.pos.z).toFixed(1), dy: +(this.app.player.pos.y - ag.y).toFixed(1), has: [...this.has].join(' '), ...(o.kind ? {} : this.last) }); return b;
  }
  _sees(ag, h = 1.6) { const c = this.app.gfx.camera.position; return this.app.solids.clear(c.x, c.y, c.z, ag.x, ag.y + h, ag.z); }
  _onScreen(ag, m = 0.92) { V.set(ag.x, ag.y + 1.8, ag.z).project(this.app.gfx.camera); return V.z < 1 && Math.abs(V.x) < m && Math.abs(V.y) < m; }

  // is he in the middle of something? Then the street holds its tongue
  get fight() {
    const a = this.app, p = a.player.pos; if (a.rival?.fighting || a.saga?.scene || a.conductor?.end || a.silo?.on || a.titleMode || a.intro?.on || a.powers.held || a.powers.firing || a.time - this.busyT < 7) return true; if ((a.rep.heat || 0) >= 1 && a.escalation?.units?.length && a.escalation.quiet < 12) return true;
    return a.crimes.list.some(c => c.state === 'active' && Math.hypot(c.x - p.x, c.z - p.z) < 45);
  }
  _free2(ag) { const S = this.app.crowd.S; return this._alive(ag) && !ag.hurt && !ag.victim && !ag.custody && !ag.talking && !ag.crossing && (ag.state === S.WALK || ag.state === S.STAND || ag.state === S.WATCH || ag.state === S.FROZEN || ag.state === S.FLEE || ag.state === S.INDOOR && ag.clerk || ag.state === S.SCRIPT && (ag.fort || ag.kind === 'police' || ag.kind === 'staff')); }

  step(dt) {
    const app = this.app; if (app.titleMode) return; if ((this.ctxT -= dt) <= 0) { this.ctxT = 1; this._ctx(); } this._mail(); this._finding(); this._talkStep(dt); const p = app.player.pos, set = settings.chatter in PACE ? settings.chatter : 'some', pace = PACE[set], shut = app.phone?.isOpen || app.photo?.on || app.cameraHeld;
    this._thugs(dt); this._chatStep(dt); if ((this.lookT -= dt) <= 0) { this.lookT = 0.15; this.target = this.now || shut ? null : this._facing(); }
    this.ear = app.input.down('scan') && !shut && !app.powers.held; if (this.ear) this.earT += dt; else this.earT = 0;
    const fight = this.fight; if (fight || this.now || shut) { this.wait = Math.max(this.wait, 2.5); return; } const slow = app.player.speed < 22;
    if ((this.storyT -= dt) <= 0 && pace && slow) this._callOut();
    if ((this.chatWait -= dt * (this.ear ? 6 : 1)) <= 0 && (pace || this.ear)) { this.chatWait = this._startChat() ? 14 + Math.random() * 16 : 2.5; }
    if (!pace || !slow || (this.wait -= dt) > 0) return; this.wait = 1.2; const S = app.crowd.S; let best = null, bs = 0;
    for (const ag of app.crowd.around(p.x, p.z, 24)) {
      if (!this._free2(ag)) continue; const d = Math.hypot(ag.x - p.x, ag.z - p.z), up = p.y - ag.y; if (d > 24 || up < -5 || up > 70 || (ag.saidAt || -99) > app.time - 40 || ag.state === S.FLEE && Math.random() < 0.6) continue; const s = Math.random() + (d < 12 ? 0.5 : 0) + (this._onScreen(ag) ? 1 : 0) + (ag.folk ? 0.15 : 0); if (s > bs) { bs = s; best = ag; } }
    if (!best || !this._onScreen(best) || !this._sees(best)) return; if (this.speak(best)) this.wait = pace[0] + Math.random() * (pace[1] - pace[0]);
  }
  // this person says something that fits where he is
  speak(ag) {
    const p = this.app.player.pos, d = Math.hypot(ag.x - p.x, ag.z - p.z), up = p.y - ag.y, roles = up > 14 ? ['over', 'him'] : d < 7.5 && Math.abs(up) < 3 ? ['you'] : d < 24 && up < 14 ? ['him'] : []; const t = this.line(ag, roles); return t ? this.say(ag, t) : null;
  }

  // ---------------------------------------------------------------- criminals: a word when they see him, when it goes wrong, when it is over
  _thugs(dt) {
    if ((this.thugT -= dt) > 0) return; this.thugT = 0.4; const app = this.app, p = app.player.pos; if (settings.chatter === 'off') return;
    for (const c of app.crimes.list) for (const th of c.thugs) { const ag = th.ag, m = th.mode; if (!this._alive(ag) || Math.hypot(ag.x - p.x, ag.y - p.y, ag.z - p.z) > 34) continue; const st = m === 'arrested' ? 'cuffed' : m === 'down' || m === 'out' ? 'down' : m === 'shoot' && th.said === 'see' ? 'shot' : c.seenHero && !th.said ? (ag.brave > 0.72 && this.street !== 'feared' ? 'bold' : 'see') : ''; if (!st || th.said === st || (th.saidAt || -99) > app.time - 3.5) continue; const first = th.said; th.said = st === 'bold' ? 'see' : st; th.saidAt = app.time; if (first && Math.random() < 0.35) continue; const t = this.line(ag, [], [st]); if (t && this._onScreen(ag, 1) && this._sees(ag)) { this.say(ag, t, { far: 40, name: false }); this.thugT = 2.2; return; } }
  }

  // ---------------------------------------------------------------- two people talking to each other
  _startChat() {
    if (this.chat) return false; const app = this.app, p = app.player.pos, S = app.crowd.S, far = this.ear ? 75 : 17; let best = null, bd = 1e9;
    for (const ag of app.crowd.around(p.x, p.z, far)) { const q = ag.mate; if (!q || q.mate !== ag || !this._alive(q) || ag.state !== S.STAND || q.state !== S.STAND || ag.kind || q.kind || (ag.saidAt || -99) > app.time - 45 || Math.hypot(ag.x - q.x, ag.z - q.z) > 2.8) continue; const d = Math.hypot(ag.x - p.x, ag.z - p.z), k = d + (this._onScreen(ag, 1) ? 0 : 60); if (d < far && Math.abs(p.y - ag.y) < (this.ear ? 60 : 9) && k < bd) { bd = k; best = ag; } }
    if (!best || !this.ear && !this._sees(best)) return false; const H = this.has, m = this.street, had = H.has(m); H.add(m); const d = Math.hypot(best.x - p.x, best.z - p.z), L = BOOK.chats.filter(c => (this.ear ? c.quiet || d < 17 : !c.quiet || d < 4.5) && (!c.lead || (c.lead === 'crime' ? app.crimes.list.length < 1 && app.calm.room : !this.got[c.lead] && !(LEADS[c.lead] && this.find))) && fits(c.n, H)); if (!had) H.delete(m); if (this.ear && L.some(c => c.quiet)) for (let i = L.length; i--;) if (!L[i].quiet) L.splice(i, 1);
    const c = this._least(L); if (!c) return false; const flip = Math.random() < 0.5; const q = this.chat = { c, A: flip ? best.mate : best, B: flip ? best : best.mate, i: -1, t: 0, ear: this.ear, did: c.n.map(a => a[0]).find(k => /^did:/.test(k))?.slice(4) || '', heard: 0, last: { id: c.id, v: 'pair', fit: L.length, used: this.heard.get(c.id), need: c.n.map(a => a.join('/')).join(' ') } }; for (const a of [q.A, q.B]) a.talking = 'pair'; return true;
  }
  _chatStep(dt) {
    const q = this.chat; if (!q) return; const app = this.app, P = app.people, S = app.crowd.S, p = app.player.pos, stop = () => { for (const a of [q.A, q.B]) if (a.talking === 'pair') a.talking = null; this.chat = null; };
    if (![q.A, q.B].every(a => this._alive(a) && (a.state === S.STAND || a.state === S.WATCH))) { stop(); return; } for (const a of [q.A, q.B]) { a.seen = 6; a.t = Math.max(a.t, 1.5); } if ((q.t -= dt) > 0) return; const d = Math.hypot(q.A.x - p.x, q.A.z - p.z); if (q.i >= 0 && d < (this.ear ? 90 : q.c.quiet ? 7 : 24)) q.heard++;
    if (++q.i >= q.c.l.length) { if (q.heard >= q.c.l.length - 1 && q.c.lead) this._lead(q.c.lead, q.A); stop(); return; } if (this.now || d > 95) { stop(); return; }
    const [w, t0] = q.c.l[q.i], ag = w === 'A' ? q.A : q.B, other = ag === q.A ? q.B : q.A, t = this._fill(t0, null, q.did); this.last = q.last; q.t = long(t) + 0.15; ag.yaw = Math.atan2(other.x - ag.x, other.z - ag.z); other.yaw = Math.atan2(ag.x - other.x, ag.z - other.z); P.play(ag.id, one(['talk_a', 'talk_b', 'present']), 0.3); P.play(other.id, 'listen', 0.4); if (!q.c.quiet || this.ear || d < 6) this.say(ag, t, { quiet: q.c.quiet, far: q.c.quiet || q.ear ? 95 : 30, t: q.t + 0.5, name: false, kind: q.c.quiet ? 'quiet' : 'chat' });
  }
  // what he overheard was worth hearing
  _lead(k, ag) {
    const app = this.app, p = app.player.pos; if (k === 'crime') { app.hud.toast('You heard that', 'They mean it. It is about to happen, close by.', 'radio'); this.plan = app.time + 6 + Math.random() * 5; this.planAt = { x: ag.x, z: ag.z }; return; } if (this.got[k]) return; const L = LEADS[k]; if (!L) { this.got[k] = 1; if (k === 'thanks') { const f = this.who(ag); if (f) this.post.push({ at: app.time + 80, name: f.name, t: 'You don\'t know me. I was in the second car, on the bridge. I drove home and made dinner, and I never said it. So: thank you.' }); } return; }
    let to = null; if (L.roof) { let bd = 1e9; for (const b of app.buildings.list) { const h = b.base + b.height; if (!(b.height > L.roof) || b.down || b.dead) continue; const d = Math.hypot(b.x - p.x, b.z - p.z); if (d > 90 && d < bd) { bd = d; to = { x: b.x, z: b.z, y: h }; } } } else { let bd = 1e9; for (const n of app.traffic?.net?.nodes || []) { const d = Math.abs(Math.hypot(n.x - p.x, n.z - p.z) - 160); if (d < bd) { bd = d; to = { x: n.x + 9.5, z: n.z + 9.5, y: app.solids.groundAt(n.x + 9.5, n.z + 9.5) }; } } } if (!to) return; const r = L.roof ? app.solids.roofAt(to.x, to.z) : null; if (r !== null && r !== undefined) to.y = r; this.find = { k, ...to, w: null }; this.find.w = app.waypoint = { ...to, label: L.label, t: app.time }; app.hud.toast('You heard that', `${L.label}: it is on your map.`, 'radio');
  }
  _finding() {
    const app = this.app; if (this.plan && app.time > this.plan) { this.plan = 0; if (!app.crimes.list.length && !app.debug?.noCrime) app.crimes.start(this.planAt); } const f = this.find; if (!f) return; const p = app.player.pos; if (Math.hypot(f.x - p.x, f.z - p.z) < 13 && Math.abs(p.y - f.y) < 6) { const L = LEADS[f.k]; this.got[f.k] = 1; this.find = null; if (app.waypoint === f.w) app.waypoint = null; app.hud.toast(L.say[0], L.say[1], 'rank'); app.phone?.os?.pay(L.pay, L.say[0].toLowerCase()); app.audio?.ui?.('notify'); app.progress.save(); } else if (app.waypoint !== f.w && !app.waypoint) this.find = null;
  }

  // ---------------------------------------------------------------- the thirty with a story
  _over(s) { return (this.st[s.id]?.i || 0) >= s.m.length; }
  _ready(s) { const q = this.st[s.id], i = q?.i || 0, m = s.m[i]; if (!m || this.mem[s.who]?.d || q && this.app.progress.time < q.at) return false; const H = this.has, k = this.street, had = H.has(k); H.add(k); const ok = (i > 0 || fits(s.n, H)) && fits(m.n, H); if (!had) H.delete(k); return ok; }
  _due(look) { if (this.storyT > 25 || !this.has.size) return null; for (const s of BOOK.stories) if (this.here.has(s.who)) { const a = this.here.get(s.who), p = this.app.player.pos; if (Math.hypot(a.x - p.x, a.z - p.z) < 190) return null; } const L = BOOK.stories.filter(s => s.who >= 0 && BOOK.folk[s.who].look === look && this._free(BOOK.folk[s.who]) && this._ready(s)); return L.length ? L.reduce((a, s) => (this.st[s.id]?.i || 0) + Math.random() * 0.5 > (this.st[a.id]?.i || 0) ? s : a) : null; }
  _callOut() {
    const app = this.app, p = app.player.pos, S = app.crowd.S; this.storyT = 0.8; for (const s of BOOK.stories) { const ag = this.here.get(s.who); if (!ag || !this._free2(ag) || !this._ready(s)) continue; const d = Math.hypot(ag.x - p.x, ag.z - p.z); if (d > 17 || Math.abs(p.y - ag.y) > 6 || !this._sees(ag)) continue; const m = s.m[this.st[s.id]?.i || 0]; ag.prev = ag.state === S.STAND ? S.STAND : S.WALK; ag.state = S.WATCH; ag.speed = 0; ag.t = 14; ag.seen = 20; ag.act = 'wave'; ag.fleeAfter = false; ag.filming = false; app.people.play(ag.id, 'wave', 0.25); this.say(ag, this._fill(m.call, BOOK.folk[s.who]), { first: true, call: true, t: 6, name: true, kind: 'call' }); this.storyT = 16; return; }
  }

  // ---------------------------------------------------------------- V: he talks to somebody
  _facing() {
    const app = this.app, pl = app.player, p = pl.pos; if (pl.mode === 'air' || pl.speed > 5 || app.saga?.busy || app.powers.held || app.rival?.fighting || app.silo?.on || app.titleMode) return null; const fx = -Math.sin(app.cam.yaw), fz = -Math.cos(app.cam.yaw); let best = null, bs = 0;
    for (const ag of app.crowd.around(p.x, p.z, 4)) { if (!this._free2(ag) && !(ag.talking === 'pair' && this._alive(ag))) continue; const dx = ag.x - p.x, dz = ag.z - p.z, d = Math.hypot(dx, dz); if (d > 3.4 || Math.abs(ag.y - p.y) > 1.6) continue; const k = (dx * fx + dz * fz) / (d || 1); if (k < 0.2) continue; const s = k + (3.4 - d) * 0.35; if (s > bs) { bs = s; best = ag; } } return best;
  }
  keys(input) { if (!input.pressed('speak') || this.now) { if (this.now && input.pressed('speak')) input.state.speak.pressed = false; return; } const ag = this._facing(); if (!ag) return; input.state.speak.pressed = false; this.begin(ag); }
  begin(ag) {
    const app = this.app, S = app.crowd.S, P = app.people; if (this.chat && (this.chat.A === ag || this.chat.B === ag)) { this.chat.A.talking = this.chat.B.talking = null; this.chat = null; } const f = this.who(ag), v = this.voice(ag), q = f ? this._m(f) : null, m = this.mood(ag), fixed = ag.state === S.SCRIPT || ag.state === S.INDOOR;
    this.now = { ag, f, fixed, was: ag.state, act: ag.act, end: 1e9 }; ag.talking = 'him'; if (!fixed) { ag.prev = ag.state === S.STAND ? S.STAND : S.WALK; ag.state = S.SCRIPT; ag.speed = 0; ag.filming = false; ag.fleeAfter = false; ag.knelt = false; ag.look = null; ag.alarm = 0; } P.play(ag.id, m === 'feared' ? 'idle_nervous' : 'listen', 0.3); if (app.hero.idle !== false) app.hero.once(app.hero.first('nod', 'talk_a', 'present'), 0.2);
    const s = f?.story && this._ready(f.story) ? f.story : null; if (s) { const i = this.st[s.id]?.i || 0, M = s.m[i]; this._ask(M.t, M.a, a => { const t = this.st[s.id] = { i: i + 1, at: app.progress.time + (s.m[i + 1]?.wait || 0) * 60 }; void t; if (M.text) this.post.push({ at: app.time + 50 + Math.random() * 50, name: f.name, t: this._fill(M.text, f) }); this.storyT = 200; q.n++; app.progress.save(); void a; }); return; }
    /* what he did to them, or what they said last time, comes before anything new */
    let first = ''; if (q && q.r && !q.s) { first = this._own(q.r === 1 ? 'savedSay' : 'hurtSay', f); q.s = true; } else if (q?.back) { first = q.back; q.back = ''; } else if (q?.n) first = this._own(q.op <= -6 ? 'againLow' : m === 'feared' ? 'againFear' : 'again', f);
    const H = this.has, had = H.has(m); H.add(m); const L = BOOK.talks.filter(t => (t.v.has(v) || t.v.has('any') && !WORK.has(v)) && !q?.keys.includes(t.key) && fits(t.n, H)); if (!had) H.delete(m); for (const t of L) t.w = t.v.has(v) ? 4 : 1; const T = L.length && (q || Math.random() < 0.5) ? this._least(L) : null;
    const open = () => { if (!this.now) return; if (!T) { const t = first ? '' : f ? this._own(q.n ? 'busy' : 'meet', f) : this.line(ag, ['you']); if (t) this.say(ag, t, { first: true, kind: 'busy' }); if (q) q.n++; this.now.end = 2.4; return; } if (q) { q.n++; q.keys.push(T.key); if (q.keys.length > 12) q.keys.shift(); } this._ask(T.t, T.a, a => { if (q) q.back = a.later || ''; }); };
    if (first) { this.say(ag, first, { first: true, name: true, kind: 'again' }); P.play(ag.id, 'talk_a', 0.3); this.now.next = [Math.min(4.6, long(first)), open]; } else open();
  }
  _ask(text, a, done) {
    const app = this.app, n = this.now, ag = n.ag, f = n.f; app.people.play(ag.id, one(['talk_a', 'talk_b', 'present']), 0.3); if (this.log) this.log.push({ t: +app.time.toFixed(1), text: this._fill(text, f), who: this.name(ag), voice: this.voice(ag), mood: this.mood(ag), kind: 'ask', has: [...this.has].join(' ') });
    app.saga.ask({ who: this.name(ag), css: '#f0b27a', text: esc(this._fill(text, f)), t: 22, def: -1, a: a.map(q => [esc(q.say)]), pick: i => { if (this.now !== n) return; const q = a[i]; if (!q) { this.say(ag, this._own('bye', f || BOOK.folk[0]), { first: true, name: !!f, kind: 'bye' }); n.end = 2.6; return; } app.hud.say(esc(q.say), 'public', 2.4); app.hero.once(app.hero.first('talk_a', 'present', 'nod'), 0.2); done(q); const m = this.mood(ag); if (f) { const k = this._m(f); k.op = cl(k.op + q.op, -100, 100); } app.rep.nudge(q.op * 0.05, m === 'feared' ? -Math.max(0, q.op) * 0.06 + Math.max(0, -q.op) * 0.05 : Math.max(0, -q.op) * 0.03, 'talked to ' + (f ? f.name : 'somebody on the street')); n.next = [1.5, () => { app.people.play(ag.id, q.op >= 9 ? one(['laugh', 'talk_a', 'nod']) : q.op < -5 ? 'idle_nervous' : 'talk_b', 0.3); this.say(ag, this._fill(q.back, f), { first: true, name: !!f, kind: 'reply' }); n.end = long(q.back) + 0.4; }]; } });
  }
  _talkStep(dt) {
    const n = this.now; if (!n) return; const app = this.app, ag = n.ag, p = app.player.pos, S = app.crowd.S; if (!this._alive(ag) || !n.fixed && ag.state !== S.SCRIPT) { this._end(); return; } const dx = p.x - ag.x, dz = p.z - ag.z, d = Math.hypot(dx, dz); if (!n.fixed || !ag.fort) ag.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - ag.yaw), Math.cos(Math.atan2(dx, dz) - ag.yaw)) * Math.min(1, dt * 6);
    if (d > 9 || this.app.rival?.fighting || app.time - this.busyT < 1) { this._end(); return; } if (n.next && (n.next[0] -= dt) <= 0) { const g = n.next[1]; n.next = null; g(); } if ((n.end -= dt) <= 0) this._end();
  }
  _end() {
    const n = this.now; if (!n) return; this.now = null; const app = this.app, ag = n.ag, S = app.crowd.S; if (app.saga?.panel && app.saga.panel.css === '#f0b27a' && app.saga.panel.def === -1) app.saga.close(); ag.talking = null; this.wait = Math.max(this.wait, 4); if (!this._alive(ag)) return; if (n.fixed) { app.people.play(ag.id, n.act || 'idle_a', 0.4); return; } if (ag.state !== S.SCRIPT) return; ag.seen = 30; app.crowd._resume(ag);
  }

  // ---------------------------------------------------------------- they write to him
  _mail() { const app = this.app, os = app.phone?.os; if (!os || !this.post.length) return; const i = this.post.findIndex(p => app.time > p.at); if (i < 0 || app.time - (this.mailT || -99) < 40 || this.fight) return; const p = this.post.splice(i, 1)[0]; this.mailT = app.time; os.text('people', p.t, { from: p.name }); }

  // ---------------------------------------------------------------- on the screen
  frame(dt) {
    const app = this.app, cam = app.gfx.camera, W = innerWidth, H = innerHeight, hide = app.titleMode || app.photo?.on || app.phone?.isOpen || app.menu?.screen && app.menu.screen !== 'none' && app.paused; const up = []; const ui = this.ui || (this.ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1);
    for (const b of this.bubbles) {
      if (!b.ag) continue; b.t -= dt; const ag = b.ag, gone = !this._alive(ag) || b.t <= 0, p = app.player.pos, d = Math.hypot(ag.x - cam.position.x, ag.y - cam.position.y, ag.z - cam.position.z); if (gone || d > b.far + 14) { b.ag = null; b.el.classList.remove('on'); continue; }
      V.set(ag.x, ag.y + 1.96 * app.people.scale[ag.id], ag.z).project(cam); let on = !hide && V.z < 1 && Math.abs(V.x) < 1.02 && Math.abs(V.y) < 1.05; if (!b.quiet && (b.clearT -= dt) <= 0) { b.clearT = 0.35; b.hid = !this._sees(ag, 1.75); } if (b.hid) on = false; void p;
      if (on !== b.on) { b.on = on; } b.el.classList.toggle('on', on && b.t > 0.25); if (!on) continue; if (!b.w) { b.w = b.el.offsetWidth * ui; b.h = b.el.offsetHeight * ui; } up.push([b, cl((V.x * 0.5 + 0.5) * W, b.w / 2 + 8, W - b.w / 2 - 8), Math.max(b.h + 12, (0.5 - V.y * 0.5) * H)]);
    }
    up.sort((a, b) => b[2] - a[2]); for (let i = 0; i < up.length; i++) { const [b, x] = up[i]; let y = up[i][2]; for (let k = 0; k < i; k++) { const [c, cx] = up[k]; if (Math.abs(cx - x) < (b.w + c.w) / 2 + 6 && y > up[k][3] - c.h - 6 && y - b.h < up[k][3]) y = up[k][3] - c.h - 8; } up[i][3] = y; b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${ui}) translate(-50%, -100%)`; }
    this._names(cam, W, H, hide, ui);
  }
  // seen with X-ray: who they are, and one thing about them
  _names(cam, W, H, hide, ui) {
    const app = this.app, on = !hide && app.skills?.xT > 0; if (!on && !this._tags) return; this._tags = on; const p = app.player.pos; let L = []; if (on) { if ((this.tagT = (this.tagT || 0) - 1) <= 0) { this.tagT = 12; const n = []; for (const ag of app.crowd.around(p.x, p.z, 45)) { if (ag.kind || ag.clerk || ag.fort || ag.dead) continue; const d = Math.hypot(ag.x - p.x, ag.z - p.z); if (d < 45 && this._onScreen(ag, 0.9)) n.push([d + Math.abs(V.x) * 14, ag]); } n.sort((a, b) => a[0] - b[0]); this.tagged = n.slice(0, 6).map(q => q[1]).filter(ag => this.who(ag)); } L = this.tagged || []; }
    const used = []; this.tags.forEach((q, i) => { const ag = L[i]; if (!ag || !this._alive(ag) || !ag.folk) { if (q.ag) { q.ag = null; q.el.classList.remove('on'); } return; } if (q.ag !== ag) { q.ag = ag; const f = ag.folk; q.el.innerHTML = `<b>${esc(f.name)}</b><i>${f.age}, ${esc(f.job)}</i>${esc(f.fact)}`; q.h = 0; } V.set(ag.x, ag.y + 2, ag.z).project(cam); const see = V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1; q.el.classList.toggle('on', see); if (!see) return; if (!q.h) q.h = q.el.offsetHeight * ui; const x = (V.x * 0.5 + 0.5) * W; let y = (0.5 - V.y * 0.5) * H; for (const u of used) if (Math.abs(u[0] - x) < 200 * ui && y > u[1] - u[2] - 4 && y - q.h < u[1]) y = u[1] - u[2] - 6; used.push([x, y, q.h]); q.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${ui}) translate(-50%, -100%)`; });
  }
}
void LOOK_IDS;
