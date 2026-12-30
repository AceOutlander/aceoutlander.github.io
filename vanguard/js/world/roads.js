// The road network the traffic drives on: one-way links between intersections, their lanes and kerb-side parking,
// the curves through each intersection, and the traffic signals. Built from the city plan, so it always matches the
// painted lines (see ground.js: 2.3 m parking lane, equal driving lanes, stop line 5.2 m before the corner).
import { AVE_HALF, ST_HALF } from './city.js';

const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const LEFT = { n: 'w', w: 's', s: 'e', e: 'n' }, RIGHT = { n: 'e', e: 's', s: 'w', w: 'n' }, BACK = { n: 's', s: 'n', e: 'w', w: 'e' };
export const PARK_W = 2.3, STOP_BACK = 5.5;
export const SIGNAL = { green: [19, 17], yellow: 3.2, clear: 1.8 };           // seconds: avenues, streets
const CYCLE = SIGNAL.green[0] + SIGNAL.green[1] + 2 * (SIGNAL.yellow + SIGNAL.clear);

export class RoadNet {
  constructor(city) {
    this.nodes = []; this.links = []; this._paths = new Map();
    const at = {};
    for (const n of city.nodes) this.nodes.push(at[n.i + ',' + n.j] = { id: this.nodes.length, i: n.i, j: n.j, x: n.x, z: n.z, hx: AVE_HALF, hz: ST_HALF, out: {}, in: {}, box: [], phase: ((n.j - 7) * 7.1 + n.i * 13.7 + CYCLE * 4) % CYCLE });
    const add = (dir, a, b, x0, z0, x1, z1, half, lanes, parking, outer) => {
      const [dx, dz] = DIR[dir], len = Math.abs(x1 - x0) + Math.abs(z1 - z0), lw = (half - PARK_W - 0.25) / lanes;
      const l = { id: this.links.length, dir, axis: dir === 'n' || dir === 's' ? 0 : 1, a, b, x0, z0, dx, dz, rx: -dz, rz: dx, len, half, lw, parking, outer, lanes: [], cx: (x0 + x1) / 2, cz: (z0 + z1) / 2,
        v: lanes > 1 ? 13.4 : 9.8 };
      for (let k = 0; k < lanes; k++) l.lanes.push({ link: l, k, off: lw * (k + 0.5), cars: [] });
      this.links.push(l); if (a) a.out[dir] = l; if (b) b.in[dir] = l;
      return l;
    };
    const both = (d, a, b, x0, z0, x1, z1, half, lanes, parking, outer) => [add(d, a, b, x0, z0, x1, z1, half, lanes, parking, outer), add(BACK[d], b, a, x1, z1, x0, z0, half, lanes, parking, outer)];
    const nd = k => k && at[k[0] + ',' + k[1]];
    for (const r of city.roads) {
      const d = r.axis ? (r.x1 > r.x0 ? 'e' : 'w') : (r.z1 > r.z0 ? 's' : 'n');
      if (r.h) { this.ramp = r; const [l, m] = both(d, nd(r.a), nd(r.b), r.x0, r.z0, r.x1, r.z1, r.half, r.lanes, false, true); l.h = r.h; m.h = s => r.h(l.len - s); l.v = m.v = 20; continue; }
      const L2 = both(d, nd(r.a), nd(r.b), r.x0, r.z0, r.x1, r.z1, r.axis ? ST_HALF : AVE_HALF, r.axis ? 1 : 2, !r.outer && !r.through, !!r.outer); if (r.through) for (const l of L2) l.v = 21;
    }
    // links by place, for whoever needs the ones near him
    this.cells = new Map(); for (const l of this.links) for (let t = 0; t <= 1; t += 60 / Math.max(60, l.len)) { const k = this._key(l.x0 + l.dx * l.len * t, l.z0 + l.dz * l.len * t); let c = this.cells.get(k); if (!c) this.cells.set(k, c = new Set()); c.add(l); }
    this.nodeCells = new Map(); for (const n of this.nodes) { const k = this._key(n.x, n.z); if (!this.nodeCells.has(k)) this.nodeCells.set(k, []); this.nodeCells.get(k).push(n); }
  }

