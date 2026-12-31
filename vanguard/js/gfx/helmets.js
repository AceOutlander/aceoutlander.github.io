// His helmets: one finished model for each of the five suits (assets/hero/helmet_*.glb, original work made for this game).
// A model is fetched the first time its suit is worn. The helmet and the crest ride on the head bone, the neckpiece on the
// neck bone so that the head can turn above it. He wears one by default; a key takes it off and puts it on.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { settings, saveSettings } from '../core/settings.js';
import { Fn, uniform, vec3, sin, cos, smoothstep, positionLocal, normalLocal } from 'three/tsl';
import { PLUME } from './capesolid.js';

const READY = true;           /* true once all five have passed their checks in the game */
const ON = { helmet: 'head', crest: 'head', neckpiece: 'neck' };

export class Helmets {
  constructor(app) { this.app = app; this.protos = new Map(); this.set = new Map(); this.now = ''; this.suit = ''; this.glow = 0; this.hidden = false; this.lay = uniform(0); /* how far the plume is laid back by the cape under it */ }
  get ready() { return READY; }
  get on() { return READY && settings.helmet !== false; }
  // the model as it came from the file (kept whole: the suit stands at home copy it)
  proto(name) {
    let p = this.protos.get(name); if (p) return p;
    p = (async () => { const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); await MeshoptDecoder.ready; const g = await loader.loadAsync(new URL(`../../assets/hero/helmet_${name}.glb`, import.meta.url).href); g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return g.scene; })();
    p.catch(() => this.protos.delete(name)); this.protos.set(name, p); return p;
  }
  // a node of the file, hung on a bone so that it sits where it was modelled: the file's origin is the head bone at rest
  place(sk, boneName, g) {
    const at = n => sk.bones.findIndex(b => b.name === n), k = at(boneName); if (k < 0) return -1; const rest = new THREE.Matrix4().copy(sk.boneInverses[k]).invert();
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); rest.decompose(p, q, s); q.invert();
    const H = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[at('head')]).invert()), k1 = 1 / (s.x || 1);
    g.quaternion.copy(q); g.scale.setScalar(k1); g.position.copy(H.sub(p)).applyQuaternion(q).multiplyScalar(k1); return k;
  }
  _attach(sk, boneName, node) { const g = new THREE.Group(), k = this.place(sk, boneName, g); if (k < 0) return null; g.add(node); sk.bones[k].add(g); return g; }
  // the same helmet for a suit stand at home: where the bones stood when the stand was cast (matrices relative to the stand)
  async stand(name, sk, at) {
    const src = await this.proto(name), out = new THREE.Group();
    for (const [n, bone] of Object.entries(ON)) { const o = src.getObjectByName(n), m = at[bone]; if (!o || !m) continue; const g = new THREE.Group(); if (this.place(sk, bone, g) < 0) continue; g.updateMatrix(); const w = new THREE.Group(); w.matrixAutoUpdate = false; w.matrix.copy(m).multiply(g.matrix); const c = o.clone(true); c.traverse(x => { if (x.isMesh) x.castShadow = false; }); w.add(c); out.add(w); }
    return out;
  }
  async _make(name) {
    const src = await this.proto(name), sk = this.app.hero.meshes[0].skeleton, h = { parts: [], eyes: [] }, mats = new Map();
    for (const [n, bone] of Object.entries(ON)) {
      const o = src.getObjectByName(n); if (!o) continue; const c = o.clone(true);
      c.traverse(m => { if (!m.isMesh) return; const one = x => { let y = mats.get(x); if (!y) { y = x.clone(); mats.set(x, y); if (/^eyes_/.test(x.name)) h.eyes.push([y, y.emissiveIntensity ?? 1]); } return y; }; m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); });
      const g = this._attach(sk, bone, c); if (g && n === 'crest') this._bend(c, g); if (g) { g.visible = false; h.parts.push(g); }
    }
    return h;
  }
  /* the hanging end of the plume is horsehair, not metal: it bends at the back of the helmet (the same bend as plume() in capesolid.js) */
  _bend(c, g) {
    c.traverse(m => {
      if (!m.isMesh) return; const r = new THREE.Matrix4(); for (let o = m; o && o !== g; o = o.parent) { o.updateMatrix(); r.premultiply(o.matrix); } const e = r.elements, k = e[5], ty = e[13], tz = e[14], one = x => { const y = x.clone();
        y.positionNode = Fn(() => {
          const p = positionLocal.toVar(), u = p.y.mul(k).add(ty), v = p.z.mul(k).add(tz), w = this.lay.mul(smoothstep(0.08, 0.17, u).oneMinus()).mul(smoothstep(-0.125, -0.08, v).oneMinus()).toVar(), s = sin(w).toVar(), q = cos(w).toVar(), a = u.sub(PLUME.up).toVar(), b = v.sub(PLUME.back).toVar(), N = normalLocal.toVar();
          normalLocal.assign(vec3(N.x, N.y.mul(q).sub(N.z.mul(s)), N.z.mul(q).add(N.y.mul(s)))); return vec3(p.x, a.mul(q).sub(b.mul(s)).add(PLUME.up - ty).div(k), b.mul(q).add(a.mul(s)).add(PLUME.back - tz).div(k));
        })(); return y; };
      m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
    });
  }
  _show() { for (const [n, h] of this.set) for (const g of h.parts) g.visible = n === this.now && !this.hidden; this.app.hero.helmeted?.(!!this.now && !this.hidden); }
  // show the helmet that goes with this suit (or none)
  async wear(name) {
    this.suit = name; if (!this.on) { this.now = ''; this._show(); return; }
    if (!this.set.has(name)) { const h = await this._make(name); if (!this.set.has(name)) this.set.set(name, h); } if (this.suit !== name || !this.on) return; this.now = name; this._show();
  }
  toggle() { settings.helmet = !this.on; saveSettings(); this.wear(this.suit || this.app.wardrobe?.now || 'sovereign').catch(e => console.error(e)); this.app.hud?.toast('Helmet', this.on ? 'On.' : 'Off.'); }
  // views that would look at the inside of it
  hide(h) { if (this.hidden === !!h) return; this.hidden = !!h; this._show(); }
  // the eye slits burn brighter just before he fires, and while he does
  step(dt) {
    const h = this.set.get(this.now); if (!h || !h.eyes.length) return; const P = this.app.powers, want = P && (P.firing || P.heatT > 0.02) ? 1 : 0; this.glow += (want - this.glow) * Math.min(1, dt * 10);
    if (Math.abs(this.glow - (this._g ?? -1)) < 0.01) return; this._g = this.glow; for (const [m, base] of h.eyes) m.emissiveIntensity = base * (1 + 3 * this.glow);
  }
}
