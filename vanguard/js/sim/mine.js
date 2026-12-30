// What is his is his. In the fortress and the penthouse he may break what he likes: no Love, no Fear, no news, no police, no Halcyon.
// The damage is real to look at: soot, broken stone, banners that come down, furniture on its side. It is put right within a few minutes,
// or at once from the throne. Nothing is ever lost by it. Hurting somebody there counts as it does anywhere else.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { HALF } from '../world/fortress.js';
import { Scars, SOOT, BROKEN } from '../gfx/scars.js';
import { item } from '../gfx/furniture.js';

const pick = a => a[Math.floor(Math.random() * a.length)], usd = n => '$' + Math.round(n).toLocaleString('en-US'), WAIT = 150, MEND = 60;          /* seconds it stays as it is, seconds the masons need */
const DRY = {
  guard: ['"That wall did nothing to you, sir."', '"I will put it down as training."', '"Shall I arrest you, or will you go quietly?"'], armorer: ['"I hammer things for a living. That was not hammering."', '"The suit is supposed to break the wall, not my nerves."'],
  trainer: ['"The dummies are over there. That was the building."', '"Good form. Wrong target."'], analyst: ['"I am marking us on the crime map."', '"One incident. Suspect: tall, has a cape, owns the place."'], scientist: ['"I had just got that balanced."', '"Fascinating. Please stop."'], medic: ['"As long as it is only the wall."', '"The wall is stable. It will live."'],
  pilot: ['"If you scratch the jet, I am walking home."', '"And people say I land hard."'], home: ['"I liked that one. The wall, I mean."', '"I will ring the plasterer. Again. We are on first-name terms."', '"You know you own that, yes?"', '"Bad day, or redecorating?"'],
};
const GASP = ['"He just... that was solid stone."', '"Is he allowed to do that?" "It is his house."', '"Did you get that? Tell me you got that."', '"I am going to stand over there. A long way over there."'];
const V = new THREE.Vector3(), ray = {};

export class Mine {
  constructor(app) { this.app = app; this.scars = new Scars(app.gfx.scene, app.tex.noise); this.marks = []; this.down = []; this.tip = []; this.move = []; this.sayT = 0; this.gaspT = 0; this.free = 0; this.t = 0; this.foe = 0; this.saved = 0; this.last = -9; }
  // which place of his a point belongs to
  at(x, y, z) {
    const f = this.app.fort, a = f?.F?.at; if (a && f.owned && f.F.tier > 0 && Math.abs(x - a.x) < HALF + 26 && Math.abs(z - a.z) < HALF + 26 && y > a.y - 130 && y < a.y + f.F.top + 40) return 'fort';
    const p = this.app.penthouse; if (p && Math.abs(x - p.x) < 40 && Math.abs(z - p.z) < 40) { const l = p.local(x, y, z); if (Math.abs(l[0]) < p.RX + 1.5 && Math.abs(l[2]) < p.RZ + 1.5 && l[1] > -2 && l[1] < 16) return 'home'; } return null;
  }
  get here() { const p = this.app.player.pos; return this.at(p.x, p.y + 0.5, p.z); }
  // up here nobody in the street below hears a thing
  hush(x, z) { const p = this.app.player.pos; return this.app.time - this.last < 0.15 && Math.hypot(x - p.x, z - p.z) < 60 && !!this.here && p.y > 25; }
  // he flew into it: from the middle of his body to the face of the wall
  bump(e) { const b = e.box, r = Math.abs(e.ny || 0) > 0.7 ? 0 : Math.min(1.7, 0.5 + e.speed / 60); return b && r ? this.strike({ box: b, nx: e.nx, ny: e.ny || 0, nz: e.nz, x: Math.abs(e.nx) > 0.6 ? (e.nx > 0 ? b.maxX : b.minX) : e.x, y: Math.abs(e.ny) > 0.6 ? (e.ny > 0 ? b.maxY : b.minY) : e.y + 0.4, z: Math.abs(e.nz) > 0.6 ? (e.nz > 0 ? b.maxZ : b.minZ) : e.z }, r, e.speed > 60 ? 'slam' : 'punch') : false; }
  // asked by the reputation before it judges a deed: is this his own business?
  own(e) { return e.type === EV.PROPERTY && (e.own || e.detail?.mine || !!this.at(e.x, e.y, e.z)); }
  // something of his was damaged by him
  report(e) { this.saved++; if (['throw', 'smash', 'grab'].includes(e.method) && e.method !== 'grab') this.near(e.x, e.y + 0.6, e.z, 0.9); if (e.method !== 'grab') this.react(e.x, e.y, e.z); return null; }

