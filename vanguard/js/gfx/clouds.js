// Clouds with a body. A layer of air between two heights is looked through in steps on a small picture (a quarter as wide and as
// tall as the screen), smoothed over several frames, and laid over the finished picture by distance. What is kept per point is
// not a colour but four numbers: sunlight, skylight, how much is covered, how far away. So the hour can change without a trace.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, Break, uniform, uniformArray, texture, texture3D, vec2, vec3, vec4, float, int, mix, smoothstep, clamp, dot, exp, pow, max, min, abs, normalize, length, select, step, uv, screenUV, screenCoordinate, interleavedGradientNoise } from 'three/tsl';

export const LOW = 540, TOP = 840;                       // the layer, in metres: under the fortress in the sky, over every roof
const N = 64, SPAN = 2300, FINE = 236, HOLES = 8, FAR = 15000;
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---- the noise: round lumps for the shape, smaller lumps for the edges; it repeats without a seam
function noise3() {
  const data = new Uint8Array(N * N * N * 4); let s = 9137; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  const lumps = c => { const P = new Float32Array(c * c * c * 3); for (let i = 0; i < P.length; i++) P[i] = rnd(); const out = new Float32Array(N * N * N), k = c / N;
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const fx = x * k, fy = y * k, fz = z * k, ix = fx | 0, iy = fy | 0, iz = fz | 0; let m = 9;
      for (let c2 = -1; c2 < 2; c2++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = (((iz + c2 + c) % c) * c + (iy + b + c) % c) * c + (ix + a + c) % c, dx = ix + a + P[q * 3] - fx, dy = iy + b + P[q * 3 + 1] - fy, dz = iz + c2 + P[q * 3 + 2] - fz, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } out[o] = Math.max(0, 1 - Math.sqrt(m)); } return out; };
  const waves = c => { const P = new Float32Array(c * c * c); for (let i = 0; i < P.length; i++) P[i] = rnd(); const out = new Float32Array(N * N * N), k = c / N, f = t => t * t * (3 - 2 * t), at = (x, y, z) => P[((z % c) * c + y % c) * c + x % c];
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) { const X = x * k, Y = y * k, Z = z * k, i = X | 0, j = Y | 0, l = Z | 0, u = f(X - i), v = f(Y - j), w = f(Z - l), m = (a, b, t) => a + (b - a) * t; out[o] = m(m(m(at(i, j, l), at(i + 1, j, l), u), m(at(i, j + 1, l), at(i + 1, j + 1, l), u), v), m(m(at(i, j, l + 1), at(i + 1, j, l + 1), u), m(at(i, j + 1, l + 1), at(i + 1, j + 1, l + 1), u), v), w); } return out; };
  const a = waves(4), b = waves(9), c = lumps(5), d = lumps(10), e = lumps(19), g = waves(3);
  for (let i = 0; i < N * N * N; i++) { const w = a[i] * 0.62 + b[i] * 0.38, l = c[i] * 0.62 + d[i] * 0.38; data[i * 4] = Math.min(255, Math.max(0, (w * 0.5 + l * 0.62 - 0.12) * 255)); data[i * 4 + 1] = Math.min(255, (c[i] * 0.3 + d[i] * 0.4 + e[i] * 0.3) * 255); data[i * 4 + 2] = g[i] * 255; data[i * 4 + 3] = 255; }
  return data;
}

