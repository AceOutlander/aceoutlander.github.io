// Ragdolls: a person who is hit hard, thrown or killed stops playing a clip and becomes eleven linked rigid bodies
// (Rapier). Each step the bodies' positions are turned back into joint poses and written to a spare row of the
// crowd's bone texture, so the body is still drawn by the same instanced path as everyone else. When it comes to
// rest the physics bodies are removed and the pose stays where it fell.
import * as THREE from 'three/webgpu';
import { RAPIER } from './physics.js';

const GROUP_STATIC = 0x0001, GROUP_DEBRIS = 0x0002, GROUP_HERO = 0x0004, GROUP_BIG = 0x0008, GROUP_RAG = 0x0010;
const groups = (member, filter) => (member << 16) | filter;

// driving joint, the joint its capsule runs to, radius, mass, parent body, joint type, anchor joint
const PARTS = [
  { name: 'pelvis', joint: 'pelvis', to: 'spine1', r: 0.13, mass: 11, parent: null },
  { name: 'chest', joint: 'spine1', to: 'neck', r: 0.15, mass: 24, parent: 'pelvis', anchor: 'spine1' },
  { name: 'head', joint: 'head', to: null, r: 0.105, mass: 5, parent: 'chest', anchor: 'neck' },
  { name: 'upperarm_l', joint: 'upperarm_l', to: 'forearm_l', r: 0.05, mass: 2.2, parent: 'chest', anchor: 'upperarm_l' },
  { name: 'forearm_l', joint: 'forearm_l', to: 'hand_l', r: 0.042, mass: 1.7, parent: 'upperarm_l', anchor: 'forearm_l', hinge: true },
  { name: 'upperarm_r', joint: 'upperarm_r', to: 'forearm_r', r: 0.05, mass: 2.2, parent: 'chest', anchor: 'upperarm_r' },
  { name: 'forearm_r', joint: 'forearm_r', to: 'hand_r', r: 0.042, mass: 1.7, parent: 'upperarm_r', anchor: 'forearm_r', hinge: true },
  { name: 'thigh_l', joint: 'thigh_l', to: 'calf_l', r: 0.075, mass: 8.5, parent: 'pelvis', anchor: 'thigh_l' },
  { name: 'calf_l', joint: 'calf_l', to: 'foot_l', r: 0.055, mass: 4.6, parent: 'thigh_l', anchor: 'calf_l', hinge: true },
  { name: 'thigh_r', joint: 'thigh_r', to: 'calf_r', r: 0.075, mass: 8.5, parent: 'pelvis', anchor: 'thigh_r' },
  { name: 'calf_r', joint: 'calf_r', to: 'foot_r', r: 0.055, mass: 4.6, parent: 'thigh_r', anchor: 'calf_r', hinge: true },
];

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const QP = new THREE.Quaternion(), QA = new THREE.Quaternion(), QC = new THREE.Quaternion(), QB = new THREE.Quaternion(), QR = new THREE.Quaternion(), M4 = new THREE.Matrix4();
const FW = new THREE.Vector3(), UPV = new THREE.Vector3(), FWV = new THREE.Vector3(), TU = new THREE.Vector3(), TF = new THREE.Vector3();
const WATER = -1.6; let HS = 1, LS = 1;          /* which way round a hinge counts as bending */          /* the sea (world/land.js) */

export class Ragdolls {
  constructor(app, people, physics, maxActive = 14) {
    this.app = app; this.people = people; this.physics = physics; this.maxActive = maxActive;
    this.active = [];            // simulated
    this.rows = people.dynRows;  // number of pose rows available
    this.rowOwner = new Array(this.rows).fill(null);
    this.frozen = [];            // { person, row } resting bodies, oldest first
    this.hinges = [null, null];
    for (let s = 0; s < 2; s++) if (people.skel[s]) this.hinges[s] = this._findHinges(s);
    // the hero's body now also pushes ragdolls
    this.rising = [];            // { person, row, s, from, to, t, done } getting back up
    this.onEvict = null;         // called with the person index when an old body has to go
  }

  // Elbows and knees bend one way round one axis. Read that axis and its sign from the sprint clip.
  _findHinges(s) {
    const P = this.people, sk = P.skel[s], out = {};
    const clip = P.clips[s].sprint || P.clips[s].run;
    const pose = { q: new Float32Array(52 * 4), p: new Float32Array(52 * 3) };
    const rest = (child, parent) => { get(sk.bindQ, parent, qa).invert().multiply(get(sk.bindQ, child, qb)); return qa.clone(); };
    for (const part of PARTS) {
      if (!part.hinge) continue;
      const j = sk.index[part.joint], pj = sk.parent[j];
      const rel0 = rest(j, pj).invert();
      const axis = new THREE.Vector3(); let maxA = 0;
      for (let f = 0; f < clip.frames; f += 2) {
        P.rowPose(s, clip.row + f, clip.row + f, 0, pose);
        get(pose.q, pj, qa).invert().multiply(get(pose.q, j, qb));
        qc.copy(rel0).multiply(qa);                         // extra bend, in the child's frame
        if (qc.w < 0) { qc.x = -qc.x; qc.y = -qc.y; qc.z = -qc.z; qc.w = -qc.w; }
        const ang = 2 * Math.acos(Math.min(1, qc.w));
        if (ang < 0.15) continue;
        va.set(qc.x, qc.y, qc.z).normalize();
        if (axis.lengthSq() > 0 && va.dot(axis) < 0) va.negate();
        axis.addScaledVector(va, ang); maxA = Math.max(maxA, ang);
      }
      if (axis.lengthSq() < 1e-6) axis.set(0, 0, 1);
      out[part.joint] = { axis: axis.normalize().clone(), rel0: rel0.clone(), max: Math.max(2.3, maxA + 0.3) };
    }
    return out;
  }

