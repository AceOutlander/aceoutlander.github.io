// A small modelling kit for big plain things: boxes, prisms, tubes and lathes with vertex colours, merged into one
// mesh. Used for the bridge, the airport, tanks, chimneys, containers, porches.
import * as THREE from 'three/webgpu';
import { attribute, texture, float, vec2, vec3, vec4, positionWorld, normalWorld, normalLocal, mix, step, smoothstep, abs, fract, dot, floor, sin, positionLocal, cameraPosition, length } from 'three/tsl';

export const lin = h => new THREE.Color(h).toArray();          // sRGB hex to linear
// surface kinds: 0 painted or plain, 1 concrete, 2 corrugated steel, 3 roof tiles, 4 glass, 5 timber boards, 6 light
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.kd = []; this.uv = []; this.idx = []; this.m = new THREE.Matrix4(); this.c = [0.5, 0.5, 0.5]; this.k = [0, 0.7, 0]; this._v = new THREE.Vector3(); this._n = new THREE.Vector3(); this.nm = new THREE.Matrix3(); }
  at(x = 0, y = 0, z = 0, yaw = 0, s = 1) { this.m.makeRotationY(yaw).setPosition(x, y, z); if (s !== 1) this.m.scale(new THREE.Vector3(s, s, s)); this.nm.getNormalMatrix(this.m); return this; }
  paint(c, kind = 0, rough = 0.7, metal = 0) { this.c = typeof c === 'number' || typeof c === 'string' ? lin(c) : c; this.k = [kind, rough, metal]; return this; }
  get n() { return this.pos.length / 3; }
  vert(x, y, z, nx, ny, nz, u = 0, v = 0) { if (this.packed) this._unpack(); const p = this._v.set(x, y, z).applyMatrix4(this.m), n = this._n.set(nx, ny, nz).applyMatrix3(this.nm).normalize(); this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(...this.c); this.kd.push(...this.k); this.uv.push(u, v); return this.n - 1; }
  // four corners, counter-clockwise seen from the front; u along the first edge, v along the last, in metres
  quad(a, b, c, d) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], L = Math.hypot(...e), M = Math.hypot(...f);
    const i = this.vert(...a, ...n, 0, 0); this.vert(...b, ...n, L, 0); this.vert(...c, ...n, L, M); this.vert(...d, ...n, 0, M); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  tri(a, b, c) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], i = this.vert(...a, ...n, 0, 0); this.vert(...b, ...n, Math.hypot(...e), 0); this.vert(...c, ...n, 0, Math.hypot(...f)); this.idx.push(i, i + 1, i + 2); return this; }
  box(x0, y0, z0, x1, y1, z1, skip = '') {
    const s = c => !skip.includes(c);
    if (s('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (s('b')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); if (s('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); if (s('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (s('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (s('u')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return this;
  }
  // a beam between two points
  beam(a, b, w, h = w) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); if (L < 1e-4) return this; d.divideScalar(L); const s = new THREE.Vector3().crossVectors(Math.abs(d.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), d).normalize(), t = new THREE.Vector3().crossVectors(d, s);
    const P = (e, u, v) => [e[0] + s.x * u * w / 2 + t.x * v * h / 2, e[1] + s.y * u * w / 2 + t.y * v * h / 2, e[2] + s.z * u * w / 2 + t.z * v * h / 2];
    for (const [u0, v0, u1, v1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) this.quad(P(a, u0, v0), P(a, u1, v1), P(b, u1, v1), P(b, u0, v0)); this.quad(P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1)); this.quad(P(b, 1, -1), P(b, -1, -1), P(b, -1, 1), P(b, 1, 1)); return this;
  }
  // profile [[radius, y], ...] turned round the y axis at (x, z)
  lathe(x, z, prof, seg = 24, a0 = 0, a1 = Math.PI * 2) {
    const base = this.n; let v = 0; prof.forEach(([r, y], i) => {
      const q = prof[Math.max(0, i - 1)], w = prof[Math.min(prof.length - 1, i + 1)], dr = w[0] - q[0], dy = w[1] - q[1], l = Math.hypot(dr, dy) || 1; if (i) v += Math.hypot(r - prof[i - 1][0], y - prof[i - 1][1]);
      for (let s = 0; s <= seg; s++) { const a = a0 + (a1 - a0) * s / seg, c = Math.cos(a), n = Math.sin(a); this.vert(x + c * r, y, z + n * r, c * dy / l, -dr / l, n * dy / l, a * Math.max(r, 0.01), v); }
    });
    for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < seg; s++) { const a = base + i * (seg + 1) + s, b = a + seg + 1; this.idx.push(a, b, a + 1, a + 1, b, b + 1); } return this;
  }
  cyl(x, z, r, y0, y1, seg = 16, r1 = r) { this.lathe(x, z, [[r, y0], [r1, y1]], seg); if (r1 > 0.01) this.lathe(x, z, [[r1, y1], [0, y1]], seg); return this; }
  tube(pts, r, seg = 6) { for (let i = 0; i < pts.length - 1; i++) this.beam(pts[i], pts[i + 1], r * 1.8); void seg; return this; }
  _unpack() { for (const k of ['pos', 'nor', 'col', 'kd', 'uv', 'idx']) this[k] = Array.from(this[k]); this.packed = false; }
  mesh(mat, name) {
    if (!this.idx.length) return null; if (this.packed) this._unpack(); const g = new THREE.BufferGeometry(), S = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); S('position', this.pos, 3); S('normal', this.nor, 3); S('kc', this.col, 3); S('kd', this.kd, 3); S('uv', this.uv, 2); g.setIndex(this.idx);
    /* the lists it was built from are ten times as big as what the graphics card needs, and half a gigabyte of them for the whole city: from here on the kit looks at the finished numbers instead */
    const A = g.attributes; this.pos = A.position.array; this.nor = A.normal.array; this.col = A.kc.array; this.kd = A.kd.array; this.uv = A.uv.array; this.idx = Uint32Array.from(this.idx); this.packed = true;
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; return m;
  }
}

