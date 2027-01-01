// Street level: which shop goes where, and the shape of every shopfront and of the room behind it.
// A wall face is cut into units with piers between them. The wall itself leaves the openings free (Buildings.build);
// this file fills them with frames, glass, doors, signs, awnings and lights, and builds the rooms.
import * as THREE from 'three/webgpu';
import { bigStores } from './bigstores.js';
import { SHOPS, LOBBIES, fasciaUV, decalUV, bladeCell, DECAL, lin } from '../gfx/shopsigns.js';
import { lookOf, lamps, cellOf, layoutsOf, stylesOf, FINISH } from './rooms.js';

export const FY = 0.15, GLASS = 0.16;             // sidewalk level; how far the glass sits behind the wall
const PI = Math.PI;
const KIND = { PLAIN: 0, SIGN: 1, CLOTH: 2, TILE: 3, WOOD: 4, LAMP: 5, SHUTTER: 6, VINYL: 7 };
const METALS = { black: [[0.022, 0.022, 0.024], 0.42, 0.6], alu: [[0.52, 0.53, 0.54], 0.34, 0.9], bronze: [[0.2, 0.13, 0.075], 0.36, 0.85], chrome: [[0.72, 0.73, 0.74], 0.13, 1], white: [[0.68, 0.68, 0.66], 0.45, 0] };

// ---------------------------------------------------------------- the plan

