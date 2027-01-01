// Public image: two meters, Love and Fear, moved only by what people actually see. Every deed goes through
// report(): it counts the witnesses (people nearby with a clear line of sight) and the phones that were filming,
// writes the event to the log (the smartphone feed and the news read from there) and moves the meters.
// No witnesses: the public never finds out, though now and then a clip leaks later.
import { EV } from '../core/events.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const NEUTRAL = { love: 60, fear: 0 };          // where a reset puts him: liked, not yet adored

export class Reputation {
  constructor(app) {
    this.app = app;
    this.love = 84;          // 0..100
    this.fear = 3;           // 0..100
    this.crim = 0;           // 0..100: what criminals think he will do to them. Nothing the public feels moves it, and it moves nothing they feel
    this.heat = 0;           // how hard the authorities are pushing back, 0..6 (see sim/escalation)
    this.followers = 48_200_000;
    this.listeners = [];
    this._ray = {};
    this.leaks = [];         // unseen deeds that may surface later: { event, at }
    this.anger = 0;          // how often he has hurt people lately: one accident is forgiven, a habit is not
    this.owed = 0;           // love lost over small things nobody died of: it comes back by itself once he behaves
    this.blood = 0;          // people killed in plain sight: every good deed counts for less until that fades, slowly
    this.calmT = 99;
    this.history = [];       // why the meters moved, newest first: { at, love, fear, why, who, n }
  }

  on(fn) { this.listeners.push(fn); }

  // Every change goes past here, so the phone can always say why. The same thing again within a minute is one line.
  note(why, love, fear, who = '') {
    if (Math.abs(love) < 0.05 && Math.abs(fear) < 0.05) return; const h = this.history[0], t = this.app.time;
    if (h && h.why === why && t - h.t < 60 && t >= h.t) { h.love += love; h.fear += fear; h.n++; h.t = t; h.who = who || h.who; return; }
    this.history.unshift({ at: this.app.daytime?.clock?.() || '', t, love, fear, why, who, n: 1 }); if (this.history.length > 60) this.history.length = 60;
  }
  // a change that is not a deed with witnesses: something he said, posted or failed to turn up to
  // the faster of the two reasons a criminal has to give up: what he has heard, or what the whole city fears
  get dread() { return Math.max(this.crim, this.fear); }
  word(n, why) { const c = this.crim; this.crim = clamp(c + n, 0, 100); if (n >= 3 && Math.round(this.crim) !== Math.round(c) && this.app.time - (this._wordT ?? -99) > 25) { this._wordT = this.app.time; this.app.hud?.toast('Word gets around', `${why}. Criminals fear you: ${Math.round(this.crim)} of 100.`, 'radio'); } }
  nudge(love, fear, why) { const l = this.love, f = this.fear; this.love = clamp(l + love, 0, 100); this.fear = clamp(f + fear, 0, 100); this.note(why, this.love - l, this.fear - f); }

  // Back to a city that has not made up its mind. Rank, training, suits and the record are not touched.
  reset(why = 'reputation reset') {
    const l = this.love, f = this.fear, app = this.app; this.love = NEUTRAL.love; this.fear = NEUTRAL.fear; this.followers = Math.max(this.followers, 48_200_000); this.anger = this.owed = this.blood = 0; this.calmT = 99; this.leaks.length = 0;
    this.history.length = 0; this.note(why, this.love - l, this.fear - f); app.escalation?.standDown(); app.saga?.calm(); app.crowd?.calm(); if (app.rival?.on && app.rival.state !== 'over') app.rival.callOff?.();
  }

