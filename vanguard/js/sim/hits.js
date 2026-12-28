// What touches whom. A person is a capsule from the shins to the head, read from the pose that is on screen; a fist is
// a small ball swept from where it was in the last picture to where it is in this one. Nothing else counts as a hit.
// Also keeps the record the hit view (F2) draws: every swing, what it could reach and what it really touched.
import * as THREE from 'three/webgpu';

export const BODY_R = 0.26, FIST_R = 0.13;
const D1 = new THREE.Vector3(), D2 = new THREE.Vector3(), R = new THREE.Vector3(), J = new THREE.Vector3();

// closest distance between the segments p1-q1 and p2-q2; out.s and out.t say where on each
export function segSeg(p1, q1, p2, q2, out = {}) {
  D1.subVectors(q1, p1); D2.subVectors(q2, p2); R.subVectors(p1, p2);
  const a = D1.dot(D1), e = D2.dot(D2), f = D2.dot(R), c1 = v => Math.max(0, Math.min(1, v)); let s, t;
  if (a < 1e-9 && e < 1e-9) s = t = 0; else if (a < 1e-9) { s = 0; t = c1(f / e); } else {
    const c = D1.dot(R); if (e < 1e-9) { t = 0; s = c1(-c / a); } else {
      const b = D1.dot(D2), den = a * e - b * b; s = den > 1e-9 ? c1((b * f - c * e) / den) : 0; t = (b * s + f) / e;
      if (t < 0) { t = 0; s = c1(-c / a); } else if (t > 1) { t = 1; s = c1((b - c) / a); }
    }
  }
  out.s = s; out.t = t;
  const x = p1.x + D1.x * s - p2.x - D2.x * t, y = p1.y + D1.y * s - p2.y - D2.y * t, z = p1.z + D1.z * s - p2.z - D2.z * t;
  return Math.hypot(x, y, z);
}

export class Hits {
  constructor(app) { this.app = app; this.log = []; this.n = 0; }

  // the capsule of a person as they are drawn: { a, b, r }
  body(ag, o = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: BODY_R }) {
    const P = this.app.people, i = ag.id;
    if (P.dyn[i]) { o.a.set(P.px[i], P.py[i], P.pz[i]); o.b.copy(o.a); o.r = 0.42; return o; }          // a ragdoll: its hips
    P.jointPos(i, 'head', J); o.b.set(J.x, J.y, J.z); o.a.set(P.px[i], P.py[i] + 0.3, P.pz[i]); if (o.b.y < o.a.y) o.b.y = o.a.y; o.r = BODY_R; return o;
  }

  // nothing solid between two points
  clear(a, b) { return this.app.solids.clear(a.x, a.y, a.z, b.x, b.y, b.z); }

  // the record of one swing, for the view and the checks
  swing(data) { const s = { id: ++this.n, t: this.app.time, path: [], bodies: [], hit: null, what: 'nothing', ...data }; this.log.push(s); if (this.log.length > 60) this.log.shift(); return s; }
}
