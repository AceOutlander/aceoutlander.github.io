// Vanguard's body: the skinned model, its animation state machine, and the attitude of the body in flight.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Gait } from './gait.js';
import { interleavedGradientNoise, screenCoordinate, uniform, float, vec3, mix, normalWorld, materialColor, normalView, positionViewDirection, saturate, dot } from 'three/tsl';

const HIP = 1.0;      // height of the pivot used for tilting the body in flight

const HA = new THREE.Vector3(), HB = new THREE.Vector3(), HD = new THREE.Vector3(), HQ = new THREE.Quaternion(), HQ2 = new THREE.Quaternion();
const GF = new THREE.Vector3(), GD = new THREE.Vector3(), GA = new THREE.Vector3();

export class Hero {
  constructor(app) {
    this.app = app;
    this.root = new THREE.Group();          // at the feet
    this.pivot = new THREE.Group();         // at the hips: flight attitude turns around this
    this.pivot.position.y = HIP;
    this.root.add(this.pivot);
    this.clips = {};
    this.actions = {};
    this.current = null;
    this.oneShot = null;
    this.morphs = {};
    this.raise = 0.5;         // radians the phone arm is lifted beyond the clip's own pose
  }

  // files: { model, anims: [..] } relative to assets/
  async load(files, onProgress) {
    const base = new URL('../../assets/', import.meta.url).href;
    const loader = new GLTFLoader();
    const [model, ...anims] = files.gltf ? [files.gltf] : await Promise.all([files.model, ...files.anims].map(f => loader.loadAsync(base + f)));          /* files.gltf: a model that is already loaded (his guards are copies of one) */
    onProgress?.(1);
    const scene = model.scene;
    scene.position.y = -HIP;
    scene.rotation.y = Math.PI;             // the model faces +Z; the game's forward is -Z
    this.pivot.add(scene);
    this.model = scene;
    this.meshes = [];
    this.lods = [[], [], []]; this.lod = 0; this.eyeMats = [];
    scene.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const lod = /LOD(\d)/.exec(o.name) || /LOD(\d)/.exec(o.parent ? o.parent.name : '');
      o.visible = !lod || lod[1] === '0';
      this.lods[lod ? +lod[1] : 0].push(o);
      if (o.material && o.material.name === 'eyes') {
        // the eyes burn from inside when he lets it show
        o.material = o.material.clone(); o.material.emissive = new THREE.Color(1.0, 0.16, 0.03); o.material.emissiveIntensity = 0; o.material.emissiveMap = null;
        this.eyeMats.push(o.material); o.isEyes = true;
      }
      // under a roof the sky does not reach him, the lamps do
      // at night the city lights him: street lamps from below, the sky behind him as a cool edge
      const ind = this.indoor || (this.indoor = uniform(0)), nk = this.nightK || (this.nightK = uniform(0)), rim = float(1).sub(saturate(dot(normalView, positionViewDirection))).pow(2.6), glow = vec3(0.34, 0.46, 0.74).mul(rim).mul(materialColor.rgb.add(0.16)).mul(0.62).add(vec3(1, 0.72, 0.42).mul(materialColor.rgb.add(0.02)).mul(saturate(normalWorld.y.negate().mul(0.6).add(0.5))).mul(0.34)).mul(nk); if (o.material && !o.isEyes && o.material.name !== 'glow' && !o.material.aoNode) { o.material.aoNode = float(1).sub(ind.mul(0.84)); o.material.emissiveNode = materialColor.rgb.mul(vec3(1, 0.9, 0.76)).mul(mix(0.3, 0.72, normalWorld.y.mul(0.5).add(0.5))).mul(ind).add(glow).add((this.auraU || (this.auraU = uniform(new THREE.Color(this.auraC || 0).multiplyScalar(1.5)))).mul(rim)).add(materialColor.rgb.mul(saturate(materialColor.r.sub(materialColor.b).sub(0.5).mul(4))).mul(this.lines || (this.lines = uniform(0)))); }          /* the last term: the orange lines of a suit that has them (THUNDERHEAD) light up; the wardrobe and his speed set how much */
      // the camera right behind his neck: he thins out so that one can see past him
      const thin = this.thin || (this.thin = uniform(0)), turn = this.turn || (this.turn = uniform(0)); if (o.material && !o.isEyes) o.material.maskNode = interleavedGradientNoise(screenCoordinate.xy.add(turn.mul(5.588238))).greaterThanEqual(thin);
      o.castShadow = true; o.receiveShadow = true;
      o.frustumCulled = false;
      this.meshes.push(o);
      if (o.morphTargetDictionary) for (const [k, i] of Object.entries(o.morphTargetDictionary)) (this.morphs[k] || (this.morphs[k] = [])).push([o, i]);
    });
    this.bones = {};
    scene.traverse(o => { if (o.isBone) this.bones[o.name] = o; });
    this.rest = {};                                                  // the bind pose: open hands, used to lay the fingers flat under a phone
    for (const [n, b] of Object.entries(this.bones)) this.rest[n] = b.quaternion.clone();
    this.grip = { l: 0, r: 0, raise: 0 };
    // where the eyes are, in the head bone's own frame (from the rest pose: model faces +Z, up +Y)
    {
      const mesh = this.meshes[0], sk = mesh.skeleton, hi = sk.bones.findIndex(b => b.name === 'head');
      const rest = new THREE.Matrix4().copy(sk.boneInverses[hi]).invert();
      const q = new THREE.Quaternion().setFromRotationMatrix(rest).invert();
      this.eyeLocal = [-1, 1].map(sx => new THREE.Vector3(0.032 * sx, 0.078, 0.092).applyQuaternion(q));
      this.head = sk.bones[hi]; this.faceLocal = new THREE.Vector3(0, 0, 1).applyQuaternion(q);          /* straight out of his face, in the head bone's own frame */
      // a model with its own eye meshes: take the real eye centres from them (rest pose)
      const eyeMesh = this.meshes.find(m => m.isEyes && m.visible);
      if (eyeMesh) {
        scene.updateMatrixWorld(true);
        const pos = eyeMesh.geometry.attributes.position, v = new THREE.Vector3(), c = [new THREE.Vector3(), new THREE.Vector3()], n = [0, 0];
        const mid = new THREE.Vector3().setFromMatrixPosition(this.head.matrixWorld), right = new THREE.Vector3(1, 0, 0).transformDirection(scene.matrixWorld);
        for (let i = 0; i < pos.count; i++) { eyeMesh.getVertexPosition(i, v).applyMatrix4(eyeMesh.matrixWorld); const k = v.clone().sub(mid).dot(right) < 0 ? 0 : 1; c[k].add(v); n[k]++; }
        if (n[0] && n[1]) { const inv = new THREE.Matrix4().copy(this.head.matrixWorld).invert(); this.eyeLocal = c.map((p, k) => p.multiplyScalar(1 / n[k]).applyMatrix4(inv)); }
      }
    }
    this.mixer = new THREE.AnimationMixer(scene);
    for (const g of [model, ...anims]) for (const clip of g.animations) {
      // clips animate the skeleton by bone name; keep rotations and the pelvis height only (in-place)
      this.clips[clip.name] = clip;
    }
    this.mixer.addEventListener('finished', e => { if (this.oneShot && e.action === this.oneShot) this.oneShot = null; });
    this.gait = new Gait(this);
    this.app.gfx.scene.add(this.root);
    return this;
  }

  has(name) { return !!this.clips[name]; }
  first(...names) { for (const n of names) if (this.clips[n]) return n; return null; }

  _action(name) {
    let a = this.actions[name];
    if (!a) { a = this.actions[name] = this.mixer.clipAction(this.clips[name]); }
    return a;
  }

  // Cross-fade to a looping clip.
  play(name, fade = 0.22, timeScale = 1) {
    if (!name) return;
    const a = this._action(name);
    a.timeScale = timeScale;
    if (this.current === a) return;
    a.reset(); a.setLoop(THREE.LoopRepeat); a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (this.current) this.current.crossFadeTo(a, fade, false); else if (this.gait?.k > 0.05) a.fadeIn(fade);
    this.current = a;
  }

  // Play a clip once on top; the state machine resumes when it ends.
  once(name, fade = 0.08, timeScale = 1) {
    if (!name || !this.clips[name]) return false;
    const a = this._action(name);
    a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = timeScale; a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (this.current && this.current !== a) this.current.crossFadeTo(a, fade, false); else if (!this.current && this.gait?.k > 0.05) a.fadeIn(fade);
    this.oneShot = a; this.current = a;
    return true;
  }

  // where his face points, in the world
  faceDir(o) { return o.copy(this.faceLocal).transformDirection(this.head.matrixWorld); }
  // What he wants to look at (a direction), or nothing. His whole upper body goes there: the chest gives a part, the neck a part, the head the rest.
  look(dir) { const g = this.gz || (this.gz = { k: 0, on: false, d: new THREE.Vector3(0, 0, -1) }); g.on = !!dir; if (dir) g.d.copy(dir); }
  _turnTo(bone, dir, share, max) {
    this.faceDir(GF); const c = Math.max(-1, Math.min(1, GF.dot(dir))), a = Math.acos(c); if (a < 0.002) return a; GA.crossVectors(GF, dir); if (GA.lengthSq() < 1e-6) GA.set(0, 1, 0); GA.normalize(); const t = Math.min(a * share, max);
    HQ.setFromAxisAngle(GA, t); bone.getWorldQuaternion(HQ2).premultiply(HQ); bone.quaternion.copy(bone.parent.getWorldQuaternion(HQ).invert().multiply(HQ2)); bone.updateMatrixWorld(true); return a - t;
  }
  _gaze(dt, last) {
    const g = this.gz; if (!g) return; if (!last) g.k += ((g.on ? 1 : 0) - g.k) * (1 - Math.exp(-dt * (g.on ? 16 : 6))); if (g.k < 0.01) return; const B = this.bones; this.root.updateMatrixWorld(true);
    this.faceDir(GF); GD.copy(GF).lerp(g.d, g.on && g.k > 0.97 ? 1 : g.k); if (GD.lengthSq() < 0.05) GD.copy(GF); GD.normalize(); if (GF.angleTo(GD) > 2.5) return;          /* straight behind him: the body comes round first */
    if (last) { this._turnTo(this.head, GD, 1, 0.45); return; }
    this._turnTo(B.spine, GD, 0.12, 0.2); this._turnTo(B.spine1, GD, 0.16, 0.24); this._turnTo(B.spine2, GD, 0.2, 0.28); this._turnTo(B.neck, GD, 0.45, 0.5); this._turnTo(this.head, GD, 1, 1.05);
  }
  // world positions of the two eyes
  /* the light he wears after ascending: 0 none */
  setAura(c) { this.auraC = c; if (this.auraU) this.auraU.value.set(c || 0).multiplyScalar(c ? 1.5 : 0); }
  eyes(l, r) {
    const m = this.head.matrixWorld;
    l.copy(this.eyeLocal[0]).applyMatrix4(m); r.copy(this.eyeLocal[1]).applyMatrix4(m);
  }

  // face: 0 neutral, smile for the cameras, smirk alone, anger when the eyes burn
  _face(dt) {
    const app = this.app, pw = app.powers, rep = app.rep; if (!pw || !rep) return;
    this._faceT = (this._faceT || 0) - dt;
    if (this._faceT <= 0) {
      this._faceT = 0.5;
      const p = app.player.pos, seen = app.player.altitude < 30 && rep.witnessesOf(p.x, p.y, p.z, 30).count > 0;
      this._want = { smile: seen && rep.love > 45 ? 0.42 : 0, smirk: !seen ? 0.55 : 0 };
    }
    const w = this._want || { smile: 0, smirk: 0 }, anger = Math.min(1, pw.glow * 1.3);
    const k = Math.min(1, dt * 5), f = this._f || (this._f = { smile: 0, smirk: 0, angry: 0, blink: 0 });
    f.smile += (w.smile * (1 - anger) - f.smile) * k; f.smirk += (w.smirk * (1 - anger) - f.smirk) * k; f.angry += (anger - f.angry) * k;
    this._blinkT = (this._blinkT || 2) - dt;
    if (this._blinkT < 0) this._blinkT = 2.5 + Math.random() * 4;
    f.blink = this._blinkT < 0.12 && anger < 0.3 ? 1 : 0;
    for (const n in f) this.setMorph(n, f[n]);
    for (const m of this.eyeMats) m.emissiveIntensity = pw.firing ? 40 : pw.glow * pw.glow * 22;
  }

  // Holding the phone: the fingers lie flat behind it and the arm comes up so the screen faces him.
  _grip(dt) {
    const ph = this.app.phone, g = this.grip, k = Math.min(1, dt * 8);
    const wantL = ph && ph.isOpen && ph.mode !== 'selfie' ? 1 : 0, wantR = ph && ph.isOpen && ph.mode === 'selfie' ? 1 : 0;
    g.l += (wantL - g.l) * k; g.r += (wantR - g.r) * k;
    for (const [side, amt] of [['l', g.l], ['r', g.r]]) {
      if (amt < 0.01) continue;
      for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) for (let i = 1; i <= 3; i++) { const b = this.bones[f + i + '_' + side]; if (b) b.quaternion.slerp(this.rest[f + i + '_' + side], amt * (f === 'thumb' ? 0.97 : 0.88)); }
    }
    if (g.l > 0.01 && this.raise) {
      const b = this.bones.upperarm_l, q = this._gq || (this._gq = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()]);
      this.root.updateMatrixWorld(true);
      b.parent.getWorldQuaternion(q[0]);
      q[3].setFromMatrixColumn(this.root.matrixWorld, 0).normalize();
      q[1].setFromAxisAngle(q[3], this.raise * g.l);
      q[2].copy(q[0]).invert().multiply(q[1]).multiply(q[0]);
      b.quaternion.premultiply(q[2]);
    }
  }

  setLod(camera) {
    const d = camera.position.distanceTo(this.root.position), lod = d < 14 ? 0 : d < 45 ? 1 : 2;
    if (lod === this.lod || !this.lods[lod].length) return;
    for (const m of this.lods[this.lod]) m.visible = false;
    for (const m of this.lods[lod]) m.visible = true;
    this.lod = lod;
  }

  setMorph(name, v) { for (const [m, i] of this.morphs[name] || []) m.morphTargetInfluences[i] = v; }

  // Somebody in his right hand: the arm, hand and fingers take the holding pose on top of whatever the rest of him is
  // doing, so he can walk and fly while carrying them.
  _hold(dt) {
    if (!this.handL) { this.handL = this.root.getObjectByName('hand_l'); this.handR = this.root.getObjectByName('hand_r'); }
    const held = this.app.powers?.held; if (held) this.holdKind = held.kind === 'prop' || held.kind === 'plane' ? 'car' : held.kind === 'big' ? held.big.pose || 'car' : held.kind;
    const on = !!held, k = this.holdK = Math.max(0, Math.min(1, (this.holdK || 0) + (on ? dt / 0.18 : -dt / 0.22)));
    if (k <= 0) return;
    if (this.holdKind === 'push') return this._push(k * k * (3 - 2 * k));
    if (this.holdKind === 'car') { const u = held && held.T ? Math.min(1, (this.app.time - held.t0) / held.T) : 1; if (u < 1 && held.low) this._squat(u); return this._holdUp(k * k * (3 - 2 * k), u); }
    if (!this._holdPose) {
      this._holdPose = [];
      for (const t of this.clips.hold_one_hand?.tracks || []) {
        const m = /^(.*)\.quaternion$/.exec(t.name); if (!m || !/^(clavicle|upperarm|forearm|hand|thumb\d|index\d|middle\d|ring\d|pinky\d)_r$/.test(m[1])) continue;
        const b = this.root.getObjectByName(m[1]), i = Math.floor(t.times.length / 2) * 4;
        if (b) this._holdPose.push([b, new THREE.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3])]);
      }
      this.handR = this.root.getObjectByName('hand_r');
    }
    const w = k * k * (3 - 2 * k);
    for (const [b, q] of this._holdPose) b.quaternion.slerp(q, w);
    // The clip bends the elbow, which brings them into his chest: straighten the arm out in front, hand at collar height.
    this.armU ||= this.root.getObjectByName('upperarm_r'); this.armF ||= this.root.getObjectByName('forearm_r');
    const yaw = this.root.rotation.y; this.asideK = (this.asideK || 0) + ((this.app.powers?.looking ? 1 : 0) - (this.asideK || 0)) * (1 - Math.exp(-dt * 12)); const o = this.asideK * 1.25, fx = -Math.sin(yaw) * (1 - this.asideK * 0.55) + Math.cos(yaw) * o, fz = -Math.cos(yaw) * (1 - this.asideK * 0.55) - Math.sin(yaw) * o;          /* out of the way of his eyes while they burn */
    this.root.updateMatrixWorld(true);
    this._aimBone(this.armU, this.armF, HD.set(fx, 0.2, fz).normalize(), w);
    this._aimBone(this.armF, this.handR, HD.set(fx, 0.55, fz).normalize(), w);          // high enough that their feet hang clear of the ground
  }

  // The blow itself: while the fist is out the arm lies along it, so it goes where he aims, level, down from the air or prone.
  _strike(dt) {
    const s = this.app.powers?.sw; if (!s) return; s.t0 = s.t; s.t += dt; const t = s.t, w = t < 0.045 ? t / 0.045 : t < 0.15 ? 1 : Math.max(0, 1 - (t - 0.15) / 0.09); if (w <= 0) return;
    const A = this._armOf || (this._armOf = {}), [u, f, h] = A[s.side] || (A[s.side] = ['upperarm_', 'forearm_', 'hand_'].map(n => this.root.getObjectByName(n + s.side))); if (!u || !f || !h) return;
    this.root.updateMatrixWorld(true); this._aimBone(u, f, s.dir, w); this._aimBone(f, h, s.dir, w);
  }

  // The block: fists closed, forearms upright in front of his face; a blow drives them back towards him.
  _guard() {
    const G = this.app.guard; if (!G || G.k <= 0) return; const w = G.k * G.k * (3 - 2 * G.k), j = G.jolt * G.jolt;
    if (!this._fists) { this._fists = []; for (const s of ['l', 'r']) for (const t of this.clips['punch_' + s]?.tracks || []) { const m = /^((?:thumb|index|middle|ring|pinky)\d_([lr]))\.quaternion$/.exec(t.name), b = m && m[2] === s && this.root.getObjectByName(m[1]); if (!b) continue; const i = Math.floor(t.times.length * 0.4) * 4; this._fists.push([b, new THREE.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3])]); } }
    for (const [b, q] of this._fists) b.quaternion.slerp(q, w);
    const A = this._armOf || (this._armOf = {}), yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); this.root.updateMatrixWorld(true);
    for (const [s, k, o] of [['l', -1, 0.3], ['r', 1, 0.08]]) { const [u, f, h] = A[s] || (A[s] = ['upperarm_', 'forearm_', 'hand_'].map(n => this.root.getObjectByName(n + s))); if (!u || !f || !h) return; const out = 0.85 - j * 0.4; this._aimBone(u, f, HD.set(fx * out + rx * k * 0.22, -0.3 - j * 0.25, fz * out + rz * k * 0.22).normalize(), w); this._aimBone(f, h, HD.set(fx * o - rx * k * 0.52, 0.86, fz * o - rz * k * 0.52).normalize(), w); }
  }

  // Both hands flat against something that wants to run him over.
  _push(w) {
    const A = this._armOf || (this._armOf = {}), yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); this.root.updateMatrixWorld(true);
    for (const [s, k] of [['l', -1], ['r', 1]]) { const [u, f, h] = A[s] || (A[s] = ['upperarm_', 'forearm_', 'hand_'].map(n => this.root.getObjectByName(n + s))); if (!u || !f || !h) return; this._aimBone(u, f, HD.set(fx + rx * k * 0.32, -0.12, fz + rz * k * 0.32).normalize(), w); this._aimBone(f, h, HD.set(fx - rx * k * 0.1, 0.22, fz - rz * k * 0.1).normalize(), w); }
  }

  // Hanging in the air he is at ease, not at attention: one knee a little bent, feet loose, arms off the body, and the whole of him
  // drifting and turning a little as if on water.
  _hover(dt, p) {
    const on = p.mode === 'air' && p.speed < 9 && !this.oneShot && !this.app.photo?.on && !this.app.phone?.isOpen && !this.app.powers?.held && !this.app.saga?.scene; this.hov = (this.hov || 0) + ((on ? 1 : 0) - (this.hov || 0)) * (1 - Math.exp(-dt * 4)); const w = this.hov; if (w < 0.02) return;
    const t = this.hovT = (this.hovT || 0) + dt, B = this.bones, yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), s1 = Math.sin(t * 1.1), s2 = Math.sin(t * 0.73 + 1.3), s3 = Math.sin(t * 0.47 + 0.4);
    this.root.position.y += (0.035 * s1 + 0.02 * s3) * w; this.root.position.x += rx * 0.03 * s2 * w; this.root.position.z += rz * 0.03 * s2 * w; this.pivot.rotation.z += 0.025 * s2 * w; this.pivot.rotation.x += 0.03 * s3 * w; this.root.updateMatrixWorld(true);
    const aim = (a, b, f, r, d, k) => { if (B[a] && B[b]) this._aimBone(B[a], B[b], HD.set(fx * f + rx * r, d, fz * f + rz * r).normalize(), k * w); };
    aim('thigh_l', 'calf_l', 0.5 + 0.05 * s1, -0.1, -1, 0.9); aim('calf_l', 'foot_l', -0.62, -0.04, -1, 0.9); aim('foot_l', 'toe_l', 0.25, 0, -1, 0.8);
    aim('thigh_r', 'calf_r', 0.05 - 0.03 * s2, 0.07, -1, 0.9); aim('calf_r', 'foot_r', -0.12, 0.03, -1, 0.9); aim('foot_r', 'toe_r', 0.3, 0, -1, 0.8);
    aim('upperarm_l', 'forearm_l', 0.04 + 0.03 * s3, -0.3 - 0.03 * s1, -1, 0.85); aim('forearm_l', 'hand_l', 0.3, -0.12, -1, 0.85);
    aim('upperarm_r', 'forearm_r', 0.04 - 0.03 * s3, 0.3 + 0.03 * s1, -1, 0.85); aim('forearm_r', 'hand_r', 0.3, 0.12, -1, 0.85);
  }

  // In the water: treading it upright, a front crawl along the top, and at speed or below it arms back and legs together.
  _stroke(dt, p) {
    const on = p.mode === 'swim' && !this.oneShot && !this.app.powers?.held && !this.app.phone?.isOpen; this.swm = (this.swm || 0) + ((on ? 1 : 0) - (this.swm || 0)) * (1 - Math.exp(-dt * 6)); const w = this.swm; if (w < 0.02) return;
    const go = Math.min(1, p.speed / 4), fast = Math.max(0, Math.min(1, (p.speed - 10) / 8)), t = this.swT = (this.swT || 0) + dt * (1 + go * 1.1), B = this.bones, yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), a = -p.pitch, ca = Math.cos(a), sa = Math.sin(a); this.root.updateMatrixWorld(true);
    /* directions in his own frame: f out of his chest, u towards his head, r to his right */
    const aim = (n, c, f, r, u, k) => { if (B[n] && B[c] && k > 0.01) this._aimBone(B[n], B[c], HD.set(fx * (f * ca + u * sa) + rx * r, u * ca - f * sa, fz * (f * ca + u * sa) + rz * r).normalize(), k * w); };
    for (const [s, m, ph] of [['l', -1, 0], ['r', 1, Math.PI]]) {
      const q = t * 3.1 + ph, kick = Math.sin(t * 9 + ph) * 0.24, tread = Math.sin(t * 2.4 + ph), c = go * (1 - fast);
      const cf = Math.sin(q), cu = Math.cos(q), af = c * cf + (1 - go) * 0.35 + fast * 0.02, au = c * cu + (1 - go) * -0.35 - fast, ar = m * (c * 0.22 + (1 - go) * (0.85 + 0.12 * tread) + fast * 0.2);
      aim('upperarm_' + s, 'forearm_' + s, af, ar, au, 0.95); const bend = c * Math.max(0, -Math.sin(q)) * 0.7; aim('forearm_' + s, 'hand_' + s, af + bend + (1 - go) * (0.5 + 0.3 * tread), ar * (0.6 + 0.4 * go) * (1 - 0.5 * bend), au - bend * 0.3, 0.95);
      aim('thigh_' + s, 'calf_' + s, go * kick * (1 - 0.6 * fast) + (1 - go) * (0.45 + 0.3 * tread), m * (0.06 + (1 - go) * 0.2), -1, 0.9); aim('calf_' + s, 'foot_' + s, go * (kick * 0.4 - 0.12) - (1 - go) * (0.35 - 0.3 * tread), m * 0.03, -1, 0.9); aim('foot_' + s, 'toe_' + s, 0.25 * (1 - go) - 0.05, 0, -1, 0.8 * go);
    }
  }

  // On the great throne: upright, knees apart, both forearms along its arms, a hand over each knob, chin a little down.
  _enthrone(w) {
    if (w < 0.01) return; const B = this.bones, yaw = this.root.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), t = this.app.time; this.root.updateMatrixWorld(true); const hip = HA.setFromMatrixPosition(B.thigh_l.matrixWorld).y - this.root.position.y; this.root.position.y += (0.567 - hip) * w; this.pivot.rotation.x += 0.10 * w; this.root.updateMatrixWorld(true);
    const aim = (a, b, f, r, d, k = 1) => { if (B[a] && B[b]) this._aimBone(B[a], B[b], HD.set(fx * f + rx * r, d, fz * f + rz * r).normalize(), k * w); }, br = Math.sin(t * 1.15) * 0.012;
    aim('thigh_l', 'calf_l', 1, -0.36, -0.22); aim('calf_l', 'foot_l', 0.16, -0.02, -1); aim('foot_l', 'toe_l', 1, -0.22, -0.40); aim('thigh_r', 'calf_r', 1, 0.40, -0.22); aim('calf_r', 'foot_r', -0.10, 0.03, -1); aim('foot_r', 'toe_r', 1, 0.26, -0.42);
    aim('spine', 'spine1', -0.10, 0, 1, 0.8); aim('spine1', 'spine2', -0.02 + br, 0, 1, 0.8); aim('neck', 'head', 0.16, 0, 1, 0.8);
    for (const [s, q] of [['l', -1], ['r', 1]]) {          /* each palm on the knob of its arm: shoulder and wrist are given, the elbow goes out and down */
      const U = B['upperarm_' + s], F = B['forearm_' + s], H = B['hand_' + s]; if (!U || !F || !H) continue; this.root.updateMatrixWorld(true); const at = (b) => { HA.setFromMatrixPosition(b.matrixWorld); const x = HA.x - this.root.position.x, z = HA.z - this.root.position.z; return [x * fx + z * fz, x * rx + z * rz, HA.y - this.root.position.y]; };
      const S = at(U), E = at(F), W = at(H), len = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]), a = len(S, E), b = len(E, W), T = [0.155 - S[0], q * 0.645 - S[1], 0.96 - (this.root.position.y - this.app.player.view.y) - S[2]], d0 = Math.hypot(T[0], T[1], T[2]), d = Math.min(d0, (a + b) * 0.995), n = T.map(v => v / d0), c = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - c * c)), P = [-0.35, q * 0.55, -1], k = P[0] * n[0] + P[1] * n[1] + P[2] * n[2], O = P.map((v, i) => v - n[i] * k), l = Math.hypot(O[0], O[1], O[2]) || 1, el = n.map((v, i) => v * c + O[i] / l * h);
      aim('upperarm_' + s, 'forearm_' + s, el[0], el[1], el[2]); this.root.updateMatrixWorld(true); aim('forearm_' + s, 'hand_' + s, n[0] * d - el[0], n[1] * d - el[1], n[2] * d - el[2]);
    }
    for (const s of ['l', 'r']) { const h = B['hand_' + s], m = B['middle1_' + s]; if (h && m) this._aimBone(h, m, HD.set(fx, -0.22, fz).normalize(), w); }
  }
  // Down on his haunches to get under something heavy, then up with it from the legs.
  _squat(u) {
    if (!this._squatPose) {
      this._squatPose = []; for (const t of this.clips.crouch_idle?.tracks || []) { const m = /^(pelvis|spine\d?|thigh_[lr]|calf_[lr]|foot_[lr]|toe_[lr])\.(quaternion|position)$/.exec(t.name), b = m && this.root.getObjectByName(m[1]); if (!b || (m[2] === 'position' && m[1] !== 'pelvis')) continue; const v = t.values; this._squatPose.push([b, m[2] === 'position' ? new THREE.Vector3(v[0], v[1], v[2]) : new THREE.Quaternion(v[0], v[1], v[2], v[3])]); }
    }
    const s = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, w = s(u / 0.24) * (1 - s((u - 0.4) / 0.5)) * 0.92;
    for (const [b, q] of this._squatPose) if (q.isQuaternion) b.quaternion.slerp(q, w); else b.position.lerp(q, w);
  }

  // Something heavy over his head: both arms straight up, palms under it. u: how far the lift has come (0 hands at its sill, 1 overhead).
  _holdUp(w, u = 1) {
    if (!this._upPose) {
      this._upPose = []; this._arms = {};
      for (const t of this.clips.hold_overhead?.tracks || []) {
        const m = /^(.*)\.quaternion$/.exec(t.name); if (!m || !/^(clavicle|upperarm|forearm|hand|thumb\d|index\d|middle\d|ring\d|pinky\d)_[lr]$/.test(m[1])) continue;
        const b = this.root.getObjectByName(m[1]), i = Math.floor(t.times.length / 2) * 4; if (b) this._upPose.push([b, new THREE.Quaternion(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3])]);
      }
      for (const s of ['l', 'r']) this._arms[s] = [this.root.getObjectByName('upperarm_' + s), this.root.getObjectByName('forearm_' + s), this.root.getObjectByName('hand_' + s)];
    }
    for (const [b, q] of this._upPose) b.quaternion.slerp(q, w);
    const yaw = this.root.rotation.y, rx = Math.cos(yaw), rz = -Math.sin(yaw); this.root.updateMatrixWorld(true);
    if (u < 1) {
      let e = Math.max(0, Math.min(1, (u - 0.28) / 0.62)); e = e * e * (3 - 2 * e); const a = -0.8 + (Math.PI / 2 + 0.8) * e, bend = Math.sin(e * Math.PI) * 0.7, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      for (const [s, k] of [['l', -1], ['r', 1]]) { const [up, fo, ha] = this._arms[s]; this._aimBone(up, fo, HD.set(fx * Math.cos(a - bend) + rx * k * 0.3, Math.sin(a - bend), fz * Math.cos(a - bend) + rz * k * 0.3).normalize(), w); this._aimBone(fo, ha, HD.set(fx * Math.cos(a + bend) + rx * k * 0.05, Math.sin(a + bend), fz * Math.cos(a + bend) + rz * k * 0.05).normalize(), w); }
      return;
    }
    for (const [s, k] of [['l', -1], ['r', 1]]) { const [u, f, h] = this._arms[s]; this._aimBone(u, f, HD.set(rx * k * 0.3, 1, rz * k * 0.3).normalize(), w); this._aimBone(f, h, HD.set(-rx * k * 0.02, 1, -rz * k * 0.02).normalize(), w); }
  }

  // Turn a bone (in the world) so that it points at its child along dir, by share w.
  _aimBone(bone, child, dir, w) {
    bone.getWorldPosition(HA); child.getWorldPosition(HB); HB.sub(HA).normalize();
    HQ.identity().slerp(HQ2.setFromUnitVectors(HB, dir), w);
    bone.getWorldQuaternion(HQ2).premultiply(HQ);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(HQ).invert().multiply(HQ2));
    bone.updateMatrixWorld(true);
  }

  update(dt, player) {
    const p = player;
    if (this.indoor) { const r = this.app.shops?.roomAt(p.view.x, p.view.y + 0.5, p.view.z) ? 1 : this.app.penthouse?.inside(p.view.x, p.view.y + 0.5, p.view.z) ? p.view.y < this.app.penthouse.y - 0.4 ? 0.75 + 0.45 * this.app.env.nightU.value : 0.45 + 0.35 * this.app.env.nightU.value : this.app.fort?.F.model?.lightAt(p.view.x, p.view.y + 0.5, p.view.z) || 0; this.indoor.value += (r - this.indoor.value) * (1 - Math.exp(-6 * dt)); }
    { const cam = this.app.cam, n = this.app.cameraHeld || this.app.phone?.isOpen ? 0 : Math.max(0, Math.min(0.78, (1.75 - (cam.close ?? 9)) / 1.0)); this.thin.value += (n - this.thin.value) * (1 - Math.exp(-10 * dt)); if (this.thin.value < 0.004) this.thin.value = 0; if (this.app.gfx.traaPass) this.turn.value = (this.turn.value + 1) % 32; }
    this.nightK.value = this.app.env.nightU.value * Math.max(0, 1 - this.indoor.value);  { const c = this.app.cape?.room; if (c) c.value = this.indoor.value; }
    this.root.position.copy(p.view);
    this.root.rotation.set(0, p.yaw, 0);
    const gt = this.gait; gt.attitude(dt, p); this.pivot.rotation.set(p.pitch - gt.lean, 0, p.roll + gt.bank, 'YXZ'); let feet = false;
    const ph = this.app.phone;
    if (this.app.photo?.on) {                       // photo mode: the pose he was asked for, or frozen as he was
      const o = this.posing; if (!o) dt = 0; else { this.oneShot = null; this.play(o.clip, 0.25); if (o.still) dt = 0; this.pivot.rotation.set(o.prone ? p.pitch : 0, 0, 0, 'YXZ'); }
    } else if (ph && ph.isOpen && p.speed < 30 && (this.has('phone_hold') || this.has('selfie'))) {
      // the phone is out: he stands or hovers and looks at it
      this.oneShot = null;
      this.play(ph.mode === 'selfie' && this.has('selfie') ? 'selfie' : 'phone_hold', 0.25);
    } else if (this.app.saga?.scene) { if (!this.oneShot) this.play(this.first(this.app.saga.scene.clip, 'idle_a'), 0.25); }          /* the end of the duel */
    else if (this.app.rival?.state === 'gloat' && p.mode === 'ground') { this.oneShot = null; this.play(this.first('kneel'), 0.35); }          /* beaten: on his knees */
    else if (!this.oneShot) {
      if (p.mode === 'ground') {
        const s = Math.hypot(p.vel.x, p.vel.z);
        const pw = this.app.powers;
        const back = s > 0.4 && p.vel.x * -Math.sin(p.yaw) + p.vel.z * -Math.cos(p.yaw) < -0.25 * s ? -1 : 1;          /* he looks one way and goes the other: his feet go backwards */ if (pw && pw.firing && s < 0.6 && this.has('heat_vision')) this.play('heat_vision', 0.12);
        else if (s < 0.4) { this.play(this.first('idle_a')); feet = true; }
        else if (gt.ready) { gt.go(dt, s, back); feet = true; }
        else if (s < 8) this.play(this.first('walk_proud', 'walk'), 0.2, back * Math.max(0.6, s / 1.5));
        else this.play(this.first('run_super', 'sprint'), 0.15, back * Math.min(2.2, 0.9 + s / 60));
      } else {
        const pw = this.app.powers;
        if (this.app.gear?.ride) this.play(this.first('hover_idle', 'idle_a'), 0.3); else if (p.speed < 6 && pw && pw.glow > 0.25 && !pw.firing && this.has('hover_arms_crossed')) this.play('hover_arms_crossed', 0.35);
        else if (p.speed < 22) this.play(this.first('hover_idle', 'idle_a'), 0.3);
        else if (p.speed < 230) this.play(this.first('fly_cruise', 'idle_a'), 0.35);
        else this.play(this.first('fly_fast', 'fly_cruise', 'idle_a'), 0.35);
      }
    }
    this._face(dt); gt.mix(dt); this._mix(dt); gt.plant(dt, p, feet);
    this._hover(dt, p); this._stroke(dt, p); this._gaze(dt);
    this._grip(dt);
    this._enthrone(this.app.fort?.throne?.k || 0); this._hold(dt); this._guard(); this._strike(dt); this.app.gear?.pose(this, dt); this._gaze(dt, true);
    this.root.updateMatrixWorld(true);
  }
  _mix(dt) {
    /* What is bent and turned by hand further down stays on a bone until the animation writes it again, and an animation with one still key never
       does: so the clean pose of the last picture is put back first. */
    const C = this._clean || (this._clean = []); if (!C.length) this.root.traverse(o => { if (o.isBone) C.push([o, o.quaternion.clone(), o.position.clone()]); }); else for (const c of C) { c[0].quaternion.copy(c[1]); c[0].position.copy(c[2]); }
    this.mixer.update(dt);
    for (const c of C) { c[1].copy(c[0].quaternion); c[2].copy(c[0].position); }
  }
}
