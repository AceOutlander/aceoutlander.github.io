// The airliners of Harrow Bay: parked ones, take-offs and landings, and flight HB 417, which loses an engine over the
// city. Vanguard can get under it and carry it down (water, runway or a wide road), lose it, or let it fall.
// Model space: nose towards +z, y up, origin in the middle of the fuselage.
import * as THREE from 'three/webgpu';
import { attribute, float, vec3, mix, texture, step, fract, positionGeometry, smoothstep } from 'three/tsl';
import { Kit } from '../world/kit.js';
import { EV } from '../core/events.js';
import { P as PART } from '../gfx/particles.js';
import { PSTATE as S } from './crowd.js';

const E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const HULL = { r: 2.05, nose: 19, tail: -19, span: 17, belly: -2.1 };

function hull(k, part) {                                             // fuselage rings along z: [z, radius, centre height]
  const R = [[19, 0.05, -0.55], [18.7, 0.5, -0.5], [18, 1.0, -0.38], [16.8, 1.52, -0.2], [15, 1.9, -0.05], [13, 2.05, 0], [6, 2.05, 0], [0, 2.05, 0], [-7, 2.05, 0], [-10, 1.95, 0.1], [-13, 1.55, 0.45], [-16, 0.95, 0.95], [-18.4, 0.42, 1.3], [-19, 0.1, 1.4]], N = 28, cols = [[0.66, 0.66, 0.64], [0.05, 0.13, 0.2]];
  const rows = R.map(([z, r, y], i) => { const b = k.n, q = R[Math.max(0, i - 1)], w = R[Math.min(R.length - 1, i + 1)], sl = -(w[1] - q[1]) / (w[0] - q[0] || 1); for (let j = 0; j <= N; j++) { const a = j / N * 6.28318, c = Math.sin(a), s = Math.cos(a); k.paint(s < -0.55 ? [0.3, 0.32, 0.34] : cols[0], 0, 0.28, 0.1); k.vert(c * r, y + s * r, z, c, s, sl, z, a); } return b; });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const a = rows[i] + j, b = rows[i + 1] + j; k.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const s of [-1, 1]) {                                          // stripe, windows, doors, cockpit
    k.paint(cols[1], 0, 0.3, 0.1); const sx = (y, e = 0.012) => s * (Math.sqrt(2.05 * 2.05 - y * y) + e), q = (y0, y1, z0, z1, e) => s > 0 ? k.quad([sx(y0, e), y0, z1], [sx(y0, e), y0, z0], [sx(y1, e), y1, z0], [sx(y1, e), y1, z1]) : k.quad([sx(y0, e), y0, z0], [sx(y0, e), y0, z1], [sx(y1, e), y1, z1], [sx(y1, e), y1, z0]);
    q(-0.42, -0.2, -8, 13); q(-0.2, -0.05, -8, 13); k.paint([0.012, 0.016, 0.02], 0, 0.12); for (let z = -7.6; z < 12; z += 0.56) q(0.32, 0.68, z, z + 0.26, 0.02); k.paint([0.36, 0.37, 0.38], 0, 0.4); for (const z of [12.3, -8.6, 2.4]) { q(-0.75, 1.05, z, z + 0.05, 0.02); q(-0.75, 1.05, z + 0.85, z + 0.9, 0.02); q(1.0, 1.06, z, z + 0.9, 0.02); }
    k.paint([0.015, 0.022, 0.028], 0, 0.08); { const rad = z => { let i = 0; while (R[i + 1][0] > z) i++; const a = R[i], b = R[i + 1], t = (a[0] - z) / (a[0] - b[0]); return [a[1] + (b[1] - a[1]) * t + 0.015, a[2] + (b[2] - a[2]) * t]; }, on = (a, z) => { const [r, y] = rad(z); return [s * Math.sin(a) * r, y + Math.cos(a) * r, z]; };      // cockpit glass, laid on the nose
      for (const [a0, a1, zb, zt, zb1, zt1] of [[0.05, 0.52, 17.75, 16.75, 17.62, 16.6], [0.58, 0.95, 17.6, 16.55, 17.2, 16.2], [1.01, 1.28, 17.1, 16.15, 16.5, 15.75]]) { const n = 3; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const P = (u, v) => { const a = a0 + (a1 - a0) * u; return on(a + v * 0, (zb + (zb1 - zb) * u) * (1 - v) + (zt + (zt1 - zt) * u) * v); }, A = P(i / n, j / n), B = P((i + 1) / n, j / n), C = P((i + 1) / n, (j + 1) / n), D = P(i / n, (j + 1) / n); s > 0 ? k.quad(A, B, C, D) : k.quad(B, A, D, C); } } }
  }
  const wing = (rx, ry, rz, tx, ty, tz, c0, c1, th, vert) => {         // a tapered aerofoil from root to tip
    const F = [[0, 0], [0.04, 0.55], [0.2, 1], [0.45, 0.85], [1, 0.04], [0.45, -0.45], [0.2, -0.55], [0.04, -0.35]], at = (x, y, z, c) => F.map(([u, t]) => vert ? [x + t * th * c, y, z - u * c] : [x, y + t * th * c, z - u * c]), A = at(rx, ry, rz, c0), B = at(tx, ty, tz, c1), fl = vert ? ty > ry : tx < rx;
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; fl ? k.quad(A[j], A[i], B[i], B[j]) : k.quad(A[i], A[j], B[j], B[i]); } for (let i = 1; i < 7; i++) fl ? k.tri(B[0], B[i + 1], B[i]) : k.tri(B[0], B[i], B[i + 1]);
  };
  for (const s of [-1, 1]) {
    k.paint([0.52, 0.53, 0.54], 0, 0.35, 0.3); wing(s * 1.2, -1.15, 6.2, s * 6.2, -0.72, 2.6, 7.2, 4.2, 0.06); wing(s * 6.2, -0.72, 2.6, s * 17, 0.35, -3.4, 4.2, 1.5, 0.055); k.paint(cols[1], 0, 0.3); wing(s * 17, 0.35, -3.4, s * 17.5, 2.0, -4.6, 1.5, 0.6, 0.05); k.paint([0.52, 0.53, 0.54], 0, 0.35, 0.3); wing(s * 0.5, 1.25, -14.6, s * 6.3, 1.75, -17.4, 3.4, 1.3, 0.05);
    if (part === 'all' || s > 0) engine(k, s);
  }
  k.paint(cols[1], 0, 0.3, 0.1); wing(0, 1.7, -11.8, 0, 7.9, -16.6, 5.6, 2.2, 0.05, true); k.paint([0.6, 0.24, 0.08], 0, 0.35, 0.3); for (const s of [-1, 1]) { const x = s * 0.16; const Q = [[x, 4.6, -15.4], [x, 4.6, -17.6], [x * 0.8, 6.2, -18.2], [x * 0.8, 6.2, -16.4]]; s > 0 ? k.quad(...Q) : k.quad(Q[1], Q[0], Q[3], Q[2]); }
}
function engine(k, s) {
  const x = s * 5.9, y = -1.95, ring = (z0, r0, z1, r1, inn) => { for (let j = 0; j < 22; j++) { const a = j / 22 * 6.28318, b = (j + 1) / 22 * 6.28318, A = [x + Math.sin(a) * r0, y + Math.cos(a) * r0, z0], B = [x + Math.sin(b) * r0, y + Math.cos(b) * r0, z0], C = [x + Math.sin(b) * r1, y + Math.cos(b) * r1, z1], D = [x + Math.sin(a) * r1, y + Math.cos(a) * r1, z1]; inn ? k.quad(B, A, D, C) : k.quad(A, B, C, D); } };
  k.paint([0.6, 0.6, 0.6], 0, 0.2, 0.9); ring(5.3, 0.95, 5.0, 1.12); k.paint([0.62, 0.62, 0.6], 0, 0.3, 0.1); ring(5.0, 1.12, 3.4, 1.16); ring(3.4, 1.16, 1.6, 0.82); k.paint([0.2, 0.19, 0.18], 0, 0.4, 0.8); ring(1.6, 0.6, 0.6, 0.36); k.paint([0.03, 0.03, 0.032], 0, 0.5); ring(5.3, 0.95, 4.4, 0.9, true); for (let j = 0; j < 22; j++) { const a = j / 22 * 6.28318, b = (j + 1) / 22 * 6.28318; k.paint(j % 2 ? [0.05, 0.05, 0.055] : [0.13, 0.13, 0.14], 0, 0.35, 0.8).tri([x, y, 4.6], [x + Math.sin(b) * 0.9, y + Math.cos(b) * 0.9, 4.4], [x + Math.sin(a) * 0.9, y + Math.cos(a) * 0.9, 4.4]); }
  k.paint([0.52, 0.53, 0.54], 0, 0.35, 0.3).box(x - 0.14, y + 0.9, -0.2, x + 0.14, y + 1.45, 3.6);
}
function gear(k) { for (const [x, z, n] of [[0, 14, 1], [-2.6, -1.4, 2], [2.6, -1.4, 2]]) { k.paint([0.5, 0.5, 0.5], 0, 0.3, 0.7).box(x - 0.09, -3.7, z - 0.09, x + 0.09, -1.5, z + 0.09); k.paint([0.02, 0.02, 0.02], 0, 0.8); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const zz = z + (n > 1 ? (i - 0.5) * 1.15 : 0), a = []; for (let j = 0; j < 14; j++) a.push([Math.cos(j / 14 * 6.283) * 0.55, Math.sin(j / 14 * 6.283) * 0.55]); const x0 = x + s * 0.18, x1 = x + s * 0.52; for (let j = 0; j < 14; j++) { const [z0, y0] = a[j], [z1, y1] = a[(j + 1) % 14], P = (X, Z, Y) => [X, -3.75 + Y, zz + Z]; const q = [P(x0, z0, y0), P(x1, z0, y0), P(x1, z1, y1), P(x0, z1, y1)]; s > 0 ? k.quad(q[1], q[0], q[3], q[2]) : k.quad(...q); s > 0 ? k.tri(P(x1, 0, 0), P(x1, z1, y1), P(x1, z0, y0)) : k.tri(P(x1, 0, 0), P(x1, z0, y0), P(x1, z1, y1)); } } } }

