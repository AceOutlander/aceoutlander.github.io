// The Bay Bridge: a suspension bridge from the waterfront drive to Wren Head. Road, trusses, towers, cables, lamps.
import { Kit } from './kit.js';
import { BRIDGE, bridgeHeight, AVE_HALF } from './city.js';

export function buildBridge(city, scene, mat) {
  const z = city.zs[BRIDGE.row], x0 = city.xs[0] - AVE_HALF, half = BRIDGE.half, W = half + 2.1, L = BRIDGE.len, [T1, T2] = BRIDGE.towers, X = s => x0 - s, H = bridgeHeight, steel = [0.33, 0.12, 0.075], dark = [0.055, 0.055, 0.06], top = BRIDGE.towerH, meshes = [], solids = [];
  const flush = (k, n) => { const m = k.mesh(mat, n); if (m) { scene.add(m); meshes.push(m); } };
  // the road and its kerbs, in pieces so what is out of sight is not drawn
  for (let a = 0; a < L; a += 400) {
    const k = new Kit(); for (let s = a; s < Math.min(L, a + 400); s += 10) {
      const e = Math.min(L, s + 10), ha = H(s) + 0.02, hb = H(e) + 0.02, A = X(s), B = X(e), dk = s > 40;
      k.paint(dark, 0, 0.92).quad([B, hb, z + half], [A, ha, z + half], [A, ha, z - half], [B, hb, z - half]);
      k.paint([0.55, 0.54, 0.5], 0, 0.7); for (const y of [-0.16, 0.16]) k.quad([B, hb + 0.012, z + y + 0.06], [A, ha + 0.012, z + y + 0.06], [A, ha + 0.012, z + y - 0.06], [B, hb + 0.012, z + y - 0.06]); if ((s / 10) % 2 === 0) for (const y of [-4.1, 4.1]) k.quad([B + 4, hb + 0.012, z + y + 0.07], [A, ha + 0.012, z + y + 0.07], [A, ha + 0.012, z + y - 0.07], [B + 4, hb + 0.012, z + y - 0.07]);
      if (s < 20) continue;                                                             // it leaves the promenade before the parapets start
      for (const q of [-1, 1]) {
        const z0 = z + q * half, z1 = z + q * W; k.paint([0.34, 0.33, 0.31], 1, 0.9);                                             // footway and parapet
        k.quad(...(q > 0 ? [[B, hb + 0.2, z1], [A, ha + 0.2, z1], [A, ha + 0.2, z0], [B, hb + 0.2, z0]] : [[B, hb + 0.2, z0], [A, ha + 0.2, z0], [A, ha + 0.2, z1], [B, hb + 0.2, z1]])); q > 0 ? k.quad([A, ha - 0.05, z0], [B, hb - 0.05, z0], [B, hb + 0.2, z0], [A, ha + 0.2, z0]) : k.quad([B, hb - 0.05, z0], [A, ha - 0.05, z0], [A, ha + 0.2, z0], [B, hb + 0.2, z0]);
        k.paint(steel, 0, 0.5, 0.2); k.beam([A, ha + 1.3, z1], [B, hb + 1.3, z1], 0.1); k.beam([A, ha + 0.75, z1], [B, hb + 0.75, z1], 0.06); for (let t = 0; t < 1; t += 0.2) k.beam([A + (B - A) * t, ha + (hb - ha) * t + 0.2, z1], [A + (B - A) * t, ha + (hb - ha) * t + 1.3, z1], 0.06);
        // truss under the edge
        if (dk) { k.beam([A, ha - 0.5, z1], [B, hb - 0.5, z1], 0.7, 0.9); k.beam([A, ha - 5.2, z1], [B, hb - 5.2, z1], 0.55, 0.6); k.beam([A, ha - 0.5, z1], [A, ha - 5.2, z1], 0.35); k.beam([A, ha - 5.2, z1], [(A + B) / 2, (ha + hb) / 2 - 0.5, z1], 0.3); k.beam([(A + B) / 2, (ha + hb) / 2 - 0.5, z1], [B, hb - 5.2, z1], 0.3); }
      }
      k.paint([0.16, 0.07, 0.05], 0, 0.7); if (dk) { k.quad([A, ha - 0.35, z + W], [B, hb - 0.35, z + W], [B, hb - 0.35, z - W], [A, ha - 0.35, z - W]); k.beam([A, ha - 1.1, z - W], [A, ha - 1.1, z + W], 0.5, 1.4); k.beam([A, ha - 5.2, z - W], [A, ha - 5.2, z + W], 0.4); }
      solids.push([B - 0.01, Math.min(ha, hb) - 1, z - W - 0.2, A, Math.min(ha, hb) + 0.02, z + W + 0.2]);
    }
    // piers under the approach
    for (let s = a; s < a + 400; s += 66) if (s > 90 && (s < T1 - 60 || s > T2 + 60) && s < L - 30) { k.paint([0.32, 0.31, 0.29], 1, 0.9); const y = H(s) - 5.4; if (y > 2) { for (const q of [-1, 1]) k.box(X(s) - 1.6, -14, z + q * 6.6 - 1.7, X(s) + 1.6, y, z + q * 6.6 + 1.7, 'u'); k.box(X(s) - 1.9, y - 1.8, z - W, X(s) + 1.9, y, z + W, 'u'); solids.push([X(s) - 1.6, -14, z - 8.3, X(s) + 1.6, y, z + 8.3]); } }
    flush(k, 'bridge_road');
  }
  // towers: two legs that step in as they rise, tied by crossed frames
  for (const s of [T1, T2]) {
    const k = new Kit(), x = X(s); k.paint([0.34, 0.33, 0.31], 1, 0.9).box(x - 9, -16, z - 18, x + 9, 5, z + 18, 'u'); k.box(x - 10.5, -16, z - 19.5, x + 10.5, 2.2, z + 19.5, 'u'); solids.push([x - 9, -16, z - 18, x + 9, 5, z + 18]);
    k.paint(steel, 0, 0.5, 0.2); const legs = [[5, 60, 3.1], [60, 108, 2.7], [108, top, 2.3]]; for (const q of [-1, 1]) for (const [a, b, r] of legs) { const c = z + q * (W + 1.6); k.box(x - r, a, c - r * 0.72, x + r, b, c + r * 0.72, 'u'); for (const e of [-1, 1]) k.box(x + e * r * 0.45 - 0.35, a, c - r * 0.72 - 0.16, x + e * r * 0.45 + 0.35, b, c + r * 0.72 + 0.16, 'tu'); solids.push([x - r, a, c - r, x + r, b, c + r]); }
    for (const y of [24, 60, 108, top - 3]) { k.box(x - 2.4, y - 3, z - W - 1, x + 2.4, y + 1.6, z + W + 1); k.box(x - 2.0, y - 4.4, z - W * 0.55, x + 2.0, y - 3, z + W * 0.55, 't'); } for (const [a, b] of [[62, 104], [110, top - 7]]) { k.beam([x, a, z - W], [x, b, z + W], 1.5); k.beam([x, a, z + W], [x, b, z - W], 1.5); } solids.push([x - 2.4, top - 6, z - W, x + 2.4, top, z + W]);
    k.paint([0.55, 0.06, 0.04], 6).cyl(x, z + W + 1.6, 0.5, top + 1.2, top + 2, 8); k.cyl(x, z - W - 1.6, 0.5, top + 1.2, top + 2, 8); flush(k, 'bridge_tower');
  }
  // the cables hang in a parabola between the towers and run straight-ish to the ends, a hanger every ten metres
  const mid = (T1 + T2) / 2, low = H(mid) + 4, sag = s => low + (top - low) * ((s - mid) / ((T2 - T1) / 2)) ** 2, E1 = T1 - 380, E2 = L - 14, side = (s, t, e) => { const u = (s - t) / (e - t), d = H(e) + 1.2; return top + (d - top) * u - 34 * u * (1 - u); }, cab = s => s < T1 ? side(s, T1, E1) : s > T2 ? side(s, T2, E2) : sag(s);
  for (let a = E1; a < E2; a += 480) {
    const k = new Kit(); k.paint(steel, 0, 0.5, 0.2); for (const q of [-1, 1]) { const c = z + q * (W + 0.55); for (let s = a; s < Math.min(E2, a + 480); s += 10) { const e = Math.min(E2, s + 10); k.beam([X(s), cab(s), c], [X(e), cab(e), c], 0.86); const y = H(s) - 0.2; if (cab(s) - y > 2 && Math.abs(s - T1) > 5 && Math.abs(s - T2) > 5) k.beam([X(s), y, c], [X(s), cab(s), c], 0.13); } }
    flush(k, 'bridge_cable');
  }
  const lamps = []; for (let s = 50; s < L; s += 40) for (const q of [-1, 1]) lamps.push([X(s), H(s) + 0.2, z + q * (W - 0.5), q > 0 ? Math.PI : 0]);
  return { z, x0, W, solids, lamps, meshes, X, deck: x => { const s = x0 - x; return s > 0 && s < L ? H(s) : null; }, cable: cab };
}
