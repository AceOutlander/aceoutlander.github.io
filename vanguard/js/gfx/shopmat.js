// Materials of the street level: what glass reflects between buildings, the pictures of furnished rooms seen through
// it (with depth, so they turn as you walk by), the shopfronts, and the light inside the real rooms.
import * as THREE from 'three/webgpu';
import {
  Fn, Loop, If, Break, attribute, textureLoad, texture, ivec2, int, float, vec2, vec3, vec4, cross, dot, mix, normalize, sin, cos, step, fract, abs, max, min, select, sign,
  positionWorld, normalWorld, normalLocal, cameraPosition, reflectVector, smoothstep, length, floor, pow, exp, log2, saturate, fwidth, transformNormalToView, frontFacing, faceDirection,
} from 'three/tsl';
import { CELL_COLS, CELL_ROWS } from '../world/rooms.js';

const h11 = x => fract(sin(x.mul(127.1)).mul(43758.5453)), h21 = p => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
export const UNIT_ROW = 64;

// ---- reflections ----
// The sky where nothing stands in the way; else a street: a building with rows of windows, shopfronts at its foot, trees, the road.
export function streetMirror({ sky, skyAmbient, sunIrradiance, tex }, { R, N, T, u, nH, nD }) {
  const horiz = max(length(R.xz), 1e-3), y = positionWorld.y.add(R.y.div(horiz).mul(nD)), along = u.add(dot(R, T).div(horiz).mul(nD));
  const blocked = smoothstep(nH.add(5), nH.sub(5), y).mul(step(1, nH)), lit = max(dot(N.negate(), sky.sunDirU), 0), light = skyAmbient.mul(1.05).add(sunIrradiance.mul(lit).mul(0.24)), noise = tex.noise;
  const soft = 0.07, fx = fract(along.div(3.8)), fy = fract(y.div(3.9)), box = (v, a, b) => smoothstep(a - soft, a + soft, v).mul(smoothstep(b + soft, b - soft, v));
  const id = floor(vec2(along.div(3.8), y.div(3.9))), win = box(fx, 0.2, 0.82).mul(box(fy, 0.24, 0.84)), tone = h21(floor(vec2(along.div(38), 1)));
  const wall = mix(vec3(0.33, 0.3, 0.27), vec3(0.26, 0.17, 0.13), step(0.6, tone)).mul(mix(0.85, 1.1, texture(noise, vec2(along, y).mul(0.02)).g));
  const up = mix(wall, mix(vec3(0.05, 0.065, 0.08), vec3(0.2, 0.17, 0.12), step(0.8, h21(id))), win.mul(0.82));
  const sx = fract(along.div(7.6)), shop = box(sx, 0.08, 0.92).mul(smoothstep(0.4, 0.7, y)).mul(smoothstep(3.3, 3.0, y)), low = mix(wall.mul(0.7), mix(vec3(0.09, 0.08, 0.065), vec3(0.24, 0.19, 0.12), h11(floor(along.div(7.6)))), shop);
  const face = mix(low, up, smoothstep(3.6, 4.0, y)), t = texture(noise, vec2(along.mul(0.045), y.mul(0.06))).r, tree = smoothstep(0.5, 0.62, t.add(smoothstep(4, 0, abs(y.sub(5.2))).mul(0.16)).sub(0.06)).mul(smoothstep(1.6, 2.6, y)).mul(smoothstep(9, 7, y));
  const seen = mix(mix(face, vec3(0.06, 0.09, 0.035), tree.mul(0.8)), vec3(0.11, 0.11, 0.115), smoothstep(0.25, -0.15, y)).mul(light);
  return mix(sky.radiance(R, false), seen, max(blocked, smoothstep(0.1, -0.1, y)));
}

