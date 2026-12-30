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

const std = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra }), turn = (p, n = 10) => clean(new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2)), box = (w, h, d, x, y, z) => clean(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
const group = (P, M, glow) => { const G = new THREE.Group(); for (const [k, L] of Object.entries(P)) { const m = new THREE.Mesh(mergeGeometries(L), M[k]); m.castShadow = m.receiveShadow = true; G.add(m); } G.glow = M[glow]; return G; };

// one of the two gloves: the wrist at the origin, the fist along +Z
export function gauntlet() {
  const steel = [turn([[0.052, -0.25], [0.066, -0.24], [0.07, -0.2], [0.056, -0.05], [0.05, 0.01], [0.044, 0.01], [0.05, -0.24]], 8)], trim = [turn([[0.066, -0.25], [0.076, -0.235], [0.074, -0.215], [0.066, -0.205]], 8), turn([[0.05, -0.02], [0.059, -0.012], [0.057, 0.008], [0.05, 0.014]], 8)], spark = [turn([[0.062, -0.155], [0.067, -0.15], [0.062, -0.145]], 8), turn([[0.058, -0.095], [0.063, -0.09], [0.058, -0.085]], 8)];
  steel.push(box(0.1, 0.03, 0.075, 0, 0.032, 0.06)); for (let i = 0; i < 4; i++) { steel.push(clean(new THREE.ConeGeometry(0.014, 0.04, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).translate(-0.036 + i * 0.024, 0.032, 0.11))); } spark.push(box(0.07, 0.006, 0.012, 0, 0.049, 0.045), box(0.05, 0.006, 0.012, 0, 0.049, 0.07));
  for (const s of [1, -1]) trim.push(clean(new THREE.ConeGeometry(0.02, 0.14, 4).rotateX(-Math.PI / 2 - 0.25).translate(s * 0.03, 0.075, -0.24)));
  return group({ steel, trim, spark }, { steel: std(0x34424f, 0.9, 0.34), trim: std(0xc08a4a, 1, 0.3), spark: std(0x9fd8ff, 0.2, 0.4, { emissive: 0x3aa0ff, emissiveIntensity: 1.2 }) }, 'spark');
}

export function skychain() {
  const gold = [], steel = []; gold.push(clean(new THREE.OctahedronGeometry(0.055, 0).scale(0.8, 0.8, 1.7).translate(0, 0, 0.04)), turn([[0.03, -0.055], [0.043, -0.045], [0.043, -0.03], [0.03, -0.02]], 8)); for (const s of [0, 1, 2]) { const a = s / 3 * 6.283; gold.push(clean(new THREE.ConeGeometry(0.016, 0.1, 4).rotateX(-Math.PI / 2 - 0.5).translate(0, 0.045, -0.01).rotateZ(a))); }
  steel.push(clean(new THREE.TorusGeometry(0.024, 0.007, 6, 12).rotateY(Math.PI / 2).translate(0, 0, -0.075))); return group({ gold, steel }, { gold: std(0xe0b050, 1, 0.24, { emissive: 0xff9a30, emissiveIntensity: 0 }), steel: std(0xc9ced4, 1, 0.25) }, 'gold');
}
export const link = () => clean(new THREE.TorusGeometry(0.02, 0.0065, 5, 10).scale(1, 1, 1).rotateY(Math.PI / 2).scale(1, 1, 1.7));
export const linkMat = () => std(0xc9ced4, 1, 0.25, { emissive: 0x4a3a1a, emissiveIntensity: 0.6 });

export function warhammer() {
  const shaft = [turn([[0, -0.5], [0.02, -0.5], [0.021, 0.8], [0, 0.8]], 8)], steel = [], trim = [turn([[0, -0.56], [0.028, -0.55], [0.032, -0.52], [0.022, -0.48]], 8)], line = []; for (const z of [-0.32, -0.1, 0.12, 0.34, 0.56]) trim.push(turn([[0.02, z - 0.012], [0.028, z], [0.02, z + 0.012]], 8));
  /* the head: an eight-sided drum on one side, a wedge on the other */
  const drum = (r, x0, x1, r2 = r) => clean(new THREE.CylinderGeometry(r2, r, x1 - x0, 8).rotateY(Math.PI / 8).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0.88)); steel.push(drum(0.075, -0.06, 0.1), drum(0.075, 0.1, 0.13, 0.105), drum(0.105, 0.13, 0.22), drum(0.105, 0.22, 0.235, 0.09)); steel.push(box(0.12, 0.13, 0.2, 0, 0, 0.88));
  { const w = new THREE.CylinderGeometry(0.004, 0.09, 0.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.55).rotateZ(Math.PI / 2).translate(-0.15, 0, 0.88); steel.push(clean(w)); }
  trim.push(drum(0.111, 0.15, 0.165), drum(0.111, 0.19, 0.2), box(0.03, 0.14, 0.21, 0.045, 0, 0.88), box(0.03, 0.14, 0.21, -0.045, 0, 0.88), turn([[0.045, 0.99], [0.03, 1.02], [0, 1.07]], 4)); for (const s of [1, -1]) line.push(box(0.04, 0.004, 0.11, 0, s * 0.067, 0.88), box(0.012, 0.004, 0.17, 0, s * 0.0675, 0.88));
  return group({ shaft, steel, trim, line }, { shaft: std(0x3a2a22, 0.1, 0.7), steel: std(0x59616a, 0.95, 0.38), trim: std(0xc8904a, 1, 0.28), line: std(0xffc070, 0.3, 0.4, { emissive: 0xff8020, emissiveIntensity: 0.8 }) }, 'line');
}

