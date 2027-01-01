// Owning the fortress: which tier, on which site, what was paid; going there; the people who work in it and what each room does;
// saved with the game.
import { item } from '../gfx/furniture.js';
import { Throne } from './throne.js';
import { Fortress, TIERS, HALF } from '../world/fortress.js';
import { HoloMap } from '../world/holomap.js';
import { DISTRICTS } from '../world/city.js';
import * as THREE from 'three/webgpu';
import { KNOLL } from '../world/northland.js';

export const SITES = { between: ['Between the cities', 'Recommended. A green hill halfway to Port Calder, with a road up to the gate.'], cliffs: ['Under the sea cliffs', 'South of the city, with a wall of rock behind it.'], mountain: ['On the mountain', 'The highest ground outside the city.'], sky: ['Above the clouds', 'A rock that hangs over the bay.'] };
export { TIERS };
const WHO = { guard: ['soldier_m_01', 'soldier_m_02'], armorer: ['fire_m_01'], trainer: ['civ_m_track'], analyst: ['biz_f_black'], scientist: ['biz_f_red', 'biz_m_check'], prisoner: ['thug_m_beanie', 'thug_m_hood', 'thug_m_hoodie'], patient: ['civ_m_shirt', 'civ_f_tee'], medic: ['medic_f_01'], pilot: ['soldier_m_03'] };
const GALLERY = { x: -34.2, y: 4.32, z: -36.82 };          // the head of the library stair
const DOES = { gate: 'Back to the city', record: 'Read the record', armory: 'Change suit', arena: 'Train', map: 'Look at the crime map', lab: 'Run an experiment', prison: 'Talk to the prisoners', medbay: 'See the patients', throne: 'Sit on the throne', hangar: 'Take off', bed: 'Sleep', library: 'Sit down and read', trophies: 'Look at the trophies', stairup: 'Climb to the gallery', stairdown: 'Go down the stair', lift0: 'Take the lift', lift1: 'Take the lift', lift2: 'Take the lift', lift3: 'Take the lift' };
const pickOne = L => L[Math.floor(Math.random() * L.length)];
const dollars = n => '$' + Math.round(n).toLocaleString('en-US');