export function planShops(city, rng) {
  const units = [], B = city.buildings, bag = [], order = ['market', 'cafe', 'clothes', 'tech', 'bank', 'diner', 'books', 'florist', 'barber', 'laundry', 'shoes', 'bakery', 'market_b', 'clothes_b', 'cafe', 'market', 'clothes', 'tech', 'diner'], used = {};
  const next = W => {
    for (let k = 0; k < bag.length; k++) if ((bag[k] !== 'bank' && bag[k] !== 'diner') || W > 7) return bag.splice(k, 1)[0];
    const n = order.slice(); for (let i = n.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [n[i], n[j]] = [n[j], n[i]]; } bag.push(...n); return bag.shift();
  };
  const nameFor = kind => { const L = SHOPS.map((s, i) => [s, i]).filter(([s]) => s.kind === kind); used[kind] = (used[kind] ?? Math.floor(rng() * 7)) + 1; return L[used[kind] % L.length][1]; };
  // nearest blocks to the start first, so all the trades are there from the first corner on
  for (const blk of city.blocks.filter(b => !b.park).sort((a, b) => (a.north ? 1e6 : 0) - (b.north ? 1e6 : 0) || Math.hypot(a.cx, a.cz) - Math.hypot(b.cx, b.cz))) for (const b of blk.lots) {
    if (!b.noShops && (b.style === 'tenement' && rng() < 0.42 || blk.district === 'north' && rng() < 0.35)) b.noShops = true; if (b.noShops) continue;       // homes all the way down
    const vol = b.volumes[0], hw = vol.w / 2, hd = vol.d / 2, tower = b.style === 'glassTower' || b.style === 'graniteTower';
    const gaps = [blk.z1 - (b.z + hd), blk.x1 - (b.x + hw), (b.z - hd) - blk.z0, (b.x - hw) - blk.x0], street = b.open ? [0, 1, 2, 3].map(f => b.open.includes(f)) : gaps.map((g, f) => g < 15 && (b.nH[f] === 0 || b.nD[f] > g + 10));
    if (!street.some(Boolean)) continue;
    const h = b.shopH = Math.max(3.72, Math.min(b.groundH - 0.42, tower ? 4.7 : 4.15)), Dx = Math.min(8.3, vol.w * 0.36), Dz = Math.min(8.3, vol.d * 0.36), frames = facesOf(b, vol); if (b.open) gaps.forEach((g, f) => { gaps[f] = b.open.includes(f) ? 5 : g; });
    b.units = []; b.strip = [0, 0, 0, 0]; let lobby = !(tower || rng() < 0.35), lobbyFace = [1, 3, 0, 2].filter(f => street[f])[0];
    const mk = (f, x0, x1, kind, o = {}) => {
      const F = frames[f], shop = o.shop, s = shop !== undefined && shop < SHOPS.length ? SHOPS[shop] : null;
      const U = { id: units.length, b, blk, f, vol, ox: F.a[0] + F.t[0] * x0, oz: F.a[1] + F.t[1] * x0, tx: F.t[0], tz: F.t[1], nx: F.n[0], nz: F.n[2], u0: x0, u1: x1, W: x1 - x0, h, D: (f % 2 ? Dx : Dz) - GLASS, kind, shop, s, name: s ? s.name : o.name || '', front: s ? s.front : o.front || 'modern', open: true, seed: rng(), state: 0, mask: 0, panes: [], ...o };
      U.yaw = Math.atan2(U.nx, U.nz); U.x = U.ox + U.tx * U.W / 2; U.z = U.oz + U.tz * U.W / 2; U.cx = U.x - U.nx * U.D / 2; U.cz = U.z - U.nz * U.D / 2; U.gap = gaps[f]; units.push(U); b.units.push(U); return U;
    };
    const fill = (f, a, z) => {
      const L = z - a, target = tower ? 9 + rng() * 1.5 : 6.6 + rng() * 2.2, n = Math.max(1, Math.round(L / target)), pier = b.style === 'brickBlock' ? 0.62 : 0.46; if (L < 4.4) return;
      b.strip[f] = f % 2 ? Dx : Dz; const w0 = (L - pier * (n - 1)) / n; let u = a;
      for (let k = 0; k < n; k++) {
        const w = k === n - 1 ? z - u : w0 + (rng() - 0.5) * Math.min(1.4, w0 * 0.16), mid = k === Math.floor((n - 1) / 2);
        if (!lobby && f === lobbyFace && mid) { lobby = true; const i = Math.floor(rng() * LOBBIES.length); mk(f, u, u + w, rng() < 0.5 ? 'lobby' : 'lobby_b', { shop: SHOPS.length + i, name: LOBBIES[i], front: 'lobby' }); }
        else if (rng() < 0.045) mk(f, u, u + w, null, { open: false, shut: true, shop: nameFor(next(w)) });
        else { const kind = next(w); mk(f, u, u + w, kind, { shop: nameFor(kind) }); }
        u += w + pier;
      }
    };
    for (const f of [1, 3]) if (street[f]) fill(f, 0.7, frames[f].len - 0.7);
    for (const f of [0, 2]) if (street[f]) {
      const len = frames[f].len, lo = f === 0 ? 3 : 1, hi = f === 0 ? 1 : 3, a = b.strip[lo] ? Dx + 0.5 : 0.7, z = b.strip[hi] ? len - Dx - 0.5 : len - 0.7;
      // round the corner from an avenue shop: its side windows
      const side = (o, x0, x1) => { const c = b.units.filter(u => u.f === o && u.open && u.shop !== undefined), near = (o === 1) === (f === 0) ? c.reduce((m, u) => (!m || (u.f === 1 ? u.u0 < m.u0 : u.u0 < m.u0) ? u : m), null) : c.reduce((m, u) => (!m || u.u1 > m.u1 ? u : m), null); if (near && x1 - x0 > 3) mk(f, x0, x1, near.kind, { shop: near.shop, open: false, side: true, name: near.name, front: near.front, of: near }); };
      if (b.strip[lo]) side(lo, 0.7, Dx - 0.1); if (b.strip[hi]) side(hi, len - Dx + 0.1, len - 0.7);
      fill(f, a, z);
    }
  }
  frontUnits(units, city); if (MIXED) { mixShops(units.filter(u => !u.blk.north)); mixShops(units.filter(u => u.blk.north)); bigStores(units, city); } return units;          /* the old town first: nothing there changes when the north grows */
}
// ?noshopmix: the shops as the street plan first hands them out: no barber, gym, arcade ... mixed in, every shop of a kind furnished and coloured alike. For comparing.
const MIXED = !(typeof location !== 'undefined' && /[?&]noshopmix\b/.test(location.search));
// Afterwards, so that nothing the plan above decided moves: some shops become a gym, an arcade, a pharmacy or a record store, a few more a barber,
// a bookshop or a bakery (how many depends on the district), and some lobbies of tall houses a hotel. Then every shop gets its own layout
// and style (var), so that no two of a kind in one block are alike. Its own dice: the city's are not rolled here.
const MIX = { gym: 0.034, arcade: 0.03, pharmacy: 0.045, records: 0.034, barber: 0.016, books: 0.016, bakery: 0.024 };
const LOCAL = { calder: { gym: 0.05, books: 0.03 }, strand: { arcade: 0.11, records: 0.05, bakery: 0.06 }, saltmarket: { records: 0.06, barber: 0.05, bakery: 0.05 }, lantern: { arcade: 0.1, records: 0.085 }, north: { books: 0.07, bakery: 0.075 }, downtown: { pharmacy: 0.085, gym: 0.045 }, ostler: { records: 0.05, barber: 0.04 }, east: { gym: 0.05, pharmacy: 0.055 }, suburb: { pharmacy: 0.06, bakery: 0.05 }, docks: { gym: 0.05 }, park: { books: 0.04, bakery: 0.05 } };
function mixShops(units) {
  let k = 90210 + units.length * 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, names = {}, used = {};
  SHOPS.forEach((s, i) => (names[s.kind] = names[s.kind] || []).push(i));
  const turn = (u, kind) => { const L = names[kind], i = L[(used[kind] = (used[kind] ?? Math.floor(rnd() * 5)) + 1) % L.length], s = SHOPS[i]; Object.assign(u, { kind, shop: i, s, name: s.name, front: s.front, mixed: true }); };
  const can = u => u.open && !u.side && !u.fam && !u.shut && u.s && !/^(bank|lobby|hotel)/.test(u.kind) && !u.mixed, suits = (u, kind) => u.kind !== kind && (kind !== 'gym' || u.W > 6.2) && !u.b.units.some(o => o.kind === kind);
  for (const u of units) { if (!can(u)) continue; const P = { ...MIX, ...(LOCAL[u.blk.district] || {}) }; let r = rnd(); for (const kind in P) { if (r < P[kind]) { if (suits(u, kind)) turn(u, kind); break; } r -= P[kind]; } }
  /* all of them near the start, where the game begins */
  const first = units.slice(0, Math.min(units.length, 90)); for (const kind of ['pharmacy', 'arcade', 'gym', 'records', 'barber', 'books', 'bakery']) { if (first.some(u => u.kind === kind && u.open && !u.side)) continue; const L = first.filter(u => can(u) && suits(u, kind) && /^(market|cafe|clothes|tech|diner|shoes|laundry)/.test(u.kind) && u.gap < 12); if (L.length) turn(L[Math.floor(rnd() * Math.min(L.length, 24))], kind); }
  /* hotels: the lobby of a tall house, most of them downtown */
  let hotels = 0; for (const u of units) { if (!/^lobby/.test(u.kind || '') || !u.open || u.W < 7 || (u.b.floors || 0) < 6) continue; if (hotels === 0 || rnd() < (u.blk.district === 'downtown' ? 0.6 : 0.3)) { turn(u, 'hotel'); hotels++; } }
  for (const u of units) if (u.side && u.of && u.of.mixed) Object.assign(u, { kind: u.of.kind, shop: u.of.shop, s: u.of.s, name: u.of.name, front: u.of.front });
  /* a layout and a style for every shop: none twice for one trade in one block while there are any left */
  const seen = new Map(); for (const u of units) {
    if (!u.open || u.side || u.fam || !u.kind) continue; const base = u.kind.replace(/_b$/, ''), nl = layoutsOf(u.kind), ns = stylesOf(u.kind), n = nl * ns, o = Math.floor(rnd() * n); let S = seen.get(u.blk); if (!S) seen.set(u.blk, S = new Map());
    /* the style and the layout the block has seen least of for this trade; among those, a pair it has not seen at all */
    let pick = o, key = '', best = 1e9; for (let i = 0; i < n; i++) { const c = (o + i) % n, th = c % ns, tk = base + ':s' + (th === 0 && base !== u.kind ? 'b' : th), lk = base + ':l' + Math.floor(c / ns), k2 = tk + lk, score = (S.get(tk) || 0) * 3 + (S.get(lk) || 0) + (S.get(k2) || 0) * 100; if (score < best) { best = score; pick = c; key = k2; u._k = [tk, lk, k2]; } }
    u.same = !!S.get(key); for (const q of u._k) S.set(q, (S.get(q) || 0) + 1); delete u._k; u.var = { lay: Math.floor(pick / ns), th: pick % ns, mir: rnd() < 0.5 ? 1 : 0, fin: Math.floor(rnd() * FINISH.length), ext: 1 + Math.floor(rnd() * 3), cs: rnd() };
  }
  for (const u of units) if (u.side && u.of && u.of.var) u.var = u.of.var;
}
// The businesses the Marchetti family hides behind: real shops, a few streets from the start, with their own name over the door.
// at: where in the city it belongs. room: what it looks like inside.
const FAMILY = [
  { id: 'trattoria', from: /^diner$/, shop: 'fam_trattoria', room: 'diner', at: null, d: 430 }, { id: 'marine', from: /^market/, shop: 'fam_marine', room: 'market_b', at: 'docks' },
  { id: 'casino', from: /^(bank|tech|clothes)/, shop: 'fam_casino', room: 'casino', at: 'lantern' }, { id: 'brandt', from: /^(tech|books|shoes|laundry|clothes|market)/, shop: 'fam_brandt', room: 'office_c', at: 'works' }, { id: 'vermilion', from: /^(clothes|tech|books|shoes|bank)/, shop: 'fam_vermilion', room: 'club', at: 'ostler' },
];
function frontUnits(units, city) {
  const taken = []; for (const F of FAMILY) {
    const i = SHOPS.findIndex(s => s.kind === F.shop), s = SHOPS[i], own = F.at ? city.blocks.filter(b => b.district === F.at) : []; let best = null, bs = 1e9; for (const u of units) {
      if (!F.from.test(u.kind || '') || !u.open || u.side || u.fam || u.W < 7.2 || u.gap > 9 || taken.some(t => Math.hypot(t.x - u.x, t.z - u.z) < 340)) continue; const far = Math.hypot(u.x, u.z), e = (F.at ? own.reduce((m, b) => Math.min(m, Math.max(0, Math.abs(b.cx - u.x) - (b.x1 - b.x0) / 2) + Math.max(0, Math.abs(b.cz - u.z) - (b.z1 - b.z0) / 2)), 1e9) + far * 0.12 : Math.abs(far - F.d)) - Math.min(u.W, 10) * 12; if (e < bs) { bs = e; best = u; } }
    if (best) { Object.assign(best, { fam: F.id, shop: i, s, name: s.name, front: s.front, kind: 'front', room: F.room }); taken.push(best); }
  }
}

