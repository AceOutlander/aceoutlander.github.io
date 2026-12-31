// The great throne: E and he goes up to it, turns and sits down, one hand on each arm; E again and he stands up. While he sits the camera is
// lower than his eyes and in front of him, and the mouse walks it round. Measures are those of the model (fortress/hall_in.py: throne).
import * as THREE from 'three/webgpu';
const AT = { x: 0, y: 1.17, z: -31.2 }, STEP = 1.0, sm = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, P = new THREE.Vector3(), L = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
export class Throne {
  constructor(fort) { this.fort = fort; this.app = fort.app; this.k = 0; this.state = ''; this.t = 0; this.yaw = 0.42; this.pitch = 0; }
  get on() { return !!this.state; }
  get base() { return this.fort.F.at; }
  sit() {
    const a = this.app, p = a.player; if (this.on || a.powers.held || !this.base) return false; this.state = 'in'; this.t = 0; this.from = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw }; this.yaw = 0.42; this.pitch = 0; this.cam0 = a.gfx.camera.position.clone(); this.camK = 0; this.eye = this.eye || new THREE.Vector3(); this.fov0 = a.gfx.camera.fov; return true;
  }
  stand() { if (this.state !== 'sit' && this.state !== 'in') return; this.state = 'out'; this.t = 0; const a = this.app; if (a.cape) a.cape.boxes = null; }
  // he goes where the throne is: from sim/player.js, instead of walking
  steer(dt, input, p) {
    const b = this.base; if (!b) { this.state = ''; return; } this.t += dt; const x = b.x + AT.x, z = b.z + AT.z, sy = b.y + AT.y, f = this.from; p.vel.set(0, 0, 0); p.mode = 'ground'; p.onGround = true; p.pitch = p.roll = 0; p.inside = null;
    const wrap = a => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
    if (this.state === 'in') {          /* up to it, round, and down */
      const u = sm(this.t / 0.75), v = sm((this.t - 0.6) / 0.7), tx = x, tz = z + 0.78, ty = sy + 0.165; p.pos.set(f.x + (tx - f.x) * u, f.y + (ty - f.y) * u, f.z + (tz - f.z) * u + (0.10 - 0.78) * v); p.yaw = f.yaw + wrap(Math.PI - f.yaw) * u; this.k = v; if (this.t > 1.35) { this.state = 'sit'; this.t = 0; }
    } else if (this.state === 'sit') {
      this.k = 1; p.pos.set(x, sy + 0.165, z + 0.10); p.yaw = Math.PI; if (input.pressed('grab') || input.pressed('ascend')) { input.state.grab.pressed = false; input.state.ascend.pressed = false; this.stand(); } else if (input.pressed('slam') && this.app.mine?.count) this.app.hud.toast('The Fortress', this.app.mine.fix(), 'good');
    } else { const v = sm(this.t / 0.6), w = sm((this.t - 0.35) / 0.55); this.k = 1 - v; p.pos.set(x, sy + 0.165 - 0.165 * w, z + 0.10 + 0.68 * v + 0.75 * w); p.yaw = Math.PI; if (this.t > 0.95) { this.state = ''; this.k = 0; p.pos.y = sy + 0.02; } }
    p.prev.copy(p.pos); p.view.copy(p.pos);
    const cp = this.app.cape; if (cp && this.state !== 'out') { const w = (a0, y0, z0, a1, y1, z1) => [x + a0, sy + y0, z + z0, x + a1, sy + y1, z + z1]; cp.boxes = this._boxes || (this._boxes = [w(-1.05, -0.2, -0.95, 1.05, 0.645, 0.44), w(-0.68, 0, -0.95, 0.68, 3.1, -0.13), w(-0.81, 0, -0.62, -0.49, 0.955, 0.43), w(0.49, 0, -0.62, 0.81, 0.955, 0.43), w(-1.45, -0.2, -1.2, 1.45, 0.165, 1.05)]); cp.sweep = this.state === 'in' ? this.k : Math.max(0, 1 - this.t / 1.2); }
  }
  // the picture: from below, a little to one side; it breathes, and the mouse walks it round him
  camera(dt, input, cam) {
    if (!this.on) { if (this.camK > 0 && this.held) { this.held = false; cam.fov = this.fov0; cam.updateProjectionMatrix(); this.camK = 0; } return false; } const b = this.base; this.held = true; this.camK = Math.min(1, this.camK + dt / 1.5); const m = input.look; this.yaw = Math.max(-1.25, Math.min(1.25, this.yaw - m.x)); this.pitch = Math.max(-0.2, Math.min(0.75, this.pitch + m.y));
    const t = this.app.time, d = 4.3, a = this.yaw + Math.sin(t * 0.16) * 0.03, y = b.y + AT.y, h = 0.62 + this.pitch * 3.4 + Math.sin(t * 0.21) * 0.03; P.set(b.x + Math.sin(a) * d, y + h, b.z + AT.z + 0.2 + Math.cos(a) * d); L.set(b.x, y + 1.28, b.z + AT.z + 0.1); const k = sm(this.camK);
    cam.position.lerpVectors(this.cam0, P, k); cam.up.set(0, 1, 0); D.copy(L); C.copy(this.app.player.view); C.y += 1.4; D.lerpVectors(C, L, k); cam.lookAt(D); const fov = this.fov0 + (40 - this.fov0) * k; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } this.app.cam.yaw = Math.PI; this.app.cam.pitch = -0.08; return true;
  }
}
