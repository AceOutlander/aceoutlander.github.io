// Water, for everybody: one place that says where it is and how deep. The bay, the lake in the park and the pool on the
// penthouse roof. He wades, swims, dives and bursts out of it; people keep clear of it, and swim or call for help when they
// fall in; cars float for a moment and go down.
import { WATER_Y } from '../world/land.js';
import { LAKE_Y } from '../world/park.js';
import { P as PART } from '../gfx/particles.js';
import { S } from './crowd.js';
import { M } from './traffic.js';
import { GROUP_STATIC } from './physics.js';

export const DEEP = 1.2;                    // deeper than this he swims
const CHEST = 1.42, POOL_DEEP = 1.7, POOL_Y = -0.09;
const R = Math.random;

export class Water {
  constructor(app) {
    this.app = app; this.swimmers = []; this.sunk = new Map(); this._i = 0; this._w = { y: 0, bed: 0, kind: '' }; this._w2 = { y: 0, bed: 0, kind: '' }; this.under = 0; this.saved = 0;
    { const L = app.outland?.park; if (L) app.solids.lakeBed = (x, z) => L.inside(x, z) && L.lake(x, z) > -1 ? L.heightAt(x, z) : null; }
    const el = this.el = document.createElement('div'); el.className = 'under-water'; document.getElementById('view')?.after(el);
  }

  // The water at a place: { y: its surface, bed: the ground under it, kind }, or null on dry land. y: how high the asker is (the pool is on a roof).
  at(x, z, y = 0, out = this._w) {
    const app = this.app, S0 = app.solids, H = app.penthouse;
    if (y > 20) { if (!H || Math.abs(x - H.x) > 26 || Math.abs(z - H.z) > 26 || Math.abs(y - H.y) > 5) return null; const p = H.local(x, y, z), q = H.poolRect; if (!q || p[0] < q.x0 || p[0] > q.x1 || p[2] < q.z0 || p[2] > q.z1) return null; out.y = H.y + POOL_Y; out.bed = H.y - POOL_DEEP; out.kind = 'pool'; return out; }
    const was = S0.sub; S0.sub = true; const g = S0._flatAt(x, z); S0.sub = was; const L = app.outland?.park; if (L && L.inside(x, z)) { if (g > LAKE_Y - 0.04 || L.lake(x, z) < -1) return null; out.y = LAKE_Y; out.bed = g; out.kind = 'lake'; return out; }
    if (g > WATER_Y - 0.04) return null; out.y = WATER_Y; out.bed = g; out.kind = 'sea'; return out;
  }
  deep(x, z, y = 0) { const w = this.at(x, z, y, this._w2); return w ? w.y - w.bed : 0; }

  splash(x, y, z, k = 1, vx = 0, vz = 0) {
    const P = this.app.particles; if (!P) return; const n = Math.round(10 + 26 * Math.min(2.4, k));
    for (let i = 0; i < n; i++) { const a = R() * 6.283, r = R() * 0.7 * k, u = (1.2 + R() * 2.6) * Math.sqrt(k); P.spawn(PART.DUST, x + Math.sin(a) * r, Math.max(y, 0.2) + 0.05, z + Math.cos(a) * r, { size: 0.12 + R() * 0.3 * k, grow: 0.7 * k, life: 0.5 + R() * 0.5, alpha: 0.5, vx: Math.sin(a) * u + vx * 0.2, vy: (2 + R() * 4) * Math.sqrt(k), vz: Math.cos(a) * u + vz * 0.2, drag: 0.9, gravity: 9, color: [0.84, 0.9, 0.93] }); }
    this.app.audio?.play?.(k > 1.1 ? 'splash_big' : 'splash_small', x, y, z, { gain: Math.min(1, 0.35 + k * 0.4), ref: 10 + 20 * k, wet: 0.15 });
  }

  step(dt) { this._cars(dt); this._people(dt); this._wake(dt); }

  // foam round him while he wades or swims fast
  _wake(dt) {
    const p = this.app.player, w = p.water; if (!w || p.speed < 1.2) return; const top = p.pos.y + (p.mode === 'swim' ? 1.5 : 1.2); if (top < w.y - 0.5) return;
    this._wt = (this._wt || 0) - dt; if (this._wt > 0) return; const f = Math.min(1, p.speed / 30); this._wt = 0.09 - 0.06 * f; const P = this.app.particles, rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    for (const s of [-1, 1]) P.spawn(PART.DUST, p.pos.x + rx * s * 0.35, Math.max(w.y, 0.1) + 0.05, p.pos.z + rz * s * 0.35, { size: 0.16 + 0.5 * f, grow: 0.6 + 2.4 * f, life: 0.5 + 0.5 * f, alpha: 0.2 + 0.12 * f, vx: rx * s * (0.6 + 5 * f), vy: 0.6 + 5 * f, vz: rz * s * (0.6 + 5 * f), drag: 1.2, gravity: 7, color: [0.86, 0.91, 0.94] });
  }

