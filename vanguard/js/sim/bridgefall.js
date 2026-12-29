// Sixty metres of the Bay Bridge tear loose at one end with cars still on them. He can go under it and hold it up, but it
// will not lie still on his hands: held level the cars drive off, let it tip and they slide into the bay. When the last
// one is off he lets go and the piece falls. Nobody there to hold it: it falls with everybody on it.
import * as THREE from 'three/webgpu';
import { M } from './traffic.js';
import { bridgeHeight as H } from '../world/city.js';
import { P as PART } from '../gfx/particles.js';

const S0 = 880, S1 = 940, HOLD = S1 - 5, LEVEL = 0.42, SHUT = 330, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), R = Math.random, E = new THREE.Euler();
const TYPES = ['sedan', 'suv', 'hatchback', 'sedan_b', 'van', 'suv_b', 'hatchback_b', 'sedan_c'];

export class BridgeFall {
  constructor(app) { this.app = app; this.state = 'whole'; this.D = 0; this.tilt = 0; this.t = 0; }
  get B() { return this.app.outland.bridge; }
  // how far the deck has dropped at a place on the loose piece
  sink(s, z) { const k = cl((s - S0) / (S1 - S0)); return this.D * (this.state === 'falling' || this.state === 'open' ? 0.45 + 0.55 * k : k) - this.tilt * k * (z - this.B.z) * 0.11; }

