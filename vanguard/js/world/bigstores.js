// Which buildings give their whole ground floor to one big store: supermarkets, department stores, a cinema, a food hall ...
// Runs after every small shop has been planned, with its own dice, so nothing else in the city moves. The other streets of such a
// house get its display windows; the shops at its back stay if there is room for them.
import { SHOPS } from '../gfx/shopsigns.js';
import { layoutsOf, stylesOf, FINISH } from './rooms.js';
import { BIG } from './bigrooms.js';

const GAP = 0.16;
// kind, how far from the middle of the town, districts (null: anywhere), how many, deepest useful room
const OLD = [
  ['super', 95, null, 26], ['cinema', 120, null, 27], ['depart', 150, null, 30], ['resto', 60, null, 16], ['bigbank', 175, null, 20], ['bigbooks', 195, null, 20], ['bigpharm', 130, null, 17], ['electro', 215, null, 22], ['biggym', 240, null, 22], ['furni', 265, null, 27],
  ['dealer', 230, null, 19], ['foodhall', 160, null, 26], ['super', 300, null, 26], ['resto', 280, null, 17], ['hardware', 330, null, 26], ['cinema', 480, ['lantern'], 27], ['depart', 420, ['strand', 'calder', 'saltmarket'], 28], ['super', 520, ['calder', 'saltmarket'], 24], ['bigpharm', 460, ['saltmarket', 'calder'], 17], ['resto', 450, ['strand', 'lantern'], 17],
  ['hardware', 760, ['east'], 20], ['dealer', 800, ['east'], 20], ['super', 720, ['east'], 20], ['furni', 850, ['east'], 20], ['electro', 780, ['east'], 20],
];
const NORTH = [['super', 60, null, 26], ['foodhall', 120, null, 26], ['cinema', 170, null, 27], ['resto', 90, null, 17], ['depart', 220, null, 28], ['bigbooks', 250, null, 20], ['hardware', 300, null, 26], ['dealer', 330, null, 19], ['bigpharm', 200, null, 17], ['super', 380, null, 26], ['biggym', 280, null, 22], ['bigbank', 150, null, 20], ['furni', 350, null, 26], ['electro', 260, null, 22]];
// the mall of Eastmarket, left to right along its front: [kind, name, share of the width]
export const MALL = [['super', 'MEGAMARK', 40], ['electro', 'OHMWORLD', 24], ['foodhall', 'THE GALLEY', 30], ['cinema', 'PARAGON', 24], ['depart', 'ASHWORTH', 32], ['furni', 'NORDHAVN', 28]];

