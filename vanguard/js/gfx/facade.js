// The facade material: every building wall is flat geometry, and this shader gives it depth.
//  - window openings are recessed by ray-marching a box into the wall (parallax): reveals, sills and glass sit
//    at their real depth from any angle, and the recess is shadowed correctly from the sun
//  - behind the glass, each window has a room (interior mapping) with its own colour, ceiling lights, blinds,
//    and a patch of sunlight on the floor when the sun shines in
//  - glass panes are slightly tilted and bowed per pane, so reflections wobble the way real curtain walls do;
//    they reflect the real sky, and a stand-in for the building across the street where the sky is blocked
//  - walls carry panel joints, per-panel tone, streaks under sills, grime at the base, and tiling break-up
//  - a damage map carves holes with ragged edges and scorches what is left
// Per-building numbers come from a small float texture (one row per building), fetched in the vertex stage.
import * as THREE from 'three/webgpu';
import {
  Fn, attribute, varying, textureLoad, texture, ivec2, int, float, vec2, vec3, vec4, uniform,
  positionWorld, positionLocal, normalWorld, cameraPosition, transformNormalToView, reflectVector,
  normalize, cross, dot, mix, step, smoothstep, clamp, floor, fract, min, max, abs, sign, select, exp, pow, sin,
  fwidth, length, log2,
} from 'three/tsl';
import { Sky } from './sky.js';
import { untile, untileNormal } from './textures.js';
import { streetMirror } from './shopmat.js';

export const PARAM_W = 11;       // texels per building in the parameter texture (8 to 10: heat, cracks, where it was cut, sway)
export const DAMAGE_TEXEL = 0.5; // metres per texel of the damage map
export const DAMAGE_DEPTH = 0.05; // metres of crater depth per unit (8-bit) of the damage map

class FacadeLightingModel extends THREE.PhysicalLightingModel {
  direct({ lightDirection, lightColor, reflectedLight }, builder) {
    super.direct({ lightDirection, lightColor: lightColor.mul(this.fx.recessLit), reflectedLight }, builder);
  }
  indirectSpecular(builder) {
    const ctx = builder.context;
    ctx.radiance.assign(mix(ctx.radiance, this.fx.glassRadiance, this.fx.glassMask));
    super.indirectSpecular(builder);
  }
}

class FacadeMaterial extends THREE.MeshStandardNodeMaterial {
  setupLightingModel() {
    const m = new FacadeLightingModel();
    m.fx = this.fx;
    return m;
  }
}

const hash21 = p => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
const hash22 = p => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));

