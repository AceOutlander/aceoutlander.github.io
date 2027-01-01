// Witness photos. When the public sees something, one of the people who saw it takes a picture: the scene is
// rendered once, small, from where that person stands, read back, and roughened into a phone photo (tilt, shake,
// noise). Nothing is drawn by hand: every picture in the feed is a real capture of the game at that moment.
// A deed nobody saw gets no picture, unless it is one of the few that leak: then a long, blurred shot from far off.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { sceneInfo } from './apps_cam.js';

const W = 448, H = 336;
const WANT = new Set([EV.RESCUE, EV.CRIME_STOPPED, EV.CIVILIAN_HURT, EV.ATTACK_POLICE, EV.ATTACK_MILITARY, EV.BUILDING_DOWN, EV.INTIMIDATE, EV.PLANE, EV.RIVAL, EV.CRIME_IGNORED]);
const SELFIE_LINES = ['Out with my favourite people.', 'Never too busy for you.', 'This city. These faces. This is why.', 'Smile. You are safe.', 'Another beautiful evening in Harrow Bay.', 'They asked. I can never say no.'];

export class Snapshots {
  constructor(app) {
    this.app = app;
    this.rt = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true });
    this.cam = new THREE.PerspectiveCamera(56, W / H, 0.35, 12000); this.cam.layers.enable(1); this.cam.layers.enable(2);       // far enough to take in the sky dome
    this.queue = []; this.busy = false; this.taken = 0; this.lastMs = 0; this.worstMs = 0;
    this.lut = null; this.lutExp = -1;
    this.selfieOn = false; this._tap = false;
    app.rep.on(ev => this.onEvent(ev));
  }

  // places from which the thing can really be seen, nothing standing in between: people who saw it, then anywhere close
  vantage(ev, t, n) {
    const app = this.app, out = [], free = (x, y, z) => { const dx = t.x - x, dy = t.y - y, dz = t.z - z, l = Math.hypot(dx, dy, dz); return l > 3.4 && l < 19 && app.solids.clear(x, y, z, t.x, t.y, t.z) && app.solids.clear(x, y - 0.5, z, t.x, t.y - 0.5, t.z) && !app.traffic.rayHit(x, y, z, dx / l, dy / l, dz / l, l - 0.6, {}) && !app.traffic.rayHit(x, y, z, dx / l, (dy - 0.6) / l, dz / l, l - 0.6, {}) && !out.some(o => Math.hypot(o.x - x, o.z - z) < 1.2); };
    const L = (ev.witnessIds || []).map(i => app.crowd.byPerson.get(i)).filter(a => a && a.state !== 5).sort(() => Math.random() - 0.5); for (const a of L) if (out.length < n && free(a.x, a.y + 1.55, a.z)) out.push(new THREE.Vector3(a.x, a.y + 1.55, a.z));
    for (let i = 0; i < 70 && out.length < n; i++) { const a = Math.random() * 6.28, r = 4 + Math.random() * 7, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, y = t.y + 0.35 + Math.random() * 0.5; if (free(x, y, z)) out.push(new THREE.Vector3(x, y, z)); } return out;
  }

  onEvent(ev) {
    if (!ev.pos || !WANT.has(ev.type)) return;
    const app = this.app, hero = app.player.pos;
    // what the picture is of: the place it happened, pulled towards him when he is close to it
    const t = new THREE.Vector3(ev.pos.x, ev.pos.y + 1, ev.pos.z);
    if (ev.type === EV.INTIMIDATE || Math.hypot(hero.x - t.x, hero.z - t.z) < 30) t.lerp(new THREE.Vector3(hero.x, hero.y + 1.2, hero.z), ev.type === EV.INTIMIDATE ? 1 : 0.5);
    if (ev.witnesses > 0) {
      // the photographer: someone who saw it, by choice one who was already filming
      let best = null;
      for (const id of ev.witnessIds || []) { const ag = app.crowd.byPerson.get(id); if (!ag) continue; const d = Math.hypot(ag.x - t.x, ag.z - t.z); if (d < 4) continue; const s = (ag.filming ? 0 : 20) + Math.abs(d - 14); if (!best || s < best.s) best = { ag, s }; }
      let from; const v = ev.type === EV.RIVAL && !app.rival.fighting ? this.vantage(ev, t, 1)[0] : null;
      if (v) from = v; else if (best) from = new THREE.Vector3(best.ag.x, best.ag.y + 1.5, best.ag.z);
      else { const a = Math.random() * 6.28; from = new THREE.Vector3(t.x + Math.cos(a) * 16, 1.5, t.z + Math.sin(a) * 16); }
      // zoomed so that about nine metres of street fill the frame, as someone would who wants the thing itself
      const dist = from.distanceTo(t), fov = Math.max(20, Math.min(58, 2 * Math.atan((4 + Math.random() * 2.5) / dist) * 57.3));
      this.queue.push({ ev, from, target: t, at: app.time + 0.45, fov, shake: 0.6 + Math.random() * 0.8, kind: 'witness' });
    } else if (app.rep.leaks.find(l => l.event === ev)?.cam) {          /* what that very camera has: where it hangs, the way it looks */
      const k = app.rep.leaks.find(l => l.event === ev).cam, from = new THREE.Vector3(k.x, k.y, k.z), d = from.distanceTo(t), D = app.daytime;
      this.queue.push({ ev, from, target: t, at: app.time + 0.3, fov: Math.max(26, Math.min(62, 2 * Math.atan(6.5 / d) * 57.3)), shake: k.kind === 'car' ? 0.4 : 0.05, kind: 'clip', skip: Math.min(k.out, d * 0.4), stamp: [k.kind === 'car' ? 'DASHCAM' : k.kind === 'signal' ? 'TRAFFIC CAM' : 'STORE CAM', (ev.place || '').toUpperCase(), `DAY ${D.day}  ${D.clock()}`] });
    } else if (app.rep.leaks.some(l => l.event === ev)) {
      // nobody on the street saw it. Somebody at a window did.
      // Try windows further off first; the first place with a clear line to it gets the shot.
      let from = null, d = 0;
      for (let i = 0; i < 28 && !from; i++) {
        const a = Math.random() * 6.28; d = i < 18 ? 55 + Math.random() * 60 : 14 + Math.random() * 22;
        const c = new THREE.Vector3(t.x + Math.cos(a) * d, t.y + (i < 18 ? 8 + Math.random() * 40 : 1.5 + Math.random() * 6), t.z + Math.sin(a) * d);
        const dir = t.clone().sub(c), len = dir.length(); dir.normalize();
        // start a little way out so a camera placed just inside a facade still looks out of its window
        if (!app.solids.raycast(c.x + dir.x * 3, c.y + dir.y * 3, c.z + dir.z * 3, dir.x, dir.y, dir.z, len - 4, {})) from = c;
      }
      if (!from) { from = new THREE.Vector3(t.x + 12, t.y + 2, t.z + 9); d = 15; }
      this.queue.push({ ev, from, target: t, at: app.time + 0.3, fov: Math.max(7, Math.min(40, 2 * Math.atan(5 / d) * 57.3)), shake: 2.2, kind: 'leak', skip: 3 });
    }
  }

  // Takes one picture of nothing during loading, so the first real one does not stall on shader compilation.
  // Every mesh gets its shaders built for this small render target once, during loading: everything is made
  // drawable for one throwaway picture (hidden meshes, empty instance pools, things out of view), then put back.
  // Without this the first photo of anything not yet photographed stalls the game while its shader compiles.
  openAll() {
    const touched = [];
    this.app.gfx.scene.traverse(o => {
      if (o.isLight) return;
      const rec = { o, v: o.visible, f: o.frustumCulled, c: o.count, g: o.geometry && o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : undefined };
      let ch = false;
      if (!o.visible) { o.visible = true; ch = true; }
      if (o.frustumCulled) { o.frustumCulled = false; ch = true; }
      if (o.isInstancedMesh && o.count === 0) { o.count = 1; ch = true; }
      if (rec.g === 0) { o.geometry.instanceCount = 1; ch = true; }
      if (ch) touched.push(rec);
    });
    return () => { for (const r of touched) { r.o.visible = r.v; r.o.frustumCulled = r.f; if (r.c !== undefined) r.o.count = r.c; if (r.g !== undefined) r.o.geometry.instanceCount = r.g; } };
  }

  /* While he plays: what is hidden or out of sight gets its programs a few things at a time. They are drawn into a picture nobody sees (the real one is drawn
     right after it), the game's own view (photos ask for theirs when they are taken, and wait). gfx/background.js makes sure that no such picture takes long: one new program text in a frame. */
  trickle(dtMs) {
    const app = this.app, B = app.background, T = this._tr || (this._tr = { list: null, i: 0, batch: null, tries: 0, at: 0, done: new WeakSet(), phase: 0, size: 8, wait: 0, n: 0, frames: 0, t0: performance.now() });
    if (!B || !app.playing || app.paused || dtMs > 45 || performance.now() - T.t0 < 2500) return null; if (T.wait > 0) { T.wait--; return null; }
    if (!T.batch) {
      if (!T.list || T.i >= T.list.length) { if (performance.now() < T.at) return null; const L = T.list = []; app.gfx.scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !T.done.has(o)) L.push(o); }); T.i = 0; T.at = performance.now() + 4000; if (!L.length) { if (!T.idle) { T.idle = true; T.ms = Math.round(performance.now() - T.t0); } return null; } T.idle = false; }
      /* as many as are light together: big models go a few at a time */ { const b = T.batch = []; let w = 0; while (T.i < T.list.length && b.length < T.size && w < 30000) { const o = T.list[T.i++]; b.push(o); w += 400 + (o.geometry?.attributes?.position?.count || 0); } } T.tries = 0; T.phase = 0;
    }
    const touched = [], keep = (o, k) => touched.push([o, k, o[k]]);
    for (const o of T.batch) { if (!o.parent) continue; if (!o.visible) { keep(o, 'visible'); o.visible = true; } if (o.frustumCulled) { keep(o, 'frustumCulled'); o.frustumCulled = false; } if (o.isInstancedMesh && o.count === 0) { keep(o, 'count'); o.count = 1; } const g = o.geometry; if (g && g.isInstancedBufferGeometry && g.instanceCount === 0) { touched.push([g, 'instanceCount', 0]); g.instanceCount = 1; } for (let p = o.parent; p; p = p.parent) if (!p.visible) { keep(p, 'visible'); p.visible = true; } }
    const m0 = B.missed, k0 = B.made; T.frames++;
    return () => {
      const t0 = performance.now(), names = T.batch; let ms = 0; try { app.gfx.pipeline.render(); } finally { ms = performance.now() - t0 - (T.usual || 0); T.usual = T.usual === undefined ? performance.now() - t0 : Math.min(T.usual, performance.now() - t0); if (ms > 40) (T.slow ||= []).push([Math.round(ms), names.length, names.slice(0, 40).map(o => o.name || o.parent?.name || o.type).filter((v, i, a) => a.indexOf(v) === i).slice(0, 8).join(',')]); for (let i = touched.length - 1; i >= 0; i--) touched[i][0][touched[i][1]] = touched[i][2]; }
      const clean = B.missed === m0 && B.made === k0 && !B.later.length;
      if (ms > 16) T.size = Math.max(3, T.size >> 2);          /* that one was heavy: fewer next time */
      if (clean || ++T.tries > 300) { if (clean && T.tries === 0 && ms < 7 && T.size < 96) T.size *= 2; else if (T.tries > 6 && T.size > 6) T.size = Math.max(6, T.size >> 1); for (const o of T.batch) T.done.add(o); T.n += T.batch.length; T.batch = null; }
      else T.wait = B.waiting && B.made === k0 ? 3 : 1;          /* only waiting for the graphics card: no need to draw again at once */
    };
  }
  /* a photo of what the game's camera sees, thrown away: only its programs count */
  _dry() {
    const app = this.app, r = app.gfx.renderer, cam = this.cam, c = app.gfx.camera, B = app.background; cam.position.copy(c.position); cam.quaternion.copy(c.quaternion); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const prev = r.getRenderTarget(), sh = (app.gfx.csm?.lights || []).map(l => { const s = l.shadow, k = [s, s.autoUpdate, s.needsUpdate]; s.autoUpdate = s.needsUpdate = false; return k; });
    r.setRenderTarget(this.rt); B.photo = true; try { r.render(app.gfx.scene, cam); } finally { B.photo = false; r.setRenderTarget(prev); for (const [s, a, n] of sh) { s.autoUpdate = a; s.needsUpdate = n; } }
  }

  // Runs behind the loading screen while the game already draws. One round is not enough: some shaders are only settled
  // after the first frames, so it repeats until a picture comes out quickly.
  stopWarm() { this._stop = true; this.app.warming = false; }
  async warm(step = () => {}) {
    const app = this.app, c = app.gfx.camera, frames = n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); });
    this.warmLog = [];
    for (let i = 0; i < 5 && !this._stop; i++) {
      app.gfx._sf = 0; app.warming = true; await frames(3); app.warming = false; if (this._stop) return; step(i ? 0.9 + i * 0.02 : 0.35);                 // the main view, everything visible
      const undo = this.openAll(), t = performance.now();
      let shot; try { shot = this._take({ camera: { position: c.position, quaternion: c.quaternion }, fov: 50, shake: 0.5, kind: 'warm' }); } finally { undo(); }   // drawn at once, only reading it back takes time
      await shot; step(0.9 + i * 0.02);
      await frames(2); this.warmLog.push(Math.round(performance.now() - t));
      if (i > 0 && this.warmLog[i] < 160) break;
    }
    this.warmMs = this.lastMs; this.taken = 0; this.worstMs = 0;
  }

  /* what is only there once the first pictures are done: the shops of the street he starts in, the police, his gear */
  async warmLate() {
    const app = this.app, B = app.background, c = app.gfx.camera, frames = n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), t0 = performance.now(); if (this._stop) return;
    while (performance.now() - t0 < 2500 && app.shops?.stream?.(app.player.pos.x, app.player.pos.z, 12, 60)) await frames(1);
    app.warming = true; await frames(3); app.warming = false; await B?.settled(8000); if (this._stop) return; const undo = this.openAll(); let shot; try { shot = this._take({ camera: { position: c.position, quaternion: c.quaternion }, fov: 50, shake: 0.5, kind: 'warm' }); } finally { undo(); } await shot; await B?.settled(8000); this.taken = 0;
  }

  // half-float channel -> display byte, with exposure and the film curve the game itself uses
  _lut() {
    const exp = this.app.gfx.exposure.value;
    if (this.lut && this.lutExp === exp) return this.lut;
    const lut = this.lut = new Uint8Array(65536); this.lutExp = exp;
    for (let i = 0; i < 65536; i++) {
      let v = THREE.DataUtils.fromHalfFloat(i); if (!(v > 0)) { lut[i] = 0; continue; }
      v = Math.min(v, 64) * exp * 1.25;                                   // phones expose a little hot
      const m = v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14);
      lut[i] = Math.round(Math.pow(Math.min(1, Math.max(0, m)), 1 / 2.2) * 255);
    }
    return lut;
  }

  // called once a frame, before the main render
  frame() {
    const app = this.app;
    if (this.selfieOn) this._selfieFrame();
    if (this.busy || !this.queue.length) return; const C = app.collapse, falling = C && (C.jobs.length > 0 || C.falls.some(F => !F.done) || [...C.weak].some(b => b.fall?.s > 0.2 && b.fall.quiet < 4));          /* a picture is the whole street drawn once more: not while a building comes down. It is taken when the dust has settled, or after 25 seconds */
    const n = this.queue.findIndex(q => q.at <= app.time && !(falling && app.time < q.at + 25)); if (n < 0) return;
    /* and not in a frame that is late already: two seconds is long enough to find a better one */ const now = performance.now(), dt = now - (this._at || now); this._at = now; this._mean = (this._mean || dt) + (dt - (this._mean || dt)) * 0.1; if (app.time < this.queue[n].at + 2 + (falling ? 25 : 0) && (dt > this._mean * 1.1 || dt > 40)) return;
    const job = this.queue.splice(n, 1)[0];
    this.busy = true;
    this._take(job).catch(e => console.error(e)).finally(() => { this.busy = false; });
  }

  async _take(job) {
    const app = this.app, r = app.gfx.renderer, cam = this.cam, t0 = performance.now();
    if (job.camera) { cam.position.copy(job.camera.position); cam.quaternion.copy(job.camera.quaternion); cam.fov = job.fov; }
    else {
      // stand back if something solid is between the photographer and the subject's side of the street
      const dir = job.target.clone().sub(job.from), dist = dir.length(); dir.normalize();
      cam.position.copy(job.from).addScaledVector(dir, job.skip || Math.min(0.6, dist * 0.1));
      cam.position.x += (Math.random() - 0.5) * 0.3; cam.position.y += (Math.random() - 0.5) * 0.25;
      cam.fov = job.fov; cam.up.set((Math.random() - 0.5) * 0.22 * job.shake, 1, 0).normalize();
      const miss = dist * 0.05 * job.shake;                                // nobody frames it perfectly
      cam.lookAt(job.target.x + (Math.random() - 0.5) * miss, job.target.y + (Math.random() - 0.3) * miss, job.target.z + (Math.random() - 0.5) * miss);
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const hv = app.hero.root.visible; app.hero.root.visible = true;
    const prev = r.getRenderTarget();
    // the shadow maps belong to the game's own camera and are fresh: a photo uses them as they are
    const sh = (app.gfx.csm?.lights || []).map(l => { const s = l.shadow, k = [s, s.autoUpdate, s.needsUpdate]; s.autoUpdate = s.needsUpdate = false; return k; });
    const BG = app.background, m0 = BG?.missed; r.setRenderTarget(this.rt); if (BG) BG.photo = true; try { r.render(app.gfx.scene, cam); } finally { if (BG) BG.photo = false; } r.setRenderTarget(prev);
    for (const [s, a, n] of sh) { s.autoUpdate = a; s.needsUpdate = n; }
    app.hero.root.visible = hv;
    if (BG && BG.missed > m0 && job.kind !== 'warm' && (job.tries = (job.tries || 0) + 1) < 60) { this.queue.push({ ...job, camera: { position: cam.position.clone(), quaternion: cam.quaternion.clone() }, fov: cam.fov, at: app.time + 0.15 + 0.03 * BG.later.length }); return; }          /* something in it was not ready to be drawn: once more in a moment, from the same place */
    this.lastMs = this.renderMs = performance.now() - t0;
    const buf = await r.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H);
    const t1 = performance.now(); this.readMs = t1 - t0 - this.renderMs;
    const lut = this._lut(), img = new ImageData(W, H), d = img.data, half = buf instanceof Uint16Array;
    const noise = job.kind === 'leak' ? 34 : job.kind === 'clip' ? 24 : 13;
    for (let i = 0, n = W * H; i < n; i++) {
      const o = i * 4, g = (Math.random() - 0.5) * noise;
      if (half) { d[o] = lut[buf[o]] + g; d[o + 1] = lut[buf[o + 1]] + g; d[o + 2] = lut[buf[o + 2]] + g; }
      else { for (let c = 0; c < 3; c++) { let v = Math.min(64, Math.max(0, buf[o + c])) * this.lutExp * 1.25; v = v * (2.51 * v + 0.03) / (v * (2.43 * v + 0.59) + 0.14); d[o + c] = Math.pow(Math.min(1, v), 1 / 2.2) * 255 + g; } }
      d[o + 3] = 255;
    }
    const raw = document.createElement('canvas'); raw.width = W; raw.height = H; raw.getContext('2d').putImageData(img, 0, 0);
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (job.kind === 'leak') {                                              // long lens through a window: soft, washed, smeared
      const small = document.createElement('canvas'); small.width = W / 4; small.height = H / 4; small.getContext('2d').drawImage(raw, 0, 0, W / 4, H / 4);
      g.filter = 'blur(1.2px) contrast(0.85) saturate(0.7)'; g.drawImage(small, -6, -4, W + 12, H + 8); g.filter = 'none';
      g.globalAlpha = 0.35; g.drawImage(small, 2, -4, W + 12, H + 8); g.globalAlpha = 1;
    } else if (job.kind === 'clip') {                                       // a cheap lens that never moves, with its own clock in the corner
      const small = document.createElement('canvas'); small.width = W / 2; small.height = H / 2; small.getContext('2d').drawImage(raw, 0, 0, W / 2, H / 2); g.filter = job.stamp[0] === 'DASHCAM' ? 'contrast(1.1) saturate(0.85)' : 'contrast(1.05) saturate(0.35)'; g.drawImage(small, 0, 0, W, H); g.filter = 'none'; g.globalAlpha = 0.06; g.fillStyle = '#000'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1); g.globalAlpha = 1;
      const f = Math.round(H * 0.055); g.font = `600 ${f}px ui-monospace, Consolas, monospace`; g.textBaseline = 'top'; g.shadowColor = '#000'; g.shadowBlur = 3; g.fillStyle = '#f2f2ea'; g.fillText(job.stamp[0], f * 0.7, f * 0.6); g.textAlign = 'right'; g.fillText(job.stamp[2], W - f * 0.7, f * 0.6); g.textAlign = 'left'; g.fillText(job.stamp[1], f * 0.7, H - f * 1.6); g.shadowBlur = 0;
    } else {
      g.drawImage(raw, 0, 0);
      // a hand that was not quite still: the frame ghosts along one direction
      const a = Math.random() * 6.28, s = job.shake * 2.2;
      g.globalAlpha = 0.34; g.drawImage(raw, Math.cos(a) * s, Math.sin(a) * s); g.globalAlpha = 0.2; g.drawImage(raw, Math.cos(a) * s * 2, Math.sin(a) * s * 2); g.globalAlpha = 1;
    }
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.32)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    this.procMs = performance.now() - t1;
    this.lastMs += this.procMs; this.worstMs = Math.max(this.worstMs, this.lastMs);
    this.taken++;
    if (job.ev) { job.ev.snapshot = out; app.broadcast?.attach(job.ev, out); app.phone?.feed.attach(job.ev, out); }
    job.done?.(out);
    return out;
  }

  // ---- selfie: the view becomes the phone's front camera until he takes the picture ----
  startSelfie() {
    const app = this.app, ph = app.phone; if (!ph.isOpen) ph.open();
    ph.mode = 'selfie'; ph._attach('hand_r'); this.selfieOn = true; this._tap = true;
    app.hud?.toast('Selfie', `${app.input.label('punch')} take the picture · ${app.input.label('heat')} cancel`);
  }

  // The Lens app: front camera, back camera or a three-second clip. The picture goes back to the phone, which decides
  // what to do with it; `info` is what was really in front of the lens.
  shoot(kind, done) {
    const app = this.app, ph = app.phone; if (!ph.isOpen) ph.open(); this.job = { kind, done }; this.rec = null; this.rear = kind !== 'selfie';
    ph.mode = 'selfie'; ph._attach('hand_r'); this.selfieOn = true; this._tap = true;
    if (this.rear) { const d = app.gfx.camera.getWorldDirection(new THREE.Vector3()); this.ry = Math.atan2(d.x, d.z); this.rp = Math.asin(Math.max(-1, Math.min(1, d.y))) * 0.5; }
    app.hud?.toast(kind === 'clip' ? 'Video clip' : kind === 'photo' ? 'Photo' : 'Selfie', app.input.label('punch') + (kind === 'clip' ? ' start recording · ' : ' take the picture · ') + app.input.label('heat') + ' cancel' + (this.rear ? ' · move the mouse to aim' : ''));
  }
  _shot(fin) { const app = this.app, cam = app.gfx.camera, selfie = !this.rear; this.queue.unshift({ camera: { position: cam.position.clone(), quaternion: cam.quaternion.clone() }, fov: selfie ? 64 : 60, at: 0, shake: 0.25, kind: 'selfie', done: img => fin(img, sceneInfo(app, this.cam, selfie)) }); }

  endSelfie() { const ph = this.app.phone; this.selfieOn = false; this.rear = false; this.job = null; this.rec = null; if (ph.isOpen) { ph.mode = 'read'; ph._attach('hand_l'); } }

  // where the front camera is and what it sees
  selfieCamera(cam) {
    const ph = this.app.phone, m = ph.group.matrixWorld; ph.group.updateWorldMatrix(true, false);
    if (this.rear) { const h = new THREE.Vector3().setFromMatrixPosition(this.app.hero.head.matrixWorld), cp = Math.cos(this.rp), d = new THREE.Vector3(Math.sin(this.ry) * cp, Math.sin(this.rp), Math.cos(this.ry) * cp); cam.position.copy(h).addScaledVector(d, 0.55); cam.position.y += 0.05; cam.up.set(0, 1, 0); cam.lookAt(h.addScaledVector(d, 3)); if (Math.abs(cam.fov - 60) > 0.01) { cam.fov = 60; cam.updateProjectionMatrix(); } return; }
    const pos = new THREE.Vector3().setFromMatrixPosition(m), U = new THREE.Vector3().setFromMatrixColumn(m, 1).normalize(), N = new THREE.Vector3().setFromMatrixColumn(m, 2).normalize();
    const head = new THREE.Vector3().setFromMatrixPosition(this.app.hero.head.matrixWorld);
    cam.position.copy(pos).addScaledVector(U, 0.06).addScaledVector(N, 0.02);
    cam.up.set(0, 1, 0); cam.lookAt(head.x, head.y + 0.02, head.z);
    if (Math.abs(cam.fov - 64) > 0.01) { cam.fov = 64; cam.updateProjectionMatrix(); }
  }

  _selfieFrame() {
    const app = this.app, P = app.input.ptr;
    if (!app.phone.isOpen) { this.endSelfie(); return; }
    const J = this.job;
    if (J) {
      if (this.rear) { this.ry -= P.dx * 0.0028; this.rp = Math.max(-1.3, Math.min(1.3, this.rp - P.dy * 0.0028)); } P.dx = P.dy = 0;
      const R = this.rec;
      if (R) { if (R.n < 6 && app.time >= R.next) { R.n++; R.next = app.time + 0.5; this._shot((img, info) => { R.frames.push(img); if (!R.info) R.info = info; if (R.frames.length >= 6) { this.endSelfie(); J.done({ frames: R.frames, info: R.info, events: R.ev }); } }); } this._tap = P.down; return; }
      if (P.back) { this.endSelfie(); return; }
      if (P.down && !this._tap) { app.audio?.ui('shutter'); if (J.kind === 'clip') { this.rec = { n: 0, next: app.time, frames: [], ev: [], info: null }; app.hud?.toast('Recording', 'Three seconds. Keep it in the frame.'); } else { this._shot((img, info) => J.done({ frames: [img], info, events: [] })); this.endSelfie(); } }
      this._tap = P.down; return;
    }
    if (P.back) { this.endSelfie(); return; }
    if (P.down && !this._tap) {
      // the picture: taken from the front camera, posted under his own name, and the people in it love it
      const cam = app.gfx.camera, p = app.player.pos;
      const w = app.rep.witnessesOf(p.x, p.y, p.z, 14);
      app.audio?.ui('shutter');
      this.queue.unshift({ camera: { position: cam.position.clone(), quaternion: cam.quaternion.clone() }, fov: 64, at: 0, shake: 0.25, kind: 'selfie', done: img => {
        const text = SELFIE_LINES[Math.floor(Math.random() * SELFIE_LINES.length)];
        const r = app.phone.feed.vanguardPost('selfie', img, w.count ? text : 'Just me tonight. You are welcome.');
        const ev = app.rep.report({ type: EV.SELFIE, x: p.x, y: p.y, z: p.z, witnesses: w, detail: { fans: w.count, text } });
        ev.snapshot = img;
        app.rep.nudge(w.count ? r.love : 0.2, 0, 'posted a selfie');
        if (w.count) app.crowd.cheer?.(p.x, p.z, 14);
        app.hud?.toast('Selfie posted', w.count ? w.count + ' people in the picture with you.' : 'Nobody else in the frame.');
      } });
      this.endSelfie();
    }
    this._tap = P.down;
  }
}