  // ---- cars ----
  _cars(dt) {
    const T = this.app.traffic; for (const c of T.loose) {
      if (c.mode !== M.DYN || !c.body || c.gone) { if (this.sunk.has(c)) this.sunk.delete(c); continue; } const w = this.at(c.x, c.z, c.y); if (!w || w.y - w.bed < 0.9 || c.y > Math.max(w.y + 0.2, w.kind === 'sea' && !c.offFloor ? 0.35 : -99)) continue; if (!c.offFloor) { c.offFloor = true; for (let i = 0; i < c.body.numColliders(); i++) { const k = c.body.collider(i); k.setCollisionGroups((k.collisionGroups() & 0xffff0000) | (k.collisionGroups() & 0xffff & ~GROUP_STATIC)); } } if (c.y > w.y + 0.2) continue;
      let s = this.sunk.get(c); if (!s) { this.sunk.set(c, s = { t: 0, v: c.v, lean: R() < 0.5 ? -1 : 1 }); this.splash(c.x, w.y, c.z, Math.min(3, 1 + c.v / 9), c.pv.x, c.pv.z); if (c.burnT > 0) c.burnT = -1; } s.t += dt;
      const b = c.body, v = b.linvel(), a = b.angvel(), k = Math.exp(-dt * 1.7), float = 5 + 3 * c.r, want = w.y - c.h * 0.45 - Math.max(0, s.t - float) * 0.42 + Math.sin(s.t * 1.7) * 0.05; b.setLinvel({ x: v.x * k, y: Math.max(-7, Math.min(3, (want - c.y) * 2.2)), z: v.z * k }, true); b.setAngvel({ x: a.x * k + (s.t > float ? 0.05 * dt * s.lean : 0), y: a.y * k, z: a.z * k }, true); c.pv.x = v.x * k; c.pv.z = v.z * k; c.pv.y = b.linvel().y + 9.81 * dt; c.grace = 2;
      if (c.occ?.alive && s.t > 1.6 && !s.out) { s.out = true; T.bail(c); }
      if (R() < dt * (s.t > float ? 9 : 2) && c.y + c.h > w.y - 3) this.app.particles.spawn(PART.DUST, c.x + (R() - 0.5) * 2, w.y + 0.08, c.z + (R() - 0.5) * 3, { size: 0.2, grow: 0.8, life: 0.9, alpha: 0.35, vy: 0.5, color: [0.85, 0.9, 0.93] });
      if (c.y < Math.max(w.bed + 0.1, w.y - 9)) { c.gone = true; this.sunk.delete(c); }
    }
  }

