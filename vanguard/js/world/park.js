// Harrow Common: the big park. Rolling ground, a lake, paths, woods, a meadow. The ground is a height map; the
// paths, worn grass and lake shore are painted into a mask.
import * as THREE from 'three/webgpu';
import { texture, float, vec2, vec3, vec4, positionWorld, normalWorld, transformNormalToView, mix, smoothstep, step, fract, dot, max, uv } from 'three/tsl';
import { untile, untileNormal } from '../gfx/textures.js';
import { SIDEWALK } from './city.js';
import { CURB_H } from './ground.js';

const bump = (x, z, cx, cz, r, h) => { const d = Math.hypot(x - cx, z - cz) / r; return d >= 1 ? 0 : h * (1 - d * d) ** 2; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const LAKE_Y = 0.06;

export class Park {
  constructor(blk) {
    this.blk = blk; this.x0 = blk.x0 + SIDEWALK; this.x1 = blk.x1 - SIDEWALK; this.z0 = blk.z0 + SIDEWALK; this.z1 = blk.z1 - SIDEWALK; this.cx = (this.x0 + this.x1) / 2; this.cz = (this.z0 + this.z1) / 2; this.W = this.x1 - this.x0; this.D = this.z1 - this.z0;
    const { cx, cz, W, D } = this;
    // paths as lines of points: [points, width]. The two straight ones cross the park; the loop goes round it, the small one round the lake.
    const loop = [], round = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, k = 1 + 0.05 * Math.sin(a * 3 + 1); loop.push([cx + Math.cos(a) * W * 0.415 * k, cz + Math.sin(a) * D * 0.405 * k]); const l = this.lakeR(a) + 11; round.push([this.lx + Math.cos(a) * l * 1.35, this.lz + Math.sin(a) * l]); }
    this.paths = [[loop, 5], [round, 3.6], [[[this.x0, cz + 70], [cx - 120, cz + 62], [cx - 30, cz + 78], [cx + 60, cz + 66], [this.x1, cz + 74]], 4.4], [[[cx + 86, this.z0], [cx + 92, cz - 90], [cx + 78, cz], [cx + 60, cz + 66], [cx + 70, this.z1]], 4.4], [[[this.x0, this.z0 + 34], [cx - 150, cz - 118], [cx - 60, cz - 130], [cx + 20, cz - 126], [cx + 92, cz - 90]], 3.4], [[[cx - 116, this.z1], [cx - 128, cz + 120], [cx - 120, cz + 62]], 3.8]];
    this.paths = this.paths.map(([p, w]) => [p.length > 10 ? p : smooth(p), w]);
    this.N = 4; this.nx = Math.round(W / 4) + 1; this.nz = Math.round(D / 4) + 1; this.sx = W / (this.nx - 1); this.sz = D / (this.nz - 1); this.H = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.H[j * this.nx + i] = this._h(this.x0 + i * this.sx, this.z0 + j * this.sz);
  }
  get lx() { return this.cx - 48; } get lz() { return this.cz - 34; }
  lakeR(a) { return 46 + 9 * Math.sin(a * 2 + 0.7) + 6 * Math.sin(a * 3 - 0.4) + 3 * Math.cos(a * 5); }
  // distance into the lake: positive inside
  lake(x, z) { const dx = (x - this.lx) / 1.35, dz = z - this.lz; return this.lakeR(Math.atan2(dz, dx)) - Math.hypot(dx, dz); }
  _h(x, z) {
    const e = Math.min(x - this.x0, this.x1 - x, z - this.z0, this.z1 - z), { cx, cz } = this;
    let y = bump(x, z, cx + 128, cz - 150, 95, 9) + bump(x, z, cx - 165, cz + 128, 80, 6.5) + bump(x, z, cx + 150, cz + 22, 70, 4.5) + bump(x, z, cx - 170, cz - 70, 70, 5) + bump(x, z, cx + 20, cz + 150, 90, 3) + 0.5 * (Math.sin(x * 0.05) * Math.cos(z * 0.043) + 1) * 0.6;
    y = CURB_H + y * sm(2, 34, e); const l = this.lake(x, z); y = CURB_H + (y - CURB_H) * sm(-6, -34, l); if (l > -5) y += (-1.5 - y) * sm(-1.2, 9, l); return y;
  }
  heightAt(x, z) { const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / this.sx)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / this.sz)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * this.nx + i, H = this.H; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + this.nx] * (1 - a) + H[o + this.nx + 1] * a) * b; }
  inside(x, z) { return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1; }
  // metres to the edge of the nearest path (negative on it)
  pathDist(x, z) { let d = 1e9; for (const [p, w] of this.paths) for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], bx = p[i + 1][0] - ax, bz = p[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))); d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t) - w / 2); } return d; }

  build(scene, env, land) {
    const { nx, nz, H } = this, pos = [], uvs = [], idx = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { pos.push(this.x0 + i * this.sx, H[j * nx + i], this.z0 + j * this.sz); uvs.push(i / (nx - 1), j / (nz - 1)); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    // mask: red path, green shore, blue meadow (mown), painted at about 0.3 m
    const c = document.createElement('canvas'), S = c.width = 1536, T = c.height = Math.round(1536 * this.D / this.W), x = c.getContext('2d'), kx = S / this.W, P = (a, b) => [(a - this.x0) * kx, (b - this.z0) * kx]; x.fillStyle = '#000'; x.fillRect(0, 0, S, T); x.globalCompositeOperation = 'lighter'; x.lineJoin = x.lineCap = 'round';
    const line = (p, w, col) => { x.strokeStyle = col; x.lineWidth = w * kx; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...P(...q)) : x.moveTo(...P(...q))); x.stroke(); };
    x.filter = 'blur(1px)'; for (const [p, w] of this.paths) { x.globalCompositeOperation = 'lighten'; line(p, w, '#f00'); } x.globalCompositeOperation = 'lighter'; const shore = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, r = this.lakeR(a); shore.push([this.lx + Math.cos(a) * r * 1.35, this.lz + Math.sin(a) * r]); } x.filter = 'blur(6px)'; line(shore, 5, '#0f0'); x.fillStyle = '#00f'; x.beginPath(); x.ellipse(...P(this.cx - 10, this.cz + 118), 78 * kx, 34 * kx, 0, 0, 7); x.fill(); x.filter = 'none';
    const mt = new THREE.CanvasTexture(c); mt.flipY = false; mt.colorSpace = THREE.NoColorSpace; mt.anisotropy = 8; mt.generateMipmaps = true; mt.minFilter = THREE.LinearMipmapLinearFilter; this.mask = mt;
    const { tex } = env, noise = tex.noise, grass = tex.set('grass'), wp = positionWorld.xz, k = texture(mt, uv()), n1 = texture(noise, wp.mul(0.013)), n2 = texture(noise, wp.mul(0.9)), n3 = texture(noise, wp.mul(0.021)), n4 = texture(noise, wp.mul(0.17));
    const gph = untile(grass.c, wp.mul(0.16), noise).rgb, gl = dot(gph, vec3(0.3, 0.6, 0.1)), base = mix(vec3(0.033, 0.07, 0.016), vec3(0.17, 0.25, 0.062), smoothstep(0.0, 0.34, gl)).mul(mix(0.72, 1.16, n1.g)), mown = base.mul(mix(0.85, 1.12, step(0.5, fract(wp.x.div(9)))));
    const wild = mix(base, vec3(0.25, 0.215, 0.105).mul(mix(0.7, 1.2, gl.mul(3))), smoothstep(0.52, 0.8, n3.b).mul(0.55)), edge = k.r.add(n4.r.sub(0.5).mul(0.35)), path = smoothstep(0.42, 0.58, edge), gravel = vec3(0.5, 0.44, 0.35).mul(mix(0.72, 1.1, n2.r)).mul(mix(0.85, 1.08, n1.r)), sand = vec3(0.3, 0.25, 0.17).mul(mix(0.7, 1.1, n2.g));
    let col = mix(wild, mown, k.b); col = mix(col, sand, smoothstep(0.3, 0.7, k.g.add(n4.g.sub(0.5).mul(0.6)))); col = mix(col, vec3(0.2, 0.17, 0.1), smoothstep(0.2, 0.42, edge).mul(path.oneMinus()).mul(0.6)); col = mix(col, gravel, path);
    const m = new THREE.MeshStandardNodeMaterial(); m.colorNode = vec4(col, 1); m.roughnessNode = float(0.94); m.metalnessNode = float(0); const gn = untileNormal(grass.n, wp.mul(0.16), noise), gk = path.oneMinus().mul(0.9); m.normalNode = transformNormalToView(normalWorld.add(vec3(gn.x.mul(gk), 0, gn.y.mul(gk).negate())).normalize()); void max; void vec2;
    const mesh = this.mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'common'; scene.add(mesh);
    const w = this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), land.water.material); w.scale.set(170, 1, 130); w.position.set(this.lx, LAKE_Y, this.lz); w.renderOrder = 2; w.name = 'lake'; scene.add(w);
  }
  addSolids(solids) { const M = new Float32Array(this.H.length); for (let i = 0; i < M.length; i++) M[i] = Math.max(0, this.H[i]); this.mound = solids.addMound(this.x0, this.z0, this.sx, this.nx, this.nz, M, { type: 'park' }, this.sz); this.mound.ground = true; }
}

function smooth(p) { const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1]))); return c.getPoints(p.length * 8).map(v => [v.x, v.z]); }
