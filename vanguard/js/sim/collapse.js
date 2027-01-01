// Buildings coming down. Heat vision held on a building long enough (or enough holes through it) weakens it around
// the cut: it glows, cracks run out from there, it groans and sheds glass, and the people inside run for the doors.
// Then it goes. Everything above the cut leans over towards the side that was cut, drops, and breaks up from the
// bottom into wall panels, floor slabs and beams, each with its own path. A cut near the ground takes the whole
// building; a cut high up takes only what is above it. What is left is a hill of rubble that stays there.
// The pieces are not bodies in the physics engine: there are hundreds of them, and they only need to fall, hit what
// is below, and lie still. Smaller chunks thrown out by the impacts are.
import * as THREE from 'three/webgpu';
import { dot, attribute, textureLoad, texture, int, ivec2, float, vec3, vec4, cross, mix, normalize, smoothstep, abs, max, positionLocal, normalLocal, positionPrevious, positionWorld, Fn } from 'three/tsl';
import { createFacadeMaterial } from '../gfx/facade.js';
import { P as PART } from '../gfx/particles.js';
import { chunkGeometry } from './physics.js';
import { EV } from '../core/events.js';

const CHUNKS = 2000, MAX = 5120, ROW = 64, TX = 4;          // pieces that can lie about at once; texels per piece: turn, place, and both of the frame before
const COLOR = { cladding: [0.42, 0.42, 0.41], concrete: [0.5, 0.47, 0.41], concrete_panel: [0.32, 0.33, 0.34], brick: [0.42, 0.27, 0.21], granite: [0.34, 0.34, 0.35], metal: [0.4, 0.42, 0.44] };
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), S1 = new THREE.Vector3(), E = new THREE.Euler();
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const turnBy = (v, q) => { const t = cross(q.xyz, v).mul(2); return v.add(t.mul(q.w)).add(cross(q.xyz, t)); };

export class Collapse {
  constructor(app) {
    this.app = app; this.weak = new Set(); this.falls = []; this.next = 0; this.dirty = false; this.count = 0; this.jobs = []; this.crushed = 0;
    this.data = new Float32Array(ROW * TX * (MAX / ROW) * 4); for (let i = 0; i < MAX; i++) this.data[i * TX * 4 + 5] = -900;
    this.tex = new THREE.DataTexture(this.data, ROW * TX, MAX / ROW, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    const pc = int(attribute('pc', 'float').add(0.5)), at = k => textureLoad(this.tex, ivec2(pc.mod(ROW).mul(TX).add(k), pc.div(ROW))), q = at(0), p = at(1);
    const position = Fn((_, b) => { const l = positionLocal.toVar(); if (b.needsPreviousData && b.needsPreviousData()) positionPrevious.assign(turnBy(l, at(2)).add(at(3).xyz)); normalLocal.assign(turnBy(normalLocal, q)); return turnBy(l, q).add(p.xyz); })();
    this.pieces = { position, NL: vec4(turnBy(attribute('normal', 'vec3'), q), p.w).toVarying('pcNL'), BE: vec4(turnBy(vec3(0, 1, 0), q), attribute('pe', 'vec2').y).toVarying('pcBE') }; this.pieces.loose = this.pieces.NL.w;
    const BU = app.buildings, env = BU.matEnv, set = app.tex.set('concrete'), noise = app.tex.noise; this.walls = {};
    for (const w of Object.keys(COLOR)) this.walls[w] = createFacadeMaterial(env, w, ['brick', 'cladding', 'concrete_panel', 'granite'].includes(w), this.pieces);
    const m = this.inner = new THREE.MeshStandardNodeMaterial(), lp = attribute('lp', 'vec3').toVarying('pcP'), an = abs(attribute('normal', 'vec3')).toVarying('pcN'), kc = attribute('kc', 'vec4').toVarying('pcC');
    const tri = k => texture(set.c, lp.zy.mul(k)).rgb.mul(an.x).add(texture(set.c, lp.xz.mul(k)).rgb.mul(an.y)).add(texture(set.c, lp.xy.mul(k)).rgb.mul(an.z)); const g = texture(noise, lp.xy.add(lp.zy).mul(0.13)).g, dull = (c, k) => mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, k);
    m.colorNode = dull(tri(0.35), 0.25).mul(kc.rgb).mul(mix(0.75, 1.3, g)).mul(1.5); m.roughnessNode = float(0.93); m.metalnessNode = float(0); m.positionNode = position; m.aoNode = kc.w;
    // the hill: broken concrete and dust, with chunks lying on it
    const r = this.hill = new THREE.MeshStandardNodeMaterial(), W = positionWorld, n1 = texture(noise, W.xz.mul(0.09)), n2 = texture(noise, W.xz.add(W.y).mul(0.4)); const rc = texture(set.c, W.xz.mul(0.5)).rgb;
    r.colorNode = dull(rc, 0.3).mul(attribute('color', 'vec3').toVarying('hlC')).mul(mix(0.55, 1.35, n1.r)).mul(mix(0.6, 1.25, n2.g)); r.roughnessNode = float(0.96); r.metalnessNode = float(0); r.aoNode = mix(0.55, 1, n2.b);
    const c = this.chunkMat = new THREE.MeshStandardNodeMaterial(), cp = positionLocal.mul(1.1), cn = abs(normalLocal); c.colorNode = dull(texture(set.c, cp.zy).rgb.mul(cn.x).add(texture(set.c, cp.xz).rgb.mul(cn.y)).add(texture(set.c, cp.xy).rgb.mul(cn.z)), 0.25).mul(1.4); c.roughnessNode = float(0.93); c.metalnessNode = float(0);
    this.chunkGeo = chunkGeometry(); void vec4; void normalize; void smoothstep; void max;
  }

