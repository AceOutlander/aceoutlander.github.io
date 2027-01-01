// A gold statue of him at home, for a save that has earned the title. Built from simple shapes.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export class Statue {
  constructor(app) { this.app = app; this.g = null; this.t = 0; }
  _build() {
    const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xe2b23a, roughness: 0.22, metalness: 1 }), stone = new THREE.MeshStandardMaterial({ color: 0x2a2b2f, roughness: 0.6, metalness: 0.1 });
    const add = (geo, m, x, y, z, f) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; f?.(o); g.add(o); return o; };
    add(new THREE.CylinderGeometry(0.75, 0.85, 0.5, 8), stone, 0, 0.25, 0); add(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 8), gold, 0, 0.53, 0);
    // legs, hips, chest, shoulders, arms on the hips, head: he stands, fists on his hips, chin up
    for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.085, 0.72, 4, 10), gold, s * 0.13, 1.0, 0, o => o.rotation.z = s * -0.06); add(new THREE.CapsuleGeometry(0.06, 0.3, 4, 8), gold, s * 0.33, 1.92, 0.02, o => o.rotation.z = s * 0.75); add(new THREE.CapsuleGeometry(0.055, 0.28, 4, 8), gold, s * 0.36, 1.66, 0.04, o => o.rotation.z = s * -0.8); add(new THREE.BoxGeometry(0.12, 0.07, 0.2), gold, s * 0.14, 0.6, 0.04); }
    add(new THREE.CylinderGeometry(0.2, 0.17, 0.3, 12), gold, 0, 1.52, 0); add(new THREE.CylinderGeometry(0.27, 0.2, 0.42, 12), gold, 0, 1.86, 0, o => o.scale.z = 0.72); add(new THREE.SphereGeometry(0.115, 16, 12), gold, 0, 2.27, 0.01, o => o.scale.y = 1.12); add(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), gold, 0, 2.12, 0);
    // the cape, hanging behind
    add(new THREE.BoxGeometry(0.62, 1.25, 0.03), gold, 0, 1.42, -0.17, o => { o.rotation.x = 0.1; });
    // a V on the chest and a plate on the plinth
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.2, 0.02), gold, s * 0.05, 1.9, 0.2, o => o.rotation.z = s * 0.45);
    add(new THREE.BoxGeometry(0.7, 0.16, 0.02), gold, 0, 0.27, 0.83, o => o.rotation.x = -0.1);
    /* eighteen shapes, two drawings: everything of one metal is one mesh */
    { const by = new Map(); for (const o of g.children) { o.updateMatrix(); const q = o.geometry.clone().applyMatrix4(o.matrix); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(q); } g.clear(); for (const [m, list] of by) { const o = new THREE.Mesh(mergeGeometries(list), m); o.name = 'statue'; o.castShadow = o.receiveShadow = true; g.add(o); } }
    return g;
  }
  // called now and then: put it up when the save has the title
  step(dt) {
    if ((this.t -= dt) > 0) return; this.t = 2; const app = this.app, want = !!app.phone?.os?.s?.flags?.goat, h = app.home?.pos; if (!h) return;
    if (want && !this.g) { this.g = this._build(); const a = (h.yaw || 0) + 0.9, x = h.x + Math.sin(a) * 4.2, z = h.z + Math.cos(a) * 4.2; this.g.position.set(x, h.y, z); this.g.rotation.y = (h.yaw || 0) + Math.PI + 0.9; app.gfx.scene.add(this.g); }
    if (this.g) { const c = app.gfx.camera.position, d = Math.hypot(c.x - this.g.position.x, c.y - this.g.position.y, c.z - this.g.position.z); this.g.visible = want && d < 600; for (const o of this.g.children) o.castShadow = d < 120; }
  }
}
