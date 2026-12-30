// Advertisements that ride along: a printed panel on both sides of every bus near him and on the sides of the drinks machines.
// They use the pictures of the billboards and posters, so his own sponsors show up there as well.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, float } from 'three/tsl';
import { POSTER_COLS, POSTER_ROWS, SCREEN_COLS, SCREEN_ROWS, BRAND_CELLS } from './signs.js';

const BUS = { max: 36, far: 170, x: 1.291, y: 1.62, z: -0.35, w: 3.4, h: 1.36 }, VEND = { max: 48, far: 60, x: 0.516, y: 1.02, w: 0.68, h: 1.02 };
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
const local = (s, x, y, z) => new THREE.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * x, y, z);

export class AdQuads {
  constructor(app) { this.app = app; this.t = 0; this.bus = this._mesh(app.propGfx?.screens, SCREEN_COLS, SCREEN_ROWS, BUS); this.vend = this._mesh(app.propGfx?.posters, POSTER_COLS, POSTER_ROWS, VEND); this.side = [local(1, BUS.x, BUS.y, BUS.z), local(-1, BUS.x, BUS.y, BUS.z)]; this.vside = [local(1, VEND.x, VEND.y, 0), local(-1, VEND.x, VEND.y, 0)]; }
  _mesh(tex, cols, rows, D) {
    if (!tex) return null; const g = new THREE.PlaneGeometry(D.w, D.h), c = new Float32Array(D.max * 2), a = new THREE.InstancedBufferAttribute(c, 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('cell', a);
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0 }), k = attribute('cell', 'vec2'), u = uv(); const pic = texture(tex, vec2(k.x.add(u.x.clamp(0.006, 0.994)).div(cols), k.y.add(u.y.oneMinus().clamp(0.006, 0.994)).div(rows))).rgb; m.colorNode = pic; m.emissiveNode = pic.mul(float(0.05)); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1;
    const o = new THREE.InstancedMesh(g, m, D.max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.name = 'ride_ads'; this.app.gfx.scene.add(o); return { o, a, cols, D };
  }
  // which picture: his sponsors on two of three, the city's ordinary advertisements on the rest
  _cell(n, F) { return F && n % 3 ? BRAND_CELLS[Math.floor(n / 3) % F] : [0, 2, 5, 7][n % 4]; }
  frame() {
    const app = this.app, V = app.traffic?.V, c = app.gfx.camera.position, F = Math.min(4, app.phone?.os?.sponsors?.faces().length || 0); let n = 0; const B = this.bus;
    if (B && V) {
      for (const q of app.traffic.cars) {
        if (q.type !== 'bus' || q.dead || q.id === undefined || (q.x - c.x) ** 2 + (q.z - c.z) ** 2 > BUS.far * BUS.far || q.wreck || q.burnt || q.exploded) continue; const d = V.data, o = q.id * 64; P.set(d[o], d[o + 1], d[o + 2]); Q.set(d[o + 4], d[o + 5], d[o + 6], d[o + 7]); M.compose(P, Q, ONE); const k = this._cell(q.id * 7 + 1 + (q.id >> 2), F);
        for (const s of this.side) { if (n >= BUS.max) break; L.multiplyMatrices(M, s); B.o.setMatrixAt(n, L); B.a.setXY(n, k % B.cols, Math.floor(k / B.cols)); n++; }
      }
      B.o.count = n; if (n) { B.o.instanceMatrix.needsUpdate = true; B.a.needsUpdate = true; }
    }
    const W = this.vend; if (!W || (this.t++ % 6 && !this.loose)) return; n = 0; this.loose = false;
    for (const p of app.props?.near?.(c.x, c.z, VEND.far) || []) {
      if (p.type !== 'vending_machine' || p.dead) continue; if (p.loose || p.body) this.loose = true; P.set(p.x, p.y, p.z); if (p.q) Q.copy(p.q); else Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.yaw || 0); M.compose(P, Q, ONE); const k = this._cell(Math.abs(Math.round(p.li * 5 + 2)), F);
      for (const s of this.vside) { if (n >= VEND.max) break; L.multiplyMatrices(M, s); W.o.setMatrixAt(n, L); W.a.setXY(n, k % W.cols, Math.floor(k / W.cols)); n++; }
    }
    W.o.count = n; if (n) { W.o.instanceMatrix.needsUpdate = true; W.a.needsUpdate = true; }
  }
}
