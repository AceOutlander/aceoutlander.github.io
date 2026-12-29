// Buildings: specs -> merged wall geometry per wall material, a row of shader parameters per building,
// and a rectangle per wall face in the damage map.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { createFacadeMaterial, PARAM_W, DAMAGE_TEXEL, DAMAGE_DEPTH } from '../gfx/facade.js';
import { uploadRows } from '../gfx/rows.js';

// Architectural styles. Lengths in metres. `wall` names the texture set of the solid parts.
export const STYLES = {
  glassTower: {
    wall: 'cladding', floorH: [3.8, 4.1], groundH: [6.0, 7.5], bayW: [1.4, 1.7], marginX: 0.035, sill: 0.03, head: 0.03, recess: 0.06,
    spandrel: [0.9, 1.15], frameMetal: 1, mirror: [0.35, 0.8], lit: 0.5, wallScale: 2.4, panelJoint: 0, groundGlass: 1, parapet: 1.6,
    tints: [[0.55, 0.72, 0.78], [0.62, 0.7, 0.82], [0.78, 0.66, 0.5], [0.6, 0.66, 0.68], [0.45, 0.62, 0.6]], frameTone: [0.06, 0.32],
    wallTints: [[0.5, 0.5, 0.52], [0.8, 0.8, 0.8], [0.3, 0.3, 0.32]],
  },
  officeConcrete: {
    wall: 'concrete', floorH: [3.6, 3.9], groundH: [5.0, 6.0], bayW: [3.0, 3.6], marginX: [0.45, 0.7], sill: [0.85, 1.0], head: [0.45, 0.6], recess: [0.28, 0.4],
    spandrel: 0, frameMetal: 0, mirror: [0.1, 0.25], lit: 0.45, wallScale: 3.0, panelJoint: 1, groundGlass: 1, parapet: 1.2,
    tints: [[0.6, 0.68, 0.7], [0.7, 0.7, 0.66]], frameTone: [0.1, 0.2],
    wallTints: [[1, 1, 1], [0.92, 0.9, 0.86], [0.8, 0.8, 0.82], [1.05, 1.0, 0.92]],
  },
  stripOffice: {
    wall: 'concrete_panel', floorH: [3.6, 3.8], groundH: [5.0, 5.6], bayW: [5.4, 6.6], marginX: 0.06, sill: [0.95, 1.1], head: [0.5, 0.7], recess: [0.16, 0.24],
    spandrel: 0, frameMetal: 0.6, mirror: [0.2, 0.45], lit: 0.5, wallScale: 2.6, panelJoint: 1, groundGlass: 1, parapet: 1.2,
    tints: [[0.5, 0.62, 0.66], [0.62, 0.62, 0.6]], frameTone: [0.08, 0.18],
    wallTints: [[1.5, 1.5, 1.5], [2.4, 2.3, 2.1], [1.0, 1.0, 1.05]],
  },
  brickBlock: {
    wall: 'brick', floorH: [3.1, 3.3], groundH: [4.2, 4.8], bayW: [2.7, 3.1], marginX: [0.7, 0.85], sill: [0.85, 0.95], head: [0.45, 0.55], recess: [0.18, 0.26],
    spandrel: 0, frameMetal: 0, mirror: [0.06, 0.14], lit: 0.35, wallScale: 1.9, panelJoint: 0, groundGlass: 1, parapet: 1.0,
    tints: [[0.66, 0.7, 0.7]], frameTone: [0.5, 0.8],
    wallTints: [[1, 1, 1], [0.85, 0.78, 0.72], [1.1, 0.95, 0.85], [0.7, 0.66, 0.62]],
  },
  graniteTower: {
    wall: 'granite', floorH: [3.7, 4.0], groundH: [6.0, 7.0], bayW: [2.2, 2.6], marginX: [0.34, 0.46], sill: [0.7, 0.85], head: [0.4, 0.5], recess: [0.24, 0.32],
    spandrel: 0, frameMetal: 0.3, mirror: [0.25, 0.5], lit: 0.5, wallScale: 2.2, panelJoint: 1, groundGlass: 1, parapet: 1.4,
    tints: [[0.5, 0.6, 0.68], [0.7, 0.62, 0.5]], frameTone: [0.08, 0.2],
    wallTints: [[1.3, 1.3, 1.3], [1.7, 1.6, 1.5], [0.9, 0.9, 0.95], [1.5, 1.3, 1.15]],
  },
  // ---- outside downtown ----
  apartment: {
    wall: 'concrete', floorH: [3.0, 3.15], groundH: [4.2, 4.8], bayW: [3.4, 4.2], marginX: [0.4, 0.62], sill: [0.35, 0.7], head: [0.4, 0.5], recess: [0.3, 0.5],
    spandrel: 0, frameMetal: 0.2, mirror: [0.08, 0.2], lit: 0.4, wallScale: 3.2, panelJoint: 0, groundGlass: 1, parapet: 1.1,
    tints: [[0.62, 0.68, 0.7], [0.68, 0.68, 0.64]], frameTone: [0.08, 0.5],
    wallTints: [[1.25, 1.2, 1.1], [1.35, 1.28, 1.12], [1.15, 1.0, 0.86], [0.95, 0.97, 1.0], [1.25, 1.05, 0.9]],
  },
  tenement: {
    wall: 'brick', floorH: [3.1, 3.5], groundH: [3.9, 4.5], bayW: [2.3, 2.8], marginX: [0.62, 0.78], sill: [0.75, 0.9], head: [0.45, 0.6], recess: [0.14, 0.24],
    spandrel: 0, frameMetal: 0, mirror: [0.04, 0.12], lit: 0.38, wallScale: 1.8, panelJoint: 0, groundGlass: 0, parapet: 0.9,
    tints: [[0.68, 0.7, 0.68]], frameTone: [0.12, 0.8],
    wallTints: [[1, 0.92, 0.88], [1.15, 0.86, 0.74], [0.8, 0.62, 0.54], [0.62, 0.55, 0.52], [1.5, 1.35, 1.1], [1.75, 1.72, 1.62], [0.95, 0.72, 0.6], [1.2, 1.12, 0.98]],
  },
  workshop: {
    wall: 'brick', floorH: [3.6, 4.0], groundH: [3.8, 4.4], bayW: [3.2, 4.0], marginX: [0.5, 0.8], sill: [1.0, 1.3], head: [0.6, 0.7], recess: [0.14, 0.2],
    spandrel: 0, frameMetal: 0.4, mirror: [0.04, 0.1], lit: 0.4, wallScale: 1.8, panelJoint: 0, groundGlass: 0, parapet: 0.5,
    tints: [[0.6, 0.66, 0.62]], frameTone: [0.06, 0.2], wallTints: [[0.8, 0.7, 0.64], [1.0, 0.85, 0.76], [0.6, 0.56, 0.54]],
  },
  warehouse: {
    wall: 'brick', floorH: [4.2, 4.8], groundH: [5.0, 5.8], bayW: [4.2, 5.4], marginX: [0.7, 1.0], sill: [1.1, 1.4], head: [0.7, 0.9], recess: [0.26, 0.38],
    spandrel: 0, frameMetal: 0.5, mirror: [0.03, 0.1], lit: 0.3, wallScale: 1.9, panelJoint: 0, groundGlass: 0, parapet: 1.2,
    tints: [[0.52, 0.6, 0.58]], frameTone: [0.05, 0.16], wallTints: [[0.95, 0.8, 0.72], [0.7, 0.62, 0.58], [1.1, 0.98, 0.86], [0.85, 0.66, 0.56]],
  },
  shed: {
    wall: 'metal', floorH: [4.0, 4.4], groundH: [9.0, 11.5], bayW: [5.6, 7.0], marginX: 0.25, sill: [6.8, 7.2], head: [1.0, 1.3], recess: [0.05, 0.08],
    spandrel: 0, frameMetal: 0.8, mirror: [0.02, 0.06], lit: 0.4, wallScale: 3.0, panelJoint: 0.4, groundGlass: 0, parapet: 0.5,
    tints: [[0.6, 0.66, 0.66]], frameTone: [0.1, 0.3], wallTints: [[1.0, 1.02, 1.05], [0.6, 0.72, 0.85], [0.95, 0.9, 0.78], [0.62, 0.72, 0.62], [0.85, 0.45, 0.36]],
  },
  stripLow: {
    wall: 'concrete', floorH: [3.6, 4.0], groundH: [4.8, 5.6], bayW: [4.0, 5.2], marginX: [0.5, 0.9], sill: [0.9, 1.2], head: [0.7, 0.9], recess: [0.12, 0.2],
    spandrel: 0, frameMetal: 0.6, mirror: [0.1, 0.25], lit: 0.5, wallScale: 2.8, panelJoint: 1, groundGlass: 0, parapet: 1.4,
    tints: [[0.6, 0.66, 0.68]], frameTone: [0.08, 0.3], wallTints: [[1.3, 1.24, 1.12], [1.1, 0.92, 0.78], [0.9, 0.95, 1.0], [1.35, 1.32, 1.28]],
  },
  houseRender: {
    wall: 'concrete', floorH: [2.75, 2.9], groundH: [2.9, 3.1], bayW: [2.9, 3.6], marginX: [0.75, 1.0], sill: [0.85, 1.0], head: [0.5, 0.6], recess: [0.1, 0.16],
    spandrel: 0, frameMetal: 0, mirror: [0.04, 0.1], lit: 0.4, wallScale: 4.0, panelJoint: 0, groundGlass: 0, parapet: 0.02,
    tints: [[0.68, 0.72, 0.72]], frameTone: [0.55, 0.85], wallTints: [[1.5, 1.45, 1.35], [1.3, 1.36, 1.42], [1.4, 1.28, 1.0], [1.15, 1.25, 1.12], [1.45, 1.2, 1.05], [1.05, 1.12, 1.2], [1.6, 1.6, 1.58]],
  },
  houseBrick: {
    wall: 'brick', floorH: [2.75, 2.9], groundH: [2.9, 3.1], bayW: [2.9, 3.6], marginX: [0.75, 1.0], sill: [0.85, 1.0], head: [0.5, 0.6], recess: [0.1, 0.16],
    spandrel: 0, frameMetal: 0, mirror: [0.04, 0.1], lit: 0.4, wallScale: 1.9, panelJoint: 0, groundGlass: 0, parapet: 0.02,
    tints: [[0.68, 0.72, 0.72]], frameTone: [0.6, 0.85], wallTints: [[1.05, 0.9, 0.82], [1.3, 1.15, 1.0], [0.8, 0.7, 0.66]],
  },
};
const CHUNK = [580, 574];             // the walls are cut into pieces of five by seven blocks, so what is out of sight is not drawn

