// What turns the plain wall boxes of Ashby Fields into houses: tiled roofs, porches, doors, garages, chimneys, drives,
// hedges and fences. One mesh per part of town; each house remembers its corners, so it can come down.
import { Kit } from './kit.js';
import { SIDEWALK } from './city.js';
import { CURB_H } from './ground.js';
import { Groups } from './made.js';

const TILES = [0x4a3a34, 0x5a3a2e, 0x3c3f45, 0x4f4a42, 0x33353a], DOORS = [0x7a1f1a, 0x1f3d5c, 0x23472f, 0x3a2a20, 0xb8892e, 0x20262c];

// roof over a w x d box with its eaves at height y; axis 0: the ridge runs along x
export function roof(k, w, d, y, rise, axis, hip, wall, tile, over = 0.55) {
  const W = (axis ? d : w) / 2, D = (axis ? w : d) / 2, o = over, slope = rise / D, e = y - o * slope, h = y + rise, P = axis ? (x, yy, z) => [z, yy, -x] : (x, yy, z) => [x, yy, z], t = 0.16, X = W + (hip ? o : o * 0.8), r = hip ? W - D * 0.75 : X;
  k.paint(tile, 3, 0.85);
  for (const s of [1, -1]) { const q = [P(-X * s, e + t, (D + o) * s), P(X * s, e + t, (D + o) * s), P(r * s, h + t, 0), P(-r * s, h + t, 0)]; k.quad(...q); }
  if (hip) for (const s of [1, -1]) k.tri(P(X * s, e + t, (D + o) * s), P(X * s, e + t, -(D + o) * s), P(r * s, h + t, 0));
  k.paint([0.7, 0.69, 0.66], 0, 0.6);                                                    // fascia and soffit
  for (const s of [1, -1]) { k.quad(P(-X * s, e - 0.05, (D + o) * s), P(X * s, e - 0.05, (D + o) * s), P(X * s, e + t, (D + o) * s), P(-X * s, e + t, (D + o) * s)); k.quad(P(-X, e - 0.05, s > 0 ? D : -D - o), P(X, e - 0.05, s > 0 ? D : -D - o), P(X, e - 0.05, s > 0 ? D + o : -D), P(-X, e - 0.05, s > 0 ? D + o : -D)); }
  if (hip) for (const s of [1, -1]) k.quad(P(X * s, e - 0.05, (D + o) * s), P(X * s, e - 0.05, -(D + o) * s), P(X * s, e + t, -(D + o) * s), P(X * s, e + t, (D + o) * s));
  else {
    for (const s of [1, -1]) for (const z of [1, -1]) { const a = P(X * s, e - 0.05, (D + o) * z), b = P(X * s, h - 0.05, 0), c = P(X * s, h + t, 0), f = P(X * s, e + t, (D + o) * z); s * z > 0 ? k.quad(a, b, c, f) : k.quad(b, a, f, c); }
    k.paint(wall, 1, 0.9); for (const s of [1, -1]) k.tri(P(W * s, y, D * s), P(W * s, y, -D * s), P(W * s, h, 0));
  }
}

