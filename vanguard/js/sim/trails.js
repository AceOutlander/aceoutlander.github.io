// Flight trails: two ribbons of light behind his boots when he flies fast. Bought with his own money, worn from the suits page.
import * as THREE from 'three/webgpu';
import { attribute } from 'three/tsl';

export const TRAILS = {
  none: { label: 'No trail', price: 0, about: 'The way he always flew.' },
  ember: { label: 'Ember', price: 250000, about: 'Warm orange, like the last of a fire.', c: [[2.6, 1.05, 0.25]] },
  frost: { label: 'Frost', price: 250000, about: 'Pale blue and cold.', c: [[0.55, 1.5, 2.6]] },
  meadow: { label: 'Meadow', price: 250000, about: 'Fresh green.', c: [[0.4, 1.9, 0.6]] },
  dusk: { label: 'Dusk', price: 500000, about: 'Violet that turns to rose.', c: [[1.3, 0.45, 2.5], [2.6, 0.5, 1.2]] },
  gilded: { label: 'Gilded', price: 1000000, about: 'White gold on one side, deep gold on the other.', c: [[2.6, 2.4, 1.7], [2.4, 1.4, 0.3]] },
  blood: { label: 'Crimson', price: 1000000, about: 'Dark red. People look up and go inside.', c: [[1.9, 0.08, 0.1]] },
  prism: { label: 'Prism', price: 5000000, about: 'Every color, always moving.', c: null },
};
const N = 56, LIFE = 1.1, D = new THREE.Vector3(), V = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3(), K = new THREE.Color();
export class Trails {
  constructor(app) { this.app = app; this.own = { none: 1 }; this.worn = 'none'; this.pts = [[], []]; this.T = 0; }
  data() { return { own: Object.keys(this.own).filter(k => k !== 'none'), worn: this.worn }; }
  load(d) { this.own = { none: 1 }; for (const k of Array.isArray(d?.own) ? d.own : []) if (TRAILS[k]) this.own[k] = 1; this.worn = this.own[d?.worn] ? d.worn : 'none'; this.pts = [[], []]; }
  pick(k) { const t = TRAILS[k]; if (!t) return false; if (!this.own[k]) { if (!this.app.phone?.os?.spend(t.price, `Flight trail, ${t.label}`)) return false; this.own[k] = 1; } this.worn = k; this.app.progress.save(); return true; }
  _make() {
    const g = new THREE.BufferGeometry(), n = N * 2 * 2; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.fade = new Float32Array(n); const side = new Float32Array(n).map((v, i) => i % 2 ? -1 : 1), ix = []; for (let r = 0; r < 2; r++) for (let i = 0; i < N - 1; i++) { const a = (r * N + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(ix); g.setAttribute('edge', new THREE.BufferAttribute(side, 1)); for (const [k, a, s] of [['position', this.pos, 3], ['tint', this.col, 3], ['fade', this.fade, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); m.colorNode = attribute('tint', 'vec3'); const e = attribute('edge', 'float'), k = e.mul(e).oneMinus(); m.opacityNode = attribute('fade', 'float').mul(k.mul(k)); /* soft at both edges */
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.name = 'trails'; this.app.gfx.scene.add(this.m);
  }
  frame(dt) {
    const app = this.app, p = app.player, t = TRAILS[this.worn], B = app.hero?.bones; this.T += dt; const on = this.worn !== 'none' && p.mode === 'air' && p.speed > 28 && B?.foot_l;
    if (!on && !this.pts[0].length) { if (this.m) this.m.visible = false; return; } if (!this.m) this._make(); const cam = app.gfx.camera.position, k0 = Math.min(1, (p.speed - 28) / 60);
    for (let r = 0; r < 2; r++) { const L = this.pts[r]; for (const q of L) q.t += dt; while (L.length && L.at(-1).t > LIFE) L.pop();
      if (on) { B[r ? 'foot_l' : 'foot_r'].getWorldPosition(P); const l = L[0]; if (l && Math.hypot(P.x - l.x, P.y - l.y, P.z - l.z) > 60 + p.speed * dt * 3) L.length = 0; /* put somewhere else: no line across the map */ if (L.length > 1 && L[1].t < LIFE / (N - 4)) { l.x = P.x; l.y = P.y; l.z = P.z; l.t = 0; l.k = k0; } else { L.unshift({ x: P.x, y: P.y, z: P.z, t: 0, k: k0 }); if (L.length > N) L.pop(); } }
      for (let i = 0; i < N; i++) { const v = (r * N + i) * 2, q = L[Math.min(i, L.length - 1)]; if (!q || i >= L.length) { const z = L.at(-1) || P; for (const e of [v, v + 1]) { this.pos[e * 3] = z.x; this.pos[e * 3 + 1] = z.y; this.pos[e * 3 + 2] = z.z; this.fade[e] = 0; } continue; }
        const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; D.set(a.x - b.x, a.y - b.y, a.z - b.z); V.set(cam.x - q.x, cam.y - q.y, cam.z - q.z); const d = V.length(), u = q.t / LIFE; S.crossVectors(D, V); if (S.lengthSq() < 1e-8) S.set(1, 0, 0); S.normalize().multiplyScalar(Math.max(0.05, d * 0.0026) * (1 + u * 1.6));
        if (t.c) { const c = t.c[r % t.c.length]; K.setRGB(c[0], c[1], c[2]); } else { K.setHSL((u * 1.2 + r * 0.5 - this.T * 0.5 + 100) % 1, 1, 0.5); K.multiplyScalar(2.2); } const f = (app.daytime.hour < 6 || app.daytime.hour > 19 ? 0.45 : 0.85) * q.k * (1 - u) * (1 - u) * Math.min(1, Math.max(0.0, (d - 2.5) / 11)) * Math.min(1, i / 1.5 + 0.2);
        for (const [e, s] of [[v, 1], [v + 1, -1]]) { this.pos[e * 3] = q.x + S.x * s; this.pos[e * 3 + 1] = q.y + S.y * s; this.pos[e * 3 + 2] = q.z + S.z * s; this.col[e * 3] = K.r; this.col[e * 3 + 1] = K.g; this.col[e * 3 + 2] = K.b; this.fade[e] = f; } } }
    this.m.visible = true; const A = this.m.geometry.attributes; A.position.needsUpdate = A.tint.needsUpdate = A.fade.needsUpdate = true;
  }
}
const dollars = n => '$' + n.toLocaleString('en-US'), css = c => `rgb(${c.map(v => Math.round(Math.min(1, v / Math.max(...c)) * 255)).join()})`;
export function trailsHtml(app, btn) {
  const T = app.trails; return `<div class="m-panel wide"><h2>Flight trails</h2><p class="m-note">You have ${dollars(Math.floor(app.phone?.os?.s.money || 0))}. Seen when he flies fast.</p><div class="m-list">${Object.entries(TRAILS).map(([k, t]) => btn('trail:' + k, `${k === 'none' ? '' : `<i class="m-trail" style="background:${t.c ? `linear-gradient(90deg,${t.c.length > 1 ? t.c.map(css).join() : css(t.c[0]) + ',' + css(t.c[0])})` : 'linear-gradient(90deg,#f55,#fd5,#5f8,#5cf,#a6f)'}"></i>`}${t.label}${T.worn === k ? '<i class="m-badge">worn</i>' : ''}`, t.about + (T.own[k] ? '' : ` · ${dollars(t.price)}`))).join('')}${btn('back', 'Back')}</div></div>`;
}
