// Modelling and light baking for the penthouse. Shapes are written into one long list of corner points; blocks that
// stand in the light are noted beside them. When everything stands, every corner point looks around: how much sky it
// sees, and which lamps reach it. That gives soft light and contact shadows for the price of three numbers a point.
import * as THREE from 'three/webgpu';

export const lin = h => Array.isArray(h) ? h : new THREE.Color(h).toArray();

export class SetMesh {
  constructor(seed = 11) { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.kd = []; this.idx = []; this.c = [0.5, 0.5, 0.5]; this.k = [0, 0.7, 0, 0]; this.o = [0, 0, 0, 1, 0]; this.seed = seed; }
  rnd() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  paint(c, kind = 0, rough = 0.7, metal = 0, w = 0) { this.c = lin(c); this.k = [kind, rough, metal, w]; return this; }
  // where the next shapes stand
  at(x = 0, y = 0, z = 0, yaw = 0) { this.o = [x, y, z, Math.cos(yaw), Math.sin(yaw)]; return this; }
  get n() { return this.pos.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v) { const [ox, oy, oz, c, s] = this.o; this.pos.push(ox + x * c + z * s, oy + y, oz - x * s + z * c); this.nor.push(nx * c + nz * s, ny, -nx * s + nz * c); this.uv.push(u, v); this.col.push(...this.c); this.kd.push(...this.k); return this.n - 1; }
  tri(a, b, c, out) {          // out: which way the face looks (in the shape's own frame), to get the order right
    const [, , , cs, s] = this.o, P = i => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]], A = P(a), B = P(b), C = P(c), e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], w = [out[0] * cs + out[2] * s, out[1], -out[0] * s + out[2] * cs];
    if (n[0] * w[0] + n[1] * w[1] + n[2] * w[2] < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  // a flat piece cut into cells: o + u*U + v*V, looking along n; hole: [u0, v0, u1, v1] cells left out
  plane(o, U, V, n, su, sv, { holes = [], swap = false, cutU = [], cutV = [], off = [0, 0] } = {}) {
    const LU = Math.hypot(...U), LV = Math.hypot(...V), cuts = (L, s, extra) => { const e = [0, L, ...extra.filter(v => v > 0.001 && v < L - 0.001)].sort((a, b) => a - b), out = [0]; for (let i = 0; i < e.length - 1; i++) { const k = Math.max(1, Math.round((e[i + 1] - e[i]) / s)); if (e[i + 1] - e[i] < 1e-4) continue; for (let j = 1; j <= k; j++) out.push(e[i] + (e[i + 1] - e[i]) * j / k); } return out; };
    for (const h of holes) { cutU = [...cutU, h[0], h[2]]; cutV = [...cutV, h[1], h[3]]; } const us = cuts(LU, su, cutU), vs = cuts(LV, sv, cutV), id = new Map(), dead = (a, b) => holes.some(h => a > h[0] && a < h[2] && b > h[1] && b < h[3]);
    const at = (i, j) => { const k = i * 4096 + j; if (id.has(k)) return id.get(k); const a = us[i], b = vs[j], p = [0, 1, 2].map(q => o[q] + U[q] / LU * a + V[q] / LV * b), r = this.vert(...p, ...n, (swap ? b : a) + off[0], (swap ? a : b) + off[1]); id.set(k, r); return r; };
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) { if (dead((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) continue; const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); this.tri(a, b, c, n); this.tri(a, c, d, n); } return this;
  }
  // a box with rounded edges: the edge strips share the corner points of the flat sides, so they shade as round.
  // grain: the axis the wood runs along; rx, ry, rz: leaning about its own middle; skip: sides
  // nobody sees (l r b t k f: left, right, bottom, top, back, front)
  box(cx, cy, cz, w, h, d, { r = 0.012, grain = null, rx = 0, ry = 0, rz = 0, skip = '' } = {}) {
    const H = [w / 2, h / 2, d / 2], R = Math.min(r, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9), id = {}, g = grain ? 'xyz'.indexOf(grain) : H.indexOf(Math.max(...H)), ou = this.rnd() * 5, ov = this.rnd() * 5, E = rx || ry || rz ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)) : null, v = new THREE.Vector3(), t = p => E ? v.set(...p).applyMatrix4(E).toArray() : p;
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const sb of [-1, 1]) for (const sc of [-1, 1]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s * H[a]; p[b] = sb * (H[b] - R); p[c] = sc * (H[c] - R); n[a] = s; const ga = g === a ? b : g, gb = 3 - a - ga, q = t(p), m = t(n); const key = [0, 0, 0]; key[a] = s * 2; key[b] = sb; key[c] = sc; id[key] = this.vert(cx + q[0], cy + q[1], cz + q[2], ...m, p[ga] + ou, p[gb] + ov); } }
    const K = (a, s, o) => { const k = o.slice(); k[a] = s * 2; return id[k]; }, side = 'lrbtkf';
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { if (skip.includes(side[a * 2 + (s > 0 ? 1 : 0)])) continue; const b = (a + 1) % 3, c = (a + 2) % 3, P = (x, y) => { const o = [0, 0, 0]; o[b] = x; o[c] = y; return K(a, s, o); }, n = [0, 0, 0]; n[a] = s; const m = t(n); this.tri(P(-1, -1), P(1, -1), P(1, 1), m); this.tri(P(-1, -1), P(1, 1), P(-1, 1), m); }
    if (R > 0.002) { for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const sa of [-1, 1]) for (const sb of [-1, 1]) { const o = [0, 0, 0]; o[a] = sa; o[b] = sb; const q = z => { const e = o.slice(); e[c] = z; return e; }, m = t(o.slice()); const A0 = K(a, sa, q(-1)), A1 = K(a, sa, q(1)), B0 = K(b, sb, q(-1)), B1 = K(b, sb, q(1)); this.tri(A0, A1, B1, m); this.tri(A0, B1, B0, m); } }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const o = [x, y, z]; this.tri(K(0, x, o), K(1, y, o), K(2, z, o), t(o)); } } return this;
  }
  // from corner to corner
  slab(x0, y0, z0, x1, y1, z1, o) { return this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, o); }
  // upholstery: a box with fat round edges, filled so that it swells
  soft(cx, cy, cz, w, h, d, r, { puff = 0.03, rx = 0, ry = 0, rz = 0, side = puff * 0.5, sag = 0 } = {}) {
    const H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H.map(v => v * 0.98)), E = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)), v = new THREE.Vector3(), ou = this.rnd() * 5, cuts = a => { const l = H[a], o = !puff && !side ? [] : l * 2 > 1.1 ? [-l * 0.45, 0, l * 0.45] : [0]; return [-l, -l + R * 0.4, -l + R, ...o.filter(q => Math.abs(q) < l - R - 0.02), l - R, l - R * 0.4, l].filter((q, i, A) => i === 0 || q - A[i - 1] > 1e-4); };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, B = cuts(b), C = cuts(c); for (const s of [-1, 1]) { const id = []; for (const x of B) for (const y of C) {
      const p = [0, 0, 0]; p[a] = s * H[a]; p[b] = x; p[c] = y; const i = p.map((q, k) => Math.max(-H[k] + R, Math.min(H[k] - R, q))), n = p.map((q, k) => q - i[k]), l = Math.hypot(...n) || 1, m = n.map(q => q / l), q = i.map((e, k) => e + m[k] * R);
      const f = q.map((e, k) => 1 - (e / H[k]) ** 2), k0 = Math.max(0, f[0]), k1 = Math.max(0, f[1]), k2 = Math.max(0, f[2]), up = puff * k0 * k2, sg = q[1] > 0 ? sag * k0 * k2 : 0; const N = m.slice(); if (m[1] !== 0) { N[0] += m[1] * Math.sign(m[1]) * puff * 2 * q[0] / (H[0] * H[0]) * k2; N[2] += m[1] * Math.sign(m[1]) * puff * 2 * q[2] / (H[2] * H[2]) * k0; } q[0] += m[0] * side * k1 * k2; q[2] += m[2] * side * k1 * k0; q[1] += m[1] * up - sg;
      const g = v.set(...q).applyMatrix4(E).toArray(), w2 = v.set(...N).normalize().applyMatrix4(E).toArray(); id.push(this.vert(cx + g[0], cy + g[1], cz + g[2], ...w2, x + ou, y + ou)); }
      const n = [0, 0, 0]; n[a] = s; const o = v.set(...n).applyMatrix4(E).toArray(), m = C.length; for (let i = 0; i < B.length - 1; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j; this.tri(p + id[0], p + m + id[0], p + m + 1 + id[0], o); this.tri(p + id[0], p + m + 1 + id[0], p + 1 + id[0], o); } } } return this;
  }
  // a profile [[radius, height], ...] turned about an upright axis
  turn(x, y, z, prof, seg = 24, hard = false) {
    let v = 0; const rows = []; prof.forEach(([r, h], i) => { const p = prof[Math.max(0, i - 1)], n = prof[Math.min(prof.length - 1, i + 1)], add = (a, b) => { const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1, row = [], flat = Math.abs(dr / l) > 0.6; for (let s = 0; s <= seg; s++) { const t = s / seg * Math.PI * 2; row.push(this.vert(x + Math.cos(t) * r, y + h, z + Math.sin(t) * r, Math.cos(t) * dy / l, -dr / l, Math.sin(t) * dy / l, flat ? Math.cos(t) * r : t * Math.max(r, 0.05), flat ? Math.sin(t) * r : v)); } rows.push(row); }; if (i) v += Math.hypot(r - p[0], h - p[1]); if (hard && i && i < prof.length - 1) { add(p, [r, h]); add([r, h], n); } else add(p, n); });
    for (let i = 0; i < rows.length - 1; i++) { if (hard && i % 2 === 1) continue; for (let s = 0; s < seg; s++) { const [a, b, c, d] = [rows[i][s], rows[i][s + 1], rows[i + 1][s + 1], rows[i + 1][s]]; this.idx.push(a, d, c, a, c, b); } } return this;
  }
  // a round bar through points
  bar(pts, r, seg = 8) {
    const P = pts.map(p => new THREE.Vector3(...p)), T = P.map((p, i) => new THREE.Vector3().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize()), up = Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), rows = []; let L = 0; const s = new THREE.Vector3().crossVectors(up, T[0]).normalize(), t = new THREE.Vector3();
    P.forEach((p, i) => { s.addScaledVector(T[i], -s.dot(T[i])).normalize(); t.crossVectors(T[i], s); if (i) L += p.distanceTo(P[i - 1]); const row = []; for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), N = [s.x * c + t.x * n, s.y * c + t.y * n, s.z * c + t.z * n]; row.push(this.vert(p.x + N[0] * r, p.y + N[1] * r, p.z + N[2] * r, ...N, L, a * r)); } rows.push(row); });
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k + 1], d = rows[i + 1][k]; this.idx.push(a, b, c, a, c, d); }
    for (const [i, e] of [[0, -1], [rows.length - 1, 1]]) { const n = T[i].clone().multiplyScalar(e).toArray(), m = this.vert(...P[i].toArray(), ...n, 0, 0), ring = []; for (let k = 0; k <= seg; k++) { const q = rows[i][k] * 3, [ox, oy, oz, c, sn] = this.o, X = this.pos[q] - ox, Z = this.pos[q + 2] - oz; ring.push(this.vert(X * c - Z * sn, this.pos[q + 1] - oy, X * sn + Z * c, ...n, 0, 0)); } for (let k = 0; k < seg; k++) this.tri(m, ring[k], ring[k + 1], n); } return this;
  }
  // a piece of the print sheet; [x, y, w, h] in its pixels; corner, right, up
  print(o, U, V, n, [x, y, w, h], S = 2048) { const p = (a, b) => [0, 1, 2].map(i => o[i] + U[i] * a + V[i] * b), v = (a, b) => this.vert(...p(a, b), ...n, (x + a * w) / S, (y + (1 - b) * h) / S), i = [v(0, 0), v(1, 0), v(1, 1), v(0, 1)]; this.tri(i[0], i[1], i[2], n); this.tri(i[0], i[2], i[3], n); return this; }
  // tall grass
  tuft(x, y, z, n, h, spread) { for (let i = 0; i < n; i++) { const a = this.rnd() * 6.283, r = Math.sqrt(this.rnd()) * spread * 0.4, l = h * (0.6 + this.rnd() * 0.5), out = 0.18 + this.rnd() * 0.55, w = 0.009 + this.rnd() * 0.009, ca = Math.cos(a), sa = Math.sin(a), bx = x + ca * r, bz = z + sa * r, rows = []; for (let k = 0; k < 3; k++) { const t = k / 2, e = out * l * t * t, yy = y + l * t * (1 - 0.18 * out * t), ww = w * (1 - t * 0.85); rows.push([-1, 1].map(s => this.vert(bx + ca * e - sa * ww * s, yy, bz + sa * e + ca * ww * s, ca * 0.35, 0.9, sa * 0.35, s, t))); } for (let k = 0; k < 2; k++) { const [a0, b0] = rows[k], [a1, b1] = rows[k + 1]; this.idx.push(a0, b0, b1, a0, b1, a1, a0, b1, b0, a0, a1, b1); } } return this; }

  // Light for every corner point: x sky 0..1, y warm lamps, z cool lamps, w under the roof.
  // occ: boxes [x0, y0, z0, x1, y1, z1]; lamps: { x, y, z, i strength, cool, down narrowness, r reach, from: only what lies in front of this z }; under(x, z): is there a roof above
  bake(occ, lamps, under, rays = 26) {
    const n = this.n, out = this.pb = new Float32Array(n * 4), R = 9, dirs = []; for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, a = i * 2.39996; dirs.push([Math.sqrt(u) * Math.cos(a), Math.sqrt(u) * Math.sin(a), Math.sqrt(1 - u)]); }
    const seen = new Map(), near = [], P = this.pos, N = this.nor;
    const hit = (L, ox, oy, oz, dx, dy, dz, tm) => { for (let q = 0; q < L.length; q++) { const b = L[q]; let t0 = 0, t1 = tm; let a = (b[0] - ox) / dx, e = (b[3] - ox) / dx; if (a > e) { const s = a; a = e; e = s; } if (a > t0) t0 = a; if (e < t1) t1 = e; if (t0 > t1) continue; a = (b[1] - oy) / dy; e = (b[4] - oy) / dy; if (a > e) { const s = a; a = e; e = s; } if (a > t0) t0 = a; if (e < t1) t1 = e; if (t0 > t1) continue; a = (b[2] - oz) / dz; e = (b[5] - oz) / dz; if (a > e) { const s = a; a = e; e = s; } if (a > t0) t0 = a; if (e < t1) t1 = e; if (t0 > t1 || t0 <= 1e-4) continue; return true; } return false; };
    const nz = v => Math.abs(v) < 1e-5 ? 1e-5 : v;
    for (let i = 0; i < n; i++) {
      let nx = N[i * 3], ny = N[i * 3 + 1], nzz = N[i * 3 + 2]; const l = Math.hypot(nx, ny, nzz) || 1; nx /= l; ny /= l; nzz /= l; const x = P[i * 3] + nx * 0.025, y = Math.max(P[i * 3 + 1] + ny * 0.025, P[i * 3 + 1] > -0.02 ? 0.02 : -9), z = P[i * 3 + 2] + nzz * 0.025;
      const key = `${Math.round(x * 50)},${Math.round(y * 50)},${Math.round(z * 50)},${Math.round(nx * 4)},${Math.round(ny * 4)},${Math.round(nzz * 4)}`, had = seen.get(key); if (had !== undefined) { out.copyWithin(i * 4, had * 4, had * 4 + 4); continue; } seen.set(key, i);
      near.length = 0; for (const b of occ) if (x > b[0] - R && x < b[3] + R && y > b[1] - R && y < b[4] + R && z > b[2] - R && z < b[5] + R) near.push(b);
      const tx = Math.abs(ny) > 0.9 ? 1 : 0, ty = tx ? 0 : 1; let ax = ty * nzz, ay = -tx * nzz, az = tx * ny - ty * nx; { const q = Math.hypot(ax, ay, az) || 1; ax /= q; ay /= q; az /= q; } const bx = ny * az - nzz * ay, by = nzz * ax - nx * az, bz = nx * ay - ny * ax; let sky = 0;
      for (const d of dirs) { const dx = nz(ax * d[0] + bx * d[1] + nx * d[2]), dy = nz(ay * d[0] + by * d[1] + ny * d[2]), dz = nz(az * d[0] + bz * d[1] + nzz * d[2]); let t = 60, floor = false; if (dy < 0 && y > 0) { const f = -y / dy; if (f < 40) { t = f; floor = true; } } if (hit(near, x, y, z, dx, dy, dz, t)) { sky += under(x, z) ? 0.11 : 0.2; continue; } if (floor) { sky += under(x + dx * t, z + dz * t) ? 0.13 : 0.42; continue; } sky += dy > 0 ? 1 : 0.4; }
      let warm = 0, cool = 0; for (const p of lamps) { const dx = p.x - x, dy = p.y - y, dz = p.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > (p.r || 9) ** 2 || z < p.from) continue; const d = Math.sqrt(d2), nl = (dx * nx + dy * ny + dz * nzz) / d; if (nl <= -0.15) continue; const cone = p.down ? Math.max(0, dy / d) ** p.down : 1; if (cone < 0.01) continue; const e = p.i * cone * Math.max(0.0, nl * 0.87 + 0.13) / (d2 + 0.12); if (e < 0.002 || hit(near, x, y, z, nz(dx / d), nz(dy / d), nz(dz / d), d - 0.08)) continue; if (p.cool) cool += e; else warm += e; }
      const roofed = under(x, z) ? 1 : 0; if (roofed && y < 3.62) warm += ny < -0.7 ? 0.3 : 0.2; out[i * 4] = Math.min(1, sky / rays * (roofed ? 1.7 : 1)); out[i * 4 + 1] = warm; out[i * 4 + 2] = cool; out[i * 4 + 3] = roofed;
    }
    return this;
  }
  geometry() { const g = new THREE.BufferGeometry(), S = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), k)); S('position', this.pos, 3); S('normal', this.nor, 3); S('uv', this.uv, 2); S('pc', this.col, 3); S('pk', this.kd, 4); S('pb', this.pb || new Float32Array(this.n * 4).fill(1), 4); g.setIndex(this.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