// ---- pictures of rooms ----
export async function loadRooms() {
  const base = new URL('../../assets/rooms/', import.meta.url).href, img = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error('missing ' + f); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const [c, d] = await Promise.all([img('rooms_c.webp'), img('rooms_d.webp')]), W = c.width, H = c.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, 0, 0); const out = new Uint8Array(g.getImageData(0, 0, W, H).data.buffer.slice(0)); g.drawImage(d, 0, 0, W, H); const e = g.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) out[i * 4 + 3] = e[i * 4];
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// cell; p: metres from the middle, above the floor, behind the glass; ray: right, up, out of the wall; dim: width, height, depth
export const roomPicture = tex => Fn(([cell, p, ray, dim, lod, near, flip]) => {
  const N = tex.image.width / CELL_COLS, cx = cell.sub(floor(cell.div(CELL_COLS)).mul(CELL_COLS)), cy = floor(cell.div(CELL_COLS)), pad = 1.5 / N;
  const at = q => vec2(cx.add(q.x.mul(flip).mul(0.5).add(0.5).clamp(pad, 1 - pad)).div(CELL_COLS), cy.add(float(0.5).sub(q.y.mul(0.5)).clamp(pad, 1 - pad)).div(CELL_ROWS));
  const a = vec3(p.x.div(dim.x.mul(0.5)), p.y.div(dim.y).mul(2).sub(1), p.z.div(dim.z)), d0 = vec3(ray.x.div(dim.x.mul(0.5)), ray.y.div(dim.y).mul(2), ray.z.negate().div(dim.z)), fix = v => select(abs(v).lessThan(1e-4), 1e-4, v), d = vec3(fix(d0.x), fix(d0.y), max(d0.z, 1e-4));
  const t = max(min(min(sign(d.x).sub(a.x).div(d.x), sign(d.y).sub(a.y).div(d.y)), float(1).sub(a.z).div(d.z)), 0), e = a.add(d.mul(t)), pr = v => vec3(v.xy, v.z).div(v.z.add(1)), A = pr(a), E = pr(e), s = float(1).toVar(), s0 = float(0).toVar();
  If(near.greaterThan(0.5), () => {
    const inside = k => { const P = mix(A, E, k), h = texture(tex, at(P.xy)).level(0).a; return P.z.greaterThan(h.div(h.add(1)).add(0.002)); };
    Loop(12, ({ i }) => { const k = float(i).add(1).div(12); If(inside(k), () => { s.assign(k); Break(); }); s0.assign(k); });
    If(s0.lessThan(s), () => { Loop(4, () => { const m = s.add(s0).mul(0.5); If(inside(m), () => { s.assign(m); }).Else(() => { s0.assign(m); }); }); });
  });
  return texture(tex, at(mix(A, E, s).xy)).level(lod).rgb;
});

// ---- shopfronts ----
const unitNodes = unitTex => { const id = i => textureLoad(unitTex, ivec2(int(i.sub(floor(i.div(UNIT_ROW)).mul(UNIT_ROW)).add(0.5)), int(floor(i.div(UNIT_ROW)).add(0.5)))); return id; };
const bit = (mask, k) => step(0.5, fract(floor(mask.add(0.5).div(pow(float(2), floor(k.add(0.5))))).div(2)));
// a door leaf turns about its hinge into the room
const swing = (p, dh, open) => { const a = open.mul(dh.z).mul(1.5), c = cos(a), s = sin(a), q = p.xz.sub(dh.xy); return vec3(q.x.mul(c).sub(q.y.mul(s)).add(dh.x), p.y, q.x.mul(s).add(q.y.mul(c)).add(dh.y)); };
const turnN = (n, dh, open) => { const a = open.mul(dh.z).mul(1.5), c = cos(a), s = sin(a); return vec3(n.x.mul(c).sub(n.z.mul(s)), n.y, n.x.mul(s).add(n.z.mul(c))); };

// a shut shop: a steel roller shutter where the glass would be (bit 17 of the unit's mask, set by sim/streets.js)
const SHUT = 17, shutterOf = (env, q, y, N, seed) => { const n = texture(env.tex.noise, q.mul(vec2(0.35, 0.22)).add(seed)), r = y.div(0.085).mul(6.2832), flat = smoothstep(0.05, 0.02, fwidth(y)), up = cos(r).mul(0.5).mul(flat), Nr = normalize(N.add(vec3(0, up, 0))), sun = saturate(dot(Nr, env.sky.sunDirU)), rust = smoothstep(0.58, 0.8, n.r).mul(0.5), c = mix(mix(vec3(0.3, 0.31, 0.32), vec3(0.17, 0.2, 0.24), step(0.5, h11(seed.add(2.2)))), vec3(0.2, 0.1, 0.05), rust).mul(mix(0.7, 1.05, n.g)); return c.mul(env.skyAmbient.mul(mix(0.55, 0.95, Nr.y.mul(0.5).add(0.5))).add(env.sunIrradiance.mul(sun).mul(0.09))).mul(mix(float(1), smoothstep(-1, -0.6, cos(r)).mul(0.4).add(0.6), flat)); };

