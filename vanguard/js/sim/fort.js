// Owning the fortress: which tier, on which site, what was paid; going there; the people who work in it and what each room does;
// saved with the game.
import { Fortress, TIERS, HALF } from '../world/fortress.js';
import { DISTRICTS } from '../world/city.js';

export const SITES = { cliffs: ['Under the sea cliffs', 'A rock in the bay, the sea all round.'], mountain: ['On the mountain', 'The highest ground outside the city.'], sky: ['Above the clouds', 'A rock that hangs over the bay.'] };
export { TIERS };
const WHO = { guard: ['soldier_m_01', 'soldier_m_02'], armorer: ['fire_m_01'], trainer: ['civ_m_track'], analyst: ['biz_f_black'], scientist: ['biz_f_red', 'biz_m_check'], prisoner: ['thug_m_beanie', 'thug_m_hood', 'thug_m_hoodie'], patient: ['civ_m_shirt', 'civ_f_tee'], medic: ['medic_f_01'], pilot: ['soldier_m_03'] };
const DOES = { gate: 'Back to the city', record: 'Read the record', armory: 'Change suit', arena: 'Train', map: 'Look at the crime map', lab: 'Run an experiment', prison: 'Look at the cells', medbay: 'Ask about the patients', throne: 'Hold court', hangar: 'Take off' };
const dollars = n => '$' + Math.round(n).toLocaleString('en-US');

