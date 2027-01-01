// Cars: the traffic that drives, the ones parked along the kerbs, and what becomes of them when he gets involved.
// A driving car follows its lane, keeps its distance, stops at red lights and for anyone in the road. When something
// hits it hard enough it is handed to the physics engine and from then on is just a heavy thing that bends and burns.
import * as THREE from 'three/webgpu';
import { RAPIER } from './physics.js';
import { RoadNet, STOP_BACK } from '../world/roads.js';
import { LIGHT, PANE } from '../gfx/vehicles.js';
import { EV } from '../core/events.js';

const GROUP_BIG = 0x0008, FILTER = 0x0001 | 0x0002 | 0x0004 | 0x0008 | 0x0010, GROUPS = (GROUP_BIG << 16) | FILTER;
export const M = { DRIVE: 0, PARKED: 1, LEFT: 2, DYN: 3, HELD: 4, SCRIPT: 5 };
const PAINTS = [[0.72, 0.72, 0.7, 17], [0.012, 0.012, 0.014, 18], [0.09, 0.095, 0.1, 16], [0.38, 0.39, 0.4, 11], [0.02, 0.05, 0.17, 10], [0.3, 0.012, 0.012, 9], [0.045, 0.13, 0.28, 6],
  [0.03, 0.075, 0.045, 3], [0.26, 0.2, 0.13, 3], [0.09, 0.035, 0.02, 2], [0.5, 0.16, 0.02, 1.2], [0.42, 0.32, 0.05, 1]];