  // the deed in a few words, for the notice and the phone
  why(e) {
    const n = (e.killed || 0) + (e.hurt || 0), k = e.killed || 0, some = n > 1 ? n + ' people' : 'a bystander', w = e.method;
    switch (e.type) {
      case EV.CIVILIAN_HURT:
        if (e.target === 'cuffed') return k ? 'killed a man in handcuffs' : 'hit a man in handcuffs';
        if (e.duel) return `${n} people ${k ? 'caught in' : 'hurt by'} the fight with Halcyon`.replace(/^1 people/, 'a bystander');
        if (w === 'rival') return `${n} people hit by what Halcyon brought down`; if (w === 'conductor') return `${n} people hit by what the Conductor brought down`;
        if (w === 'rubble') return `${k > 1 ? k + ' people' : 'a bystander'} crushed under the building he brought down`;
        if (w === 'punch') return k ? 'punched a bystander to death' : 'hit a bystander';
        if (w === 'ram') return k ? `killed ${some} by flying into them` : `ran into ${some}`;
        if (w === 'shockwave') return k ? `landing shockwave killed ${k}${e.hurt ? ', knocked over ' + e.hurt : ''}` : `landing shockwave knocked over ${some}`;
        if (w === 'throw') return `threw ${some}`; if (w === 'laser') return `burned ${some}`; if (w === 'grab') return k ? 'crushed a bystander' : 'manhandled a bystander';
        return k ? `${k > 1 ? k + ' people' : 'a bystander'} killed${w ? ' (' + w + ')' : ''}` : `${n > 1 ? some : 'a bystander'} hurt${w ? ' (' + w + ')' : ''}`;
      case EV.ATTACK_POLICE: return k ? 'killed a police officer' : 'attacked the police'; case EV.ATTACK_MILITARY: return 'attacked the army';
      case EV.RESCUE: return e.detail?.big ? `${e.detail.grade === 'clean' ? 'clean save' : 'saved, but messy'}: ${{ bomb: 'the bomb', heli: 'the helicopter', tower: 'the tower fire', train: 'the runaway train', bridge: 'the bridge', lean: 'the leaning tower', bus: 'the bus in its fist' }[e.detail.kind] || 'a big one'}` : `rescued ${e.saved > 1 ? e.saved + ' people' : 'somebody'}`;
      case EV.CRIME_STOPPED: if (w === 'sun') return 'threw a criminal into the sun'; return e.detail?.by ? 'Halcyon made an arrest beside him' : e.lethal ? 'killed a criminal' : w === 'arrest' ? 'arrested a criminal' : w === 'released' ? 'let an arrested man go' : w === 'knockout' ? 'knocked out a criminal' : e.detail?.stared ? 'a criminal gave up to a look' : 'scared off a criminal';
      case EV.CRIME_IGNORED: return 'ignored a crime'; case EV.PROPERTY: return e.method === 'knock' ? 'knocked Halcyon through a wall (shared blame)' : 'damaged property'; case EV.BUILDING_DOWN: return w === 'conductor' ? 'could not hold the tower' : w === 'rival' ? 'Halcyon brought down a building' : 'brought down a building';
      case EV.INTIMIDATE: return e.detail?.who ? 'stared down ' + e.detail.who : 'frightened people'; case EV.FLYBY: return 'low fly-by'; case EV.SELFIE: return 'selfie with fans'; case EV.PLANE: return { landed_road: 'landed the airliner safely', landed_water: 'landed the airliner safely on the water', hard_landing: 'brought the airliner down hard, ' + (e.hurt || 0) + ' hurt', crashed: 'lost the airliner, ' + (e.killed || 0) + ' dead', ignored: 'let the airliner fall' }[e.outcome] || 'the airliner'; case EV.RIVAL: { const n = (e.detail?.foe || 'HALCYON').replace(/(.)(.*)/, (_, a, b) => a + b.toLowerCase()); return { warns: n + ' came to warn him', arrives: n + ' attacked', returns: n + ' came back', beaten: 'beat ' + n, killed: 'finished ' + n, spared: 'spared ' + n, humiliated: 'humiliated ' + n + ' on camera', wins: 'lost to ' + n, ally: n + ' joined him', peace: 'made peace with ' + n, breaks: n + ' turned against him' }[e.outcome] || n; } case EV.SPEECH: return 'spoke to the crowd';
    } return String(e.type).replace(/_/g, ' ');
  }