export class Fort {
  constructor(app) { this.app = app; this.s = { tier: 0, site: '', spent: 0, jailed: 0, healed: 0 }; this.F = new Fortress(app); this.t = 0; this.built = ''; this.staff = []; this.near = null; this.cd = {}; this.stands = []; }
  data() { return { ...this.s }; }
  load(d) { const s = this.s, n = v => Math.max(0, Math.round(+v || 0)); s.tier = Math.min(TIERS.length - 1, n(d?.tier)); s.site = SITES[d?.site] ? d.site : s.tier ? 'sky' : ''; s.spent = n(d?.spent); s.jailed = n(d?.jailed); s.healed = n(d?.healed); this.built = ''; }
  get owned() { return this.s.tier > 0; }
  get next() { return TIERS[this.s.tier + 1] || null; }
  // where a site is: the courtyard floor
  place(site) {
    const app = this.app, C = app.city, S = app.solids, b = C.bounds, cz = (b.z0 + b.z1) / 2;
    if (site === 'sky') return { x: C.shoreX - 520, y: 950, z: cz, base: 'float' };
    if (site === 'cliffs') return { x: C.shoreX - 900, y: 26, z: cz + 500, base: 'rock' };
    let best = null; for (let x = b.x0 - 5000; x <= b.x1 + 5000; x += 250) for (let z = b.z0 - 5000; z <= b.z1 + 5000; z += 250) { if (x > b.x0 - 400 && x < b.x1 + 400 && z > b.z0 - 400 && z < b.z1 + 400) continue; const y = S.terrain ? S.terrain(x, z) : 0; if (!best || y > best.y) best = { x, y, z }; }
    let top = best.y; for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) top = Math.max(top, S.terrain ? S.terrain(best.x + i * HALF, best.z + k * HALF) : 0); return { x: best.x, y: top + 5, z: best.z, base: 'rock' };
  }
  _build() { const s = this.s, key = s.tier + s.site; if (this.built === key) return; this.built = key; this._leave(); if (!s.tier) { this.F.clear(); return; } const p = this.place(s.site); this.F.build(s.tier, p, p.base); this.app.decor?.addPlace('fort', 'Fortress', (x, y, z) => this.F.has(x, y, z)); }
  get os() { return this.app.phone?.os; }
  /* an engineer of his own gets it built for less */
  cost(T) { return Math.round(T.cost * (1 - 0.1 * (this.app.staff?.k('engineer') || 0))); }
  buy(site) { const os = this.os, T = TIERS[1], c = this.cost(T); if (this.owned || !SITES[site] || !os?.spend(c, 'The Vanguard Fortress: ' + T.name)) return false; this.s.tier = 1; this.s.site = site; this.s.spent = c; this._done(`The Fortress is yours: ${SITES[site][0].toLowerCase()}. Pause, then "Go to the fortress".`); return true; }
  upgrade() { const os = this.os, T = this.next, c = T && this.cost(T); if (!this.owned || !T || !os?.spend(c, 'Fortress: ' + T.name)) return false; this.s.tier++; this.s.spent += c; this._done(`Fortress upgraded: ${T.name}.`); return true; }
  moveCost() { return Math.round(this.s.spent * 0.1); }
  /* what stood in it comes along: pieces keep their place in the building */
  move(site) { const os = this.os; if (!this.owned || !SITES[site] || site === this.s.site || !os?.spend(this.moveCost(), 'Fortress moved: ' + SITES[site][0])) return false; this.s.site = site; const a = this.F.at; this._build(); const b = this.F.at, D = this.app.decor; if (D && a && b) { const L = D.data().items.map(i => i.p === 'fort' ? { ...i, x: i.x - a.x + b.x, y: i.y - a.y + b.y, z: i.z - a.z + b.z } : i); D.load({ items: L }); } this._done(`The Fortress now stands ${SITES[site][0].toLowerCase()}.`); return true; }
  _done(msg) { this._build(); this.os?.say?.(msg); this.app.hud?.toast('Fortress', msg); this.os?.news?.('VANGUARD BUILDS A FORTRESS OVER HARROW BAY. CITY HALL: "WE WERE NOT ASKED"', 'neutral'); this.app.progress?.save?.(); }
  // from the pause menu
  goto() { const app = this.app; if (!this.owned) return; this._build(); const s = this.F.spawn; if (app.powers.held && app.powers.held.kind !== 'person') { app.hud.toast('Fortress', 'Put down what you are holding first.'); return; } app.home.dark(() => { app.player.teleport(s.x, s.y, s.z); app.player.mode = 'ground'; app.player.yaw = app.cam.yaw = s.yaw; app.cam.pitch = 0; }, 350); }

  // ---------------------------------------------------------------- the people in it: there while he is
  _char(who, i) { const L = WHO[who], id = L[i % L.length], P = this.app.people, k = P.byId[id]?.layer ?? P.chars.findIndex(c => c.id === id); return k < 0 ? undefined : k; }
  _put(q, i, char) { const C = this.app.crowd, P = this.app.people, ag = C._add(null, q.x, q.z, q.yaw, C.S.SCRIPT, { act: q.act, char: char ?? this._char(q.who, i) }); if (!ag) return null; ag.y = q.y; ag.kind = q.who === 'prisoner' ? 'cuffed' : 'staff'; ag.fort = q; P.play(ag.id, P.hasClip(ag.id, q.act) ? q.act : 'idle_a', 0, { time: 'random' }); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); this.staff.push(ag); return ag; }
  _arrive() { const n = {}; let cell = 0, bed = 0; for (const q of this.F.posts) { if (q.who === 'prisoner' && cell++ >= this.s.jailed) continue; if (q.who === 'patient' && bed++ >= Math.max(1, this.s.healed)) continue; const i = n[q.who] = (n[q.who] ?? -1) + 1; this._put(q, i); } this.here = true; }
  _leave() { for (const ag of this.staff) if (this.app.crowd.list.includes(ag)) this.app.crowd.remove(ag); this.staff = []; this.here = false; for (const o of this.stands) this.app.gfx.scene.remove(o); this.stands = []; }
  // the suits from his home, on the pedestals of the armory
  _suits() { const L = this.app.home?.stands, Q = this.F.suits, a = this.F.at; if (!L?.length || !Q?.length || this.stands.length) return; for (const [i, q] of Q.entries()) { const s = L[i % L.length]; if (!s) continue; const o = s.o.clone(); o.visible = true; o.position.set(a.x + q[0], a.y + q[1], a.z + q[2]); o.rotation.y = 0; this.app.gfx.scene.add(o); this.stands.push(o); } }

  // ---------------------------------------------------------------- what he can do in its rooms
  get at() { const p = this.app.player.pos; return this.owned && this.F.has(p.x, p.y, p.z); }
  // someone he carries can be handed over in two of the rooms
  _hands() { const h = this.app.powers.held; if (h?.kind !== 'person' || !h.ag) return null; return h.ag; }
  hint() {
    const n = this.near; if (!n || this.app.decor?.on || this.app.player.mode !== 'ground') return null; const ag = this._hands();
    if (ag) return n.id === 'prison' ? [['grab', 'Put them in a cell']] : n.id === 'medbay' ? [['grab', 'Hand them to the medics']] : null;
    return [['grab', DOES[n.id]], ['slam', 'Decorate']];
  }
  // before his powers: E in front of a station belongs to the station
  keys(input) {
    const app = this.app, p = app.player.pos; this.near = null; if (!this.at || app.decor?.on || app.home.asleep || app.saga?.panel || app.player.mode !== 'ground' || p.y > this.F.at.y + 3.5) return; const ag = this._hands(); if (app.powers.held && !ag) return;
    let best = 1; for (const s of this.F.stations) { if (ag && s.id !== 'prison' && s.id !== 'medbay') continue; const d = Math.hypot(s.x - p.x, s.z - p.z) / s.r; if (d < best) { best = d; this.near = s; } }
    if (this.near && input.pressed('grab')) { input.state.grab.pressed = false; if (ag) this._hand(this.near.id, ag); else this.use(this.near.id); }
  }
  _ready(id, s) { const t = this.app.time, k = this.cd[id]; if (k && t < k) { this.app.hud.toast('Fortress', `Not yet. Try again in ${Math.ceil((k - t) / 60)} minute${k - t > 60 ? 's' : ''}.`); return false; } this.cd[id] = t + s; return true; }
  _hand(id, ag) {
    const app = this.app, C = app.crowd, P = app.people, bad = ag.kind === 'thug' || ag.kind === 'cuffed', who = id === 'prison' ? 'prisoner' : 'patient', used = this.staff.map(a => a.fort), q = this.F.posts.find(o => o.who === who && !used.includes(o));
    app.powers.held = null; for (const c of app.crimes.active) for (const th of c.thugs) if (th.ag === ag) { th.mode = 'arrested'; app.crimes.settle(c); } if (ag.custody) { const L = app.custody.men, i = L.indexOf(ag.custody); if (i >= 0) L.splice(i, 1); ag.custody = null; }
    if (q) { ag.state = C.S.SCRIPT; ag.x = q.x; ag.y = q.y; ag.z = q.z; ag.yaw = q.yaw; ag.fort = q; ag.victim = false; P.play(ag.id, q.act, 0.2); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); this.staff.push(ag); } else C.remove(ag);
    if (id === 'prison') { this.s.jailed++; if (bad) { app.rep.nudge(1.4, 0.6, 'locked a criminal in his own prison'); app.progress.gain?.(25); app.hud.toast('Prison', 'The door slides shut. The city sleeps a little better.'); } else { app.rep.nudge(-5, 4, 'locked up somebody who had done nothing'); this.os?.news?.('A CITIZEN IS HELD IN THE FORTRESS. NO CHARGE HAS BEEN NAMED', 'bad'); app.hud.toast('Prison', 'They had done nothing. Someone will ask where they are.'); } }
    else { this.s.healed++; const hurt = ag.hurt || ag.victim; ag.hurt = false; app.rep.nudge(hurt ? 2.2 : 0.4, 0, 'brought somebody to his own medical bay'); app.hud.toast('Medical bay', hurt ? 'The medics take over. They will be fine.' : 'The medics look them over. Nothing is wrong, but they liked the flight.'); }
    app.audio?.ui('tap'); app.progress.save();
  }
  use(id) {
    const app = this.app, S = app.saga, ask = (who, text, a, pick) => S.ask({ who, text, css: '#9bd2ff', t: 25, def: a.length - 1, a, pick });
    if (id === 'armory') app.menu.page('suits'); else if (id === 'arena') app.menu.page('training'); else if (id === 'record') app.menu.page('record');
    else if (id === 'gate') this._go('city');
    else if (id === 'map') { const L = app.crimes.active.slice(0, 3); if (!L.length) { app.hud.toast('Crime map', 'The map is quiet. Nothing is burning, for once.'); return; } ask('Crime map', `${L.length === 1 ? 'One red light' : L.length + ' red lights'} on the map. Which one?`, [...L.map(c => [this.os?.place(c) || c.place || 'The city', (c.what || { mugging: 'A mugging' }[c.kind] || 'Trouble') + '. Go there now']), ['None', 'Let the police have it']], i => { const c = L[i]; if (c) this._go('at', c.x, c.z); }); }
    else if (id === 'lab') { const cost = 250000; ask('Laboratory', `We learn something about you every time, and so do you. One run costs ${dollars(cost)}.`, [['Run it', '60 experience'], ['Not now', 'Leave them to their glassware']], i => { if (i !== 0) return; if (!this._ready('lab', 300)) return; if (!this.os?.spend(cost, 'Fortress laboratory')) { this.cd.lab = 0; app.hud.toast('Laboratory', 'There is not enough money for that.'); return; } app.progress.gain?.(60); app.hud.toast('Laboratory', 'The numbers came out strange. That is good news.'); }); }
    else if (id === 'prison') app.hud.toast('Prison', this.s.jailed ? `${this.s.jailed} brought in so far. Carry somebody here to lock them up.` : 'The cells are empty. Carry a criminal here to fill one.');
    else if (id === 'medbay') app.hud.toast('Medical bay', this.s.healed ? `${this.s.healed} treated so far. Carry somebody hurt here and the medics take over.` : 'The beds are made. Carry somebody hurt here and the medics take over.');
    else if (id === 'hangar') { const D = this._towns(); ask('Hangar', 'She is fuelled. Where to?', [...D.map(d => [d.name, 'Drop out over it']), ['Stay', 'Not today']], i => { const d = D[i]; if (d) this._go('at', d.x, d.z, 420); }); }
    else if (id === 'throne') ask('The great hall', 'People have come a long way to stand in front of you.', [['Hear them out', 'Kindness travels'], ['Let them kneel', 'So does fear'], ['Send them home', 'Another day']], i => { if (i > 1) return; if (!this._ready('throne', 420)) return; if (i === 0) { app.rep.nudge(3, -0.5, 'heard people out in his great hall'); app.hud.toast('The great hall', 'You listen until the last of them has spoken.'); } else { app.rep.nudge(-2, 4, 'made people kneel in his great hall'); app.hud.toast('The great hall', 'Nobody says a word. They will talk about it for years.'); } });
  }
  // three far apart parts of the city to be dropped over
  _towns() { if (this.towns) return this.towns; const C = this.app.city, b = C.bounds, S = {}; for (let i = 1; i < 24; i++) for (let k = 1; k < 24; k++) { const x = b.x0 + (b.x1 - b.x0) * i / 24, z = b.z0 + (b.z1 - b.z0) * k / 24, d = C.districtOf(x, z); if (!d || !DISTRICTS[d]) continue; const s = S[d] || (S[d] = { name: DISTRICTS[d].name, x: 0, z: 0, n: 0 }); s.x += x; s.z += z; s.n++; } const L = Object.values(S).map(s => ({ name: s.name, x: s.x / s.n, z: s.z / s.n, n: s.n })).sort((p, q) => q.n - p.n), out = [L[0]]; while (out.length < Math.min(3, L.length)) out.push(L.filter(l => !out.includes(l)).sort((p, q) => Math.min(...out.map(o => Math.hypot(q.x - o.x, q.z - o.z))) - Math.min(...out.map(o => Math.hypot(p.x - o.x, p.z - o.z))))[0]); return this.towns = out; }
  _go(kind, x, z, h = 160) { const app = this.app; if (kind === 'city') { x = app.home.pos.x; z = app.home.pos.z + 30; h = 140; } app.home.dark(() => { app.player.teleport(x, Math.max(h, app.solids.groundAt(x, z) + h), z); app.player.mode = 'air'; app.player.vel.set(0, 0, 0); app.cam.pitch = -0.35; }, 350); }

  step(dt) {
    if ((this.t -= dt) > 0) return; this.t = 1; const app = this.app; if (!app.city || !app.playing) return; this._build(); if (!this.owned) return;
    const r = app.rep, a = this.F.at, p = app.player.pos, d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z); this.F.paint(r.fear > r.love + 10 || r.fear > 60 ? 'tyrant' : 'hero');
    if (d < 190 && !this.here) this._arrive(); else if (d > 260 && this.here) this._leave(); if (this.here) this._suits();
  }
}
export { HALF };
