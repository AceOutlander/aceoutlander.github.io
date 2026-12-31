// The surfaces of what he carries: mirror steel with engraving, gold, leather, cut stones, and the daylight that burns in the sun blade.
// The models (tools/vanguard/fortress/gear.py) say per corner what it is made of; everything finer than that is worked out here, so no
// pictures have to be loaded and the first thing he takes out is there at once.
import * as THREE from 'three/webgpu';
import { abs, atan, attribute, cameraPosition, clamp, cross, dot, exp, float, floor, fract, max, mix, mx_noise_float, normalLocal, normalWorld, normalize, positionGeometry, positionView, positionWorld, pow, reflect, sin, smoothstep, step, texture, time, transformNormalToView, uniform, uniformArray, vec2, vec3, vec4 } from 'three/tsl';

/* tile of the model: colour, metal, rough, kind (0 plain, 1 gold, 2 dark steel, 3 mirror steel, 4 leather, 5 cut stone, 6 daylight, 7 wood) */
const OF = { 2: [0.115, 0.120, 0.135, 1, 0.30, 2], 3: [1, 1, 1, 0, 0.03, 5], 4: [0.95, 0.97, 1.0, 1, 0.26, 2], 5: [1.0, 0.72, 0.33, 1, 0.20, 1], 6: [0.50, 0.33, 0.19, 0, 0.5, 7], 7: [0.6, 0.6, 0.6, 0, 0.8, 4], 10: [0.92, 0.93, 0.95, 1, 0.045, 3], 11: [1, 1, 1, 0, 0.50, 4], 15: [1, 1, 1, 0, 0.6, 6] };
export const U = { core: uniform(1), front: uniform(9), lvl: uniform(1), heat: uniform(0), lamps: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4()), 'vec4'), night: uniform(0), street: uniform(0) };

// ---- the engraving: a vine of flames that winds round small suns, over a line of waves. One piece is 12 cm long and is repeated along the blade
let art = null;
function engraving() {
  if (art) return art; const W = 1024, H = 128, c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.lineCap = 'round'; x.strokeStyle = x.fillStyle = '#fff';
  const line = (w, f, n = 240) => { x.lineWidth = w; x.beginPath(); for (let i = 0; i <= n; i++) { const p = f(i / n); i ? x.lineTo(...p) : x.moveTo(...p); } x.stroke(); }, mid = H * 0.50, stem = u => mid + Math.sin(u * 6.2832 * 2) * 25;
  line(3.2, u => [u * W, 7]); line(1.6, u => [u * W, 13]); line(3.2, u => [u * W, H - 7]); line(1.6, u => [u * W, H - 13]); line(4.4, u => [u * W, stem(u)]);
  const leaf = (x0, y0, a, l, w) => { x.save(); x.translate(x0, y0); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.9, l, w * 0.35); x.bezierCurveTo(l * 0.62, -w * 0.12, l * 0.3, w * 0.5, 0, 0); x.fill(); x.restore(); };
  for (let i = 0; i < 24; i++) { const u = (i + 0.5) / 24, s = i % 2 ? 1 : -1, a = Math.atan(Math.cos(u * 12.566) * 25 * 12.566 / W); for (const o of [-W, 0, W]) leaf(u * W + o, stem(u), a + s * 0.75, 40, 10 * s); }
  for (let i = 0; i < 4; i++) {          /* a sun in every bend */
    const u = (i + 0.5) / 4 + 0, cx = u * W, up = i % 2 ? 1 : -1, cy = mid - up * 14; x.save(); x.translate(cx, cy); x.fillStyle = '#000'; x.beginPath(); x.arc(0, 0, 22, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 6.5, 0, 7); x.fill(); x.lineWidth = 1.8; x.beginPath(); x.arc(0, 0, 9.5, 0, 7); x.stroke();
    for (let k = 0; k < 16; k++) { x.rotate(Math.PI / 8); x.beginPath(); x.moveTo(11.5, -1.9); x.lineTo(k % 2 ? 17 : 22, 0); x.lineTo(11.5, 1.9); x.fill(); } x.restore();
  }
  for (let r = 0; r < 2; r++) line(1.4, u => [u * W, H - 21 - r * 5 + Math.sin(u * 6.2832 * 16 + r) * 2.2], 800);
  const t = art = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

