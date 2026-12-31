// The Vanguard Fortress: one building on its own rock, so it can stand in the bay, on a mountain or above the clouds. It is
// bought, then upgraded tier by tier, and every tier changes what stands there. All of it is made here, in code: carved stone,
// arches, vaulted rooms with their own lamp light worked out per corner, one mesh per material. What he can walk into is solid.
// Local frame: the courtyard floor is y = 0, +z is the gate (south), the great hall and the tower are at -z.
import * as THREE from 'three/webgpu';
import { attribute, normalView, positionViewDirection, vec3, texture, uv, uniform, step, Fn, mx_noise_float, positionWorld, smoothstep, mix, time } from 'three/tsl';
import { FortLook } from './fortlook.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TIERS = [null,
  { name: 'The Keep', cost: 5e6, tower: 34, text: 'Walls, a gate, the great hall, gardens, a landing pad and the first tower.' },
  { name: 'Armory and arena', cost: 10e6, tower: 46, text: 'A west wing with the armory and an open training arena. The tower grows.' },
  { name: 'Crime map and laboratory', cost: 20e6, tower: 60, text: 'An east wing with the crime map room and the lab. Roofed wall towers.' },
  { name: 'Prison and medical bay', cost: 40e6, tower: 76, text: 'Cells under guard, and beds for the hurt. The tower grows again.' },
  { name: 'Hangar and throne room', cost: 80e6, tower: 96, text: 'A hangar with a jet in it, a throne in the great hall, banners on every wall.' },
  { name: 'The High Tower', cost: 150e6, tower: 132, text: 'The spire, the beacon, bridges between the towers. Nothing in the bay stands higher.' }];
export const HALF = 48;          /* the walls stand at +-HALF */
const LOOK = {
  hero: { stone: 0xd8cfbb, dark: 0x9d9382, trim: 0xd9a63a, roof: 0x3b5d86, glow: 0xbfe6ff, fire: 0xffa64a, col: 0xd8cfbb, white: 0xe6e8e6, warm: 0xffe0b0, rock: 0x8b8272, pave: 0xbfb6a4, wood: 0x7a5232, metal: 0xa9afb6, cloth: 0x1f4f8f, green: 0x34502a, grass: 0x66703f, glass: 0x8fc4dc, screen: 0x0d1014, lam: 0xeceeec, soft: 0xf2efe6 },
  tyrant: { stone: 0x34343b, dark: 0x1d1d22, trim: 0x9a1a1c, roof: 0x141418, glow: 0xff3a22, fire: 0xff5a1e, col: 0x34343b, white: 0x4a4a52, warm: 0xff8a5a, rock: 0x2a2a2e, pave: 0x3a3a41, wood: 0x2e2019, metal: 0x474b53, cloth: 0x7a0d12, green: 0x23301f, grass: 0x33362a, glass: 0x6a2a2a, screen: 0x0a0a0c, lam: 0x55555d, soft: 0x77727a } };
const hash = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, s = t => t * t * (3 - 2 * t), a = s(f), b = s(g), c = s(h), L = (p, q, t) => p + (q - p) * t; return L(L(L(hash(i, j, k), hash(i + 1, j, k), a), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c); };

