// Sky: four real sky photographs (Poly Haven HDRIs, CC0: day, golden hour, dusk, night) stored in a reversible 8-bit
// HDR encoding. Two of them at a time are blended on a dome that follows the camera, each turned and bent so its sun
// stands where the game's sun is, with procedural cloud detail, stars, an analytic sun and moon. The image-based
// lighting, the haze colours and the picture that glass and water reflect are made from the same blend (gfx/daytime.js
// says which photographs, and how bright).
import * as THREE from 'three/webgpu';
import {
  Fn, uniform, vec2, vec3, vec4, float, texture, positionLocal, normalize, atan, asin, dot, mix, smoothstep, pow, max, min,
  clamp, exp, fract, sin, mx_fractal_noise_float, mx_noise_float, screenCoordinate, interleavedGradientNoise, cameraPosition, saturate,
  positionWorld, length, abs, select, fog, uv, cos, step,
} from 'three/tsl';

const TAU = Math.PI * 2;

export class Sky {
  constructor(gfx) {
    this.gfx = gfx;
    this.yaw = uniform(0);                       // rotation of the photograph around the vertical axis
    this.sunDirU = uniform(new THREE.Vector3(0, 1, 0));
    this.sunColorU = uniform(new THREE.Color(1, 0.86, 0.62));
    this.brightness = uniform(1);
    this.hazeSun = uniform(new THREE.Color(1, 1, 1));
    this.hazeAway = uniform(new THREE.Color(1, 1, 1));
    this.zenith = uniform(new THREE.Color(1, 1, 1));
    this.warpK = uniform(1);                     // see warp()
    this.yawB = uniform(0); this.warpB = uniform(1); this.gainA = uniform(new THREE.Color(1, 1, 1)); this.gainB = uniform(new THREE.Color(1, 1, 1)); this.mixK = uniform(0);
    this.moonDirU = uniform(new THREE.Vector3(0, 1, 0)); this.moonK = uniform(0); this.upU = uniform(0);          /* how far out of the air he is: 1 = space */ this.cloudK = uniform(1); this.sunK = uniform(1); this.glowK = uniform(1);
  }

  // The photograph's sun is lower than the game's. Elevations are remapped smoothly (view -> photograph) so the
  // photographed sun and its glow appear exactly where the light comes from; the zenith stays the zenith.
  static WARP_A = 6 * Math.PI / 180;
  static WARP_B = 75 * Math.PI / 180;
  warpJS(el, k = this.warpK.value) {
    const t = Math.min(1, Math.max(0, (el - Sky.WARP_A) / (Sky.WARP_B - Sky.WARP_A)));
    return el * (k + (1 - k) * t * t * (3 - 2 * t));
  }
  warp(el, k = this.warpK) {
    return el.mul(mix(k, 1, smoothstep(Sky.WARP_A, Sky.WARP_B, el)));
  }
  // how much a photograph has to be bent for its sun (elevation p) to stand at elevation e
  static bend(p, e) { e = Math.max(e, 0.035); const t = Math.min(1, Math.max(0, (e - Sky.WARP_A) / (Sky.WARP_B - Sky.WARP_A))), s = t * t * (3 - 2 * t); return Math.min(1.9, Math.max(0.25, (p / e - s) / (1 - s))); }

  // Decodes the stored value back to scene radiance.
  static decode(c) { return c.div(c.oneMinus().max(0.02)); }

