// What each suit does for him: two strengths and one weakness, and something anybody can see. The numbers go through
// mods.fix (they multiply his six powers); the rest is done here.
import * as THREE from 'three/webgpu';
import { P } from '../gfx/particles.js';
import { EV } from '../core/events.js';

const pc = v => Math.round(v * 100) + ' %', G = 0.35;          /* each upgrade makes both strengths a third better; the weakness never changes */
// n = upgrades bought (0..3), g = how strong the good sides are
const DEF = {
  sovereign: g => ({ up: [['Crowd favourite', `${pc(0.15 * g)} more love won`], ['Calm', `Frightened people within ${Math.round(16 * g)} metres stop running, unless he is the one hurting them`]], down: ['Heavy cloth', '6 % slower'], see: 'A gold ring spreads where a crowd settles', k: { presence: 1 + 0.15 * g, speed: 0.94 }, calm: 16 * g }),
  saint: g => ({ up: [['Shield', `A blocked blow costs ${pc(Math.min(0.7, 0.35 * g))} less guard`], ['Healing light', `Injured people within ${Math.round(9 * g)} metres get up and walk off well`]], down: ['Gentle hands', 'Punches and throws are 20 % weaker'], see: 'Warm light over the people he heals and on his block', k: { strength: 0.8 }, guard: 1 - Math.min(0.7, 0.35 * g), heal: 9 * g }),
  monarch: g => ({ up: [['Burning', `Heat vision burns ${pc(0.2 * g)} faster, and held-back punches leave fire`], ['Dread', `Criminals give up to his stare in half the time, and nervous gunmen within ${Math.round(14 * g)} metres drop their guns`]], down: ['Feared', 'Whatever frightens the city frightens it 30 % more'], see: 'Embers rise off his shoulders', k: { heat: 1 + 0.2 * g }, dread: 14 * g, nerve: 0.5 / g, fear: 1.3 }),
  thunderhead: g => ({ up: [['Tailwind', `${pc(0.16 * g)} faster`], ['Static', `Flying fast charges him. The next punch or slam jumps to up to ${Math.round(4 * g)} criminals nearby and knocks them out`]], down: ['Light build', 'Knocked about 30 % more'], see: 'Sparks crawl over him once he is charged', k: { speed: 1 + 0.16 * g, tough: 1.3 }, arcs: Math.round(4 * g) }),
  baresteel: g => ({ up: [['Heavy hands', `${pc(0.22 * g)} more force in punches and throws`], ['Unmoved', `Knocked about ${pc(1 - 1 / (1 + 0.5 * g))} less`]], down: ['No cape', '12 % slower'], see: 'Steel sparks and a ring of air from every heavy punch', k: { strength: 1 + 0.22 * g, tough: 1 / (1 + 0.5 * g), speed: 0.88 } }),
};
export const UPGRADES = [2500, 7500, 20000];
export const perkOf = (name, n = 0) => DEF[name] ? DEF[name](1 + G * n) : null;
const GOLD = [1.3, 0.78, 0.16], WARM = [1.25, 0.95, 0.5], EMBER = [2.4, 0.8, 0.2], ARC = [1.2, 1.7, 3], COL = { sovereign: GOLD, saint: WARM, monarch: EMBER, thunderhead: ARC, baresteel: [1.5, 1.4, 1.2] }, rnd = k => (Math.random() - 0.5) * 2 * k;