// Thin layers on the ground rise a little with distance, so far away they do not flicker through what they lie on.
export const lifted = () => positionLocal.add(vec3(0, length(positionLocal.sub(cameraPosition)).mul(0.0009).min(2.2), 0));

export function kitMaterial(env, flat0 = false, own = false, clean = false) {          /* own: a thing that moves keeps its dirt where it is */
  const { tex } = env, noise = tex.noise, cn = tex.set('concrete'), m = new THREE.MeshStandardNodeMaterial(), c = attribute('kc', 'vec3'), kd = attribute('kd', 'vec3'), q = attribute('uv', 'vec2'), k = floor(kd.x.add(0.5)), is = n => step(abs(k.sub(n)), 0.5), p = own ? positionLocal : positionWorld, N = abs(own ? normalLocal : normalWorld);
  const flat = mix(mix(p.xy, p.zy, step(N.z, N.x)), p.xz, step(0.7, N.y)), n1 = texture(noise, flat.mul(0.043)), n2 = texture(noise, flat.mul(0.37)), streak = texture(noise, vec2(flat.x.mul(0.7), flat.y.mul(0.05))).b;
  const wall = step(N.y, 0.5), dirt = clean ? n1.g.mul(0.03) : smoothstep(0.5, 0.8, streak).mul(wall).mul(0.3).add(n1.g.mul(0.16)), conc = texture(cn.c, flat.mul(0.25)).rgb, cl = dot(conc, vec3(0.33)).div(0.24).clamp(0.5, 1.5);
  // corrugated steel: ribs across u; roof tiles: courses down the slope, each tile its own tone; boards along u
  const rib = sin(q.x.mul(6.2832 / 0.28)).mul(0.5).add(0.5), far = smoothstep(0.02, 0.1, q.x.fwidth()), ribs = mix(mix(0.62, 1.06, rib), 0.86, far);
  const tr = floor(q.y.div(0.3)), tu = q.x.div(0.24).add(tr.mul(0.5)), th = fract(sin(dot(vec2(floor(tu), tr), vec2(12.9898, 78.233))).mul(43758.5)), tf = smoothstep(0.03, 0.12, q.y.fwidth()), tile = mix(mix(0.72, 1.18, th).mul(mix(0.45, 1, smoothstep(0, 0.22, fract(q.y.div(0.3))))).mul(mix(0.75, 1, smoothstep(0, 0.1, fract(tu)))), 0.86, tf);
  const board = mix(0.55, 1, smoothstep(0, 0.12, fract(q.y.div(0.16)))).mul(mix(0.8, 1.1, fract(sin(floor(q.y.div(0.16)).mul(91.7)).mul(437.5))));
  const plain = float(1).sub(is(1)).sub(is(2)).sub(is(3)).sub(is(5));
  const f = plain.add(is(1).mul(cl)).add(is(2).mul(ribs)).add(is(3).mul(tile)).add(is(5).mul(mix(board, 0.85, tf)));
  if (flat0) m.positionNode = lifted();
  m.colorNode = vec4(c.mul(f).mul(dirt.mul(is(4).oneMinus()).oneMinus()).mul(mix(0.88, 1.08, n2.r)), 1);
  m.roughnessNode = mix(kd.y.add(n2.g.sub(0.5).mul(0.15)), float(0.08), is(4)).clamp(0.05, 1); m.metalnessNode = kd.z; m.emissiveNode = c.mul(is(6)).mul(3);
  return m;
}
