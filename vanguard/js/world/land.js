// The land the city stands on: flat under the street grid, a bay to the west where the sun goes down, hills
// inland and across the water, a seawall and promenade along the waterfront, and grass for the park blocks.
import * as THREE from 'three/webgpu';
import {
  texture, uv, float, vec2, vec3, vec4, positionWorld, cameraPosition, normalize, reflect, dot, max, min, mix, pow, abs, length,
  smoothstep, clamp, uniform, positionLocal, sin, fract, step, normalWorld, exp, attribute, time,
} from 'three/tsl';
import { untile, untileNormal } from '../gfx/textures.js';
import { CURB_H } from './ground.js';
import { northCoast, northBed, northHeight, northDist, streets, WALL_X, SITE, knoll, KNOLL } from './northland.js';

export const WATER_Y = -1.6;
const PROM = 16;                 // width of the waterfront promenade

function hash(ix, iz) { let h = (ix * 374761393 + iz * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function fbm(x, z, oct = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); a *= 0.5; f *= 2.03; } return s; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Land {
  // city: result of buildCity (needs xs, zs, shoreX, bounds)
  constructor(env, city) {
    this.env = env; this.city = city;
    const b = city.bounds;
    this.flat = { x0: b.x0, x1: b.x1 + 170, z0: b.z0 - 430, z1: b.z1 + 950 };       // level ground: the grid, the roads that run out of it, the airport to the south
    this.heightAt = this.heightAt.bind(this);
  }

  // coast line: straight along the seawall beside the city, wandering away from it north and south
  coastX(z) {
    const b = this.city.bounds, out = Math.max(0, Math.max(b.z0 - z, z - b.z1));
    let x = this.city.shoreX + sstep(0, 900, out) * (fbm(z / 700, 3.7, 3) - 0.35) * 900; const a = z - b.z1; if (z < -1040) x = northCoast(z, x);
    return x + (-930 - x) * sstep(330, 520, a) * sstep(1060, 900, a);                 // the runway stands on made ground in the bay
  }

  // Height of the ground as it is drawn: between the corners of the terrain mesh, so feet and trees stand on what is seen.
  meshAt(x, z) {
    const A = this._ax, Z = this._az; if (!A) return this.heightAt(x, z); const n = A.length - 1, m = Z.length - 1, H = this._hh; if (x <= A[0] || x >= A[n] || z <= Z[0] || z >= Z[m]) return this.heightAt(x, z);
    const f = (L, v, b) => { let a = 0; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= v) a = m; else b = m; } return a; }, i = f(A, x, n), j = f(Z, z, m), u = (x - A[i]) / (A[i + 1] - A[i]), v = (z - Z[j]) / (Z[j + 1] - Z[j]), w = n + 1;
    const a = H[j * w + i], b = H[j * w + i + 1], c = H[(j + 1) * w + i], d = H[(j + 1) * w + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  // Where the ground is open (SITE.holes) the big cells are taken out and laid again in squares of a metre, without the hole.
  _holes(g, X, Z, mat, scene) {
    const n = X.length, P = g.attributes.normal, H = SITE.holes, out = new Set(), pos = [], nor = [], idx = [], cut = (a, b) => { const L = [a]; for (let v = Math.floor(a) + 1; v < b - 1e-3; v++) if (v > a + 1e-3) L.push(v); L.push(b); return L; };
    for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { if (!H.some(h => X[i] < h[2] && X[i + 1] > h[0] && Z[j] < h[3] && Z[j + 1] > h[1])) continue; out.add(j * (n - 1) + i); const xs = cut(X[i], X[i + 1]), zs = cut(Z[j], Z[j + 1]), base = pos.length / 3, a = j * n + i;
      for (const z of zs) for (const x of xs) { const u = (x - X[i]) / (X[i + 1] - X[i]), v = (z - Z[j]) / (Z[j + 1] - Z[j]), e = 1e-4; pos.push(x, this.meshAt(Math.min(x, X[i + 1] - e), Math.min(z, Z[j + 1] - e)), z); for (const k of ['getX', 'getY', 'getZ']) nor.push((P[k](a) * (1 - u) + P[k](a + 1) * u) * (1 - v) + (P[k](a + n) * (1 - u) + P[k](a + n + 1) * u) * v); }
      for (let q = 0; q < zs.length - 1; q++) for (let p = 0; p < xs.length - 1; p++) { const cx = (xs[p] + xs[p + 1]) / 2, cz = (zs[q] + zs[q + 1]) / 2; if (H.some(h => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3])) continue; const o = base + q * xs.length + p, w = xs.length; idx.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); } }
    const I = g.index.array, keep = []; for (let t = 0; t < I.length; t += 6) if (!out.has(t / 6)) for (let k = 0; k < 6; k++) keep.push(I[t + k]); g.setIndex(keep);
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); s.setIndex(idx); const m = new THREE.Mesh(s, mat); m.receiveShadow = true; m.name = 'terrain by the silos'; scene.add(m);
  }

  // Height of the ground. 0 on the city's level ground; negative in the bay (the sea bed).
  heightAt(x, z) {
    const f = this.flat;
    const cx = this.coastX(z);
    if (x < cx) {
      const d = cx - x;
      // the far shore of the bay: low headlands rising to hills
      const farShore = sstep(3600, 5200, d + (fbm(z / 1300, 9.1, 3) - 0.5) * 1500);
      const bed = -4 - Math.min(14, d * 0.05);
      const rx = (x + 2560) / 620, rz = (z + 533) / 980, r = Math.hypot(rx, rz) + (fbm(x / 420, z / 420, 3) - 0.5) * 0.5, head = sstep(1.0, 0.86, r) * 30 + sstep(0.86, 0.1, r) * (60 + fbm(x / 300 + 9, z / 300, 4) * 190);        // Wren Head, where the bridge lands
      const sea = Math.max(bed + farShore * (22 + fbm(x / 1100, z / 1100, 5) * 620 * sstep(3600, 6500, d)), bed + head * 1.12); return z < -1290 ? Math.max(sea, northBed(x, z, d, bed + farShore * 0, fbm)) : sea;
    }
    if (x <= f.x1 && z >= f.z0 && z <= f.z1) return Math.max(0, knoll(x, z, fbm));
    const c = this._country(x, z, cx); if (z < f.z0) { const n = northHeight(x, z, cx, c, fbm); if (n !== null) return n; } return c;
  }
  _country(x, z, cx) {
    const f = this.flat;
    const dx = Math.max(0, x - f.x1), dz = Math.max(0, Math.max(f.z0 - z, z - f.z1)), d = z < f.z0 ? northDist(x, z, Math.hypot(dx, dz)) : Math.hypot(dx, dz);
    const shore = sstep(0, 160, x - cx);                                               // land comes down to the water at the coast
    const roll = sstep(0, 500, d) * (fbm(x / 260, z / 260, 4) - 0.4) * 26;
    const hills = sstep(500, 3200, d) * Math.pow(fbm(x / 1500 + 4.2, z / 1500 - 1.7, 5), 1.6) * 900;
    const east = sstep(0, 1050, dx) * (0.3 + 1.15 * fbm(x / 620 + 7.3, z / 620 + 2.1, 4)) * 235 * sstep(2600, 1700, Math.abs(z + 60));        // Sable Hills, close behind the houses
    return Math.max(0, roll) * shore + Math.max(hills, east) * shore + 0.4 * shore + (shore - 1) * 3;      // no hollows inland: only the coast goes below the water line
  }

  build(scene) {
    const { tex, sky, sunIrradiance, skyAmbient } = this.env, city = this.city, b = city.bounds;
    // ---- terrain: one big height field, finer near the city ----
    const N = 400, half = 9000;
    // warp the regular grid so cells are small near the middle and large far out
    const warp = t => { const s = t * 2; return Math.sign(s) * (0.3 * Math.abs(s) + 0.7 * Math.pow(Math.abs(s), 3.6)) * half; };
    /* the lines of the old grid stay where they are; extra ones go in between for the beach, the islands and the hill of the north */
    const lines = more => { const L = Array.from({ length: N + 1 }, (_, i) => warp(i / N - 0.5)); for (const [a, e, s] of more) for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1]; if (q <= a || p >= e || q - p < s * 1.5) continue; const n = Math.round((q - p) / s), add = []; for (let k = 1; k < n; k++) add.push(p + (q - p) * k / n); L.splice(i + 1, 0, ...add); i += add.length; } return Float64Array.from(L); };
    const X = this._ax = lines([[-290, -56, 9], [-1420, -780, 15], [936, 1220, 12], [300, 630, 10]]), Z = this._az = lines([[-1270, -886, 10], [-2580, -2010, 14], [-3140, -2580, 26]]); this._hh = new Float32Array(X.length * Z.length);
    const g = new THREE.PlaneGeometry(1, 1, X.length - 1, Z.length - 1); g.rotateX(-Math.PI / 2); const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = X[i % X.length], z = Z[Math.floor(i / X.length)];
      const inCity = x > b.x0 - 30 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2 || streets(x, z);
      let h = this.heightAt(x, z);
      if (inCity) h = x < city.shoreX + 70 ? -7 : -0.3;                                // under the streets, and the bed under the promenade
      else if (h === 0) h = -0.06;
      pos.setXYZ(i, x, h, z); this._hh[i] = inCity ? 0 : h;
    }
    g.computeVertexNormals();
    const land = tex.set('terrain'), grass = tex.set('grass'), noise = tex.noise;
    const wp = positionWorld.xz, dist = length(positionWorld.sub(cameraPosition));
    const macro = texture(noise, wp.mul(0.00037)), mid = texture(noise, wp.mul(0.0041));
    const near = untile(grass.c, wp.mul(0.11), noise).rgb;
    // far away the photo texture only gives grain; the colours come from broad noise so no tile or pale patch shows
    const grain = dot(untile(land.c, wp.mul(0.012), noise, 0.11).rgb, vec3(0.3, 0.5, 0.2)).mul(2.4).clamp(0.55, 1.35);
    const far = mix(vec3(0.105, 0.125, 0.05), vec3(0.2, 0.19, 0.09), macro.g).mul(grain);
    const slope = float(1).sub(normalWorld.y);
    const rock = vec3(0.23, 0.2, 0.17).mul(mix(0.7, 1.2, mid.b));
    const dry = vec3(0.3, 0.24, 0.12);                                                  // late-summer grass
    let col = mix(near, far, smoothstep(40, 260, dist));
    col = mix(col, dry.mul(mix(0.7, 1.2, mid.r)), smoothstep(0.4, 0.75, macro.r).mul(0.5));
    col = mix(col, vec3(0.07, 0.11, 0.05).mul(mix(0.6, 1.3, mid.g)), smoothstep(0.5, 0.72, macro.b).mul(smoothstep(30, 200, positionWorld.y)).mul(0.8));   // woods on the hills
    /* the hill between the cities is kept green */
    { const k = smoothstep(1.35, 0.55, length(vec2(abs(wp.x.sub(KNOLL.x)).sub(KNOLL.flat).max(0).div(KNOLL.ax), abs(wp.y.sub(KNOLL.z)).sub(KNOLL.flat).max(0).div(KNOLL.az)))), lum = mix(dot(near, vec3(0.3, 0.55, 0.15)).mul(3.4), grain, smoothstep(40, 260, dist)), g = mix(vec3(0.095, 0.142, 0.038), vec3(0.16, 0.185, 0.062), mid.r); col = mix(col, g.mul(lum.clamp(0.35, 1.7)), k.mul(mix(0.72, 0.92, mid.g))); }
    col = mix(col, rock, smoothstep(0.16, 0.34, slope));
    /* the beach and the shores of the islands: dry sand down to the wet sand of the waterline */
    { const bk = smoothstep(-1300, -1430, wp.y).mul(smoothstep(-2620, -2450, wp.y)).mul(smoothstep(WALL_X + 3, WALL_X - 3, wp.x)).mul(step(-420, wp.x)), ik = smoothstep(-600, -700, wp.x).mul(smoothstep(-1480, -1540, wp.y)).mul(smoothstep(-2500, -2440, wp.y)).mul(smoothstep(-1560, -1500, wp.x)).mul(smoothstep(2.2, 0.9, positionWorld.y.add(mid.r.sub(0.5).mul(2))));
      const rip = sin(wp.x.mul(2.1).add(texture(noise, wp.mul(0.03)).r.mul(9))).mul(0.5).add(0.5), dry2 = vec3(0.55, 0.46, 0.32).mul(mix(0.86, 1.1, mid.g)).mul(mix(1, 0.93, rip.mul(smoothstep(60, 15, dist)))).mul(mix(0.94, 1.05, texture(noise, wp.mul(0.7)).r)), wetS = vec3(0.24, 0.19, 0.125);
      col = mix(col, mix(wetS, dry2, smoothstep(-1.5, -1.12, positionWorld.y)), max(bk, ik)); }
    if (false) {
      const gx = abs(fract(wp.x.sub(city.xs[0]).div(city.blockW).add(0.5)).sub(0.5)).mul(city.blockW), gz = abs(fract(wp.y.sub(city.zs[0]).div(city.blockD).add(0.5)).sub(0.5)).mul(city.blockD);
      const road = max(smoothstep(7.6, 7.0, gx), smoothstep(5.2, 4.6, gz));
      const walk = max(smoothstep(11.5, 10.9, gx), smoothstep(8.4, 7.8, gz)).sub(road).max(0);
      const ox = max(max(float(b.x0).sub(wp.x), wp.x.sub(b.x1)), 0), oz = max(max(float(b.z0).sub(wp.y), wp.y.sub(b.z1)), 0);
      const out = length(vec2(ox, oz));
      const zone = smoothstep(1500, 1100, out).mul(step(positionWorld.y, 30)).mul(step(-0.2, positionWorld.y)).mul(smoothstep(0.1, 0.02, slope));
      const tar = vec3(0.075, 0.076, 0.08).mul(mix(0.8, 1.15, mid.r));
      col = mix(col, vec3(0.3, 0.29, 0.27).mul(mix(0.85, 1.1, mid.g)), walk.mul(zone));
      col = mix(col, tar, road.mul(zone));
    }
    // sea bed and shore: wet sand and stones, with moving caustic light in the shallows
    const depth = float(WATER_Y).sub(positionWorld.y);
    const sand = vec3(0.3, 0.26, 0.19).mul(mix(0.6, 1.1, mid.r));
    col = mix(col, sand, smoothstep(-1.2, 0.2, depth));
    const tm = time.mul(0.6);
    const c1 = texture(noise, wp.mul(0.09).add(vec2(tm.mul(0.03), tm.mul(0.021)))).r, c2 = texture(noise, wp.mul(0.13).sub(vec2(tm.mul(0.025), tm.mul(-0.017)))).g;
    const ca = pow(float(1).sub(abs(c1.sub(c2)).mul(2.2)).clamp(0, 1), 9.0);
    this.causticK = uniform(1);
    const caustic = ca.mul(smoothstep(0.0, 0.6, depth)).mul(smoothstep(9.0, 1.0, depth)).mul(this.causticK);
    const mat = new THREE.MeshStandardNodeMaterial();
    mat.colorNode = vec4(col.mul(mix(1.0, 0.55, smoothstep(0.0, 4.0, depth))), 1);
    mat.emissiveNode = sunIrradiance.mul(sand).mul(caustic).mul(0.16);
    mat.roughnessNode = float(0.94);
    mat.metalnessNode = float(0);
    /* from far off the bed of the sea would show through the water (the depth of a pixel is metres there): it sinks with distance */ mat.positionNode = positionLocal.sub(vec3(0, smoothstep(-0.6, -2.5, positionLocal.y).mul(length(positionLocal.sub(cameraPosition)).sub(500).max(0)).mul(0.03), 0));
    const mesh = this.terrain = new THREE.Mesh(g, mat); this._holes(g, X, Z, mat, scene);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'terrain';
    scene.add(mesh);

    // ---- water ----
    {
      const wg = new THREE.PlaneGeometry(1, 1, 1, 1); wg.rotateX(-Math.PI / 2);
      const wm = new THREE.MeshBasicNodeMaterial(); wm.side = THREE.DoubleSide;          /* it has an underside too: he dives */
      const t = time;
      const lay = (scale, vx, vz, ch) => {
        const p = wp.mul(scale).add(vec2(t.mul(vx), t.mul(vz))), e = 0.012;
        const h0 = texture(noise, p)[ch], hx = texture(noise, p.add(vec2(e, 0)))[ch], hz = texture(noise, p.add(vec2(0, e)))[ch];
        return vec2(hx.sub(h0), hz.sub(h0));
      };
      const calm = float(1).div(float(1).add(dist.mul(0.0035)));                         // waves flatten with distance, or the far water turns to noise
      const grad = lay(0.021, 0.008, 0.005, 'r').mul(3.2).add(lay(0.067, -0.016, 0.011, 'g').mul(1.6)).add(lay(0.19, 0.03, -0.022, 'b').mul(0.7).mul(calm)).mul(calm.mul(0.75).add(0.25));
      const Nw = normalize(vec3(grad.x.negate().mul(2.4), 1, grad.y.negate().mul(2.4)));
      const V = normalize(cameraPosition.sub(positionWorld));
      const R0 = reflect(V.negate(), Nw), R = normalize(vec3(R0.x, abs(R0.y).add(0.02), R0.z));
      const fres = float(0.02).add(pow(float(1).sub(max(dot(Nw, V), 0)), 5).mul(0.98));
      this.skyOnly = sky.radiance(R, false);
      this.reflectionNode = this.skyOnly;                                               // main.js may swap in a planar reflection
      const sd = max(dot(R, sky.sunDirU), 0);
      const glitter = sky.sunColorU.mul(pow(sd, 1400.0).mul(260).add(pow(sd, 180.0).mul(9)).add(pow(sd, 24.0).mul(0.5))).mul(sky.brightness);
      const body = vec3(0.016, 0.04, 0.045).mul(skyAmbient.mul(1.2).add(sunIrradiance.mul(0.12)));
      this._water = { wm, body, fres, glitter, Nw };
      this._setWaterColor();
      wm.polygonOffset = true; wm.polygonOffsetUnits = 7; wm.polygonOffsetFactor = 0.5;          /* from high up the flat beach wins over the sea, not the other way round */
      const water = this.water = new THREE.Mesh(wg, wm);
      water.scale.set(18300, 1, 18000); water.position.set(city.shoreX - 9000 + 230, WATER_Y, 0);          /* as far as the beach in the north; under the city it lies below the streets */
      water.frustumCulled = false; water.name = 'water'; water.renderOrder = 2;
      scene.add(water);
    }

    // ---- seawall and promenade ----
    {
      const x0 = city.shoreX, x1 = x0 + PROM, z0 = b.z0 - 60, z1 = b.z1 + 60, top = CURB_H;
      const pv = [], pn = [], pu = [], pi = [];
      const quad = (a, bq, c, d, n, uvs) => { const base = pv.length / 3; for (const p of [a, bq, c, d]) { pv.push(...p); pn.push(...n); } pu.push(...uvs); pi.push(base, base + 1, base + 2, base, base + 2, base + 3); };
      quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0], [0, 1, 0], [x0, z1, x1, z1, x1, z0, x0, z0]);
      quad([x0, -8, z0], [x0, -8, z1], [x0, top, z1], [x0, top, z0], [-1, 0, 0], [z0, -8, z1, -8, z1, top, z0, top]);
      quad([x0, -8, z1], [x1 + 40, -8, z1], [x1 + 40, top, z1], [x0, top, z1], [0, 0, 1], [x0, -8, x1 + 40, -8, x1 + 40, top, x0, top]);
      quad([x1 + 40, -8, z0], [x0, -8, z0], [x0, top, z0], [x1 + 40, top, z0], [0, 0, -1], [x1 + 40, -8, x0, -8, x0, top, x1 + 40, top]);
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); pg.setIndex(pi);
      const pl = tex.set('plaza'), cn = tex.set('concrete');
      const pm = new THREE.MeshStandardNodeMaterial();
      const isTop = step(0.5, normalWorld.y), puv = uv();
      const wet = smoothstep(WATER_Y + 1.3, WATER_Y + 0.1, positionWorld.y);          // tide line: dark, damp, a little green
      const wallCol = untile(cn.c, puv.mul(0.22), noise).rgb.mul(mix(vec3(1), vec3(0.42, 0.5, 0.4), wet));
      pm.colorNode = vec4(mix(wallCol, untile(pl.c, puv.mul(0.3), noise).rgb, isTop), 1);
      pm.roughnessNode = mix(texture(cn.arm, puv.mul(0.22)).g.mul(mix(1.0, 0.45, wet)), texture(pl.arm, puv.mul(0.3)).g, isTop);
      pm.metalnessNode = float(0);
      const prom = this.promenade = new THREE.Mesh(pg, pm);
      prom.receiveShadow = true; prom.castShadow = true; prom.name = 'promenade';
      scene.add(prom);
      this.promRect = { x0, x1, z0, z1, h: top };
    }

    // ---- park lawns ----
    {
      const pv = [], pu = [], pi = [];
      for (const blk of city.blocks) {
        if (!blk.park) continue;
        const m = 3.4, x0 = blk.x0 + m, x1 = blk.x1 - m, z0 = blk.z0 + m, z1 = blk.z1 - m, y = CURB_H + 0.03, base = pv.length / 3;
        pv.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0);
        pu.push(0, 1, 1, 1, 1, 0, 0, 0);
        pi.push(base, base + 1, base + 2, base, base + 2, base + 3);
        blk.lawn = { x0, x1, z0, z1 };
      }
      if (pv.length) {
        const lg = new THREE.BufferGeometry();
        lg.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); lg.setIndex(pi); lg.computeVertexNormals();
        const lm = new THREE.MeshStandardNodeMaterial();
        const q = uv();
        // paths: a loop inside the edge and two crossing walks, with soft worn edges
        const e = min(min(q.x, float(1).sub(q.x)).mul(96), min(q.y, float(1).sub(q.y)).mul(64));        // metres from the lawn edge (lawn is about 96 x 64)
        const wob = texture(noise, wp.mul(0.05)).r.sub(0.5).mul(0.5);
        const loop = smoothstep(1.5, 1.1, abs(e.sub(5.5)).add(wob));
        const cross = max(smoothstep(1.3, 0.9, abs(q.x.sub(0.5)).mul(96).add(wob)), smoothstep(1.3, 0.9, abs(q.y.sub(0.5)).mul(64).add(wob)));
        const path = max(loop, cross);
        // kept grass: the photographed ground gives the texture, the colour is that of a mown lawn
        const gph = untile(grass.c, wp.mul(0.16), noise).rgb, glum = dot(gph, vec3(0.3, 0.6, 0.1)), stripe = step(0.5, fract(wp.x.add(wp.y).mul(0.11)));
        const gcol = mix(vec3(0.035, 0.075, 0.016), vec3(0.16, 0.25, 0.06), smoothstep(0.0, 0.34, glum)).mul(mix(0.8, 1.15, texture(noise, wp.mul(0.013)).g)).mul(mix(0.94, 1.05, stripe));
        const worn = mix(gcol, vec3(0.3, 0.25, 0.15), smoothstep(0.62, 0.85, texture(noise, wp.mul(0.021)).b).mul(0.35));
        const gravel = vec3(0.52, 0.47, 0.39).mul(mix(0.8, 1.1, texture(noise, wp.mul(0.9)).r));
        lm.colorNode = vec4(mix(worn, gravel, path), 1);
        lm.roughnessNode = mix(texture(grass.arm, wp.mul(0.16)).g, float(0.9), path);
        lm.normalNode = untileNormal(grass.n, wp.mul(0.16), noise);
        lm.metalnessNode = float(0);
        const lawn = this.lawn = new THREE.Mesh(lg, lm); lawn.receiveShadow = true; lawn.name = 'lawn';
        scene.add(lawn);
      }
    }
  }

  // colour of the water surface, from whichever reflection is in use
  _setWaterColor() {
    const { wm, body, fres, glitter } = this._water;
    wm.colorNode = vec4(mix(body, this.reflectionNode, fres).add(glitter), 1);
    wm.needsUpdate = true;
  }
}
