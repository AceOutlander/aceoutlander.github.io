// His helmets: one for each of the five suits, built here from simple shapes (nothing downloaded). Open-faced, no nose
// guard. He wears one by default and takes it off or puts it on with a key. Original designs.
import * as THREE from 'three/webgpu';
import { settings, saveSettings } from '../core/settings.js';

// shell colour, trim colour, and what sits on top
const LOOK = {
  sovereign: { shell: 0x2b2d32, trim: 0xb87333, top: 'ridge', rough: 0.42 },
  saint: { shell: 0xf1eee4, trim: 0xd9ab45, top: 'crest', rough: 0.3 },
  monarch: { shell: 0x1a1113, trim: 0xb3261e, top: 'crown', rough: 0.36 },
  thunderhead: { shell: 0x161c30, trim: 0x86b8ff, top: 'fins', rough: 0.34 },
  baresteel: { shell: 0x8b9097, trim: 0x5d6168, top: 'plate', rough: 0.55 },
};
// the skull, in the model's own axes from the head bone: centre and size (metres)
export const SKULL = { y: 0.088, z: 0.012, r: 0.122 };

const mat = (c, rough, metal = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, side: THREE.DoubleSide });
function build(name) {
  const L = LOOK[name] || LOOK.sovereign, g = new THREE.Group(), shell = mat(L.shell, L.rough), trim = mat(L.trim, Math.max(0.22, L.rough - 0.1), 0.95), R = SKULL.r, add = (geo, m, f) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.frustumCulled = false; f?.(o); g.add(o); return o; };
  // the dome: the top of a ball, a little long front to back, down to the brow
  add(new THREE.SphereGeometry(R, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), shell, o => o.scale.set(0.97, 1.02, 1.1));
  // back and sides come lower, the face stays open: a band from one temple round the back to the other
  add(new THREE.CylinderGeometry(R * 0.97, R * 0.9, R * 0.78, 36, 1, true, Math.PI * 0.36, Math.PI * 1.28), shell, o => { o.position.y = -R * 0.39; o.scale.set(1, 1, 1.1); });
  // cheek guards, swept forward and down from the temples
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.012, R * 0.78, R * 0.5), shell, o => { o.position.set(s * R * 0.9, -R * 0.52, R * 0.5); o.rotation.set(0.28, s * -0.2, s * 0.1); });
  // brow band
  add(new THREE.TorusGeometry(R * 0.985, 0.0065, 8, 40, Math.PI * 2), trim, o => { o.rotation.x = Math.PI / 2; o.scale.set(0.97, 1.1, 1); o.position.y = 0.002; });
  if (L.top === 'crest' || L.top === 'ridge') {
    // a fin from the brow over the top to the nape; SAINT's is tall and golden, SOVEREIGN's a low copper ridge
    const tall = L.top === 'crest' ? 0.085 : 0.02, s = new THREE.Shape(), N = 28, a0 = -0.2, a1 = Math.PI + 0.55, ri = R * 1.0;
    for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, x = Math.cos(a) * ri * 1.1, y = Math.sin(a) * ri * 1.02; i ? s.lineTo(x, y) : s.moveTo(x, y); }
    for (let i = N; i >= 0; i--) { const a = a0 + (a1 - a0) * i / N, u = i / N, h = tall * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.6 * (L.top === 'crest' ? 0.75 + 0.25 * Math.sin(u * Math.PI) : 1) + 0.004, x = Math.cos(a) * (ri + h) * 1.1, y = Math.sin(a) * (ri + h) * 1.02; s.lineTo(x, y); }
    add(new THREE.ExtrudeGeometry(s, { depth: L.top === 'crest' ? 0.016 : 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 4 }), trim, o => { o.rotation.y = -Math.PI / 2; o.position.x = (L.top === 'crest' ? 0.016 : 0.012) / 2; });
  } else if (L.top === 'crown') {
    // MONARCH: seven blades standing round the brow, the middle ones tallest
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36, h = 0.075 - Math.abs(i - 3) * 0.012; add(new THREE.ConeGeometry(0.013, h, 4), trim, o => { o.position.set(Math.sin(a) * R * 0.96, R * 0.28 + h / 2, Math.cos(a) * R * 1.06); o.rotation.set(0.12 * Math.cos(a), a, -0.12 * Math.sin(a)); o.scale.z = 0.45; }); }
  } else if (L.top === 'fins') {
    // THUNDERHEAD: two thin blades swept back from the temples
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-0.17, 0.065); sh.lineTo(-0.06, -0.012); sh.lineTo(0, -0.03); add(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }), trim, o => { o.rotation.y = Math.PI / 2 + s * 0.16; o.position.set(s * R * 0.93, R * 0.2, R * 0.2); }); }
  } else {
    // BARESTEEL: a plain riveted cap plate
    add(new THREE.CylinderGeometry(R * 0.5, R * 0.62, 0.012, 20), trim, o => { o.position.y = R * 0.985; o.scale.z = 1.1; });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; add(new THREE.SphereGeometry(0.005, 6, 4), trim, o => o.position.set(Math.cos(a) * R * 0.97, 0.012, Math.sin(a) * R * 1.07)); }
  }
  return g;
}

export class Helmets {
  constructor(app) { this.app = app; this.set = new Map(); this.now = ''; this.root = null; }
  get on() { return false; }          /* off until the finished models are in */
  // hang the holder on the head bone, turned so that inside it +Y is up and +Z is his face
  _root() {
    if (this.root) return this.root; const H = this.app.hero, head = H.head, mesh = H.meshes[0], sk = mesh.skeleton, hi = sk.bones.indexOf(head); if (hi < 0) return null;
    const rest = new THREE.Matrix4().copy(sk.boneInverses[hi]).invert(), q = new THREE.Quaternion().setFromRotationMatrix(rest).invert(), s = new THREE.Vector3(); head.getWorldScale(s);
    const r = new THREE.Group(); r.quaternion.copy(q); r.scale.setScalar(1 / (Math.abs(s.x) || 1)); r.position.copy(new THREE.Vector3(0, SKULL.y, SKULL.z).applyQuaternion(q)).multiplyScalar(r.scale.x); head.add(r); return this.root = r;
  }
  // show the helmet that goes with this suit (or none)
  wear(name) {
    const r = this._root(); if (!r) return; this.suit = name; for (const g of this.set.values()) g.visible = false; if (!this.on) { this.now = ''; return; }
    let g = this.set.get(name); if (!g) { g = build(name); this.set.set(name, g); r.add(g); } g.visible = true; this.now = name;
  }
  toggle() { settings.helmet = !this.on; saveSettings(); this.wear(this.suit || this.app.wardrobe?.now || 'sovereign'); this.app.hud?.toast('Helmet', this.on ? 'On.' : 'Off.'); this.app.audio?.ui?.('tap'); }
  // first person and close selfies would look at the inside of it
  hide(h) { if (this.root) this.root.visible = !h; }
}