  async load(onProgress, quality = 'high') {
    const base = new URL('../../assets/sky/', import.meta.url).href, pick = quality === 'low' ? '2k' : quality === 'medium' ? '4k' : '8k', loader = new THREE.ImageBitmapLoader();
    loader.setOptions({ imageOrientation: 'none', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    this.photos = {};
    await Promise.all([['golden', 'sky'], ['day', 'day'], ['dusk', 'dusk'], ['night', 'night'], ['rain', 'rain']].map(async ([name, file]) => {
      const meta = await (await fetch(base + file + '.json')).json(), info = meta.files[pick] || meta.files['4k'];
      const [big, small] = await Promise.all([loader.loadAsync(base + info.file), loader.loadAsync(base + meta.files['2k'].file)]), tex = new THREE.Texture(big);
      tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.flipY = false; tex.needsUpdate = true;
      this.photos[name] = { name, meta, tex, az: Math.atan2(meta.sunDir[2], meta.sunDir[0]), el: meta.sunElevationDeg * Math.PI / 180, small: this._decodeSmall(small, meta) };
    }));
    onProgress?.(1);
    const G = this.photos.golden, meta = this.meta = G.meta; this.vScale = 1 / (0.5 + meta.below); this.texA = texture(G.tex); this.texB = texture(this.photos.day.tex);
    const want = this.gfx.sunDir; this.sunDirU.value.copy(want); this.yaw.value = Math.atan2(want.z, want.x) - G.az; this.warpK.value = Sky.bend(G.el, Math.asin(want.y));
    const m = Math.max(...meta.sunIrradiance); this.sunColorU.value.setRGB(...meta.sunIrradiance.map(v => v / m));
    this.hazeSun.value.setRGB(...meta.horizonSunSide); this.hazeAway.value.setRGB(...meta.horizonAway); this.zenith.value.setRGB(...meta.zenith);
    this.blend = { a: G, b: this.photos.day, k: 0 };
    // the blended sky as one picture, for reflections in glass and water
    this.map = new THREE.RenderTarget(2048, 560, { type: THREE.HalfFloatType, depthBuffer: false }); this.map.texture.wrapS = THREE.RepeatWrapping; this.mapDirty = true;
    return this;
  }

  // a photograph as linear radiance, 512 wide, for the image-based lighting
  _decodeSmall(img, meta) {
    const W = 512, h = Math.round(img.height * W / img.width), cv = new OffscreenCanvas(W, h), cx = cv.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); cx.drawImage(img, 0, 0, W, h);
    const px = cx.getImageData(0, 0, W, h).data, out = new Float32Array(W * h * 3), lut = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255, l = Math.min(0.98, v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); lut[i] = Math.min(12, l / (1 - l)); }
    for (let i = 0; i < W * h; i++) { out[i * 3] = lut[px[i * 4]]; out[i * 3 + 1] = lut[px[i * 4 + 1]]; out[i * 3 + 2] = lut[px[i * 4 + 2]]; } void meta; return { W, h, data: out };
  }

  // Sky radiance for a world direction (used by the dome, and by glass and water for sharp reflections).
  radiance(dir, detail = true) {
    const d = normalize(dir), az = atan(d.z, d.x), elev = asin(clamp(d.y, -1, 1));
    if (!detail) return texture(this.map.texture, vec2(az.div(TAU), clamp(elev.add(0.06).div(Math.PI / 2 + 0.06), 0.002, 0.998))).level(0).rgb;
    const one = (tex, yaw, k, gain) => { const v = float(0.5).sub(this.warp(elev, k).div(Math.PI)).mul(this.vScale); return Sky.decode(tex.sample(vec2(clamp(az.sub(yaw).div(TAU).fract(), 0.00007, 0.99993), clamp(v, 0.001, 0.999))).rgb).mul(gain); };
    let col = mix(one(this.texA, this.yaw, this.warpK, this.gainA), one(this.texB, this.yawB, this.warpB, this.gainB), this.mixK);
    // Procedural detail: the photograph is soft at full size, so fine noise breaks up cloud edges and bodies.
    const p = vec3(d.x, d.y.mul(2.2), d.z).mul(float(1).div(d.y.abs().add(0.18)));
    const n = mx_fractal_noise_float(p.mul(5.5), 4, 2.1, 0.55);
    const lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    const blue = col.b.div(lum.add(1e-3));
    const cloudiness = smoothstep(1.55, 1.05, blue).mul(smoothstep(0.02, 0.25, d.y)).mul(this.cloudK);
    col = col.mul(float(1).add(n.mul(0.16).mul(cloudiness)));
    // Below the horizon the picture is only haze: fade it to the horizon colour of that side.
    const sunSide = dot(normalize(vec3(d.x, 0, d.z)), normalize(vec3(this.sunDirU.x, 0, this.sunDirU.z))).mul(0.5).add(0.5);
    const horizon = mix(this.hazeAway, this.hazeSun, pow(sunSide.max(0), 3.0));
    col = mix(col, horizon, smoothstep(0.0, -0.05, d.y));
    return col.mul(this.brightness);
  }

