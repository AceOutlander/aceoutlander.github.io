// The set for a public appearance: a stage with a printed wall, a lectern full of microphones, flags, lamps, television
// cameras and a barrier. Built once, merged into two meshes, and moved to wherever it is needed. Local frame: +z looks at
// the audience, the front edge of the stage is z = 0, the floor is y = 0.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec3, float, mix, positionWorld, positionLocal, normalLocal, smoothstep, normalWorld } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const STAGE = { w: 7.4, d: 4.4, h: 0.55, mic: [0, -2.05], rail: 1.7 };
const F = '"Helvetica Neue", Arial, sans-serif';
// the print sheet: wall for the press, wall for the fans, lectern shield, outlet cubes, the city flag
function sheet() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 2048, 2048);
  const mark = (x, y, s, col) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = col; g.lineWidth = 0.12; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-0.62, -0.36); g.lineTo(0, 0.5); g.lineTo(0.62, -0.36); g.stroke(); g.beginPath(); g.moveTo(-0.3, -0.42); g.lineTo(0, 0.02); g.lineTo(0.3, -0.42); g.stroke(); g.restore(); };
  const wall = (y, a, b, big, small, ink) => {
    const l = g.createLinearGradient(0, y, 0, y + 860); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, y, 2048, 860); g.save(); g.beginPath(); g.rect(0, y, 2048, 860); g.clip(); g.globalAlpha = 0.13;
    for (let r = 0; r < 7; r++) for (let k = 0; k < 10; k++) { const x = 60 + k * 220 + (r % 2) * 110, Y = y + 70 + r * 130; if (k % 2) mark(x, Y, 46, ink); else { g.font = `800 25px ${F}`; g.textAlign = 'center'; g.fillStyle = ink; g.fillText(small, x, Y + 8); } } g.globalAlpha = 1; mark(1024, y + 250, 250, ink); g.textAlign = 'center'; g.fillStyle = ink; let s = 170; do { g.font = `800 ${s}px ${F}`; s -= 4; } while (g.measureText(big).width > 1500); g.fillText(big, 1024, y + 610); g.fillStyle = ink; g.globalAlpha = 0.8; g.font = `500 52px ${F}`; g.fillText(small, 1024, y + 700); g.restore();
  };
  wall(0, '#1c3f6e', '#0f2340', 'CITY OF HARROW BAY', 'OFFICE OF PUBLIC SAFETY', '#eef3fa'); wall(860, '#f3f1ec', '#d8d4cb', 'MEET VANGUARD', 'HARROW BAY LOVES YOU', '#20242c');
  g.fillStyle = '#12233d'; g.fillRect(0, 1720, 328, 328); g.strokeStyle = '#d9b566'; g.lineWidth = 9; g.beginPath(); g.arc(164, 1884, 138, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(164, 1884, 104, 0, 7); g.stroke(); mark(164, 1880, 118, '#d9b566'); g.fillStyle = '#d9b566'; g.font = `700 21px ${F}`; g.textAlign = 'center'; const T = 'HARROW BAY · CITY SEAL · '; for (let i = 0; i < T.length; i++) { const a = i / T.length * 6.283; g.save(); g.translate(164 + Math.sin(a) * 121, 1884 - Math.cos(a) * 121); g.rotate(a); g.fillText(T[i], 0, 7); g.restore(); }
  [['7', '#0d2a52', '#f0b429'], ['HL', '#f2efe6', '#b23a2e'], ['WIRE', '#123c39', '#37c8a8'], ['98.2', '#3a1c4a', '#ff8a5c'], ['HBN', '#a61e22', '#fff']].forEach(([t, bg, fg], i) => { g.fillStyle = bg; g.fillRect(340 + i * 130, 1720, 126, 126); g.fillStyle = fg; g.font = `900 ${t.length > 3 ? 44 : t.length > 1 ? 58 : 92}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 403 + i * 130, 1786); g.textBaseline = 'alphabetic'; });
  g.fillStyle = '#14406f'; g.fillRect(1024, 1720, 500, 328); g.fillStyle = '#f0ede4'; g.fillRect(1024, 1720, 500, 78); g.fillRect(1024, 1970, 500, 78); mark(1274, 1884, 100, '#f0b429');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t;
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
function kit() {
  const out = [], add = (g, col, rough = 0.6, metal = 0, print = null, glow = 0) => {
    g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, C = new Float32Array(n * 3), K = new Float32Array(n * 4), c = lin(col); for (let i = 0; i < n; i++) { C.set(c, i * 3); K.set([rough, metal, print ? 1 : 0, glow], i * 4); }
    if (print) { const u = g.attributes.uv; for (let i = 0; i < n; i++) u.setXY(i, (print[0] + u.getX(i) * print[2]) / 2048, (print[1] + (1 - u.getY(i)) * print[3]) / 2048); } g.setAttribute('col', new THREE.BufferAttribute(C, 3)); g.setAttribute('knd', new THREE.BufferAttribute(K, 4)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'col', 'knd'].includes(k)) g.deleteAttribute(k); out.push(g); return g;
  };
  const box = (x, y, z, w, h, d, col, r, m, b = 0) => { const g = b ? bevel(w, h, d, b) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return add(g, col, r, m); };
  const rod = (a, b, r, col, ro = 0.35, m = 0.9, seg = 10, r2 = r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r2, r, L, seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return add(g, col, ro, m); };
  return { out, add, box, rod };
}
function bevel(w, h, d, b) { const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y - b); s.lineTo(x, -y - b); s.quadraticCurveTo(x + b, -y - b, x + b, -y); s.lineTo(x + b, y); s.quadraticCurveTo(x + b, y + b, x, y + b); s.lineTo(-x, y + b); s.quadraticCurveTo(-x - b, y + b, -x - b, y); s.lineTo(-x - b, -y); s.quadraticCurveTo(-x - b, -y - b, -x, -y - b); const g = new THREE.ExtrudeGeometry(s, { depth: d - b * 1.2, bevelEnabled: true, bevelSize: b * 0.35, bevelThickness: b * 0.6, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(d - b * 1.2) / 2); return g; }
function cloth(w, h, nx, ny, f) { const g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i)); p.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; }

export class StageSet {
  constructor(app) {
    this.app = app; const tex = this.tex = sheet(), noise = app.env.tex.noise, mat = new THREE.MeshStandardNodeMaterial(), col = attribute('col', 'vec3'), k = attribute('knd', 'vec4'), wp = positionWorld, grime = texture(noise, wp.xz.add(wp.yy.mul(0.7)).mul(0.43)).g, print = texture(tex, uv()).rgb;
    mat.colorNode = mix(col, print, k.z).mul(mix(0.82, 1.06, grime)); mat.roughnessNode = k.x.mul(mix(0.85, 1.1, grime)).clamp(0.06, 1); mat.metalnessNode = k.y; mat.emissiveNode = vec3(1, 0.93, 0.8).mul(k.w).mul(22); mat.side = THREE.DoubleSide; void float; void positionLocal; void smoothstep; void normalWorld;
    this.group = new THREE.Group(); this.group.name = 'stage'; this.group.visible = false; const M = (name, parts) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.name = name; m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    this.base = M('stage', this._base()); this.press = M('press set', this._press()); this.fans = M('fan set', this._fans()); app.gfx.scene.add(this.group); this._signs(mat);
  }
  _base() {
    const K = kit(), { w, d, h } = STAGE, { box, rod } = K; for (let i = 0; i < 4; i++) box(-w / 2 + w / 8 + i * w / 4, h - 0.03, -d / 2, w / 4 - 0.008, 0.06, d, '#23252a', 0.86, 0);
    for (const [x, z, a, b] of [[0, 0.012, w + 0.05, 0.05], [0, -d - 0.012, w + 0.05, 0.05], [-w / 2 - 0.012, -d / 2, 0.05, d + 0.05], [w / 2 + 0.012, -d / 2, 0.05, d + 0.05]]) box(x, h - 0.035, z, a, 0.085, b, '#b9bec4', 0.34, 0.95);
    // the skirt: pleated cloth
    const pleat = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; K.add(cloth(L, h - 0.08, Math.round(L * 22), 2, (x, y) => { const o = Math.sin(x * 26) * 0.022 + Math.sin(x * 11 + 1) * 0.01 + (0.25 - y) * 0.03, m = x + L / 2; return [x0 + ux * m - uz * -o, y + (h - 0.08) / 2, z0 + uz * m - ux * o * -1]; }), '#15233b', 0.92, 0); };
    pleat(-w / 2, 0.02, w / 2, 0.02); pleat(w / 2 + 0.02, 0, w / 2 + 0.02, -d); pleat(-w / 2 - 0.02, -d, -w / 2 - 0.02, 0);
    for (let i = 0; i < 2; i++) { box(-w / 2 - 0.22 - i * 0.32, (h - 0.18 * (i + 1)) / 2 + 0.0, -2.2, 0.32, h - 0.18 * (i + 1), 1.5, '#2b2d33', 0.8, 0.1); box(-w / 2 - 0.36 - i * 0.32, h - 0.18 * (i + 1) - 0.012, -2.2, 0.035, 0.03, 1.5, '#e0b43a', 0.6, 0); }
    for (const z of [-1.5, -2.9]) { rod([-w / 2 + 0.05, h, z], [-w / 2 + 0.05, h + 0.95, z], 0.021, '#b9bec4'); rod([-w / 2 - 0.62, 0.02, z], [-w / 2 - 0.62, 0.98, z], 0.021, '#b9bec4'); rod([-w / 2 + 0.05, h + 0.95, z], [-w / 2 - 0.62, 0.98, z], 0.021, '#b9bec4'); }
    // the frame that carries the printed wall
    for (const x of [-3.3, 3.3]) { rod([x, h, -4.18], [x, h + 3.05, -4.18], 0.045, '#33363c', 0.5, 0.7); rod([x, h + 1.6, -4.18], [x, 0, -5.3], 0.03, '#33363c', 0.5, 0.7); box(x, 0.06, -5.35, 0.5, 0.12, 0.35, '#c9a21e', 0.7, 0); } rod([-3.3, h + 3.05, -4.18], [3.3, h + 3.05, -4.18], 0.045, '#33363c', 0.5, 0.7);
    // two lamps on stands
    for (const s of [-1, 1]) { const x = s * 4.7, z = 1.1, t = new THREE.Vector3(0, 1.9, -2).sub(new THREE.Vector3(x, 3.05, z)).normalize(); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; rod([x, 0.75, z], [x + Math.sin(a) * 0.55, 0.02, z + Math.cos(a) * 0.55], 0.014, '#1d1e22', 0.5, 0.6, 6); } rod([x, 0.4, z], [x, 2.95, z], 0.02, '#1d1e22', 0.4, 0.7);
      const h1 = bevel(0.62, 0.42, 0.16, 0.03), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), t), face = new THREE.PlaneGeometry(0.55, 0.35); h1.applyQuaternion(q); h1.translate(x, 3.05, z); K.add(h1, '#17181b', 0.55, 0.4); face.translate(0, 0, 0.115); face.applyQuaternion(q); face.translate(x, 3.05, z); K.add(face, '#ffffff', 0.4, 0, null, 1);
      for (const e of [-1, 1]) { const fl = new THREE.PlaneGeometry(0.6, 0.2); fl.rotateX(-e * 1.0); fl.translate(0, e * 0.29, 0.17); fl.applyQuaternion(q); fl.translate(x, 3.05, z); K.add(fl, '#101114', 0.7, 0.3); } }
    // steel crowd barriers in front
    for (let i = -2; i <= 2; i++) { const x = i * 2.06, z = STAGE.rail, m = '#aeb3b9'; for (const e of [-1, 1]) { rod([x + e * 0.98, 0.05, z], [x + e * 0.98, 1.06, z], 0.02, m); rod([x + e * 0.98, 0.03, z - 0.3], [x + e * 0.98, 0.03, z + 0.3], 0.018, m); } rod([x - 0.98, 1.06, z], [x + 0.98, 1.06, z], 0.02, m); rod([x - 0.98, 0.2, z], [x + 0.98, 0.2, z], 0.016, m); for (let k = 1; k < 13; k++) rod([x - 0.98 + k * 0.151, 0.2, z], [x - 0.98 + k * 0.151, 1.06, z], 0.0075, m, 0.35, 0.9, 5); }
    return K.out;
  }
  _wall(K, y) { const h = STAGE.h, g = new THREE.PlaneGeometry(6.55, 2.75); g.translate(0, h + 1.6, -4.12); K.add(g, '#ffffff', 0.72, 0, [0, y, 2048, 860]); K.box(0, h + 1.6, -4.15, 6.6, 2.8, 0.03, '#2a2c31', 0.7, 0); }
  _press() {
    const K = kit(), { box, rod } = K, h = STAGE.h; this._wall(K, 0);
    // the lectern: walnut, a slanted top, the seal on the front
    const z = -1.45; box(0, h + 0.05, z, 0.74, 0.1, 0.56, '#2c1a10', 0.42, 0, 0.02); { const b = new THREE.BoxGeometry(0.6, 1.0, 0.42), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 0.82); p.setZ(i, p.getZ(i) * 0.8); } b.computeVertexNormals(); b.translate(0, h + 0.59, z); K.add(b, '#4a2b19', 0.38, 0); }
    { const t = bevel(0.76, 0.56, 0.05, 0.02); t.rotateX(-Math.PI / 2 - 0.28); t.translate(0, h + 1.13, z); K.add(t, '#3a2114', 0.34, 0); const s = new THREE.CircleGeometry(0.21, 40); s.translate(0, h + 0.68, z + 0.222); K.add(s, '#fff', 0.35, 0.2, [0, 1720, 328, 328]); const r = new THREE.TorusGeometry(0.212, 0.011, 8, 44); r.translate(0, h + 0.68, z + 0.224); K.add(r, '#c9a04a', 0.28, 1); }
    // microphones, each with the cube of its station
    [[-0.27, 0.13, 0], [-0.14, 0.2, 1], [0, 0.17, 4], [0.13, 0.21, 2], [0.27, 0.12, 3]].forEach(([x, t, n], i) => { const y0 = h + 1.2, zf = z + 0.17, tip = [x * 0.62, y0 + t + 0.1, z - 0.06], d = new THREE.Vector3(tip[0] - x, tip[1] - y0, tip[2] - zf).normalize(); rod([x, y0 - 0.08, zf], tip, 0.0075, '#15161a', 0.4, 0.6, 7); const cu = new THREE.BoxGeometry(0.062, 0.062, 0.062); cu.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i - 2) * 0.14)); cu.translate(...tip); K.add(cu, '#fff', 0.5, 0, [340 + n * 130, 1720, 126, 126]); const b = new THREE.SphereGeometry(0.03, 14, 10); b.scale(1, 1.25, 1); b.translate(tip[0] + d.x * 0.06, tip[1] + 0.055, tip[2] + d.z * 0.06); K.add(b, '#1a1b1f', 0.95, 0); });
    // flags on poles: heavy folds hanging from the top
    for (const s of [-1, 1]) { const x = s * 2.85, zf = -3.4; box(x, h + 0.06, zf, 0.3, 0.12, 0.3, '#6b4a1f', 0.35, 0.6, 0.02); rod([x, h, zf], [x, h + 2.5, zf], 0.017, '#a98242', 0.3, 0.9); const b = new THREE.ConeGeometry(0.04, 0.16, 10); b.translate(x, h + 2.58, zf); K.add(b, '#d9b566', 0.25, 1); K.add(cloth(1, 1.5, 34, 16, (px, py) => { const u = px + 0.5, v = 0.5 - py / 1.5, w = 0.42 + v * 0.12, a = Math.sin(u * 21 + v * 1.4) * 0.05 * (0.4 + v); return [x + s * (u * w - 0.02), h + 2.42 - v * 1.5 - u * 0.28 * (1 - v * 0.6), zf + a + Math.cos(u * 9) * 0.02]; }), '#fff', 0.85, 0, [1024, 1720, 500, 328]); }
    // television cameras on tripods, among the audience
    for (const [x, zc] of [[-3.1, 6.6], [3.0, 6.2], [0.2, 7.6]]) { const y = 1.52, yaw = Math.atan2(-x, -2 - zc), g0 = K.out.length; for (let i = 0; i < 3; i++) { const a = i * 2.094; rod([0, 1.35, 0], [Math.sin(a) * 0.52, 0.02, Math.cos(a) * 0.52], 0.018, '#202228', 0.45, 0.6, 7, 0.022); } rod([0, 1.3, 0], [0, 1.44, 0], 0.05, '#17181c', 0.4, 0.6); box(0, y + 0.03, 0, 0.17, 0.24, 0.44, '#1b1c20', 0.5, 0.15, 0.02); box(0.01, y + 0.21, 0.02, 0.05, 0.045, 0.32, '#1b1c20', 0.5, 0.15); rod([0, y + 0.03, 0.2], [0, y + 0.03, 0.42], 0.068, '#121317', 0.3, 0.3, 18, 0.08); { const l = new THREE.CircleGeometry(0.068, 20); l.translate(0, y + 0.03, 0.425); K.add(l, '#0a0d18', 0.05, 0.3); const red = new THREE.SphereGeometry(0.012, 8, 6); red.translate(0.05, y + 0.17, 0.21); K.add(red, '#ff2010', 0.4, 0); } box(-0.13, y + 0.1, -0.05, 0.1, 0.075, 0.12, '#101114', 0.5, 0.1); box(0, y - 0.02, -0.29, 0.15, 0.17, 0.12, '#2a2b30', 0.6, 0.1); const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, zc); for (let i = g0; i < K.out.length; i++) K.out[i].applyMatrix4(m); }
    return K.out;
  }
  _fans() {
    const K = kit(), h = STAGE.h; this._wall(K, 860);
    // two arches of balloons at the sides of the wall
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const cols = ['#e8e4da', '#c8873f', '#1d2430', '#e9b765', '#b8bcc4']; for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const t = i / 45, a = t * 2.9, r = 0.11 + rnd() * 0.08, b = new THREE.SphereGeometry(r, 14, 10); b.scale(1, 1.14, 1); b.translate(s * (3.05 + Math.sin(a) * 0.45 + (rnd() - 0.5) * 0.2), h + 0.2 + t * 3.0 + (rnd() - 0.5) * 0.12, -3.85 + (rnd() - 0.5) * 0.35); K.add(b, cols[Math.floor(rnd() * 5)], 0.22, 0); }
    return K.out;
  }
  // hand-painted signs the fans hold up
  _signs() {
    const T = ['SAVE ME|FIRST', 'MARRY ME|VANGUARD', 'LOOK|UP!', 'WE ♥|VANGUARD', 'MY HERO', 'HUG ME|I AM BRAVE', '8 HOURS|IN LINE', 'FLY ME|HOME'], c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'), bg = ['#f6f2e6', '#fff7a8', '#ffd0dc', '#f4f4f4', '#cfe8ff', '#f6f2e6', '#ffe0b8', '#e6f6d8'], ink = ['#b3202a', '#1b1d24', '#17479e', '#b3202a', '#1b1d24', '#7a1fa0', '#17479e', '#b3202a'];
    T.forEach((t, i) => { const x = i % 2 * 512, y = Math.floor(i / 2) * 256; g.fillStyle = bg[i]; g.fillRect(x, y, 512, 256); const L = t.split('|'); L.forEach((l, n) => { let s = 104; do { g.font = `900 ${s}px "Comic Sans MS", "Segoe Print", ${F}`; s -= 4; } while (g.measureText(l).width > 455); g.save(); g.translate(x + 256, y + (L.length > 1 ? 78 + n * 104 : 134)); g.rotate((i % 3 - 1) * 0.03); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink[i]; g.fillText(l, 0, 0); g.restore(); }); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; const geo = new THREE.BoxGeometry(0.72, 0.36, 0.012), cell = new THREE.InstancedBufferAttribute(new Float32Array(10), 1); for (let i = 0; i < 10; i++) cell.array[i] = i % 8; geo.setAttribute('cell', cell); const m = new THREE.MeshStandardNodeMaterial(), ce = attribute('cell', 'float'), u = uv(); m.colorNode = mix(vec3(0.36, 0.27, 0.18), texture(t, vec3(ce.mod(2).add(u.x).mul(0.5), ce.div(2).floor().add(u.y.oneMinus()).mul(0.25), 0).xy).rgb.mul(0.82), normalLocal.z.greaterThan(0.5).select(1, 0)); m.roughnessNode = float(0.85); m.metalnessNode = float(0);
    this.signs = new THREE.InstancedMesh(geo, m, 10); this.signs.count = 0; this.signs.name = 'fan signs'; this.signs.frustumCulled = false; this.signs.castShadow = this.signs.receiveShadow = true; this.app.gfx.scene.add(this.signs);
  }
  place(x, y, z, yaw, kind) { this.group.position.set(x, y, z); this.group.rotation.set(0, yaw, 0); this.group.updateMatrixWorld(true); this.press.visible = kind === 'press'; this.fans.visible = kind === 'fans'; this.group.visible = true; }
  hide() { this.group.visible = false; this.signs.count = 0; }
}
