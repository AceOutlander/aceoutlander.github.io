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
  launch(i, vx, vy, vz, spin = 2) {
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
    const byName = {};
    for (const part of PARTS) {
      const j = sk.index[part.joint];
      const px = pose.p[j * 3], py = pose.p[j * 3 + 1], pz = pose.p[j * 3 + 2];
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(px, Math.max(py, 0.08), pz)
        .setLinvel(vx + (Math.random() - 0.5) * 1.5, vy + (Math.random() - 0.5) * 1.5, vz + (Math.random() - 0.5) * 1.5)
        .setAngvel({ x: (Math.random() - 0.5) * spin, y: (Math.random() - 0.5) * spin, z: (Math.random() - 0.5) * spin })
        .setLinearDamping(0.15).setAngularDamping(2.2).setCcdEnabled(part.name === 'pelvis' || part.name === 'chest'));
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
        .setCollisionGroups(groups(GROUP_RAG, GROUP_STATIC | GROUP_BIG | GROUP_HERO));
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
            jd.limitsEnabled = true; jd.limits = [-0.05 - ang, h.max - ang];
          } else { this.badAxis = (this.badAxis || 0) + 1; this.badInfo = { len, ang, clip: this.people.current(i), part: part.name }; }
        }
        if (!jd) jd = RAPIER.JointData.spherical(a1, a2);
        const joint = world.createImpulseJoint(jd, pb.body, body, true);
        joint.setContactsEnabled(false);
        rd.joints.push(joint);
      }
    }
    // joints with no body of their own keep the pose they had relative to their parent joint
    for (let j = 0; j < 52; j++) {
      const p = sk.parent[j];
      if (rd.drive[j] >= 0 || p < 0) continue;
      get(pose.q, p, qa).invert();
      qb.copy(qa).multiply(get(pose.q, j, qc));
      set(rd.localQ, j, qb);
      va.set(pose.p[j * 3] - pose.p[p * 3], pose.p[j * 3 + 1] - pose.p[p * 3 + 1], pose.p[j * 3 + 2] - pose.p[p * 3 + 2]).applyQuaternion(qa);
      rd.localP[j * 3] = va.x; rd.localP[j * 3 + 1] = va.y; rd.localP[j * 3 + 2] = va.z;
    }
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
      let fast = 0;
      for (const b of rd.bodies) { const v = b.body.linvel(); fast = Math.max(fast, v.x * v.x + v.y * v.y + v.z * v.z); }
      if (fast > 36 && this.shops) { const b = rd.bodies[0].body, t = b.translation(), v = b.linvel(); this.shops.sweep(t.x, t.y, t.z, v, 0.5); }
      rd.still = fast < 0.06 ? rd.still + dt : 0;
      this._write(rd);
      // fell out of the world, or has been lying still
      const y = rd.bodies[0].body.translation().y;
      if (rd.still > 1.2 || rd.age > 25 || y < -20) this._freeze(rd);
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

  _write(rd) {
    const P = this.people, sk = P.skel[rd.s], pose = rd.pose;
    for (const b of rd.bodies) {
      const t = b.body.translation(), r = b.body.rotation();
      qa.set(r.x, r.y, r.z, r.w).multiply(b.q0);
      set(pose.q, b.j, qa);
      pose.p[b.j * 3] = t.x; pose.p[b.j * 3 + 1] = t.y; pose.p[b.j * 3 + 2] = t.z;
    }
    for (let j = 0; j < 52; j++) {
      const p = sk.parent[j];
      if (rd.drive[j] >= 0 || p < 0) continue;
      get(pose.q, p, qa);
      qb.copy(qa).multiply(get(rd.localQ, j, qc));
      set(pose.q, j, qb);
      va.set(rd.localP[j * 3], rd.localP[j * 3 + 1], rd.localP[j * 3 + 2]).applyQuaternion(qa);
      pose.p[j * 3] = pose.p[p * 3] + va.x; pose.p[j * 3 + 1] = pose.p[p * 3 + 1] + va.y; pose.p[j * 3 + 2] = pose.p[p * 3 + 2] + va.z;
    }
    P.writeDynamic(rd.person, rd.row, pose);
  }
}

function get(arr, j, q) { return q.set(arr[j * 4], arr[j * 4 + 1], arr[j * 4 + 2], arr[j * 4 + 3]); }
function set(arr, j, q) { arr[j * 4] = q.x; arr[j * 4 + 1] = q.y; arr[j * 4 + 2] = q.z; arr[j * 4 + 3] = q.w; }
