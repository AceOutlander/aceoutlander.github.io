// People: every pedestrian, police officer, soldier and criminal is drawn from here. Each character model is one
// instanced draw per level of detail; the skeleton animation is not run per person on the CPU but read by the
// vertex shader from a texture that holds every frame of every clip (baked once at load). A second small texture
// holds each person's place, facing and the two animation frames being blended, for this frame and the previous
// one (the previous one gives correct motion vectors for the temporal anti-aliasing).
import * as THREE from 'three/webgpu';
import { oneDraw } from './onedraw.js';
import { salute, cuffed, atEase, EXTRA_ROWS } from './poses.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Fn, attribute, textureLoad, texture, ivec2, int, float, vec2, vec3, vec4, cross, dot, mix, normalize, select, sin, cos, step, fract,
  positionPrevious, normalWorld, normalLocal, uv, screenCoordinate, normalMap, uniform, length, smoothstep, positionGeometry, floor, abs, max, uniformArray,
} from 'three/tsl';

const FPS = 30;
const JOINTS = 52;
// Texels per skeleton in the bone texture: per joint its rotation from the rest pose, and where the joint itself is.
// The position must be the joint's own (not the skinning matrix's translation, which depends on the rotation):
// only then does blending two poses keep hands and fingers on their arms.
const BW = JOINTS * 2;
const PW = 5;                   // texels per person in the people texture
const DYN_ROWS = 88, RAG_ROWS = 64;            // spare rows per skeleton for poses written at run time (ragdolls, aiming)
const LOD_NEAR = 16, LOD_MID = 48;

