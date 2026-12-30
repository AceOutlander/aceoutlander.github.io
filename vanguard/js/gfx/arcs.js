// Lightning from one point to another: a few jagged ribbons that live for a moment. One mesh for all of them.
import * as THREE from 'three/webgpu';
const N = 14, SEG = 12, D = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3(), O = new THREE.Vector3();
export class Arcs {
  constructor(app) {
    this.app = app; this.list = []; this.pos = new Float32Array(N * SEG * 6 * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3, 6), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.visible = false; this.m.name = 'arcs'; app.gfx.scene.add(this.m);
  }
  add(x0, y0, z0, x1, y1, z1) { if (this.list.length >= N) this.list.shift(); this.list.push({ a: [x0, y0, z0], b: [x1, y1, z1], t: 0.24 }); }
  frame(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i].t -= dt) <= 0) this.list.splice(i, 1); this.m.visible = this.list.length > 0; if (!this.m.visible) return; const cam = this.app.gfx.camera.position, A = this.pos; let k = 0; const put = v => { A[k++] = v.x; A[k++] = v.y; A[k++] = v.z; }, L = new THREE.Vector3(), R = new THREE.Vector3(), L0 = new THREE.Vector3(), R0 = new THREE.Vector3();
    for (const q of this.list) { O.set(...q.a); D.set(...q.b).sub(O); const len = D.length() || 1, j = Math.min(0.7, 0.05 + len * 0.035), dist = Math.max(3, cam.distanceTo(O)), w = Math.min(0.1, 0.012 + dist * 0.0022) * (0.5 + q.t * 2.5); for (let i = 0; i <= SEG; i++) { const u = i / SEG, e = Math.sin(u * Math.PI); P.copy(O).addScaledVector(D, u); P.x += (Math.random() - 0.5) * 2 * j * e; P.y += (Math.random() - 0.5) * 2 * j * e; P.z += (Math.random() - 0.5) * 2 * j * e; V.copy(cam).sub(P); S.crossVectors(D, V).normalize().multiplyScalar(w * (0.35 + 0.65 * (1 - u * 0.5))); L.copy(P).add(S); R.copy(P).sub(S); if (i) { put(L0); put(R0); put(L); put(L); put(R0); put(R); } L0.copy(L); R0.copy(R); } }
    this.m.geometry.setDrawRange(0, k / 3); this.m.geometry.attributes.position.needsUpdate = true;
  }
}
