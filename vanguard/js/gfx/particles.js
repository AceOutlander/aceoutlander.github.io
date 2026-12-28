// Particles: dust, smoke, fire, sparks, glass and the small blood puff. Simulated on the CPU (a couple of
// thousand at most), drawn as camera-facing sprites in two draw calls: one alpha-blended and sorted (dust, smoke,
// glass, blood), one additive (fire, sparks). Dust and smoke are lit: warm on the sun side, dark on the other,
// and dimmer when they sit in a building's shadow.
import * as THREE from 'three/webgpu';
import {
  instancedBufferAttribute, time, texture, uv, vec2, vec3, vec4, float, length, smoothstep, mix, clamp, sqrt, max, dot, sin, cos, abs, fract,
  cameraViewMatrix, positionView, screenUV, perspectiveDepthToViewZ, cameraNear, cameraFar, saturate, pow, step,
} from 'three/tsl';

export const P = { DUST: 0, SMOKE: 1, GLASS: 2, BLOOD: 3, FLAKE: 3.25, WATER: 3.625, FIRE: 4, FLAME: 4.25, SPARK: 5 };                     // FLAKE: leaves and paper

class Layer {
  constructor(env, cap, additive) {
    this.max = cap; this.additive = additive; this.count = 0;
    this.a = new Float32Array(cap * 4);     // x, y, z, size
    this.b = new Float32Array(cap * 4);     // rotation, alpha, seed, heat (fire) or sun visibility (dust)
    this.c = new Float32Array(cap * 4);     // r, g, b, kind
    const mk = arr => { const at = new THREE.InstancedBufferAttribute(arr, 4); return at; };
    this.aAttr = mk(this.a); this.bAttr = mk(this.b); this.cAttr = mk(this.c);
    const A = instancedBufferAttribute(this.aAttr, 'vec4'), B = instancedBufferAttribute(this.bAttr, 'vec4'), C = instancedBufferAttribute(this.cAttr, 'vec4');
    const mat = new THREE.SpriteNodeMaterial();
    mat.positionNode = A.xyz;
    const wet = additive ? float(0) : step(3.45, C.w); const tall = additive ? step(4.1, C.w).mul(step(C.w, 4.4)) : float(0); mat.scaleNode = additive ? mix(vec2(A.w), vec2(A.w.mul(0.95), A.w.mul(1.75)), tall) : mix(vec2(A.w), vec2(A.w.mul(0.34), A.w.mul(2.1)), wet);      // water: long thin streaks
    mat.rotationNode = B.x;
    mat.transparent = true; mat.depthWrite = false;
    const p = uv().mul(2).sub(1);
    const r = length(p);
    const n = texture(env.tex.noise, uv().mul(0.42).add(vec2(B.z, B.z.mul(1.7)))).r;
    const n2 = texture(env.tex.noise, uv().mul(1.3).add(vec2(B.z.mul(2.3), B.z))).g;
    // soft fade where a sprite meets solid things
    let soft = float(1);
    if (env.gfx.prePassDepth) {
      const sceneZ = perspectiveDepthToViewZ(env.gfx.prePassDepth.sample(screenUV).r, cameraNear, cameraFar);
      soft = saturate(positionView.z.sub(sceneZ).div(A.w.mul(0.35).add(0.05)));
    }
    if (!additive) {
      const kind = C.w;
      const isCloud = step(kind, 1.5);                       // dust or smoke
      const cloudA = smoothstep(1.0, 0.2, r.add(n.sub(0.5).mul(0.95)).add(n2.sub(0.5).mul(0.3)));
      // splinters of glass: triangles of all proportions that turn edge-on as they tumble
      const shard = B.z.mul(6.28318), sq = vec2(p.x.div(mix(0.3, 0.75, fract(B.z.mul(7.3)))), p.y.div(max(abs(sin(B.x.mul(2.3).add(shard))), 0.12)));
      const tri = max(max(sq.y.negate(), sq.x.mul(0.87).add(sq.y.mul(0.5))), sq.x.mul(-0.87).add(sq.y.mul(mix(0.2, 0.8, fract(B.z.mul(13.7))))));
      const glassA = smoothstep(0.5, 0.42, tri);
      const hardA = mix(smoothstep(1.0, 0.75, r), glassA, step(1.5, kind).mul(step(kind, 2.5)));
      // lighting from a rounded normal
      const N = vec3(p.x, p.y, sqrt(max(float(1).sub(r.mul(r)), 0.0)).mul(0.9).add(0.1)).normalize();
      const L = cameraViewMatrix.transformDirection(env.sky.sunDirU);
      const wrap = saturate(dot(N, L).mul(0.62).add(0.38));
      const sun = env.sunIrradiance.mul(wrap.mul(wrap)).mul(B.w).mul(0.3);
      const amb = env.skyAmbient.mul(mix(0.55, 1.0, N.y.mul(0.5).add(0.5)));
      const cloudCol = C.rgb.mul(sun.add(amb)).mul(mix(0.82, 1.08, n2));
      // glass: a hard glint that flashes as it tumbles
      const glint = pow(saturate(sin(B.x.mul(6.0)).mul(0.5).add(0.5)), 8.0);
      const glassCol = mix(vec3(0.25, 0.3, 0.32).mul(env.skyAmbient), env.sunIrradiance.mul(0.5).mul(B.w).add(env.skyAmbient.mul(2)), glint);
      const isGlass = step(1.5, kind).mul(step(kind, 2.5));
      const isFlake = step(3.15, kind).mul(step(kind, 3.45)), isWater = step(3.45, kind);
      const flakeA = smoothstep(1.0, 0.86, length(vec2(p.x.div(0.62), p.y.div(max(abs(sin(B.x.mul(2.3).add(shard))), 0.14)))));
      const waterA = smoothstep(1.0, 0.1, r.add(n2.sub(0.5).mul(1.1)));
      const bloodCol = C.rgb.mul(amb.add(sun.mul(0.5)));
      const flakeCol = C.rgb.mul(env.skyAmbient.add(env.sunIrradiance.mul(B.w).mul(abs(sin(B.x.mul(2.3).add(shard))).mul(0.25).add(0.08)))), waterCol = C.rgb.mul(env.skyAmbient.mul(1.5).add(env.sunIrradiance.mul(B.w).mul(0.3)));
      const col = mix(mix(mix(mix(bloodCol, flakeCol, isFlake), waterCol, isWater), glassCol, isGlass), cloudCol, isCloud);
      mat.colorNode = vec4(col, 1);
      // a cloud right in front of the lens thins out instead of blinding him
      mat.opacityNode = mix(mix(mix(hardA, flakeA, isFlake), waterA, isWater), cloudA.mul(smoothstep(0.6, 6.5, positionView.z.negate())), isCloud).mul(B.y).mul(mix(1, soft, max(isCloud, isWater)));
      mat.blending = THREE.NormalBlending;
    } else {
      const isSpark = step(4.5, C.w);
      const flameA = smoothstep(1.0, 0.1, r.add(n.sub(0.5).mul(1.1)).add(p.y.mul(-0.25)));
      // hot core white-yellow, cooling to orange and deep red at the edge and with age (heat falls from 1 to 0)
      const heat = clamp(B.w.mul(flameA.add(0.25)), 0, 1.3);
      const ramp = mix(vec3(0.9, 0.08, 0.0), mix(vec3(1.0, 0.42, 0.04), vec3(1.0, 0.86, 0.5), smoothstep(0.55, 1.1, heat)), smoothstep(0.1, 0.6, heat));
      const puff = ramp.mul(heat.mul(heat)).mul(4.2).mul(flameA);
      // a standing flame: noise streams up through it, tears its edges into tongues and thins it towards the top
      const v = uv().y, tm = time.mul(mix(0.85, 1.25, fract(B.z.mul(9.1)))), big = texture(env.tex.noise, vec2(uv().x.mul(0.22).add(B.z), v.mul(0.2).sub(tm.mul(0.42)).add(B.z.mul(3.1)))).r, fine = texture(env.tex.noise, vec2(uv().x.mul(0.62).add(B.z.mul(1.9)), v.mul(0.34).sub(tm.mul(0.8)).add(B.z.mul(5.3)))).g;
      const bend = p.x.add(big.sub(0.5).mul(v).mul(2.4)), wide = mix(0.62, 0.16, v.mul(v)), body = float(1).sub(abs(bend).div(wide)).add(fine.sub(0.5).mul(mix(0.7, 2.6, v))).sub(v.mul(v).mul(0.75));
      const fa = smoothstep(0.0, 0.42, body).mul(smoothstep(0.0, 0.16, v)).mul(smoothstep(1.0, 0.8, v)).mul(smoothstep(1.0, 0.82, abs(p.x))), hot = saturate(body.mul(0.75).add(0.25).sub(v.mul(0.55))).mul(clamp(B.w, 0, 1));
      const tongue = mix(vec3(0.95, 0.09, 0.008), mix(vec3(1.0, 0.27, 0.03), vec3(1.0, 0.62, 0.2), smoothstep(0.45, 0.95, hot)), smoothstep(0.05, 0.5, hot)).mul(fa).mul(mix(0.8, 3.0, hot));
      const flame = mix(puff, tongue, tall);
      const spark = C.rgb.mul(smoothstep(1.0, 0.3, r)).mul(14.0);
      mat.colorNode = vec4(mix(flame, spark, isSpark).mul(B.y).mul(mix(soft, 1, isSpark)), 1);
      mat.blending = THREE.AdditiveBlending;
    }
    const sprite = new THREE.Sprite(mat);
    sprite.count = 0;
    sprite.frustumCulled = false;
    sprite.renderOrder = additive ? 11 : 10;
    sprite.castShadow = false;
    this.sprite = sprite;
    env.gfx.scene.add(sprite);
  }
}

