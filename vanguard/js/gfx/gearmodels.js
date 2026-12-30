// The things he carries, built from flat plates. Each is a group of a few merged meshes.
// Shield: up is +Y, its face looks along +Z, the grip is at the origin. Spear: the point is at +Z, the grip at the origin.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FOLD = 0.13, W = 0.42, clean = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; };
// a flat plate over one half of the shield, folded back from the ridge in the middle. s = 1 right, -1 left; z0 = how far out it lies
function plate(pts, s, z0, deep, holes = [], bevel = 0.004) {
  const P = s > 0 ? pts : pts.map(([x, y]) => [-x, y]).reverse(), sh = new THREE.Shape(P.map(p => new THREE.Vector2(...p)));
  for (const h of holes) sh.holes.push(new THREE.Path((s > 0 ? h : h.map(([x, y]) => [-x, y]).reverse()).map(p => new THREE.Vector2(...p))));
  const g = new THREE.ExtrudeGeometry(sh, { depth: deep, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 1 }), A = g.attributes.position;
  for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i); A.setZ(i, A.getZ(i) + z0 + FOLD * (1 - Math.abs(x) / W) - 0.05 * Math.max(0, Math.abs(y) - 0.45)); } g.computeVertexNormals(); return clean(g);
}
const OUT = [[0, -0.78], [0.25, -0.58], [W, -0.3], [W, 0.62], [0.24, 0.57], [0, 0.74]], IN = [[0, -0.715], [0.225, -0.535], [0.37, -0.275], [0.37, 0.56], [0.23, 0.515], [0, 0.675]];

export function bulwark() {
  const G = new THREE.Group(), body = [], gold = [], sun = [], back = [], Y = 0.02;
  for (const s of [1, -1]) {
    body.push(plate(OUT, s, 0, 0.022));
    /* the rim, a second line inside it, and the ridge */
    gold.push(plate([...OUT, ...IN.slice().reverse()], s, 0.02, 0.014)); const k = 0.86, a = IN.map(([x, y]) => [x * k, y * 0.92]), b = IN.map(([x, y]) => [x * k - (x ? 0.012 : 0), y * 0.92 - Math.sign(y) * 0.012]); gold.push(plate([...a, ...b.reverse()], s, 0.02, 0.006, [], 0.002));
    /* the sun coming up out of the sea: half a disc, rays, and three lines of water */
    const disc = [[0, Y]]; for (let i = 0; i <= 8; i++) { const q = i / 8 * Math.PI / 2; disc.push([Math.cos(q) * 0.115, Y + Math.sin(q) * 0.115]); } sun.push(plate(disc, s, 0.022, 0.016));
    for (const [q, r] of [[8, 0.25], [28, 0.29], [50, 0.34], [72, 0.4]]) { const t = q * Math.PI / 180, c = Math.cos(t), n = Math.sin(t), h = 0.017, r0 = 0.145; sun.push(plate([[c * r0 + n * h, Y + n * r0 - c * h], [c * r, Y + n * r], [c * r0 - n * h, Y + n * r0 + c * h]], s, 0.022, 0.012)); }
    sun.push(plate([[0, Y + 0.15], [0.013, Y + 0.15], [0, Y + 0.46]], s, 0.022, 0.014));
    for (const [y, w] of [[-0.05, 0.3], [-0.11, 0.21], [-0.17, 0.12]]) sun.push(plate([[0, Y + y - 0.012], [w - 0.02, Y + y - 0.012], [w, Y + y], [w - 0.02, Y + y + 0.012], [0, Y + y + 0.012]], s, 0.022, 0.01));
    /* nails along the rim */
    for (const [x, y] of [[0.395, 0.5], [0.395, 0.25], [0.395, 0], [0.395, -0.22], [0.33, -0.45], [0.12, -0.67], [0.12, 0.63]]) gold.push(clean(new THREE.SphereGeometry(0.014, 6, 4).translate(s * x, y, 0.04 + FOLD * (1 - x / W) - 0.05 * Math.max(0, Math.abs(y) - 0.45))));
  }
  back.push(clean(new THREE.CapsuleGeometry(0.017, 0.16, 3, 8).translate(0, 0, 0.02))); for (const y of [0.1, -0.1]) back.push(clean(new THREE.BoxGeometry(0.03, 0.03, 0.14).translate(0, y, 0.07))); for (const y of [0.3, -0.3]) back.push(clean(new THREE.TorusGeometry(0.075, 0.014, 6, 14, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, y, 0.09)));
  const M = { body: new THREE.MeshStandardMaterial({ color: 0x2a3136, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide }), gold: new THREE.MeshStandardMaterial({ color: 0xd3a045, metalness: 1, roughness: 0.27 }), sun: new THREE.MeshStandardMaterial({ color: 0xf0bd58, metalness: 0.9, roughness: 0.24, emissive: 0xff9a30, emissiveIntensity: 0 }), back: new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.8 }) };
  for (const [k, L] of Object.entries({ body, gold, sun, back })) { const m = new THREE.Mesh(mergeGeometries(L), M[k]); m.castShadow = k === 'body'; m.receiveShadow = true; G.add(m); }
  G.glow = M.sun; return G;
}

