// What falls off the shelves: small packets, cans and bottles, drawn in one call. A few of them are real bodies for
// a few seconds; then they stay where they lie until the oldest have to go.
import * as THREE from 'three/webgpu';
import { RAPIER, GROUP_STATIC, GROUP_DEBRIS, groups } from './physics.js';
import { attribute, texture, positionLocal, normalWorld, vec2, vec3, float, mix, step, abs, max, atan, floor, instanceIndex, hash } from 'three/tsl';

// eight invented packets: name, line under it, two colours
const PACKS = [['OATLY-DO', 'rolled oats', '#c8932e', '#5a3410'], ['CRISPO', 'sea salt', '#b3261e', '#f3d34a'], ['BRITE', 'washing powder', '#1f56a8', '#ffffff'], ['Pasta Nonna', 'penne 500 g', '#1d6b45', '#f1e6c8'], ['KOKO POPS', 'cocoa cereal', '#5b2a86', '#f7b733'], ['Tea Garden', '40 bags', '#7c8f3a', '#fbf6e2'], ['FIZZ', 'orange soda', '#d8601a', '#ffffff'], ['PURR', 'cat biscuits', '#2b8c95', '#fff1c9']];
function packTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  PACKS.forEach(([n, s, a, b], i) => { const X = (i % 4) * 256, Y = (i >> 2) * 256; x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip(); x.fillStyle = a; x.fillRect(X, Y, 256, 256); x.fillStyle = b; x.beginPath(); if (i % 3 === 0) x.ellipse(X + 128, Y + 190, 92, 52, 0, 0, 7); else if (i % 3 === 1) { x.moveTo(X, Y + 150); x.lineTo(X + 256, Y + 110); x.lineTo(X + 256, Y + 200); x.lineTo(X, Y + 236); } else x.arc(X + 128, Y + 176, 58, 0, 7); x.fill(); x.textAlign = 'center'; x.fillStyle = b; let f = 60; x.font = `900 ${f}px Arial`; while (x.measureText(n).width > 226) x.font = `900 ${--f}px Arial`; x.fillText(n, X + 128, Y + 78); x.fillStyle = a; x.font = '700 24px Arial'; x.fillText(s, X + 128, Y + 188); x.fillStyle = b; x.fillRect(X, Y, 256, 10); x.fillRect(X, Y + 246, 256, 10); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const KINDS = [{ s: [0.17, 0.24, 0.06], m: 0 }, { s: [0.12, 0.17, 0.07], m: 0 }, { s: [0.075, 0.24, 0.075], m: 1 }, { s: [0.07, 0.115, 0.07], m: 1 }, { s: [0.16, 0.1, 0.1], m: 0 }];

export class Goods {
  constructor(app, physics, live = 90, rest = 700) {
    this.app = app; this.live = []; this.max = rest; this.next = 0; const w = physics.world;
    for (let i = 0; i < live; i++) {
      const k = KINDS[i % KINDS.length], b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -300 - i, 0).setAngularDamping(0.8).setCanSleep(true));
      w.createCollider((k.m ? RAPIER.ColliderDesc.cylinder(k.s[1] / 2, k.s[0] / 2) : RAPIER.ColliderDesc.cuboid(k.s[0] / 2, k.s[1] / 2, k.s[2] / 2)).setDensity(400).setFriction(0.7).setRestitution(0.2).setCollisionGroups(groups(GROUP_DEBRIS, GROUP_STATIC)), b);
      b.setEnabled(false); this.live.push({ b, k, on: false, age: 0, still: 0, slot: -1 });
    }
    // one box and one bottle in the same geometry; each copy shows only its own shape
    const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cyl = new THREE.LatheGeometry([[0, -0.5], [0.48, -0.5], [0.5, -0.47], [0.5, 0.16], [0.44, 0.26], [0.2, 0.36], [0.2, 0.5], [0, 0.5]].map(p => new THREE.Vector2(...p)), 10).toNonIndexed(), g = new THREE.BufferGeometry();
    const j = n => { const a = new Float32Array(box.attributes[n].array.length + cyl.attributes[n].array.length); a.set(box.attributes[n].array); a.set(cyl.attributes[n].array, box.attributes[n].array.length); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(j('position'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(j('normal'), 3)); g.setAttribute('uv', new THREE.BufferAttribute(j('uv'), 2)); const nb = box.attributes.position.count, nc = cyl.attributes.position.count, sh = new Float32Array(nb + nc); sh.fill(1, nb); g.setAttribute('sh', new THREE.BufferAttribute(sh, 1));
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(rest), 1); g.setAttribute('gk', this.shape);
    const tex = packTexture(); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(rest * 3), 3); g.setAttribute('instanceColorX', this.tint);
    const m = new THREE.MeshStandardNodeMaterial(), P = positionLocal.toVarying('gdP'), kind = attribute('gk', 'float'), isB = attribute('sh', 'float').toVarying('gdS'), show = step(abs(kind.sub(attribute('sh', 'float'))), 0.5);
    m.positionNode = positionLocal.mul(show);
    const h = hash(instanceIndex.toFloat().add(7)).toVarying('gdH'), c = floor(h.mul(8)), uvB = attribute('uv', 'vec2').toVarying('gdU'), uvL = vec2(uvB.x.mul(2).fract(), P.y.add(0.42).div(0.56)), cell = vec2(c.mod(4), float(1).sub(floor(c.div(4)))), art = texture(tex, cell.add(mix(uvB, uvL, isB).clamp(0.01, 0.99)).div(vec2(4, 2))).rgb, body = attribute('instanceColorX', 'vec3').toVarying('gdC'), onLabel = step(abs(P.y.add(0.14)), 0.27), cap = step(0.38, P.y).mul(isB); void atan; void max;
    const col = mix(mix(body, art, mix(float(1), onLabel, isB)), vec3(0.7), cap); m.colorNode = col; m.aoNode = float(0.25); m.emissiveNode = col.mul(vec3(1, 0.93, 0.82)).mul(mix(0.2, 0.55, normalWorld.y.mul(0.5).add(0.5))); m.roughnessNode = mix(float(0.62), float(0.28), isB);
    this.mesh = new THREE.InstancedMesh(g, m, rest); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.name = 'goods';
    app.gfx.scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color(); this.at = 0;
  }
  spawn(x, y, z, vx, vy, vz) {
    let it = null; for (let n = 0; n < this.live.length; n++) { const q = this.live[(this.at + n) % this.live.length]; if (!q.on) { it = q; this.at = (this.at + n + 1) % this.live.length; break; } }
    if (!it) { it = this.live[this.at]; this.at = (this.at + 1) % this.live.length; this._rest(it); }
    const r = Math.random, b = it.b; b.setEnabled(true); b.setTranslation({ x, y, z }, true); this._q.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize(); b.setRotation({ x: this._q.x, y: this._q.y, z: this._q.z, w: this._q.w }, true); b.setLinvel({ x: vx, y: vy, z: vz }, true); b.setAngvel({ x: (r() - 0.5) * 14, y: (r() - 0.5) * 14, z: (r() - 0.5) * 14 }, true);
    it.on = true; it.age = it.still = 0; it.slot = this.next; this.next = (this.next + 1) % this.max; this.mesh.count = Math.max(this.mesh.count, it.slot + 1);
    const hue = [0.0, 0.03, 0.09, 0.13, 0.3, 0.55, 0.6, 0.78][Math.floor(r() * 8)]; this._c.setHSL(hue, 0.75, 0.16 + r() * 0.14).toArray(this.tint.array, it.slot * 3); this.tint.needsUpdate = true; this.shape.array[it.slot] = it.k.m; this.shape.needsUpdate = true; this._put(it);
  }
  _put(it) { const t = it.b.translation(), q = it.b.rotation(); this.mesh.setMatrixAt(it.slot, this._m.compose(this._p.set(t.x, t.y, t.z), this._q.set(q.x, q.y, q.z, q.w), this._s.set(...it.k.s))); }
  _rest(it) { this._put(it); it.on = false; it.b.setEnabled(false); it.b.setTranslation({ x: 0, y: -300, z: 0 }, false); }
  update(dt) {
    let any = false; for (const it of this.live) { if (!it.on) continue; any = true; it.age += dt; const v = it.b.linvel(); it.still = v.x * v.x + v.y * v.y + v.z * v.z < 0.02 ? it.still + dt : 0; if (it.still > 0.6 || it.age > 8) this._rest(it); else this._put(it); }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