export class Particles {
  constructor(env, scale = 1) {
    this.env = env;
    const max = this.max = Math.round(2200 * scale);
    this.blend = new Layer(env, max, false);
    this.add = new Layer(env, Math.round(900 * scale), true);
    // state, one slot per live particle (swap-remove)
    const n = max + this.add.max;
    this.n = 0; this.cap = n;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n); this.vz = new Float32Array(n);
    this.size = new Float32Array(n); this.grow = new Float32Array(n);
    this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.rot = new Float32Array(n); this.spin = new Float32Array(n);
    this.kind = new Float32Array(n); this.seed = new Float32Array(n);
    this.r = new Float32Array(n); this.g = new Float32Array(n); this.b = new Float32Array(n);
    this.alpha = new Float32Array(n); this.drag = new Float32Array(n); this.grav = new Float32Array(n);
    this.lit = new Float32Array(n);
    this._order = new Uint32Array(n); this._depth = new Float32Array(n);
    this._ray = {};
    this.scale = scale;
  }

  // o: { vx, vy, vz, size, grow, life, color: [r,g,b], alpha, drag, gravity, spin }
  spawn(kind, x, y, z, o = {}) {
    let i = this.n;
    if (i >= this.cap) {
      // full: replace the particle nearest the end of its life
      let best = 0, bestT = -1;
      for (let k = 0; k < this.n; k += 7) { const t = this.age[k] / this.life[k]; if (t > bestT) { bestT = t; best = k; } }
      i = best;
    } else this.n++;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z;
    this.vx[i] = o.vx || 0; this.vy[i] = o.vy || 0; this.vz[i] = o.vz || 0;
    this.size[i] = o.size || 1; this.grow[i] = o.grow || 0;
    this.age[i] = 0; this.life[i] = o.life || 2;
    this.rot[i] = kind === P.WATER || kind === P.FLAME ? 0 : Math.random() * 6.283; this.spin[i] = o.spin !== undefined ? o.spin : (Math.random() - 0.5) * 0.8;
    this.kind[i] = kind; this.seed[i] = Math.random();
    const c = o.color || [0.6, 0.57, 0.52];
    this.r[i] = c[0]; this.g[i] = c[1]; this.b[i] = c[2];
    this.alpha[i] = o.alpha !== undefined ? o.alpha : 0.85;
    this.drag[i] = o.drag !== undefined ? o.drag : 1.5;
    this.grav[i] = o.gravity !== undefined ? o.gravity : 0;
    // is this spot in the sun? (dust in a building's shadow must not glow)
    const solids = this.env.solids, s = this.env.sky.sunDirU.value;
    this.lit[i] = solids && kind < P.FIRE ? (solids.raycast(x, y, z, s.x, s.y, s.z, 400, this._ray) ? 0.12 : 1) : 1;
    return i;
  }

  update(dt, camera) {
    const solids = this.env.solids;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        const l = --this.n;
        if (i !== l) {
          for (const k of ['px', 'py', 'pz', 'vx', 'vy', 'vz', 'size', 'grow', 'age', 'life', 'rot', 'spin', 'kind', 'seed', 'r', 'g', 'b', 'alpha', 'drag', 'grav', 'lit']) this[k][i] = this[k][l];
          i--;
        }
        continue;
      }
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d; this.vz[i] *= d; this.vy[i] = this.vy[i] * d - this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      this.size[i] += this.grow[i] * dt;
      this.rot[i] += this.spin[i] * dt;
      const k = this.kind[i];
      if (k === P.GLASS || k === P.SPARK) {
        const gy = solids ? solids.groundAt(this.px[i], this.pz[i]) : 0;
        if (this.py[i] < gy + 0.03) {
          this.py[i] = gy + 0.03;
          if (Math.abs(this.vy[i]) > 1.2) { this.vy[i] *= -0.32; this.vx[i] *= 0.6; this.vz[i] *= 0.6; }
          else { this.vy[i] = 0; this.vx[i] = 0; this.vz[i] = 0; this.spin[i] = 0; }
        }
      } else if (k === P.WATER) { if (this.vy[i] < 0 && this.py[i] < 0.2) { this.age[i] = Math.max(this.age[i], this.life[i] - 0.12); this.vy[i] = 0.8; } }
      else if (k === P.FLAKE) { const gy = solids ? solids.groundAt(this.px[i], this.pz[i]) : 0; if (this.py[i] < gy + 0.03) { this.py[i] = gy + 0.03; this.vx[i] = this.vy[i] = this.vz[i] = this.spin[i] = 0; } }
      else if (this.py[i] < this.size[i] * 0.15) { this.py[i] = this.size[i] * 0.15; if (this.vy[i] < 0) this.vy[i] = 0; }
    }
    // fill the two layers; the blended one back to front
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    let nb = 0, na = 0;
    const order = this._order, depth = this._depth;
    for (let i = 0; i < this.n; i++) {
      if (this.kind[i] >= P.FIRE) continue;
      const dx = this.px[i] - cx, dy = this.py[i] - cy, dz = this.pz[i] - cz;
      depth[i] = dx * dx + dy * dy + dz * dz;
      order[nb++] = i;
    }
    const sub = order.subarray(0, nb);
    sub.sort((p, q) => depth[q] - depth[p]);
    const B = this.blend, A = this.add;
    nb = Math.min(nb, B.max);
    for (let j = 0; j < nb; j++) this._write(B, j, sub[j]);
    for (let i = 0; i < this.n && na < A.max; i++) if (this.kind[i] >= P.FIRE) this._write(A, na++, i);
    for (const [L, cnt] of [[B, nb], [A, na]]) {
      L.sprite.count = cnt; L.sprite.visible = cnt > 0;
      if (cnt) { L.aAttr.needsUpdate = true; L.bAttr.needsUpdate = true; L.cAttr.needsUpdate = true; }
    }
  }

  _write(L, j, i) {
    const t = this.age[i] / this.life[i], k = this.kind[i], o = j * 4;
    L.a[o] = this.px[i]; L.a[o + 1] = this.py[i]; L.a[o + 2] = this.pz[i]; L.a[o + 3] = this.size[i];
    // fade in fast, fade out over the last part of the life
    let al = this.alpha[i];
    if (k === P.DUST || k === P.SMOKE) al *= Math.min(1, Math.max(t * 8, this.age[i] * 4)) * (1 - t) * (1 - t * 0.4);
    else if (k === P.FLAME) al *= Math.min(1, t * 4) * Math.min(1, (1 - t) * 2.2);
    else if (k === P.FIRE) al *= Math.min(1, t * 10) * Math.min(1, (1 - t) * 2.5);
    else if (k === P.GLASS) al *= Math.min(1, (1 - t) * 6);
    else al *= 1 - t * t;
    L.b[o] = this.rot[i]; L.b[o + 1] = al; L.b[o + 2] = this.seed[i]; L.b[o + 3] = k === P.FIRE || k === P.FLAME ? 1.15 - t * 0.7 : this.lit[i];
    L.c[o] = this.r[i]; L.c[o + 1] = this.g[i]; L.c[o + 2] = this.b[i]; L.c[o + 3] = k;
  }

  // ---- ready-made effects ----

  // A wall or the ground is hit: dust thrown out along the normal, lingering and drifting.
  dustBurst(x, y, z, nx, ny, nz, power = 1, color = [0.62, 0.58, 0.52], count = 0) {
    const n = count || Math.max(2, Math.round((4 + power * 9) * Math.min(1, this.scale)));
    for (let i = 0; i < n; i++) {
      const sp = (2 + Math.random() * 9) * Math.sqrt(power), j = () => (Math.random() - 0.5) * 2;
      this.spawn(P.DUST, x + j() * 0.6 * power, y + j() * 0.6 * power, z + j() * 0.6 * power, {
        vx: nx * sp + j() * 3.5 * power, vy: ny * sp + j() * 2.5 * power + 1.0, vz: nz * sp + j() * 3.5 * power,
        size: (1.0 + Math.random() * 1.6) * Math.sqrt(power), grow: 0.7 + Math.random() * 1.2, life: 2.5 + Math.random() * 4,
        color: [color[0] * (0.85 + Math.random() * 0.3), color[1] * (0.85 + Math.random() * 0.3), color[2] * (0.85 + Math.random() * 0.3)],
        alpha: 0.3 + Math.random() * 0.28, drag: 1.7, gravity: -0.12,
      });
    }
  }

  glassBurst(x, y, z, nx, ny, nz, power = 1, inherit = null) {
    const n = Math.round((26 + power * 30) * Math.min(1, this.scale));
    for (let i = 0; i < n; i++) {
      const sp = 2 + Math.random() * 10 * power, j = () => (Math.random() - 0.5) * 2;
      this.spawn(P.GLASS, x + j() * 1.6 * power, y + j() * 1.6 * power, z + j() * 1.6 * power, {
        vx: nx * sp + j() * 4 + (inherit ? inherit.x * 0.25 : 0), vy: ny * sp + j() * 4 + 2 + (inherit ? inherit.y * 0.25 : 0), vz: nz * sp + j() * 4 + (inherit ? inherit.z * 0.25 : 0),
        size: 0.05 + Math.random() * 0.13, life: 3 + Math.random() * 5, alpha: 0.95, drag: 0.15, gravity: 9.8, spin: (Math.random() - 0.5) * 30,
      });
    }
  }

  sparks(x, y, z, nx, ny, nz, n = 16, color = [1.0, 0.62, 0.25]) {
    for (let i = 0; i < n; i++) {
      const sp = 4 + Math.random() * 14, j = () => (Math.random() - 0.5) * 2;
      this.spawn(P.SPARK, x, y, z, { vx: nx * sp + j() * 6, vy: ny * sp + j() * 6 + 2, vz: nz * sp + j() * 6, size: 0.04 + Math.random() * 0.06,
        life: 0.4 + Math.random() * 0.9, color, alpha: 1, drag: 0.6, gravity: 9.8, spin: 0 });
    }
  }

  // One puff of a burning thing: flame with dark smoke rising off it. Call it every few frames while it burns.
  // A window with a room burning behind it: a sheet of flame across its width that leans out and licks up the wall.
  fireWindow(x, y, z, nx, nz, w, h, k = 1) {
    const j = () => (Math.random() - 0.5) * 2;
    if (Math.random() < 0.95) { const a = (Math.random() + Math.random() - 1) * w * 0.4, s = (1.0 + Math.random() * 0.9) * k * (1.15 - Math.abs(a) / w); this.spawn(P.FLAME, x + nz * a + nx * 0.12, y + s * 0.62, z - nx * a + nz * 0.12, { vx: nx * 0.25 + j() * 0.1, vy: 0.5 + Math.random() * 0.7, vz: nz * 0.25 + j() * 0.1, size: s, grow: s * 0.25, life: 0.8 + Math.random() * 0.7, alpha: 0.95, drag: 0.2, gravity: -0.5, spin: 0 }); }
    if (Math.random() < 0.3) this.spawn(P.SMOKE, x + nz * j() * w * 0.4 + nx * 0.5, y + h * 0.9, z - nx * j() * w * 0.4 + nz * 0.5, { vx: nx * 0.7 + j() * 0.3 + 0.35, vy: 3 + Math.random() * 1.8, vz: nz * 0.7 + j() * 0.3, size: 1.1 * k, grow: 1.05, life: 5 + Math.random() * 4, color: [0.055, 0.05, 0.047], alpha: 0.7, drag: 0.22, gravity: -0.5 });
    if (Math.random() < 0.06) this.spawn(P.SPARK, x + nz * j() * w * 0.4, y + h * 0.6, z - nx * j() * w * 0.4, { vx: nx * 1.5 + j(), vy: 3 + Math.random() * 3, vz: nz * 1.5 + j(), size: 0.05, life: 1.6 + Math.random(), drag: 0.4, gravity: -0.8 });
  }
  fire(x, y, z, size = 1) {
    const j = () => (Math.random() - 0.5) * 2;
    if (Math.random() < 0.5) { const s = (0.85 + Math.random() * 0.75) * size; this.spawn(P.FLAME, x + j() * 0.45 * size, y + s * 0.7, z + j() * 0.45 * size, { vx: j() * 0.15, vy: 0.4 + Math.random() * 0.5, vz: j() * 0.15, size: s, grow: s * 0.15, life: 0.7 + Math.random() * 0.7, alpha: 1, drag: 0.2, gravity: -0.4, spin: 0 }); }
    if (Math.random() < 0.05) this.spawn(P.SPARK, x + j() * 0.3 * size, y + size, z + j() * 0.3 * size, { vx: j() * 0.8, vy: 2 + Math.random() * 3, vz: j() * 0.8, size: 0.045, life: 1.2 + Math.random(), drag: 0.4, gravity: -0.6 });
    if (Math.random() < 0.45) {
      this.spawn(P.SMOKE, x + j() * 0.3 * size, y + 0.9 * size, z + j() * 0.3 * size,
        { vx: j() * 0.5 + 0.6, vy: 2.2 + Math.random() * 1.6, vz: j() * 0.5, size: 1.1 * size, grow: 1.1 * size, life: 5 + Math.random() * 5, color: [0.075, 0.07, 0.065], alpha: 0.75, drag: 0.25, gravity: -0.5 });
    }
  }

  // The small, restrained blood puff.
  blood(x, y, z) {
    for (let i = 0; i < 5; i++) {
      const j = () => (Math.random() - 0.5) * 2;
      this.spawn(P.BLOOD, x + j() * 0.12, y + j() * 0.12, z + j() * 0.12, { vx: j() * 1.6, vy: 0.6 + Math.random() * 1.2, vz: j() * 1.6, size: 0.22 + Math.random() * 0.2, grow: 0.5,
        life: 0.45 + Math.random() * 0.25, color: [0.28, 0.012, 0.012], alpha: 0.7, drag: 3, gravity: 2.5 });
    }
  }
}
