// The shops while the game runs. Near him every shop is a real room: real glass, furniture, a clerk, customers, a door
// that opens. Further off the same room is a picture behind the glass. What he breaks stays broken.
import * as THREE from 'three/webgpu';
import { buildFront, buildRoom, frontMesher, paneMesher, glassMesher, roomMesher, noMesher, FY, GLASS } from '../world/shops.js';
import { layout, fit, mirror, onWall, tintFor, FINISH } from '../world/rooms.js';
import { tintOf } from '../gfx/props.js';
import { shopMaterials, UNIT_ROW } from '../gfx/shopmat.js';
import { signTexture } from '../gfx/shopsigns.js';
import { BIG } from '../world/bigrooms.js';
import { EV } from '../core/events.js';
import { Gfx } from '../gfx/renderer.js';

const NEAR = 46, FAR = 74, BUILD = 400, DROP = 560;
const CLERK = { market: ['checkout', 0.75], market_b: ['checkout', 0.75], cafe: ['cafe_counter', -0.85], bakery: ['bakery_case', -0.8], pharmacy: ['pharm_counter', -0.75], arcade: ['prize_counter', -0.8], records: ['record_counter', -0.75], hotel: ['hotel_desk', -0.85], gym: ['checkout', -0.7], clothes: ['checkout', -0.7], clothes_b: ['checkout', -0.7], bank: ['bank_counter', -0.85], diner: ['diner_counter', -0.75], books: ['checkout', 0.7], florist: ['checkout', -0.7], shoes: ['checkout', -0.7], barber: ['barber_chair', -0.9], lobby: ['reception_desk', -0.8], lobby_b: ['reception_desk', -0.8], tech: ['tech_table', -0.8] };

export class Shops {
  constructor(app, units) {
    this.app = app; this.units = units; this.real = new Set(); this.stats = { panes: 0 }; this._t = 0; this._scan = 0;
    const rows = Math.ceil((units.reduce((m, u) => Math.max(m, u.id), 0) + 1) / UNIT_ROW); this.data = new Float32Array(UNIT_ROW * rows * 4); this.tex = new THREE.DataTexture(this.data, UNIT_ROW, rows, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this.grid = new Map(); for (const u of units) { const k = this._key(u.x, u.z); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(u); }
  }
  _key(x, z) { return Math.floor(x / 32) * 4096 + Math.floor(z / 32); }
  around(x, z, r) { const out = []; for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) { const c = this.grid.get(i * 4096 + j); if (c) for (const u of c) if (Math.hypot(u.x - x, u.z - z) < r) out.push(u); } return out; }

  build(scene, env, rooms) {
    const M = this.materials = shopMaterials(env, this.tex, signTexture(), rooms), blocks = new Map(), no = noMesher(), fars = new Map(); this.sets = []; this.scene = scene; this.no = no;
    // everywhere: the pictures behind the panes. The fronts themselves are built when he comes near (stream).
    for (const u of this.units) { if (!blocks.has(u.blk)) blocks.set(u.blk, []); blocks.get(u.blk).push(u); const fk = 'all'; let F = fars.get(fk); if (!F) fars.set(fk, F = paneMesher()); const v0 = F.pos.length / 3; buildFront(u, no, F, no); u.farV = [F, v0, F.pos.length / 3]; }
    const mesh = (m, mat, name, shadow, order = 0) => { if (!m.idx.length) return null; const o = new THREE.Mesh(m.geometry(), mat); o.name = name; o.castShadow = shadow; o.receiveShadow = true; o.renderOrder = order; scene.add(o); return o; };
    this._mesh = mesh; for (const F of fars.values()) { const o = mesh(F, M.far, 'shop_far', false); if (o) { o.receiveShadow = false; F.geo = o.geometry; } }
    for (const [blk, list] of blocks) this.sets.push({ blk, list, x: blk.cx, z: blk.cz, r: Math.hypot(blk.x1 - blk.x0, blk.z1 - blk.z0) / 2, on: false, job: null, front: null, glass: null, room: null });
    return this;
  }