  // ---- people ----
  _people(dt) {
    const app = this.app, C = app.crowd, L = C.list, n = L.length, P = app.people;
    for (let q = Math.min(n, 1 + Math.ceil(n / 10)); q > 0; q--) {          /* a tenth of them each step */
      const ag = L[this._i = (this._i + 1) % n]; if (!ag || ag.swim || ag.raft || ag.aboard) continue;
      if (ag.state === S.DOWN) { if (ag.dead || ag.rising) continue; const w = this.at(P.px[ag.id], P.pz[ag.id], P.py[ag.id]); if (w && w.y - w.bed > 0.9 && P.py[ag.id] < w.y + 0.3) { ag.floatT = (ag.floatT || 0) + dt * 10; if (ag.floatT > 1.6) { ag.floatT = 0; if (!app.ragdolls.end(ag.id)) app.ragdolls.release(ag.id); ag.x = P.px[ag.id]; ag.z = P.pz[ag.id]; ag.y = w.y - CHEST; ag.lie = 0; ag.flung = null; ag.afloat = false; this.fall(ag, w); } } continue; }
      if (ag.state === S.HELD || ag.state === S.ARRESTED || ag.y > 0.7) continue; const w = this.at(ag.x, ag.z, ag.y); if (!w) { ag.shoreN = 0; continue; }
      if (w.y - w.bed > 1.05) this.fall(ag, w); else if (w.y - w.bed > 0.1 && (ag.state === S.WALK || ag.state === S.FLEE)) ag.shoreN = 14;
    }
    for (const ag of L) if (ag.shoreN > 0 && !ag.swim) { ag.shoreN--; const g = this._out(ag.x, ag.z); if (g) { const v = Math.max(1.2, ag.speed || 0) * 1.35 * dt; ag.x += g[0] * v; ag.z += g[1] * v; } }
    for (let i = this.swimmers.length - 1; i >= 0; i--) { const ag = this.swimmers[i]; if (this._swim(ag, dt)) continue; ag.swim = null; this.swimmers.splice(i, 1); }
  }
  // the way out of the water from here: up the slope of the bed
  _out(x, z) { const d = 1.6, a = this.deep(x + d, z) - this.deep(x - d, z), b = this.deep(x, z + d) - this.deep(x, z - d), l = Math.hypot(a, b); return l > 1e-4 ? [-a / l, -b / l] : null; }
  _shore(x, z) {
    let best = null, bd = 1e9; for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283, s = Math.sin(a), c = Math.cos(a); for (let r = 1.5; r < Math.min(bd, 340); r += r < 40 ? 1.5 : 6) if (this.deep(x + s * r, z + c * r) < 0.7) { bd = r; best = [x + s * (r + 0.9), z + c * (r + 0.9)]; break; } } return best;
  }
  fall(ag, w) {
    const app = this.app, P = app.people; if (ag.swim) return; ag.state = S.SCRIPT; ag.leaving = null; ag.dodge = null; ag.filming = false; ag.speed = 0; ag.shop = null; ag.swim = { t: 0, help: R() < 0.55, to: this._shore(ag.x, ag.z), ph: R() * 6, call: 1 + R() * 2, y: ag.y }; this.swimmers.push(ag); this.splash(ag.x, w.y, ag.z, 0.8);
    const act = ag.swim.help ? 'wave' : 'walk'; P.play(ag.id, P.hasClip(ag.id, act) ? act : 'idle_a', 0.25, {});
  }
  _swim(ag, dt) {
    const app = this.app, s = ag.swim, P = app.people; if (ag.state !== S.SCRIPT || !app.crowd.byPerson.has(ag.id)) { if (ag.state === S.HELD) { this.saved++; app.rep.report({ type: 'rescue', x: ag.x, y: 1, z: ag.z, saved: 1, method: 'water', target: 'civilian', detail: { what: 'pulled out of the water' } }); } return false; }
    s.t += dt; const w = this.at(ag.x, ag.z, ag.y); if (!w || w.y - w.bed < 0.75) return this._ashore(ag);
    s.y += (w.y - CHEST + Math.sin(s.t * 2.1 + s.ph) * 0.06 - s.y) * Math.min(1, dt * 4); ag.y = Math.max(s.y, w.bed);
    if (s.help) { const h = app.player.pos, d = Math.hypot(h.x - ag.x, h.z - ag.z); ag.yaw += Math.sin(Math.atan2(h.x - ag.x, h.z - ag.z) - ag.yaw) * dt * 2; if ((s.call -= dt) < 0) { s.call = 4 + R() * 4; if (d < 45 && app.playing) app.hud?.say?.(['Help!', 'Help! I cannot swim!', 'Over here!', 'Somebody, please!'][Math.floor(R() * 4)], 'public', 2.2, 'IN THE WATER'); this.splash(ag.x, w.y, ag.z, 0.35); } if (s.t > 26) { s.help = false; P.play(ag.id, 'walk', 0.4, {}); } return true; }
    if (!s.to) { if (s.t > 40) app.crowd.remove(ag); return s.t <= 40; } const dx = s.to[0] - ag.x, dz = s.to[1] - ag.z, d = Math.hypot(dx, dz); ag.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - ag.yaw), Math.cos(Math.atan2(dx, dz) - ag.yaw)) * Math.min(1, dt * 3); const v = 1.25 * dt; if (d < 0.5) return this._ashore(ag); ag.x += dx / d * v; ag.z += dz / d * v; if ((s.call -= dt) < 0) { s.call = 0.8; this.splash(ag.x + dx / d * 0.4, w.y, ag.z + dz / d * 0.4, 0.16); } return true;
  }
  _ashore(ag) {
    const app = this.app, P = app.people, s = ag.swim; if (s.to && app.solids.groundAt(s.to[0], s.to[1]) > ag.y + 0.4) { ag.x = s.to[0]; ag.z = s.to[1]; } ag.y = app.solids.groundAt(ag.x, ag.z); ag.speed = 0; ag.hurt = !ag.kind; ag.despawnAt = ag.despawnAt || app.time + 90;
    if (ag.b) { ag.state = S.WALK; app.crowd._nextTarget(ag); app.crowd._gait(ag, 0); } else { ag.state = S.STAND; ag.t = 60; P.play(ag.id, 'idle_a', 0.4); } return false;
  }

  // ---- what the camera sees with its eye under the surface ----
  frame(cam) {
    const c = cam.position, w = this.at(c.x, c.z, c.y), d = w ? w.y - c.y : -1, on = d > 0.02 ? 1 : 0, F = this.app.sky?.fogDensity; if (on !== this.under) { this.under = on; this.el.classList.toggle('on', !!on); if (F && !on && this._fog !== undefined) F.value = this._fog; } if (on && F) { const k = w.kind === 'sea' ? 0.035 : 0.06; if (F.value !== k) { this._fog = F.value; F.value = k; } } if (on) this.el.style.opacity = Math.min(1, 0.72 + d * 0.03).toFixed(2);
  }
}
