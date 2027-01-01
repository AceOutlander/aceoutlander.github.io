// Street furniture, rooftop plant and trees. Every one of them is a row in a small table (place, turn, how bent,
// where it was cut, how burnt, the last gust that hit it); each model is one instanced draw per level of detail, and
// the vertex shader does the bending, the cutting and the wind.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { 
  interleavedGradientNoise, screenCoordinate, Fn, attribute, textureLoad, texture, ivec2, int, float, vec2, vec3, vec4, cross, dot, mix, normalize, sin, cos, step, fract, abs, max as tmax, min as tmin, select,
  positionPrevious, normalLocal, positionWorld, smoothstep, length, floor, pow, exp, uniform, cameraViewMatrix, normalMap, saturate, atan, cameraPosition, normalView, positionViewDirection, fwidth, frontFacing, dFdx, dFdy, positionView,
} from 'three/tsl';

const turnU = uniform(0);
import { uploadRows } from './rows.js';
import { Broadcast, NEWS_H, NEWS_CARD, NEWS_TICK, NEWS_ROWS } from '../sim/broadcast.js';
import { StreetNames, posterTexture, screenTexture, POSTER_COLS, POSTER_ROWS, SCREEN_COLS, SCREEN_ROWS, NAME_COLS, NAME_ROWS } from './signs.js';

const TX = 8, ROW = 64, PER_ROW = ROW / TX;               // texels per prop, texture width, props per texture row
const KIND = ['atlas', 'lamp', 'red', 'amber', 'green', 'walk', 'stop', 'sign_text', 'sign_text_b', 'ad_panel', 'screen', 'tint', 'flag', 'neon'];
// 'flag' parts (flags, banners, washing) and 'neon' tubes take the same colour; v of their UV in quarters picks it, off-white, or one of two colours turned from it. Flags sway by u.
// 'tint' parts (canopies, bodywork, tarpaulins) take a colour of their own from the prop's b value: five bits each of red, green and blue
export const tintOf = hex => { const n = parseInt(hex.replace('#', ''), 16); return ((n >> 19) & 31) + (((n >> 11) & 31) << 5) + (((n >> 3) & 31) << 10); };
export const LENS = { RED: 1, AMBER: 2, GREEN: 4, WALK: 8, STOP: 16, LAMP: 32 };
const FAR = 1e9;