// painted aluminium: panel joints, rivet rows seen as faint lines, streaks of grime running back
function paintMaterial(env, burnt) {
  const m = new THREE.MeshStandardNodeMaterial(), c = attribute('kc', 'vec3'), kd = attribute('kd', 'vec3'), p = positionGeometry, n = texture(env.tex.noise, p.zy.mul(0.09)), n2 = texture(env.tex.noise, p.zx.mul(p.y.mul(0).add(0.03)));
  const seam = step(0.988, fract(p.z.mul(0.42))).mul(0.16), grime = smoothstep(0.45, 0.85, n.r).mul(0.13).add(n2.g.mul(0.05));
  if (burnt) { m.colorNode = mix(c.mul(0.5), vec3(0.012, 0.011, 0.01), smoothstep(0.18, 0.5, n.r.add(n2.g.mul(0.3)))); m.roughnessNode = float(0.95); m.metalnessNode = float(0); }
  else { m.colorNode = c.mul(float(1).sub(seam).sub(grime)); m.roughnessNode = kd.y.add(grime.mul(0.8)); m.metalnessNode = kd.z; }
  m.side = THREE.DoubleSide; return m;
}
const STANDS = o => o.airport.stands.filter((s, i) => !s.small && i % 5 !== 3);
export function parkedSolids(app) { for (const s of STANDS(app.outland)) app.solids.add(s.x - 2, 2, s.z - 18, s.x + 2, 6.4, s.z + 18, { type: 'place' }); }

