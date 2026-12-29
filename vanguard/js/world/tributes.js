// Tributes: murals of him on brick walls, and a bronze statue on Harrow Common. They come with what he has done (people
// saved, and a city that loves him), they are kept with the progress, and they are defaced when the city turns on him.
// The statue is cast from his own model as he stands, so it wears whatever suit he had on that day.
import * as THREE from 'three/webgpu';
import { placeName } from './names.js';

const BRICK = ['brickBlock', 'tenement', 'warehouse', 'workshop', 'apartment'];
const NEED = [[12, 62], [50, 68], [130, 74]];          /* people saved and Love, for the first, second and third mural */
const LOOKS = [{ bg: '#e8d9b4', a: '#e0792b', b: '#f0b64a', ink: '#15171d', text: 'OUR GUARDIAN' }, { bg: '#cfe3df', a: '#2f8f8a', b: '#7fc4b8', ink: '#13202a', text: 'HE CAUGHT US' }, { bg: '#f0e2c8', a: '#b9382c', b: '#e8a33c', ink: '#191413', text: 'LOOK UP' }];
const num = (x, lo, hi, or) => Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : or;

// A painted wall: rays, a figure climbing into the sky, three words. bad: somebody has been at it with a red can.
function paint(v, bad) {
  const L = LOOKS[v % LOOKS.length], c = document.createElement('canvas'); c.width = 512; c.height = 448; const g = c.getContext('2d');
  g.fillStyle = L.bg; g.fillRect(0, 0, 512, 448);
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? L.a : L.b; g.beginPath(); g.moveTo(96, 400); const a0 = -Math.PI / 2 - 0.5 + i * 0.19, a1 = a0 + 0.19; g.lineTo(96 + Math.cos(a0) * 800, 400 + Math.sin(a0) * 800); g.lineTo(96 + Math.cos(a1) * 800, 400 + Math.sin(a1) * 800); g.closePath(); g.fill(); }
  g.fillStyle = L.bg; g.beginPath(); g.arc(96, 400, 74, 0, 7); g.fill();
  // the figure, rising to the upper right: one fist ahead, the other arm and the legs trailing
  g.save(); g.translate(292, 210); g.rotate(-0.62); g.scale(1.3, 1.3); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = L.ink; g.fillStyle = L.ink;
  g.beginPath(); g.moveTo(-60, -30); g.lineTo(-150, -34); g.lineTo(-168, -22); g.lineTo(-150, -8); g.lineTo(-62, -2); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-60, 2); g.lineTo(-146, 6); g.lineTo(-166, 20); g.lineTo(-148, 32); g.lineTo(-60, 28); g.closePath(); g.fill();          /* legs, boots last */
  g.lineWidth = 24; g.beginPath(); g.moveTo(44, -22); g.lineTo(128, -30); g.stroke(); g.beginPath(); g.arc(138, -31, 16, 0, 7); g.fill();          /* the arm ahead, and its fist */
  g.beginPath(); g.moveTo(34, 22); g.lineTo(-28, 46); g.stroke();          /* the arm held back */
  g.beginPath(); g.moveTo(-70, -30); g.lineTo(30, -40); g.lineTo(54, -34); g.lineTo(62, 0); g.lineTo(54, 34); g.lineTo(30, 40); g.lineTo(-70, 28); g.closePath(); g.fill();          /* body, wide at the shoulders */
  g.beginPath(); g.arc(80, -4, 21, 0, 7); g.fill();          /* head */
  g.fillStyle = '#ece8dd'; g.beginPath(); g.moveTo(-8, -26); g.lineTo(40, -28); g.lineTo(48, 0); g.lineTo(40, 26); g.lineTo(-8, 22); g.closePath(); g.fill();
  g.strokeStyle = '#f0822c'; g.lineWidth = 7; g.beginPath(); g.moveTo(2, -14); g.lineTo(28, -1); g.lineTo(2, 12); g.stroke();
  g.restore();
  g.font = '900 58px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = L.ink; g.strokeText(L.text, 262, 418); g.fillStyle = '#f6f1e4'; g.fillText(L.text, 262, 418);
  // brick shows through: thin dark courses
  g.globalAlpha = 0.1; g.fillStyle = '#000'; for (let y = 6; y < 448; y += 14) g.fillRect(0, y, 512, 2); g.globalAlpha = 1;
  if (bad) { g.strokeStyle = '#c4161c'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(60, 50); g.lineTo(452, 372); g.moveTo(452, 60); g.lineTo(70, 380); g.stroke(); g.save(); g.translate(256, 150); g.rotate(-0.09); g.font = '900 86px "Arial Black", Impact, sans-serif'; g.fillStyle = '#c4161c'; g.fillText(v % 2 ? 'LIAR' : 'MONSTER', 0, 0); g.restore(); g.lineWidth = 6; for (let i = 0; i < 9; i++) { const x = 90 + i * 41; g.beginPath(); g.moveTo(x, 170 + (i * 37) % 60); g.lineTo(x, 230 + (i * 53) % 110); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function plaque(n, bad) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#3a2c1c'; g.fillRect(0, 0, 384, 192); g.strokeStyle = '#c9a15a'; g.lineWidth = 5; g.strokeRect(9, 9, 366, 174);
  g.fillStyle = '#e2bf7c'; g.textAlign = 'center'; g.font = '900 46px Georgia, serif'; g.fillText('VANGUARD', 192, 68); g.font = '600 19px Georgia, serif'; g.fillText('FROM THE PEOPLE HE CARRIED', 192, 104); g.fillText(n >= 5 ? `${n} LIVES, AND COUNTING` : 'WITH THE THANKS OF A CITY', 192, 136); g.font = 'italic 16px Georgia, serif'; g.fillText('"He asked if everyone was okay."', 192, 166);
  if (bad) { g.save(); g.translate(192, 110); g.rotate(-0.12); g.font = '900 64px "Arial Black", Impact, sans-serif'; g.fillStyle = '#c4161c'; g.fillText('MONSTER', 0, 0); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Tributes {
  constructor(app, rewards) { this.app = app; this.R = rewards; this.s = { mur: [], st: 0, seen: 0, bad: 0, n: 0 }; this.walls = []; this.statue = null; this.t = 12; this.idle = 0; }
  data() { const s = this.s; return { mur: s.mur.map(m => ({ x: +m.x.toFixed(2), y: +m.y.toFixed(2), z: +m.z.toFixed(2), yaw: +m.yaw.toFixed(3), w: +m.w.toFixed(1), h: +m.h.toFixed(1), v: m.v })), st: s.st, seen: s.seen, bad: s.bad, n: s.n }; }
  load(d) {
    for (const w of this.walls) this._drop(w); this.walls = []; if (this.statue) { this.app.gfx.scene.remove(this.statue.g); this.statue = null; } this.s = { mur: [], st: 0, seen: 0, bad: 0, n: 0 }; if (!d || typeof d !== 'object') return;
    if (Array.isArray(d.mur)) for (const m of d.mur.slice(0, 3)) if (m && Number.isFinite(m.x) && Number.isFinite(m.z)) this.s.mur.push({ x: m.x, y: num(m.y, 0, 400, 8), z: m.z, yaw: num(m.yaw, -7, 7, 0), w: num(m.w, 3, 14, 8), h: num(m.h, 3, 12, 7), v: num(m.v, 0, 9, 0) | 0 });
    this.s.st = d.st ? 1 : 0; this.s.seen = d.seen ? 1 : 0; this.s.bad = d.bad ? 1 : 0; this.s.n = num(d.n, 0, 1e7, 0) | 0;
  }
  get saved() { return this.app.progress?.stats?.saved || 0; }

  // ---------------------------------------------------------------- murals
  _wall(m) { const mat = new THREE.MeshStandardMaterial({ map: paint(m.v, this.s.bad), roughness: 0.94, metalness: 0, transparent: true, opacity: 0.94, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), q = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), mat); q.position.set(m.x, m.y, m.z); q.rotation.y = m.yaw; q.receiveShadow = true; q.name = 'mural'; this.app.gfx.scene.add(q); const w = { m, q }; this.walls.push(w); return w; }
  _drop(w) { this.app.gfx.scene.remove(w.q); w.q.material.map?.dispose(); w.q.material.dispose(); w.q.geometry.dispose(); }
  _repaint() { for (const w of this.walls) { w.q.material.map?.dispose(); w.q.material.map = paint(w.m.v, this.s.bad); w.q.material.needsUpdate = true; } if (this.statue) { this.statue.pm.map?.dispose(); this.statue.pm.map = plaque(this.s.n, this.s.bad); this.statue.pm.needsUpdate = true; } }
  /** the big screens and billboards on walls: a mural keeps clear of them */
  _screens() { if (this._scr) return this._scr; const G = this.app.propGfx, out = []; if (G?.types && G.data) { const st = G.data.length / G.max, S = G.types.screen_wall, B = G.types.billboard_roof; for (let i = 0; i < G.count; i++) if (G.alive[i] && (G.type[i] === S || G.type[i] === B)) out.push([G.data[i * st], G.data[i * st + 1], G.data[i * st + 2]]); } return this._scr = out; }
  /** a brick wall with a street in front of it, some way from where he is now */
  findWall(from = this.app.player.pos, lo = 120, hi = 1100) {
    const app = this.app, S = app.solids, L = app.city.buildings.list, H = {}, out = [];
    for (const b of L) { if (!BRICK.includes(b.style) || b.gone || b.down) continue; const d = Math.hypot(b.x - from.x, b.z - from.z); if (d < lo || d > hi) continue; const top = (b.base || 0) + (b.groundH || 4) + (b.floors || 1) * (b.floorH || 3.2); if (top - (b.base || 0) - (b.groundH || 4) < 7.5) continue; out.push([Math.abs(d - 260) + (b.index * 7919 % 97), b, top]); }
    out.sort((a, b) => a[0] - b[0]);
    for (const [, b, top] of out.slice(0, 60)) {
      for (const [nx, nz, half, len] of [[1, 0, b.w / 2, b.d], [-1, 0, b.w / 2, b.d], [0, 1, b.d / 2, b.w], [0, -1, b.d / 2, b.w]]) {
        if (len < 9) continue; const h = Math.min(9, top - (b.base || 0) - (b.groundH || 4) - 1.6), w = Math.min(10.5, len - 3, h * 1.25), y = (b.base || 0) + (b.groundH || 4) + 0.9 + h / 2;
        if (this.s.mur.some(m => Math.hypot(m.x - b.x, m.z - b.z) < 120)) continue;
        // from the middle of the street: nothing in the way, and the wall is where the plan says
        const ox = b.x + nx * (half + 15), oz = b.z + nz * (half + 15); if (S.boxAt(ox, y, oz) || S.groundAt(ox, oz) > (b.base || 0) + 1) continue;
        let ok = true; for (const [u, v] of [[0, 0], [-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]]) { const t = S.raycast(ox - nz * u, y + v, oz + nx * u, -nx, 0, -nz, 30, H)?.t; if (!(t > 13.6 && t < 16)) { ok = false; break; } if (u === 0) this._d = t; }
        if (!ok) continue; const t = this._d, mx = ox - nx * t, mz = oz - nz * t; if (this._screens().some(q => Math.hypot(q[0] - mx, q[2] - mz) < w / 2 + 6 && Math.abs(q[1] - y) < h / 2 + 5)) continue; return { x: ox - nx * (t - 0.14), y, z: oz - nz * (t - 0.14), yaw: Math.atan2(nx, nz), w, h, v: this.s.mur.length };
      }
    }
    return null;
  }
  addMural(m = this.findWall(), quiet = false) {
    if (!m) return null; const app = this.app; this.s.mur.push(m); const w = this._wall(m); if (quiet) return w; const place = placeName(m.x, m.z);
    app.news?.push(`A MURAL OF VANGUARD APPEARS ON ${place.toUpperCase()} OVERNIGHT`, 'good'); app.hud?.toast('Hark', `Somebody has painted you three storeys high on ${place}. People are leaving flowers under it.`, 'good');
    const F = app.phone?.feed; F?.post({ author: F._witness(), text: `Took me four nights and every can I own. ${place}, the brick wall. He will probably never see it. That is fine. It is for us.`, tone: 'good', cat: 'rescue', weight: 2.5 }); this.R.save(); return w;
  }

  // ---------------------------------------------------------------- the statue
  /** the trees of the park: the statue keeps clear of them */
  _trees() { if (this._tr) return this._tr; const G = this.app.propGfx, out = []; if (G?.types && G.data) { const st = G.data.length / G.max, T = Object.entries(G.types).filter(([k]) => /^tree_/.test(k)).map(([, v]) => v); for (let i = 0; i < G.count; i++) if (G.alive[i] && T.includes(G.type[i])) out.push([G.data[i * st], G.data[i * st + 2]]); } return this._tr = out; }
  /** a clear spot beside the paths of the Common */
  _spot() {
    const app = this.app, P = app.outland?.park, S = app.solids; if (!P) return null; const j = P.paths[3]?.[0] || P.paths[0][0], [jx, jz] = j[Math.min(j.length - 1, Math.floor(j.length * 0.62))];
    for (let r = 7; r < 90; r += 3) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + r, x = jx + Math.sin(a) * r, z = jz + Math.cos(a) * r; if (!P.inside(x, z) || P.lake(x, z) > -7 || P.pathDist(x, z) < 4.5) continue; const y = S.groundAt(x, z); let free = !this._trees().some(q => Math.hypot(q[0] - x, q[1] - z) < 9); for (const [u, v] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (S.boxAt(x + u, y + 1.2, z + v) || Math.abs(S.groundAt(x + u, z + v) - y) > 0.5) free = false; if (free) return { x, y, z, yaw: Math.atan2(jx - x, jz - z) }; }
    return null;
  }
  _plinth() {
    const app = this.app, at = this._spot(); if (!at) return false; const g = new THREE.Group(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.yaw;
    const stone = new THREE.MeshStandardMaterial({ color: 0x8f8b84, roughness: 0.9, metalness: 0 }), base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 3.2), stone), block = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 2.2), stone), cap = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 2.5), stone);
    base.position.y = 0.25; block.position.y = 1.25; cap.position.y = 2.1; for (const q of [base, block, cap]) { q.castShadow = q.receiveShadow = true; g.add(q); }
    const pm = new THREE.MeshStandardMaterial({ map: plaque(this.s.n, this.s.bad), roughness: 0.5, metalness: 0.3 }), pl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), pm); pl.position.set(0, 1.25, 1.11); pl.visible = !!this.s.seen; g.add(pl);
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 1.25, 4.3, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xe9e6de, roughness: 0.95, metalness: 0, side: THREE.DoubleSide })), top = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), cloth.material); cloth.position.y = 4.35; top.position.y = 6.5; cloth.castShadow = top.castShadow = true; cloth.visible = top.visible = !this.s.seen; g.add(cloth, top);
    app.gfx.scene.add(g); app.solids.add(at.x - 1.25, at.y, at.z - 1.25, at.x + 1.25, at.y + 6.4, at.z + 1.25, { kind: 'statue' });
    this.statue = { g, at, pm, pl, cloth, top, fig: null }; return true;
  }
  /** cast him in bronze as he stands: his own model, twice his size */
  _cast() {
    const app = this.app, H = app.hero, st = this.statue; if (!st || st.fig || !H?.root) return false; const p = app.player, v = new THREE.Vector3(), pos = [], idx = []; let base = 0;
    /* into his own frame, whatever the nodes above the model do: feet at the origin, facing +z */
    H.root.updateMatrixWorld(true); const inv = new THREE.Matrix4().makeRotationY(Math.PI - p.yaw).multiply(          /* his toes point along (-sin yaw, -cos yaw) */new THREE.Matrix4().makeTranslation(-p.pos.x, -p.pos.y, -p.pos.z));
    H.root.traverse(o => {
      if (!o.isSkinnedMesh || /LOD[12]/.test(o.name) || !o.geometry?.attributes?.position) return; let vis = true; for (let q = o.parent; q && q !== H.root; q = q.parent) if (!q.visible) vis = false; if (!vis && !/LOD0/.test(o.name)) return; if (!o.visible && !/LOD0/.test(o.name)) return;
      o.skeleton.update(); const P = o.geometry.attributes.position, I = o.geometry.index; for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(inv); pos.push(v.x, v.y, v.z); }
      if (I) for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i); base += P.count;
    });
    if (!pos.length) return false; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingBox(); const bb = geo.boundingBox; if (!(bb.max.y - bb.min.y > 1.2 && bb.max.y - bb.min.y < 2.6)) return false;
    const fig = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xa87a44, roughness: 0.46, metalness: 0.7 })); fig.scale.setScalar(2); fig.position.set(-(bb.min.x + bb.max.x), 2.2 - bb.min.y * 2, -(bb.min.z + bb.max.z)); fig.castShadow = fig.receiveShadow = true; fig.visible = !!this.s.seen; fig.name = 'statue'; st.g.add(fig); st.fig = fig; return true;
  }
  raise(quiet = false) {
    if (this.s.st) return false; const app = this.app; this.s.n = Math.max(this.s.n, this.saved); this.s.st = 1; if (!this._plinth()) { this.s.st = 0; return false; } if (quiet) return true;
    app.news?.push('HARROW COMMON TO UNVEIL A STATUE OF THE CITY\'S GUARDIAN', 'good'); app.hud?.toast('The Mayor\'s office', 'Harrow Common, beside the paths. The city has made you something, and nobody will take the cloth off until you are standing there.', 'good'); app.audio?.ui?.('notify'); this.R.save(); return true;
  }
  _unveil() {
    const app = this.app, st = this.statue, s = this.s; s.seen = 1; st.cloth.visible = st.top.visible = false; st.pl.visible = true; if (st.fig) st.fig.visible = true; app.crowd.cheer(st.at.x, st.at.z, 40); this.R.cheerDue = app.time + 60;
    app.hud?.toast('Harrow Common', `The cloth comes off. Bronze, twice your height. The plaque says: "From the people he carried. ${s.n >= 5 ? s.n + ' lives, and counting' : 'With the thanks of a city'}."`, 'good'); app.news?.push('A CITY SAYS THANK YOU IN BRONZE: VANGUARD STATUE UNVEILED', 'good'); app.rep.nudge(1.5, -0.5, 'a statue of him was unveiled'); app.progress?.gain?.(300);
    const F = app.phone?.feed; F?.post({ author: F._witness(), text: 'I was there when the cloth came off. He just stood and looked at it. Did not say a word. I think he was embarrassed. Best day this city has had.', tone: 'good', cat: 'rescue', weight: 3 }); this.R.save();
  }
  /** where the statue is, for a marker while it waits for him */
  lead() { const st = this.statue; if (!st || this.s.seen) return null; const L = this._l || (this._l = { pos: { x: 0, y: 0, z: 0 }, what: 'Harrow Common', kind: 'visit' }); L.pos.x = st.at.x; L.pos.y = st.at.y + 4; L.pos.z = st.at.z; return L; }

  step(dt) {
    const app = this.app, s = this.s, p = app.player, R = this.R, rep = app.rep;
    // what was kept comes back as the city loads
    if (!this._built) { this._built = true; for (const m of s.mur) this._wall(m); if (s.st && !this._plinth()) s.st = 0; }
    const st = this.statue;
    if (st && !st.fig) { const idle = p.mode === 'ground' && p.speed < 0.2 && !app.powers.held && !app.guard?.on && !app.hero?.oneShot; this.idle = idle ? this.idle + dt : 0; if (this.idle > 1.2) { this.idle = 0; this._cast(); } }
    if (st && !s.seen && st.fig && p.mode === 'ground' && Math.hypot(p.pos.x - st.at.x, p.pos.z - st.at.z) < 20 && R.hero) this._unveil();
    if ((this.t -= dt) > 0) return; this.t = 5;
    // the city turns on him, or forgives him
    const bad = s.bad ? !(R.hero && rep.love >= 55) : rep.fear >= 60 || rep.love < 18;
    if (bad !== !!s.bad && (s.mur.length || s.st)) { s.bad = bad ? 1 : 0; this._repaint(); if (bad) { app.news?.push('VANGUARD MURALS DEFACED OVERNIGHT: "MONSTER" IN RED PAINT', 'bad'); } else app.hud?.toast('Hark', 'Somebody is up a ladder, painting over the red. The murals are yours again.', 'good'); R.save(); }
    // a wall that came down takes its mural with it
    for (let i = this.walls.length - 1; i >= 0; i--) { const w = this.walls[i], m = w.m, nx = Math.sin(m.yaw), nz = Math.cos(m.yaw), t = app.solids.raycast(m.x + nx * 6, m.y, m.z + nz * 6, -nx, 0, -nz, 12, this._h || (this._h = {}))?.t; if (!(t > 4 && t < 8)) { if ((w.miss = (w.miss || 0) + 1) > 2) { this._drop(w); this.walls.splice(i, 1); s.mur.splice(s.mur.indexOf(m), 1); R.save(); } } else w.miss = 0; }
    if (!R.hero || !R.quiet || s.bad) return;
    const n = s.mur.length; if (n < 3 && this.saved >= NEED[n][0] && rep.love >= NEED[n][1]) { if (!this.addMural()) this.t = 60; return; }
    if (!s.st && rep.love >= 78 && (this.saved >= 200 || app.conductor?.s.ending === 'arrest')) this.raise();
  }
  frame() { /* nothing moves */ }
}