const STRUCTURED = new Set(['brick', 'cladding', 'concrete_panel', 'granite']);

const PATCH = 64;                     // damage-map upload tile, texels

const pick = (v, r) => Array.isArray(v) ? v[0] + (v[1] - v[0]) * r() : v;
const choose = (list, r) => list[Math.floor(r() * list.length) % list.length];

export class Buildings {
  constructor(env, maxBuildings = 512, damageSize = 2048) {
    this.env = env;                       // { gfx, sky, tex }
    this.max = maxBuildings;
    this.list = [];
    this.params = new Float32Array(PARAM_W * maxBuildings * 4);
    this.paramTex = new THREE.DataTexture(this.params, PARAM_W, maxBuildings, THREE.RGBAFormat, THREE.FloatType);
    this.paramTex.minFilter = this.paramTex.magFilter = THREE.NearestFilter;
    this.paramTex.generateMipmaps = false;
    this.damageSize = damageSize;
    this.damage = new Uint8Array(damageSize * damageSize);
    this.damageTex = new THREE.DataTexture(this.damage, damageSize, damageSize, THREE.RedFormat, THREE.UnsignedByteType);
    this.damageTex.minFilter = this.damageTex.magFilter = THREE.LinearFilter;
    this.damageTex.generateMipmaps = false;
    this._shelf = { x: 1, y: 1, h: 0 };
    this._dirty = [];                 // damage-map tiles waiting to be sent to the GPU
    this._dirtySet = new Set();
    this._patch = new Uint8Array(PATCH * PATCH);
    this._patchTex = new THREE.DataTexture(this._patch, PATCH, PATCH, THREE.RedFormat, THREE.UnsignedByteType);
    this._patchTex.minFilter = this._patchTex.magFilter = THREE.LinearFilter;
    this._patchTex.generateMipmaps = false;
    this._patchPos = new THREE.Vector2();
    this.meshes = [];
  }