export function shopMaterials(env, unitTex, signs, rooms) {
  const { gfx, sky, tex, sunIrradiance: sun, skyAmbient: amb, lampK } = env, unit = unitNodes(unitTex), noise = tex.noise, K = { PLAIN: 0, SIGN: 1, CLOTH: 2, TILE: 3, WOOD: 4, LAMP: 5, SHUTTER: 6, VINYL: 7 };
  const uv = attribute('uv', 'vec2'), pos = attribute('position', 'vec3'), nor = attribute('normal', 'vec3'), sc = attribute('sc', 'vec4'), sk = attribute('sk', 'vec4'), dh = attribute('dh', 'vec4');

  // frames, boards, cloth
  const front = new THREE.MeshStandardNodeMaterial(); front.side = THREE.DoubleSide;
  { const U = unit(sk.w), door = step(0.5, abs(dh.z)).mul(step(abs(sk.x.sub(K.CLOTH)), 0.5).oneMinus()), open = U.a.mul(door);
    front.positionNode = Fn(() => { normalLocal.assign(turnN(nor, dh, open)); return swing(pos, dh, open); })();
    const vu = U.toVarying('sfU'), k = sk.x.toVarying('sfK'), col = sc.toVarying('sfC'), v = sk.toVarying('sfS'), d = dh.toVarying('sfD'), is = n => step(abs(k.sub(n)), 0.5), P = positionWorld, n1 = texture(noise, P.xy.add(P.zz.mul(0.7)).mul(0.6)).g, n2 = texture(noise, vec2(P.x.add(P.z).mul(0.25), P.y.mul(3.1))).b;
    const s = texture(signs, uv), printed = max(is(K.SIGN), is(K.VINYL)), stripe = step(0.5, fract(uv.x.div(max(v.z, 0.01).mul(2)))).mul(step(0.05, v.z)), cloth = mix(col.rgb, d.rgb, stripe);
    const gl = uv.div(max(v.z, 0.02)), gw = fwidth(gl).add(1e-4), g2 = abs(fract(gl).sub(0.5)), grout = max(smoothstep(float(0.47).sub(gw.x), float(0.485), g2.x), smoothstep(float(0.47).sub(gw.y), 0.485, g2.y)).mul(smoothstep(0.5, 0.15, max(gw.x, gw.y))), tile = col.rgb.mul(mix(0.86, 1.12, h21(floor(gl)))).mul(float(1).sub(grout.mul(0.5)));
    const wood = col.rgb.mul(mix(0.8, 1.12, n2)), ridge = uv.y.div(0.085).mul(6.2832);
    const grime = smoothstep(0.9, 0.0, P.y.sub(0.15)).mul(n1).mul(0.55), wear = mix(0.86, 1.06, n1), char = saturate(vu.b.mul(1.6).sub(n1.mul(0.5))), isLamp = is(K.LAMP);
    const base = col.rgb.mul(is(K.PLAIN).add(is(K.SHUTTER)).add(isLamp.mul(0.4))).add(s.rgb.mul(printed)).add(cloth.mul(is(K.CLOTH))).add(tile.mul(is(K.TILE))).add(wood.mul(is(K.WOOD)));
    front.colorNode = mix(base.mul(wear).mul(float(1).sub(grime.mul(printed.oneMinus()))), vec3(0.02, 0.018, 0.017), char); front.roughnessNode = saturate(mix(col.a, 0.92, char).add(n1.sub(0.5).mul(0.16)).add(grime.mul(0.4))); front.metalnessNode = v.y.mul(char.oneMinus());
    const nW = turnN(nor, dh, open).toVarying('sfN'), rN = normalize(nW.add(vec3(0, cos(ridge).mul(0.55), 0).mul(is(K.SHUTTER)).mul(smoothstep(0.05, 0.02, fwidth(uv.y)))));
    front.normalNode = transformNormalToView(rN).mul(faceDirection);
    // cloth lets some of the light through; behind the board the letters glow
    const V = normalize(cameraPosition.sub(P)), side = sign(dot(nW, V)), thru = saturate(dot(nW, sky.sunDirU).mul(side).negate());
    front.emissiveNode = s.rgb.mul(s.a).mul(is(K.SIGN).mul(1.7).add(is(K.VINYL).mul(v.z).mul(2.6))).add(col.rgb.mul(isLamp).mul(v.z)).add(cloth.mul(is(K.CLOTH)).mul(amb.mul(0.07).add(sun.mul(thru).mul(0.03)))).mul(lampK).mul(saturate(vu.b.mul(2)).oneMinus()); front.envMapIntensity = 1; }

  // far away: glass with a picture of the room behind it
  const rp = attribute('rp', 'vec4'), rq = attribute('rq', 'vec4'), rn = attribute('rn', 'vec4');
  const frameOf = () => { const N = normalize(normalWorld), T = normalize(cross(vec3(0, 1, 0), N)), toC = cameraPosition.sub(positionWorld), dist = length(toC), V = toC.div(dist); return { N, T, dist, V, ray: vec3(dot(V, T), V.y, dot(V, N)).negate() }; };
  const picture = roomPicture(rooms), wob = (q, k) => { const h = vec2(h11(k.add(0.37)), h11(k.add(5.1))).sub(0.5); return h.mul(0.006).add(q.mul(h.yx).mul(0.004)); };
  const mirror = (F, u, nH, nD, tilt) => { const N2 = normalize(F.N.add(F.T.mul(tilt.x)).add(vec3(0, 1, 0).mul(tilt.y))), R = F.V.negate().add(N2.mul(dot(F.V, N2).mul(2))); return { rad: streetMirror(env, { R, N: F.N, T: F.T, u, nH, nD }), fres: pow(float(1).sub(saturate(dot(F.V, N2))), 5).mul(0.9).add(0.075), R }; };
  const far = new THREE.MeshBasicNodeMaterial(); far.fog = true;
  { const U = unit(rq.y), real = step(0.5, U.r); far.positionNode = mix(pos, vec3(0, -50, 0), real);
    const F = frameOf(), q = rp.toVarying('spP'), r = rq.toVarying('spQ'), n = rn.toVarying('spN'), vu = U.toVarying('spU'), gone = bit(vu.g, q.z), M = mirror(F, q.x.add(r.w.mul(90)), n.x, n.y, wob(q.xy, q.z.add(r.y)).mul(gone.oneMinus()));
    const lod = log2(max(fwidth(q.x).div(n.z).mul(rooms.image.width / CELL_COLS), 1)), pw = floor(q.w.add(0.5)), pm = step(4095.5, pw), pr = pw.sub(pm.mul(4096)), pR = floor(pr.div(256)), pG = floor(pr.sub(pR.mul(256)).div(16)), pB = pr.sub(pR.mul(256)).sub(pG.mul(16)), pic = picture(r.x, vec3(q.x, q.y, 0.05), F.ray, vec3(n.z, n.w, r.z), lod, step(F.dist, 55), float(1).sub(pm.mul(2))).mul(vec3(pR, pG, pB).add(1).div(8));          /* the picture of the room, mirrored and washed with the shop's own colours (packed in rp.w by world/shops.js) */
    const dirt = texture(noise, q.xy.mul(0.4).add(r.w)).a.mul(0.05), dark = saturate(vu.b.mul(1.8)).oneMinus();
    const shutF = bit(vu.g, float(SHUT)), base_ = pic.mul(1.05).mul(lampK.mul(0.85).add(0.15)).mul(dark).mul(float(1).sub(M.fres.mul(gone.oneMinus()))).add(M.rad.mul(M.fres.add(dirt)).mul(gone.oneMinus())); far.colorNode = mix(base_, shutterOf(env, q.xy, q.y, F.N, r.w), shutF.mul(gone.oneMinus())); }

  // close by: glass you can see through, and break
  const glass = new THREE.MeshBasicNodeMaterial(); glass.transparent = true; glass.depthWrite = false; glass.side = THREE.DoubleSide; glass.fog = false; glass.blending = THREE.CustomBlending; glass.blendSrc = THREE.OneFactor; glass.blendDst = THREE.OneMinusSrcAlphaFactor;
  { const U = unit(rq.y), real = step(0.5, U.r), open = U.a.mul(step(0.5, abs(dh.z))); glass.positionNode = Fn(() => { normalLocal.assign(turnN(nor, dh, open)); return mix(vec3(0, -50, 0), swing(pos, dh, open), real); })();
    const F = frameOf(), r = rq.toVarying('sgQ'), vu = U.toVarying('sgU'), q = uv, gone = bit(vu.g, r.x), side = sign(dot(F.V, F.N)), N = F.N.mul(side), M = mirror({ ...F, N, T: F.T }, positionWorld.x.add(positionWorld.z), float(26), float(24), wob(q, r.x.add(r.y)));
    const e = min(min(q.x, r.z.sub(q.x)), min(q.y, r.w.sub(q.y))), jag = texture(noise, q.mul(0.9).add(r.x.mul(0.31))).b.mul(0.42).sub(0.1), streak = texture(noise, vec2(q.x.mul(0.8), q.y.mul(0.13)).add(r.y.mul(0.1))).a;
    const out = select(side.greaterThan(0), M.rad, M.rad.mul(0.35)), f = M.fres.mul(0.9).add(0.05);
    glass.colorNode = Fn(() => { gone.greaterThan(0.5).and(e.greaterThan(jag)).discard(); const edge = gone.mul(smoothstep(0.03, 0.0, jag.sub(e))).mul(0.4); const s = bit(vu.g, float(SHUT)), g_ = vec4(out.mul(f.add(edge.mul(0.5))).add(amb.mul(streak.mul(0.012))), saturate(f.add(0.05).add(edge.mul(0.4)))); return mix(g_, vec4(shutterOf(env, q, positionWorld.y, N, r.y), 1), s); })(); }

  // ---- the rooms ----
  const rs = attribute('rs', 'vec4'), rl4 = attribute('rl', 'vec4'), rl = rl4.xyz, p3 = attribute('rp', 'vec3'), room = new THREE.MeshStandardNodeMaterial();
  { const U = unit(sk.w), vu = U.toVarying('srU'), k = sk.x.toVarying('srK'), c = sc.toVarying('srC'), v = sk.toVarying('srS'), dim = rs.toVarying('srD'), lc = rl.toVarying('srL'), p = p3.toVarying('srP'), is = n => step(abs(k.sub(n)), 0.5), N = normalize(normalWorld);
    const line = (g, w) => { const f = fwidth(g).add(1e-4), a = abs(fract(g).sub(0.5)); return max(smoothstep(float(0.5 - w).sub(f.x), 0.5 - w * 0.5, a.x), smoothstep(float(0.5 - w).sub(f.y), 0.5 - w * 0.5, a.y)).mul(smoothstep(0.6, 0.2, max(f.x, f.y))); };
    const n1 = texture(noise, uv.mul(0.35)).g, n3 = texture(noise, vec2(uv.x.mul(4), uv.y.mul(0.35))).b, plank = floor(uv.x.div(0.14)), pj = fract(uv.y.div(1.7).add(h11(plank))), pid = floor(uv.y.div(1.7).add(h11(plank))), pf = fwidth(uv.x).div(0.14), gap = max(smoothstep(0.03, 0.0, fract(uv.x.div(0.14))).mul(smoothstep(0.5, 0.15, pf)), smoothstep(0.004, 0.0, pj));
    const t1 = uv.div(0.45), tileC = c.rgb.mul(mix(0.93, 1.05, h21(floor(t1)))).mul(float(1).sub(line(t1, 0.012).mul(0.45))), woodC = c.rgb.mul(mix(0.7, 1.22, h21(vec2(plank, pid)))).mul(mix(0.78, 1.15, n3)).mul(float(1).sub(gap.mul(0.6))), t2 = uv.div(0.4), chk = step(0.5, fract(floor(t2.x).add(floor(t2.y)).mul(0.5))), checkC = mix(vec3(0.025, 0.026, 0.03), c.rgb, chk).mul(float(1).sub(line(t2, 0.008).mul(0.3)));
    const carpC = c.rgb.mul(mix(0.75, 1.15, h21(floor(uv.mul(220))).mul(0.5).add(n1.mul(0.5)))), t3 = uv.div(vec2(1.2, 0.8)), veins = smoothstep(0.03, 0.0, abs(texture(noise, uv.mul(0.16)).r.sub(0.5))).mul(0.16), stoneC = c.rgb.mul(mix(0.9, 1.08, h21(floor(t3)))).mul(float(1).sub(line(t3, 0.004).mul(0.4))).mul(float(1).sub(veins)), concC = c.rgb.mul(mix(0.75, 1.15, n1));
    const row = floor(uv.y.div(0.1)), t4 = vec2(uv.x.div(0.2).add(row.mul(0.5)), uv.y.div(0.1)), subC = mix(c.rgb, vec3(0.62, 0.6, 0.55), smoothstep(1.35, 1.36, uv.y).mul(0)).mul(mix(0.9, 1.08, h21(floor(t4)))).mul(float(1).sub(line(t4, 0.03).mul(0.35))), slat = fract(uv.x.div(0.6)), panC = c.rgb.mul(mix(0.75, 1.15, texture(noise, vec2(uv.x.mul(2.3), uv.y.mul(0.2))).b)).mul(float(1).sub(smoothstep(0.012, 0.0, slat).add(smoothstep(0.988, 1.0, slat)).mul(0.6))), t5 = uv.div(0.6), ceilC = c.rgb.mul(float(1).sub(line(t5, 0.02).mul(0.22))).mul(mix(0.94, 1.02, h21(floor(uv.mul(60)))));
    /* 12 striped paper, 13 dotted paper, 14 paint over a dark dado; floors: 15 carpet with coloured flecks, 16 parquet blocks, 17 rubber tiles, 18 terrazzo */
    const stripeC = c.rgb.mul(mix(0.8, 1.05, step(0.5, fract(uv.x.div(0.3))))).mul(mix(0.96, 1.03, n1)), dq = vec2(uv.x.div(0.24).add(floor(uv.y.div(0.24)).mul(0.5)), uv.y.div(0.24)), dd = length(fract(dq).sub(0.5)), dotC = c.rgb.mul(mix(1.6, 1.0, smoothstep(0.1, 0.14, dd))).add(vec3(0.014).mul(smoothstep(0.14, 0.1, dd)));
    const dadoC = mix(c.rgb.mul(mix(0.95, 1.03, n1)), c.rgb.mul(0.3).mul(float(1).sub(smoothstep(0.012, 0.0, slat).add(smoothstep(0.988, 1.0, slat)).mul(0.5))), step(p.y, 0.95)).mul(float(1).sub(step(abs(p.y.sub(0.98)), 0.035).mul(0.55)));
    const fq = floor(uv.div(0.11)), fHue = h21(fq.add(17.3)), confC = mix(carpC, mix(mix(vec3(0.9, 0.12, 0.5), vec3(0.1, 0.75, 0.9), step(0.33, fHue)), vec3(0.95, 0.8, 0.1), step(0.66, fHue)).mul(0.5), step(0.86, h21(fq)));
    const hb = floor(uv.div(0.6)), hu = mix(uv.x, uv.y, step(0.5, fract(hb.x.add(hb.y).mul(0.5)))), herrC = c.rgb.mul(mix(0.72, 1.2, h21(vec2(floor(hu.div(0.12)), hb.x.add(hb.y.mul(7)))))).mul(mix(0.82, 1.12, n3)).mul(float(1).sub(smoothstep(0.035, 0.0, fract(hu.div(0.12))).mul(0.5))).mul(float(1).sub(line(uv.div(0.6), 0.006).mul(0.4)));
    const rubC = c.rgb.mul(mix(0.8, 1.0, n1)).add(vec3(0.05).mul(step(0.9, h21(floor(uv.mul(70)))))).mul(float(1).sub(line(uv, 0.004).mul(0.5))), tq = floor(uv.div(0.022)), tzh = h21(tq), terrC = c.rgb.mul(mix(0.95, 1.03, n1)).mul(float(1).add(step(0.9, tzh).mul(0.22)).sub(step(tzh, 0.1).mul(0.3))).add(vec3(0.07, 0.03, 0.015).mul(step(0.93, h21(tq.add(31.7))))).mul(float(1).sub(line(uv.div(1.5), 0.003).mul(0.35)));
    const alb = stripeC.mul(is(12)).add(dotC.mul(is(13))).add(dadoC.mul(is(14))).add(confC.mul(is(15))).add(herrC.mul(is(16))).add(rubC.mul(is(17))).add(terrC.mul(is(18))).add(c.rgb.mul(is(0).mul(mix(0.94, 1.03, n1)).add(is(10)).add(is(11).mul(0.6))).add(tileC.mul(is(1))).add(woodC.mul(is(2))).add(checkC.mul(is(3))).add(carpC.mul(is(4))).add(stoneC.mul(is(5))).add(concC.mul(is(6))).add(subC.mul(is(7))).add(panC.mul(is(8))).add(ceilC.mul(is(9))));
    const char = saturate(vu.b.mul(1.5).sub(texture(noise, uv.mul(0.17)).r.mul(0.7))), albedo = mix(alb, vec3(0.02, 0.018, 0.017), char), on = saturate(vu.b.mul(3)).oneMinus().mul(lampK);
    // light: the lamps, brighter under each one and in cones on the walls; the sky through the window
    const step_ = mix(vec2(2.2, 2.4), vec2(2.6, 2.7), step(dim.w, 1.5)), cells = max(floor(dim.xy.div(step_).add(0.5)), 1), pool = (q, w) => { const f = fract(q.div(dim.xy).mul(cells)).sub(0.5).mul(dim.xy.div(cells)); return exp(dot(f, f).negate().div(w)); }, spot = step(2.5, dim.w);
    const fl = pool(p.xz, mix(1.6, 0.75, spot)).mul(mix(0.45, 1.0, spot)).add(mix(0.68, 0.45, spot)), wallTop = exp(dim.z.sub(p.y).negate().mul(0.45)), along = select(abs(N.y).greaterThan(0.5), fl, mix(0.62, 1.15, wallTop).mul(mix(float(1), pool(p.xz, 0.8).mul(0.9).add(0.65), spot))), cl = select(N.y.lessThan(-0.5), float(0.55), along);
    const near0 = q => smoothstep(0, 0.55, q).mul(0.42).add(0.58), wallsAO = near0(p.x).mul(near0(dim.x.sub(p.x))).mul(near0(dim.y.sub(p.z))), hAO = near0(p.y).mul(near0(dim.z.sub(p.y))), ao = select(abs(N.y).greaterThan(0.5), wallsAO, hAO.mul(near0(dim.y.sub(p.z)).mul(0.5).add(0.5)));
    const lampE = lc.mul(v.z).mul(cl).mul(0.8).mul(on), day = amb.mul(1.15).mul(exp(p.z.mul(-0.32))).mul(select(N.y.greaterThan(0.5), float(1), float(0.6))), light = lampE.add(day).mul(ao);
    // polished floors show the lamps and the bright street
    const shine = is(1).mul(0.6).add(is(3).mul(0.75)).add(is(5)).add(is(2).mul(0.35)).add(is(16).mul(0.4)).add(is(18).mul(0.8)), T = normalize(cross(vec3(0, 1, 0), N)); void T;
    const Rf = reflectVector, ty = dim.z.sub(p.y).div(max(Rf.y, 0.05)); // where the mirrored ray meets the ceiling, in room space
    const fI = n => step(abs(rl4.w.sub(n)), 0.5), X = vec3(fI(0).sub(fI(2)), 0, fI(3).sub(fI(1))).toVarying('srX'), rx = dot(Rf, X), Z = cross(X, vec3(0, 1, 0)), rz = dot(Rf, Z).negate(), cq = vec2(p.x.add(rx.mul(ty)), p.z.add(rz.mul(ty))), cf = abs(fract(cq.div(dim.xy).mul(cells)).sub(0.5).mul(dim.xy.div(cells))), hs = select(dim.w.lessThan(1.5), vec2(0.6, 0.3), select(dim.w.lessThan(2.5), vec2(0.45), vec2(0.13)));
    const inR = step(0, cq.x).mul(step(cq.x, dim.x)).mul(step(0, cq.y)).mul(step(cq.y, dim.y)), lm = smoothstep(hs.x.add(0.14), hs.x.sub(0.06), cf.x).mul(smoothstep(hs.y.add(0.14), hs.y.sub(0.06), cf.y)).mul(inR), street = step(cq.y, 0).mul(step(0, rz.negate())), V = normalize(cameraPosition.sub(positionWorld)), fr = pow(float(1).sub(saturate(dot(V, N))), 5).mul(0.7).add(0.045);
    const refl = lc.mul(lm).mul(2.4).mul(on).add(lc.mul(0.16).mul(on)).add(amb.mul(street).mul(0.9)).mul(fr).mul(shine).mul(step(0.5, N.y)).mul(char.oneMinus());
    room.colorNode = albedo; room.roughnessNode = saturate(mix(c.a.add(n1.sub(0.5).mul(0.12)), 0.95, char)); room.metalnessNode = v.y; room.aoNode = float(0.04);
    room.emissiveNode = albedo.mul(light).add(refl).add(c.rgb.mul(is(11)).mul(2.6).mul(on)); room.side = THREE.DoubleSide; }
  return { front, far, glass, room };
}