  /* Who saw him do it. This is decided once, at the moment he does it, and whatever he set moving carries the answer with it:
     the rubble, the car he threw, the lamp post it knocked over, the people under any of them. Somebody who turns up afterwards and
     finds the wreck saw nothing. One deed is also judged once: what follows from it adds to the same count and is not a second offence. */
  cause(x, y, z, r = 90) {
    const t = this.app.time, L = this._lastCause; if (L && Math.abs(t - L.t0) < 0.05 && Math.hypot(x - L.x, z - L.z) < 40) return L;
    const p = this.app.player.pos, a = this.witnessesOf(x, y, z, r), b = Math.hypot(p.x - x, p.y - y, p.z - z) > 3 ? this.witnessesOf(p.x, p.y, p.z, r) : { ids: [], filmed: 0 }, ids = [...new Set([...a.ids, ...b.ids])];
    return this._lastCause = { t0: t, t, x, z, hx: p.x, hy: p.y, hz: p.z, w: { count: ids.length, filmed: Math.max(a.filmed, b.filmed), ids }, dl: 0, df: 0, k: 0, h: 0 };
  }
  // he has just laid hands (or eyes) on this thing: it remembers who was watching. Doing it again while people gather adds them.
  tag(o, x, y, z) {
    if (this._cur) { o.cause = this._cur; return; }
    if (this.pushed) { o.by = 'rival'; o.cause = null; return; }          /* he was thrown into it: that is on the one who threw him */
    const t = this.app.time, c = o.cause; if (c && t - (o.causeT ?? -9) < 0.5) return; o.causeT = t;
    const n = this.cause(x, y, z); if (c && c !== n && c.own === o && t - c.t < 12) { const ids = new Set(c.w.ids); for (const i of n.w.ids) ids.add(i); c.w.ids = [...ids]; c.w.count = ids.size; c.w.filmed = Math.max(c.w.filmed, n.w.filmed); c.t = t; return; }
    if (!n.own) n.own = o; o.cause = n;
  }
  // everything reported or set moving inside fn follows from this cause
  within(cause, fn) { const k = this._cur; this._cur = cause || k; try { return fn(); } finally { this._cur = k; } }

  // he is being knocked about by the one sent to stop him: what his body hits on the way is not his doing
  get pushed() { const a = this.app; return !!a.rival?.fighting && a.player.stagger > 0; }
  /* Something the other flier broke, or somebody they hurt. It costs him nothing: no Love, no Fear, no threat level, no deaths on his
     record. It is written down against them, by name, and their own standing with the public pays for it (rival.blamed). */
  _theirs(e) {
    const R = this.app.rival, w = e.witnesses !== undefined ? e.witnesses : e.cause ? e.cause.w : this.witnessesOf(e.x, e.y, e.z, e.radius || 90), name = (R?.name || 'HALCYON').replace(/(.)(.*)/, (_, a, b) => a + b.toLowerCase());
    const ev = this.app.log.add({ type: e.type, pos: { x: e.x, y: e.y, z: e.z }, place: this.app.placeName?.(e.x, e.z) || '', saved: 0, hurt: e.hurt || 0, killed: e.killed || 0, witnesses: w.count, filmed: w.filmed, witnessIds: w.ids.slice(0, 24), method: 'rival', target: e.target, detail: { ...(e.detail || {}), foe: R?.name || 'HALCYON' } });
    const n = (e.killed || 0) + (e.hurt || 0); ev.theirs = true; ev.why = e.type === EV.BUILDING_DOWN ? `${name} brought down a building` : e.type === EV.PROPERTY ? `${name} wrecked ${e.detail?.what === 'building' ? 'a wall' : 'the street'}` : `${name} ${e.killed ? 'killed' : 'hurt'} ${n > 1 ? n + ' people' : 'a bystander'}`;
    R?.blamed?.(ev, w); for (const fn of this.listeners) fn(ev, { love: 0, fear: 0 }); return ev;
  }

