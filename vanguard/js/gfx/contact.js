// Soft shadows on shop floors: many small lamps make no sharp shadow, only a dark patch under and around whatever
// stands there. One quad per piece of furniture or person near the camera, all in one draw call.
import * as THREE from 'three/webgpu';
import { instancedBufferAttribute, attribute, positionLocal, vec2, vec3, float, cos, sin, max, min, length, smoothstep } from 'three/tsl';

export class ContactShadows {
  constructor(scene, cap = 900) {
    this.cap = cap; this.n = 0; this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4);
    const mk = arr => { const at = new THREE.InstancedBufferAttribute(arr, 4); return at; }; this.at = mk(this.a); this.bt = mk(this.b);
    const A = instancedBufferAttribute(this.at, 'vec4'), B = instancedBufferAttribute(this.bt, 'vec4'), g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial();
    const half = B.xy.add(B.z), l = positionLocal.xz.mul(half), c = cos(A.w), s = sin(A.w);
    m.positionNode = vec3(l.x.mul(c).add(l.y.mul(s)), float(0), l.y.mul(c).sub(l.x.mul(s))).add(A.xyz);
    const q = l.toVarying('csQ'), h = B.toVarying('csB'), d = vec2(q.x.abs(), q.y.abs()).sub(h.xy.sub(h.z.mul(0.5))), sd = length(max(d, vec2(0))).add(min(max(d.x, d.y), 0));
    m.colorNode = vec3(0); m.opacityNode = smoothstep(h.z.mul(1.45), h.z.mul(-0.5), sd).mul(h.w); void attribute;
    m.transparent = true; m.depthWrite = false; m.fog = false;
    this.mesh = new THREE.InstancedMesh(g, m, cap); const I = new THREE.Matrix4(); for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, I); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.name = 'contact'; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(x, y, z, yaw, hw, hd, soft, alpha) { if (this.n >= this.cap) return; const o = this.n++ * 4, a = this.a, b = this.b; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = yaw; b[o] = hw; b[o + 1] = hd; b[o + 2] = soft; b[o + 3] = alpha; }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.at.needsUpdate = true; this.bt.needsUpdate = true; } }
}