export class Clouds {
  constructor(gfx) {
    this.gfx = gfx; this.on = true; this.steps = { medium: 30, high: 46, ultra: 64 }[gfx.presetName] || 0; if (!this.steps || !gfx.isWebGPU) { this.on = false; return; }
    this.data = Clouds.data || (Clouds.data = noise3()); const T = this.tex3 = new THREE.Data3DTexture(this.data, N, N, N); T.format = THREE.RGBAFormat; T.type = THREE.UnsignedByteType; T.minFilter = T.magFilter = THREE.LinearFilter; T.wrapS = T.wrapT = T.wrapR = THREE.RepeatWrapping; T.unpackAlignment = 1; T.needsUpdate = true;
    const make = () => { const t = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter; t.texture.generateMipmaps = false; return t; }; this.rt = [make(), make()]; this.i = 0;
    const c3 = (...v) => uniform(new THREE.Color(...v)), v3 = () => uniform(new THREE.Vector3());
    this.U = { cam: v3(), old: v3(), inv: uniform(new THREE.Matrix4()), prev: uniform(new THREE.Matrix4()), sunDir: v3(), sunE: c3(1, 1, 1), amb: c3(1, 1, 1), hazeA: c3(1, 1, 1), hazeS: c3(1, 1, 1), glow: c3(0, 0, 0), cover: uniform(0.4), dark: uniform(0), frame: uniform(0), keep: uniform(0.9), move: v3(), haze: uniform(0.00009), shade: uniform(0), fwd: v3(), flash: uniform(0), thin: uniform(0), lens: uniform(new THREE.Vector2(0.1, 12000)), px: uniform(new THREE.Vector2(0.001, 0.003)), skip: uniform(0) };          /* lens: the near and far end of the camera (the last step is drawn with another one) */
    this.H = Array.from({ length: HOLES }, () => new THREE.Vector4(0, -9999, 0, 1)); this.holesU = uniformArray(this.H, 'vec4'); this.holeN = uniform(0); this.hist = texture(this.rt[1].texture); this.now = texture(this.rt[0].texture); this.wind = new THREE.Vector3(); this.inside = 0; this.VP = new THREE.Matrix4(); this.hole = 0; this.holeT = new Float32Array(HOLES);
    const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; m.fragmentNode = this._march(); m.name = 'clouds'; this.quad = new THREE.QuadMesh(m);
  }