  // Haze colour seen along a view direction (for fog): warm towards the sun, cool blue away from it.
  haze(dir) {
    const d = normalize(dir);
    const sunSide = dot(normalize(vec3(d.x, 0, d.z)), normalize(vec3(this.sunDirU.x, 0, this.sunDirU.z))).mul(0.5).add(0.5);
    return mix(this.hazeAway, this.hazeSun, pow(sunSide.max(0), 3.0)).mul(this.brightness);
  }

  // Aerial perspective for everything in the scene: exponential haze that thins with height, coloured from the
  // sky photograph along the view direction (warm and bright towards the sun, cool away from it).
  // The amount along a ray is the exact integral of density(y) = d0 * exp(-y / H) from the camera to the surface.
  fogNode() {
    const d0 = this.fogDensity = uniform(0.00011), H = this.fogHeight = uniform(650);
    const toP = positionWorld.sub(cameraPosition), dist = length(toP), dir = toP.div(dist.max(0.001));
    const yc = cameraPosition.y.max(-20), yp = positionWorld.y.max(-20), dy = yp.sub(yc);
    const a = exp(yc.div(H).negate()), b = exp(yp.div(H).negate());
    const avg = select(abs(dy).greaterThan(1.0), a.sub(b).mul(H).div(dy), a);
    const f = float(1).sub(exp(d0.mul(avg).mul(dist).negate()));
    // forward scattering: haze glows around the sun
    const c = saturate(dot(dir, this.sunDirU));
    const glow = this.sunColorU.mul(this.glowK).mul(pow(c, 8.0).mul(0.03).add(pow(c, 64.0).mul(0.1))).mul(this.brightness);
    // towards the sun the horizon in the photograph is many times brighter than anything on the ground: a full-strength
    // haze of that colour would bleach whole districts, so the haze takes a share of it
    const d2 = normalize(dir), side = dot(normalize(vec3(d2.x, 0, d2.z)), normalize(vec3(this.sunDirU.x, 0, this.sunDirU.z))).mul(0.5).add(0.5);
    const hazeCol = mix(this.hazeAway, this.hazeSun.mul(0.45), pow(side.max(0), 5.0)).mul(this.brightness);
    return fog(hazeCol.add(glow), f);
  }