  // The fronts, the glass and the rooms of the blocks round a point: built a few at a time, given back when far away.
  stream(x, z, budget = 2.5, reach = BUILD) {
    const t0 = performance.now(); let best = null, bd = 1e9; if (this.sending) { this._send(); return true; }
    for (const s of this.sets) { const d = Math.hypot(s.x - x, s.z - z) - s.r; if (s.on && d > DROP && !s.list.some(u => u.state)) { for (const k of ['front', 'glass', 'room']) if (s[k]) { this.scene.remove(s[k]); s[k].geometry.dispose(); s[k] = null; } s.on = false; } else if (!s.on && d < reach && (s.job ? d - 60 : d) < bd) { bd = s.job ? d - 60 : d; best = s; } }
    if (!best) return false; const s = best, J = s.job || (s.job = { i: 0, G: frontMesher(), C: glassMesher(), R: roomMesher() });
    while (J.i < s.list.length) { const u = s.list[J.i++]; if (u.gone) { u.vr = null; continue; } const vn = () => [J.G, J.C, J.R].map(m => m.pos.length / 3), v0 = vn(); u.panes.length = 0; buildFront(u, J.G, this.no, J.C); if (u.open) buildRoom(u, J.R); const v1 = vn(); u.vr = v0.map((v, k) => [v, v1[k]]); if (performance.now() - t0 > budget) return true; }
    // one mesh a frame, then its numbers to the graphics card one list a frame
    const M = this.materials, part = J.part = (J.part || 0) + 1; if (part === 1) { s.front = this._mesh(J.G, M.front, 'shop_front', true); if (s.front) s.front.visible = false; return true; } if (part === 2) { s.glass = this._mesh(J.C, M.glass, 'shop_glass', false, 2); if (s.glass) s.glass.visible = false; return true; } s.room = this._mesh(J.R, M.room, 'shop_room', true); s.job = null; s.on = true;
    if (s.glass) { s.glass.receiveShadow = false; s.glass.visible = false; } if (s.room) { s.room.visible = false; Gfx.shadowRange(s.room, 'near'); } if (s.front) Gfx.shadowRange(s.front, 'near'); this._scan = 0;
    const list = []; for (const k of ['front', 'glass', 'room']) if (s[k]) { const g = s[k].geometry; for (const a in g.attributes) list.push([g.attributes[a], 1]); if (g.index) list.push([g.index, 2]); } if (this.app.gfx.renderer._attributes && this.app.playing) { s.wait = true; this.sending = { s, list }; } return true;
  }
  _send() { const { s, list } = this.sending, A = this.app.gfx.renderer._attributes; let bytes = 0; while (list.length && bytes < 260000) { const [a, t] = list.shift(); bytes += a.array.byteLength; A.update(a, t); } if (!list.length) { this.sending = null; s.wait = false; this._scan = 0; } }

