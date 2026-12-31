// Vehicles: every car, truck, tank and aircraft is drawn from here. Each model has one instanced draw per level of
// detail (plus one for its glass close up). A small texture holds a row per vehicle: where it is now and was last
// frame, its paint and dirt, wheel spin and steering, lights, which panes are broken, up to six dents, how burnt it
// is and which parts are gone. The vertex shader does the rest, so a hundred cars cost a few dozen draw calls.
import { oneDraw } from './onedraw.js';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Fn, attribute, textureLoad, texture, ivec2, int, float, vec2, vec3, vec4, cross, dot, mix, normalize, select, sin, cos, step, fract, abs, max as tmax, min as tmin,
  positionPrevious, normalLocal, positionWorld, smoothstep, length, floor, clamp, pow, exp, normalView, positionViewDirection, saturate, time, reflectVector, positionView, dFdx, dFdy,
} from 'three/tsl';

export const VW = 16;                 // texels per vehicle
export const DENTS = 6;
const NODE = { body: 0, steer: 1, wheel: 2, turret: 3, gun: 4, rotor_main: 5, rotor_tail: 6, engine_l: 7, engine_r: 8, gear: 9, lightbar: 10 };
const MATS = ['paint', 'trim', 'glass', 'chrome', 'light_tail', 'light_signal', 'light_head', 'plate', 'interior', 'tire', 'rim', 'paint2', 'decal', 'light_blue', 'armor', 'fuselage'];
export const LIGHT = { HEAD: 1, BRAKE: 2, LEFT: 4, RIGHT: 8, SIREN: 16, TAIL: 32 };
export const PANE = { FRONT: 1, REAR: 2, LF: 4, LR: 8, RF: 16, RR: 32, TOP: 64, ALL: 127 };
const NEAR = 20, MID = 62;