// env: { gfx, sky, tex (Textures), paramTex, damageTex, damageSize }
// pieces: for the parts of a falling building: places a vertex and turns its frame (see sim/collapse.js)
export function createFacadeMaterial(env, wallSetName, structured = false, pieces = null) {
  const { gfx, sky, tex, paramTex, damageTex } = env;
  const set = tex.set(wallSetName);
  const noiseTex = tex.noise;
  const sunDir = sky.sunDirU;
  const sunE = env.sunIrradiance;                 // uniform vec3: sun colour * intensity
  const skyAmb = env.skyAmbient;                  // uniform vec3: average sky radiance

  // ---- per-building parameters (vertex stage) ----
  const fid = attribute('fid', 'vec4');           // building row, face index, damage-map origin (texels)
  const row = int(fid.x.add(0.5));
  const P = i => varying(textureLoad(paramTex, ivec2(i, row)));
  const p0 = P(0), p1 = P(1), p2 = P(2), p3 = P(3), p4 = P(4), p7 = pieces ? varying(vec4(textureLoad(paramTex, ivec2(7, row)).xyz, attribute('pe', 'vec2').x)) : P(7);
  const raw = i => textureLoad(paramTex, ivec2(i, row)), hurt = raw(8), hot = varying(raw(9)), sway = raw(10);
  const groundH = p0.x, floorH = p0.y, nFloors = floor(p0.z.add(0.5)), seed = floor(p0.w.add(0.5));
  const faceI = floor(fid.y.add(0.5));
  const marginX = p1.x, sillH = p1.y, headH = p1.z, recess = p1.w;
  const spandrelH = p2.x, frameMetal = p2.y, mirror = p2.z, litShare = p2.w;
  const wallTint = p3.xyz, wallScale = p3.w;
  const glassTint = p4.xyz, frameTone = p4.w;
  const oneHot = vec4(step(abs(faceI), 0.5), step(abs(faceI.sub(1)), 0.5), step(abs(faceI.sub(2)), 0.5), step(abs(faceI.sub(3)), 0.5));
  const nb = varying(vec4(dot(raw(5), oneHot), max(dot(raw(6), oneHot), 8), hurt.x, hurt.y));
  const neighbourH = nb.x, neighbourD = nb.y, heat = nb.z, crack = nb.w;
  const panelJoint = p7.x, groundGlass = p7.y, usage = p7.z;

  const fuvA = attribute('fuv', 'vec4');          // u (m along the face), v (m above the base), face width, bays
  const cutV = pieces ? fuvA.y : min(fuvA.y, hurt.z), fuv = varying(vec4(fuvA.x, cutV, fuvA.zw));   // a building that was cut ends there
  const u = fuv.x, v = fuv.y, faceW = fuv.z, nBays = max(floor(fuv.w.add(0.5)), 1);
  const bayW = faceW.div(nBays), solid = step(fuv.w, 0.5);        // solid: piers and the band over the shops

  // ---- frame of the wall ----
  const N = pieces ? normalize(pieces.NL.xyz) : normalize(normalWorld);
  const B = pieces ? normalize(pieces.BE.xyz) : vec3(0, 1, 0);
  const T = normalize(cross(B, N));
  const toCam = cameraPosition.sub(positionWorld);
  const dist = length(toCam);
  const Vw = toCam.div(dist);
  const ray = vec3(dot(Vw, T), dot(Vw, B), dot(Vw, N)).negate().toVar();    // into the wall, tangent space (z < 0)
  const st = vec3(dot(sunDir, T), dot(sunDir, B), dot(sunDir, N)).toVar();  // towards the sun, tangent space

  // ---- cell (bay x floor) ----
  const isGround = step(v, groundH);
  const fv = v.sub(groundH).div(floorH);
  const isTop = step(nFloors, fv);                              // parapet band above the last floor
  const floorIdx = mix(floor(fv).add(1), 0, isGround);
  const cellH = mix(floorH, groundH, isGround);
  const cy = mix(fract(fv).mul(floorH), v, isGround);
  const bayF = u.div(bayW);
  const bay = floor(bayF);
  const cx = fract(bayF).mul(bayW);
  const cellId = vec2(bay.add(faceI.mul(31)), floorIdx.add(seed));
  const h4 = hash22(cellId).toVar();
  const h5 = hash22(cellId.add(17.3)).toVar();

  // opening rectangle in the cell, metres (ground floor: tall shopfront glazing)
  const mX = mix(marginX, max(marginX.mul(0.5), 0.12), isGround.mul(groundGlass));
  const x0 = mX, x1 = bayW.sub(mX);
  const y0 = mix(sillH, 0.35, isGround.mul(groundGlass));
  const y1 = cellH.sub(mix(headH, 0.9, isGround.mul(groundGlass)));
  const rec = mix(recess, max(recess, 0.22), isGround.mul(groundGlass));
  const inRect = (p, pad) => smoothstep(x0.sub(pad), x0.add(pad), p.x).mul(smoothstep(x1.add(pad), x1.sub(pad), p.x))
    .mul(smoothstep(y0.sub(pad), y0.add(pad), p.y)).mul(smoothstep(y1.add(pad), y1.sub(pad), p.y));
  const c = vec2(cx, cy);
  const aa = max(fwidth(u), fwidth(v)).mul(0.75).add(0.0005);
  const hasWindow = float(1).sub(isTop).mul(mix(1, groundGlass, isGround)).mul(solid.oneMinus());
  const open = inRect(c, aa).mul(hasWindow).toVar();                       // 1 inside the opening on the wall plane

  // ---- parallax: follow the view ray to the glass plane, `rec` metres behind the wall ----
  const kz = rec.div(max(ray.z.negate(), 0.06));
  const q = c.add(ray.xy.mul(kz)).toVar();                                 // point on the glass plane
  const onGlass = inRect(q, aa).toVar();
  const glass = open.mul(onGlass).toVar();
  const reveal = open.mul(float(1).sub(onGlass)).toVar();
  // which reveal face the ray meets first
  const tx = select(ray.x.greaterThan(0), x1.sub(cx), x0.sub(cx)).div(select(abs(ray.x).lessThan(1e-4), 1e-4, ray.x));
  const ty = select(ray.y.greaterThan(0), y1.sub(cy), y0.sub(cy)).div(select(abs(ray.y).lessThan(1e-4), 1e-4, ray.y));
  const sideFirst = step(tx, ty);                                          // 1: jamb, 0: sill or head
  const revDepth = clamp(min(tx, ty).div(max(kz, 1e-4)), 0, 1);            // 0 at the wall face, 1 at the glass
  const revN = normalize(mix(B.mul(sign(ray.y).negate()), T.mul(sign(ray.x).negate()), sideFirst));

  // ---- sunlight reaching the recessed glass (the frame shades it) ----
  const sunIn = step(0.02, st.z);
  const q2 = q.add(st.xy.mul(rec.div(max(st.z, 0.02))));
  const recessLit = mix(float(1), mix(float(1), inRect(q2, 0.015), sunIn), glass);

  // ---- glass ----
  const qn = vec2(q.x.sub(x0).div(max(x1.sub(x0), 0.01)), q.y.sub(y0).div(max(y1.sub(y0), 0.01)));   // 0..1 across the pane
  const spTop = y0.add(max(spandrelH.sub(y0), 0));
  // opaque glass in front of the floor slab and the ceiling void (and below the sill line on curtain walls)
  const ceilLine = cellH.sub(0.45);
  const isSpandrel = max(step(q.y, spTop).mul(step(0.01, spandrelH)).mul(float(1).sub(isGround)), step(ceilLine, q.y));
  // each pane leans a little and bows a little
  const tilt = h4.sub(0.5).mul(0.016);
  const bow = qn.sub(0.5).mul(h5.x.sub(0.35).mul(mix(0.024, 0.004, isGround)));
  const glassN = normalize(N.add(T.mul(tilt.x.add(bow.x))).add(B.mul(tilt.y.add(bow.y))));

  // ---- the room behind the glass (interior mapping), in cell metres: x 0..bayW, y 0..ceiling, z 0..-depth ----
  const roomBays = max(floor(float(5.8).div(bayW).add(0.5)), 1);
  const roomShift = floor(hash21(vec2(floorIdx, seed.add(faceI))).mul(roomBays));
  const roomIdx = floor(bay.add(roomShift).div(roomBays));
  const roomW = roomBays.mul(bayW);
  const xr = bay.add(roomShift).sub(roomIdx.mul(roomBays)).mul(bayW).add(q.x);     // glass point in room metres
  const roomId = vec2(roomIdx.add(faceI.mul(13)), floorIdx.add(seed.mul(3)));
  const r4 = hash22(roomId).toVar();
  const r5 = hash22(roomId.add(4.7)).toVar();
  // one of eight furnished offices or eight rooms of a home, as it is or mirrored
  const cell = usage.mul(8).add(16).add(floor(r4.x.mul(7.999)));
  const lod = log2(max(dist.mul(0.00095 * 512).div(roomW), 1));
  const lightsOn = step(r5.y.mul(0.999), litShare.mul(mix(float(1), mix(float(0.55), float(1.1), usage), env.nightU)).min(0.8));
  const pic = env.picture(cell, vec3(xr.sub(roomW.mul(0.5)), q.y, 0.02), ray, vec3(roomW, cellH.sub(0.45), mix(6.2, 4.6, usage)), lod, step(dist, 42), sign(r4.y.sub(0.5)));
  const interior = pic.mul(mix(vec3(0.17, 0.2, 0.25), vec3(mix(0.62, 1.0, r5.x)).mul(env.lampK).mul(mix(vec3(1), mix(vec3(1.2, 0.86, 0.5), vec3(1, 0.97, 0.9), step(mix(float(0.42), float(0.78), usage), r5.x)), env.nightU)), lightsOn)).mul(env.cutU).mul(mix(vec3(1.0, 0.96, 0.9), vec3(0.93, 1.0, 1.05), r5.x));
  // blinds: some windows have them part-way down
  const ownBlind = step(0.86, h5.y);                                        // a few panes do their own thing
  const blindPick = mix(r5.x, h4.x, ownBlind);
  const blindAmt = mix(r4.y, h4.y, ownBlind);
  const blindFrac = select(blindPick.lessThan(0.3), floor(blindAmt.mul(4)).add(1).mul(0.25), 0);
  const blind = step(float(1).sub(blindFrac), qn.y).mul(step(spTop, q.y));
  const slat = mix(0.82, 1.0, smoothstep(0.2, 0.8, fract(q.y.div(0.05)))).mul(smoothstep(0.03, 0.012, fwidth(v))).add(smoothstep(0.012, 0.03, fwidth(v)).mul(0.91));
  const blindCol = mix(vec3(0.62, 0.6, 0.55), vec3(0.74, 0.74, 0.72), h4.y).mul(slat)
        .mul(skyAmb.mul(0.55).add(sunE.mul(max(st.z, 0)).mul(recessLit).mul(0.075)));
  const behind = mix(interior, blindCol, blind);
  // spandrel glass has an opaque back: dark, slightly tinted
  const spandrelCol = glassTint.mul(0.035).mul(skyAmb.add(sunE.mul(max(st.z, 0)).mul(0.05)));
  const fres = pow(float(1).sub(max(dot(Vw, glassN), 0)), 5).mul(0.92).add(0.06);
  const through = mix(behind, spandrelCol, isSpandrel).mul(mix(vec3(1), glassTint, 0.55)).mul(float(1).sub(mirror.mul(0.85))).mul(float(1).sub(fres));

  // ---- what the glass reflects: the sky, or a stand-in facade where a building across the street blocks it ----
  const R = reflectVector;
  const glassRadiance = streetMirror(env, { R, N, T, u, nH: neighbourH, nD: neighbourD });

  // ---- wall surface ----
  const wuv = vec2(u, v.negate()).div(wallScale);
  // 'metal': painted sheet with ribs every 25 cm, laid in lengths of 3.2 m, chalky and streaked with rust from the laps
  const steel = wallSetName === 'metal', rib = u.mul(4), rp = fract(rib), ribFade = smoothstep(0.35, 0.12, fwidth(rib)), lap = fract(v.div(3.2)).mul(3.2), rust = steel ? smoothstep(0.55, 0.8, texture(noiseTex, vec2(u.mul(0.35), v.mul(0.02)).add(seed)).b).mul(smoothstep(1.3, 0, lap)) : null, chalk = steel ? texture(noiseTex, vec2(u, v).mul(0.07)).r : null;
  const wc = steel ? mix(vec3(0.33).mul(mix(0.88, 1.1, chalk)), vec3(0.16, 0.07, 0.035), rust.mul(0.55)).mul(smoothstep(0, 0.03, lap).mul(0.35).add(0.65)).mul(mix(float(1), smoothstep(0.0, 0.16, rp).mul(smoothstep(0.62, 0.46, rp)).mul(0.3).add(0.78), ribFade)) : structured ? texture(set.c, wuv).rgb : untile(set.c, wuv, noiseTex).rgb;
  const wn = steel ? vec3(smoothstep(0.0, 0.08, rp).mul(smoothstep(0.16, 0.08, rp)).sub(smoothstep(0.46, 0.54, rp).mul(smoothstep(0.62, 0.54, rp))).mul(-0.75).mul(ribFade), 0, 1) : structured ? texture(set.n, wuv).xyz.mul(2).sub(1) : untileNormal(set.n, wuv, noiseTex);
  const warm_ = steel ? vec3(1, mix(0.5, 0.85, rust.max(chalk.mul(0.5))), 0.2) : structured ? texture(set.arm, wuv) : untile(set.arm, wuv, noiseTex);
  // panel joints at bay and floor lines, each panel a slightly different tone
  const jointW = float(0.012).add(aa);
  const jx = smoothstep(jointW, 0, min(cx, bayW.sub(cx)));
  const jy = smoothstep(jointW, 0, min(cy, cellH.sub(cy)));
  const joint = max(jx, jy).mul(panelJoint);
  const panelTone = mix(0.93, 1.05, hash21(cellId.add(3.1))).mul(panelJoint).add(float(1).sub(panelJoint));
  // weathering: big soft variation, streaks under sills, grime near the ground and under the parapet
  const macro = texture(noiseTex, vec2(u, v).mul(0.011).add(seed.mul(0.37))).g;
  const streakN = texture(noiseTex, vec2(u.mul(0.9), v.mul(0.035)).add(seed)).b;
  const underSill = smoothstep(y0, y0.sub(0.9), cy).mul(step(x0, cx)).mul(step(cx, x1)).mul(hasWindow).mul(float(1).sub(open));
  const streaks = underSill.mul(smoothstep(0.42, 0.75, streakN)).mul(0.33);
  const baseGrime = smoothstep(3.2, 0.0, v).mul(0.3).mul(texture(noiseTex, vec2(u, v).mul(0.13)).a.add(0.5));
  const topStain = smoothstep(1.6, 0, groundH.add(nFloors.mul(floorH)).add(1.1).sub(v)).mul(smoothstep(0.35, 0.7, streakN)).mul(0.25);
  const dirt = clamp(streaks.add(baseGrime).add(topStain), 0, 0.7);
  const wallAlbedo = wc.mul(wallTint).mul(panelTone).mul(mix(0.86, 1.1, macro)).mul(float(1).sub(dirt)).mul(float(1).sub(joint.mul(0.55)));
  // contact shading around the openings (the lip of the frame)
  const edgeD = min(min(abs(cx.sub(x0)), abs(cx.sub(x1))), min(abs(cy.sub(y0)), abs(cy.sub(y1))));
  const lipAO = mix(1, smoothstep(0, 0.14, edgeD).mul(0.28).add(0.72), hasWindow);

  // reveal surfaces: wall material for deep punched windows, frame metal for curtain walls
  const frameCol = vec3(frameTone).mul(mix(vec3(1), wallTint, 0.25));
  const revCol = mix(wallAlbedo.mul(0.92), frameCol, frameMetal).mul(mix(1.0, 0.55, revDepth));

  // ---- combine ----
  const wallW = float(1).sub(open);
  const albedo = wallAlbedo.mul(wallW).add(revCol.mul(reveal)).add(glassTint.mul(mirror).mul(0.9).add(0.01).mul(glass));
  const rough = clamp(warm_.g.mul(wallW).add(mix(0.85, 0.42, frameMetal).mul(reveal)).add(float(0.035).add(macro.mul(0.04)).mul(glass)), 0.02, 1);
  const metal = frameMetal.mul(0.85).mul(reveal).add(mirror.mul(glass));
  const nWall = normalize(T.mul(wn.x).add(B.mul(wn.y)).add(N.mul(wn.z)));
  const nWorld = normalize(nWall.mul(wallW).add(revN.mul(reveal)).add(glassN.mul(glass)));
  const occl = mix(float(1), warm_.r.mul(lipAO), wallW).mul(mix(1, mix(0.9, 0.5, revDepth), reveal));

  // ---- damage ----
  const duv = vec2(fid.z.add(u.div(DAMAGE_TEXEL)), fid.w.add(v.div(DAMAGE_TEXEL)));
  const dn = texture(noiseTex, vec2(u, v).mul(0.21)).rg.sub(0.5);
  const dmg = texture(damageTex, duv.add(dn.mul(1.6)).div(env.damageSize)).r.mul(255 * DAMAGE_DEPTH);   // crater depth, m
  const hole = smoothstep(0.28, 0.36, dmg.add(dn.x.mul(0.2)));
  const scorch = smoothstep(0.0, 0.25, dmg).mul(float(1).sub(hole));
  const glassGone = step(0.04, dmg).mul(glass);
  // about to fall: cracks run out from the cut, and the walls around it glow
  const hd = length(positionWorld.sub(hot.xyz)), cf = texture(noiseTex, vec2(u, v).mul(0.093).add(seed.mul(0.29))), cw = texture(noiseTex, vec2(u, v.mul(0.8)).mul(0.017).add(seed.mul(0.13)).add(cf.rb.sub(0.5).mul(0.05)));
  const reach = crack.mul(hot.w), inReach = smoothstep(reach.add(1), reach.mul(0.35), hd.add(cw.b.sub(0.5).mul(reach.mul(0.7)))).mul(step(0.01, crack));
  const thick = crack.mul(0.0045).add(aa.mul(0.02)).add(0.0025);
  const cr = max(smoothstep(thick, thick.mul(0.35), abs(cw.r.sub(0.5))), smoothstep(thick.mul(1.8), thick.mul(0.5), abs(cf.g.sub(0.5))).mul(smoothstep(0.55, 0.62, cw.a))).mul(inReach);
  const gl = heat.mul(exp(hd.mul(hd).negate().div(heat.mul(26).add(3)))), glow = vec3(1.0, 0.2, 0.025).mul(gl.mul(gl).mul(1.6).add(cr.mul(gl).mul(9)).add(cr.mul(heat).mul(exp(hd.mul(-0.11))).mul(1.4)));

  const mat = new FacadeMaterial();
  mat.fx = { recessLit, glassMask: glass.mul(float(1).sub(glassGone)), glassRadiance };
  mat.colorNode = vec4(albedo.mul(float(1).sub(scorch.mul(0.75))).mul(float(1).sub(cr.mul(0.88))), 1);
  mat.roughnessNode = mix(rough, 0.95, max(scorch, glassGone));
  mat.metalnessNode = metal.mul(float(1).sub(glassGone));
  mat.normalNode = transformNormalToView(nWorld);
  mat.aoNode = occl;
  mat.emissiveNode = mix(through, behind.mul(0.9), glassGone).mul(glass).add(glow);
  if (pieces) { mat.positionNode = pieces.position; const ed = float(1).sub(max(abs(p7.w), abs(pieces.BE.w))).mul(3), en = texture(noiseTex, vec2(u, v).mul(0.12)).r.sub(0.5); mat.opacityNode = float(1).sub(max(hole, step(ed.add(en.mul(2.2)), pieces.loose.mul(0.42)).mul(step(0.05, pieces.loose)))); }
  else { const k = cutV.div(60); mat.positionNode = positionLocal.add(vec3(sway.x.mul(k).mul(k), cutV.sub(fuvA.y), sway.y.mul(k).mul(k))); mat.opacityNode = float(1).sub(hole); }
  mat.alphaTest = 0.5;
  mat.side = THREE.FrontSide;
  mat.envMapIntensity = 1;
  return mat;
}