  // spec: { x, z, w, d, floors, style, seed, base?, setbacks?: [{ atFloor, inset }] }
  add(spec, rng) {
    const st = STYLES[spec.style];
    const r = rng;
    const b = {
      index: this.list.length, spec, style: spec.style, st,
      x: spec.x, z: spec.z, w: spec.w, d: spec.d, base: spec.base || 0,
      floorH: pick(st.floorH, r), groundH: pick(st.groundH, r), floors: spec.floors,
      bayW: pick(st.bayW, r), marginX: pick(st.marginX, r), sill: pick(st.sill, r), head: pick(st.head, r), recess: pick(st.recess, r),
      spandrel: pick(st.spandrel, r), mirror: pick(st.mirror, r), frameTone: pick(st.frameTone, r),
      glassTint: choose(st.tints, r), wallTint: choose(st.wallTints, r), seed: Math.floor(r() * 997),
      homes: spec.homes !== undefined ? spec.homes : spec.style === 'brickBlock' || (spec.style === 'officeConcrete' && r() < 0.4), parapet: st.parapet, neighbourH: 0, neighbourD: 26, faces: [], volumes: [],
    };
    b.bodyH = b.groundH + b.floors * b.floorH;
    b.height = b.bodyH + b.parapet;
    // volumes: the full footprint up to the first setback, then narrower boxes
    const sets = (spec.setbacks || []).slice().sort((a, c) => a.atFloor - c.atFloor);
    let y0 = 0, w = b.w, d = b.d;
    for (let i = 0; i <= sets.length; i++) {
      const topFloor = i < sets.length ? sets[i].atFloor : b.floors;
      const y1 = b.groundH + topFloor * b.floorH + (i === sets.length ? b.parapet : 0);
      b.volumes.push({ w, d, y0, y1, last: i === sets.length });
      y0 = y1;
      if (i < sets.length) { w -= sets[i].inset * 2; d -= sets[i].inset * 2; }
    }
    this.list.push(b);
    return b;
  }

