// Everything the authorities send on wheels, tracks and wings: patrol cars that race in and block the street, armoured
// carriers that drop soldiers, tanks with a slow turret and a heavy gun, police, army and news helicopters, and pairs of
// jets with missiles. Each one is an ordinary vehicle of the traffic (mode SCRIPT while its crew has it), so he can
// punch, ram, burn, lift and throw it like any other. escalation.js says how much of what is wanted.
import * as THREE from 'three/webgpu';
import { vec3 } from 'three/tsl';
import { M } from './traffic.js';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { P as PART } from '../gfx/particles.js';

const E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), MX = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// speed m/s, stop distance from him, how many get out, whose side, what it does
const KIND = {
  police: { type: 'police_car', v: 23, stand: 17, doors: 2, side: 'police' },
  apc: { type: 'apc', v: 15, stand: 34, doors: 5, side: 'military', hp: 420 },
  tank: { type: 'tank', v: 11, stand: 62, doors: 0, side: 'military', hp: 900 },
  heli: { type: 'helicopter', air: true, side: 'police', paint: [0.03, 0.05, 0.13], hp: 45 },
  gunship: { type: 'helicopter', air: true, side: 'military', paint: [0.05, 0.062, 0.038], hp: 60 },
  riotvan: { type: 'apc', v: 17, stand: 26, doors: 6, side: 'riot', hp: 300, paint: [0.02, 0.032, 0.07], siren: true },
  blackcar: { type: 'apc', v: 19, stand: 30, doors: 4, side: 'strike', hp: 520, paint: [0.009, 0.0095, 0.011] },
  blackhawk: { type: 'helicopter', air: true, side: 'strike', paint: [0.008, 0.0085, 0.01], hp: 110 },
  news: { type: 'helicopter', air: true, side: 'news', paint: [0.72, 0.72, 0.7], hp: 40 },
  jet: { type: 'jet', air: true, side: 'military', hp: 50 },
  pickup: { type: 'police_car', v: 17, stand: 8, doors: 0, side: 'police' },
  errand: { type: 'sedan', v: 15, stand: -1000, doors: 0, side: 'thug', hp: 140 },          /* the family's own cars (family.js) */
  delivery: { type: 'van', v: 12, stand: 7, doors: 0, side: 'thug', hp: 150 },
  getaway: { type: 'suv', v: 26, stand: -1000, doors: 0, side: 'thug', hp: 140 },
  chaser: { type: 'police_car', v: 27, stand: 15, doors: 2, side: 'police' },
};

