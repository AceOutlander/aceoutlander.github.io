// What lies in his way. While he flies or runs fast, everybody in the lane ahead (behind walls as well) is found in time: they jump
// aside or run, and whoever is still about to be hit is drawn in red, through walls, so that he can turn.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vec3, dot, normalView, positionViewDirection, uniform, float } from 'three/tsl';
import { PSTATE as S } from './crowd.js';

const MAX = 32, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);

export class Ahead {
  constructor(app) { this.app = app; this.t = 0; this.red = []; this.ray = {}; this.stats = { warned: 0, moved: 0 }; }
  _make() {
    const part = g => { g.deleteAttribute('uv'); return g; }, g = mergeGeometries([new THREE.SphereGeometry(0.15, 14, 10).translate(0, 1.62, 0), new THREE.CapsuleGeometry(0.22, 0.42, 5, 14).translate(0, 1.16, 0), new THREE.CapsuleGeometry(0.1, 0.62, 4, 10).translate(0.11, 0.42, 0), new THREE.CapsuleGeometry(0.1, 0.62, 4, 10).translate(-0.11, 0.42, 0), new THREE.CapsuleGeometry(0.065, 0.5, 4, 8).translate(0.3, 1.08, 0), new THREE.CapsuleGeometry(0.065, 0.5, 4, 8).translate(-0.3, 1.08, 0)].map(part));
    this.pulse = uniform(1); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), rim = float(1).sub(dot(normalView, positionViewDirection).abs());
    m.colorNode = vec3(2.2, 0.1, 0.05).mul(rim.pow(1.7).mul(1.25).add(0.1)).mul(this.pulse);
    const I = this.mesh = new THREE.InstancedMesh(g, m, MAX); I.name = 'ahead'; I.frustumCulled = false; I.renderOrder = 9; I.castShadow = I.receiveShadow = false; I.count = 1; I.setMatrixAt(0, M.makeScale(0, 0, 0)); this.app.gfx.scene.add(I);
  }
  step(dt) {
    const app = this.app, p = app.player, sp = p.speed; if ((this.t -= dt) > 0) return; this.t = 0.08; const R = this.red; R.length = 0;
    if (!app.playing || app.titleMode || p.stagger > 0) return; const c = p.pos, crowd = app.crowd;
    if (p.slam?.big) { this._under(c.x, c.y, c.z); return; }
    if (sp < 12) return; const vx = p.vel.x / sp, vy = p.vel.y / sp, vz = p.vel.z / sp, flat = Math.hypot(vx, vz), T = sp > 90 ? 1.5 : 1.25, L = Math.min(260, 4 + sp * T), g = app.solids.groundAt(c.x, c.z); if (vy > 0.75 || (vy > -0.05 && c.y - g > 12 && c.y > 60 && vy > 0.2)) return;
    for (const ag of crowd.list) {
      if (ag.dead || ag.state === S.DOWN || ag.state === S.HELD || ag.kind === 'thug') continue; const rx = ag.x - c.x, ry = ag.y - c.y, rz = ag.z - c.z, f = rx * vx + ry * vy + rz * vz; if (f < 0.4 || f > L) continue;
      const px = rx - vx * f, py = ry - vy * f, pz = rz - vz * f, h = Math.hypot(px, pz); if (h > 4.2 || Math.abs(py) > 2.2) continue; const eta = f / sp;
      if (h < 1.35) { R.push(ag); if (!ag.warned || app.time - ag.warned > 6) { ag.warned = app.time; this.stats.warned++; } }
      if (flat > 0.25 && eta < 1.2) this._move(ag, c.x + vx * f, c.z + vz * f, vx / flat, vz / flat, h);
    }
    // the wall he is about to come through: people on both sides of it run
    const hit = flat > 0.5 ? app.solids.raycast(c.x, c.y + 1, c.z, vx, vy, vz, Math.min(L, 120), this.ray, p.inside) : null, ref = hit?.box?.ref?.type;
    if (hit && !hit.ground && (ref === 'building' || ref === 'shop')) for (const ag of crowd.around(hit.x, hit.z, 7)) if (Math.abs(ag.y - hit.y) < 4 && !ag.dead && ag.kind !== 'thug') this._run(ag, hit.x, hit.z);
    if (R.length > MAX) R.length = MAX;
  }
  _move(ag, x, z, dx, dz, h) { const D = this.app.crowd; if (ag.dodge || h > 2.6) return; D.jumpAside(ag, x, z, dx, dz); if (ag.dodge) { this.stats.moved++; ag.dodge.watch = false; } }
  _run(ag, x, z) {
    const D = this.app.crowd; if (ag.aheadT && this.app.time - ag.aheadT < 3 || ag.victim || ag.custody || ag.kind) return; ag.aheadT = this.app.time; ag.fx = x; ag.fz = z;
    if (ag.state === S.INDOOR) { D._bolt(ag, 1, false); this.stats.moved++; } else if (ag.state === S.WALK || ag.state === S.STAND || ag.state === S.WATCH) { D._flee(ag, 2, 0); this.stats.moved++; }
  }
  // he comes down with everything he has: whoever stands where the ground will jump
  _under(x, y, z) { const app = this.app, g = app.solids.groundAt(x, z), r = 15 * (app.progress?.k.shock || 1) * 0.58; if (y - g > 160) return; for (const ag of app.crowd.around(x, z, r)) { if (ag.dead || ag.kind === 'thug' || ag.state === S.DOWN || ag.state === S.HELD || Math.abs(ag.y - g) > 4) continue; this.red.push(ag); this._run(ag, x, z); if (this.red.length >= MAX) break; } }
  frame() {
    const R = this.red; if (!this.mesh) { if (!this.app.crowd) return; this._make(); } const I = this.mesh, n = R.length; if (!n && !this.on) return; this.on = n > 0; this.pulse.value = 0.8 + 0.35 * Math.sin(performance.now() / 70);
    if (!n) { I.count = 1; I.setMatrixAt(0, M.makeScale(0, 0, 0)); I.instanceMatrix.needsUpdate = true; return; }
    for (let i = 0; i < n; i++) { const a = R[i], low = a.state === S.COWER ? 0.62 : 1; I.setMatrixAt(i, M.compose(V.set(a.x, a.y, a.z), Q.setFromAxisAngle(UP, a.yaw), ONE.set(1, low, 1))); } ONE.set(1, 1, 1);
    I.count = n; I.instanceMatrix.needsUpdate = true;
  }
}