export class People {
  constructor(env, max = 400) {
    this.env = env;
    this.max = max;
    this.kits = uniformArray(Array.from({ length: 15 }, (_, i) => i === 14 ? new THREE.Vector3(0.5, 0.78, 1) : i === 13 ? new THREE.Vector3(0.42, 0.02, 0.015) : new THREE.Vector3(0.5, 0.5, 0.5)), 'vec3');          // shirts: 1 to 4 a team's strip, 5 to 12 a supporter's, 13 Ironvale's red
    this.chars = [];              // { id, sex, skel (0 male, 1 female), tags, height, layer, lods: [mesh x3] }
    this.byId = {};
    this.clips = [{}, {}];        // per skeleton: name -> { row, frames, dur, loop, speed, travel }
    this.count = 0;               // high-water mark of used slots
    this.free = [];
    const n = max;
    this.alive = new Uint8Array(n);
    this.char = new Int16Array(n);
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.pz = new Float32Array(n); this.yaw = new Float32Array(n);
    this.scale = new Float32Array(n); this.fade = new Float32Array(n); this.indoor = new Float32Array(n); this.fresh = new Uint8Array(n);
    this.hidden = new Uint8Array(n); this.look = new Uint8Array(n);          /* which clothes: 0 as made, 1 to 3 other colours (assets/people/cloth) */
    this.dyn = new Int16Array(n);                   // 0, or 1 + the run-time pose row this person is drawn from (ragdolls)
    this.dynRows = RAG_ROWS; this.armRows = DYN_ROWS - RAG_ROWS; this.arms = null; this.skel = [null, null];
    // animation: the current clip (1) and the one being faded out (0)
    this.c0 = new Array(n).fill(null); this.c1 = new Array(n).fill(null);
    this.t0 = new Float32Array(n); this.t1 = new Float32Array(n);
    this.rate0 = new Float32Array(n); this.rate1 = new Float32Array(n); this.pace = new Float32Array(n);
    this.mix = new Float32Array(n).fill(1); this.mixDur = new Float32Array(n).fill(0.25);
    this.done = new Uint8Array(n);
    this.data = new Float32Array(n * PW * 4);
    this.tex = new THREE.DataTexture(this.data, PW, n, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false;
    this.tex.needsUpdate = true;
    this._frustum = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._s = new THREE.Sphere(new THREE.Vector3(), 1.4);
    this.drawn = 0; this.tris = 0;
  }

  async load(onProgress) {
    const base = this.base = new URL('../../assets/people/', import.meta.url).href;
    const manifest = this.manifest = await (await fetch(base + 'manifest.json')).json();
    const loader = new GLTFLoader();
    const list = manifest.characters;
    const S = this.env.gfx.preset.label === 'Low' || this.env.gfx.preset.label === 'Medium' ? 512 : 1024;
    const NS = S / 2;
    const colors = new Uint8Array(list.length * S * S * 4), normals = new Uint8Array(list.length * NS * NS * 4);
    const canvas = new OffscreenCanvas(S, S), cx = canvas.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high';
    let loaded = 0;
    const total = list.length + 2;
    const tick = () => onProgress?.(++loaded / total * 0.8);
    const skelFiles = ['male', 'female'].map(s => loader.loadAsync(base + manifest.skeletons[s].animationFile).then(g => { tick(); return g; }));
    const refs = [null, null], looks = this.looks = await fetch(base + 'cloth/looks.json').then(r => r.json()).catch(() => ({}));
    // a few at a time: the files are small but each brings two textures
    const queue = list.map((c, i) => [c, i]);
    const work = async () => {
      for (;;) {
        const job = queue.shift(); if (!job) return;
        const [c, layer] = job;
        const g = await loader.loadAsync(base + c.file);
        const skel = c.skeleton === 'female' ? 1 : 0;
        const ch = { id: c.id, sex: c.sex, skel, tags: c.tags || [], height: c.height, layer, lods: [], src: [], tris: [] };
        let mat = null;
        g.scene.traverse(o => { if (o.isSkinnedMesh) { const l = /LOD(\d)/.exec(o.name); if (l) { ch.src[+l[1]] = o; mat = o.material; } } });
        if (!refs[skel]) refs[skel] = { scene: g.scene, mesh: ch.src[0] };
        const grab = (img, size, out, isColor) => {
          cx.clearRect(0, 0, size, size);
          cx.globalCompositeOperation = 'copy';
          cx.drawImage(img, 0, 0, size, size);
          const px = cx.getImageData(0, 0, size, size).data;
          if (isColor && mat.alphaTest > 0) bleed(px, size);
          out.set(px, layer * size * size * 4);
        };
        grab(mat.map.image, S, colors, true);
        grab(mat.normalMap.image, NS, normals, false);
        { /* two of its channels say what is cloth, shoe, hair or hat (tools: people/variants.mjs); the third part of the bumps follows from the other two */
          const o = layer * NS * NS * 4, n = NS * NS; let m = null; if (looks[c.id]) try { const b = await createImageBitmap(await (await fetch(base + 'cloth/' + c.id + '.webp')).blob(), { colorSpaceConversion: 'none' }); cx.globalCompositeOperation = 'copy'; cx.drawImage(b, 0, 0, NS, NS); b.close(); m = cx.getImageData(0, 0, NS, NS).data; } catch { m = null; }
          for (let i = 0; i < n; i++) { normals[o + i * 4 + 2] = m ? m[i * 4] : 0; normals[o + i * 4 + 3] = m ? m[i * 4 + 1] : 0; } }
        for (const t of [mat.map, mat.normalMap]) { t.image.close?.(); t.dispose(); }
        this.chars[layer] = ch; this.byId[c.id] = ch;
        tick();
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    const anims = await Promise.all(skelFiles);

    const mkArray = (data, size, srgb) => {
      const t = new THREE.DataArrayTexture(data, size, size, list.length);
      t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.anisotropy = Math.min(4, this.env.gfx.preset.anisotropy);
      t.needsUpdate = true;
      return t;
    };
    this.colorTex = mkArray(colors, S, true);
    this.normalTex = mkArray(normals, NS, false);
    const lk = new Float32Array(5 * 4 * list.length * 4).fill(-1); for (const [i, c] of list.entries()) { const L = looks[c.id]; if (L) for (let v = 1; v < 4; v++) for (let p = 0; p < 5; p++) { const t = L.v[v - 1][p]; if (t) lk.set([t[0], t[1], t[2], L.y[p]], ((i * 4 + v) * 5 + p) * 4); } }
    this.lookTex = new THREE.DataTexture(lk, 5, 4 * list.length, THREE.RGBAFormat, THREE.FloatType); this.lookTex.minFilter = this.lookTex.magFilter = THREE.NearestFilter; this.lookTex.generateMipmaps = false; this.lookTex.needsUpdate = true;

    // ---- bake every clip of both skeletons into the bone texture ----
    const frames = [0, 1].map(s => manifest.clips.reduce((a, c) => a + c[s ? 'female' : 'male'].frames, 0));
    const H = this.boneRows = Math.max(...frames) + EXTRA_ROWS + DYN_ROWS;
    const bone = this.boneData = new Float32Array(BW * 2 * H * 4);
    this.dynBase = H - DYN_ROWS;
    this.dynData = new Float32Array(BW * 2 * DYN_ROWS * 4);
    this.dynTex = new THREE.DataTexture(this.dynData, BW * 2, DYN_ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.dynTex.minFilter = this.dynTex.magFilter = THREE.NearestFilter; this.dynTex.generateMipmaps = false; this.dynTex.needsUpdate = true;
    this._dynPos = new THREE.Vector2(0, this.dynBase);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let s = 0; s < 2; s++) {
      const ref = refs[s];
      if (!ref) continue;
      const key = s ? 'female' : 'male';
      const sk = ref.mesh.skeleton;
      {
        // the skeleton on the CPU side: parents, rest pose and its inverse (for ragdolls and attachments)
        const info = this.skel[s] = { names: sk.bones.map(b => b.name), index: {}, parent: new Int8Array(JOINTS), bindQ: new Float32Array(JOINTS * 4), bindP: new Float32Array(JOINTS * 3), ibmQ: new Float32Array(JOINTS * 4), ibmP: new Float32Array(JOINTS * 3) };
        for (let j = 0; j < JOINTS; j++) {
          info.index[sk.bones[j].name] = j;
          info.parent[j] = sk.bones.indexOf(sk.bones[j].parent);
          sk.boneInverses[j].decompose(p, q, sc);
          info.ibmQ.set([q.x, q.y, q.z, q.w], j * 4); info.ibmP.set([p.x, p.y, p.z], j * 3);
          M.copy(sk.boneInverses[j]).invert().decompose(p, q, sc);
          info.bindQ.set([q.x, q.y, q.z, q.w], j * 4); info.bindP.set([p.x, p.y, p.z], j * 3);
        }
      }
      const mixer = new THREE.AnimationMixer(ref.scene);
      const byName = {}; for (const a of anims[s].animations) byName[a.name] = a;
      let row = 0, n = 0;
      for (const c of manifest.clips) {
        const info = c[key], clip = byName[c.name];
        if (!clip) { console.warn('people: clip missing', key, c.name); continue; }
        const F = info.frames, dur = (F - 1) / FPS;
        this.clips[s][c.name] = { name: c.name, row, frames: F, dur, loop: !!c.loop, speed: info.speed || 0, travel: info.rootTravel || null, kind: c.kind };
        const action = mixer.clipAction(clip); action.play();
        for (let f = 0; f < F; f++) {
          mixer.setTime(Math.min(f / FPS, dur - 1e-4));
          ref.scene.updateMatrixWorld(true);
          for (let j = 0; j < JOINTS; j++) {
            M.multiplyMatrices(sk.bones[j].matrixWorld, sk.boneInverses[j]).decompose(p, q, sc);
            const o = ((row + f) * BW * 2 + s * BW + j * 2) * 4;
            bone[o] = q.x; bone[o + 1] = q.y; bone[o + 2] = q.z; bone[o + 3] = q.w;
            const bp = this.skel[s].bindP; _v.set(bp[j * 3], bp[j * 3 + 1], bp[j * 3 + 2]).applyQuaternion(q).add(p);
            bone[o + 4] = _v.x; bone[o + 5] = _v.y; bone[o + 6] = _v.z; bone[o + 7] = 1;
          }
          if (++n % 900 === 0) await new Promise(r => setTimeout(r));
        }
        action.stop(); mixer.uncacheClip(clip);
        row += F;
      }
      salute(bone, (r, j) => (r * BW * 2 + s * BW + j * 2) * 4, this.skel[s], this.clips[s].idle_a.row, row); this.clips[s].salute = { name: 'salute', row, frames: 2, dur: 1 / FPS, loop: true, speed: 0, travel: null, kind: 'pose' };
      { const at = (r, j) => (r * BW * 2 + s * BW + j * 2) * 4, C = this.clips[s]; let to = row + 2; for (const [name, src, count, step, nod] of [['cuffed_down', 'kneel_arrest', 31, 4, 0.55], ['cuffed_glare', 'kneel_arrest', 31, 4, -0.12], ['cuffed_plead', 'kneel_arrest', 31, 4, -0.3], ['cuffed_stand', 'idle_nervous', 31, 4, 0.3], ['cuffed_walk', 'walk', C.walk.frames, 1, 0.35], ['cuffed_sit', 'sit', 2, 1, 0.35]]) { const c = C[src]; if (!c) continue; cuffed(bone, at, this.skel[s], c.row, count, step, to, nod); C[name] = { name, row: to, frames: count, dur: (count - 1) / FPS, loop: true, speed: name === 'cuffed_walk' ? c.speed : 0, travel: null, kind: 'pose' }; to += count; } atEase(bone, at, this.skel[s], C.idle_a.row, C.idle_a.frames, 31, 4, to); C.at_ease = { name: 'at_ease', row: to, frames: 31, dur: 30 * 4 / FPS, loop: true, speed: 0, travel: null, kind: 'pose' }; }
      onProgress?.(0.8 + (s + 1) * 0.1);
    }
    this.boneTex = new THREE.DataTexture(bone, BW * 2, H, THREE.RGBAFormat, THREE.FloatType);
    this.boneTex.minFilter = this.boneTex.magFilter = THREE.NearestFilter; this.boneTex.generateMipmaps = false;
    this.boneTex.needsUpdate = true;

    // where every joint sits in the rest pose, for the shader
    const bd = new Float32Array(BW * 2 * 4);
    for (let s = 0; s < 2; s++) if (this.skel[s]) for (let j = 0; j < JOINTS; j++) bd.set([this.skel[s].bindP[j * 3], this.skel[s].bindP[j * 3 + 1], this.skel[s].bindP[j * 3 + 2], 1], (s * BW + j * 2) * 4);
    this.bindTex = new THREE.DataTexture(bd, BW * 2, 1, THREE.RGBAFormat, THREE.FloatType);
    this.bindTex.minFilter = this.bindTex.magFilter = THREE.NearestFilter; this.bindTex.generateMipmaps = false; this.bindTex.needsUpdate = true;

    this._material();
    for (const ch of this.chars) {
      for (let l = 0; l < 3; l++) {
        const src = ch.src[l].geometry;
        const g = new THREE.InstancedBufferGeometry();
        g.setIndex(src.index);
        for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, src.attributes[k]);
        const pid = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1);
       
        g.setAttribute('pid', pid);
        g.instanceCount = 0;
        const mesh = new THREE.Mesh(g, this.material);
        mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.visible = false;
        mesh.name = ch.id + '_' + l;
        mesh.layers.set(l === 0 ? 1 : l === 2 ? 2 : 0);          // shadow ranges, see renderer.js
        this.env.gfx.scene.add(mesh);
        ch.lods[l] = { mesh, geo: g, pid, n: 0 };
        ch.tris[l] = src.index.count / 3;
      }
      ch.src = null;
    }
    this.one = oneDraw(this.env, this.chars.flatMap(ch => ch.lods), 'pid', 'people');
    this._blobs();
    onProgress?.(1);
    return this;
  }

  // The people who work for him (assets/people/staff): loaded when there is somebody to employ. They have sheets of their own, so nobody else pays for them.
  staff() { return this._staff || (this._staff = this._loadSet('staff', 'staff.json').catch(e => { console.error(e); return false; })); }
  /* sixteen more of his people: only when somebody of them works for him or applies */
  staff2() { return this._staff2 || (this._staff2 = this.staff().then(ok => ok && this._loadSet('staff', 'staff2.json')).catch(e => { console.error(e); return false; })); }
  // and those who are sent after him (assets/people/force), the first time anybody is
  force() { return this._force || (this._force = this._loadSet('force', 'list.json').catch(e => { console.error(e); return false; })); }
  async _loadSet(sub, file) {
    const base = this.base + sub + '/', list = await (await fetch(base + file)).json(), S = this.colorTex.image.width, NS = S / 2, colors = new Uint8Array(list.length * S * S * 4), normals = new Uint8Array(list.length * NS * NS * 4), loader = new GLTFLoader(), cv = new OffscreenCanvas(S, S), cx = cv.getContext('2d', { willReadFrequently: true }), got = []; cx.imageSmoothingQuality = 'high';
    const px = (img, s) => { cx.clearRect(0, 0, s, s); cx.globalCompositeOperation = 'copy'; cx.drawImage(img, 0, 0, s, s); return cx.getImageData(0, 0, s, s).data; }, rest = () => new Promise(r => setTimeout(r, 30));
    for (const [k, c] of list.entries()) {          /* one after the other, with a breath in between: he is playing */
      const g = await loader.loadAsync(base + c.id + '.glb'), ch = { id: c.id, sex: c.sex, skel: c.sex === 'female' ? 1 : 0, tags: c.tags, height: c.height, layer: -1, tex: k, lods: [], src: [], tris: [] }; let mat = null; g.scene.traverse(o => { if (o.isSkinnedMesh) { const l = /LOD(\d)/.exec(o.name); if (l) { ch.src[+l[1]] = o.geometry; mat = o.material; } } }); await rest();
      { const d = px(mat.map.image, S); if (mat.alphaTest > 0) bleed(d, S); colors.set(d, k * S * S * 4); } await rest(); normals.set(px(mat.normalMap.image, NS), k * NS * NS * 4); const b = await createImageBitmap(await (await fetch(base + 'cloth/' + c.id + '.webp')).blob(), { colorSpaceConversion: 'none' }), m = px(b, NS), o = k * NS * NS * 4; b.close(); for (let i = 0; i < NS * NS; i++) { normals[o + i * 4 + 2] = m[i * 4]; normals[o + i * 4 + 3] = m[i * 4 + 1]; }
      for (const t of [mat.map, mat.normalMap]) { t.image.close?.(); t.dispose(); } got.push(ch); await rest();
    }
    const like = (data, size, t0) => { const t = new THREE.DataArrayTexture(data, size, size, list.length); for (const k of ['format', 'type', 'colorSpace', 'minFilter', 'magFilter', 'generateMipmaps', 'anisotropy']) t[k] = t0[k]; t.needsUpdate = true; return t; }, C = like(colors, S, this.colorTex), N = like(normals, NS, this.normalTex), lk = new Float32Array(5 * 4 * list.length * 4).fill(-1), L = new THREE.DataTexture(lk, 5, 4 * list.length, THREE.RGBAFormat, THREE.FloatType); L.minFilter = L.magFilter = THREE.NearestFilter; L.generateMipmaps = false; L.needsUpdate = true; if (sub === 'staff') { (this.staffSets ||= []).push({ tex: L, list }); this.uniform(); } else { list.forEach((s, i) => { for (let v = 0; v < 4; v++) [...s.c, s.c[0]].forEach((q, p) => lk.set([q[0], q[1], q[2], s.y[p]], ((i * 4 + v) * 5 + p) * 4)); }); L.needsUpdate = true; }
    /* one sheet at a time to the graphics card: all of them at once are seventy megabytes in one picture */ for (const t of [C, N]) for (let i = 0; i < list.length; i++) { t.addLayerUpdate(i); t.needsUpdate = true; this.env.gfx.renderer.initTexture(t); await rest(); }
    const old = [this.material, this.colorTex, this.normalTex, this.lookTex]; [this.colorTex, this.normalTex, this.lookTex] = [C, N, L]; this._material(); const mt = this.material; [this.material, this.colorTex, this.normalTex, this.lookTex] = old; 
    for (const ch of got) { this._meshes(ch, mt); ch.layer = this.chars.length; this.chars.push(ch); this.byId[ch.id] = ch; } (this.more ||= []).push(oneDraw(this.env, got.flatMap(ch => ch.lods), 'pid', sub + (this.more.length || ''))); return true;
  }
  /* their uniforms follow the suit he wears: cloth, trousers, shoes, plates */
  uniform(c = this.uni) { this.uni = c; if (!c) return; for (const S of this.staffSets || []) { const d = S.tex.image.data; S.list.forEach((s, i) => { for (let v = 0; v < 4; v++) [c[0], c[1], c[2], c[3], c[0]].forEach((q, p) => d.set([q[0], q[1], q[2], s.y[p]], ((i * 4 + v) * 5 + p) * 4)); }); S.tex.needsUpdate = true; } }
  _meshes(ch, mt) {
    for (let l = 0; l < 3; l++) { const src = ch.src[l].isBufferGeometry ? ch.src[l] : ch.src[l].geometry, g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(k, src.attributes[k]); const pid = new THREE.InstancedBufferAttribute(new Float32Array(64), 1); pid.setUsage(THREE.DynamicDrawUsage); g.setAttribute('pid', pid); g.instanceCount = 0; const mesh = new THREE.Mesh(g, mt); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; mesh.name = ch.id + '_' + l; mesh.layers.set(l === 0 ? 1 : l === 2 ? 2 : 0); this.env.gfx.scene.add(mesh); ch.lods[l] = { mesh, geo: g, pid, n: 0 }; ch.tris[l] = src.index.count / 3; }
    ch.src = null;
  }

  // the same people from another table of places (the stands of the stadium)
  materialFor(table) { const m = this.material, t = this.tex; this.tex = table; this._material(); const r = this.material; this.material = m; this.tex = t; return r; }

  _material() {
    const people = this.tex, bones = this.boneTex, binds = this.bindTex, looks = this.lookTex;
    const pid = attribute('pid', 'float');
    const P = i => textureLoad(people, ivec2(int(i), int(pid)));
    const rot = (qn, v) => v.add(cross(qn.xyz, cross(qn.xyz, v).add(v.mul(qn.w))).mul(2));
    const skinIndex = attribute('skinIndex', 'uvec4'), skinWeight = attribute('skinWeight', 'vec4');
    const pos0 = attribute('position', 'vec3'), nrm0 = attribute('normal', 'vec3');
    // one posed position (and normal) from two rows of the bone texture, blended
    const pose = (rows, xoff, withNormal) => {
      const rowA = int(rows.x), rowB = int(rows.y), w = rows.z;
      let pos = vec3(0), nrm = vec3(0);
      for (const k of ['x', 'y', 'z', 'w']) {
        const x = int(skinIndex[k]).mul(2).add(xoff);
        const qa = textureLoad(bones, ivec2(x, rowA)), ta = textureLoad(bones, ivec2(x.add(1), rowA)).xyz;
        const qb0 = textureLoad(bones, ivec2(x, rowB)), tb = textureLoad(bones, ivec2(x.add(1), rowB)).xyz;
        const qb = select(dot(qa, qb0).lessThan(0), qb0.negate(), qb0);
        const qn = normalize(mix(qa, qb, w)), t = mix(ta, tb, w);
        const rest = textureLoad(binds, ivec2(x, int(0))).xyz;
        pos = pos.add(rot(qn, pos0.sub(rest)).add(t).mul(skinWeight[k]));
        if (withNormal) nrm = nrm.add(rot(qn, nrm0).mul(skinWeight[k]));
      }
      return { pos, nrm };
    };
    const place = (v, tr, scale) => {
      const c = cos(tr.w), s = sin(tr.w);
      return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))).mul(scale).add(tr.xyz);
    };
    const mat = this.material = new THREE.MeshStandardNodeMaterial();
    mat.positionNode = Fn((_, builder) => {
      const p0 = P(0), p1 = P(1), p4 = P(4);
      const xoff = int(p4.y), scale = p4.z;
      const cur = pose(p1, xoff, true);
      const c = cos(p0.w), s = sin(p0.w);
      const n = cur.nrm;
      normalLocal.assign(normalize(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s)))));
      if (builder.needsPreviousData && builder.needsPreviousData()) {
        const prev = pose(P(3), xoff, false);
        positionPrevious.assign(place(prev.pos, P(2), scale));
      }
      return place(cur.pos, p0, scale);
    })();
    const layer = P(1).w.toVarying('vLayer'), fade = P(4).x.toVarying('vFade');
    const li = int(layer.add(0.5));
    const raw = texture(this.colorTex, uv()).depth(li), bump = texture(this.normalTex, uv()).depth(li), lr = P(3).w.toVarying('vLook');
    // the same person in other colours: the folds and the pattern of the cloth stay, its colour goes from what it was to what it shall be
    const col = Fn(() => {
      const a = bump.b, b = bump.a, body = step(uv().x, 0.6016), shoe = step(0.5, a.min(b)), two = step(a, b.sub(0.001)), part = mix(two.add(3), mix(two, float(2), shoe), body), T = textureLoad(looks, ivec2(int(part.add(0.5)), int(lr.add(0.5)))), W = vec3(0.2126, 0.7152, 0.0722);
      const y = dot(raw.rgb, W), ys = T.a.max(0.004), yd = dot(T.rgb.max(0), W), up = yd.add(0.01).div(ys.add(0.01)).log2().div(4).clamp(0, 1), r0 = y.add(0.002).div(ys.add(0.002)).pow(float(1).sub(up.mul(0.55))), r = select(r0.greaterThan(1), r0.sub(1).div(r0.sub(1).mul(yd.max(0.15)).mul(1.35).add(1)).add(1), r0);
      return vec4(mix(raw.rgb, T.rgb.mul(r).add(r.sub(1.6).clamp(0, 2).mul(0.12).mul(yd)).clamp(0, 1), a.max(b).mul(step(0, T.a))), raw.a);
    })();
    /* 0 to 1: how far indoors. From 2 on: a shirt of that number (this.kits), a team's strip if the shirt is one of the first four */ const kv = P(4).w.toVarying('vKit'), kit = floor(kv.add(0.01)).sub(1).max(0), ind = kv.mul(step(kv, 1.5)), rp = positionGeometry, kr = this.kits.element(int(kit)), full = step(0.5, kit).mul(step(kit, 4.5)), on = step(0.5, kit), shade = dot(col.rgb, vec3(0.3, 0.6, 0.1)).mul(1.5).add(0.5).clamp(0.4, 1.25), ax = abs(rp.x);
    const shirt = step(0.98, rp.y).mul(step(rp.y, 1.49)).mul(step(ax, 0.46)), short = step(0.56, rp.y).mul(step(rp.y, 0.98)).mul(step(ax, 0.3)).mul(full), sock = step(0.09, rp.y).mul(step(rp.y, 0.5)).mul(full);
    const lookC = mix(mix(col.rgb, kr.rgb.mul(shade), shirt.mul(on)), mix(vec3(0.62), kr.rgb.mul(0.8), sock).mul(shade), max(short, sock).mul(on)); mat.colorNode = lookC;
    mat.aoNode = float(1).sub(ind.mul(0.84)); mat.emissiveNode = lookC.mul(vec3(1, 0.9, 0.76)).mul(mix(0.3, 0.72, normalWorld.y.mul(0.5).add(0.5))).mul(ind).add(/* what glows on them: marked as both cloths at once */ raw.rgb.mul(step(0.6016, uv().x)).mul(step(0.8, bump.b.min(bump.a))).mul(3.2));
    const ign = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
    mat.opacityNode = col.a.mul(step(ign, fade));
    mat.alphaTest = 0.5;
    { const q = bump.rg.mul(2).sub(1); mat.normalNode = normalMap(vec3(bump.rg, float(1).sub(dot(q, q)).max(0.0001).sqrt().mul(0.5).add(0.5))); }
    mat.roughnessNode = float(0.75);
    mat.metalnessNode = float(0);
    mat.side = THREE.DoubleSide;
  }

  // Soft dark patch under each nearby person: the light their body keeps off the ground. In the sun the real shadow
  // does the work; in shade this is what stops them looking pasted on.
  _blobs() {
    const src = new THREE.PlaneGeometry(1, 1); src.rotateX(-Math.PI / 2);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(src.index); g.setAttribute('position', src.attributes.position); g.setAttribute('uv', src.attributes.uv);
    const pid = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1);
    g.setAttribute('pid', pid); g.instanceCount = 0;
    const id = attribute('pid', 'float');
    const p0 = textureLoad(this.tex, ivec2(int(0), int(id))), p4 = textureLoad(this.tex, ivec2(int(4), int(id)));
    const mat = new THREE.MeshBasicNodeMaterial();
    mat.positionNode = positionGeometry.mul(vec3(1.25, 1, 1.25)).add(p0.xyz).add(vec3(0, 0.02, 0));
    const r = length(uv().sub(0.5)).mul(2);
    mat.colorNode = vec3(0);
    mat.opacityNode = smoothstep(1.0, 0.15, r).mul(0.42).mul(p4.x.toVarying('vBlobFade'));
    mat.transparent = true; mat.depthWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 2; mesh.visible = false;
    this.env.gfx.scene.add(mesh);
    this.blob = { mesh, geo: g, pid, n: 0 };
  }

  // ---- people ----

  spawn(charIndex, x, y, z, yaw = 0, scale = 1) {
    let i = this.free.length ? this.free.pop() : (this.count < this.max ? this.count++ : -1);
    if (i < 0) return -1;
    this.alive[i] = 1; this.char[i] = charIndex; this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.yaw[i] = yaw;
    this.scale[i] = scale; this.indoor[i] = 0; this.fade[i] = 1; this.fresh[i] = 1; this.hidden[i] = 0; this.dress(i);
    this.dyn[i] = 0; this.c0[i] = null; this.c1[i] = null; this.mix[i] = 1; this.done[i] = 0; this.t1[i] = 0; this.rate1[i] = 1;
    return i;
  }

  // Other clothes than everybody of the same build near them: the four looks of a person take turns
  dress(i) {
    const c = this.char[i], ch = this.chars[c]; this.look[i] = 0; if (!ch || !this.looks?.[ch.id] || (ch.tags.includes('uniform') || ch.tags.includes('emergency'))) return; const n = [0, 0, 0, 0], x = this.px[i], z = this.pz[i];
    for (let j = 0; j < this.count; j++) if (j !== i && this.alive[j] && this.char[j] === c) { const d = Math.hypot(this.px[j] - x, this.pz[j] - z); if (d < 90) n[this.look[j]] += 1 / (1 + d * d * 0.05); } let b = 0, s = (Math.random() * 4) | 0; for (let k = 0; k < 4; k++) { const q = (s + k) % 4; if (k === 0 || n[q] < n[b]) b = q; } this.look[i] = b;
  }

  despawn(i) { if (this.alive[i]) { this.alive[i] = 0; this.free.push(i); } }

  place(i, x, y, z, yaw) { this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.yaw[i] = yaw; }

  hasClip(i, name) { return !!this.clips[this.chars[this.char[i]].skel][name]; }
  clip(i, name) { return this.clips[this.chars[this.char[i]].skel][name]; }

  // Cross-fade person i to a clip. opts: { rate, time (start time, or 'random'), restart }
  play(i, name, fade = 0.25, opts) {
    const clip = this.clips[this.chars[this.char[i]].skel][name];
    if (!clip) return null;
    const rate = opts && opts.rate !== undefined ? opts.rate : 1;
    if (this.c1[i] === clip && !(opts && opts.restart)) { this.rate1[i] = rate; return clip; }
    if (this.c1[i] && fade > 0) {
      // if a fade is still running, carry on from whichever clip shows more
      if (!(this.mix[i] < 0.5 && this.c0[i])) { this.c0[i] = this.c1[i]; this.t0[i] = this.t1[i]; this.rate0[i] = this.rate1[i]; }
      this.mix[i] = 0; this.mixDur[i] = fade;
    } else this.mix[i] = 1;
    this.c1[i] = clip; this.rate1[i] = rate; this.done[i] = 0;
    const t = opts && opts.time !== undefined ? opts.time : 0;
    this.t1[i] = t === 'random' ? Math.random() * clip.dur : t;
    return clip;
  }

  // Joint transforms (model space) of skeleton s for two baked rows blended by w. out: { q: Float32Array(52*4), p: Float32Array(52*3) }
  rowPose(s, rowA, rowB, w, out) {
    const dy = rowA >= this.dynBase, B = dy ? this.dynData : this.boneData, sk = this.skel[s], W = BW * 2; if (dy) { rowA -= this.dynBase; rowB -= this.dynBase; }
    for (let j = 0; j < JOINTS; j++) {
      const a = (rowA * W + s * BW + j * 2) * 4, b = (rowB * W + s * BW + j * 2) * 4;
      let sgn = B[a] * B[b] + B[a + 1] * B[b + 1] + B[a + 2] * B[b + 2] + B[a + 3] * B[b + 3] < 0 ? -1 : 1;
      _q.set(B[a] + (B[b] * sgn - B[a]) * w, B[a + 1] + (B[b + 1] * sgn - B[a + 1]) * w, B[a + 2] + (B[b + 2] * sgn - B[a + 2]) * w, B[a + 3] + (B[b + 3] * sgn - B[a + 3]) * w).normalize();
      out.p[j * 3] = B[a + 4] + (B[b + 4] - B[a + 4]) * w; out.p[j * 3 + 1] = B[a + 5] + (B[b + 5] - B[a + 5]) * w; out.p[j * 3 + 2] = B[a + 6] + (B[b + 6] - B[a + 6]) * w;
      _q.multiply(_q2.set(sk.bindQ[j * 4], sk.bindQ[j * 4 + 1], sk.bindQ[j * 4 + 2], sk.bindQ[j * 4 + 3]));
      out.q[j * 4] = _q.x; out.q[j * 4 + 1] = _q.y; out.q[j * 4 + 2] = _q.z; out.q[j * 4 + 3] = _q.w;
    }
    return out;
  }

  // The joints of person i in world space, as drawn this frame.
  worldPose(i, out) {
    const o = i * PW * 4, d = this.data, s = this.chars[this.char[i]].skel;
    this.rowPose(s, d[o + 4], d[o + 5], d[o + 6], out);
    const yaw = this.yaw[i], sc = this.scale[i];
    _q2.setFromAxisAngle(_up, yaw);
    for (let j = 0; j < JOINTS; j++) {
      _v.set(out.p[j * 3], out.p[j * 3 + 1], out.p[j * 3 + 2]).applyQuaternion(_q2);
      out.p[j * 3] = this.px[i] + _v.x * sc; out.p[j * 3 + 1] = this.py[i] + _v.y * sc; out.p[j * 3 + 2] = this.pz[i] + _v.z * sc;
      _q.set(out.q[j * 4], out.q[j * 4 + 1], out.q[j * 4 + 2], out.q[j * 4 + 3]).premultiply(_q2);
      out.q[j * 4] = _q.x; out.q[j * 4 + 1] = _q.y; out.q[j * 4 + 2] = _q.z; out.q[j * 4 + 3] = _q.w;
    }
    return out;
  }

  // one joint of person i in world space (cheaper than the whole pose): returns out {x,y,z}
  jointPos(i, name, out) {
    const o = i * PW * 4, d = this.data, s = this.chars[this.char[i]].skel, sk = this.skel[s], j = sk.index[name], W = BW * 2; let B = this.boneData, row = d[o + 4]; if (row >= this.dynBase) { B = this.dynData; row -= this.dynBase; }
    if (this.dyn[i]) { out.x = this.px[i]; out.y = this.py[i]; out.z = this.pz[i]; return out; }
    const a = (row * W + s * BW + j * 2) * 4;
    _v.set(B[a + 4], B[a + 5], B[a + 6]).applyQuaternion(_q2.setFromAxisAngle(_up, this.yaw[i])).multiplyScalar(this.scale[i]);
    out.x = this.px[i] + _v.x; out.y = this.py[i] + _v.y; out.z = this.pz[i] + _v.z;
    return out;
  }

  // Draw person i from a pose given in world space (ragdolls): written to run-time row `row`.
  writeDynamic(i, row, pose) {
    const s = this.chars[this.char[i]].skel, sk = this.skel[s], D = this.dynData, W = BW * 2, sc = this.scale[i];
    const ax = pose.p[0], ay = pose.p[1], az = pose.p[2];           // joint 0 is the pelvis
    this.px[i] = ax; this.py[i] = ay; this.pz[i] = az; this.yaw[i] = 0;
    for (let j = 0; j < JOINTS; j++) {
      _q.set(pose.q[j * 4], pose.q[j * 4 + 1], pose.q[j * 4 + 2], pose.q[j * 4 + 3]);
      const o = (row * W + s * BW + j * 2) * 4;
      D[o + 4] = (pose.p[j * 3] - ax) / sc; D[o + 5] = (pose.p[j * 3 + 1] - ay) / sc; D[o + 6] = (pose.p[j * 3 + 2] - az) / sc; D[o + 7] = 1;
      _q.multiply(_q2.set(sk.ibmQ[j * 4], sk.ibmQ[j * 4 + 1], sk.ibmQ[j * 4 + 2], sk.ibmQ[j * 4 + 3]));
      D[o] = _q.x; D[o + 1] = _q.y; D[o + 2] = _q.z; D[o + 3] = _q.w;
    }
    this._dynDirty = true;
  }

  // the same for a pose around the person's own feet (arms that hold something)
  writeArms(i, row, pose) {
    const s = this.chars[this.char[i]].skel, sk = this.skel[s], D = this.dynData, W = BW * 2; row += RAG_ROWS;
    for (let j = 0; j < JOINTS; j++) { const o = (row * W + s * BW + j * 2) * 4; D[o + 4] = pose.p[j * 3]; D[o + 5] = pose.p[j * 3 + 1]; D[o + 6] = pose.p[j * 3 + 2]; D[o + 7] = 1; _q.set(pose.q[j * 4], pose.q[j * 4 + 1], pose.q[j * 4 + 2], pose.q[j * 4 + 3]).multiply(_q2.set(sk.ibmQ[j * 4], sk.ibmQ[j * 4 + 1], sk.ibmQ[j * 4 + 2], sk.ibmQ[j * 4 + 3])); D[o] = _q.x; D[o + 1] = _q.y; D[o + 2] = _q.z; D[o + 3] = _q.w; }
    this._dynDirty = true; return this.dynBase + row;
  }
  current(i) { return this.c1[i] ? this.c1[i].name : null; }
  finished(i) { return this.done[i] === 1; }

  // Advance animation, pick each person's level of detail and write the textures. Once per rendered frame.
  // two people in the same clothes have come near each other: whoever is out of the picture puts on something else
  _mingle(camera) {
    const e = camera.matrixWorld.elements, cx = e[12], cz = e[14], fx = -e[8], fz = -e[10], n = this.count; if (!n) return;
    for (let k = 0; k < 4; k++) {
      const i = this._mg = ((this._mg || 0) + 1) % n; if (!this.alive[i]) continue; const c = this.char[i], ch = this.chars[c]; if (!this.looks?.[ch?.id]) continue; const x = this.px[i], z = this.pz[i], dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (!this.hidden[i] && d < 170 && (dx * fx + dz * fz > -0.1 * d || d < 6)) continue;
      for (let j = 0; j < n; j++) if (j !== i && this.alive[j] && this.char[j] === c && this.look[j] === this.look[i] && Math.abs(this.px[j] - x) < 22 && Math.abs(this.pz[j] - z) < 22) { this.dress(i); break; }
    }
  }
  update(dt, camera, renderer) {
    this._mingle(camera);
    const d = this.data, n = this.count;
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._m, camera.coordinateSystem, camera.reversedDepth);
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const far = 620 * (this.env.gfx.preset.drawDist || 1), far2 = far * far;
    const lodScale = Math.tan(camera.fov * Math.PI / 360) / Math.tan(31 * Math.PI / 180);   // narrower lens, finer models
    const near2 = (LOD_NEAR / lodScale) ** 2, mid2 = (LOD_MID / lodScale) ** 2;
    for (const ch of this.chars) for (const l of ch.lods) l.n = 0;
    const blob = this.blob; blob.n = 0;
    let drawn = 0, tris = 0;
    for (let i = 0; i < n; i++) {
      if (!this.alive[i]) continue;
      const o = i * PW * 4;
      // last frame's values become the previous ones
      d[o + 8] = d[o]; d[o + 9] = d[o + 1]; d[o + 10] = d[o + 2]; d[o + 11] = d[o + 3];
      d[o + 12] = d[o + 4]; d[o + 13] = d[o + 5]; d[o + 14] = d[o + 6]; d[o + 15] = (this.chars[this.char[i]]?.tex ?? this.char[i]) * 4 + this.look[i];
      // animation
      const c1 = this.c1[i];
      let rowA = 0, rowB = 0, w = 0;
      if (this.dyn[i]) { rowA = rowB = this.dynBase + this.dyn[i] - 1; }
      else if (c1) {
        let rt = this.rate1[i];
        if (c1.speed > 0.3 && dt > 0) { /* whoever sent them, their steps keep to the ground they cover */
          const v = this.fresh[i] ? c1.speed * rt : Math.min(12, Math.hypot(this.px[i] - d[o + 8], this.pz[i] - d[o + 10]) / dt), g = this.pace[i] = this.pace[i] > 0 ? this.pace[i] + (v - this.pace[i]) * (1 - Math.exp(-dt * 5)) : v; if (g > 0.4 && rt > 0) rt = Math.max(0.6, Math.min(1.7, g / c1.speed));
        } else this.pace[i] = 0;
        let t = this.t1[i] + dt * rt;
        if (c1.loop) { if (t >= c1.dur) t %= c1.dur; } else if (t >= c1.dur) { t = c1.dur; this.done[i] = 1; }
        this.t1[i] = t;
        if (this.mix[i] < 1 && this.c0[i]) {
          const c0 = this.c0[i];
          let t0 = this.t0[i] + dt * this.rate0[i];
          if (c0.loop) { if (t0 >= c0.dur) t0 %= c0.dur; } else if (t0 > c0.dur) t0 = c0.dur;
          this.t0[i] = t0;
          const m = this.mix[i] = Math.min(1, this.mix[i] + dt / this.mixDur[i]);
          rowA = c0.row + Math.min(c0.frames - 1, Math.round(t0 * FPS));
          rowB = c1.row + Math.min(c1.frames - 1, Math.round(t * FPS));
          w = m * m * (3 - 2 * m);
        } else {
          const f = t * FPS, fi = Math.min(c1.frames - 1, Math.floor(f));
          rowA = c1.row + fi; rowB = c1.row + Math.min(c1.frames - 1, fi + 1); w = f - fi;
        }
      }
      if (this.arms && !this.dyn[i] && this.arms.has(i)) { const q = this.arms.pose(i, rowA, rowB, w); if (q >= 0) { rowA = rowB = q; w = 0; } }
      const ch = this.chars[this.char[i]];
      d[o] = this.px[i]; d[o + 1] = this.py[i]; d[o + 2] = this.pz[i]; d[o + 3] = this.yaw[i];
      d[o + 4] = rowA; d[o + 5] = rowB; d[o + 6] = w; d[o + 7] = ch.tex ?? ch.layer;
      d[o + 16] = this.fade[i]; d[o + 17] = ch.skel * BW; d[o + 18] = this.scale[i]; d[o + 19] = this.indoor[i];
      if (this.fresh[i]) { this.fresh[i] = 0; for (let k = 0; k < 7; k++) d[o + 8 + k] = d[o + k]; }
      if (this.hidden[i] || this.fade[i] <= 0) continue;
      const dx = this.px[i] - cx, dy = this.py[i] - cy, dz = this.pz[i] - cz, dd = dx * dx + dy * dy + dz * dz;
      if (dd > far2) continue;
      if (dd > 900) {       // close people stay in even when just off screen: their shadows are on screen
        this._s.center.set(this.px[i], this.py[i] + 0.9, this.pz[i]);
        if (!this._frustum.intersectsSphere(this._s)) continue;
      }
      const lod = dd < near2 ? 0 : dd < mid2 ? 1 : 2;
      const L = ch.lods[lod];
      L.pid.array[L.n++] = i;
      if (dd < 4900 && !this.noBlob?.[i]) blob.pid.array[blob.n++] = i;
      drawn++; tris += ch.tris[lod];
    }
    if (this._dynDirty && renderer) {
      this._dynDirty = false;
      this.dynTex.needsUpdate = true;
      renderer.copyTextureToTexture(this.dynTex, this.boneTex, null, this._dynPos);
    }
    if (this.more) for (const o of this.more) o.flush(); if (this.one) this.one.flush(); else for (const ch of this.chars) for (const l of ch.lods) {
      l.mesh.visible = l.n > 0; l.geo.instanceCount = l.n;
      if (l.n) l.pid.needsUpdate = true;
    }
    blob.mesh.visible = blob.n > 0; blob.geo.instanceCount = blob.n; if (blob.n) blob.pid.needsUpdate = true;
    this.tex.needsUpdate = true;
    this.drawn = drawn; this.tris = tris;
  }

  // indices of characters carrying a tag ('civilian', 'police', ...)
  withTag(tag) { const r = []; this.chars.forEach((c, i) => { if (c.tags.includes(tag)) r.push(i); }); return r; }
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

// Hair cards: push the colour of opaque texels out into the transparent ones around them, so filtering at the
// cut-out edge does not pull in black.
function bleed(px, size) {
  for (let pass = 0; pass < 3; pass++) {
    const src = pass === 0 ? px : px.slice();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      if (src[o + 3] > 8 || (pass > 0 && (px[o] | px[o + 1] | px[o + 2]))) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
        const k = (yy * size + xx) * 4;
        if (src[k + 3] > 8 || (src[k] | src[k + 1] | src[k + 2])) { r += src[k]; g += src[k + 1]; b += src[k + 2]; n++; }
      }
      if (n) { px[o] = r / n; px[o + 1] = g / n; px[o + 2] = b / n; }
    }
  }
}
