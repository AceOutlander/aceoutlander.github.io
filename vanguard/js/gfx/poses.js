// Poses the motion library does not have, bent out of one it has and stored beside the baked clips.
import * as THREE from 'three/webgpu';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
export const EXTRA_ROWS = 2;                        // rows of the bone table these need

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