  // Person i becomes a ragdoll moving at (vx, vy, vz). Returns false if no slot is free.
  launch(i, vx, vy, vz, spin = 2, o = null) {
    const P = this.people, world = this.physics.world;
    if (P.dyn[i]) return true;
    if (this.active.length >= this.maxActive) this._freeze(this.active[0]);
    let row = this.rowOwner.indexOf(null);
    if (row < 0) {
      const old = this.frozen.shift();
      if (!old) return false;
      row = old.row; P.dyn[old.person] = 0;
      this.onEvict?.(old.person);
    }
    const s = P.chars[P.char[i]].skel, sk = P.skel[s];
    const pose = { q: new Float32Array(52 * 4), p: new Float32Array(52 * 3) };
    P.worldPose(i, pose);
    const rd = { person: i, row, s, pose, bodies: [], joints: [], drive: new Int8Array(52).fill(-1), q0: [], localQ: new Float32Array(52 * 4), localP: new Float32Array(52 * 3), still: 0, age: 0, scale: P.scale[i] };
    const byName = {}, live = !!(o && o.alive), sp0 = Math.hypot(vx, vy, vz), cx = pose.p[0], cy = pose.p[1], cz = pose.p[2]; let sx = 0, sy = 0, sz = 0;
    if (live) { /* thrown: the whole body turns as one, mostly end over end along the throw */ const hl = Math.hypot(vx, vz) || 1, k = spin * (0.25 + Math.random() * 0.45) * (Math.random() < 0.8 ? 1 : -1); sx = vz / hl * k + (Math.random() - 0.5) * spin * 0.25; sz = -vx / hl * k + (Math.random() - 0.5) * spin * 0.25; sy = (Math.random() - 0.5) * spin * 0.5; }
    for (const part of PARTS) {
      const j = sk.index[part.joint];
      const px = pose.p[j * 3], py = pose.p[j * 3 + 1], pz = pose.p[j * 3 + 2];
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(px, Math.max(py, 0.08), pz)
        .setLinvel(live ? vx + sy * (pz - cz) - sz * (py - cy) : vx + (Math.random() - 0.5) * 1.5, live ? vy + sz * (px - cx) - sx * (pz - cz) : vy + (Math.random() - 0.5) * 1.5, live ? vz + sx * (py - cy) - sy * (px - cx) : vz + (Math.random() - 0.5) * 1.5)
        .setAngvel(live ? { x: sx, y: sy, z: sz } : { x: (Math.random() - 0.5) * spin, y: (Math.random() - 0.5) * spin, z: (Math.random() - 0.5) * spin })
        .setLinearDamping(live ? 0.04 : 0.15).setAngularDamping(live && part.name === 'pelvis' ? 0 : 2.2).setCcdEnabled(part.name === 'pelvis' || part.name === 'chest'));
      // capsule from this joint to the next (bodies are created unrotated, so everything here is in world axes)
      let desc;
      if (part.to) {
        const k = sk.index[part.to];
        va.set(pose.p[k * 3] - px, pose.p[k * 3 + 1] - py, pose.p[k * 3 + 2] - pz);
        const len = Math.max(0.05, va.length());
        qa.setFromUnitVectors(UP, vb.copy(va).normalize());
        desc = RAPIER.ColliderDesc.capsule(Math.max(0.01, len / 2 - part.r * 0.5), part.r)
          .setTranslation(va.x / 2, va.y / 2, va.z / 2).setRotation({ x: qa.x, y: qa.y, z: qa.z, w: qa.w });
      } else {
        get(pose.q, j, qa); va.set(0.07, 0, 0).applyQuaternion(qa);        // the head sits a little along its bone
        desc = RAPIER.ColliderDesc.ball(part.r).setTranslation(va.x, va.y, va.z);
      }
      const vol = part.to ? 1 : 1;
      desc.setMass(part.mass * vol).setFriction(0.9).setRestitution(0.05)
        .setCollisionGroups(groups(GROUP_RAG, o && o.clear ? GROUP_STATIC | GROUP_BIG : GROUP_STATIC | GROUP_BIG | GROUP_HERO));          /* out of his own hand: he is not in their way for the first moment */
      world.createCollider(desc, body);
      const b = { part, body, j, q0: get(pose.q, j, new THREE.Quaternion()) };
      rd.bodies.push(b); byName[part.name] = b; rd.drive[j] = rd.bodies.length - 1;
      if (part.parent) {
        const pb = byName[part.parent];
        const a = sk.index[part.anchor];
        const ax = pose.p[a * 3], ay = pose.p[a * 3 + 1], az = pose.p[a * 3 + 2];
        const t1 = pb.body.translation(), t2 = body.translation();
        const a1 = { x: ax - t1.x, y: ay - t1.y, z: az - t1.z }, a2 = { x: ax - t2.x, y: ay - t2.y, z: az - t2.z };
        let jd;
        const h = part.hinge && this.hinges[s] && this.hinges[s][part.joint];
        if (h) {
          // how far it is bent now, and the axis in world space
          get(pose.q, sk.parent[j], qa).invert().multiply(get(pose.q, j, qb));
          qc.copy(h.rel0).multiply(qa);
          if (qc.w < 0) { qc.x = -qc.x; qc.y = -qc.y; qc.z = -qc.z; qc.w = -qc.w; }
          const ang = 2 * Math.atan2(va.set(qc.x, qc.y, qc.z).dot(h.axis), qc.w);
          vb.copy(h.axis).applyQuaternion(get(pose.q, j, qb));
          const len = vb.length();
          if (len > 0.5 && len < 2 && Number.isFinite(ang)) {
            vb.multiplyScalar(1 / len);
            jd = RAPIER.JointData.revolute(a1, a2, { x: vb.x, y: vb.y, z: vb.z });
            jd.limitsEnabled = true; jd.limits = [-0.05 - ang, h.max - ang]; b.hax = vb.clone(); b.ang0 = ang; b.hmax = h.max; b.hs = HS;
          } else { this.badAxis = (this.badAxis || 0) + 1; this.badInfo = { len, ang, clip: this.people.current(i), part: part.name }; }
        }
        if (!jd) jd = RAPIER.JointData.spherical(a1, a2);
        const joint = world.createImpulseJoint(jd, pb.body, body, true);
        joint.setContactsEnabled(false);
        if (jd.limitsEnabled && joint.setLimits) joint.setLimits(LS > 0 ? jd.limits[0] : -jd.limits[1], LS > 0 ? jd.limits[1] : -jd.limits[0]);          /* the limits given with the joint's description are not taken up for a hinge: without this, knees and elbows bent any way at all */
        rd.joints.push(joint);
      }
    }
    // joints with no body of their own keep the pose they had relative to their parent joint
    for (let j = 0; j < 52; j++) {
      const p = sk.parent[j];
      if (p < 0) continue;
      get(pose.q, p, qa).invert();
      qb.copy(qa).multiply(get(pose.q, j, qc));
      if (rd.drive[j] < 0) set(rd.localQ, j, qb);
      va.set(pose.p[j * 3] - pose.p[p * 3], pose.p[j * 3 + 1] - pose.p[p * 3 + 1], pose.p[j * 3 + 2] - pose.p[p * 3 + 2]).applyQuaternion(qa);
      rd.localP[j * 3] = va.x; rd.localP[j * 3 + 1] = va.y; rd.localP[j * 3 + 2] = va.z;
    }
    this._frames(rd, sk); rd.clear = !!(o && o.clear); if (live) rd.alive = { t: 0, v0: sp0, ph: Math.random() * 6.283, freq: 1.5 + Math.random() * 1.1, mode: 0, hang: null, tried: !!o.noHang, sp: sp0, vx: 0, vy: 0, vz: 0, peak: sp0, fell: !!o.fell };
    this.rowOwner[row] = rd;
    P.dyn[i] = row + 1;
    this.active.push(rd);
    this._write(rd);
    return true;
  }

  // push every body of person i (an explosion, a shockwave, a punch landing on someone already down)
  impulse(i, ix, iy, iz) {
    const rd = this.active.find(r => r.person === i);
    if (!rd) return false;
    for (const b of rd.bodies) { const m = b.part.mass; b.body.applyImpulse({ x: ix * m, y: iy * m, z: iz * m }, true); }
    rd.still = 0;
    return true;
  }

  pelvis(i, out) {
    const rd = this.active.find(r => r.person === i);
    if (!rd) return null;
    const t = rd.bodies[0].body.translation();
    out.x = t.x; out.y = t.y; out.z = t.z;
    return out;
  }

  update(dt) {
    for (let n = this.rising.length - 1; n >= 0; n--) { const r = this.rising[n]; if (!this._rise(r, dt)) continue; this.rising.splice(n, 1); this.rowOwner[r.row] = null; const P = this.people; P.dyn[r.person] = 0; P.px[r.person] = r.x; P.py[r.person] = r.gy; P.pz[r.person] = r.z; P.yaw[r.person] = r.yaw; r.done(r.yaw, r.x, r.gy, r.z); }
    for (let n = this.active.length - 1; n >= 0; n--) {
      const rd = this.active[n];
      rd.age += dt;
      if (rd.clear && rd.age > 0.3) { rd.clear = false; if (!rd.sea) for (const b of rd.bodies) b.body.collider(0).setCollisionGroups(groups(GROUP_RAG, GROUP_STATIC | GROUP_BIG | GROUP_HERO)); }
      if (rd.alive) this._fly(rd, dt); else this._limits(rd);
      if (rd.hit) { /* how hard was that: the speed lost along the way they were going, over the next moment */ const H = rd.hit, w = rd.bodies[1].body.linvel(); H.t += dt; H.lost = Math.max(H.lost, H.v0 - (w.x * H.dx + w.y * H.dy + w.z * H.dz)); if (H.t > 0.14) { rd.hit = null; this.onImpact?.(rd.person, Math.max(H.dv, H.lost, Math.max(H.v0, H.peak * 0.8) * 0.4, -H.dy * H.v0 * 0.75), H); } }          /* skidding along the road at speed is no soft landing either */
      { /* the sea: there is no floor out there, and the water carries a body */ const b0 = rd.bodies[0].body, t0 = b0.translation(); if (!rd.sea && t0.y < 3 && this._sea(t0.x, t0.z, t0.y)) { rd.sea = true; for (const b of rd.bodies) b.body.collider(0).setCollisionGroups(groups(GROUP_RAG, GROUP_BIG | GROUP_HERO)); }
        if (rd.sea && t0.y < WATER + 0.1) { if (!rd.wet) this.app.particles?.dustBurst(t0.x, WATER + 0.1, t0.z, 0, 1, 0, 0.9, [0.8, 0.86, 0.92], 14); rd.wet = true; for (const b of rd.bodies) { const tt = b.body.translation(), w = b.body.linvel(), up = tt.y < WATER - 0.25 ? 16 * dt : 9.81 * dt * 0.9; b.body.setLinvel({ x: w.x * 0.93, y: w.y * 0.9 + up, z: w.z * 0.93 }, true); } } }
      let fast = 0;
      for (const b of rd.bodies) { const v = b.body.linvel(); fast = Math.max(fast, v.x * v.x + v.y * v.y + v.z * v.z); }
      if (fast > 36 && this.shops) { const b = rd.bodies[0].body, t = b.translation(), v = b.linvel(); this.shops.sweep(t.x, t.y, t.z, v, 0.5); }
      rd.still = fast < (rd.wet ? 0.5 : 0.06) && !rd.alive ? rd.still + dt : 0;
      this._write(rd);
      // fell out of the world, or has been lying still
      const y = rd.bodies[0].body.translation().y;
      if (rd.still > 1.2 || rd.age > (rd.alive ? 70 : 25) || y < -20) this._freeze(rd);
    }
  }

  _freeze(rd) {
    const world = this.physics.world;
    const k = this.active.indexOf(rd);
    if (k >= 0) this.active.splice(k, 1);
    for (const b of rd.bodies) world.removeRigidBody(b.body);       // joints and colliders go with them
    rd.bodies = null;
    this.frozen.push({ person: rd.person, row: rd.row, s: rd.s, pose: rd.pose });
    this.rowOwner[rd.row] = 'frozen';
    this.onRest?.(rd.person);
  }

  // Has this person come to rest?
  resting(i) { return this.frozen.some(f => f.person === i); }

  // Somebody who was only knocked down gets up: from however they lie into a crouch, on the ground at height gy.
  // done(yaw) is called when they are crouching there and an ordinary clip can take over.
  rise(i, gy, done) {
    const k = this.frozen.findIndex(f => f.person === i), P = this.people; if (k < 0) return false; const f = this.frozen[k], clip = P.clips[f.s].crouch_idle; if (!clip || !f.pose) return false;
    const sk = P.skel[f.s], from = { q: f.pose.q.slice(), p: f.pose.p.slice() }, to = { q: new Float32Array(52 * 4), p: new Float32Array(52 * 3) }, sc = P.scale[i], h = sk.index.head, c = sk.index.spine1;
    // on the back he comes up facing his feet, on the front facing where his head was
    get(from.q, c, qa).multiply(qb.set(sk.ibmQ[c * 4], sk.ibmQ[c * 4 + 1], sk.ibmQ[c * 4 + 2], sk.ibmQ[c * 4 + 3])); va.set(0, 0, 1).applyQuaternion(qa); const s = va.y > 0 ? -1 : 1, yaw = Math.atan2((from.p[h * 3] - from.p[0]) * s, (from.p[h * 3 + 2] - from.p[2]) * s);
    P.rowPose(f.s, clip.row, clip.row, 0, to); qa.setFromAxisAngle(UP, yaw); const x = from.p[0], z = from.p[2];
    for (let j = 0; j < 52; j++) { va.set(to.p[j * 3], to.p[j * 3 + 1], to.p[j * 3 + 2]).applyQuaternion(qa); to.p[j * 3] = x + va.x * sc; to.p[j * 3 + 1] = gy + va.y * sc; to.p[j * 3 + 2] = z + va.z * sc; get(to.q, j, qb).premultiply(qa); set(to.q, j, qb); }
    this.frozen.splice(k, 1); this.rowOwner[f.row] = 'rising'; this.rising.push({ person: i, row: f.row, s: f.s, from, to, pose: f.pose, t: 0, yaw, x, z, gy, done }); return true;
  }
  _rise(r, dt) {
    const P = this.people, sk = P.skel[r.s], { from, to, pose } = r; r.t += dt / 1.15; const e = Math.min(1, r.t), k = e * e * (3 - 2 * e);
    for (let j = 0; j < 52; j++) {
      get(from.q, j, qa); get(to.q, j, qb); qa.slerp(qb, k); set(pose.q, j, qa); const p = sk.parent[j];
      if (p < 0) { const u = k * k; pose.p[j * 3] = from.p[j * 3] + (to.p[j * 3] - from.p[j * 3]) * k; pose.p[j * 3 + 1] = from.p[j * 3 + 1] + (to.p[j * 3 + 1] - from.p[j * 3 + 1]) * u; pose.p[j * 3 + 2] = from.p[j * 3 + 2] + (to.p[j * 3 + 2] - from.p[j * 3 + 2]) * k; continue; }
      va.set(to.p[j * 3] - to.p[p * 3], to.p[j * 3 + 1] - to.p[p * 3 + 1], to.p[j * 3 + 2] - to.p[p * 3 + 2]).applyQuaternion(get(to.q, p, qb).invert()).applyQuaternion(get(pose.q, p, qc));
      pose.p[j * 3] = pose.p[p * 3] + va.x; pose.p[j * 3 + 1] = pose.p[p * 3 + 1] + va.y; pose.p[j * 3 + 2] = pose.p[p * 3 + 2] + va.z;
    }
    P.writeDynamic(r.person, r.row, pose); return e >= 1;
  }

  // forget a frozen body (its person was removed)
  release(person) {
    const P = this.people;
    const k = this.frozen.findIndex(f => f.person === person);
    if (k >= 0) { this.rowOwner[this.frozen[k].row] = null; this.frozen.splice(k, 1); }
    const n = this.rising.findIndex(r => r.person === person); if (n >= 0) { this.rowOwner[this.rising[n].row] = null; this.rising.splice(n, 1); }
    P.dyn[person] = 0;
  }

  // ---- alive in the air -------------------------------------------------------------------------------------
  // Somebody thrown or knocked off their feet is not a rag yet. Until something hard stops them the body keeps its
  // shape: every part is turned towards a pose that depends on how they are flying (bracing, arms over the face,
  // flailing, spread out like a skydiver), and the whole body keeps the spin the throw gave it, slowed by the air.
  flying(i) { const rd = this.active.find(r => r.person === i); return !!(rd && rd.alive); }
  hanging(i) { const rd = this.active.find(r => r.person === i); return !!(rd && rd.alive && rd.alive.hang); }
  vel(i, out) { const rd = this.active.find(r => r.person === i); if (!rd) return null; const v = rd.bodies[0].body.linvel(); out.x = v.x; out.y = v.y; out.z = v.z; return out; }
  // caught: the bodies go, the person is an ordinary person again
  end(i) { const k = this.active.findIndex(r => r.person === i); if (k < 0) return false; const rd = this.active[k], world = this.physics.world; this.active.splice(k, 1); for (const b of rd.bodies) world.removeRigidBody(b.body); rd.bodies = null; this.rowOwner[rd.row] = null; this.people.dyn[i] = 0; return true; }
  // something soft in the way (another person): the speed is cut, which the body feels as a blow
  strike(i, k) { const rd = this.active.find(r => r.person === i); if (!rd) return; for (const b of rd.bodies) { const v = b.body.linvel(); b.body.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true); } }
  limp(i) { const rd = this.active.find(r => r.person === i); if (rd) rd.alive = null; }

  _grip(rd, al, t, dx, dz) {
    const l = Math.hypot(dx, dz); if (l < 0.05) return false; const r = this.app.solids.raycast(t.x, t.y + 0.3, t.z, dx / l, 0, dz / l, 1.0, this._ledge || (this._ledge = {}));
    if (!r || !r.box || Math.abs(r.ny || 0) > 0.3) return false; let top = r.box.maxY; const up = this.app.solids.boxAt(r.x - r.nx * 0.15, top + 0.3, r.z - r.nz * 0.15); if (up) { if (!up.rim) return false; top = up.maxY; }          /* the wall goes on up: nothing to hold. A parapet is the edge itself */
    if (top - t.y < 0.35 || top - t.y > 1.5) return false;
    const rp = rd.bodies[0].body.rotation(); if (UPV.set(0, 1, 0).applyQuaternion(QP.set(rp.x, rp.y, rp.z, rp.w).multiply(rd.A0)).y < 0.3) return false;          /* head down, the hands are nowhere near it */
    al.tried = true; if (Math.random() > (this.gripChance ?? 0.55)) return false;
    al.hang = { x: r.x + r.nx * 0.27, y: top - 1.0 * rd.scale, z: r.z + r.nz * 0.27, nx: r.nx, nz: r.nz, t: 0, hold: 16 + Math.random() * 14 }; for (const b of rd.bodies) b.pv = null; this.onHang?.(rd.person, al.hang); return true;
  }

  // the frames a body is described in: x to its left, y up along the spine, z the way the chest faces
  _frames(rd, sk) {
    const p = rd.pose.p, P3 = (n, o) => { const j = sk.index[n]; return o.set(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]); }, basis = (up, left, out) => { up.normalize(); FW.crossVectors(left, up).normalize(); left.crossVectors(up, FW).normalize(); return out.setFromRotationMatrix(M4.makeBasis(left, up, FW)); };
    rd.A0 = basis(P3('spine1', va).sub(P3('pelvis', vc)), P3('thigh_l', vb).sub(P3('thigh_r', vc)), new THREE.Quaternion());
    rd.C0 = basis(P3('neck', va).sub(P3('spine1', vc)), P3('upperarm_l', vb).sub(P3('upperarm_r', vc)), new THREE.Quaternion());
    for (let n = 0; n < rd.bodies.length; n++) {
      const b = rd.bodies[n], part = b.part; b.pi = part.parent ? rd.bodies.findIndex(q => q.part.name === part.parent) : -1; b.w = { x: 0, y: 0, z: 0 }; b.pv = null;
      if (part.to) b.d0 = P3(part.to, new THREE.Vector3()).sub(P3(part.joint, vc)).normalize(); else b.d0 = P3('head', new THREE.Vector3()).sub(P3('neck', vc)).normalize();
      b.fr = part.name === 'head' || part.name.startsWith('upperarm') ? 1 : 0; b.side = part.name.endsWith('_l') ? 1 : part.name.endsWith('_r') ? -1 : 0;
      b.cur = new THREE.Vector3(); b.bend = 0.4;
      // where it is now, in its frame: the pose starts from there
      b.cur.copy(b.d0).applyQuaternion(qa.copy(b.fr ? rd.C0 : rd.A0).invert());
    }
  }

  // over open water, with no deck in between (y: how high they are)
  _sea(x, z, y = -9) { const A = this.app; if (!(x < A.city.shoreX - 2 || (z < A.city.bounds.z0 - 300 && x < 0)) || A.land.meshAt(x, z) >= WATER) return false; return !this._deck(x, z, y); }
  _deck(x, z, y) { if (y < 0.2) return null; const h = this.app.solids.raycast(x, y + 0.5, z, 0, -1, 0, Math.min(400, y + 2), this._dk || (this._dk = {})); return h && h.y > WATER + 0.3 ? h : null; }
  _fly(rd, dt) {
    const al = rd.alive, B = rd.bodies, pel = B[0].body, t = pel.translation(), v = pel.linvel(), app = this.app, S = app.solids; al.t += dt;
    const sea = this._sea(t.x, t.z, t.y), gy = sea ? WATER - 0.35 : t.y > 0.2 && S.groundAt(t.x, t.z) < WATER ? this._deck(t.x, t.z, t.y)?.y ?? S.groundAt(t.x, t.z) : S.groundAt(t.x, t.z), h = t.y - gy, hs = Math.hypot(v.x, v.z), sp = Math.hypot(hs, v.y);
    // a tree's crown gives way and takes the speed out of them
    if ((al.n = (al.n || 0) + 1) % 2 === 0 && sp > 4) for (const p of app.props.near(t.x, t.z, 4, this._trees || (this._trees = []))) { if (!p.crown || p.loose || p.gone) continue; if (Math.hypot(p.x - t.x, p.y + p.crown.y - t.y, p.z - t.z) > p.crown.r + 0.4) continue; const k = Math.exp(-dt * 9); for (const b of B) { const w = b.body.linvel(); b.body.setLinvel({ x: w.x * k, y: w.y * k, z: w.z * k }, true); if (b.pv) { b.pv.x *= k; b.pv.y *= k; b.pv.z *= k; } } al.tree = true; break; }
    // ---- has something stopped them? ----
    if (!al.hang) {
      let dv = 0; for (let n = 0; n < B.length; n++) { const b = B[n], w = b.body.linvel(); if (b.pv) { const d = Math.hypot(w.x - b.pv.x, w.y - b.pv.y + 9.81 * dt, w.z - b.pv.z); if (d > (n < 3 ? 2.4 : 6.5)) dv = Math.max(dv, d); } else b.pv = { x: 0, y: 0, z: 0 }; b.pv.x = w.x; b.pv.y = w.y; b.pv.z = w.z; }
      al.slow = sp < 1.3 ? (al.slow || 0) + dt : 0;          /* come to rest on something without a blow: an awning, a roof, a heap */
      if (dv > 0 && !al.tried && al.sp < 12 && h > 4 && this._grip(rd, al, t, al.vx, al.vz)) dv = 0;          /* knocked against a wall just under its edge: the hands find it */
      else if (al.t > 0.05 && (dv > 0 || (h < 0.32 && al.t > 0.3) || al.slow > 0.35 || al.t > 30)) { rd.alive = null; rd.hit = { t: 0, v0: al.sp || sp, dx: al.vx, dy: al.vy, dz: al.vz, lost: 0, dv, h, air: al.t, peak: al.peak, x: t.x, y: t.y, z: t.z, tree: !!al.tree, sea }; pel.setAngularDamping(2.2); return; }
      al.sp = sp; if (sp > 0.01) { al.vx = v.x / sp; al.vy = v.y / sp; al.vz = v.z / sp; } al.peak = Math.max(al.peak, sp);
    }
    // ---- a ledge within reach: sometimes they get their hands on it ----
    if (!al.hang && !al.tried && al.t > 0.15 && v.y < 1.5 && v.y > -13 && hs < 9 && hs > 0.4 && h > 4) this._grip(rd, al, t, v.x, v.z);
    // ---- how they are flying ----
    let mode;
    if (al.hang) { mode = 5; const g = al.hang; g.t += dt; const k = 12, ex = (g.x - t.x) * k, ey = (g.y - t.y) * k, ez = (g.z - t.z) * k, m = Math.max(1, Math.hypot(ex, ey, ez) / 7); pel.setLinvel({ x: ex / m, y: ey / m, z: ez / m }, true); if (g.t > g.hold) { al.hang = null; al.fell = true; this.onHang?.(rd.person, null); } }
    else if (al.v0 < 13 && !al.fell && h < 5 && al.t < 1.6) mode = 0;                                     /* a short toss: arms out, bracing */
    else if (v.y > 3) mode = 1;                                                     /* on the way up: flailing */
    else if (v.y > -3 && h > 6 && hs < 14) mode = 2;                                /* the top: weightless panic */
    else if (hs > 15 && Math.abs(v.y) < hs * 0.7) mode = 3;                         /* hard and flat: stretched along the path, arms over the face */
    else mode = h > 22 ? 4 : 6;                                                     /* a long fall: spread out like a skydiver; near the ground: reaching for it */
    al.mode = mode; al.ph += dt * al.freq * (mode === 2 ? 1.75 : mode === 4 ? 0.5 : 1) * 6.283;
    // ---- the body as a whole: the throw's spin, slowed by the air, and what little they can do to turn themselves ----
    const rp = pel.rotation(); QP.set(rp.x, rp.y, rp.z, rp.w); QA.copy(QP).multiply(rd.A0); const wp = pel.angvel(); let wx = wp.x, wy = wp.y, wz = wp.z;
    const drag = Math.exp(-dt * (mode === 1 ? 0.5 : mode === 5 ? 5 : 1.6)); wx *= drag; wy *= drag; wz *= drag;
    UPV.set(0, 1, 0).applyQuaternion(QA); FWV.set(0, 0, 1).applyQuaternion(QA);
    let kU = 0, kF = 0; TU.set(0, 1, 0); TF.set(0, 0, 0);
    if (mode === 0 || mode === 6) { kU = mode === 0 ? 22 : 9; if (hs > 1) { TF.set(v.x / hs, 0, v.z / hs); kF = 6; } }
    else if (mode === 2) kU = 2.5;
    else if (mode === 3) { TU.set(v.x, v.y, v.z).normalize(); if (TU.dot(UPV) < 0) TU.negate(); kU = 16; }
    else if (mode === 4) { TF.set(0, -1, 0); kF = 11; TU.set(UPV.x, 0, UPV.z); if (TU.lengthSq() < 0.01) TU.set(1, 0, 0); TU.normalize(); kU = 7; }
    else if (mode === 5) { kU = 70; TF.set(-al.hang.nx, 0, -al.hang.nz); kF = 40; }
    if (kU) { va.crossVectors(UPV, TU); wx += va.x * kU * dt; wy += va.y * kU * dt; wz += va.z * kU * dt; }
    if (kF) { va.crossVectors(FWV, TF); wx += va.x * kF * dt; wy += va.y * kF * dt; wz += va.z * kF * dt; }
    pel.setAngvel({ x: wx, y: wy, z: wz }, true); B[0].w.x = wx; B[0].w.y = wy; B[0].w.z = wz;
    // ---- every part towards its place ----
    const rc = B[1].body.rotation(); QC.set(rc.x, rc.y, rc.z, rc.w).multiply(rd.C0); const ph = al.ph, rate = Math.min(1, dt * 8), G = mode === 5 ? 22 : 16;
    for (let n = 1; n < B.length; n++) {
      const b = B[n], name = b.part.name, s = b.side, a = ph + (s > 0 ? 0 : Math.PI), par = B[b.pi], pr = par.body.rotation(), r = b.body.rotation(); QB.set(r.x, r.y, r.z, r.w); QR.set(pr.x, pr.y, pr.z, pr.w).invert().multiply(QB); if (QR.w < 0) { QR.x = -QR.x; QR.y = -QR.y; QR.z = -QR.z; QR.w = -QR.w; }
      if (b.hax) {
        // elbows and knees: one number, how far they are bent
        const arm = name.startsWith('fore'); let want;
        if (arm) want = mode === 0 ? 0.4 : mode === 3 ? 1.55 : mode === 4 ? 0.95 : mode === 5 ? 0.12 : mode === 6 ? 0.35 + 0.25 * Math.sin(a * 1.4) : 0.55 + 0.45 * Math.sin(a * 1.3 + s);
        else want = mode === 0 ? 0.6 : mode === 3 ? 0.25 + 0.15 * Math.sin(a) : mode === 4 ? 0.9 + 0.1 * Math.sin(a * 3) : mode === 5 ? 0.3 + 0.2 * Math.sin(a * 0.5) : 0.75 + 0.6 * Math.sin(a * 0.9 + 1.2);
        b.bend += (Math.max(0.05, Math.min(b.hmax - 0.15, want)) - b.bend) * rate;
        const bend = b.ang0 + b.hs * 2 * Math.atan2(QR.x * b.hax.x + QR.y * b.hax.y + QR.z * b.hax.z, QR.w), g = b.hs * Math.max(-18, Math.min(18, (b.bend - bend) * G)); va.copy(b.hax).applyQuaternion(QR.set(pr.x, pr.y, pr.z, pr.w));
        b.w.x = par.w.x + va.x * g; b.w.y = par.w.y + va.y * g; b.w.z = par.w.z + va.z * g; b.body.setAngvel(b.w, true); continue;
      }
      // where this part should point, in its frame
      const T = vb;
      if (name === 'chest') T.set(0, 1, mode === 4 ? -0.3 : mode === 3 ? 0 : 0.1);
      else if (name === 'head') T.set(0, 1, mode === 6 ? 0.55 : mode === 4 ? -0.4 : mode === 0 ? 0.3 : 0.12);
      else if (name.startsWith('upperarm')) {
        if (mode === 0) T.set(s * 0.45, -0.15 + 0.05 * Math.sin(a * 3), 0.88);
        else if (mode === 3) T.set(s * 0.3, 0.72, 0.62);
        else if (mode === 4) T.set(s * 0.82, 0.42 + 0.06 * Math.sin(a * 3), 0.38);
        else if (mode === 5) T.set(s * 0.16, 0.98, 0.1);
        else if (mode === 6) T.set(s * 0.4, 0.25 + 0.3 * Math.sin(a * 1.4), 0.85);
        else T.set(s * 0.45, Math.sin(a) * 0.85, Math.cos(a) * 0.85 + 0.2);                 /* windmilling */
      } else {
        if (mode === 0) T.set(s * 0.16, -0.92, 0.36);
        else if (mode === 3) T.set(s * 0.1, -1, 0.08 * Math.sin(a));
        else if (mode === 4) T.set(s * 0.4, -0.88, -0.25);
        else if (mode === 5) T.set(s * 0.08, -0.98, 0.15 * Math.sin(a * 0.5));
        else { const g = 0.2 + (mode === 6 ? 0.4 : 0.6) * Math.sin(a * 0.9); T.set(s * 0.14, -Math.cos(g), Math.sin(g)); }      /* kicking */
      }
      b.cur.lerp(T.normalize(), rate).normalize();
      const cur = va.copy(b.d0).applyQuaternion(QB), tg = vc.copy(b.cur).applyQuaternion(b.fr ? QC : QA), ax = FW.crossVectors(cur, tg), sn = ax.length(), cs = cur.dot(tg), ang = Math.atan2(sn, cs);
      let ox = par.w.x, oy = par.w.y, oz = par.w.z; if (sn > 1e-5) { const g = Math.min(ang * G, 16) / sn; ox += ax.x * g; oy += ax.y * g; oz += ax.z * g; }
      // it may swing, it does not wind round its own length
      const tw = 2 * Math.atan2(QR.x * b.d0.x + QR.y * b.d0.y + QR.z * b.d0.z, QR.w), sw = Math.max(0, 0.5 + 0.5 * (2 * (QR.w * QR.w + (QR.x * b.d0.x + QR.y * b.d0.y + QR.z * b.d0.z) ** 2) - 1)), k = Math.max(-10, Math.min(10, -tw * 9 * sw)); ox += cur.x * k; oy += cur.y * k; oz += cur.z * k;
      b.w.x = ox; b.w.y = oy; b.w.z = oz; b.body.setAngvel(b.w, true);
    }
  }

  // Limp, but still a human body: nothing bends further than a joint allows.
  _limits(rd) {
    const B = rd.bodies, rp = B[0].body.rotation(); QP.set(rp.x, rp.y, rp.z, rp.w); QA.copy(QP).multiply(rd.A0); const rc = B[1].body.rotation(); QC.set(rc.x, rc.y, rc.z, rc.w).multiply(rd.C0);
    for (let n = 1; n < B.length; n++) {
      const b = B[n], name = b.part.name, s = b.side, r = b.body.rotation(); QB.set(r.x, r.y, r.z, r.w); let max;
      if (b.hax) { /* an elbow, a knee: pushed back inside what it can do */ const pr = B[b.pi].body.rotation(); QR.set(pr.x, pr.y, pr.z, pr.w).invert().multiply(QB); if (QR.w < 0) { QR.x = -QR.x; QR.y = -QR.y; QR.z = -QR.z; QR.w = -QR.w; } const bend = b.ang0 + 2 * Math.atan2(QR.x * b.hax.x + QR.y * b.hax.y + QR.z * b.hax.z, QR.w), over = bend < 0 ? bend : bend > b.hmax - 0.05 ? bend - b.hmax + 0.05 : 0; if (!over) continue;
        const g = Math.max(-12, Math.min(12, -over * 25)), w = b.body.angvel(), pw = B[b.pi].body.angvel(); va.copy(b.hax).applyQuaternion(QR.set(pr.x, pr.y, pr.z, pr.w)); const rel = (w.x - pw.x) * va.x + (w.y - pw.y) * va.y + (w.z - pw.z) * va.z, d = g - rel; if (Math.sign(d) === Math.sign(g)) b.body.setAngvel({ x: w.x + va.x * d, y: w.y + va.y * d, z: w.z + va.z * d }, true); continue; }
      if (name === 'chest') { vb.set(0, 1, 0.1); max = 0.85; } else if (name === 'head') { vb.set(0, 1, 0.1); max = 0.8; } else if (name.startsWith('upperarm')) { vb.set(s * 0.75, -0.1, 0.65); max = 1.95; } else { vb.set(s * 0.12, -0.72, 0.68); max = 1.3; }
      const cur = va.copy(b.d0).applyQuaternion(QB), tg = vc.copy(vb).normalize().applyQuaternion(b.fr ? QC : QA), ax = FW.crossVectors(cur, tg), sn = ax.length(), ang = Math.atan2(sn, cur.dot(tg));
      const pr = B[b.pi].body.rotation(); QR.set(pr.x, pr.y, pr.z, pr.w).invert().multiply(QB); if (QR.w < 0) { QR.x = -QR.x; QR.y = -QR.y; QR.z = -QR.z; QR.w = -QR.w; }
      const tw = 2 * Math.atan2(QR.x * b.d0.x + QR.y * b.d0.y + QR.z * b.d0.z, QR.w), over = Math.abs(tw) > 1.3 && ang < 2.2 ? tw - Math.sign(tw) * 1.3 : 0;
      if (ang <= max && !over) continue; const w = b.body.angvel(), pw = B[b.pi].body.angvel(); let ox = w.x, oy = w.y, oz = w.z;
      if (ang > max && sn > 1e-5) { const g = Math.min((ang - max) * 16, 10) / sn, rel = ((w.x - pw.x) * ax.x + (w.y - pw.y) * ax.y + (w.z - pw.z) * ax.z) / sn; if (rel < g) { const d = (g - rel) / sn; ox += ax.x * d; oy += ax.y * d; oz += ax.z * d; } }
      if (over) { const g = -Math.max(-8, Math.min(8, over * 12)), rel = (w.x - pw.x) * cur.x + (w.y - pw.y) * cur.y + (w.z - pw.z) * cur.z, d = g - rel; if (Math.sign(d) === Math.sign(g)) { ox += cur.x * d; oy += cur.y * d; oz += cur.z * d; } }
      b.body.setAngvel({ x: ox, y: oy, z: oz }, true);
    }
  }

  _write(rd) {
    const P = this.people, sk = P.skel[rd.s], pose = rd.pose;
    for (const b of rd.bodies) {
      const t = b.body.translation(), r = b.body.rotation();
      qa.set(r.x, r.y, r.z, r.w).multiply(b.q0);
      set(pose.q, b.j, qa);
      if (b.j === 0) { pose.p[0] = t.x; pose.p[1] = t.y; pose.p[2] = t.z; }
    }
    for (let j = 0; j < 52; j++) {
      const p = sk.parent[j];
      if (p < 0) continue;
      get(pose.q, p, qa);
      if (rd.drive[j] < 0) { qb.copy(qa).multiply(get(rd.localQ, j, qc)); set(pose.q, j, qb); }          /* the others have their turn from their body; where they sit comes from the bone, which cannot stretch */
      va.set(rd.localP[j * 3], rd.localP[j * 3 + 1], rd.localP[j * 3 + 2]).applyQuaternion(qa);
      pose.p[j * 3] = pose.p[p * 3] + va.x; pose.p[j * 3 + 1] = pose.p[p * 3 + 1] + va.y; pose.p[j * 3 + 2] = pose.p[p * 3 + 2] + va.z;
    }
    P.writeDynamic(rd.person, rd.row, pose);
  }
}

function get(arr, j, q) { return q.set(arr[j * 4], arr[j * 4 + 1], arr[j * 4 + 2], arr[j * 4 + 3]); }
function set(arr, j, q) { arr[j * 4] = q.x; arr[j * 4 + 1] = q.y; arr[j * 4 + 2] = q.z; arr[j * 4 + 3] = q.w; }
