// Effects that belong to Vanguard himself: the glow in his eyes, the heat-vision beams and their impact, the
// pressure ring of a shockwave landing.
import * as THREE from 'three/webgpu';
import {
  uniform, positionGeometry, cameraPosition, mix, normalize, cross, vec3, vec4, float, abs, smoothstep, pow, sin, uv, length, time, texture, vec2,
} from 'three/tsl';

export class Fx {
  // o.cold: the rival's blue beams; no lamps and no rings of their own
  constructor(env, o = {}) {
    this.env = env; const cold = !!o.cold, OUT = cold ? vec3(0.05, 0.3, 1.0) : vec3(1.0, 0.13, 0.02), CORE = cold ? vec3(0.55, 0.85, 1.0) : vec3(1.0, 0.72, 0.42);
    const scene = env.gfx.scene;
    // ---- heat vision: one ribbon per eye, always turned to the camera ----
    this.beams = []; this.wide = uniform(1);
    const g = new THREE.BufferGeometry();
    // x: 0 at the eye, 1 at the hit; y: -1..1 across the beam
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < 2; i++) {
      const start = uniform(new THREE.Vector3()), end = uniform(new THREE.Vector3()), power = uniform(0);
      const mat = new THREE.MeshBasicNodeMaterial();
      const t = positionGeometry.x, side = positionGeometry.y;
      const p = mix(start, end, t);
      const dir = normalize(end.sub(start));
      const perp = normalize(cross(dir, normalize(cameraPosition.sub(p))));
      // wider with distance from the camera so a far beam stays a line, not a broken thread
      const width = float(0.085).add(length(cameraPosition.sub(p)).mul(0.0016)).mul(mix(float(1).min(this.wide), this.wide, t.mul(6).min(1)));
      mat.positionNode = p.add(perp.mul(side).mul(width));
      const s = abs(side);
      const core = smoothstep(0.26, 0.0, s);
      const glow = pow(float(1).sub(s), 2.6);
      const len = length(end.sub(start));
      const n = texture(env.tex.noise, vec2(t.mul(len).mul(0.21).sub(time.mul(9.0)), side.mul(0.12).add(time.mul(0.7)))).r;
      const flick = n.mul(0.5).add(0.75);
      const col = OUT.mul(glow).mul(cold ? 9 : 7).add(CORE.mul(core).mul(46));
      mat.colorNode = vec4(col.mul(flick).mul(power), 1);
      mat.blending = THREE.AdditiveBlending; mat.transparent = true; mat.depthWrite = false; mat.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.visible = false; mesh.castShadow = false;
      scene.add(mesh);
      this.beams.push({ mesh, start, end, power });
    }
    // ---- glow sprites ----
    const glowSprite = (size, depthTest) => {
      const m = new THREE.SpriteNodeMaterial();
      const strength = uniform(0), tint = uniform(cold ? new THREE.Color(0.08, 0.4, 1) : new THREE.Color(1, 0.2, 0.04));
      const r = length(uv().sub(0.5)).mul(2);
      const a = pow(smoothstep(1.0, 0.0, r), 2.4);
      m.colorNode = vec4(tint.mul(a).mul(strength).add((cold ? vec3(0.7, 0.9, 1) : vec3(1, 0.85, 0.6)).mul(pow(smoothstep(0.35, 0.0, r), 2.0)).mul(strength).mul(1.6)), 1);
      m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; m.depthTest = depthTest;
      const s = new THREE.Sprite(m);
      s.scale.setScalar(size); s.renderOrder = 21; s.visible = false; s.frustumCulled = false;
      scene.add(s);
      return { sprite: s, strength, tint, size };
    };
    this.eyes = [glowSprite(0.12, true), glowSprite(0.12, true)];
    this.halo = glowSprite(0.95, false);          // seen from behind too: a red rim round the head
    this.impact = glowSprite(1.6, true);
    this.pops = [glowSprite(1.5, true), glowSprite(1.5, true)]; for (const f of this.pops) f.tint.value.set(1, 0.78, 0.42);          /* the flash with which gear comes into his hands */
    this.impactLight = new THREE.PointLight(0xff6a22, 0, 22, 2);
    this.impactLight.castShadow = false;
    if (!cold) scene.add(this.impactLight);
    this.faceLight = new THREE.PointLight(0xff4a1a, 0, 1.5, 2);
    if (!cold) scene.add(this.faceLight);
    // ---- shockwave rings ----
    this.rings = [];
    const rg = new THREE.RingGeometry(0.86, 1, 64, 1); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const alpha = uniform(0);
      const m = new THREE.MeshBasicNodeMaterial();
      const edge = length(positionGeometry.xz);
      m.colorNode = vec3(0.92, 0.9, 0.86);
      m.opacityNode = smoothstep(0.86, 0.93, edge).mul(smoothstep(1.0, 0.95, edge)).mul(alpha);
      m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(rg, m);
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 6;
      scene.add(mesh);
      this.rings.push({ mesh, alpha, t: 1, r: 10 });
    }
    this._l = new THREE.Vector3(); this._r = new THREE.Vector3();
  }

  // glow: 0..1 (1 = white hot); l, r: eye positions; mid: between them
  setEyes(l, r, glow) {
    const on = glow > 0.02;
    for (let i = 0; i < 2; i++) {
      const e = this.eyes[i];
      e.sprite.visible = on;
      if (on) { e.sprite.position.copy(i ? r : l); e.strength.value = glow * glow * 26; }
    }
    this.halo.sprite.visible = on;
    if (on) { this.halo.sprite.position.copy(l).add(r).multiplyScalar(0.5); this.halo.strength.value = glow * 0.3; }
    this.faceLight.intensity = on ? glow * 1.6 : 0;
    if (on) this.faceLight.position.copy(this.halo.sprite.position);
    this._l.copy(l); this._r.copy(r);
  }

  // hit: where the beams meet (null switches them off)
  setBeam(hit, power = 1) {
    const on = !!hit;
    for (let i = 0; i < 2; i++) {
      const b = this.beams[i];
      b.mesh.visible = on;
      if (on) { b.start.value.copy(i ? this._r : this._l); b.end.value.copy(hit); b.power.value = power; }
    }
    this.impact.sprite.visible = on;
    this.impactLight.intensity = on ? 46 * power * (0.8 + Math.random() * 0.4) : 0;
    if (on) {
      this.impact.sprite.position.copy(hit);
      this.impact.strength.value = power * (5 + Math.random() * 3);
      this.impact.sprite.scale.setScalar(this.impact.size * (0.8 + Math.random() * 0.5));
      this.impactLight.position.copy(hit);
    }
  }

  // a flash in a hand: k 1 at its brightest, 0 gone
  pop(i, at, k, size = 1) { const f = this.pops[i]; f.sprite.visible = k > 0.01; if (k <= 0.01) return; f.sprite.position.copy(at); f.strength.value = k * k * 9; f.sprite.scale.setScalar(f.size * size * (0.45 + 0.75 * (1 - k))); }
  ring(x, y, z, radius = 14) {
    const r = this.rings.find(k => k.t >= 1) || this.rings[0];
    r.t = 0; r.r = radius; r.mesh.position.set(x, y + 0.12, z); r.mesh.visible = true;
  }

  update(dt) {
    for (const r of this.rings) {
      if (r.t >= 1) continue;
      r.t = Math.min(1, r.t + dt / 0.42);
      const e = 1 - Math.pow(1 - r.t, 2.2);
      r.mesh.scale.setScalar(0.5 + e * r.r);
      r.alpha.value = (1 - r.t) * 0.55;
      if (r.t >= 1) r.mesh.visible = false;
    }
  }
}
