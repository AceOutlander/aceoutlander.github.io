// Marks on walls and floors of his own places: soot from heat vision, stone broken by a fist, a slam or something thrown. Each one lies
// flat on the surface that was hit, has real relief in the light, and fades when it has been repaired.
import * as THREE from 'three/webgpu';
import { attribute, texture, vec2, vec3, float, mix, smoothstep, length, atan, uniform, exp, normalMap, normalize, max, abs, fract, step } from 'three/tsl';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), N = new THREE.Vector3(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3();
export const SOOT = 0, BROKEN = 1;

export class Scars {
  constructor(scene, noise, MAX = 320) {
    const g = new THREE.PlaneGeometry(2, 2); this.info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('sc', this.info);          /* kind, strength, seed, when */
    this.clock = uniform(0); this.dark = uniform(0); const m = new THREE.MeshStandardNodeMaterial(), I = attribute('sc', 'vec4').toVarying('vScar'), p = attribute('uv', 'vec2').sub(0.5).mul(2), kind = I.x, k = I.y, s = I.z, r = length(p);
    const height = q => { const a = texture(noise, q.mul(0.21).add(s)).r, b = texture(noise, q.mul(0.75).add(s.mul(2.3))).b, c = texture(noise, q.mul(2.1).add(s.mul(5.1))).g; return smoothstep(0.88, 0.3, length(q).add(a.sub(0.5).mul(1.15)).add(b.sub(0.5).mul(0.5))).mul(b.mul(0.55).add(c.mul(0.35)).add(0.35)); };
    const e = 0.035, h = height(p), hx = height(p.add(vec2(e, 0))), hy = height(p.add(vec2(0, e))), deep = smoothstep(0.12, 0.3, h), n = texture(noise, p.mul(1.4).add(s)).g;
    /* cracks run out of the broken place */
    const a = atan(p.y, p.x), w = texture(noise, vec2(a.mul(0.16).add(s), r.mul(0.6))).r.sub(0.5), ray = abs(fract(a.mul(1.11).add(w.mul(2.6)).add(s)).sub(0.5)), wide = mix(0.05, 0.006, r), crack = smoothstep(wide, wide.mul(0.35), ray).mul(smoothstep(1, 0.35, r.add(n.sub(0.5).mul(0.6))));
    const stone = mix(vec3(0.44, 0.41, 0.36), vec3(0.075, 0.072, 0.075), this.dark).mul(n.mul(0.7).add(0.55)).mul(mix(0.45, 1.05, h)), broken = mix(stone, vec3(0.012), crack.mul(deep.oneMinus()));
    const soot = smoothstep(1, 0.2, r.add(n.sub(0.5).mul(0.75))), hot = exp(this.clock.sub(I.w).mul(-0.8)).mul(smoothstep(0.7, 0, r.add(n.sub(0.5).mul(0.4))));
    m.colorNode = mix(vec3(0.008), broken, kind); m.emissiveNode = vec3(1, 0.24, 0.03).mul(hot.mul(hot)).mul(22).mul(kind.oneMinus()).add(stone.mul(0.05).mul(deep).mul(kind));
    m.opacityNode = mix(soot.mul(0.9), max(deep, crack.mul(0.9)), kind).mul(k).mul(smoothstep(1, 0.9, max(abs(p.x), abs(p.y))));
    m.normalNode = normalMap(normalize(vec3(h.sub(hx).mul(9).mul(kind), h.sub(hy).mul(9).mul(kind), 1)).mul(0.5).add(0.5)); m.roughnessNode = float(0.94); m.metalnessNode = float(0); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6; void step;
    const I2 = this.mesh = new THREE.InstancedMesh(g, m, MAX); I2.name = 'scars'; I2.frustumCulled = false; I2.receiveShadow = true; I2.castShadow = false; I2.renderOrder = 2; I2.count = 1; I2.setMatrixAt(0, M.makeScale(0, 0, 0)); scene.add(I2); this.max = MAX; this.list = new Array(MAX).fill(null); this.next = 0;
  }
  // half width in metres. Returns a handle for fading it out
  add(kind, x, y, z, nx, ny, nz, r, strength = 1) {
    const i = this.next++ % this.max; Q.setFromUnitVectors(Z, N.set(nx, ny, nz).normalize()); T.setFromAxisAngle(Z, Math.random() * 6.283); Q.multiply(T); M.compose(P0.set(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02), Q, S0.set(r, r, 1)); this.mesh.setMatrixAt(i, M); this.info.setXYZW(i, kind, strength, Math.random() * 7, this.clock.value);
    this.mesh.count = Math.max(this.mesh.count, i + 1); this.mesh.instanceMatrix.needsUpdate = this.info.needsUpdate = true; return this.list[i] = { i, r, x, y, z, k: strength, kind };
  }
  set(h, k) { if (this.list[h.i] !== h) return; if (k <= 0) { this.mesh.setMatrixAt(h.i, M.makeScale(0, 0, 0)); this.mesh.instanceMatrix.needsUpdate = true; this.list[h.i] = null; return; } if (Math.abs(this.info.getY(h.i) - k) > 0.01) { this.info.setY(h.i, k); this.info.needsUpdate = true; } }
}
