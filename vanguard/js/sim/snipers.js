// Men with rifles on roofs, each with a red dot on somebody in the street who does not know it. They cannot hurt him and
// they know it, so they aim at the others. One of them fires every few seconds until he has been to every roof.
import * as THREE from 'three/webgpu';
import { vec3, uv, float } from 'three/tsl';
import { PSTATE as S } from './crowd.js';
import { turn } from './family.js';

const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), SC = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class Snipers {
  constructor(app) {
    this.app = app; this.set = []; const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.colorNode = vec3(9, 0.35, 0.2); m.opacityNode = float(0.5); m.fog = false; void uv;
    this.beam = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.014, 1), m, 8); this.beam.count = 0; this.beam.frustumCulled = false; this.beam.name = 'sniper_beams'; app.gfx.scene.add(this.beam);
    const d = new THREE.MeshBasicNodeMaterial(); d.colorNode = vec3(14, 0.5, 0.3); d.fog = false; this.dot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), d, 8); this.dot.count = 0; this.dot.frustumCulled = false; this.dot.name = 'sniper_dots'; app.gfx.scene.add(this.dot);
  }
  // o: { n, known, char, wait: seconds to the first shot, every, quiet, what, radio }
  post(x, z, o = {}) {
    const app = this.app, T = app.troubles, S0 = app.solids, blk = app.crowd._nearBlocks(500).sort((p, q) => Math.hypot(p.cx - x, p.cz - z) - Math.hypot(q.cx - x, q.cz - z))[0]; if (!blk) return null; const thugs = [], victims = [], used = [];
    const roofs = app.buildings.list.filter(b => !b.down && !b.collapsed && b.height > 9 && b.height < 75 && b.w > 8 && b.d > 8).map(b => ({ b, d: Math.hypot(b.x - x, b.z - z) })).filter(q => q.d > 14 && q.d < 130).sort((p, q) => p.d - q.d).slice(0, 26);
    const folk = app.crowd.around(x, z, 75).filter(a => (a.state === S.WALK || a.state === S.STAND || a.state === S.WATCH) && !a.kind && !a.crossing && !a.shop && !S0.boxAt(a.x, a.y + 1, a.z)).sort(() => Math.random() - 0.5);
    for (const { b } of roofs) {
      if (thugs.length >= (o.n || 3)) break; if (used.some(u => Math.hypot(u.x - b.x, u.z - b.z) < 26)) continue;
      for (const side of [0, 1, 2, 3].sort(() => Math.random() - 0.5)) {
        const e = T._edge(b, 0.95, side, 0.2 + Math.random() * 0.6); if (!e || S0.boxAt(e.x, e.y + 1, e.z)) continue; const v = folk.find(a => !victims.includes(a) && (a.x - e.x) * e.nx + (a.z - e.z) * e.nz > 3 && S0.clear(e.x + e.nx * 0.5, e.y + 1.5, e.z + e.nz * 0.5, a.x, a.y + 1.3, a.z)); if (!v) continue;
        const m = T._man(blk, e.x, e.z, Math.atan2(v.x - e.x, v.z - e.z), 'aim_rifle', { mode: 'post', y: e.y, char: o.char, role: 'sniper', long: true }); if (!m) continue; m.roof = m.inside = true; m.v = v; m.ry = e.y; m.ag.brave = Math.min(m.ag.brave, 0.75); thugs.push(m); used.push(b); victims.push(v); v.sworn = true; v.state = S.STAND; v.t = 60; v.speed = 0; break;
      }
    }
    if (!thugs.length) return null;
    const c = T.begin('sniper', { x, z, y: 1, thugs, victims: [], targets: victims, fam: true, limit: 240, known: !!o.known, next: o.wait || 13, every: o.every || 9, think: (...a) => this._think(...a), what: o.what || `${thugs.length} riflemen on the roofs`, radio: o.radio || 'Riflemen on the roofs, {place}. They are aiming at people in the street. Follow the red lines up.' });
    c.seenHero = !!o.seen; c.total = thugs.length; this.set.push(c); app.audio?.ui?.('buzz'); return c;
  }
  left(c) { return c.thugs.filter(t => t.mode === 'post' && !t.ag.dead).length; }
  _think(c, th, dt, d, low) {
    const app = this.app, ag = th.ag, P = app.people, hp = app.player.pos, dy = Math.abs(hp.y - ag.y); void low; ag.y = th.ry; if (c.state !== 'active') return;
    if (d < 17 && dy < 9) { c.seenHero = true; th.mode = ag.brave < 0.55 || app.rep.dread > 55 || ag.spooked ? 'surrender' : 'shoot'; th.t = 0; if (th.mode === 'surrender') { th.armed = false; c.scared = true; P.play(ag.id, 'hands_up', 0.2); } if (th.v) { th.v.sworn = false; th.v = null; } if (this.left(c)) app.hud?.toast('Rooftops', `${this.left(c)} still up there.`, 'radio'); return; }
    if (!th.v || th.v.dead || th.v.state === S.DOWN || th.v.state === S.HELD || !app.crowd.byPerson.get(th.v.id)) th.v = this._other(c, th); const v = th.v; if (!v) return; if (v.state === S.WALK) { v.state = S.STAND; v.t = 30; }
    ag.yaw = turn(ag.yaw, Math.atan2(v.x - ag.x, v.z - ag.z), dt * 5); th.lock = cl((th.lock || 0) + dt * 0.6);
    if (th !== c.thugs.find(t => t.mode === 'post')) return; const p = app.player.pos; if (Math.hypot(p.x - c.x, p.z - c.z) < 260) c.next -= dt; else c.next -= dt * 0.5; if (c.next > 0) return; c.next = c.every;
    // the shot. He can stand in the way of it
    const g = app.arsenal?.fire(ag, A) || P.jointPos(ag.id, 'hand_r', A), tx = v.x, ty = v.y + 1.25, tz = v.z, L = Math.hypot(tx - g.x, ty - g.y, tz - g.z), dx = (tx - g.x) / L, dy2 = (ty - g.y) / L, dz = (tz - g.z) / L, s = (p.x - g.x) * dx + (p.y + 1 - g.y) * dy2 + (p.z - g.z) * dz, off = s > 0 && s < L ? Math.hypot(g.x + dx * s - p.x, g.y + dy2 * s - p.y - 1, g.z + dz * s - p.z) : 99, wall = !app.solids.clear(g.x + dx, g.y + dy2, g.z + dz, tx, ty, tz);
    if (ag.holds?.G) app.audio?.gun?.(g.x, g.y, g.z, ag.holds.G); else app.audio?.shot?.(g.x, g.y, g.z, 'rifle'); app.particles.sparks(g.x + dx * 0.6, g.y + dy2 * 0.6, g.z + dz * 0.6, dx, dy2, dz, 6, [1, 0.8, 0.45]); app.crimes.flash.position.set(g.x, g.y, g.z); app.crimes.flash.intensity = 80;
    if (off < 1.5) { app.particles.sparks(p.x, p.y + 1.1, p.z, -dx, 0.3, -dz, 14); app.audio?.ricochet?.(p.x, p.y + 1, p.z); app.hero.flinch?.(0.15); c.blocked = (c.blocked || 0) + 1; app.hud?.toast('In the way', 'You took that one for them.', 'rank'); app.rep.nudge(1.2, 0, 'took a bullet for a stranger'); return; }
    if (wall) { th.v.sworn = false; th.v = this._other(c, th); return; } v.sworn = false; c.lost = (c.lost || 0) + 1; app.particles.blood(tx, ty, tz); app.crowd.knock(v, dx * 2.4, 0.9, dz * 2.4, { dead: true, spin: 0.7 }); app.crowd.alarm(v.x, v.z, 60, 2); app.hud?.toast('Police radio', `Somebody is hit, ${c.place}. ${this.left(c)} riflemen left.`, 'radio'); app.log.add({ type: 'civilian_hurt', pos: { x: v.x, y: 1, z: v.z }, place: c.place, public: true, witnesses: 10, killed: 1, method: 'sniper', detail: { kind: 'sniper', by: 'family' } });
  }
  _other(c, th) { const app = this.app, ag = th.ag; if ((th.look = (th.look || 0) - 0.02) > 0) return null; th.look = 0.5; const l = app.crowd.around(c.x, c.z, 80); for (const a of l) if ((a.state === S.WALK || a.state === S.STAND || a.state === S.WATCH) && !a.kind && !a.sworn && !a.shop && app.solids.clear(ag.x, ag.y + 1.5, ag.z, a.x, a.y + 1.3, a.z)) { a.sworn = true; return a; } return null; }
  // the known ones are marked, the others give themselves away only by the line
  marks() { const c = this.set.find(q => q.state === 'active' && q.known); if (!c) return null; const p = this.app.player.pos; let b = null, bd = 1e9; for (const t of c.thugs) if (t.mode === 'post') { const d = Math.hypot(t.ag.x - p.x, t.ag.y - p.y, t.ag.z - p.z); if (d < bd) { bd = d; b = t; } } return b; }
  panel() { const c = this.set.find(q => q.state === 'active' && this.left(q)); if (!c) return null; const p = this.app.player.pos; if (Math.hypot(p.x - c.x, p.z - c.z) > 260) return null; return { title: `${this.left(c)} RIFLE${this.left(c) > 1 ? 'S' : ''} ON THE ROOFS`, text: c.known ? 'You know where they are' : 'Follow the red lines up', k: cl(1 - c.next / c.every), hot: c.next < 4 }; }
  step() { for (let i = this.set.length - 1; i >= 0; i--) { const c = this.set[i]; if (c.state !== 'active') { for (const v of c.targets) v.sworn = false; this.set.splice(i, 1); } } }
  frame() {
    let n = 0; const P = this.app.people; for (const c of this.set) for (const th of c.thugs) { if (th.mode !== 'post' || !th.v || n >= 8) continue; const v = th.v, g = P.jointPos(th.ag.id, 'hand_r', A), w = (1 - (th.lock || 0)) * 1.5; B.set(v.x + Math.sin(this.app.time * 2.1 + n) * (0.05 + w), v.y + 1.25 + Math.sin(this.app.time * 1.7 + n * 2) * 0.05, v.z + Math.cos(this.app.time * 1.9 + n) * (0.05 + w)); const L = B.distanceTo(g); SC.copy(B).sub(g).divideScalar(L); Q.setFromUnitVectors(Z, SC); const k = 1 + cl(L / 90) * 2.2; this.dot.setMatrixAt(n, M4.compose(SC.multiplyScalar(-0.16).add(B), Q, SC2.set(1, 1, 1))); this.beam.setMatrixAt(n, M4.compose(B.add(g).multiplyScalar(0.5), Q, SC2.set(k, k, L))); n++; }
    if (n || this.beam.count) { this.beam.count = this.dot.count = n; this.beam.instanceMatrix.needsUpdate = this.dot.instanceMatrix.needsUpdate = true; }
  }
}
const SC2 = new THREE.Vector3();