function packChannels(images, w = 160, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(w * h * 4).fill(255);
  images.forEach((im, k) => { g.clearRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) out[i * 4 + k] = d[i * 4]; });
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export class Props {
  constructor(env, max = 65536) {
    this.env = env; this.max = Math.ceil(max / PER_ROW) * PER_ROW;
    this.data = new Float32Array(this.max * TX * 4);
    this.tex = new THREE.DataTexture(this.data, ROW, this.max / PER_ROW, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this.types = {}; this.list = []; this.count = 0; this.free = [];
    this.type = new Array(this.max).fill(null); this.alive = new Uint8Array(this.max); this.cells = new Map(); this.cellOf = new Array(this.max).fill(null);
    this.moved = new Set(); this.rows = new Uint8Array(this.max / PER_ROW).fill(1); this.drawn = 0;
    this.clock = uniform(0); this.clockPrev = uniform(0); this.wind = uniform(new THREE.Vector3(0.8, 0, 0.6)); this.windK = uniform(1); this.lampK = uniform(1);
    this.names = new StreetNames(); this.posters = posterTexture(); this.screens = screenTexture(); this.news = Broadcast.screen();
    this._frustum = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._s = new THREE.Sphere(); this._box = new THREE.Box3();
  }

  async load(onProgress) {
    const base = new URL('../../assets/props/', import.meta.url).href, aniso = this.env.gfx.preset.anisotropy;
    const man = this.manifest = await (await fetch(base + 'manifest.json')).json();
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); await MeshoptDecoder.ready;
    const tl = new THREE.TextureLoader();
    const tex = async (f, srgb) => { const t = await tl.loadAsync(base + f); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    // The model files name their textures too, but the game loads its own copies: do not fetch them twice.
    loader.register(() => ({ name: 'skip', loadTexture: () => Promise.resolve(new THREE.Texture()) }));
    const set = async (n, orm = true) => { const [c, nn, o] = await Promise.all([tex(n + '_c.webp', true), tex(n + '_n.webp', false), orm ? tex(n + '_orm.webp', false) : null]); return { c, n: nn, orm: o }; };
    const sets = [...new Set(man.assets.map(a => a.file.replace('.glb', '')))], plain = sets.filter(f => !/^tree_/.test(f)), trees = sets.filter(f => /^tree_/.test(f)), total = sets.length * 2 + 1; let done = 0; const tick = v => { onProgress?.(++done / total); return v; };
    const files = {}; const glb = async f => { files[f] = (await loader.loadAsync(base + f)).scene; tick(); };
    const T = {};
    await Promise.all([
      ...sets.map(f => glb(f + '.glb')),
      ...plain.map(async n => { T[n] = tick(await set(n)); }),
      ...trees.map(f => f.slice(5)).map(async s => {
        const [bark, leaf, trans, imp] = await Promise.all([set('bark_' + s), set('leaves_' + s, false), tex('leaves_' + s + '_t.webp', false), set('tree_' + s + '_imp', false)]);
        for (const t of [leaf.c, leaf.n, trans, imp.c, imp.n]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        T['tree_' + s] = tick({ bark, leaf: { ...leaf, t: trans }, imp });
      }),
      // lens pattern, walking figure and hand share one small texture (red, green, blue)
      Promise.all(['lens', 'icon_walk', 'icon_stop'].map(f => tl.loadAsync(base + f + '.webp'))).then(L => { T.lens = tick(packChannels(L.map(t => t.image))); }),
    ]);
    const mats = {}, scale = this.env.gfx.preset.drawDist || 1;
    for (const a of man.assets) {
      const f = a.file.replace('.glb', ''), scene = files[a.file], tree = a.kind === 'tree';
      if (!mats[f]) mats[f] = tree ? this._treeMaterials(T[f]) : { solid: this._material(T[f], T), glass: this._glass() };
      const t = this.types[a.id] = { id: a.id, tree, info: a, min: a.bbox_min, max: a.bbox_max, lods: [], sw: a.lod_switch_m.map(d => d * scale), cull: (a.cull_m || 1500) * scale, imp: null, small: !tree && a.bbox_max[1] < 1.4 };
      t.cy = (t.min[1] + t.max[1]) / 2; t.r = Math.hypot(t.max[0] - t.min[0], t.max[1] - t.min[1], t.max[2] - t.min[2]) / 2 + 0.2;
      for (const [k, name] of a.nodes.entries()) {
        const node = scene.getObjectByName(name); if (!node) throw new Error('missing model ' + name);
        const g = this._merge(node, tree), L = this._mesh(g.solid, mats[f].solid, name, a.kind !== 'shop' && a.kind !== 'room' && (!t.small || k === 0), 256);
        L.mesh.layers.set(a.nodes.length < 2 ? 0 : k === 0 ? 1 : k > 1 ? 2 : 0);          // shadow ranges, see renderer.js
        if (g.glass) L.glass = this._mesh(g.glass, mats[f].glass, name + '_glass', false, 128);
        t.lods.push(L);
      }
      if (tree) t.imp = this._mesh(this._impostor(a.impostor), mats[f].imp, a.id + '_far', false, 512);
    }
    this._batch(); return this;
  }

  // Models that share a material are drawn in one go: their shapes end to end in one buffer, and a table that tells the
  // graphics card which part to draw how often. Two hundred kinds of thing then cost a dozen draw items.
  _batch() {
    const dev = this.env.gfx.renderer.backend.device; if (!dev || !dev.features.has('indirect-first-instance')) return;
    const all = this._all = Object.values(this.types).flatMap(t => [...t.lods.flatMap(l => l.glass ? [l, l.glass] : [l]), ...(t.imp ? [t.imp] : [])]), sets = new Map(); this.batches = [];
    for (const L of all) { const m = L.mesh, k = m.material.uuid + m.castShadow + m.layers.mask; let s = sets.get(k); if (!s) sets.set(k, s = []); s.push(L); }
    for (const S of sets.values()) {
      const g = new THREE.InstancedBufferGeometry(), names = Object.keys(S[0].geo.attributes).filter(n => n !== 'pid'), nv = S.reduce((a, L) => a + L.geo.attributes.position.count, 0), ni = S.reduce((a, L) => a + L.geo.index.count, 0);
      for (const n of names) { const z = S[0].geo.attributes[n].itemSize, a = new Float32Array(nv * z); let o = 0; for (const L of S) { a.set(L.geo.attributes[n].array, o); o += L.geo.attributes[n].array.length; } g.setAttribute(n, new THREE.BufferAttribute(a, z)); }
      const idx = new Uint32Array(ni), table = new Uint32Array(S.length * 5); let v = 0, q = 0; S.forEach((L, k) => { const I = L.geo.index.array; for (let i = 0; i < I.length; i++) idx[q + i] = I[i] + v; table.set([I.length, 0, q, 0, 0], k * 5); q += I.length; v += L.geo.attributes.position.count; });
      g.setIndex(new THREE.BufferAttribute(idx, 1)); g.instanceCount = 1; const m0 = S[0].mesh, mesh = new THREE.Mesh(g, m0.material), B = { S, geo: g, mesh, table: new THREE.IndirectStorageBufferAttribute(table, 5), cap: 1024, pid: null, offs: S.map((_, k) => k * 20) };
      B.pid = new THREE.InstancedBufferAttribute(new Float32Array(B.cap), 1); g.setAttribute('pid', B.pid); g.setIndirect(B.table, []); mesh.name = 'prop_set'; mesh.frustumCulled = false; mesh.castShadow = m0.castShadow; mesh.receiveShadow = true; mesh.layers.mask = m0.layers.mask; mesh.renderOrder = m0.renderOrder; mesh.visible = false;
      for (const L of S) { this.env.gfx.scene.remove(L.mesh); L.geo.dispose(); L.batch = B; } this.env.gfx.scene.add(mesh); this.batches.push(B);
    }
  }
  _flushBatches() {
    for (const B of this.batches) {
      let n = 0, ch = false; const T = B.table.array, was = B.geo.indirectOffset, offs = []; for (const L of B.S) { n += L.n; if (L.ch || L.n !== L.last) ch = true; } B.mesh.visible = n > 0 && !this.hide; if (!ch) continue; void was;
      if (n > B.cap) { while (B.cap < n) B.cap *= 2; B.pid = new THREE.InstancedBufferAttribute(new Float32Array(B.cap), 1); B.geo.setAttribute('pid', B.pid); }
      let o = 0; const P = B.pid.array; B.S.forEach((L, k) => { T[k * 5 + 1] = L.n; T[k * 5 + 4] = o; if (L.n) { const a = L.pid.array; for (let i = 0; i < L.n; i++) P[o + i] = a[i]; o += L.n; offs.push(k * 20); } L.last = L.n; L.ch = false; });
      B.pid.clearUpdateRanges(); B.pid.addUpdateRange(0, Math.max(1, o)); B.pid.needsUpdate = true; B.table.needsUpdate = true; B.geo.indirectOffset = offs;
    }
  }

  // All parts of a model in one geometry; glass apart, because it is see-through.
  _merge(root, tree) {
    root.updateMatrixWorld(true); const sets = { solid: [], glass: [] }, v = new THREE.Vector3(), nm = new THREE.Matrix3();
    root.traverse(o => {
      if (!o.isMesh) return; const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count, name = o.material.name;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), kind = new Float32Array(n), w = tree ? new Float32Array(n * 4) : null, col = tree ? new Float32Array(n * 3) : null;
      const k = tree ? (/^leaves/.test(name) ? 1 : 0) : Math.max(0, KIND.indexOf(name)); kind.fill(k); nm.getNormalMatrix(o.matrixWorld);
      const s = g.attributes.uv1, f = g.attributes.uv2, C = g.attributes.color;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); v.toArray(pos, i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
        if (U) { uv[i * 2] = U.getX(i); uv[i * 2 + 1] = U.getY(i); }
        if (tree) { w.set([s.getX(i), s.getY(i), f.getX(i), f.getY(i)], i * 4); col.set([C.getX(i), C.getY(i), C.getZ(i)], i * 3); }
      }
      sets[name === 'glass' ? 'glass' : 'solid'].push({ n, pos, nor, uv, kind, w, col, index: g.index ? Array.from(g.index.array) : [...Array(n).keys()] });
    });
    const out = {};
    for (const key of ['solid', 'glass']) {
      const L = sets[key]; if (!L.length) continue; const N = L.reduce((a, x) => a + x.n, 0), cat = (q, s) => { const a = new Float32Array(N * s); let o = 0; for (const x of L) { a.set(x[q], o); o += x[q].length; } return a; };
      const g = new THREE.InstancedBufferGeometry(), idx = []; let b = 0; for (const x of L) { for (const i of x.index) idx.push(i + b); b += x.n; }
      g.setIndex(N > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.setAttribute('position', new THREE.BufferAttribute(cat('pos', 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(cat('nor', 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(cat('uv', 2), 2)); g.setAttribute('pk', new THREE.BufferAttribute(cat('kind', 1), 1));
      if (tree) { g.setAttribute('tw', new THREE.BufferAttribute(cat('w', 4), 4)); g.setAttribute('tc', new THREE.BufferAttribute(cat('col', 3), 3)); }
      out[key] = g;
    }
    return out;
  }

  _impostor(i) {
    const g = new THREE.InstancedBufferGeometry(), s = i.size_m; g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-s / 2, 0, 0, s / 2, 0, 0, s / 2, s, 0, -s / 2, s, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setAttribute('pk', new THREE.Float32BufferAttribute([i.row, i.row, i.row, i.row], 1));
    return g;
  }

  _mesh(g, mat, name, shadow, cap) {
    const mk = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('pid', a); return a; };
    const mesh = new THREE.Mesh(g, mat), L = { mesh, geo: g, pid: mk(cap), cap, n: 0, tris: g.index.count / 3 }; g.instanceCount = 0;
    mesh.name = 'prop_' + name; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.visible = false; if (mat.transparent) mesh.renderOrder = 3;
    this.env.gfx.scene.add(mesh); return L;
  }

  // ---------------------------------------------------------------- shaders

  _nodes() {
    const pid = attribute('pid', 'float'), row = floor(pid.div(PER_ROW)), colm = pid.sub(row.mul(PER_ROW)).mul(TX);
    const T = i => textureLoad(this.tex, ivec2(int(colm.add(i + 0.5)), int(row.add(0.5))));
    const rot = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
    return { T, rot };
  }

  // bent over above a height, cut off above or below one, and shaken by whatever hit it last
  _shape(T, P, isDir) {
    const t5 = T(5), t6 = T(6);
    const turn = (v, axis, a) => { const c = cos(a), s = sin(a); return v.mul(c).add(cross(axis, v).mul(s)).add(axis.mul(dot(axis, v)).mul(float(1).sub(c))); };
    const axis = vec3(t6.y, 0, t6.x.negate()), k = smoothstep(t5.w.sub(0.25), t5.w.add(0.55), P.pos.y), piv = vec3(0, t5.w, 0);
    if (isDir) return turn(P.nor, axis, t5.z.mul(k));
    const lo = step(P.pos.y, t5.x), hi = step(t5.y, P.pos.y), far = lo.add(hi).min(1), r = length(P.pos.xz), keep = vec2(P.pos.x, P.pos.z).mul(tmin(1, float(0.13).div(tmax(r, 1e-3))).mul(step(0.35, r)).add(step(r, 0.35)));
    const cut = mix(P.pos, vec3(keep.x, tmax(tmin(P.pos.y, t5.y), t5.x), keep.y), far);
    return turn(cut.sub(piv), axis, t5.z.mul(k)).add(piv);
  }

  _material(S, T0) {
    const { T, rot } = this._nodes(), m = new THREE.MeshStandardNodeMaterial(), P = { pos: attribute('position', 'vec3'), nor: attribute('normal', 'vec3') }, noise = this.env.tex.noise;
    const wob = clock => { const g = T(7), t = clock.sub(g.w), a = g.z.mul(exp(t.mul(-2.4))).mul(cos(t.mul(17))).mul(step(0, t)); return vec3(g.x, 0, g.y).mul(a).mul(P.pos.y.mul(0.008).mul(smoothstep(0.2, 2, P.pos.y))); };
    /* cloth: every point swings by its own weight (u of the UV), out of step with its neighbours */
    const fw = attribute('uv', 'vec2').x.mul(step(abs(attribute('pk', 'float').sub(KIND.indexOf('flag'))), 0.5)), fph = P.pos.x.mul(0.9).add(P.pos.y.mul(0.7)).add(P.pos.z.mul(0.9)).add(T(4).x.mul(40));
    const flap = (clock, q) => rot(q, vec3(0.7, 0.1, 0.7)).mul(sin(clock.mul(2.6).add(fph)).mul(0.6).add(sin(clock.mul(4.3).add(fph.mul(1.7))).mul(0.4))).mul(fw).mul(this.windK.mul(0.07).add(0.04));
    m.positionNode = Fn((_, b) => {
      const t0 = T(0), t1 = T(1), v = this._shape(T, P, false).mul(t0.w).toVar();
      normalLocal.assign(normalize(rot(t1, this._shape(T, P, true))));
      if (b.needsPreviousData && b.needsPreviousData()) positionPrevious.assign(rot(T(3), v).add(T(2).xyz).add(wob(this.clockPrev)).add(flap(this.clockPrev, T(3))));
      return rot(t1, v).add(t0.xyz).add(wob(this.clock)).add(flap(this.clock, t1));
    })();
    const uv = attribute('uv', 'vec2'), k = attribute('pk', 'float').toVarying('ppK'), t4 = T(4).toVarying('ppS'), t6 = T(6).toVarying('ppB'), lp = P.pos.toVarying('ppL');
    const is = n => step(abs(k.sub(KIND.indexOf(n))), 0.5), bit = b => step(0.5, fract(floor(t4.y.add(0.5).div(b)).div(2)));
    const c = texture(S.c, uv).rgb, orm = texture(S.orm, uv), burn = t4.w, atlas = is('atlas');
    // each one a little different: tone, dust, streaks
    const seed = t4.x, n1 = texture(noise, lp.xy.mul(0.7).add(seed.mul(7.3)).add(lp.zz.mul(0.37))).g;
    /* canvas and bodywork: the prop's own colour, plain or in six stripes with off-white (v of the UV below a half; the model file counts v from the top) */
    const tb = t6.w.sub(step(32767.5, t6.w).mul(32768)).add(0.5), tB = floor(tb.div(1024)), tG = floor(tb.sub(tB.mul(1024)).div(32)), tR = floor(tb.sub(tB.mul(1024)).sub(tG.mul(32))), isTint = is('tint');
    const tintC = mix(pow(vec3(tR, tG, tB).add(0.5).div(32), vec3(2.2)), vec3(0.74, 0.71, 0.63), step(uv.y, 0.5).mul(step(0.5, fract(uv.x.mul(6)))));
    const isFlag = is('flag'), isNeon = is('neon'), base0 = pow(vec3(tR, tG, tB).add(0.5).div(32), vec3(2.2)), bnd = floor(uv.y.mul(4)), bandC = mix(mix(base0, vec3(0.74, 0.71, 0.63), step(0.5, bnd)), mix(base0.zxy, base0.yzx.mul(0.45).add(0.02), step(2.5, bnd)), step(1.5, bnd)), neonC = bandC.div(tmax(tmax(bandC.x, bandC.y), bandC.z).max(0.05));
    const wash = mix(vec3(1), base0.div(tmax(tmax(base0.x, base0.y), base0.z).max(0.05)), step(32767.5, t6.w).mul(atlas));          /* furniture may come with a wash of colour over it: its colour number plus 32768 */
    let col = mix(mix(c.mul(wash), tintC, isTint), bandC, isFlag).mul(mix(0.82, 1.12, fract(seed.mul(13.7)))).mul(mix(0.84, 1.06, n1));
    const cell = (i, cols, rows, u) => vec2(i.sub(floor(i.div(cols)).mul(cols)).add(u.x).div(cols), floor(i.div(cols)).add(u.y).div(rows));
    const u01 = vec2(uv.x.clamp(0.004, 0.996), uv.y.clamp(0.004, 0.996));
    const name = texture(this.names.tex, cell(mix(t4.z, t6.w, is('sign_text_b')), NAME_COLS, NAME_ROWS, u01)).rgb, isName = is('sign_text').add(is('sign_text_b')).min(1);
    const ad = texture(this.posters, cell(t4.z, POSTER_COLS, POSTER_ROWS, u01)).rgb, isAd = is('ad_panel');
    // screens change picture every nine seconds, wiped across in columns
    const sT = this.clock.div(9).add(t4.x.mul(8)), i0 = floor(sT), wipe = step(uv.x, smoothstep(0.9, 1.0, fract(sT))), si = i0.add(wipe), scr = si.sub(floor(si.div(8)).mul(8)), isScr = is('screen');
    const px = fract(uv.mul(vec2(280, 100))).sub(0.5), dots = mix(float(1), smoothstep(0.5, 0.25, length(px)).mul(1.6), smoothstep(0.5, 0.2, fwidth(uv.x).mul(280)));
    const N = this.news, si3 = si.sub(floor(si.div(3)).mul(3)), onAir = N.cut.greaterThan(-0.5), nOn = onAir.or(si3.lessThan(N.count)).select(1, 0).mul(isScr), nCell = onAir.select(N.cut, si3.min(1)), tick = step(0.845, uv.y), tx = uv.x.mul(0.8).add(this.clock.mul(0.075)).add(t4.x.mul(3)), row = floor(tx).sub(floor(floor(tx).div(NEWS_ROWS)).mul(NEWS_ROWS));
    const nuv = vec2(mix(u01.x, fract(tx).clamp(0.001, 0.999), tick), mix(nCell.add(u01.y.div(0.845).clamp(0.004, 0.996)).mul(NEWS_CARD), row.mul(NEWS_TICK).add(NEWS_CARD * 2).add(uv.y.sub(0.845).div(0.155).clamp(0.03, 0.97).mul(NEWS_TICK)), tick).div(NEWS_H)), newsC = texture(N.tex, nuv).grad(vec2(dFdx(uv.x), dFdx(uv.y).mul(0.42)), vec2(dFdy(uv.x), dFdy(uv.y).mul(0.42))).rgb;
    const isGame = step(0.5, t4.z).mul(isScr), gU = uv.x.mul(2), gameC = texture(this.screens, cell(floor(gU).clamp(0, 1).add(8), SCREEN_COLS, SCREEN_ROWS, vec2(fract(gU).clamp(0.01, 0.99), u01.y))).rgb;          /* an arcade machine plays its game: the left or right half of the screen's UV picks which */
    const scrC = mix(mix(texture(this.screens, cell(scr, SCREEN_COLS, SCREEN_ROWS, u01)).rgb, newsC, nOn), gameC.mul(1.25), isGame).mul(dots);
    const pack = texture(T0.lens, uv), lens = pack.r, off = vec3(0.03).add(vec3(0.24, 0.02, 0.02).mul(is('red'))).add(vec3(0.22, 0.12, 0.015).mul(is('amber'))).add(vec3(0.015, 0.16, 0.08).mul(is('green'))).mul(lens.mul(0.7).add(0.3));
    const lampOff = is('lamp').mul(vec3(0.62, 0.61, 0.57)), ped = is('walk').add(is('stop')).min(1), glassy = is('red').add(is('amber')).add(is('green')).add(ped).add(isScr).add(isAd).add(is('lamp')).min(1);
    col = col.mul(atlas.add(isTint).add(isFlag)).add(neonC.mul(0.22).add(0.04).mul(isNeon)).add(name.mul(isName)).add(ad.mul(0.55).mul(isAd)).add(vec3(0.012).mul(isScr)).add(lampOff).add(off.mul(float(1).sub(atlas).sub(isName).sub(isAd).sub(isScr).sub(is('lamp')).sub(isTint).sub(isFlag).sub(isNeon).max(0)));
    const soot = saturate(burn.mul(1.7).sub(n1.mul(0.6))); col = mix(col, vec3(0.022, 0.02, 0.019), soot);
    m.colorNode = col; m.roughnessNode = mix(mix(mix(orm.g, 0.34, isName.add(glassy).add(isNeon).min(1)), 0.78, isTint.add(isFlag)), 0.95, soot); m.metalnessNode = orm.b.mul(atlas).mul(float(1).sub(soot)); const ind = T(2).w.toVarying('ppI'), nUp = normalize(rot(T(1), P.nor)).y.toVarying('ppU'); m.aoNode = mix(float(1), orm.r, atlas).mul(ind.mul(0.86).oneMinus());
    const roomLight = vec3(1, 0.9, 0.76).mul(mix(0.32, 0.78, nUp.mul(0.5).add(0.5))).mul(ind).mul(this.lampK).mul(mix(float(1), orm.r, atlas));
    m.normalNode = normalMap(texture(S.n, uv), vec2(atlas, atlas));
    const live = float(1).sub(soot), wt = pack.g, st = pack.b;
    m.emissiveNode = vec3(1, 0.05, 0.03).mul(is('red')).mul(bit(LENS.RED)).add(vec3(1, 0.5, 0.03).mul(is('amber')).mul(bit(LENS.AMBER))).add(vec3(0.05, 1, 0.5).mul(is('green')).mul(bit(LENS.GREEN))).mul(lens.mul(3.2).add(0.4))
      .add(vec3(0.85, 0.95, 1).mul(is('walk')).mul(wt).mul(bit(LENS.WALK)).mul(3)).add(vec3(1, 0.3, 0.03).mul(is('stop')).mul(st).mul(bit(LENS.STOP)).mul(3))
      .add(vec3(1, 0.85, 0.62).mul(is('lamp')).mul(bit(LENS.LAMP)).mul(this.lampK.add(this.env.nightU.mul(16)))).add(ad.mul(isAd).mul(bit(LENS.LAMP)).mul(this.lampK.mul(0.25).add(0.12))).add(scrC.mul(isScr).mul(bit(LENS.LAMP)).mul(1.35)).add(neonC.mul(isNeon).mul(bit(LENS.LAMP)).mul(this.lampK.mul(0.4).add(this.env.nightU.mul(6)).add(0.3))).mul(live).add(col.mul(roomLight));
    return m;
  }

  _glass() {
    const { T, rot } = this._nodes(), m = new THREE.MeshPhysicalNodeMaterial(), P = { pos: attribute('position', 'vec3'), nor: attribute('normal', 'vec3') };
    m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide;
    m.positionNode = Fn(() => { const t0 = T(0), t1 = T(1); normalLocal.assign(normalize(rot(t1, this._shape(T, P, true)))); return rot(t1, this._shape(T, P, false).mul(t0.w)).add(t0.xyz); })();
    const broken = T(6).z.toVarying('pgB'), lp = P.pos.toVarying('pgL'), n = texture(this.env.tex.noise, lp.xy.mul(1.3).add(lp.zz)).a, f = pow(float(1).sub(saturate(abs(dot(normalView, positionViewDirection)))), 4.0);
    m.colorNode = Fn(() => { broken.greaterThan(0.5).and(n.lessThan(0.8)).discard(); return vec3(0.28, 0.33, 0.34); })(); m.roughnessNode = float(0.05); m.metalnessNode = float(0); m.opacityNode = float(0.13).add(f.mul(0.6)).add(smoothstep(0.5, 0.8, n).mul(0.07));
    return m;
  }

  _treeMaterials(S) {
    const { T, rot } = this._nodes(), m = new THREE.MeshPhysicalNodeMaterial(), P = { pos: attribute('position', 'vec3'), nor: attribute('normal', 'vec3') }, noise = this.env.tex.noise, sun = this.env.sunIrradiance;
    const w = attribute('tw', 'vec4'), leaf = attribute('pk', 'float');
    // wind: the whole crown leans and recovers, limbs follow at their own pace, leaves tremble; a blast throws it all aside and it swings back
    const sway = (v, clock, t0) => {
      const ph = w.y.mul(6.283), sw = w.x, gust = texture(noise, t0.xz.mul(0.006).sub(this.wind.xz.mul(clock.mul(0.012)))).r.sub(0.3).mul(1.9).clamp(0.1, 1.5).mul(this.windK);
      const d = this.wind.mul(gust.mul(sin(clock.mul(1.15).add(ph)).mul(0.5).add(0.55)).mul(sw).mul(0.34)).add(vec3(cos(clock.mul(1.7).add(ph.mul(1.7))), sin(clock.mul(2.1).add(ph)).mul(0.5), sin(clock.mul(1.43).add(ph.mul(2.3)))).mul(sw).mul(gust).mul(0.075));
      const fl = vec3(sin(clock.mul(6.1).add(v.x.mul(3)).add(v.y.mul(2))), sin(clock.mul(7.3).add(v.z.mul(3))), cos(clock.mul(5.7).add(v.y.mul(4)))).mul(w.z).mul(gust.mul(0.035).add(0.006));
      const g = T(7), t = clock.sub(g.w), on = step(0, t), b = g.z.mul(exp(t.mul(-0.95))).mul(cos(t.mul(4.6).add(w.y.mul(1.3)))).mul(on), leafy = g.z.mul(exp(t.mul(-1.5))).mul(on);
      return d.add(fl.mul(leafy.mul(5).add(1))).add(vec3(g.x, abs(b).mul(-0.16), g.y).mul(b).mul(sw.mul(1.5).add(P.pos.y.mul(0.012))));
    };
    m.positionNode = Fn((_, b) => {
      const t0 = T(0), t1 = T(1), v = this._shape(T, P, false).mul(t0.w).toVar(), up = step(P.pos.y, T(5).y);
      normalLocal.assign(normalize(rot(t1, this._shape(T, P, true))));
      if (b.needsPreviousData && b.needsPreviousData()) positionPrevious.assign(rot(T(3), v).add(T(2).xyz).add(sway(v, this.clockPrev, T(2)).mul(up)));
      return rot(t1, v).add(t0.xyz).add(sway(v, this.clock, t0).mul(up));
    })();
    m.side = THREE.DoubleSide; m.metalnessNode = float(0);
    const uv = attribute('uv', 'vec2'), k = leaf.toVarying('ptK'), tc = attribute('tc', 'vec3').toVarying('ptC'), t4 = T(4).toVarying('ptS'), loss = T(6).z.toVarying('ptL'), lp = P.pos.toVarying('ptP'), oc = w.w.toVarying('ptO');
    const nW = normalize(rot(T(1), this._shape(T, P, true))).toVarying('ptN'), isLeaf = step(0.5, k), burn = t4.w;
    const lc = texture(S.leaf.c, uv), bc = texture(S.bark.c, uv).rgb, lt = texture(S.leaf.t, uv).r, bo = texture(S.bark.orm, uv), ln = texture(S.leaf.n, uv).xyz.mul(2).sub(1), bn = texture(S.bark.n, uv).xyz.mul(2).sub(1);
    const tone = mix(vec3(0.86, 0.94, 0.9), vec3(1.16, 1.03, 0.82), fract(t4.x.mul(5.3))).mul(mix(0.84, 1.1, fract(t4.x.mul(11.9)))), n1 = texture(noise, lp.xz.mul(0.21).add(lp.yy.mul(0.13)).add(t4.x)).g;
    const char = saturate(burn.mul(1.8).sub(n1.mul(0.7)));
    // a card seen edge-on is only a smear: it fades out in a leaf-sized pattern before that
    const face = normalize(cross(dFdx(positionView), dFdy(positionView))), edge = abs(dot(face, positionViewDirection)), fade = isLeaf.mul(step(edge, fract(sin(dot(floor(uv.mul(22)), vec2(12.9898, 78.233))).mul(43758.5)).mul(0.3).add(0.12)));
    m.colorNode = Fn(() => {
      fade.greaterThan(0.5).discard();
      // a crown between the lens and him opens up: leaves near the camera vanish one by one, then the twigs
      const near = length(positionView), pick = fract(sin(dot(floor(lp.mul(vec3(5.3))), vec3(41.3, 17.9, 63.1))).mul(43758.5));
      // wood turns to glass in a fine pattern that changes every frame, which the temporal smoothing blends to an even veil
      const veil = interleavedGradientNoise(screenCoordinate.xy.add(turnU.mul(5.588238)));
      mix(veil, pick, isLeaf).lessThan(mix(smoothstep(4.2, 1.5, near).mul(1.02), smoothstep(7.0, 3.2, near), isLeaf)).discard();
      // leaves keep their mass as they shrink: the cut-out threshold falls with the size on screen
      const cutoff = mix(0.42, 0.2, smoothstep(0.004, 0.03, fwidth(uv.x)));
      isLeaf.greaterThan(0.5).and(lc.a.lessThan(cutoff).or(fract(sin(dot(floor(lp.mul(3.1)), vec3(12.99, 78.23, 37.7))).mul(43758.5)).lessThan(loss))).discard();
      const c = mix(bc.mul(tc).mul(0.9), lc.rgb.mul(tc).mul(tone).mul(1.15), isLeaf);
      // inside a broken trunk: pale splintered wood
      const wood = vec3(0.5, 0.36, 0.2).mul(texture(noise, vec2(lp.x.add(lp.z).mul(3), lp.y.mul(0.4))).g.mul(0.7).add(0.55));
      return mix(mix(wood, c, tmax(isLeaf, step(0.5, float(frontFacing)))), vec3(0.018, 0.016, 0.014), char);
    })();
    m.roughnessNode = mix(mix(bo.g, 0.66, isLeaf), 0.95, char); m.aoNode = mix(bo.r, float(1), isLeaf).mul(mix(0.55, 1, oc));
    const nV = cameraViewMatrix.transformDirection(nW);
    const nB = nV.add(mix(vec3(bn.xy.mul(0.7), 0), vec3(ln.xy.mul(0.62), 0), isLeaf));
    m.normalNode = normalize(vec3(nB.xy, mix(nB.z, abs(nB.z).add(0.12), isLeaf))); m.specularIntensityNode = mix(float(0.6), float(0.28), isLeaf);
    // sunlight coming through the leaves
    const L = this.env.sky.sunDirU, V = normalize(cameraPosition.sub(positionWorld)), thru = pow(saturate(dot(V, L.negate()).mul(0.5).add(0.5)), 3.0).mul(0.75).add(saturate(dot(nW, L).negate()).mul(0.35));
    m.emissiveNode = lc.rgb.mul(vec3(1.25, 1.2, 0.5)).mul(tone).mul(lt).mul(sun).mul(thru).mul(pow(oc, 2.5)).mul(0.24).mul(isLeaf).mul(float(1).sub(char));

    // ---- far away: a flat picture turned to the camera ----
    const im = new THREE.MeshStandardNodeMaterial(), t0 = T(0), t1 = T(1), yaw = atan(t1.y, t1.w).mul(2), toC = cameraPosition.sub(t0.xyz), a = atan(toC.x, toC.z), right = vec3(cos(a), 0, sin(a).negate());
    im.positionNode = Fn(() => { normalLocal.assign(vec3(sin(a), 0, cos(a))); const p = attribute('position', 'vec3'); return t0.xyz.add(right.mul(p.x.mul(t0.w))).add(vec3(0, p.y.mul(t0.w), 0)); })();
    const view = floor(fract(a.sub(yaw).div(6.28318).add(1 / 16).add(2)).mul(8)).toVarying('piV'), irow = attribute('pk', 'float'), iuv = vec2(attribute('uv', 'vec2').x.add(floor(view.add(0.5))).div(8), attribute('uv', 'vec2').y.add(irow).div(3));
    const ic = texture(S.imp.c, iuv), inn = texture(S.imp.n, iuv).xyz.mul(2).sub(1), i4 = t4;
    const tone2 = mix(vec3(0.86, 0.94, 0.9), vec3(1.16, 1.03, 0.82), fract(i4.x.mul(5.3))).mul(mix(0.84, 1.1, fract(i4.x.mul(11.9))));
    im.colorNode = Fn(() => { ic.a.lessThan(0.38).or(loss.greaterThan(0.6)).discard(); return ic.rgb.mul(tone2).mul(1.05); })(); im.roughnessNode = float(0.75); im.metalnessNode = float(0);
    im.normalNode = normalize(inn); im.side = THREE.DoubleSide;
    return { solid: m, imp: im };
  }

  // ---------------------------------------------------------------- the table

  spawn(type, x, y, z, yaw = 0, { scale = 1, seed = Math.random(), a = 0, b = 0, lens = 0, indoor = 0, wood = false } = {}) {
    const t = this.types[type]; if (!t) throw new Error('no such prop: ' + type);
    const i = this.free.length ? this.free.pop() : this.count < this.max ? this.count++ : -1; if (i < 0) return -1; this._anew = true;
    this.type[i] = t; this.alive[i] = 1; const d = this.data, o = i * TX * 4; d.fill(0, o, o + TX * 4);
    d[o + 3] = scale; d[o + 16] = seed; d[o + 17] = lens; d[o + 18] = a; d[o + 20] = -FAR; d[o + 21] = FAR; d[o + 27] = b; d[o + 31] = -100; d[o + 11] = indoor;
    this.place(i, x, y, z, 0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)); this.still(i); if (wood) { const c = this.cellOf[i]; if (c.wood === undefined) c.wood = true; } else this.cellOf[i].wood = false; return i;
  }
  despawn(i) { if (!this.alive[i]) return; this._anew = true; this.alive[i] = 0; this._leave(i); this.free.push(i); this.moved.delete(i); }
  _leave(i) { const c = this.cellOf[i]; if (c) { const k = c.indexOf(i); if (k >= 0) { c[k] = c[c.length - 1]; c.pop(); } this.cellOf[i] = null; } }
  place(i, x, y, z, qx, qy, qz, qw) {
    const d = this.data, o = i * TX * 4; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 4] = qx; d[o + 5] = qy; d[o + 6] = qz; d[o + 7] = qw; this.moved.add(i); this.rows[i >> 3] = 1;
    const key = Math.floor(x / 64) * 4096 + Math.floor(z / 64); let c = this.cells.get(key); if (!c) { c = []; c.cx = (Math.floor(x / 64) + 0.5) * 64; c.cz = (Math.floor(z / 64) + 0.5) * 64; c.y0 = 1e9; c.y1 = -1e9; c.reach = 0; this.cells.set(key, c); } if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
    if (this.cellOf[i] !== c) { this._leave(i); c.push(i); this.cellOf[i] = c; }
  }
  still(i) { const d = this.data, o = i * TX * 4; for (let j = 0; j < 8; j++) if (j !== 3) d[o + 8 + j] = d[o + j]; this.rows[i >> 3] = 1; }
  indoor(i, v) { this._set(i, 11, v); }
  _set(i, k, v) { const o = i * TX * 4 + k; if (this.data[o] !== v) { this.data[o] = v; this.rows[i >> 3] = 1; } }
  lens(i, v) { this._set(i, 17, v); }
  burn(i, v) { this._set(i, 19, v); }
  cut(i, lo, hi) { this._set(i, 20, lo); this._set(i, 21, hi); }
  // direction in the prop's own space
  bend(i, angle, height, dx, dz) { this._set(i, 22, angle); this._set(i, 23, height); this._set(i, 24, dx); this._set(i, 25, dz); }
  broken(i, v) { this._set(i, 26, v); }
  gust(i, dx, dz, k) { const o = i * TX * 4, d = this.data, now = this.clock.value, left = d[o + 30] * Math.exp((d[o + 31] - now) * 0.95); if (k < left * 0.8) return; d[o + 28] = dx; d[o + 29] = dz; d[o + 30] = k; d[o + 31] = now; this.rows[i >> 3] = 1; }

  update(dt, camera) {
    this.clockPrev.value = this.clock.value; this.clock.value += dt; if (this.env.gfx.traaPass) turnU.value = (turnU.value + 1) % 32;
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._frustum.setFromProjectionMatrix(this._m, camera.coordinateSystem, camera.reversedDepth);
    /* what is in the picture is chosen anew only every second frame while the camera hardly moves: the lists of the frame before still fit */
    { const e = camera.matrixWorld.elements, p = camera.position, K = this._kept || (this._kept = { x: 1e9, y: 0, z: 0, fx: 0, fy: 0, fz: 0, fov: 0, n: 9, hide: false });
      if (!this._anew && K.n < 1 && K.hide === !!this.hide && K.fov === camera.fov && Math.abs(p.x - K.x) + Math.abs(p.y - K.y) + Math.abs(p.z - K.z) < 0.5 && e[8] * K.fx + e[9] * K.fy + e[10] * K.fz > 0.9998) { K.n++; uploadRows(this.renderer, this.tex, this.rows); return; }
      K.x = p.x; K.y = p.y; K.z = p.z; K.fx = e[8]; K.fy = e[9]; K.fz = e[10]; K.fov = camera.fov; K.n = 0; K.hide = !!this.hide; this._anew = false; }
    const c = camera.position, d = this.data, zoom = Math.tan(camera.fov * Math.PI / 360) / Math.tan(31 * Math.PI / 180), all = this._all || (this._all = Object.values(this.types).flatMap(t => [...t.lods.flatMap(l => l.glass ? [l, l.glass] : [l]), ...(t.imp ? [t.imp] : [])]));
    for (const l of all) l.n = 0; let drawn = 0, tris = 0;
    const push = (l, i) => { if (l.n >= l.cap) { l.cap *= 2; const a = new THREE.InstancedBufferAttribute(new Float32Array(l.cap), 1); a.array.set(l.pid.array); if (!l.batch) l.geo.setAttribute('pid', a); l.pid = a; } if (l.pid.array[l.n] !== i) { l.pid.array[l.n] = i; l.ch = true; } l.n++; drawn++; tris += l.tris; };
    for (const cell of this.cells.values()) {
      if (!cell.length) continue; const cx = cell.cx - c.x, cz = cell.cz - c.z, cd = Math.sqrt(cx * cx + cz * cz); if (cd > (cell.wood ? 4200 : 1650)) continue;
      if (cd > 120) { this._s.center.set(cell.cx, (cell.y0 + cell.y1) / 2 + 8, cell.cz); this._s.radius = 62 + (cell.y1 - cell.y0) / 2; if (!this._frustum.intersectsSphere(this._s)) continue; }
      // a whole patch of wood far off: every tree its flat picture, no questions asked
      if (cell.wood && cd > 330 * Math.max(1, 1 / zoom)) { for (const i of cell) push(this.type[i].imp, i); continue; }
      for (const i of cell) {
        const o = i * TX * 4, t = this.type[i], ex = d[o] - c.x, ey = d[o + 1] - c.y, ez = d[o + 2] - c.z, D = Math.sqrt(ex * ex + ey * ey + ez * ez), k = D * zoom; if (k > t.cull) continue;
        if (D > (t.small ? 6 : 55)) { this._s.center.set(d[o], d[o + 1] + t.cy, d[o + 2]); this._s.radius = t.r; if (!this._frustum.intersectsSphere(this._s)) continue; }
        let l = 0; while (l < t.sw.length && k > t.sw[l]) l++;
        if (l < t.lods.length) { const L = t.lods[l]; push(L, i); if (L.glass) push(L.glass, i); } else if (t.imp) push(t.imp, i); else push(t.lods[t.lods.length - 1], i);
      }
    }
    if (this.batches) this._flushBatches(); else for (const l of all) { l.mesh.visible = l.n > 0 && !this.hide; l.geo.instanceCount = l.n; if (l.n && l.ch) { l.pid.needsUpdate = true; l.ch = false; } }
    uploadRows(this.renderer, this.tex, this.rows);
    this.drawn = drawn; this.tris = tris;
  }
  endFrame() { for (const i of this.moved) this.still(i); this.moved.clear(); }
}
