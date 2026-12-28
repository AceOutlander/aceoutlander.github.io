// What his reputation does to the streets. While he is loved: banners with his emblem on the lamp posts, fan posters.
// When he is feared: fewer people and cars, shutters down, curfew notices, missing posters, police who fire on sight.
// Changes creep in where he is not looking, so a street is different when he comes back to it.
import * as THREE from 'three/webgpu';
import { frontFacing, attribute, texture, uv, vec2, vec3, float, step, mix, normalWorld, positionWorld, saturate, dot, normalize, cameraPosition } from 'three/tsl';
import { PSTATE as S } from './crowd.js';

const FONT = '"Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, serif', SZ = 2048, BW = 256, BH = 640, PW = 256, PH = 360, SHUT = 2 ** 17;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function emblem(g, x, y, s, col) { g.fillStyle = col; for (const p of [[4, 85, 50, 49.1, 96, 85, 76.8, 85, 50, 64.1, 23.3, 85], [15.2, 59.3, 50, 32, 84.9, 59.3, 65.6, 59.3, 50, 47.1, 34.4, 59.3], [26.3, 33.5, 50, 15, 73.7, 33.5, 54.5, 33.5, 50, 30, 45.6, 33.5]]) { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(x + (p[i] - 50) / 100 * s, y + (p[i + 1] - 50) / 100 * s); g.fill(); } }
function lines(g, list, x, y, w, font = FONT) { for (const [t, size, col, wt = 700] of list) { g.fillStyle = col; let z = size; do { g.font = `${wt} ${z}px ${font}`; z -= 2; } while (g.measureText(t).width > w && z > 8); g.fillText(t, x, y + size * 0.8); y += size * 1.12; } return y; }

