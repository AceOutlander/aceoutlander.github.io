// Hero rewards: what only a Vanguard the city loves gets. People he saved write their thanks and walk up to him later,
// crowds chant his name, super hearing finds trouble nobody has reported, his block covers the people beside him, and
// the police put him on their radio and take the men who gave up. Murals and the statue are in world/tributes.js.
// All of it stops while the city fears him.
import { PSTATE as S } from './crowd.js';
import { EV } from '../core/events.js';
import { placeName } from '../world/names.js';
import { Tributes } from '../world/tributes.js';

const pick = a => a[Math.floor(Math.random() * a.length)], cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

// {p} place. What they write a minute or two later, and what they say when they find him again.
const THANKS = {
  tower: ['I was on the stairs of the fire on {p}, not breathing any more. Then I was on the pavement. I never saw his face. Thank you, Vanguard.', 'He carried my father out of the smoke on {p} like he weighed nothing. I do not have the words. Thank you.'],
  heli: ['I was in the helicopter over {p}. We were upside down. He set us down like a teacup. Thank you, Vanguard.', 'Pilot of the helicopter on {p} here. Twenty years flying. Today somebody caught me. Thank you.'],
  bomb: ['I was standing six steps from that thing on {p}. I am typing this with all ten fingers. Thank you, Vanguard.'],
  lean: ['Our whole office walked out of the tower on {p} while he held it up. With his HANDS. Thank you, Vanguard.'],
  train: ['Carriage three, the runaway train. He stopped it slowly so nobody fell. I noticed that. Thank you.'],
  bridge: ['I drove off the bridge with my kids in the back while he held the road up. Thank you does not cover it. Thank you anyway.'],
  kidnap: ['They had me in the back of a van on {p}. He opened it like a tin. I am home. Thank you, Vanguard.'],
  catch: ['I fell. I was falling. And then I was not. He matched my speed first, he was careful. Thank you, Vanguard.'],
  shield: ['He stood in front of us on {p} and took all of it on his arms. Not a scratch on any of us. Thank you.'],
  any: ['He saved my life on {p} today and was gone before I could say it. So: thank you, Vanguard.', 'To the man who got me out on {p}: I am alive, I am home, I am making soup. Thank you.']
};
const BACK = {
  tower: ['"You carried me out of the fire on {p}. I never got to say it. Thank you."', '"The fire on {p}. That was me on your shoulder. Look, I can breathe again."'],
  heli: ['"I was in that helicopter on {p}. My kids still have a parent because of you."'],
  bomb: ['"I was next to the bomb on {p}. I counted to three and you were there."'],
  lean: ['"You held our building up on {p}. The whole office wants to buy you a drink. All 110 of us."'],
  train: ['"I was on that train. You stopped it gently. Thank you for the gently."'],
  bridge: ['"You held the bridge while I drove off it. I still dream about your hands."'],
  kidnap: ['"The van on {p}. You opened the door. I just wanted to see you once in daylight."'],
  catch: ['"You caught me. You remember? I was the one screaming. Thank you."'],
  shield: ['"You stood in front of us on {p}. I kept the dent your arm made in the air, in my head."'],
  any: ['"You saved me on {p}. You will not remember. I always will."', '"I looked for you for days. {p}. Thank you. That is all. Thank you."']
};
const HEAR = { mugging: 'A scuffle, and "give me the bag"', robbery: 'An alarm and breaking glass', holdup: 'A shaking voice behind a counter', hostage: 'Somebody crying behind a shop door', gang: 'Gunshots, two groups', fire: 'Fire, and coughing', bomb: 'A timer, ticking', heli: 'A rotor cutting out', tower: 'A crowd on a staircase, and smoke alarms', lean: 'A building groaning', train: 'Brakes that are not biting', bridge: 'Steel cables snapping', kidnap: 'Fists on the inside of a van', any: 'Somebody calling for help' };
const RADIO = { mugging: 'Mugging in progress', robbery: 'Armed robbery', holdup: 'Hold-up', hostage: 'Hostages taken', gang: 'Shots fired, two groups', kidnap: 'A kidnapping, a van', any: 'Trouble' };

