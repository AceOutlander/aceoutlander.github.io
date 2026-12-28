// The phones in people's hands: whoever near the camera is texting, calling, filming or taking a picture gets one, laid
// between the fingers of the pose that is being drawn.
import * as THREE from 'three/webgpu';
import { attribute, vec3, float, mix, positionLocal, normalLocal, smoothstep, instanceIndex, step } from 'three/tsl';

const MAX = 56, R = 38, W = 0.074, H = 0.156, D = 0.0085, USE = { phone_text: 1, phone_talk: 2, take_photo: 3, film: 3 };
export class Handhelds {
  constructor(app) {
    this.app = app; const s = new THREE.Shape(), r = 0.011, x = W / 2, y = H / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: D * 0.7, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: D * 0.15, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -D / 2);
    const m = new THREE.MeshStandardNodeMaterial(), P = positionLocal, id = float(instanceIndex), h = id.mul(0.618).fract(), front = step(0.7, normalLocal.z), scr = front.mul(smoothstep(W / 2 - 0.002, W / 2 - 0.0035, P.x.abs())).mul(smoothstep(H / 2 - 0.004, H / 2 - 0.0055, P.y.abs())), cam = step(0.7, normalLocal.z.negate()).mul(step(0.008, P.x)).mul(step(0.045, P.y)).mul(step(P.x, 0.031)).mul(step(P.y, 0.069));
    const ui = mix(vec3(0.75, 0.82, 0.95), vec3(0.95, 0.88, 0.8), h), row = P.y.mul(55).fract(), lines = mix(float(0.35), float(1), smoothstep(0.35, 0.5, row));
    m.colorNode = mix(mix(mix(vec3(0.03, 0.032, 0.037), vec3(0.55, 0.53, 0.5), step(0.62, h)), vec3(0.24, 0.05, 0.05), step(0.9, h)), vec3(0.008), scr.max(cam)); m.roughnessNode = mix(float(0.32), float(0.06), scr.max(cam)); m.metalnessNode = float(0.2); m.emissiveNode = ui.mul(lines).mul(scr).mul(mix(float(0.55), float(0.24), app.env.nightU)); void attribute;
    const I = this.mesh = new THREE.InstancedMesh(g, m, MAX); I.count = 0; I.name = 'phones'; I.frustumCulled = false; I.castShadow = false; I.receiveShadow = true; app.gfx.scene.add(I); const V = () => new THREE.Vector3(); this.a = V(); this.b = V(); this.c = V(); this.h = V(); this.x = V(); this.y = V(); this.z = V(); this.m = new THREE.Matrix4();
  }
  frame() {
    const app = this.app, P = app.people, cam = app.gfx.camera.position, { a, b, c, h, x, y, z, m } = this; let n = 0;
    for (const g of app.crowd.list) {
      const dx = g.x - cam.x, dy = g.y - cam.y, dz = g.z - cam.z; if (dx * dx + dy * dy + dz * dz > R * R || g.sign) continue; const k = USE[P.current(g.id)]; if (!k || P.dyn[g.id] || n >= MAX) continue;
      if (P.mix[g.id] < 1 && P.mixDur[g.id] > 0 && P.mix[g.id] < 0.6) continue; P.jointPos(g.id, 'head', h); h.y += 0.09; h.x += Math.sin(g.yaw) * 0.07; h.z += Math.cos(g.yaw) * 0.07;
      if (k === 3) { P.jointPos(g.id, 'index2_r', a); P.jointPos(g.id, 'index2_l', b); P.jointPos(g.id, 'thumb2_r', c); a.lerp(c, 0.4); P.jointPos(g.id, 'thumb2_l', c); b.lerp(c, 0.4); c.copy(a).add(b).multiplyScalar(0.5); y.copy(b).sub(a); if (y.lengthSq() > 0.05) c.copy(a).addScaledVector(y.normalize(), 0.075); y.normalize(); z.copy(h).sub(c); }
      else if (k === 1) { P.jointPos(g.id, 'middle1_r', a); P.jointPos(g.id, 'hand_r', b); P.jointPos(g.id, 'thumb3_r', c); y.copy(a).sub(b).normalize(); c.lerp(a, 0.55).addScaledVector(y, 0.03); z.copy(h).sub(c); }
      else { P.jointPos(g.id, 'middle1_r', a); P.jointPos(g.id, 'index2_r', b); const s = Math.sin(g.yaw), q = Math.cos(g.yaw); c.copy(a).lerp(b, 0.5); z.set(h.x - s * 0.07 - c.x, 0, h.z - q * 0.07 - c.z).normalize(); c.addScaledVector(z, 0.022); y.set(-s * 0.5, 0.85, -q * 0.5); }
      z.normalize(); x.crossVectors(y, z).normalize(); y.crossVectors(z, x).normalize(); m.makeBasis(x, y, z); m.setPosition(c); this.mesh.setMatrixAt(n++, m);
    }
    this.mesh.count = n; if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
