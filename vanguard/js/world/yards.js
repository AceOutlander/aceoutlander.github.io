// The ground inside the pavements outside downtown: gardens, cobbled courts, car parks, works yards, playing fields.
// One mesh; the shader paints each kind.
import * as THREE from 'three/webgpu';
import { attribute, texture, float, vec2, vec3, vec4, positionWorld, mix, step, smoothstep, floor, fract, min, max, abs, dot, fwidth, sin, length, transformNormalToView } from 'three/tsl';
import { untile, untileNormal } from '../gfx/textures.js';
import { CURB_H } from './ground.js';
import { lifted } from './kit.js';

export const YARD = { garden: 0, asphalt: 1, concrete: 2, plaza: 3, cobbles: 4, gravel: 5, parking: 6, pitch: 7, path: 8, apron: 9, turf: 10 };

export function yardMesher() {
  const g = { pos: [], uv: [], yk: [], idx: [] };
  g.quad = (kind, x0, z0, x1, z1, y = CURB_H + 0.03) => { const b = g.pos.length / 3, w = x1 - x0, d = z1 - z0, k = YARD[kind]; g.pos.push(x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0); g.uv.push(0, d, w, d, w, 0, 0, 0); for (let i = 0; i < 4; i++) g.yk.push(k, w, d); g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  g.mesh = (mat, name) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); o.setAttribute('yk', new THREE.Float32BufferAttribute(g.yk, 3)); o.setIndex(g.idx); o.computeVertexNormals(); const m = new THREE.Mesh(o, mat); m.receiveShadow = true; m.name = name; return m; };
  return g;
}

export function yardMaterial(env) {
  const { tex } = env, noise = tex.noise, grass = tex.set('grass'), as = tex.set('asphalt'), sw = tex.set('sidewalk'), pl = tex.set('plaza');
  const yk = attribute('yk', 'vec3'), k = floor(yk.x.add(0.5)), size = yk.yz, q = attribute('uv', 'vec2'), wp = positionWorld.xz, is = n => step(abs(k.sub(n)), 0.5);
  const n1 = texture(noise, wp.mul(0.021)), n2 = texture(noise, wp.mul(0.13)), n3 = texture(noise, wp.mul(0.9)), e = min(min(q.x, size.x.sub(q.x)), min(q.y, size.y.sub(q.y)));
  const w = fwidth(q.x).add(fwidth(q.y)).mul(0.6).add(0.003), line = (d, h) => smoothstep(float(h).add(w), float(h).sub(w), abs(d));
  // grass
  const gph = untile(grass.c, wp.mul(0.16), noise).rgb, gl = dot(gph, vec3(0.3, 0.6, 0.1)), lawn = mix(vec3(0.035, 0.075, 0.016), vec3(0.16, 0.25, 0.06), smoothstep(0.0, 0.34, gl)).mul(mix(0.72, 1.16, n1.g)), worn = mix(lawn, vec3(0.27, 0.23, 0.13), smoothstep(0.58, 0.85, n1.b).mul(0.45));
  const stripe = step(0.5, fract(q.x.div(11))), pitch = lawn.mul(mix(0.84, 1.12, stripe)), c0 = q.sub(size.mul(0.5)), marks = max(max(line(e.sub(2.5), 0.07), line(c0.x, 0.07).mul(step(2.5, e))), line(length(c0).sub(8), 0.07)), pitchC = mix(pitch, vec3(0.7), marks.mul(0.85));
  // hard ground
  const tar = untile(as.c, wp.mul(0.31), noise).rgb.mul(1.35).mul(mix(0.75, 1.12, n1.r)), oil = smoothstep(0.62, 0.8, n2.b).mul(0.4);
  const slab = (s, j) => { const f = fract(q.div(s)).sub(0.5).abs(); return smoothstep(float(0.5).sub(float(j).add(w).div(s)), 0.5, max(f.x, f.y)); };
  const conc0 = untile(sw.c, wp.mul(0.11), noise).rgb, grey = dot(conc0, vec3(0.33)), conc = mix(conc0, vec3(grey).mul(vec3(1, 0.98, 0.94)), 0.75).mul(1.15).mul(mix(0.72, 1.1, n1.g)).mul(float(1).sub(slab(6, 0.03).mul(0.5))).mul(float(1).sub(smoothstep(0.55, 0.85, n2.b).mul(0.35)));
  const plz = texture(pl.c, wp.mul(0.33)).rgb.mul(mix(0.85, 1.15, n1.r));
  // cobbles: rows of rounded setts, each a little different
  const row = floor(wp.y.div(0.14)), cu = vec2(wp.x.div(0.19).add(row.mul(0.5)), wp.y.div(0.14)), cc = fract(cu).sub(0.5), cid = fract(sin(dot(floor(cu), vec2(12.9898, 78.233))).mul(43758.5)), near = smoothstep(0.09, 0.03, fwidth(wp.x).add(fwidth(wp.y))), dome = float(1).sub(smoothstep(0.3, 0.52, max(abs(cc.x), abs(cc.y)))), cob = vec3(0.27, 0.255, 0.24).mul(mix(0.6, 1.25, cid.mul(near).add(near.oneMinus().mul(0.5)))).mul(mix(mix(0.35, 1.05, dome), 0.82, near.oneMinus())).mul(mix(0.75, 1.15, n1.g));
  const grav = mix(vec3(0.24, 0.225, 0.2), vec3(0.42, 0.4, 0.36), n3.r).mul(mix(0.7, 1.1, n1.g)).mul(mix(0.9, 1.1, n3.b));
  // car parks: double rows of bays along x with a drive between
  const py = fract(q.y.div(16.5)).mul(16.5), inRow = step(py, 10.4), bay = line(fract(q.x.div(2.6)).sub(0.5).mul(2.6), 0.05).mul(inRow).mul(step(1, e)), spine = line(py.sub(5.2), 0.05).mul(step(1, e)), park = mix(tar, vec3(0.62, 0.61, 0.58), max(bay, spine).mul(smoothstep(0.2, 0.6, n3.g.add(0.25))).mul(0.85));
  const path = conc0.mul(1.25).mul(mix(0.8, 1.1, n1.g)).mul(float(1).sub(slab(1.8, 0.02).mul(0.45)));
  const col = worn.mul(is(0)).add(tar.mul(oil.oneMinus()).mul(is(1))).add(conc.mul(is(2).add(is(9)))).add(plz.mul(is(3))).add(cob.mul(is(4))).add(grav.mul(is(5))).add(park.mul(oil.oneMinus()).mul(is(6))).add(pitchC.mul(is(7))).add(pitch.mul(is(10))).add(path.mul(is(8)));
  const green = is(0).add(is(7)), m = new THREE.MeshStandardNodeMaterial(); m.colorNode = vec4(col, 1); m.positionNode = lifted();
  m.roughnessNode = mix(mix(float(0.93), float(0.72), is(3).add(is(4)).min(1)), float(0.95), green); m.metalnessNode = float(0);
  const gn = untileNormal(grass.n, wp.mul(0.16), noise), k0 = green.mul(0.9); m.normalNode = transformNormalToView(vec3(gn.x.mul(k0), 1, gn.y.mul(k0).negate()).normalize());
  return m;
}