export class Rewards {
  constructor(app) {
    this.app = app; this.s = { list: [], tip: 0, pol: 0 }; this.jobs = []; this.backT = 90; this.back = null; this.chantT = 40; this.chant = null; this.still = 0; this.ears = []; this.sh = null; this.radioT = 20; this.owed = 0; this.tributes = new Tributes(app, this);
    app.log.on(e => this._event(e));
  }
  data() { return { list: this.s.list.slice(-14).map(r => ({ c: r.c, k: r.k, p: r.p, n: r.n, h: r.h, col: r.col, met: r.met ? 1 : 0 })), tip: this.s.tip, pol: this.s.pol, tr: this.tributes.data() }; }
  load(d) { this.s = { list: [], tip: 0, pol: 0 }; this.back = null; this.chant = null; if (!d || typeof d !== 'object') { this.tributes.load(null); return; } if (Array.isArray(d.list)) for (const r of d.list.slice(-14)) if (r && typeof r.n === 'string') this.s.list.push({ c: Number.isInteger(r.c) ? r.c : undefined, k: String(r.k || 'any'), p: String(r.p || '').slice(0, 60), n: r.n.slice(0, 40), h: String(r.h || 'someone').slice(0, 40), col: typeof r.col === 'string' ? r.col : '#8fb7c9', met: r.met ? 1 : 0, t: -1e3 }); this.s.tip = d.tip ? 1 : 0; this.s.pol = d.pol ? 1 : 0; this.tributes.load(d.tr); }

  get hero() { return !!this.app.bigs?.hero; }
  /** the police work with him: loved, not feared, and nothing running against him */
  get police() { const a = this.app; return this.hero && a.rep.love >= 58 && a.rep.fear < 30 && (a.escalation?.level || 0) === 0; }
  get quiet() { const a = this.app; return !a.crimes.target?.() && !a.bigs.live.length && !a.conductor?.busy && !a.family?.busy && !a.rival?.on && !a.saga?.panel && !a.saga?.scene && !a.powers.held && (a.appearances?.state || 'none') === 'none'; }
  later(t, fn) { this.jobs.push({ t, fn }); }
  save() { this.app.progress?.save?.(); }

  // ---------------------------------------------------------------- somebody he saved
  /** one person is safe because of him: remembered, and they will write */
  saved(ag, c, clean = true) {
    if (!ag || !this.hero) return; const F = this.app.phone?.feed, w = F?._witness?.() || { name: 'Somebody', handle: 'somebody', color: '#8fb7c9' };
    const r = { c: ag.char, k: THANKS[c.kind] ? c.kind : 'any', p: c.place || placeName(ag.x, ag.z), n: w.name, h: w.handle, col: w.color, met: 0, t: this.app.time, clean }; this.s.list.push(r); if (this.s.list.length > 14) this.s.list.shift();
    // not everybody writes, and never a wall of it
    if (!F || this.owed >= 2 || Math.random() < 0.3) return; this.owed++;
    this.later(40 + Math.random() * 90 + this.owed * 25, () => { this.owed = Math.max(0, this.owed - 1); if (!this.hero) return; F.post({ author: { voice: 'W', name: r.n, handle: r.h, color: r.col, stance: 1, reach: 300 + Math.random() * 900 }, text: pick(THANKS[r.k]).replace('{p}', r.p), tone: 'good', cat: 'rescue', weight: 2.2 }); r.wrote = 1; });
  }
  _event(e) { if (e.type === EV.RESCUE && (e.saved || 0) >= 3 && e.method !== 'shield') this.cheerDue = this.app.time + 40; }