const MIX = [['sedan', 13], ['sedan_b', 14], ['sedan_c', 11], ['hatchback', 10], ['hatchback_b', 10], ['suv', 14], ['suv_b', 13], ['taxi', 10], ['van', 7], ['box_truck', 4], ['bus', 3], ['police_car', 1.5]];
const PARKMIX = [['sedan', 14], ['sedan_b', 15], ['sedan_c', 12], ['hatchback', 12], ['hatchback_b', 12], ['suv', 14], ['suv_b', 14], ['van', 5]];
const pickW = (list, r, at) => { let t = 0; for (const e of list) t += e[at]; r *= t; for (const e of list) { r -= e[at]; if (r <= 0) return e; } return list[0]; };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const v3 = () => new THREE.Vector3();
const A = v3(), B = v3(), C = v3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Traffic {
  constructor(app, vehicles, rng) {
    this.app = app; this.V = vehicles; this.rng = rng;
    this.net = new RoadNet(app.city);
    this.cars = []; this.near = []; this.loose = [];
    this.on = true; this.target = app.gfx.preset.traffic; this.parkR = { low: 150, medium: 230, high: 360, ultra: 460 }[app.gfx.presetName] || 300;
    this.maxParked = vehicles.max - this.target - 40;
    this._t = 0; this._sg = {}; this._p = {}; this._k = 0; this.stats = { crashes: 0, exploded: 0 };
    this._slots();
  }

  // ---------------------------------------------------------------- setting up

  _slots() {
    for (const l of this.net.links) {
      l.slots = []; if (!l.parking) continue;
      let s = 13.5 + hash(l.id, 1) * 2;
      while (s < l.len - 12.5) {
        const h = hash(l.id * 3.7, s), keep = h < (l.axis ? 0.62 : 0.68);
        if (hash(l.id, s * 1.7) < 0.09) { s += 5.5; continue; }                          // a hydrant, a loading bay, a gap
        if (keep) { const r = hash(l.id + 9, s), type = pickW(PARKMIX, r, 1)[0], len = this._len(type); l.slots.push({ l, s: s + len / 2, type, r: hash(s, l.id), car: null, gone: false }); s += len + 0.7 + hash(s, 5) * 1.1; }
        else s += 5.4;
      }
    }
  }
  _len(type) { const b = this.V.types[this.V.byName[type]].box; return b.max[2] - b.min[2]; }

  populate() {
    for (let i = 0; i < 3000 && this._driving() < this.target; i++) this._spawnMoving(true);
    this._park(true);
  }
  _driving() { let n = 0; for (const c of this.cars) if (c.mode === M.DRIVE) n++; return n; }

  _look(type, r) {
    const fleet = type === 'bus' || type === 'police_car' || type === 'taxi';
    const p = pickW(PAINTS, (r * 17.31) % 1, 3), k = 0.85 + ((r * 91.7) % 1) * 0.3, d = (r * 53.9) % 1;
    let paint = fleet ? undefined : [p[0] * k, p[1] * k, p[2] * k];
    if ((type === 'van' || type === 'box_truck') && (r * 7.7) % 1 < 0.7) paint = [0.68, 0.68, 0.66];
    const s = n => ((r * n) % 1 - 0.5) * 2;
    return { paint, dirt: fleet ? 0.15 + d * 0.3 : 0.06 + d * d * 0.85, seed: r, shape: /sedan|hatch|suv/.test(type) ? [s(37) * 0.022, s(71) * 0.03, s(23) * 0.016, s(59) * 0.03] : [0, 0, 0, 0] };
  }

  make(type, r = this.rng()) {
    const id = this.V.spawn(type, this._look(type, r)); if (id < 0) return null;
    const t = this.V.info(id), i = t.info, w = i.wheels && i.wheels.nodes, zs = w ? Object.values(w).map(p => p[2]) : [t.box.max[2] * 0.6, t.box.min[2] * 0.6];
    const c = { id, type, t, r, mode: M.PARKED, x: 0, y: 0, z: 0, q: new THREE.Quaternion(), px: 0, py: 0, pz: 0, pq: new THREE.Quaternion(), yaw: 0, v: 0, acc: 0, spin: 0, steer: 0,
      fz: Math.max(...zs), rz: Math.min(...zs), R: (i.wheels && i.wheels.radius) || 0.34, hw: (t.box.max[0] - t.box.min[0]) / 2, h: t.box.max[1], z0: t.box.min[2], z1: t.box.max[2],
      mass: i.mass_kg || 1500, hp: 100, heat: 0, burnT: -1, burnt: 0, occ: null, blocked: 0, honk: 0, shift: 0, dodge: 0, panic: 0, alarmT: 0, pitch: 0, roll: 0, lights: 0, body: null, rest: 0, by: null };
    c.wb = c.fz - c.rz; c.over = c.z1 - c.fz; c.tail = c.fz - c.z0; c.big = c.mass > 4500; c.rad = Math.hypot(c.hw, Math.max(c.z1, -c.z0));
    if (c.big) c.hp = 260;
    this.cars.push(c); return c;
  }
  remove(c) {
    const k = this.cars.indexOf(c); if (k >= 0) this.cars.splice(k, 1);
    this.V.despawn(c.id); this._dropBody(c); if (c.slot) { c.slot.car = null; c.slot = null; } if (c.sitter) this._unseat(c); c.dead = true;
  }

  _spawnMoving(first) {
    const app = this.app, p = app.player.pos, rng = this.rng, cam = app.gfx.camera;
    if (!this._nl || !this._nlP || Math.hypot(this._nlP.x - p.x, this._nlP.z - p.z) > 60) { this._nl = [...this.net.linksNear(p.x, p.z, 240)]; this._nlP = { x: p.x, z: p.z }; } if (!this._nl.length) return;
    /* half of them on the streets he is closest to, so the road he stands in is not the empty one */
    let l = this._nl[Math.floor(rng() * this._nl.length)]; if (rng() < 0.5) for (let i = 0; i < 3; i++) { const o = this._nl[Math.floor(rng() * this._nl.length)]; if (Math.min(Math.abs(o.cx - p.x), Math.abs(o.cz - p.z)) < Math.min(Math.abs(l.cx - p.x), Math.abs(l.cz - p.z))) l = o; }
    const k = Math.floor(rng() * l.lanes.length), s = 8 + rng() * Math.max(1, l.len - 22); if (l.cut !== undefined && Math.abs(s - l.cut - 37) < 50) return;
    const P = this.net.point(l, s, l.lanes[k].off, this._p), d = Math.hypot(P.x - p.x, P.z - p.z);
    if (d > 250 || (!first && d < 60)) return;
    if (!first && d < (p.y > 60 ? 110 : 165)) {
      const e = cam.matrixWorld.elements, ahead = (P.x - cam.position.x) * -e[8] + (P.z - cam.position.z) * -e[10] > -4;
      if (ahead && app.solids.clear(cam.position.x, cam.position.y, cam.position.z, P.x, 1.5, P.z)) return;
    }
    let type = pickW(MIX, rng(), 1)[0]; if (l.lanes.length < 2 && (type === 'bus' || (type === 'box_truck' && rng() < 0.6))) type = 'sedan_b';
    const len = this._len(type); if (s - len < 2) return;
    for (const c of l.lanes[k].cars) if (Math.abs(c.s - s) < len + 9) return;
    for (const c of this.loose) if (Math.hypot(c.x - P.x, c.z - P.z) < 14) return;
    const c = this.make(type); if (!c) return;
    c.mode = M.DRIVE; c.seg = l.lanes[k]; c.s = s; c.v = l.v * (0.5 + rng() * 0.4); c.want = 0.86 + rng() * 0.26; c.calm = rng(); c.occ = { alive: true };
    this._next(c); l.lanes[k].cars.push(c);
    this.net.point(l, s, l.lanes[k].off, C); c.ax = C.x; c.az = C.z; c.bx = C.x - l.dx * c.wb; c.bz = C.z - l.dz * c.wb;
    this._pose(c, 0); c.px = c.x; c.py = c.y; c.pz = c.z; c.pq.copy(c.q);
    return c;
  }

  _lots() {
    if (this.lots) return this.lots; const L = [], bays = this.app.city.mall?.bays || []; for (const y of this.app.city.yards) { if (y.kind !== 'parking') continue; for (let r = 0; y.z0 + r * 16.5 + 5 < y.z1; r++) for (const q of [2.7, 7.7]) { const z = y.z0 + r * 16.5 + q; if (z + 2.6 > y.z1) continue; for (let k = 1; y.x0 + k * 2.6 + 1.4 < y.x1; k++) { const x = y.x0 + k * 2.6, h = hash(x * 1.31, z * 0.77); if (h > 0.55 || bays.some(b => Math.abs(b[0] - x) < 4.2 && Math.abs(b[1] - z) < 5)) continue; const u = hash(z, x); L.push({ x, z, yaw: u < 0.5 ? 0 : Math.PI, type: pickW(PARKMIX, u, 1)[0], r: hash(x, z + 3), car: null, gone: false, lot: true }); } } }
    return this.lots = L;
  }
  _park(all) {
    const p = this.app.player.pos, R = this.parkR; let n = 0, made = 0;
    for (const c of this.cars) if (c.slot) { if (c.mode === M.PARKED && Math.hypot(c.x - p.x, c.z - p.z) > R + 30) { c._out = true; } else n++; }
    for (let i = this.cars.length - 1; i >= 0; i--) if (this.cars[i]._out) this.remove(this.cars[i]);
    const L = this._near || (this._near = []); L.length = 0;
    for (const l of this.net.linksNear(p.x, p.z, R + 45, this._pl || (this._pl = new Set()))) if (l.slots.length) { const d = Math.hypot(l.cx - p.x, l.cz - p.z); if (d < R + 45) { l._d = d; L.push(l); } }
    L.sort((a, b) => a._d - b._d);
    /* the car parks he is near: bays as the paint on the ground has them (world/yards.js), more than half of them taken */
    let lot = 0; for (const s of this._lots()) if (s.car) lot++; const top = Math.floor(this.maxParked * 0.5); for (const s of this._lots()) { if (s.car || s.gone || lot >= top || n >= this.maxParked || (!all && made > 24)) continue; if (Math.hypot(s.x - p.x, s.z - p.z) > Math.min(R, 170)) continue;
      const c = this.make(s.type, s.r); if (!c) return; c.slot = s; s.car = c; n++; made++; lot++; c.yaw = s.yaw + (hash(s.r, 8) - 0.5) * 0.07; c.x = c.px = s.x; c.z = c.pz = s.z; c.y = c.py = 0.18; c.q.setFromAxisAngle(B.set(0, 1, 0), c.yaw); c.pq.copy(c.q); }
    for (const l of L) for (const s of l.slots) {
      if (s.car || s.gone) continue; if (n >= this.maxParked || (!all && made > 24)) return;
      const lat = l.half - 1.16 - hash(s.r, 3) * 0.12; this.net.point(l, s.s, lat, A);
      if (Math.hypot(A.x - p.x, A.z - p.z) > R) continue;
      const c = this.make(s.type, s.r); if (!c) return;
      c.slot = s; s.car = c; n++; made++;
      // a few face the wrong way or stand a little crooked, as in life
      c.yaw = Math.atan2(l.dx, l.dz) + (hash(s.r, 8) - 0.5) * 0.045; c.x = A.x; c.z = A.z; c.y = 0; c.q.setFromAxisAngle(B.set(0, 1, 0), c.yaw);
      c.px = c.x; c.py = 0; c.pz = c.z; c.pq.copy(c.q); this.V.steer(c.id, (hash(s.r, 11) - 0.5) * 0.35);
    }
  }

  // ---------------------------------------------------------------- driving

  _next(c) {
    const l = c.seg.link, ex = this.net.exits(l); c.path = null; c.turn = 'straight'; if (!ex.length) return;
    const inner = c.seg.k === 0, multi = l.lanes.length > 1;
    const ok = ex.filter(e => !multi || e.turn === 'straight' || (e.turn === 'left') === inner), list = ok.length ? ok : ex;
    let e = list[0]; const st = list.find(x => x.turn === 'straight');
    if (!st || this.rng() < (c.big ? 0.12 : 0.34)) e = list[Math.floor(this.rng() * list.length)]; else e = st;
    if (e.link.outer && list.length > 1 && this.rng() < 0.75) e = list.find(x => !x.link.outer) || e;           // most stay in town
    if (c.type === 'bus' && e.link.lanes.length < 2 && st) e = st;
    const ml = e.link.lanes.length === 1 ? 0 : e.turn === 'left' ? 0 : e.turn === 'right' ? e.link.lanes.length - 1 : Math.min(c.seg.k, e.link.lanes.length - 1);
    c.turn = e.turn; c.path = this.net.path(l, c.seg.k, e.link, ml, e.turn);
  }

  // Is it safe to turn left across the oncoming lanes?
  _gapLeft(c) {
    const l = c.seg.link, op = l.b.in[{ n: 's', s: 'n', e: 'w', w: 'e' }[l.dir]]; if (!op) return true;
    for (const ln of op.lanes) for (const o of ln.cars) { if (o.turn === 'left' && o.v < 6) continue; const d = op.len - o.s; if (o.v > 1 && d / Math.max(o.v, 3) < 4.2) return false; if (d < 12 && o.v <= 1 && o.go) return false; }
    for (const o of l.b.box) if (o !== c && o.seg.path && o.seg.from === op && o.turn !== 'left' && o.s < o.seg.len * 0.8) return false;
    return true;
  }

  // Distance free ahead in a strip (people, him, wrecks). Cars in lanes are handled by the car following.
  _ahead(c, reach) {
    const app = this.app, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sx = c.x + fx * c.z1, sz = c.z + fz * c.z1, w = c.hw + 0.35; let best = reach; c.why = null;
    const test = (x, z, r, why, extra = 0) => { const dx = x - sx, dz = z - sz, f = dx * fx + dz * fz, s = dx * fz - dz * fx + (c.dodge ? 0 : 0); if (f > -0.4 && f - r < best && Math.abs(s) < w + r + extra) { best = Math.max(0, f - r); c.why = why; } };
    const mx = sx + fx * reach / 2, mz = sz + fz * reach / 2;
    for (const ag of app.crowd.around(mx, mz, reach / 2 + 1)) { if (ag.state === 7 || ag.y > 1.5) continue; if (ag.y > 0.08 && ag.state !== 5) continue; test(ag.x, ag.z, 0.3, ag.state === 5 ? 'body' : 'person', 0.45); }
    if (app.collapse.falls.length) for (let q = 1.5; q < best + 1.5; q += 1.5) if (app.collapse.blocked(sx + fx * q, sz + fz * q)) { best = Math.max(0, q - 1.5); c.why = 'wreck'; break; }
    const p = app.player.pos; if (p.y < 2.2 && Math.abs(p.x - mx) < reach + 4 && Math.abs(p.z - mz) < reach + 4) test(p.x, p.z, 0.5, 'hero', 0.2);
    for (const o of this.loose) { if (o === c || o.y > 2.5) continue; if (Math.abs(o.x - mx) > reach / 2 + 8 || Math.abs(o.z - mz) > reach / 2 + 8) continue;
      const ox = Math.sin(o.yaw), oz = Math.cos(o.yaw); for (const k of [o.z0 * 0.72, 0, o.z1 * 0.72]) test(o.x + ox * k, o.z + oz * k, o.hw, 'wreck'); }
    return best;
  }

  _drive(c, dt) {
    const seg = c.seg, link = seg.path ? null : seg.link, time = this._t, front = c.s + c.over; c.go = false;
    let v0 = seg.path ? seg.v : link.v; v0 *= c.want; if (c.pull > 0) { c.pull -= dt; v0 = Math.min(v0, c.halt ? 0.4 : 3); } if (c.panic > 0) { c.panic -= dt; v0 = v0 * 1.35 + 3; }
    if (c.big && seg.path && c.turn !== 'straight') v0 *= 0.75;
    let gap = 1e9, lv = 0; const near = (g, v) => { if (g < gap) { gap = g; lv = v; } };
    // who is in front
    for (const o of seg.cars) if (o !== c && o.s > c.s) near(o.s - o.tail - front, o.v);
    if (!seg.path) {
      const rem = seg.link.len - front; if (link.cut !== undefined && front < link.cut + 3) near(Math.max(0.02, link.cut - front), 0);          /* the road ends here just now */
      if (c.path) {
        if (rem < 45) { for (const o of c.path.cars) near(rem + c.over * 0 + o.s - o.tail, o.v); for (const o of c.path.to.lanes[c.path.mlane].cars) near(rem + c.path.len + o.s - o.tail, o.v); }
        // slow for the turn
        if (c.turn !== 'straight') { const vt = c.path.v * c.want, br = (c.v * c.v - vt * vt) / (2 * Math.max(1, rem)); if (c.v > vt && br > 1.3) v0 = Math.min(v0, Math.max(vt, Math.sqrt(vt * vt + 2.4 * Math.max(0, rem)))); }
        // the lights
        const toLine = rem - STOP_BACK + 0.1;
        if (toLine > -1.2) {
          const s = this.net.signal(link.b, link.axis, time, this._sg); let stop = false;
          if (c.panic > 0 && c.calm < 0.6) stop = false;
          else if (s.c === 'r') stop = true;
          else if (s.c === 'y') stop = (c.v * c.v) / (2 * 3.4) < toLine && !(c.turn === 'left' && toLine < 1.5 && this._gapLeft(c));
          else {
            if (c.turn === 'left' && !this._gapLeft(c)) stop = true;
            // never drive into a junction that cannot be left, or while cross traffic is still in it
            const ex = c.path.to.lanes[c.path.mlane].cars; for (const o of ex) if (o.s - o.tail < c.tail + c.over + 1.5 && o.v < 2.5) stop = true;
            for (const o of link.b.box) if (o.seg.path && o.seg.from.axis !== link.axis && o.v < 7) stop = true;
          }
          if (stop) near(Math.max(0.02, toLine + 1.6), 0); else c.go = true;
        }
      } else if (rem < 10) c.gone = true;
    } else {
      const to = seg.to.lanes[seg.mlane]; for (const o of to.cars) near(seg.len - front + o.s - o.tail, o.v);
    }
    // anything else in the way
    if ((this._k + c.id) % 3 === 0) { const reach = Math.min(34, 5 + c.v * 1.1 + c.v * c.v / 7); c.free = this._ahead(c, reach); c.reach = reach; }
    if (c.free !== undefined && c.free < c.reach - 0.01) near(c.free - (c.why === 'wreck' ? 0.9 : 0.5), 0);
    // follow: the usual car-following law, with a hard stop for people
    if (c.stall > 0) { c.stall -= dt * 1; near(0.3, 0); v0 = 0.4; }          /* engine off */
    const T = c.panic > 0 ? 0.6 : 1.15 + c.calm * 0.5, a0 = c.big ? 1.1 : c.panic > 0 ? 3.4 : 2.1, b0 = 2.6, s0 = 1.7, dv = c.v - lv;
    const sStar = s0 + Math.max(0, c.v * T + c.v * dv / (2 * Math.sqrt(a0 * b0)));
    let a = a0 * (1 - Math.pow(c.v / Math.max(0.5, v0), 4) - (gap < 1e8 ? (sStar / Math.max(0.15, gap)) ** 2 : 0));
    a = Math.max(-9.2, Math.min(a0, a)); if (gap < 0.4) a = -9.2;
    const was = c.v; c.v = Math.max(0, c.v + a * dt); if (c.v < 0.05 && a <= 0) c.v = 0;
    c.acc += (((c.v - was) / dt) - c.acc) * Math.min(1, dt * 6);
    if (a < -6.5 && c.v > 6 && c.skid !== 1) { c.skid = 1; this.app.audio?.skid?.(c.x, 0.3, c.z, Math.min(1, c.v / 14)); } else if (a > -3) c.skid = 0;
    // stuck behind something: lean on the horn, then find a way round
    if (c.v < 0.4 && c.why && c.free < 5) {
      c.blocked += dt; c.honk -= dt;
      if (c.blocked > 1.2 + c.calm * 2.5 && c.honk <= 0 && c.why !== 'body') { c.honk = 2 + this.rng() * 5; if (!(c.why === 'hero' && this.app.rep.fear > 45)) this.app.audio?.horn?.(c.x, 1, c.z, c.r, 0.25 + this.rng() * 0.7, !!c.big); }
      if (c.blocked > 2.2 && !seg.path && (c.why === 'wreck' || c.why === 'body' || c.blocked > 6)) this._goRound(c);
      if (c.blocked > 25 && !this._seen(c)) c.gone = true;
    } else if (c.v > 1.5) c.blocked = 0;
    // sideways offset inside the lane: swerving round things and back again
    if (c.dodge && !seg.path) { c.dodgeS -= c.v * dt; if (c.dodgeS <= 0) c.dodge = 0; }
    const ds = (c.pull > 0 && !seg.path ? 0.95 : c.dodge) - c.shift;      // a siren behind him: to the kerb c.shift += Math.sign(ds) * Math.min(Math.abs(ds), dt * Math.min(1.7, 0.2 + c.v * 0.45));
    // move on
    c.s += c.v * dt;
    if (!seg.path && c.s >= seg.link.len) { if (!c.path) { c.gone = true; return; } c.s -= seg.link.len; c.seg = c.path; c.dodge = 0; }
    else if (seg.path && c.s >= seg.len) { c.s -= seg.len; c.seg = seg.to.lanes[seg.mlane]; this._next(c); }
    this._pose(c, dt);
  }

  _goRound(c) {
    const l = c.seg.link, k = c.seg.k, rem = l.len - c.s; if (rem < 18) return;
    if (l.lanes.length > 1) {                                                              // the other lane, if there is room
      const o = l.lanes[k ? 0 : 1]; for (const q of o.cars) if (q.s > c.s - 12 - q.v * 1.5 && q.s - q.tail < c.s + 9) return;
      const was = c.seg.off; c.seg = o; c.shift += was - o.off; c.blocked = 0; c.free = undefined; this._next(c); return;
    }
    const op = l.a && l.b && this.net.links.find(m => m.a === l.b && m.b === l.a); if (op) for (const q of op.lanes[0].cars) { const s = op.len - q.s; if (s > c.s - 6 && s < c.s + 34 + q.v * 3) return; }
    c.dodge = -2 * c.seg.off * 0.92; c.dodgeS = 15 + c.tail; c.blocked = 0; c.v = Math.max(c.v, 1.2); c.free = undefined;
  }

  _pose(c, dt) {
    const seg = c.seg;
    if (seg.path) this.net.onPath(seg, c.s, C); else this.net.point(seg.link, c.s, seg.off + c.shift, C);
    if (seg.path && Math.abs(c.shift) > 0.01) { c.shift *= 1 - Math.min(1, dt * 2); }
    const dx = C.x - c.ax, dz = C.z - c.az, mv = Math.hypot(dx, dz), hd = mv > 1e-3 ? Math.atan2(dx, dz) : c.yaw + c.steer;
    c.ax = C.x; c.az = C.z;
    let ex = c.ax - c.bx, ez = c.az - c.bz; const L = Math.hypot(ex, ez) || 1; ex /= L; ez /= L; c.bx = c.ax - ex * c.wb; c.bz = c.az - ez * c.wb;
    const yaw = Math.atan2(ex, ez), dy = wrap(yaw - c.yaw); c.yaw = yaw;
    if (dt > 0) {
      c.steer += (Math.max(-0.6, Math.min(0.6, wrap(hd - yaw))) - c.steer) * Math.min(1, dt * 10); if (mv < 1e-3) c.steer = c.steer;
      const lat = dy / dt * c.v; c.pitch += (Math.max(-0.035, Math.min(0.045, -c.acc * 0.0062)) - c.pitch) * Math.min(1, dt * 5); c.roll += (Math.max(-0.05, Math.min(0.05, lat * 0.011)) - c.roll) * Math.min(1, dt * 5);
      c.spin = (c.spin + c.v * dt / c.R) % 6.28318;
    }
    const mid = (c.fz + c.rz) / 2; c.x = (c.ax + c.bx) / 2 - ex * mid; c.z = (c.az + c.bz) / 2 - ez * mid; c.y = 0; let up = 0;
    if (!seg.path && seg.link.h) { const a = seg.link.h(c.s), b = seg.link.h(Math.max(0, c.s - c.wb)); c.y = (a + b) / 2 + 0.03; up = Math.atan2(a - b, c.wb); }          // on the bridge
    c.q.setFromEuler(E.set(c.pitch - up, c.yaw, c.roll, 'YXZ'));
  }

  _seen(c, far = 200) {
    const cam = this.app.gfx.camera, e = cam.matrixWorld.elements, dx = c.x - cam.position.x, dz = c.z - cam.position.z, d = Math.hypot(dx, dz);
    if (d > far) return false; if (d < 14) return true; if (dx * -e[8] + dz * -e[10] < 0) return false;
    return this.app.solids.clear(cam.position.x, cam.position.y, cam.position.z, c.x, 1.6, c.z);
  }

  // Something frightening at (x, z): drivers near it get out and run, or put their foot down.
  alarm(x, z, radius, level) {
    if (level < 2) return;
    for (const c of this.cars) {
      if (c.mode !== M.DRIVE || c.panic > 0) continue; const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d > radius) continue;
      const ahead = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / (d || 1); c.panic = 6 + c.calm * 5;
      if (ahead > 0.3 && c.v < 7 && !c.big && this.rng() < 0.45) { c.bail = 0.5 + this.rng() * 1.6; }
    }
  }

  // The driver gets out (or climbs out of the wreck) and runs for it.
  bail(c, from = null) {
    const app = this.app, occ = c.occ; if (!occ || !occ.alive) return null; c.occ = null; if (c.sitter) this._unseat(c);
    A.set(c.hw + 0.55, 0, 0.1).applyQuaternion(c.q); let x = c.x + A.x, z = c.z + A.z; if (app.solids.boxAt(x, 1, z)) { x = c.x - A.x; z = c.z - A.z; }
    let b = null, bd = 1e9; for (const k of app.crowd.all) { const d = Math.hypot(Math.max(k.x0 - x, 0, x - k.x1), Math.max(k.z0 - z, 0, z - k.z1)); if (d < bd) { bd = d; b = k; } }
    const ag = app.crowd._add(b, x, z, c.yaw + Math.PI / 2, 0, occ.char !== undefined ? { char: occ.char } : {}); if (!ag) return null;
    const p = from || app.player.pos; ag.fx = p.x; ag.fz = p.z; app.crowd._flee(ag, 2, 0); ag.despawnAt = app.time + 50;
    if (c.mode === M.DRIVE) this._leave(c);
    return ag;
  }
  _leave(c) { c.mode = M.LEFT; c.v = 0; c.pitch = c.roll = 0; c.since = this._t; c.q.setFromEuler(E.set(0, c.yaw, 0, 'YXZ')); if (!this.loose.includes(c)) this.loose.push(c); }

  // ---------------------------------------------------------------- bodies and damage

  _body(c) {
    if (c.body) return c.body;
    const w = this.app.physics.world, b = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(c.x, c.y, c.z).setRotation(c.q).setLinearDamping(0.05).setAngularDamping(0.35));
    // lower edges drawn in, so wheels climb a kerb instead of the body stopping dead at it
    const hull = (hx, hy, hl, zc, m) => { const p = []; for (const [k, y] of [[0.62, 0.02], [1, 0.5], [1, hy]]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(sx * (hx - (1 - k) * 0.4), y, zc + sz * (hl - (1 - k) * 2.1)); return w.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(p)).setMass(m).setFriction(0.5).setRestitution(0.1).setCollisionGroups(GROUPS), b); };
    const h = c.h, zc = (c.z0 + c.z1) / 2, hl = (c.z1 - c.z0) / 2, tall = h > 2.1, y1 = tall ? h : h * 0.62;
    const col = (hx, hy, hz, x, y, z, m) => { const k = w.createCollider(RAPIER.ColliderDesc.roundCuboid(hx - 0.08, hy - 0.08, hz - 0.08, 0.08).setTranslation(x, y, z).setMass(m).setFriction(0.5).setRestitution(0.1).setCollisionGroups(GROUPS), b); return k; };
    hull(c.hw, y1, hl, zc, c.mass * 0.86); if (!tall) col(c.hw * 0.78, h * 0.2, hl * 0.46, 0, h * 0.8, zc - hl * 0.08, c.mass * 0.14);
    c.body = b; return b;
  }
  still(c) { const b = c.body; if (!b || c.mode !== M.DYN) return; b.setLinvel({ x: 0, y: 0, z: 0 }, false); b.setAngvel({ x: 0, y: 0, z: 0 }, false); b.sleep(); c.v = 0; }
  _dropBody(c) { if (c.body) { this.app.physics.world.removeRigidBody(c.body); c.body = null; } }

  // From now on this one obeys only physics.
  free(c, vx = 0, vy = 0, vz = 0) {
    if (c.mode === M.DYN) return c.body; const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), v = c.mode === M.DRIVE ? c.v : 0, b = this._body(c);
    b.setTranslation({ x: c.x, y: c.y + 0.01, z: c.z }, true); b.setRotation(c.q, true); b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); b.enableCcd(true); b.recomputeMassPropertiesFromColliders();
    b.setLinvel({ x: fx * v + vx, y: vy, z: fz * v + vz }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    if (c.slot) { c.slot.gone = true; c.slot.car = null; c.slot = null; }
    c.mode = M.DYN; c.rest = 0; c.pv = { x: fx * v + vx, y: vy, z: fz * v + vz }; c.grace = 2; c.since = this._t; c.shift = c.dodge = 0; if (!this.loose.includes(c)) this.loose.push(c);
    return b;
  }

  toLocal(c, x, y, z, out) { return out.set(x - c.x, y - c.y, z - c.z).applyQuaternion(Q2.copy(c.q).invert()); }

  // A blow at a point (world), `sev` roughly in m/s of the thing that struck it.
  damage(c, x, y, z, sev, by = null) {
    const V = this.V, L = this.toLocal(c, x, y, z, A), lx = Math.max(-c.hw, Math.min(c.hw, L.x)), ly = Math.max(0.15, Math.min(c.h, L.y)), lz = Math.max(c.z0, Math.min(c.z1, L.z));
    if (by) { const was = c.by; c.by = by; if (by !== 'hero') c.cause = null; else if (was !== 'hero' || !c.cause || this.app.time - c.cause.t > 20) this.app.rep.tag(c, c.x, c.y, c.z); } const k = c.big ? 0.5 : 1, zc = (c.z0 + c.z1) / 2;
    V.dent(c.id, lx, ly, lz, Math.min(0.42, 0.02 + sev * 0.016 * k));
    let panes = 0;
    if (sev > 5) panes |= Math.abs(lx) > c.hw * 0.7 ? (lx > 0 ? (lz > zc ? PANE.LF : PANE.LR) : (lz > zc ? PANE.RF : PANE.RR)) : lz > zc ? PANE.FRONT : PANE.REAR;
    if (sev > 11) panes |= lz > zc ? PANE.FRONT | PANE.LF | PANE.RF : PANE.REAR | PANE.LR | PANE.RR; if (sev > 19) panes = PANE.ALL;
    if (panes && V.breakGlass(c.id, panes)) { this.app.particles.glassBurst(x, y + 0.2, z, 0, 0.5, 0, 0.35); this.app.audio?.glass(x, y, z, 0.6); }
    this.app.audio?.crash?.(x, y, z, Math.min(2, sev / 12)); if (sev > 9) this.app.particles.sparks(x, y, z, 0, 0.5, 0, Math.min(14, sev | 0));
    this.hurt(c, Math.max(0, sev - 3) * 2.3, by); if (c.mode === M.PARKED || !c.occ) c.alarmT = Math.max(c.alarmT, 9 + c.r * 9);
    this.stats.crashes++;
  }
  hurt(c, n, by) {
    if (c.burnt >= 1) return; if (by === 'hero' && (c.type === 'tank' || c.type === 'apc' || c.side === 'military' || c.side === 'strike')) n /= Math.sqrt(this.app.skills?.foe || 1);          /* the army has learned from him too */ c.hp -= n; if (by) { const was = c.by; c.by = by; if (by !== 'hero') c.cause = null; else if (was !== 'hero' || !c.cause || this.app.time - c.cause.t > 20) this.app.rep.tag(c, c.x, c.y, c.z); }
    if (c.hp <= 0 && c.burnT < 0) c.burnT = 3.5 + c.r * 5;                                    // on fire; it goes up when this runs out
    if (c.occ && c.occ.alive && n > 38 && c.mode === M.DYN) this._kill(c);
  }
  _kill(c) { if (!c.occ || !c.occ.alive) return; c.occ.alive = false; if (c.by === 'hero' || c.by === 'rival') this.app.rep.report({ type: EV.CIVILIAN_HURT, x: c.x, y: c.y + 1, z: c.z, killed: c.type === 'bus' ? 6 : 1, method: c.by === 'rival' ? 'rival' : 'car', cause: c.cause, target: c.side === 'news' ? 'civilian' : c.side || (c.type === 'police_car' ? 'police' : 'civilian'), detail: { what: c.type } }); }

  explode(c) {
    if (c.burnt >= 1) return; const app = this.app, P = app.particles, x = c.x, y = c.y + 0.6, z = c.z, big = c.big ? 1.7 : 1, mine0 = c.by === 'hero'; c.burnt = 1; c.burnT = -1; c.alarmT = 0; this.stats.exploded++;
    this._kill(c); if (c.sitter) this._unseat(c); this.V.breakGlass(c.id, PANE.ALL); this.V.dent(c.id, 0, c.h, 0, 0.3); this.V.dent(c.id, 0, 0.5, c.z1 * 0.8, 0.35);
    if (c.mode !== M.HELD) { const b = this.free(c); const v = b.linvel(); b.setLinvel({ x: v.x, y: v.y + (c.big ? 2.5 : 6.5), z: v.z }, true); b.setAngvel({ x: (Math.random() - 0.5) * 3, y: (Math.random() - 0.5) * 2, z: (Math.random() - 0.5) * 3 }, true); c.pv = b.linvel(); c.grace = 3; }
    for (let i = 0; i < 26 * big; i++) { const a = Math.random() * 6.283, r = Math.random(); P.spawn(4, x + Math.cos(a) * r, y + Math.random(), z + Math.sin(a) * r, { vx: Math.cos(a) * 7 * r, vy: 3 + Math.random() * 7, vz: Math.sin(a) * 7 * r, size: 1.6 + Math.random() * 2.2 * big, grow: 2.2, life: 0.45 + Math.random() * 0.6, alpha: 1, drag: 2.2, gravity: -2 }); }
    for (let i = 0; i < 12; i++) P.spawn(1, x + (Math.random() - 0.5) * 2, y + 1, z + (Math.random() - 0.5) * 2, { vx: (Math.random() - 0.5) * 4, vy: 4 + Math.random() * 4, vz: (Math.random() - 0.5) * 4, size: 2, grow: 2.2, life: 5 + Math.random() * 4, color: [0.05, 0.046, 0.042], alpha: 0.8, drag: 0.7, gravity: -0.5 });
    P.sparks(x, y, z, 0, 1, 0, 34); P.glassBurst(x, y + 0.5, z, 0, 0.6, 0, 0.9); app.audio?.explosion?.(x, y, z, big); app.fx.ring(x, 0.2, z, 7 * big); app.decals.add(1, x, z, 5.5 * big, 1); app.cam.addShake(Math.max(0, 1.1 - Math.hypot(x - app.player.pos.x, z - app.player.pos.z) / 60));
    app.debris.blast?.(x, y, z, 9 * big, 7); app.rep.within(mine0 ? c.cause : null, () => app.props?.blast(x, y, z, 9 * big, 0.9, { by: c.by }));
    let killed = 0, hurt = 0; const mine = c.by === 'hero' || c.by === 'rival', how = c.by === 'rival' ? 'rival' : 'explosion';
    for (const ag of app.crowd.around(x, z, 9 * big)) { const dx = ag.x - x, dz = ag.z - z, d = Math.hypot(dx, dz) || 0.1; if (d > 8 * big || Math.abs(ag.y - y) > 4 || ag.state === 7) continue; const k = 1 - d / (8 * big); if (app.crowd.knock(ag, dx / d * (5 + 13 * k), 4 + 6 * k, dz / d * (5 + 13 * k), { dead: d < 4.5 * big, spin: 6 })) { if (d < 4.5 * big) killed++; else hurt++; } }
    if (mine) app.rep.report(killed || hurt ? { type: EV.CIVILIAN_HURT, x, y, z, killed, hurt, method: how, target: 'civilian', cause: c.cause, detail: { what: c.type } } : { type: EV.PROPERTY, x, y, z, method: how, cause: c.cause, detail: { what: 'car' } });
    app.crowd.alarm(x, z, 70, 2);
    for (const o of this.cars.slice()) { if (o === c || o.mode === M.HELD) continue; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d > 10 * big) continue; const k = 1 - d / (10 * big), b = this.free(o); if (o.by !== 'hero') { o.by = c.by; o.cause = c.cause; }
      const m = o.big ? 0.4 : 1; b.applyImpulse({ x: dx / d * k * 8 * m * o.mass, y: k * 3.4 * m * o.mass, z: dz / d * k * 8 * m * o.mass }, true); o.pv = b.linvel(); o.grace = 2; app.rep.within(c.cause, () => { this.damage(o, x + dx * 0.6, 0.8, z + dz * 0.6, 6 + 18 * k, c.by); this.hurt(o, 55 * k * m, c.by); }); }
    const w = app.solids.resolveSphere({ x, y: y + 0.6, z }, 4.5); if (w && w.box && w.box.ref && w.box.ref.type === 'building') app.destruction.wallHit(w.box, x - w.nx * (4.5 - w.depth), 1.6, z - w.nz * (4.5 - w.depth), w.nx, 0, w.nz, { radius: 1.2, depth: 0.35, shatter: 7, debris: 0.4 });
    c.fire = 34 + c.r * 40;
  }

  _physics(c, dt) {
    if (c.rest > 4 && c.body.isSleeping()) { c.v = 0; return; }          /* a wreck that lies still is left alone until something wakes it */
    const b = c.body, app = this.app, t = b.translation(), q = b.rotation(), v = b.linvel(); c.x = t.x; c.y = t.y; c.z = t.z; c.q.set(q.x, q.y, q.z, q.w);
    A.set(0, 0, 1).applyQuaternion(c.q); if (Math.hypot(A.x, A.z) > 0.1) c.yaw = Math.atan2(A.x, A.z); c.v = Math.hypot(v.x, v.y, v.z); c.spin = (c.spin + (v.x * A.x + v.z * A.z) * dt / c.R) % 6.28318;
    const dx = v.x - c.pv.x, dy = v.y - c.pv.y + 9.81 * dt, dz = v.z - c.pv.z, sev = Math.hypot(dx, dy, dz); c.pv.x = v.x; c.pv.y = v.y; c.pv.z = v.z;
    if (c.grace > 0) c.grace--;
    else if (sev > 2.6) {
      B.set(-dx / sev, -dy / sev, -dz / sev).applyQuaternion(Q2.copy(c.q).invert()); const zc = (c.z0 + c.z1) / 2, hl = (c.z1 - c.z0) / 2;
      const k = Math.min(c.hw / Math.max(1e-3, Math.abs(B.x)), c.h / 2 / Math.max(1e-3, Math.abs(B.y)), hl / Math.max(1e-3, Math.abs(B.z)));
      A.set(B.x * k, c.h / 2 + B.y * k, zc + B.z * k).applyQuaternion(c.q); const x = c.x + A.x, y = c.y + A.y, z = c.z + A.z;
      this.damage(c, x, y, z, sev, null);
      if (sev > 9 && y < 1.2) { app.particles.dustBurst(x, Math.max(0.2, y), z, 0, 0.5, 0, 0.3, [0.5, 0.48, 0.44]); if (sev > 16) app.decals.add(0, x, z, 2.2 + sev * 0.05, 0.8); }
      const wall = sev > 8 && Math.abs(dy) < sev * 0.8 ? app.solids.resolveSphere({ x, y: Math.max(1, y), z }, 1.6) : null;
      if (wall && wall.box && wall.box.ref && wall.box.ref.type === 'building') app.destruction.wallHit(wall.box, x, Math.max(0.8, y), z, wall.nx, 0, wall.nz, { radius: Math.min(3.2, 0.7 + sev * 0.06), depth: Math.min(1.6, sev * 0.045), shatter: 2 + sev * 0.2, vel: { x: -dx, y: 0, z: -dz } });
      if ((c.by === 'hero' || c.by === 'rival') && c.occ && c.occ.alive && sev > 15) this._kill(c);
      if (sev > 22 && c.hp < 60 && c.burnT < 0) c.burnT = 0.4 + c.r * 2.5;
      app.crowd.alarm(x, z, 18 + sev, sev > 7 ? 2 : 1);
    }
    // people under or in front of it
    if (c.v > 3.5 && c.y < 2.5) for (const ag of app.crowd.around(c.x, c.z, c.rad + 1)) {
      if (ag.state === 5 || ag.state === 7) continue; this.toLocal(c, ag.x, ag.y + 0.9, ag.z, B); if (Math.abs(B.x) > c.hw + 0.35 || B.z < c.z0 - 0.35 || B.z > c.z1 + 0.35 || B.y < -0.6 || B.y > c.h + 0.6) continue;
      const dead = c.v > 7; if (app.crowd.knock(ag, v.x * 0.85, 2.5 + Math.abs(v.y) * 0.2, v.z * 0.85, { dead, spin: 5 }) && (c.by === 'hero' || c.by === 'rival')) { app.particles.blood(ag.x, ag.y + 1, ag.z); app.rep.report({ type: EV.CIVILIAN_HURT, x: ag.x, y: ag.y, z: ag.z, killed: dead ? 1 : 0, hurt: dead ? 0 : 1, method: c.by === 'rival' ? 'rival' : 'car', target: ag.kind || 'civilian', victim: ag, cause: c.cause, detail: { deliberate: !!c.warned } }); }
    }
    // the cars it runs into come loose too
    if (c.v > 1.5) for (const o of this.near) { if (o === c || o.mode === M.DYN || o.mode === M.HELD || Math.abs(o.x - c.x) > c.rad + o.rad || Math.abs(o.z - c.z) > c.rad + o.rad || c.y > o.h + 1 || (o.unit && o.mode === M.SCRIPT && (c.v * c.mass < 24 * o.mass || (c.by !== 'hero' && c.v < 8)))) continue; if (this._touch(c, o, 0.12 + c.v * dt * 1.6)) { if (!o.by) { o.by = c.by; o.cause = c.cause; } this.free(o); o.grace = 0; } }
    c.rest = c.v < 0.25 && b.isSleeping() || c.v < 0.12 ? c.rest + dt : 0;
    /* wedged in rubble or under a slab it would shake for ever, and every such wreck costs each picture: one that gets nowhere for three seconds is laid to rest */
    { const P = c.stuck || (c.stuck = { x: t.x, y: t.y, z: t.z, t: 0 }); if ((P.t += dt) > 3) { const moved = Math.hypot(t.x - P.x, t.y - P.y, t.z - P.z); P.x = t.x; P.y = t.y; P.z = t.z; P.t = 0; if (moved < 0.9 && !b.isSleeping() && this._t - (c.since || 0) > 6) this.still(c); } }
    if (c.rest > 1.3 && c.occ && c.occ.alive && c.burnt < 1 && !c.daze) { c.daze = 1; this.bail(c); }
    if (t.y < -15) c.gone = true;
  }

  // overlap of two boxes seen from above (separating axes)
  _touch(a, b, pad) {
    const ac = Math.cos(a.yaw), as = Math.sin(a.yaw), bc = Math.cos(b.yaw), bs = Math.sin(b.yaw), am = (a.z0 + a.z1) / 2, bm = (b.z0 + b.z1) / 2, al = (a.z1 - a.z0) / 2 + pad, bl = (b.z1 - b.z0) / 2, aw = a.hw + pad, bw = b.hw;
    const dx = b.x + bs * bm - a.x - as * am, dz = b.z + bc * bm - a.z - ac * am, c = Math.abs(as * bs + ac * bc), s = Math.abs(as * bc - ac * bs);
    return Math.abs(dx * as + dz * ac) < al + bl * c + bw * s && Math.abs(dx * ac - dz * as) < aw + bl * s + bw * c && Math.abs(dx * bs + dz * bc) < bl + al * c + aw * s && Math.abs(dx * bc - dz * bs) < bw + al * s + aw * c;
  }

  // ---------------------------------------------------------------- what he does to them

  // First car a ray meets before tMax. out: t, x, y, z
  rayHit(ox, oy, oz, dx, dy, dz, tMax, out) {
    let best = null, bt = tMax;
    for (const c of this.cars) {
      const ex = c.x - ox, ey = c.y + c.h / 2 - oy, ez = c.z - oz, t = ex * dx + ey * dy + ez * dz; if (t < -c.rad || t - c.rad > bt) continue;
      if (ex * ex + ey * ey + ez * ez - t * t > c.rad * c.rad + 1 || c.mode === M.HELD) continue;
      Q2.copy(c.q).invert(); A.set(-ex, oy - c.y, -ez).applyQuaternion(Q2); B.set(dx, dy, dz).applyQuaternion(Q2);
      const box = (x0, y0, z0, x1, y1, z1) => { let t0 = 0, t1 = bt; for (const [o, d, a, b] of [[A.x, B.x, x0, x1], [A.y, B.y, y0, y1], [A.z, B.z, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (o < a || o > b) return; continue; } let u = (a - o) / d, w = (b - o) / d; if (u > w) { const q = u; u = w; w = q; } if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return; } if (t0 < bt) { bt = t0; best = c; } };
      if (c.h > 2.1) box(-c.hw, 0.25, c.z0, c.hw, c.h, c.z1); else { box(-c.hw, 0.18, c.z0, c.hw, c.h * 0.64, c.z1); const m = (c.z0 + c.z1) / 2, l = (c.z1 - c.z0) / 2; box(-c.hw * 0.8, c.h * 0.6, m - l * 0.62, c.hw * 0.8, c.h, m + l * 0.36); }
    }
    if (best) { out.t = bt; out.x = ox + dx * bt; out.y = oy + dy * bt; out.z = oz + dz * bt; }
    return best;
  }

  heat(c, x, y, z, dt) {
    c.by = 'hero'; this.app.rep.tag(c, c.x, c.y, c.z); c.heat = Math.min(1, c.heat + dt * 0.9); this.hurt(c, dt * (c.big ? 30 : 42), 'hero');
    c._ht = (c._ht || 0) - dt; if (c._ht <= 0) { c._ht = 0.22; this.V.dent(c.id, this.toLocal(c, x, y, z, A).x, A.y, A.z, 0.05); const m = A.z > 0 ? PANE.FRONT : PANE.REAR; if (A.y > c.h * 0.55 && this.V.breakGlass(c.id, m | (A.x > 0 ? PANE.LF | PANE.LR : PANE.RF | PANE.RR))) { this.app.particles.glassBurst(x, y, z, 0, 0.4, 0, 0.3); this.app.audio?.glass(x, y, z, 0.5); } }
    if (c.occ && c.mode === M.DRIVE && !c.bail) c.bail = 0.25; if (c.burnT > 1.2) c.burnT = 1.2;
  }

  // A measured punch: the panel caves in, the car rocks on its springs and stays where it is.
  dent(c, x, y, z, power = 1) {
    this.damage(c, x, y, z, 8 * power); if (c.mode === M.DYN && c.body) { c.body.applyImpulse({ x: 0, y: 0.5 * c.mass, z: 0 }, true); } c.rock = 0.35;
    this.app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'punch', minor: true, detail: { what: 'car', dent: true } }); this.app.crowd.alarm(x, z, 12, 1);
  }
  // where a car would go if he hit it with everything, and whether anybody is in its way: points of the path, the last one where it comes down
  flight(c, fx, fy, fz, power, out) {
    const k = (c.big ? 7 : 17) * power, S = this.app.solids, C = this.app.crowd, r = this._fr || (this._fr = {}); let x = c.x, y = c.y + c.h * 0.42, z = c.z, vx = fx * k, vy = Math.max(0, fy) * k + 3.6, vz = fz * k, n = 0, hit = false; out.people = 0; const dt = 0.1;
    for (let i = 0; i < 40 && n < out.pts.length; i++) {
      const nx = x + vx * dt, ny = y + vy * dt, nz = z + vz * dt, d = Math.hypot(nx - x, ny - y, nz - z), g = S.groundAt(nx, nz) + c.h * 0.4;
      if (d > 0.01 && S.raycast(x, y, z, (nx - x) / d, (ny - y) / d, (nz - z) / d, d, r) && !r.ground) hit = true;
      x = nx; y = Math.max(g, ny); z = nz; vy -= 9.81 * dt; if (y <= g + 0.01) { vx *= 0.8; vz *= 0.8; vy = 0; if (Math.hypot(vx, vz) < 3) hit = true; }
      if (i > 1) for (const ag of C.around(x, z, c.hw + 1.6)) if (ag.kind !== 'thug' && ag.state !== 5 && !ag.dead && Math.abs(ag.y + 0.9 - y) < 2.6) { out.people++; break; }
      out.pts[n++].set(x, y, z); if (hit) break;
    }
    out.n = n; return out;
  }
  punch(c, x, y, z, fx, fy, fz, power = 1) {
    const b = this.free(c), k = (c.big ? 7 : 17) * power; c.by = 'hero'; this.app.rep.tag(c, c.x, c.y, c.z); this.damage(c, x, y, z, 17 * power, 'hero');
    b.applyImpulseAtPoint({ x: fx * k * c.mass, y: (Math.max(0, fy) * k + 3.6) * c.mass, z: fz * k * c.mass }, { x: x * 0.35 + c.x * 0.65, y: c.y + c.h * 0.42, z: z * 0.35 + c.z * 0.65 }, true); c.pv = b.linvel(); c.grace = 2;
    this.app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'punch', detail: { what: 'car' } }); this.app.crowd.alarm(x, z, 38, 2);
  }

  shock(x, y, z, R, power, by = 'hero') {
    for (const c of this.near.slice()) { const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 0.1; if (d > R + 1 || Math.abs(c.y - y) > 3 || c.mode === M.HELD) continue; const k = Math.max(0.12, 1 - d / R) * (c.big ? 0.45 : 1) * power, b = this.free(c); if (by === 'hero') { c.by = 'hero'; this.app.rep.tag(c, c.x, c.y, c.z); } else { c.by = by; c.cause = null; }
      b.applyImpulse({ x: dx / d * k * 13 * c.mass, y: k * 8.5 * c.mass, z: dz / d * k * 13 * c.mass }, true); b.applyTorqueImpulse({ x: dz / d * k * c.mass * 4, y: 0, z: -dx / d * k * c.mass * 4 }, true); c.pv = b.linvel(); c.grace = 2; this.damage(c, x + dx * 0.5, 0.6, z + dz * 0.5, 5 + 15 * k, by); }
  }

  // the car he can lay hands on
  reach(x, y, z, r) { let best = null, bd = r; for (const c of this.near) { if (c.mode === M.HELD) continue; this.toLocal(c, x, y, z, A); const d = Math.hypot(Math.max(0, Math.abs(A.x) - c.hw), Math.max(0, -A.y, A.y - c.h), Math.max(0, c.z0 - A.z, A.z - c.z1)); if (d < bd) { bd = d; best = c; } } this.reachD = bd; return best; }
  lift(c) { if (c.slot) { c.slot.gone = true; c.slot.car = null; c.slot = null; } if (c.mode === M.DYN) c.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); c.mode = M.HELD; c.v = 0; c.by = 'hero'; this.app.rep.tag(c, c.x, c.y, c.z); c.daze = 0; if (c.body) c.body.setEnabled(false); if (!this.loose.includes(c)) this.loose.push(c); c.alarmT = c.occ ? 0 : 12; }
  carry(c, x, y, z, q) { c.x = c.px = x; c.y = c.py = y; c.z = c.pz = z; c.q.copy(q); c.pq.copy(q); A.set(0, 0, 1).applyQuaternion(q); c.yaw = Math.atan2(A.x, A.z); }
  drop(c, vx, vy, vz, spin = 0) { const b = this._body(c); b.setEnabled(true); c.mode = M.LEFT; this.free(c, vx, vy, vz); if (spin) { A.set(-spin, 0.3, 0.4).applyQuaternion(c.q); b.setAngvel({ x: A.x, y: A.y, z: A.z }, true); } c.pv = b.linvel(); c.grace = 1; }

  // His body against the cars: slow, they stop him and hold him up; fast, he goes through and they fly.
  resolve(p, r, player) {
    let hit = null;
    for (const c of this.near) {
      if (c.mode === M.HELD || Math.abs(c.x - p.x) > c.rad + 1 || Math.abs(c.z - p.z) > c.rad + 1 || p.y - r > c.y + c.h + 1.2) continue;
      this.toLocal(c, p.x, p.y, p.z, A); const low = c.h > 2.1 ? c.h : c.h * 0.64, m = (c.z0 + c.z1) / 2, l = (c.z1 - c.z0) / 2;
      for (const [hx, y0, y1, za, zb] of c.h > 2.1 ? [[c.hw, 0, low, c.z0, c.z1]] : [[c.hw, 0, low, c.z0, c.z1], [c.hw * 0.78, low, c.h, m - l * 0.56, m + l * 0.3]]) {
        const qx = Math.max(-hx, Math.min(hx, A.x)), qy = Math.max(y0, Math.min(y1, A.y)), qz = Math.max(za, Math.min(zb, A.z)), dx = A.x - qx, dy = A.y - qy, dz = A.z - qz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r * r) continue;
        const sp = player.vel.length();
        if (sp > 11 && !(player.slam || (player.vel.y < -8 && A.y > low * 0.8))) { if (this._t - (c.ram || -9) > 0.5) { c.ram = this._t; this._ram(c, p, player, sp); } continue; }
        if (d2 > 1e-8) { const d = Math.sqrt(d2); B.set(dx / d, dy / d, dz / d); C.x = r - d; }
        else { const ex = hx - Math.abs(A.x), ey = y1 - A.y, ez = Math.min(A.z - za, zb - A.z); if (ey <= ex && ey <= ez) { B.set(0, 1, 0); C.x = ey + r; } else if (ex <= ez) { B.set(Math.sign(A.x) || 1, 0, 0); C.x = ex + r; } else { B.set(0, 0, A.z > m ? 1 : -1); C.x = ez + r; } }
        const dep = C.x; B.applyQuaternion(c.q); p.x += B.x * dep; p.y += B.y * dep; p.z += B.z * dep; this.toLocal(c, p.x, p.y, p.z, A);
        const vn = player.vel.x * B.x + player.vel.y * B.y + player.vel.z * B.z; if (!hit || dep > hit.depth) hit = { car: c, nx: B.x, ny: B.y, nz: B.z, depth: dep, vn };
        if (B.y > 0.7 && vn < -7 && this._t - (c.ram || -9) > 0.4) { c.ram = this._t; const s = Math.min(34, -vn); c.by = 'hero'; this.app.rep.tag(c, c.x, c.y, c.z); this.free(c); this.damage(c, p.x, p.y - r, p.z, s * 0.9, 'hero'); this.V.dent(c.id, 0, c.h, 0.1, Math.min(0.5, s * 0.02)); this.app.rep.report({ type: EV.PROPERTY, x: c.x, y: 1, z: c.z, method: 'shockwave', detail: { what: 'car' } }); this.toLocal(c, p.x, p.y, p.z, A); }
      }
    }
    return hit;
  }
  _ram(c, p, player, sp) {
    const k = Math.min(1, 34 / sp), m = c.big ? 0.35 : 0.8, b = this.free(c), v = player.vel; c.by = 'hero'; this.app.rep.tag(c, c.x, c.y, c.z); this.damage(c, p.x, p.y, p.z, Math.min(40, sp * 0.9), 'hero');
    b.applyImpulseAtPoint({ x: v.x * k * m * c.mass, y: (3 + Math.abs(v.y) * 0.2 * k + sp * 0.02) * c.mass * (c.big ? 0.5 : 1), z: v.z * k * m * c.mass }, { x: p.x * 0.3 + c.x * 0.7, y: c.y + c.h * 0.4, z: p.z * 0.3 + c.z * 0.7 }, true); c.pv = b.linvel(); c.grace = 2;
    if (sp > 60) this.hurt(c, 60, 'hero'); this.app.cam.addShake(0.4); this.app.crowd.alarm(c.x, c.z, 45, 2); this.app.rep.report({ type: EV.PROPERTY, x: c.x, y: 1, z: c.z, method: 'ram', detail: { what: 'car' } });
  }
  // height of the car roof or bonnet under a point, or null
  topAt(x, z, y) { let t = null; for (const c of this.near) { if (c.mode === M.HELD) continue; this.toLocal(c, x, y, z, A); if (Math.abs(A.x) > c.hw || A.z < c.z0 || A.z > c.z1) continue; const m = (c.z0 + c.z1) / 2, l = (c.z1 - c.z0) / 2, h = c.h > 2.1 ? c.h : (A.z > m - l * 0.56 && A.z < m + l * 0.3 && Math.abs(A.x) < c.hw * 0.78 ? c.h : c.h * 0.64), up = B.set(0, 1, 0).applyQuaternion(c.q).y; if (up < 0.8) continue; const w = c.y + h; if (w < y + 0.6 && w > y - 0.6 && (t === null || w > t)) t = w; } return t; }

  // ---------------------------------------------------------------- each step

  step(dt) {
    if (!this.on) return; const app = this.app, p = app.player.pos, S = 1 / 60; this._t += dt; this._k++;
    for (const l of this.net.links) for (const n of l.lanes) n.cars.length = 0; for (const n of this.net._paths.values()) n.cars.length = 0; for (const n of this.net.nodes) n.box.length = 0;
    this.near.length = 0; const R = 34 + Math.min(60, app.player.speed * 0.25);
    for (const c of this.cars) {
      if (Math.abs(c.x - p.x) < R && Math.abs(c.z - p.z) < R || c.mode === M.DYN) this.near.push(c);
      if (c.mode === M.DRIVE) { c.seg.cars.push(c); if (c.seg.path) c.seg.node.box.push(c); }
    }
    for (const c of this.loose) if (c.mode === M.DYN && c.v > 1.5) for (const o of this.cars) if (o !== c && o.mode !== M.DYN && Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14 && !this.near.includes(o)) this.near.push(o);
    for (const c of this.cars) {
      c.px = c.x; c.py = c.y; c.pz = c.z; c.pq.copy(c.q);
      if (c.mode === M.DRIVE) { if (c.bail !== undefined) { c.bail -= dt; if (c.bail <= 0 && c.v < 9) { c.bail = undefined; this.bail(c); continue; } } this._drive(c, dt); }
      else if (c.mode === M.DYN) this._physics(c, dt);
      if (c.heat > 0) c.heat = Math.max(0, c.heat - dt * 0.12);
      if (c.alarmT > 0) { c.alarmT -= dt; c._al = (c._al || 0) - dt; if (c._al <= 0 && c.burnt < 1) { c._al = 0.62; app.audio?.alarm?.(c.x, 1, c.z, c.r); } }
      const hurt = c.hp < 45 && c.burnt < 1, F = c._f = (c._f || 0) + dt;
      if ((hurt || c.burnT >= 0 || c.fire > 0) && F > 0.06) {
        c._f = 0; A.set(0, c.h * 0.6, c.z1 * 0.72).applyQuaternion(c.q); const x = c.x + A.x, y = c.y + A.y, z = c.z + A.z, near = Math.hypot(x - p.x, z - p.z) < 260;
        if (c.burnT >= 0) { if (near) app.particles.fire(x, y, z, 0.75); } else if (c.fire > 0) { c.fire -= F; const k = Math.min(1, c.fire / 12); if (near) { app.particles.fire(x, y - 0.1, z, 0.95 * k); if (Math.random() < 0.5) { A.set(0, c.h * 0.5, c.z0 * 0.3).applyQuaternion(c.q); app.particles.fire(c.x + A.x, c.y + A.y, c.z + A.z, 0.8 * k); } } }
        else if (hurt && near && Math.random() < 0.5) app.particles.spawn(1, x, y, z, { vx: Math.random() - 0.5, vy: 1.4 + Math.random(), vz: Math.random() - 0.5, size: 0.5, grow: 0.9, life: 2.5, color: c.hp < 20 ? [0.09, 0.085, 0.08] : [0.45, 0.45, 0.45], alpha: 0.4, drag: 0.4, gravity: -0.4 });
      }
      if (c.burnT >= 0) { c.burnT -= dt; if (c.occ && c.occ.alive && c.mode !== M.HELD && c.burnT > 0.6 && c.v < 2) this.bail(c); if (c.burnT < 0) this.explode(c); }
      // bodies only where something could touch them
      const close = Math.abs(c.x - p.x) < 48 && Math.abs(c.z - p.z) < 48;
      if (c.mode !== M.DYN && c.mode !== M.HELD) { if (close && !c.body && p.y < 90) this._body(c); else if (c.body && !close) this._dropBody(c); if (c.body && (c.mode === M.DRIVE || c.mode === M.SCRIPT)) { c.body.setNextKinematicTranslation({ x: c.x, y: c.y, z: c.z }); c.body.setNextKinematicRotation(c.q); } }
    }
    // coming and going
    for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i], d = Math.hypot(c.x - p.x, c.z - p.z); if (c.mode === M.DRIVE && (d > 330 || (d > 195 && !this._seen(c, 1e9)))) c.gone = true; if (c.gone && (c.mode !== M.DRIVE || d > 60 || !this._seen(c))) this.remove(c); }
    for (let i = this.loose.length - 1; i >= 0; i--) { const c = this.loose[i]; if (c.dead || c.mode === M.DRIVE) { this.loose.splice(i, 1); continue; } const d = Math.hypot(c.x - p.x, c.z - p.z), old = this._t - (c.since || 0); if (c.mode !== M.HELD && ((d > 420) || (c.mode === M.LEFT && old > 40 && d > 60 && !this._seen(c, 400)) || (this.loose.length > 60 && i < 12 && !this._seen(c, 400)))) c.gone = true; }
    if (this._k % 6 === 0 && this._driving() < this.target) for (let i = 0; i < 9; i++) this._spawnMoving(false);
    if (this._k % 20 === 0) this._park(false);
  }

  // ---------------------------------------------------------------- each drawn frame

  frame(dt, alpha) {
    const V = this.V, blinkers = LIGHT.LEFT | LIGHT.RIGHT, dark = this.app.dark || 0;
    for (const c of this.cars) {
      if (c.mode === M.PARKED && c._placed && !c.alarmT && !c.heat) continue; c._placed = c.mode === M.PARKED;
      Q.copy(c.pq).slerp(c.q, alpha); V.place(c.id, c.px + (c.x - c.px) * alpha, c.py + (c.y - c.py) * alpha, c.pz + (c.z - c.pz) * alpha, Q.x, Q.y, Q.z, Q.w);
      V.spin(c.id, c.spin); if (c.mode !== M.PARKED) V.steer(c.id, c.steer);
      let L = 0;
      if (c.mode === M.DRIVE) { L = LIGHT.TAIL | (c.r > 0.35 || dark ? LIGHT.HEAD : 0); if (c.acc < -0.7 || c.v < 0.1) L |= LIGHT.BRAKE; if (c.turn !== 'straight' && (c.seg.path || c.seg.link.len - c.s < 42)) L |= c.turn === 'left' ? LIGHT.LEFT : LIGHT.RIGHT; }
      else if (c.mode === M.LEFT && c.burnt < 1) L = LIGHT.TAIL | LIGHT.HEAD | blinkers; else if (c.occ && c.burnt < 1) L = LIGHT.TAIL | LIGHT.HEAD | LIGHT.BRAKE;
      if (c.alarmT > 0) L |= blinkers | LIGHT.HEAD; if (c.siren) L |= LIGHT.SIREN; V.lights(c.id, L);
      V.burn(c.id, c.burnt ? Math.min(1, c.burnt) : c.burnT >= 0 ? 0.35 : 0); V.heat(c.id, c.heat);
    }
    this._seats();
  }

  // Somebody at the wheel of the cars close enough to see into.
  _seats() {
    const app = this.app, P = app.people, cam = app.gfx.camera.position; let n = 0;
    for (const c of this.cars) {
      const d = Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z), want = c.occ && c.occ.alive && c.t.info.driver_head && d < 27 && n < 14 && c.burnt < 1;
      if (want) n++;
      if (want && !c.sitter) { const list = app.crowd.civ, ch = c.occ.char ?? (c.occ.char = list[Math.floor(c.r * 997) % list.length]); const id = P.spawn(ch, c.x, c.y, c.z, c.yaw, 0.97); if (id >= 0) { c.sitter = { id }; P.play(id, 'sit', 0); P.seated && (P.seated[id] = 1); } }
      else if (c.sitter && (!want || d > 31)) { this._unseat(c); continue; }
      if (c.sitter) { const h = c.t.info.driver_head, s = c.sitter; if (!s.off) { P.jointPos(s.id, 'head', B); if (B.y - P.py[s.id] > 0.4 && B.y - P.py[s.id] < 1.36) { s.off = [B.y - P.py[s.id], (B.x - P.px[s.id]) * Math.sin(P.yaw[s.id]) + (B.z - P.pz[s.id]) * Math.cos(P.yaw[s.id])]; } }
        const o = s.off || [60, 0]; const d2 = this.V.data, k = c.id * 64; Q.set(d2[k + 4], d2[k + 5], d2[k + 6], d2[k + 7]); A.set(h[0], h[1] - 0.06, h[2]).applyQuaternion(Q); const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); P.place(s.id, d2[k] + A.x - fx * o[1], d2[k + 1] + A.y - o[0], d2[k + 2] + A.z - fz * o[1], c.yaw); }
    }
  }
  _unseat(c) { this.app.people.despawn(c.sitter.id); c.sitter = null; }
}
