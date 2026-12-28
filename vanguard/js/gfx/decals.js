// Marks left on the ground: impact craters with cracks, scorch from heat vision, and the small blood stain.
// One instanced draw of flat quads; the newest replaces the oldest when the pool is full, so damage stays for a
// long time but never grows without bound.
import * as THREE from 'three/webgpu';
import { instancedBufferAttribute, uv, vec2, vec3, float, length, atan, texture, smoothstep, abs, fract, mix, step, max, min, sin, uniform, exp, pow } from 'three/tsl';

export const DECAL = { CRATER: 0, SCORCH: 1, BLOOD: 2, EARTH: 3 };

export class Decals {
  constructor(env, cap = 500) {
    this.env = env; this.max = cap; this.next = 0; this.count = 0;
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);       // kind, strength, seed, -
   
    const I = instancedBufferAttribute(this.info, 'vec4').toVarying('vDecal');
    const kind = I.x, strength = I.y, seed = I.z, born = I.w;
    this.clock = uniform(0);
    const p = uv().sub(0.5).mul(2), r = length(p), a = atan(p.y, p.x);
    const N = env.tex.noise;
    const n1 = texture(N, p.mul(0.35).add(vec2(seed, seed.mul(1.7)))).r;
    const n2 = texture(N, p.mul(1.4).add(vec2(seed.mul(3.1), seed))).g;
    // crater: a broken, darker middle, cracks running out from it, a few rings
    const wob = texture(N, vec2(a.mul(0.16).add(seed), r.mul(0.5))).r.sub(0.5);
    const ray = abs(fract(a.mul(1.75).add(wob.mul(2.4)).add(seed)).sub(0.5));
    const rayW = mix(0.035, 0.008, r);
    const rays = smoothstep(rayW, rayW.mul(0.3), ray).mul(smoothstep(1.0, 0.25, r.add(n1.sub(0.5).mul(0.5))));
    const ringD = abs(fract(r.mul(2.6).add(wob.mul(1.5))).sub(0.5));
    const rings = smoothstep(0.03, 0.01, ringD).mul(smoothstep(0.75, 0.2, r)).mul(step(0.45, n2));
    const pit = smoothstep(0.42, 0.08, r.add(n2.sub(0.5).mul(0.25)));
    const cracks = max(rays, rings);
    // broken surface in the middle: paler than the road (fresh aggregate), mottled; cracks black, with a pale chipped edge
    const rayEdge = smoothstep(rayW.mul(3.2), rayW, ray).mul(smoothstep(1.0, 0.3, r)).mul(0.5);
    const broken = mix(vec3(0.1, 0.098, 0.092), vec3(0.3, 0.29, 0.27), n2.mul(n1).mul(2.2).clamp());
    const craterCol = mix(broken, vec3(0.012), cracks);
    const craterA = max(cracks, max(pit.mul(0.9), rayEdge));
    // scorch: a soft black blotch with a ragged edge
    const scorchA = smoothstep(1.0, 0.3, r.add(n1.sub(0.5).mul(0.7))).mul(0.93);
    // freshly burnt ground glows for a few seconds
    const heat = exp(this.clock.sub(born).mul(-0.9)).mul(smoothstep(0.75, 0.0, r.add(n2.sub(0.5).mul(0.5))));
    // blood: a small pool with a clean irregular edge
    const bloodA = smoothstep(0.86, 0.78, r.add(n1.sub(0.5).mul(0.55)).add(n2.sub(0.5).mul(0.12)));
    const isCrater = step(kind, 0.5), isEarth = step(2.5, kind), isBlood = step(1.5, kind).sub(isEarth), isScorch = float(1).sub(isCrater).sub(isBlood).sub(isEarth);
    // turned earth: dark and wet in the hollow, lighter crumbs thrown outwards over the grass
    const earthA = smoothstep(0.72, 0.42, r.add(n2.sub(0.5).mul(0.5)).add(wob.mul(0.4))).max(smoothstep(0.6, 0.72, n2).mul(smoothstep(1.0, 0.5, r))).mul(0.96), earthCol = mix(vec3(0.03, 0.019, 0.011), vec3(0.13, 0.085, 0.048), n2.mul(1.3).mul(smoothstep(0.05, 0.6, r)).clamp());
    const mat = new THREE.MeshStandardNodeMaterial();
    mat.colorNode = craterCol.mul(isCrater).add(vec3(0.008, 0.008, 0.008).mul(isScorch)).add(vec3(0.16, 0.006, 0.006).mul(isBlood)).add(earthCol.mul(isEarth));
    mat.emissiveNode = vec3(1.0, 0.25, 0.03).mul(pow(heat, 2.0)).mul(26).mul(isScorch);
    mat.opacityNode = craterA.mul(isCrater).add(scorchA.mul(isScorch)).add(bloodA.mul(isBlood)).add(earthA.mul(isEarth)).mul(strength).mul(smoothstep(1.0, 0.92, max(abs(p.x), abs(p.y))));
    mat.roughnessNode = mix(float(0.95), float(0.18), isBlood);
    mat.metalnessNode = float(0);
    mat.transparent = true; mat.depthWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -3;
    const mesh = this.mesh = new THREE.InstancedMesh(g, mat, cap);
    mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.renderOrder = 1;
   
    env.gfx.scene.add(mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._tq = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }

  // size: full width in metres
  add(kind, x, z, size, strength = 1) {
    const y = (this.env.solids ? this.env.solids.groundAt(x, z) : 0) + 0.012 + (this.next % 7) * 0.0012;
    const k = this.next; this.next = (k + 1) % this.max; this.count = Math.min(this.max, this.count + 1);
    this._q.setFromAxisAngle(this._up, Math.random() * 6.283);
    /* on a slope the mark lies along it, or its far side would sink into the hill */
    const G = this.env.solids; if (G && size > 1) { const s = size * 0.35, hx = G.groundAt(x + s, z) - G.groundAt(x - s, z), hz = G.groundAt(x, z + s) - G.groundAt(x, z - s); if (G.terrain && G.groundAt(x, z) > 0.2 && Math.abs(hx) < s && Math.abs(hz) < s) this._q.premultiply(this._tq.setFromUnitVectors(this._up, this._p.set(-hx / (2 * s), 1, -hz / (2 * s)).normalize())); }
    this.mesh.setMatrixAt(k, this._m.compose(this._p.set(x, y, z), this._q, this._s.set(size, 1, size)));
    this.info.setXYZW(k, kind, strength, Math.random(), this.clock.value);
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true;
  }
}
