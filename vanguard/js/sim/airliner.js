// The airliners of Harrow Bay: parked ones, take-offs and landings, and flight HB 417, which loses an engine over the
// city. Vanguard can get under it and carry it down (water, runway or a wide road), lose it, or let it fall.
// Model space: nose towards +z, y up, origin in the middle of the fuselage.
import * as THREE from 'three/webgpu';
import { attribute, float, vec3, mix, texture, step, fract, positionGeometry, smoothstep } from 'three/tsl';
import { Kit } from '../world/kit.js';
import { EV } from '../core/events.js';
import { WATER_Y } from '../world/land.js';
import { P as PART } from '../gfx/particles.js';
import { PSTATE as S } from './crowd.js';
import { TYRES, BODY, fall, verdict, predict, pieces } from './touchdown.js';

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
    // for afterwards: the fuselage in three lengths, and four escape slides (one metre long, stretched to fit)
    const show = m => { m.castShadow = m.receiveShadow = true; m.visible = false; app.gfx.scene.add(m); return m; };
    this.wreck = pieces(this.geo.hull).map(([geo, z]) => ({ m: show(new THREE.Mesh(geo, this.burnt)), z }));
    const c = new Kit(); c.paint([0.62, 0.6, 0.52], 0, 0.75).box(-0.62, -0.09, 0, 0.62, 0.09, 1); c.paint([0.72, 0.4, 0.06], 0, 0.7).box(-0.86, -0.12, 0, -0.6, 0.3, 1); c.box(0.6, -0.12, 0, 0.86, 0.3, 1);
    this.slides = [[1, 12.4], [-1, 12.4], [1, -9.6], [-1, -9.6]].map(([side, z]) => ({ side, z, m: show(c.mesh(mat, 'slide')), from: new THREE.Vector3(), to: new THREE.Vector3() }));
  }
  // everything a finished flight left behind
  clear(e) { if (this.app.rafts?.run?.e === e) this.app.rafts.stop(); for (const w of this.wreck) w.m.visible = false; for (const q of this.slides) q.m.visible = false; for (const ag of e.out || []) if (this.app.crowd.byPerson.get(ag.id) === ag) this.app.crowd.remove(ag); e.out = []; const p = e.p; p.parts.gear.position.y = 0; p.parts.hull.visible = p.parts.engine.visible = true; }
  _make(i) { const G = new THREE.Group(), p = { i, G, on: false, o: { x: 0, y: -500, z: 0, yaw: 0, pitch: 0, roll: 0 }, x: 0, y: -500, z: 0, yaw: 0, pitch: 0, roll: 0, v: 0, vy: 0, t: 0, mode: 'off', parts: {} }; for (const n of ['hull', 'gear', 'engine']) { const m = p.parts[n] = new THREE.Mesh(this.geo[n], this.mat); m.castShadow = m.receiveShadow = true; m.name = 'plane_' + n; G.add(m); } G.visible = false; this.app.gfx.scene.add(G); return p; }
  // drawn between the last two steps, like him: otherwise it trembles against his hands
  keep() { for (const p of this.planes) if (p.on) { const o = p.o; o.x = p.x; o.y = p.y; o.z = p.z; o.yaw = p.yaw; o.pitch = p.pitch; o.roll = p.roll; p.fresh = false; } }
  frame(k0) { this._panel(); for (const p of this.planes) if (p.on) { const o = p.o, a = p.fresh ? 1 : k0, L = (k, j) => k + (j - k) * a, A = (k, j) => k + turn(k, j) * a; p.G.position.set(L(o.x, p.x), L(o.y, p.y), L(o.z, p.z)); p.G.rotation.set(-A(o.pitch, p.pitch), A(o.yaw, p.yaw), A(o.roll, p.roll), 'YXZ'); } }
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
    if (this.ev && this.ev.state !== 'over') return null; const app = this.app, p = this.planes[0], hp = app.player.pos; if (this.ev) this.clear(this.ev); this._show(p, true); p.parts.hull.material = this.mat; p.parts.hull.visible = p.parts.engine.visible = true; p.parts.gear.visible = false; p.parts.gear.position.y = 0; p.parts.engine.material = this.mat;
    // a wide falling circle over downtown, so there is time to reach it from anywhere
    const a0 = Math.atan2(hp.x, hp.z) + 1.2, e = this.ev = { id: ++this.count, p, state: 'flying', t: 0, a: a0, R: 1000, cx: 40, cz: 60, souls: 183, touched: false, steady: 0, health: 1, near: false, wheels: 0, fallT: 0, seen: 0, noticed: false, trail: 0, blown: false };
    p.mode = 'rescue'; p.x = e.cx + Math.sin(a0) * e.R; p.z = e.cz + Math.cos(a0) * e.R; p.y = 620; p.v = 92; p.vy = 0; p.yaw = a0 + Math.PI / 2; p.pitch = 0; p.roll = 0; return e;
  }
  _blow(e) {
    const app = this.app, p = e.p; e.blown = true; e.t = 0; p.parts.engine.material = this.burnt; const w = this._at(p, -5.9, -1.9, 3); app.audio?.explosion(w.x, w.y, w.z, 1.6); app.audio?.play?.('engine_blow', w.x, w.y, w.z, { gain: 1, ref: 80, wet: 0.4 }); for (let i = 0; i < 26; i++) app.particles.fire(w.x + (Math.random() - 0.5) * 5, w.y + (Math.random() - 0.5) * 5, w.z + (Math.random() - 0.5) * 5, 2.6);
    app.hud?.toast('Air traffic control', 'Mayday, mayday. Harrow Bay 417, engine explosion, one hundred eighty-three on board. We are losing her.', 'radio');
    const m = e.mission = { id: 'p' + e.id, kind: 'plane', what: 'Airliner going down', on: () => this.ev === e, place: 'over ' + (app.placeName?.(p.x, p.z) || 'the city'), pos: { x: p.x, y: p.y, z: p.z }, state: 'open', t: app.time, until: app.time + 95, saved: 0, postAt: 0 }; app.missions.list.push(m); if (app.missions.list.length > 24) app.missions.byCrime.delete(app.missions.list.shift().crime?.id); app.phone?.feed.helpCall(m); app.crowd.alarm(p.x, p.z, 60, 0);
    app.log.add({ type: EV.MISSION, pos: { x: p.x, y: p.y, z: p.z }, place: m.place, witnesses: 0, detail: { kind: 'plane', place: m.place } });
  }
  _at(p, x, y, z, o = V) { return o.set(x, y, z).applyEuler(E.set(-p.pitch, p.yaw, p.roll, 'YXZ')).add(V2.set(p.x, p.y, p.z)); }
  // distance from a point to the fuselage
  reach(x, y, z) { const e = this.ev; if (!e || !e.blown || e.state === 'over' || e.state === 'down') return 1e9; const p = e.p, n = this._at(p, 0, 0, HULL.nose - 2, V).clone(), t = this._at(p, 0, 0, HULL.tail + 2, V), dx = n.x - t.x, dy = n.y - t.y, dz = n.z - t.z, k = clamp(((x - t.x) * dx + (y - t.y) * dy + (z - t.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(x - t.x - dx * k, y - t.y - dy * k, z - t.z - dz * k) - HULL.r; }
  take() { const e = this.ev; e.state = 'held'; e.touched = true; e.holdT = 0; e.dropped = false; e.aside = null; if (e.mission) e.mission.state = 'active'; this.app.audio?.groan?.(e.p.x, e.p.y, e.p.z, 0.8); this.app.cam.addShake(0.8); this.app.hud?.toast('HB 417', 'You have it. Slow down, keep it level, and set it down on the water, the runway or a wide road.'); return e; }
  // Letting go changes nothing about how it moves: it keeps its speed and its sink, and falls from there.
  letGo() { const e = this.ev; e.state = 'flying'; e.dropped = true; e.fallT = 0; this._aside(e); }
  // he slips out from under it, instead of being where it comes down
  _aside(e) { const pl = this.app.player, p = e.p; e.aside = { t: 0, s: (pl.pos.x - p.x) * Math.cos(p.yaw) - (pl.pos.z - p.z) * Math.sin(p.yaw) < -0.3 ? -1 : 1, x: 0 }; }
  _slip(e, dt) {
    const a = e.aside, p = e.p, pl = this.app.player; if (!a) return; a.t += dt; const k = Math.min(1, a.t / 0.55), u = k * k * (3 - 2 * k), w = this._at(p, a.s * 8.6 * u, HULL.belly - 0.4, 5.5 + 12 * u); pl.pos.x = w.x; pl.pos.z = w.z; pl.pos.y = Math.max(this.app.solids.groundAt(w.x, w.z), pl.pos.y + Math.min(0, p.vy) * dt * (1 - u)); pl.vel.set(Math.sin(p.yaw) * p.v, 0, Math.cos(p.yaw) * p.v); 
    // he keeps pace beside its nose while it runs out, until he wants to go somewhere himself
    const m = this.app.input.move; if (k >= 1 && (e.state !== 'down' || p.v < 1 || Math.hypot(m?.x || 0, m?.y || 0) > 0.2 || this.app.input.down('ascend') || this.app.input.down('boost'))) { pl.vel.multiplyScalar(e.state === 'down' ? 0.3 : 1); e.aside = null; }
  }
  // the lowest part of it and how far that is from the ground or the water
  _low(e) {
    const p = e.p, app = this.app, L = e.low || (e.low = {}); L.h = 1e9; const try_ = (q, tyre) => { const w = this._at(p, q[0], q[1], q[2]), wet = w.x < app.land.coastX(w.z), g = wet ? WATER_Y : app.solids.groundAt(w.x, w.z), h = w.y - g; if (h < L.h) { L.h = h; L.x = w.x; L.z = w.z; L.g = g; L.wet = wet; L.tyre = tyre; } };
    if (e.wheels > 0.9) for (const q of TYRES) try_(q, true); for (const q of BODY) try_(q, false); return L;
  }
  // what would happen if he let go now, for the read-out: gentle | hard | crash | severe | room
  safe(e) {
    const L = this._low(e), p = e.p, S0 = this.app.solids; if (L.h < 90) for (const [x, z] of [[0, 16], [0, 0], [0, -16], [15, -4], [-15, -4]]) { const w = this._at(p, x, 0, z), b = S0.boxAt(w.x, S0.groundAt(w.x, w.z) + 3, w.z); if (b && b.ref?.type !== 'prop') return 'room'; }
    return predict(p, L.h, L.wet, e.wheels > 0.9);
  }

  // he carries it: the way he looks is the way it goes, but two hundred tonnes answer slowly
  steer(dt, input, cam, pl) {
    const e = this.ev, p = e.p, mv = input.move || { x: 0, y: 0 }; e.holdT += dt; e.steady = Math.min(1, e.steady + dt / 4.5);
    const want = mv.y > 0.2 ? (input.down('boost') ? 85 : 46) : mv.y < -0.2 ? 0 : 20; p.v += clamp(want - p.v, -11 * dt, 9 * dt); const to = cam.yaw + Math.PI, dy = turn(p.yaw, to), rate = clamp(dy * 0.8, -0.42, 0.42) * (0.35 + 0.65 * e.steady); e.rate = (e.rate || 0) + (rate - (e.rate || 0)) * Math.min(1, dt * 2); p.yaw += e.rate * dt;
    const up = (input.down('ascend') ? 1 : 0) - (input.down('descend') ? 1 : 0), climb = mv.y > 0.2 ? Math.sin(clamp(cam.pitch, -0.6, 0.6)) * p.v * 0.7 : 0; const low = this._low(e).h, near = clamp(low / 16, 0, 1); let vy = up * 9 + climb - (1 - e.steady) * 9; if (low < 34) vy = Math.max(vy, -1.1 - low * 0.2);      // he feels the ground coming and eases off
    p.vy += clamp(vy - p.vy, -8 * dt, (low < 34 ? 13 : 8) * dt);
    const sh = 1 - e.steady; p.roll += ((-e.rate * 0.5 + Math.sin(e.t * 1.7) * 0.32 * sh + 0.12 * sh) * (0.12 + 0.88 * near) - p.roll) * Math.min(1, dt * 2.4); p.pitch += ((clamp(p.vy / Math.max(12, p.v), -0.02 - 0.33 * near, 0.3) + (1 - near) * 0.03 + Math.sin(e.t * 1.1) * 0.1 * sh * near) - p.pitch) * Math.min(1, dt * 1.8);
    p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; p.y += p.vy * dt;     const h = this._at(p, 0, HULL.belly, 5.5); pl.pos.set(h.x, Math.max(h.y - 2.02, this.app.solids.groundAt(h.x, h.z)), h.z); pl.vel.set(Math.sin(p.yaw) * p.v, p.vy, Math.cos(p.yaw) * p.v); pl.mode = 'air'; pl.onGround = false; pl.yaw = Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)); pl.pitch = clamp(-p.v / 260, -0.35, 0); pl.roll = 0; pl.throttle = 0; pl.speed = pl.vel.length(); pl.altitude = pl.pos.y - this.app.solids.groundAt(pl.pos.x, pl.pos.z); pl.fwd.copy(pl.vel).normalize();
  }

  step(dt) {
    const app = this.app, e = this.ev; if (!this._snd && app.audio?.around) { this._snd = true; app.audio.around.sources.push((W, cp) => { for (const p of this.planes) if (p.on && p.v > 1 && Math.hypot(p.x - cp.x, p.y - cp.y, p.z - cp.z) < 1600) W.want('pl' + p.i, p.mode === 'rescue' && this.ev?.blown ? 'jet_strain' : 'jet_loop', { x: p.x, y: p.y, z: p.z, vx: Math.sin(p.yaw) * p.v, vz: Math.cos(p.yaw) * p.v, gain: 1, ref: 60, roll: 0.9 }); }); } this.timer -= dt; if (this.timer <= 0) { this.timer = 55 + Math.random() * 70; const f = this.planes[1]; if (!f.on) this._ambient(f); }
    for (const p of this.planes) if (p.on && (p.mode === 'land' || p.mode === 'takeoff')) this._fly(p, dt);
    if (!app.debug?.noCrime && !this.ev && app.time > this.nextRescue && app.escalation.level < 3 && (app.calm.all || !app.bigs.live.length)) this.start(); if (this.ev && this.ev.state === 'over' && app.time > this.nextRescue && app.escalation.level < 3 && (app.calm.all || !app.bigs.live.length)) this.start();
    if (e && e.state !== 'over') this._rescue(e, dt);
  }
  _rescue(e, dt) {
    const app = this.app, p = e.p, hp = app.player.pos; e.t += dt; if (!e.blown) { e.a += p.v / e.R * dt; p.x = e.cx + Math.sin(e.a) * e.R; p.z = e.cz + Math.cos(e.a) * e.R; p.yaw = e.a + Math.PI / 2; if (e.t > 7) this._blow(e); return; }
    if (Math.hypot(hp.x - p.x, hp.y - p.y, hp.z - p.z) < 420) e.near = true; if (e.mission) { e.mission.pos.x = p.x; e.mission.pos.y = p.y; e.mission.pos.z = p.z; }
    if (e.state !== 'down') { e.trail -= dt; if (e.trail <= 0) { e.trail = 0.033; const w = this._at(p, -5.9, -1.9, 0.4), L = e.last || (e.last = w.clone()), d = L.distanceTo(w), n = Math.min(6, Math.max(1, Math.round(d / 1.5))), sx = Math.sin(p.yaw) * p.v, sz = Math.cos(p.yaw) * p.v; for (let i = 0; i < n; i++) { const k = i / n, x = w.x + (L.x - w.x) * k, y = w.y + (L.y - w.y) * k, z = w.z + (L.z - w.z) * k, g = 0.03 + Math.random() * 0.05; app.particles.spawn(PART.SMOKE, x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.5) * 0.7, z + (Math.random() - 0.5) * 0.7, { size: 1.7, grow: 2.4, life: 3.4 + Math.random() * 1.6, alpha: 0.62, color: [g, g * 0.96, g * 0.9], drag: 1.6, gravity: -0.3, vx: sx * 0.25, vz: sz * 0.25, vy: 0.4 }); } L.copy(w); for (let i = 0; i < 2; i++) app.particles.spawn(PART.FIRE, w.x, w.y, w.z, { size: 1.5 + Math.random(), grow: 0.6, life: 0.22 + Math.random() * 0.16, vx: sx * 0.82, vy: p.vy, vz: sz * 0.82, drag: 0.4 }); } }
    // the wheels come down by themselves when he brings it low over land
    if (e.state !== 'down') { const L = this._low(e), want = (e.state === 'held' || e.dropped) && L.h < 140 && p.x > app.land.coastX(p.z) - 20 ? 1 : 0; if (want && !e.wheels && app.hud) { app.hud.toast('HB 417', 'Wheels coming down.'); app.audio?.groan?.(p.x, p.y - 3, p.z, 0.35); } e.wheels = clamp(e.wheels + (want ? 0.55 : -0.55) * dt, 0, 1); p.parts.gear.visible = e.wheels > 0.02; p.parts.gear.position.y = (1 - e.wheels) * 1.9; }
    if (e.state === 'flying') {
      if (e.dropped) { e.fallT += dt; fall(p, this._low(e).h, e.fallT, dt); p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; p.y += p.vy * dt; this._slip(e, dt); }
      else { const k = clamp(e.t / 78, 0, 1); e.Rn = e.R * (1 - 0.72 * k * k); const w = p.v / e.Rn; e.a += w * dt; const nx = e.cx + Math.sin(e.a) * e.Rn, nz = e.cz + Math.cos(e.a) * e.Rn; p.yaw = Math.atan2(nx - p.x, nz - p.z); p.x = nx; p.z = nz; p.vy = -2 - 12.5 * k; p.y += p.vy * dt; p.roll = -0.3 + 0.12 * k + Math.sin(e.t * 1.7) * (0.1 + 0.1 * k); p.pitch = -0.04 - 0.16 * k + Math.sin(e.t * 1.1) * 0.05; }
    }
    if (e.state === 'down') return this._slide(e, dt);
    if (e.state === 'held' || e.dropped) this._clear(e, dt);
    // does anything touch?
    const S0 = app.solids; for (const [x, y, z] of [[0, -0.6, 18], [0, HULL.belly, 8], [0, HULL.belly, -4], [0, 0.6, -17], [15, 0, -4], [-15, 0, -4]]) {
      const w = this._at(p, x, y, z), box = S0.boxAt(w.x, w.y, w.z); if (box && box.ref?.type === 'building') { const s = p.v; if (Math.abs(x) > 9) { if (!(e.clip > e.t)) {          /* a wing tip scrapes along the wall: that costs speed and paint, not the aeroplane */ if (e.state === 'held') { e.health -= 0.04; p.v *= 0.93; app.cam.addShake(0.3); if (e.health <= 0) return this._crash(e, w.x, w.y, w.z, box, 'crash'); } e.clip = e.t + 0.25; app.destruction.wallHit(box, w.x, w.y, w.z, -Math.sin(p.yaw), 0, -Math.cos(p.yaw), { radius: 2.2, depth: 1.2, shatter: 5, vel: { x: Math.sin(p.yaw) * s * 0.5, y: 0, z: Math.cos(p.yaw) * s * 0.5 } }); } continue; } app.destruction.wallHit(box, w.x, w.y, w.z, -Math.sin(p.yaw), 0, -Math.cos(p.yaw), { radius: 3.2, depth: 1.6, shatter: 7, vel: { x: Math.sin(p.yaw) * s, y: p.vy, z: Math.cos(p.yaw) * s } }); app.cam.addShake(0.6); e.health -= e.state === 'held' ? s * s / 2600 + 0.02 : 9; p.v *= 0.7; if (e.health <= 0) return this._crash(e, w.x, w.y, w.z, box, s > 30 || e.state !== 'held' ? 'severe' : 'crash'); return; }
    }
    const L = this._low(e); if (L.h <= 0.04 && (e.state === 'held' || e.dropped || L.h < -0.5)) return this._land(e, L);
  }
  // everybody under it sees it coming, and gets off the road
  _clear(e, dt) { const p = e.p, L = e.low; if (!L || L.h > 55 || L.wet || (e.warnT = (e.warnT || 0) - dt) > 0) return; e.warnT = 0.25; const c = this.app.crowd, hx = Math.sin(p.yaw), hz = Math.cos(p.yaw), run = 30 + p.v * 4; for (const ag of c.around(p.x + hx * run / 2, p.z + hz * run / 2, run / 2 + 20).slice()) { if (ag.state > 3 || ag.state === S.FLEE || ag.aboard) continue; const rx = ag.x - p.x, rz = ag.z - p.z, a = rx * hx + rz * hz, l = rx * hz - rz * hx; if (a < -22 || a > run || Math.abs(l) > 20) continue; ag.fx = p.x + hx * a; ag.fz = p.z + hz * a; c._flee(ag, 2, 0); if (Math.abs(l) < 6) ag.dodge = { x: hz * (l < 0 ? -1 : 1), z: -hx * (l < 0 ? -1 : 1), t: 0.9 }; } }
  // Something touches the ground or the water. How fast it was sinking, and how level it was, decides the rest.
  _land(e, L) {
    const app = this.app, p = e.p, sink = Math.max(0, -p.vy), kind = verdict(sink, p.roll, p.pitch, p.v, L.wet, e.wheels > 0.9 && L.tyre); e.sink = sink; e.kind = kind; e.tilt = Math.abs(p.roll); if (kind === 'crash' || kind === 'severe') return this._crash(e, L.x, L.g, L.z, null, kind);
    const held = app.powers.held?.kind === 'plane'; e.state = 'down'; e.wet = L.wet; e.g = L.g; e.slideT = 0; e.puff = 0; if (held) { app.powers.held = null; this._aside(e); }
    if (e.wet) { app.audio?.play?.('splash_big', p.x, 0, p.z, { gain: 1, ref: 60, wet: 0.3 }); app.cam.addShake(kind === 'hard' ? 1.2 : 0.6); p.parts.gear.visible = false; }
    else if (kind === 'gentle') { app.audio?.skid?.(p.x, L.g, p.z, 1); app.audio?.groan?.(p.x, L.g + 2, p.z, 0.5); app.cam.addShake(0.35); }
    else {          /* the legs fold and it comes down on its belly */
      app.audio?.crash?.(p.x, L.g + 1, p.z, 2); app.audio?.groan?.(p.x, L.g + 2, p.z, 1.2); app.cam.addShake(1.3); p.parts.gear.visible = false; e.lean = 0.05 * Math.sign(p.roll || 1); e.wheels = 0;
      for (const [x, , z] of TYRES) { const w = this._at(p, x, -2.6, z); for (let i = 0; i < 3; i++) app.debris.spawn(w.x + (Math.random() - 0.5) * 1.5, L.g + 0.6, w.z + (Math.random() - 0.5) * 1.5, Math.sin(p.yaw) * p.v * 0.8 + (Math.random() - 0.5) * 9, 3 + Math.random() * 5, Math.cos(p.yaw) * p.v * 0.8 + (Math.random() - 0.5) * 9, 0.35 + Math.random() * 0.4, [0.16, 0.16, 0.17]); app.particles.dustBurst(w.x, L.g + 0.3, w.z, 0, 0.7, 0, 1.6); }
      e.hurt = Math.min(90, Math.round(9 + sink * 4 + e.tilt * 40));
    }
    if (e.wet && kind === 'hard') e.hurt = Math.min(90, Math.round(9 + sink * 3.4 + e.tilt * 40));
  }
  _slide(e, dt) {
    const app = this.app, p = e.p; e.slideT += dt; this._slip(e, dt); if (e.col) { this._burn(e, dt); this._scatter(e, dt); } if (!e.done && e.kind === 'gentle' && !e.wet) this._roll(e, dt); else if (!e.done) {
      p.v = Math.max(0, p.v - (e.wet ? 13 : 9) * dt); p.vy = 0; p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; const g = e.wet ? WATER_Y - 0.1 : app.solids.groundAt(p.x, p.z); p.y += (g - HULL.belly + (e.wet ? -0.75 : 0.02) - p.y) * Math.min(1, dt * 3); p.roll += ((e.lean || 0) - p.roll) * Math.min(1, dt * 2.6); p.pitch += (0 - p.pitch) * Math.min(1, dt * 2);
      if (p.v > 3) for (let i = 0; i < 7; i++) { const s = Math.random() < 0.5 ? -1 : 1, eng = Math.random() < 0.4, w = this._at(p, s * (eng ? 5.9 : 1.2 + Math.random()), HULL.belly, eng ? 3 : -9 + Math.random() * 16), q = p.v / 45, ox = Math.cos(p.yaw) * s, oz = -Math.sin(p.yaw) * s, u = 5 + Math.random() * 9; if (e.wet) { app.particles.spawn(PART.DUST, w.x, 0.5, w.z, { size: 1.5 + Math.random() * 1.6, grow: 4 * q + 0.8, life: 1.1 + Math.random() * 0.9, alpha: 0.55, vx: ox * u * q + Math.sin(p.yaw) * p.v * 0.35, vy: (4 + Math.random() * 8) * q, vz: oz * u * q + Math.cos(p.yaw) * p.v * 0.35, drag: 1.1, gravity: 5, color: [0.86, 0.9, 0.92] }); } else { app.particles.sparks(w.x, w.y + 0.1, w.z, 0, 0.5, 0, 4); if (i === 0) app.particles.dustBurst(w.x, w.y, w.z, 0, 0.6, 0, 0.7); } }
      if (!e.wet) for (const ag of app.crowd.around(p.x, p.z, 19)) { const lx = (ag.x - p.x) * Math.cos(p.yaw) - (ag.z - p.z) * Math.sin(p.yaw); if (Math.abs(lx) < 3 && p.v > 5 && ag.state !== S.DOWN) { if (app.crowd.knock(ag, Math.sin(p.yaw) * p.v * 0.6, 5, Math.cos(p.yaw) * p.v * 0.6, { dead: true })) e.ground = (e.ground || 0) + 1; } }
      if (p.v <= 0.05 && e.slideT > 1.5) { e.done = true; this._saved(e); }
      if (!e.wet && p.v > 6 && (e.skT = (e.skT || 0) - dt) <= 0) { e.skT = 0.7; app.audio?.crash?.(p.x, g + 0.5, p.z, 0.7); }
      if (!e.wet && (e.hitT = (e.hitT || 0) - dt) <= 0 && p.v > 4) { e.hitT = 0.09; for (const [x, z, r] of [[0, 19, 4], [8, 1, 4.5], [-8, 1, 4.5], [14, -2, 3.5], [-14, -2, 3.5]]) { const w = this._at(p, x, 0, z); app.props.blast(w.x, g, w.z, r, 1.1, {}); if (Math.abs(x) < 9) app.traffic.shock(w.x, g, w.z, r, 0.9, 'event'); } app.cam.addShake(0.12); }
    } else { this._leave(e, dt); if (e.wet && !e.col) p.y += Math.sin(app.time * 0.9) * 0.0016; if (e.slideT > 150 && Math.hypot(app.player.pos.x - p.x, app.player.pos.z - p.z) > 260) { this.clear(e); this._show(p, false); this._end(e); } }
  }
  // down on its wheels: the legs give, it bounces a little, the tyres smoke, and it rolls out under its brakes
  _roll(e, dt) {
    const app = this.app, p = e.p, g = app.solids.groundAt(p.x, p.z), comp = g + 4.3 - p.y, on = comp > 0, v0 = p.vy; p.vy += (-9.8 + (on ? comp * 62 - p.vy * 4.2 : 0)) * dt; p.y = Math.max(g + 3.6, p.y + p.vy * dt); if (p.y <= g + 3.6 && p.vy < 0) p.vy = 0; p.parts.gear.position.y = Math.max(0, g + 4.3 - p.y);
    if (on && !e.on && v0 < -0.5) { e.puff = 0.35; if (e.slideT > 0.2) app.audio?.skid?.(p.x, g, p.z, 0.5); } e.on = on; e.puff -= dt; const hot = e.puff > 0 && p.v > 1;
    if (on && (hot || (p.v > 14 && Math.random() < 0.5))) for (const s of [-2.6, 2.6]) for (let i = 0; i < (hot ? 5 : 1); i++) { const w = this._at(p, s + (Math.random() - 0.5), -3.9, -1.6 - Math.random() * 1.5), c = 0.72 + Math.random() * 0.12; app.particles.spawn(PART.SMOKE, w.x, g + 0.25, w.z, { size: 0.7 + Math.random() * 0.5, grow: 2.6, life: 1.2 + Math.random() * 0.9, alpha: hot ? 0.5 : 0.2, color: [c, c, c], vx: Math.sin(p.yaw) * p.v * 0.35, vy: 0.9, vz: Math.cos(p.yaw) * p.v * 0.35, drag: 1.4 }); }
    if (e.slideT > 0.5) p.v = Math.max(0, p.v - 6.5 * dt); p.x += Math.sin(p.yaw) * p.v * dt; p.z += Math.cos(p.yaw) * p.v * dt; p.roll += -p.roll * Math.min(1, dt * 3); p.pitch += -p.pitch * Math.min(1, dt * 1.6);
    if (p.v > 3) { for (const ag of app.crowd.around(p.x, p.z, 19)) { const lx = (ag.x - p.x) * Math.cos(p.yaw) - (ag.z - p.z) * Math.sin(p.yaw); if (Math.abs(lx) < 3.2 && ag.state !== S.DOWN && app.crowd.knock(ag, Math.sin(p.yaw) * p.v * 0.6, 5, Math.cos(p.yaw) * p.v * 0.6, { dead: p.v > 9 }) && p.v > 9) e.ground = (e.ground || 0) + 1; } if ((e.hitT = (e.hitT || 0) - dt) <= 0) { e.hitT = 0.12; for (const [x, z, r] of [[0, 17, 3], [6, 3, 3], [-6, 3, 3], [14, -2, 3], [-14, -2, 3]]) { const w = this._at(p, x, 0, z); app.props.blast(w.x, g, w.z, r, 0.9, {}); if (Math.abs(x) < 9) app.traffic.shock(w.x, g, w.z, r, 0.7, 'event'); } } }
    if (p.v <= 0.05 && e.slideT > 1.8 && Math.abs(p.vy) < 0.12) { e.done = true; p.vy = 0; this._saved(e); }
  }
  // the doors open, the slides fill, and people come down them one after another and get clear
  _leave(e, dt) {
    const app = this.app, P = app.people, p = e.p, crowd = app.crowd; if (!e.way) return; const T = e.leaveT = (e.leaveT || 0) + dt;
    for (const q of e.way) { const k = clamp((T - 0.4 - q.wait) / 0.9, 0, 1), L = q.from.distanceTo(q.to); q.m.visible = k > 0; if (k < 1 || !q.set) { q.set = k >= 1; const u = Math.max(0.03, k); q.m.position.copy(q.from); q.m.lookAt(q.to); q.m.scale.set(0.5 + 0.5 * u, 0.3 + 0.7 * u, L * u); } }
    e.next = (e.next ?? 1.6) - dt; if (T > 1.6 && e.next <= 0 && e.sent < 28 && e.way.length) {
      e.next = 0.24 + Math.random() * 0.2; const q = e.way[e.sent % e.way.length], ag = crowd._add(null, q.from.x, q.from.z, 0, S.SCRIPT, { act: 'crouch_idle' }); e.sent++;
      if (ag) { ag.x = q.from.x; ag.y = q.from.y; ag.z = q.from.z; ag.aboard = true; const a = Math.atan2(q.to.x - q.from.x, q.to.z - q.from.z) + (Math.random() - 0.5) * 1.5, r = 7 + Math.random() * 15; ag.yaw = Math.atan2(q.to.x - q.from.x, q.to.z - q.from.z); P.play(ag.id, 'crouch_idle', 0); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); e.out.push(ag); ag.exit = { t: 0, q, gx: q.to.x + Math.sin(a) * r, gz: q.to.z + Math.cos(a) * r, hurt: e.kind === 'hard' && Math.random() < 0.4 }; }
    }
    for (const ag of e.out) { const x = ag.exit; if (!x || ag.state !== S.SCRIPT) continue; x.t += dt;
      if (x.t < 1.15) { const k = (x.t / 1.15) ** 1.4; ag.x = x.q.from.x + (x.q.to.x - x.q.from.x) * k; ag.z = x.q.from.z + (x.q.to.z - x.q.from.z) * k; ag.y = x.q.from.y + (x.q.to.y - x.q.from.y) * k + 0.08; continue; }
      if (!x.run) { x.run = true; ag.y = app.solids.groundAt(ag.x, ag.z); P.play(ag.id, x.hurt ? 'walk' : 'run', 0.2, {}); }
      const dx = x.gx - ag.x, dz = x.gz - ag.z, d = Math.hypot(dx, dz), sp = (x.hurt ? 1.2 : 3.9) * dt, yaw = Math.atan2(dx, dz), nx = ag.x + dx / (d || 1) * sp, nz = ag.z + dz / (d || 1) * sp;
      if (d > 0.4 && x.t < 9 && !app.solids.boxAt(nx, ag.y + 1, nz)) { ag.x = nx; ag.z = nz; ag.y = app.solids.groundAt(nx, nz); ag.yaw += turn(ag.yaw, yaw) * Math.min(1, dt * 10); continue; }
      const h = app.player.pos; ag.yaw = Math.atan2(h.x - ag.x, h.z - ag.z); ag.exit = null; ag.speed = 0; ag.t = 70 + Math.random() * 40; ag.prev = S.WALK;
      if (x.hurt) P.play(ag.id, Math.random() < 0.6 ? 'crouch_idle' : 'scared', 0.4); else { ag.state = S.WATCH; ag.act = ['cheer_a', 'wave', 'cheer_c', 'film', 'clap', 'cheer_b'][Math.floor(Math.random() * 6)]; ag.filming = ag.act === 'film'; P.play(ag.id, ag.act, 0.3, { time: 'random' }); }
    }
  }
  // the lengths of a broken hull slide on and settle
  _scatter(e, dt) {
    for (const w of e.bits || []) { if (w.v <= 0 && w.y <= w.g) continue; w.v = Math.max(0, w.v - 15 * dt); w.x += w.dx * w.v * dt; w.z += w.dz * w.v * dt; w.vy -= 12 * dt; w.g = (e.wet ? -1.3 : this.app.solids.groundAt(w.x, w.z)) + 1.75; w.y = Math.max(w.g, w.y + w.vy * dt); if (w.y <= w.g) w.vy = 0; w.yaw += w.spin * Math.min(1, w.v / 14) * dt; w.roll += (w.r1 - w.roll) * Math.min(1, dt * 2.5); w.pitch += (0 - w.pitch) * Math.min(1, dt * 3); w.m.position.set(w.x, w.y, w.z); w.m.rotation.set(-w.pitch, w.yaw, w.roll, 'YXZ'); if (w.v > 4 && !e.wet) this.app.particles.sparks(w.x, w.g - 1.6, w.z, 0, 0.5, 0, 3); }
  }
  // a tall black column over the wreck; a plane stuck in a house comes down with it
  _burn(e, dt) {
    const c = e.col, P = this.app.particles, p = e.p; c.t += dt; if (e.lodged && e.lodged.down) { p.vy -= 9.8 * dt; p.y += p.vy * dt; const g = this.app.solids.groundAt(p.x, p.z) + 1.4; if (p.y <= g) { p.y = g; e.lodged = null; c.y = g; this.app.audio?.crash?.(p.x, g, p.z, 2); } } else p.vy = 0;
    if (c.t > 140) return; c.a -= dt; if (c.a > 0) return; c.a = 0.16; const k = c.t < 100 ? 1 : (140 - c.t) / 40, g = 0.025 + Math.random() * 0.03, j = () => (Math.random() - 0.5) * 8; if (e.wet) return void (c.t < 30 && P.spawn(PART.DUST, c.x + j(), 0.5, c.z + j(), { size: 3, grow: 2, life: 5, vy: 3, alpha: 0.4, color: [0.8, 0.82, 0.84], drag: 0.5 }));
    P.spawn(PART.SMOKE, c.x + j(), c.y + 3 + Math.random() * 3, c.z + j(), { size: 7 * k, grow: 2.6, life: 17 + Math.random() * 8, vx: 1.8, vy: 9 + Math.random() * 3, vz: 0.7, alpha: 1.5 * k, color: [g, g * 0.95, g * 0.9], drag: 0.12, gravity: -0.15 }); if (c.t < 90) P.fire(c.x + j() * 0.8, c.y + 0.5, c.z + j() * 0.8, 3.2);
  }
  _saved(e) {
    const app = this.app, p = e.p, crowd = app.crowd, hard = e.kind === 'hard'; e.slideT = 0; e.out = []; e.sent = 0; const outcome = hard ? 'hard_landing' : e.wet ? 'landed_water' : 'landed_road', runway = !e.wet && Math.abs(p.z - app.outland.airport.runway.z) < 60, hurt = hard ? e.hurt : 0;
    if (!e.wet) {          /* the slides on every side that has room */
      const g = app.solids.groundAt(p.x, p.z); e.way = this.slides.filter(q => { this._at(p, q.side * 1.95, -0.55, q.z, q.from); const L = 1.5 + (q.from.y - g) * 1.25; this._at(p, q.side * (1.95 + L), 0, q.z, q.to); q.to.y = app.solids.groundAt(q.to.x, q.to.z) + 0.12; q.set = false; q.wait = Math.random() * 0.4; return !app.solids.boxAt(q.to.x, q.to.y + 1, q.to.z); }); if (hard) app.destruction.startFire?.(this._at(p, -5.9, -1.9, 3).x, g + 1, V.z, 0.9, 40);
    } else if (app.rafts) app.rafts.start(e); else for (let i = 0; i < 16; i++) {          /* on to the wings when it floats */
      const s = i % 2 ? 1 : -1, w = this._at(p, s * (2.6 + Math.random() * 4.2), -0.62, 2.2 - Math.random() * 2.6), ag = crowd._add(null, w.x, w.z, Math.atan2(app.player.pos.x - w.x, app.player.pos.z - w.z), S.SCRIPT, { act: 'wave' }); if (!ag) continue; ag.y = w.y + 0.12; app.people.play(ag.id, hard && i % 3 === 0 ? 'crouch_idle' : ['cheer_a', 'wave', 'film', 'take_photo'][i % 4], 0.3, { time: 'random' }); app.people.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); e.out.push(ag); }
    const place = app.placeName?.(p.x, p.z) || 'the street', w = app.rep.witnessesOf(p.x, p.y, p.z, 240); w.count += e.souls; w.filmed += 24; app.rep.report({ type: EV.PLANE, x: p.x, y: Math.max(1, p.y), z: p.z, saved: e.souls, hurt, killed: e.ground || 0, outcome, witnesses: w, method: 'carry', detail: { flight: 'HB 417', runway, wet: e.wet, sink: +e.sink.toFixed(1), where: e.wet ? 'in the bay' : runway ? 'at the airport' : 'at ' + place } }); if (e.mission) { e.mission.saved = e.souls; app.missions._end(e.mission, 'done'); }
    if (!hard) crowd.cheer(p.x, p.z, 90); app.audio?.cheer?.(p.x, 2, p.z, hard ? 0.8 : 2); const spot = e.wet ? 'on the bay' : runway ? 'on the runway' : 'at ' + place;
    app.hud?.toast('HB 417', (hard ? `Down hard ${spot}, on its belly. All ${e.souls} alive, ${hurt} of them hurt.` : `Down ${spot}. All ${e.souls} alive.`) + (e.ground ? ` ${e.ground} on the ground did not get clear.` : '')); app.news?.push?.(hard ? `HB 417 slams down ${spot}: ${hurt} hurt, everyone alive` : `HB 417 is down safely. All ${e.souls} on board alive`, hard ? '' : 'good');
  }
  // It breaks up and burns. Only a severe impact blows it apart; in a lesser one some of them live.
  _crash(e, x, y, z, box = null, kind = 'severe') {
    const app = this.app, p = e.p, g = app.solids.groundAt(x, z), wet = x < app.land.coastX(z); if (app.powers.held?.kind === 'plane') { app.powers.held = null; app.player.stagger = 1.5; } const big = kind === 'severe', speed = p.v; e.kind = kind; e.sink ??= -p.vy; e.state = 'down'; e.done = true; e.aside = null; p.parts.gear.visible = false; e.slideT = 0; e.wet = wet;
    if (big) app.audio?.explosion(x, y, z, 3); else { app.audio?.crash?.(x, y + 1, z, 2.6); app.audio?.groan?.(x, y + 2, z, 1.4); if (wet) app.audio?.play?.('splash_big', x, 0, z, { gain: 1, ref: 60, wet: 0.3 }); } app.cam.addShake((big ? 1.6 : 1) * clamp(1 - Math.hypot(app.player.pos.x - x, app.player.pos.z - z) / 700, 0.15, 1)); for (let i = 0; i < (big ? 60 : wet ? 0 : 14); i++) { const a = Math.random() * 6.28, r = Math.random() * (big ? 16 : 9); app.particles.fire(x + Math.sin(a) * r, y + Math.random() * 12, z + Math.cos(a) * r, 4.5); app.particles.spawn(PART.SMOKE, x + Math.sin(a) * r, y + Math.random() * 14, z + Math.cos(a) * r, { size: 7, grow: 4, life: 9 + Math.random() * 6, vy: 5 + Math.random() * 6, alpha: 0.75, color: [0.045, 0.043, 0.04], drag: 0.5, gravity: -0.6 }); }
    let ground = 0; e.col = { x, y: box ? y : g, z, t: 0, a: 0 }; const inB = box && y > 9 ? box.ref.b : null; if (inB) { const s = 46, vx = Math.sin(p.yaw) * s, vz = Math.cos(p.yaw) * s, nx = Math.abs(vx) > Math.abs(vz) ? -Math.sign(vx) : 0, nz = nx ? 0 : -Math.sign(vz); for (const [o, r, h] of [[0, 6.2, 0], [-9, 3.4, -1.5], [9, 3.4, 1.5]]) app.destruction.wallHit(box, x + nz * o, y + h, z + nx * o, nx, 0, nz, { radius: r, depth: 2.6, shatter: r * 2.4, vel: { x: vx, y: -4, z: vz }, debris: 0.8 }); for (let i = 0; i < 6; i++) app.destruction.startFire(x + nx * 0.6 + nz * (i - 2.5) * 3, y - 1 + Math.random() * 4, z + nz * 0.6 + nx * (i - 2.5) * 3, 1.8 + Math.random(), 110); }
    if (!wet) { if (big) app.fx.ring(x, g + 0.1, z, 60); const R = big ? 34 : 17; for (let i = 0; i < (big ? 9 : 5); i++) app.destruction.startFire(x + (Math.random() - 0.5) * 34, g + 0.3, z + (Math.random() - 0.5) * 34, 1.6 + Math.random() * 1.6, 90 + Math.random() * 60); for (const ag of app.crowd.around(x, z, R).slice()) { const dx = ag.x - x, dz = ag.z - z, d = Math.hypot(dx, dz) || 1; if (app.crowd.knock(ag, dx / d * 22, 9, dz / d * 22, { dead: d < R * 0.7, spin: 6 }) && d < R * 0.7) ground++; } app.traffic.shock(x, g, z, R * 1.1, big ? 2.4 : 1.3, 'event'); app.props.blast(x, g, z, R, big ? 2 : 1.2, {}); app.debris.blast?.(x, g, z, R, big ? 14 : 7); app.destruction.groundHit(x, g, z, big ? 3 : 1.6);
      if (big) for (const b of app.buildings.list) { if (b.down || Math.abs(b.x - x) > b.w / 2 + 14 || Math.abs(b.z - z) > b.d / 2 + 14 || b.height < 9) continue; const box = b.boxes?.find(q => !q.off && q.minY < 4), fx = Math.sign(x - b.x) || 1; if (box) app.destruction.wallHit(box, clamp(x, box.minX, box.maxX), Math.max(4, y), clamp(z, box.minZ, box.maxZ), Math.abs(x - b.x) / b.w > Math.abs(z - b.z) / b.d ? fx : 0, 0, Math.abs(x - b.x) / b.w > Math.abs(z - b.z) / b.d ? 0 : Math.sign(z - b.z) || 1, { radius: 6.5, depth: 2.4, shatter: 14, vel: { x: Math.sin(p.yaw) * 60, y: -10, z: Math.cos(p.yaw) * 60 } }); } }
    if (inB) { e.lodged = inB; p.x += Math.sin(p.yaw) * 7; p.z += Math.cos(p.yaw) * 7; p.pitch = clamp(p.pitch, -0.25, 0.1); } else {
      // three lengths of fuselage, the front one going furthest
      e.bits = this.wreck.map((w, i) => { const o = this._at(p, 0, 0, w.z), a = p.yaw + [0.16, -0.05, -0.2][i] * (0.6 + Math.random()); w.m.visible = true; return { m: w.m, x: o.x, y: Math.max(o.y, g + 1.8), z: o.z, vy: Math.min(3, -p.vy * 0.2), v: speed * [0.95, 0.8, 0.62][i] + [7, 3, 1][i], dx: Math.sin(a), dz: Math.cos(a), yaw: p.yaw, roll: p.roll, pitch: p.pitch, spin: [0.5, -0.35, 0.7][i] * (Math.random() < 0.5 ? -1 : 1), r1: [0.35, p.roll > 1.2 ? 3 : -0.18, 0.7][i], g }; }); p.parts.hull.visible = p.parts.engine.visible = false; p.y = g + 1.8;
    } p.v = 0; p.parts.hull.material = p.parts.engine.material = this.burnt; const alive = big || inB ? 0 : Math.round(e.souls * clamp(0.72 - Math.max(0, e.sink - 6) * 0.045, 0.12, 0.7)), killed = e.souls - alive + ground, outcome = e.touched ? 'crashed' : 'ignored', w = app.rep.witnessesOf(x, y, z, 260); w.count += 40; w.filmed += 9;
    app.rep.report({ type: EV.PLANE, x, y: Math.max(1, y), z, killed, outcome, witnesses: w, method: e.touched ? 'dropped' : 'ignored', detail: { flight: 'HB 417', near: e.near, wet, alive, sink: +(e.sink || 0).toFixed(1), exploded: big, where: wet ? 'in the bay' : 'at ' + (app.placeName?.(x, z) || 'the edge of town') } }); app.hud?.toast('HB 417', alive ? `It broke up. ${alive} got out, ${e.souls - alive} did not.` : 'There is nothing left of it.'); app.crowd.alarm(x, z, 160, 2); if (e.mission) app.missions._end(e.mission, 'failed'); app.news?.push?.(`HB 417 crashes ${wet ? 'into the bay' : 'at ' + (app.placeName?.(x, z) || 'downtown')}. ${killed} feared dead${alive ? ', ' + alive + ' pulled out alive' : ''}`, 'bad');
  }
  // height, descent and tilt while he has it, and whether it would survive being let go
  _panel() {
    const app = this.app, e = this.ev, on = !!e && e.state === 'held' && app.powers.held?.kind === 'plane'; let d = this.el; if (!d) { if (!on || !app.hud?.root) return; d = this.el = document.createElement('div'); d.className = 'hud-plane'; d.innerHTML = '<span>Height<b></b></span><span>Descent<b></b></span><span>Tilt<b></b></span><i></i>'; app.hud.root.append(d); this.cells = [...d.querySelectorAll('b')]; this.cue = d.querySelector('i'); }
    if (this._on !== on) { this._on = on; d.classList.toggle('on', on); } if (!on || (this._pt = (this._pt || 0) + 1) % 4) return; const p = e.p, L = this._low(e), k = this.safe(e), tilt = Math.max(Math.abs(p.roll), Math.abs(p.pitch)) * 57.3, h = Math.max(0, L.h);
    this.cells[0].textContent = (h < 20 ? h.toFixed(1) : Math.round(h)) + ' m'; this.cells[1].textContent = Math.max(0, -p.vy).toFixed(1) + ' m/s'; this.cells[2].textContent = Math.round(tilt) + '°';
    const t = { gentle: L.wet ? 'Safe to let go: water below' : 'Safe to let go', hard: Math.abs(p.roll) > 0.15 ? 'Level the wings first' : L.h > 1.5 ? (L.wet ? 'Too high: it would hit hard' : 'Too high: the wheels would break') : 'Slow the descent first', crash: 'Do not let go', severe: 'Do not let go', room: 'No room here' }[k]; if (this.cue.textContent !== t) this.cue.textContent = t; const c = k === 'gentle' ? 'ok' : k === 'hard' ? 'so' : 'no'; if (this.cue.className !== c) this.cue.className = c;
  }
  _end(e) { e.state = 'over'; this.nextRescue = this.app.time + 420 + Math.random() * 300; }
}