  // glass in the way: one thin box per column of panes, that rays ignore and he does not
  addSolids(solids) {
    for (const u of this.units) {
      if (!u.open) continue; u.cols = []; const cols = new Map(); for (const p of u.panes) { if (u.door && p.x0 >= u.door.x0 - 0.02 && p.x1 <= u.door.x1 + 0.02) { this._box(solids, u, p.x0, p.x1, p.y0, u.h, [p]); continue; } const k = p.x0.toFixed(2); if (!cols.has(k)) cols.set(k, []); cols.get(k).push(p); }
      for (const l of cols.values()) this._box(solids, u, l[0].x0 - 0.03, l[0].x1 + 0.03, 0, u.h, l);
    }
  }
  _box(solids, u, x0, x1, y0, y1, panes) { const a = this.at(u, x0, -GLASS - 0.05), b = this.at(u, x1, -GLASS + 0.05), box = solids.add(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), { type: 'pane', u, panes }); box.glass = true; u.cols.push(box); }
  at(u, x, o) { return [u.ox + u.tx * x + u.nx * o, u.oz + u.tz * x + u.nz * o]; }
  local(u, x, z) { const dx = x - u.ox, dz = z - u.oz; return [dx * u.tx + dz * u.tz, dx * u.nx + dz * u.nz]; }

  _set(u, k, v) { const i = u.id * 4 + k; if (this.data[i] !== v) { this.data[i] = v; this.tex.needsUpdate = true; } }

  // the room a point is in, if any
  roomAt(x, y, z) { if (y > 5.2) return null; const c = this._last; if (c && this._inside(c, x, y, z)) return c; for (const u of this.real) if (this._inside(u, x, y, z)) return this._last = u; return null; }
  _inside(u, x, y, z) { const [a, o] = this.local(u, x, z); return a > 0 && a < u.W && o < -GLASS && o > -GLASS - u.D && y < u.h; }

  // ---- furniture comes and goes ----
  furnish(u) {
    const P = this.app.props, rng = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(7 + u.id * 7919); u.state = 1; this.real.add(u); this._set(u, 0, 1);
    if (!u.items) {          /* each piece in the shop's colours */
      const V = u.var || { fin: 0, cs: 0 }, L = this.plan(u, rng), wash = V.fin ? tintOf(FINISH[V.fin]) + 32768 : 0;
      u.items = L.map(o => { const [x, z] = this.at(u, o.x, -GLASS + o.z), c = tintFor(o.id, V.cs, rng); return { id: o.id, x, y: FY + 0.012 + o.y, z, yaw: u.yaw + o.yaw, on: o.y > 0.5, b: c ? tintOf(c) : /plant|flower/.test(o.id) ? 0 : wash, a: /^arcade_cabinet/.test(o.id) ? 1 : 0, lens: o.id === 'pharm_cabinet' ? 36 : 32 }; });
    }
    u.props = []; this._rng = null; if (u.big) { u.todo = 0; u.dice = rng; for (const o of u.items) o.out = false; this._more(u, 60); return; }
    for (const o of u.items) { o.out = false; if (!this.app.propGfx.types[o.id]) continue; const p = P.add(o.id, o.x, o.y, o.z, o.yaw, { seed: rng(), indoor: 1, lens: o.lens ?? 32, a: o.a || 0, b: o.b || 0 }); if (!p) continue; o.out = true; p.item = o; p.room = u; if (o.q) P.restore(p, o); u.props.push(p); }
    if (!u.wrecked) this._people(u, rng);
  }
  // a big store has hundreds of pieces: a few dozen a frame, the front of the room first, then its people
  _more(u, n) {
    const P = this.app.props, T = this.app.propGfx.types; if (!u.sorted) { u.sorted = true; const d = o => (o.x - u.x) * u.nx + (o.z - u.z) * u.nz; u.items.sort((a, b) => d(b) - d(a)); }
    for (; u.todo < u.items.length && n > 0; u.todo++, n--) { const o = u.items[u.todo]; if (o.out || !T[o.id]) continue; const p = P.add(o.id, o.x, o.y, o.z, o.yaw, { seed: u.dice(), indoor: 1, lens: o.lens ?? 32, a: o.a || 0, b: o.b || 0 }); if (!p) continue; o.out = true; p.item = o; p.room = u; if (o.q) P.restore(p, o); u.props.push(p); }
    if (u.todo >= u.items.length) { u.todo = -1; if (!u.wrecked) this._people(u, u.dice); this.app.stores?.opened?.(u); }
  }
  // what stands where in this shop, in room space: its own layout, mirrored if its door is on the left, made to fit the room and to leave the way in free
  plan(u, rng = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(7 + u.id * 7919)) {
    const kind = u.room || u.kind, V = u.var || { lay: 0, ext: 0 }, T = this.app.propGfx.types, size = id => { const t = T[id]; return t ? [t.min[0], t.max[0], t.min[2], t.max[2], t.info.wall || onWall(id)] : null; };
    const L = layout(kind, u.W, u.D, rng, V.lay); if (u.mir) mirror(L, u.W); return fit(L, u.W, u.D, u.door ? [u.door.x0, u.door.x1] : null, size, rng, kind, V.ext);
  }
  unfurnish(u) {
    const P = this.app.props; u.items = u.items.filter(o => !o.out); for (const p of u.props) { if (p.dead) continue; if (p.st === 3) { p.room = null; continue; } u.items.push({ id: p.type, x: p.x, y: p.y, z: p.z, yaw: p.yaw, q: p.st === 0 ? null : [p.q.x, p.q.y, p.q.z, p.q.w], burn: p.burn, noGlass: p.noGlass }); P.remove(p); }
    if (u.big) { u.todo = -1; u.sorted = false; this.app.stores?.closed?.(u); } u.props = null; u.state = 0; this.real.delete(u); this._set(u, 0, u.wrecked ? 1 : 0);
    if (u.folk) { for (const ag of u.folk) if (ag.shop === u && ag.state !== 7) this.app.crowd.remove(ag); u.folk = null; }
  }

  // the building over these shops has come down
  // in small steps: a generator, run by sim/collapse.js
  *demolish(b) {
    const gone = new Set(); for (const u of b.units || []) { u.open = false; u.gone = true; }          /* closed at once */ for (const u of b.units || []) { yield 0; if (u.state) { const folk = u.folk; this.unfurnish(u); void folk; } u.items = []; u.open = false; u.gone = true; u.wrecked = true; gone.add(u.id); if (u.cols) for (const c of u.cols) { c.off = true; this.app.physics.refresh(c); } }
    if (!gone.size) return; const cut = (m, r) => { if (!m || !r || r[1] <= r[0]) return; const p = m.geometry.attributes.position; for (let i = r[0]; i < r[1]; i++) p.setXYZ(i, b.x, -40, b.z); p.addUpdateRange(r[0] * 3, (r[1] - r[0]) * 3); p.needsUpdate = true; };          /* only these corners are sent: the rest of the city's shop fronts have not moved */
    for (const s of this.sets) for (const u of s.list) if (gone.has(u.id)) { yield 0; if (u.vr) { cut(s.front, u.vr[0]); cut(s.glass, u.vr[1]); cut(s.room, u.vr[2]); } if (s.job) s.job = null; const [F, a, e] = u.farV; if (F.geo) cut({ geometry: F.geo }, [a, e]); }
  }

  _people(u, rng) {
    const C = this.app.crowd; if (!C || u.closed || u.fam || C.list.length > (C.limit || 400)) return; u.folk = []; const B = BIG[u.kind], spots = B ? B.staff : CLERK[u.kind] ? [CLERK[u.kind]] : [];
    const put = (x, z, yaw, act, clerk) => { const [wx, wz] = this.at(u, x, -GLASS + z), civ = C.civ, seen = u.folk.map(a => a.char); let char = 0; for (let t = 0; t < 8; t++) { char = civ[Math.floor(Math.random() * civ.length)]; if (!seen.includes(char)) break; } if (u.kind === 'biggym' && Math.random() < (clerk ? 1 : 0.35)) { const k = this.app.people.chars.findIndex(c => c.id === 'sport_m_04'); if (k >= 0) char = k; } if (clerk && u.kind === 'hospital') char = Math.max(0, this.app.people.chars.findIndex(c => c.id === 'medic_f_01')); const ag = C._add(u.blk, wx, wz, yaw + u.yaw, C.S.INDOOR, { act, char }); if (!ag) return; ag.char = char; ag.shop = u; ag.clerk = clerk; ag.y = FY + 0.012; ag.hx = wx; ag.hz = wz; u.folk.push(ag); };
    for (const spot of spots) { let nth = 0; for (const it of B ? u.items.filter(o => o.id === spot[0]) : u.items.filter(o => o.id === spot[0]).slice(0, 1)) { if (B && nth++ > 4) break; const [lx, lo] = this.local(u, it.x, it.z), a = it.yaw - u.yaw, q = spot[1]; put(lx + Math.sin(a) * q, lo + GLASS + Math.cos(a) * q, q < 0 ? a : a + Math.PI, 'idle_a', true); } }
    // customers stand where nothing else does
    const n = B ? Math.min(20, Math.round(u.W * u.D / B.crowd * (0.75 + rng() * 0.5))) : Math.floor(rng() * 3.4), taken = u.props.map(p => { const [x, o] = this.local(u, p.x, p.z); return [x, o + GLASS, p.rad]; }); for (let k = 0, tries = 0; k < n && tries < (B ? 300 : 40); tries++) { const x = 0.7 + rng() * (u.W - 1.4), z = -0.9 - rng() * (u.D - 2.6); if (taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] * 0.8 + 0.32)) continue; taken.push([x, z, 0.5]); put(x, z, rng() * 6.283, (B ? ['idle_look', 'phone_text', 'talk_a', 'listen', 'idle_a', 'idle_look_b', 'nod', 'phone_talk'][k % 8] : ['idle_look', 'idle_a', 'phone_text'][k % 3]), false); k++; }
  }

  // places on the floor of a furnished room where nothing stands: [{ x, z, lx, lz }], the deepest first
  spots(u, n, gap = 0.75) {
    const taken = u.props.map(p => { const [x, o] = this.local(u, p.x, p.z); return [x, o + GLASS, p.rad]; }), out = []; for (let k = 0; k < 160 && out.length < n; k++) { const lx = 0.6 + Math.random() * (u.W - 1.2), lz = -0.9 - Math.random() * (u.D - 1.7); if (taken.some(t => Math.hypot(t[0] - lx, t[1] - lz) < t[2] * 0.8 + 0.34) || out.some(o => Math.hypot(o.lx - lx, o.lz - lz) < gap)) continue; const [x, z] = this.at(u, lx, -GLASS + lz); out.push({ x, z, lx, lz }); } return out.sort((a, b) => a.lz - b.lz);
  }

  // ---- glass ----
  breakPane(u, k, vx = 0, vy = 0, vz = 0, by = null) {
    const m = this.data[u.id * 4 + 1]; if (Math.floor(m / 2 ** k) % 2) return false; this._set(u, 1, m + 2 ** k); this.stats.panes++; u.broken = true; const app = this.app;
    const p = u.panes.find(q => q.k === k) || (u.door && { x0: u.door.x0, x1: u.door.x1, y0: 0.4, y1: 2.2 }); if (!p) return false; const [x, z] = this.at(u, (p.x0 + p.x1) / 2, -GLASS), y = (p.y0 + p.y1) / 2, v = Math.hypot(vx, vy, vz) || 1, a = (p.x1 - p.x0) * (p.y1 - p.y0);
    app.particles.glassBurst(x, y, z, vx / v, 0.1, vz / v, Math.min(1.6, 0.35 + a * 0.25), { x: vx * 0.5, y: vy * 0.5, z: vz * 0.5 }); if (this._t - (this._snd || -1) > 0.05) { this._snd = this._t; app.audio?.glass(x, y, z, Math.min(1.4, 0.5 + a * 0.2)); }
    if (u.cols) for (const c of u.cols) if (c.ref.panes.some(q => q.k === k) && c.ref.panes.every(q => Math.floor(this.data[u.id * 4 + 1] / 2 ** q.k) % 2 || q.y0 > 1.5)) { c.off = true; this.app.physics.refresh(c); }
    app.crowd.alarm(x, z, 20, 1); if (by === 'hero' && this._t - (this._rep || -9) > 0.8) { this._rep = this._t; app.rep.report({ type: EV.PROPERTY, x, y, z, method: 'smash', detail: { what: 'shop', name: u.name, kind: u.kind } }); }
    return true;
  }
  // everything glass within r of a point
  shatter(x, y, z, r, vx = 0, vy = 0, vz = 0, by = null) {
    if (y - r > 5) return 0; let n = 0; for (const u of this.around(x, z, r + 8)) { if (u.shut) continue; const [lx, o] = this.local(u, x, z); if (Math.abs(o + GLASS) > r || lx < -r || lx > u.W + r) continue; const done = new Set();
      for (const p of u.panes) { if (done.has(p.k)) continue; const dx = lx - Math.max(p.x0, Math.min(p.x1, lx)), dy = y - Math.max(p.y0, Math.min(p.y1, y)); if (Math.hypot(dx, dy, o + GLASS) < r) { done.add(p.k); if (this.breakPane(u, p.k, vx, vy, vz, by)) n++; } }
      if (u.door && lx > u.door.x0 - r * 0.6 && lx < u.door.x1 + r * 0.6 && y - r < 2.2 && this.breakPane(u, 15, vx, vy, vz, by)) n++; }
    return n;
  }
  // glass between two points (heat vision, bullets, thrown things); returns the first pane crossed
  crossing(ax, ay, az, bx, by, bz) {
    let best = null, bt = 2; const mx = (ax + bx) / 2, mz = (az + bz) / 2, r = Math.hypot(bx - ax, bz - az) / 2 + 9; if (Math.min(ay, by) > 5 || r > 220) return null;
    for (const u of this.around(mx, mz, r)) { if (u.shut) continue; const [a0, o0] = this.local(u, ax, az), [a1, o1] = this.local(u, bx, bz), p0 = o0 + GLASS, p1 = o1 + GLASS; if (p0 * p1 >= 0) continue; const t = p0 / (p0 - p1); if (t >= bt) continue; const x = a0 + (a1 - a0) * t, y = ay + (by - ay) * t, m = this.data[u.id * 4 + 1];
      let k = -1; for (const p of u.panes) if (x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1 && !(Math.floor(m / 2 ** p.k) % 2)) k = p.k; if (k < 0 && u.door && x > u.door.x0 && x < u.door.x1 && y < u.door.y1 && this.data[u.id * 4 + 3] < 0.3 && !(Math.floor(m / 2 ** 15) % 2)) k = 15; if (k >= 0) { bt = t; best = { u, k, t }; } }
    return best;
  }
  // something moving fast is about to go through a window
  sweep(x, y, z, v, r, by = null) { const s = Math.hypot(v.x, v.y, v.z); if (s < 4 || y > 5.5) return; const d = (r + s * 0.05) / s, g = this.crossing(x - v.x * 0.03, y, z - v.z * 0.03, x + v.x * d, Math.max(0.3, y + v.y * d), z + v.z * d); if (g) this.shatter(x + v.x * d * g.t, y, z + v.z * d * g.t, Math.max(0.7, r), v.x, v.y, v.z, by); }
  burn(u, v) { u.burn = Math.min(1, (u.burn || 0) + v); this._set(u, 2, u.burn); }

  // ---- time ----
  update(dt, cam) {
    this._t += dt; const app = this.app, c = cam.position, hero = app.player.pos, fast = app.player.speed; this._scan -= dt;
    if (this._scan <= 0) {
      this._scan = 0.12; const want = c.y < 60 ? this.around(c.x, c.z, NEAR).filter(u => u.open && !u.state).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)) : [];
      this.queue = fast > 70 ? want.filter(u => Math.hypot(u.x - c.x, u.z - c.z) < 18) : want;
      for (const u of this.real) { const d = Math.hypot(u.x - c.x, u.z - c.z); if (d > FAR || c.y > 90) { this.unfurnish(u); break; } }
      // which meshes are worth drawing
      for (const s of this.sets) { if (s.wait) continue; const d = Math.hypot(s.x - c.x, s.z - c.z) - s.r, any = s.list.some(u => u.state || u.wrecked); if (s.front) { s.front.visible = d < 420; s.front.castShadow = d < 70; } if (s.glass) s.glass.visible = any; if (s.room) s.room.visible = any; }
    }
    /* building goes on in quiet frames; a frame that is late already is left alone, but never two in a row */ this._usual = (this._usual || dt) + (dt - (this._usual || dt)) * 0.05; if (dt < this._usual * 1.3 + 0.001 || this._waited) { this._waited = false; this.stream(c.x, c.z); } else this._waited = true; this._traffic(dt); for (const u of this.real) if (u.todo >= 0) { this._more(u, 26); break; }
    if (this.queue && this.queue.length) this.furnish(this.queue.shift());
    // soft shadows under furniture and people
    const K = app.contact; if (K) {
      K.begin(); const fy = FY + 0.034;
      for (const u of this.real) { if (Math.hypot(u.x - c.x, u.z - c.z) > 30) continue;
        for (const p of u.props) { if (p.dead || p.st !== 0 || p.y > 0.6) continue; const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), thin = p.mass < 40; K.put(p.x + cx * cs + cz * sn, fy, p.z + cz * cs - cx * sn, p.yaw, (p.x1 - p.x0) / 2, (p.z1 - p.z0) / 2, thin ? 0.22 : 0.34, thin ? 0.62 : 0.85); }
        if (u.folk) for (const ag of u.folk) if (ag.shop === u && ag.y < 0.5 && ag.state !== 7) K.put(ag.x, fy, ag.z, ag.yaw, 0.2, 0.15, 0.26, 0.85); }
      if (hero.y < 1.6 && this.roomAt(hero.x, 0.6, hero.z)) K.put(hero.x, fy, hero.z, 0, 0.2, 0.2, 0.26 + hero.y * 0.4, Math.max(0, 0.85 - hero.y * 0.45));
      K.end();
    }
    // doors open for whoever stands before them
    for (const u of this.real) {
      if (!u.door || u.closed) continue; const [x, z] = u.dp || (u.dp = this.at(u, (u.door.x0 + u.door.x1) / 2, -GLASS)); let open = Math.hypot(hero.x - x, hero.z - z) < 1.9 && hero.y < 3; if (!open && u.folk) for (const ag of u.folk) if (ag.leaving && Math.hypot(ag.x - x, ag.z - z) < 1.8) open = true;
      const o = u.id * 4 + 3, v = this.data[o], w = v + ((open ? 1 : 0) - v) * (1 - Math.exp(-dt * (open ? 7 : 2.6))); if (Math.abs(w - v) > 0.0015) this._set(u, 3, w);
    }
  }
  // the shop whose door he stands at, or whose room he is in
  tight(x, z) { for (const u of this.real) { if (Math.abs(u.x - x) > 24 || Math.abs(u.z - z) > 24) continue; const [a, o] = this.local(u, x, z); if (a > -0.2 && a < u.W + 0.2 && o < -GLASS && o > -GLASS - u.D) return u; if (u.door && o >= -GLASS && o < 1.5 && a > u.door.x0 - 0.5 && a < u.door.x1 + 0.5) return u; } return null; }
  // walking at the door a little to one side: he drifts to the middle of it, as anyone does
  guide(u, p, dt) {
    if (!u.door) return; const [a, o] = this.local(u, p.pos.x, p.pos.z), g = o + GLASS; if (g > 1.3 || g < -1.0) return; const vn = p.vel.x * u.nx + p.vel.z * u.nz, vt = p.vel.x * u.tx + p.vel.z * u.tz; if (Math.abs(vn) < 0.4 || Math.abs(vn) < Math.abs(vt) * 0.6 || (g > 0) === (vn > 0)) return;
    const off = (u.door.x0 + u.door.x1) / 2 - a, w = (u.door.x1 - u.door.x0) / 2; if (Math.abs(off) > w + 0.45) return; const free = Math.max(0, w - 0.4), d = Math.sign(off) * Math.max(0, Math.abs(off) - free), m = Math.max(-dt * 2.4, Math.min(dt * 2.4, d)); p.pos.x += u.tx * m; p.pos.z += u.tz * m;
  }
  // customers come and go by the door, in their own time
  _traffic(dt) {
    if ((this._folkT = (this._folkT || 3) - dt) > 0) return; this._folkT = 1.4 + Math.random() * 2; const C = this.app.crowd, hero = this.app.player.pos; if (!C || !this.real.size) return;
    const L = [...this.real].filter(u => u.door && u.folk && !u.closed && !u.wrecked && !(u.burn > 0.2) && Math.hypot(u.x - hero.x, u.z - hero.z) < 60); if (!L.length) return; const u = L[Math.floor(Math.random() * L.length)], S = C.S, inn = u.folk.filter(a => a.shop === u && !a.clerk && a.state === S.INDOOR), idle = inn.filter(a => !a.leaving);
    if (inn.some(a => a.leaving)) return; if (idle.length && (idle.length > 3 || Math.random() < 0.5)) { const ag = idle[Math.floor(Math.random() * idle.length)]; ag.leaving = { path: this.doorOut(u), t: 0, calm: true }; C._gait(ag, 0); return; }
    const [dx, dz] = this.at(u, (u.door.x0 + u.door.x1) / 2, 1.3); let best = null, bd = 11; for (const ag of C.around(dx, dz, 11)) { if (ag.state !== S.WALK || (ag.kind && ag.kind !== 'civilian') || ag.trail || ag.shop || ag.victim || ag.dead || ag.custody || ag.alarm > 0 || Math.abs(ag.y) > 0.6) continue; const d = Math.hypot(ag.x - dx, ag.z - dz); if (d < bd && this.app.solids.clear(ag.x, 1, ag.z, dx, 1, dz)) { bd = d; best = ag; } }
    if (!best) return; const sp = this.spots(u, 1)[0]; if (!sp) return; const out = this.doorOut(u); best.shop = u; best.state = S.INDOOR; best.leaving = { path: [out[1], out[0], [sp.x, sp.z]], t: 0, calm: true, stay: true }; best.filming = false; u.folk.push(best); C._gait(best, 0);
  }
  doorOut(u) { return [this.at(u, (u.door.x0 + u.door.x1) / 2, -GLASS - 1.1), this.at(u, (u.door.x0 + u.door.x1) / 2, 1.6)]; }
}