  // one of them finds him in the street
  _returns(dt) {
    const app = this.app, p = app.player, b = this.back;
    if (b) {
      const o = b.o, alive = o.state === S.SCRIPT && !o.dead && app.crowd.byPerson.get(o.id) === o, d = Math.hypot(o.x - p.pos.x, o.z - p.pos.z); b.t += dt;
      if (!alive) { this.back = null; return; }
      if (b.st === 'come') { if (d > 60 || b.t > 45 || !this.hero || p.pos.y - o.y > 6) return this._letGo(b); if (app.custody._walk(o, p.pos.x, p.pos.z, d > 9 ? 1 : 0, dt, 2.3)) { b.st = 'talk'; b.t = 0; o.yaw = Math.atan2(p.pos.x - o.x, p.pos.z - o.z); app.people.play(o.id, 'wave', 0.25); app.hud?.toast(b.r.n, pick(BACK[b.r.k]).replace('{p}', b.r.p), 'good'); app.audio?.ui?.('notify'); b.r.met = 1; app.rep.nudge(0.6, -0.2, 'somebody he saved came back to thank him'); app.progress?.gain?.(20); this.met = (this.met || 0) + 1; this.save(); } return; }
      o.yaw = Math.atan2(p.pos.x - o.x, p.pos.z - o.z); if (b.st === 'talk' && b.t > 2.6) { b.st = 'clap'; app.people.play(o.id, pick(['clap', 'cheer_a', 'talk_a']), 0.3); } if (b.t > 6.5 || d > 14) this._letGo(b); return;
    }
    const slow = p.mode === 'ground' && p.speed < 5; this.still = slow ? this.still + dt : 0; if ((this.backT -= dt) > 0) return; this.backT = 8;
    if (!this.hero || app.rep.love < 50 || !this.quiet || this.still < 3 || this.chant || app.penthouse?.inside?.(p.pos.x, p.pos.y + 0.6, p.pos.z)) return;
    const r = this.s.list.find(q => !q.met && app.time - q.t > 75); if (!r) return;
    // they come along the pavement: the place of a passer-by some way off, out of his reach
    let seat = null, bd = 0; for (const ag of app.crowd.around(p.pos.x, p.pos.z, 30)) { const d = Math.hypot(ag.x - p.pos.x, ag.z - p.pos.z); if (ag.state !== S.WALK || ag.kind || ag.victim || ag.custody || d < 13 || Math.abs(ag.y - p.pos.y) > 1.5) continue; if (d > bd) { bd = d; seat = ag; } }
    if (!seat) return; const x = seat.x, z = seat.z, yaw = Math.atan2(p.pos.x - x, p.pos.z - z); app.crowd.remove(seat);
    const o = app.crowd._add(0, x, z, yaw, S.SCRIPT, { act: 'walk', char: r.c }); if (!o) return; o.guest = true; this.back = { o, r, st: 'come', t: 0 }; this.backT = 150 + Math.random() * 120;
  }
  _letGo(b) { const o = b.o; this.back = null; o.guest = false; o.way = null; o.state = S.WALK; o.speed = 1.3; o.fx = o.x; o.fz = o.z; this.app.people.play(o.id, 'walk', 0.4); o.despawnAt = this.app.time + 60; }

  // ---------------------------------------------------------------- the street chants
  _chants(dt) {
    const app = this.app, p = app.player, c = this.chant;
    if (c) { c.t += dt; if (c.t >= c.next) { c.next += 1.6; c.n++; app.crowd.cheer(c.x, c.z, 24); } if (c.n >= 5 || Math.hypot(p.pos.x - c.x, p.pos.z - c.z) > 40) this.chant = null; return; }
    if ((this.chantT -= dt) > 0) return; this.chantT = 3;
    const due = this.cheerDue && app.time < this.cheerDue, low = p.mode === 'ground' || p.pos.y - app.solids.groundAt(p.pos.x, p.pos.z) < 7;
    if (!this.hero || app.rep.love < (due ? 55 : 72) || app.rep.fear > 25 || !this.quiet || !low || p.speed > 4 || this.back?.st === 'come') return;
    let n = 0; for (const ag of app.crowd.around(p.pos.x, p.pos.z, 22)) if ((ag.state === S.WALK || ag.state === S.STAND || ag.state === S.WATCH) && !ag.kind && !ag.hurt) n++;
    if (n < (due ? 5 : 8)) return; this.cheerDue = 0; this.chantT = 170 + Math.random() * 120; this.chants = (this.chants || 0) + 1;
    this.chant = { x: p.pos.x, z: p.pos.z, t: 0, next: 0, n: 0 }; app.hud?.toast('The street', pick(['"VAN-GUARD! VAN-GUARD! VAN-GUARD!"', '"VAN-GUARD! VAN-GUARD!" It starts with one voice and takes the whole pavement.', 'Somebody starts it. "VAN-GUARD!" Then everybody. "VAN-GUARD! VAN-GUARD!"']), 'good'); app.rep.nudge(0.4, -0.1, 'a street chanted his name');
  }

