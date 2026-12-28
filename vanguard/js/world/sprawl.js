// The outskirts: low-rise blocks, warehouses and houses that carry the street grid out of downtown and thin out
// into the hills. Thousands of simple instanced boxes with a procedural wall (windows by floor and bay) and roof.
// They are solid (he cannot fly through them) but are not part of the destruction system.
import * as THREE from 'three/webgpu';
import { float, vec2, vec3, vec4, positionWorld, positionLocal, normalWorld, normalLocal, texture, mix, step, smoothstep, fract, floor, abs, max, sin, dot, instancedBufferAttribute, cameraPosition, length } from 'three/tsl';
import { AVE_HALF, ST_HALF } from './city.js';

// wall tones (linear): brick reds, sandstone, concrete greys, painted render
const TONES = [[0.26, 0.2, 0.16], [0.22, 0.1, 0.075], [0.3, 0.27, 0.22], [0.17, 0.165, 0.16], [0.33, 0.28, 0.19], [0.15, 0.13, 0.115], [0.27, 0.14, 0.1], [0.34, 0.33, 0.3]];

export function buildSprawl(env, city, land, rng, solids, { reach = 1500, max: cap = 7000 } = {}) {
  const { blockW, blockD, xs, zs, bounds } = city;
  const list = [];
  const i0 = -Math.ceil(reach / blockW), i1 = xs.length - 1 + Math.ceil(reach / blockW);
  const j0 = -Math.ceil(reach / blockD), j1 = zs.length - 1 + Math.ceil(reach / blockD);
  const ax = i => xs[0] + i * blockW, sz = j => zs[0] + j * blockD;
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
    if (i >= 0 && i < xs.length - 1 && j >= 0 && j < zs.length - 1) continue;          // downtown itself
    const x0 = ax(i) + AVE_HALF + 3, x1 = ax(i + 1) - AVE_HALF - 3, z0 = sz(j) + ST_HALF + 3, z1 = sz(j + 1) - ST_HALF - 3;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (x0 < land.coastX(cz) + 40 || x0 < land.coastX(z0) + 40 || x0 < land.coastX(z1) + 40) continue;   // the bay
    const dx = Math.max(0, bounds.x0 - cx, cx - bounds.x1), dz = Math.max(0, bounds.z0 - cz, cz - bounds.z1), d = Math.hypot(dx, dz);
    if (d > reach) continue;
    const near = 1 - d / reach;                                                          // 1 at the edge of downtown
    if (rng() > 0.25 + near * 0.9) continue;                                             // gaps: yards, car parks, fields further out
    // split the block into lots
    const nx = near > 0.6 ? 2 + Math.floor(rng() * 2) : 3 + Math.floor(rng() * 3), nz = near > 0.6 ? 2 : 2 + Math.floor(rng() * 2);
    const lw = (x1 - x0) / nx, ld = (z1 - z0) / nz;
    for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) {
      if (rng() > 0.55 + near * 0.4) continue;
      const w = lw * (0.55 + rng() * 0.35), dd = ld * (0.55 + rng() * 0.35);
      const x = x0 + (a + 0.5) * lw + (rng() - 0.5) * (lw - w) * 0.6, z = z0 + (c + 0.5) * ld + (rng() - 0.5) * (ld - dd) * 0.6;
      const y = land.heightAt(x, z);
      if (y > 60 || Math.abs(land.heightAt(x + w / 2, z) - land.heightAt(x - w / 2, z)) > 5) continue;   // too steep to build on
      const floors = Math.max(1, Math.round((1 + near * near * 9) * (0.5 + rng())));
      const h = floors * 3.3 + 0.8;
      list.push({ x, y: y - 1.5, z, w, d: dd, h: h + 1.5, tone: TONES[Math.floor(rng() * TONES.length)], seed: rng() });
      if (list.length >= cap) break;
    }
    if (list.length >= cap) break;
  }
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(g, null, list.length);
  const tint = new Float32Array(list.length * 4);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((b, k) => {
    mesh.setMatrixAt(k, m.compose(p.set(b.x, b.y, b.z), q, s.set(b.w, b.h, b.d)));
    tint.set([b.tone[0], b.tone[1], b.tone[2], b.seed], k * 4);
    solids?.add(b.x - b.w / 2, b.y, b.z - b.d / 2, b.x + b.w / 2, b.y + b.h, b.z + b.d / 2, { type: 'sprawl' });
  });
  const T = instancedBufferAttribute(new THREE.InstancedBufferAttribute(tint, 4), 'vec4').toVarying('vSprawl');
  const noise = env.tex.noise;
  const wp = positionWorld, side = step(abs(normalWorld.y), 0.5);
  // along the wall: world x for walls facing z, world z for walls facing x
  const u = mix(wp.x, wp.z, step(0.5, abs(normalWorld.x))), v = wp.y;
  const bay = 3.1, fl = 3.3;
  const cu = fract(u.div(bay)), cv = fract(v.sub(0.9).div(fl));
  const win = step(0.22, cu).mul(step(cu, 0.78)).mul(step(0.3, cv)).mul(step(cv, 0.78)).mul(step(1.2, v));
  const cell = vec2(floor(u.div(bay)), floor(v.div(fl)));
  const hsh = fract(sin(dot(cell.add(floor(T.w.mul(97.0))), vec2(12.9898, 78.233))).mul(43758.5453));
  const lit = step(mix(float(0.965), float(0.66), env.nightU), hsh);                                                             // a few lights already on at this hour
  const dist = length(wp.sub(cameraPosition));
  const winK = win.mul(smoothstep(1400, 500, dist).mul(0.75).add(0.25));                  // far away windows melt into the wall tone
  const grime = mix(0.72, 1.08, texture(noise, vec2(u, v).mul(0.03)).r);
  // brick or concrete grain from the downtown texture sets, a darker ground floor, a cap at the top of the wall
  const bk = env.tex.set('brick'), cn = env.tex.set('concrete');
  const tuv = vec2(u, v).mul(0.3);
  const lum = t => dot(texture(t, tuv).rgb, vec3(0.333)).div(dot(texture(t, tuv).bias(7).rgb, vec3(0.333)).max(0.01));
  const grain = mix(lum(cn.c), lum(bk.c), step(0.5, fract(T.w.mul(7.0)))).clamp(0.45, 1.6);
  const hTop = positionLocal.y;                                                           // 0 at the base, 1 at the roof line
  const capK = step(0.985, hTop).add(step(v.sub(0.9).div(fl).fract(), 0.045).mul(0.5)).clamp(0, 1);
  const shop = step(v, 3.6).mul(step(0.12, cu)).mul(step(cu, 0.88)).mul(step(1.0, v));
  const wall = T.rgb.mul(grime).mul(grain).mul(mix(1.0, 0.62, capK));
  // the glass sits back in the wall: a shadow under the head and down one jamb, a pale sill, blinds part way down some panes
  const wu = cu.sub(0.22).div(0.56), wv = cv.sub(0.3).div(0.48);
  const recess = smoothstep(0.86, 1.0, wv).max(smoothstep(0.1, 0.0, wu)).mul(0.75);
  const blind = step(float(1).sub(hsh.mul(0.7)), wv).mul(step(0.45, fract(hsh.mul(17.0))));
  const sill = step(wv, 0.06);
  let glass = mix(vec3(0.03, 0.045, 0.06), vec3(0.11, 0.14, 0.17), hsh.mul(0.5));
  glass = mix(glass, vec3(0.3, 0.29, 0.26), blind.mul(0.8));
  glass = glass.mul(float(1).sub(recess));
  glass = mix(glass, T.rgb.mul(1.5), sill);
  const roof = vec3(0.2, 0.2, 0.2).mul(mix(0.7, 1.15, texture(noise, wp.xz.mul(0.05)).g)).add(T.rgb.mul(0.1));
  const mat = new THREE.MeshStandardNodeMaterial();
  const face = mix(mix(wall, glass, winK), vec3(0.035, 0.04, 0.045), shop.mul(smoothstep(900, 300, dist)));
  mat.colorNode = vec4(mix(roof, face, side), 1);
  mat.roughnessNode = mix(float(0.9), mix(float(0.85), float(0.12), winK), side);
  mat.metalnessNode = float(0);
  mat.emissiveNode = vec3(1.0, 0.78, 0.5).mul(win).mul(lit).mul(side).mul(mix(float(0.3), float(0.42), env.nightU)).mul(blind.mul(0.45).oneMinus()).mul(sill.oneMinus());
  mesh.material = mat;
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'sprawl';
  mesh.instanceMatrix.needsUpdate = true;
  env.gfx.scene.add(mesh);
  return { mesh, list };
}