  _alloc(wTex, hTex) {
    const s = this._shelf, S = this.damageSize;
    if (s.x + wTex + 1 > S) { s.x = 1; s.y += s.h + 1; s.h = 0; }
    if (s.y + hTex + 1 > S) return null;
    const o = { x: s.x, y: s.y, w: wTex, h: hTex };
    s.x += wTex + 1; s.h = Math.max(s.h, hTex);
    return o;
  }

  // Room for a wall in the damage map, given out the first time the wall is hit: the city has far more wall than fits.
  _rect(face) {
    if (face.rect) return face.rect; const w = Math.ceil(face.len / DAMAGE_TEXEL) + 1, h = Math.ceil((face.vol.y1 - face.vol.y0) / DAMAGE_TEXEL) + 1; let r = this._alloc(w, h);
    if (!r) {                                                                                     // full: the least damaged wall far away from here is made good again
      let best = null, bs = 1e9; for (const f of this._given) { const q = f.rect; if (q.w < w || q.h < h || Math.hypot(f.b.x - face.b.x, f.b.z - face.b.z) < 450) continue; const s = q.w * q.h + (f.hurt || 0) * 4; if (s < bs) { bs = s; best = f; } }
      if (!best) return null; r = best.rect; best.rect = null; best.hurt = 0; this._given.splice(this._given.indexOf(best), 1); this._origin(best, -1e5, 0);
      for (let y = r.y; y < r.y + r.h; y++) this.damage.fill(0, y * this.damageSize + r.x, y * this.damageSize + r.x + r.w); this._touch(r.x, r.y, r.x + r.w - 1, r.y + r.h - 1);
    }
    face.rect = r; this._given.push(face); this._origin(face, r.x, r.y - face.vol.y0 / DAMAGE_TEXEL); return r;
  }
  _origin(face, x, y) { const A = face.geo.attributes.fid; for (const v of face.verts) { for (let k = v; k < v + 4; k++) { A.array[k * 4 + 2] = x; A.array[k * 4 + 3] = y; } A.addUpdateRange(v * 4, 16); } A.needsUpdate = true; for (const [Q, v, n] of face.art || []) { for (let k = v; k < v + n; k++) { Q.array[k * 4] = x; Q.array[k * 4 + 1] = y; } Q.addUpdateRange(v * 4, n * 4); Q.needsUpdate = true; } }      /* face.art: what is painted on this wall (world/walls.js) breaks where the wall breaks */
  _touch(x0, y0, x1, y1) { for (let py = Math.floor(y0 / PATCH); py <= Math.floor(y1 / PATCH); py++) for (let px = Math.floor(x0 / PATCH); px <= Math.floor(x1 / PATCH); px++) { const k = py * 4096 + px; if (!this._dirtySet.has(k)) { this._dirtySet.add(k); this._dirty.push(k); } } }