  // how thick the air is here; rough leaves the small edges out (for the light, and far away)
  density(p, rough = false) {
    const U = this.U, q = p.add(U.move), h = p.y.sub(LOW).div(TOP - LOW), t = texture3D(this.tex3, q.div(SPAN).mul(vec3(1, 1.5, 1)), 0), big = texture3D(this.tex3, q.mul(vec3(1, 0, 1)).div(SPAN * 4.3).add(0.37), 0).b;
    const cover = U.cover.add(big.sub(0.5).mul(0.42)).clamp(0, 1), tall = mix(float(0.45), float(1), smoothstep(0.35, 0.7, big)), foot = smoothstep(0, 0.09, h), roof = smoothstep(tall, tall.mul(0.35), h);
    let d = t.r.sub(float(1).sub(cover)).mul(4.2).mul(foot).mul(roof).toVar();
    if (!rough) { const e = texture3D(this.tex3, q.add(U.move.mul(0.35)).div(FINE), 0).g; d.assign(d.sub(e.oneMinus().mul(mix(float(0.95), float(0.7), h)).mul(smoothstep(1.3, 0.1, d)))); }
    return d.clamp(0, 1);
  }
  crease(p) { const q = p.add(this.U.move); return smoothstep(0.25, 0.78, texture3D(this.tex3, q.div(SPAN * 0.42), 0).g.mul(0.62).add(texture3D(this.tex3, q.div(SPAN * 0.13), 0).g.mul(0.38))); }
  _march() {
    const U = this.U, STEPS = this.steps, H = this.holesU, holeN = this.holeN;
    return Fn(() => {
      const ndc = vec4(uv().x.mul(2).sub(1), float(1).sub(uv().y.mul(2)), 1, 1), w = U.inv.mul(ndc), dir = normalize(w.xyz.div(w.w)).toVar(), out = vec4(0, 0, 0, FAR).toVar();
      const iy = float(1).div(select(abs(dir.y).lessThan(0.0004), float(0.0004), dir.y)), a = float(LOW).sub(U.cam.y).mul(iy), b = float(TOP).sub(U.cam.y).mul(iy), t0 = max(min(a, b), 0).toVar(), t1 = min(max(a, b), FAR).toVar();
      /* A building stood here in the last picture, all around this point and nearer than the clouds: nothing to work out. (Marked by a distance no cloud has, so that nothing is taken over from it later.) */
      const hid = float(0).toVar(); if (this.gfx.prePassDepth?.value?.isDepthTexture) { const Z = texture(this.gfx.prePassDepth.value) /* the depth picture itself, as it was left: asked for through its pass, that pass would be drawn once more here */, q0 = U.prev.mul(vec4(U.cam.add(dir.mul(8000)), 1)), c0 = vec2(q0.x.div(q0.w).mul(0.5).add(0.5), float(0.5).sub(q0.y.div(q0.w).mul(0.5))), zm = float(0).toVar();
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) zm.assign(max(zm, Z.sample(c0.add(U.px.mul(vec2(i, j)))).r));
        const lin = U.lens.x.mul(U.lens.y).div(U.lens.y.sub(U.lens.y.sub(U.lens.x).mul(zm))).div(dot(dir, U.fwd).max(0.05)), inside = step(U.px.x, c0.x).mul(step(c0.x, U.px.x.oneMinus())).mul(step(U.px.y, c0.y)).mul(step(c0.y, U.px.y.oneMinus())).mul(step(0, q0.w));
        hid.assign(inside.mul(step(zm, 0.9999)).mul(step(lin.mul(1.2).add(25), t0)).mul(step(U.skip, 0.5))); }
      If(hid.greaterThan(0.5), () => { out.assign(vec4(0, 0, 0, 60000)); }).ElseIf(t1.greaterThan(t0), () => {
        const g = interleavedGradientNoise(screenCoordinate.xy.add(U.frame.mul(5.588238))), t = t0.toVar(), T = float(1).toVar(), sun = float(0).toVar(), sky = float(0).toVar(), dist = float(0).toVar(), wsum = float(0).toVar(), c = dot(dir, U.sunDir);
        /* light goes mostly straight on (the shining rim), a little comes back */
        const hg = (k, x) => float((1 - k * k) * 0.0796).div(pow(float(1 + k * k).sub(x.mul(2 * k)), 1.5)), phase = hg(0.72, c).mul(0.42).add(hg(-0.12, c).mul(0.72)).add(0.018);
        const ds = max(t1.sub(t0).div(STEPS), float(9)).min(t0.mul(0.02).add(20)).toVar(); ds.assign(max(ds, t0.mul(0.026)));          /* the stride it would have after the first step anyway: the start is spread over all of it */ t.addAssign(ds.mul(g).mul(mix(float(1.7), float(1), smoothstep(2500, 5000, t0))));          /* in empty air a stride is 1.7 steps long: the start is spread over as much, or whole bands of distance are never looked at (far clouds in stripes) */
        Loop(STEPS, () => {
          If(t.greaterThan(t1), () => { Break(); });
          const p = U.cam.add(dir.mul(t)).toVar(), d = this.density(p).toVar();
          If(holeN.greaterThan(0).and(t.lessThan(1500)), () => { Loop(int(HOLES), ({ i }) => { const h = H.element(i), r = length(p.sub(h.xyz)); d.mulAssign(smoothstep(h.w.mul(0.55), h.w, r)); }); });
          If(d.greaterThan(0.012), () => {
            const near = smoothstep(9, 60, t), s = d.mul(0.05).mul(mix(float(0.5), float(1), near)), L = U.sunDir, o1 = this.density(p.add(L.mul(26)), true), o2 = this.density(p.add(L.mul(80)), true), o3 = this.density(p.add(L.mul(190)), true), tau = o1.mul(30).add(o2.mul(60)).add(o3.mul(110)).mul(0.03);
            const h = p.y.sub(LOW).div(TOP - LOW).clamp(0, 1), lit = exp(tau.negate()).add(exp(tau.mul(-0.22)).mul(0.32)).mul(mix(float(1), exp(d.mul(-6)).oneMinus().mul(1.5), float(0.45).mul(c.mul(-0.5).add(0.5)))), step1 = exp(s.mul(ds).negate()), part = T.mul(step1.oneMinus());
            const dent = this.crease(p);          /* dark in the folds, bright on the lumps */ sun.addAssign(part.mul(lit).mul(phase).mul(dent.mul(0.75).add(0.5)).mul(1.5)); sky.addAssign(part.mul(mix(float(0.22), float(0.8), h)).mul(dent.mul(0.9).add(0.3)).mul(exp(tau.mul(-0.35)).mul(0.6).add(0.4))); dist.addAssign(part.mul(t)); wsum.addAssign(part); T.mulAssign(step1);
          });
          If(T.lessThan(0.015), () => { T.assign(0); Break(); });
          ds.assign(max(ds, t.mul(0.026))); t.addAssign(select(d.greaterThan(0.004), ds, ds.mul(mix(float(1.7), float(1), smoothstep(2500, 5000, t)))));          /* far off a stride is long as it is: no longer ones there, they step over whole clouds */
        });
        out.assign(vec4(sun, sky, T.oneMinus(), select(wsum.greaterThan(0.002), dist.div(max(wsum, 0.002)), min(t0.add(400), FAR))));
      });
      /* where this puff stood in the last picture */
      const P = U.cam.add(dir.mul(out.w)), q = U.prev.mul(vec4(P, 1)), at = vec2(q.x.div(q.w).mul(0.5).add(0.5), float(0.5).sub(q.y.div(q.w).mul(0.5))), ok = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1)).mul(step(0, q.w));
      const h = this.hist.sample(at).toVar(), k = U.keep.mul(ok).mul(mix(float(1), float(0.95), smoothstep(0.3, 0.9, abs(h.z.sub(out.z))))).mul(step(h.w, FAR + 500));
      return select(hid.greaterThan(0.5), out, mix(out, h, k));
    })();
  }

  // laid over the picture: only as far as nothing stands before it; and their shadows on the ground
  compose(scene, depth) {
    if (!this.on) return scene; const U = this.U;
    return Fn(() => {
      const c = scene.toVar(), z = depth.sample(screenUV).r, open = z.greaterThan(0.9999998), w = U.inv.mul(vec4(screenUV.x.mul(2).sub(1), float(1).sub(screenUV.y.mul(2)), 1, 1)), dir = normalize(w.xyz.div(w.w)), D = select(open, float(1e5), U.lens.x.mul(U.lens.y).div(U.lens.y.sub(U.lens.y.sub(U.lens.x).mul(z))).div(dot(dir, U.fwd).max(0.05))).toVar();
      If(U.shade.greaterThan(0.01).and(D.lessThan(9000)), () => { const p = U.cam.add(dir.mul(D)), up = float(LOW + 90).sub(p.y).div(U.sunDir.y.max(0.12)), q = p.add(U.sunDir.mul(up)).add(U.move), t = texture3D(this.tex3, q.div(SPAN).mul(vec3(1, 1.5, 1)), 0).r, big = texture3D(this.tex3, q.mul(vec3(1, 0, 1)).div(SPAN * 4.3).add(0.37), 0).b, s = t.sub(float(1).sub(U.cover.add(big.sub(0.5).mul(0.42)).clamp(0, 1))).mul(3.2).clamp(0, 1); c.rgb.mulAssign(float(1).sub(s.mul(U.shade).mul(step(p.y, LOW)))); });
      const n = this.now.sample(screenUV).toVar(); n.xyz.mulAssign(smoothstep(FAR * 0.95, FAR * 0.5, n.w)); If(n.z.greaterThan(0.003), () => {
        const vis = smoothstep(n.w.mul(0.72), n.w.mul(1.12).add(6), D), side = dot(normalize(vec3(dir.x, 0, dir.z)), normalize(vec3(U.sunDir.x, 0, U.sunDir.z))).mul(0.5).add(0.5), haze = mix(U.hazeA, U.hazeS.mul(0.6), pow(side.max(0), 4)), f = exp(n.w.mul(U.haze).negate()).oneMinus();
        const col = U.sunE.mul(n.x).add(U.amb.add(vec3(1.1, 1.3, 1.8).mul(U.flash)).mul(n.y)).add(U.glow.mul(n.z)); c.assign(vec4(c.rgb.mul(n.z.mul(vis).oneMinus()).add(mix(col, haze.mul(n.z), f).mul(vis)), c.a));
      });
      return c;
    })();
  }

  // the same air as above, worked out here: is he in a cloud
  at(x, y, z) {
    if (!this.on || y < LOW || y > TOP) return 0; const D = this.data, m = this.U.move.value, S = (u, v, w, k) => { const f = q => { q = (q - Math.floor(q)) * N - 0.5; const i = Math.floor(q); return [(i + N) % N, (i + 1 + N) % N, q - i]; }, [a, b, s] = f(u), [c, d, t] = f(v), [e, g, r] = f(w), g1 = (i, j, l) => D[((l * N + j) * N + i) * 4 + k] / 255, L = (p, q, o) => p + (q - p) * o; return L(L(L(g1(a, c, e), g1(b, c, e), s), L(g1(a, d, e), g1(b, d, e), s), t), L(L(g1(a, c, g), g1(b, c, g), s), L(g1(a, d, g), g1(b, d, g), s), t), r); };
    const X = x + m.x, Y = y + m.y, Z = z + m.z, h = (y - LOW) / (TOP - LOW), t = S(X / SPAN, Y / SPAN * 1.5, Z / SPAN, 0), big = S(X / SPAN / 4.3 + 0.37, 0.37, Z / SPAN / 4.3 + 0.37, 2), cover = Math.max(0, Math.min(1, this.U.cover.value + (big - 0.5) * 0.42)), tall = 0.45 + 0.55 * ss(0.35, 0.7, big);
    let d = (t - 1 + cover) * 4.2 * ss(0, 0.09, h) * (1 - ss(tall * 0.35, tall, h)); for (const o of this.H) if (o.y > 0) d *= ss(o.w * 0.55, o.w, Math.hypot(x - o.x, y - o.y, z - o.z)); return Math.max(0, Math.min(1, d));
  }
  // he goes through it: the air behind him stays open for a while. big: the bang
  punch(x, y, z, r) { if (!this.on || y < LOW - r || y > TOP + r) return; const i = this.hole = (this.hole + 1) % HOLES; this.H[i].set(x, y, z, r); this.holeT[i] = 0; this.holeN.value = 1; }

  // before every picture. env: the hour; o: rain 0..1, flash 0..1, him
  frame(renderer, env, dt, o) {
    if (!this.on || !env?.sky) return; const { gfx, U } = this, cam = gfx.camera, sky = env.sky, w = Math.max(8, Math.round(gfx.renderer.domElement.width / 4)), h = Math.max(8, Math.round(gfx.renderer.domElement.height / 4)); let fresh = false; if (this.rt[0].width !== w || this.rt[0].height !== h) { for (const t of this.rt) t.setSize(w, h); fresh = true; }
    dt = Math.min(dt, 0.1); const rain = o.rain || 0; this.wind.set(5.5 + rain * 7, 0, 2.4 + rain * 3).multiplyScalar(dt); U.move.value.sub(this.wind); U.move.value.y -= dt * 1.1; if (!o.keep) U.cover.value += ((o.cover ?? 0.43 + rain * 0.34) - U.cover.value) * (fresh ? 1 : Math.min(1, dt * 0.25));
    cam.updateMatrixWorld(); const V = this._v || (this._v = new THREE.Matrix4()), R = this._r || (this._r = new THREE.Matrix4()); R.extractRotation(cam.matrixWorld); V.copy(R).multiply(cam.projectionMatrixInverse); U.inv.value.copy(V); U.prev.value.copy(this.VP); this.VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.old.value.copy(U.cam.value); U.cam.value.setFromMatrixPosition(cam.matrixWorld); cam.getWorldDirection(U.fwd.value); U.lens.value.set(cam.near, cam.far); U.px.value.set(1.3 / w, 1.3 / h); U.skip.value = fresh || this.noHide ? 1 : 0;
    U.keep.value = fresh || U.old.value.distanceTo(U.cam.value) > 120 ? 0 : 0.93; U.frame.value = (U.frame.value + 1) % 32; U.sunDir.value.copy(gfx.sunDir); U.sunE.value.copy(env.sunIrradiance.value).multiplyScalar(1 - rain * 0.82); U.amb.value.copy(env.skyAmbient.value).multiplyScalar(1.75 - rain * 0.35); const B = sky.brightness.value; U.hazeA.value.copy(sky.hazeAway.value).multiplyScalar(B); U.hazeS.value.copy(sky.hazeSun.value).multiplyScalar(B);
    const day = Math.min(1, env.sunIrradiance.value.g / 6); U.shade.value = 0.42 * day * (1 - rain); const nk = env.nightU?.value || 0; U.glow.value.setRGB(0.020 * nk, 0.0135 * nk, 0.0085 * nk); U.flash.value = o.flash || 0; U.haze.value = 0.00015 + rain * 0.0001;
    if (this.holeN.value) { let n = 0; for (let i = 0; i < HOLES; i++) { const q = this.H[i]; if (q.y < 0) continue; this.holeT[i] += dt; if (this.holeT[i] > 5) q.w *= Math.exp(-dt * 0.35); if (q.w < 7 || this.holeT[i] > 24) q.set(0, -9999, 0, 1); else n++; } this.holeN.value = n ? 1 : 0; }
    this.i ^= 1; this.hist.value = this.rt[this.i ^ 1].texture; const was = renderer.getRenderTarget(), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(this.rt[this.i]); this.quad.render(renderer); renderer.setRenderTarget(was); renderer.toneMapping = tm; this.now.value = this.rt[this.i].texture;
  }
  dispose() { this.on = false; for (const t of this.rt || []) t.dispose(); this.tex3?.dispose(); this.quad?.material.dispose(); }
}