export function facesOf(b, vol) {
  const hw = vol.w / 2, hd = vol.d / 2;
  return [{ n: [0, 0, 1], a: [b.x - hw, b.z + hd], t: [1, 0], len: vol.w }, { n: [1, 0, 0], a: [b.x + hw, b.z + hd], t: [0, -1], len: vol.d }, { n: [0, 0, -1], a: [b.x + hw, b.z - hd], t: [-1, 0], len: vol.w }, { n: [-1, 0, 0], a: [b.x - hw, b.z - hd], t: [0, 1], len: vol.d }];
}

// The solid parts of a ground floor with rooms cut out of it. add(minX, minY, minZ, maxX, maxY, maxZ, ref)
export function carveGround(b, vol, add, ref) {
  const h = b.shopH, y0 = b.base, hw = vol.w / 2, hd = vol.d / 2, s = b.strip, open = f => b.units.filter(u => u.f === f && u.open).sort((p, q) => p.u0 - q.u0), x0 = b.x - hw, x1 = b.x + hw, z0 = b.z - hd, z1 = b.z + hd;
  add(x0, y0 + h, z0, x1, y0 + vol.y1, z1, ref);
  const cx0 = x0 + s[3], cx1 = x1 - s[1], cz0 = z0 + s[2], cz1 = z1 - s[0]; add(cx0, y0, cz0, cx1, y0 + h, cz1, ref);
  // what is left of each strip between its rooms
  const F = facesOf(b, vol), piece = (f, a, e) => { if (e - a < 0.05) return; const g = F[f], d = s[f], ax = g.a[0] + g.t[0] * a, az = g.a[1] + g.t[1] * a, bx = g.a[0] + g.t[0] * e - g.n[0] * d, bz = g.a[1] + g.t[1] * e - g.n[2] * d; add(Math.min(ax, bx), y0, Math.min(az, bz), Math.max(ax, bx), y0 + h, Math.max(az, bz), ref); };
  for (const f of [0, 1, 2, 3]) { if (!s[f]) continue; let u = f % 2 ? 0 : (f === 0 ? s[3] : s[1]); const end = F[f].len - (f % 2 ? 0 : (f === 0 ? s[1] : s[3])); for (const r of open(f)) { piece(f, u, r.u0); u = r.u1; } piece(f, u, end); }
}

// ---------------------------------------------------------------- building meshes