export class Perks {
  constructor(app) {
    this.app = app; this.name = ''; this.def = null; this.t = 0; this.charge = 0; this.fires = []; this.hurts = []; this.bolts = []; this.healed = 0;
    app.log.on(e => { if (e.type === EV.CIVILIAN_HURT && e.method !== 'rival') { this.hurts.push({ x: e.x, z: e.z, t: app.time }); if (this.hurts.length > 12) this.hurts.shift(); } });
    app.player.on('land', e => { if (e.slam && e.big) this._discharge(e.x, e.y + 1, e.z); });
  }
  set(name) { this.name = name; this.def = perkOf(name, this.level(name)); this.charge = 0; this.bolts.length = this.fires.length = 0; if (this.mesh) this.mesh.visible = false; this.lv = this.level(name); this.app.mods.fix('suit', this.def?.k || null); }
  // upgrades are bought for each suit by itself and kept with the money
  get own() { const s = this.app.phone?.os?.s; return s ? s.suits || (s.suits = {}) : {}; }
  level(name = this.name) { return Math.max(0, Math.min(3, Math.round(+this.own[name] || 0))); }
  price(name = this.name) { return Math.round((UPGRADES[this.level(name)] || 0) * (1 - 0.2 * (this.app.staff?.k('engineer') || 0)) / 50) * 50; }
  buy(name = this.name) { const c = this.price(name), a = this.app; if (!c || !DEF[name] || !a.phone.os.spend(c, 'Suit work: ' + (a.wardrobe.list[name]?.label || name))) return false; this.own[name] = this.level(name) + 1; this.set(name); a.phone.os.save(); a.progress.save(); const p = a.player.pos; this._motes(p.x, p.y, p.z, 40, COL[name], 0.5); return true; }
  is(n) { return this.name === n; }
  get guard() { return this.def?.guard || 1; }
  get nerve() { return this.def?.nerve || 1; }
  get fear() { return this.def?.fear || 1; }          /* reputation.js: how much more a frightening deed frightens */
  blocked(x, y, z) { if (this.name === 'saint') { this._motes(x, y - 0.6, z, 20, WARM, 0.4); this.app.fx.ring(this.app.player.pos.x, this.app.player.pos.y, this.app.player.pos.z, 3); } }

  // a criminal has given up to his stare
  gaveUp(ag) { if (this.name === 'monarch') this._motes(ag.x, ag.y, ag.z, 18, EMBER, 0.6); }
  // his fist met something: at = where, s = the punch
  struck(at, s) {
    const a = this.app, q = a.particles, d = s.dir; if (this.name === 'thunderhead') this._discharge(at.x, at.y, at.z);
    if (!s.heavy) return;
    if (this.name === 'monarch') { for (let i = 0; i < 7; i++) q.spawn(P.FLAME, at.x + rnd(0.3), at.y + rnd(0.3), at.z + rnd(0.3), { vx: d.x * 3 + rnd(1.5), vy: 1 + rnd(1), vz: d.z * 3 + rnd(1.5), size: 0.3 + Math.random() * 0.3, grow: 0.4, life: 0.5 + Math.random() * 0.4, alpha: 1, drag: 1.5, gravity: -0.6, spin: 0 }); q.sparks(at.x, at.y, at.z, d.x, 0.4, d.z, 24, EMBER); this.fires.push({ x: at.x + d.x * 0.4, y: at.y - 0.7, z: at.z + d.z * 0.4, t: 3.2 }); if (this.fires.length > 5) this.fires.shift(); }
    if (this.name === 'baresteel') { q.sparks(at.x, at.y, at.z, -d.x, 0.35, -d.z, 34, [1.5, 1.4, 1.2]); q.dustBurst(at.x, at.y, at.z, d.x, 0.2, d.z, 0.5, [0.7, 0.7, 0.72], 8); a.fx.ring(at.x, a.player.pos.y, at.z, 5); a.cam.addShake(0.25); }
  }

