// How an airliner comes down: the fall after he lets go, what touches first, and what that contact means. The same sums
// drive the landing and the "safe to let go" read-out, so the two always agree.
import * as THREE from 'three/webgpu';

// what can touch, in model space: tyres, then nose, belly, tail, engines and wing tips
export const TYRES = [[0, -4.3, 14], [-2.6, -4.3, -1.4], [2.6, -4.3, -1.4]];
export const BODY = [[0, -0.7, 18.6], [0, -2.1, 8], [0, -2.1, -4], [0, 0.9, -18.4], [5.9, -3.1, 3.6], [-5.9, -3.1, 3.6], [17, 0.3, -4], [-17, 0.3, -4]];
export const GENTLE = 3.6, HARD = 8.6, SEVERE = 17;          // metres a second downwards
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));

// one step of falling. The wings still carry some of it at speed, and close to the ground the air under them holds it up a little
export function fall(p, h, t, dt) {
  let a = 9.8 - 9.8 * Math.min(0.96, (p.v / 78) ** 2) * Math.max(0, Math.cos(p.roll)); if (h < 9) a = Math.min(a, 4.2); p.vy -= a * dt;
  if (t > 1.2) { p.pitch += (-0.5 - p.pitch) * dt * 0.5; p.roll += dt * 0.12 * (p.roll < 0 ? -1 : 1); }          // nobody is flying it any more
}

// what a contact at this speed and attitude does: 'gentle' | 'hard' | 'crash' | 'severe'. Speed along the runway is not an impact
export function verdict(sink, roll, pitch, v, wet, wheels) {
  const tilt = Math.abs(turn(roll)), s = wet ? sink * 0.8 : sink; if (tilt > 1.2) return s > 11 ? 'severe' : 'crash'; if (s > SEVERE || (pitch < -0.5 && v > 35)) return 'severe';
  if (s <= GENTLE && tilt < 0.17 && pitch > -0.12 && pitch < 0.25 && (wet || wheels)) return 'gentle';
  return s <= HARD - tilt * 6 && tilt < 0.6 && pitch > -0.3 ? 'hard' : 'crash';
}

const Q = {};
export function predict(p, h, wet, wheels) {
  Object.assign(Q, { v: p.v, vy: p.vy, roll: p.roll, pitch: p.pitch }); let y = h, t = 0; for (; y > 0 && t < 14; t += 0.04) { fall(Q, y, t, 0.04); y += Q.vy * 0.04; } return verdict(-Q.vy, Q.roll, Q.pitch, Q.v, wet, wheels);
}

// the fuselage in three lengths, for a wreck: [geometry, centre z]
export function pieces(geo) {
  const src = geo.index ? geo.toNonIndexed() : geo, P = src.attributes.position, n = P.count / 3, cut = [[6.5, 99], [-7, 6.5], [-99, -7]];
  return cut.map(([lo, hi]) => {
    const keep = []; for (let i = 0; i < n; i++) { const a = P.getZ(i * 3), b = P.getZ(i * 3 + 1), c = P.getZ(i * 3 + 2), z = (a + b + c) / 3; if (Math.max(a, b, c) - Math.min(a, b, c) > 13) continue;          /* the painted stripe runs the whole length: it does not survive */
      if (z >= lo && z < hi) keep.push(i); }
    const g = new THREE.BufferGeometry(), c = Math.max(-13, Math.min(13, (Math.max(lo, -19) + Math.min(hi, 19)) / 2));
    for (const k in src.attributes) { const s = src.attributes[k], w = s.itemSize, a = new Float32Array(keep.length * 3 * w); keep.forEach((i, j) => { for (let q = 0; q < 3 * w; q++) a[j * 3 * w + q] = s.array[i * 3 * w + q]; }); g.setAttribute(k, new THREE.BufferAttribute(a, w)); }
    g.translate(0, 0, -c); return [g, c];
  });
}