/* A list of numbers in one block that is kept and used again. A block of shops is a million numbers: as ordinary lists they were thrown away by the hundred megabytes, and sweeping that up stopped the picture for 30 ms. */
const SPARE = [];
class Nums {
  constructor() { this.a = SPARE.pop() || new Float32Array(1 << 15); this.length = 0; }
  room(k) { if (this.length + k > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } }
  put(v) { const k = v.length; this.room(k); const a = this.a; let n = this.length; for (let i = 0; i < k; i++) a[n++] = v[i]; this.length = n; }
  two(u, v) { this.room(2); this.a[this.length++] = u; this.a[this.length++] = v; }
  take(k) { return new THREE.BufferAttribute(this.a.slice(0, this.length), k); }
  free() { if (this.a && SPARE.length < 24) SPARE.push(this.a); this.a = null; this.length = 0; }
}
class Mesher {
  constructor(extra = {}) { this.pos = new Nums(); this.nor = new Nums(); this.uv = new Nums(); this.ids = new Uint32Array(1 << 13); this.idx = { length: 0, push: (...v) => { for (let i = 0; i < v.length; i += 3) this.tri3(v[i], v[i + 1], v[i + 2]); } }; this.x = Object.fromEntries(Object.keys(extra).map(k => [k, new Nums()])); this.ks = Object.keys(extra); this.sizes = extra; this.st = {}; }
  tri3(a, b, c) { const I = this.idx; if (I.length + 3 > this.ids.length) { const b2 = new Uint32Array(this.ids.length * 2); b2.set(this.ids); this.ids = b2; } this.ids[I.length++] = a; this.ids[I.length++] = b; this.ids[I.length++] = c; }
  frame(U) { this.U = U; return this; }
  set(o) { Object.assign(this.st, o); return this; }
  P(x, y, o) { const U = this.U; return [U.ox + U.tx * x + U.nx * o, y, U.oz + U.tz * x + U.nz * o]; }
  N(x, y, o) { const U = this.U; return [U.tx * x + U.nx * o, y, U.tz * x + U.nz * o]; }
  vert(p, n, uv, own) { this.pos.put(p); this.nor.put(n); this.uv.two(uv[0], uv[1]); for (const k of this.ks) this.x[k].put(own && own[k] !== undefined ? own[k] : this.st[k]); return this.pos.length / 3 - 1; }
  // four corners in unit space, counter-clockwise seen from the front
  quad(a, b, c, d, uvs, own) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, N = this.N(n[0] / l, n[1] / l, n[2] / l);
    const L = Math.hypot(...e1), M = Math.hypot(...e2), q = uvs || [[0, 0], [L, 0], [L, M], [0, M]], i = [a, b, c, d].map((p, k) => this.vert(this.P(...p), N, q[k], own && own[k])); this.tri3(i[0], i[1], i[2]); this.tri3(i[0], i[2], i[3]);
  }
  // skip: letters of the faces not needed (f front, b back, l left, r right, t top, u underside)
  box(x0, x1, y0, y1, z0, z1, skip = '') {
    const s = c => !skip.includes(c);
    if (s('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (s('b')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (s('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); if (s('r')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (s('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (s('u')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  tube(pts, r, seg = 6) {
    let prev = null; const V = THREE.Vector3, up = new V(0, 1, 0);
    pts.forEach((p, i) => {
      const a = new V(...pts[Math.max(0, i - 1)]), b = new V(...pts[Math.min(pts.length - 1, i + 1)]), d = b.sub(a).normalize(), s = new V().crossVectors(Math.abs(d.y) > 0.9 ? new V(1, 0, 0) : up, d).normalize(), t = new V().crossVectors(d, s), rr = Array.isArray(r) ? r[i] : r, ring = [];
      for (let k = 0; k <= seg; k++) { const w = k / seg * 2 * PI, n = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)); ring.push(this.vert(this.P(p[0] + n.x * rr, p[1] + n.y * rr, p[2] + n.z * rr), this.N(n.x, n.y, n.z), [k / seg, i])); }
      if (prev) for (let k = 0; k < seg; k++) { this.tri3(prev[k], prev[k + 1], ring[k + 1]); this.tri3(prev[k], ring[k + 1], ring[k]); } prev = ring;
    });
  }
  geometry() {
    const g = new THREE.BufferGeometry(); const n = this.pos.length / 3; g.setAttribute('position', this.pos.take(3)); g.setAttribute('normal', this.nor.take(3)); g.setAttribute('uv', this.uv.take(2));
    for (const k of this.ks) g.setAttribute(k, this.x[k].take(this.sizes[k])); const I = this.ids.subarray(0, this.idx.length); g.setIndex(new THREE.BufferAttribute(n > 65534 ? I.slice() : Uint16Array.from(I), 1)); g.computeBoundingSphere(); for (const l of [this.pos, this.nor, this.uv, ...this.ks.map(k => this.x[k])]) l.free(); this.ids = null; this.idx.length = 0; return g;
  }
}
// takes everything and keeps nothing: for finding out where the panes and doors of a front are without building it
class NoMesher extends Mesher { quad() {} box() {} tube() {} vert() { return 0; } }
export const noMesher = () => new NoMesher({});
export const frontMesher = () => new Mesher({ sc: 4, sk: 4, dh: 4 });
export const paneMesher = () => new Mesher({ rp: 4, rq: 4, rn: 4 });
export const glassMesher = () => new Mesher({ rq: 4, dh: 4 });
export const roomMesher = () => new Mesher({ sc: 4, sk: 4, rp: 3, rs: 4, rl: 4 });

// One shopfront. G: frames and boards, A: the flat picture of the room for far away, C: real glass.
export function buildFront(U, G, A, C) {
  const { W, h, s } = U, st = U.front, gold = [0.5, 0.36, 0.16], Y = FY, id = U.id, rnd = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(1 + Math.floor(U.seed * 1e6) + id * 131);
  for (const m of [G, A, C]) m.frame(U); G.set({ dh: [0, 0, 0, 0] }); C.set({ dh: [0, 0, 0, 0] });
  const mat = (col, rough = 0.5, metal = 0, kind = KIND.PLAIN, aux = 0) => G.set({ sc: [...col, rough], sk: [kind, metal, aux, id] }), metal = m => mat(METALS[m][0], METALS[m][1], METALS[m][2]);
  const board = s ? lin(s.board) : [0.05, 0.05, 0.055], accent = s ? (s.awn ? lin(s.awn[0]) : board) : [0.1, 0.1, 0.1], lum = c => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
  const frame = { modern: 'black', classic: null, bright: 'alu', stone: 'bronze', diner: 'chrome', lobby: rnd() < 0.5 ? 'bronze' : 'black' }[st], paint = lum(accent) > 0.35 ? accent.map(v => v * 0.8) : lum(accent) < 0.012 ? [0.02, 0.024, 0.026] : accent;
  const setFrame = () => frame ? metal(frame) : mat(paint, 0.38, 0, KIND.WOOD), lobby = st === 'lobby', signH = U.big ? Math.min(1.25, h - FY - 2.95) : lobby ? 0.42 : st === 'modern' ? 0.62 : 0.74, corn = st === 'classic' ? 0.16 : st === 'stone' ? 0.2 : 0.05, y1 = h - signH - corn, g0 = -GLASS, z0 = g0 - 0.05, z1 = g0 + 0.05;

  // ---- board and cornice ----
  mat(board, st === 'modern' || st === 'lobby' ? 0.35 : 0.5, st === 'stone' ? 0.3 : 0); G.box(0, W, y1, h - corn, -0.26, 0.07, 'fb'); if (!U.side && !U.shut) { G.set({ sc: [...lookOf((U.room || U.kind), U.var ? U.var.th : 0).wall.map(v => v * 0.3), 0.9] }); G.quad([W, y1, -0.26], [0, y1, -0.26], [0, h, -0.26], [W, h, -0.26]); mat(board, 0.4); }
  if (U.big && !U.side) {          /* a big store has its name on a panel that stands proud of the front, taller than the board */
    const a = Math.min(2.1, (U.b.groundH + 0.9 - y1)), w = Math.min(W - 1, a * 8), x0 = (W - w) / 2, x1 = x0 + w, ya = y1 - 0.06, yb = ya + w / 8, r = fasciaUV(U.shop ?? 0), f = 0.24; mat(board, 0.4, 0.1); G.quad([0, y1, 0.07], [W, y1, 0.07], [W, h - corn, 0.07], [0, h - corn, 0.07]); G.box(x0 - 0.12, x1 + 0.12, ya - 0.1, yb + 0.1, -0.05, f - 0.012, 'b'); mat([1, 1, 1], 0.4, 0, KIND.SIGN); G.quad([x0, ya, f], [x1, ya, f], [x1, yb, f], [x0, yb, f], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]]);
  } else { const cw = Math.min(W - 0.3, signH * 8), k = cw / (signH * 8), r = fasciaUV(U.shop ?? 0), x0 = (W - cw) / 2, x1 = x0 + cw, uv = [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]], pad = signH * (1 - k) / 2, ya = y1 + pad, yb = h - corn - pad, f = 0.07;
    G.quad([0, y1, f], [x0, y1, f], [x0, h - corn, f], [0, h - corn, f]); G.quad([x1, y1, f], [W, y1, f], [W, h - corn, f], [x1, h - corn, f]); if (pad > 0.001) { G.quad([x0, y1, f], [x1, y1, f], [x1, ya, f], [x0, ya, f]); G.quad([x0, yb, f], [x1, yb, f], [x1, h - corn, f], [x0, h - corn, f]); }
    mat([1, 1, 1], st === 'classic' ? 0.42 : 0.4, 0, KIND.SIGN); G.quad([x0, ya, f], [x1, ya, f], [x1, yb, f], [x0, yb, f], uv); }
  setFrame(); if (st === 'stone') mat([0.42, 0.39, 0.34], 0.6);
  if (st === 'classic') { G.box(-0.06, W + 0.06, h - corn, h - corn * 0.45, -0.1, 0.16, 'b'); G.box(-0.1, W + 0.1, h - corn * 0.45, h, -0.1, 0.24, 'b'); G.box(-0.02, W + 0.02, y1 - 0.05, y1 + 0.012, -0.1, 0.105, 'b'); } else if (st === 'stone') { G.box(-0.08, W + 0.08, h - corn, h, -0.1, 0.2, 'b'); } else G.box(0, W, h - corn, h, -0.26, 0.09, 'b');
  if (st === 'diner') { metal('chrome'); for (const y of [y1 + 0.02, h - corn - 0.04]) G.box(0, W, y, y + 0.025, 0.07, 0.092, 'b'); mat(lin(s.ink), 0.4, 0, KIND.LAMP, 1.6); G.tube([[0.05, y1 - 0.02, 0.1], [W - 0.05, y1 - 0.02, 0.1]], 0.014, 5); }

  // ---- sides ----
  setFrame(); let e0 = 0.07; if (st === 'stone') { mat([0.42, 0.39, 0.34], 0.6); e0 = 0.42; }
  if (st === 'classic') { e0 = 0.24; for (const x of [0, W - e0]) { G.box(x, x + e0, Y, y1, -0.26, 0.06, 'btu'); G.box(x - 0.015, x + e0 + 0.015, Y, Y + 0.34, -0.2, 0.085, 'bu'); G.box(x - 0.015, x + e0 + 0.015, y1 - 0.22, y1, -0.2, 0.09, 'b'); G.box(x + 0.055, x + 0.075, Y + 0.45, y1 - 0.32, 0.06, 0.072, 'btu'); G.box(x + e0 - 0.075, x + e0 - 0.055, Y + 0.45, y1 - 0.32, 0.06, 0.072, 'btu'); } }
  else for (const x of [0, W - e0]) G.box(x, x + e0, Y, y1, -0.26, 0.035, 'btu');
  mat([0.3, 0.29, 0.27], 0.8); G.box(0, W, 0.02, Y + 0.012, -0.32, 0.02, 'bu');                          // sill stone under it all

  if (U.shut) {                                                                                            // rolled down for good
    mat([0.36, 0.37, 0.37], 0.5, 0.55, KIND.SHUTTER); G.quad([e0, Y, g0 + 0.06], [W - e0, Y, g0 + 0.06], [W - e0, y1, g0 + 0.06], [e0, y1, g0 + 0.06]); metal('alu'); G.box(e0, W - e0, Y, Y + 0.09, g0 + 0.02, g0 + 0.1, 'bu');
    if (rnd() < 0.75) { mat([1, 1, 1], 0.6, 0, KIND.VINYL, 1); const q = 1.5 + rnd(), x = e0 + 0.2 + rnd() * Math.max(0.1, W - q - 1), r = decalUV(rnd() < 0.5 ? DECAL.TAG_A : DECAL.TAG_B); G.quad([x, Y + 0.5, g0 + 0.075], [x + q, Y + 0.5, g0 + 0.075], [x + q, Y + 0.5 + q, g0 + 0.075], [x, Y + 0.5 + q, g0 + 0.075], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]]); }
    { const q = Math.min(1.15, W - e0 * 2 - 0.3); decal(rnd() < 0.5 ? DECAL.LEASE : DECAL.SHUT, W / 2 - q / 2, Y + 1.0, q, g0 + 0.085); } return;          /* a closed shop says so, at eye height in the middle */
  }

  // ---- how the front is divided ----
  const fancy = lobby || st === 'stone', dw = U.big ? 2.3 : fancy || (U.room || U.kind) === 'market' || (U.room || U.kind) === 'market_b' ? 1.9 : 1.02, bulk = { modern: 0.1, classic: 0.56, bright: 0.46, stone: 0.5, diner: 0.66, lobby: 0.1 }[st], dh = Math.min(2.38, y1 - Y - 0.3), place = rnd(), xa = e0, xb = W - e0;
  let dx = U.side ? -1 : lobby ? W / 2 - dw / 2 : place < 0.4 ? xb - dw - 0.05 : place < 0.65 ? xa + 0.05 : W / 2 - dw / 2; if (W < 5.5 && !U.side) dx = place < 0.6 ? xb - dw - 0.05 : xa + 0.05;
  const spans = U.side ? [[xa, xb]] : [[xa, dx - 0.05], [dx + dw + 0.05, xb]], maxP = U.big ? 3.1 : st === 'classic' ? 1.55 : st === 'lobby' ? 1.75 : 2.3, F = 0.052;
  U.door = U.side ? null : { x0: dx, x1: dx + dw, y1: Y + dh, leaves: dw > 1.5 ? 2 : 1 }; U.y1 = y1; U.bulk = bulk; { const c = U.door ? (U.door.x0 + U.door.x1) / 2 - W / 2 : 0; U.mir = U.var ? (c < -0.5 ? 1 : c > 0.5 ? 0 : U.var.mir) : 0; }
  const PW = (U.mir ? 4096 : 0) + washOf(U);          /* for the picture of the room seen from afar: mirrored like the room, washed with its colours */
  const room = { rq: [cellOf((U.room || U.kind)), id, U.D, U.seed], rn: [nearOf(U)[0], nearOf(U)[1], W, h - 0.05] }, pane = (x0, x1, ya, yb, k) => {
    const p = { x0, x1, y0: ya, y1: yb, k }; U.panes.push(p); const v = (x, y) => ({ rp: [x - W / 2, y - Y, k, PW] }); A.set(room); A.quad([x0, ya, g0], [x1, ya, g0], [x1, yb, g0], [x0, yb, g0], [[x0, ya], [x1, ya], [x1, yb], [x0, yb]], [v(x0, ya), v(x1, ya), v(x1, yb), v(x0, yb)]);
    if (!U.side) { C.set({ rq: [k, id, x1 - x0, yb - ya] }); C.quad([x0, ya, g0], [x1, ya, g0], [x1, yb, g0], [x0, yb, g0], [[0, 0], [x1 - x0, 0], [x1 - x0, yb - ya], [0, yb - ya]]); } return p;
  };
  let k = 0; const tr = y1 - Y - dh > 0.42 && st !== 'diner' && !U.big;                                              // a row of small panes above door height
  for (const [a, b] of spans) {
    if (b - a < 0.3) { if (b > a) { setFrame(); G.box(a, b, Y, y1, z0, z1, 'tu'); } continue; } const n = Math.max(1, Math.ceil((b - a) / maxP)), w = (b - a) / n, yb = Y + bulk;
    // stall riser
    if (bulk > 0.2) {
      if (st === 'classic') { mat(paint, 0.38, 0, KIND.WOOD); G.box(a, b, Y, yb, -0.24, z1 + 0.012, 'btu'); for (let i = 0; i < n; i++) { const x = a + i * w; for (const q of [[x + 0.09, x + w - 0.09, Y + 0.1, Y + 0.125], [x + 0.09, x + w - 0.09, yb - 0.125, yb - 0.1], [x + 0.09, x + 0.115, Y + 0.125, yb - 0.125], [x + w - 0.115, x + w - 0.09, Y + 0.125, yb - 0.125]]) G.box(...q, z1 + 0.012, z1 + 0.03, 'b'); } }
      else if (st === 'stone') { mat([0.36, 0.33, 0.29], 0.45); G.box(a, b, Y, yb, -0.24, z1 + 0.05, 'btu'); } else if (st === 'diner') { mat(accent, 0.3, 0, KIND.TILE, 0.15); G.box(a, b, Y, yb, -0.24, z1 + 0.02, 'btu'); metal('chrome'); for (const y of [0.2, 0.4]) G.box(a, b, Y + y, Y + y + 0.03, z1 + 0.02, z1 + 0.034, 'b'); }
      else { mat(lum(board) > 0.3 ? [0.12, 0.13, 0.14] : board.map(v => v * 0.8 + 0.02), 0.28, 0, KIND.TILE, 0.1); G.box(a, b, Y, yb, -0.24, z1 + 0.015, 'btu'); }
    }
    setFrame(); G.box(a, b, yb, yb + F, z0, z1 + 0.02, ''); G.box(a, b, y1 - F, y1, z0, z1); const yt = Y + dh; if (tr) G.box(a, b, yt, yt + F, z0, z1);
    for (let i = 0; i <= n; i++) { const x = a + i * w, c = i === 0 ? a : i === n ? b - F : x - F / 2; G.box(c, c + F, yb, y1, z0, z1, 'tu'); }
    for (let i = 0; i < n; i++) { const x0 = a + i * w + (i ? F / 2 : F), x1 = a + (i + 1) * w - (i < n - 1 ? F / 2 : F); if (tr) { pane(x0, x1, yb + F, yt, k); pane(x0, x1, yt + F, y1 - F, Math.min(k + 1, 13)); k = Math.min(k + 2, 12); } else { pane(x0, x1, yb + F, y1 - F, k); k = Math.min(k + 1, 13); } }
  }
  if (U.door) {
    const d = U.door, yt = d.y1; setFrame(); G.box(dx - 0.05, dx, Y, y1, z0, z1 + 0.01, 'tu'); G.box(dx + dw, dx + dw + 0.05, Y, y1, z0, z1 + 0.01, 'tu'); G.box(dx, dx + dw, yt, yt + 0.06, z0, z1); if (y1 - yt > 0.2) { G.box(dx, dx + dw, y1 - F, y1, z0, z1); pane(dx, dx + dw, yt + 0.06, y1 - F, 14); }
    metal('alu'); G.box(dx, dx + dw, Y + 0.004, Y + 0.022, -0.3, 0.02, 'u');
    // a leaf: stiles, rails, push bar, glass; it turns about its hinge
    const leaf = (x0, x1, dir) => {
      const hx = dir > 0 ? x0 : x1, w = this_(U, hx, g0), z = g0, S = st === 'classic' ? 0.12 : 0.075, kick = st === 'classic' ? 0.34 : 0.2; G.set({ dh: [w[0], w[1], dir, id] }); C.set({ dh: [w[0], w[1], dir, id] }); setFrame(); const q = 0.022;
      G.box(x0 + 0.006, x0 + S, Y + 0.02, yt - 0.006, z - q, z + q); G.box(x1 - S, x1 - 0.006, Y + 0.02, yt - 0.006, z - q, z + q); G.box(x0 + S, x1 - S, yt - S - 0.02, yt - 0.006, z - q, z + q, 'lr'); G.box(x0 + S, x1 - S, Y + 0.02, Y + kick, z - q, z + q, 'lr');
      metal(st === 'classic' || st === 'stone' ? 'bronze' : 'alu'); const bx = dir > 0 ? x1 - S * 0.5 : x0 + S * 0.5; for (const o of [-1, 1]) { const zz = z + o * 0.075; G.tube([[bx, Y + 0.85, z], [bx, Y + 0.85, zz], [bx, Y + 1.45, zz], [bx, Y + 1.45, z]], 0.013, 6); }
      if (st !== 'classic') G.box(x0 + 0.02, x1 - 0.02, Y + 0.04, Y + kick - 0.02, z + q, z + q + 0.003, 'b');
      const g = [x0 + S, x1 - S, Y + kick, yt - S - 0.02], v = (x, y) => ({ rp: [x - W / 2, y - Y, 15, PW] }); C.set({ rq: [15, id, g[1] - g[0], g[3] - g[2]] }); C.quad([g[0], g[2], z], [g[1], g[2], z], [g[1], g[3], z], [g[0], g[3], z], [[0, 0], [g[1] - g[0], 0], [g[1] - g[0], g[3] - g[2]], [0, g[3] - g[2]]]);
      A.set(room); A.quad([g[0], g[2], z], [g[1], g[2], z], [g[1], g[3], z], [g[0], g[3], z], [[g[0], g[2]], [g[1], g[2]], [g[1], g[3]], [g[0], g[3]]], [v(g[0], g[2]), v(g[1], g[2]), v(g[1], g[3]), v(g[0], g[3])]);
      if (s) { decal(DECAL.PULL, bx + (dir > 0 ? -0.2 : 0.04), Y + 1.5, 0.13, z + 0.006, true); if (dir > 0) decal(DECAL.HOURS, x0 + S + 0.06, Y + 1.32, 0.24, z + 0.006, true); }
      G.set({ dh: [0, 0, 0, 0] }); C.set({ dh: [0, 0, 0, 0] });
    };
    if (d.leaves === 2) { leaf(dx, dx + dw / 2, 1); leaf(dx + dw / 2, dx + dw, -1); } else leaf(dx, dx + dw, rnd() < 0.5 ? 1 : -1);
  }

  // ---- what makes it a shop ----
  function decal(cell, x, y, size, z, keep, glow = 0) { const r = decalUV(cell); if (!keep) G.set({ dh: [0, 0, 0, 0] }); mat([1, 1, 1], 0.5, 0, KIND.VINYL, glow); G.quad([x, y, z], [x + size, y, z], [x + size, y + size, z], [x, y + size, z], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]]); }
  if (s && !lobby) {
    const big = U.panes.filter(p => p.y0 < 1 && p.x1 - p.x0 > 0.9); if (big.length) {
      const pick = () => big[Math.floor(rnd() * big.length)], p = pick(); if (!/bank|clothes|tech/.test((U.room || U.kind))) decal(rnd() < 0.5 ? DECAL.OPEN : DECAL.OPEN2, p.x0 + 0.12, p.y1 - 0.62, 0.5, g0 - 0.03, false, 1);
      if (/clothes|shoes/.test((U.room || U.kind)) && rnd() < 0.7) decal([DECAL.SALE, DECAL.SALE2, DECAL.NEW][Math.floor(rnd() * 3)], pick().x0 + 0.15, Y + 1.25, 0.62, g0 - 0.02); if (/market/.test((U.room || U.kind))) { decal(DECAL.SALE2, pick().x0 + 0.1, Y + 1.0, 0.5, g0 - 0.02); decal(DECAL.ATM, pick().x1 - 0.5, Y + 1.7, 0.34, g0 - 0.02); }
      if (rnd() < 0.4) decal(rnd() < 0.5 ? DECAL.POSTER_A : DECAL.POSTER_B, pick().x1 - 0.42, Y + 0.95, 0.34, g0 - 0.02); if (/cafe|bakery|books/.test((U.room || U.kind))) decal(DECAL.WIFI, pick().x1 - 0.4, Y + 1.6, 0.26, g0 - 0.02);
      { const K = U.kind, q = pick(); if (K === 'pharmacy') decal(DECAL.CROSS, q.x1 - 0.6, q.y1 - 0.62, 0.46, g0 - 0.03, false, 1); else if (K === 'arcade') decal(DECAL.PLAY, q.x1 - 0.66, q.y1 - 0.66, 0.5, g0 - 0.03, false, 1); else if (K === 'hotel') decal(DECAL.ROOMS, q.x1 - 0.66, q.y1 - 0.66, 0.5, g0 - 0.03, false, 1); else if (K === 'gym') decal(DECAL.GYM, q.x0 + 0.14, Y + 1.15, 0.6, g0 - 0.02); else if (K === 'records') decal(DECAL.VINYL, q.x0 + 0.14, Y + 1.15, 0.56, g0 - 0.02); else if (K === 'barber') decal(DECAL.STRIPES, q.x0 + 0.1, Y + 0.95, 0.3, g0 - 0.02); else if (K === 'bakery') decal(DECAL.BREAD, q.x0 + 0.14, Y + 1.1, 0.5, g0 - 0.02); else if (K === 'books' && rnd() < 0.6) decal(DECAL.READS, q.x0 + 0.14, Y + 1.15, 0.44, g0 - 0.02); } decal(DECAL.CARDS, big[0].x0 + 0.05, Y + 1.05, 0.16, g0 - 0.02);
    }
    // awning: frame, cloth with a hanging edge
    if (s.awn && !U.side) {
      const [ca, cb] = s.awn.map(lin), stripe = s.awn[0] !== s.awn[1] ? 0.32 : 0, ax = 0.08, bx = W - 0.08, yt = y1 + 0.02, out = Math.min(1.35, U.gap - 1.2), yb = yt - 0.62, zf = 0.09 + out; if (out > 0.6) {
        G.set({ sc: [...ca, 0.9], sk: [KIND.CLOTH, 0, stripe, id], dh: [...cb.map(v => Math.max(v, 0.0001)), 0] }); const seg = Math.max(2, Math.round((bx - ax) / 0.9)), P = [[0.09, yt], [0.09 + out * 0.35, yt - 0.17], [0.09 + out * 0.7, yt - 0.39], [zf, yb]];
        for (let i = 0; i < 3; i++) for (let q = 0; q < seg; q++) { const x0 = ax + (bx - ax) * q / seg, x1 = ax + (bx - ax) * (q + 1) / seg, [za, ya] = P[i], [zb, yy] = P[i + 1]; G.quad([x0, yy, zb], [x1, yy, zb], [x1, ya, za], [x0, ya, za], [[x0, i + 1], [x1, i + 1], [x1, i], [x0, i]]); }
        const teeth = Math.round((bx - ax) / 0.32); for (let q = 0; q < teeth; q++) { const x0 = ax + (bx - ax) * q / teeth, x1 = ax + (bx - ax) * (q + 1) / teeth, m = (x1 - x0) * 0.22, uvx = [x0 + 0.01, x1 - 0.01]; G.quad([x0, yb - 0.17, zf + 0.012], [x1, yb - 0.17, zf + 0.012], [x1, yb, zf], [x0, yb, zf], [[uvx[0], 3.2], [uvx[1], 3.2], [uvx[1], 3], [uvx[0], 3]]); G.quad([x0 + m, yb - 0.22, zf + 0.014], [x1 - m, yb - 0.22, zf + 0.014], [x1, yb - 0.17, zf + 0.012], [x0, yb - 0.17, zf + 0.012], [[uvx[0], 3.3], [uvx[1], 3.3], [uvx[1], 3.2], [uvx[0], 3.2]]); }
        for (const [x, f] of [[ax, 1], [bx, 0]]) { const q = [[x, yb, 0.09], [x, yb, zf], [x, P[1][1], P[1][0]], [x, yt, 0.09]]; f ? G.quad(...q) : G.quad(q[1], q[0], q[3], q[2]); }
        metal('black'); G.set({ dh: [0, 0, 0, 0] }); for (const x of [ax + 0.02, bx - 0.02]) { G.tube([[x, yb - 0.01, 0.06], [x, yb - 0.01, zf - 0.01]], 0.013, 5); G.tube([[x, yb - 0.55, 0.05], [x, yb - 0.02, out * 0.62]], 0.011, 5); } G.tube([[ax, yb, zf - 0.01], [bx, yb, zf - 0.01]], 0.014, 5);
      }
    }
    // lamps reaching over the board
    if ((st === 'classic' || (st === 'bright' && rnd() < 0.4)) && !U.side && !U.big) { const n = Math.max(2, Math.round(W / 2.1)); for (let i = 0; i < n; i++) { const x = (i + 0.5) * W / n, y = h - 0.02; metal(st === 'classic' ? 'black' : 'alu'); G.tube([[x, y - 0.06, 0.18], [x, y + 0.1, 0.3], [x, y + 0.13, 0.46], [x, y + 0.06, 0.58], [x, y + 0.0, 0.6]], 0.011, 5); G.tube([[x, y + 0.02, 0.6], [x, y - 0.03, 0.6], [x, y - 0.1, 0.6]], [0.025, 0.05, 0.105], 10); mat([1, 0.86, 0.62], 0.4, 0, KIND.LAMP, 2.2); G.quad([x - 0.06, y - 0.085, 0.54], [x + 0.06, y - 0.085, 0.54], [x + 0.06, y - 0.085, 0.66], [x - 0.06, y - 0.085, 0.66]); } }
    // a sign hanging out over the sidewalk
    if (!U.side && rnd() < 0.52 && !(s.awn && U.gap < 6 && rnd() < 0.5)) {
      const x = rnd() < 0.5 ? 0.16 : W - 0.16, R = 0.36, yc = h + 0.32, zc = 0.62, r = decalUV(bladeCell((U.room || U.kind))), seg = 20, disc = st !== 'modern' && st !== 'bright', T = 0.035; metal('black'); G.box(x - 0.03, x + 0.03, yc + R - 0.05, yc + R + 0.17, 0, 0.02); G.tube([[x, yc + R + 0.06, 0], [x, yc + R + 0.06, zc + R]], 0.014, 6); for (const z of [zc - 0.2, zc + 0.2]) G.tube([[x, yc + R + 0.06, z], [x, yc + R - 0.06, z]], 0.006, 4);
      const pt = q => { const a = q / seg * 2 * PI; if (disc) return [Math.cos(a) * R, Math.sin(a) * R]; const c = Math.cos(a), t = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(t)); return [c / m * R, t / m * R]; }, uv = (a, b) => [r[0] + (r[2] - r[0]) * (0.5 + a / R * 0.47), r[1] + (r[3] - r[1]) * (0.5 - b / R * 0.47)];
      for (const o of [-1, 1]) { mat([1, 1, 1], 0.45, 0, KIND.SIGN); const n = G.N(o, 0, 0), c = G.vert(G.P(x + o * T, yc, zc), n, uv(0, 0)); let p = null; for (let q = 0; q <= seg; q++) { const [a, b] = pt(q), v = G.vert(G.P(x + o * T, yc + b, zc + a), n, uv(-o * a, b)); if (p !== null) o < 0 ? G.idx.push(c, p, v) : G.idx.push(c, v, p); p = v; } }
      mat([0.03, 0.03, 0.032], 0.4, 0.4); let p = null; for (let q = 0; q <= seg; q++) { const [a, b] = pt(q), l = Math.hypot(a, b), n = G.N(0, b / l, a / l), v = [G.vert(G.P(x - T, yc + b, zc + a), n, [0, q]), G.vert(G.P(x + T, yc + b, zc + a), n, [1, q])]; if (p) G.idx.push(p[0], v[0], v[1], p[0], v[1], p[1]); p = v; }
    }
  }
}
const this_ = (U, x, o) => [U.ox + U.tx * x + U.nx * o, U.oz + U.tz * x + U.nz * o];
const nearOf = U => [U.b.nH[U.f], U.b.nD[U.f]];
// how far this shop's colours are from the ones in the picture of its kind: three numbers of four bits (8 times the ratio, less one)
const washOf = U => { const k = U.room || U.kind; if (!k || !U.var || !U.var.th) return 1911; const A = lookOf(k, 0), B = lookOf(k, U.var.th); let w = 0; for (let i = 0; i < 3; i++) { const a = A.wall[i] * 0.4 + A.back[i] * 0.35 + A.fc[i] * 0.25, b = B.wall[i] * 0.4 + B.back[i] * 0.35 + B.fc[i] * 0.25; w = w * 16 + Math.max(2, Math.min(15, Math.round(Math.sqrt((b + 0.02) / (a + 0.02)) * 8 - 1))); } return w; };