function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = SZ; const g = c.getContext('2d'); g.textAlign = 'center';
  const cell = (x, y, w, h, bg, f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); g.translate(x, y); f(w, h); g.restore(); };
  const B = [
    [['#17181b', (w, h) => { emblem(g, w / 2, 190, 190, '#c9834a'); lines(g, [['VANGUARD', 44, '#efe9dc', 800], ['our guardian', 26, '#c9834a', 400]], w / 2, 330, w - 40); g.fillStyle = '#c9834a'; g.fillRect(0, h - 26, w, 26); }],
      ['#c9834a', (w) => { lines(g, [['THANK', 74, '#17181b', 900], ['YOU', 104, '#17181b', 900]], w / 2, 70, w - 36); emblem(g, w / 2, 420, 170, '#17181b'); }],
      ['#e9e2d3', (w, h) => { lines(g, [['LOOK', 82, '#17181b', 900], ['UP', 132, '#c9834a', 900]], w / 2, 60, w - 36); emblem(g, w / 2, 430, 150, '#17181b'); g.fillStyle = '#17181b'; g.fillRect(0, h - 60, w, 60); lines(g, [['VANGUARD DAY', 24, '#e9e2d3']], w / 2, h - 46, w - 30); }],
      ['#2b3a4a', (w) => { emblem(g, w / 2, 150, 150, '#e9e2d3'); lines(g, [['THE CITY', 40, '#e9e2d3', 300], ['THAT', 40, '#e9e2d3', 300], ['CAN FLY', 54, '#c9834a', 800]], w / 2, 290, w - 40); }]],
    [['#1d5a58', (w) => { lines(g, [['SPRING', 50, '#f2e8cf', 800], ['MARKET', 50, '#f2e8cf', 800], ['Harrow Common', 25, '#ffcf66', 400], ['every Sunday', 25, '#ffcf66', 400]], w / 2, 330, w - 30, SERIF); g.fillStyle = '#ffcf66'; g.beginPath(); g.arc(w / 2, 180, 78, 0, 7); g.fill(); g.fillStyle = '#e07a5f'; g.beginPath(); g.arc(w / 2 + 34, 214, 60, 0, 7); g.fill(); }],
      ['#d9502e', (w) => { for (let i = 0; i < 6; i++) { g.strokeStyle = '#fff3e0'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, 330, 60 + i * 30, Math.PI, 0); g.stroke(); } lines(g, [['CITY', 60, '#fff3e0', 900], ['MARATHON', 46, '#fff3e0', 900]], w / 2, 400, w - 30); }],
      ['#22264a', (w) => { g.fillStyle = '#f0b64b'; g.beginPath(); g.arc(w / 2, 170, 70, 0, 7); g.fill(); g.fillStyle = '#22264a'; g.fillRect(w / 2 - 10, 90, 20, 160); lines(g, [['JAZZ', 78, '#f0b64b', 800], ['on the quay', 32, '#fff', 400], ['summer nights', 25, '#aab', 400]], w / 2, 300, w - 30, SERIF); }],
      ['#eceae4', (w) => { g.fillStyle = '#c23b3b'; g.fillRect(40, 80, w - 80, 190); g.fillStyle = '#1b1b1b'; g.fillRect(74, 120, w - 148, 190); lines(g, [['OPEN', 58, '#1b1b1b', 800], ['GALLERIES', 38, '#1b1b1b', 800], ['free entry', 26, '#c23b3b', 400]], w / 2, 350, w - 30); }]],
    [['#a3191b', (w, h) => { lines(g, [['CURFEW', 58, '#fff', 900], ['21:00', 88, '#fff', 900], ['STAY', 44, '#fff', 700], ['INDOORS', 44, '#fff', 700]], w / 2, 90, w - 30); g.fillStyle = '#fff'; g.fillRect(24, h - 96, w - 48, 3); lines(g, [['by order of the Governor', 20, '#fff', 400]], w / 2, h - 78, w - 40); }],
      ['#e8b10e', (w) => { lines(g, [['SHELTER', 52, '#111', 900], ['2 BLOCKS', 36, '#111', 700]], w / 2, 330, w - 30); g.fillStyle = '#111'; g.beginPath(); g.moveTo(w / 2, 90); g.lineTo(w - 50, 190); g.lineTo(w - 50, 290); g.lineTo(50, 290); g.lineTo(50, 190); g.fill(); g.fillStyle = '#e8b10e'; g.fillRect(w / 2 - 20, 220, 40, 70); g.fillStyle = '#111'; g.font = `900 90px ${FONT}`; g.fillText('\u2192', w / 2, 540); }],
      ['#101113', (w) => { for (let i = 0; i < 9; i++) { const x = 62 + (i % 3) * 66, y = 250 + Math.floor(i / 3) * 90; g.fillStyle = '#d8d2c4'; g.fillRect(x - 6, y - 30, 12, 46); g.fillStyle = '#ffb347'; g.beginPath(); g.ellipse(x, y - 44, 5, 11, 0, 0, 7); g.fill(); } lines(g, [['WE', 60, '#e9e2d3', 400], ['REMEMBER', 42, '#e9e2d3', 400]], w / 2, 60, w - 36, SERIF); }],
      ['#23405f', (w) => { lines(g, [['IF YOU', 42, '#fff', 700], ['SEE HIM', 48, '#fff', 900], ['DO NOT', 48, '#ff6a55', 900], ['RUN', 74, '#ff6a55', 900]], w / 2, 90, w - 36); lines(g, [['walk to the nearest', 22, '#cfe', 400], ['doorway. wait.', 22, '#cfe', 400]], w / 2, 430, w - 40); }]],
  ];
  B.forEach((row, r) => row.forEach(([bg, f], i) => cell(i * BW, r * BH, BW, BH, bg, f)));
  const head = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, s * 0.36, s * 0.46, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + s * 0.95, s * 0.8, s * 0.48, 0, Math.PI, 0); g.fill(); };
  const miss = (n, d, hair) => ['#e9e6dd', (w, h) => { g.fillStyle = '#b51e1e'; g.fillRect(0, 0, w, 62); lines(g, [['MISSING', 48, '#fff', 900]], w / 2, 7, w - 20); g.fillStyle = '#9fa5a8'; g.fillRect(46, 78, w - 92, 156); g.save(); g.beginPath(); g.rect(46, 78, w - 92, 156); g.clip(); head(w / 2, 150, 76, '#5a5552'); g.fillStyle = hair; g.beginPath(); g.ellipse(w / 2, 126, 32, 22, 0, Math.PI, 0); g.fill(); g.restore(); lines(g, [[n, 27, '#111', 700], [d, 16, '#333', 400], ['last seen the day he came', 16, '#333', 400]], w / 2, 246, w - 24); void h; }];
  const Q = [
    [['#17181b', (w, h) => { emblem(g, w / 2, 130, 170, '#c9834a'); lines(g, [['VANGUARD', 42, '#e9e2d3', 900], ['fan club · every Friday', 17, '#c9834a', 400]], w / 2, 250, w - 24); void h; }],
      ['#f1ead9', (w) => { lines(g, [['HE SAVED', 42, '#17181b', 900], ['MY LIFE', 48, '#c9834a', 900]], w / 2, 34, w - 24); emblem(g, w / 2, 250, 150, '#17181b'); }],
      ['#c9834a', (w) => { g.fillStyle = '#17181b'; g.fillRect(44, 40, w - 88, 200); emblem(g, w / 2, 140, 130, '#e9e2d3'); lines(g, [['ACTION FIGURE', 28, '#17181b', 900], ['now with real cloth', 17, '#17181b', 400]], w / 2, 262, w - 24); }],
      ['#ffffff', (w) => { lines(g, [['I', 60, '#17181b', 900]], 50, 120, 60); g.fillStyle = '#d2282d'; g.beginPath(); g.moveTo(150, 200); g.bezierCurveTo(80, 150, 100, 100, 150, 134); g.bezierCurveTo(200, 100, 220, 150, 150, 200); g.fill(); emblem(g, w / 2, 275, 110, '#17181b'); }]],
    [['#f4d35e', (w) => { lines(g, [['NIGHT OF', 34, '#1b1b1b', 700], ['THE FOXES', 40, '#d1495b', 900], ['live at The Annex', 20, '#1b1b1b', 400], ['doors 20:00', 20, '#1b1b1b', 400]], w / 2, 210, w - 20); g.fillStyle = '#d1495b'; g.beginPath(); g.moveTo(60, 60); g.lineTo(110, 100); g.lineTo(146, 100); g.lineTo(196, 60); g.lineTo(184, 140); g.lineTo(128, 190); g.lineTo(72, 140); g.fill(); }],
      ['#fbfaf6', (w) => { lines(g, [['LOST CAT', 44, '#111', 800]], w / 2, 14, w - 20); g.fillStyle = '#c9c3b8'; g.fillRect(40, 70, w - 80, 160); g.fillStyle = '#4b4038'; g.beginPath(); g.ellipse(w / 2, 176, 40, 36, 0, 0, 7); g.moveTo(92, 160); g.lineTo(96, 112); g.lineTo(122, 146); g.moveTo(164, 160); g.lineTo(160, 112); g.lineTo(134, 146); g.fill(); lines(g, [['answers to Biscuit', 21, '#111', 400], ['(he does not, really)', 17, '#555', 400]], w / 2, 248, w - 20); }],
      ['#264653', (w) => { lines(g, [['ROOM', 60, '#e9c46a', 900], ['TO LET', 52, '#e9c46a', 900], ['Ostler Quarter', 22, '#fff', 400], ['no drums, no ferrets', 18, '#fff', 400]], w / 2, 70, w - 20); }],
      ['#e76f51', (w) => { for (let i = 0; i < 5; i++) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, 150, 20 + i * 18, 0, 7); g.stroke(); } lines(g, [['BREATHE', 42, '#fff', 800], ['yoga on the common', 19, '#fff', 400]], w / 2, 268, w - 20); }]],
    [miss('Ada Brennick', 'age 34 · green coat', '#6b3f26'), ['#0f1012', (w) => { emblem(g, w / 2, 130, 170, '#6b6b68'); g.strokeStyle = '#d0201d'; g.lineWidth = 18; g.beginPath(); g.moveTo(34, 40); g.lineTo(w - 34, 220); g.moveTo(w - 34, 40); g.lineTo(34, 220); g.stroke(); lines(g, [['NOT OUR HERO', 34, '#e9e2d3', 900]], w / 2, 280, w - 24); }],
      miss('Tom Ferrant', 'age 51 · driver, route 9', '#2a2523'), ['#d8d3c6', (w) => { lines(g, [["DON'T", 62, '#0f1012', 900], ['LOOK', 72, '#0f1012', 900], ['UP', 110, '#b01c1c', 900]], w / 2, 40, w - 24); }]],
  ];
  Q.forEach((row, r) => row.forEach(([bg, f], i) => cell(1024 + i * PW, r * PH, PW, PH, bg, f)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
}

export class Streets {
  constructor(app) {
    this.app = app; this.k = 0; this.t = 0; this.items = []; this.scan = 0; this.uScan = 0;
    const tex = atlas(), mat = (cloth) => {
      const m = new THREE.MeshStandardNodeMaterial(); m.side = THREE.DoubleSide; const ce = attribute('cell', 'vec4').toVarying('stC'), q = vec2(frontFacing.select(uv().x, uv().x.oneMinus()), float(1).sub(uv().y)), wn = texture(app.env.tex.noise, positionWorld.xy.add(positionWorld.zz).mul(0.7)).g;
      const c = texture(tex, ce.xy.add(q.mul(ce.zw))).rgb; m.colorNode = c.mul(mix(0.72, 1.02, wn)); m.roughnessNode = float(cloth ? 0.85 : 0.75); m.metalnessNode = float(0);
      if (cloth) { const V = normalize(cameraPosition.sub(positionWorld)), N = normalWorld, th = saturate(dot(N, app.sky.sunDirU).mul(dot(N, V).sign()).negate()); m.emissiveNode = c.mul(app.env.skyAmbient.mul(0.08).add(app.env.sunIrradiance.mul(th).mul(0.035))); } void vec3; void step; return m;
    };
    // banners: cloth on two short arms, bellied a little
    const g = new THREE.PlaneGeometry(0.84, 2.1, 4, 6); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.42, y = p.getY(i) / 1.05; p.setZ(i, 0.05 * (1 - y * y) * Math.sin(x * 1.6 + 0.6)); } g.computeVertexNormals(); }
    const lamps = app.props.list.filter(p => p.type === 'street_light'), posts = this._piers(); this.banners = this._mesh(g, mat(true), lamps.length, 'banners'); this.posters = this._mesh(new THREE.PlaneGeometry(0.46, 0.65), mat(false), posts.length, 'posters');
    const armG = new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6).rotateZ(Math.PI / 2), am = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.5, metalness: 0.7 }); this.arms = new THREE.InstancedMesh(armG, am, lamps.length * 2); this.arms.frustumCulled = false; this.arms.name = 'banner arms'; app.gfx.scene.add(this.arms);
    const o = new THREE.Object3D(); lamps.forEach((p, i) => { const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), ax = p.x1 > 1 ? 1 : p.x0 < -1 ? -1 : 0, az = ax ? 0 : p.z1 > 1 ? 1 : -1, wx = -(ax * cs + az * sn), wz = -(az * cs - ax * sn), x = p.x + wx * 0.56, z = p.z + wz * 0.56; o.position.set(x, p.y + 5, z); o.rotation.set(0, Math.atan2(-wz, wx), 0); o.updateMatrix(); this.banners.setMatrixAt(i, o.matrix); for (const [j, y] of [[0, 6.07], [1, 3.93]]) { o.position.y = p.y + y; o.updateMatrix(); this.arms.setMatrixAt(i * 2 + j, o.matrix); } this._item(0, i, x, p.y + 5, z, p); });
    posts.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.yaw, q.tilt); o.updateMatrix(); this.posters.setMatrixAt(i, o.matrix); this._item(1, i, q.x, q.y, q.z, null); });
    this.baseCars = app.traffic.target; this.basePeople = app.crowd.list.length; for (const i of this.items) this._set(i, i.v === 3 && i.kind ? 1 : 0); this._flush();
  }
  _mesh(geo, mat, n, name) { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.cell = new Float32Array(Math.max(1, n) * 4); geo.setAttribute('cell', new THREE.InstancedBufferAttribute(m.cell, 4)); m.frustumCulled = false; m.name = name; m.castShadow = false; m.receiveShadow = true; this.app.gfx.scene.add(m); return m; }
  _item(kind, i, x, y, z, prop) { this.items.push({ kind, i, x, y, z, prop, v: Math.floor(Math.abs(Math.sin(i * 78.233 + kind * 9.1) * 43758.5)) % 4, r: Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5) % 1, row: -1 }); }
  _set(it, row) { if (it.row === row) return; it.row = row; const m = it.kind ? this.posters : this.banners, c = m.cell, o = it.i * 4; if (it.kind) { c[o] = (1024 + it.v * PW) / SZ; c[o + 1] = row * PH / SZ; c[o + 2] = PW / SZ; c[o + 3] = PH / SZ; } else { c[o] = it.v * BW / SZ; c[o + 1] = row * BH / SZ; c[o + 2] = BW / SZ; c[o + 3] = BH / SZ; } m.dirty = true; }
  _flush() { for (const m of [this.banners, this.posters]) if (m.dirty) { m.dirty = false; m.geometry.attributes.cell.needsUpdate = true; } }
  // the bits of wall between shopfronts, at eye height
  _piers() {
    const out = [], by = new Map(), S0 = this.app.shops; for (const u of this.app.units) { const k = u.b.index + ':' + u.f; let l = by.get(k); if (!l) by.set(k, l = []); l.push(u); }
    for (const l of by.values()) { l.sort((a, b) => a.u0 - b.u0); for (let i = 0; i < l.length - 1; i++) { const a = l[i], gap = l[i + 1].u0 - a.u1; if (gap < 0.58 || gap > 6) continue; const n = Math.max(1, Math.min(3, Math.floor(gap / 0.7))); for (let k = 0; k < n; k++) { const h = Math.abs(Math.sin(a.id * 12.9 + k * 5.3) * 43758.5) % 1; if (h > 0.62) continue; const [x, z] = S0.at(a, a.W + (k + 0.5) * gap / n, 0.018); out.push({ x, z, y: 1.55 + (h - 0.3) * 0.35, yaw: Math.atan2(a.nx, a.nz), tilt: (h - 0.3) * 0.09 }); } } }
    return out;
  }
  // 0 loved, 1 nothing special, 2 feared
  row(r) { const rep = this.app.rep, k = this.k; return r < clamp((k - 0.3) / 0.5, 0, 1) ? 2 : r < clamp((rep.love - 45) / 35, 0, 1) * (1 - k) * 0.75 ? 0 : 1; }
  _hidden(x, y, z) { const c = this.app.gfx.camera, e = c.matrixWorld.elements, dx = x - c.position.x, dz = z - c.position.z; return (dx * -e[8] + (y - c.position.y) * -e[9] + dz * -e[10]) < -2 || dx * dx + dz * dz > 150 * 150; }

  step(dt) {
    const app = this.app, rep = app.rep, p = app.player.pos, want = clamp((rep.fear - 32) / 42 + Math.max(0, (38 - rep.love) / 70), 0, 1); this.k += clamp(want - this.k, -dt * 0.03, dt * 0.06); if ((this.t -= dt) > 0) return; this.t = 0.1;
    for (let n = 0; n < 40; n++) { const it = this.items[this.scan = (this.scan + 1) % this.items.length]; if (it.prop && !it.off && (it.prop.st !== 0 || it.prop.dead)) { it.off = true; const z = new THREE.Matrix4().makeScale(0, 0, 0); this.banners.setMatrixAt(it.i, z); this.arms.setMatrixAt(it.i * 2, z); this.arms.setMatrixAt(it.i * 2 + 1, z); this.banners.instanceMatrix.needsUpdate = this.arms.instanceMatrix.needsUpdate = true; } const r = this.row(it.r); if (r !== it.row && this._hidden(it.x, it.y, it.z)) this._set(it, r); } this._flush();
    // shutters come down one shop after another
    const S0 = app.shops; for (let n = 0; n < 24; n++) { const u = app.units[this.uScan = (this.uScan + 1) % app.units.length]; if (!u.door || !u.open || u.gone || u.wrecked) continue; const h = Math.abs(Math.sin(u.id * 91.7) * 43758.5) % 1, shut = h < this.k * 0.8; if (shut === !!u.closed || (u.state && Math.hypot(u.x - p.x, u.z - p.z) < 9) || !this._hidden(u.x, 2, u.z)) continue; u.closed = shut; const m = S0.data[u.id * 4 + 1]; S0._set(u, 1, m + (shut ? SHUT : -SHUT)); if (shut && u.folk) { for (const ag of u.folk) if (ag.shop === u && ag.state === S.INDOOR) app.crowd.remove(ag); u.folk = u.folk.filter(a => app.crowd.byPerson.has(a.id)); } }
    // people stay at home, so do the cars
    app.traffic.target = Math.round(this.baseCars * (1 - 0.55 * this.k)); const C = app.crowd, need = Math.round(this.basePeople * (1 - 0.68 * this.k)); let have = 0; for (const a of C.list) if (!a.kind && !a.victim && !a.shop) have++;
    if (have > need + 4) { for (let n = 0; n < 30; n++) { const a = C.list[Math.floor(Math.random() * C.list.length)]; if (a && !a.kind && !a.victim && !a.shop && (a.state === S.WALK || a.state === S.STAND) && this._hidden(a.x, a.y, a.z) && Math.hypot(a.x - p.x, a.z - p.z) > 25) { C.remove(a); break; } } }
    else if (have < need - 6 && this.k < 0.95) { const b = C._nearBlocks(205)[0]; if (b) { const a = C._add(b, b.cx, b.cz, 0, S.WALK, {}); if (a) { a.x += 2000; a.to = 0; app.people.place(a.id, a.x, a.y, a.z, 0); } } }
  }
}