const CREW = { guard: ['st_guard_a', 'st_guard_c', 'st_guard_b', 'st_guard_d', 'st_guard_e'], armorer: ['st_armorer'], trainer: ['st_trainer'], analyst: ['st_analyst'], scientist: ['st_sci_a', 'st_sci_b'], medic: ['st_medic'], pilot: ['st_pilot'] };
export class Fort {
  constructor(app) { this.app = app; this.s = { tier: 0, site: '', spent: 0, jailed: 0, healed: 0 }; this.F = new Fortress(app); this.t = 0; this.built = ''; this.staff = []; this.near = null; this.cd = {}; this.stands = []; this.throne = new Throne(this); }
  data() { return { ...this.s, v: 2 }; }
  load(d) { this.old = d?.tier && d.site === 'cliffs' && d.v !== 2; const s = this.s, n = v => Math.max(0, Math.round(+v || 0)); s.tier = Math.min(TIERS.length - 1, n(d?.tier)); s.site = SITES[d?.site] ? d.site : s.tier ? 'sky' : ''; s.spent = n(d?.spent); s.jailed = n(d?.jailed); s.healed = n(d?.healed); s.moved = d?.moved ? 1 : 0; this.built = ''; }
  get owned() { return this.s.tier > 0; }
  get next() { return TIERS[this.s.tier + 1] || null; }
  // where a site is: the courtyard floor
  place(site) {
    const app = this.app, C = app.city, S = app.solids, b = C.bounds, cz = (b.z0 + b.z1) / 2;
    if (site === 'between') return { x: KNOLL.x, y: KNOLL.top + 0.3, z: KNOLL.z, base: 'hill' };
    if (site === 'sky') return { x: C.shoreX - 520, y: 950, z: cz, base: 'float' };
    if (site === 'cliffs') return { x: -480, y: 26, z: 4620, base: 'rock' };          /* open water in front, 230 m of cliff behind */
    let best = null; for (let x = b.x0 - 5000; x <= b.x1 + 5000; x += 250) for (let z = b.z0 - 5000; z <= b.z1 + 5000; z += 250) { if (x > b.x0 - 400 && x < b.x1 + 400 && z > b.z0 - 400 && z < b.z1 + 400) continue; const y = S.terrain ? S.terrain(x, z) : 0; if (!best || y > best.y) best = { x, y, z }; }
    let top = best.y; for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) top = Math.max(top, S.terrain ? S.terrain(best.x + i * HALF, best.z + k * HALF) : 0); return { x: best.x, y: top + 5, z: best.z, base: 'rock' };
  }
  _build() { const s = this.s, key = s.tier + s.site; if (this.built === key) return; this.built = key; this._leave(); if (!s.tier) { this.F.clear(); return; } const p = this.place(s.site); if (this.old) { this.old = false; const b = this.app.city.bounds, D = this.app.decor, ox = this.app.city.shoreX - 900, oz = (b.z0 + b.z1) / 2 + 500; /* it used to stand on a rock in the bay: what he had put in it moves along */ if (D) D.load({ items: D.data().items.map(i => i.p === 'fort' ? { ...i, x: i.x - ox + p.x, z: i.z - oz + p.z } : i) }); } this.F.build(s.tier, p, p.base); this.app.decor?.addPlace('fort', 'Fortress', (x, y, z) => this.F.has(x, y, z)); this._walls(); }
  /* a room built where a yard was: what he had put exactly there would be stuck in its walls, so it goes into storage */
  _walls() { const D = this.app.decor, a = this.F.at; if (!D || !a || this.s.tier < 3) return; const W = [[11.6, -11.9, 13.0, 14.5], [32.8, -11.9, 34.5, 14.5], [11.6, -11.9, 34.5, -10.2], [11.6, 12.8, 34.5, 14.5], [12.9, -10.3, 15.15, -5.4]], L = D.items.filter(i => i.place === 'fort' && !item(i.id)?.wall && i.y - a.y < 7 && W.some(w => i.x - a.x > w[0] && i.x - a.x < w[2] && i.z - a.z > w[1] && i.z - a.z < w[3])); for (const i of L) D._drop(i); if (L.length) this.app.hud?.toast('Fortress', `${L.length === 1 ? 'One piece' : L.length + ' pieces'} stood where the common room is now. You find ${L.length === 1 ? 'it' : 'them'} in storage.`); }
  get os() { return this.app.phone?.os; }
  /* an engineer of his own gets it built for less */
  cost(T) { return Math.round(T.cost * (1 - 0.1 * (this.app.staff?.k('engineer') || 0))); }
  buy(site) { const os = this.os, T = TIERS[1], c = this.cost(T); if (this.owned || !SITES[site] || !os?.spend(c, 'The Vanguard Fortress: ' + T.name)) return false; this.s.tier = 1; this.s.site = site; this.s.spent = c; if (site === 'between') this.s.moved = 1; this._done(`The Fortress is yours: ${SITES[site][0].toLowerCase()}. Pause, then "Go to the fortress".`); return true; }
  upgrade() { const os = this.os, T = this.next, c = T && this.cost(T); if (!this.owned || !T || !os?.spend(c, 'Fortress: ' + T.name)) return false; this.s.tier++; this.s.spent += c; this._done(`Fortress upgraded: ${T.name}.`); return true; }
  /* the hill came later than the other sites: whoever owned a fortress by then moves there once for nothing */
  moveCost(site) { return site === 'between' && !this.s.moved ? 0 : Math.round(this.s.spent * 0.1); }
  /* what stood in it comes along: pieces keep their place in the building */
  move(site) { const os = this.os; if (!this.owned || !SITES[site] || site === this.s.site) return false; const c = this.moveCost(site); if (c && !os?.spend(c, 'Fortress moved: ' + SITES[site][0])) return false; if (site === 'between') this.s.moved = 1; this.s.site = site; const a = this.F.at; this._build(); const b = this.F.at, D = this.app.decor; if (D && a && b) { const L = D.data().items.map(i => i.p === 'fort' ? { ...i, x: i.x - a.x + b.x, y: i.y - a.y + b.y, z: i.z - a.z + b.z } : i); D.load({ items: L }); } this._done(`The Fortress now stands ${SITES[site][0].toLowerCase()}.`); return true; }
  _done(msg) { this._build(); this.os?.say?.(msg); this.app.hud?.toast('Fortress', msg); this.os?.news?.('VANGUARD BUILDS A FORTRESS OVER HARROW BAY. CITY HALL: "WE WERE NOT ASKED"', 'neutral'); this.app.progress?.save?.(); }
  // from the pause menu
  goto() { const app = this.app; if (!this.owned) return; this._build(); const s = this.F.spawn; if (app.powers.held && app.powers.held.kind !== 'person') { app.hud.toast('Fortress', 'Put down what you are holding first.'); return; } app.home.dark(() => { app.player.teleport(s.x, s.y, s.z); app.player.mode = 'ground'; app.player.yaw = app.cam.yaw = s.yaw; app.cam.pitch = 0; }, 350); }

  // ---------------------------------------------------------------- the people in it: there while he is
  _char(who, i) { const P = this.app.people, L = CREW[who] && P.byId[CREW[who][0]] ? CREW[who] : WHO[who], id = L[i % L.length], k = P.byId[id]?.layer ?? P.chars.findIndex(c => c.id === id); return k < 0 ? undefined : k; }
  _put(q, i, char) { if (this.app.loyal?.gone(q)) return null; const C = this.app.crowd, P = this.app.people, ag = C._add(null, q.x, q.z, q.yaw, C.S.SCRIPT, { act: q.act, char: char ?? this._char(q.who, i) }); if (!ag) return null; ag.y = q.y + (q.up || 0); ag.kind = q.who === 'prisoner' ? 'cuffed' : 'staff'; ag.fort = q; this._pose(ag, 0); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); this.staff.push(ag); return ag; }
  _pose(ag, fade = 0.3) { const P = this.app.people, a0 = ag.fort.act, act = ag.kind === 'staff' && ag.fort.who !== 'patient' && (!a0 || a0 === 'idle_a' || a0 === 'idle_b') ? 'at_ease' : a0;          /* his people stand at ease, hands behind the back */ if (act === 'lie') P.play(ag.id, 'fall_back', fade, { time: 99 }); else P.play(ag.id, P.hasClip(ag.id, act) ? act : 'idle_a', fade, { time: 'random' }); }
  // the fortress is attacked: everybody who does not carry a rifle gets down. calm: back to what they were doing
  alarm(on) { const P = this.app.people, S = this.app.crowd.S; for (const ag of this.staff) if (ag.state === S.SCRIPT && ag.fort?.who !== 'patient' && !(on && ag.fort?.who === 'guard') && !ag.dead) { if (on) P.play(ag.id, Math.random() < 0.5 ? 'cower' : 'crouch_idle', 0.3, { time: 'random' }); else this._pose(ag); } this.alert = on; }
  // red lights on the crime map: what is happening now, where it is in the city
  _pins() {
    if (this.F.model.holo) { if (this.pins) this.pins.visible = false; const H = this.map || (this.map = new HoloMap(this.app)); H.pins(this.here ? this.calls() : []); return; }
    const T = this.F.table, app = this.app, b = app.city.bounds; if (!T) { if (this.pins) this.pins.visible = false; return; } if (!this.pins) { this.pins = new THREE.Group(); const g = new THREE.SphereGeometry(0.075, 12, 8).translate(0, 0.62, 0), s = new THREE.CylinderGeometry(0.008, 0.008, 0.6, 5).translate(0, 0.3, 0), r = new THREE.MeshBasicMaterial({ color: 0xff2a18 }); r.color.multiplyScalar(2.2); for (let i = 0; i < 6; i++) { const o = new THREE.Group(); o.add(new THREE.Mesh(g, r), new THREE.Mesh(s, r)); this.pins.add(o); } app.gfx.scene.add(this.pins); }
    this.pins.visible = this.here; const L = this.calls(); this.pins.position.set(T.x, T.y, T.z); this.pins.children.forEach((o, i) => { const c = L[i]; o.visible = !!c; if (c) { let x = ((c.x - b.x0) / (b.x1 - b.x0) - 0.5) * 4.2, z = ((c.z - b.z0) / (b.z1 - b.z0) - 0.5) * 4.2; const l = Math.hypot(x, z); if (l > 2.4) { x *= 2.4 / l; z *= 2.4 / l; } o.position.set(x, 0, z); } });
  }
  calls() { const app = this.app, L = app.crimes.active.map(c => ({ x: c.x, z: c.z, what: c.what || { mugging: 'A mugging' }[c.kind] || 'Trouble', place: this.os?.place(c) || c.place || 'The city' })); for (const m of app.missions.live()) if (m.pos && !L.some(l => Math.hypot(l.x - m.pos.x, l.z - m.pos.z) < 40) && !String(m.id).startsWith('siege')) L.unshift({ x: m.pos.x, z: m.pos.z, y: m.pos.y, what: m.what, place: m.place || 'The city' }); return L; }
  /* only his own: his staff, whom he has locked up, whom he has brought to the medics. Nobody comes to see him here */
  _arrive() { const n = {}; let cell = 0, bed = 0; for (const q of this.F.posts) { if (q.who === 'prisoner' && cell++ >= this.s.jailed) continue; if (q.who === 'patient' && bed++ >= this.s.healed) continue; const i = n[q.who] = (n[q.who] ?? -1) + 1; this._put(q, i); } this.here = true; }
  _leave() { for (const ag of this.staff) if (this.app.crowd.list.includes(ag)) this.app.crowd.remove(ag); this.staff = []; this.here = false; for (const o of this.stands) this.app.gfx.scene.remove(o); this.stands = []; }
  // the suits from his home, on the pedestals of the armory
  _suits() { const L = this.app.home?.stands, Q = this.F.suits, a = this.F.at; if (!L?.length || !Q?.length || this.stands.length) return; for (const [i, q] of Q.entries()) { const s = L[i % L.length]; if (!s) continue; const o = s.o.clone(); o.visible = true; o.position.set(a.x + q[0], a.y + q[1], a.z + q[2]); o.rotation.y = Math.PI; this.app.gfx.scene.add(o); this.stands.push(o); } }

  // ---------------------------------------------------------------- what he can do in its rooms
  get at() { const p = this.app.player.pos; return this.owned && this.F.has(p.x, p.y, p.z); }
  // someone he carries can be handed over in two of the rooms
  _hands() { const h = this.app.powers.held; if (h?.kind !== 'person' || !h.ag) return null; return h.ag; }
  hint() {
    if (this.throne.on) { const m = this.app.mine; return this.throne.state === 'sit' ? [['grab', 'Stand up'], ...(m?.count ? [['slam', 'Repair the damage' + (m.cost ? ', ' + dollars(m.cost) : ', free')]] : [])] : []; }
    const n = this.near; if (!n || this.app.decor?.on || this.app.player.mode !== 'ground') return null; const ag = this._hands();
    if (ag) return n.id === 'prison' ? [['grab', 'Put them in a cell']] : n.id === 'medbay' ? [['grab', 'Hand them to the medics']] : null;
    return n.id.startsWith('lift') ? [['grab', DOES[n.id]]] : [['grab', DOES[n.id]], ['slam', 'Decorate']];
  }
  // before his powers: E in front of a station belongs to the station
  keys(input) {
    const app = this.app, p = app.player.pos; this.near = null; if (this.throne.on) return; if (!this.at || app.siege?.on || app.decor?.on || app.home.asleep || app.saga?.panel || app.player.mode !== 'ground' || p.y > this.F.at.y + this.F.top) return; const ag = this._hands(); if (app.powers.held && !ag) return;
    let best = 1; for (const s of this.F.stations) { if (Math.abs(p.y - s.y) > 3.4 || (ag && s.id !== 'prison' && s.id !== 'medbay')) continue; const d = Math.hypot(s.x - p.x, s.z - p.z) / s.r; if (d < best) { best = d; this.near = s; } }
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
    else if (id === 'bed') app.home.rest();
    else if (id === 'trophies') this._trophies();
    else if (id === 'library') this._read();
    else if (id === 'stairup' || id === 'stairdown') { const a = this.F.at, up = id === 'stairup'; app.home.dark(() => { app.player.teleport(a.x + (up ? GALLERY.x : GALLERY.x + 1.5), a.y + (up ? GALLERY.y + 0.05 : 0.12), a.z + (up ? GALLERY.z : GALLERY.z - 1.9), 'ground'); app.player.vel.set(0, 0, 0); app.cam.yaw = app.player.yaw = up ? -Math.PI / 2 : 0; }, 300); }
    else if (id.startsWith('lift')) { const n = +id[4], F = this.F, L = F.lift.map((q, i) => [q[3], i]).filter(q => q[1] !== n).reverse(); ask('The lift', 'Which floor?', [...L.map(q => [q[0], q[1] > n ? 'Up' : 'Down']), ['Stay here', '']], i => { const q = L[i] && F.lift[L[i][1]]; const c = F.lift[n], p = app.player.pos; if (!q || Math.hypot(p.x - F.at.x - c[0], p.z - F.at.z - c[2]) > 4 || app.player.mode !== 'ground') return; app.audio?.ui?.('tap'); app.home.dark(() => { app.player.teleport(F.at.x + q[0], F.at.y + q[1], F.at.z + q[2], 'ground'); app.player.vel.set(0, 0, 0); app.cam.yaw = app.player.yaw = -Math.PI / 2; app.cam.pitch = 0; }, 250 + 220 * Math.abs(L[i][1] - n)); }); }
    else if (id === 'gate') this._go('city');
    else if (id === 'map') { const L = this.calls().slice(0, 3); if (!L.length) { app.hud.toast('Crime map', 'The map is quiet. Nothing is burning, for once.'); return; } ask('Crime map', `${L.length === 1 ? 'One red light' : L.length + ' red lights'} on the map. Which one?`, [...L.map(c => [c.place, c.what + '. Go there now']), ['None', 'Let the police have it']], i => { const c = L[i]; if (c) this._go('at', c.x, c.z, c.y > 200 ? c.y + 20 : 160); }); }
    else if (id === 'lab') { const cost = 250000; ask('Laboratory', `We learn something about you every time, and so do you. One run costs ${dollars(cost)}.`, [['Run it', '60 experience'], ['Not now', 'Leave them to their glassware']], i => { if (i !== 0) return; if (!this._ready('lab', 300)) return; if (!this.os?.spend(cost, 'Fortress laboratory')) { this.cd.lab = 0; app.hud.toast('Laboratory', 'There is not enough money for that.'); return; } app.progress.gain?.(60); app.hud.toast('Laboratory', 'The numbers came out strange. That is good news.'); }); }
    else if (id === 'prison') {
      const L = this.staff.filter(a => a.fort?.who === 'prisoner' && !a.dead); if (!L.length) { app.hud.toast('Prison', 'The cells are empty. Carry a criminal here to fill one.'); return; }
      ask('Prison', `${L.length} behind bars. They have all stopped talking.`, [['Ask what they know', 'Quietly'], ['Frighten them', 'They will tell the others'], ['Let one go', 'With a warning'], ['Leave', 'Another day']], i => {
        if (i > 2) return; if (i === 2) { const a = L[L.length - 1]; app.crowd.remove(a); this.staff.splice(this.staff.indexOf(a), 1); this.s.jailed = Math.max(0, this.s.jailed - 1); app.rep.nudge(1.2, -1, 'let a prisoner go with a warning'); app.hud.toast('Prison', '"I am done with it," he says at the gate. Perhaps he means it.'); app.progress.save(); return; }
        if (!this._ready('prison', 300)) return; for (const a of L) app.people.play(a.id, i ? 'cower' : 'talk_a', 0.3); if (i) { app.rep.nudge(-1, 2.5, 'frightened the people in his cells'); app.hud.toast('Prison', 'You do not raise your voice. You do not need to.'); } else { app.progress.gain?.(30); app.hud.toast('Prison', 'A name, a warehouse, a day of the week. It is something. 30 experience.'); } app.conductor?.later?.(9, () => { for (const a of L) if (this.staff.includes(a) && !this.alert) this._pose(a); }); });
    }
    else if (id === 'medbay') ask('Medical bay', `${this.s.healed ? this.s.healed + ' treated so far. ' : ''}Bring anybody who is hurt, and the medics take over.`, [['Sit with them a while', 'They would like that'], ['Send flowers and pay', '$20,000 for the families'], ['Leave them to rest', 'Quietly']], i => { if (i > 1) return; if (i === 1) { if (!this._ready('flowers', 600)) return; if (!this.os?.spend(20000, 'Medical bay: help for the families')) { this.cd.flowers = 0; app.hud.toast('Medical bay', 'There is not enough money for that.'); return; } app.rep.nudge(2, 0, 'paid for the families of his patients'); app.hud.toast('Medical bay', 'Every table has flowers on it by the evening.'); return; } if (!this._ready('medbay', 300)) return; app.rep.nudge(1.5, 0, 'sat with the patients in his medical bay'); app.hud.toast('Medical bay', pickOne(['"Is it true you can hear a heart from here? How is mine?" It is fine.', '"My daughter will not believe this. Can you wave?" You wave.', '"I dreamt about the flight. In the dream I was not screaming."'])); });
    else if (id === 'hangar') { const D = this._towns(); ask('Hangar', 'She is fuelled. Where to?', [...D.map(d => [d.name, 'Drop out over it']), ['Stay', 'Not today']], i => { const d = D[i]; if (d) this._go('at', d.x, d.z, 420); }); }
    else if (id === 'throne') this.throne.sit();
  }
  // the trophy hall tells what he has really done
  _trophies() {
    const app = this.app, s = app.progress.stats, n = (v, one, many, none) => v > 0 ? `${Math.round(v).toLocaleString('en-US')} ${v === 1 ? one : many}` : none;
    app.saga.ask({ who: 'Trophy hall', text: 'Everything in here was given to you, or left behind. Which one?', css: '#ffd98a', t: 25, def: 3, a: [['The engine fan', n(s.planes, 'airliner brought down safely', 'airliners brought down safely', 'Its plate is still blank')], ['The vault door', n(s.crimes, 'criminal stopped', 'criminals stopped', 'Its plate is still blank')], ['The key to the city', n(s.saved, 'person saved', 'people saved', 'Its plate is still blank')], ['The whole record', 'Every number, from the first day']], pick: i => {
      if (i === 3) { app.menu.page('record'); return; }
      app.hud.toast('Trophy hall', [s.planes > 0 ? 'The blades are bent where the birds went in. Everybody on board sends a card every year.' : 'An empty place waits for an airliner that needs you.', s.crimes > 0 ? 'Four dents in the steel, exactly the size of your fingers.' : 'The bank lent it. They would like to see it earned.', s.saved > 0 ? 'It opens nothing at all. It is the one thing in here you would carry out of a fire.' : 'The mayor left it with a note: "Whenever you are ready."'][i]);
    } });
  }
  // an hour in the library: something learned, once in a while
  _read() {
    const app = this.app, B = [['The history of the two cities', 'Port Calder was here first, and has never let anybody forget it.'], ['On the strength of materials', 'A wall fails at its corners first. You knew that already, but now you know why.'], ['Weather for pilots', 'Climb through the cloud, never along it. The author had clearly been told that too late.']];
    app.saga.ask({ who: 'Library', text: 'Four thousand books, and somebody has read every one of them. Not you. Not yet.', css: '#9bd2ff', t: 25, def: 3, a: [...B.map(b => [b[0], '40 experience']), ['Just sit a while', 'The fire is lit']], pick: i => { if (i > 2) return; if (!this._ready('library', 300)) return; app.home.dark(() => { app.progress.gain?.(40); app.hud.toast('Library', B[i][1]); app.progress.save(); }, 500); } });
  }
  // out of the hall by the south door, one behind the other
  _walk(g) { const P = this.app.people; P.play(g.id, 'walk', 0.25, { time: 'random' }); (this.walkers = this.walkers || []).push(g); g.wx = this.F.at.x + (Math.random() - 0.5) * 2.4; }
  _steps(dt) { const P = this.app.people; this.walkers = this.walkers.filter(g => this.staff.includes(g) && !g.dead && g.state === this.app.crowd.S.SCRIPT); for (const g of this.walkers.slice()) { if (g.to && Math.hypot(g.to.x - g.x, g.to.z - g.z) < 0.3) { delete g.to; g.yaw = g.fort.yaw; this._pose(g); P.place(g.id, g.x, g.y, g.z, g.yaw); this.walkers.splice(this.walkers.indexOf(g), 1); continue; } const dx = g.wx - g.x, w = g.to ? Math.atan2(g.to.x - g.x, g.to.z - g.z) : Math.atan2(dx * 0.5, 1); g.yaw += Math.atan2(Math.sin(w - g.yaw), Math.cos(w - g.yaw)) * Math.min(1, dt * 5); g.x += Math.sin(g.yaw) * 1.35 * dt; g.z += Math.cos(g.yaw) * 1.35 * dt; P.place(g.id, g.x, g.y, g.z, g.yaw); } }
  // three far apart parts of the city to be dropped over
  _towns() { if (this.towns) return this.towns; const C = this.app.city, b = C.bounds, S = {}; for (let i = 1; i < 24; i++) for (let k = 1; k < 24; k++) { const x = b.x0 + (b.x1 - b.x0) * i / 24, z = b.z0 + (b.z1 - b.z0) * k / 24, d = C.districtOf(x, z); if (!d || !DISTRICTS[d]) continue; const s = S[d] || (S[d] = { name: DISTRICTS[d].name, x: 0, z: 0, n: 0 }); s.x += x; s.z += z; s.n++; } const L = Object.values(S).map(s => ({ name: s.name, x: s.x / s.n, z: s.z / s.n, n: s.n })).sort((p, q) => q.n - p.n), out = [L[0]]; while (out.length < Math.min(3, L.length)) out.push(L.filter(l => !out.includes(l)).sort((p, q) => Math.min(...out.map(o => Math.hypot(q.x - o.x, q.z - o.z))) - Math.min(...out.map(o => Math.hypot(p.x - o.x, p.z - o.z))))[0]); return this.towns = out; }
  _go(kind, x, z, h = 160) { const app = this.app; if (kind === 'city') { x = app.home.pos.x; z = app.home.pos.z + 30; h = 140; } app.home.dark(() => { app.player.teleport(x, Math.max(h, app.solids.groundAt(x, z) + h), z); app.player.mode = 'air'; app.player.vel.set(0, 0, 0); app.cam.pitch = -0.35; }, 350); }

  step(dt) {
    if (this.walkers?.length) this._steps(dt); this.F.model.step(dt); this.map?.step(dt, this.F.model); if (this.F.beam?.visible) this.F.beam.rotation.y += dt * 0.32; if ((this.t -= dt) > 0) return; this.t = 1; const app = this.app; if (!app.city || !app.playing) return; this._build(); if (!this.owned) return;
    const r = app.rep, a = this.F.at, p = app.player.pos, d = Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z); this.F.paint(r.fear > r.love + 10 || r.fear > 60 ? 'tyrant' : 'hero');
    if (d < 190 && !this.here) this._arrive(); else if (d > 260 && this.here) this._leave(); if (this.here) this._suits(); this._pins(); if (this.here && !!app.siege?.on !== !!this.alert) this.alarm(!!app.siege?.on);  for (const g of this.staff.filter(g => g.out)) if (Math.hypot(g.x - p.x, g.z - p.z) > 26 || g.out++ > 22) { app.crowd.remove(g); this.staff.splice(this.staff.indexOf(g), 1); } else if (g.out === 2) this._walk(g);
  }
}
export { HALF };
