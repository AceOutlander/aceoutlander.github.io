// A way on foot between two points on the ground, round walls and parked cars. Metre squares, A*, then the corners cut.
const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
export function findWay(app, ax, az, bx, bz) {
  const S = app.solids, dist = Math.hypot(bx - ax, bz - az), s = dist > 70 ? 2 : 1, cars = app.traffic.cars.filter(c => !c.dead && c.y < 2 && (c.v || 0) < 0.6 && Math.hypot(c.x - (ax + bx) / 2, c.z - (az + bz) / 2) < dist / 2 + 34), memo = new Map(), lim = dist + 56;
  const wall = (x, z) => { const y = S.groundAt(x, z) + 1; for (const [i, j] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) if (S.boxAt(x + i, y, z + j)) return true; for (const c of cars) { const dx = x - c.x, dz = z - c.z, f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), l = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw); if (f > c.z0 - 0.3 && f < c.z1 + 0.3 && Math.abs(l) < c.hw + 0.3) return true; } return false; };
  const K = (i, j) => (i + 2048) * 4096 + j + 2048, bad = (i, j) => { const k = K(i, j); let v = memo.get(k); if (v === undefined) { const x = ax + i * s, z = az + j * s; v = Math.hypot(x - ax, z - az) + Math.hypot(x - bx, z - bz) > lim || (Math.hypot(x - bx, z - bz) > 1 && Math.hypot(x - ax, z - az) > 1 && wall(x, z)); memo.set(k, v); } return v; };
  const line = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(l / 0.5); for (let i = 1; i < n; i++) { const x = p.x + (q.x - p.x) * i / n, z = p.z + (q.z - p.z) * i / n; if (Math.hypot(x - bx, z - bz) > 0.8 && Math.hypot(x - ax, z - az) > 0.8 && wall(x, z)) return false; } return true; };
  const a = { x: ax, z: az }, b = { x: bx, z: bz }; if (line(a, b)) return [b];
  const gi = Math.round((bx - ax) / s), gj = Math.round((bz - az) / s), g = new Map([[K(0, 0), 0]]), from = new Map(), heap = [[0, 0, 0]], shut = new Set();
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  let n = 0; while (heap.length && n++ < 9000) {
    const [, i, j] = pop(), k = K(i, j); if (shut.has(k)) continue; shut.add(k);
    if (i === gi && j === gj) { const pts = [b]; let q = from.get(k); while (q) { pts.unshift({ x: ax + q[0] * s, z: az + q[1] * s }); q = from.get(K(q[0], q[1])); } const out = []; let c = pts[0], m = 0; while (m < pts.length - 1) { let e = pts.length - 1; while (e > m + 1 && !line(c, pts[e])) e--; out.push(pts[e]); c = pts[e]; m = e; } return out; }
    for (const [x, z, w] of N8) { const u = i + x, v = j + z, q = K(u, v); if (shut.has(q) || bad(u, v)) continue; const c = g.get(k) + w; if (c < (g.get(q) ?? 1e9)) { g.set(q, c); from.set(q, [i, j]); push([c + Math.hypot(gi - u, gj - v), u, v]); } }
  }
  return null;
}
