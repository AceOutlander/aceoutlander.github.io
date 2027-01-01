// Saves he makes himself, saves the game makes, and going back five minutes. They live in IndexedDB, next to the running
// save (localStorage, sim/progress.js), which stays as it always was. A save holds everything the running save holds,
// and also where he stood, the hour, who was after him, and what was broken in the city. Loading one puts it in the place
// of the running save and starts the page again, so nothing of the old hour is left behind.
import { Shrink } from '../gfx/shrink.js';
import { KEY } from './progress.js';
import { short } from '../phone/osui.js';

export const MANUAL = 12, AUTOS = 5; const STEPS = 7, EVERY = 240, STEP = 60, RESUME = 'vanguard.resume', MAX = 24e6;
const num = (x, a, b, or) => Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : or, r2 = x => Math.round(x * 100) / 100, noop = () => undefined;
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]*$/;
// a file from somebody else is not trusted: no markup in any text, pictures only as pictures
const clean = (v, d = 0) => { if (d > 12) return null; if (typeof v === 'string') return v.startsWith('data:') ? (JPEG.test(v) ? v : '') : v.slice(0, 4000).replace(/[<>&"`]/g, ''); if (Array.isArray(v)) return v.slice(0, 5000).map(q => clean(q, d + 1)); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).slice(0, 5000)) if (/^[\w:. -]{1,60}$/.test(k) && k !== '__proto__') o[k] = clean(v[k], d + 1); return o; } return typeof v === 'number' || typeof v === 'boolean' ? v : null; };

export class Slots {
  constructor(app) {
    this.app = app; this.mem = new Map(); this.list = []; this.autoT = EVERY; this.stepT = 20; this.was = {}; this.hits = []; this.pic = null; this.want = 0; this.wait = []; this.busy = false; this.loads = 0;
    this.db = this._open(); this.ready = this.refresh();
    /* every hole he makes in a wall is written down, so that a save can make it again */
    const D = app.destruction, hit = D.wallHit.bind(D); D.wallHit = (box, x, y, z, nx, ny, nz, o = {}) => { const f = hit(box, x, y, z, nx, ny, nz, o); if (f && !this.replaying && (o.radius || 1.5) > 0.9) { this.hits.push([r2(x), r2(y), r2(z), r2(nx), r2(nz), r2(o.radius || 1.5), r2(o.depth || 0.8), r2(o.shatter || 0)]); if (this.hits.length > 260) this.hits.shift(); } return f; };
    this.first = app.props ? app.props.list.map(p => [p, p.type, p.x, p.z]) : [];
    /* which of the fifty thousand things in the city are not where they were: noted as it happens, so that a save need not go and look at each */
    this.moved = new Set(); this.look = 0; const P = app.props; if (P) { this.first.forEach((q, i) => { q[0].si = i; }); for (const k of ['remove', 'free', '_settle', 'restore']) { const f = P[k]; if (typeof f === 'function') P[k] = (p, ...a) => { const r = f.call(P, p, ...a); if (p?.si !== undefined) this.moved.add(p.si); return r; }; } }
  }
  get on() { return this.app.progress.on; }

  // ---------------------------------------------------------------- the store
  _open() { return new Promise(ok => { let q; try { q = indexedDB.open('vanguard', 1); } catch { ok(null); return; } q.onupgradeneeded = () => q.result.createObjectStore('slots', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => ok(null); setTimeout(() => ok(null), 40000); }); }
  async _do(mode, f) { const db = await this.db; if (!db) return null; return new Promise((ok, no) => { const t = db.transaction('slots', mode), q = f(t.objectStore('slots')); let v; if (q) q.onsuccess = () => { v = q.result; }; t.oncomplete = () => ok(v); t.onerror = t.onabort = () => no(t.error || new Error('no room')); }); }
  async _put(s) { if (!(await this.db)) { this.mem.set(s.id, s); return; } await this._do('readwrite', o => o.put(s)); }
  async _get(id) { return (await this.db) ? this._do('readonly', o => o.get(id)) : this.mem.get(id); }
  async remove(id) { this.mem.delete(id); await this._do('readwrite', o => o.delete(id)); await this.refresh(); }
  // what the menu shows: everything but the bulk of it
  async refresh() { const L = (await this.db) ? await this._do('readonly', o => o.getAll()) || [] : [...this.mem.values()]; this.list = L.map(({ data, world, ...h }) => { void data; void world; return h; }); return this.list; }
  // one was added or written over: the others need not be read again for that
  _listed({ data, world, ...h }) { void data; void world; const i = this.list.findIndex(q => q.id === h.id); if (i >= 0) this.list[i] = h; else { this.list.push(h); this.list.sort((a, b) => a.id < b.id ? -1 : 1); } }
  slot(id) { return this.list.find(s => s.id === id) || null; }
  get autos() { return this.list.filter(s => s.kind === 'auto').sort((a, b) => b.at - a.at); }
  get steps() { return this.list.filter(s => s.kind === 'step').sort((a, b) => b.pt - a.pt); }

  // ---------------------------------------------------------------- making one
  _world() {
    const a = this.app, p = a.player, D = a.daytime, B = a.buildings, falls = a.collapse.falls.filter(F => F.b).map(F => [F.b.index, r2(F.x), r2(F.cut), r2(F.z), r2(F.lx), r2(F.lz)]), props = [];
    for (const i of [...this.moved].sort((m, n) => m - n)) { if (props.length >= 320) break; const [q, t, x, z] = this.first[i]; if (q.dead) props.push([i, t, r2(x), r2(z), 0]); else if (q.st === 1 || q.st === 2) props.push([i, t, r2(x), r2(z), 1, r2(q.x), r2(q.y), r2(q.z), ...[q.q.x, q.q.y, q.q.z, q.q.w].map(v => +v.toFixed(3)), q.lo > 0 ? r2(q.lo) : 0]); } void B;
    return { x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), mode: p.mode, yaw: r2(p.yaw), cy: r2(a.cam.yaw), cp: r2(a.cam.pitch), hour: +D.hour.toFixed(3), day: D.day, threat: Math.round(a.escalation?.threat || 0), falls, hits: this.hits.slice(), props };
  }
  _make(id, kind, why, shot = '') {
    const a = this.app, r = a.rep, d = a.progress.pack(), p = a.player.pos;
    return { id, kind, why, at: Date.now(), pt: Math.round(a.progress.time), shot, place: a.home?.atHome ? 'Home' : a.fort?.at ? 'The Fortress' : a.placeName?.(p.x, p.z) || 'Harrow Bay', love: Math.round(r.love), fear: Math.round(r.fear), money: Math.round(a.phone?.os?.s.money || 0), rank: a.progress.rank, day: a.daytime.day, clock: a.daytime.clock(), data: JSON.stringify(d), world: this._world() };
  }
  // the picture is taken straight after a frame was drawn, while the canvas still holds it
  shot() { return new Promise(ok => { this.wait.push(ok); setTimeout(() => ok(this.pic || ''), 1500); }); }
  // It is made small on the graphics card and packed on another thread: the game does not stand still for it.
  after() {
    if (!this.wait.length) return; const who = this.wait.splice(0), G = this.app.gfx, tell = () => { for (const f of who) f(this.pic || ''); }, small = this.shrink || (this.shrink = new Shrink(G.renderer));
    const big = async () => { const src = G.renderer.domElement, k = Math.min(src.width / 16, src.height / 9), w = Math.round(k * 16), h = Math.round(k * 9), b = await createImageBitmap(src, Math.round((src.width - w) / 2), Math.round((src.height - h) / 2), w, h, { resizeWidth: 480, resizeHeight: 270, resizeQuality: 'medium' }), c = new OffscreenCanvas(480, 270); c.getContext('bitmaprenderer').transferFromImageBitmap(b); return c; };          /* without WebGPU */
    const pack = async c => { const B = await c.convertToBlob({ type: 'image/jpeg', quality: 0.74 }); this.pic = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(B); }); };
    (G.isWebGPU ? small.take(480, 270).then(d => { const c = new OffscreenCanvas(480, 270); c.getContext('2d').putImageData(d, 0, 0); return c; }) : big()).then(pack).catch(e => { console.warn('save picture', e); this.pic = null; }).then(tell);
  }
  async save(id, why = '', kind = 'own') {
    if (!this.on) return 'Saving is off.'; try { const s = this._make(id, kind, why, kind === 'step' ? '' : await this.shot()); await this._put(s); if (kind === 'own') this.app.progress.save(); this._listed(s); return ''; } catch (e) { console.warn('save', e); return 'There is no room left in this browser for another save.'; }
  }
  async auto(why) {
    if (!this.on || this.busy) return; this.busy = true; this.autoT = EVERY; const L = this.autos, used = new Set(L.map(s => s.id)); let id = null; for (let i = 0; i < AUTOS; i++) if (!used.has('a' + i)) { id = 'a' + i; break; } id = id || L[L.length - 1].id; const e = await this.save(id, why, 'auto'); this.busy = false; if (!e) this._sign(); return e;
  }
  // a small sign in the corner
  _sign() { const root = this.app.hud?.root; if (!root) return; if (!this.el) { this.el = document.createElement('div'); this.el.className = 'hud-saved'; this.el.textContent = 'Saved'; root.appendChild(this.el); } this.el.classList.add('on'); clearTimeout(this._st); this._st = setTimeout(() => this.el.classList.remove('on'), 1800); }

  // ---------------------------------------------------------------- going back to one
  async load(id, o = {}) {
    const s = await this._get(id); if (!s) return 'That save is gone.'; if (!this.on) return 'Loading is off.'; let d; try { d = JSON.parse(s.data); } catch { d = null; } if (!d || d.v !== 1) return 'That save cannot be read.';
    if (!o.quiet) await this.auto('Before you loaded a save');
    for (const q of this.steps) if (!o.step || q.pt > s.pt) await this._do('readwrite', st => st.delete(q.id));
    try { localStorage.setItem(KEY, s.data); } catch { return 'There is no room left in this browser.'; } try { sessionStorage.setItem(RESUME, JSON.stringify(s.world)); } catch { /* he starts at home then */ }
    this.app.progress.gone = true; this.loads++; if (!o.stay) { const u = new URL(location.href); u.searchParams.delete('intro'); setTimeout(() => location.replace(u.toString()), 60); } return '';
  }
  // the page has to start again by itself (core/keeper.js): everything is kept, and he comes back where he is now
  keepPlace() { if (!this.on) return; this.app.progress.save(); try { sessionStorage.setItem(RESUME, JSON.stringify(this._world())); } catch { /* he starts at home then */ } }
  // how far back it would go, in minutes; 0 when there is nothing to go back to
  get undo() { const now = this.app.progress.time, L = this.steps.filter(s => s.pt < now - 20); if (!L.length) return null; const s = L.find(q => q.pt <= now - 290) || L[L.length - 1]; return { id: s.id, min: Math.max(1, Math.round((now - s.pt) / 60)) }; }

  // ---------------------------------------------------------------- files
  async export(id) {
    const s = id ? await this._get(id) : this._make('x', 'own', '', await this.shot()); if (!s) return 'That save is gone.'; const b = new Blob([JSON.stringify({ game: 'vanguard', file: 1, slot: s })], { type: 'application/json' }), a = document.createElement('a'), d = new Date(s.at), z = n => String(n).padStart(2, '0'); a.href = URL.createObjectURL(b); a.download = `vanguard-save-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}.json`; if (!this.dry) a.click(); this.last = b; setTimeout(() => URL.revokeObjectURL(a.href), 20000); return '';
  }
  pick() { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => ok(i.files?.[0] ? await this.import(await i.files[0].text()) : ''); i.oncancel = () => ok(''); i.click(); }); }
  async import(text) {
    if (String(text).length > MAX) return 'That file is too big to be a save.'; let f; try { f = JSON.parse(text); } catch { return 'That file is not a VANGUARD save.'; } const s = f?.slot; let d; try { d = JSON.parse(s.data); } catch { d = null; } if (f?.game !== 'vanguard' || !d || d.v !== 1) return 'That file is not a VANGUARD save.';
    const free = this.free; if (!free) return `All ${MANUAL} places are full. Delete one first.`; const w = clean(s.world) || {}, t = x => clean(String(x ?? '')).slice(0, 60);
    await this._put({ id: free, kind: 'own', why: 'From a file', at: num(s.at, 0, 9e15, Date.now()), pt: num(s.pt, 0, 1e9, 0), shot: JPEG.test(s.shot) ? s.shot : '', place: t(s.place), love: num(s.love, 0, 100, 0), fear: num(s.fear, 0, 100, 0), money: num(s.money, -1e12, 9e15, 0), rank: num(s.rank, 0, 999, 0), day: num(s.day, 0, 1e6, 1), clock: t(s.clock), data: JSON.stringify(clean(d)), world: w }); await this.refresh(); return '';
  }
  get free() { for (let i = 1; i <= MANUAL; i++) if (!this.slot('m' + i)) return 'm' + i; return null; }
  line(s) { return `Love ${s.love} · Fear ${s.fear} · ${short(s.money)} · Rank ${s.rank}`; }
  when(s) { return new Date(s.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }

  // ---------------------------------------------------------------- after the page came back: put him and the city as they were
  resume() {
    let w; try { w = JSON.parse(sessionStorage.getItem(RESUME) || 'null'); sessionStorage.removeItem(RESUME); } catch { return false; } if (!w || typeof w !== 'object') return false; const a = this.app, p = a.player, D = a.daytime, n = num;
    try { this._break(w); } catch (e) { console.error('damage', e); }
    const x = n(w.x, -4e4, 4e4, p.pos.x), y = n(w.y, -50, 9e4, p.pos.y), z = n(w.z, -4e4, 4e4, p.pos.z), up = w.mode !== 'ground'; a.home?.step && a.fort?.owned && a.fort._build(); p.teleport(x, y, z); p.mode = up ? 'air' : 'ground'; p.yaw = n(w.yaw, -1e4, 1e4, 0); a.cam.yaw = n(w.cy, -1e4, 1e4, p.yaw); a.cam.pitch = n(w.cp, -1.5, 1.5, 0); a.cam.target?.copy(p.pos);
    const m = D.mode; D.day = Math.round(n(w.day, 0, 1e6, D.day)); if (m === 'cycle') { D.set(n(w.hour, 0, 24, D.hour)); D.mode = m; } if (a.escalation) a.escalation.threat = n(w.threat, 0, 420, 0); this.resumed = true; return true;
  }
  _break(w) {
    const a = this.app, arr = v => Array.isArray(v) ? v : [], hush = new Proxy({}, { get: (_, k) => k === 'ready' ? false : noop }), keep = [a.audio, a.particles, a.rep.report, a.crowd?.alarm, a.debris?.spawn, a.destruction.startFire, a.cam.addShake]; this.replaying = true; a.collapse._crush = noop; if (a.props) a.props.unhang = noop;          /* nobody is hurt twice, and what hung on the wall is in the list below */ a.audio = hush; a.particles = hush; a.rep.report = noop; if (a.crowd) a.crowd.alarm = noop; if (a.debris) a.debris.spawn = noop; a.destruction.startFire = noop; a.cam.addShake = noop;
    try {
      for (const h of arr(w.hits).slice(-260)) { if (!arr(h).every(Number.isFinite) || h.length < 8) continue; const [x, y, z, nx, nz, r, d, s] = h, box = a.solids.boxAt(x - nx * 0.4, y, z - nz * 0.4) || a.solids.boxAt(x - nx * 1.2, y, z - nz * 1.2); if (box?.ref?.type !== 'building' || box.ref.b?.down) continue; a.destruction.wallHit(box, x, y, z, nx, 0, nz, { radius: Math.min(9, r), depth: Math.min(6, d), shatter: Math.min(40, s), debris: 0, light: true }); this.hits.push(h); }
      for (const f of arr(w.falls).slice(-12)) { const b = a.buildings.list.find(q => q.index === f[0]); if (!b || b.down || b.immune || !f.every(Number.isFinite)) continue; const st = a.collapse._state(b); st.x = f[1]; st.y = f[2]; st.z = f[3]; st.nx = f[4]; st.nz = f[5]; st.heat = 0; a.collapse.start(b, st); const F = a.collapse.falls.at(-1); if (F?.b !== b) continue; F.people = 0; F.street = 0; for (let i = 0; i < 1500 && !F.done; i++) { a.collapse._fall(F, 1 / 30); F.street = 0; } if (!F.done) { F.street = 0; a.collapse._end(F, true); } a.collapse._work(1e9); F.smoke = 0; F.heat = 0; }
      a.collapse.dirty = true; const P = a.props, set = new Set();
      if (P) for (const q of arr(w.props).slice(0, 320)) { const o = this.first[q[0]]; if (o) set.add(o[0]); if (!o || o[1] !== q[1] || Math.hypot(o[2] - q[2], o[3] - q[3]) > 1 || o[0].dead) continue; const p = o[0]; if (!q[4]) { P.remove(p); continue; } if (!q.slice(5, 12).every(Number.isFinite)) continue; if (p.st === 0 && p.pole && q[12] > 0) { P.strike(p, p.x, p.y + 0.5, p.z, 60, 2, 0, { quiet: true, snap: true }); if (p.dead) continue; } if (p.body || p.st === 1) P._settle(p); P._ungrid(p); p.x = q[5]; p.y = q[6]; p.z = q[7]; for (const F of a.collapse.falls) if (Math.abs(p.x - F.hx) < F.X && Math.abs(p.z - F.hz) < F.Z) p.y = Math.min(p.y, Math.max(p.y > F.stump + 0.5 ? F.stump : 0, F.h(p.x, p.z)) + 1.2);          /* saved while it was still coming down: it lies on the hill now */ P.restore(p, { q: q.slice(8, 12) }); P._grid(p); }
      /* what stood on a roof that is gone is gone too, unless the save says where it lies */
      if (P) { const down = new Map(a.collapse.falls.map(F => [F.b, F.stump])), L = [...down]; for (const [p] of this.first) if (!p.dead && !set.has(p) && (p.st === 1 || p.on && down.has(p.on) && p.y > down.get(p.on) || L.some(([b, s]) => p.y > s + 1.5 && Math.abs(p.x - b.x) < b.w / 2 + 0.6 && Math.abs(p.z - b.z) < b.d / 2 + 0.6))) P.remove(p); }
    } finally { [a.audio, a.particles, a.rep.report] = keep; if (a.crowd) a.crowd.alarm = keep[3]; if (a.debris) a.debris.spawn = keep[4]; a.destruction.startFire = keep[5]; a.cam.addShake = keep[6]; delete a.collapse._crush; if (a.props) { delete a.props.unhang; for (const p of a.props.loose.slice()) a.props._settle(p); } this.replaying = false; }
  }

  // ---------------------------------------------------------------- once a frame
  step(dt) {
    const a = this.app; if (!this.on || !a.playing || a.titleMode || a.paused) return; for (let k = 0; k < 120 && this.first.length; k++) { const i = this.look = (this.look + 1) % this.first.length, p = this.first[i][0]; if (p.dead || p.st === 1 || p.st === 2) this.moved.add(i); }          /* and a slow look round, in case one moved without a word */
    if ((this.stepT -= dt) <= 0) { this.stepT = STEP; const L = this.steps, id = L.length >= STEPS ? L[L.length - 1].id : 's' + [0, 1, 2, 3, 4, 5, 6, 7].find(i => !L.some(s => s.id === 's' + i)); this._later(() => this.save(id, '', 'step')); }
    const R = a.rival, now = { duel: !!R?.fighting, cond: !!a.conductor?.busy, plane: !!(a.airliners?.ev && a.airliners.ev.state !== 'over'), army: (a.escalation?.level || 0) >= 3, bowl: !!a.stadium?.foe, silo: !!a.silo?.live, siege: !!a.siege?.on }, why = { duel: 'Before the fight', cond: 'Before the Conductor', plane: 'A plane in trouble', army: 'The army is coming', bowl: 'Attack at the Bowl', silo: 'The missile', siege: 'The Fortress is attacked' };
    for (const k in now) { if (now[k] && !this.was[k] && this.autoT < EVERY - 25) this._later(() => this.auto(why[k])); this.was[k] = now[k]; }
    if ((this.autoT -= dt) <= 0 && !now.duel && !now.cond && !now.siege) { this.autoT = EVERY; this._later(() => this.auto('Autosave')); }
  }
  _later(f) { (globalThis.requestIdleCallback || (g => setTimeout(g, 30)))(() => f(), { timeout: 800 }); }
}