  _writeParams(b) {
    const p = this.params, o = b.index * PARAM_W * 4;
    const st = b.st;
    p.set([b.groundH, b.floorH, b.floors, b.seed], o);
    p.set([b.marginX, b.sill, b.head, b.recess], o + 4);
    p.set([b.spandrel, st.frameMetal, b.mirror, st.lit], o + 8);
    p.set([b.wallTint[0], b.wallTint[1], b.wallTint[2], st.wallScale], o + 12);
    p.set([b.glassTint[0], b.glassTint[1], b.glassTint[2], b.frameTone], o + 16);
    p.set(b.nH || [0, 0, 0, 0], o + 20);
    p.set(b.nD || [60, 60, 60, 60], o + 24);
    p.set([st.panelJoint, b.noShops ? 0 : st.groundGlass, b.homes ? 1 : 0, 0], o + 28);
    p.set([0, 0, 1e6, 0], o + 32); p.set([0, 0, 0, 30], o + 36); p.set([0, 0, 0, 0], o + 40);
    this.paramTex.needsUpdate = true;
  }

  // How close a building is to coming down: heat and cracks 0..1 around a point (reach in metres), where it is cut off
  // (metres above its base) and how far its top sways.
  hurt(b, { heat, crack, cut, x, y, z, reach, sx, sz }) {
    const p = this.params, o = b.index * PARAM_W * 4 + 32; if (heat !== undefined) p[o] = heat; if (crack !== undefined) p[o + 1] = crack; if (cut !== undefined) p[o + 2] = cut;
    if (x !== undefined) { p[o + 4] = x; p[o + 5] = y; p[o + 6] = z; p[o + 7] = reach; } if (sx !== undefined) { p[o + 8] = sx; p[o + 9] = sz; } this.rows[b.index] = 1;
  }
  // takes the floors, the core and the roofs above `cut` out of the merged meshes
  strip(b, cut) {
    this.show(b); const m = new THREE.Matrix4(), S = this.structure; if (b.slabs) for (const s of b.slabs) if (s.y > b.base + cut + 0.2) S.setMatrixAt(s.i, m.makeScale(0, 0, 0));
    if (!b.core) ; else if (cut < 1) S.setMatrixAt(b.core.i, m.makeScale(0, 0, 0)); else { S.getMatrixAt(b.core.i, m); const e = m.elements, lo = e[13] - e[5] / 2, hi = Math.min(e[13] + e[5] / 2, b.base + cut - 0.6); if (hi > lo) { e[5] = hi - lo; e[13] = (hi + lo) / 2; } else m.makeScale(0, 0, 0); S.setMatrixAt(b.core.i, m); }
    S.instanceMatrix.needsUpdate = true;
    for (const [g, i, n] of b.parts || []) { const Q = g.attributes.position; for (let k = i; k < i + n; k++) Q.setXYZ(k, b.x, -50, b.z); Q.addUpdateRange(i * 3, n * 3); Q.needsUpdate = true; }
    const P = b.roofGeo.attributes.position; for (const [i, n, y] of b.roofV) if (y > b.base + cut + 0.2) for (let k = i; k < i + n; k++) P.setXYZ(k, b.x, -50, b.z); P.needsUpdate = true;
  }