export class Vehicles {
  constructor(env, max = 160) {
    this.env = env; this.max = max;
    this.types = []; this.byName = {};
    this.count = 0; this.free = [];
    this.alive = new Uint8Array(max); this.type = new Int16Array(max); this.hidden = new Uint8Array(max); this.fresh = new Uint8Array(max);
    this.data = new Float32Array(max * VW * 4);
    this.tex = new THREE.DataTexture(this.data, VW, max, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    this._frustum = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._s = new THREE.Sphere();
    this.drawn = 0; this.tris = 0;
  }

  async load(onProgress) {
    const base = new URL('../../assets/vehicles/', import.meta.url).href;
    const man = this.manifest = await (await fetch(base + 'manifest.json')).json();
    const loader = new GLTFLoader(), tl = new THREE.TextureLoader();
    const tex = async (f, srgb) => { const t = await tl.loadAsync(base + f); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    [this.decalTex, this.plateTex] = await Promise.all([tex('decals.webp', true), tex('plates.webp', true)]);
    this._materials();
    const names = Object.keys(man.vehicles); let n = 0;
    const jobs = names.map((k, i) => [man.vehicles[k].name || k, man.vehicles[k], i]);
    const work = async () => {
      for (;;) {
        const job = jobs.shift(); if (!job) return;
        const [name, info, i] = job;
        const files = await Promise.all(['lod0', 'lod1', 'lod2'].map(l => loader.loadAsync(base + info.files[l].file)));
        const t = { name, info, box: info.collision_box, lods: [], glass: null, paint: [0.4, 0.4, 0.42], radius: 0 };
        const b = info.bounds; t.radius = Math.hypot(b.max[0] - b.min[0], b.max[1], b.max[2] - b.min[2]) / 2 + 0.3;
        const tp = info.nodes.turret; t.turret = tp ? tp.slice() : [0, 0, 0];
        for (let l = 0; l < 3; l++) {
          const g = this._merge(files[l].scene, t, l);
          t.lods[l] = this._mesh(g.solid, this.mat, name + '_' + l, true);
          if (g.glass) t.lods[l].glass = this._mesh(g.glass, this.glassMat, name + '_g' + l, false);
        }
        this.types[i] = t; this.byName[name] = i;
        onProgress?.(++n / names.length);
      }
    };
    await Promise.all([work(), work(), work()]);
    this.one = oneDraw(this.env, this.types.flatMap(t => t.lods.flatMap(l => l.glass ? [l, l.glass] : [l])), 'vid', 'cars');
    return this;
  }

  // One geometry out of all parts of a model. Close up the glass is kept apart (it is see-through); further off it is
  // part of the solid, as dark mirror.
  _merge(scene, t, lod) {
    scene.updateMatrixWorld(true);
    const out = { solid: null, glass: null }, sets = { solid: [], glass: [] };
    const nm = new THREE.Matrix3();
    scene.traverse(o => {
      if (!o.isMesh) return;
      let node = o; while (node && !(node.name in NODE) && !/^wheel_/.test(node.name)) node = node.parent;
      const nn = node ? node.name : 'body';
      const front = /^wheel_f|^wheel_[12][lr]$/.test(nn), kind = /^wheel_/.test(nn) ? (front ? NODE.steer : NODE.wheel) : NODE[nn] ?? 0;
      const piv = new THREE.Vector3(); if (node) node.getWorldPosition(piv);
      const mat = o.material, mi = Math.max(0, MATS.indexOf(mat.name));
      if (mat.name === 'paint' || ((mat.name === 'armor' || mat.name === 'fuselage') && lod === 0)) t.paint = mat.color.toArray();
      const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, U = g.attributes.uv, n = P.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 4), par = new Uint8Array(n * 4), pv = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      const v = new THREE.Vector3(); nm.getNormalMatrix(o.matrixWorld);
      const base = mat.color, r = mat.name === 'paint2' ? 0.36 : mat.roughness, m = mat.metalness;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.set([v.x, v.y, v.z], i * 3);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], i * 3);
        const ao = C ? C.getX(i) : 1;
        // colours are stored square-rooted: the dark ones need the precision
        col.set([Math.sqrt(base.r) * 255, Math.sqrt(base.g) * 255, Math.sqrt(base.b) * 255, ao * 255], i * 4);
        par.set([mi * 10, r * 255, m * 255, kind * 16], i * 4);
        pv.set([piv.x, piv.y, piv.z], i * 3);
        if (U) uv.set([U.getX(i), U.getY(i)], i * 2);
      }
      const index = g.index ? Array.from(g.index.array) : [...Array(n).keys()];
      const pane = new Float32Array(n);
      if (mat.name === 'glass') this._panes(pos, nor, index, pane, t);
      sets[mat.name === 'glass' && lod === 0 ? 'glass' : 'solid'].push({ n, pos, nor, col, par, pv, uv, pane, index });
    });
    for (const k of ['solid', 'glass']) {
      const L = sets[k]; if (!L.length) continue;
      const N = L.reduce((a, x) => a + x.n, 0), cat = (key, T, s) => { const a = new T(N * s); let o = 0; for (const x of L) { a.set(x[key], o); o += x[key].length; } return a; };
      const g = new THREE.InstancedBufferGeometry(), idx = []; let b = 0;
      for (const x of L) { for (const i of x.index) idx.push(i + b); b += x.n; }
      g.setIndex(N > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.setAttribute('position', new THREE.BufferAttribute(cat('pos', Float32Array, 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(cat('nor', Float32Array, 3), 3));
      g.setAttribute('vcol', new THREE.BufferAttribute(cat('col', Uint8Array, 4), 4, true));
      g.setAttribute('vpar', new THREE.BufferAttribute(cat('par', Uint8Array, 4), 4, true));
      const pv = new Float32Array(N * 4); let o = 0;
      for (const x of L) for (let i = 0; i < x.n; i++) { pv.set([x.pv[i * 3], x.pv[i * 3 + 1], x.pv[i * 3 + 2], x.pane[i]], o); o += 4; }
      g.setAttribute('vpiv', new THREE.BufferAttribute(pv, 4));
      g.setAttribute('uv', new THREE.BufferAttribute(cat('uv', Float32Array, 2), 2));
      out[k] = g;
    }
    return out;
  }

  // Which pane each piece of glass belongs to, from where it sits and which way it faces.
  _panes(pos, nor, index, pane, t) {
    const zc = (t.box.min[2] + t.box.max[2]) / 2;
    for (let i = 0; i < pane.length; i++) {
      const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2], x = pos[i * 3], z = pos[i * 3 + 2];
      let p;
      if (Math.abs(nx) > 0.6) p = x > 0 ? (z > zc - 0.1 ? 2 : 3) : (z > zc - 0.1 ? 4 : 5);
      else if (ny > 0.93) p = 6;
      else p = nz > 0 || (Math.abs(nz) < 0.2 && z > zc) ? 0 : 1;
      pane[i] = p;
    }
    // a triangle breaks as a whole: its corners share the first corner's pane where they are not shared further
    for (let k = 0; k < index.length; k += 3) { const a = pane[index[k]]; pane[index[k + 1]] = pane[index[k + 1]] ?? a; }
  }

  _mesh(g, mat, name, shadow) {
    const vid = new THREE.InstancedBufferAttribute(new Float32Array(this.max), 1);
    g.setAttribute('vid', vid); g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'veh_' + name; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.visible = false; mesh.layers.set(/_0$/.test(name) ? 1 : /_2$/.test(name) ? 2 : 0);
    if (!shadow) mesh.renderOrder = 3;
    this.env.gfx.scene.add(mesh);
    return { mesh, geo: g, vid, n: 0, tris: g.index.count / 3 };
  }

  _materials() {
    const D = this.tex, noise = this.env.tex.noise;
    const vid = attribute('vid', 'float');
    const T = i => textureLoad(D, ivec2(int(i), int(vid)));
    const rot = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
    const spinX = (v, a) => { const c = cos(a), s = sin(a); return vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c))); };
    const spinY = (v, a) => { const c = cos(a), s = sin(a); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); };
    const col = attribute('vcol', 'vec4'), par = attribute('vpar', 'vec4'), piv = attribute('vpiv', 'vec4');
    const P = attribute('position', 'vec3'), N = attribute('normal', 'vec3');
    const kind = floor(par.w.mul(255 / 16).add(0.5)), mid = floor(par.x.mul(25.5).add(0.5));
    const is = (a, k) => step(abs(a.sub(k)), 0.5);

    // moving parts, in the vehicle's own space
    const parts = (v, spin, t6, isDir, tpiv) => {
      const wheel = is(kind, NODE.steer).add(is(kind, NODE.wheel)), steer = is(kind, NODE.steer);
      const turret = is(kind, NODE.turret), gun = is(kind, NODE.gun), main = is(kind, NODE.rotor_main), tail = is(kind, NODE.rotor_tail);
      const p = isDir ? vec3(0) : piv.xyz;
      const l = v.sub(p);
      const w = spinY(spinX(l, spin), t6.x.mul(steer));
      const g = spinX(l, t6.z.negate());
      let r = mix(l, w, wheel);
      r = mix(r, g, gun); r = mix(r, spinY(l, t6.w), main); r = mix(r, spinX(l, t6.w.mul(4.7)), tail);
      r = r.add(p);
      // the gun turns with the turret
      const tp = isDir ? vec3(0) : tpiv;
      return mix(r, spinY(r.sub(tp), t6.y).add(tp), turret.add(gun));
    };
    // small changes of body shape, so that cars of one model do not all have the same face
    const shape = (v, s) => {
      const nose = smoothstep(0.75, 2.3, v.z), tailK = smoothstep(-0.9, -2.3, v.z), up = smoothstep(0.35, 1.0, v.y), roof = smoothstep(0.95, 1.45, v.y), body = is(kind, 0);
      const dy = nose.mul(up).mul(s.x).add(tailK.mul(up).mul(s.y)).add(roof.mul(s.z));
      const dz = nose.mul(s.w).mul(0.8).sub(tailK.mul(s.y).mul(0.4));
      return v.add(vec3(v.x.mul(nose).mul(s.x).mul(-0.5), dy, dz).mul(body));
    };
    const dent = v => {
      let d = vec3(0);
      for (let i = 0; i < DENTS; i++) {
        const t = T(9 + i), l = length(v.sub(t.xyz)), R = abs(t.w).mul(2.0).add(0.6);
        const k = smoothstep(R, 0.0, l).mul(abs(t.w));
        // crumpled, not rippled: broad folds only
        const n = sin(v.x.mul(5.1).add(v.y.mul(8.3)).add(v.z.mul(4.3)).add(float(i * 2.1))).mul(0.2).add(0.9);
        d = d.add(normalize(vec3(t.x.mul(1.3), t.y.sub(0.75), t.z.mul(0.55)).add(1e-4)).negate().mul(k).mul(n));
      }
      return v.add(d);
    };

    const vertex = Fn((_, builder) => {
      const t0 = T(0), t1 = T(1), t6 = T(6), t8 = T(8), t7 = T(7);
      // lettering and plates sit clear of the bodywork, also after it has been bent
      let v = parts(P, t0.w, t6, false, t8.xyz).add(N.mul(is(mid, MATS.indexOf('decal')).mul(0.016).add(is(mid, MATS.indexOf('plate')).mul(0.012))));
      v = shape(v, t7); v = dent(v);
      // parts that are gone collapse to a point
      const gone = step(0.5, fract(floor(t8.w.div(pow(float(2), kind))).div(2)));
      v = mix(v, piv.xyz, gone);
      const n = parts(N, t0.w, t6, true, t8.xyz);
      normalLocal.assign(normalize(rot(t1, n)));
      if (builder.needsPreviousData && builder.needsPreviousData()) {
        const p0 = T(2), p1 = T(3);
        positionPrevious.assign(rot(p1, dent(shape(parts(P, p0.w, t6, false, t8.xyz), t7))).add(p0.xyz));
      }
      return rot(t1, v).add(t0.xyz);
    });

    const vcol = col.toVarying('vhCol'), vpar = par.toVarying('vhPar'), vmid = mid.toVarying('vhMid'), vlocal = P.toVarying('vhPos'), vnorm = N.toVarying('vhNor');
    const t4 = T(4).toVarying('vhPaint'), t5 = T(5).toVarying('vhState'), vpane = piv.w.toVarying('vhPane'), vuv = attribute('uv', 'vec2').toVarying('vhUv');
    const seed = T(15).toVarying('vhSeed');
    const isM = name => is(vmid, MATS.indexOf(name));
    const bit = (mask, b) => step(0.5, fract(floor(mask.div(b).add(0.001)).div(2)));
    // where dents are the paint is scraped
    const dentMask = Fn(() => { let k = float(0); for (let i = 0; i < DENTS; i++) { const t = T(9 + i); k = tmax(k, smoothstep(abs(t.w).mul(2.2).add(0.45), 0.0, length(P.sub(t.xyz))).mul(step(0.02, abs(t.w)))); } return k; })().toVarying('vhDent');

    const surface = (glassPass) => {
      const ao = vcol.w, base = vcol.xyz.mul(vcol.xyz);
      const n1 = texture(noise, vlocal.zy.mul(0.31).add(seed.xy)).r, n2 = texture(noise, vlocal.xz.mul(1.7).add(vlocal.yy).add(seed.yx)).g, n3 = texture(noise, vlocal.zy.mul(3.1).add(vlocal.xx.mul(1.3))).b;
      const paint = isM('paint'), burn = t5.y, whole = step(0.999, t4.w), dirtK = t4.w.sub(whole);      // dirt above 1: one colour all over (army machines)
      let c = mix(base, t4.xyz, tmax(paint, isM('paint2').add(isM('fuselage')).add(isM('armor')).min(1).mul(whole)));
      const dec = texture(this.decalTex, vuv), pl = texture(this.plateTex, vuv.add(vec2(floor(seed.z.mul(4)).mul(0.25), 0)));
      c = mix(c, dec.rgb, isM('decal')); c = mix(c, pl.rgb, isM('plate'));
      // road film: heaviest along the sills and behind the wheels, streaked upwards
      const low = smoothstep(1.05, 0.2, vlocal.y.add(n1.sub(0.5).mul(0.5)));
      const film = saturate(low.mul(0.85).add(0.16).mul(dirtK).mul(mix(0.55, 1.25, n2))).mul(float(1).sub(isM('interior')));
      c = mix(c, vec3(0.17, 0.145, 0.115), film.mul(0.72));
      const scrape = dentMask.mul(smoothstep(0.42, 0.7, n3)).mul(paint.add(isM('paint2')).min(1));
      c = mix(c, vec3(0.32, 0.31, 0.30), scrape.mul(0.8));
      // burnt out: soot, then bare rusting metal
      const soot = saturate(burn.mul(1.6).sub(n1.mul(0.6)));
      const rust = mix(vec3(0.028, 0.026, 0.025), vec3(0.16, 0.075, 0.035), smoothstep(0.5, 0.75, n2.mul(0.6).add(n3.mul(0.4))).mul(0.7));
      c = mix(c, rust, soot);
      let rough = mix(vpar.y, 0.24, paint); rough = mix(rough, 0.82, film.mul(0.85)); rough = mix(rough, 0.55, scrape); rough = mix(rough, 0.93, soot);
      let metal = vpar.z.mul(float(1).sub(film)).mul(float(1).sub(soot));
      return { c, ao, rough, metal, film, soot, paint };
    };

    // ---- solid ----
    const mat = this.mat = new THREE.MeshPhysicalNodeMaterial();
    mat.positionNode = vertex();
    const s = surface(false);
    const farGlass = isM('glass');
    const broken = bit(t5.w, pow(float(2), vpane)).mul(farGlass);
    mat.colorNode = Fn(() => {
      const decA = texture(this.decalTex, vuv).a;
      decA.lessThan(0.5).and(isM('decal').greaterThan(0.5)).discard();
      return mix(s.c, vec3(0.012, 0.014, 0.016), farGlass).mul(mix(0.35, 1.0, s.ao));
    })();
    mat.roughnessNode = mix(mix(s.rough, 0.06, farGlass), 0.9, broken);
    mat.metalnessNode = s.metal.mul(float(1).sub(farGlass));
    mat.aoNode = s.ao;
    // The lacquer. The stock clear coat mirrors open sky even deep between buildings and turns dark cars white, so the
    // reflection is made here: sky above the roof line, a stand-in street front below it, asphalt underneath.
    const coat = s.paint.add(isM('paint2')).min(1).add(farGlass.mul(1.2)).mul(float(1).sub(s.film)).mul(float(1).sub(s.soot)).mul(float(1).sub(broken));
    const reflection = this.reflection = (() => {
      const R = reflectVector, hz = tmax(length(R.xz), 1e-3), el = R.y.div(hz), az = R.x.div(hz).mul(3.1).add(R.z.div(hz).mul(4.7));
      const line = floor(az.mul(1.9)).mul(12.9898).sin().mul(0.42).add(1.15).sub(positionWorld.y.mul(0.03)), across = smoothstep(line.add(0.05), line.sub(0.05), el);
      const rows = step(0.34, fract(el.mul(4.2).add(positionWorld.y.mul(0.05)))), cols = step(0.3, fract(az.mul(3.4))), front = mix(vec3(0.24, 0.22, 0.2), vec3(0.06, 0.075, 0.09), rows.mul(cols)).mul(this.env.skyAmbient);
      const sky = this.env.sky.radiance(vec3(R.x, tmax(R.y, 0.02), R.z), false);
      return mix(mix(sky, front, across), vec3(0.055, 0.055, 0.058).mul(this.env.skyAmbient), smoothstep(0.03, -0.06, el));
    })();
    const fr = float(0.045).add(pow(float(1).sub(saturate(dot(normalView, positionViewDirection))), 5.0).mul(0.75));
    const lacquer = reflection.mul(fr).mul(coat).mul(s.ao);
    mat.specularIntensityNode = mix(1, 0.35, coat.min(1));
    // bent metal catches the light in facets
    const facet = normalize(cross(dFdx(positionView), dFdy(positionView))), bent = smoothstep(0.05, 0.4, dentMask).mul(float(1).sub(farGlass)).mul(0.75);
    mat.normalNode = normalize(mix(normalView, facet, bent));
    const lights = floor(t5.x.add(0.5)), on = b => bit(lights, b), blink = step(0.5, fract(time.mul(1.45)));
    const alive = float(1).sub(s.soot);
    const siren = step(0.5, fract(time.mul(2.6).add(step(0, vlocal.x).mul(0.5))));
    const eTail = isM('light_tail').mul(on(LIGHT.TAIL).mul(this.env.nightU.mul(1.6).add(0.7)).add(on(LIGHT.BRAKE).mul(5)));
    const side = step(0, vlocal.x), eSig = isM('light_signal').mul(blink).mul(mix(on(LIGHT.RIGHT), on(LIGHT.LEFT), side)).mul(5);
    const eHead = isM('light_head').mul(on(LIGHT.HEAD)).mul(this.env.nightU.mul(16).add(4.5));
    const bar = is(floor(vpar.w.mul(255 / 16).add(0.5)), NODE.lightbar).mul(isM('light_blue').add(isM('light_tail')).min(1));
    const eBar = bar.mul(on(LIGHT.SIREN)).mul(siren).mul(14);
    mat.emissiveNode = lacquer.add(vec3(1, 0.03, 0.015).mul(eTail).add(vec3(1, 0.36, 0.02).mul(eSig)).add(vec3(1, 0.93, 0.8).mul(eHead)).add(mix(vec3(1, 0.04, 0.03), vec3(0.05, 0.16, 1), isM('light_blue')).mul(eBar)).mul(alive))
      .add(vec3(1.0, 0.24, 0.03).mul(t5.z).mul(smoothstep(0.45, 0.8, texture(noise, vlocal.zy.mul(0.9).add(vlocal.xx)).r)).mul(2.6));

    // ---- glass ----
    const gm = this.glassMat = new THREE.MeshPhysicalNodeMaterial();
    gm.positionNode = vertex();
    gm.transparent = true; gm.depthWrite = false; gm.side = THREE.DoubleSide;
    const g = surface(true), gb = bit(t5.w, pow(float(2), floor(vpane.add(0.5))));
    // broken panes: gone, but for teeth left in the frame; hit but not gone (seed.w) shows a white web of cracks
    const crackN = texture(noise, vlocal.zy.mul(2.3).add(vlocal.xx.mul(1.1))).a;
    const fres = pow(float(1).sub(saturate(abs(dot(normalView, positionViewDirection)))), 4.0);
    gm.colorNode = Fn(() => {
      gb.greaterThan(0.5).and(crackN.lessThan(0.86)).discard();
      return mix(mix(vec3(0.012, 0.017, 0.018), vec3(0.2, 0.17, 0.13), g.film.mul(0.5)), vec3(0.03), g.soot);
    })();
    gm.roughnessNode = mix(float(0.03), float(0.5), g.film.mul(0.6)); gm.metalnessNode = float(0);
    gm.opacityNode = clamp(float(0.5).add(fres.mul(0.45)).add(g.film.mul(0.3)).add(g.soot), 0, 0.97);
    const gf = float(0.05).add(fres.mul(0.85)); gm.specularIntensityNode = float(0.4); gm.emissiveNode = this.reflection.mul(gf).mul(float(1).sub(g.film.mul(0.7))).mul(float(1).sub(g.soot));
  }

  // ---- vehicles ----

  // opts: { paint: [r,g,b], dirt 0..1, shape: [nose, tail, roof, length], seed }
  spawn(typeName, opts = {}) {
    const ti = this.byName[typeName]; if (ti === undefined) return -1;
    const i = this.free.length ? this.free.pop() : (this.count < this.max ? this.count++ : -1); if (i < 0) return -1;
    const t = this.types[ti], o = i * VW * 4, d = this.data;
    this.alive[i] = 1; this.type[i] = ti; this.hidden[i] = 0; this.fresh[i] = 1;
    d.fill(0, o, o + VW * 4);
    d[o + 7] = 1; d[o + 15] = 1;
    const c = opts.paint || t.paint; d[o + 16] = c[0]; d[o + 17] = c[1]; d[o + 18] = c[2]; d[o + 19] = opts.dirt ?? 0.3;
    const s = opts.shape || [0, 0, 0, 0]; for (let k = 0; k < 4; k++) d[o + 28 + k] = s[k];
    d[o + 32] = t.turret[0]; d[o + 33] = t.turret[1]; d[o + 34] = t.turret[2];
    const r = opts.seed ?? Math.random(); d[o + 60] = r; d[o + 61] = (r * 7.31) % 1; d[o + 62] = (r * 13.7) % 1; d[o + 63] = (r * 29.3) % 1;
    return i;
  }
  despawn(i) { if (this.alive[i]) { this.alive[i] = 0; this.free.push(i); } }
  info(i) { return this.types[this.type[i]]; }

  place(i, x, y, z, qx, qy, qz, qw) { const d = this.data, o = i * VW * 4; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 4] = qx; d[o + 5] = qy; d[o + 6] = qz; d[o + 7] = qw; }
  spin(i, a) { this.data[i * VW * 4 + 3] = a; }
  steer(i, a) { this.data[i * VW * 4 + 24] = a; }
  aim(i, yaw, pitch) { const o = i * VW * 4; this.data[o + 25] = yaw; this.data[o + 26] = pitch; }
  rotor(i, a) { this.data[i * VW * 4 + 27] = a; }
  lightsOf(i) { return this.data[i * VW * 4 + 20]; }
  lights(i, mask) { this.data[i * VW * 4 + 20] = mask; }
  burn(i, k) { this.data[i * VW * 4 + 21] = k; }
  heat(i, k) { this.data[i * VW * 4 + 22] = k; }
  breakGlass(i, mask) { const o = i * VW * 4 + 23, was = this.data[o]; this.data[o] = was | mask; return (was | mask) !== was; }
  glassMask(i) { return this.data[i * VW * 4 + 23]; }
  removePart(i, name) { const o = i * VW * 4 + 35; this.data[o] = this.data[o] | (1 << NODE[name]); }

  // Push the bodywork in at a point (vehicle space), depth in metres. Near an old dent it deepens that one.
  dent(i, x, y, z, depth) {
    const d = this.data, o = i * VW * 4 + 36; let slot = -1, low = 1e9, li = 0;
    for (let k = 0; k < DENTS; k++) {
      const a = o + k * 4, w = d[a + 3];
      if (w > 0 && Math.hypot(d[a] - x, d[a + 1] - y, d[a + 2] - z) < 0.55) { d[a + 3] = Math.min(0.55, w + depth * 0.5); return; }
      if (w === 0 && slot < 0) slot = k;
      if (w < low) { low = w; li = k; }
    }
    if (slot < 0) { if (low > depth) return; slot = li; }
    d.set([x, y, z, Math.min(0.5, depth)], o + slot * 4);
  }

  // Once per rendered frame, after every place(): pick levels of detail and send the table.
  update(camera) {
    const d = this.data;
    this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._m, camera.coordinateSystem, camera.reversedDepth);
    const c = camera.position, k = Math.tan(camera.fov * Math.PI / 360) / Math.tan(31 * Math.PI / 180), far = 900 * (this.env.gfx.preset.drawDist || 1);
    for (const t of this.types) for (const l of t.lods) { l.n = 0; if (l.glass) l.glass.n = 0; }
    let drawn = 0, tris = 0;
    for (let i = 0; i < this.count; i++) {
      if (!this.alive[i]) continue;
      const o = i * VW * 4;
      if (this.fresh[i]) { this.fresh[i] = 0; for (let j = 0; j < 8; j++) d[o + 8 + j] = d[o + j]; }
      if (this.hidden[i]) continue;
      const t = this.types[this.type[i]], ex = d[o] - c.x, ey = d[o + 1] - c.y, ez = d[o + 2] - c.z, D = Math.sqrt(ex * ex + ey * ey + ez * ez), r = D * k / Math.max(1, t.radius / 2.7);
      if (r > far) continue;
      if (D > 40) { this._s.center.set(d[o], d[o + 1] + 1, d[o + 2]); this._s.radius = t.radius; if (!this._frustum.intersectsSphere(this._s)) continue; }
      const L = t.lods[r < NEAR ? 0 : r < MID ? 1 : 2];
      L.vid.array[L.n++] = i; if (L.glass) L.glass.vid.array[L.glass.n++] = i;
      drawn++; tris += L.tris;
    }
    if (this.one) this.one.flush(); else for (const t of this.types) for (const l of t.lods) for (const m of [l, l.glass]) { if (!m) continue; m.mesh.visible = m.n > 0; m.geo.instanceCount = m.n; if (m.n) m.vid.needsUpdate = true; }
    this.tex.needsUpdate = true; this.drawn = drawn; this.tris = tris;
  }
  // After the frame is drawn: this frame's place becomes the last one's.
  endFrame() { const d = this.data; for (let i = 0; i < this.count; i++) if (this.alive[i]) { const o = i * VW * 4; for (let j = 0; j < 8; j++) d[o + 8 + j] = d[o + j]; } }
}