  step(dt) {
    const a = this.app, p = a.player, pp = p.pos, q = a.particles, n = this.name; if (a.wardrobe && a.wardrobe.now !== n) this.set(a.wardrobe.now); else if (this.def && this.lv !== this.level()) { this.lv = this.level(); this.set(n); } if (!this.def) return;
    this.t -= dt; const tick = this.t <= 0; if (tick) this.t = 0.25; const fast = Math.min(1, p.speed / 40);
    if (n === 'sovereign') {
      if (tick && !a.powers.glow && !this.hurts.some(h => a.time - h.t < 25) && a.rep.mood !== 'hated') { let c = 0; for (const ag of a.crowd.around(pp.x, pp.z, this.def.calm)) if (ag.state === 3 && !ag.kind && !ag.hurt && !ag.crossing && ag.b && Math.abs(ag.y - pp.y) < 6) { a.crowd._resume(ag); ag.fleeAfter = false; ag.seen = 0; c++; this._motes(ag.x, ag.y + 0.6, ag.z, 5, GOLD, 0.35); } this.calmed = (this.calmed || 0) + c; if (c && a.time - (this.ringT || -9) > 2.5) { this.ringT = a.time; a.fx.ring(pp.x, pp.y, pp.z, this.def.calm); this._motes(pp.x, pp.y, pp.z, 30, GOLD, 0.8); } }
    } else if (n === 'monarch') {
      if (Math.random() < dt * (14 - 6 * fast)) q.spawn(P.SPARK, pp.x + rnd(0.3), pp.y + 1.25 + Math.random() * 0.4, pp.z + rnd(0.3), { vx: p.vel.x * 0.7 + rnd(0.3), vy: p.vel.y * 0.7 + 0.8 + Math.random(), vz: p.vel.z * 0.7 + rnd(0.3), size: 0.028 + Math.random() * 0.024, life: 0.9 + Math.random() * 0.9, color: EMBER, alpha: 1, drag: 0.8, gravity: -0.8, spin: 0 });
      for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; q.fire(f.x, f.y, f.z, 0.2 * Math.min(1, f.t)); if ((f.t -= dt) <= 0) this.fires.splice(i, 1); }
      if (tick) for (const c of a.crimes.active) for (const th of c.thugs) { const ag = th.ag; if (!th.armed || th.hard || ag.dread !== undefined || ag.state === 5 || Math.hypot(ag.x - pp.x, ag.y - pp.y, ag.z - pp.z) > this.def.dread || !a.solids.clear(pp.x, pp.y + 1.5, pp.z, ag.x, ag.y + 1.5, ag.z)) continue; ag.dread = ag.brave < 0.72; if (ag.dread) { ag.spooked = true; this._motes(ag.x, ag.y, ag.z, 14, EMBER, 0.5); } }
    } else if (n === 'saint') {
      if (tick) for (const ag of a.crowd.around(pp.x, pp.z, this.def.heal)) {
        if (ag.kind || ag.dead || Math.abs(ag.y - pp.y) > 4) continue; const down = ag.state === 5 && !ag.rising && a.ragdolls.resting(ag.id); if (!down && !(ag.hurt && ag.state !== 5)) continue;
        if (down) { ag.lie = Math.min(ag.lie, 0.3); ag.heal = true; } else { ag.hurt = false; ag.heal = false; this.healed++; if (ag.state === 0) a.crowd._gait(ag); if (!this.hurts.some(h => a.time - h.t < 120 && Math.hypot(h.x - ag.x, h.z - ag.z) < 40)) a.rep.nudge(0.6, 0, 'healed somebody who was hurt'); if (!this.told) { this.told = true; a.hud.toast('Healed', 'They can walk again.'); } }
        this._motes(ag.x, down ? ag.y - 0.3 : ag.y, ag.z, 40, WARM, 0.5); a.fx.ring(ag.x, down ? ag.y - 0.85 : ag.y, ag.z, 1.6);
      }
    } else if (n === 'thunderhead') {
      const was = this.charge; if (p.mode === 'air' && p.speed > 70) this.charge = Math.min(1, this.charge + dt / 2.2); if (was < 1 && this.charge >= 1) { a.audio?.play?.('energy_hit', pp.x, pp.y + 1, pp.z, { gain: 0.35, ref: 6, rate: 1.7 }); if (!this.toldS) { this.toldS = true; a.hud.toast('Static', 'Charged. Your next punch or slam jumps to criminals nearby.'); } }
      if (this.charge >= 1 && Math.random() < dt * 11) { const y = pp.y + 0.3 + Math.random() * 1.4, an = Math.random() * 6.28, r = 0.3; this._bolt(pp.x + Math.sin(an) * r, y, pp.z + Math.cos(an) * r, pp.x + Math.sin(an + 1.5) * r * 1.2, y + rnd(0.5), pp.z + Math.cos(an + 1.5) * r * 1.2, 0.011, 0.09, 4); if (Math.random() < 0.4) q.sparks(pp.x, y, pp.z, 0, 0.2, 0, 2, ARC); }
    }
    this._draw(dt);
  }
  _motes(x, y, z, n, col, r) { for (let i = 0; i < n; i++) this.app.particles.spawn(P.SPARK, x + rnd(r), y + Math.random() * 1.3, z + rnd(r), { vx: rnd(0.15), vy: 0.6 + Math.random() * 1.1, vz: rnd(0.15), size: 0.022 + Math.random() * 0.03, life: 0.9 + Math.random() * 1.3, color: col, alpha: 1, drag: 0.5, gravity: -0.3, spin: 0 }); }

  // the charge leaves him: a bolt to every criminal close by, the nearest few
  _discharge(x, y, z) {
    if (this.name !== 'thunderhead' || this.charge < 1) return; const a = this.app, hit = []; this.charge = 0;
    for (const ag of a.crowd.around(x, z, 13)) if (['thug', 'gunman'].includes(ag.kind) && !ag.dead && !ag.custody && ag.state !== 5 && ag.state !== 7 && Math.abs(ag.y - y) < 5 && a.solids.clear(x, y, z, ag.x, ag.y + 1.2, ag.z)) hit.push(ag);
    hit.sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)); let px = x, py = y, pz = z;
    for (const ag of hit.slice(0, this.def.arcs)) { const dx = ag.x - x, dz = ag.z - z, d = Math.hypot(dx, dz) || 1; for (let i = 0; i < 2; i++) this._bolt(px, py, pz, ag.x, ag.y + 1.15, ag.z, 0.045, 0.32, 9); a.crowd.knock(ag, dx / d * 4, 2.6, dz / d * 4, { dead: false, spin: 2, lie: 26 }); a.particles.sparks(ag.x, ag.y + 1.2, ag.z, 0, 0.6, 0, 18, ARC); px = ag.x; py = ag.y + 1.15; pz = ag.z; }
    if (!hit.length) for (let i = 0; i < 5; i++) { const an = Math.random() * 6.28, r = 1.5 + Math.random() * 2; this._bolt(x, y, z, x + Math.sin(an) * r, y - 0.9 + Math.random(), z + Math.cos(an) * r, 0.03, 0.25, 6); }
    a.particles.sparks(x, y, z, 0, 0.5, 0, 30, ARC); a.audio?.play?.('energy_hit', x, y, z, { gain: 0.9, ref: 14 }); a.cam.addShake(0.3); this.last = hit.length;
  }
  _bolt(x0, y0, z0, x1, y1, z1, w, life, n) { const pts = [], L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), j = L * 0.09; for (let i = 0; i <= n; i++) { const k = i / n, e = Math.sin(k * Math.PI) * j; pts.push(x0 + (x1 - x0) * k + rnd(e), y0 + (y1 - y0) * k + rnd(e), z0 + (z1 - z0) * k + rnd(e)); } this.bolts.push({ pts, w, t: life, life }); if (this.bolts.length > 14) this.bolts.shift(); }
  _draw(dt) {
    let I = this.mesh; if (!I) { if (!this.bolts.length) return; const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 7.5, 14) }); I = this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, 120); I.frustumCulled = false; I.castShadow = I.receiveShadow = false; I.name = 'suit_arcs'; this.app.gfx.scene.add(I); this.M = new THREE.Matrix4(); this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.Q = new THREE.Quaternion(); this.S = new THREE.Vector3(); this.Z = new THREE.Vector3(0, 0, 1); }
    let n = 0; for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; if ((b.t -= dt) <= 0) { this.bolts.splice(i, 1); continue; } const w = b.w * (0.3 + 0.7 * b.t / b.life); for (let k = 0; k + 5 < b.pts.length && n < 120; k += 3) { this.A.fromArray(b.pts, k); this.B.fromArray(b.pts, k + 3); const L = this.S.copy(this.B).sub(this.A).length(); this.Q.setFromUnitVectors(this.Z, this.S.divideScalar(L || 1)); this.A.add(this.B).multiplyScalar(0.5); this.S.set(w, w, L * 1.04); I.setMatrixAt(n++, this.M.compose(this.A, this.Q, this.S)); } }
    I.count = n; I.visible = n > 0; if (n) I.instanceMatrix.needsUpdate = true;
  }
}