  // ---------------------------------------------------------------- damage to look at
  // a hit on a solid: hit is what the ray returned. Returns true when it was a wall or a floor of his
  strike(hit, r = 0.8, how = 'punch', by = '') {
    if (!hit || (!hit.box && !hit.ground)) return false; const { x, y, z } = hit, place = this.at(x, y, z); if (!place) return false; const app = this.app, nx = hit.nx || 0, ny = hit.ny || 0, nz = hit.nz || 0, t = hit.box?.ref?.type; if (t === 'siege' || t === 'building' && place !== 'home') return false; if (!by) this.last = app.time;
    if (by) this.foe++; const soft = t === 'decor', c = place === 'home' ? [0.62, 0.6, 0.56] : app.fort.F.look === 'tyrant' ? [0.12, 0.12, 0.13] : [0.6, 0.56, 0.5], big = Math.min(2, r);
    if (soft) this._tip(hit.box, nx, nz, how); else { const k = this._fit(hit, how === 'heat' ? r * 0.8 : r * 1.25); if (k > 0.22) this._mark(how === 'heat' ? SOOT : BROKEN, x, y, z, nx, ny, nz, k); if (how !== 'heat' && k > 0.5) this._mark(SOOT, x, y, z, nx, ny, nz, k * 0.95, 0.35); }
    if (how !== 'heat') {
      const D = app.debris, col = this._c || (this._c = new THREE.Color()); col.setRGB(c[0], c[1], c[2]); for (let i = 0, n = Math.round((soft ? 2 : 5) + big * 7); i < n; i++) D.spawn(x + nx * 0.3 + (Math.random() - 0.5) * big * 0.8, y + ny * 0.3 + (Math.random() - 0.5) * big * 0.8 * (1 - Math.abs(ny)), z + nz * 0.3 + (Math.random() - 0.5) * big * 0.8, nx * (2 + Math.random() * 5) + (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3.5 + ny * 3, nz * (2 + Math.random() * 5) + (Math.random() - 0.5) * 4, Math.random() < 0.25 && big > 0.9 ? 0.35 + Math.random() * 0.35 : 0.1 + Math.random() * 0.2, col);
      app.particles.dustBurst(x + nx * 0.4, y + ny * 0.4, z + nz * 0.4, nx * 0.6, 0.2 + ny * 0.3, nz * 0.6, big * 0.7, c); app.audio?.debris?.(x, y, z, big); this._banners(x, y, z, how === 'slam' ? 13 : 1.4 + r, how === 'slam' ? 3 : 1);
      if (how === 'slam') this._rattle(x, y, z);
    }
    if (!by) this.react(x, y, z); return true;
  }
  // a mark may not reach past the edge of what was hit
  _fit(h, r) { const b = h.box; if (!b) return r; const ax = Math.abs(h.nx) > 0.6, ay = Math.abs(h.ny) > 0.6, m = Math.min(ax ? 9 : Math.min(h.x - b.minX, b.maxX - h.x), ay ? 9 : Math.min(h.y - b.minY, b.maxY - h.y), !ax && !ay || ay ? Math.min(ay ? h.z - b.minZ : 9, ay ? b.maxZ - h.z : 9) : Math.min(h.z - b.minZ, b.maxZ - h.z)); return m < 0.18 ? 0 : Math.min(r, m * 1.7); }
  _mark(kind, x, y, z, nx, ny, nz, r, k = 1) {
    if (kind === SOOT && k === 1) for (const m of this.marks) if (m.h.kind === SOOT && m.k0 === 1 && m.t < WAIT && Math.hypot(m.h.x - x, m.h.y - y, m.h.z - z) < 0.12) { m.t = 0; return; }          /* the beam rests on one spot */
    while (this.marks.length > 300) this.scars.set(this.marks.shift().h, 0); this.marks.push({ h: this.scars.add(kind, x, y, z, nx, ny, nz, r, k), t: 0, k0: k, fort: this.at(x, y, z) === 'fort' });
  }
  // the nearest surface to a point where something came down
  near(x, y, z, r, by = '', bd = 2.6) { let best = null; const G = this.app.solids; for (const [a, b, c] of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const h = G.raycast(x, y, z, a, b, c, bd, ray); if (h && h.t < bd) { bd = h.t; best = { ...h }; } } if (best) this.strike(best, r, 'thrown', by); return !!best; }
  // heat vision: soot where it goes, glowing for a moment
  burn(h, hit) { if (!this.at(h.x, h.y, h.z)) return false; const t = hit.box?.ref?.type; if (t === 'building' && this.at(h.x, h.y, h.z) !== 'home') return false; const o = this.ray, now = this.app.time, n = [hit.nx || 0, hit.ny || 0, hit.nz || 0]; if (o && now - o.t < 0.3 && o.n.every((v, i) => Math.abs(v - n[i]) < 0.01)) { const d = Math.hypot(h.x - o.x, h.y - o.y, h.z - o.z), k = Math.min(24, Math.floor(d / 0.17)); if (d < 6) for (let i = 1; i < k; i++) { const u = i / k; this.strike({ ...hit, x: o.x + (h.x - o.x) * u, y: o.y + (h.y - o.y) * u, z: o.z + (h.z - o.z) * u }, 0.42 + Math.random() * 0.12, 'heat'); } }          /* a look that sweeps along a wall burns a line, not dots */
    this.ray = { x: h.x, y: h.y, z: h.z, n, t: now }; this.strike({ ...hit, x: h.x, y: h.y, z: h.z }, 0.42, 'heat'); const f = this.app.fort?.F; if (f?.at) this._banners(h.x, h.y, h.z, 0.5, 1, true); return true; }

  // ---- cloth: a banner that is hit comes down, and hangs again when the masons have been
  _banners(x, y, z, r, n, burnt) {
    const F = this.app.fort?.F, a = F?.at, L = this._cloths; if (!a || !L) return; for (const b of L) { if (n <= 0) return; if (b.off) continue; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - a.x - b.x, dz = z - a.z - b.z, u = Math.abs(dx * c - dz * s), w = Math.abs(dx * s + dz * c), v = a.y + b.y - y; if (Math.max(0, u - b.w / 2) > r || w > r || v < -r || v > b.h + r) continue; n--; this._fall(b, burnt); }
  }
  get _cloths() { const F = this.app.fort?.F; return F?.model?.banners?.length ? F.model.banners : F?.banners; }
  _fall(b, burnt) {
    const F = this.app.fort.F, a = F.at, P = b.mesh.geometry.attributes.position; b.off = true; b.keep = P.array.slice(b.a * 3, b.b * 3); for (let i = b.a; i < b.b; i++) P.setXYZ(i, b.x, b.y, b.z); P.needsUpdate = true;
    const g = new THREE.PlaneGeometry(b.w, b.h, 8, 14), o = new THREE.Mesh(g, b.mesh.material); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; this.app.gfx.scene.add(o); const X = a.x + b.x, Y = a.y + b.y, Z0 = a.z + b.z, nx = Math.sin(b.yaw), nz = Math.cos(b.yaw), side = this.app.solids.raycast(X + nx * 0.25, Y - 0.2, Z0 + nz * 0.25, nx, 0, nz, 1.5, ray) ? -1 : 1;
    const floor = this.app.solids.raycast(X + nx * side * 1.2, Y - b.h * 0.5, Z0 + nz * side * 1.2, 0, -1, 0, 40, ray); this.down.push({ b, o, t: 0, g0: g.attributes.position.array.slice(), x: X, y: Y, z: Z0, nx: nx * side, nz: nz * side, fy: (floor ? floor.y : a.y) + 0.05, seed: Math.random() * 9, burnt, tier: F.tier, at: a }); this.app.audio?.whoosh?.(X, Y - 1, Z0, 0.5);
  }
  _cloth(d, dt) {
    if (d.t > 3.2) return; d.t += dt; const { o, g0, b } = d, P = o.geometry.attributes.position, c = Math.cos(b.yaw), s = Math.sin(b.yaw), drop = Math.max(0.01, d.y - b.h - d.fy), T = 0.55 + Math.sqrt(drop) * 0.35, f = Math.min(1, d.t / T), e = Math.min(1, Math.max(0, (d.t - T * 0.75) / 0.9)), k = e * e * (3 - 2 * e);
    for (let i = 0; i < P.count; i++) {
      const u = g0[i * 3], v = b.h / 2 - g0[i * 3 + 1], w = Math.sin(v * 2.1 + d.seed) * 0.12 + Math.sin(u * 5 + v * 3 + d.seed * 2) * 0.07;          /* v: how far below the pole */
      const hx = u, hy = d.y - v - (drop) * f * f, hz = Math.sin(f * 5 + v * 1.6 + d.seed) * 0.35 * f * (1 - k), lx = u * 0.96 + w * 0.8, lz = 0.35 + v * 0.62 + Math.sin(u * 3 + d.seed) * 0.12, ly = d.fy + Math.abs(w) * 0.9 + Math.abs(Math.sin(v * 3.4 + u * 1.7 + d.seed)) * 0.13;
      const px = hx + (lx - hx) * k, py = Math.max(d.fy, hy + (ly - hy) * k), pz = hz + (lz - hz) * k; P.setXYZ(i, d.x + c * px + d.nx * pz, py, d.z - s * px + d.nz * pz);
    } P.needsUpdate = true; o.geometry.computeVertexNormals();
  }
  _up(d) { const { b, o } = d, F = this.app.fort?.F; o.removeFromParent(); o.geometry.dispose(); if (b.off && this._cloths?.includes(b)) { const P = b.mesh.geometry.attributes.position; P.array.set(b.keep, b.a * 3); P.needsUpdate = true; } b.off = false; b.keep = null; }

  // ---- furniture goes over, and is stood up again: it cannot be broken
  _tip(box, nx, nz, how) { const D = this.app.decor, i = D?.items.find(q => q.solid === box); if (!i || !i.g) return; const o = this.tip.find(q => q.i === i); if (o) { o.t = 0; o.v += 1.5; return; } if (how === 'heat') { return; } const it = item(i.id), tall = it.h / Math.max(0.3, Math.min(it.w, it.d)); this.tip.push({ i, t: 0, a: 0, v: 3.2, to: tall > 1.15 ? 1.5 : 0.13, x: -nx, z: -nz, h: it.h, r: Math.min(it.w, it.d) / 2 }); }
  _tips(dt, work) {
    for (const o of this.tip.slice()) { const g = o.i.g; if (!g || !this.app.decor.items.includes(o.i)) { this.tip.splice(this.tip.indexOf(o), 1); continue; } o.t += work; if (o.t < WAIT) { if (o.a < o.to) { o.v += dt * 9; o.a = Math.min(o.to, o.a + o.v * dt); } } else o.a = Math.max(0, o.a - dt * 0.9);
      const a = o.a, l = Math.hypot(o.x, o.z) || 1, ax = o.z / l, az = -o.x / l; g.quaternion.setFromAxisAngle(V.set(ax, 0, az), a).multiply(this._q0 || (this._q0 = new THREE.Quaternion())); g.quaternion.multiply(this._qy(o.i.r)); g.position.set(o.i.x + o.x / l * Math.sin(a) * o.h * 0.35, o.i.y + Math.sin(a) * o.r * 0.9, o.i.z + o.z / l * Math.sin(a) * o.h * 0.35);
      if (o.t >= WAIT && o.a <= 0) { this.app.decor._pose(o.i); g.rotation.set(0, o.i.r, 0); this.tip.splice(this.tip.indexOf(o), 1); } }
  }
  _qy(r) { return (this._qq || (this._qq = new THREE.Quaternion())).setFromAxisAngle(V.set(0, 1, 0), r); }
  _rattle(x, y, z) { const D = this.app.decor; for (const i of D?.items || []) if (i.solid && Math.hypot(i.x - x, i.z - z) < 7 && Math.abs(i.y - y) < 3) { const d = Math.hypot(i.x - x, i.z - z) || 1; this._tip(i.solid, -(i.x - x) / d, -(i.z - z) / d, 'slam'); } }

  // ---------------------------------------------------------------- who saw it
  react(x, y, z) {
    const app = this.app, F = app.fort, t = app.time, P = app.people; if (app.siege?.on) return; const near = L => (L || []).filter(a => a && !a.dead && a.state === S.SCRIPT && Math.abs(a.y - y) < 6 && Math.hypot(a.x - x, a.z - z) < 20), all = near(F?.staff);
    for (const a of all) if (['petitioner', 'patient'].includes(a.fort?.who) && a.fort.who === 'petitioner' && !this.move.some(m => m.a === a) && !a.out) { const d = Math.hypot(a.x - x, a.z - z) || 1; this.move.push({ a, t: 0, dx: (a.x - x) / d, dz: (a.z - z) / d, film: Math.random() < 0.4, x, z }); P.play(a.id, P.hasClip(a.id, 'walk') ? 'walk' : 'idle_nervous', 0.15); }
    if (all.some(a => a.fort?.who === 'petitioner') && t > this.gaspT) { this.gaspT = t + 9; const a = all.find(q => q.fort?.who === 'petitioner'); app.audio?.gasp?.(a.x, a.y + 1.5, a.z); if (Math.random() < 0.6) { app.hud.say(pick(GASP), 'public', 3, 'VISITOR'); this.sayT = Math.max(this.sayT, t + 5); } }
    if (t > this.sayT) { const s = all.find(a => DRY[a.fort?.who]), h = !s && this.at(x, y, z) === 'home' && app.staff?.s?.on?.some(q => !q.at) ? 'home' : ''; if (s || h) { this.sayT = t + 26; app.hud.say(pick(DRY[s ? s.fort.who : h]), 'public', 3.2, (s ? s.fort.who : 'your staff').toUpperCase()); } }
  }
  _back(dt) {
    const P = this.app.people, F = this.app.fort, G = this.app.solids; for (const m of this.move.slice()) { const a = m.a; m.t += dt; if (a.dead || a.state !== S.SCRIPT || !F?.staff.includes(a)) { this.move.splice(this.move.indexOf(m), 1); continue; }
      if (m.t < 0.9) { const v = 1.5 * dt, x = a.x + m.dx * v, z = a.z + m.dz * v; if (!G.boxAt(x, a.y + 1, z)) { a.x = x; a.z = z; } a.yaw = Math.atan2(m.dx, m.dz); } else if (!m.done) { m.done = true; a.yaw = Math.atan2(m.x - a.x, m.z - a.z); P.play(a.id, m.film && P.hasClip(a.id, 'film') ? 'film' : 'idle_nervous', 0.25, { time: 'random' }); } else if (m.t > 8) { this.move.splice(this.move.indexOf(m), 1); a.yaw = a.fort.yaw; F._pose(a); }
      P.place(a.id, a.x, a.y, a.z, a.yaw); }
  }

  // ---------------------------------------------------------------- putting it right
  get count() { return Math.ceil(this.marks.reduce((n, m) => n + (m.k0 !== 1 ? 0 : m.h.kind === SOOT ? 0.2 : 1), 0)) + this.down.length * 2 + this.tip.length; }
  get cost() { return (this.app.staff?.k('engineer') || 0) > 0 ? 0 : Math.min(60000, 1500 + this.count * 400); }
  // from the throne: at once
  fix() { const c = this.cost, os = this.app.phone?.os; if (!this.count) return 'There is nothing to repair.'; if (c && !os?.spend(c, 'Fortress: repairs')) return 'There is not enough money for that. It will be done in a few minutes anyway.'; const n = this.count; this.clear(); return c ? `${usd(c)}. Dust, noise, and then it is as good as new.` : `Your engineer had the stone ready. ${n > 6 ? '"I had it ready since breakfast."' : 'No charge.'}`; }
  clear() { for (const m of this.marks) this.scars.set(m.h, 0); this.marks.length = 0; for (const d of this.down) this._up(d); this.down.length = 0; for (const o of this.tip) o.t = Math.max(o.t, WAIT); }
  step(dt) {
    this.scars.clock.value = this.app.time; const F = this.app.fort?.F; if (this._at !== F?.at || this._tier !== F?.tier) { this._at = F?.at; this._tier = F?.tier; for (let i = this.marks.length - 1; i >= 0; i--) if (this.marks[i].fort) { this.scars.set(this.marks[i].h, 0); this.marks.splice(i, 1); } }          /* it stands somewhere else now, or has been built anew */
    if (!this.marks.length && !this.down.length && !this.tip.length && !this.move.length) return; this.scars.dark.value = F?.look === 'tyrant' && this.here === 'fort' ? 1 : 0;
    const work = this.app.siege?.on ? 0 : dt;          /* nobody lays stone while they are being shot at */
    for (const d of this.down.slice()) { if (d.at !== F?.at || d.tier !== F?.tier) { this._up(d); this.down.splice(this.down.indexOf(d), 1); continue; } this._cloth(d, dt); d.t += d.t > 3.2 ? work : 0; if (d.t > WAIT + 20) { this._up(d); this.down.splice(this.down.indexOf(d), 1); } }
    if (this.tip.length) this._tips(dt, work); if (this.move.length) this._back(dt); if ((this.t -= dt) > 0) return; this.t = 0.25; const q = work ? 0.25 : 0; for (let i = this.marks.length - 1; i >= 0; i--) { const m = this.marks[i]; m.t += q; if (m.t < WAIT) continue; const k = m.k0 * (1 - (m.t - WAIT) / MEND); this.scars.set(m.h, k); if (k <= 0) this.marks.splice(i, 1); }
  }
}