export function bigStores(units, city, mk = 4711) {
  let k = mk; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, used = {}, taken = [], gone = new Set(); let id = units.reduce((m, u) => Math.max(m, u.id), -1) + 1;
  const names = {}; SHOPS.forEach((s, i) => (names[s.kind] = names[s.kind] || []).push(i));
  const frames = v => { const b = v.b, hw = v.w / 2, hd = v.d / 2; return [{ n: [0, 1], a: [b.x - hw, b.z + hd], t: [1, 0], len: v.w }, { n: [1, 0], a: [b.x + hw, b.z + hd], t: [0, -1], len: v.d }, { n: [0, -1], a: [b.x + hw, b.z - hd], t: [-1, 0], len: v.w }, { n: [-1, 0], a: [b.x - hw, b.z - hd], t: [0, 1], len: v.d }]; };
  const make = (b, F, f, x0, x1, D, kind, shop, gap, o = {}) => {
    const s = SHOPS[shop], g = F[f], U = { id: id++, b, blk: b.blk0, f, vol: b.volumes[0], ox: g.a[0] + g.t[0] * x0, oz: g.a[1] + g.t[1] * x0, tx: g.t[0], tz: g.t[1], nx: g.n[0], nz: g.n[1], u0: x0, u1: x1, W: x1 - x0, h: b.shopH, D: D - GAP, kind, shop, s, name: s.name, front: s.front, open: true, seed: rnd(), state: 0, mask: 0, panes: [], big: true, gap, ...o };
    U.yaw = Math.atan2(U.nx, U.nz); U.x = U.ox + U.tx * U.W / 2; U.z = U.oz + U.tz * U.W / 2; U.cx = U.x - U.nx * U.D / 2; U.cz = U.z - U.nz * U.D / 2;
    if (!o.of) { const n = used['v' + kind] = (used['v' + kind] ?? Math.floor(rnd() * 5)) + 1; U.var = { lay: n % layoutsOf(kind), th: n % stylesOf(kind), mir: rnd() < 0.5 ? 1 : 0, fin: Math.floor(rnd() * FINISH.length), ext: 0, cs: rnd() }; } else U.var = o.of.var;
    units.push(U); b.units.push(U); return U;
  };
  const drop = (b, keep) => { for (const u of b.units) if (!keep(u)) gone.add(u); b.units = b.units.filter(keep); };
  const nameOf = kind => { const L = names[kind]; used[kind] = (used[kind] ?? Math.floor(rnd() * 3)) + 1; return L[used[kind] % L.length]; };
  const lots = []; for (const blk of city.blocks) for (const b of blk.lots) if (b.units && b.units.length) { b.blk0 = blk; lots.push(b); }

  const place = (list, cx, cz, north) => { const L = lots.filter(b => !!b.blk0.north === north && !b.big && !b.units.some(u => u.fam) && b.style !== 'tenement'); for (const [kind, want, where, deep] of list) {
    const [mw, md] = BIG[kind].min; let best = null, bs = 1e9; for (const b of L) {
      if (b.big || where && !where.includes(b.blk0.district)) continue; const v = b.volumes[0], r = Math.hypot(b.x - cx, b.z - cz), F = frames({ b, w: v.w, d: v.d });
      for (const f of [0, 1, 2, 3]) { const front = b.units.filter(u => u.f === f && !u.side); if (!front.length || front[0].gap > 11) continue; const W = F[f].len - 1.4, full = (f % 2 ? v.w : v.d) - 1.2; if (W < mw || W > 46 || full < md) continue;
        if (taken.some(t => Math.hypot(t.x - b.x, t.z - b.z) < (t.kind === kind ? 330 : 52))) continue; const e = Math.abs(r - want) + Math.abs(W - 34) * 1.5 + (b.floors > 30 ? 40 : 0) + (kind === 'cinema' && b.groundH < 4.6 ? 60 : 0) + (b.open ? -30 : 0) * (where ? 1 : 0); if (e < bs) { bs = e; best = { b, f, W, full, F, gap: front[0].gap }; } }
    }
    if (!best) continue; const { b, f, F, full, gap } = best, v = b.volumes[0], back = (f + 2) % 4, room = Math.min(full, deep); let D = room; b.big = kind; taken.push({ kind, x: b.x, z: b.z });
    /* the shops on the far street stay when the two rooms do not meet */
    const stay = b.strip[back] && b.strip[back] + D + 0.6 < (f % 2 ? v.w : v.d), streets = [1, 3].map(q => (f + q) % 4).filter(q => b.units.some(u => u.f === q)), shopB = b.strip[back];
    drop(b, u => stay && u.f === back && !u.side); const h = b.shopH = Math.max(b.shopH, Math.min(b.groundH - 0.42, 5.05)); for (const u of b.units) u.h = h; b.strip = [0, 0, 0, 0]; b.strip[f] = D; if (stay) b.strip[back] = shopB; else D = b.strip[f] = room;
    const shop = nameOf(kind), U = make(b, F, f, 0.7, F[f].len - 0.7, D, kind, shop, gap); for (const q of streets) { const len = F[q].len, w = Math.min(D - 0.3, len - 1.4); if (w > 3) make(b, F, q, q === (f + 1) % 4 ? 0.7 : len - 0.7 - w, q === (f + 1) % 4 ? 0.7 + w : len - 0.7, D, kind, shop, 5, { open: false, side: true, of: U }); }
  } };
  /* the mall first: six big stores side by side along the car park */
  const m = lots.find(b => b.blk0.kind === 'mall' || b.volumes[0].w > 150 && b.open); if (m) { const v = m.volumes[0], F = frames({ b: m, w: v.w, d: v.d }), sum = MALL.reduce((a, q) => a + q[2], 0), free = F[0].len - 1.4 - 0.7 * (MALL.length - 1), D = Math.min(v.d - 2, 38); drop(m, () => false); m.big = 'mall'; m.shopH = Math.max(m.shopH, Math.min(m.groundH - 0.42, 5.05)); m.strip = [D, 0, 0, 0]; let x = 0.7;
    city.mall = { b: m, x: m.x, z: m.z + v.d / 2, w: v.w, blk: m.blk0, stores: MALL.map(([kind, name, share]) => { const w = free * share / sum, i = SHOPS.findIndex(s => s.kind === kind && s.name === name), U = make(m, F, 0, x, x + w, D, kind, i, 6); x += w + 0.7; return U; }) }; taken.push({ kind: 'mall', x: m.x, z: m.z }); }
  place(OLD, 0, 0, false); const N = lots.filter(b => b.blk0.north && !b.open), c = N.length ? [0, 1].map(i => N.reduce((a, b) => a + (i ? b.z : b.x), 0) / N.length) : null; if (c) place(NORTH, c[0], c[1], true);
  place([['hospital', 210, null, 24]], 0, 0, false); if (c) place([['hospital', 170, null, 24]], c[0], c[1], true);          /* last, so that everything above stays where it was */
  for (const b of lots) delete b.blk0; for (let i = units.length - 1; i >= 0; i--) if (gone.has(units[i])) units.splice(i, 1); return units;
}
