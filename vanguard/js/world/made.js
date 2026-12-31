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
    s.grp = !!o.grp; s.cap = s.grp ? Math.min(s.n, 500) : s.n; for (const [x, y, z, yaw = 0, k = 1, w = 1, h = 1] of list) { s.M.push(new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S.set(k * w, k * h, k))); s.P.push([x, y, z]); s.slot.push(-1); s.x += x / list.length; s.y += y / list.length; s.z += z / list.length; }
    for (const [x, , z] of s.P) s.r = Math.max(s.r, Math.hypot(x - s.x, z - s.z)); this.sets.push(s); return s;
  }
  // a thing that turns or rides up and down: its matrix is set by whoever moves it, then flush()
  async _load(s) {
    s.state = 1; this.busy++;
    try {
      await this.look.list(); await this.look.tiles(); const g = await this.look.part(s.id), I = this.look.index.chunks[s.id], mat = this.look.material(false); s.N = new THREE.Matrix4().compose(P.fromArray(I.c), Q.identity(), S.setScalar(I.s)); s.r += Math.hypot(...I.hi.map((v, i) => Math.max(Math.abs(v), Math.abs(I.lo[i]))));
      const sph = new THREE.Sphere(new THREE.Vector3(s.x, s.y + (I.lo[1] + I.hi[1]) / 2, s.z), s.r + 1), mk = (geo, shade) => { const m = new THREE.InstancedMesh(geo, mat, s.cap); m.name = (shade ? 'shade ' : 'made ') + s.id; m.castShadow = shade; m.receiveShadow = !shade; if (shade) m.layers.set(3); m.boundingSphere = sph; m.frustumCulled = !shade && !s.live && !s.grp; m.matrixAutoUpdate = false; m.visible = false; this.g.add(m); return m; };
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
  // Pieces that take over from plain shapes (Groups, below) as soon as he is within reach of them, and give way again when he leaves.
  take(groups, o = {}) {
    if (this.app.gfx.preset?.label === 'Low') return; const by = new Map(), cells = this.cells ||= []; const grid = new Map();
    for (const g of groups) {
      if (!g.items.length || !g.k.geo) continue; g.x = g.y = g.z = g.r = 0; for (const [, p] of g.items) { g.x += p[0] / g.items.length; g.y += p[1] / g.items.length; g.z += p[2] / g.items.length; } for (const [, p] of g.items) g.r = Math.max(g.r, Math.hypot(p[0] - g.x, p[1] - g.y, p[2] - g.z));
      const I = g.k.geo.index; g.R = o.reach?.(g.items[0][0]) ?? 70; const z = o.size?.(g.items[0][0]); g.wide = z ? z[0] : 0; g.tall = z ? z[1] : 0; if (I.array.constructor !== Uint32Array) g.k.geo.setIndex(new THREE.BufferAttribute(new Uint32Array(I.array), 1)); g.it = []; for (const [id, p] of g.items) { let a = by.get(id); if (!a) by.set(id, a = { list: [], at: [] }); a.at.push([g, a.list.length]); a.list.push(p); } g.items = null;
      const k = Math.floor(g.x / 120) + ',' + Math.floor(g.z / 120); let c = grid.get(k); if (!c) { grid.set(k, c = { x: g.x, z: g.z, r: 0, list: [], on: 0 }); cells.push(c); } c.list.push(g); c.r = Math.max(c.r, Math.hypot(g.x - c.x, g.z - c.z) + g.r + g.wide); c.R = Math.max(c.R || 0, g.R);
    }
    for (const [id, a] of by) { const s = this.put(id, a.list, 1e9, { grp: true, near: o.near?.(id), shade: o.shade?.(id) ?? 0 }); s.act = []; s.was = []; const z = o.size?.(id); s.wide = z ? z[0] : 0; s.tall = z ? z[1] : 0; (this.gsets ||= []).push(s); for (const [g, i] of a.at) g.it.push(s, i); }
  }
  _swap(g, on) { const I = g.k.geo.index; if (!g.keep) g.keep = I.array.slice(g.a, g.a + g.n); if (on) I.array.fill(g.keep[0], g.a, g.a + g.n); else I.array.set(g.keep, g.a); I.addUpdateRange(g.a, g.n); I.needsUpdate = true; g.on = on; }
  _reach(c) {
    for (const s of this.gsets) s.act.length = 0;
    for (const q of this.cells) {
      const far = Math.hypot(c.x - q.x, c.z - q.z) - q.r; if (far > Math.max(80, q.R) + 45 && !q.on) continue; q.on = 0;
      for (const g of q.list) {
        const d = Math.hypot(Math.max(0, Math.hypot(c.x - g.x, c.z - g.z) - g.wide - g.r), Math.max(0, c.y - g.y - g.tall, g.y - c.y) * 0.8), it = g.it, R = g.R; let on = d < R + (g.on ? 8 : 0); if (d < R + 40) for (let i = 0; i < it.length; i += 2) { const s = it[i]; if (s.state !== 2) { on = false; if (!s.state) { if (s.wait > 0) s.wait -= 0.01; else if (this.busy < 3) this._load(s); } } }
        if (on !== g.on && g.n) this._swap(g, on); else g.on = on; if (on) { q.on++; if (!g.own?.down) for (let i = 0; i < it.length; i += 2) it[i].act.push(it[i + 1]); }
      }
    }
    for (const s of this.gsets) if (s.state === 2 && (s.act.length || s.was.length)) this._level(s, c);
  }
  _level(s, c) {
    const L = s.L, n = L.length - 1, w = [], N = s.near, sh = s.H ? s.shade : 0; for (const i of s.act) { const p = s.P[i], d = Math.hypot(Math.max(0, Math.hypot(c.x - p[0], c.z - p[2]) - s.wide), Math.max(0, c.y - p[1] - s.tall, p[1] - c.y) * 0.8), had = s.slot[i]; let l = d > N[2] ? 3 : d > N[1] ? 2 : d > N[0] ? 1 : 0; if (had >= 0 && had < l && d < N[had] * 1.08) l = had; s.slot[i] = l = Math.min(l, n); w.push(i * 8 + l * 2 + (d < sh ? 1 : 0)); }
    const o = s.was; if (o.length === w.length && w.every((v, i) => v === o[i])) return; s.was = w; const k = L.map(() => 0); let h = 0;
    for (const v of w) { const l = (v >> 1) & 3; if (k[l] >= s.cap) continue; M4.multiplyMatrices(s.M[v >> 3], s.N); L[l].setMatrixAt(k[l]++, M4); if (v & 1 && h < s.cap) s.H.setMatrixAt(h++, M4); }
    L.forEach((m, i) => { m.count = Math.max(1, k[i]); m.visible = k[i] > 0; if (k[i]) this._send(m, k[i]); }); if (s.H) { s.H.count = Math.max(1, h); s.H.visible = h > 0; if (h) this._send(s.H, h); }
  }
  _send(m, n) { const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; }
  step(dt) {
    const c = this.app.gfx.camera.position; if ((this.k -= dt) > 0) return; this.k = 0.2;
    if (this.gsets) this._reach(c);
    for (const s of this.sets) {
      if (s.grp) continue;
      const d = Math.hypot(c.x - s.x, c.z - s.z) - s.r; s.seen = d < s.d;
      if (!s.seen) { if (s.state === 2 && s.on) { s.on = false; for (const m of s.L) m.visible = false; if (s.H) s.H.visible = false; } if (s.state || d > s.d * 1.25 + 120) continue; }
      if (!s.state) { if (s.wait > 0) s.wait -= 0.2; else if (this.busy < 2) this._load(s); continue; } if (s.state === 2 && s.seen) { s.on = true; this._sort(s, c); }
    }
  }
}
// Which part of a plain mesh (kit.js) belongs to which Blender pieces: open() before the shapes of one thing are drawn, add() its pieces.
export class Groups {
  constructor() { this.all = []; this.cur = null; }
  open(k, own = null) { this.close(); this.all.push(this.cur = { k, a: k.idx.length, n: 0, own, on: false, items: [] }); }
  close() { const g = this.cur; if (g) g.n = g.k.idx.length - g.a; this.cur = null; }
  add(id, p) { this.cur.items.push([id, p]); }
}
void O;