// The room itself: floor, walls, ceiling, lights.
export function buildRoom(U, R) {
  const { W, D, h } = U, th = U.var ? U.var.th : 0, L = lookOf((U.room || U.kind), th), H = h - 0.05, Y = FY + 0.012, zf = -GLASS, zb = -GLASS - D, id = U.id, set = (c, rough, kind, m = 0) => R.set({ sc: [...c, rough], sk: [kind, m, L.k, id], rs: [W, D, H, L.ceil === 'panel' || L.ceil === 'strip' ? 1 : L.ceil === 'coffer' ? 2 : L.ceil === 'spots' ? 3 : 4], rl: [...L.lamp, U.f] });
  R.frame(U); const rp = p => ({ rp: [p[0], p[1] - Y, zf - p[2]] }), q = (a, b, c, d, uv) => R.quad(a, b, c, d, uv, [a, b, c, d].map(rp)), fk = { tile: 1, wood: 2, check: 3, carpet: 4, stone: 5, concrete: 6, confetti: 15, herring: 16, rubber: 17, terrazzo: 18 }[L.floor];
  set(L.fc, L.floor === 'stone' ? 0.12 : L.floor === 'tile' || L.floor === 'check' || L.floor === 'terrazzo' ? 0.2 : L.floor === 'wood' || L.floor === 'herring' ? 0.36 : L.floor === 'rubber' ? 0.6 : 0.85, fk); q([0, Y, zf], [W, Y, zf], [W, Y, zb], [0, Y, zb], [[0, 0], [W, 0], [W, D], [0, D]]);
  set(L.wall, 0.8, L.wk || 0); q([0, Y, zb], [0, Y, zf], [0, H, zf], [0, H, zb]); q([W, Y, zf], [W, Y, zb], [W, H, zb], [W, H, zf]); set(L.back, 0.75, L.bk || 0); q([0, Y, zb], [W, Y, zb], [W, H, zb], [0, H, zb]);
  set(L.ceil === 'dark' ? [0.03, 0.03, 0.032] : [0.7, 0.7, 0.68], 0.9, L.ceil === 'panel' ? 9 : 10); q([0, H, zb], [W, H, zb], [W, H, zf], [0, H, zf], [[0, D], [W, D], [W, 0], [0, 0]]);
  // skirting, back door
  set([0.1, 0.1, 0.1], 0.5, 10); const b = (x0, x1, y0, y1, z0, z1, skip) => { const own = R.quad; R.quad = (a, c, d, e, uv) => own.call(R, a, c, d, e, uv, [a, c, d, e].map(rp)); R.box(x0, x1, y0, y1, z0, z1, skip); R.quad = own; };
  /* a lid wider than the room, so that no sunlight comes in over the top of its walls */
  if (U.big) b(-0.7, W + 0.7, H + 0.03, H + 0.046, zb - 0.9, zf, 'u');
  b(0, W, Y, Y + 0.11, zb, zb + 0.018, 'bulr'); b(0, 0.018, Y, Y + 0.11, zb, zf, 'bulf'); b(W - 0.018, W, Y, Y + 0.11, zb, zf, 'burf');
  if (L.ceil === 'dark') { set([0.4, 0.41, 0.42], 0.35, 10, 0.8); const own = R.vert; R.vert = (p, n, uv) => own.call(R, p, n, uv, { rp: [W * 0.3, H - 0.5, D / 2] }); R.tube([[W * 0.3, H - 0.34, zf - 0.1], [W * 0.3, H - 0.34, zb]], 0.19, 12); R.vert = own; }
  for (const l of lamps((U.room || U.kind), W, D, H, th)) {
    const z = zf + l.z; if (l.hang) { set(L.ceil === 'globe' ? [0.62, 0.58, 0.5] : [0.03, 0.03, 0.03], 0.4, 10, 0.5); const own = R.vert; R.vert = (p, n, uv) => own.call(R, p, n, uv, { rp: [l.x, l.y, -l.z] }); R.tube([[l.x, H, z], [l.x, l.y + 0.16, z]], 0.006, 4); R.tube([[l.x, l.y + 0.17, z], [l.x, l.y + 0.12, z], [l.x, l.y, z]], [0.03, 0.06, 0.19], 14); R.tube([[l.x, l.y, z], [l.x, l.y + 0.11, z]], [0.185, 0.05], 14); R.vert = own; }
    set(L.lamp, 0.5, 11); const y = l.hang ? l.y + 0.02 : H - 0.004, a = l.w / 2, c = l.d / 2; q([l.x - a, y, z - c], [l.x + a, y, z - c], [l.x + a, y, z + c], [l.x - a, y, z + c], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (!l.hang) { set([0.6, 0.6, 0.58], 0.4, 10); for (const [x0, x1, z0, z1] of [[-a - 0.02, a + 0.02, -c - 0.02, -c], [-a - 0.02, a + 0.02, c, c + 0.02], [-a - 0.02, -a, -c, c], [a, a + 0.02, -c, c]]) b(l.x + x0, l.x + x1, H - 0.018, H, z + z0, z + z1, 't'); }
  }
}
export { DECAL };
