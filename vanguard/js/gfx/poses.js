// Poses the motion library does not have, bent out of one it has and stored beside the baked clips.
import * as THREE from 'three/webgpu';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
export const EXTRA_ROWS = 2 + 4 * 31 + 33 + 2 + 31;                        // rows of the bone table these need

// bone: the table; at(row, joint) gives the float offset; info: { index, parent, bindP }; from: the row to start from
export function salute(bone, at, info, from, to) {
  const n = info.names.length, I = info.index, p = [], q = []; for (let j = 0; j < n; j++) { const o = at(from, j); q.push(new THREE.Quaternion(bone[o], bone[o + 1], bone[o + 2], bone[o + 3])); p.push(new THREE.Vector3(bone[o + 4], bone[o + 5], bone[o + 6])); }
  const under = (j, k) => { while (j >= 0) { if (j === k) return true; j = info.parent[j]; } return false; };
  const turn = (k, dq) => { const c = p[k].clone(); for (let j = 0; j < n; j++) if (under(j, k)) { q[j].premultiply(dq); p[j].sub(c).applyQuaternion(dq).add(c); } };
  const aim = (k, child, dir) => turn(k, Q().setFromUnitVectors(p[child].clone().sub(p[k]).normalize(), dir));
  const U = I.upperarm_r, F = I.forearm_r, H = I.hand_r, M1 = I.middle1_r, M3 = I.middle3_r, L1 = p[U].distanceTo(p[F]), Lh = p[H].distanceTo(p[M1]) + p[M1].distanceTo(p[M3]) + 0.025, L2 = p[F].distanceTo(p[H]) + Lh;
  // fingertips at the brow, elbow out to the side
  const T = p[I.head].clone().add(new THREE.Vector3(-0.085, 0.095, 0.1)), D = T.clone().sub(p[U]), d = Math.min(D.length(), L1 + L2 - 0.01), u = D.clone().normalize(), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), pole = new THREE.Vector3(-1, -0.1, 0.12), side = pole.addScaledVector(u, -pole.dot(u)).normalize();
  const E = p[U].clone().addScaledVector(u, a).addScaledVector(side, h); aim(U, F, E.clone().sub(p[U]).normalize()); const dir = T.clone().sub(p[F]).normalize(); aim(F, H, dir); aim(H, M1, dir);
  for (const f of ['index', 'middle', 'ring', 'pinky']) { aim(I[f + '1_r'], I[f + '2_r'], dir); aim(I[f + '2_r'], I[f + '3_r'], dir); } 
  // the palm turns down and a little forward
  const B = j => V().fromArray(info.bindP, j * 3), nb = B(I.index1_r).sub(B(H)).cross(B(I.pinky1_r).sub(B(H))), sg = nb.y < 0 ? 1 : -1, now = p[I.index1_r].clone().sub(p[H]).cross(p[I.pinky1_r].clone().sub(p[H])).multiplyScalar(sg).normalize(), want = new THREE.Vector3(0.05, -0.9, 0.42); want.addScaledVector(dir, -want.dot(dir)).normalize(); now.addScaledVector(dir, -now.dot(dir)).normalize();
  const ang = Math.atan2(V().crossVectors(now, want).dot(dir), now.dot(want)); turn(F, Q().setFromAxisAngle(dir, ang * 0.5)); turn(H, Q().setFromAxisAngle(dir, ang * 0.5));
  for (const r of [to, to + 1]) for (let j = 0; j < n; j++) { const o = at(r, j); bone.set([q[j].x, q[j].y, q[j].z, q[j].w, p[j].x, p[j].y, p[j].z, 1], o); }
}

