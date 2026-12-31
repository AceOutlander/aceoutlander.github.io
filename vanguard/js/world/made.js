// Things made in Blender that stand about in both cities (tools/vanguard/fortress/pier.py and its like, assets/made): stalls, rides, huts,
// railings. One shape at many places is drawn in one go per level of detail; every piece picks its own level by how far he is from it.
// Nothing is fetched before he comes near enough to see it.
import * as THREE from 'three/webgpu';
import { FortLook } from './fortlook.js';
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
export class Made {
  constructor(app) { this.app = app; this.look = new FortLook(app, { base: 'made', small: true, calm: 0.58, air: 0.8 }); this.look.U.lampK.value = 2.6; this.sets = []; this.busy = 0; this.k = 0; this.g = new THREE.Group(); this.g.name = 'made'; app.gfx.scene.add(this.g); }
  // list: [x, y, z, yaw, scale, stretch along x]. d: how far it is drawn. near: where the levels change
  put(id, list, d = 700, o = {}) {
    if (!list.length) return null; const s = { id, d, near: o.near || [16, 45, 120], shade: o.shade ?? 170, M: [], P: [], n: list.length, slot: [], state: 0, x: 0, y: 0, z: 0, r: 0, live: !!o.live, turn: o.turn || null, seen: false };
    for (const [x, y, z, yaw = 0, k = 1, w = 1] of list) { s.M.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S.set(k * w, k, k))); s.P.push([x, y, z]); s.slot.push(-1); s.x += x / list.length; s.y += y / list.length; s.z += z / list.length; }
    for (const [x, , z] of s.P) s.r = Math.max(s.r, Math.hypot(x - s.x, z - s.z)); this.sets.push(s); return s;
  }
  // a thing that turns or rides up and down: its matrix is set by whoever moves it, then flush()
  async _load(s) {
    s.state = 1; this.busy++;
    try {
      await this.look.list(); await this.look.tiles(); const g = await this.look.part(s.id), I = this.look.index.chunks[s.id], mat = this.look.material(false); s.N = new THREE.Matrix4().compose(P.fromArray(I.c), Q.identity(), S.setScalar(I.s)); s.r += Math.hypot(...I.hi.map((v, i) => Math.max(Math.abs(v), Math.abs(I.lo[i]))));
      const sph = new THREE.Sphere(new THREE.Vector3(s.x, s.y + (I.lo[1] + I.hi[1]) / 2, s.z), s.r + 1), mk = (geo, shade) => { const m = new THREE.InstancedMesh(geo, mat, s.n); m.name = (shade ? 'shade ' : 'made ') + s.id; m.castShadow = shade; m.receiveShadow = !shade; if (shade) m.layers.set(3); m.boundingSphere = sph; m.frustumCulled = !shade && !s.live; m.matrixAutoUpdate = false; m.visible = false; this.g.add(m); return m; };
      s.L = g.map(q => mk(q, false)); s.H = s.shade ? mk(g[g.length - 1], true) : null; s.state = 2; s.dirty = true;
    } catch (e) { s.state = 0; s.wait = 8; console.warn('made', s.id, e); } this.busy--;
  }
  // which level every piece is drawn with
  _sort(s, c) {
    const L = s.L, n = L.length - 1, cnt = new Array(L.length).fill(0), had = s.slot; let h = 0, ch = s.dirty; const want = s.want || (s.want = new Int8Array(s.n));
    for (let i = 0; i < s.n; i++) { const p = s.P[i], d = Math.hypot(c.x - p[0], (c.y - p[1]) * 0.8, c.z - p[2]), e = had[i] >= 0 ? 1.06 : 1; let l = d > s.d ? -1 : d > s.near[2] ? 3 : d > s.near[1] ? 2 : d > s.near[0] ? 1 : 0; if (l > had[i] && had[i] >= 0 && had[i] < 3 && d < s.near[had[i]] * e) l = had[i]; if (l > n) l = n; want[i] = l; if (l !== had[i]) ch = true; if (l >= 0) cnt[l]++; if (d < s.shade) h++; }
    if (ch || h !== s.hn) { s.dirty = false; s.hn = h; for (let i = 0; i < s.n; i++) s.slot[i] = want[i]; s.cam = [c.x, c.y, c.z]; this.flush(s); } L.forEach((m, i) => { m.visible = cnt[i] > 0; }); if (s.H) s.H.visible = h > 0;
  }
  flush(s) {
    if (s.state !== 2) return; const k = s.L.map(() => 0), c = this.app.gfx.camera.position; let h = 0;
    for (let i = 0; i < s.n; i++) { const l = s.slot[i]; if (l < 0) continue; M4.multiplyMatrices(s.M[i], s.N); s.L[l].setMatrixAt(k[l]++, M4); if (s.H) { const p = s.P[i]; if (Math.hypot(c.x - p[0], (c.y - p[1]) * 0.8, c.z - p[2]) < s.shade) s.H.setMatrixAt(h++, M4); } }
    s.L.forEach((m, i) => { m.count = Math.max(1, k[i]); if (!k[i]) m.visible = false; m.instanceMatrix.needsUpdate = true; }); if (s.H) { s.H.count = Math.max(1, h); if (!h) s.H.visible = false; s.H.instanceMatrix.needsUpdate = true; }
  }
  step(dt) {
    const c = this.app.gfx.camera.position; if ((this.k -= dt) > 0) return; this.k = 0.2;
    for (const s of this.sets) {
      const d = Math.hypot(c.x - s.x, c.z - s.z) - s.r; s.seen = d < s.d;
      if (!s.seen) { if (s.state === 2 && s.on) { s.on = false; for (const m of s.L) m.visible = false; if (s.H) s.H.visible = false; } if (s.state || d > s.d * 1.25 + 120) continue; }
      if (!s.state) { if (s.wait > 0) s.wait -= 0.2; else if (this.busy < 2) this._load(s); continue; } if (s.state === 2 && s.seen) { s.on = true; this._sort(s, c); }
    }
  }
}
void O;