export function buildHouses(city, rng, mat, scene, yards, add, made) {
  /* what one meets at eye height comes from Blender (world/made.js) near him; far holds the plain shapes it takes over from */
  const kits = new Map(), quarters = new Map(), GP = new Groups(), F = { x: 0, y: 0, z: 0, yaw: 0 }; const put = (id, x, y, z = 0, w = 1, h = 1) => { const c = Math.cos(F.yaw), s = Math.sin(F.yaw); GP.add(id, [F.x + x * c + z * s, F.y + y, F.z - x * s + z * c, F.yaw, 1, w, h]); };
  for (const h of city.houses) {
    const b = h.b, key = Math.floor(b.x / 1400) + ',' + Math.floor(b.z / 1400); let k = kits.get(key); if (!k) kits.set(key, k = new Kit()); const from = k.n, qk = Math.floor(b.x / 460) + ',' + Math.floor(b.z / 460); let q = quarters.get(qk); if (!q) quarters.set(qk, q = { far: new Kit() }); const far = q.far, from2 = far.n; GP.open(far, b); const at = (x, yy, z, yaw) => { k.at(x, yy, z, yaw); far.at(x, yy, z, yaw); F.x = x; F.y = yy; F.z = z; F.yaw = yaw; }, y = b.height - b.parapet, wt = b.wallTint.map((v, i) => v * [0.24, 0.22, 0.19][i]), wall = b.st.wall === 'brick' ? b.wallTint.map((v, i) => v * [0.14, 0.09, 0.075][i]) : wt, trim = [0.72, 0.71, 0.68];
    at(b.x, b.base, b.z, h.face === 0 ? 0 : Math.PI); const w = b.w, d = b.d, f = d / 2;                       // +z is the street side
    roof(k, w, d, y, h.rise, h.axis, h.hip, wall, TILES[h.tone]);
    far.paint([0.2, 0.11, 0.08], 1, 0.9); { const cx = w * 0.28 * (h.left ? 1 : -1), cz = -d * 0.12; { const hr = h.rise * Math.max(0, 1 - Math.abs(h.axis ? cx : cz) / ((h.axis ? w : d) / 2)), c0 = y + h.rise - 0.25; put('q_chim', cx, c0, cz); for (let c1 = c0 - 0.9; c1 > y + hr - 0.1; c1 -= 1.2) put('q_chims', cx, c1 - 1.2, cz); } far.box(cx - 0.35, y - 0.3, cz - 0.3, cx + 0.35, y + h.rise + 0.9, cz + 0.3, 'u'); far.paint([0.3, 0.14, 0.08], 0, 0.9); for (const s of [-0.16, 0.16]) far.cyl(cx + s, cz, 0.09, y + h.rise + 0.9, y + h.rise + 1.2, 8); }
    // front door with its frame and steps, porch over it
    const dx = (h.left ? -1 : 1) * w * 0.2, g = 0.42; put('q_hdoor_' + 'abcdef'[h.door], dx, 0, f); far.paint(trim, 0, 0.5).box(dx - 0.66, 0, f - 0.02, dx + 0.66, 2.5 + g, f + 0.07, 'b'); far.paint(DOORS[h.door], 0, 0.35).box(dx - 0.5, g, f, dx + 0.5, 2.1 + g, f + 0.1, 'bu'); far.paint([0.1, 0.12, 0.13], 4).box(dx - 0.3, 1.35 + g, f + 0.05, dx + 0.3, 1.9 + g, f + 0.112, 'blrtu'); far.paint([0.6, 0.5, 0.25], 0, 0.3, 0.9).box(dx + 0.36, 1.0 + g, f + 0.1, dx + 0.41, 1.12 + g, f + 0.15);
    const pw = h.porch ? Math.min(w - 1, 4.6) : 1.9, px = h.porch ? Math.max(-w / 2 + pw / 2 + 0.2, Math.min(w / 2 - pw / 2 - 0.2, dx)) : dx, pd = h.porch ? 2 : 1.1; put(h.porch ? 'q_porch' : 'q_porchs', px, 0, f, h.porch ? pw / 4.6 : 1); put('q_hstep', dx, 0, f + pd); far.paint([0.36, 0.35, 0.33], 1, 0.9).box(px - pw / 2, 0, f, px + pw / 2, g, f + pd, 'bu'); far.box(dx - 0.75, 0, f + pd, dx + 0.75, g * 0.5, f + pd + 0.32, 'bu');
    far.paint(trim, 0, 0.55); if (h.porch) { for (const s of [-1, 1]) { far.box(px + s * (pw / 2 - 0.14) - 0.07, g, f + pd - 0.24, px + s * (pw / 2 - 0.14) + 0.07, 2.72, f + pd - 0.1, 'u'); const a = s < 0 ? px - pw / 2 + 0.1 : dx + 0.85, e = s < 0 ? dx - 0.85 : px + pw / 2 - 0.1; if (e - a > 0.3) { const n = Math.max(1, Math.round(e - a)); for (let i = 0; i < n; i++) put('q_hrail', a + (i + 0.5) * (e - a) / n, g, f + pd - 0.17, (e - a) / n); far.box(a, g + 0.85, f + pd - 0.2, e, g + 0.92, f + pd - 0.13); for (let x = a + 0.08; x < e; x += 0.17) far.box(x, g + 0.08, f + pd - 0.185, x + 0.035, g + 0.86, f + pd - 0.15, 'tu'); } } }
    { const o = 0.25, a = px - pw / 2 - o, e = px + pw / 2 + o, z1 = f + pd + 0.2; far.paint(TILES[h.tone], 3, 0.85).quad([a, 2.78, z1], [e, 2.78, z1], [e, 3.3, f], [a, 3.3, f]); far.paint(trim, 0, 0.55).box(a, 2.62, f, e, 2.79, z1, 'bt'); far.tri([e, 2.78, z1], [e, 2.78, f], [e, 3.3, f]); far.tri([a, 2.78, f], [a, 2.78, z1], [a, 3.3, f]); }
    if (h.hill) { k.paint([0.34, 0.33, 0.3], 1, 0.9).box(-w / 2 - 0.05, b.foot - b.base - 1.5, -d / 2 - 0.05, w / 2 + 0.05, 0.02, d / 2 + 0.05, 'tu'); if (pd > 0) k.box(px - pw / 2, b.foot - b.base - 1.5, f, px + pw / 2, 0.02, f + pd, 'btu'); (b.parts || (b.parts = [])).push([k, from, k.n - from], [far, from2, far.n - from2]); continue; }
    (b.parts || (b.parts = [])).push([k, from, k.n - from], [far, from2, far.n - from2]); const gaz = h.front - h.dir * 0.4, x0 = h.drive - 1.45, x1 = h.drive + 1.45, near = h.dir > 0 ? h.blk.z1 : h.blk.z0;
    // the drive, over the pavement to the road, and a garage at the end of it
    const zb = b.z + h.dir * (d / 2 - 1.2); yards.quad('path', x0, Math.min(zb, near), x1, Math.max(zb, near), CURB_H + 0.045); yards.quad('path', b.x + dx * (h.face === 0 ? 1 : -1) - 0.6, Math.min(b.z + h.dir * (d / 2 + pd), h.front), b.x + dx * (h.face === 0 ? 1 : -1) + 0.6, Math.max(b.z + h.dir * (d / 2 + pd), h.front), CURB_H + 0.045); void gaz;
    if (h.garage) {
      const n0 = k.n, gw = 3.1, gd = 5.6; const n1 = far.n; at(h.drive, 0, b.z + h.dir * (d / 2 - 1.2 - gd / 2), h.face === 0 ? 0 : Math.PI); k.paint(wall, 1, 0.9).box(-gw / 2, 0, -gd / 2, gw / 2, 2.5, gd / 2, 'tu'); roof(k, gw, gd, 2.5, 1.1, 1, false, wall, TILES[h.tone], 0.25); GP.open(far, b); put(h.door % 2 ? 'q_gdoor_a' : 'q_gdoor_b', 0, CURB_H, gd / 2); far.paint(trim, 5, 0.5).box(-1.25, CURB_H, gd / 2, 1.25, 2.2, gd / 2 + 0.05, 'bu'); b.parts.push([k, n0, k.n - n0], [far, n1, far.n - n1]); h.gbox = [h.drive, b.z + h.dir * (d / 2 - 1.2 - gd / 2), gw, gd];
    }
    // the garden: a tree or two, a hedge or a fence towards the neighbours and the lane between the back gardens
    const n0 = k.n; at(0, 0, 0, 0); const [pa, pb] = h.plot, back = h.mid; if (h.fence) { const gx = b.x + dx * (h.face === 0 ? 1 : -1), G = [[h.drive - 1.6, h.drive + 1.6], [gx - 0.75, gx + 0.75]].sort((p, q) => p[0] - q[0]); let xa = pa + 0.2; GP.open(far); for (const [u, v] of [...G, [pb - 0.2, 1e9]]) { const xb = Math.min(u, pb - 0.2); if (xb - xa > 0.7) { const n = Math.max(1, Math.round((xb - xa) / 2)); F.yaw = h.dir > 0 ? 0 : Math.PI; for (let i = 0; i < n; i++) { F.x = xa + (i + 0.5) * (xb - xa) / n; F.z = h.front; put('q_picket', 0, CURB_H, 0, (xb - xa) / n / 2); } } xa = Math.max(xa, v); } F.x = gx + 1.05; F.z = h.front + h.dir * 0.25; put('q_mailbox', 0, CURB_H, 0); far.paint([0.72, 0.71, 0.68], 0, 0.6); for (let x = pa + 0.2; x < pb - 0.2; x += 0.19) if (Math.abs(x - h.drive) > 1.6 && Math.abs(x - b.x - dx * (h.face === 0 ? 1 : -1)) > 0.75) far.box(x, 0.1, h.front - 0.012, x + 0.09, 1.0, h.front + 0.012, 'u'); }
    k.paint([0.3, 0.22, 0.14], 5, 0.9); const z0 = Math.min(b.z - h.dir * (d / 2 - 0.5), back), z1 = Math.max(b.z - h.dir * (d / 2 - 0.5), back); k.box(pb - 0.05, 0.05, z0, pb + 0.03, 1.8, z1, 'u'); if (h.dir > 0) k.box(pa, 0.05, back - 0.04, pb, 1.8, back + 0.04, 'u'); void n0;
    const T = (x, z, sp, s) => add('tree_' + sp + '_' + 'abc'[Math.floor(rng() * 3)], x, CURB_H, z, rng() * 6.283, { scale: s }); if (rng() < 0.75) T(pa + 2 + rng() * (pb - pa - 4), back + h.dir * (2.4 + rng() * 5), rng() < 0.5 ? 'street' : 'orn', 0.55 + rng() * 0.4); if (rng() < 0.4) T(b.x + (h.left ? 1 : -1) * (b.w * 0.15), h.front - h.dir * 2.6, 'orn', 0.6 + rng() * 0.35);
    h.shrubs = []; for (let n = Math.floor(2 + rng() * 4); n > 0; n--) { const sx = (rng() - 0.5) * w * 0.9; if (Math.abs(sx - dx) > pw / 2 + 0.4) h.shrubs.push([b.x + sx * (h.face === 0 ? 1 : -1), b.z + h.dir * (d / 2 + 0.55)]); }
  }
  GP.close(); for (const q of quarters.values()) { const m = q.far.mesh(mat, 'houses far'); if (m) { scene.add(m); q.far.geo = m.geometry; } }
  made?.take(GP.all, { near: id => /chim/.test(id) ? [12, 28, 999] : id === 'q_picket' ? [8, 20, 999] : [11, 26, 999], reach: () => 55, shade: id => /porch|chim$|hdoor/.test(id) ? 55 : 0 });
  for (const k of kits.values()) { const m = k.mesh(mat, 'houses'); scene.add(m); k.geo = m.geometry; } for (const h of city.houses) for (const p of h.b.parts) p[0] = p[0].geo || p[0];
  void SIDEWALK;
}
