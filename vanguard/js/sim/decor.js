// Decorating: the pieces he owns (bought on the phone) are placed in a place of his: the penthouse, later the fortress.
// What is not placed is in storage, so nothing he owns can be lost: storage is simply "owned and not placed".
// In decorate mode he walks about as usual and the piece in hand previews where he looks.
import * as THREE from 'three/webgpu';
import { P } from '../gfx/particles.js';
import { CATALOG, item, build, setup, forget, detail, flicker, watch, most } from '../gfx/furniture.js';
import { isThing, moveThing, playThing } from '../gfx/things.js';

const GRID = 0.25, TURN = Math.PI / 12, REACH = 16, MASK = ['punch', 'heat', 'grab', 'slam', 'stare', 'arrest', 'speak', 'block', 'scan', 'descend', 'phone', 'photo', 'helmet', 'map'];
const snap = v => Math.round(v / GRID) * GRID;

// where a fire burns in a piece: height, depth (the front is -), half width, spread, size of the flames
const FIRE = { firepit: [0.36, 0, 0.2, 0.3, 0.21], fireplace: [0.17, 0.02, 0.24, 0.12, 0.2] };
export class Decor {
  constructor(app) {
    this.app = app; this.places = {}; this.items = []; this.on = false; this.hold = null; this.sel = 0; this.undo = []; this.was = {}; this.hover = null; this.place = null; this.wheel = 0; this.keys = new Set();
    this.root = new THREE.Group(); this.root.name = 'decor'; app.gfx.scene.add(this.root); setup({ small: app.gfx.presetName === 'low', tv: app.propGfx?.news, app }); this.uid = 0;
    const box = new THREE.BoxGeometry(1, 1, 1); this.frame = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0x59e08a, depthTest: false, transparent: true })); this.frame.renderOrder = 9; this.frame.visible = false; app.gfx.scene.add(this.frame);
    const d = this.el = document.createElement('div'); d.className = 'decor-ui'; (app.hud?.root || document.body).append(d);
    addEventListener('wheel', e => { if (this.on) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('keydown', e => { if (this.on && !e.repeat) this.keys.add(e.code); });
  }
  // a place of his: has(x, y, z) says whether a point belongs to it
  addPlace(name, label, has) { this.places[name] = { name, label, has }; }
  where(x, y, z) { for (const k in this.places) if (this.places[k].has(x, y, z)) return this.places[k]; return null; }
  get os() { return this.app.phone?.os; }
  owned() { const own = this.os?.s?.own || {}; return CATALOG.filter(q => own['p_' + q.id]); }
  // how many of a piece he has, how many of them stand somewhere, and how many are in storage. own['p_<id>'] is the number (1 in old saves)
  count(id) { const n = Number(this.os?.s?.own?.['p_' + id]) || 0, out = this.items.reduce((k, i) => k + (i.id === id), 0) + (this.hold?.id === id ? 1 : 0); return { own: n, out, left: Math.max(0, n - out), most: most(id) }; }
  // one more of it, bought or given: straight into storage
  add(id) { const own = this.os?.s?.own, c = this.count(id); if (!own || !item(id) || c.own >= c.most) return false; own['p_' + id] = c.own + 1; return true; }
  stored() { return this.owned().filter(q => this.count(q.id).left > 0); }

  // ---------------------------------------------------------------- saving
  data() { return { v: 2, items: this._all().map(i => ({ id: i.id, u: i.u, p: i.place, x: +i.x.toFixed(3), y: +i.y.toFixed(3), z: +i.z.toFixed(3), r: +i.r.toFixed(4), c: i.c })) }; }
  _all() { return this.hold && this.hold.from ? [...this.items, this.hold.from] : this.items; }          /* a piece in his hand is saved where it stood */
  load(d) {
    for (const i of this.items) this._drop(i); this.items = []; this.hold = null; this.undo = []; const n = {}, ids = new Set(), own = this.os?.s?.own;
    /* saves from before (v 1) have one of each and no number of their own; they get one here. Placed always means owned */
    for (const q of Array.isArray(d?.items) ? d.items : []) { if (!q || !item(q.id) || ![q.x, q.y, q.z, q.r].every(Number.isFinite) || (n[q.id] || 0) >= most(q.id)) continue; n[q.id] = (n[q.id] || 0) + 1; if (own && !((Number(own['p_' + q.id]) || 0) >= n[q.id])) own['p_' + q.id] = n[q.id]; let u = Number.isInteger(q.u) && q.u > 0 && !ids.has(q.u) ? q.u : 0; if (!u) { u = this.uid + 1; while (ids.has(u)) u++; } ids.add(u); this.uid = Math.max(this.uid, u); this._put({ id: q.id, u, place: String(q.p || 'home'), x: q.x, y: q.y, z: q.z, r: q.r, c: q.c | 0 }); }
  }
  save() { this.app.progress?.save?.(); }

  // ---------------------------------------------------------------- pieces in the world
  _gone(g) { if (g) { this.root.remove(g); forget(g); } }
  _mesh(i) { if (i.g && i.gc === i.c) return i.g; if (i.g) this._gone(i.g); i.g = build(i.id, i.c); i.gc = i.c; this.root.add(i.g); return i.g; }
  _pose(i) { const g = this._mesh(i); g.position.set(i.x, i.y, i.z); g.rotation.y = i.r; g.visible = true; }
  // its box in the world: [x0, y0, z0, x1, y1, z1]
  _box(i) { const it = item(i.id), cs = Math.abs(Math.cos(i.r)), sn = Math.abs(Math.sin(i.r)); if (it.wall) { const hw = it.w / 2 * cs + it.d * sn, hd = it.w / 2 * sn + it.d * cs; return [i.x - hw, i.y - it.h / 2, i.z - hd, i.x + hw, i.y + it.h / 2, i.z + hd]; } const hw = (it.w * cs + it.d * sn) / 2, hd = (it.w * sn + it.d * cs) / 2; return [i.x - hw, i.y, i.z - hd, i.x + hw, i.y + it.h, i.z + hd]; }
  _put(i) { i.u ||= ++this.uid; this._pose(i); const it = item(i.id); if (!it.wall && !it.flat && it.h > 0.3) { const B = this._box(i); i.solid = this.app.solids.add(B[0], B[1], B[2], B[3], B[4], B[5], { type: 'decor' }); } this.items.push(i); }
  _drop(i) { if (i.solid) { i.solid.off = true; i.solid = null; } if (i.g) { this._gone(i.g); i.g = null; } const k = this.items.indexOf(i); if (k >= 0) this.items.splice(k, 1); }
  _snapshot() { this.undo.push(JSON.stringify(this.data().items)); if (this.undo.length > 40) this.undo.shift(); }
  _restore(json) { const hold = this.hold, u = this.undo; if (hold?.g) this._gone(hold.g); this.hold = null; this.load({ items: JSON.parse(json) }); this.undo = u; }

  // ---------------------------------------------------------------- the mode
  toggle() { if (this.on) this.exit(); else this.enter(); }
  enter() {
    const p = this.app.player.pos, P = this.where(p.x, p.y + 0.6, p.z); if (!P) { this.app.hud?.toast('Decorate', 'You can only decorate at home.'); return; }
    this.on = true; this.place = P; this.app.input.mask = new Set(MASK); this.app.input.rawHit = { slam: false }; this.app.input.raw = { slam: true };          /* the key that opened it is still down */ this.keys.clear(); this.wheel = 0; this.el.classList.add('on'); this._pick(0); this._paint();
  }
  exit() { if (!this.on) return; if (this.hold) this._away(true); this.on = false; this.app.input.mask = null; this.frame.visible = false; this.el.classList.remove('on'); this.hover = null; this.save(); }
  // take piece number n of storage in hand (nothing if storage is empty)
  _pick(n) { const S = this.stored(); if (this.hold && !this.hold.from) { this._gone(this.hold.g); this.hold = null; } if (this.hold) return; const L = this.stored(); if (!L.length) { this.sel = 0; return; } this.sel = ((n % L.length) + L.length) % L.length; const q = L[this.sel]; this.hold = { id: q.id, c: 0, r: null, from: null, g: null }; void S; }
  // put what he holds back: to where it stood (cancel) or into storage
  _away(back) { const h = this.hold; if (!h) return; if (h.g) this._gone(h.g); this.hold = null; if (back && h.from) this._put(h.from); }
  _edge(a) { const H = this.app.input.rawHit; if (!H || !H[a]) return false; H[a] = false; return true; }

  step(dt) {
    const app = this.app; if (!this.on) return; const p = app.player.pos; if (!this.place.has(p.x, p.y + 0.6, p.z) || app.menu?.open && false) { this.exit(); app.hud?.toast('Decorate', 'Finished: you left the room.'); return; }
    const K = this.keys, key = c => K.has(c), click = this._edge('punch'), turn = (this._edge('stare') ? 1 : 0) - (this._edge('grab') ? 1 : 0) + this.wheel, colour = this._edge('descend'), away = this._edge('block') || key('Delete'), done = this._edge('slam') || key('Enter'), next = (this._edge('scan') || key('Digit2') ? 1 : 0) - (key('Digit1') ? 1 : 0), undo = key('KeyZ'), free = app.input.raw?.boost; K.clear(); this.wheel = 0; this._edge('heat');
    if (done) { this.exit(); return; }
    if (undo && this.undo.length) { this._restore(this.undo.pop()); this._paint(); app.audio?.ui('tap'); this.save(); }
    // where he is looking
    const cam = app.gfx.camera, d = this._d || (this._d = new THREE.Vector3()); cam.getWorldDirection(d); const o = cam.position, hit = app.solids.raycast(o.x, o.y, o.z, d.x, d.y, d.z, REACH + 6, this._hit || (this._hit = {}), this.hold?.from?.solid || null);
    const H = hit ? { x: o.x + d.x * hit.t, y: o.y + d.y * hit.t, z: o.z + d.z * hit.t, nx: hit.nx, ny: hit.ny, nz: hit.nz } : null;
    if (this.hold) {
      const h = this.hold, it = item(h.id); if (next) { if (h.from) this._away(true); this._pick(this.sel + next); this._paint(); return; }
      if (colour) { h.c = (h.c + 1) % it.cols.length; if (h.g) { this._gone(h.g); h.g = null; } this._paint(); }
      if (h.r == null) h.r = Math.round((app.player.yaw + Math.PI) / TURN) * TURN; if (turn) h.r += turn * TURN;
      let ok = false, x = 0, y = 0, z = 0, r = h.r;
      if (H && it.wall && Math.abs(H.ny) < 0.3 && hit.box?.ref?.type !== 'decor') {          /* a wall, not the side of a sofa */ r = Math.atan2(H.nx, H.nz); x = H.x + H.nx * 0.02; z = H.z + H.nz * 0.02; y = free ? H.y : snap(H.y); if (!free) { if (Math.abs(H.nx) > 0.7) z = snap(z); else x = snap(x); } ok = this.place.has(x + H.nx * 0.3, y, z + H.nz * 0.3); }
      else if (H && !it.wall && H.ny > 0.7) {
        x = free ? H.x : snap(H.x); z = free ? H.z : snap(H.z); y = H.y;
        if (!free && !it.flat) { /* a wall close behind or beside it: stand flush against it, back to the wall */ let best = Math.max(it.w, it.d) / 2 + 0.45, w = null; const out = this._w || (this._w = {}); for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = app.solids.raycast(x, y + Math.min(0.5, it.h * 0.6), z, ax, 0, az, best, out, h.from?.solid || null); if (q && q.t < best && Math.abs(q.ny) < 0.3 && q.box?.ref?.type !== 'decor') { best = q.t; w = { ax, az, t: q.t }; } } if (w) { r = Math.atan2(-w.ax, -w.az); const k = w.t - it.d / 2 - 0.02; x += w.ax * k; z += w.az * k; h.r = r; } }
        ok = this.place.has(x, y + 0.5, z);
      }
      if (H) { if (!h.g) { h.g = build(h.id, h.c); this.root.add(h.g); } h.g.visible = true; h.g.position.set(x, y, z); h.g.rotation.y = r; const B = this._box({ id: h.id, x, y, z, r }); this.frame.visible = true; this.frame.position.set((B[0] + B[3]) / 2, (B[1] + B[4]) / 2, (B[2] + B[5]) / 2); this.frame.scale.set(B[3] - B[0] + 0.04, B[4] - B[1] + 0.04, B[5] - B[2] + 0.04); this.frame.material.color.setHex(ok ? 0x59e08a : 0xff3b30); } else { if (h.g) h.g.visible = false; this.frame.visible = false; }
      if (away) { if (h.from) this._snapshot(); this._away(false); this._paint(); app.audio?.ui('tap'); this.save(); return; }          /* into storage, hands empty */
      if (click && ok) { if (!h.from) this._snapshot(); const g = h.g; this.hold = null; const i = { id: h.id, u: h.from?.u, place: this.place.name, x, y, z, r, c: h.c, g, gc: h.c }; this._put(i); app.audio?.ui('notify'); this._pick(this.sel); this._paint(); this.save(); }
      else if (click) app.hud?.toast('Decorate', it.wall ? 'That one hangs on a wall.' : 'It does not fit there.');
      return;
    }
    // empty hands: look at a piece to pick it up
    let best = REACH, hov = null; for (const i of this.items) { if (i.place !== this.place.name) continue; const t = rayBox(o, d, this._box(i)); if (t != null && t < best && (!hit || t < hit.t + 0.3)) { best = t; hov = i; } }
    this.hover = hov; if (hov) { const B = this._box(hov); this.frame.visible = true; this.frame.position.set((B[0] + B[3]) / 2, (B[1] + B[4]) / 2, (B[2] + B[5]) / 2); this.frame.scale.set(B[3] - B[0] + 0.05, B[4] - B[1] + 0.05, B[5] - B[2] + 0.05); this.frame.material.color.setHex(0xffffff); } else this.frame.visible = false;
    if (hov && (click || away || colour)) {
      this._snapshot(); if (colour) { hov.c = (hov.c + 1) % item(hov.id).cols.length; this._pose(hov); this.save(); this._paint(); return; }
      this._drop(hov); if (away) { app.audio?.ui('tap'); this.save(); this._paint(); return; }
      this.hold = { id: hov.id, c: hov.c, r: hov.r, from: { id: hov.id, u: hov.u, place: hov.place, x: hov.x, y: hov.y, z: hov.z, r: hov.r, c: hov.c }, g: null }; this._paint();
    } else if (next) { this._pick(next > 0 ? this.sel : this.sel - 1); this._paint(); }
  }
  // a real fire: flames, a little smoke-free heat and now and then a spark
  _burn(i) {
    const f = FIRE[i.id], P0 = this.app.particles, t = this.app.time || 0; if (t - (i.fT || 0) < 0.045 && t >= (i.fT || 0)) return; i.fT = t; const s = Math.sin(i.r), c = Math.cos(i.r), a = (Math.random() + Math.random() - 1) * f[2], b = f[1] + (Math.random() - 0.5) * f[3], x = i.x + a * c + b * s, z = i.z - a * s + b * c, k = f[4] * (0.7 + Math.random() * 0.6) * (1 - 0.5 * Math.abs(a) / f[2]);
    P0.spawn(P.FLAME, x, i.y + f[0] + k * 0.75, z, { vx: (Math.random() - 0.5) * 0.06, vy: 0.22 + Math.random() * 0.22, vz: (Math.random() - 0.5) * 0.06, size: k, grow: k * 0.1, life: 0.45 + Math.random() * 0.4, alpha: 0.8, drag: 0.2, gravity: -0.25, spin: 0 }); if (Math.random() < 0.05) P0.spawn(P.SPARK, x, i.y + f[0] + k, z, { vx: (Math.random() - 0.5) * 0.3, vy: 0.7 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.3, size: 0.012, life: 0.6 + Math.random() * 0.5, drag: 0.5, gravity: -0.3 });
  }
  // pieces are only drawn near their place
  frame2() {
    const c = this.app.gfx.camera.position, T0 = this.app.time || 0, dt = Math.min(0.1, Math.max(0, T0 - (this.t0 ?? T0))); this.t0 = T0; let any = false, tv = false; if (this.hold?.g?.userData.thing) moveThing(this.hold.g, T0, dt);
    for (const i of this.items) if (i.g) { const on = i.g.visible = Math.abs(c.x - i.x) + Math.abs(c.z - i.z) < 260 && Math.abs(c.y - i.y) < 160; if (on) { any = true; const d = Math.hypot(c.x - i.x, c.y - i.y, c.z - i.z); detail(i.g, d); if (i.g.userData.thing) { if (d < 60) moveThing(i.g, this.app.time || 0, dt); } else if (i.id === 'tvunit' && d < 22) tv = true; else if (FIRE[i.id] && d < 40) this._burn(i); } } if (any) flicker(this.app.time || 0);
    if (tv) watch(this.app.time || 0, { rain: this.app.weather?.wet > 0.3, clock: this.app.daytime?.clock?.() });
  }
  hint() { return this.on ? [] : null; }
  _paint() {
    const S = this.stored(), h = this.hold, it = h && item(h.id), L = this.app.input, n = this.items.filter(i => i.place === this.place?.name).length;
    const of = q => { const c = this.count(q.id); return c.most > 1 || c.own > 1 ? ` <i>${c.left} of ${c.own}</i>` : ''; }, at = Math.max(0, S.findIndex(q => h && !h.from && q.id === h.id)), rows = S.slice(Math.max(0, Math.min(at - 5, S.length - 60)), Math.max(60, at + 55)).filter(q => h?.from || q.id !== h?.id).map(q => `<li>${q.name}${of(q)}</li>`).join('') + (h && !h.from ? '' : '');
    const cur = h ? `<b>${it.name}</b><span>${it.cols[h.c][0]}${it.wall ? ' · hangs on a wall' : ''}${h.from ? ' · moving' : ''}</span>` : `<b>Empty hands</b><span>Look at a piece to move it</span>`;
    this.el.innerHTML = `<h3>DECORATE · ${this.place?.label || ''}</h3><div class="cur">${cur}</div>
      <p>${h ? `<k>${L.label('punch')}</k> place &nbsp; <k>${L.label('stare')}</k><k>${L.label('grab')}</k>/<k>wheel</k> turn &nbsp; <k>${L.label('descend')}</k> colour<br><k>${L.label('block')}</k> ${h.from ? 'into storage' : 'put back'} &nbsp; <k>${L.label('scan')}</k> next piece &nbsp; <k>${L.label('boost')}</k> no snapping` : `<k>${L.label('punch')}</k> pick up &nbsp; <k>${L.label('descend')}</k> colour &nbsp; <k>${L.label('block')}</k> into storage<br><k>${L.label('scan')}</k> take from storage`}<br><k>Z</k> undo &nbsp; <k>${L.label('slam')}</k> finish</p>
      <h4>In storage (${S.reduce((k, q) => k + this.count(q.id).left, 0) + (h && !h.from ? 1 : 0)}) · placed here (${n})</h4><ul>${h && !h.from ? `<li class="on">${it.name}${it.one ? '' : ` <i>${this.count(h.id).left + 1} of ${this.count(h.id).own}</i>`}</li>` : ''}${rows || (h && !h.from ? '' : '<li class="none">Nothing. Buy more in Calder on your phone.</li>')}</ul>`;
  }
}

// distance along a ray (origin o, direction d) to a box [x0, y0, z0, x1, y1, z1], or null
function rayBox(o, d, B) {
  let t0 = 0, t1 = 1e9; for (const [a, lo, hi] of [['x', B[0], B[3]], ['y', B[1], B[4]], ['z', B[2], B[5]]]) { const v = d[a], p = o[a]; if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return null; continue; } let a0 = (lo - p) / v, a1 = (hi - p) / v; if (a0 > a1) [a0, a1] = [a1, a0]; t0 = Math.max(t0, a0); t1 = Math.min(t1, a1); if (t0 > t1) return null; }
  return t0;
}