  // One small piece of every kind far below the ground, so the shaders are compiled before the first collapse.
  warm() { const g = this.warmed = new THREE.Group(); for (const w of Object.keys(COLOR)) g.add(this._wallMesh([[0, 0, 0, 1, 1, 0]], w));
    const k = new THREE.BufferGeometry(), f = (g, n, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(3 * s).fill(1), s)); for (const [n, s] of [['position', 3], ['normal', 3], ['pc', 1], ['lp', 3], ['kc', 4]]) f(k, n, s); k.setIndex([0, 1, 2]); g.add(new THREE.Mesh(k, this.inner));
    const h = new THREE.PlaneGeometry(0.01, 0.01); f(h, 'color', 3); h.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 3)); g.add(new THREE.Mesh(h.toNonIndexed(), this.hill));
    const c = new THREE.InstancedMesh(this.chunkGeo, this.chunkMat, CHUNKS); c.setColorAt(0, new THREE.Color(1, 1, 1)); c.setMatrixAt(0, M.makeScale(0.001, 0.001, 0.001)); c.count = 1; g.add(c); g.traverse(o => { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; }); this.app.gfx.scene.add(g); return () => { this.app.gfx.scene.remove(g); g.traverse(o => { if (o.geometry !== this.chunkGeo) o.geometry?.dispose(); }); }; }
  _wallMesh() { const g = new THREE.BufferGeometry(), f = (n, k, v) => g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(3 * k).fill(v), k)); f('position', 3, 0); f('normal', 3, 1); f('fuv', 4, 1); f('fid', 4, 0); f('pc', 1, 0); f('pe', 2, 0); g.setIndex([0, 1, 2]); const m = new THREE.Mesh(g, this.walls[arguments[1]]); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m; }

  // Work that need not be done in the very picture in which a building lets go: a few thousandths of a second of it in each picture, in the order it came.
  // job: a function, or a generator (every yield is a place to stop)
  _later(job) { this.jobs.push(typeof job === 'function' ? (function* () { job(); })() : job); }
  _work(ms = 2.2) { const J = this.jobs, t0 = performance.now(); while (J.length) { const j = J[0]; let r; try { r = j.next(); } catch (e) { console.error('collapse', e); r = { done: true }; } if (r.done) J.splice(J.indexOf(j), 1); if (performance.now() - t0 > ms) return; } }

  // ---------------------------------------------------------------- before the fall

  _state(b) { if (!b.fall) b.fall = { s: 0, heat: 0, w: 0, x: 0, y: 0, z: 0, nx: 0, nz: 0, stage: 0, quiet: 0, t: 0, glassT: 0, groanT: 0, out: 0 }; this.weak.add(b); return b.fall; }
  need(b) { return 4.5 + Math.min(220, b.height) * 0.04; }          // seconds of heat vision it takes

  // b.immune: the tower his home stands on (world/penthouse.js). It takes holes and burns like any other, but never weakens or falls.
  // heat vision on the wall for dt seconds
  heat(b, x, y, z, nx, nz, dt) { if (b.down || b.immune) return; const f = this._state(b); this._point(f, x, y, z, nx, nz, dt); f.heat = Math.min(1, f.heat + dt / 3.2); f.s += dt / this.need(b); f.quiet = 0; f.by = 'laser'; }
  // a hole knocked through it
  hole(b, x, y, z, nx, nz, r, by) { if (b.down || b.immune) return; const f = this._state(b), k = r * r / (b.w * b.d) * 9; this._point(f, x, y, z, nx, nz, k * 6); f.s += k; f.quiet = 0; f.by = f.by || by || 'ram'; if (by !== 'rival' && f.by === 'rival' && !(this.app.rival?.fighting && this.app.player.stagger > 0)) f.by = 'ram'; }
  _point(f, x, y, z, nx, nz, w) { const k = w / (f.w = Math.min(f.w, 9) + w); f.x += (x - f.x) * k; f.y += (y - f.y) * k; f.z += (z - f.z) * k; f.nx += (nx - f.nx) * k; f.nz += (nz - f.nz) * k; }

  _weaken(b, dt) {
    const f = b.fall, app = this.app, B0 = app.buildings, P = app.particles, big = Math.min(2, b.height / 60); f.quiet += dt; f.t += dt;
    if (f.quiet > 0.4) f.heat = Math.max(0, f.heat - dt / 22); if (f.quiet > 8 && f.s < 0.85) f.s = Math.max(f.stage * 0.12, f.s - dt * 0.004);
    const s = Math.min(1, f.s), reach = 14 + b.height * 0.8, sway = s > 0.7 ? (s - 0.7) * 0.5 : 0; B0.hurt(b, { heat: f.heat, crack: smooth((s - 0.12) / 0.8), x: f.x, y: f.y, z: f.z, reach, sx: Math.sin(f.t * 5.1) * sway * 0.35 + f.nx * sway, sz: Math.cos(f.t * 4.3) * sway * 0.35 + f.nz * sway });
    const on = (r) => { const t = (Math.random() * 2 - 1) * r, y = Math.max(0.6, Math.min(b.height - 1, f.y + (Math.random() * 2 - 1) * r * 1.3)), side = Math.abs(f.nx) > Math.abs(f.nz), v = b.volumes.find(v => y < v.y1) || b.volumes[0], hw = v.w / 2, hd = v.d / 2; return side ? [b.x + Math.sign(f.nx) * hw, y, Math.max(b.z - hd, Math.min(b.z + hd, f.z + t)), Math.sign(f.nx), 0] : [Math.max(b.x - hw, Math.min(b.x + hw, f.x + t)), y, b.z + Math.sign(f.nz) * hd, 0, Math.sign(f.nz)]; };
    if (f.quiet < 3 || s > 0.6) {
      f.groanT -= dt; if (s > 0.22 && f.groanT <= 0) { f.groanT = 2.6 - s * 1.7 + Math.random(); app.audio?.groan(f.x, f.y, f.z, 0.5 + s * big); const c = app.gfx.camera.position, d = Math.hypot(c.x - b.x, c.z - b.z); if (d < 120) app.cam.addShake(0.12 * s * (1 - d / 120) * 2); for (let i = 0; i < 3 + s * 5; i++) { const [x, y, z, nx, nz] = on(4 + s * 16); P.dustBurst(x + nx * 0.3, y, z + nz * 0.3, nx * 0.4, -0.5, nz * 0.4, 0.4, [0.55, 0.52, 0.47], 5); } }
      f.glassT -= dt; if (s > 0.35 && f.glassT <= 0) { f.glassT = 0.5 - s * 0.38; const [x, y, z, nx, nz] = on(6 + s * s * 42), box = b.boxes && b.boxes.find(q => !q.off && y > q.minY && y < q.maxY); if (box) { const face = B0.faceOf(b, box.ref.vol, nx, nz); if (face) B0.damageFace(face, (x - face.a[0]) * face.t[0] + (z - face.a[1]) * face.t[1], y - b.base, 0.01, 0, 1.2 + Math.random() * 2.6); } P.glassBurst(x + nx * 0.4, y, z + nz * 0.4, nx * 0.7, 0, nz * 0.7, 0.9); if (Math.random() < 0.4) app.audio?.glass(x, y, z, 0.9); if (s > 0.55 && Math.random() < 0.5) app.destruction.chips(box || { ref: { b } }, x, y, z, nx, nz); }
    }
    if (f.stage === 0 && s > 0.22) { f.stage = 1; app.crowd.alarm(b.x, b.z, Math.max(b.w, b.d) * 0.6 + 22, 1); }
    if (f.stage === 1 && s > 0.5) { f.stage = 2; f.warnT = app.time; app.crowd.alarm(b.x, b.z, Math.max(b.w, b.d) * 0.6 + 48, 2); app.audio?.scream(b.x, 1.6, b.z); app.hud?.toast('Police radio', `Structure failing, ${app.placeName?.(b.x, b.z) || 'downtown'}. Get everybody out of there.`, 'radio'); }
    // the people inside run for the doors
    if (f.stage >= 2 && b.units && f.out < Math.min(16, 4 + b.floors)) { f.outT = (f.outT || 0) - dt; if (f.outT <= 0) { f.outT = 0.35 + Math.random() * 0.5; const doors = b.units.filter(u => u.door), u = doors[Math.floor(Math.random() * doors.length)], C = app.crowd; if (u && C.list.length < (C.limit || 400) + 24) { const p = app.shops.at(u, (u.door.x0 + u.door.x1) / 2, 0.9), ag = C._add(u.blk, p[0], p[1], Math.atan2(u.nx, u.nz), C.S.WALK, {}); if (ag) { ag.fx = b.x; ag.fz = b.z; C._flee(ag, 2, 0); } f.out++; } else f.out = 99; } }
    if (f.s >= 1 && !(f.hold > app.time)) { if (this._ready(b, f)) { f.y = f.pre.y; f.nx = f.pre.nx; f.nz = f.pre.nz; this.start(b, f); } return; }
    if (f.s <= 0.001 && f.heat <= 0) this.weak.delete(b);
  }

  // ---------------------------------------------------------------- the pieces

  _alloc(n) {
    if (this.next + n > MAX) this.next = 0; const a = this.next; this.next += n;
    // whatever lay in this range is cleared away (the oldest rubble; its hill stays)
    for (const f of this.falls) if (f.a < a + n && f.a + f.n > a) { const was = f.done; f.done = true; for (const m of f.meshes) { this.app.gfx.scene.remove(m); m.geometry.dispose(); } f.meshes = []; f.n = 0; if (!was) this._end(f); }          /* one cut short in a mass collapse still becomes a proper ruin: something to stand on, and cheap to draw */
    /* and what was prepared for another one that has not fallen yet is made again */ for (const b of this.weak) { const q = b.fall?.pre, B1 = q?.built; if (B1 && B1.a < a + n && B1.a + B1.n > a) { for (const m of B1.meshes) m.geometry.dispose(); if (q.F.group) this._drop(q.F); b.fall.pre = null; } }
    return a;
  }
  _drop(F) { const g = F.group; if (!g) return; this.app.gfx.scene.remove(g); for (const m of g.children) { if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); } F.group = null; }

  _build(b, from) { const g = this._pieces(b, from); let r; do r = g.next(); while (!r.done); return r.value; }
  // The same work in small bites while the building groans, so no single frame has to do it all: the pieces, their shapes on the graphics card,
  // then the hill. True when everything is ready.
  _ready(b, f) {
    // the world may take several steps in one picture: one bite each picture
    let q = f.pre; const pic = this.app.gfx.renderer.info.frame; if (q && q.pic === pic || this.bite === pic) return false; this.bite = pic;          /* one building's bite in each picture, also when three go at once */
    if (!q) {
      const c = this._cutOf(b, f), F = { b, all: c.all, cut: b.base + c.cut, lx: c.lx, lz: c.lz }, self = this;
      q = f.pre = { y: f.y, nx: f.nx, nz: f.nz, from: c.from, F, cut: F.cut, gen: (function* () {
        const built = yield* self._pieces(b, c.from), A = self.app.gfx.renderer._attributes; let n = 0; yield 1;
        if (A) for (const m of built.meshes) { const g = m.geometry; for (const a of [...Object.values(g.attributes), g.index]) { A.update(a, a === g.index ? 2 : 1); if ((n += a.array.byteLength) > 260000) { n = 0; yield 1; } } }
        yield 1; yield* self._hillSteps(F); yield 1; return built;
      })() };
    }
    const t0 = performance.now(); this._cut = q.cut; q.pic = pic;
    for (;;) { const r = q.gen.next(); if (r.done) { q.built = r.value; return true; } if (r.value || performance.now() - t0 > 3) return false; }
  }
  _cutOf(b, f) {
    const len = Math.hypot(f.nx, f.nz) || 1; let lx = f.nx / len, lz = f.nz / len; if (!lx && !lz) lx = 1;
    // where it gives way: at the cut, or right at the bottom when that is not far below
    let cut = Math.max(0, f.y - b.base); const all = cut < Math.max(b.groundH + b.floorH * 1.5, b.height * 0.42), stump = all ? 0 : b.groundH + Math.max(1, Math.round((cut - b.groundH) / b.floorH)) * b.floorH; if (!all) cut = stump; else cut = Math.min(cut, b.groundH);
    return { lx, lz, all, stump, cut, from: all ? 0 : Math.max(b.groundH, stump - b.floorH) };
  }
  *_pieces(b, from) {
    const list = [], F = { pos: [], nor: [], fuv: [], fid: [], pc: [], pe: [], idx: [] }, K = { pos: [], nor: [], pc: [], kc: [], idx: [] }, col = (COLOR[b.st.wall] || COLOR.concrete), H = b.height - from;
    const area = b.faces.reduce((s, f) => s + f.len * Math.max(0, f.vol.y1 - Math.max(f.vol.y0, from)), 0), fl = b.floorH, step = Math.max(1, Math.round(Math.sqrt(area / 420) / fl)), ph = step * fl, pw = Math.max(4.5, ph * 1.05);
    const piece = (x, y, z, hx, hy, hz, type) => { list.push({ x, y, z, cx: x, cy: y, cz: z, hx, hy, hz, type, r: Math.max(hx, hy, hz), vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, qx: 0, qy: 0, qz: 0, qw: 1, st: 0, t: 0, loose: 0, up: y > this._cut, k: Math.random() }); return list.length - 1; };
    const quad = (G, p, vs, n, extra) => { const o = G.pos.length / 3; for (const v of vs) { G.pos.push(...v); G.nor.push(...n); G.pc.push(p); extra(v); } G.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    // a box in the frame (t, up, n) around the piece's middle; skip leaves the outside open for the facade
    const box = (p, t, n, a0, a1, y0, y1, c0, c1, c, skip) => { const V = (a, y, d) => [t[0] * a + n[0] * d, y, t[1] * a + n[2] * d], put = (vs, nn, ao) => quad(K, p, vs, nn, () => K.kc.push(...c, ao)); const T3 = [t[0], 0, t[1]], neg = v => v.map(q => -q);
      put([V(a1, y0, c0), V(a0, y0, c0), V(a0, y1, c0), V(a1, y1, c0)], neg(n), 0.8); if (!skip) put([V(a0, y0, c1), V(a1, y0, c1), V(a1, y1, c1), V(a0, y1, c1)], n, 1);
      put([V(a1, y0, c1), V(a1, y0, c0), V(a1, y1, c0), V(a1, y1, c1)], T3, 0.9); put([V(a0, y0, c0), V(a0, y0, c1), V(a0, y1, c1), V(a0, y1, c0)], neg(T3), 0.9); put([V(a0, y1, c1), V(a1, y1, c1), V(a1, y1, c0), V(a0, y1, c0)], [0, 1, 0], 1); put([V(a0, y0, c0), V(a1, y0, c0), V(a1, y0, c1), V(a0, y0, c1)], [0, -1, 0], 0.6); };
    // a broken plate: a rectangle (a, y) with bitten edges, `th` thick, in the same frame; flat: lies along t and n instead
    const plate = (p, t, n, hw, hh, d0, d1, c, flat) => { const pts = [], R = Math.random, edge = (x0, y0, x1, y1, k) => { for (let i = 0; i < k; i++) { const s = (i + (i ? (R() - 0.5) * 0.5 : 0)) / k, bite = i ? R() * R() * 0.34 : R() * 0.2; pts.push([(x0 + (x1 - x0) * s) * (1 - bite), (y0 + (y1 - y0) * s) * (1 - bite)]); } }; const kx = hw > 1.6 ? 3 : 2, ky = hh > 1.6 ? 3 : 2; edge(-hw, -hh, hw, -hh, kx); edge(hw, -hh, hw, hh, ky); edge(hw, hh, -hw, hh, kx); edge(-hw, hh, -hw, -hh, ky);
      const V = flat ? (a, y, d) => [a, d, -y] : (a, y, d) => [t[0] * a + n[0] * d, y, t[1] * a + n[2] * d], up = flat ? [0, 1, 0] : n, down = up.map(v => -v), m = pts.length, add = (v, nn, ao, cc = c) => { K.pos.push(...v); K.nor.push(...nn); K.pc.push(p); K.kc.push(...cc, ao); return K.pos.length / 3 - 1; };
      for (const [d, nn, rev, ao] of [[d1, up, 0, 1], [d0, down, 1, 0.8]]) { const o = add(V(0, 0, d), nn, ao), ring = pts.map(q => add(V(q[0], q[1], d), nn, ao)); for (let i = 0; i < m; i++) { const u = ring[i], w = ring[(i + 1) % m]; K.idx.push(o, rev ? w : u, rev ? u : w); } }
      for (let i = 0; i < m; i++) { const [ax, ay] = pts[i], [cx, cy] = pts[(i + 1) % m], l = Math.hypot(cx - ax, cy - ay) || 1, e = (cy - ay) / l, g = -(cx - ax) / l, nn = flat ? [e, 0, -g] : [t[0] * e, g, t[1] * e], o = add(V(ax, ay, d0), nn, 0.8); add(V(cx, cy, d0), nn, 0.8); add(V(cx, cy, d1), nn, 0.9); add(V(ax, ay, d1), nn, 0.9); K.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      // reinforcing bars, bent, sticking out of a broken edge
      if (R() < 0.45) { const i = Math.floor(R() * m), [ax, ay] = pts[i], [cx, cy] = pts[(i + 1) % m], l = Math.hypot(cx - ax, cy - ay) || 1, ex = (cy - ay) / l, ey = -(cx - ax) / l, cnt = Math.min(6, 1 + Math.floor(l / 0.45)), col = [0.17, 0.1, 0.07];
        for (let j = 0; j < cnt; j++) { if (R() < 0.25) continue; const s = (j + 0.5) / cnt, x0 = ax + (cx - ax) * s, y0 = ay + (cy - ay) * s, L = 0.4 + R() * 1.1, side = (R() - 0.5) * 0.7, up1 = (R() - 0.35) * 0.8, mid = (d0 + d1) / 2, P3 = [[x0 - ex * 0.2, y0 - ey * 0.2, mid], [x0 + ex * L * 0.5 + ey * side * 0.2, y0 + ey * L * 0.5 - ex * side * 0.2, mid + up1 * 0.15], [x0 + ex * L * 0.85 + ey * side * L, y0 + ey * L * 0.85 - ex * side * L, mid + up1 * L]], w = 0.022;
          const ring = P3.map(q => [[ey * w, -ex * w, 0, ey, -ex, 0], [-ey * w, ex * w, 0, -ey, ex, 0], [0, 0, w * 1.4, 0, 0, 1]].map(o => { const nn = flat ? [o[3], o[5], -o[4]] : [t[0] * o[3] + n[0] * o[5], o[4], t[1] * o[3] + n[2] * o[5]]; return add(V(q[0] + o[0], q[1] + o[1], q[2] + o[2]), nn, 1, col); }));
          for (let a = 0; a < 2; a++) for (let e = 0; e < 3; e++) { const p0 = ring[a][e], p1 = ring[a][(e + 1) % 3], q0 = ring[a + 1][e], q1 = ring[a + 1][(e + 1) % 3]; K.idx.push(p0, p1, q1, p0, q1, q0, p0, q1, p1, p0, q0, q1); } } } };
    const grey = () => { const k = 0.62 + Math.random() * 0.5, w = Math.random() * 0.06; return [(0.5 + w) * k, 0.48 * k, (0.46 - w) * k]; };
    for (const f of b.faces) { const y0 = Math.max(f.vol.y0, from), y1 = f.vol.y1; if (y1 - y0 < 0.5) continue; const nu = Math.max(1, Math.round(f.len / pw)), ny = Math.max(1, Math.round((y1 - y0) / ph)), du = f.len / nu, dy = (y1 - y0) / ny;
      for (let i = 0; i < nu; i++) for (let j = 0; j < ny; j++) { const u0 = i * du, v0 = y0 + j * dy, um = u0 + du / 2, vm = v0 + dy / 2, p = piece(f.a[0] + f.t[0] * um - f.n[0] * 0.2, b.base + vm, f.a[1] + f.t[1] * um - f.n[2] * 0.2, Math.abs(f.t[0]) * du / 2 + 0.2, dy / 2, Math.abs(f.t[1]) * du / 2 + 0.2, 0), n = f.n, t = f.t;
        const V = (a, y) => [t[0] * a + n[0] * 0.2, y, t[1] * a + n[2] * 0.2], o = F.pos.length / 3; for (const [a, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { F.pos.push(...V(a * du / 2, y * dy / 2)); F.nor.push(...n); F.fuv.push(um + a * du / 2, vm + y * dy / 2, f.len, f.nBays); if (f.rect) F.fid.push(b.index, f.fi, f.rect.x, f.rect.y - f.vol.y0 * 2); else F.fid.push(b.index, f.fi, -1e5, 0); F.pc.push(p); F.pe.push(a, y); } F.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        plate(p, t, n, du / 2 - 0.15, dy / 2 - 0.12, -0.22, 0.14, Math.random() < 0.3 ? col : grey()); yield 0; } }
    // floors: every storey, or every second and third in a tall one
    const cells = Math.max(6, Math.sqrt(b.w * b.d * (H / (fl * step)) / 300)), slab = [0.52, 0.5, 0.46];
    for (let k = Math.ceil((from - b.groundH) / fl / step) * step; k <= b.floors; k += step) { const y = b.groundH + k * fl; if (y < from + 0.5) continue; const vol = b.volumes.find(v => y <= v.y1 + 0.01 && y > v.y0 + 0.01) || b.volumes[0], W = vol.w - 1, D = vol.d - 1, nx = Math.max(1, Math.round(W / cells)), nz = Math.max(1, Math.round(D / cells));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const hx = W / nx / 2 * 0.97, hz = D / nz / 2 * 0.97, p = piece(b.x - W / 2 + (i + 0.5) * W / nx, b.base + y - 0.17, b.z - D / 2 + (j + 0.5) * D / nz, hx, 0.17, hz, 1); plate(p, null, null, hx, hz, -0.17, 0.17, grey(), true); void slab; yield 0; } }
    // columns and beams
    for (let i = 0, n = Math.min(70, 14 + H * 0.7 | 0); i < n; i++) { const L = 1.6 + Math.random() * 2.6, r = 0.12 + Math.random() * 0.16, p = piece(b.x + (Math.random() - 0.5) * (b.w - 4), b.base + from + 2 + Math.random() * (H - 4), b.z + (Math.random() - 0.5) * (b.d - 4), r, L, r, 2); box(p, [1, 0], [0, 0, 1], -r, r, -L, L, -r * 0.7, r * 0.7, Math.random() < 0.5 ? [0.2, 0.09, 0.06] : [0.5, 0.48, 0.44], false); }
    const n = list.length, a = this._alloc(Math.min(n, MAX)); for (const G of [F, K]) for (let i = 0; i < G.pc.length; i++) G.pc[i] += a;
    const pack = function* (L, T) { const o = new T(L.length); for (let i = 0; i < L.length;) { const e = Math.min(L.length, i + 30000); for (; i < e; i++) o[i] = L[i]; yield 0; } return o; };
    const mesh = function* (G, mat, names) { const g = new THREE.BufferGeometry(); for (const [n1, k, s] of [['position', 'pos', 3], ['normal', 'nor', 3], ['pc', 'pc', 1], ...names.map(([k, s]) => [k, k, s])]) g.setAttribute(n1, new THREE.BufferAttribute(yield* pack(G[k], Float32Array), s)); g.setIndex(new THREE.BufferAttribute(yield* pack(G.idx, G.pc.length > 65535 ? Uint32Array : Uint16Array), 1)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'falling'; return m; };
    K.lp = K.pos; return { list, a, n, meshes: [yield* mesh(F, this.walls[b.st.wall], [['fuv', 4], ['fid', 4], ['pe', 2]]), yield* mesh(K, this.inner, [['lp', 3], ['kc', 4]])] };
  }

  // Somebody else brings it down: it goes as soon as its pieces are ready, a fraction of a second later. Never all in one picture.
  bring(b, f = this._state(b)) { f.s = 1; f.hold = 0; f.quiet = 0; this.weak.add(b); }

  // ---------------------------------------------------------------- the fall

  start(b, f = this._state(b)) {
    if (b.down || b.immune) return; const app = this.app, BU = app.buildings; this.weak.delete(b); b.down = true;
    const { lx, lz, all, stump, cut, from } = this._cutOf(b, f); this._cut = b.base + cut; const built = f.pre?.built && f.pre.from === from ? f.pre.built : this._build(b, from), H = b.height - cut;
    BU.hurt(b, { cut: from, heat: f.heat, crack: 1, sx: 0, sz: 0 }); BU.strip(b, from);
    const reach = Math.abs(lx) * b.w / 2 + Math.abs(lz) * b.d / 2;
    const F = { b, ...built, all, stump: b.base + stump, from: b.base + from, cut: b.base + cut, lx, lz, px: b.x + lx * reach * 0.45, pz: b.z + lz * reach * 0.45, th: 0, om: 0, drop: 0, dv: 0, t: 0, H, landed: 0, done: false, snd: 0, dustT: 0, heat: f.heat, live: built.n, people: 0, hitT: 0, x: f.x, z: f.z, slow: 0 };
    for (const m of F.meshes) app.gfx.scene.add(m); this.falls.push(F); if (f.pre?.F.h) { const { b: b0, all: a0, cut: c0, lx: x0, lz: z0, ...hill } = f.pre.F; Object.assign(F, hill); f.pre = null; void b0; void a0; void c0; void x0; void z0; } else { f.pre = null; this._hill(F); }
    // rows left standing on the stump: broken teeth
    if (!all) for (const p of F.list) if (p.cy < F.stump + 0.2) { p.st = 4; p.loose = 1; if (p.type === 1 && p.cy > F.stump - 1) p.loose = 0.3; }
    F.kept = F.list.filter(p => p.st === 4).length; for (let i = 0; i < F.n; i++) this._write(F, i, true);
    // what stood on it and in it
    const gone = []; for (const q of b.boxes || []) { if (all || q.minY >= F.stump - 0.5) q.off = true; else if (q.maxY > F.stump) q.maxY = F.stump; else continue; gone.push(q); }          /* nothing stops at them from now on; the physics engine lets go of them a few at a time */
    this._later((function* () { for (const q of gone) { app.physics.refresh(q); yield 0; } })());
    const inside = (x, z, r) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r, props = app.props; let n = 0;
    const near = props.list.filter(p => (Math.abs(p.x - b.x) < b.w / 2 + 3 && Math.abs(p.z - b.z) < b.d / 2 + 3) || p.on === b); this._later((function* () { for (const p of near) { yield 0; if (p.dead || !(inside(p.x, p.z, 0.6) || (p.wall && p.on === b && p.st === 0)) || p.y < F.from + 1 || p.st === 3) continue;      /* p.wall: hung on this building's wall, and a pot on its balcony stands a metre out from it */ if (n++ < 10 && !p.sp.flat) { props.free(p, (Math.random() - 0.5) * 3 + lx * 3, 1, (Math.random() - 0.5) * 3 + lz * 3, 2); } else props.remove(p); } })());
    if (all) this._later(app.shops.demolish(b));
    // everyone still inside
    const warned = f.warnT ? app.time - f.warnT : 0, live = b.floors * b.w * b.d * (b.homes ? 0.0032 : 0.0055) * (all ? 1 : Math.max(0.15, (b.height - stump) / b.height)); F.people = f.people ?? Math.max(1, Math.round(live * (0.25 + 0.75 * Math.exp(-warned / 14))));
    // Everyone sees that it fell; what counts is who saw that it was him: at the cut, or hanging in the air in front of it
    const hp = app.player.pos.clone(), w = { count: 0, filmed: 0, ids: [] }, at = [f.x + f.nx * 2, f.y, f.z + f.nz * 2], where = app.placeName?.(b.x, b.z) || 'downtown', R = app.rep;
    F.by = f.by; F.cause = { t0: app.time, t: app.time, x: b.x, z: b.z, w, dl: 0, df: 0, k: 0, h: 0 }; const said = { type: EV.BUILDING_DOWN, x: b.x, y: Math.min(12, b.height * 0.4), z: b.z, witnesses: w, cause: F.cause, killed: F.people, hurt: Math.round(F.people * 0.8), method: f.by || 'laser', detail: { what: 'building', floors: b.floors, all } };
    // who looks at what is a line of sight for each of hundreds of people: first the cut, then him, then the news, in three steps and ahead of everything else that waits
    this.jobs.unshift((function* () { const w1 = R.witnessesOf(...at, 170); yield 0; const w2 = R.witnessesOf(hp.x, hp.y, hp.z, 120); yield 0; w.ids = [...new Set([...w1.ids, ...w2.ids])]; w.count = w.ids.length; w.filmed = Math.max(w1.filmed, w2.filmed); if (!w.count) app.news?.push(`Building collapses on ${where}. ${F.people} feared dead. Cause unknown`, 'bad'); yield 0; R.report(said); })());
    app.crowd.alarm(b.x, b.z, 190, 2); app.audio?.collapse(b.x, F.cut, b.z, Math.min(2, 0.6 + H / 70)); app.stats2 = app.stats2 || {}; app.stats2.buildings = (app.stats2.buildings || 0) + 1;
    return F;
  }

  // The hill of rubble it will leave: heights are worked out now, and it rises as the pieces come down.
  _hill(F) { for (const s of this._hillSteps(F)) void s; }
  *_hillSteps(F) {
    const { b, all, lx, lz } = F, hf = b.height - (F.cut - b.base), peak = all ? Math.min(15, 2.2 + b.height * 0.085) : Math.min(9, 1.2 + hf * 0.09), cx = all ? b.x + lx * Math.min(5, hf * 0.05) : b.x + lx * (b.w / 2 * Math.abs(lx) + 4), cz = all ? b.z + lz * Math.min(5, hf * 0.05) : b.z + lz * (b.d / 2 * Math.abs(lz) + 4);
    const ax = all ? b.w / 2 : Math.abs(lx) > 0.5 ? 5.5 : b.w * 0.32, az = all ? b.d / 2 : Math.abs(lz) > 0.5 ? 5.5 : b.d * 0.32, run = all ? 5 + peak * 0.55 : 5.5, X = ax + run, Z = az + run, N = 40, s1 = Math.random() * 9, s2 = Math.random() * 9;
    const h = F.h = (x, z) => { const dx = Math.max(0, Math.abs(x - cx) - ax * 0.42), dz = Math.max(0, Math.abs(z - cz) - az * 0.42), d = Math.hypot(dx / (ax * 0.58 + run), dz / (az * 0.58 + run)); if (d >= 1) return 0; if (!all && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) return 0; const n = 0.78 + 0.22 * Math.sin(x * 0.42 + s1) * Math.cos(z * 0.37 + s2) + 0.14 * Math.sin(x * 0.93 + z * 0.71 + s2) + 0.09 * Math.sin(z * 1.9 - x * 1.3 + s1); return peak * Math.pow(1 - d, 1.25) * n; };
    Object.assign(F, { hx: cx, hz: cz, X, Z, peak, grow: 0 });
    const g = new THREE.PlaneGeometry(X * 2, Z * 2, N, N).rotateX(-Math.PI / 2), P = g.attributes.position, col = new Float32Array(P.count * 3), base = COLOR[b.st.wall] || COLOR.concrete;
    for (let i = 0; i < P.count; i++) { if (i % 200 === 199) yield 0; const x = P.getX(i) + (Math.random() - 0.5) * X / N, z = P.getZ(i) + (Math.random() - 0.5) * Z / N, y = h(cx + x, cz + z); P.setXYZ(i, x, y > 0.02 ? y * (0.86 + Math.random() * 0.28) : -0.6, z); const k = 0.75 + Math.random() * 0.5; for (let c = 0; c < 3; c++) col[i * 3 + c] = (base[c] * 0.5 + [0.48, 0.45, 0.4][c] * 0.5) * k * 1.5; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); yield 0; const flat = g.toNonIndexed(); yield 0; flat.computeVertexNormals(); g.dispose(); yield 0;
    const mesh = new THREE.Mesh(flat, this.hill); mesh.castShadow = mesh.receiveShadow = true;
    const cn = Math.min(CHUNKS, Math.round(300 + X * Z * 1.7)), ch = new THREE.InstancedMesh(this.chunkGeo, this.chunkMat, cn), C = new THREE.Color(), E = new Float32Array(cn * 20); let k = 0;
    for (let i = 0; i < cn * 3 && k < cn; i++) { if (i % 150 === 149) yield 0; const x = (Math.random() * 2 - 1) * X * 1.04, z = (Math.random() * 2 - 1) * Z * 1.04, y = h(cx + x, cz + z); if (y < 0.05 && Math.random() < 0.75) continue; if (!all && Math.abs(cx + x - b.x) < b.w / 2 && Math.abs(cz + z - b.z) < b.d / 2) continue; const s = 0.16 + Math.pow(Math.random(), 3.4) * 2.1, fl = Math.random(); Q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      M.compose(A.set(x, y + s * 0.12, z), Q, S1.set(s * (0.6 + Math.random() * 0.8), s * (fl < 0.4 ? 0.28 : 0.7), s * (fl > 0.8 ? 2 : 0.8))).toArray(E, k * 20); E[k * 20 + 19] = s; const t = 0.4 + Math.random() * 0.62, own = Math.random() < 0.35; const odd = Math.random(); C.setRGB(...(odd < 0.05 ? [0.13, 0.12, 0.12] : odd < 0.09 ? [0.8, 0.78, 0.74] : odd < 0.12 ? [0.3, 0.15, 0.09] : own ? base : [0.52, 0.5, 0.46]).map(v => v * t * 1.5)); E[k * 20 + 16] = C.r; E[k * 20 + 17] = C.g; E[k * 20 + 18] = C.b; k++; }
    /* the biggest first: from far away only those are drawn, and nobody can tell (see _lod) */
    { const ord = Array.from({ length: k }, (_, i) => i).sort((p, q) => E[q * 20 + 19] - E[p * 20 + 19]); yield 0; for (let i = 0; i < k; i++) { if (i % 300 === 299) yield 0; const o = ord[i] * 20; ch.setMatrixAt(i, M.fromArray(E, o)); ch.setColorAt(i, C.setRGB(E[o + 16], E[o + 17], E[o + 18])); } }
    ch.count = k; F.chN = k; ch.computeBoundingSphere(); ch.castShadow = ch.receiveShadow = true; const G = F.group = new THREE.Group(); G.add(mesh, ch); G.position.set(cx, 0.08, cz); G.scale.y = 0.001; G.visible = false; G.name = 'rubble_hill'; this.app.gfx.scene.add(G); mesh.name = ch.name = 'rubble_hill';
  }
  ground(F, x, z) { return 0.12 + F.h(x, z) * F.grow; }

  _write(F, i, still = false) {
    const p = F.list[i], d = this.data, o = (F.a + i) * TX * 4; if (o + 16 > d.length) return;
    if (still) { d[o + 8] = p.qx; d[o + 9] = p.qy; d[o + 10] = p.qz; d[o + 11] = p.qw; d[o + 12] = p.x; d[o + 13] = p.y; d[o + 14] = p.z; } else for (let k = 0; k < 8; k++) d[o + 8 + k] = d[o + k];
    d[o] = p.qx; d[o + 1] = p.qy; d[o + 2] = p.qz; d[o + 3] = p.qw; d[o + 4] = p.x; d[o + 5] = p.y; d[o + 6] = p.z; d[o + 7] = p.loose; this.dirty = true;
  }

  _detach(F, p, k) {
    p.st = 1; p.t = 0; const R = Math.random, dx = p.x - F.b.x, dz = p.z - F.b.z, d = Math.hypot(dx, dz) || 1, o = (1.5 + R() * 5) * k, rx = p.x - F.px, ry = p.y - F.cut + F.drop, rz = p.z - F.pz; void rz; void rx;
    p.vx = dx / d * o + (p.up ? F.lx * F.om * Math.max(0, ry) : 0) + (R() - 0.5) * 3; p.vz = dz / d * o + (p.up ? F.lz * F.om * Math.max(0, ry) : 0) + (R() - 0.5) * 3; p.vy = (p.up ? -F.dv * 0.8 : -1) + (R() - 0.3) * 4 * k; const w = (p.type === 1 ? 1.1 : 1.7); p.wx = (R() - 0.5) * 2 * w; p.wy = (R() - 0.5) * w; p.wz = (R() - 0.5) * 2 * w; p.loose = 1;
  }

  _fall(F, dt) {
    const app = this.app, P = app.particles, b = F.b, G = 9.8; F.t += dt; const t = F.t;
    // the block above the cut: it leans first, then the floor under it gives and it drops into itself
    F.om += (0.022 + Math.sin(F.th) * G / Math.max(18, F.H * 0.55)) * dt * (F.drop > 1 ? 0.55 : 1); if (F.th < 0.62) F.th += F.om * dt; const go = F.all ? 2.0 : 2.4; if (t > go) { F.dv += G * (F.all ? 0.36 : 0.4) * dt; F.drop += F.dv * dt; }
    A.set(F.lz, 0, -F.lx); const lean = (F.lean || (F.lean = new THREE.Quaternion())).setFromAxisAngle(A, F.th);          /* its own: landing pieces use the shared Q */ const base = F.cut - F.drop, floor = F.all ? 0 : F.stump, list = F.list; let live = 0, hits = 0, top = 0, bx = 0, bz = 0, front = Math.max(floor, base);
    for (let i = 0; i < F.n; i++) {
      const p = list[i];
      if (p.st === 0) {
        live++;
        if (p.up) {
          B.set(p.cx - F.px, p.cy - F.cut, p.cz - F.pz).applyQuaternion(lean); p.x = F.px + B.x; p.y = F.cut + B.y - F.drop; p.z = F.pz + B.z; p.qx = lean.x; p.qy = lean.y; p.qz = lean.z; p.qw = lean.w; top = Math.max(top, p.y);
          const lim = floor + Math.max(1, F.all ? F.grow * F.peak * 0.6 : 0) + (1 - p.k) * 9 * Math.min(1, F.drop / 12); if (p.y - p.hy < lim && t > go) this._detach(F, p, 1.4); else if (t > go + 0.6 && Math.random() < dt * (0.05 + F.th * 0.5 + F.drop * 0.012) * (1.2 - (p.cy - F.cut) / F.H)) this._detach(F, p, 0.7);
        } else if (p.cy + p.hy * 0.4 > base && t > go) this._detach(F, p, 1.3);
        this._write(F, i);
      } else if (p.st === 1) {
        live++; p.t += dt; const dr = Math.exp(-0.05 * dt); p.vy -= G * 1.08 * dt; p.vx *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const w = Math.hypot(p.wx, p.wy, p.wz); if (w > 1e-3) { Q2.setFromAxisAngle(A.set(p.wx / w, p.wy / w, p.wz / w), w * dt); Q2.multiply(B4.set(p.qx, p.qy, p.qz, p.qw)).normalize(); p.qx = Q2.x; p.qy = Q2.y; p.qz = Q2.z; p.qw = Q2.w; }
        // the house next door
        if ((i + app.frame) % 4 === 0 && p.y > 3) { const box = app.solids.boxAt(p.x, p.y, p.z); if (box && box.ref && box.ref.b !== b) { const ex = Math.min(p.x - box.minX, box.maxX - p.x), ez = Math.min(p.z - box.minZ, box.maxZ - p.z), nx = ex < ez ? (p.x - box.minX < box.maxX - p.x ? -1 : 1) : 0, nz = nx ? 0 : (p.z - box.minZ < box.maxZ - p.z ? -1 : 1); const sp = Math.hypot(p.vx, p.vz); if (box.ref.type === 'building' && sp > 2) app.buildings.damageAt(box, p.x + nx * ex, p.y, p.z + nz * ez, nx, nz, Math.min(3, p.r * 0.5), 0.5 + Math.random() * 0.4, p.r * 1.2); p.x += nx * (ex + 0.4); p.z += nz * (ez + 0.4); if (nx) p.vx = Math.abs(p.vx) * nx * 0.3; else p.vz = Math.abs(p.vz) * nz * 0.3; if (hits < 3) { hits++; P.dustBurst(p.x, p.y, p.z, nx, 0.2, nz, 1.2, [0.55, 0.52, 0.47], 4); } } }
        const onStump = !F.all && Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2, gy = onStump ? F.stump : this.ground(F, p.x, p.z); if (p.y - Math.min(p.r * 0.45, 1.4) < gy) this._land(F, p, gy, i, onStump);
        this._write(F, i);
      } else if (p.st === 2) {
        // comes to rest: turns onto its side and settles into the hill
        live++; p.t += dt; const k = 1 - Math.exp(-dt * 7); Q2.set(p.qx, p.qy, p.qz, p.qw).slerp(p.q1, k); p.qx = Q2.x; p.qy = Q2.y; p.qz = Q2.z; p.qw = Q2.w; const gy = p.onStump ? F.stump : this.ground(F, p.x, p.z); p.y += (gy + p.lie - p.y) * k; if (p.t > 1.4 && F.grow >= 0.999) { p.st = 3; F.settled = (F.settled || 0) + 1; }
        this._write(F, i);
      }
      if (p.st === 1 && p.k < 0.1) { bx = p.x; bz = p.z; }
    }
    F.live = live;
    // the hill rises with what has come down
    const want = smooth(F.landed / (F.n * 0.62)); F.grow += (want - F.grow) * Math.min(1, dt * 1.6); if (F.landed > F.n * 0.9 && F.grow > 0.96) F.grow = Math.min(1, F.grow + dt * 0.1); F.group.visible = F.grow > 0.01; F.group.scale.y = Math.max(0.001, F.grow);
    // dust: it bursts from every floor as it goes, then rolls out along the ground
    F.dustT -= dt; const q = P.scale || 1; if (t > go - 0.3 && F.dustT <= 0 && (F.landed < F.n * 0.96 || F.t < (F.late || 0))) { F.dustT = 0.05; const c0 = COLOR[b.st.wall] || COLOR.concrete, tint = () => { const k = 0.85 + Math.random() * 0.3; return [(0.6 + c0[0] * 0.15) * k, (0.56 + c0[1] * 0.15) * k, (0.5 + c0[2] * 0.15) * k]; }, R = Math.random, n = Math.round(7 * q), wide = Math.max(b.w, b.d);
      // the moment it lets go: a thick skirt of dust all round the cut, already big
      if (!F.burst && t > go) { F.burst = true; const y0 = F.from, m = Math.round((F.all ? 90 : 60) * q); for (let i = 0; i < m; i++) { const a = i / m * 6.283 + R() * 0.1, ca = Math.cos(a), sa = Math.sin(a), rim = 1 / Math.max(Math.abs(ca) / (b.w / 2), Math.abs(sa) / (b.d / 2)), k = R(); P.spawn(PART.DUST, b.x + ca * (rim + 1), y0 + 1 + k * k * 16, b.z + sa * (rim + 1), { vx: ca * (3 + R() * 9), vy: 0.5 + R() * 2.5, vz: sa * (3 + R() * 9), size: 5 + R() * 5, grow: 2.6, life: 7 + R() * 8, color: tint(), alpha: 0.95, drag: 0.6, gravity: -0.02 }); } }
      for (let i = 0; i < n; i++) { const a = R() * 6.283, ca = Math.cos(a), sa = Math.sin(a), rim = 1 / Math.max(Math.abs(ca) / (b.w / 2), Math.abs(sa) / (b.d / 2)); const y = front + R() * 5; if (y > 6 && i % 2 === 0) P.spawn(PART.DUST, b.x + ca * rim, y, b.z + sa * rim, { vx: ca * (6 + R() * 9), vy: 1 + R() * 3, vz: sa * (6 + R() * 9), size: 4.5 + R() * 4, grow: 3.4, life: 5 + R() * 4, color: tint(), alpha: 0.92, drag: 0.8, gravity: 0.5 });
        else if (F.all || F.landed > 10) { const slow = i % 5 > 2 ? 0.22 : 1, ox = F.all ? b.x + ca * rim * (slow < 1 ? 1.15 : 1) : F.hx + ca * F.X * 0.6, oz = F.all ? b.z + sa * rim : F.hz + sa * F.Z * 0.6; P.spawn(PART.DUST, ox, 1.5 + R() * 4, oz, { vx: ca * (11 + R() * 13) * slow, vy: (0.6 + R() * 1.6) * (slow < 1 ? 1.8 : 1), vz: sa * (11 + R() * 13) * slow, size: 3.5 + R() * 4 + (slow < 1 ? 3 : 0), grow: 2.6 + R() * 1.6, life: 10 + R() * 9, color: tint(), alpha: 0.95, drag: 0.42, gravity: -0.05 }); } }
      if (R() < 0.14) P.glassBurst(b.x + (R() - 0.5) * wide, Math.max(4, front + R() * 14), b.z + (R() - 0.5) * wide, (R() - 0.5) * 2, 0.4, (R() - 0.5) * 2, 1.4); }
    const c = app.gfx.camera.position, far = Math.hypot(c.x - b.x, c.z - b.z); if (t > go && F.landed < F.n * 0.9) app.cam.addShake(Math.max(0, 1 - far / 240) * 1.6 * dt);
    if (F.t > 24 || (F.landed >= F.n - F.kept && F.grow > 0.97 && F.t > (F.late || 0) + 0.5)) this._end(F);
  }

  _land(F, p, gy, i, onStump) {
    const app = this.app, P = app.particles, sp = Math.hypot(p.vx, p.vy, p.vz), R = Math.random;
    if (!p.hit) { p.hit = 1; F.landed++; F.hitT = app.time; F.late = F.t + 2.5;
      if (F.landed % 3 === 0) P.dustBurst(p.x, gy + 0.4, p.z, p.vx * 0.06, 0.4, p.vz * 0.06, 1.3, [0.6, 0.56, 0.5], 3); if (F.landed % 6 === 0) { const n = 2; for (let k = 0; k < n; k++) app.debris.spawn(p.x + (R() - 0.5) * 2, gy + 0.6, p.z + (R() - 0.5) * 2, p.vx * 0.5 + (R() - 0.5) * 12, 3 + R() * 7, p.vz * 0.5 + (R() - 0.5) * 12, 0.3 + R() * 0.9, app.destruction._c.setRGB(0.6, 0.57, 0.52)); }
      if (F.landed % 9 === 0) app.audio?.debris(p.x, gy, p.z, 1.4); if (!onStump && sp > 5) { const q = { x: p.x, y: p.y, z: p.z, r: p.r, vx: p.vx, vz: p.vz }; if (this.crushed++ < 2) this._crush(F, q); else this._later(() => this._crush(F, q)); }
    }
    if (sp > 9 && R() < 0.5 && !p.b) { p.b = 1; p.y = gy + Math.min(p.r * 0.45, 1.4); p.vy = Math.abs(p.vy) * 0.14; p.vx *= 0.45; p.vz *= 0.45; p.wx *= 1.5; p.wz *= 1.5; return; }
    p.st = 2; p.t = 0; p.onStump = onStump; const steep = R() < 0.28; E.set((R() - 0.5) * (steep ? 1.9 : 0.55), R() * 6.283, (R() - 0.5) * (steep ? 1.9 : 0.55)); Q2.setFromEuler(E); p.q1 = new THREE.Quaternion();
    if (p.type === 0) { const side = p.hx > p.hz ? Q.setFromAxisAngle(A.set(1, 0, 0), R() < 0.5 ? 1.57 : -1.57) : Q.setFromAxisAngle(A.set(0, 0, 1), R() < 0.5 ? 1.57 : -1.57); p.q1.copy(Q2).multiply(side); } else if (p.type === 2) p.q1.copy(Q2).multiply(Q.setFromAxisAngle(A.set(1, 0, 0), 1.2 + R() * 0.5)); else p.q1.copy(Q2);
    p.lie = R() < 0.36 ? -p.r * 1.2 - 0.6 : steep ? p.r * 0.22 : 0.05 + R() * 0.45; p.vx = p.vy = p.vz = 0;
  }

  // cars, street furniture and people under a falling piece
  _crush(F, p) {
    const app = this.app, r = Math.min(4, p.r * 0.8), T = app.traffic, C = app.crowd, by = F.by === 'rival' || F.by === 'conductor' ? F.by : 'hero'; app.rep.within(F.cause, () => {
    for (const c of T.cars) { if (Math.abs(c.x - p.x) > r + 2.6 || Math.abs(c.z - p.z) > r + 2.6 || c.y > 3) continue; if ((c.crushT || 0) > app.time) continue; c.crushT = app.time + 0.4; T.damage(c, c.x, c.y + c.h, c.z, 24, by); }
    for (const ag of [...C.around(p.x, p.z, r + 0.6)]) { if (ag.y > 2 || Math.hypot(ag.x - p.x, ag.z - p.z) > r + 0.6 || ag.state === 5 || ag.state === 7) continue; if (C.knock(ag, p.vx * 0.3, 2, p.vz * 0.3, { dead: true })) F.street = (F.street || 0) + 1; else { C.remove(ag); F.street = (F.street || 0) + 1; } }
    app.props.blast(p.x, gyOf(p), p.z, r + 1, 1.1, { by }); });
  }

  _end(F, now = false) { F.done = true; const g = this._endSteps(F); if (now) for (const s of g) void s; else this._later(g); }
  *_endSteps(F) {
    const app = this.app, S = app.solids, b = F.b; F.done = true; F.grow = 1; F.group.scale.y = 1; F.group.visible = true;
    for (let i = 0; i < F.n; i++) { const p = F.list[i]; if (p.st === 4 || p.st === 3) { this._write(F, i, true); continue; } if (p.st === 2) { p.qx = p.q1.x; p.qy = p.q1.y; p.qz = p.q1.z; p.qw = p.q1.w; } p.y = (p.onStump ? F.stump : this.ground(F, p.x, p.z)) + (p.lie || 0.1); p.st = 3; this._write(F, i, true); } yield 0;
    // something to stand on and to be stopped by
    const c = 0.8, x0 = F.hx - F.X - 3, z0 = F.hz - F.Z - 3, n = Math.ceil((F.X + 3) * 2 / c) + 1, m = Math.ceil((F.Z + 3) * 2 / c) + 1, H = new Float32Array(n * m); for (let j = 0; j < m; j++) { for (let i = 0; i < n; i++) H[j * n + i] = F.h(x0 + i * c, z0 + j * c); if (j % 4 === 3) yield 0; }
    // the tops of the slabs lying on it, as far as they are flat enough to walk on
    const T3 = new THREE.Vector3(); for (let i = 0; i < F.n; i++) { if (i % 12 === 11) yield 0; const p = F.list[i]; if (p.st !== 3 || p.onStump || Math.min(p.hx, p.hy, p.hz) * 4 > p.r) continue; const ax = p.hx <= p.hy && p.hx <= p.hz ? 0 : p.hy <= p.hz ? 1 : 2, th = [p.hx, p.hy, p.hz][ax]; Q.set(p.qx, p.qy, p.qz, p.qw); T3.set(+(ax === 0), +(ax === 1), +(ax === 2)).applyQuaternion(Q); if (T3.y < 0) T3.negate(); if (T3.y < 0.45) continue; const R1 = p.r * 1.42; Q2.copy(Q).invert();
      for (let j = Math.max(1, Math.ceil((p.z - R1 - z0) / c)); j < Math.min(m - 1, (p.z + R1 - z0) / c); j++) for (let k = Math.max(1, Math.ceil((p.x - R1 - x0) / c)); k < Math.min(n - 1, (p.x + R1 - x0) / c); k++) { const dx = x0 + k * c - p.x, dz = z0 + j * c - p.z, dy = -(T3.x * dx + T3.z * dz) / T3.y; A.set(dx, dy, dz).applyQuaternion(Q2); if (Math.abs(A.x) > p.hx + 0.1 || Math.abs(A.y) > p.hy + 0.1 || Math.abs(A.z) > p.hz + 0.1) continue; const y = p.y + dy + th / T3.y - S.groundY, o = j * n + k; if (y > H[o] && y < H[o] + 4) H[o] = y; } }
    yield 0; F.mound = S.addMound(x0, z0, c, n, m, H, { type: 'rubble', fall: F }); yield 0; F.colliders = [];          /* one surface instead of hundreds of boxes */
    { const k = 2, nn = Math.floor((n - 1) / k), mm = Math.floor((m - 1) / k), HF = new Float32Array((nn + 1) * (mm + 1)); let top = 0; for (let i = 0; i <= nn; i++) { for (let j = 0; j <= mm; j++) { let h = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const jj = j * k + v, ii = i * k + u; if (jj >= 0 && jj < m && ii >= 0 && ii < n && H[jj * n + ii] > h) h = H[jj * n + ii]; } HF[i * (mm + 1) + j] = h > 0.25 ? h : -30; if (h > top) top = h; } if (i % 8 === 7) yield 0; }
      if (top > 0.35) F.colliders.push(app.physics.addRuin(x0, z0, nn * k * c, mm * k * c, nn, mm, HF));
      /* what lies under it now stays there quietly */ for (const q of app.traffic.loose || []) if (q.mode === 3 && q.body && Math.abs(q.x - F.hx) < F.X + 3 && Math.abs(q.z - F.hz) < F.Z + 3 && q.y < F.h(q.x, q.z) + 0.4) app.traffic.still(q); }
    if (F.street) app.rep.report({ type: EV.CIVILIAN_HURT, x: F.hx, y: 4, z: F.hz, killed: F.street, method: F.by === 'rival' || F.by === 'conductor' ? F.by : 'rubble', cause: F.cause, detail: { tower: true } });          /* seen by whoever saw him bring it down, and nobody else */
    for (let i = 0; i < 4; i++) app.destruction.startFire(F.hx + (Math.random() - 0.5) * F.X, 0.6 + F.peak * 0.4, F.hz + (Math.random() - 0.5) * F.Z, 1 + Math.random(), 50 + Math.random() * 60);
    F.smoke = 40; app.crowd.alarm(b.x, b.z, 80, 2); F.list = F.list.map(p => ({ x: p.x, y: p.y, z: p.z }));
    /* it lies still now: where it is, so that what is behind him or far off is not drawn */
    { let x0 = F.hx - F.X, x1 = F.hx + F.X, z0 = F.hz - F.Z, z1 = F.hz + F.Z, y1 = F.peak + 3; for (const p of F.list) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.z < z0) z0 = p.z; if (p.z > z1) z1 = p.z; if (p.y - S.groundY > y1) y1 = p.y - S.groundY; }
      const ball = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, S.groundY + y1 / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, y1, z1 - z0) / 2 + 8); for (const m of F.meshes) { m.geometry.boundingSphere = ball; m.frustumCulled = true; } F.still = true; }
  }

  // cars stop short of a hill in the road
  blocked(x, z) { for (const F of this.falls) if (Math.abs(x - F.hx) < F.X && Math.abs(z - F.hz) < F.Z && F.h(x, z) > 0.3 && F.t > 1) return true; return false; }

  step(dt) {
    this.crushed = 0; for (const b of this.weak) this._weaken(b, dt);
    for (const F of this.falls) { if (F.heat > 0) { F.heat = Math.max(0, F.heat - dt / 26); this.app.buildings.hurt(F.b, { heat: F.heat }); } if (!F.done) this._fall(F, dt); else if (F.smoke > 0) { F.smoke -= dt; F.st = (F.st || 0) - dt; if (F.st <= 0) { F.st = 0.35; const R = Math.random; this.app.particles.spawn(PART.DUST, F.hx + (R() - 0.5) * F.X * 1.6, 1 + F.peak * 0.4, F.hz + (R() - 0.5) * F.Z * 1.6, { vx: (R() - 0.5) * 2, vy: 0.7, vz: (R() - 0.5) * 2, size: 4 + R() * 4, grow: 1.1, life: 9 + R() * 6, color: [0.6, 0.57, 0.52], alpha: 0.3 * Math.min(1, F.smoke / 15), drag: 0.3, gravity: -0.03 }); } } }
  }
  frame() { this._work(); if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; } const c = this.app.gfx.camera.position; for (const F of this.falls) if (F.still) this._lod(F, c); }
  /* A ruin at rest costs what can be seen of it. Chunks are sorted by size: the further away, the fewer of the small ones are drawn (about three
     dots on the screen is the limit), and only a ruin close by throws the shadows of its chunks and slabs. */
  _lod(F, c) {
    const G = F.group; if (!G) return; const d = Math.hypot(c.x - F.hx, c.y - F.peak * 0.5, c.z - F.hz) - Math.max(F.X, F.Z), ch = G.children[1];
    const full = this.full, k = full || d < 70 ? 1 : d < 200 ? 1 - (d - 70) / 130 * 0.62 : d < 500 ? 0.38 - (d - 200) / 300 * 0.26 : d < 1000 ? 0.12 - (d - 500) / 500 * 0.08 : 0.04;
    ch.count = Math.max(Math.min(F.chN, 40), Math.round(F.chN * k)); ch.castShadow = full || d < 110; for (const m of F.meshes) { m.castShadow = full || d < 260; m.visible = full || d < 1500; }          /* this.full: everything always, for comparing pictures */
  }
}
const B4 = new THREE.Quaternion(), gyOf = p => Math.max(0, Math.min(3, p.y));
