// What happens to street furniture, trees and rooftop plant: they stand in the way, they bend, snap and fly when
// something hits them, they burn, they can be picked up, and what is broken stays broken where it fell.
import * as THREE from 'three/webgpu';
import { RAPIER } from './physics.js';
import { EV } from '../core/events.js';
import { LENS } from '../gfx/props.js';
import { furnish } from '../world/furnish.js';

export const ST = { FIXED: 0, DYN: 1, REST: 2, HELD: 3 };
const MEMBER = 0x0002, FILTER = 0x0001 | 0x0004 | 0x0008;                 // loose bits: meet the city, him and the cars, not each other
// mass kg; hold: how hard (m/s) it has to be hit to come loose; pole: radius of a post; metal: how it sounds
const SPEC = {
  street_light: { mass: 190, hold: 9, pole: 0.1, bend: 1 }, traffic_signal: { mass: 380, hold: 12, pole: 0.14, bend: 1 }, ped_signal: { mass: 60, hold: 6, pole: 0.07, bend: 1 }, street_sign: { mass: 24, hold: 5, pole: 0.05, bend: 1 },
  pay_station: { mass: 90, hold: 7 }, fire_hydrant: { mass: 130, hold: 9 }, litter_bin: { mass: 45, hold: 4 }, bench: { mass: 70, hold: 5 }, bollard: { mass: 60, hold: 14, pole: 0.12 }, bike_rack: { mass: 24, hold: 7 },
  news_box: { mass: 40, hold: 3 }, mailbox: { mass: 90, hold: 5 }, tree_grate: { mass: 90, hold: 99, flat: true }, planter: { mass: 900, hold: 11 }, barrier_construction: { mass: 14, hold: 1 }, traffic_cone: { mass: 4, hold: 0.4 },
  utility_cabinet: { mass: 160, hold: 8 }, bus_shelter: { mass: 700, hold: 12, glass: true }, barrier_concrete: { mass: 1500, hold: 9 },
  billboard_roof: { mass: 1500, hold: 14 }, screen_wall: { mass: 600, hold: 9 }, roof_hvac: { mass: 420, hold: 8 }, roof_cooling_tower: { mass: 1700, hold: 13 }, roof_water_tank: { mass: 1500, hold: 11, water: true }, roof_hut: { mass: 5000, hold: 20 },
  roof_dish: { mass: 60, hold: 5 }, roof_antenna: { mass: 90, hold: 6, pole: 0.25, bend: 1 }, roof_vent_gooseneck: { mass: 25, hold: 5 }, roof_vent_mushroom: { mass: 25, hold: 5 }, roof_vent_turbine: { mass: 25, hold: 5 }, roof_vent_stack: { mass: 25, hold: 5 }, roof_parapet_light: { mass: 9, hold: 4 },
  /* street decorations (world/deco.js). fp: the part that stands on the ground [x0, x1, z0, z1] where a canopy reaches further; shed: people walk under it up to this height;
     spill: what flies out when it breaks; spray: a fountain that plays */
  food_cart: { mass: 190, hold: 5, fp: [-0.82, 1.04, -0.46, 0.46], goods: true }, newsstand: { mass: 900, hold: 10, fp: [-1.2, 1.2, -0.65, 0.65], spill: 'paper' }, flower_stall: { mass: 120, hold: 4, fp: [-1.08, 1.08, -0.54, 0.52], spill: 'petals' },
  market_stall: { mass: 160, hold: 4, fp: [-1.28, 1.28, -0.73, 0.73], spill: 'fruit' }, parasol: { mass: 35, hold: 3, pole: 0.2 }, bistro_table: { mass: 18, hold: 2 }, bistro_chair: { mass: 6, hold: 0.8 }, scooter: { mass: 110, hold: 3.5 },
  vending_machine: { mass: 320, hold: 7, glass: true, goods: true }, fountain: { mass: 3000, hold: 16, water: true, spray: true }, statue: { mass: 4500, hold: 18, fp: [-0.85, 0.85, -0.85, 0.85] }, scaffold: { mass: 500, hold: 6, shed: 2.5 },
  works_sign: { mass: 9, hold: 0.8 }, works_pile: { mass: 900, hold: 12 }, trench_plate: { mass: 300, hold: 99, flat: true }, dumpster: { mass: 380, hold: 7, spill: 'paper' },
  /* walls and roofs (world/walls.js). Wall pieces hang on a building (p.wall) and come down when the wall behind them is holed. */
  wall_ac: { mass: 35, hold: 3 }, wall_box: { mass: 12, hold: 1.5, spill: 'petals' }, wall_laundry: { mass: 4, hold: 0.8 }, wall_sign_a: { mass: 18, hold: 2.5 }, wall_sign_b: { mass: 18, hold: 2.5 }, wall_flag: { mass: 9, hold: 2 }, wall_banner: { mass: 8, hold: 2 }, wall_neon_a: { mass: 40, hold: 3.5, glass: true }, wall_neon_b: { mass: 30, hold: 3, glass: true }, wall_neon_c: { mass: 30, hold: 3, glass: true }, wall_balcony: { mass: 260, hold: 7 },
  roof_pots: { mass: 25, hold: 1.5 }, roof_bed: { mass: 420, hold: 8, spill: 'petals' }, roof_pool: { mass: 6000, hold: 22, water: true }, roof_lounger: { mass: 14, hold: 1.2 }, roof_bar: { mass: 600, hold: 9, fp: [-1.56, 1.56, -1.24, 0.39], glass: true }, roof_stool: { mass: 8, hold: 1 }, roof_table: { mass: 16, hold: 1.5 },
  roof_shade: { mass: 35, hold: 3, pole: 0.2 }, roof_helipad: { mass: 800, hold: 99, flat: true }, roof_solar: { mass: 90, hold: 4, glass: true }, roof_greenhouse: { mass: 350, hold: 5, glass: true }, roof_coop: { mass: 160, hold: 4, spill: 'paper' }, roof_lights: { mass: 30, hold: 2.5, shed: 2.2, fp: [-3.1, 3.1, -0.12, 0.12] },
  /* shops and rooms (world/rooms.js): the furniture of the barber, gym, arcade, bookshop, bakery, pharmacy, record store and hotel */
  barber_station: { mass: 85, hold: 4, glass: true, indoor: true }, barber_pole: { mass: 22, hold: 1.6, glass: true, indoor: true }, barber_bench: { mass: 30, hold: 1.9, indoor: true }, treadmill: { mass: 110, hold: 3.6, indoor: true }, weight_rack: { mass: 260, hold: 7, indoor: true, goods: true }, gym_bench: { mass: 95, hold: 3.3, indoor: true },
  punch_bag: { mass: 120, hold: 3.8, indoor: true }, exercise_bike: { mass: 48, hold: 2.3, indoor: true }, gym_lockers: { mass: 120, hold: 7, indoor: true }, arcade_cabinet: { mass: 120, hold: 3.9, glass: true, indoor: true }, claw_machine: { mass: 140, hold: 4.3, glass: true, goods: true, indoor: true },
  prize_counter: { mass: 130, hold: 4.1, glass: true, goods: true, indoor: true }, pinball: { mass: 110, hold: 3.6, glass: true, indoor: true }, bookcase_double: { mass: 180, hold: 5.2, goods: true, indoor: true }, reading_table: { mass: 45, hold: 2.2, indoor: true }, book_ladder: { mass: 14, hold: 1.2, indoor: true }, book_table: { mass: 70, hold: 2.7, goods: true, indoor: true },
  bakery_case: { mass: 190, hold: 5.4, glass: true, goods: true, indoor: true }, bread_rack: { mass: 90, hold: 6.2, goods: true, indoor: true }, oven_wall: { mass: 420, hold: 14, glass: true, indoor: true }, bakery_trolley: { mass: 45, hold: 2.2, goods: true, indoor: true }, pharm_shelf: { mass: 110, hold: 6.7, goods: true, indoor: true }, pharm_gondola: { mass: 95, hold: 3.3, goods: true, indoor: true },
  pharm_counter: { mass: 150, hold: 4.5, indoor: true }, pharm_cabinet: { mass: 160, hold: 8, glass: true, goods: true, indoor: true }, record_bin: { mass: 60, hold: 2.5, goods: true, indoor: true }, record_wall: { mass: 35, hold: 4.8, goods: true, indoor: true }, listening_booth: { mass: 140, hold: 4.3, indoor: true }, record_counter: { mass: 130, hold: 4.1, goods: true, indoor: true },
  hotel_desk: { mass: 240, hold: 6.5, indoor: true }, hotel_sofa: { mass: 75, hold: 2.9, indoor: true }, luggage_trolley: { mass: 60, hold: 2.5, goods: true, indoor: true }, key_wall: { mass: 170, hold: 8.2, indoor: true }, hotel_lamp: { mass: 18, hold: 1.6, glass: true, indoor: true },
  tree_street: { mass: 1100, hold: 12, pole: 0.24, tree: 1 }, tree_park: { mass: 4200, hold: 24, pole: 0.6, tree: 1.5 }, tree_orn: { mass: 240, hold: 6, pole: 0.12, tree: 0.55 },
};
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), B2 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler();
const CELL = 16;