/* the corners as the models bring them -> what this surface wants: colour, and metal / rough / kind / light */
export function prep(g) {
  if (g.userData.gear) return g; g.userData.gear = true; const T = g.attributes.tint.array, A = g.attributes.aux.array, n = T.length / 4, C = new Uint8Array(n * 4), S = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const o = OF[A[i * 4]] || [1, 1, 1, 0, 0.6, 0]; for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(Math.min(1, T[i * 4 + k] / 127.5 * o[k])) * 255)); C[i * 4 + 3] = A[i * 4 + 1]; S[i * 4] = o[3] * 255; S[i * 4 + 1] = Math.round(o[4] * 255); S[i * 4 + 2] = o[5]; S[i * 4 + 3] = A[i * 4 + 2]; }
  g.setAttribute('gcol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('gsurf', new THREE.BufferAttribute(S, 4, true)); for (const k of ['uv', 'tint', 'aux', 'lamp']) g.deleteAttribute(k); return g;
}

/* s, c: the size and the middle of the model, so its corners are in metres again. glow: how strongly its own lights burn */
export function gearMaterial({ s, c, blade = false, glow = uniform(1) }) {
  const m = new THREE.MeshStandardNodeMaterial(), a = attribute('gcol', 'vec4').toVarying('vGC'), f = attribute('gsurf', 'vec4').toVarying('vGS'), P = positionGeometry.mul(s).add(vec3(...c)).toVarying('vGP'), col = a.rgb.mul(a.rgb), day = a.w.mul(a.w).mul(1.5), K = f.z.mul(255), is = k => step(abs(K.sub(k)), 0.4), gl = f.w.mul(f.w), night = U.night;
  const gold = is(1), dark = is(2), steel = is(3), hide = is(4), stone = is(5), sun = is(6), wood = is(7);
  // fine wear: hair scratches in the metals, grain in leather, all in metres on the thing itself
  const N1 = mx_noise_float(P.mul(vec3(420, 420, 55))), N2 = mx_noise_float(P.mul(46)), grain = mx_noise_float(P.mul(1300)).mul(0.6).add(mx_noise_float(P.mul(560)).mul(0.5)), ring = sin(P.x.mul(900).add(N2.mul(6))).mul(0.5).add(0.5);
  let cut = float(0), nl = normalLocal;
  if (blade) {          /* engraved between the slot and the bevel, from the guard outwards; higher levels reach further */
    const w = abs(P.x).sub(0.0085).div(0.0092), along = P.z, uvE = vec2(along.div(0.12), w.oneMinus()), T = engraving(), E = q => texture(T, q).r, zone = steel.mul(step(0, w)).mul(step(w, 1)).mul(smoothstep(0.205, 0.215, along)).mul(smoothstep(U.lvl.mul(0.16).add(0.36), U.lvl.mul(0.16).add(0.30), along)), e0 = E(uvE), ex = E(uvE.add(vec2(0.0016, 0))), ey = E(uvE.add(vec2(0, 0.013)));
    cut = e0.mul(zone).toVar(); const sg = P.x.sign(); nl = nl.add(vec3(e0.sub(ey).mul(sg).mul(-0.9), 0, ex.sub(e0).mul(0.9)).mul(zone)).add(vec3(0.006, 0, 0.010).mul(mx_noise_float(P.mul(vec3(60, 60, 16)))).mul(steel));          /* no mirror that was ground by hand is perfectly flat */
  }
  /* relief in metres, felt through how the picture changes from pixel to pixel; from far away it is gone */
  const h = grain.mul(hide).mul(0.00016).add(N1.mul(dark).mul(0.000018)).add(ring.mul(wood).mul(0.00006)), n0 = transformNormalToView(normalize(nl)), px = positionView.dFdx(), py = positionView.dFdy(), r1 = cross(py, n0), r2 = cross(n0, px), det = dot(px, r1), grad = r1.mul(h.dFdx()).add(r2.mul(h.dFdy())).mul(det.sign()); m.normalNode = normalize(n0.mul(det.abs()).sub(grad));
  const rough = clamp(f.y.add(N1.mul(0.05).mul(gold.add(dark))).add(N2.mul(0.06).mul(gold.add(dark).add(hide))).add(cut.mul(0.24)), 0.03, 1);
  const gilt = smoothstep(1.4, 1.6, U.lvl), wear = mix(1, 0.72, smoothstep(0.1, 0.7, N2.mul(0.5).add(0.5)).mul(hide.mul(0.6).add(gold.mul(0.18)))), base = col.mul(wear).mul(mix(1, ring.mul(0.35).add(0.7), wood)), alb = mix(base, mix(vec3(0.075, 0.065, 0.06), vec3(1.0, 0.66, 0.26), gilt), cut);
  const metal = f.x; m.colorNode = vec4(mix(alb.mul(hide.mul(1.1).add(1)), vec3(0.02, 0.012, 0.006), max(sun, stone.mul(0.7))), 1); m.roughnessNode = rough; m.metalnessNode = metal;
  // ---- what the metal shows of the city: the sky comes from the game's own light, the houses that stand before it and the nearest lamps from here
  const V = normalize(positionWorld.sub(cameraPosition)), R = reflect(V, normalWorld), az = atan(R.x, R.z).mul(3.9), cell = floor(az), h1 = fract(sin(cell.mul(91.7)).mul(4371.3)), h2 = fract(sin(cell.mul(37.1).add(4)).mul(1731.9)), top = h1.mul(0.42).add(0.10), soft = rough.mul(0.8).add(0.012), wall = smoothstep(top.add(soft), top.sub(soft), R.y).mul(smoothstep(-0.10, -0.02, R.y)), ground = smoothstep(0.0, -0.10, R.y);
  const wx = fract(az.mul(9)), wy = fract(R.y.mul(34)), lit = step(0.52, fract(sin(floor(az.mul(9)).mul(12.9).add(floor(R.y.mul(34)).mul(78.2))).mul(43758.5))), win = smoothstep(0.12, 0.3, wx).mul(smoothstep(0.95, 0.7, wx)).mul(smoothstep(0.15, 0.35, wy)).mul(smoothstep(0.95, 0.75, wy)), blur = smoothstep(0.34, 0.08, rough).mul(smoothstep(0.34, 0.10, max(az.mul(9).fwidth(), R.y.mul(34).fwidth())));
  const houseDay = mix(vec3(0.20, 0.20, 0.21), vec3(0.42, 0.37, 0.31), h2).mul(win.mul(-0.4 ).mul(blur).add(1)), shop = smoothstep(0.135, 0.115, R.y).mul(smoothstep(0.0, 0.03, R.y)).mul(step(0.22, h1)).mul(mix(0.55, smoothstep(0.02, 0.08, fract(az.mul(3))).mul(smoothstep(0.98, 0.92, fract(az.mul(3)))), blur)), houseNight = vec3(0.012, 0.014, 0.022).add(vec3(0.10, 0.085, 0.07).mul(U.street)).add(mix(vec3(1.5, 1.12, 0.70), vec3(1.0, 1.15, 1.3), step(0.6, h2)).mul(shop).mul(U.street).mul(0.75)).add(mix(vec3(1.5, 0.95, 0.48), vec3(0.8, 0.95, 1.2), step(0.7, h2)).mul(lit).mul(mix(0.26, win.mul(0.9), blur))), city = mix(houseDay, houseNight, night).mul(wall).add(mix(vec3(0.17, 0.165, 0.16), mix(vec3(0.05, 0.043, 0.036), vec3(0.34, 0.31, 0.26), U.street), night).mul(ground));
  let lampS = vec3(0); for (let i = 0; i < 4; i++) { const L = U.lamps.element(i), d = L.xyz.sub(positionWorld), q = dot(d, d), k = max(dot(R, d.div(q.sqrt())), 0), e = mix(float(1500), float(40), clamp(rough.mul(2.6), 0, 1)); lampS = lampS.add(vec3(1, 0.72, 0.40).mul(pow(k, e)).mul(L.w).mul(mix(26, 2.2, clamp(rough.mul(2.6), 0, 1))).div(q.mul(0.012).add(1))); }
  const hidden = max(wall, ground), ao = clamp(day.mul(1.15), 0.22, 1); m.aoNode = ao.mul(mix(1, 0.10, hidden.mul(metal).mul(smoothstep(0.55, 0.2, rough))));
  let e = city.mul(alb).mul(metal).mul(ao).mul(smoothstep(0.55, 0.2, rough)).add(lampS.mul(alb).mul(metal).mul(ao).mul(night));
  // ---- cut stones: light goes in, turns over at the back and comes out in sparks that wander as he moves
  const F = pow(dot(normalWorld, V).abs().oneMinus(), 4), In = normalize(V.mul(0.62).sub(normalWorld.mul(0.55))), fire = pow(sin(In.x.mul(19)).mul(sin(In.y.mul(23).add(1))).mul(sin(In.z.mul(17).add(2))).abs(), 1.6); e = e.add(col.mul(stone).mul(fire.mul(2.2).add(0.16)).mul(mix(1, 0.45, night)).add(col.mul(gl).mul(stone).mul(fire.add(0.35)).mul(9).mul(U.core.mul(0.6).add(0.4))).add(vec3(0.5, 0.6, 0.75).mul(F).mul(stone).mul(mix(0.7, 0.12, night))));
  // ---- its own light
  if (blade) {
    const on = smoothstep(U.front.add(0.02), U.front.sub(0.05), P.z), tip = exp(P.z.sub(U.front).abs().mul(-26)).mul(step(P.z, 1.35)).mul(step(U.front, 1.6)), y = P.z, t = time, x = abs(P.x).div(0.0068), a1 = mx_noise_float(vec3(P.x.mul(210), y.mul(26).sub(t.mul(5.2)), t.mul(1.1))), a2 = mx_noise_float(vec3(P.x.mul(420).add(5), y.mul(70).sub(t.mul(9.5)), t.mul(2.3))), body = a1.mul(0.42).add(a2.mul(0.26)), hot = smoothstep(0.80, 0.02, x.add(body.mul(0.9)).sub(U.lvl.mul(0.05)));
    const flame = mix(vec3(3.6, 1.55, 0.34), vec3(7.0, 5.2, 2.9), hot).mul(body.mul(0.55).add(1)).mul(U.core).mul(on.add(tip.mul(1.6))).add(vec3(0.035, 0.012, 0.004)); e = e.add(flame.mul(sun).mul(mix(1.15, 0.62, night)));
    /* it shines on its own steel, on the rays of the guard and into the engraving */
    const near = exp(abs(P.x).sub(0.006).max(0).mul(-150)).mul(0.5).add(exp(abs(P.x).mul(-38)).mul(0.22)), foot = smoothstep(0.075, 0.16, y).mul(smoothstep(0.30, 0.17, y)); e = e.add(vec3(1, 0.60, 0.22).mul(alb).mul(U.core).mul(on.mul(0.94).add(0.06)).mul(near.mul(smoothstep(0.14, 0.17, y)).add(foot.mul(0.55).mul(smoothstep(0.12, 0.02, abs(P.x))))).mul(sun.oneMinus()).mul(stone.oneMinus()).mul(mix(1.1, 1.5, night)).mul(a1.mul(0.25).add(1)));
    e = e.add(vec3(3.2, 1.5, 0.42).mul(cut).mul(smoothstep(2.4, 2.6, U.lvl)).mul(on).mul(U.core).mul(a1.mul(0.5).add(0.75)).mul(mix(0.8, 0.5, night)));
  } else e = e.add(pow(col.max(0.0001), vec3(1.9)).mul(gl).mul(stone.oneMinus()).mul(9).mul(glow));
  e = e.add(vec3(2.2, 0.8, 0.2).mul(U.heat).mul(gold.mul(0.12)).mul(col)); m.emissiveNode = e; m.name = blade ? 'gear blade' : 'gear'; return m;
}
