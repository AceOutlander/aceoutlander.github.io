// Ragged holes on inside walls and wherever the damage map does not reach: a dark opening with a rim of broken
// plaster and block, laid flat on the wall. The oldest one goes when there are too many.
import * as THREE from 'three/webgpu';
import { attribute, texture, vec2, vec3, float, mix, smoothstep, length, step, positionWorld, fract } from 'three/tsl';

export class WallHoles {
  constructor(scene, noise, max = 72) {
    const g = new THREE.PlaneGeometry(2, 2); this.seed = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('hs', this.seed);
    const m = new THREE.MeshStandardNodeMaterial(), p = attribute('uv', 'vec2').sub(0.5).mul(2), s = attribute('hs', 'float').toVarying('whS'), P = positionWorld;
    const n = texture(noise, p.mul(0.16).add(s)).r.sub(0.5), n2 = texture(noise, p.mul(0.6).add(s.mul(3.1))).b.sub(0.5), r = length(p).add(n.mul(0.75)).add(n2.mul(0.34)), hole = smoothstep(0.62, 0.58, r), rim = smoothstep(0.95, 0.6, r);
    const block = step(0.06, fract(P.y.div(0.2))).mul(0.35).add(0.65), dust = texture(noise, vec2(P.x.add(P.z), P.y).mul(0.9)).g;
    m.colorNode = mix(mix(vec3(0.5, 0.48, 0.44), vec3(0.24, 0.17, 0.13).mul(block), smoothstep(0.86, 0.74, r)).mul(dust.mul(0.6).add(0.6)), vec3(0.004), hole); m.roughnessNode = float(0.95); m.metalnessNode = float(0); m.opacityNode = rim.mul(float(1).add(n2)); m.alphaTest = 0.35; m.aoNode = float(1).sub(hole).mul(0.45); m.emissiveNode = vec3(0.05, 0.047, 0.04).mul(hole.oneMinus()); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'wall_holes'; scene.add(this.mesh); this.n = 0; this.max = max; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._z = new THREE.Vector3(0, 0, 1);
  }
  add(x, y, z, nx, ny, nz, r) {
    const i = this.n++ % this.max; this._q.setFromUnitVectors(this._z, new THREE.Vector3(nx, ny, nz)); this._m.compose(new THREE.Vector3(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012), this._q, new THREE.Vector3(r, r, 1)); this.mesh.setMatrixAt(i, this._m); this.seed.array[i] = Math.random(); this.seed.needsUpdate = true; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = Math.min(this.n, this.max);
  }
}