export class Airliners {
  constructor(app) {
    this.app = app; const mat = paintMaterial(app.env), k = new Kit(), g = new Kit(), e = new Kit(); hull(k, 'one'); gear(g); engine(e, -1);
    this.geo = { hull: k.mesh(mat, 'plane').geometry, gear: g.mesh(mat, 'plane').geometry, engine: e.mesh(mat, 'plane').geometry }; this.mat = mat; this.burnt = paintMaterial(app.env, true);
    // parked at the gates and in front of the hangars
    const st = STANDS(app.outland), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(1, 1, 1); this.parked = [];
    for (const n of ['hull', 'gear', 'engine']) { const m = new THREE.InstancedMesh(this.geo[n], mat, st.length); st.forEach((s, i) => m.setMatrixAt(i, M.compose(V.set(s.x, 4.36, s.z), Q.setFromAxisAngle(V2.set(0, 1, 0), s.yaw), U))); m.castShadow = m.receiveShadow = true; m.name = 'plane_parked'; app.gfx.scene.add(m); this.parked.push(m); }
    this.planes = [0, 1].map(i => this._make(i)); this.timer = 25; this.nextRescue = 260 + Math.random() * 160; this.ev = null; this.count = 0;
  }
  _make(i) { const G = new THREE.Group(), p = { i, G, on: false, o: { x: 0, y: -500, z: 0, yaw: 0, pitch: 0, roll: 0 }, x: 0, y: -500, z: 0, yaw: 0, pitch: 0, roll: 0, v: 0, vy: 0, t: 0, mode: 'off', parts: {} }; for (const n of ['hull', 'gear', 'engine']) { const m = p.parts[n] = new THREE.Mesh(this.geo[n], this.mat); m.castShadow = m.receiveShadow = true; m.name = 'plane_' + n; G.add(m); } G.visible = false; this.app.gfx.scene.add(G); return p; }
  // drawn between the last two steps, like him: otherwise it trembles against his hands
  keep() { for (const p of this.planes) if (p.on) { const o = p.o; o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = p.yaw; o.pitch = p.pitch; o.roll = p.roll; p.fresh = false; } }
  frame(k0) { for (const p of this.planes) if (p.on) { const o = p.o, a = p.fresh ? 1 : k0, L = (k, j) => k + (j - k) * a, A = (k, j) => k + turn(k, j) * a; p.G.position.set(L(o.x, p.x), L(o.y, p.y), L(o.z, p.z)); p.G.rotation.set(-A(o.pitch, p.pitch), A(o.yaw, p.yaw), A(o.roll, p.roll), 'YXZ'); } }
  _show(p, on) { p.on = on; p.fresh = true; p.G.visible = on; if (!on) p.mode = 'off'; }

  // ---- ordinary flights: in from the bay, or out over it ----
  _ambient(p) {
    const R = this.app.outland.airport.runway; p.parts.hull.material = p.parts.engine.material = this.mat; p.parts.engine.visible = true; p.t = 0; this._show(p, true);
    if (Math.random() < 0.55) Object.assign(p, { mode: 'land', x: R.x0 - 5200, z: R.z, y: 340, yaw: Math.PI / 2, v: 76, pitch: -0.03, roll: 0 }); else Object.assign(p, { mode: 'takeoff', x: R.x1 - 90, z: R.z, y: 4.3, yaw: -Math.PI / 2, v: 0, pitch: 0, roll: 0 });
  }
  _fly(p, dt) {
    const R = this.app.outland.airport.runway; p.t += dt;
    if (p.mode === 'land') { const td = R.x0 + 210; if (p.x < td) { const d = td - p.x; p.y = 4.3 + d * 0.0606; p.pitch = d < 260 ? 0.05 : -0.012; } else { p.y = 4.3; p.pitch += (0 - p.pitch) * dt; p.v = Math.max(p.x > R.x1 - 220 ? 0 : 9, p.v - 4.6 * dt); if (p.v < 0.5 && (p.stop = (p.stop || 0) + dt) > 12) { p.stop = 0; this._show(p, false); } } p.x += p.v * dt; p.parts.gear.visible = p.x > R.x0 - 2400; }
    else { p.v = Math.min(105, p.v + (p.v < 82 ? 3.6 : 1.4) * dt); p.x -= p.v * dt; if (p.v > 74) { p.pitch += (0.2 - p.pitch) * dt * 0.7; p.y += p.v * Math.sin(p.pitch) * dt; } p.parts.gear.visible = p.y < 60; if (p.x < -7500) this._show(p, false); }
  }