// At ease, the way his people stand: hands clasped behind the back, chest out, chin level. Frames of an idle clip, forth and back, so that it loops.
export function atEase(bone, at, info, from, have, count, step, to) {
  const n = info.names.length, I = info.index, under = Array.from({ length: n }, (_, k) => { const s = []; for (let j = 0; j < n; j++) { let q = j; while (q >= 0 && q !== k) q = info.parent[q]; if (q === k) s.push(j); } return s; }), half = (count - 1) / 2;
  for (let f = 0; f < count; f++) {
    const p = [], q = [], r = from + Math.min(have - 1, Math.round((f <= half ? f : count - 1 - f) * step)); for (let j = 0; j < n; j++) { const o = at(r, j); q.push(new THREE.Quaternion(bone[o], bone[o + 1], bone[o + 2], bone[o + 3])); p.push(new THREE.Vector3(bone[o + 4], bone[o + 5], bone[o + 6])); }
    const turn = (k, dq) => { const c = p[k].clone(); for (const j of under[k]) { q[j].premultiply(dq); p[j].sub(c).applyQuaternion(dq).add(c); } }, aim = (k, child, dir) => turn(k, Q().setFromUnitVectors(p[child].clone().sub(p[k]).normalize(), dir));
    const hip = p[I.pelvis].clone(), up = p[I.neck].clone().sub(hip).normalize(), left = p[I.upperarm_l].clone().sub(p[I.upperarm_r]).normalize(), fwd = left.clone().cross(up).normalize();
    turn(I.spine1, Q().setFromAxisAngle(left, -0.035)); turn(I.spine2, Q().setFromAxisAngle(left, -0.05)); turn(I.neck, Q().setFromAxisAngle(left, 0.03)); turn(I.head, Q().setFromAxisAngle(left, 0.03));
    for (const [s, k] of [['l', 1], ['r', -1]]) {
      const Uj = I['upperarm_' + s], Fj = I['forearm_' + s], H = I['hand_' + s], M1 = I['middle1_' + s], L1 = p[Uj].distanceTo(p[Fj]), L2 = p[Fj].distanceTo(p[H]);
      turn(I['clavicle_' + s], Q().setFromAxisAngle(up, k * 0.10));                        /* shoulders back */
      const T = hip.clone().addScaledVector(up, 0.035).addScaledVector(fwd, -0.165).addScaledVector(left, k * 0.04), D = T.clone().sub(p[Uj]), d = Math.min(D.length(), L1 + L2 - 0.004), u = D.clone().normalize(), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), pole = left.clone().multiplyScalar(k * 0.8).addScaledVector(fwd, -0.7), side = pole.addScaledVector(u, -pole.dot(u)).normalize();
      const E = p[Uj].clone().addScaledVector(u, a).addScaledVector(side, h); aim(Uj, Fj, E.sub(p[Uj]).normalize()); aim(Fj, H, T.clone().sub(p[Fj]).normalize()); aim(H, M1, up.clone().multiplyScalar(-0.7).addScaledVector(left, -k * 0.6).addScaledVector(fwd, -0.1).normalize());
    }
    for (let j = 0; j < n; j++) bone.set([q[j].x, q[j].y, q[j].z, q[j].w, p[j].x, p[j].y, p[j].z, 1], at(to + f, j));
  }
}

// Hands behind the back, held there by cuffs: a run of frames bent out of `clip` (every `step`th), the head turned by `nod` (down is +)
export function cuffed(bone, at, info, from, count, step, to, nod = 0) {
  const n = info.names.length, I = info.index, under = Array.from({ length: n }, (_, k) => { const s = []; for (let j = 0; j < n; j++) { let q = j; while (q >= 0 && q !== k) q = info.parent[q]; if (q === k) s.push(j); } return s; });
  for (let f = 0; f < count; f++) {
    const p = [], q = [], r = from + f * step; for (let j = 0; j < n; j++) { const o = at(r, j); q.push(new THREE.Quaternion(bone[o], bone[o + 1], bone[o + 2], bone[o + 3])); p.push(new THREE.Vector3(bone[o + 4], bone[o + 5], bone[o + 6])); }
    const turn = (k, dq) => { const c = p[k].clone(); for (const j of under[k]) { q[j].premultiply(dq); p[j].sub(c).applyQuaternion(dq).add(c); } }, aim = (k, child, dir) => turn(k, Q().setFromUnitVectors(p[child].clone().sub(p[k]).normalize(), dir));
    const hip = p[I.pelvis].clone(), up = p[I.neck].clone().sub(hip).normalize(), left = p[I.upperarm_l].clone().sub(p[I.upperarm_r]).normalize(), fwd = left.clone().cross(up).normalize();
    for (const [s, k] of [['l', 1], ['r', -1]]) {
      const Uj = I['upperarm_' + s], Fj = I['forearm_' + s], H = I['hand_' + s], M1 = I['middle1_' + s], L1 = p[Uj].distanceTo(p[Fj]), L2 = p[Fj].distanceTo(p[H]);
      const T = hip.clone().addScaledVector(up, 0.09).addScaledVector(fwd, -0.19).addScaledVector(left, k * 0.045), D = T.clone().sub(p[Uj]), d = Math.min(D.length(), L1 + L2 - 0.004), u = D.clone().normalize(), a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), pole = left.clone().multiplyScalar(k * 0.75).addScaledVector(fwd, -0.8), side = pole.addScaledVector(u, -pole.dot(u)).normalize();
      const E = p[Uj].clone().addScaledVector(u, a).addScaledVector(side, h); aim(Uj, Fj, E.sub(p[Uj]).normalize()); aim(Fj, H, T.clone().sub(p[Fj]).normalize()); aim(H, M1, up.clone().multiplyScalar(-0.75).addScaledVector(left, -k * 0.55).addScaledVector(fwd, -0.1).normalize());
    }
    if (nod) { turn(I.neck, Q().setFromAxisAngle(left, nod * 0.45)); turn(I.head, Q().setFromAxisAngle(left, nod * 0.55)); }
    for (let j = 0; j < n; j++) bone.set([q[j].x, q[j].y, q[j].z, q[j].w, p[j].x, p[j].y, p[j].z, 1], at(to + f, j));
  }
}