export function sunblade() {
  const steel = [], gold = [], light = [], grip = [turn([[0, -0.15], [0.016, -0.15], [0.019, 0], [0.016, 0.13], [0, 0.13]], 8)];
  gold.push(turn([[0, -0.21], [0.02, -0.2], [0.027, -0.175], [0.016, -0.15]], 8)); { const s = new THREE.Shape(); s.absarc(0, 0, 0.085, 0, Math.PI); s.closePath(); gold.push(clean(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -0.015).rotateX(Math.PI / 2).translate(0, 0, 0.13))); } for (const [q, r] of [[0, 0.09], [30, 0.07], [150, 0.07], [180, 0.09]]) { const t = q * Math.PI / 180; gold.push(clean(new THREE.ConeGeometry(0.013, r, 4).translate(0, 0.085 + r / 2, 0).rotateZ(t - Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.13))); }
  /* two edges with a gap between them, closing in a point */
  const slab = (pts, d) => clean(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: d, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.005, bevelSegments: 1 }).translate(0, 0, -d / 2).rotateX(Math.PI / 2)); for (const s of [1, -1]) { const P = [[0.008, 0.21], [0.034, 0.21], [0.031, 1.05], [0, 1.3], [0, 1.12], [0.008, 1.04]].map(([x, z]) => [x * s, z]); steel.push(slab(s > 0 ? P : P.reverse(), 0.004)); }
  light.push(box(0.012, 0.005, 0.84, 0, 0, 0.63)); return group({ steel, gold, light, grip }, { steel: std(0xf2e8d2, 0.95, 0.14), gold: std(0xe0b050, 1, 0.22), light: std(0xffe0a0, 0, 0.5, { emissive: 0xffa030, emissiveIntensity: 2.2 }), grip: std(0x4a2a1e, 0.1, 0.75) }, 'light');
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

// ---- the small things
export function drone() { const dark = [box(0.12, 0.045, 0.16, 0, 0, 0), box(0.3, 0.014, 0.02, 0, 0.01, 0.07), box(0.3, 0.014, 0.02, 0, 0.01, -0.07)], ring = [], eye = [clean(new THREE.SphereGeometry(0.022, 10, 8).translate(0, -0.012, 0.085)), box(0.05, 0.004, 0.1, 0, 0.025, 0)]; for (const x of [0.16, -0.16]) for (const z of [0.1, -0.1]) { ring.push(clean(new THREE.TorusGeometry(0.07, 0.008, 5, 18).rotateX(Math.PI / 2).translate(x, 0.02, z))); dark.push(clean(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 6).translate(x, 0.01, z)), box(0.12, 0.003, 0.012, x, 0.032, z)); } return group({ dark, ring, eye }, { dark: std(0x2a3036, 0.6, 0.45), ring: std(0xc8904a, 0.9, 0.35), eye: std(0x80e0ff, 0, 0.4, { emissive: 0x30b0ff, emissiveIntensity: 2 }) }, 'eye'); }
export function medkit() { const shell = [box(0.24, 0.16, 0.09, 0, -0.13, 0)], dark = [box(0.246, 0.012, 0.096, 0, -0.105, 0), clean(new THREE.TorusGeometry(0.045, 0.009, 6, 14, Math.PI).translate(0, -0.05, 0))], cross = []; for (const s of [1, -1]) cross.push(box(0.03, 0.09, 0.004, 0, -0.14, s * 0.047), box(0.09, 0.03, 0.004, 0, -0.14, s * 0.047)); return group({ shell, dark, cross }, { shell: std(0xe9e6dc, 0, 0.55), dark: std(0x34383c, 0.4, 0.5), cross: std(0x2f9a6a, 0, 0.5, { emissive: 0x1a7a4a, emissiveIntensity: 0.4 }) }, 'cross'); }
const can = (r, h, n = 14) => clean(new THREE.CylinderGeometry(r, r, h, n));
export function smoke() { return group({ body: [can(0.032, 0.13)], band: [can(0.0335, 0.02).translate(0, 0.03, 0), can(0.0335, 0.012).translate(0, -0.035, 0)], top: [can(0.018, 0.04).translate(0, 0.08, 0), box(0.012, 0.07, 0.02, 0.026, 0.055, 0)] }, { body: std(0x59625a, 0.3, 0.6), band: std(0xe0b050, 0.4, 0.5, { emissive: 0x805010, emissiveIntensity: 0.3 }), top: std(0x9aa0a4, 0.9, 0.35) }, 'band'); }
export function trap() { const dark = [clean(new THREE.CylinderGeometry(0.13, 0.16, 0.045, 12).translate(0, 0.024, 0))], ring = [clean(new THREE.TorusGeometry(0.105, 0.008, 6, 28).rotateX(Math.PI / 2).translate(0, 0.05, 0)), can(0.03, 0.02).translate(0, 0.055, 0)], leg = []; for (let i = 0; i < 3; i++) leg.push(clean(new THREE.BoxGeometry(0.03, 0.02, 0.09).translate(0, 0.012, 0.18).rotateY(i * 2.0944))); return group({ dark, ring, leg }, { dark: std(0x2b3035, 0.7, 0.4), ring: std(0xffc080, 0, 0.4, { emissive: 0xff7a20, emissiveIntensity: 1.2 }), leg: std(0xb0b6ba, 0.9, 0.3) }, 'ring'); }
export function flares() { return group({ body: [can(0.017, 0.2)], cap: [can(0.0185, 0.03).translate(0, 0.1, 0), can(0.0185, 0.02).translate(0, -0.095, 0)] }, { body: std(0xc03a2a, 0, 0.55), cap: std(0xe8c070, 0.2, 0.5, { emissive: 0xff5020, emissiveIntensity: 0.5 }) }, 'cap'); }