  // ---- HB 417 ----
  start() {
    if (this.ev && this.ev.state !== 'over') return null; const app = this.app, p = this.planes[0], hp = app.player.pos; this._show(p, true); p.parts.hull.material = this.mat; p.parts.engine.visible = true; p.parts.gear.visible = false; p.parts.engine.material = this.mat;
    // a wide falling circle over downtown, so there is time to reach it from anywhere
    const a0 = Math.atan2(hp.x, hp.z) + 1.2, e = this.ev = { id: ++this.count, p, state: 'flying', t: 0, a: a0, R: 1000, cx: 40, cz: 60, souls: 183, touched: false, steady: 0, health: 1, near: false, seen: 0, noticed: false, trail: 0, blown: false };
    p.mode = 'rescue'; p.x = e.cx + Math.sin(a0) * e.R; p.z = e.cz + Math.cos(a0) * e.R; p.y = 620; p.v = 92; p.vy = 0; p.yaw = a0 + Math.PI / 2; p.pitch = 0; p.roll = 0; return e;
  }
  _blow(e) {
    const app = this.app, p = e.p; e.blown = true; e.t = 0; p.parts.engine.material = this.burnt; const w = this._at(p, -5.9, -1.9, 3); app.audio?.explosion(w.x, w.y, w.z, 1.6); app.audio?.play?.('engine_blow', w.x, w.y, w.z, { gain: 1, ref: 80, wet: 0.4 }); for (let i = 0; i < 26; i++) app.particles.fire(w.x + (Math.random() - 0.5) * 5, w.y + (Math.random() - 0.5) * 5, w.z + (Math.random() - 0.5) * 5, 2.6);
    app.hud?.toast('Air traffic control', 'Mayday, mayday. Harrow Bay 417, engine explosion, one hundred eighty-three on board. We are losing her.', 'radio');
    const m = e.mission = { id: 'p' + e.id, kind: 'plane', what: 'Airliner going down', place: 'over ' + (app.placeName?.(p.x, p.z) || 'the city'), pos: { x: p.x, y: p.y, z: p.z }, state: 'open', t: app.time, until: app.time + 95, saved: 0, postAt: 0 }; app.missions.list.push(m); if (app.missions.list.length > 24) app.missions.byCrime.delete(app.missions.list.shift().crime?.id); app.phone?.feed.helpCall(m); app.crowd.alarm(p.x, p.z, 60, 0);
    app.log.add({ type: EV.MISSION, pos: { x: p.x, y: p.y, z: p.z }, place: m.place, witnesses: 0, detail: { kind: 'plane', place: m.place } });
  }
  _at(p, x, y, z, o = V) { return o.set(x, y, z).applyEuler(E.set(-p.pitch, p.yaw, p.roll, 'YXZ')).add(V2.set(p.x, p.y, p.z)); }
  // distance from a point to the fuselage
  reach(x, y, z) { const e = this.ev; if (!e || !e.blown || e.state === 'over' || e.state === 'down') return 1e9; const p = e.p, n = this._at(p, 0, 0, HULL.nose - 2, V).clone(), t = this._at(p, 0, 0, HULL.tail + 2, V), dx = n.x - t.x, dy = n.y - t.y, dz = n.z - t.z, k = clamp(((x - t.x) * dx + (y - t.y) * dy + (z - t.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(x - t.x - dx * k, y - t.y - dy * k, z - t.z - dz * k) - HULL.r; }
  take() { const e = this.ev; e.state = 'held'; e.touched = true; e.holdT = 0; if (e.mission) e.mission.state = 'active'; this.app.audio?.groan?.(e.p.x, e.p.y, e.p.z, 0.8); this.app.cam.addShake(0.8); this.app.hud?.toast('HB 417', 'You have it. Slow down, keep it level, and set it down on the water, the runway or a wide road.'); return e; }
  letGo() { const e = this.ev, p = e.p; e.state = 'flying'; e.dropped = true; p.vy = Math.min(p.vy, -3); }

  // he carries it: the way he looks is the way it goes, but two hundred tonnes answer slowly
  steer(dt, input, cam, pl) {
    const e = this.ev, p = e.p, mv = input.move || { x: 0, y: 0 }; e.holdT += dt; e.steady = Math.min(1, e.steady + dt / 4.5);
    const want = mv.y > 0.2 ? (input.down('boost') ? 85 : 46) : mv.y < -0.2 ? 5 : 20; p.v += clamp(want - p.v, -11 * dt, 9 * dt); const to = cam.yaw + Math.PI, dy = turn(p.yaw, to), rate = clamp(dy * 0.8, -0.42, 0.42) * (0.35 + 0.65 * e.steady); e.rate = (e.rate || 0) + (rate - (e.rate || 0)) * Math.min(1, dt * 2); p.yaw += e.rate * dt;
    const up = (input.down('ascend') ? 1 : 0) - (input.down('descend') ? 1 : 0), climb = mv.y > 0.2 ? Math.sin(clamp(cam.pitch, -0.6, 0.6)) * p.v * 0.7 : 0; const low = p.y + HULL.belly - this.app.solids.groundAt(p.x, p.z); let vy = up * 9 + climb - (1 - e.steady) * 9; if (low < 34) vy = Math.max(vy, -3.2 - low * 0.17);      // he feels the ground coming and eases off
    p.vy += clamp(vy - p.vy, -8 * dt, (low < 34 ? 13 : 8) * dt);
    const sh = 1 - e.steady; p.roll += ((-e.rate * 0.5 + Math.sin(e.t * 1.7) * 0.32 * sh + 0.12 * sh) - p.roll) * Math.min(1, dt * 2.4); p.pitch += ((clamp(p.vy / Math.max(12, p.v), -0.35, 0.3) + Math.sin(e.t * 1.1) * 0.1 * sh) - p.pitch) * Math.min(1, dt * 1.8);
    p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; p.y += p.vy * dt;     const h = this._at(p, 0, HULL.belly, 5.5); pl.pos.set(h.x, Math.max(h.y - 2.02, this.app.solids.groundAt(h.x, h.z)), h.z); pl.vel.set(Math.sin(p.yaw) * p.v, p.vy, Math.cos(p.yaw) * p.v); pl.mode = 'air'; pl.onGround = false; pl.yaw = Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)); pl.pitch = clamp(-p.v / 260, -0.35, 0); pl.roll = 0; pl.throttle = 0; pl.speed = pl.vel.length(); pl.altitude = pl.pos.y - this.app.solids.groundAt(pl.pos.x, pl.pos.z); pl.fwd.copy(pl.vel).normalize();
  }

  step(dt) {
    const app = this.app, e = this.ev; if (!this._snd && app.audio?.around) { this._snd = true; app.audio.around.sources.push((W, cp) => { for (const p of this.planes) if (p.on && p.v > 1 && Math.hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z) < 1600) W.want('pl' + p.i, p.mode === 'rescue' && this.ev?.blown ? 'jet_strain' : 'jet_loop', { x: p.x, y: p.y, z: p.z, vx: Math.sin(p.yaw) * p.v, vz: Math.cos(p.yaw) * p.v, gain: 1, ref: 60, roll: 0.9 }); }); } this.timer -= dt; if (this.timer <= 0) { this.timer = 55 + Math.random() * 70; const f = this.planes[1]; if (!f.on) this._ambient(f); }
    for (const p of this.planes) if (p.on && (p.mode === 'land' || p.mode === 'takeoff')) this._fly(p, dt);
    if (!app.debug?.noCrime && !this.ev && app.time > this.nextRescue && app.escalation.level < 3) this.start(); if (this.ev && this.ev.state === 'over' && app.time > this.nextRescue && app.escalation.level < 3) this.start();
    if (e && e.state !== 'over') this._rescue(e, dt);
  }
  _rescue(e, dt) {
    const app = this.app, p = e.p, hp = app.player.pos; e.t += dt; if (!e.blown) { e.a += p.v / e.R * dt; p.x = e.cx + Math.sin(e.a) * e.R; p.z = e.cz + Math.cos(e.a) * e.R; p.yaw = e.a + Math.PI / 2; if (e.t > 7) this._blow(e); return; }
    if (Math.hypot(hp.x - p.x, hp.y - p.y, hp.z - p.z) < 420) e.near = true; if (e.mission) { e.mission.pos.x = p.x; e.mission.pos.y = p.y; e.mission.pos.z = p.z; }
    if (e.state !== 'down') { e.trail -= dt; if (e.trail <= 0) { e.trail = 0.033; const w = this._at(p, -5.9, -1.9, 0.4), L = e.last || (e.last = w.clone()), d = L.distanceTo(w), n = Math.min(6, Math.max(1, Math.round(d / 1.5))), sx = Math.sin(p.yaw) * p.v, sz = Math.cos(p.yaw) * p.v; for (let i = 0; i < n; i++) { const k = i / n, x = w.x + (L.x - w.x) * k, y = w.y + (L.y - w.y) * k, z = w.z + (L.z - w.z) * k, g = 0.03 + Math.random() * 0.05; app.particles.spawn(PART.SMOKE, x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 0.7, { size: 1.7, grow: 2.4, life: 3.4 + Math.random() * 1.6, alpha: 0.62, color: [g, g * 0.96, g * 0.9], drag: 1.6, gravity: -0.3, vx: sx * 0.25, vz: sz * 0.25, vy: 0.4 }); } L.copy(w); for (let i = 0; i < 2; i++) app.particles.spawn(PART.FIRE, w.x, w.y, w.z, { size: 1.5 + Math.random(), grow: 0.6, life: 0.22 + Math.random() * 0.16, vx: sx * 0.82, vy: p.vy, vz: sz * 0.82, drag: 0.4 }); } }
    if (e.state === 'flying') {
      if (e.dropped) { p.vy -= 7 * dt; p.v = Math.min(120, p.v + 6 * dt); p.pitch += (-0.5 - p.pitch) * dt * 0.7; p.roll += dt * 0.35; p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; p.y += p.vy * dt; }
      else { const k = clamp(e.t / 78, 0, 1); e.Rn = e.R * (1 - 0.72 * k * k); const w = p.v / e.Rn; e.a += w * dt; const nx = e.cx + Math.sin(e.a) * e.Rn, nz = e.cz + Math.cos(e.a) * e.Rn; p.yaw = Math.atan2(nx - p.x, nz - p.z); p.x = nx; p.z = nz; p.vy = -2 - 12.5 * k; p.y += p.vy * dt; p.roll = -0.3 + 0.12 * k + Math.sin(e.t * 1.7) * (0.1 + 0.1 * k); p.pitch = -0.04 - 0.16 * k + Math.sin(e.t * 1.1) * 0.05; }
    }
    if (e.state === 'down') return this._slide(e, dt);
    // does anything touch?
    const S0 = app.solids; for (const [x, y, z] of [[0, -0.6, 18], [0, HULL.belly, 8], [0, HULL.belly, -4], [0, 0.6, -17], [15, 0, -4], [-15, 0, -4]]) {
      const w = this._at(p, x, y, z), box = S0.boxAt(w.x, w.y, w.z); if (box && box.ref?.type === 'building') { const s = p.v; if (Math.abs(x) > 9 && e.state === 'flying') { if (!(e.clip > e.t)) { e.clip = e.t + 0.25; app.destruction.wallHit(box, w.x, w.y, w.z, -Math.sin(p.yaw), 0, -Math.cos(p.yaw), { radius: 2.2, depth: 1.2, shatter: 5, vel: { x: Math.sin(p.yaw) * s * 0.5, y: 0, z: Math.cos(p.yaw) * s * 0.5 } }); } continue; } app.destruction.wallHit(box, w.x, w.y, w.z, -Math.sin(p.yaw), 0, -Math.cos(p.yaw), { radius: 3.2, depth: 1.6, shatter: 7, vel: { x: Math.sin(p.yaw) * s, y: p.vy, z: Math.cos(p.yaw) * s } }); app.cam.addShake(0.6); e.health -= e.state === 'held' ? 0.12 + s / 160 : 9; p.v *= 0.82; if (e.health <= 0) return this._crash(e, w.x, w.y, w.z, box); return; }
      const g = S0.groundAt(w.x, w.z); if (w.y <= g + 0.05) { const wet = w.x < app.land.coastX(w.z), ok = e.state === 'held' && p.vy > (wet ? -9 : -7) && p.v < (wet ? 65 : 56) && Math.abs(p.roll) < 0.4; if (!ok) return this._crash(e, w.x, g, w.z); return this._touch(e, wet, g); }
    }
  }
  _touch(e, wet, g) {
    const app = this.app, p = e.p; e.state = 'down'; e.wet = wet; e.g = g; e.slideT = 0; app.powers.held = null; const pl = app.player; pl.pos.y = Math.max(pl.pos.y, g); { const o = this._at(p, 6.5, 0, 9); pl.pos.x = o.x; pl.pos.z = o.z; pl.vel.multiplyScalar(0.3); } app.cam.addShake(0.9); if (wet) app.audio?.play?.('splash_big', p.x, 0, p.z, { gain: 1, ref: 60, wet: 0.3 }); app.audio?.crash?.(p.x, g + 1, p.z, wet ? 0.6 : 1.6);
  }
  _slide(e, dt) {
    const app = this.app, p = e.p; e.slideT += dt; if (e.col) this._burn(e, dt); if (!e.done) {
      p.v = Math.max(0, p.v - (e.wet ? 13 : 9) * dt); p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; const g = e.wet ? -0.15 : app.solids.groundAt(p.x, p.z); p.y += (g - HULL.belly + (e.wet ? -0.75 : 0.02) - p.y) * Math.min(1, dt * 3); p.roll += (0 - p.roll) * Math.min(1, dt * 2.2); p.pitch += (0 - p.pitch) * Math.min(1, dt * 2);
      if (p.v > 3) for (let i = 0; i < 7; i++) { const s = Math.random() < 0.5 ? -1 : 1, eng = Math.random() < 0.4, w = this._at(p, s * (eng ? 5.9 : 1.2 + Math.random()), HULL.belly, eng ? 3 : -9 + Math.random() * 16), q = p.v / 45, ox = Math.cos(p.yaw) * s, oz = -Math.sin(p.yaw) * s, u = 5 + Math.random() * 9; if (e.wet) { app.particles.spawn(PART.DUST, w.x, 0.5, w.z, { size: 1.5 + Math.random() * 1.6, grow: 4 * q + 0.8, life: 1.1 + Math.random() * 0.9, alpha: 0.55, vx: ox * u * q + Math.sin(p.yaw) * p.v * 0.35, vy: (4 + Math.random() * 8) * q, vz: oz * u * q + Math.cos(p.yaw) * p.v * 0.35, drag: 1.1, gravity: 5, color: [0.86, 0.9, 0.92] }); } else { app.particles.sparks(w.x, w.y + 0.1, w.z, 0, 0.5, 0, 4); if (i === 0) app.particles.dustBurst(w.x, w.y, w.z, 0, 0.6, 0, 0.7); } }
      if (!e.wet) for (const ag of app.crowd.around(p.x, p.z, 19)) { const lx = (ag.x - p.x) * Math.cos(p.yaw) - (ag.z - p.z) * Math.sin(p.yaw); if (Math.abs(lx) < 3 && p.v > 5) { if (app.crowd.knock(ag, Math.sin(p.yaw) * p.v * 0.6, 5, Math.cos(p.yaw) * p.v * 0.6, { dead: true })) e.ground = (e.ground || 0) + 1; } }
      if (p.v <= 0.05 && e.slideT > 1.5) { e.done = true; this._saved(e); }
      if (!e.wet && (e.hitT = (e.hitT || 0) - dt) <= 0 && p.v > 4) { e.hitT = 0.09; for (const [x, z, r] of [[0, 19, 4], [8, 1, 4.5], [-8, 1, 4.5], [14, -2, 3.5], [-14, -2, 3.5]]) { const w = this._at(p, x, 0, z); app.props.blast(w.x, g, w.z, r, 1.1, {}); if (Math.abs(x) < 9) app.traffic.shock(w.x, g, w.z, r, 0.9); } app.cam.addShake(0.12); }
    } else { if (e.wet && !e.col) p.y += Math.sin(app.time * 0.9) * 0.0016; if (e.slideT > 150 && Math.hypot(app.player.pos.x - p.x, app.player.pos.z - p.z) > 260) { for (const ag of e.out || []) app.crowd.remove(ag); this._show(p, false); this._end(e); } }
  }
  // a tall black column over the wreck; a plane stuck in a house comes down with it
  _burn(e, dt) {
    const c = e.col, P = this.app.particles, p = e.p; c.t += dt; if (e.lodged && e.lodged.down) { p.vy -= 9.8 * dt; p.y += p.vy * dt; const g = this.app.solids.groundAt(p.x, p.z) + 1.4; if (p.y <= g) { p.y = g; e.lodged = null; c.y = g; this.app.audio?.crash?.(p.x, g, p.z, 2); } } else p.vy = 0;
    if (c.t > 140) return; c.a -= dt; if (c.a > 0) return; c.a = 0.16; const k = c.t < 100 ? 1 : (140 - c.t) / 40, g = 0.025 + Math.random() * 0.03, j = () => (Math.random() - 0.5) * 8; if (e.wet) return void (c.t < 30 && P.spawn(PART.DUST, c.x + j(), 0.5, c.z + j(), { size: 3, grow: 2, life: 5, vy: 3, alpha: 0.4, color: [0.8, 0.82, 0.84], drag: 0.5 }));
    P.spawn(PART.SMOKE, c.x + j(), c.y + 3 + Math.random() * 3, c.z + j(), { size: 7 * k, grow: 2.6, life: 17 + Math.random() * 8, vx: 1.8, vy: 9 + Math.random() * 3, vz: 0.7, alpha: 1.5 * k, color: [g, g * 0.95, g * 0.9], drag: 0.12, gravity: -0.15 }); if (c.t < 90) P.fire(c.x + j() * 0.8, c.y + 0.5, c.z + j() * 0.8, 3.2);
  }
  _saved(e) {
    const app = this.app, p = e.p, crowd = app.crowd; e.slideT = 0; e.out = []; const outcome = e.wet ? 'landed_water' : 'landed_road', runway = !e.wet && Math.abs(p.z - app.outland.airport.runway.z) < 60;
    // people climb out: on to the wings when it floats, down beside it on land
    for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, w = this._at(p, s * (e.wet ? 2.6 + Math.random() * 4.2 : 4 + Math.random() * 6), e.wet ? -0.62 : 0, e.wet ? 2.2 - Math.random() * 2.6 : -6 + Math.random() * 16), ag = crowd._add(0, w.x, w.z, Math.atan2(app.player.pos.x - w.x, app.player.pos.z - w.z), S.WATCH, { act: Math.random() < 0.6 ? 'cheer_a' : 'wave' }); if (!ag) continue; ag.t = 60 + Math.random() * 40; if (e.wet) { ag.state = S.SCRIPT; ag.y = w.y + 0.12; app.people.play(ag.id, ['cheer_a', 'wave', 'film', 'take_photo'][i % 4], 0.3, { time: 'random' }); app.people.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); } e.out.push(ag); }
    const w = app.rep.witnessesOf(p.x, p.y, p.z, 240); w.count += e.souls; w.filmed += 24; app.rep.report({ type: EV.PLANE, x: p.x, y: Math.max(1, p.y), z: p.z, saved: e.souls, killed: e.ground || 0, outcome, witnesses: w, method: 'carry', detail: { flight: 'HB 417', runway, wet: e.wet, where: e.wet ? 'in the bay' : runway ? 'at the airport' : 'at ' + (app.placeName?.(p.x, p.z) || 'street level') } }); if (e.mission) { e.mission.saved = e.souls; app.missions._end(e.mission, 'done'); }
    crowd.cheer(p.x, p.z, 90); app.audio?.cheer?.(p.x, 2, p.z, 2); app.hud?.toast('HB 417', `Down ${e.wet ? 'on the bay' : runway ? 'on the runway' : app.placeName?.(p.x, p.z) || 'in the street'}. All ${e.souls} alive.`); app.news?.push?.(`HB 417 is down safely. All ${e.souls} on board alive`, 'good');
  }
  _crash(e, x, y, z, box = null) {
    const app = this.app, p = e.p, g = app.solids.groundAt(x, z), wet = x < app.land.coastX(z); if (app.powers.held?.kind === 'plane') { app.powers.held = null; app.player.stagger = 1.5; } e.state = 'down'; e.done = true; e.slideT = 0; e.wet = wet;
    app.audio?.explosion(x, y, z, 3); app.cam.addShake(1.6 * clamp(1 - Math.hypot(app.player.pos.x - x, app.player.pos.z - z) / 700, 0.15, 1)); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = Math.random() * 16; app.particles.fire(x + Math.sin(a) * r, y + Math.random() * 12, z + Math.cos(a) * r, 4.5); app.particles.spawn(PART.SMOKE, x + Math.sin(a) * r, y + Math.random() * 14, z + Math.cos(a) * r, { size: 7, grow: 4, life: 9 + Math.random() * 6, vy: 5 + Math.random() * 6, alpha: 0.75, color: [0.045, 0.043, 0.04], drag: 0.5, gravity: -0.6 }); }
    let ground = 0; e.col = { x, y: box ? y : g, z, t: 0, a: 0 }; const inB = box && y > 9 ? box.ref.b : null; if (inB) { const s = 46, vx = Math.sin(p.yaw) * s, vz = Math.cos(p.yaw) * s, nx = Math.abs(vx) > Math.abs(vz) ? -Math.sign(vx) : 0, nz = nx ? 0 : -Math.sign(vz); for (const [o, r, h] of [[0, 6.2, 0], [-9, 3.4, -1.5], [9, 3.4, 1.5]]) app.destruction.wallHit(box, x + nz * o, y + h, z + nx * o, nx, 0, nz, { radius: r, depth: 2.6, shatter: r * 2.4, vel: { x: vx, y: -4, z: vz }, debris: 0.8 }); for (let i = 0; i < 6; i++) app.destruction.startFire(x + nx * 0.6 + nz * (i - 2.5) * 3, y - 1 + Math.random() * 4, z + nz * 0.6 + nx * (i - 2.5) * 3, 1.8 + Math.random(), 110); }
    if (!wet) { app.fx.ring(x, g + 0.1, z, 60); for (let i = 0; i < 9; i++) app.destruction.startFire(x + (Math.random() - 0.5) * 34, g + 0.3, z + (Math.random() - 0.5) * 34, 1.6 + Math.random() * 1.6, 90 + Math.random() * 60); for (const ag of app.crowd.around(x, z, 34)) { const dx = ag.x - x, dz = ag.z - z, d = Math.hypot(dx, dz) || 1; if (app.crowd.knock(ag, dx / d * 22, 9, dz / d * 22, { dead: d < 24, spin: 6 }) && d < 24) ground++; } app.traffic.shock(x, g, z, 38, 2.4); app.props.blast(x, g, z, 34, 2, {}); app.debris.blast?.(x, g, z, 34, 14); app.destruction.groundHit(x, g, z, 3);
      for (const b of app.buildings.list) { if (b.down || Math.abs(b.x - x) > b.w / 2 + 14 || Math.abs(b.z - z) > b.d / 2 + 14 || b.height < 9) continue; const box = b.boxes?.find(q => !q.off && q.minY < 4), fx = Math.sign(x - b.x) || 1; if (box) app.destruction.wallHit(box, clamp(x, box.minX, box.maxX), Math.max(4, y), clamp(z, box.minZ, box.maxZ), Math.abs(x - b.x) / b.w > Math.abs(z - b.z) / b.d ? fx : 0, 0, Math.abs(x - b.x) / b.w > Math.abs(z - b.z) / b.d ? 0 : Math.sign(z - b.z) || 1, { radius: 6.5, depth: 2.4, shatter: 14, vel: { x: Math.sin(p.yaw) * 60, y: -10, z: Math.cos(p.yaw) * 60 } }); } }
    if (inB) { e.lodged = inB; p.x += Math.sin(p.yaw) * 7; p.z += Math.cos(p.yaw) * 7; p.pitch = clamp(p.pitch, -0.25, 0.1); } else { p.y = wet ? -2.6 : g + 0.9; p.roll = 0.35; p.pitch = -0.12; } p.v = 0; p.parts.hull.material = p.parts.engine.material = this.burnt; const killed = e.souls + ground, outcome = e.touched ? 'crashed' : 'ignored', w = app.rep.witnessesOf(x, y, z, 260); w.count += 40; w.filmed += 9;
    app.rep.report({ type: EV.PLANE, x, y: Math.max(1, y), z, killed, outcome, witnesses: w, method: e.touched ? 'dropped' : 'ignored', detail: { flight: 'HB 417', near: e.near, wet, where: wet ? 'in the bay' : 'at ' + (app.placeName?.(x, z) || 'the edge of town') } }); app.crowd.alarm(x, z, 160, 2); if (e.mission) app.missions._end(e.mission, 'failed'); app.news?.push?.(`HB 417 crashes ${wet ? 'into the bay' : 'at ' + (app.placeName?.(x, z) || 'downtown')}. ${killed} feared dead`, 'bad');
  }
  _end(e) { e.state = 'over'; this.nextRescue = this.app.time + 420 + Math.random() * 300; }
}
