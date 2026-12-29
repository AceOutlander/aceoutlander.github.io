// Rolled-down shutters over the shops a family has scared into closing. One draw call: every shutter is an instance with
// its own width, height and how far it is down. The paper on it says who the street belongs to.
import * as THREE from 'three/webgpu';
import { attribute, positionGeometry, uv, vec2, vec3, float, texture, mix, step, sin, smoothstep, positionWorld } from 'three/tsl';

const MAX = 160;

function paper() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  // left half: the notice; right half: the mark, sprayed on
  g.fillStyle = '#ece6d6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#7d1420'; g.lineWidth = 8; g.strokeRect(14, 14, 228, 228); g.textAlign = 'center'; g.fillStyle = '#241c18'; g.font = '700 38px Georgia, serif'; g.fillText('CLOSED', 128, 74); g.font = '400 21px Georgia, serif'; for (const [i, t] of ['until further notice.', 'We thank our', 'customers for', '22 good years.'].entries()) g.fillText(t, 128, 112 + i * 32);
  g.translate(384, 128); g.strokeStyle = '#ffffff'; g.lineWidth = 15; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -104); g.lineTo(88, 0); g.lineTo(0, 104); g.lineTo(-88, 0); g.closePath(); g.stroke(); g.lineWidth = 13; g.beginPath(); g.moveTo(-34, 36); g.lineTo(-34, -34); g.lineTo(0, 12); g.lineTo(34, -34); g.lineTo(34, 36); g.stroke();
  for (const [x, l] of [[-34, 40], [30, 58], [0, 26]]) { g.lineWidth = 5; g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 34 + l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Shutters {
  constructor(scene) {
    this.list = []; this.dirty = false; const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, -0.5, 0);          /* hangs from its top edge */
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); geo.setAttribute('sh', this.a);
    const mat = new THREE.MeshStandardNodeMaterial(), s = attribute('sh', 'vec4'), W = s.x.toVarying('vShW'), H = s.y.toVarying('vShH'), down = s.z.toVarying('vShD'), seed = s.w.toVarying('vShS'), T = texture(paper());
    /* metres on the curtain itself, from its lower edge, so the picture moves with it */
    const x = uv().x.sub(0.5).mul(W), y = uv().y.mul(H.mul(down)), slat = y.mul(1 / 0.095).fract(), groove = smoothstep(0.0, 0.16, slat).mul(smoothstep(1.0, 0.8, slat)), grime = sin(x.mul(3.1).add(seed.mul(40))).mul(0.5).add(0.5).mul(smoothstep(1.4, 0.0, y)).mul(0.25);
    let col = vec3(0.33, 0.335, 0.33).mul(mix(float(0.45), float(1), groove)).mul(float(1).sub(grime));
    const px = x.sub(W.mul(0.16)), nx = px.add(0.21).div(0.42), ny = y.sub(1.28).div(0.42), on = step(0, nx).mul(step(nx, 1)).mul(step(0, ny)).mul(step(ny, 1)), note = T.sample(vec2(nx.mul(0.5), ny)).rgb;
    const tx = x.add(W.mul(0.22)).add(0.65).div(1.3), ty = y.sub(0.6).div(1.3), in2 = step(0, tx).mul(step(tx, 1)).mul(step(0, ty)).mul(step(ty, 1)).mul(step(0.35, seed)), spray = T.sample(vec2(tx.mul(0.5).add(0.5), ty)).a.mul(in2);
    col = mix(col, vec3(0.34, 0.012, 0.02), spray.mul(0.9)); mat.colorNode = mix(col, note, on); mat.roughnessNode = mix(mix(float(0.52), float(0.8), spray), float(0.9), on); mat.metalnessNode = mix(float(0.35), float(0), on.max(spray)); mat.side = THREE.DoubleSide;
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'shutters'; scene.add(this.mesh); this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._u = new THREE.Vector3(0, 1, 0); void positionGeometry; void positionWorld;
  }
  // want: 0 up .. 1 down. at once: no rolling
  set(u, want, now = false) {
    let o = this.list.find(q => q.u === u); if (!o) { if (!want || this.list.length >= MAX) return null; const st = u.front === 'stone' ? 0.44 : 0.1; this.list.push(o = { u, w: u.W - 0.1, h: (u.y1 || u.h - 0.7) - 0.15, off: st, d: now ? 1 : 0, want, seed: (u.id * 0.6180339) % 1 }); this.dirty = true; }
    o.want = want; u.closed = want > 0; if (now) { o.d = want; this.dirty = true; } return o;
  }
  step(dt, sound) {
    for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]; if (o.d === o.want && o.d) continue; if (!o.going && o.d !== o.want) { o.going = true; sound?.(o); } o.d = o.want > o.d ? Math.min(o.want, o.d + dt * 0.42) : Math.max(o.want, o.d - dt * 0.42); this.dirty = true; if (o.d === o.want) o.going = false; if (o.d === 0 && !o.want) this.list.splice(i, 1); }
  }
  frame() {
    if (!this.dirty) return; this.dirty = false; let n = 0; const A = this.a.array;
    for (const o of this.list) { const u = o.u; if (u.gone) continue; const x = u.x + u.nx * o.off, z = u.z + u.nz * o.off, h = Math.max(0.001, o.h * o.d); this._q.setFromAxisAngle(this._u, u.yaw); this.mesh.setMatrixAt(n, this._m.compose(this._p.set(x, 0.15 + o.h, z), this._q, this._s.set(o.w, h, 1))); A[n * 4] = o.w; A[n * 4 + 1] = o.h; A[n * 4 + 2] = o.d; A[n * 4 + 3] = o.seed; n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true;
  }
}