  // Builds one merged mesh per wall material, plus one roof mesh.
  build(scene, roofMaterial) {
    const chunks = new Map(), roofs = new Map();
    for (const b of this.list) {
      const ck = Math.floor(b.x / CHUNK[0]) + ',' + Math.floor(b.z / CHUNK[1]), gk = b.st.wall + '|' + ck; let g = chunks.get(gk); if (!g) chunks.set(gk, g = { wall: b.st.wall, geo: new THREE.BufferGeometry(), pos: [], nor: [], fuv: [], fid: [], idx: [] });
      let roof = roofs.get(ck); if (!roof) roofs.set(ck, roof = { geo: new THREE.BufferGeometry(), pos: [], nor: [], uv: [], idx: [] }); b.roofGeo = roof.geo;
      this._writeParams(b);
      for (const vol of b.volumes) {
        const hw = vol.w / 2, hd = vol.d / 2;
        // faces: 0 +Z, 1 +X, 2 -Z, 3 -X ; u runs to the right as seen from outside
        const F = [
          { n: [0, 0, 1], a: [b.x - hw, b.z + hd], t: [1, 0], len: vol.w },
          { n: [1, 0, 0], a: [b.x + hw, b.z + hd], t: [0, -1], len: vol.d },
          { n: [0, 0, -1], a: [b.x + hw, b.z - hd], t: [-1, 0], len: vol.w },
          { n: [-1, 0, 0], a: [b.x - hw, b.z - hd], t: [0, 1], len: vol.d },
        ];
        F.forEach((f, fi) => {
          const nBays = Math.max(1, Math.round(f.len / b.bayW));
          const face = { b, vol, fi, n: f.n, a: f.a, t: f.t, len: f.len, nBays, rect: null, geo: g.geo, verts: [] };
          b.faces.push(face);
          // the ground floor stops at the shopfronts: piers beside them, a band over them, the windows from the next floor up
          const parts = [], shops = vol.y0 === 0 && b.units ? b.units.filter(q => q.f === fi).sort((p, q) => p.u0 - q.u0) : [];
          if (!shops.length) parts.push([0, vol.y0, f.len, vol.y1, nBays]);
          else { let at = 0; for (const q of shops) { if (q.u0 > at + 0.01) parts.push([at, 0, q.u0, b.shopH, 0]); at = q.u1; } if (f.len > at + 0.01) parts.push([at, 0, f.len, b.shopH, 0]); parts.push([0, b.shopH, f.len, b.groundH, 0], [0, b.groundH, f.len, vol.y1, nBays]); }
          for (const [ua, ya, ub, yb, bays] of parts) { const base = g.pos.length / 3; face.verts.push(base);
          for (const [uu, yy] of [[ua, ya], [ub, ya], [ub, yb], [ua, yb]]) {
            g.pos.push(f.a[0] + f.t[0] * uu, b.base + yy, f.a[1] + f.t[1] * uu);
            g.nor.push(...f.n);
            g.fuv.push(uu, yy, f.len, bays);
            // damage-map origin for this face, texel of (u = 0, v = 0 of the building): none until it is hit
            g.fid.push(b.index, fi, -1e5, 0);
          }
          g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); }
        });
        // roof of this volume
        const ry = b.base + (vol.last ? vol.y1 - b.parapet + 0.25 : vol.y1);
        const rb = roof.pos.length / 3; (b.roofV || (b.roofV = [])).push([rb, vol.last ? 20 : 4, ry]);
        roof.pos.push(b.x - hw, ry, b.z + hd, b.x + hw, ry, b.z + hd, b.x + hw, ry, b.z - hd, b.x - hw, ry, b.z - hd);
        roof.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
        roof.uv.push(0, 0, vol.w, 0, vol.w, vol.d, 0, vol.d);
        roof.idx.push(rb, rb + 1, rb + 2, rb, rb + 2, rb + 3);
        if (vol.last && b.spec.roof) b.roofV[b.roofV.length - 1][1] = 4;
        else if (vol.last) {
          this._parapet(b, vol, g);
          const t = 0.3, y = b.base + vol.y1;
          for (const [ax, az, bx, bz] of [[-hw, hd - t, hw, hd], [-hw, -hd, hw, -hd + t], [-hw, -hd + t, -hw + t, hd - t], [hw - t, -hd + t, hw, hd - t]]) {
            const cb = roof.pos.length / 3;
            roof.pos.push(b.x + ax, y, b.z + bz, b.x + bx, y, b.z + bz, b.x + bx, y, b.z + az, b.x + ax, y, b.z + az);
            roof.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
            roof.uv.push(ax, az, bx, az, bx, bz, ax, bz);
            roof.idx.push(cb, cb + 1, cb + 2, cb, cb + 2, cb + 3);
          }
        }
      }
    }
    const env = {
      ...this.env, paramTex: this.paramTex, damageTex: this.damageTex, damageSize: this.damageSize,
    };
    const mats = {}; this._given = []; this.rows = new Uint8Array(this.max);
    for (const g of chunks.values()) {
      const wall = g.wall, geo = g.geo;
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
      geo.setAttribute('fuv', new THREE.Float32BufferAttribute(g.fuv, 4));
      geo.setAttribute('fid', new THREE.Float32BufferAttribute(g.fid, 4));
      geo.setIndex(g.idx);
      const mesh = new THREE.Mesh(geo, mats[wall] || (mats[wall] = createFacadeMaterial(env, wall, STRUCTURED.has(wall))));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = 'facade:' + wall;
      scene.add(mesh);
      this.meshes.push(mesh);
    }
    this.wallMat = {}; this.matEnv = env;
    for (const roof of roofs.values()) {
    const rgeo = roof.geo;
    rgeo.setAttribute('position', new THREE.Float32BufferAttribute(roof.pos, 3));
    rgeo.setAttribute('normal', new THREE.Float32BufferAttribute(roof.nor, 3));
    rgeo.setAttribute('uv', new THREE.Float32BufferAttribute(roof.uv, 2));
    rgeo.setIndex(roof.idx);
    const rmesh = new THREE.Mesh(rgeo, roofMaterial);
    rmesh.castShadow = rmesh.receiveShadow = true;
    rmesh.name = 'roofs';
    scene.add(rmesh);
    this.meshes.push(rmesh); }
    this.damageTex.needsUpdate = true;
  }

  // ---- damage ----
  // The wall face of a building volume that looks along (nx, nz).
  faceOf(building, vol, nx, nz) {
    const fi = Math.abs(nz) > Math.abs(nx) ? (nz > 0 ? 0 : 2) : (nx > 0 ? 1 : 3);
    for (const f of building.faces) if (f.vol === vol && f.fi === fi) return f;
    return null;
  }

  // Crater in a wall face. u: metres along the face, y: metres above the building's base.
  // radius: metres; depth: metres at the centre (about 0.05 breaks glass, 0.35 and more is a hole).
  damageFace(face, u, y, radius, depth, shatterRadius = 0) {
    const r = this._rect(face), S = this.damageSize, D = this.damage; if (!r) return 0; if (depth > 0.15) this.show(face.b);
    const cx = r.x + u / DAMAGE_TEXEL, cy = r.y + (y - face.vol.y0) / DAMAGE_TEXEL;
    const R = Math.max(radius, shatterRadius) / DAMAGE_TEXEL + 1;
    const x0 = Math.max(r.x, Math.floor(cx - R)), x1 = Math.min(r.x + r.w - 1, Math.ceil(cx + R));
    const y0 = Math.max(r.y, Math.floor(cy - R)), y1 = Math.min(r.y + r.h - 1, Math.ceil(cy + R));
    if (x1 < x0 || y1 < y0) return 0;
    let changed = 0;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const d = Math.hypot(tx - cx, ty - cy) * DAMAGE_TEXEL;
      let v = 0;
      if (d < radius) { const t = 1 - d / radius; v = depth * t * t * (3 - 2 * t) * 1.6; }
      if (shatterRadius > 0 && d < shatterRadius) v = Math.max(v, 0.06);
      const q = Math.min(255, Math.round(v / DAMAGE_DEPTH));
      const i = ty * S + tx;
      if (q > D[i]) { D[i] = q; changed++; }
    }
    if (changed) {
      this._touch(x0, y0, x1, y1); face.hurt = (face.hurt || 0) + changed;
      face.b.damaged = (face.b.damaged || 0) + changed;
    }
    return changed;
  }

  // Damage where a world point meets a building box (from Solids): finds the face from the surface normal.
  damageAt(box, x, y, z, nx, nz, radius, depth, shatterRadius = 0) {
    const ref = box && box.ref;
    if (!ref || ref.type !== 'building') return null;
    if (box.rim && (x - ref.b.x) * nx + (z - ref.b.z) * nz < 0) return null;          /* the inside of a parapet is not a wall of the house */
    const face = this.faceOf(ref.b, ref.vol, nx, nz);
    if (!face) return null;
    const u = (x - face.a[0]) * face.t[0] + (z - face.a[1]) * face.t[1];
    this.damageFace(face, u, y - ref.b.base, radius, depth, shatterRadius);
    return face;
  }

  // Sends changed tiles of the damage map to the GPU (a few per frame at most).
  flushDamage(renderer, maxTiles = 12) {
    uploadRows(renderer, this.paramTex, this.rows); const S = this.damageSize, D = this.damage, P = this._patch;
    for (let n = 0; n < maxTiles && this._dirty.length; n++) {
      const k = this._dirty.shift();
      this._dirtySet.delete(k);
      const px = (k % 4096) * PATCH, py = Math.floor(k / 4096) * PATCH;
      for (let y = 0; y < PATCH; y++) P.set(D.subarray((py + y) * S + px, (py + y) * S + px + PATCH), y * PATCH);
      this._patchTex.needsUpdate = true;
      this._patchPos.set(px, py);
      renderer.copyTextureToTexture(this._patchTex, this.damageTex, null, this._patchPos);
    }
  }

  // What is behind the walls: floor slabs and a service core, seen through holes. A building gets them when it is
  // first holed (show), nobody can see them before.
  buildStructure(scene) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x9a968e, roughness: 0.92, emissive: 0x23211e });
    const slabMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 6000);
    slabMesh.count = 0;
    slabMesh.frustumCulled = false;
    slabMesh.receiveShadow = true;
    slabMesh.name = 'structure';
    scene.add(slabMesh);
    this.structure = slabMesh;
  }
  show(b) {
    const slabMesh = this.structure; if (b.slabs || !slabMesh || slabMesh.count + b.floors + 2 > 6000) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const i0 = slabMesh.count; let i = i0;
    {
      for (let f = 0; f <= b.floors; f++) {
        const y = b.base + b.groundH + f * b.floorH;
        let vol = b.volumes[0];
        for (const v of b.volumes) if (y - b.base > v.y0 + 0.01 && y - b.base <= v.y1 + 0.01) vol = v;
        s.set(vol.w - 0.9, 0.34, vol.d - 0.9); p.set(b.x, y - 0.17, b.z);
        (b.slabs || (b.slabs = [])).push({ i, y }); slabMesh.setMatrixAt(i++, m.compose(p, q, s));
      }
      const top = b.volumes[b.volumes.length - 1];
      { const lo = b.units ? b.shopH + 0.1 : 0, hi = b.bodyH - 0.25; s.set(Math.min(top.w, b.w * 0.42), hi - lo, Math.min(top.d, b.d * 0.42)); p.set(b.x, b.base + (lo + hi) / 2, b.z); }
      b.core = { i }; slabMesh.setMatrixAt(i++, m.compose(p, q, s));
    }
    slabMesh.count = i; slabMesh.instanceMatrix.addUpdateRange(i0 * 16, (i - i0) * 16);
    slabMesh.instanceMatrix.needsUpdate = true;
  }

  // Inner faces of the parapet (the outer faces are the top band of the wall quads).
  _parapet(b, vol, g) {
    const t = 0.3, hw = vol.w / 2 - t, hd = vol.d / 2 - t;
    const y0 = vol.y1 - b.parapet + 0.25, y1 = vol.y1;
    const F = [
      { n: [0, 0, -1], a: [b.x + hw, b.z + hd], tt: [-1, 0], len: hw * 2 },
      { n: [-1, 0, 0], a: [b.x + hw, b.z - hd], tt: [0, 1], len: hd * 2 },
      { n: [0, 0, 1], a: [b.x - hw, b.z - hd], tt: [1, 0], len: hw * 2 },
      { n: [1, 0, 0], a: [b.x - hw, b.z + hd], tt: [0, -1], len: hd * 2 },
    ];
    for (const f of F) {
      const base = g.pos.length / 3;
      for (const [uu, yy] of [[0, y0], [f.len, y0], [f.len, y1], [0, y1]]) {
        g.pos.push(f.a[0] + f.tt[0] * uu, b.base + yy, f.a[1] + f.tt[1] * uu);
        g.nor.push(...f.n);
        g.fuv.push(uu, yy, f.len, 1);
        g.fid.push(b.index, 5, 0, 0);
      }
      g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
}