  // ---------------------------------------------------------------- super hearing
  /** Tab is held and the family has nothing to say: is there trouble he has not been told about? */
  hears() {
    const app = this.app, p = app.player.pos; this.ears = []; if (!this.hero) return false;
    const L = app.crimes.list.filter(c => c.state === 'active' && !c.seenHero).map(c => ({ c, d: Math.hypot(c.x - p.x, c.z - p.z) })).sort((a, b) => a.d - b.d).slice(0, 4); if (!L.length) return false;
    this.ears = L.map(q => q.c); this.heard = (this.heard || 0) + 1; const q = L[0], c = q.c, dir = DIRS[Math.round(((Math.atan2(c.x - p.x, -(c.z - p.z)) * 180 / Math.PI + 360) % 360) / 45) % 8];
    app.hud?.toast('Super hearing', `${HEAR[c.kind] || HEAR.any}: ${q.d < 1000 ? Math.round(q.d / 10) * 10 + ' m' : (q.d / 1000).toFixed(1) + ' km'} ${dir}, ${c.place || placeName(c.x, c.z)}.` + (L.length > 1 ? ` And ${L.length - 1} more.` : ''), 'good'); return true;
  }
  /** the pins of what he hears, while he listens */
  frame() {
    const app = this.app, on = (app.family?.ear || 0) > 0.3 && this.ears.length > 0, cam = app.gfx.camera, W = innerWidth, H = innerHeight, p = app.player.pos; this.tributes.frame();
    if (!this.pins) { if (!on) return; const root = document.querySelector('.hud-way')?.parentElement; if (!root) return; this.pins = [0, 1, 2, 3].map(() => { const e = document.createElement('div'); e.className = 'hud-way call ear'; e.innerHTML = '<i></i><span></span>'; root.appendChild(e); return e; }); }
    for (let i = 0; i < 4; i++) {
      const el = this.pins[i], c = on ? this.ears[i] : null, show = !!c && c.state === 'active' && !app.missions?.byCrime?.has(c.id);          /* a crime with its own marker needs no second pin */ if (el._on !== show) { el._on = show; el.classList.toggle('on', show); } if (!show) continue;
      const v = (this._v || (this._v = cam.position.clone())).set(c.x, (c.y || 0) + 3, c.z).applyMatrix4(cam.matrixWorldInverse), t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(0.1, Math.abs(v.z)); let sx = W / 2 + v.x / (d * t * cam.aspect) * W / 2, sy = H / 2 - v.y / (d * t) * H / 2; if (v.z > -0.1) { sx = v.x < 0 ? -1 : W + 1; sy = H * 0.5; }
      sx = cl(sx, 40, W - 220); sy = cl(sy, 150, H - 130); const dist = Math.hypot(c.x - p.x, c.z - p.z), text = (HEAR[c.kind] || HEAR.any).split(',')[0] + ' · ' + (dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1) + ' km'); if (el._text !== text) { el._text = text; el.lastElementChild.textContent = text; }
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-10px, -100%)`;
    }
  }

  // ---------------------------------------------------------------- his block covers the people beside him
  /** something is about to throw this person: is he standing over them with his guard up? Then it stops at his arms. */
  shield(ag) {
    const app = this.app, G = app.guard, p = app.player.pos; if (!G?.on || !this.hero || ag.kind && ag.kind !== 'police' || ag.custody || (ag.victim && ag.state === S.SCRIPT)) return false;
    if (Math.hypot(ag.x - p.x, ag.z - p.z) > 3.4 || Math.abs(ag.y - p.y) > 2.5) return false;
    G.soak(9); if (!G.on) return false; const s = this.sh || (this.sh = { n: 0, t: 0, who: new Set(), first: ag }); s.t = 1.5; if (!s.who.has(ag)) { s.who.add(ag); s.n++; }
    app.audio?.ricochet?.(ag.x, ag.y + 1.2, ag.z); if ([S.WALK, S.STAND, S.WATCH, S.FLEE].includes(ag.state)) app.people.play(ag.id, 'scared', 0.15); return true;
  }
  _shield(dt) {
    const app = this.app, s = this.sh, p = app.player.pos;
    if (s && (s.t -= dt) <= 0) { this.sh = null; this.shielded = (this.shielded || 0) + s.n; app.hud?.toast('Shielded', `${s.n} ${s.n > 1 ? 'people' : 'person'} behind your guard. Not a scratch on them.`, 'good'); app.rep.report({ type: EV.RESCUE, x: p.x, y: p.y + 1, z: p.z, saved: s.n, method: 'shield', detail: { kind: 'shield', place: placeName(p.x, p.z), grade: 'clean' } }); this.saved(s.first, { kind: 'shield', place: placeName(p.x, p.z) }, true); app.crowd.cheer(p.x, p.z, 20); }
    // the first time he blocks with people beside him, he is told what it does
    if (!this.s.tip && app.guard?.on && this.hero && (this._tipT = (this._tipT || 0) - dt) <= 0) { this._tipT = 0.5; for (const ag of app.crowd.around(p.x, p.z, 3.4)) if (!ag.kind && Math.hypot(ag.x - p.x, ag.z - p.z) < 3.4) { this.s.tip = 1; app.hud?.toast('Shield', 'While you block, the people right beside you are covered too: blasts, debris and bullets stop at your arms.', 'good'); this.save(); break; } }
  }

  // ---------------------------------------------------------------- the police work with him
  _police(dt) {
    const app = this.app, p = app.player.pos, ok = this.police;
    if (ok && !this.s.pol && this.quiet) { this.s.pol = 1; app.hud?.toast('Det. Amari', '"From tonight you are on our radio, Vanguard. Every call, as it comes in. And when they give up, leave them where they kneel: we will collect. Do not make me regret this."', 'radio'); app.audio?.ui?.('radio'); app.news?.push('POLICE CHIEF: "VANGUARD HAS OUR RADIO, AND OUR THANKS"', 'good'); this.save(); }
    if (!ok || !this.s.pol) return;
    // a call as it comes in, before any passer-by has phoned
    if ((this.radioT -= dt) <= 0) { this.radioT = 4; for (const c of app.crimes.list) { if (c.state !== 'active' || c.big || c.seenHero || c.radio || c.t < 3 || c.t > 30) continue; c.radio = true; if (app.missions?.byCrime?.has(c.id) || app.missions?.byCrime?.has(c)) continue;          /* the city has phoned it in already */ const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < 60 || d > 2500) continue; this.radioT = 45; this.radios = (this.radios || 0) + 1; app.hud?.toast('Police radio', `${RADIO[c.kind] || RADIO.any}, ${c.place || placeName(c.x, c.z)}, ${d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km'} from you. "Vanguard, if you are near."`, 'radio'); app.audio?.ui?.('radio'); break; } }
    // a man who has given up kneels for the police once Vanguard has gone: he need not stand over him, and the arrest is still his if he stays
    for (const c of app.crimes.list) { if (c.state !== 'active' || !c.seenHero) continue; for (const th of c.thugs) { if (th.mode !== 'surrender' || th.ag.dead || th.ag.custody || th.ag.state === S.HELD) { th.upT = 0; continue; } th.upT = (th.upT || 0) + dt; const d = Math.hypot(th.ag.x - p.x, th.ag.z - p.z); if (th.upT < 2.5 || d < 24 || d > 500) continue; if (app.custody.keep(c, th)) { app.crimes.settle(c); this.handed = (this.handed || 0) + 1; app.progress?.gain?.(25); if (!c.handed) { c.handed = true; app.hud?.toast('Police radio', pick(['"Leave him to us, Vanguard. Unit is two minutes out."', '"We have eyes on him. Go, we will collect."', '"On his knees? Good. He is ours now. Thank you, Vanguard."']), 'radio'); } } } }
  }

  step(dt) {
    for (let i = this.jobs.length - 1; i >= 0; i--) if ((this.jobs[i].t -= dt) <= 0) this.jobs.splice(i, 1)[0].fn();
    this._returns(dt); this._chants(dt); this._shield(dt); this._police(dt); this.tributes.step(dt);
    if (this.ears.length && (this.app.family?.ear || 0) < 0.05) this.ears = [];
  }
}
