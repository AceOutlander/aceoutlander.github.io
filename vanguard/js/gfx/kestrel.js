// Dr. Ilse Kestrel, the Conductor. A person from the same library as the people in the street (medic_f_01), whose heavy
// jacket becomes the top of a long dark coat: here it is dyed, sewn through with copper thread, given a standing collar
// and skirts to the ankles that hang from the hips and follow the legs. Her arms do not play a clip: they beat time.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { attribute, uniform, vec3, float, sin, cos, fract, abs, smoothstep, mix, positionLocal, texture, uv, faceDirection, time, step as tstep, floor } from 'three/tsl';

const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), D = V(), E = V(), F = V(), Q = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const COPPER = [1, 0.36, 0.1];

export class Kestrel {
  constructor(app) { this.app = app; this.root = new THREE.Group(); this.root.visible = false; this.root.name = 'conductor'; this.pos = V(); this.prev = V(); this.view = V(); this.yaw = 0; this.beat = 0; this.zeal = 1; this.pose = 'conduct'; this.pulse = uniform(0); this.drag = uniform(new THREE.Vector3()); this.fade = uniform(1); this.left = V(); this.act = {}; }

  async load() {
    const base = new URL('../../assets/people/', import.meta.url).href, g = await new GLTFLoader().loadAsync(base + 'medic_f_01.glb'), src = {}; g.scene.traverse(o => { if (o.isSkinnedMesh) src[/LOD(\d)/.exec(o.name)?.[1] ?? 0] = o; }); const m = this.body = src[0]; for (const k in src) if (k !== '0') src[k].visible = false;
    const map = m.material.map, img = map.image, W = img.width, H = img.height, mk = () => Object.assign(document.createElement('canvas'), { width: W, height: H }), c1 = mk(), c2 = mk(), a = c1.getContext('2d', { willReadFrequently: true }), b = c2.getContext('2d'); a.drawImage(img, 0, 0); this._dye(a, b, W, H);
    const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const mat = new THREE.MeshStandardNodeMaterial({ map: T(c1, true), normalMap: m.material.normalMap, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.72, metalness: 0 }), th = texture(T(c2, false), uv()).r; mat.metalnessNode = th.mul(0.9); mat.roughnessNode = mix(float(0.74), float(0.3), th); mat.emissiveNode = vec3(...COPPER).mul(th).mul(float(0.12).add(this.pulse.mul(1.6))); m.material = mat; m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    this.scene = g.scene; this.root.add(g.scene); g.scene.updateMatrixWorld(true); this.bones = {}; for (const o of m.skeleton.bones) this.bones[o.name] = o; m.skeleton.pose(); g.scene.updateMatrixWorld(true);
    this.rest = {}; for (const n in this.bones) this.rest[n] = this.bones[n].getWorldPosition(V()); this._coat(m); this._baton();
    this.mixer = new THREE.AnimationMixer(g.scene); const an = await new GLTFLoader().loadAsync(base + 'anims_female.glb'); this.clips = {}; for (const c of an.animations) this.clips[c.name] = c; this.app.gfx.scene.add(this.root); return this;
  }
  // blue and silver out, near-black wool and copper thread in. The head (upper right of the sheet) keeps its skin; the hair turns grey
  _dye(a, b, W, H) {
    const im = a.getImageData(0, 0, W, H), d = im.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, u = x / W, v = y / H, r = d[i], g = d[i + 1], q = d[i + 2], l = (r * 0.3 + g * 0.59 + q * 0.11) / 255, skin = r > g * 1.12 && g > q * 1.02 && l > 0.32;
      if (u > 0.6) { if (l < 0.36 && !(v > 0.42 && v < 0.65 && u < 0.7)) { const k = 1.12 + 0.55 * Math.max(0, Math.sin(u * 160 + v * 9)) ** 3, w = l * 255 * k; d[i] = w * 1.0; d[i + 1] = w * 0.97; d[i + 2] = w * 0.96; } continue; }
      if (skin) continue; const t = Math.min(l, 0.42) * 0.42 + 0.016, n = ((x * 7 + y * 13) % 5) / 5 * 0.012; d[i] = (t * 0.93 + n) * 255; d[i + 1] = (t * 0.8 + n) * 255; d[i + 2] = (t * 0.96 + n) * 255;
    } a.putImageData(im, 0, 0);
    // thread: staves of five, running down the body and along the sleeves, with notes on them
    b.fillStyle = '#000'; b.fillRect(0, 0, W, H); b.strokeStyle = '#fff'; b.fillStyle = '#fff'; const run = (x0, y0, y1, gap, bend) => { for (let k = 0; k < 5; k++) { b.lineWidth = Math.max(1, W / 1100); b.beginPath(); for (let y = y0; y <= y1; y += 0.01) { const x = x0 + (k - 2) * gap + Math.sin(y * 9 + bend) * 0.008; y === y0 ? b.moveTo(x * W, y * H) : b.lineTo(x * W, y * H); } b.stroke(); } for (let n = 0; n < 6; n++) { const y = y0 + (y1 - y0) * (n + 0.5) / 6, k = (n * 3) % 5; b.beginPath(); b.ellipse((x0 + (k - 2) * gap + Math.sin(y * 9 + bend) * 0.008) * W, y * H, W * 0.0034, W * 0.0026, 0.4, 0, 7); b.fill(); } };
    run(0.245, 0.03, 0.96, 0.0052, 0); run(0.355, 0.03, 0.96, 0.0052, 2); run(0.07, 0.06, 0.8, 0.005, 1); run(0.505, 0.06, 0.8, 0.005, 3); const id = b.getImageData(0, 0, W, H), e = id.data; for (let i = 0; i < d.length; i += 4) if (((i / 4) % W) / W > 0.6 || (d[i] > d[i + 2] * 1.2 && d[i] > 90)) e[i] = 0; b.putImageData(id, 0, 0);
  }
  // skirts and collar in the pose the skeleton was bound in, on the same bones
  _coat(m) {
    const R0 = this.rest, bones = m.skeleton.bones, ix = n => bones.findIndex(b => b.name === n), hip = R0.pelvis.y, G = m.geometry, n = G.attributes.position.count, ring = new Float32Array(48).fill(0.1), col = [], cx = R0.pelvis.x, cz = R0.pelvis.z, head = R0.neck;
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, A); m.localToWorld(A); if (Math.abs(A.y - hip) < 0.09 && Math.hypot(A.x - cx, A.z - cz) < 0.32) { const k = Math.floor(((Math.atan2(A.x - cx, A.z - cz) / 6.28318 + 1) % 1) * 48) % 48; ring[k] = Math.max(ring[k], Math.hypot(A.x - cx, A.z - cz)); } } for (let p = 0; p < 3; p++) { const q = ring.slice(); for (let i = 0; i < 48; i++) ring[i] = Math.max(q[i], (q[(i + 47) % 48] + q[(i + 1) % 48]) / 2); } void col;
    const P = [], N = [], SI = [], SW = [], U = [], I = [], add = (x, y, z, w, u, v, fl) => { P.push(x, y, z); N.push(0, 1, 0); const l = w.filter(q => q[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((t, q) => t + q[1], 0) || 1; for (let i = 0; i < 4; i++) { SI.push(l[i] ? l[i][0] : 0); SW.push(l[i] ? l[i][1] / s : 0); } U.push(u, v, fl); return P.length / 3 - 1; };
    const NA = 104, NV = 30, top = hip + 0.05, bot = 0.13, pel = ix('pelvis'), tl = ix('thigh_l'), tr = ix('thigh_r'), kl = ix('calf_l'), kr = ix('calf_r'), sx = Math.sign(R0.thigh_l.x - cx) || 1, r = (t, k) => ring[Math.floor(k) % 48] * (1 - (k % 1)) + ring[(Math.floor(k) + 1) % 48] * (k % 1) + 0.014;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NA; i++) {
      const v = j / NV, u = i / NA, gap = 0.1 + 0.5 * v * v, a = gap + (6.28318 - 2 * gap) * u, back = 0.5 - 0.5 * Math.cos(a), f = Math.sin(a * 9 + 0.7) * 0.55 + Math.sin(a * 5.3 + 2) * 0.45, rad = r(0, a / 6.28318 * 48) + v * (0.09 + 0.13 * back) + f * (0.004 + 0.036 * v), x = cx + Math.sin(a) * rad, z = cz + Math.cos(a) * rad * (0.95 + 0.1 * back), y = top + (bot - top) * v - 0.015 * f * v;
      const s = cl(0.5 + (x - cx) * sx / 0.24), leg = sm(0.04, 0.55, v) * (0.72 - 0.34 * back), low = sm(0.55, 1, v) * 0.42; add(x, y, z, [[pel, 1 - leg], [tl, leg * s * (1 - low)], [tr, leg * (1 - s) * (1 - low)], [s > 0.5 ? kl : kr, leg * low * Math.max(s, 1 - s)]], a / 6.28318 * 2.2, v * (top - bot), v); if (i < NA && j < NV) { const o = j * (NA + 1) + i; I.push(o, o + NA + 1, o + 1, o + 1, o + NA + 1, o + NA + 2); }
    }
    // the collar stands up behind the head and opens at the throat
    const nk = ix('neck'), s2 = ix('spine2'), o0 = P.length / 3, CA = 40, CV = 6; for (let j = 0; j <= CV; j++) for (let i = 0; i <= CA; i++) { const v = j / CV, u = i / CA, a = 0.55 + (6.28318 - 1.1) * u, back = 0.5 - 0.5 * Math.cos(a), rad = 0.088 + 0.052 * v + 0.012 * (1 - back), h = -0.035 + v * (0.075 + 0.075 * back) - 0.03 * (1 - back); add(head.x + Math.sin(a) * rad * 0.94, head.y + h, head.z - 0.004 + Math.cos(a) * rad, [[nk, 0.45], [s2, 0.55]], a / 6.28318 * 0.7, v * 0.15, 0); if (i < CA && j < CV) { const o = o0 + j * (CA + 1) + i; I.push(o, o + 1, o + CA + 1, o + 1, o + CA + 2, o + CA + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute('coat', new THREE.Float32BufferAttribute(U, 3)); g.setIndex(I); g.computeVertexNormals();
    const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), co = attribute('coat', 'vec3'), noise = texture(this.app.tex.noise, co.xy.mul(vec3(1.7, 1.1, 0).xy)), wool = texture(this.app.tex.noise, co.xy.mul(14)).g;
    // five lines sweeping round and down, over and over; light runs along them on the beat
    const sw = co.x.mul(1.0).add(co.y.mul(0.34)).add(sin(co.y.mul(5)).mul(0.03)), cell = fract(sw.mul(3.2)), ln = cell.mul(16), five = tstep(1, ln).mul(tstep(ln, 6)), th = smoothstep(0.16, 0.04, abs(fract(ln).sub(0.5))).mul(five), hem = smoothstep(0.985, 0.992, co.z).add(0).clamp(0, 1), run = smoothstep(0.75, 1, fract(co.y.mul(0.9).sub(time.mul(0.55)).add(floor(sw.mul(3.2)).mul(0.37)))), inside = faceDirection.mul(-0.5).add(0.5), wire = th.max(hem).mul(inside.oneMinus());
    mat.colorNode = mix(mix(vec3(0.02, 0.0155, 0.022), vec3(0.036, 0.028, 0.038), wool).mul(mix(0.7, 1.25, noise.r)), vec3(0.2, 0.05, 0.022).mul(mix(0.6, 1.2, noise.g)), inside).mul(wire.oneMinus()).add(vec3(0.62, 0.27, 0.11).mul(wire)); mat.metalnessNode = wire.mul(0.95); mat.roughnessNode = mix(mix(float(0.86), float(0.42), inside), float(0.28), wire); mat.emissiveNode = vec3(...COPPER).mul(wire).mul(float(0.1).add(run.mul(0.9)).add(this.pulse.mul(2.2)));
    const w2 = co.z.mul(co.z), wind = vec3(sin(time.mul(1.9).add(co.x.mul(4))).mul(0.03), sin(time.mul(2.6).add(co.x.mul(7))).mul(0.008), cos(time.mul(1.5).add(co.x.mul(3))).mul(0.034)); mat.positionNode = positionLocal.add(wind.add(this.drag).mul(w2)); void cos;
    const k = this.coat = new THREE.SkinnedMesh(g, mat); k.name = 'coat'; k.castShadow = k.receiveShadow = true; k.frustumCulled = false; this.scene.add(k); k.updateMatrixWorld(true); const inv = bones.map(b => b.matrixWorld.clone().invert()); k.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); k.bindMode = 'attached';
  }
  _baton() {
    const h = this.bones.hand_r, g = new THREE.Group(), d = A.copy(this.rest.index1_r).sub(this.rest.hand_r).normalize(), at = B.copy(this.rest.index2_r).lerp(this.rest.thumb3_r, 0.5), M = (c, r, me, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me, emissive: 0xff6a22, emissiveIntensity: e });
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0042, 0.42, 8), M(0xf0e8d8, 0.35, 0)), hd = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.045], [0.009, -0.04], [0.0125, -0.02], [0.008, 0.005], [0.005, 0.02], [0, 0.02]].map(p => new THREE.Vector2(...p)), 16), M(0xb0602c, 0.25, 0.95)); st.position.y = 0.21; this.tip = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), M(0xffa060, 0.4, 0, 9)); this.tip.position.y = 0.422; g.add(st, hd, this.tip); g.traverse(o => { o.castShadow = true; o.frustumCulled = false; });
    h.getWorldQuaternion(Q).invert(); h.getWorldPosition(C); g.position.copy(at).sub(C).applyQuaternion(Q); g.quaternion.copy(Q).multiply(Q1.setFromUnitVectors(D.set(0, 1, 0), d)); h.add(g); this.baton = g;
  }

  play(name, fade = 0.4) { const c = this.clips[name]; if (!c || this.cur === name) return; const a = this.act[name] || (this.act[name] = this.mixer.clipAction(c)); if (['kneel', 'fall_back', 'kneel_arrest'].includes(name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.reset().fadeIn(fade).play(); if (this.cur) this.act[this.cur].fadeOut(fade); this.cur = name; }

  // two joints and a point to reach; the elbow goes towards `pole`
  _reach(s, to, pole, k) {
    const up = this.bones['upperarm_' + s], fo = this.bones['forearm_' + s], ha = this.bones['hand_' + s]; up.getWorldPosition(A); fo.getWorldPosition(B); ha.getWorldPosition(C); const a = A.distanceTo(B), b = B.distanceTo(C); D.copy(C).lerp(to, k).sub(A); const l = cl(D.length(), 0.12, (a + b) * 0.985); D.normalize();
    const ca = cl((a * a + l * l - b * b) / (2 * a * l), -1, 1); E.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); F.copy(A).addScaledVector(D, ca * a).addScaledVector(E, Math.sqrt(1 - ca * ca) * a); const tip = D.multiplyScalar(l).add(A).clone();
    this._turn(up, B.sub(A).normalize(), F.clone().sub(A).normalize()); fo.getWorldPosition(B); ha.getWorldPosition(C); this._turn(fo, C.sub(B).normalize(), tip.sub(B).normalize());
  }
  _turn(o, from, to) { Q.setFromUnitVectors(from, to); o.getWorldQuaternion(Q1); o.parent.getWorldQuaternion(Q2).invert(); o.quaternion.copy(Q2.multiply(Q.multiply(Q1))); o.updateMatrixWorld(true); }
  // four beats: down, across, out, up. The hand is quickest on its way into the beat
  _beatAt(b, o) { const P4 = [[-0.2, 0.98, 0.42], [0.06, 1.14, 0.4], [-0.5, 1.18, 0.34], [-0.24, 1.62, 0.36]], i = Math.floor(b) & 3, f = b % 1, p = P4[i], q = P4[(i + 1) & 3], e = f * f * (1.6 - 0.6 * f), r = Math.sin(f * 3.1416) * 0.09, z = this.zeal; return o.set(p[0] + (q[0] - p[0]) * e, 1.24 + (p[1] + (q[1] - p[1]) * e + r - 1.24) * z, p[2] + (q[2] - p[2]) * e); }

  update(dt) {
    if (!this.root.visible) return; const s = this.pose; this.root.position.copy(this.view); this.root.rotation.y = this.yaw; this.play({ conduct: 'idle_a', talk: 'talk_a', beaten: 'kneel', still: 'idle_b', taken: 'kneel_arrest', dead: 'fall_back', point: 'point' }[s] || 'idle_a'); this.mixer.update(dt); this.root.updateMatrixWorld(true); this.pulse.value = Math.pow(1 - this.beat % 1, 4) * this.zeal;
    this.mixK = (this.mixK ?? 1) + ((s === 'conduct' ? 1 : 0) - (this.mixK ?? 1)) * Math.min(1, dt * 4); if (this.mixK > 0.02) {
      const w = o => this.root.localToWorld(o), t = w(this._beatAt(this.beat, new THREE.Vector3())), pole = new THREE.Vector3(-0.75, -0.6, -0.25).applyQuaternion(this.root.quaternion); this._reach('r', t, pole, this.mixK); const sl = this.beat / 8, sw = 0.5 - 0.5 * Math.cos(sl * 6.283), u = w(new THREE.Vector3(0.36 + 0.14 * sw, 1.02 + 0.52 * sw * this.zeal, 0.34)); pole.set(0.8, -0.6, -0.2).applyQuaternion(this.root.quaternion); this._reach('l', u, pole, this.mixK * 0.9);
      const hd = this.bones.head; hd.rotateX(-0.05 + 0.06 * this.pulse.value); hd.updateMatrixWorld(true);
    } this.baton.visible = !this.broken;
  }
  show(at, yaw = 0) { this.pos.copy(at); this.prev.copy(at); this.view.copy(at); this.yaw = yaw; this.root.visible = true; this.broken = false; }
  hide() { this.root.visible = false; }
}