export class PropSim {
  constructor(app, props) {
    this.app = app; this.props = props; this.list = []; this.grid = new Map(); this.loose = []; this.burning = []; this.jets = []; this.fountains = []; this.signals = []; this._t = 0; this._sig = {};
    this.stats = { broken: 0, bent: 0, burnt: 0 };
  }
  populate(rng) { this.filling = true; this.signals = furnish(this, this.app, rng); this.app.outland.furnish(this); this.filling = false; this._signals(true); return this; }

  // ---- making and finding them ----

  add(type, x, y, z, yaw = 0, o = {}) {
    if (this.filling && y < 1 && this.app.railway && !this.app.railway.clears(x, z, type)) return null; if (o.y !== undefined) y = o.y; const lens = o.lens ?? (/street_light|roof_hut/.test(type) ? LENS.LAMP : 0), i = this.props.spawn(type, x, y, z, yaw, { ...o, lens }); if (i < 0) return null;
    const t = this.props.types[type], sp = SPEC[type.replace(/_[abc]$/, '')] || this._spec(t), s = o.scale || 1, mn = t.min, mx = t.max;
    const p = { i, type, t, sp, x, y, z, yaw, q: new THREE.Quaternion(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)), s, lens, on: o.on || null, st: ST.FIXED, lo: 0, hi: mx[1] * s, h: mx[1] * s, bend: 0, heat: 0, burn: 0, fire: 0, loss: 0, hp: 1, v: 0, body: null, rest: 0, by: null,
      x0: mn[0] * s, x1: mx[0] * s, z0: mn[2] * s, z1: mx[2] * s, hw: Math.max(mx[0], -mn[0]) * s, pole: sp.pole ? sp.pole * (sp.tree ? s : 1) : 0, crown: sp.tree ? { y: t.min[1] + (mx[1]) * s * 0.62, r: Math.min(mx[0] - mn[0], mx[2] - mn[2]) * s * 0.42 } : null, mass: sp.mass * (sp.tree ? s * s * s : 1), big: sp.mass > 700 };
    if (sp.fp) { p.x0 = sp.fp[0] * s; p.x1 = sp.fp[1] * s; p.z0 = sp.fp[2] * s; p.z1 = sp.fp[3] * s; } if (sp.spray) this.fountains.push(p);
    p.rad = p.pole ? p.pole : Math.hypot(Math.max(p.x1, -p.x0), Math.max(p.z1, -p.z0)); p.li = this.list.length; this.list.push(p); this._grid(p); return p;
  }
  // furniture: the model list says what it weighs; heavier things are harder to shift
  _spec(t) { const m = t.info.mass || 20; return t.spec || (t.spec = { mass: m, hold: t.info.wall ? 4 + m / 40 : 1.2 + m / 45, glass: t.lods.some(l => l.glass), flat: t.id === 'rug', indoor: true, goods: /gondola|shelf|fridge_wall|cafe_counter|magazine|bookcase|flower|clothes_table/.test(t.id) }); }
  // put back as it was left: knocked over, thrown about
  restore(p, o) { p.q.set(...o.q); p.st = ST.REST; this.props.place(p.i, p.x, p.y, p.z, ...o.q); this.props.still(p.i); if (o.burn) { p.burn = o.burn; this.props.burn(p.i, o.burn); } if (o.noGlass) { p.noGlass = true; this.props.broken(p.i, 1); } this.props.lens(p.i, 0); p.lens = 0; }
  remove(p) { this._drop(p); this._ungrid(p); this.props.despawn(p.i); const last = this.list.pop(); if (last !== p) { this.list[p.li] = last; last.li = p.li; } const l = this.loose.indexOf(p); if (l >= 0) this.loose.splice(l, 1); p.dead = true; }
  // a low bush in a planter: a small ornamental tree sunk to its crown
  shrub(x, y, z, rng) { for (const k of [-0.42, 0.05, 0.45]) { const a = rng() * 6.283; void a; const p = this.add('tree_orn_' + 'abc'[Math.floor(rng() * 3)], x + k * (rng() < 0.5 ? 1 : 0.9), y - 0.42, z + (rng() - 0.5) * 0.12, rng() * 6.283, { scale: 0.2 + rng() * 0.05 }); if (p) { p.deco = true; p.mass = 20; } } }
  _key(x, z) { return Math.floor(x / CELL) * 8192 + Math.floor(z / CELL); }
  _grid(p) { const k = this._key(p.x, p.z); if (p.k === k) return; this._ungrid(p); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(p); p.k = k; }
  _ungrid(p) { if (p.k === undefined) return; const c = this.grid.get(p.k); if (c) { const n = c.indexOf(p); if (n >= 0) { c[n] = c[c.length - 1]; c.pop(); } } p.k = undefined; }
  near(x, z, r, out = []) { out.length = 0; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const c = this.grid.get(i * 8192 + j); if (c) for (const p of c) if (Math.abs(p.x - x) < r + p.rad && Math.abs(p.z - z) < r + p.rad) out.push(p); } return out; }
  local(p, x, y, z, out) { return out.set(x - p.x, y - p.y, z - p.z).applyQuaternion(Q2.copy(p.q).invert()); }
  mid(p, out = A) { return out.set((p.pole ? 0 : p.x0 + p.x1) / 2, (p.lo + p.hi) / 2, (p.pole ? 0 : p.z0 + p.z1) / 2).applyQuaternion(p.q).add(B.set(p.x, p.y, p.z)); }

  // ---- signals ----
  _signals(all) {
    const net = this.app.traffic.net, t = this.app.traffic._t || 0, pos = this.app.player.pos;
    for (const s of this.signals) {
      if (s.p.dark || (!all && Math.abs(s.p.x - pos.x) + Math.abs(s.p.z - pos.z) > 700)) continue;
      let v = 0; if (!s.ped) { const g = net.signal(s.n, s.axis, t, this._sig); v = g.c === 'g' ? LENS.GREEN : g.c === 'y' ? LENS.AMBER : LENS.RED; }
      // people may start with the walk figure; then the hand flashes while they finish, then it stands
      const axis = 1 - s.axis, o = net.signal(s.n, 1 - axis, t, this._sig2 || (this._sig2 = {})), open = net.walkOpen(s.n, axis, t); v |= open ? LENS.WALK : o.c === 'g' && o.left > 1 ? (Math.floor(t * 2) % 2 ? LENS.STOP : 0) : LENS.STOP;
      if (v !== s.v) { s.v = v; this.props.lens(s.p.i, v); }
    }
  }

  // ---- breaking ----

  _body(p) {
    if (p.body) return p.body; const w = this.app.physics.world, b = p.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation({ x: p.q.x, y: p.q.y, z: p.q.z, w: p.q.w }).setLinearDamping(0.05).setAngularDamping(p.sp.tree ? 0.9 : 0.35).setCanSleep(true).setCcdEnabled(p.mass < 100));
    const col = (d, m) => w.createCollider(d.setMass(m).setFriction(0.75).setRestitution(p.mass < 50 ? 0.25 : 0.1).setCollisionGroups((MEMBER << 16) | FILTER), b), len = Math.max(0.1, p.hi - p.lo);
    if (p.sp.tree) { col(RAPIER.ColliderDesc.cuboid(p.pole * 0.8, len / 2, p.pole * 0.8).setTranslation(0, p.lo + len / 2, 0), p.mass * 0.75); if (p.hi > p.crown.y) for (const k of [-1, 1]) col(RAPIER.ColliderDesc.ball(p.crown.r * 0.5).setTranslation(k * p.crown.r * 0.3, p.crown.y, k * p.crown.r * 0.25), p.mass * 0.12); }
    else if (p.pole) { col(RAPIER.ColliderDesc.cuboid(p.pole, len / 2, p.pole).setTranslation(0, p.lo + len / 2, 0), p.mass * 0.8); if (p.type === 'street_light' && p.hi > 8 * p.s) col(RAPIER.ColliderDesc.cuboid(0.15, 0.1, 1.5 * p.s).setTranslation(0, 8.9 * p.s, 1.6 * p.s), p.mass * 0.2); if (p.type === 'traffic_signal' && p.hi > 5) col(RAPIER.ColliderDesc.cuboid(3.4, 0.35, 0.15).setTranslation(-3.6, 6.1, 0.1), p.mass * 0.2); }
    else col(RAPIER.ColliderDesc.cuboid(Math.max(0.03, (p.x1 - p.x0) / 2 * 0.96), Math.max(0.03, len / 2 * 0.98), Math.max(0.03, (p.z1 - p.z0) / 2 * 0.96)).setTranslation((p.x0 + p.x1) / 2, p.lo + len / 2, (p.z0 + p.z1) / 2), p.mass);
    return b;
  }
  _drop(p) { if (p.body) { this.app.physics.world.removeRigidBody(p.body); p.body = null; } }

  // loose: from now on physics moves it
  free(p, vx = 0, vy = 0, vz = 0, spin = 0) {
    const b = this._body(p); b.setEnabled(true); b.setLinvel({ x: vx, y: vy, z: vz }, true);
    if (spin) b.setAngvel({ x: vz * 0.06 * spin + (Math.random() - 0.5) * spin, y: (Math.random() - 0.5) * spin, z: -vx * 0.06 * spin + (Math.random() - 0.5) * spin }, true);
    p.st = ST.DYN; p.rest = 0; p.age = 0; p.pv = { x: vx, y: vy, z: vz }; if (!this.loose.includes(p)) this.loose.push(p);
    if (this.loose.length > 70) { const o = this.loose.find(q => q.st === ST.DYN && q !== p); if (o) this._settle(o); }
    if (p.lens) { p.lens = 0; p.dark = true; this.props.lens(p.i, 0); }
    return b;
  }
  // the wall behind them has a hole in it: what hung there comes down
  unhang(b, x, y, z, r, v) { for (const p of this.near(x, z, r + 2, []).slice()) { if (!p.wall || p.on !== b || p.st !== ST.FIXED || p.dead) continue; const m = this.mid(p, C); if (Math.hypot(m.x - x, m.y - y, m.z - z) > r + Math.max(0.5, p.h * 0.5)) continue; this.strike(p, m.x, m.y, m.z, (v ? -v.x * 0.15 : 0) + (m.x - x) * 0.8, 1.5, (v ? -v.z * 0.15 : 0) + (m.z - z) * 0.8, { snap: true, quiet: true }); } }
  _settle(p) { this._drop(p); p.st = ST.REST; p.v = 0; const k = this.loose.indexOf(p); if (k >= 0) this.loose.splice(k, 1); this._grid(p); }

  // Something hits it at (x, y, z) moving at (vx, vy, vz). Returns true when it gave way.
  strike(p, x, y, z, vx, vy, vz, { by = null, quiet = false, snap = false } = {}) {
    if (p.st === ST.HELD || p.dead) return false; const app = this.app, sp = Math.hypot(vx, vy, vz) || 0.01, hold = p.sp.hold * (p.sp.tree ? 0.55 + p.s * 0.6 : 1), P = app.particles; if (by) { const was = p.by; p.by = by; if (by === 'hero' && (was !== 'hero' || !p.cause || app.rep._cur || app.time - p.cause.t > 20)) app.rep.tag(p, x, y, z); }
    const hx = vx / sp, hz = vz / sp; this.props.gust(p.i, hx, hz, Math.min(3, sp * (p.sp.tree ? 0.13 : 0.3)));
    if (p.st !== ST.FIXED) { const b = this.free(p), k = Math.min(1.1, sp / 14); b.applyImpulseAtPoint({ x: vx * p.mass * 0.7 * k, y: (Math.max(vy, 0) + sp * 0.18) * p.mass * k, z: vz * p.mass * 0.7 * k }, { x, y, z }, true); p.pv = b.linvel(); return true; }
    if (p.sp.flat) return false;
    if (sp < hold && !snap) {
      // not enough to break it: posts bend, the rest only shakes
      if (p.sp.bend && sp > hold * 0.35) {
        B.set(hx, 0, hz).applyQuaternion(Q2.copy(p.q).invert()); const k = Math.min(1.15, p.bend + (sp / hold) * 0.5); p.bend = k; this.props.bend(p.i, k, Math.max(0.3, Math.min(1.2, (y - p.y) / p.s)), B.x, B.z); this.stats.bent++;
        app.audio?.crash?.(x, y, z, Math.min(1, sp / 14)); if (k > 0.55 && p.lens) { this.props.lens(p.i, 0); p.lens = 0; p.dark = true; P.sparks(x, y + 2, z, 0, 0.6, 0, 8); }
        if (!quiet) this._report(p, x, y, z);
      } else if (!quiet && sp > 2) app.audio?.crash?.(x, y, z, Math.min(0.6, sp / 16));
      if (p.sp.tree && sp > 3) this._leaves(p, 5);
      return false;
    }
    this.stats.broken++;
    const cutY = p.pole ? Math.max(0.22, Math.min(p.sp.tree ? 1.5 * p.s + 0.3 : 0.9, (y - p.y))) : 0;
    if (p.pole && p.type !== 'bollard' && p.lo === 0) {
      // snapped: the stump stays, the rest goes
      const stub = this.add(p.type, p.x, p.y, p.z, p.yaw, { scale: p.s, seed: this.props.data[p.i * 32 + 16], lens: 0, on: p.on }); if (stub) { stub.hi = stub.h = cutY; stub.stub = true; stub.dark = true; stub.sp = { ...p.sp, hold: 40, bend: 0, tree: 0 }; stub.crown = null; this.props.cut(stub.i, -1e9, cutY / p.s); }
      p.lo = cutY; this.props.cut(p.i, cutY / p.s, 1e9);
    }
    const k = p.sp.tree ? 0.28 : p.mass > 600 ? 0.4 : p.mass > 150 ? 0.62 : 0.9, b = this.free(p, 0, 0, 0), m = p.mass * k, lift = (p.sp.tree ? 0.1 : 0.22) * sp;
    b.applyImpulseAtPoint({ x: vx * m, y: (Math.max(vy, -2) * 0.6 + lift) * m, z: vz * m }, { x, y: Math.max(p.y + p.lo + 0.15, y), z }, true);
    if (p.sp.shed && p.type === 'scaffold') { const ox = Math.sin(p.yaw), oz = Math.cos(p.yaw); b.setLinvel({ x: ox * 3.5 + vx * 0.08, y: 1.5, z: oz * 3.5 + vz * 0.08 }, true); b.setAngvel({ x: oz * 1.6, y: (Math.random() - 0.5) * 0.6, z: -ox * 1.6 }, true); }      /* it stands against a wall: it can only come down into the street */
    p.pv = b.linvel(); p.grace = 3;
    if (p.pole && !p.sp.tree) app.audio?.crash?.(x, y, z, Math.min(1.8, 0.6 + sp / 24)); else if (p.sp.tree) app.audio?.debris(x, y, z, 1.4); else app.audio?.crash?.(x, y, z, Math.min(1.4, 0.4 + sp / 26));
    if (/light|signal|pay|cabinet|shelter|screen|billboard|antenna|vending|neon|wall_ac|solar/.test(p.type)) P.sparks(x, y + 0.3, z, 0, 0.7, 0, 14);
    if (p.sp.tree) { this._leaves(p, 26); P.dustBurst(p.x, p.y + cutY, p.z, hx, 0.3, hz, 0.3, [0.5, 0.42, 0.3]); } else if (!quiet) P.dustBurst(p.x, p.y + 0.2, p.z, hx * 0.5, 0.2, hz * 0.5, 0.25, [0.5, 0.48, 0.44]);
    if (p.sp.glass) this._glass(p); if (p.sp.goods && !p.spilt) this._spill(p, vx, vy, vz);
    if (p.type === 'fire_hydrant') { this.jets.push({ x: p.x, y: p.y, z: p.z, t: 0, life: 75, acc: 0, size: 1 }); app.audio?.debris(p.x, p.y, p.z, 1); }
    if (p.sp.water) this.jets.push({ x: p.x, y: p.y + 2, z: p.z, t: 0, life: 5, acc: 0, size: 2.2 });
    if (p.sp.spill && !p.spilt) { p.spilt = true; const big = p.type === 'newsstand', n = p.sp.spill === 'paper' ? (big ? 26 : 12) : 30, F = [[0.85, 0.42, 0.06], [0.7, 0.1, 0.06], [0.25, 0.5, 0.12], [0.85, 0.7, 0.12], [0.36, 0.14, 0.38]], PT = [[0.84, 0.12, 0.2], [0.95, 0.76, 0.16], [0.95, 0.93, 0.88], [0.9, 0.4, 0.56], [0.45, 0.28, 0.7], [0.14, 0.32, 0.1]];
      for (let i = 0; i < n; i++) { const fr = p.sp.spill === 'fruit', pe = p.sp.spill === 'petals', c = fr ? F[i % 5] : pe ? PT[i % 6] : [0.7, 0.68, 0.6]; P.spawn(3.25, p.x + (Math.random() - 0.5) * (p.x1 - p.x0), p.y + 0.7 + Math.random() * 0.6, p.z + (Math.random() - 0.5) * (p.x1 - p.x0), { vx: vx * 0.3 + (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 3.5, vz: vz * 0.3 + (Math.random() - 0.5) * 5, size: fr ? 0.1 : pe ? 0.12 : 0.26, grow: 0, spin: fr ? 0 : 3, life: fr ? 2.2 + Math.random() : 5 + Math.random() * 5, color: c, alpha: 0.97, drag: fr ? 0.3 : 1.5, gravity: fr ? 9.8 : pe ? 1.4 : 2 }); } }
    if (p.type === 'litter_bin' || p.type === 'news_box') for (let i = 0; i < 9; i++) P.spawn(3.25, x, y + 0.4, z, { vx: vx * 0.25 + (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3, vz: vz * 0.25 + (Math.random() - 0.5) * 4, size: 0.24, grow: 0, spin: 3, life: 5 + Math.random() * 5, color: [0.7, 0.68, 0.6], alpha: 0.95, drag: 1.5, gravity: 2 });
    if (!quiet) { this._report(p, x, y, z); app.crowd.alarm(x, z, 16 + sp * 0.4, sp > 15 ? 2 : 1); }
    return true;
  }
  _report(p, x, y, z) { if (p.by === 'hero' && this._t - (this._rep || -9) > 0.6) { this._rep = this._t; this.app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'smash', cause: p.cause, detail: { what: p.sp.tree ? 'tree' : 'street' } }); } }
  // what stood on it goes everywhere
  _spill(p, vx, vy, vz) { p.spilt = true; const D = this.app.goods, n = 16; for (let i = 0; i < n; i++) { const L = A.set(p.x0 + Math.random() * (p.x1 - p.x0), p.hi * (0.25 + Math.random() * 0.7), p.z1 * 0.8).applyQuaternion(p.q); D.spawn(p.x + L.x, p.y + L.y, p.z + L.z, vx * 0.3 * Math.random() + (Math.random() - 0.5) * 4, 1.5 + Math.random() * 3, vz * 0.3 * Math.random() + (Math.random() - 0.5) * 4); } }
  _glass(p) { if (p.noGlass) return; p.noGlass = true; this.props.broken(p.i, 1); this.app.particles.glassBurst(p.x, p.y + 1.4, p.z, 0, 0.4, 0, 0.9); this.app.audio?.glass(p.x, p.y + 1, p.z, 0.9); }
  _leaves(p, n) { if (p.loss > 0.6 || !p.crown) return; const P = this.app.particles, c = A.set(0, p.crown.y, 0).applyQuaternion(p.q).add(B.set(p.x, p.y, p.z)); for (let i = 0; i < n; i++) P.spawn(3.25, c.x + (Math.random() - 0.5) * p.crown.r * 1.6, c.y + (Math.random() - 0.5) * p.crown.r, c.z + (Math.random() - 0.5) * p.crown.r * 1.6, { vx: (Math.random() - 0.5) * 2, vy: -0.4 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 2, size: 0.13 + Math.random() * 0.08, grow: 0, spin: 2.5, life: 5 + Math.random() * 4, color: [0.12, 0.2, 0.045], alpha: 1, drag: 2.4, gravity: 1.1 }); }

  // A pressure wave: near things are torn out, trees and signs further off are thrown about.
  blast(x, y, z, R, power = 1, { by = null, breaks = true } = {}) {
    if (power > 0.3) this.app.shops?.shatter(x, y + 1, z, R * (breaks ? 0.9 : 0.5), 0, 0, 0, by);
    for (const p of this.near(x, z, R * 2.6, []).slice()) {
      if (p.st === ST.HELD || p.dead) continue; const c = this.mid(p, C), dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 0.1, dy = p.y - y; if (Math.abs(dy) > R + 6) continue;
      const k = Math.max(0, 1 - d / R), ux = dx / d, uz = dz / d; this.props.gust(p.i, ux, uz, Math.min(3, power * 2.6 * Math.max(0, 1 - d / (R * 2.6))));
      if (p.sp.tree && k > 0.1) this._leaves(p, Math.round(14 * k));
      if (!breaks || k <= 0.04) continue; if (p.sp.glass && k > 0.12) this._glass(p);
      const v = (4 + 30 * k) * power * (p.big ? 0.75 : 1); this.strike(p, p.x - ux * 0.1, p.y + Math.min(1, p.h * 0.5), p.z - uz * 0.1, ux * v, 5 * k * power, uz * v, { by, quiet: true });
    }
  }
  // air pushed aside by something fast going by: no damage
  gust(x, y, z, vx, vz, r, k) { const v = Math.hypot(vx, vz) || 1; for (const p of this.near(x, z, r, this._g || (this._g = []))) if (p.sp.tree || p.pole) { if (Math.abs(p.y + p.h * 0.6 - y) > r + p.h * 0.5) continue; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; this.props.gust(p.i, vx / v * 0.7 + dx / d * 0.5, vz / v * 0.7 + dz / d * 0.5, k * Math.max(0.2, 1 - d / (r + 2))); if (p.sp.tree && k > 1.4 && Math.random() < 0.1) this._leaves(p, 4); } }

  // ---- him ----

  // first one a ray meets before tMax. out: t, x, y, z
  rayHit(ox, oy, oz, dx, dy, dz, tMax, out) {
    let best = null, bt = Math.min(tMax, 400); const seen = this._seen = (this._seen || 0) + 1, hl = Math.hypot(dx, dz), step = CELL * 0.5;
    for (let s = 0; s <= bt * hl + step; s += step) {
      const k = s / Math.max(hl, 1e-6), px = ox + dx * k, pz = oz + dz * k, py = oy + dy * k; if (best && k > bt + 14) break; if (py > 260 && dy >= 0) break;
      for (const p of this.near(px, pz, step + 1, this._r || (this._r = []))) {
        if (p.seen === seen || p.st === ST.HELD || p.sp.flat) continue; p.seen = seen; this.local(p, ox, oy, oz, A); B.set(dx, dy, dz).applyQuaternion(Q2);
        const slab = (x0, y0, z0, x1, y1, z1) => { let t0 = 0, t1 = bt; for (const [o, d, a, b] of [[A.x, B.x, x0, x1], [A.y, B.y, y0, y1], [A.z, B.z, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (o < a || o > b) return; continue; } let u = (a - o) / d, w = (b - o) / d; if (u > w) { const q = u; u = w; w = q; } if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return; } if (t0 > 0.01 && t0 < bt) { bt = t0; best = p; } };
        if (p.pole) { slab(-p.pole, p.lo, -p.pole, p.pole, p.crown && p.hi > p.crown.y ? p.crown.y : p.hi, p.pole); if (p.crown && p.hi > p.crown.y && p.loss < 0.6) { const oy2 = A.y - p.crown.y, r = p.crown.r * 0.8, b = A.x * B.x + oy2 * B.y + A.z * B.z, c = A.x * A.x + oy2 * oy2 + A.z * A.z - r * r, D = b * b - c; if (c > 0 && D > 0) { const t = -b - Math.sqrt(D) + r * 0.35; if (t > 0 && t < bt) { bt = t; best = p; } } } if (p.type === 'traffic_signal' && p.hi > 5) slab(-7, 5.6, -0.2, 0, 6.6, 0.3); }
        else slab(p.x0, p.lo, p.z0, p.x1, p.hi, p.z1);
      }
      if (hl < 1e-4) break;
    }
    if (best) { out.t = bt; out.x = ox + dx * bt; out.y = oy + dy * bt; out.z = oz + dz * bt; } return best;
  }

  heat(p, x, y, z, dt, dir) {
    p.by = 'hero'; this.app.rep.tag(p, x, y, z); p.heat += dt; const L = this.local(p, x, y, z, C), P = this.app.particles;
    if (p.crown && L.y > p.crown.y - p.crown.r * 0.75) { if (p.heat > 0.35) this.ignite(p); return; }
    p.burn = Math.min(0.75, p.burn + dt * 0.35); this.props.burn(p.i, p.burn); if (p.sp.glass) this._glass(p);
    const need = p.sp.tree ? 0.8 + p.pole * 2.2 : p.pole ? 0.4 : p.mass > 400 ? 1.6 : 0.8; if (p.heat < need) return; p.heat = 0;
    if (p.sp.tree) this.ignite(p);
    if (p.st === ST.FIXED) { this.strike(p, x, y, z, dir.x * (p.pole ? 2.5 : 6), 0.5, dir.z * (p.pole ? 2.5 : 6), { by: 'hero', snap: true }); if (p.body && p.pole) { const a = Math.hypot(dir.x, dir.z) || 1; p.body.setAngvel({ x: dir.z / a * 0.7, y: 0, z: -dir.x / a * 0.7 }, true); } P.sparks(x, y, z, 0, 0.5, 0, 12); } else if (p.st !== ST.HELD) this.strike(p, x, y, z, dir.x * 5, 1, dir.z * 5, { by: 'hero', quiet: true });
  }
  ignite(p) { if (p.fire > 0 || p.burnt || !p.sp.tree) return; p.fire = 11 + p.s * 9; p.fire0 = p.fire; p.acc = 0; this.burning.push(p); this.stats.burnt++; this._report(p, p.x, p.y + 3, p.z); this.app.crowd.alarm(p.x, p.z, 26, 1); }

  // the one he can lay hands on
  reach(x, y, z, r) { let best = null, bd = r; for (const p of this.near(x, z, r + 1, [])) { if (p.st === ST.HELD || p.stub || p.deco || p.sp.flat || p.type === 'roof_hut' || p.type === 'screen_wall') continue; this.local(p, x, y, z, A); const x0 = p.pole ? -p.pole : p.x0, x1 = p.pole || p.x1, z0 = p.pole ? -p.pole : p.z0, z1 = p.pole || p.z1, d = Math.hypot(Math.max(0, x0 - A.x, A.x - x1), Math.max(0, p.lo - A.y, A.y - p.hi), Math.max(0, z0 - A.z, A.z - z1)); if (d < bd) { bd = d; best = p; } } this.reachD = bd; return best; }
  lift(p) {
    const n = this.stats.broken; if (p.st === ST.FIXED) { this.strike(p, p.x, p.y + 0.25, p.z, 0, 0.5, 0, { by: 'hero', snap: true, quiet: true }); this.stats.broken = n; }
    this._drop(p); p.st = ST.HELD; p.v = 0; const k = this.loose.indexOf(p); if (k >= 0) this.loose.splice(k, 1); p.by = 'hero'; this.app.rep.tag(p, p.x, p.y, p.z);
    // how it lies in his hands: long things along the way he faces, the rest upright
    p.long = !!p.pole || p.hi - p.lo > 2.6; p.grip = p.long ? p.lo + (p.hi - p.lo) * (p.sp.tree ? 0.24 : 0.42) : p.lo;
  }
  // pos: the point between his hands; yawQ: which way he faces
  hold(p, x, y, z, yawQ, k, from) {
    if (p.long) Q.copy(yawQ).multiply(Q2.setFromEuler(E.set(Math.PI / 2, 0, 0))); else Q.copy(yawQ); if (k < 1) Q.copy(from.q).slerp(Q2.copy(Q), k);
    A.set(p.pole ? 0 : -(p.x0 + p.x1) / 2, -p.grip, p.pole ? 0 : -(p.z0 + p.z1) / 2).applyQuaternion(Q); const tx = x + A.x, ty = y + A.y, tz = z + A.z;
    this.carry(p, from.x + (tx - from.x) * k, from.y + (ty - from.y) * k, from.z + (tz - from.z) * k, Q);
  }
  carry(p, x, y, z, q) { p.x = x; p.y = y; p.z = z; p.q.copy(q); this.props.place(p.i, x, y, z, q.x, q.y, q.z, q.w); }
  release(p, vx, vy, vz, spin = 0) { this.free(p, vx, vy, vz, spin); p.grace = 2; p.thrown = this._t; }

  // His body against them: walking he is stopped, fast he goes through and they fly.
  resolve(c, r, player) {
    let hit = null; const sp = player.vel.length();
    for (const p of this.near(c.x, c.z, 1.2, this._n || (this._n = [])).slice()) {
      if (p.st === ST.HELD || p.sp.flat || p.deco || (p.st === ST.DYN && sp < 11)) continue; if (c.y - r > p.y + p.h + 1 && p.st === ST.FIXED) continue; if (p.sp.shed && p.st === ST.FIXED && sp <= 10 && c.y + r < p.y + p.sp.shed) continue;      /* under the scaffold's deck: the way is open */
      this.local(p, c.x, c.y, c.z, A); const x0 = p.pole ? -p.pole : p.x0, x1 = p.pole || p.x1, z0 = p.pole ? -p.pole : p.z0, z1 = p.pole || p.z1, y0 = p.lo, y1 = p.hi;
      const reachY = 0.6, qy = Math.max(y0, Math.min(y1, A.y)); if (Math.abs(A.y - qy) > r + reachY) continue;
      const qx = Math.max(x0, Math.min(x1, A.x)), qz = Math.max(z0, Math.min(z1, A.z)), dx = A.x - qx, dz = A.z - qz, d2 = dx * dx + dz * dz, rr = p.pole ? r * 0.75 : r; if (d2 > rr * rr) continue;
      const over = A.y - y1;                                                                      // above its top: he stands on it
      if (sp > 10) { if (this._t - (p.ram || -9) > 0.35 && A.y - y1 < r * 0.6) { p.ram = this._t; const k = Math.min(1, 46 / sp) * 0.8; this.strike(p, c.x, Math.max(p.y + 0.3, Math.min(c.y, p.y + 1.6)), c.z, player.vel.x * k, player.vel.y * k * 0.4, player.vel.z * k, { by: 'hero' }); this.app.cam.addShake(Math.min(0.5, p.mass / 900)); if (p.mass > 300) player.vel.multiplyScalar(0.96); } continue; }
      if (p.st === ST.REST && y1 - y0 < 0.35) continue; if (p.st === ST.REST && p.mass < 60) { this.strike(p, c.x, p.y + 0.1, c.z, player.vel.x, 0.5, player.vel.z, { by: 'hero', quiet: true }); continue; }
      if (p.mass < 20) { if (sp > 1) this.strike(p, c.x, p.y + 0.4, c.z, player.vel.x * 1.1, 0.8, player.vel.z * 1.1, { by: 'hero', quiet: true }); continue; }
      if (over > -0.25 && !p.pole) { if (over < r + 0.45 && player.vel.y <= 0.5 && player.mode === 'air') { hit = { nx: 0, ny: 1, nz: 0, depth: 0, vn: player.vel.y, prop: p }; } continue; }
      let nx, nz, dep; if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; dep = rr - d; } else { const ex = Math.min(A.x - x0, x1 - A.x), ez = Math.min(A.z - z0, z1 - A.z); if (ex < ez) { nx = A.x - x0 < x1 - A.x ? -1 : 1; nz = 0; dep = ex + rr; } else { nx = 0; nz = A.z - z0 < z1 - A.z ? -1 : 1; dep = ez + rr; } }
      B.set(nx, 0, nz).applyQuaternion(p.q); B.y = 0; if (B.lengthSq() < 0.01) continue; B.normalize(); c.x += B.x * dep; c.z += B.z * dep; hit = { nx: B.x, ny: 0, nz: B.z, depth: dep, vn: player.vel.x * B.x + player.vel.z * B.z, prop: p };
    }
    return hit;
  }
  // which way somebody on foot turns to get round what stands in front of them (and is kept out of it)
  steer(ag, fx, fz) {
    let side = 0;
    for (const p of this.near(ag.x, ag.z, 1.5, this._w || (this._w = []))) {
      if (p.sp.flat || p.deco || p.st === ST.DYN || p.st === ST.HELD || (p.sp.shed && p.st === ST.FIXED) || Math.abs(p.y - ag.y) > 1.5) continue; this.local(p, ag.x, p.y, ag.z, A); const r = p.pole;
      const x0 = r ? -r : p.x0, x1 = r || p.x1, z0 = r ? -r : p.z0, z1 = r || p.z1, qx = Math.max(x0, Math.min(x1, A.x)), qz = Math.max(z0, Math.min(z1, A.z)); C.set(qx - A.x, 0, qz - A.z).applyQuaternion(p.q); const d = Math.hypot(C.x, C.z);
      if (d < 1e-3) { ag.x += (ag.b ? Math.sign((ag.b.x0 + ag.b.x1) / 2 - ag.x) : 1) * 0.02; ag.z += (ag.b ? Math.sign((ag.b.z0 + ag.b.z1) / 2 - ag.z) : 1) * 0.02; continue; }
      if (d < 0.34) { ag.x -= C.x / d * (0.34 - d) * 0.6; ag.z -= C.z / d * (0.34 - d) * 0.6; }
      const ahead = (C.x * fx + C.z * fz) / d; if (d > 1.5 || ahead < 0.15) continue; const m = this.mid(p, B2), lat = (m.x - ag.x) * fz - (m.z - ag.z) * fx; side += (lat > 0 ? -1 : 1) * (1.5 - d) * 0.9;
    }
    return side;
  }
  topAt(x, z, y) { let top = null; for (const p of this.near(x, z, 0.5, this._tp || (this._tp = []))) { if (p.pole || p.st === ST.HELD || p.st === ST.DYN || p.sp.flat || p.mass < 60) continue; this.local(p, x, p.y, z, A); if (A.x < p.x0 - 0.15 || A.x > p.x1 + 0.15 || A.z < p.z0 - 0.15 || A.z > p.z1 + 0.15) continue; const t = p.y + p.hi; if (t < y + 0.45 && t > y - 0.6 && (top === null || t > top)) top = t; } return top; }

  // ---------------------------------------------------------------- time

  step(dt) {
    this._t += dt; const app = this.app, world = app.physics.world, player = app.player; this._st = (this._st || 0) - dt; if (this._st <= 0) { this._st = 0.12; this._signals(false); }
    // cars that have come loose mow things down; driven ones that leave the road do too
    for (const c of app.traffic.loose) {
      if (c.mode !== 3 || !c.body || c.v < 1.6 || c.y > 60) continue; const v = c.body.linvel(); if (c.v > 4) app.shops?.sweep(c.x, c.y + 0.7, c.z, v, c.rad * 0.85);
      for (const p of this.near(c.x, c.z, c.rad + 0.6, this._c || (this._c = [])).slice()) {
        if (p.st === ST.HELD || p.sp.flat || this._t - (p.car || -9) < 0.25) continue; this.mid(p, C); const at = B.set(p.pole ? p.x : C.x, Math.max(p.y + 0.4, Math.min(p.y + p.h, c.y + 0.6)), p.pole ? p.z : C.z); app.traffic.toLocal(c, at.x, at.y, at.z, A);
        const pr = p.pole || Math.min(p.x1 - p.x0, p.z1 - p.z0) / 2; if (Math.abs(A.x) > c.hw + pr || A.z < c.z0 - pr || A.z > c.z1 + pr || A.y > c.h + 0.4 || A.y < -0.6) continue;
        p.car = this._t; const R = app.rep, cur = R._cur; R._cur = c.cause || cur;          /* what the car knocks over follows from whatever set the car going */
        const gave = this.strike(p, at.x, Math.max(p.y + 0.3, c.y + 0.5), at.z, v.x, Math.max(0, v.y) + 0.5, v.z, { by: c.by, quiet: false }), m = p.mass / c.mass; R._cur = cur;
        if (gave) { const k = Math.max(0.35, 1 - Math.min(0.65, m * 0.55)); c.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true); if (p.mass > 100) app.traffic.damage(c, at.x, c.y + 0.6, at.z, Math.min(16, c.v * 0.6), c.by); }
        else if (p.mass > 100 && c.v > 2) { c.body.setLinvel({ x: -v.x * 0.15, y: v.y, z: -v.z * 0.15 }, true); app.traffic.damage(c, at.x, c.y + 0.6, at.z, c.v, c.by); c.pv = c.body.linvel(); c.grace = 2; }
      }
    }
    // loose pieces
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const p = this.loose[i], b = p.body; if (!b || p.st !== ST.DYN) { if (p.st !== ST.HELD && !b) this.loose.splice(i, 1); continue; }
      const t = b.translation(), q = b.rotation(), v = b.linvel(); p.x = t.x; p.y = t.y; p.z = t.z; p.q.set(q.x, q.y, q.z, q.w); p.v = Math.hypot(v.x, v.y, v.z); p.age += dt; this._grid(p); this.props.place(p.i, t.x, t.y, t.z, q.x, q.y, q.z, q.w);
      if (p.v > 5) { const m = this.mid(p, C); app.rep.within(p.cause, () => app.shops?.sweep(m.x, m.y, m.z, v, p.pole ? 0.6 : p.rad * 0.7, p.by)); } if (p.sp.indoor || p.room) { const r = app.shops?.roomAt(p.x, p.y, p.z) ? 1 : 0; if (r !== p.in) { p.in = r; this.props.indoor(p.i, r); } }
      const sev = Math.hypot(v.x - p.pv.x, v.y - p.pv.y + 9.81 * dt, v.z - p.pv.z); p.pv = v;
      if (p.grace > 0) p.grace--; else if (sev > 3) {
        const c = this.mid(p, C); if (sev > 4) app.audio?.crash?.(c.x, c.y, c.z, Math.min(1.5, sev * p.mass / 2600 + 0.15)); if (p.mass > 120 && sev > 6) app.particles.dustBurst(c.x, Math.max(0.2, c.y), c.z, 0, 0.4, 0, 0.25, [0.5, 0.48, 0.44]); if (p.sp.tree) this._leaves(p, Math.min(22, sev * 2 | 0)); if (p.sp.glass) this._glass(p);
        // thrown hard at a wall it leaves a hole, as a car does
        if (sev > 14 && p.mass > 35 && Math.abs(v.y - p.pv.y) < sev) { const w = app.solids.resolveSphere({ x: c.x, y: Math.max(1, c.y), z: c.z }, 1.8); if (w && w.box && w.box.ref && w.box.ref.type === 'building') app.destruction.wallHit(w.box, c.x, Math.max(0.8, c.y), c.z, w.nx, 0, w.nz, { radius: Math.min(2.4, 0.5 + sev * 0.03 + p.mass * 0.0008), depth: Math.min(1.2, sev * 0.03), shatter: 2 + sev * 0.15, vel: { x: -w.nx * sev, y: 0, z: -w.nz * sev } }); }
      }
      // people in its way
      if (p.v > 5 && p.mass > 12) { const c = this.mid(p, C), r = p.pole ? Math.min(4, (p.hi - p.lo) / 2) : p.rad; for (const ag of app.crowd.around(c.x, c.z, r + 1)) { if (ag.state === 5 || ag.state === 7) continue; this.local(p, ag.x, ag.y + 0.9, ag.z, A); const w = p.pole ? p.pole + 0.35 : 0.35; if (A.y < p.lo - 0.5 || A.y > p.hi + 0.5 || A.x < (p.pole ? 0 : p.x0) - w || A.x > (p.pole ? 0 : p.x1) + w || A.z < (p.pole ? 0 : p.z0) - w || A.z > (p.pole ? 0 : p.z1) + w) continue; const dead = p.v > 9 && p.mass > 30; if (app.crowd.knock(ag, v.x * 0.7, 2 + Math.abs(v.y) * 0.2, v.z * 0.7, { dead, spin: 4 }) && (p.by === 'hero' || p.by === 'rival')) app.rep.report({ type: EV.CIVILIAN_HURT, x: ag.x, y: ag.y, z: ag.z, killed: dead ? 1 : 0, hurt: dead ? 0 : 1, method: p.by === 'rival' ? 'rival' : 'debris', target: ag.kind || 'civilian', victim: ag, cause: p.cause }); } }
      // cars it lands on or runs into
      if (p.v > 6 && p.mass > 30) { const c = this.mid(p, C); for (const o of app.traffic.near) { if (o.mode === 4 || Math.hypot(o.x - c.x, o.z - c.z) > o.rad + 0.6 || c.y > o.y + o.h + 0.8 || this._t - (o.byProp || -9) < 0.5) continue; app.traffic.toLocal(o, c.x, c.y, c.z, A); if (Math.abs(A.x) > o.hw + 0.4 || A.z < o.z0 - 0.4 || A.z > o.z1 + 0.4) continue; o.byProp = this._t; app.rep.within(p.cause, () => app.traffic.damage(o, c.x, c.y, c.z, Math.min(24, p.v * Math.min(1, p.mass / 180)), p.by)); if (p.mass > 80) { const f = app.traffic.free(o), k = Math.min(0.6, p.mass / o.mass); f.applyImpulse({ x: v.x * o.mass * k, y: 1.5 * o.mass * k, z: v.z * o.mass * k }, true); } } }
      p.rest = p.v < 0.2 || b.isSleeping() ? p.rest + dt : 0; if (p.rest > 0.8 || p.age > 22 || t.y < -20) { if (t.y < -20) { this.remove(p); continue; } this._settle(p); }
    }
    // the wind of his passing
    if (player.speed > 28 && player.altitude < 60) { this._gt = (this._gt || 0) - dt; if (this._gt <= 0) { this._gt = 0.05; this.gust(player.pos.x, player.pos.y, player.pos.z, player.vel.x, player.vel.z, 5 + player.speed * 0.06, Math.min(2.4, player.speed / 90)); } }
    // burning trees: the crown goes first, then it is a black skeleton
    for (let i = this.burning.length - 1; i >= 0; i--) {
      const p = this.burning[i]; if (p.dead) { this.burning.splice(i, 1); continue; } p.fire -= dt; const k = 1 - Math.max(0, p.fire) / p.fire0; p.burn = Math.min(1, k * 1.25); p.loss = Math.max(0, k * 1.35 - 0.3); this.props.burn(p.i, p.burn); this.props.broken(p.i, p.loss); p.acc += dt * (k < 0.7 ? 1 : 0.35);
      while (p.acc > 0.045) { p.acc -= 0.045; const r = p.crown.r * 0.85; A.set((Math.random() - 0.5) * r * 1.5, p.crown.y + (Math.random() - 0.6) * r, (Math.random() - 0.5) * r * 1.5).applyQuaternion(p.q); app.particles.fire(p.x + A.x, p.y + A.y, p.z + A.z, 0.6 + p.s * 0.9); }
      if (p.fire <= 0) { p.burnt = true; this.props.broken(p.i, 1.1); p.loss = 1.1; this.burning.splice(i, 1); }
    }
    // fountains play while they stand and he is near enough to see it
    for (const f of this.fountains) { if (f.st !== ST.FIXED || f.dead || Math.abs(f.x - player.pos.x) + Math.abs(f.z - player.pos.z) > 110) continue; f.acc = Math.min(0.2, (f.acc || 0) + dt); while (f.acc > 0.016) { f.acc -= 0.016; const a = Math.random() * 6.283, s = 0.25 + Math.random() * 0.55; app.particles.spawn(3.625, f.x, f.y + 1.72 * f.s, f.z, { vx: Math.cos(a) * s, vy: 2.6 + Math.random() * 0.9, vz: Math.sin(a) * s, size: 0.05 + Math.random() * 0.05, grow: 0.12, spin: 0, life: 0.62 + Math.random() * 0.1, color: [0.9, 0.95, 1], alpha: 0.5, drag: 0.2, gravity: 9.8 }); } }
    // water from broken hydrants and tanks
    for (let i = this.jets.length - 1; i >= 0; i--) { const j = this.jets[i]; j.t += dt; if (j.t > j.life) { this.jets.splice(i, 1); continue; } if (Math.hypot(j.x - player.pos.x, j.z - player.pos.z) > 260) continue; const f = Math.min(1, (j.life - j.t) / 8); j.acc += dt; while (j.acc > 0.006) { j.acc -= 0.006; const a = Math.random() * 6.283, s = Math.random() * 1.7; app.particles.spawn(3.625, j.x + (Math.random() - 0.5) * 0.15, j.y + 0.2, j.z + (Math.random() - 0.5) * 0.15, { vx: Math.cos(a) * s, vy: (9.5 + Math.random() * 2.5) * f, vz: Math.sin(a) * s, size: (0.13 + Math.random() * 0.16) * j.size, grow: 0.1, spin: 0, life: 1.9 + Math.random() * 0.5, color: [0.9, 0.95, 1], alpha: 0.55, drag: 0.25, gravity: 9.8 }); } }
    void world;
  }
}
