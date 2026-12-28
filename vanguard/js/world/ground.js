// Streets and sidewalks. Roads are flat quads; the road shader paints everything on them: asphalt with tiling
// break-up, patches and tar seams, wheel-track polish, oil, lane lines, crosswalks, stop lines with worn paint,
// manhole covers and dirty gutters. Sidewalk blocks are raised slabs with a stone curb.
import { makeWet } from '../gfx/wet.js';
import * as THREE from 'three/webgpu';
import {
  attribute, texture, float, vec2, vec3, vec4, positionWorld, normalWorld, transformNormalToView,
  mix, step, smoothstep, clamp, floor, fract, min, max, abs, sin, dot, fwidth, length, select, pow,
} from 'three/tsl';
import { untile, untileNormal } from '../gfx/textures.js';

const hash21 = p => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));

export const CURB_H = 0.15;

export class Ground {
  constructor(env) {
    this.env = env;
    this.road = { pos: [], rd: [], rk: [], idx: [] };
    this.walk = { pos: [], nor: [], kind: [], blk: [], idx: [] };
  }

  // A straight road piece from (x0,z0) to (x1,z1) (axis-aligned), `half` = half the kerb-to-kerb width.
  // ends: [crosswalkAtStart, crosswalkAtEnd]
  addRoad(x0, z0, x1, z1, half, lanes, { parking = true, ends = [true, true], oneWay = false } = {}) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    const tx = dx / L, tz = dz / L;          // along
    const nx = -tz, nz = tx;                 // to the right of travel? (x,z) -> right-hand side is (-tz, tx) rotated; see below
    // corners: across = +half is on the right when looking along +s
    const rxn = tz * -1, rzn = tx;           // right = (−tz, tx) for a top-down x-right, z-down view
    const g = this.road, base = g.pos.length / 3;
    const seed = (Math.abs(x0 * 13.1 + z0 * 7.7 + x1 * 3.3 + z1 * 1.9) % 97);
    const flags = (parking ? 1 : 0) + (ends[0] ? 2 : 0) + (ends[1] ? 4 : 0) + (oneWay ? 8 : 0);
    for (const [s, a] of [[0, -half], [0, half], [L, half], [L, -half]]) {
      g.pos.push(x0 + tx * s + rxn * a, 0, z0 + tz * s + rzn * a);
      g.rd.push(a, s, half, L);
      g.rk.push(lanes, 0, flags, seed);
    }
    g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // An intersection square (plain asphalt).
  addIntersection(cx, cz, hx, hz) {
    const g = this.road, base = g.pos.length / 3;
    const seed = (Math.abs(cx * 5.3 + cz * 9.1) % 97);
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      g.pos.push(cx + sx * hx, 0, cz + sz * hz);
      g.rd.push(sx * hx, (sz + 1) * hz, hx, hz * 2);
      g.rk.push(0, 1, 0, seed);
    }
    g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // A raised sidewalk block with rounded corners: rectangle (x0,z0)-(x1,z1), corner radius r.
  // rim: only a pavement this wide round the edge, nothing inside it (the big park brings its own ground).
  addBlock(x0, z0, x1, z1, r = 3.0, rim = 0) {
    const g = this.walk;
    const ring = [];
    const seg = 6;
    const corners = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]];
    for (const [cx, cz, k] of corners) {
      for (let i = 0; i <= seg; i++) {
        const a = (k + i / seg) * Math.PI / 2;
        ring.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
      }
    }
    const n = ring.length;
    // top: fan around the centre
    const base = g.pos.length / 3;
    if (rim) {
      for (const [x, z] of ring) for (const [a, b] of [[x, z], [Math.max(x0 + rim, Math.min(x1 - rim, x)), Math.max(z0 + rim, Math.min(z1 - rim, z))]]) { g.pos.push(a, CURB_H, b); g.nor.push(0, 1, 0); g.kind.push(0, 0); }
      for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; g.idx.push(a, a + 1, b, b, a + 1, b + 1); }
    } else {
    g.pos.push((x0 + x1) / 2, CURB_H, (z0 + z1) / 2); g.nor.push(0, 1, 0); g.kind.push(0, 9);
    for (const [x, z] of ring) { g.pos.push(x, CURB_H, z); g.nor.push(0, 1, 0); g.kind.push(0, 0); }
    for (let i = 0; i < n; i++) g.idx.push(base, base + 1 + ((i + 1) % n), base + 1 + i);
    }
    // curb face
    const cb = g.pos.length / 3;
    for (const [x, z, ox, oz] of ring) {
      g.pos.push(x, CURB_H, z, x, -0.02, z);
      g.nor.push(ox, 0, oz, ox, 0, oz);
      g.kind.push(1, 0, 1, 0);
    }
    for (let i = 0; i < n; i++) {
      const a = cb + i * 2, b = cb + ((i + 1) % n) * 2;
      g.idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    for (let i = g.blk.length / 4, m = g.pos.length / 3; i < m; i++) g.blk.push((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2);
    // the road goes on round the rounded corners
    const R = this.road;
    for (const [cx, cz, k] of corners) {
      const a0 = (k + 0.5) * Math.PI / 2, ox = cx + Math.sign(Math.cos(a0)) * r, oz = cz + Math.sign(Math.sin(a0)) * r, b0 = R.pos.length / 3; R.pos.push(ox, 0, oz); R.rd.push(0, 5, 20, 10); R.rk.push(0, 1, 0, 0);
      for (let i = 0; i <= seg; i++) { const a = (k + i / seg) * Math.PI / 2; R.pos.push(cx + Math.cos(a) * (r - 0.05), 0, cz + Math.sin(a) * (r - 0.05)); R.rd.push(0, 5, 20, 10); R.rk.push(0, 1, 0, 0); if (i) R.idx.push(b0, b0 + i, b0 + i + 1); }
    }
    return { x0, z0, x1, z1, r };
  }

  build(scene) {
    const { tex } = this.env;
    // ---------------- roads ----------------
    {
      const g = this.road;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      const nor = new Float32Array(g.pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('rd', new THREE.Float32BufferAttribute(g.rd, 4));
      geo.setAttribute('rk', new THREE.Float32BufferAttribute(g.rk, 4));
      geo.setIndex(g.idx);
      const mesh = new THREE.Mesh(geo, this._roadMaterial());
      mesh.receiveShadow = true;
      mesh.name = 'roads';
      scene.add(mesh);
      this.roadMesh = mesh;
    }
    // ---------------- sidewalks ----------------
    {
      const g = this.walk;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
      geo.setAttribute('kind', new THREE.Float32BufferAttribute(g.kind, 2));
      geo.setAttribute('blk', new THREE.Float32BufferAttribute(g.blk, 4));
      geo.setIndex(g.idx);
      const mesh = new THREE.Mesh(geo, this._walkMaterial());
      mesh.receiveShadow = true; mesh.castShadow = true;
      mesh.name = 'sidewalks';
      scene.add(mesh);
      this.walkMesh = mesh;
    }
  }

  _roadMaterial() {
    const { tex } = this.env;
    const as = tex.set('asphalt'), aer = tex.set('asphalt_aerial'), noise = tex.noise;
    const rd = attribute('rd', 'vec4'), rk = attribute('rk', 'vec4');
    const a = rd.x, s = rd.y, half = rd.z, L = rd.w;
    const lanes = floor(rk.x.add(0.5)), isInt = step(0.5, rk.y), flags = floor(rk.z.add(0.5)), seed = floor(rk.w.add(0.5));
    const hasParking = step(0.5, fract(flags.div(2)));
    const cwStart = step(0.5, fract(floor(flags.div(2)).div(2)));
    const cwEnd = step(0.5, fract(floor(flags.div(4)).div(2)));
    const wp = positionWorld.xz;
    const uv = wp.div(3.2);

    // base asphalt, large-scale variation from the aerial set, rectangular repair patches
    // cracks only here and there: elsewhere nothing is much darker than the asphalt round it
    const raw = untile(as.c, uv, noise).rgb, mean = texture(as.c, uv).level(5).rgb;
    const base = mix(max(raw, mean.mul(0.74)), raw, smoothstep(0.6, 0.78, texture(noise, wp.div(83)).b).mul(0.75));
    const arm = untile(as.arm, uv, noise);
    const nrm = untileNormal(as.n, uv, noise);
    const aerial = texture(aer.c, wp.div(46)).rgb;
    const macro = aerial.div(vec3(0.39, 0.375, 0.395)).clamp(0.55, 1.45);
    const pcell = floor(wp.div(vec2(9, 14)));
    const ph = hash21(pcell.add(seed));
    const pin = wp.div(vec2(9, 14)).fract();
    const patchMask = step(0.86, ph).mul(smoothstep(0.08, 0.1, pin.x)).mul(smoothstep(0.92, 0.9, pin.x)).mul(smoothstep(0.1, 0.12, pin.y)).mul(smoothstep(0.9, 0.88, pin.y));
    const n1 = texture(noise, wp.div(57)).r;
    const n2 = texture(noise, wp.div(11)).g;
    let col = base.mul(1.45).mul(mix(vec3(1), macro, 0.55)).mul(mix(0.9, 1.08, n1)).mul(mix(1.0, 0.72, patchMask));

    // lanes
    const park = hasParking.mul(2.3);
    const lw = half.sub(park).sub(0.25).div(max(lanes, 1));                    // lane width
    const aa = abs(a);
    const laneF = aa.div(lw);
    const inLanes = step(aa, lw.mul(lanes));
    // wheel tracks: two polished bands per lane; oil along the lane centre
    const lanePos = fract(laneF);
    const track = smoothstep(0.16, 0.0, abs(lanePos.sub(0.27))).add(smoothstep(0.16, 0.0, abs(lanePos.sub(0.73)))).mul(inLanes).mul(float(1).sub(isInt));
    const oil = smoothstep(0.14, 0.0, abs(lanePos.sub(0.5))).mul(inLanes).mul(smoothstep(0.35, 0.75, n2)).mul(float(1).sub(isInt));
    col = col.mul(float(1).add(track.mul(0.07))).mul(float(1).sub(oil.mul(0.3)));

    // paint
    const w = fwidth(a).add(fwidth(s)).mul(0.6).add(0.002);
    const line = (dist, halfW) => smoothstep(halfW.add(w), halfW.sub(w), abs(dist));
    const endClear = smoothstep(6.0, 6.3, s).mul(smoothstep(6.0, 6.3, L.sub(s)));
    const centre = line(aa.sub(0.16), float(0.06)).mul(endClear);                        // double yellow
    const dashOn = step(fract(s.div(12)), 0.25);
    const k = floor(laneF.add(0.5));
    const divider = line(aa.sub(k.mul(lw)), float(0.06)).mul(step(0.5, k)).mul(step(k, lanes.sub(0.5))).mul(dashOn).mul(endClear);
    const edge = line(aa.sub(lw.mul(lanes)), float(0.06)).mul(hasParking).mul(endClear);
    // crosswalks: bars along the road, across its whole width, at both ends
    const bar = step(fract(a.div(1.2).add(0.25)), 0.5).mul(step(aa, half.sub(0.35)));
    const cwA = step(0.9, s).mul(step(s, 3.9)).mul(cwStart);
    const cwB = step(0.9, L.sub(s)).mul(step(L.sub(s), 3.9)).mul(cwEnd);
    const cross = bar.mul(max(cwA, cwB));
    // stop lines on the incoming half
    const stopA = line(s.sub(5.2), float(0.25)).mul(step(a, -0.1)).mul(step(aa, lw.mul(lanes))).mul(cwStart);
    const stopB = line(L.sub(s).sub(5.2), float(0.25)).mul(step(0.1, a)).mul(step(aa, lw.mul(lanes))).mul(cwEnd);
    const white = max(max(divider, edge), max(cross, max(stopA, stopB))).mul(float(1).sub(isInt));
    const yellow = centre.mul(float(1).sub(isInt));
    // paint wears off: chipped by fine noise, thinner in the wheel tracks
    const chip = texture(noise, wp.div(1.7)).a;
    const chip2 = texture(noise, wp.div(0.43)).b;
    const wear = smoothstep(0.25, 0.62, chip.mul(0.6).add(chip2.mul(0.4)).add(track.mul(-0.2)).add(0.16));
    const paintA = max(white, yellow).mul(wear).mul(0.88);
    const paintCol = mix(vec3(0.62, 0.61, 0.58), vec3(0.66, 0.46, 0.09), yellow.div(max(max(white, yellow), 1e-3)));
    col = mix(col, paintCol.mul(mix(0.85, 1.0, chip2)), paintA);

    // manhole covers: one possible per 26 m of lane
    const mcell = vec2(floor(s.div(26)), step(0, a).mul(3).add(1));     // per stretch and per side of the road, not per lane
    const mh = hash21(mcell.add(seed.mul(1.7)));
    const mpos = vec2(floor(s.div(26)).add(0.3).add(mh.mul(0.4)).mul(26), mix(lw.mul(0.5), lw.mul(1.5), step(0.5, hash21(mcell.add(4.1)))));
    const md = length(vec2(s.sub(mpos.x), aa.sub(mpos.y)));
    const manhole = smoothstep(0.34, 0.325, md).mul(step(mh, 0.45)).mul(float(1).sub(isInt)).mul(endClear);
    const mring = smoothstep(0.03, 0.0, abs(md.sub(0.29))).mul(0.5).add(step(fract(md.mul(22)), 0.5).mul(0.25));
    col = mix(col, vec3(0.085, 0.08, 0.075).mul(float(1).add(mring)), manhole);

    // gutters: dirt and damp along the kerbs
    const gutter = smoothstep(half.sub(0.75), half.sub(0.05), aa).mul(float(1).sub(isInt));
    col = col.mul(float(1).sub(gutter.mul(mix(0.25, 0.5, n2))));

    const mat = new THREE.MeshStandardNodeMaterial();
    mat.colorNode = vec4(col, 1);
    mat.roughnessNode = clamp(arm.g.mul(mix(1.0, 0.86, track)).mul(mix(1, 0.8, oil)).mul(mix(1.0, 0.82, paintA)).mul(mix(1, 0.6, manhole)), 0.2, 1);
    mat.metalnessNode = manhole.mul(0.7);
    const flat = float(1).sub(max(paintA.mul(0.6), manhole.mul(0.8)));
    mat.normalNode = transformNormalToView(vec3(nrm.x.mul(flat), nrm.z, nrm.y.mul(flat).negate()).normalize());
    mat.aoNode = arm.r;
    makeWet(this.env, mat, vec3(nrm.x.mul(flat), nrm.z, nrm.y.mul(flat).negate()), 1);
    return mat;
  }

  _walkMaterial() {
    const { tex } = this.env;
    const sw = tex.set('sidewalk'), noise = tex.noise;
    const kind = attribute('kind', 'vec2');
    const isCurb = step(0.5, kind.x);
    const wp = positionWorld.xz;
    const uv = wp.div(2.6);
    const c = texture(sw.c, uv).rgb;
    const arm = texture(sw.arm, uv);
    const n = texture(sw.n, uv).xyz.mul(2).sub(1);
    const n1 = texture(noise, wp.div(23)).r;
    const n2 = texture(noise, wp.div(3.1)).g;
    const gum = smoothstep(0.78, 0.82, texture(noise, wp.div(0.9)).a).mul(smoothstep(0.55, 0.75, n2)).mul(0.5);
    const stain = smoothstep(0.55, 0.9, texture(noise, wp.div(7)).b).mul(0.22);
    // city concrete: paler and greyer than the photographed slabs
    const conc = mix(c, vec3(1.0, 0.965, 0.9).mul(dot(c, vec3(0.3, 0.6, 0.1))), 0.72).mul(1.42);
    let col = conc.mul(mix(0.86, 1.1, n1)).mul(float(1).sub(stain)).mul(float(1).sub(gum));
    // yellow studded plates where the crosswalks meet the kerb
    const bk = attribute('blk', 'vec4'), q = bk.zw.sub(abs(wp.sub(bk.xy))), cq = vec2(3).sub(q), inside = select(cq.x.greaterThan(0).and(cq.y.greaterThan(0)), float(3).sub(length(cq)), min(q.x, q.y));
    const across = step(0.95, max(q.x, q.y).min(9)).mul(step(max(q.x, q.y), 3.85)).mul(step(0.9, max(q.x, q.y).sub(min(q.x, q.y)))), pad = step(0.32, inside).mul(step(inside, 0.95)).mul(across).mul(float(1).sub(isCurb));
    const stud = smoothstep(0.022, 0.016, length(fract(wp.div(0.075)).sub(0.5).mul(0.075))), padFar = smoothstep(0.02, 0.05, fwidth(wp.x).add(fwidth(wp.y)));
    col = mix(col, vec3(0.5, 0.33, 0.055).mul(mix(0.6, 1.0, n2)).mul(mix(mix(0.78, 1.16, stud), float(0.9), padFar)), pad.mul(0.92));
    // curb: pale stone with a dirty lower edge
    const curbCol = vec3(0.47, 0.45, 0.42).mul(mix(0.8, 1.05, n2)).mul(mix(0.55, 1.0, smoothstep(0.0, 0.12, positionWorld.y)));
    col = mix(col, curbCol, isCurb);
    const mat = new THREE.MeshStandardNodeMaterial();
    mat.colorNode = vec4(col, 1);
    mat.roughnessNode = mix(arm.g, 0.8, isCurb);
    mat.metalnessNode = float(0);
    const up = vec3(n.x, n.z, n.y.negate()).normalize();
    mat.normalNode = transformNormalToView(mix(up, normalWorld, isCurb).normalize());
    mat.aoNode = mix(arm.r, 1, isCurb);
    makeWet(this.env, mat, up, 0.72, step(0.5, normalWorld.y));
    return mat;
  }
}