  // Signal for traffic on an axis (0 avenues, 1 streets) at a node: { c: 'g' | 'y' | 'r', left: seconds in this state, t: seconds since it began }
  signal(node, axis, time, out = {}) {
    let t = (time + node.phase) % CYCLE; const [g0, g1] = SIGNAL.green, y = SIGNAL.yellow, c = SIGNAL.clear;
    if (axis === 1) t = (t - (g0 + y + c) + CYCLE) % CYCLE;
    const g = axis === 0 ? g0 : g1;
    if (t < g) { out.c = 'g'; out.left = g - t; out.t = t; } else if (t < g + y) { out.c = 'y'; out.left = g + y - t; out.t = t - g; } else { out.c = 'r'; out.left = CYCLE - t; out.t = t - g - y; }
    return out;
  }
  // May somebody on foot start across the road that runs along `axis`? (they walk with the traffic of the other one)
  walkOpen(node, axis, time) { const s = this.signal(node, 1 - axis, time, this._sg || (this._sg = {})); return s.c === 'g' && s.t < (axis === 0 ? 5 : 11); }
  _key(x, z) { return Math.floor(x / 160) * 4096 + Math.floor(z / 160); }
  linksNear(x, z, r, out = new Set()) { out.clear(); for (let i = Math.floor((x - r) / 160); i <= Math.floor((x + r) / 160); i++) for (let j = Math.floor((z - r) / 160); j <= Math.floor((z + r) / 160); j++) { const c = this.cells.get(i * 4096 + j); if (c) for (const l of c) out.add(l); } return out; }
  _around(x, z) { const i = Math.floor(x / 160), j = Math.floor(z / 160), o = this._ar || (this._ar = []); o.length = 0; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const c = this.nodeCells.get(a * 4096 + b); if (c) for (const n of c) o.push(n); } return o.length ? o : this.nodes; }
  nodeNear(x, z) { let b = null, bd = 1e9; for (const n of this._around(x, z)) { const d = Math.abs(n.x - x) + Math.abs(n.z - z); if (d < bd) { bd = d; b = n; } } return b; }

  // Point on a link's lane: s metres from its start, `lat` metres right of the centre line.
  point(l, s, lat, out) { out.x = l.x0 + l.dx * s + l.rx * lat; out.z = l.z0 + l.dz * s + l.rz * lat; return out; }

  // The ways on from a link: { turn: 'straight' | 'left' | 'right', link }
  exits(l) {
    if (l.exits) return l.exits;
    const n = l.b, r = [];
    if (n) for (const [turn, d] of [['straight', l.dir], ['left', LEFT[l.dir]], ['right', RIGHT[l.dir]]]) if (n.out[d]) r.push({ turn, link: n.out[d] });
    return l.exits = r;
  }

  // The curve through an intersection from one lane to another, as evenly spaced points.
  path(l, lane, m, mlane, turn) {
    const key = l.id * 64 + lane * 8 + mlane + m.id * 65536;
    let p = this._paths.get(key); if (p) return p;
    const a = this.point(l, l.len, l.lanes[lane].off, {}), b = this.point(m, 0, m.lanes[mlane].off, {});
    const c = l.axis === m.axis ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : (l.axis === 0 ? { x: a.x, z: b.z } : { x: b.x, z: a.z });
    const raw = [], N = 40, k = 0.62;                                     // a cubic that stays straight at both ends
    const c1 = { x: a.x + (c.x - a.x) * k, z: a.z + (c.z - a.z) * k }, c2 = { x: b.x + (c.x - b.x) * k, z: b.z + (c.z - b.z) * k };
    for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; raw.push([u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x, u * u * u * a.z + 3 * u * u * t * c1.z + 3 * u * t * t * c2.z + t * t * t * b.z]); }
    const cum = [0]; for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    p = { path: true, node: l.b, from: l, to: m, mlane, turn, pts: raw, cum, len: cum[N], cars: [], v: turn === 'straight' ? l.v : turn === 'left' ? 6.4 : 4.6 };
    this._paths.set(key, p); return p;
  }
  onPath(p, s, out) {
    s = Math.max(0, Math.min(p.len, s)); let i = Math.min(p.pts.length - 2, Math.floor(s / p.len * (p.pts.length - 1)));
    while (i > 0 && p.cum[i] > s) i--; while (i < p.pts.length - 2 && p.cum[i + 1] < s) i++;
    const f = (s - p.cum[i]) / Math.max(1e-4, p.cum[i + 1] - p.cum[i]), a = p.pts[i], b = p.pts[i + 1];
    out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f; return out;
  }
}
