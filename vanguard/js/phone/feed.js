// HARK's feed. Posts are written only from the event log: what happened, where, how many, and who saw it.
// A deed nobody saw produces nothing (unless a clip leaks). Posts arrive in waves: eyewitnesses first, then the
// reactions, then the news and the brands, then the arguments. Counts grow while you watch.
// No server and no AI: everything comes from the templates in templates.js.
import { T, REPLIES, AMBIENT, VPOSTS, TAGS, FIRST, LAST, HANDLE_BITS, BRANDS, OFFICIALS, NEWS } from './templates.js';

const n2w = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
const ppl = n => n === 1 ? 'one person' : n2w(n) + ' people';
const COLORS = ['#e07a5f', '#3d9a8b', '#f2cc8f', '#6d8fd6', '#b56576', '#8ab17d', '#e9c46a', '#9a8cc2', '#d67d3e', '#5aa9c9', '#c8553d', '#7fb069'];

function rngFrom(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// event -> template category
export function categoryOf(ev) {
  switch (ev.type) {
    case 'rescue': return 'rescue';
    case 'crime_stopped': return ev.method === 'arrest' ? 'arrest' : ev.method === 'released' ? 'released' : ev.method === 'knockout' ? 'knockout' : ev.method === 'scare' ? 'scare' : 'lethal_thug';
    case 'crime_ignored': return 'ignored';
    case 'civilian_hurt': if (ev.target === 'cuffed') return ev.killed > 0 ? 'cuffed_killed' : 'cuffed_hurt'; if (ev.method === 'rival') return ev.detail?.tower ? 'rival_tower' : 'rival_hurt'; if (ev.duel) return 'rival'; return ev.killed > 0 ? 'killed' : 'hurt';
    case 'attack_police': return 'police';
    case 'attack_military': return 'military';
    case 'property': return 'property';
    case 'building_down': return ev.method === 'rival' ? 'rival_tower' : 'building_down';
    case 'intimidate': return 'intimidate';
    case 'flyby': return 'flyby';
    case 'selfie': return 'selfie';
    case 'speech': return 'speech';
    case 'escalation': return 'escalation';
    case 'leak': return 'leak';
    case 'rival': return { warns: 'rival_warn', arrives: 'rival', returns: 'rival_return', beaten: 'rival_beaten', killed: 'rival_killed', spared: 'rival_spared', humiliated: 'rival_humiliated', wins: 'rival_wins', ally: 'rival_ally', peace: 'rival_ally', breaks: 'rival_break' }[ev.outcome] || 'rival';
    case 'lowtide': return { leak: 'lowtide', heard: 'lowtide_heard' }[ev.outcome] || 'lowtide_end';
    case 'stillwater': return { starts: 'stillwater', broken: 'stillwater_broken' }[ev.outcome] || 'stillwater_worked';
    case 'plane': return ev.outcome === 'landed_water' || ev.outcome === 'landed_road' || ev.outcome === 'saved' ? 'plane_saved' : ev.outcome === 'hard_landing' ? 'plane_hard' : ev.outcome === 'ignored' ? (ev.detail?.near ? 'plane_ignored' : 'plane_absent') : 'plane_failed';
    case 'mission': return ev.outcome === 'failed' ? 'mission_failed' : ev.outcome === 'open' ? 'mission' : null;
  }
  return null;
}
const GOOD = new Set(['rescue', 'arrest', 'knockout', 'scare', 'selfie', 'speech', 'plane_saved', 'plane_hard']);
const WEIGHT = { released: 2, cuffed_hurt: 3, cuffed_killed: 4.4, rescue: 3, arrest: 2.4, knockout: 2.2, scare: 1.6, lethal_thug: 2.6, ignored: 1.4, hurt: 2.6, killed: 4, police: 3.6, military: 3.4, property: 0.9, building_down: 5, intimidate: 1.5, flyby: 0.6, selfie: 1, speech: 0.7,
  escalation: 1.6, leak: 3.4, rival: 5, rival_warn: 2.6, rival_return: 5, rival_beaten: 2.2, rival_tower: 3.4, rival_hurt: 2.8, rival_killed: 6, rival_spared: 6, rival_humiliated: 6, rival_wins: 6, rival_ally: 4, rival_break: 5, lowtide: 3, lowtide_end: 2.4, lowtide_heard: 3, stillwater: 3, stillwater_broken: 3, stillwater_worked: 5, plane_saved: 6, plane_hard: 5.5, plane_failed: 5, plane_ignored: 6, plane_absent: 5, mission: 1.2, mission_failed: 2.4 };

export class Feed {
  constructor(app, seed = 1) {
    this.app = app;
    this.rng = rngFrom(seed * 7919 + 13);
    this.posts = [];            // newest first
    this.queue = [];            // { at, make }
    this.used = new Set();      // every text ever posted, so nothing repeats
    this.lastUse = new Map();   // template -> time, to rotate through all of them
    this.trend = new Map();     // tag -> heat
    this.listeners = [];
    this.unread = 0;
    this.nextId = 1;
    this.quiet = 6;             // seconds until the next bit of chatter
    this.silenced = 0;          // critics keep their heads down until this time (after a threat)
    this.myPosts = 0; this.apologies = 0; this.denials = 0;
    this._people();
    if (app.log) app.log.on(ev => this.onEvent(ev));
  }

  on(fn) { this.listeners.push(fn); }
  get time() { return this.app.time || 0; }
  get rep() { return this.app.rep || { love: 84, fear: 3, followers: 48.2e6 }; }
  get mood() { const r = this.rep; return r.fear >= 45 || r.love < 30 ? 'feared' : r.love >= 60 && r.fear < 25 ? 'loved' : 'split'; }

  _people() {
    const r = this.rng, pick = a => a[Math.floor(r() * a.length)];
    this.people = { F: [], H: [], C: [], M: [], N: [], B: [], O: [] };
    const mk = (voice, i) => {
      const first = pick(FIRST), last = pick(LAST), bit = HANDLE_BITS[voice][i % HANDLE_BITS[voice].length];
      const named = r() < 0.45;
      return { voice, name: named ? first + ' ' + last : bit.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), handle: named ? (first + last).toLowerCase() + Math.floor(r() * 90 + 10) : bit + (i >= HANDLE_BITS[voice].length ? '_' + Math.floor(r() * 90 + 10) : ''),
        color: pick(COLORS), stance: voice === 'F' ? 0.5 + r() * 0.5 : voice === 'H' ? -0.5 - r() * 0.5 : voice === 'C' ? -0.2 + r() * 0.4 : r() * 0.4 - 0.1,
        reach: voice === 'M' ? 9000 + r() * 30000 : 400 + r() * r() * 14000, loyal: r() < 0.25, turned: false };
    };
    for (let i = 0; i < 16; i++) this.people.F.push(mk('F', i));
    for (let i = 0; i < 11; i++) this.people.H.push(mk('H', i));
    for (let i = 0; i < 7; i++) this.people.C.push(mk('C', i));
    for (let i = 0; i < 7; i++) this.people.M.push(mk('M', i));
    this.people.N = NEWS.map(n => ({ ...n, voice: 'N', verified: true, stance: 0, reach: 60000 + r() * 90000, org: true }));
    this.people.B = BRANDS.map(n => ({ ...n, voice: 'B', verified: true, stance: 0.6, reach: 20000 + r() * 30000, org: true }));
    this.people.O = OFFICIALS.map(n => ({ ...n, voice: 'O', verified: true, stance: 0.2, reach: 30000 + r() * 30000, org: true }));
    this.me = { voice: 'V', name: 'Vanguard', handle: 'vanguard', color: '#c9834a', verified: true, me: true, reach: 2.5e6 };
  }

  _witness() {
    const r = this.rng, pick = a => a[Math.floor(r() * a.length)], first = pick(FIRST), last = pick(LAST);
    return { voice: 'W', name: first + ' ' + last.charAt(0) + '.', handle: (first + pick(['_', '.', '']) + last).toLowerCase() + Math.floor(r() * 900 + 10), color: pick(COLORS), stance: 0, reach: 150 + r() * 2500 };
  }

  _author(voice) {
    if (voice === 'W') return this._witness();
    const list = this.people[voice]; if (!list || !list.length) return this._witness();
    // not the same account twice in a row for a voice
    let a, n = 0; do { a = list[Math.floor(this.rng() * list.length)]; } while (a === this._lastAuthor?.[voice] && ++n < 4);
    (this._lastAuthor || (this._lastAuthor = {}))[voice] = a;
    return a;
  }

  // "[a|b] {slot}" -> text. Unknown slots are left out.
  _expand(tpl, slots) {
    const r = this.rng;
    let s = tpl.replace(/\[([^\[\]]*)\]/g, (_, body) => { const o = body.split('|'); return o[Math.floor(r() * o.length)]; });
    s = s.replace(/\{(\w+)\}/g, (_, k) => slots[k] !== undefined ? slots[k] : slots[k.toLowerCase()] !== undefined ? String(slots[k.toLowerCase()]).toUpperCase() : '');
    return s.replace(/([?!])\.(?!\.)/g, '$1').replace(/ +/g, ' ').replace(/ \./g, '.').trim();
  }

  // Picks the least recently used template from the list and a filling that has not been posted before.
  _write(list, slots) {
    if (!list || !list.length) return null;
    const t = this.time, order = list.map((tpl, i) => ({ tpl, at: this.lastUse.get(tpl) ?? -1e9 - this.rng() })).sort((a, b) => a.at - b.at);
    for (const { tpl, at } of order) {
      // the same sentence with another word in it still reads as the same post: leave it alone for some minutes
      if (at > 0 && t - at < 260 || (this.uses?.get(tpl) || 0) > 3) continue;
      for (let k = 0; k < 8; k++) {
        const text = this._expand(tpl, slots);
        if (!this.used.has(text)) { this.used.add(text); this.lastUse.set(tpl, t); (this.uses ||= new Map()).set(tpl, (this.uses.get(tpl) || 0) + 1); return text; }
      }
    }
    return null;                                                           // every variant has been said: say nothing rather than repeat
  }

  _slots(ev) {
    const place = ev.place || 'downtown', st = place.split(/ & | near /)[0];
    const n = (ev.killed || 0) + (ev.hurt || 0);
    const tags = GOOD.has(categoryOf(ev)) ? TAGS.good : this.mood === 'feared' ? TAGS.fear : TAGS.bad;
    return { place, st, n: n2w(Math.max(1, ev.killed || n)), np: Math.max(1, ev.killed || n) === 1 ? 'a person' : ppl(ev.killed || n), savedp: ppl(Math.max(1, ev.saved || 1)), w: ev.witnesses, tag: tags[Math.floor(this.rng() * tags.length)],
      quote: ev.detail?.text || '', what: ev.detail?.what || 'An emergency', where: ev.detail?.where || 'in the bay', old: 'last time', anyplace: place, foe: ev.detail?.foe || this.app.rival?.name || 'HALCYON', cam: ev.detail?.cam || 'A camera', camn: (ev.detail?.cam || 'a camera').toLowerCase() };
  }

  _voiceList(cat, voice) {
    const v = T[cat]?.[voice]; if (!v) return null;
    return Array.isArray(v) ? v : v[this.mood] || v.split || v.loved || v.feared;
  }

  // Creates a post now. opts: { ev, cat, voice, author, text, image, tone, mission, weight }
  post(o) {
    const ev = o.ev || null, w = o.weight ?? 1, a = o.author, r = this.rng;
    const heat = (ev ? Math.min(3, 0.5 + (ev.witnesses || 0) / 14 + (ev.filmed || 0) * 0.5) : 0.6) * w;
    const base = (a.reach || 500) * (0.25 + r() * 0.5) * heat * (o.image ? 2.2 : 1);
    const p = {
      id: this.nextId++, t: this.time, author: a, text: o.text, ev, cat: o.cat || '', voice: a.voice, tone: o.tone || 'neutral',
      place: ev?.place || o.place || '', pos: ev?.pos || o.pos || null, image: o.image || null, wantsImage: !!o.wantsImage, mission: o.mission || null,
      nods: 0, echoes: 0, answers: 0, goal: { nods: base, echoes: base * (0.12 + r() * 0.2), answers: base * (0.04 + r() * 0.08) }, tau: 25 + r() * 50,
      replies: [], fresh: 1, weight: w,
    };
    for (const m of o.text.match(/#\w+/g) || []) this.trend.set(m, (this.trend.get(m) || 0) + 1 + heat);
    const ave = ev && ev.place && w >= 1.4 ? /([A-Z][a-z]+) Ave/.exec(ev.place) : null;
    if (ave) { const tag = '#' + ave[1] + 'Ave'; this.trend.set(tag, (this.trend.get(tag) || 0) + heat * 0.8); p.placeTag = tag; }
    this._replies(p);
    this.posts.unshift(p);
    if (this.posts.length > 400) this.posts.length = 400;
    this.unread++;
    for (const fn of this.listeners) fn(p);
    return p;
  }

  _replies(p) {
    const r = this.rng, mood = this.mood, tone = p.tone === 'bad' ? 'bad' : 'good';
    const n = p.voice === 'V' ? 3 : Math.floor(r() * 3.2);
    for (let i = 0; i < n; i++) {
      let list, author;
      if (mood === 'feared' && tone === 'bad' && r() < 0.6) { list = REPLIES.fear; author = this._witness(); }
      else {
        const k = r(), side = k < (mood === 'loved' ? 0.62 : mood === 'split' ? 0.4 : 0.3) ? 'pro' : k < 0.9 ? 'anti' : 'odd';
        list = REPLIES[tone][side]; author = side === 'pro' ? this._author('F') : side === 'anti' ? this._author('H') : this._author('C');
      }
      const text = this._expand(list[Math.floor(r() * list.length)], { old: 'last week' });
      if (!p.replies.some(q => q.text === text)) p.replies.push({ author, text, nods: Math.floor(r() * r() * 900) });
    }
  }

  // A brand or an office speaks under its own name: the line decides which account posts it.
  _orgFor(voice, text) {
    if (voice === 'B') return this.people.B.find(b => text.includes(b.name)) || null;
    if (voice === 'O') return /^(HBPD|EMERGENCY)/.test(text) ? this.people.O[0] : this.people.O[1];
    return null;
  }

  _later(delay, make, pri = 1) { this.queue.push({ at: this.time + delay, make, pri }); }

  // One scheduled post in a voice about an event.
  // something terrible happened and nobody saw who: people guess
  _unknown(ev) {
    const r = this.rng, place = ev.place || 'downtown', n = ev.killed || 0, what = ev.type === 'building_down' ? 'that building' : { car: 'that car', explosion: 'the explosion' }[ev.method] || 'what happened';
    const lines = [`Does anybody know what happened on ${place}? ${n ? n + ' dead' : 'People are hurt'} and nobody saw anything.`, `They are saying "cause unknown" about ${what} on ${place}. Things do not just do that.`, `No footage of ${place} at all? In this city? Somebody is sitting on a video.`, `My cousin lives near ${place}. Says there was a noise and then ${what}. No one in the sky. No one anywhere.`, `Gas main. Bad concrete. Or you-know-who. Pick one, nobody can prove any of it. #${place.replace(/[^A-Za-z0-9]/g, '')}`];
    if (ev.blind) { lines[2] = `There IS footage of ${place}. ${ev.blind}. You see it happen. You do not see who.`; lines[1] = `Watched the ${ev.blind.toLowerCase()} clip from ${place} nine times. ${what[0].toUpperCase() + what.slice(1)}, and nobody in the frame.`; }
    const k = Math.floor(r() * lines.length); for (let i = 0; i < (n > 2 || ev.type === 'building_down' ? 2 : 1); i++) { const text = lines[(k + i * 2) % lines.length]; this._later(10 + i * 25 + r() * 20, () => this.post({ author: this._witness(), text, tone: 'neutral', weight: 1.2 })); }
  }
  _say(ev, cat, voice, delay, opts = {}) {
    this._later(delay, () => {
      if (voice === 'H' && this.time < this.silenced && this.rng() < 0.75) return;         // critics have gone quiet
      const text = this._write(this._voiceList(cat, voice), this._slots(ev)); if (!text) return;
      const author = opts.author || this._orgFor(voice, text) || this._author(voice);
      const tone = GOOD.has(cat) ? (voice === 'H' || voice === 'C' ? 'neutral' : 'good') : cat === 'escalation' || cat === 'flyby' || cat === 'property' ? 'neutral' : 'bad';
      const image = opts.photo ? ev.snapshot || null : null;
      const p = this.post({ ev, cat, author, text, tone, image, wantsImage: !!opts.photo && !image, weight: WEIGHT[cat] || 1 });
      this._drift(author, cat);
      return p;
    }, opts.pri || 1);
  }

  // Accounts change their minds as the evidence piles up: every fan sees the feed, and each bad thing the public
  // learns of costs him some of them. The loyal ones never leave.
  _drift(author, cat) { /* per-post drift is folded into _sway */ }

  _sway(cat, w) {
    if (GOOD.has(cat) || cat === 'escalation' || cat === 'flyby' || cat === 'mission' || /^(rival|lowtide|stillwater)/.test(cat)) return;
    let turns = 0;
    for (const a of this.people.F.slice()) {
      if (a.loyal) continue;
      a.stance -= (0.02 + this.rng() * 0.05) * w;
      if (a.stance < 0.1 && !a.turned && turns < 2 && this.people.F.length > 4) {
        turns++; a.turned = true; a.voice = 'H';                                             // a fan who has had enough posts like a critic from now on
        this.people.F.splice(this.people.F.indexOf(a), 1); this.people.H.push(a);
        this._later(25 + this.rng() * 70, () => { const text = this._write(TURN, {}); if (text) this.post({ author: a, text, tone: 'bad', weight: 2 }); });
      }
    }
  }

  onEvent(ev) {
    if (ev.type === 'post') return;
    const cat = categoryOf(ev); if (!cat || (ev.theirs && ev.type === 'property')) return;
    if (ev.type === 'leak' && ev.detail?.of && !ev.snapshot) { const src = this.app.log.events.find(e => e.id === ev.detail.of); if (src?.snapshot) ev.snapshot = src.snapshot; }
    const seen = ev.witnesses > 0 || ev.public || ev.type === 'leak' || ev.type === 'escalation' || ev.type === 'rival' || ev.type === 'lowtide' || ev.type === 'stillwater' || ev.type === 'plane' || ev.type === 'mission';
    if (!seen) { if (ev.unknown && (ev.killed || ev.type === 'building_down') && ev.method !== 'rubble') this._unknown(ev); return; }          /* nobody saw it: the feed hears that it happened, never who */
    const r = this.rng, w = WEIGHT[cat] || 1, big = w >= 2.4;
    // small things are not always worth a post
    if (w < 1 && r() < 0.55) return;
    if (cat === 'property' && this._lastProp && this.time - this._lastProp < 25) return;
    if (cat === 'property') this._lastProp = this.time;
    if (cat === 'intimidate' && this._lastStare && this.time - this._lastStare < 20) return;
    if (cat === 'intimidate') this._lastStare = this.time;
    this._sway(cat, w);
    // wave 1: the people who were there
    const nW = T[cat].W ? (ev.witnesses >= 20 || w >= 5 ? 3 : ev.witnesses >= 6 ? 2 : 1) : 0;
    for (let i = 0; i < nW; i++) this._say(ev, cat, 'W', 3 + i * 4 + r() * 5, { photo: i === 0 || (i === 1 && ev.filmed > 1), pri: 3 });
    // wave 2: the reactions
    const voices = ['F', 'H', 'M', 'F', 'H'].filter(v => T[cat][v]);
    const nR = big ? 3 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
    for (let i = 0; i < Math.min(nR, voices.length); i++) this._say(ev, cat, voices[i], 12 + r() * 20 + i * 5);
    // wave 3: news, officials, brands, the people with theories
    if (T[cat].N && (big || r() < 0.5)) this._say(ev, cat, 'N', 30 + r() * 30, { pri: 2 });
    if (T[cat].N && w >= 4) this._say(ev, cat, 'N', 70 + r() * 40);
    if (T[cat].O && (big || r() < 0.4)) this._say(ev, cat, 'O', 25 + r() * 25, { pri: 2 });
    if (T[cat].B && (big ? r() < 0.8 : r() < 0.25)) this._say(ev, cat, 'B', 50 + r() * 50);
    if (T[cat].C && r() < (big ? 0.7 : 0.3)) this._say(ev, cat, 'C', 45 + r() * 60);
    // wave 4: the argument goes on
    if (big) { for (const v of ['F', 'H']) if (T[cat][v] && r() < 0.7) this._say(ev, cat, v, 100 + r() * 90); }
    if (this.queue.length > 60) { this.queue.sort((a, b) => b.pri - a.pri || a.at - b.at); this.queue.length = 60; }
  }

  // A snapshot for this event has been developed: give it to the first post that was waiting for one.
  attach(ev, image) {
    const p = this.posts.find(q => q.ev === ev && q.wantsImage && !q.image);
    if (p) { p.image = image; p.wantsImage = false; p.goal.nods *= 2; p._h = 0; this.dirty = true; }
  }

  // Vanguard posts. tone: 'humble' | 'apology' | 'deny' | 'threaten'. Returns { post, love, fear, note }.
  context() {
    const t = this.time, recent = (this.app.log?.events || []).filter(e => t - e.time < 300 && e.witnesses > 0);
    const bad = recent.filter(e => ['civilian_hurt', 'attack_police', 'attack_military', 'building_down', 'intimidate', 'leak'].includes(e.type) || (e.type === 'crime_stopped' && !['arrest', 'scare', 'knockout'].includes(e.method)) || (e.type === 'plane' && e.outcome === 'ignored'));
    const good = recent.filter(e => ['rescue', 'selfie'].includes(e.type) || (e.type === 'crime_stopped' && ['arrest', 'scare', 'knockout'].includes(e.method)) || (e.type === 'plane' && /landed|saved|hard_landing/.test(e.outcome)));
    const lastBad = bad[bad.length - 1], lastGood = good[good.length - 1];
    const ctx = lastBad && (!lastGood || lastBad.time >= lastGood.time) ? 'bad' : lastGood ? 'good' : 'none';
    return { ctx, bad, good, lastBad, lastGood, footage: bad.some(e => e.filmed > 0 || e.snapshot || e.type === 'leak') };
  }

  preview(tone) {
    const c = this.context(), list = VPOSTS[tone][c.ctx];
    this._pv = this._pv || {};
    const key = tone + c.ctx + Math.floor(this.myPosts);
    if (!this._pv[key]) this._pv[key] = list[Math.floor(this.rng() * list.length)];
    return this._pv[key];
  }

  vanguardPost(tone, image = null, textOverride = null) {
    const c = this.context(), text = textOverride || this.preview(tone);
    this.myPosts++;
    const p = this.post({ author: this.me, text, tone: tone === 'threaten' ? 'bad' : 'good', weight: 4, image });
    let love = 0, fear = 0, note = '', react = 'vpost_humble';
    if (tone === 'selfie') { love = 1.2; react = 'vpost_humble'; note = 'They love a selfie.'; }
    else if (tone === 'humble') { love = c.ctx === 'bad' ? -1 : c.ctx === 'good' ? 2.2 : 0.8; note = c.ctx === 'bad' ? 'Tone-deaf after what they saw.' : 'They eat it up.'; }
    else if (tone === 'apology') { this.apologies++; const k = Math.max(0, 1 - (this.apologies - 1) * 0.4); love = c.ctx === 'bad' ? 4.5 * k : -0.5; fear = c.ctx === 'bad' ? -2 * k : 0; react = 'vpost_apology'; note = c.ctx === 'bad' ? (k > 0.3 ? 'Some of them forgive you.' : 'They have heard this apology before.') : 'Nobody knows what you are apologising for.'; }
    else if (tone === 'deny') {
      this.denials++; react = c.footage ? 'vpost_deny_caught' : 'vpost_deny_ok';
      if (c.ctx !== 'bad') { love = -0.5; note = 'Nobody had accused you of anything.'; }
      else if (c.footage) { love = -7; fear = 2; note = 'There is footage. The lie made it worse.'; }
      else { love = 3.5; note = 'No footage. Enough of them believe you.'; }
    } else if (tone === 'threaten') { love = -6; fear = 9; react = 'vpost_threat'; this.silenced = this.time + 150; note = 'The critics go quiet. Everyone else goes cold.'; }
    const fake = { witnesses: 30, filmed: 3, place: c.lastBad?.place || c.lastGood?.place || 'downtown', detail: {}, killed: 0, hurt: 0, saved: 0 };
    const voices = Object.keys(T[react]);
    voices.forEach((v, i) => { if (this.rng() < 0.85) this._later(5 + i * 5 + this.rng() * 14, () => { const text2 = this._write(this._voiceList(react, v), this._slots(fake)); if (text2) this.post({ author: this._orgFor(v, text2) || this._author(v), text: text2, tone: v === 'F' ? 'good' : 'bad', weight: 2, image: react === 'vpost_deny_caught' && v === 'W' ? (c.bad.find(e => e.snapshot)?.snapshot || null) : null }); }, 2); });
    return { post: p, love, fear, note, ctx: c.ctx };
  }

  // A help call appears in the feed. mission: { id, what, place, pos }
  helpCall(mission) {
    const text = this._write(T.mission.W, { what: mission.what, place: mission.place, st: mission.place.split(/ & | near /)[0] }) || (mission.what + ' on ' + mission.place + '. Somebody get Vanguard.');
    return this.post({ author: this._witness(), text, tone: 'call', mission, place: mission.place, pos: mission.pos, weight: 2.5 });
  }

  update(dt) {
    const t = this.time;
    // release what is due (at most two a tick, so a wave reads as a wave and not a wall)
    let out = 0;
    for (let i = 0; i < this.queue.length && out < 2; i++) {
      if (this.queue[i].at <= t) { const q = this.queue.splice(i, 1)[0]; i--; q.make(); out++; this.quiet = Math.max(this.quiet, 14 + this.rng() * 16); }
    }
    // chatter when the city is quiet
    this.quiet -= dt;
    if (this.quiet <= 0) {
      this.quiet = 16 + this.rng() * 22;
      const list = AMBIENT[this.mood], order = list.map(e => ({ e, at: this.lastUse.get(e[1]) ?? -1e9 - this.rng() })).sort((a, b) => a.at - b.at);
      for (const { e } of order.slice(0, 6)) {
        if (e[0] === 'H' && t < this.silenced) continue;
        const place = this.app.placeName ? this.app.placeName((this.rng() - 0.5) * 700, (this.rng() - 0.5) * 500) : 'Brandt Ave & 14th St';
        const text = this._write([e[1]], { anyplace: place.split(/ & | near /)[0], tag: (this.mood === 'feared' ? TAGS.fear : TAGS.bad)[Math.floor(this.rng() * 3)] });
        if (text) { this.post({ author: this._orgFor(e[0], text) || this._author(e[0]), text, tone: this.mood === 'loved' ? 'good' : 'neutral', weight: 0.7 }); break; }
      }
    }
    // counts grow towards where they are heading; trends cool
    this._tick = (this._tick || 0) + dt;
    if (this._tick >= 0.5) {
      const d = this._tick; this._tick = 0;
      for (let i = 0; i < Math.min(this.posts.length, 60); i++) {
        const p = this.posts[i], k = 1 - Math.exp(-d / p.tau);
        p.nods += (p.goal.nods - p.nods) * k; p.echoes += (p.goal.echoes - p.echoes) * k; p.answers += (p.goal.answers - p.answers) * k;
        if (p.fresh > 0) p.fresh = Math.max(0, p.fresh - d / 6);
      }
      for (const [k, v] of this.trend) { const n = v * Math.exp(-d / 240); if (n < 0.05) this.trend.delete(k); else this.trend.set(k, n); }
      this.dirty = true;
    }
  }

  trending(n = 8) {
    return [...this.trend.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([tag, heat]) => ({ tag, heat, posts: Math.round(heat * 1400 + 200) }));
  }
}

const TURN = ['I ran a Vanguard fan account for [three|four|six] years. [I am closing it tonight|I cannot do it any more]. [I am sorry to everyone I argued with|You were right].',
  '[Taking the charcoal and bone out of my bio|Deleting the fan edits]. [I saw the videos|I cannot unsee it]. [Goodbye|That is all].',
  'I [defended him|believed in him] [longer than I should have|until today]. [No more|I am done].',
  '[To the critics I blocked|To everyone I called a hater]: [I owe you an apology|I should have listened].'];