export function dawnspear() {
  const G = new THREE.Group(), shaft = [], gold = [], blade = [], lathe = (p, n = 10) => clean(new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2));
  shaft.push(lathe([[0, -0.98], [0.016, -0.98], [0.02, -0.3], [0.021, 0.3], [0.017, 0.92], [0, 0.92]]));
  gold.push(lathe([[0, -1.2], [0.006, -1.17], [0.026, -1.02], [0.019, -0.96], [0.024, -0.94], [0.018, -0.9]])); for (const z of [-0.62, -0.16, 0.16, 0.6]) gold.push(lathe([[0.018, z - 0.03], [0.026, z - 0.02], [0.026, z + 0.02], [0.018, z + 0.03]]));
  gold.push(lathe([[0.017, 0.84], [0.027, 0.88], [0.024, 0.96], [0.036, 1.0], [0.012, 1.04]]));
  /* the rising sun at the foot of the blade: five short rays on both sides */
  for (const s of [1, -1]) for (const [q, r] of [[12, 0.13], [36, 0.16], [60, 0.13]]) { const t = q * Math.PI / 180; gold.push(clean(new THREE.ConeGeometry(0.014, r, 4).translate(0, r / 2 + 0.015, 0).rotateZ(-Math.PI / 2 + t).scale(s, 1, 0.55).rotateX(Math.PI / 2).translate(0, 0, 1.0))); }
  /* the blade: a long leaf with a ridge, pierced by nothing, sharp on both sides */
  { const L = [[0, 1.0, 0.016], [0.03, 1.02, 0.018], [0.062, 1.16, 0.02], [0.052, 1.3, 0.016], [0.026, 1.46, 0.01], [0, 1.6, 0]], P = []; const tri = (a, b, c) => P.push(...a, ...b, ...c); for (const s of [1, -1]) for (const u of [1, -1]) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], A0 = [0, u * a[2], a[1]], A1 = [s * a[0], 0, a[1]], B0 = [0, u * b[2], b[1]], B1 = [s * b[0], 0, b[1]]; if (s * u > 0) { tri(A0, B0, A1); tri(A1, B0, B1); } else { tri(A0, A1, B0); tri(A1, B1, B0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); blade.push(g); }
  const M = { shaft: new THREE.MeshStandardMaterial({ color: 0xb98a3c, metalness: 0.95, roughness: 0.36 }), gold: new THREE.MeshStandardMaterial({ color: 0xe0b050, metalness: 1, roughness: 0.22 }), blade: new THREE.MeshStandardMaterial({ color: 0xffe2a0, metalness: 0.95, roughness: 0.16, emissive: 0xff8a20, emissiveIntensity: 0, side: THREE.DoubleSide }) };
  for (const [k, L] of Object.entries({ shaft, gold, blade })) { const m = new THREE.Mesh(mergeGeometries(L), M[k]); m.castShadow = k !== 'gold'; m.receiveShadow = true; G.add(m); }
  G.glow = M.blade; return G;
}