  build() {
    const { scene, camera } = this.gfx;
    scene.fogNode = this.fogNode();
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false });
    const sunDir = this.sunDirU;
    mat.colorNode = Fn(() => {
      const d = normalize(positionLocal);
      const up = this.upU; let col = this.radiance(d).mul(mix(float(1), mix(float(0.012), float(1), smoothstep(0.10, -0.10, d.y)), up)).toVar();
      /* the thin blue edge of the world */ col = col.add(vec3(0.16, 0.42, 1).mul(exp(d.y.add(0.045).abs().mul(-17)).mul(0.8).add(exp(d.y.add(0.045).abs().mul(-60)).mul(1.1))).mul(up).mul(this.brightness).mul(mix(float(0.35), float(1), this.sunK.min(1))));
      // The sun itself: a small bright disc and a tight glow (the photograph's own sun is clipped by the encoding).
      const c = dot(d, sunDir);
      const disc = smoothstep(0.99996, 0.99999, c);
      const glow = pow(saturate(c), 900.0).mul(6.0).add(pow(saturate(c), 60.0).mul(0.6));
      col = col.add(this.sunColorU.mul(disc.mul(4000.0).add(glow)).mul(this.brightness).mul(this.sunK));
      // the moon: half a degree and a bit, a few dark seas, a soft ring; and stars too fine for the photograph
      const M = this.moonDirU, mr = normalize(vec3(M.z, 0, M.x.negate())), mu = mr.cross(M), q = vec2(dot(d, mr), dot(d, mu)).div(0.0085), r = length(q), seas = mx_fractal_noise_float(vec3(q.mul(1.3), 4.2), 3, 2, 0.5).mul(0.35).add(0.8);
      const face = smoothstep(1.0, 0.94, r).mul(step(0.5, dot(d, M))), halo = pow(saturate(dot(d, M)), 700.0).mul(0.05).add(pow(saturate(dot(d, M)), 40.0).mul(0.012));
      const sp = d.mul(210), si = sp.floor(), sf = sp.fract().sub(0.5), sh = fract(sin(dot(si, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), star = step(0.9965, sh).mul(smoothstep(mix(float(0.2), float(0.3), up), 0.02, length(sf))).mul(fract(sh.mul(913.7)).mul(0.9).add(0.15)).mul(smoothstep(0.03, 0.3, d.y));
      col = col.add(vec3(0.72, 0.82, 1).mul(face.mul(seas).mul(1.5).add(halo).add(star.mul(face.oneMinus()).mul(0.5))).mul(this.moonK.max(up.mul(1.6).mul(step(0, d.y)))));
      // dither against banding in the smooth gradients
      const dn = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(160.0);
      return vec4(col.add(col.mul(dn).mul(4.0)), 1);
    })();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
    dome.scale.setScalar(9000);
    dome.frustumCulled = false;
    dome.renderOrder = -1000;
    dome.onBeforeRender = () => { dome.position.copy(camera.position); dome.updateMatrixWorld(); };
    dome.matrixAutoUpdate = true;
    scene.add(dome);
    this.dome = dome;
    // seen from very high up, what lies past the edge of the map is sea and weather
    { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, transparent: true }), d = normalize(positionLocal), g = d.xz.div(d.y.negate().max(0.02)), w = vec2(mx_noise_float(vec3(g.mul(0.5), 3.3)), mx_noise_float(vec3(g.mul(0.5), 9.1))).mul(0.5), n1 = mx_fractal_noise_float(vec3(g.add(w).mul(1.1), 1.7), 5, 2.1, 0.55), n2 = mx_noise_float(vec3(g.mul(0.3), 7.1)), c = smoothstep(0.02, 0.4, n1.add(n2.mul(0.6))), lit = vec3(0.85, 0.92, 1).mul(this.brightness).mul(this.hazeAway.g).mul(2.3), sea = vec3(0.016, 0.055, 0.105).mul(this.brightness).mul(this.hazeAway.g.mul(1.6)); m.colorNode = mix(mix(sea, lit, c.mul(0.85)), lit.mul(vec3(0.5, 0.72, 1)).mul(0.8), smoothstep(-0.3, -0.04, d.y).mul(0.8)); m.opacityNode = this.upU.mul(smoothstep(-0.035, -0.07, d.y)); const s = this.sea = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, TAU, Math.PI / 2, Math.PI / 2), m); s.name = 'sea and weather'; s.scale.setScalar(11800); s.frustumCulled = false; s.renderOrder = -999; s.visible = false; scene.add(s); }
    const bake = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, fog: false }); bake.toneMapped = false;
    bake.colorNode = Fn(() => { const q = uv(), az = q.x.mul(TAU), el = q.y.mul(Math.PI / 2 + 0.06).sub(0.06); return vec4(this.radiance(vec3(cos(el).mul(cos(az)), sin(el), cos(el).mul(sin(az)))).add(vec3(0.72, 0.82, 1).mul(this.moonK).mul(pow(saturate(dot(vec3(cos(el).mul(cos(az)), sin(el), cos(el).mul(sin(az))), this.moonDirU)), 4000.0)).mul(3)), 1); })();
    this._bake = new THREE.QuadMesh(bake); this.bakeMap();
    this._buildEnvironment();
  }

  bakeMap() { const r = this.gfx.renderer, o = r.getRenderTarget(), m = r.getMRT(); r.setMRT(null); r.setRenderTarget(this.map); this._bake.render(r); r.setRenderTarget(o); r.setMRT(m); this.mapDirty = false; }

  update() {
    { const t = Math.min(1, Math.max(0, (this.gfx.camera.position.y - 2600) / 6800)); this.upU.value = t * t * (3 - 2 * t); this.sea.visible = t > 0; this.sea.position.copy(this.gfx.camera.position); } this.dome.position.copy(this.gfx.camera.position); if (this.mapDirty) this.bakeMap();
  }

  // Image-based lighting from the same photograph: decoded on the CPU into a small float equirect map,
  // with the lower hemisphere filled by an estimate of light bounced off the city's ground.
  /* the light is made from the picture again at the next frame. It is made once and kept, so after anything that may have spoilt it (the first frames, a graphics card that went away) it is asked for anew */
  relight() { if (this.envTexture) { this.envTexture.needsUpdate = true; this.envTexture.needsPMREMUpdate = true; } }

  _buildEnvironment() {
    const W = 512, H = 256, data = this._env = new Float32Array(W * H * 4); this.ambient = [1, 1, 1]; this.fillEnvironment();
    const env = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.colorSpace = THREE.LinearSRGBColorSpace;
    env.minFilter = THREE.LinearFilter; env.magFilter = THREE.LinearFilter;
    env.flipY = false;
    env.needsUpdate = true;
    this.envTexture = env;
    this.gfx.scene.environment = env;
    this.gfx.scene.environmentIntensity = 1.2;      // a little extra stands in for light bounced between buildings
  }

  // the blend of the two photographs, turned and bent as on the dome, with the ground's bounce below the horizon
  fillEnvironment() {
    const W = 512, H = 256, data = this._env, { a: A, b: B, k } = this.blend, amb = [0, 0, 0], half = H / 2; let wsum = 0;
    const S = [[A, 1 - k, this.yaw.value, this.warpK.value, this.gainA.value], [B, k, this.yawB.value, this.warpB.value, this.gainB.value]].filter(s => s[1] > 0.001);
    for (let y = 0; y < half; y++) {
      const el = Math.PI / 2 - (y + 0.5) / H * Math.PI, w = Math.cos(el), row = (H - 1 - y) * W; for (let x = 0; x < W; x++) { const o = (row + x) * 4; data[o] = data[o + 1] = data[o + 2] = 0; data[o + 3] = 1; }
      for (const [P, share, yaw, bend, g] of S) {
        const s = P.small, sy = Math.min(s.h - 1, Math.max(0, Math.round((0.5 - this.warpJS(el, bend) / Math.PI) * (s.h / (0.5 + P.meta.below))))) * W, sh = ((-Math.round(W / 2) - Math.round(yaw / TAU * W)) % W + W * 2) % W, T = this.envTint || [1, 1, 1], r = g.r * share * T[0], gg = g.g * share * T[1], b = g.b * share * T[2];
        for (let x = 0; x < W; x++) { const o = (row + x) * 4, i = (sy + (x + sh) % W) * 3; data[o] += s.data[i] * r; data[o + 1] += s.data[i + 1] * gg; data[o + 2] += s.data[i + 2] * b; }
      }
      for (let x = 0; x < W; x += 4) { const o = (row + x) * 4; amb[0] += data[o] * w; amb[1] += data[o + 1] * w; amb[2] += data[o + 2] * w; } wsum += w * W / 4;
    }
    const a = this.ambient = amb.map(v => v / wsum), L = this.groundGlow || [0.05, 0.04, 0.03], ground = [a[0] * 0.24 + L[0], a[1] * 0.22 + L[1], a[2] * 0.19 + L[2]], top = (H - half) * W;
    for (let y = half; y < H; y++) { const t = Math.min(1, (y - half) / (H * 0.06)), row = (H - 1 - y) * W; for (let x = 0; x < W; x++) { const o = (row + x) * 4, s = (top + x) * 4; for (let c = 0; c < 3; c++) { const hz = Math.min(6, data[s + c]); data[o + c] = hz + (ground[c] - hz) * t; } data[o + 3] = 1; } }
    if (this.envTexture) { this.envTexture.needsUpdate = true; this.envTexture.needsPMREMUpdate = true; }
  }
}