const K_APC = u => u.K.type === 'apc';
export class Forces {
  constructor(app) {
    this.app = app; this.units = []; this.shots = []; this.want = {}; this.hostile = false; this.t = 0; this.spawnT = 0; this.count = 0; this.lost = {};
    const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(14, 7.5, 2.6); m.fog = false; this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 1), m, 90); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.name = 'tracers'; app.gfx.scene.add(this.mesh);
    const k = new THREE.MeshStandardNodeMaterial({ color: 0xb8bab4, roughness: 0.4 }); this.rockets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 10).rotateX(Math.PI / 2), k, 12); this.rockets.count = 0; this.rockets.frustumCulled = false; this.rockets.castShadow = true; this.rockets.name = 'missiles'; app.gfx.scene.add(this.rockets);
  }
  n(kind) { let n = 0; for (const u of this.units) if (u.kind === kind && u.mode !== 'leave') n++; return n; }

  // ---------------------------------------------------------------- arriving

  _spawn(kind, at = null, goal = null) {
    const app = this.app, T = app.traffic, K = KIND[kind], p = goal || app.player.pos, u = { kind, K, mode: 'come', t: 0, shotT: 2 + Math.random() * 2, doors: K.doors, slot: this.n(kind), gy: 0, gp: 0, rot: 0 };
    if (K.air) {
      const jet = kind === 'jet', a = Math.random() * 6.283, r = jet ? 1500 : 420, c = T.make(K.type, Math.random()); if (!c) return null; if (K.paint) { const o = c.id * 64; const d = T.V.data; d[o + 16] = K.paint[0]; d[o + 17] = K.paint[1]; d[o + 18] = K.paint[2]; d[o + 19] = kind === 'gunship' ? 1.3 : 0.15; }
      c.x = p.x + Math.sin(a) * r; c.z = p.z + Math.cos(a) * r; c.y = this._floor(c.x, c.z) + (jet ? 190 : 80); c.yaw = a + Math.PI; u.c = c; u.a = a; u.v = jet ? 170 : 0; u.vx = u.vy = u.vz = 0; u.r = kind === 'news' ? 95 : kind === 'heli' ? 62 : 85 + Math.random() * 30; u.h = kind === 'news' ? 46 : kind === 'heli' ? 30 : 34; if (jet) { T.V.removePart(c.id, 'gear'); this._aimPass(u); }
    } else if (at) { const c = T.make(K.type, Math.random()); if (!c) return null; c.x = at.x; c.z = at.z; c.yaw = at.yaw; c.v = K.v * 0.8; u.c = c; u.path = [{ x: at.x + Math.sin(at.yaw) * 13, z: at.z + Math.cos(at.yaw) * 13 }];
    } else {
      const net = T.net, goal = net.nodeNear(p.x, p.z); if (!goal || Math.hypot(goal.x - p.x, goal.z - p.z) > 170) return null;
      const seen = new Map([[goal, 0]]), q = [goal], ok = []; while (q.length) { const n = q.shift(), d = seen.get(n); for (const l of Object.values(n.in)) { const o = l.a; if (!o || l.h || l.outer || seen.has(o)) continue; seen.set(o, d + l.len); if (d + l.len < 460) q.push(o); const dh = Math.hypot(o.x - p.x, o.z - p.z); if (dh > 130 && dh < 330) ok.push(o); } }
      for (let i = 0; i < 10 && ok.length; i++) { const n = ok[Math.floor(Math.random() * ok.length)]; if (this.units.some(o => Math.hypot(o.c.x - n.x, o.c.z - n.z) < 16)) continue; const f = { x: n.x, y: 1, z: n.z }; if (i < 8 && T._seen(f, 400)) continue; const c = T.make(K.type, Math.random()); if (!c) return null; c.x = n.x; c.z = n.z; u.c = c; break; } if (!u.c) return null;
      u.goal = goal; u.path = this._route(u.c.x, u.c.z, goal); if (!u.path) { T.remove(u.c); return null; } const w = u.path[Math.min(1, u.path.length - 1)]; u.c.yaw = Math.atan2(w.x - u.c.x, w.z - u.c.z); u.c.v = K.v * 0.8;
    }
    const c = u.c, list = K.side === 'thug' ? app.crimes.thugChars : (app.escalation.chars[K.side] || app.escalation.chars.police); if (K.paint && !K.air) { const d = T.V.data, o = c.id * 64; d[o + 16] = K.paint[0]; d[o + 17] = K.paint[1]; d[o + 18] = K.paint[2]; d[o + 19] = 1.12; } c.mode = M.SCRIPT; c.unit = u; c.side = K.side; c.occ = { alive: true, char: list.length ? list[Math.floor(Math.random() * list.length)] : undefined }; if (K.hp) c.hp = K.hp;
    c.px = c.x; c.py = c.y; c.pz = c.z; c.q.setFromEuler(E.set(0, c.yaw, 0, 'YXZ')); c.pq.copy(c.q); c.siren = (K.side === 'police' || !!K.siren) && !K.air; this.units.push(u); this.count++; return u;
  }
  // a patrol car for somebody in handcuffs (custody.js): it goes to him, not to Vanguard
  pickup(goal) { const u = this._spawn('pickup', null, goal); if (u) u.own = true; return u; }
  // the kerb nearest to a place: where a car would pull up, which way it points and the crossing it drives on to
  kerb(x, z, r = 60) { let best = null, bd = 1e9; for (const l of this.app.traffic.net.linksNear(x, z, r)) { if (!l.a || !l.b || l.h || l.outer) continue; const s = Math.max(12, Math.min(l.len - 14, (x - l.x0) * l.dx + (z - l.z0) * l.dz)), o = l.lw * (l.lanes.length - 0.5), kx = l.x0 + l.dx * s + l.rx * o, kz = l.z0 + l.dz * s + l.rz * o, d = Math.hypot(kx - x, kz - z); if (d < bd) { bd = d; best = { x: kx, z: kz, yaw: Math.atan2(l.dx, l.dz), b: l.b, d }; } } return best; }
  // one of the family's cars, waiting at a kerb
  errand(at, kind = 'errand') { const u = this._spawn(kind, at); if (!u) return null; const c = u.c, d = this.app.traffic.V.data, o = c.id * 64; if (kind === 'errand') { d[o + 16] = d[o + 17] = 0.006; d[o + 18] = 0.008; } u.own = true; u.mode = 'stand'; c.v = 0; u.b = at.b; return u; }
  // off it goes: to a place, or simply away
  send(u, goal) { u.path = goal ? this._route(u.b?.x ?? u.c.x, u.b?.z ?? u.c.z, goal) : null; if (!u.path) { u.path = [{ x: u.b?.x ?? u.c.x + Math.sin(u.c.yaw) * 20, z: u.b?.z ?? u.c.z + Math.cos(u.c.yaw) * 20 }]; u.kind = 'getaway'; } u.goal = goal || null; u.mode = 'come'; u.t = 0; return u; }
  delivery(goal) { const u = this._spawn('delivery', null, goal); if (u) u.own = true; return u; }
  // off, by the streets that lead away
  _away(u) { const c = u.c, net = this.app.traffic.net, p = this.app.player.pos, n = net.nodeNear(c.x, c.z); if (!n) return; u.path = [{ x: n.x, z: n.z }]; let a = n; const seen = new Set([n]); for (let k = 0; k < 9; k++) { const L = Object.values(a.out).filter(l => l.b && !l.h && !l.outer && !seen.has(l.b)).sort((x, y) => Math.hypot(y.b.x - p.x, y.b.z - p.z) - Math.hypot(x.b.x - p.x, x.b.z - p.z)); if (!L.length) break; a = L[0].b; seen.add(a); u.path.push({ x: a.x, z: a.z }); } }
  // robbers on the run: a fast car somewhere out of sight, with patrol cars behind it (troubles.js)
  getaway() { const u = this._spawn('getaway'); if (!u) return null; u.own = true; u.path = u.path.slice(0, 2); u.c.lights = 1; return u; }
  chaser(prey, i) { const c = prey.c, u = this._spawn('chaser', { x: c.x - Math.sin(c.yaw) * (13 + i * 9), z: c.z - Math.cos(c.yaw) * (13 + i * 9), yaw: c.yaw }); if (!u) return; u.own = true; u.prey = prey; u.slot = i; }
  // the next corner: straight on when possible, never back, away from him
  _onward(u) { const net = this.app.traffic.net, p = this.app.player.pos; while (u.path.length < 4) { const e = u.path[u.path.length - 1], b = u.path.length > 1 ? u.path[u.path.length - 2] : u.c, n = net.nodeNear(e.x, e.z), hx = e.x - b.x, hz = e.z - b.z, hl = Math.hypot(hx, hz) || 1, L = Object.values(n.out).filter(l => l.b && !l.h && !l.outer).map(l => { const x = l.b.x - n.x, z = l.b.z - n.z, q = Math.hypot(x, z) || 1, f = (x * hx + z * hz) / q / hl; return { l, s: (f < -0.5 ? -9 : f > 0.5 ? 0.7 : 0.25) + Math.random() + clamp((Math.hypot(l.b.x - p.x, l.b.z - p.z) < 260 ? 0.5 : 0), 0, 1) }; }).sort((a, c) => c.s - a.s); if (!L.length) break; u.path.push({ x: L[0].l.b.x, z: L[0].l.b.z }); } }
  _floor(x, z) { return Math.max(0, this.app.solids.groundAt(x, z)); }
  // road corners from (x, z) to the crossing nearest to him
  _route(x, z, goal = null) {
    const net = this.app.traffic.net, p = goal || this.app.player.pos, a = net.nodeNear(x, z); let g = net.nodeNear(p.x, p.z), kerb = null;
    if (goal) { let bl = 30; for (const l of net.linksNear(p.x, p.z, 60)) { if (!l.a || !l.b || l.h || l.outer) continue; const q = Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) || 1, ux = (l.b.x - l.a.x) / q, uz = (l.b.z - l.a.z) / q, s = Math.max(9, Math.min(q - 9, (p.x - l.a.x) * ux + (p.z - l.a.z) * uz)), d = Math.hypot(l.a.x + ux * s - p.x, l.a.z + uz * s - p.z); if (d < bl) { bl = d; g = l.a; kerb = { x: l.a.x + ux * s, z: l.a.z + uz * s }; } } }          /* the stretch of street he is on, and the spot on it nearest to him */
    if (!a || !g) return null;
    const from = new Map([[a, null]]), q = [a]; while (q.length && !from.has(g)) { const n = q.shift(); for (const l of Object.values(n.out)) if (l.b && !l.h && !l.outer && !from.has(l.b)) { from.set(l.b, n); q.push(l.b); } } if (!from.has(g)) return null;
    const out = []; for (let n = g; n; n = from.get(n)) out.unshift({ x: n.x, z: n.z });
    if (goal) { if (kerb) out.push(kerb); return out; }
    const l = p.x - g.x, m = p.z - g.z; if (Math.abs(l) < 10 && Math.abs(m) > 14) out.push({ x: g.x, z: p.z }); else if (Math.abs(m) < 7 && Math.abs(l) > 14) out.push({ x: p.x, z: g.z }); return out;
  }

  // ---------------------------------------------------------------- driving

  _drive(u, dt) {
    const app = this.app, c = u.c, K = u.K, T = app.traffic, q = u.prey?.c, chase = q && !q.dead && q.mode === M.SCRIPT, p = q && !q.dead ? q : u.goal || app.player.pos; if (u.kind === 'getaway' && u.own) this._onward(u); if (chase) { const e = u.path[u.path.length - 1]; if (Math.hypot(e.x - q.x, e.z - q.z) > 9) u.path.push({ x: q.x, z: q.z }); if (u.path.length > 60) u.path.shift(); } let w = u.path[0]; while (u.path.length > 1 && (Math.hypot(w.x - c.x, w.z - c.z) < 7 + c.v * 0.35 || Math.hypot(u.path[1].x - c.x, u.path[1].z - c.z) < Math.hypot(u.path[1].x - w.x, u.path[1].z - w.z) - 3)) { u.path.shift(); w = u.path[0]; }
    const d = Math.hypot(w.x - c.x, w.z - c.z), dh = Math.hypot(p.x - c.x, p.z - c.z), da = clamp(turn(c.yaw, Math.atan2(w.x - c.x, w.z - c.z)) + (u.dodge || 0), -3, 3), stand = K.stand + (u.slot % 4) * (K.v > 20 ? 6 : 10), clear = u.mode !== 'leave' && dh < stand + 30 && app.solids.clear(c.x, 2, c.z, p.x, Math.min(p.y, 40) + 1, p.z);
    let vt = Math.min(K.v, Math.abs(da) > 0.35 ? K.v * 0.36 : 99); if (u.path.length === 1) vt = Math.min(vt, Math.sqrt(2 * 5 * Math.max(0, d - 5))); if (clear) vt = Math.min(vt, chase ? q.v + (dh - stand) * 0.5 : Math.sqrt(2 * (u.own ? 11 : 6) * Math.max(0, dh - stand)));
    if (u.slow !== undefined && this.t < u.slowT) vt = Math.min(vt, u.slow);
    // nose to tail, never into another of theirs
    for (const o of this.units) if (o !== u && !o.K.air && o.c.mode === M.SCRIPT && u.kind !== 'getaway' && !(u.mode === 'leave' && u.t > 2 && o.mode === 'stand')) {          /* on the way out it steers round a parked one */ T.toLocal(c, o.c.x, o.c.y, o.c.z, A); const g = A.z - c.z1 + o.c.z0; if (g > -1 && g < 14 && Math.abs(A.x) < c.hw + o.c.hw + 0.3) vt = Math.min(vt, Math.max(0, (g - 2) * 1.2)); }
    c.acc = clamp((vt - c.v) * 3, u.own ? -15 : -8, K.v > 20 ? 5 : 2.2); c.v = Math.max(0, c.v + c.acc * dt); const st = clamp(da * 1.8, -0.6, 0.6); c.steer += (st - c.steer) * Math.min(1, dt * 7); const rate = K.type === 'tank' ? clamp(da * 2, -0.9, 0.9) * Math.min(1, 0.3 + c.v / 5) : c.v * Math.tan(c.steer) / (c.wb || 2.8); c.yaw += clamp(rate, -1.6, 1.6) * dt;
    if (c.v < 0.25 && vt < 0.3 && !chase && u.mode !== 'leave' && u.kind !== 'getaway') { u.mode = 'stand'; u.t = 0; u.side = Math.random() < 0.5 ? -1 : 1; c.v = 0; }
    this._ground(u, dt, clamp(rate, -1.6, 1.6)); this._ahead(u, dt);
  }
  _ground(u, dt, rate) {
    const c = u.c, S0 = this.app.solids; c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.spin = (c.spin + c.v * dt / c.R) % 6.28318; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = S0.groundAt(c.x + fx * c.fz, c.z + fz * c.fz), b = S0.groundAt(c.x + fx * c.rz, c.z + fz * c.rz), y = Math.min(0.3, (a + b) / 2);
    c.y += (y - c.y) * Math.min(1, dt * 9); const soft = u.K.v > 20 ? 1 : 0.5; c.pitch += (clamp(-c.acc * 0.006 * soft, -0.04, 0.05) - Math.atan2(clamp(a - b, -0.3, 0.3), c.wb || 5) - c.pitch) * Math.min(1, dt * 6); c.roll += (clamp(rate * c.v * 0.009 * soft, -0.05, 0.05) - c.roll) * Math.min(1, dt * 5); c.q.setFromEuler(E.set(c.pitch, c.yaw, c.roll, 'YXZ'));
  }
  // traffic pulls over for the siren; whatever does not is pushed aside or crushed. People get out of the way.
  _ahead(u, dt) {
    const app = this.app, c = u.c, T = app.traffic; if ((u.ah = (u.ah || 0) - dt) > 0 || c.v < 0.5) return; u.ah = 0.05;
    const look = 7 + c.v * 1.3; let dg = 0, near = 1e9; for (const o of T.cars) { if (o === c || (o.unit && o.mode === M.SCRIPT && !(u.mode === 'leave' && o.unit.mode === 'stand')) || Math.abs(o.x - c.x) > 44 || Math.abs(o.z - c.z) > 44 || o.mode === M.HELD) continue; T.toLocal(c, o.x, o.y, o.z, A); if (o.mode === M.DRIVE && A.z > -12 && A.z < 42 && Math.abs(A.x) < 14) { o.pull = 1.4; o.halt = Math.abs(Math.sin(o.yaw - c.yaw)) > 0.6 || A.z > 20 && o.v < 3; }
      const oz = Math.abs(Math.cos(o.yaw - c.yaw)) * (o.z1 - o.z0) / 2 + Math.abs(Math.sin(o.yaw - c.yaw)) * o.hw, ox = Math.abs(Math.sin(o.yaw - c.yaw)) * (o.z1 - o.z0) / 2 + Math.abs(Math.cos(o.yaw - c.yaw)) * o.hw, gap = A.z - oz - c.z1, room = Math.abs(A.x) - ox - c.hw; if (u.kind !== 'tank' && gap > -4 && gap < look && gap < near && room < 0.45 && o.y < 2) { near = gap; dg = -(Math.sign(A.x) || 1) * clamp((0.7 - room) / Math.max(4, gap + 3), 0, 0.5); if (gap < 2 + c.v * 0.55 && gap > -1) { u.slow = Math.max(3.2, gap * 1.4); u.slowT = this.t + 0.15; } }
      if (Math.abs(A.x) < 7 && A.z > -6 && A.z < 10 && !o.unit && T._touch(c, o, 0.05)) { const b = T.free(o), k = c.big ? 1 : 0.45, side = Math.sign(A.x) || 1, vx = Math.sin(c.yaw) * c.v, vz = Math.cos(c.yaw) * c.v, m = o.mass; b.applyImpulse({ x: (vx * 0.6 + Math.cos(c.yaw) * side * 3) * m * k, y: 0.8 * m * k, z: (vz * 0.6 - Math.sin(c.yaw) * side * 3) * m * k }, true); o.pv = b.linvel(); o.grace = 2; if (c.v > 4) T.damage(o, (c.x + o.x) / 2, 0.8, (c.z + o.z) / 2, c.big ? 13 : 5, null); if (u.kind === 'tank') T.V.dent(o.id, 0, o.h, 0, 0.35); c.v *= c.big ? 0.94 : 0.75; } }
    u.dodge = (u.dodge || 0) + (dg - (u.dodge || 0)) * 0.35;
    for (const ag of app.crowd.around(c.x + Math.sin(c.yaw) * 7, c.z + Math.cos(c.yaw) * 7, 9)) { if (ag.kind || (ag.state !== S.WALK && ag.state !== S.STAND && ag.state !== S.WATCH)) continue; T.toLocal(c, ag.x, ag.y, ag.z, A); if (Math.abs(A.x) < c.hw + 0.9 && A.z > 0) { ag.fx = c.x; ag.fz = c.z; app.crowd._flee(ag, 1, 0); } }
  }
  _stand(u, dt) {
    const app = this.app, c = u.c, p = app.player.pos, d = Math.hypot(p.x - c.x, p.z - c.z); c.steer *= 1 - dt * 2; c.acc = 0; c.pitch *= 1 - Math.min(1, dt * 4); c.roll *= 1 - Math.min(1, dt * 4); c.q.setFromEuler(E.set(c.pitch, c.yaw, c.roll, 'YXZ'));
    // he has moved on: after him
    if (!u.own && d > u.K.stand + 62 && p.y < 45 && app.player.speed < 60) { u.far = (u.far || 0) + dt; if (u.far > 2.5) { const r = this._route(c.x, c.z); u.far = 0; if (r) { u.path = r; u.mode = 'come'; u.t = 0; } } } else u.far = 0;
  }
  // where the next man gets out: { x, z } or null
  door(side) {
    const p = this.app.player.pos; for (const u of this.units) { if (u.doors <= 0 || u.K.side !== side || u.mode !== 'stand' || u.t < 0.5 || Math.hypot(u.c.x - p.x, u.c.z - p.z) > 110) continue; const c = u.c, k = u.doors--, s = k % 2 ? 1 : -1; if (K_APC(u)) A.set((k % 2 ? 0.5 : -0.5), 0, c.z0 - 0.7 - (k >> 1) * 0.5); else A.set(s * (c.hw + 0.5), 0, 0.4); A.applyQuaternion(c.q); const x = c.x + A.x, z = c.z + A.z; if (this.app.solids.boxAt(x, 1.2, z)) continue; return { x, z, u }; } return null;
  }

  // ---------------------------------------------------------------- in the air

  _hover(u, dt) {
    const app = this.app, c = u.c, p = app.player.pos, T = app.traffic; if (u.mode === 'leave') { u.r += dt * 30; u.h += dt * 6; } u.a += dt * (u.kind === 'gunship' || u.kind === 'blackhawk' ? 0.16 : u.kind === 'news' ? 0.1 : 0.2) * (u.slot % 2 ? -1 : 1);
    // a place to hang in the air: open sky between the houses, with him in view
    if (u.mode !== 'leave' && (u.gt = (u.gt || 0) - dt) <= 0) { u.gt = 2.5 + Math.random(); let best = null, bs = 1e9; const h = p.y + u.h * (0.7 + Math.random() * 0.6); for (let i = 0; i < 14; i++) { const g = i === 0 && u.g ? u.g : (() => { const a = Math.random() * 6.283, r = u.r * (0.5 + Math.random() * 0.8); return { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r, y: h }; })(), dg = Math.hypot(g.x - p.x, g.z - p.z); if (dg < 26 || dg > u.r * 1.5) continue; g.y = Math.max(h, this._floor(g.x, g.z) + 16); let s = Math.hypot(g.x - c.x, g.z - c.z) * 0.6 + Math.random() * 12; for (const [a, b] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) if (this._roof(g.x + a, g.z + b) > g.y - 7) s += 90; if (!app.solids.clear(g.x, g.y, g.z, p.x, p.y + 1.5, p.z)) s += 160; for (const o of this.units) if (o !== u && o.g && Math.hypot(o.g.x - g.x, o.g.z - g.z) < 24) s += 120; if (s < bs) { bs = s; best = g; } } if (best) u.g = best; }
    const tx = u.g && u.mode !== 'leave' ? u.g.x + Math.sin(u.a * 2.3) * 2.5 : p.x + Math.sin(u.a) * u.r, tz = u.g && u.mode !== 'leave' ? u.g.z + Math.cos(u.a * 1.9) * 2.5 : p.z + Math.cos(u.a) * u.r; if ((u.fl = (u.fl || 0) - dt) <= 0) { u.fl = 0.3; let top = this._floor(c.x, c.z); for (const [ax, az] of [[0, 0], [u.vx * 1.6, u.vz * 1.6], [u.vx * 3, u.vz * 3], [9, 0], [-9, 0], [0, 9], [0, -9]]) top = Math.max(top, this._roof(c.x + ax, c.z + az)); u.top = top; }
    if (u.g && (u.ct = (u.ct || 0) - dt) <= 0) { u.ct = 0.4; u.direct = Math.hypot(tx - c.x, tz - c.z) < 11 || app.solids.clear(c.x, c.y - 2, c.z, tx, u.g.y - 2, tz); }
    const ty = u.g && u.direct && u.mode !== 'leave' ? u.g.y + Math.sin(this.t * 0.7 + u.slot) * 0.8 : Math.max(p.y + u.h, (u.top || 0) + 17), ax = clamp((tx - c.x) * 0.35 - u.vx * 0.9, -9, 9), az = clamp((tz - c.z) * 0.35 - u.vz * 0.9, -9, 9); u.vx += ax * dt; u.vz += az * dt; const sp = Math.hypot(u.vx, u.vz), mx = 62; if (sp > mx) { u.vx *= mx / sp; u.vz *= mx / sp; } u.vy += clamp((ty - c.y) * 0.8 - u.vy * 1.4, -9, 14) * dt; if (u.vy < -13) u.vy = -13; c.x += u.vx * dt; c.y += u.vy * dt; c.z += u.vz * dt;
    const fast = sp > 30, face = fast ? Math.atan2(u.vx, u.vz) : Math.atan2(p.x - c.x, p.z - c.z) + (u.kind === 'news' ? 0.9 : 0); u.yr = (u.yr || 0) + (clamp(turn(c.yaw, face) * 1.6, -1.1, 1.1) - (u.yr || 0)) * Math.min(1, dt * 3); c.yaw += u.yr * dt; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    c.pitch += (clamp((ax * fx + az * fz) * 0.035 + (u.vx * fx + u.vz * fz) * 0.004, -0.4, 0.4) - c.pitch) * Math.min(1, dt * 2.5); c.roll += (clamp(-(ax * fz - az * fx) * 0.035, -0.4, 0.4) - c.roll) * Math.min(1, dt * 2.5); c.q.setFromEuler(E.set(c.pitch, c.yaw, c.roll, 'YXZ')); c.v = sp;
    if ((u.kind === 'gunship' || u.kind === 'blackhawk') && this.hostile && u.mode !== 'leave' && Math.abs(turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z))) < 0.35) this._gun(u, dt, 150, 12, 0.05);
  }
  _roof(x, z) { const h = this._ray || (this._ray = {}), r = this.app.solids.raycast(x, 420, z, 0, -1, 0, 430, h); return r ? r.y : 0; }
  _aimPass(u) { const p = this.app.player.pos, c = u.c, off = (u.slot % 2 ? 1 : -1) * (26 + Math.random() * 30), a = Math.atan2(p.x - c.x, p.z - c.z); u.tx = p.x + Math.cos(a) * off + Math.sin(a) * 1700; u.tz = p.z - Math.sin(a) * off + Math.cos(a) * 1700; u.fired = false; u.passed = false; }
  _jet(u, dt) {
    const app = this.app, c = u.c, p = app.player.pos, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), want = Math.atan2(u.tx - c.x, u.tz - c.z), da = turn(c.yaw, want), rate = clamp(da * 0.9, -0.34, 0.34); c.yaw += rate * dt; u.v += (225 - Math.abs(rate) * 160 - u.v) * dt * 0.6; const lead = c.y; let top = 0; if ((u.fl = (u.fl || 0) - dt) <= 0) { u.fl = 0.12; for (const s of [0, 160, 330, 500]) top = Math.max(top, this._roof(c.x + Math.sin(c.yaw) * s, c.z + Math.cos(c.yaw) * s)); u.top = Math.max(top, (u.top || 0) - 30); }
    const ty = Math.max(p.y + 26, (u.top || 0) + 45, this._floor(c.x, c.z) + 110); u.vy += (clamp((ty - c.y) * 0.5, -40, 60) - u.vy) * Math.min(1, dt * 1.1); c.x += Math.sin(c.yaw) * u.v * dt; c.z += Math.cos(c.yaw) * u.v * dt; c.y += u.vy * dt; void lead;
    c.pitch = -Math.atan2(u.vy, u.v); c.roll += (clamp(-rate * 3.6, -1.25, 1.25) - c.roll) * Math.min(1, dt * 2.5); c.q.setFromEuler(E.set(c.pitch, c.yaw, c.roll, 'YXZ')); c.v = u.v;
    const front = Math.abs(turn(c.yaw, Math.atan2(dx, dz))); if (!u.fired && this.hostile && d < 900 && d > 260 && front < 0.4 && u.mode !== 'leave') { u.fired = true; this._missile(c.x, c.y - 1.2, c.z, Math.sin(c.yaw) * u.v, u.vy, Math.cos(c.yaw) * u.v, u); }
    if (!u.passed && d < 240) { u.passed = true; app.audio?.play?.('jet_flyby', c.x, c.y, c.z, { gain: 1, ref: 120, wet: 0.35 }) || app.audio?.whoosh?.(c.x, c.y, c.z, 2); app.cam.addShake(0.35); } if (u.passed && d > 1500 && u.mode !== 'leave') this._aimPass(u);
  }

  // ---------------------------------------------------------------- shooting

  _muzzle(u, f = 1) { const c = u.c, t = c.t.turret, q = Q.setFromAxisAngle(A.set(0, 1, 0), u.gy); if (u.K.air) return B.set(0.7 * (u.alt = -(u.alt || 1)), 0.7, 1.6).applyQuaternion(c.q).add(A.set(c.x, c.y, c.z)); const len = u.kind === 'tank' ? 6.2 : 3; B.set(0, (c.t.info.nodes.gun?.[1] || 2) - t[1] + Math.sin(u.gp) * len * f, Math.cos(u.gp) * len * f).applyQuaternion(q); B.x += t[0]; B.y += t[1]; B.z += t[2]; return B.applyQuaternion(c.q).add(A.set(c.x, c.y, c.z)); }
  // turn turret and barrel on to him; true when they bear
  _train(u, dt, slew) {
    const c = u.c, p = this.app.player, t = c.t.turret, L = this.app.traffic.toLocal(c, p.pos.x, p.pos.y + 1.1, p.pos.z, A), dy = L.y - t[1] - 0.4, dh = Math.hypot(L.x - t[0], L.z - t[2]), wy = Math.atan2(L.x - t[0], L.z - t[2]), wp = clamp(Math.atan2(dy, dh), -0.12, u.kind === 'tank' ? 0.42 : 1.1), ey = turn(u.gy, wy); u.gy += clamp(ey, -slew * dt, slew * dt); u.gp += clamp(wp - u.gp, -slew * dt, slew * dt); this.app.traffic.V.aim(c.id, u.gy, u.gp); return Math.abs(ey) < 0.06 && Math.abs(Math.atan2(dy, dh) - u.gp) < 0.07;
  }
  _gun(u, dt, range, rate, spread) {
    const app = this.app, p = app.player, c = u.c; u.shotT -= dt; if (u.shotT > 0) return; const d = Math.hypot(p.pos.x - c.x, p.pos.y - c.y, p.pos.z - c.z); if (d > range) return;
    if (!u.burst) { if (!app.solids.clear(c.x, c.y + (u.K.air ? -0.5 : 2.8), c.z, p.pos.x, p.pos.y + 1.2, p.pos.z)) { u.shotT = 0.5; return; } u.burst = 8 + Math.floor(Math.random() * 8); app.audio?.play?.('mg_heavy', c.x, c.y, c.z, { gain: 0.9, ref: 22, wet: 0.3 }); }
    u.shotT = 1 / rate; if (--u.burst === 0) { u.shotT = 1.4 + Math.random() * 1.8; return; } const m = this._muzzle(u); this._fire(m, p, spread, d); if (u.burst % 3 === 0) app.audio?.shot(m.x, m.y, m.z, 'rifle');
  }
  _fire(m, p, spread, d) {
    this.app.hud?.threat(m.x, m.y, m.z); const q0 = this.app.skills?.decoy(); if (q0) { if (q0.off) spread = spread * 6 + 0.08; else p = { pos: q0, vel: { x: 0, y: 0, z: 0 } }; }          /* a copy of him, or a man too fast for the gunner */
    const j = () => (Math.random() - 0.5) * 2 * spread * d, tx = p.pos.x + p.vel.x * d / 700 + j(), ty = p.pos.y + 1.1 + p.vel.y * d / 700 + j(), tz = p.pos.z + p.vel.z * d / 700 + j(), dx = tx - m.x, dy = ty - m.y, dz = tz - m.z, l = Math.hypot(dx, dy, dz) || 1; if (this.shots.length > 85) return; this.shots.push({ k: 0, x: m.x, y: m.y, z: m.z, vx: dx / l * 700, vy: dy / l * 700, vz: dz / l * 700, t: 0, life: 0.7, len: 7 });
    this.app.particles.spawn(PART.FIRE, m.x, m.y, m.z, { size: 0.55, life: 0.05, grow: 2 });
  }
  _cannon(u) {
    const app = this.app, m = this._muzzle(u).clone(), p = app.player, d = Math.hypot(p.pos.x - m.x, p.pos.y - m.y, p.pos.z - m.z) || 1, j = () => (Math.random() - 0.5) * 0.016 * d, dx = p.pos.x + p.vel.x * d / 420 + j() - m.x, dy = p.pos.y + 1 + p.vel.y * d / 420 + j() * 0.6 - m.y, dz = p.pos.z + p.vel.z * d / 420 + j() - m.z, l = Math.hypot(dx, dy, dz) || 1, c = u.c;
    app.hud?.threat(m.x, m.y, m.z, true); this.shots.push({ k: 1, x: m.x, y: m.y, z: m.z, vx: dx / l * 420, vy: dy / l * 420, vz: dz / l * 420, t: 0, life: 2, len: 5, u }); for (let i = 0; i < 10; i++) { const f = i / 10; app.particles.spawn(PART.FIRE, m.x + dx / l * f * 3, m.y + dy / l * f * 3, m.z + dz / l * f * 3, { vx: dx / l * 14 * f, vy: dy / l * 14 * f, vz: dz / l * 14 * f, size: 1.5 - f * 0.7, life: 0.12 + f * 0.06, grow: 3 }); app.particles.spawn(PART.SMOKE, m.x + dx / l * f * 2, m.y + dy / l * f * 2, m.z + dz / l * f * 2, { vx: dx / l * 12 * f + (Math.random() - 0.5) * 3, vy: 0.6, vz: dz / l * 12 * f + (Math.random() - 0.5) * 3, size: 0.9, grow: 1.9, life: 2.6, alpha: 0.4, color: [0.45, 0.44, 0.42], drag: 2.4 }); }
    app.particles.dustBurst(c.x, 0.3, c.z, 0, 0.4, 0, 0.9, [0.5, 0.48, 0.44]); c.pitch -= 0.035; if (!(app.audio?.play?.('tank_shot', m.x, m.y, m.z, { gain: 1, ref: 45, wet: 0.45 }))) app.audio?.shot(m.x, m.y, m.z, 'cannon'); app.cam.addShake(clamp(0.7 - d / 160, 0.05, 0.6)); app.crowd.alarm(c.x, c.z, 60, 2);
  }
  _missile(x, y, z, vx, vy, vz, u) { this.app.hud?.threat(x, y, z, true); this.shots.push({ k: 2, x, y, z, vx, vy, vz, t: 0, life: 7, u, tr: 0 }); this.app.audio?.play?.('missile', x, y, z, { gain: 1, ref: 60, wet: 0.3 }); }

  // what a shell or a rocket does where it lands
  blast(x, y, z, size, hit, dir) {
    const app = this.app, P = app.particles, p = app.player; for (let i = 0; i < 16 * size; i++) { const a = Math.random() * 6.283, r = Math.random(); P.spawn(PART.FIRE, x + Math.cos(a) * r, y + Math.random(), z + Math.sin(a) * r, { vx: Math.cos(a) * 9 * r, vy: 1 + Math.random() * 7, vz: Math.sin(a) * 9 * r, size: 1.1 + Math.random() * 1.5 * size, grow: 2.6, life: 0.3 + Math.random() * 0.4, drag: 2.5, gravity: -2 }); } for (let i = 0; i < 8 * size; i++) P.spawn(PART.SMOKE, x + (Math.random() - 0.5) * 2, y + Math.random(), z + (Math.random() - 0.5) * 2, { vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 4, vz: (Math.random() - 0.5) * 6, size: 1.7, grow: 2.2, life: 3 + Math.random() * 3, color: [0.09, 0.085, 0.08], alpha: 0.7, drag: 0.9, gravity: -0.4 });
    P.sparks(x, y, z, 0, 0.6, 0, 20); app.audio?.explosion?.(x, y, z, 0.8 * size); const dp = Math.hypot(p.pos.x - x, p.pos.y + 1 - y, p.pos.z - z), gk = hit || dp < 5 * size ? app.guard.soak(hit ? 16 : 7) : 1; app.cam.addShake(clamp(1.1 - dp / 50, 0, 1));
    if (dp < 5 * size && !hit) { const k = 1 - dp / (5 * size); this._shove((p.pos.x - x) / (dp || 1), 0.3, (p.pos.z - z) / (dp || 1), 14 * k * size * gk, 0.35 * k * gk); } if (hit) this._shove(dir.x, dir.y + 0.15, dir.z, 26 * size * gk, 0.6 * gk);
    if (y < 5) { const g = this._floor(x, z); app.decals.add(1, x, z, 2.6 * size, 0.9); app.props.blast(x, g, z, 6 * size, 0.7, {}); app.debris.blast?.(x, g, z, 6 * size, 6); for (const ag of app.crowd.around(x, z, 6 * size)) { if (ag.state === S.DOWN || ag.state === S.HELD || Math.abs(ag.y - y) > 4) continue; const dx = ag.x - x, dz = ag.z - z, d = Math.hypot(dx, dz) || 0.1; app.crowd.knock(ag, dx / d * 9, 5, dz / d * 9, { dead: d < 2.6 * size, spin: 5 }); } app.crowd.alarm(x, z, 60, 2); }
  }
  _shove(x, y, z, v, st) { const p = this.app.player; if (['plane', 'big'].includes(this.app.powers.held?.kind)) return; { const T = this.app.progress.k.tough; v *= 0.4 + 0.6 * T; st *= T; if (p.mode === 'ground' && this.app.skills?.has('tough', 7)) v = Math.min(v, 11); } if (p.mode === 'ground' && v > 12) { p.mode = 'air'; p.onGround = false; } p.vel.x += x * v; p.vel.y += y * v; p.vel.z += z * v; p.stagger = Math.max(p.stagger, st); this.app.hero.flinch?.(0.4); this.shoved = (this.shoved || 0) + 1; }

  _shots(dt) {
    const app = this.app, p = app.player, H = this._h || (this._h = {}); for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; if (app.skills?.flying(s)) { this.shots.splice(i, 1); continue; } if (s.t > s.life) { if (s.k === 2) this.blast(s.x, s.y, s.z, 1, false); this.shots.splice(i, 1); continue; }
      if (s.k === 2 && !s.back && !app.skills?.decoy()?.off) { const dx = p.pos.x - s.x, dy = p.pos.y + 1 - s.y, dz = p.pos.z - s.z, d = Math.hypot(dx, dy, dz) || 1, v = Math.min(330, Math.hypot(s.vx, s.vy, s.vz) + 140 * dt), k = Math.min(1, dt * (d < 60 ? 1.1 : 2.4)); let nx = s.vx / v, ny = s.vy / v, nz = s.vz / v; nx += (dx / d - nx) * k; ny += (dy / d - ny) * k; nz += (dz / d - nz) * k; const l = Math.hypot(nx, ny, nz) || 1; s.vx = nx / l * v; s.vy = ny / l * v; s.vz = nz / l * v; for (let q = 0; q < 3; q++) app.particles.spawn(PART.SMOKE, s.x - s.vx * dt * q / 3, s.y - s.vy * dt * q / 3, s.z - s.vz * dt * q / 3, { size: 0.5, grow: 1.1, life: 2.2, alpha: 0.5, color: [0.7, 0.7, 0.7], drag: 1 }); app.particles.spawn(PART.FIRE, s.x, s.y, s.z, { size: 0.9, life: 0.07 }); }
      const v = Math.hypot(s.vx, s.vy, s.vz), step = v * dt, dx = s.vx / v, dy = s.vy / v, dz = s.vz / v, ex = p.pos.x - s.x, ey = p.pos.y + 1.05 - s.y, ez = p.pos.z - s.z, t = clamp(ex * dx + ey * dy + ez * dz, 0, step), miss = Math.hypot(ex - dx * t, ey - dy * t, ez - dz * t), r = s.k === 0 ? 0.55 : s.k === 1 ? 0.9 : 2;
      const w = app.solids.raycast(s.x, s.y, s.z, dx, dy, dz, step, H); let T = null; if (s.k && !w) T = app.traffic.rayHit(s.x, s.y, s.z, dx, dy, dz, step, this._h2 || (this._h2 = {})); if (T && s.u && T === s.u.c && !s.back) T = null; if (s.k && !s.back && miss < r && app.guard.on && app.skills?.has('tough', 8)) { s.back = true; s.x = p.pos.x - dx * 2; s.y = p.pos.y + 1.2; s.z = p.pos.z - dz * 2; const o = s.u?.c && !s.u.c.dead ? s.u.c : null, bx = o ? o.x - s.x : -dx, by = o ? o.y + 1 - s.y : -dy, bz = o ? o.z - s.z : -dz, bl = Math.hypot(bx, by, bz) || 1, bv = Math.max(v, 260); s.vx = bx / bl * bv; s.vy = by / bl * bv; s.vz = bz / bl * bv; s.t = 0; app.guard.soak(6); app.particles.sparks(p.pos.x - dx, p.pos.y + 1.2, p.pos.z - dz, -dx, 0.3, -dz, 26, [1, 0.8, 0.5]); app.audio?.play?.('hit_metal', p.pos.x, p.pos.y + 1, p.pos.z, { gain: 1, ref: 20 }); app.cam.addShake(0.4); continue; }
      if (miss < r && !s.back && (!w || w.t > t)) { const x = s.x + dx * t, y = s.y + dy * t, z = s.z + dz * t; if (s.k === 0) { app.particles.sparks(x, y, z, -dx, -dy + 0.3, -dz, 4, [1, 0.72, 0.35]); if (Math.random() < 0.3) app.audio?.ricochet(x, y, z); app.skills?.felt(); } else this.blast(x - dx, y - dy, z - dz, s.k === 1 ? 1.1 : 1.5, true, { x: dx, y: dy, z: dz }); this.shots.splice(i, 1); continue; }
      if (T) { const h = this._h2; this.blast(h.x, h.y, h.z, 1.2, false); app.traffic.hurt(T, s.back ? 420 : 160, s.back ? 'hero' : 'army'); this.shots.splice(i, 1); continue; }
      if (w) { if (s.k === 0) { app.particles.sparks(w.x, w.y, w.z, w.nx, w.ny, w.nz, 3); if (Math.random() < 0.35) app.particles.dustBurst(w.x, w.y, w.z, w.nx, w.ny, w.nz, 0.25); } else { this.blast(w.x + w.nx * 0.5, w.y + w.ny * 0.5, w.z + w.nz * 0.5, s.k === 1 ? 1.1 : 1.6, false); if (w.box?.ref?.type === 'building') app.destruction.wallHit(w.box, w.x, w.y, w.z, w.nx, 0, w.nz, { radius: s.k === 1 ? 2 : 2.9, depth: 1.1, shatter: 6, vel: { x: dx * 30, y: dy * 30, z: dz * 30 } }); else if (w.ground) app.destruction.groundHit?.(w.x, w.y, w.z, 0.9); } this.shots.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    }
  }

  // ---------------------------------------------------------------- every step

  step(dt) {
    const app = this.app, T = app.traffic, p = app.player.pos; this.t += dt; this.spawnT -= dt; if (!this._snd && app.audio?.around) { this._snd = true; app.audio.around.sources.push((W, cp) => this._sounds(W, cp)); }
    if (this.spawnT <= 0) { this.spawnT = 0.7; for (const k of ['police', 'riotvan', 'news', 'heli', 'blackhawk', 'apc', 'blackcar', 'tank', 'gunship', 'jet']) if (this.n(k) < (this.want[k] || 0) && (this.lost[k] || 0) < this.t) { this._spawn(k); break; } }
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i], c = u.c; u.t += dt; if (c.dead) { this.units.splice(i, 1); continue; }
      if (c.mode !== M.SCRIPT || !c.occ || c.burnT >= 0) {                                          // out of action
        if (!u.out) { u.out = true; c.siren = false; this.lost[u.kind] = this.t + (u.kind === 'police' ? 7 : 16); if (c.by === 'hero' && u.K.side !== 'news' && u.K.side !== 'thug') app.rep.report({ type: u.K.side === 'police' || u.K.side === 'riot' ? EV.ATTACK_POLICE : EV.ATTACK_MILITARY, x: c.x, y: c.y + 1, z: c.z, method: 'wreck', detail: { what: u.kind } }); if (c.mode === M.SCRIPT) { T._leave(c); if (u.K.air) T.free(c, Math.sin(c.yaw) * Math.min(60, c.v), 0, Math.cos(c.yaw) * Math.min(60, c.v)); }
          if (u.K.air && c.body && c.mode === M.DYN) { c.body.setAngvel({ x: (Math.random() - 0.5) * 2, y: 5 * (Math.random() < 0.5 ? -1 : 1), z: (Math.random() - 0.5) * 2 }, true); if (c.burnT < 0) c.burnT = 9; } }
        if (u.K.air) { u.rot += dt * 14; T.V.rotor(c.id, u.rot); if (c.mode === M.DYN && c.burnt < 1 && c.y - this._floor(c.x, c.z) < 2.6 && u.t > 0.4) T.explode(c); } if (c.burnt >= 1 || u.t > 60) this.units.splice(i, 1); continue;
      }
      if (u.prey && u.own && (u.prey.c.dead || u.prey.c.burnt >= 1 || (u.prey.mode === 'leave') || (u.mode === 'stand' && u.t > 30))) { u.own = false; u.t = 5; } const over = !u.own && this.n(u.kind) > (this.want[u.kind] || 0) || !u.own && !(this.want[u.kind] > 0); if (over && u.mode !== 'leave' && u.t > 4) { u.mode = 'leave'; u.t = 0; c.siren = false; if (!u.K.air) { const net = T.net, n = net.nodeNear(c.x, c.z); if (n) { u.path = [{ x: n.x, z: n.z }]; let a = n; for (let k = 0; k < 6; k++) { const L = Object.values(a.out).filter(l => l.b && !l.h && !l.outer).sort((x, y) => Math.hypot(y.b.x - p.x, y.b.z - p.z) - Math.hypot(x.b.x - p.x, x.b.z - p.z)); if (!L.length) break; a = L[0].b; u.path.push({ x: a.x, z: a.z }); } } } if (u.kind === 'jet') { u.tx = c.x + Math.sin(c.yaw) * 9000; u.tz = c.z + Math.cos(c.yaw) * 9000; } }
      const d = Math.hypot(c.x - p.x, c.z - p.z); if ((u.mode === 'leave' && (d > (u.K.air ? 900 : 90)) && !T._seen(c, u.kind === 'jet' ? 2600 : 700)) || (!u.K.air && d > (u.own ? 760 : 480) && !T._seen(c, 900)) || (u.mode === 'leave' && u.t > 60 && !(u.own && T._seen(c, 700)))) { T.remove(c); this.units.splice(i, 1); continue; }
      if (u.kind === 'jet') this._jet(u, dt); else if (u.K.air) this._hover(u, dt); else if (u.mode === 'come' || u.mode === 'leave') { if (u.mode === 'leave' && !u.path) u.path = [{ x: c.x, z: c.z }]; this._drive(u, dt); if (u.mode === 'come' && !u.own && u.path.length === 1 && u.t > 3 && (u.re = (u.re || 0) - dt) <= 0) { u.re = 2; if (d > u.K.stand + 70) { const r = this._route(c.x, c.z); if (r) u.path = r; } } } else this._stand(u, dt);
      if (u.K.air && u.kind !== 'jet') { u.rot = (u.rot + dt * 34) % 6.28318; T.V.rotor(c.id, u.rot); }
      if (u.kind === 'tank' && this.hostile) { const on = this._train(u, dt, 0.65); u.shotT -= dt; if (on && u.shotT <= 0 && d < 260) { if (app.solids.clear(c.x, 2.2, c.z, p.x, p.y + 1, p.z)) { u.shotT = 4.2 + Math.random() * 2; this._cannon(u); } else u.shotT = 0.6; } }
      if ((u.kind === 'apc' || u.kind === 'blackcar') && this.hostile) { if (this._train(u, dt, 1.8)) this._gun(u, dt, 210, 9, 0.02); }
    }
    this._shots(dt);
  }
  frame() {
    const cam = this.app.gfx.camera.position, near = q => clamp(cam.distanceTo(q) / 16, 0.12, 1);          // a tracer past his ear is a streak, not a beam
    let n = 0, r = 0; for (const s of this.shots) { const v = Math.hypot(s.vx, s.vy, s.vz) || 1; A.set(s.vx / v, s.vy / v, s.vz / v); Q.setFromUnitVectors(Z, A); B.set(s.x, s.y, s.z); if (s.k === 2) { if (r < 12) this.rockets.setMatrixAt(r++, MX.compose(B, Q, ONE.set(1, 1, 1))); } else if (n < 90) this.mesh.setMatrixAt(n++, MX.compose(B, Q, ONE.set((s.k ? 2.6 : 1) * near(B), (s.k ? 2.6 : 1) * near(B), s.len))); } this.mesh.count = n; this.rockets.count = r; if (n) this.mesh.instanceMatrix.needsUpdate = true; if (r) this.rockets.instanceMatrix.needsUpdate = true;
  }
  _sounds(W, cp) {
    for (const u of this.units) { const c = u.c; if (c.dead || c.burnt >= 1) continue; const d = Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z); if (u.K.air && u.kind !== 'jet' && d < 420) W.want('he' + c.id, 'heli_loop', { x: c.x, y: c.y, z: c.z, vx: u.vx, vz: u.vz, gain: 0.9, ref: 26, roll: 0.9 }); else if (u.kind === 'jet' && d < 1500) W.want('jt' + c.id, 'fighter_loop', { x: c.x, y: c.y, z: c.z, vx: Math.sin(c.yaw) * u.v, vz: Math.cos(c.yaw) * u.v, gain: 1, ref: 70, roll: 0.9 }); else if (u.kind === 'tank' && d < 200) W.want('tk' + c.id, 'tank_loop', { x: c.x, y: 1, z: c.z, gain: 0.5 + c.v * 0.05, rate: 0.8 + c.v * 0.03, ref: 12 }); }
  }
}
void Q2;