  // the parts of the bridge meshes that belong to the loose piece, and the hangers over it
  _parts() {
    if (this.parts) return; const B = this.B; this.parts = [];
    for (const m of B.meshes) {
      const road = m.name === 'bridge_road'; if (!road && m.name !== 'bridge_cable') continue; const p = m.geometry.attributes.position, ix = m.geometry.index.array, set = new Set();
      for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], s = B.x0 - (p.getX(a) + p.getX(b) + p.getX(c)) / 3; if (s < S0 + (road ? 0.4 : 0.02) || s > S1 + (road ? -0.4 : 0.3)) continue;          /* the cross beams at both ends stay with the bridge */ if (!road) { const xs = [p.getX(a), p.getX(b), p.getX(c)], ys = [p.getY(a), p.getY(b), p.getY(c)]; if (Math.max(...xs) - Math.min(...xs) > 0.4 || Math.max(...ys) - Math.min(...ys) < 1.5) continue; } set.add(a); set.add(b); set.add(c); }
      if (set.size) { const v = [...set]; this.parts.push({ m, p, road, v, x: v.map(i => p.getX(i)), y: v.map(i => p.getY(i)), z: v.map(i => p.getZ(i)) }); }
    }
    this.boxes = this.app.solids.boxes.filter(q => q.ref?.type === 'bridge' && q.maxX - q.minX < 11 && q.maxX - q.minX > 9 && B.x0 - q.maxX > S0 - 0.5 && B.x0 - q.minX < S1 + 0.5 && Math.abs((q.minZ + q.maxZ) / 2 - B.z) < 1);
  }
  _bend(back = false) {
    const gone = this.state === 'open'; for (const a of this.parts) { for (let i = 0; i < a.v.length; i++) a.p.setY(a.v[i], back ? a.y[i] : !a.road || gone ? -90 : a.y[i] - this.sink(this.B.x0 - a.x[i], a.z[i])); a.p.needsUpdate = true; }
  }
  _solid(on) { for (const q of this.boxes) { q.off = !on; this.app.physics.refresh(q); } }

  // ---------------------------------------------------------------- the call

  start() {
    const app = this.app, T = app.traffic, B = this.B, p = app.player.pos, links = T.net.links.filter(l => l.h), into = links.find(l => l.dx > 0), out = links.find(l => l.dx < 0); if (this.state !== 'whole' || !into || !out || Math.hypot(p.x - B.X(S1), p.z - B.z) > 2300) return null;
    this._parts(); this.state = 'loose'; this.D = 1.3; this.tilt = 0; this.t = 0; this.into = into; this.links = links; const L = into.len; out.cut = S0 - 7; into.cut = L - S1 - 7; for (const c of T.cars.slice()) if (c.mode === M.DRIVE && c.seg.link?.h && Math.abs(B.x0 - c.x - (S0 + S1) / 2) < 46) T.remove(c);
    this._solid(false); this._bend(); app.props.blast(B.X(S0 + 10), H(S0 + 10) + 3, B.z, 13, 1.2, {}); app.props.blast(B.X(S1 - 10), H(S1 - 10) + 3, B.z, 13, 1.2, {});
    const cars = []; TYPES.forEach((t, i) => { const v = T.make(t, R()); if (!v) return; v.mode = M.SCRIPT; v.occ = null; const lane = into.lanes[i % 2]; cars.push({ v, s: S0 + 6.5 + i * 6.6, z: B.z + lane.off, lane, sp: 0, n: 1 + Math.floor(R() * 3), slide: 0 }); });
    const c = this.c = { x: B.X(S1), y: H(S1) - 4, z: B.z, near: 150, left: 85, b: 0, vb: 0, ph: R() * 6, up: 0, cars, total: cars.reduce((n, q) => n + q.n, 0), what: 'Bay Bridge coming apart, cars on it', radio: 'The Bay Bridge is coming apart. Sixty metres of the roadway hang by one end, with cars on them.', tip: ['Bridge police', 'It is only hanging at one end. Get under the loose end and hold it up, level, until they have driven off.'] };
    c.panel = () => c.held ? c.up < 0.95 ? { title: 'LIFT', text: 'Bringing it back up', k: c.up } : { title: 'HOLD IT LEVEL', text: `${c.saved} of ${c.total} off the bridge${Math.abs(c.b) > LEVEL ? ' · tipping, nobody dares to move' : ' · they are driving'}`, k: 0.5 + cl(c.b, -1, 1) * 0.5, dot: true, zone: [0.5 - LEVEL / 2, 0.5 + LEVEL / 2], hot: Math.abs(c.b) > LEVEL } : { title: 'THE BRIDGE IS FALLING', text: `${c.total - c.saved - c.lost} people on the loose piece · it holds for about ${Math.max(0, Math.round(c.left))} s`, k: 1 - c.left / 85, hot: c.left < 20 };
    c.grab = (x, y, z) => { const s = B.x0 - x, k = cl(s, S0 + 22, S1 + 2), under = H(k) - this.sink(k, z) - 5.4; return y > under + 4 ? 99 : Math.hypot(s - k, y - under, Math.max(0, Math.abs(z - B.z) - 9)) - 6; };
    c.hold = { pose: 'car', load: 4.5, hints: [['move', 'Left and right: keep it level'], ['grab', 'Let go']], taken: () => { c.up = 0; c.D0 = this.D; c.side = Math.sign(Math.sin(app.cam.yaw)) || 1;          /* so that the way he pushes is the way it tips on the screen */ c.vb = 0; const q = app.player.pos; c.from = { x: q.x, y: q.y, z: q.z }; app.audio?.groan?.(c.x, c.y, c.z, 1.2); app.cam.addShake(0.6); }, release: () => { if (this.state === 'loose') { c.left = Math.min(c.left, 14); app.player.vel.set(0, -8, 0); } }, steer: (dt, input, cam, pl) => this._hold(c, dt, input, cam, pl) };
    c.step = (q, dt) => this._step(c, dt); c.done = () => { this.fall(); this.c = null; }; this._cars(c, 0); return c;
  }
  _hold(c, dt, input, cam, pl) {
    const app = this.app, B = this.B; c.up = Math.min(1, c.up + dt / 1.8); const u = c.up * c.up * (3 - 2 * c.up); this.D = c.D0 + (0.25 - c.D0) * u; const n = Math.sin(c.t * 0.83 + c.ph) + 0.7 * Math.sin(c.t * 1.71 + c.ph * 2.3), ready = c.up > 0.95; if (ready) { c.vb += (0.8 * c.b + 0.4 * n + 2.5 * (input.move?.x || 0)) * dt; c.vb *= Math.exp(-1.7 * dt); c.b += c.vb * dt; }
    if (Math.abs(c.b) > 1) { c.b = Math.sign(c.b) * 0.55; c.vb = -Math.sign(c.b) * 0.3; const q = c.cars.filter(q => !q.off && !q.gone && q.s > S0 + 2).sort((a, b) => b.s - a.s)[0]; if (q) this._lose(c, q); app.cam.addShake(0.7); app.audio?.groan?.(c.x, c.y, c.z, 1.6); }
    this.tilt = c.b * c.side; const k = Math.sin(app.time * 31) * 0.012 * (0.4 + Math.abs(c.b)), y = H(HOLD) - this.sink(HOLD, B.z) - 5.45 - 2.02 + k, f = Math.min(1, c.up * 2.2), o = c.from; pl.pos.set(o.x + (B.X(HOLD) - o.x) * f, o.y + (y - o.y) * f, o.z + (B.z - o.z) * f); pl.vel.set(0, 0, 0); pl.mode = 'air'; pl.onGround = false; pl.yaw = cam.yaw; pl.pitch = 0; pl.roll = -c.b * 0.12; pl.throttle = 0; pl.speed = 0; pl.altitude = pl.pos.y;
    if ((this._gr = (this._gr || 0) - dt) <= 0) { this._gr = 1.6 + R(); app.audio?.groan?.(B.X(S1 - R() * 40), y + 6, B.z, 0.5 + Math.abs(c.b)); app.particles.dustBurst(B.X(S1 - R() * 50), y + 6, B.z + (R() - 0.5) * 16, 0, -0.6, 0, 0.5); }
  }
  _step(c, dt) {
    const app = this.app; c.x = this.B.X(HOLD); c.z = this.B.z; c.y = H(HOLD) - this.D - 5; if (!c.held) { c.left -= dt * (c.seenHero ? 1 : 0.7); const k = cl(1 - c.left / 85); this.D += (1.3 + 4.6 * k * k - this.D) * Math.min(1, dt * 1.5); this.tilt += (0.25 * Math.sin(c.t * 0.5) * k - this.tilt) * Math.min(1, dt); if (c.left <= 0) { for (const q of c.cars) if (!q.off && !q.gone) this._lose(c, q); return app.bigs.finish(c, c.saved ? 'messy' : 'lost', { text: c.saved ? `${c.saved} got off. ${c.lost} went into the bay with the roadway.` : 'The roadway fell into the bay with everybody on it.' }); } }
    this._bend(); this._cars(c, dt); if (c.saved + c.lost >= c.total) app.bigs.finish(c, !c.saved ? 'lost' : c.lost ? 'messy' : 'clean', { at: { x: this.B.X(S0 - 20), y: H(S0), z: this.B.z }, text: `${c.saved} people drove off${c.lost ? `, ${c.lost} did not` : ''}. You can let it go now, and you do.` });
  }
  _lose(c, q) { const T = this.app.traffic, v = q.v; q.gone = true; c.lost += q.n; T.free(v, 0, -2, Math.sign(this.tilt || R() - 0.5) * -7); (this.wet || (this.wet = [])).push(v); this.app.audio?.scream?.(v.x, v.y, v.z); this.app.hud?.toast('Bridge police', `A car went over the side. ${q.n} ${q.n === 1 ? 'person' : 'people'} in it.`, 'radio'); }
  _cars(c, dt) {
    const T = this.app.traffic, B = this.B, go = c.held && c.up > 0.95 && Math.abs(c.b) < LEVEL;
    for (const q of c.cars) {
      if (q.gone || q.off) continue; const v = q.v, free = q.s < S0; if (v.dead || v.mode !== M.SCRIPT) { q.gone = true; if (!free) c.lost += q.n; continue; } let want = free ? 14 : go ? 5 : 0; for (const o of c.cars) if (o !== q && !o.gone && !o.off && o.lane === q.lane && o.s < q.s && q.s - o.s < 7) want = Math.min(want, o.sp * 0.9); q.sp += cl(want - q.sp, -9 * dt, 3 * dt); q.s -= q.sp * dt;
      if (!q.safe && q.s < S0 - 3) { q.safe = true; c.saved += q.n; if (R() < 0.5) this.app.audio?.horn?.(v.x, v.y, v.z, v.r, 0.5); } if (q.s < S0 - 28) { q.off = true; this._join(q); continue; }
      const f = q.s - 1.35, b = q.s + 1.35, yf = H(f) - (f > S0 ? this.sink(f, q.z) : 0), yb = H(b) - (b > S0 ? this.sink(b, q.z) : 0), x = B.X(q.s); v.px = v.x; v.py = v.y; v.pz = v.z; v.pq.copy(v.q); v.x = x; v.y = (yf + yb) / 2 + 0.03; v.z = q.z; v.yaw = Math.PI / 2; const k = cl((q.s - S0) / (S1 - S0)); v.q.setFromEuler(E.set(-Math.atan2(yf - yb, 2.7), v.yaw, -this.tilt * k * 0.11, 'YXZ')); v.spin = (v.spin + q.sp * dt / v.R) % 6.28318; if (!dt) { v.px = v.x; v.py = v.y; v.pz = v.z; v.pq.copy(v.q); }
    }
    void T;
  }
  // back among the ordinary traffic
  _join(q) { const T = this.app.traffic, v = q.v, l = this.into; v.mode = M.DRIVE; v.seg = q.lane; v.s = l.len - q.s; v.v = q.sp; v.want = 1; v.calm = R(); v.occ = { alive: true }; T._next(v); q.lane.cars.push(v); v.ax = v.x + v.wb / 2; v.az = v.z; v.bx = v.x - v.wb / 2; v.bz = v.z; }

  // ---------------------------------------------------------------- it falls, and is mended when nobody looks

  fall() { if (this.state !== 'loose') return; this.state = 'falling'; this.vy = 0; this.t = 0; this.app.audio?.groan?.(this.B.X(S1), H(S1), this.B.z, 2); this.app.audio?.play?.('crack', this.B.X(S0), H(S0), this.B.z, { gain: 1.4, ref: 50 }); }
  step(dt) {
    const app = this.app, B = this.B; if (this.wet?.length) for (let i = this.wet.length - 1; i >= 0; i--) { const v = this.wet[i]; if (v.dead) this.wet.splice(i, 1); else if (v.y < 0.4) { this._splash(v.x, v.z, 0.5); app.traffic.remove(v); this.wet.splice(i, 1); } }
    if (this.state === 'falling') { this.vy += 9.8 * dt; this.D += this.vy * dt; this.tilt *= 1 - dt; this.t += dt; if (this.D > H(S1) + 4 && !this.hit) { this.hit = true; for (let i = 0; i < 6; i++) this._splash(B.X(S0 + 5 + i * 10), B.z + (R() - 0.5) * 10, 1.6); app.audio?.play?.('splash_big', B.X((S0 + S1) / 2), 0, B.z, { gain: 1.4, ref: 80, wet: 0.4 }); app.cam.addShake(cl(1 - Math.hypot(app.player.pos.x - B.X(S1), app.player.pos.z - B.z) / 300)); } this._bend(); if (this.D > 95) { this.state = 'open'; this.hit = false; this.t = SHUT; this._bend(); app.news?.push?.('Bay Bridge closed: sixty metres of it are on the bottom of the bay', 'neutral', { x: B.X(S1), z: B.z }); } }
    else if (this.state === 'open' && (this.t -= dt) <= 0 && Math.hypot(app.player.pos.x - B.X(S1), app.player.pos.z - B.z) > 800) { this.state = 'whole'; this.D = this.tilt = 0; this._bend(true); this._solid(true); for (const l of this.links) l.cut = undefined; }
  }
  _splash(x, z, k) { const P = this.app.particles; for (let i = 0; i < 26 * k; i++) { const a = R() * 6.283, r = R() * 5 * k; P.spawn(PART.WATER, x + Math.sin(a) * r, 0.5, z + Math.cos(a) * r, { vx: Math.sin(a) * 5, vy: 9 + R() * 14 * k, vz: Math.cos(a) * 5, size: 1.2 + R() * 1.6 * k, grow: 2.4, life: 1.6 + R(), drag: 0.6, gravity: 9 }); } if (k < 1) this.app.audio?.play?.('splash_big', x, 0, z, { gain: 0.6, ref: 40, wet: 0.3 }); }
}
