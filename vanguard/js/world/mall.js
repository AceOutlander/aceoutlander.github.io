// The front of the mall in Eastmarket: a glass-roofed walk along its six stores, with palms, benches and trolley bays in the car park.
import * as THREE from 'three/webgpu';
import { Kit } from './kit.js';
import { palm } from './northparts.js';

export function buildMall(app, scene, mat, add, box, yards) {
  const M = app.city.mall; if (!M || !M.b.units) return null; const { x, z, w } = M, k = new Kit(), g = new Kit(), Y = 0.18, H = 6.1, D = 7.2, x0 = x - w / 2, x1 = x + w / 2, WHITE = [0.62, 0.62, 0.6], DARK = [0.045, 0.05, 0.055], rows = Math.round(w / 9), st = w / rows, zo = z + D;
  /* paving, posts, curved ribs, rails and gutter */
  yards.quad('plaza', x0 - 1, z + 0.02, x1 + 1, zo + 1.2, 0.2); M.bays = []; k.paint([0.2, 0.2, 0.2], 0, 0.8).box(x0 - 1, 0.1, zo + 1.2, x1 + 1, 0.215, zo + 1.4, 'u');
  const arc = t => [z + D * t, H - 0.9 + Math.sin(t * Math.PI * 0.62 + 0.55) * 1.35]; k.paint(WHITE, 0, 0.35, 0.3); const N = 10;
  for (let i = 0; i <= rows; i++) { const px = x0 + i * st, foot = arc(0.9); k.paint(DARK, 0, 0.4, 0.4).box(px - 0.11, Y, foot[0] - 0.11, px + 0.11, foot[1], foot[0] + 0.11); box(px - 0.13, 0, foot[0] - 0.13, px + 0.13, foot[1], foot[0] + 0.13); k.box(px - 0.22, Y, foot[0] - 0.22, px + 0.22, Y + 0.3, foot[0] + 0.22); k.paint(WHITE, 0, 0.35, 0.3); for (let q = 0; q < N; q++) { const a = arc(q / N), b = arc((q + 1) / N); k.beam([px, a[1], a[0]], [px, b[1], b[0]], 0.12, 0.24); } for (const s of [-1, 1]) { const a = arc(0.66); k.beam([px, foot[1] - 1.2, foot[0]], [px, a[1] - 0.1, a[0]], 0.08); k.beam([px, foot[1] - 1.4, foot[0]], [px + s * 1.3, arc(0.9)[1] - 0.05, foot[0]], 0.07); } }
  for (const t of [0, 0.25, 0.5, 0.75, 1]) { const a = arc(t); k.beam([x0, a[1] + 0.1, a[0]], [x1, a[1] + 0.1, a[0]], 0.09, 0.09); }
  for (let q = 0; q < N; q++) { const a = arc(q / N), b = arc((q + 1) / N); g.quad([x0, b[1] + 0.14, b[0]], [x0, a[1] + 0.14, a[0]], [x1, a[1] + 0.14, a[0]], [x1, b[1] + 0.14, b[0]].slice()); }
  /* the name over the middle, on two masts */
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 160 }), q = c.getContext('2d'); q.fillStyle = '#0c2a30'; q.fillRect(0, 0, 1024, 160); q.strokeStyle = '#ffcf6a'; q.lineWidth = 6; q.strokeRect(10, 10, 1004, 140); q.fillStyle = '#fff1cc'; q.font = '800 92px "Segoe UI",system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('EASTMARKET GALLERIA', 512, 84, 940);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const sm = new THREE.MeshStandardNodeMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 }), sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.4), sm); sign.position.set(x, 9.0, zo - 0.6); scene.add(sign); k.paint(DARK, 0, 0.4, 0.4).box(x - 11.2, 7.1, zo - 0.95, x + 11.2, 10.9, zo - 0.65); for (const s of [-1, 1]) k.box(x + s * 9 - 0.16, Y, zo - 0.98, x + s * 9 + 0.16, 7.2, zo - 0.66);
  /* palms in tubs, benches between them */
  const P = [0, 1].map(i => { const r = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77 + i * 9), p = new Kit(); palm(p, r, 4.6 + i * 0.5); return p; }), T = [[], []]; for (let i = 0; i < rows; i++) { const px = x0 + (i + 0.5) * st, pz = zo - 1.0; if (i % 2) { add('bench', px - 1.6, 0.205, pz, Math.PI); add('bench', px + 1.6, 0.205, pz, Math.PI); continue; } if (Math.abs(px - x) < 13) continue; k.paint([0.5, 0.47, 0.42], 0, 0.7).box(px - 0.75, 0.2, zo + 2.0, px + 0.75, 0.95, zo + 3.5); k.paint([0.05, 0.035, 0.02], 0, 1).box(px - 0.68, 0.9, zo + 2.07, px + 0.68, 0.96, zo + 3.43, 'u'); box(px - 0.75, 0, zo + 2, px + 0.75, 0.95, zo + 3.5); T[i % 4 ? 1 : 0].push([px, 0.9, zo + 2.75, i]); }
  for (const [i, l] of T.entries()) { if (!l.length) continue; const geo = P[i].mesh(mat, 'p').geometry, o = new THREE.InstancedMesh(geo, mat, l.length), m = new THREE.Matrix4(); l.forEach(([a, b, d, r], n) => o.setMatrixAt(n, m.makeRotationY(r).setPosition(a, b, d))); o.castShadow = true; o.computeBoundingSphere(); scene.add(o); }
  /* trolley bays out among the cars, and trolleys by the door of the supermarket */
  for (const dx of [-0.36, -0.12, 0.2, 0.4]) { const bx = x + w * dx, bz = z + 47; M.bays.push([bx + 0.4, bz]); add('trolley_row', bx - 0.45, 0.195, bz, 0); add('trolley_row', bx + 0.55, 0.195, bz, 0); add('trolley', bx + 2.2, 0.195, bz + 1.4, dx * 9); }
  const s0 = M.stores[0]; for (const e of [0.12, 0.17, 0.83]) add('trolley_row', s0.ox + s0.W * e, 0.205, z + 1.5, 0);
  const o = k.mesh(mat, 'mall front'); o.castShadow = o.receiveShadow = true; scene.add(o); const gm = new THREE.MeshStandardNodeMaterial({ color: 0xbfd8dc, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }), go = new THREE.Mesh(g.mesh(gm, 'glass').geometry, gm); go.renderOrder = 3; scene.add(go);
  return { x, z, lamps: Array.from({ length: rows }, (_, i) => [x0 + (i + 0.5) * st, 5, z + D * 0.5]) };
}