  // People who could see the point (x, y, z). exclude: a person (agent) who does not count (the victim).
  witnessesOf(x, y, z, radius = 70, exclude = null) {
    const { crowd, solids } = this.app;
    const ids = []; let filmed = 0;
    if (!crowd) return { count: 0, filmed: 0, ids };
    const r2 = radius * radius;
    for (const ag of crowd.list) {
      if (ag === exclude || ag.state === 5 || ag.state === 10 || ag.kind === 'thug' || ag.kind === 'cuffed' || ag.riding) continue;          /* a criminal is no witness to what happens to him */
      const dx = x - ag.x, dy = (y + 1) - (ag.y + 1.6), dz = z - ag.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) || 1;
      if (d > 3 && solids.raycast(ag.x, ag.y + 1.6, ag.z, dx / d, dy / d, dz / d, d - 0.5, this._ray)) continue;
      ids.push(ag.id);
      if (ag.filming) filmed++;
    }
    return { count: ids.length, filmed, ids };
  }

  // e: { type, x, y, z, saved, hurt, killed, method, target, detail, radius, victim }
  report(e) {
    // lethal force on an armed criminal is judged differently from hurting a bystander
    if (e.type === EV.CIVILIAN_HURT && e.target === 'police') e.type = EV.ATTACK_POLICE;
    else if (e.type === EV.CIVILIAN_HURT && e.target === 'military') e.type = EV.ATTACK_MILITARY;
    if ([EV.CIVILIAN_HURT, EV.BUILDING_DOWN, EV.PROPERTY, EV.ATTACK_POLICE, EV.ATTACK_MILITARY].includes(e.type) && (e.method === 'rival' || this.pushed && ['ram', 'smash', 'shockwave'].includes(e.method))) return this._theirs(e);
    if (this.app.mine?.own(e)) return this.app.mine.report(e);          /* his own walls, his own furniture: nobody else's business (sim/mine.js) */
    if (e.type === EV.CIVILIAN_HURT && e.target === 'staff') return null;          /* his own people: they get up again, and it is nobody's business (sim/loyal.js) */
    if (e.type === EV.CIVILIAN_HURT && e.target === 'thug' && !e.killed) return null;          /* knocked down, not killed: the crime itself says how it ended */
    if (e.type === EV.CIVILIAN_HURT && e.target === 'thug') { e.type = EV.CRIME_STOPPED; e.lethal = true; e.method = e.method || 'lethal'; }
    if (e.type === EV.CRIME_STOPPED && !e.detail?.by) this.word({ scare: 6, arrest: 2, knockout: 3, lethal: 7, sun: 12, released: -3 }[e.method] ?? 2, { scare: 'One of them gave up to a look', arrest: 'Another one in cuffs', knockout: 'One punch', lethal: 'One of them is dead', sun: 'One of them went into the sun' }[e.method] || 'They talk');
    { const R = this.app.rival; if (R?.fighting) this.duelT = this.app.time; e.duel = this.app.time - (this.duelT ?? -99) < 6 && (e.type === EV.PROPERTY || e.type === EV.INTIMIDATE || (e.type === EV.CIVILIAN_HURT && !['punch', 'laser', 'throw', 'grab', 'shockwave'].includes(e.method))); }          /* two of them were fighting: he gets a part of the blame, not all of it */
    const c = e.cause || this._cur || null, w0 = e.witnesses !== undefined ? e.witnesses : c ? c.w : this.witnessesOf(e.x, e.y, e.z, e.radius || 70, e.victim); const w = !w0.count && [EV.CIVILIAN_HURT, EV.ATTACK_POLICE, EV.ATTACK_MILITARY].includes(e.type) && this.app.mine?.at(e.x, e.y, e.z) ? { count: 2, filmed: 0, ids: [] } : w0;          /* somebody hurt in his own house: the household knows, always */
    const seen = w.count > 0;
    const ev = this.app.log.add({
      type: e.type, pos: { x: e.x, y: e.y, z: e.z }, place: this.app.placeName?.(e.x, e.z) || '', saved: e.saved || 0, hurt: e.hurt || 0, killed: e.killed || 0,
      witnesses: w.count, filmed: w.filmed, witnessIds: w.ids.slice(0, 24), method: e.method, target: e.target, detail: e.detail, outcome: e.outcome,
    }); if (e.duel) ev.duel = true; if (c && !seen) ev.unknown = true;          /* it happened, and nobody can say who did it */
    const before = { love: this.love, fear: this.fear };
    e.minor = ev.minor = e.type === EV.CIVILIAN_HURT && e.target !== 'cuffed' && !e.killed && (e.hurt || 0) <= 3 && this.anger < 1.5; ev.why = this.why(e);
    if (seen && c) {          /* part of something already judged: the whole of it counts as one deed, and only what it adds is charged */
      const b0 = this.blood, a0 = this.anger, own = e.type === EV.CIVILIAN_HURT; if (own) { c.k += e.killed || 0; c.h += e.hurt || 0; }
      this._apply(own ? { ...e, killed: c.k, hurt: c.h } : e, w); if (own) { this.blood = Math.min(40, b0 + (e.killed || 0)); this.anger = a0 + (e.killed ? 1.5 : 0.4); }
      const dl = this.love - before.love, df = this.fear - before.fear;
      if (dl < 0) { const tot = Math.min(c.dl, dl); this.love = clamp(before.love + tot - c.dl, 0, 100); c.dl = tot; }
      if (df > 0) { const tot = Math.max(c.df, df); this.fear = clamp(before.fear + tot - c.df, 0, 100); c.df = tot; }
    }
    else if (seen) this._apply(e, w);
    /* nobody was there. Only a camera that is really there can have it, and only when it had him in view too (sim/cameras.js) */
    else if ((e.killed || e.hurt) && !c?.leak && this.app.cameras) { const s = this.app.cameras.saw(e, c); if (s.cam) { if (c) c.leak = true; const l = { event: ev, at: this.app.time + 70 + Math.random() * 40, cam: s.cam }; this.leaks.push(l); this.app.cameras.warn(l); } else if (s.blind) ev.blind = s.blind.label; }
    // witnesses react: some start filming, the rest decide what they think of him
    if (seen && this.app.crowd) this.app.crowd.witnessed(e, w);
    const d = { love: this.love - before.love, fear: this.fear - before.fear }; this.note(ev.why, d.love, d.fear, w.count + (w.count === 1 ? ' witness' : ' witnesses'));
    for (const fn of this.listeners) fn(ev, d);
    return ev;
  }

  _apply(e, w) {
    const cam = w.filmed > 0 ? 1.8 : 1;                      // footage travels
    const crowd = Math.min(1.6, 0.6 + w.count / 20);         // a street full of people counts for more than one passer-by
    let dl = 0, df = 0;
    switch (e.type) {
      case EV.RESCUE: dl = e.detail?.big ? (e.detail.grade === 'clean' ? 11 : 4.5) - Math.min(3, e.detail.lost || 0) : (2 + 1.2 * (e.saved || 1)) * cam * crowd * (e.detail?.grade === 'messy' ? 0.45 : 1); df = -1.5 - this.fear * 0.06; break;
      case EV.CRIME_STOPPED:
        if (e.lethal) { dl = -1.6 * cam * crowd; df = 3.2 * cam * crowd; }
        else if (e.detail?.by) { dl = 1 * cam * crowd; df = -0.5; }          /* Halcyon did the work; he only stood near it */
        else if (e.method === 'released') { dl = -2.5 * cam * crowd; df = -0.5; }
        else if (e.method === 'arrest') { dl = 3.2 * cam * crowd; df = -0.8 - this.fear * 0.06; }
        else if (e.method === 'knockout') { dl = 2.4 * cam * crowd; df = 0.2 - this.fear * 0.03; }
        else { dl = 1.3 * cam * crowd; df = 0; }          /* he frightened a criminal: nobody else has a reason to be afraid */
        break;
      case EV.CRIME_IGNORED: dl = 0; break;          /* he cannot be everywhere: a crime he missed is not held against him */
      case EV.CIVILIAN_HURT: {
        // an accident upsets those who saw it. Doing it again and again, or killing, turns the city
        const k = e.killed || 0, h = e.hurt || 0, again = Math.min(2, 0.55 + 0.3 * this.anger);
        if (e.target === 'cuffed') { dl = (k ? -9 : -3.5) * cam * crowd; df = (k ? 8 : 3) * cam * crowd; this.anger += k ? 3 : 1; if (k) this.blood = Math.min(40, this.blood + 1); break; }          /* he could not even lift his hands */
        if (k) { dl = -Math.min(12, 2.5 + 3 * k + h) * cam * crowd; df = Math.min(10, 2 + 2.5 * k + 0.5 * h) * cam * crowd; this.blood = Math.min(40, this.blood + k); }
        else { dl = -Math.min(7, 1.6 + 0.4 * h) * (e.minor ? 1 : cam) * Math.min(crowd, e.minor ? 1 : 2) * again; df = Math.min(5, 0.8 + 0.3 * h) * (e.minor ? 1 : cam) * again; }
        this.anger += k ? 3 : Math.min(2, 0.6 + 0.2 * h);
        if (['car', 'debris', 'explosion'].includes(e.method) && !e.detail?.deliberate) { dl *= 0.45; df *= 0.45; this.anger -= k ? 1.5 : 0.3; }          /* something he hit flew where he did not mean it to: an accident, and the city knows the difference */
      } break;
      case EV.ATTACK_POLICE: dl = -6 * cam * crowd; df = 6 * cam * crowd; break;
      case EV.ATTACK_MILITARY: dl = -3 * cam; df = 7 * cam * crowd; break;
      case EV.PROPERTY: dl = -0.8 * cam * crowd; df = 0.6 * cam * crowd; break;
      case EV.BUILDING_DOWN: if (e.method === 'conductor') { dl = e.killed ? -3 : 0; df = 0; break; } dl = (e.method === 'rival' ? -4 : -14) * cam; df = (e.method === 'rival' ? 3 : 16) * cam; break;
      case EV.INTIMIDATE: { const k = e.target && e.target !== 'civilian' ? 1.5 : 1; dl = -0.8 * k * cam * crowd; df = 1.3 * k * cam * crowd; break; }          /* one person, stared down: a bad look, worse on camera, worse again at an officer */
      case EV.FLYBY: dl = 0.4 * crowd; break;
      case EV.RIVAL: { const o = e.outcome; dl = { spared: 13, killed: -14, humiliated: -9, ally: 9, peace: 7, breaks: -4 }[o] || 0; df = { beaten: 4, killed: 34, humiliated: 26, spared: 8, wins: -18, ally: -8, peace: -6 }[o] || 0; } break;
      case EV.SELFIE: dl = 0.8 * crowd; break;
      case EV.PLANE: { const ok = /saved|landed/.test(e.outcome); dl = ok ? 14 - 2 * Math.min(6, e.killed || 0) : e.outcome === 'hard_landing' ? 6 - 0.03 * (e.hurt || 0) - 2 * Math.min(6, e.killed || 0) : e.outcome === 'crashed' ? -2 * cam - (e.killed || 0) / 35 : 0; /* a plane he never reached is not held against him */ df = ok ? -4 - this.fear * 0.12 : e.outcome === 'hard_landing' ? -1 - this.fear * 0.05 : e.outcome === 'crashed' ? 1 : 0; } break;
    }
    if (df > 0 && e.method !== 'rival') df *= this.app.perks?.fear || 1;          /* a suit made to be feared */
    if (e.duel || (['rival', 'conductor'].includes(e.method) && e.type === EV.CIVILIAN_HURT)) { dl *= 0.25; df *= 0.4; }
    if (e.duel || e.method === 'rival') { dl = Math.max(dl, -Math.max(0, 12 - (this.duelL || 0))); df = Math.min(df, Math.max(0, 14 - (this.duelF || 0))); this.duelL = (this.duelL || 0) - Math.min(0, dl); this.duelF = (this.duelF || 0) + Math.max(0, df); }          /* one fight can only cost him so much: what he does at the end of it counts more */
    // a public that adores him forgives a little; one that already fears him believes the worst
    if (dl < 0) { dl *= (0.35 + (100 - this.love) / 100 * 0.9) * (1 - 0.3 * (this.app.staff?.k('publicist') || 0)); this.calmT = 0; if (!e.killed && (e.type === EV.CIVILIAN_HURT || e.type === EV.PROPERTY || e.type === EV.INTIMIDATE)) this.owed = Math.min(15, this.owed + Math.min(-dl, this.love)); }
    else dl = Math.min(dl, e.type === EV.PLANE || e.type === EV.RIVAL || e.detail?.big ? 14 : 5) / (1 + 0.05 * this.blood) * (this.app.progress?.k.presence || 1) * (1 + 0.08 * (this.app.staff?.k('barber') || 0)) * (0.35 + (100 - this.love) / 100 * 0.9);      // the more they love him already, the less one more good deed adds
    if (dl > 1.2 && [EV.RESCUE, EV.CRIME_STOPPED, EV.PLANE].includes(e.type)) { this.streak = (this.streak || 0) + 1; if (this.love < 60) dl *= 1.25 + Math.min(1, 0.16 * (this.streak - 1)); } else if (dl < -1.5 && !e.duel && e.method !== 'rival' && e.method !== 'ignored') this.streak = 0;          /* one good deed is luck; five in a row, and the city starts to talk */
    if (e.type === EV.RESCUE || (e.type === EV.CRIME_STOPPED && !e.lethal && e.method !== 'released')) this.blood = Math.max(0, this.blood - 0.3 * Math.max(1, e.saved || 1));
    this.love = clamp(this.love + dl, 0, 100);
    this.fear = clamp(this.fear + df, 0, 100);
    this.followers = Math.max(0, Math.round(this.followers * (1 + dl / 900) + Math.abs(df) * 9000));
  }

  update(dt) {
    // calm returns when nothing happens, and small things are forgiven. What people died of is not
    this.crim = Math.max(0, this.crim - dt / 300); this.calmT += dt; this.anger = Math.max(0, this.anger - dt / 45); this.blood = Math.max(0, this.blood - dt / 180); const ease = this.calmT > 20 && this.owed > 0; { const fl = this.app.saga?.floor || 0; if (this.fear > fl) this.fear = Math.max(fl, this.fear - dt * (ease ? 0.07 : 0.025)); }          /* while nothing can stop him, fear does not fade by itself */
    if (ease) { const k = Math.min(this.owed, dt * 0.05); this.owed -= k; this.love = clamp(this.love + k, 0, 100); this.back = (this.back || 0) + k; if (this.owed <= 0 || this.back > 3) { this.note('people forgave the small things', this.back, 0); this.back = 0; } }
    const t = this.app.time;
    for (let i = this.leaks.length - 1; i >= 0; i--) {
      const l = this.leaks[i];
      if (l.cam && this.app.cameras.lost(l)) { this.leaks.splice(i, 1); this.app.cameras.gone(l); continue; }          /* no camera, no clip */
      if (t < l.at) continue;
      this.leaks.splice(i, 1);
      const src = l.event;
      const ev = this.app.log.add({ type: EV.LEAK, pos: src.pos, place: src.place, hurt: src.hurt, killed: src.killed, witnesses: 1, filmed: 1, method: src.method, target: src.target, detail: { of: src.id, cam: l.cam?.label || 'A camera' } });
      const k = src.killed || 0; this.nudge(k ? -6 - Math.min(18, 6 * k) : -2, k ? 5 + Math.min(12, 3 * k) : 1, (l.cam ? l.cam.label.toLowerCase() + ' had it: ' : 'a clip leaked: ') + (src.why || 'something nobody was meant to see')); if (k) this.blood = Math.min(40, this.blood + k);
      for (const fn of this.listeners) fn(ev, {});
    }
  }

  // how the street feels about him right now: 'adored' | 'liked' | 'wary' | 'afraid' | 'terrified'
  get mood() {
    if (this.fear > 70) return 'terrified';
    if (this.fear > 40) return 'afraid';
    if (this.fear > 18 || this.love < 45) return 'wary';
    return this.love > 70 ? 'adored' : 'liked';
  }
}