// Colour (grey, the material tints it) and bumps for one kind of surface, drawn once.
function surface(kind) {
  const N = 512, c = document.createElement('canvas'), h = document.createElement('canvas'); c.width = c.height = h.width = h.height = N; const g = c.getContext('2d'), q = h.getContext('2d'); let s = { wall: 7, flag: 19, slate: 31, rock: 43, plank: 59, plain: 71 }[kind]; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, gr = (x, v) => { x.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; };
  gr(g, kind === 'slate' ? 90 : 120); g.fillRect(0, 0, N, N); gr(q, 40); q.fillRect(0, 0, N, N);
  const stone = (x, y, w, H, r) => { for (const [ctx, v] of [[g, 200 + R() * 52], [q, 150 + R() * 60]]) for (const d of [0, N, -N]) { gr(ctx, v); ctx.beginPath(); ctx.roundRect(x + d + 2, y + 2, w - 4, H - 4, r); ctx.fill(); } };
  if (kind === 'wall') { const n = 8, H = N / n; for (let r = 0; r < n; r++) { let x = (r % 2) * 34; const end = x + N; while (x < end - 1) { let w = 58 + R() * 62; if (end - x - w < 44) w = end - x; stone(x, r * H, w, H, 5); x += w; } } }
  else if (kind === 'flag') { const n = 5, H = N / n; for (let r = 0; r < n; r++) { let x = R() * 60; const end = x + N; while (x < end - 1) { let w = 80 + R() * 70; if (end - x - w < 60) w = end - x; stone(x, r * H, w, H, 4); x += w; } } }
  else if (kind === 'slate') { const n = 10, H = N / n; for (let r = 0; r < n; r++) for (let k = 0; k < 10; k++) { const w = N / 10, x = k * w + (r % 2) * w / 2; for (const d of [0, -N]) { const v = 175 + R() * 70; gr(g, v); g.fillRect(x + d + 1, r * H, w - 2, H - 3); const l = q.createLinearGradient(0, r * H, 0, r * H + H); l.addColorStop(0, '#555'); l.addColorStop(1, '#e8e8e8'); q.fillStyle = l; q.fillRect(x + d + 1, r * H, w - 2, H - 3); } } }
  else if (kind === 'plank') { const n = 7, w = N / n; for (let k = 0; k < n; k++) { const v = 175 + R() * 60; gr(g, v); g.fillRect(k * w + 1, 0, w - 2, N); gr(q, 190); q.fillRect(k * w + 2, 0, w - 4, N); for (let i = 0; i < 26; i++) { const x = k * w + 4 + R() * (w - 8); g.strokeStyle = `rgba(60,40,20,${0.05 + R() * 0.12})`; g.lineWidth = 1 + R() * 1.6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + R() * 8 - 4, N * 0.3, x + R() * 8 - 4, N * 0.7, x, N); g.stroke(); } } }
  else { gr(g, 215); g.fillRect(0, 0, N, N); gr(q, 128); q.fillRect(0, 0, N, N); }
  // weathering: stains, chips, grain (all wrap round the edges)
  for (let i = 0; i < (kind === 'plain' ? 0 : 240); i++) { const x = R() * N, y = R() * N, r = 6 + R() * (kind === 'rock' ? 60 : 34), d = R() < 0.5; for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { if (x + ox < -r || x + ox > N + r || y + oy < -r || y + oy > N + r) continue; for (const [ctx, k] of [[g, 0.09], [q, kind === 'rock' ? 0.2 : 0.05]]) { const l = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); l.addColorStop(0, d ? `rgba(30,26,20,${k})` : `rgba(255,252,240,${k})`); l.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = l; ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }
  for (let i = 0; i < 5200; i++) { const x = R() * N, y = R() * N, v = R() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},0.07)`; g.fillRect(x, y, 1 + R() * 2, 1 + R() * 2); q.fillStyle = `rgba(${v},${v},${v},0.09)`; q.fillRect(x, y, 1 + R() * 2, 1 + R() * 2); }
  const H = q.getImageData(0, 0, N, N).data, o = document.createElement('canvas'); o.width = o.height = N; const w = o.getContext('2d'), I = w.createImageData(N, N), at = (x, y) => H[(((y + N) % N) * N + (x + N) % N) * 4] / 255, K = kind === 'plank' ? 1.2 : 2.4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * K, dy = (at(x, y + 1) - at(x, y - 1)) * K, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4; I.data[i] = (dx / l * 0.5 + 0.5) * 255; I.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; I.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; I.data[i + 3] = 255; } w.putImageData(I, 0, 0);
  const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; return [T(c, true), T(o, false)];
}
const SURF = { stone: ['wall', 4], dark: ['wall', 3], col: ['plain', 3], white: ['plain', 4], rock: ['rock', 13], pave: ['flag', 5], roof: ['slate', 3.2], wood: ['plank', 1.6] };

export class Fortress {
  constructor(app) { this.app = app; this.g = new THREE.Group(); this.g.name = 'fortress'; this.g.visible = false; app.gfx.scene.add(this.g); this.model = new FortLook(app); this.solid = []; this.mats = null; this.tier = 0; this.look = 'hero'; this.at = null; this.top = 0; this.stations = []; this.posts = []; this.suits = []; }
  _mats() {
    if (this.mats) return; this.mats = {}; this.tint = {}; const night = this.app.env.nightU, maps = {};
    for (const k in LOOK.hero) { if (k === 'warm') continue; const m = this.mats[k] = new THREE.MeshStandardNodeMaterial(), metal = k === 'trim' || k === 'metal', c = this.tint[k] = new THREE.Color(LOOK.hero[k]); m.name = 'fort_' + k; m.color = c; m.roughness = metal ? 0.32 : k === 'screen' ? 0.22 : k === 'lam' ? 0.35 : k === 'glass' ? 0.08 : k === 'roof' ? 0.6 : 0.86; m.metalness = metal ? 0.92 : 0;
      if (k === 'glow' || k === 'fire') { m.color.setHex(0x0c0c0c); m.emissive = new THREE.Color(LOOK.hero[k]); m.emissiveIntensity = k === 'fire' ? 3.4 : 1.5; continue; }
      const S = SURF[k]; let alb = vec3(1, 1, 1); if (S) { const t = maps[S[0]] || (maps[S[0]] = surface(S[0])); m.map = t[0]; m.normalMap = t[1]; m.normalScale.set(0.9, 0.9); alb = texture(t[0], uv()).rgb; }
      const L = attribute('lamp', 'vec3'); m.aoNode = L.z; m.receivedShadowNode = Fn(([s]) => s.mul(step(0.45, L.z)));          /* no sun through the walls of a room */ m.emissiveNode = alb.mul(this._u(k)).mul(this._w()).mul(L.x.add(L.y.mul(night.mul(1.7).add(0.05)))); if (k === 'glass') { m.transparent = true; m.opacity = 0.17; m.depthWrite = false; } }
  }
  _u(k) { const u = (this.us || (this.us = {}))[k] || (this.us[k] = uniform(new THREE.Color(LOOK.hero[k]))); return u; }
  _w() { return this.wu || (this.wu = uniform(new THREE.Color(LOOK.hero.warm))); }
  // hero or tyrant: only the colours change
  paint(look) { if (look === this.look || !this.mats) return; this.look = look; this.model.paint(look); if (this.beam) this.beamU.value.setHex(look === 'tyrant' ? 0xff3a20 : 0xbfe0ff); const L = LOOK[look]; for (const k in L) { if (k === 'warm') this._w().value.setHex(L.warm).multiplyScalar(look === 'tyrant' ? 5 : 1); else if (k === 'glow' || k === 'fire') this.mats[k].emissive.setHex(L[k]); else { this.mats[k].color.setHex(L[k]); this._u(k).value.setHex(L[k]); } } for (const m of this.g.children) if (m.name === 'fort_flag') m.material = this._flag(); }
  has(x, y, z) { const a = this.at; return !!a && this.tier > 0 && Math.abs(x - a.x) < HALF + 3 && Math.abs(z - a.z) < HALF + 3 && y > a.y - 1.5 && y < a.y + this.top + 12; }
  clear() { this.run = (this.run || 0) + 1; this.model.clear(); this.table = null; this.banners = []; this.glow = null; if (this.beam) this.beam.visible = false; if (this.mist) this.mist.visible = false; for (const b of this.solid) b.off = true; this.app.physics?.put?.(this.solid); this.solid = []; for (const m of [...this.g.children]) { this.g.remove(m); m.geometry.dispose(); } this.g.visible = false; this.tier = 0; this.stations = []; this.posts = []; this.suits = []; }

  // the clouds under the rock that hangs in the sky: three thin sheets, thick in the middle, gone at the rim
  sea(on, at) {
    if (!on || this.app.gfx.clouds?.on) { if (this.mist) this.mist.visible = false; return; }
    if (!this.mist) {
      const n = (p, o) => mx_noise_float(vec3(p.x, p.y, o)), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), p = positionWorld.xz, h = attribute('tier', 'float'), q = p.mul(0.0021).add(h.mul(3.7)).add(time.mul(0.0016)), v = n(q, h).add(n(q.mul(2.7), h.add(4)).mul(0.5)).add(n(q.mul(7.3), h.add(9)).mul(0.22)), d = uv().sub(0.5).length().mul(2);
      m.colorNode = mix(vec3(0.95, 1.05, 1.25), vec3(2.5, 2.45, 2.35), smoothstep(-0.25, 0.65, v)).mul(this.app.env.nightU.oneMinus().mul(0.94).add(0.05)); m.opacityNode = smoothstep(-0.3, 0.12, v).mul(smoothstep(1, 0.55, d)).mul(0.93);
      const L = [0, 1, 2].map(i => { const g = new THREE.CircleGeometry(2600 - i * 500, 48).rotateX(-Math.PI / 2).translate(0, i * 26, 0); g.setAttribute('tier', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1)); return g; }); this.mist = new THREE.Mesh(mergeGeometries(L), m); this.mist.name = 'fort_mist'; this.mist.renderOrder = 2; this.app.gfx.scene.add(this.mist);
    }
    this.mist.position.set(at.x, at.y - 190, at.z); this.mist.visible = true;
  }
  // the beacon of the High Tower: a glow that is seen from both cities, and two slow beams
  _beacon(x, y, z) {
    if (!this.beam) {
      const night = this.app.env.nightU, col = this.beamU = uniform(new THREE.Color(0xbfe0ff)), g = new THREE.CylinderGeometry(15, 1, 300, 28, 12, true).translate(0, 150, 0).rotateZ(-Math.PI / 2 + 0.05), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), face = normalView.dot(positionViewDirection).abs(), t = uv().y; m.colorNode = col.mul(night).mul(0.34); m.opacityNode = face.pow(2.4).mul(t.oneMinus().pow(2.2)).mul(smoothstep(0, 0.02, t));
      const s = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), d = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1); s.colorNode = col.mul(night.mul(1.5).add(0.12)); s.opacityNode = d.pow(3).mul(0.55).add(d.pow(14).mul(3)); this.beam = new THREE.Group(); this.beam.name = 'fort_beacon'; for (const q of [0, Math.PI]) { const o = new THREE.Mesh(g, m); o.rotation.y = q; o.renderOrder = 4; this.beam.add(o); } const o = new THREE.Sprite(s); o.scale.setScalar(34); o.renderOrder = 5; this.beam.add(o); this.app.gfx.scene.add(this.beam);
    }
    this.beam.position.set(x, y, z); this.beam.visible = true; this.beamU.value.setHex(this.look === 'tyrant' ? 0xff3a20 : 0xbfe0ff);
  }
  // Put tier `tier` at `at` = { x, y, z } (y is the courtyard floor); base: 'rock' stands on the ground or sea, 'float' hangs in the air.
  build(tier, at, base = 'rock') {
    this.clear(); if (!(tier > 0)) return; this._mats(); this.tier = tier; this.at = at; const T = TIERS[tier], by = {}, S = this.app.solids, H = HALF, PI = Math.PI, GW = 3.6, rooms = [], lamps = [];
    const geo = (mat, g) => { (by[mat] || (by[mat] = [])).push(g.index ? g.toNonIndexed() : g); return g; };
    const hit = (x0, y0, z0, x1, y1, z1) => this.solid.push(S.add(at.x + x0, at.y + y0, at.z + z0, at.x + x1, at.y + y1, at.z + z1, { type: 'fortress' }));
    const seg = l => Math.max(1, Math.min(40, Math.round(l / 1.8)));
    // a box by its corners, cut small enough for the lamp light to fall across it; solid unless told otherwise
    const box = (mat, x0, y0, z0, x1, y1, z1, solid = true) => { if (x1 < x0) [x0, x1] = [x1, x0]; if (z1 < z0) [z0, z1] = [z1, z0]; const w = x1 - x0, h = y1 - y0, d = z1 - z0; geo(mat, new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); if (solid) hit(x0, y0, z0, x1, y1, z1); };
    const cyl = (mat, x, y, z, rt, rb, h, n = 24, solid = 0) => { geo(mat, new THREE.CylinderGeometry(rt, rb, h, n, seg(h)).translate(x, y + h / 2, z)); if (solid) hit(x - solid, y, z - solid, x + solid, y + h, z + solid); };
    const ball = (mat, x, y, z, r, n = 14) => geo(mat, new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).translate(x, y, z)), cone = (mat, x, y, z, r, h, n = 24, turn = 0) => geo(mat, new THREE.ConeGeometry(r, h, n, seg(h)).rotateY(turn).translate(x, y + h / 2, z));
    const lathe = (mat, x, y, z, prof, n = 28) => geo(mat, new THREE.LatheGeometry(prof.map(([r, v]) => new THREE.Vector2(r, v)), n).translate(x, y, z)), lamp = (x, y, z, k = 1, r = 9) => lamps.push([x, y, z, k, r]);
    // a wall along x or z with arched ways through it: arches = [[middle, width, height]]
    const wall = (mat, ax, c, a0, a1, y0, y1, th, arches = [], trim = true) => {
      if (!arches.length) { if (ax === 'x') box(mat, a0, y0, c - th / 2, a1, y1, c + th / 2); else box(mat, c - th / 2, y0, a0, c + th / 2, y1, a1); return; }
      const put = g => { if (ax === 'x') g.translate(0, 0, c - th / 2); else g.rotateY(-PI / 2).translate(c + th / 2, 0, 0); return g; }, sorted = arches.slice().sort((p, q) => p[0] - q[0]); let a = a0;
      const hb = (p, q, ya, yb) => { if (q - p < 0.02) return; if (ax === 'x') hit(p, ya, c - th / 2, q, yb, c + th / 2); else hit(c - th / 2, ya, p, c + th / 2, yb, q); };
      for (const [m, w, h] of sorted) { const p = m - w / 2, q = m + w / 2; if (p > a) { if (ax === 'x') box(mat, a, y0, c - th / 2, p, y1, c + th / 2, false); else box(mat, c - th / 2, y0, a, c + th / 2, y1, p, false); hb(a, p, y0, y1); }
        const s = new THREE.Shape(), r = w / 2, sp = h - r; s.moveTo(p, y0 + sp); s.absarc(m, y0 + sp, r, PI, 0, true); s.lineTo(q, y1); s.lineTo(p, y1); s.closePath(); geo(mat, put(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 14 }))); hb(p, q, y0 + h - r * 0.28, y1);
        if (trim) { const t = new THREE.Shape(), R = r + 0.34, i = r - 0.04; t.moveTo(m - R, y0); t.lineTo(m - R, y0 + sp); t.absarc(m, y0 + sp, R, PI, 0, true); t.lineTo(m + R, y0); t.lineTo(m + i, y0); t.lineTo(m + i, y0 + sp); t.absarc(m, y0 + sp, i, 0, PI, false); t.lineTo(m - i, y0); t.closePath(); geo('dark', put(new THREE.ExtrudeGeometry(t, { depth: th + 0.36, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.18))); } a = q; }
      if (a1 > a) { if (ax === 'x') box(mat, a, y0, c - th / 2, a1, y1, c + th / 2, false); else box(mat, c - th / 2, y0, a, c + th / 2, y1, a1, false); hb(a, a1, y0, y1); }
    };
    // an arched window of light in a wall, seen from both sides. n: which way the wall faces
    const lancet = (ax, c, m, y, w, h, th, mat = 'glow', one = false) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(m - r, y); s.lineTo(m + r, y); s.lineTo(m + r, y + h - r); s.absarc(m, y + h - r, r, 0, PI, false); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: th + 0.06, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -(th + 0.06) / 2); geo(mat, ax === 'x' ? g.translate(0, 0, c) : g.rotateY(-PI / 2).translate(c, 0, 0));
      const f = (d, e) => { if (ax === 'x') box('dark', m - r - 0.16, y - 0.16, c + d, m + r + 0.16, y, c + e, false); else box('dark', c + d, y - 0.16, m - r - 0.16, c + e, y, m + r + 0.16, false); }; f(th / 2, th / 2 + 0.16); if (!one) f(-th / 2 - 0.16, -th / 2); const bar = 0.05; if (ax === 'x') box('dark', m - bar, y, c - th / 2 - 0.05, m + bar, y + h, c + th / 2 + 0.05, false); else box('dark', c - th / 2 - 0.05, y, m - bar, c + th / 2 + 0.05, y + h, m + bar, false); };
    const merlons = (ax, c, a0, a1, y, th) => { const n = Math.max(2, Math.round((a1 - a0) / 3)), st = (a1 - a0) / n; for (let i = 0; i < n; i++) { const a = a0 + (i + 0.5) * st - 0.75; if (ax === 'x') { box('stone', a, y, c - th / 2, a + 1.5, y + 1.1, c + th / 2, false); box('dark', a - 0.08, y + 1.1, c - th / 2 - 0.08, a + 1.58, y + 1.24, c + th / 2 + 0.08, false); } else { box('stone', c - th / 2, y, a, c + th / 2, y + 1.1, a + 1.5, false); box('dark', c - th / 2 - 0.08, y + 1.1, a - 0.08, c + th / 2 + 0.08, y + 1.24, a + 1.58, false); } } };
    const banner = (x, y, z, w, h, yaw) => { const g = new THREE.PlaneGeometry(w, h, 6, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin((P.getX(i) / w) * 7) * 0.05 * (1 - P.getY(i) / h)); g.computeVertexNormals(); g.rotateY(yaw).translate(x, y - h / 2, z); const F = by.flag || (by.flag = []), a = F.reduce((n, q) => n + q.attributes.position.count, 0), t = g.toNonIndexed(); F.push(t); this.banners.push({ x, y, z, w, h, yaw, a, b: a + t.attributes.position.count }); geo('trim', new THREE.CylinderGeometry(0.05, 0.05, w + 0.3, 8).rotateZ(PI / 2).rotateY(yaw).translate(x, y + 0.03, z)); };
    const brazier = (x, z, y = 0.06) => { lathe('metal', x, y, z, [[0.34, 0], [0.1, 0.12], [0.07, 0.7], [0.12, 0.95], [0.42, 1.12], [0.46, 1.25], [0.38, 1.24]], 14); for (const [a, b, c, q, h] of [[0, 0, 0, 0.3, 1.1], [0.16, 0, 0.1, 0.18, 0.7], [-0.15, 0, 0.08, 0.17, 0.62], [0.02, 0, -0.17, 0.18, 0.75]]) lathe('fire', x + a, y + 1.12 + b, z + c, [[q * 0.6, 0], [q, h * 0.22], [q * 0.7, h * 0.5], [q * 0.25, h * 0.8], [0, h]], 10); lamp(x, y + 1.9, z, 1.9, 10); hit(x - 0.35, y, z - 0.35, x + 0.35, y + 1.2, z + 0.35); };
    const chandelier = (x, y, z, r) => { geo('trim', new THREE.TorusGeometry(r, 0.07, 8, 36).rotateX(PI / 2).translate(x, y, z)); cyl('metal', x, y, z, 0.03, 0.03, 3.2, 6); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; cyl('stone', x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.05, 0.05, 0.26, 6); geo('fire', new THREE.SphereGeometry(0.06, 6, 6).scale(1, 2.2, 1).translate(x + Math.cos(a) * r, y + 0.38, z + Math.sin(a) * r)); } lamp(x, y - 0.4, z, 2.8, 17); };
    const column = (x, z, y0, y1, r = 0.55) => { const h = y1 - y0; lathe('col', x, y0, z, [[r * 1.7, 0], [r * 1.7, 0.3], [r * 1.35, 0.42], [r * 1.42, 0.55], [r * 1.1, 0.7], [r, 0.9], [r * 0.88, h - 1.1], [r * 1.05, h - 1.0], [r * 0.95, h - 0.9], [r * 1.5, h - 0.35], [r * 1.75, h - 0.3], [r * 1.75, h]], 18); hit(x - r, y0, z - r, x + r, y1, z + r); };
    const room = (x0, x1, y0, y1, z0, z1, floor = 'wood') => { rooms.push([x0, x1, y0, y1, z0, z1]); box(floor, x0, 0.05, z0, x1, 0.11, z1, false); hit(x0, 0, z0, x1, 0.11, z1); };
    const station = (id, x, z, r = 2.2, y = 0.1) => this.stations.push({ id, x: at.x + x, y: at.y + y, z: at.z + z, r }), post = (who, x, z, yaw, act = 'idle_a', o = {}) => this.posts.push({ who, x: at.x + x, y: at.y + 0.062, z: at.z + z, yaw, act, ...o });

    // ---- the ground at once, so nobody falls while the models load; every other wall comes with their list
    const TH = T.tower, TZ = -41.6, PY = TH + 0.6;
    { hit(-H - 5, base === 'float' ? -16 : -60, -H - 5, H + 5, 0.05, H + 5); this.sea(base === 'float', at); if (base === 'float') hit(-34, -40, -34, 34, -16, 34); }
    this.fountain = { x: at.x, y: at.y + 3.7, z: at.z + 17 }; post('guard', -GW - 0.35, H - 7.4, 0); post('guard', GW + 0.35, H - 7.4, 0);          /* on the pavement, not in the hedge */ station('record', 8.0, -25.5, 1.6);
    if (tier >= 5) station('throne', 0, -28.6, 2.8);
    /* the great tower: its lift stops at three floors and on the platform */ { const W = (tier > 4 ? 4.8 : tier > 2 ? 5.4 : 6) + 1.5; this.lift = [[-4.75, 0.12, -36.88, 'The hall of the tower'], [-4.75, 6.72, -36.88, 'The council room'], [-4.75, 13.32, -36.88, 'The observatory'], [1.95 - W, PY + 0.09, TZ + W - 1.95, 'The balcony at the top']]; for (const [i, q] of this.lift.entries()) station('lift' + i, q[0], q[2], 1.7, q[1]); post('guard', 5.4, -44.6, -PI / 2); }
    this.deck = { x: at.x, y: at.y + PY + 0.05, z: at.z + TZ + 3 }; if (tier >= 6) { this.top = PY + 45; this._beacon(at.x, at.y + PY + 27, at.z + TZ); } else this.top = PY + 14;
    const run = this.run = (this.run || 0) + 1; this.model.paint(this.look); this.model.list().then(I => { if (run !== this.run) return; const from = this.solid.length; for (const n of this.model.wants(tier, base)) for (const [x, z] of I.chunks[n].at || [[0, 0]]) { const q = I.chunks[n].solids; for (let i = 0; i < q.length; i += 6) hit(q[i] + x, q[i + 1], q[i + 2] + z, q[i + 3] + x, q[i + 4], q[i + 5] + z); } this.app.physics?.put?.(this.solid.slice(from)); return this.model.show(tier, at, base); }).catch(e => console.warn('fortress models', e));

    // ---- the rooms in the wings: what happens where, and who stands there; the rooms themselves are models
    // ---- tier 2: the armory (west) and the arena in the yard
    if (tier >= 2) {
      for (let i = 0; i < 5; i++) this.suits.push([-33.5 + i * 4.2, 0.31, -32]); station('armory', -25, -28.6, 3.4); station('armory', -25, -20.8, 3.2); post('armorer', -24.5, -26.3, 0, 'idle_look');
      const ax = -25, az = 13; station('arena', ax + 4, az, 3.6); post('trainer', ax + 1, az - 4.5, PI / 2, 'idle_a');
    }
    // ---- tier 3: the crime map room and the laboratory (east)
    if (tier >= 3) {
      const mx = 19.6, mz = -24.4; station('map', mx, mz, 4.8); this.table = { x: at.x + mx, y: at.y + 1.13, z: at.z + mz }; post('analyst', mx + 3.3, mz - 1.8, -PI / 2, 'idle_look_b'); station('lab', 28.6, -19.2, 2.4); post('scientist', 29.6, -29.4, PI, 'idle_look'); post('scientist', 34.2, -24.6, -PI / 2, 'idle_a');
    }
    // ---- tier 4: the prison along the west wall, the medical bay along the east wall
    if (tier >= 4) {
      const c0 = -44.6; for (let i = 0; i < 4; i++) post('prisoner', c0 + 2.4, -2.5 + i * 6.6 + 3.8, PI / 2, ['idle_a', 'idle_nervous', 'idle_look', 'idle_a'][i], { cell: i }); station('prison', -39.5, 0.6, 2.6); post('guard', -39.2, -7.2, -PI / 2); post('guard', -39.0, 21, PI);
      for (let i = 0; i < 3; i++) post('patient', 42.2, -2 + i * 4.6, -PI / 2, 'lie', { up: 0.64 }); station('medbay', 40.2, 1, 2.6); post('medic', 41, 3.6, PI, 'idle_look');
    }
    // ---- tier 5: the hangar in the south-west, with a jet of his own
    if (tier >= 5) {
      station('hangar', -19.6, 39.6, 2.8); post('pilot', -21.0, 40.6, PI / 2, 'idle_a');
    }
    station('gate', 0, H - 6, 2);
    // ---- behind the hall: the library, his bedroom over it, the trophy hall
    station('library', -27.2, -41.5, 3.4); station('stairup', -33.2, -39.0, 1.6); station('stairdown', -34.2, -36.8, 1.2, 4.3); station('bed', -27.2, -37.4, 2.9, 9.06); if (tier >= 3) station('trophies', 24, -40, 3.2);

    // ---- one mesh per material; the light of its lamps and the shade of its corners worked out for every corner of every stone
    const V = new THREE.Vector3(), inRoom = (x, y, z) => { for (let i = 0; i < rooms.length; i++) { const r = rooms[i]; if (x > r[0] - 0.03 && x < r[1] + 0.03 && y > r[2] - 0.1 && y < r[3] + 0.05 && z > r[4] - 0.6 && z < r[5] + 0.6 && (z > r[4] - 0.03 && z < r[5] + 0.03 || (x > r[0] + 0.2 && x < r[1] - 0.2 && false))) return i; } return -1; }; const L = lamps.map(l => [...l, inRoom(l[0], l[1], l[2])]), LG = L.map(l => ({ l, r2: l[4] * l[4] }));
    for (const k in by) {
      const G = mergeGeometries(by[k].map(g => { for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && !(k === 'flag' && a === 'uv')) g.deleteAttribute(a); return g; }), false); for (const g of by[k]) g.dispose(); const P = G.attributes.position, N = G.attributes.normal, n = P.count;
      if (k !== 'flag' && k !== 'glow' && k !== 'fire') {
        const m = SURF[k]?.[1] || 4, U = new Float32Array(n * 2), A = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), t = i - i % 3; V.set(0, 0, 0); for (let q = 0; q < 3; q++) { V.x += Math.abs(N.getX(t + q)); V.y += Math.abs(N.getY(t + q)); V.z += Math.abs(N.getZ(t + q)); }          /* one plane for the whole triangle */
          if (V.y > V.x * 1.15 && V.y > V.z * 1.15) { U[i * 2] = x / m; U[i * 2 + 1] = z / m; } else if (V.x > V.z) { U[i * 2] = z / m; U[i * 2 + 1] = y / m; } else { U[i * 2] = x / m; U[i * 2 + 1] = y / m; }
          const rm = k === 'rock' || k === 'grass' || k === 'roof' ? -1 : inRoom(x + nx * 0.08, y + ny * 0.08, z + nz * 0.08); let e = 0; if (y > -4 || base === 'hill') for (const { l, r2 } of LG) { if (l[5] !== rm) continue; const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r2) continue; const d = Math.sqrt(d2) + 1e-4, f = 1 - d2 / r2, c = Math.max(0, (dx * nx + dy * ny + dz * nz) / d * 0.8 + 0.2); e += l[3] * c * f * f / (1 + d2 * 0.07); }
          let ao = 1; if (rm >= 0) { const r = rooms[rm], a = Math.min(x - r[0], r[1] - x), b = Math.min(z - r[4], r[5] - z), c = Math.min(y - r[2], r[3] - y), v = [a, b, c].sort((p, q) => p - q)[1]; ao = 0.2 + 0.16 * Math.min(1, Math.max(0, v) / 2.2); } else if (y > -0.5 && Math.abs(ny) < 0.6) ao = 0.62 + 0.38 * Math.min(1, y / 2.6); else if (k === 'rock' && y < -1) ao = 0.6 + 0.4 * Math.min(1, Math.max(0, ny + 0.6));
          A[i * 3] = rm >= 0 ? Math.min(1.5, e) : 0; A[i * 3 + 1] = rm >= 0 ? 0 : Math.min(1.5, e); A[i * 3 + 2] = ao;
        }
        G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.setAttribute('lamp', new THREE.BufferAttribute(A, 3));
      }
      const m = new THREE.Mesh(G, k === 'flag' ? this._flag() : this.mats[k]); m.name = 'fort_' + k; if (k === 'flag') for (const b of this.banners) b.mesh = m; m.castShadow = k !== 'glow' && k !== 'fire' && k !== 'glass'; m.receiveShadow = k !== 'glow' && k !== 'fire'; m.frustumCulled = true; if (k === 'glass') m.renderOrder = 3; this.g.add(m);
    }
    this.app.physics?.put?.(this.solid); this.g.position.set(at.x, at.y, at.z); this.g.visible = true; this.spawn = { x: at.x, y: at.y + 0.2, z: at.z + H - 12, yaw: 0 };
  }
  // his colours on cloth: a field, a border, the ring and the blade
  _flag() {
    const evil = this.look === 'tyrant', K = evil ? 'flagT' : 'flag'; if (this[K]) return this[K]; const [C0, C1, C2] = evil ? ['#8c1418', '#4a090c', '#17171a'] : ['#1d4d90', '#122f5e', '#e0ad45'], c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 512); l.addColorStop(0, C0); l.addColorStop(1, C1); g.fillStyle = l; g.fillRect(0, 0, 256, 512); g.strokeStyle = C2; g.lineWidth = 9; g.strokeRect(12, 12, 232, 488); g.lineWidth = 13; g.beginPath(); g.arc(128, 210, 70, 0, 7); g.stroke(); g.fillStyle = C2; g.beginPath(); g.moveTo(84, 168); g.lineTo(172, 168); g.lineTo(128, 300); g.closePath(); g.fill(); g.fillStyle = C0; g.beginPath(); g.moveTo(108, 180); g.lineTo(148, 180); g.lineTo(128, 246); g.closePath(); g.fill(); for (let y = 0; y < 512; y += 3) { g.fillStyle = `rgba(0,0,0,${0.03 + (y % 6 ? 0.03 : 0)})`; g.fillRect(0, y, 256, 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = this[K] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }); m.emissiveMap = t; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 0.16; return m;
  }
}
