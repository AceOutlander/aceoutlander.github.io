// Destruction: what happens when something hits a wall or the ground hard. Writes the crater into the building's
// damage map, throws out debris with real weight, glass, dust and sparks, and records the damage.
import * as THREE from 'three/webgpu';

// rough colours of the wall materials (linear), used to tint debris and dust
const WALL_COLOR = {
  cladding: [0.5, 0.5, 0.48], concrete: [0.62, 0.58, 0.5], concrete_panel: [0.3, 0.31, 0.33], brick: [0.5, 0.3, 0.24], granite: [0.36, 0.36, 0.37],
};

export class Destruction {
  constructor(app) {
    this.app = app;
    this._c = new THREE.Color();
    this.fires = [];                  // { x, y, z, size, t, life }
  }

  // A hit on a building wall. opts: radius (m, the hole), depth (m), shatter (m, glass broken around it),
  // vel ({x,y,z} of what hit it; debris is thrown that way), outward (true when the thing is leaving the building)
  wallHit(box, x, y, z, nx, ny, nz, opts = {}) {
    this.app.cameras?.hit(x, y, z, 1 + (opts.radius || 1.5));
    const { buildings, debris, particles } = this.app;
    const radius = opts.radius || 1.5, depth = opts.depth || 0.8, shatter = opts.shatter || 0;
    this.app.shops?.shatter(x, y, z, Math.max(radius + 0.6, shatter * 0.7), opts.vel?.x || 0, opts.vel?.y || 0, opts.vel?.z || 0);
    // an inside wall: plaster and block in small pieces, and a hole where it was hit
    const ax = Math.abs(nx) > Math.abs(nz) ? Math.sign(nx) : 0, az = ax ? 0 : Math.sign(nz), S = this.app.shops, room = y < 5 && S ? S.roomAt(x + ax * 0.6, y, z + az * 0.6) || S.roomAt(x - ax * 0.6, y, z - az * 0.6) : null;
    if (room && radius > 0.6) { const px = ax ? (ax > 0 ? box.maxX : box.minX) : x, pz = az ? (az > 0 ? box.maxZ : box.minZ) : z; if (S.roomAt(px + ax * 0.3, y, pz + az * 0.3)) this.app.holes?.add(px, Math.max(radius * 0.7, y), pz, ax, 0, az, radius * 0.95); }
    const face = buildings.damageAt(box, x, y, z, nx, nz, room ? 0.01 : radius, room ? 0 : depth, room ? 0 : shatter);
    if (!face) return null;
    const b = face.b; if (radius > 0.5 && depth > 0.2) this.app.props?.unhang?.(b, x, y, z, radius, opts.vel); if (radius > 1.2 && !opts.light) this.app.collapse?.hole(b, x, y, z, nx, nz, radius * (opts.by ? 0.6 : 1), opts.by);
    const base = WALL_COLOR[b.st.wall] || WALL_COLOR.concrete;
    const col = room ? [0.62, 0.6, 0.56] : [base[0] * b.wallTint[0], base[1] * b.wallTint[1], base[2] * b.wallTint[2]].map(v => Math.min(1, v));
    const glassy = b.st.wall === 'cladding' ? 1 : 0.45;
    const v = opts.vel || { x: -nx * 10, y: 0, z: -nz * 10 };
    const speed = Math.hypot(v.x, v.y, v.z);
    const power = Math.min(2.5, radius / 1.6);
    // debris: most of it follows the thing that broke the wall, some sprays back out
    const count = Math.round((6 + radius * 7) * (opts.debris === undefined ? 1 : opts.debris));
    this._c.setRGB(col[0], col[1], col[2]);
    for (let i = 0; i < count; i++) {
      const j = () => (Math.random() - 0.5) * 2;
      const back = Math.random() < (opts.outward ? 0.1 : 0.4);
      const k = back ? -0.12 : 0.22 + Math.random() * 0.3;
      const size = room ? 0.08 + Math.random() * Math.random() * 0.4 : Math.random() < 0.15 ? 0.8 + Math.random() * 0.8 : (Math.random() < 0.5 ? 0.3 + Math.random() * 0.4 : 0.12 + Math.random() * 0.18);
      const px = x + nx * (back ? 0.5 : -0.4) + j() * radius * 0.6 * Math.abs(nz), py = y + j() * radius * 0.6, pz = z + nz * (back ? 0.5 : -0.4) + j() * radius * 0.6 * Math.abs(nx);
      debris.spawn(px, Math.max(0.3, py), pz, v.x * k + nx * (back ? 4 + Math.random() * 5 : 0) + j() * 3, v.y * k + 1.5 + Math.random() * 4, v.z * k + nz * (back ? 4 + Math.random() * 5 : 0) + j() * 3, size, this._c);
    }
    particles.dustBurst(x + nx * 0.5, y, z + nz * 0.5, nx * 0.6 + v.x / (speed || 1) * 0.5, 0.15, nz * 0.6 + v.z / (speed || 1) * 0.5, power, [col[0] * 0.9 + 0.1, col[1] * 0.9 + 0.1, col[2] * 0.9 + 0.1]);
    particles.glassBurst(x + nx * 0.3, y, z + nz * 0.3, nx, 0.1, nz, power * glassy, v);
    const au = this.app.audio; if (au) { if (glassy > 0.15) au.glass(x, y, z, power * glassy); au.debris(x, y, z, power); if (power > 0.5) au.punch(x, y, z, Math.min(1.5, power)); }
    if (speed > 60) particles.sparks(x, y, z, nx, 0.2, nz, 10);
    this.app.crowd?.alarm(x, z, 30 + radius * 12, radius > 1.5 ? 2 : 1);
    return face;
  }

  // a few small pieces breaking off (heat vision cutting, bullets)
  chips(box, x, y, z, nx, nz) {
    const { debris, particles } = this.app;
    const b = box.ref && box.ref.b;
    const base = (b && WALL_COLOR[b.st.wall]) || WALL_COLOR.concrete;
    this._c.setRGB(base[0], base[1], base[2]);
    for (let i = 0; i < 2; i++) debris.spawn(x + nx * 0.3, y, z + nz * 0.3, nx * (2 + Math.random() * 3) + (Math.random() - 0.5) * 2, 1 + Math.random() * 2, nz * (2 + Math.random() * 3) + (Math.random() - 0.5) * 2, 0.12 + Math.random() * 0.25, this._c);
    particles.dustBurst(x + nx * 0.3, y, z + nz * 0.3, nx, 0.2, nz, 0.25, [base[0] * 0.9 + 0.1, base[1] * 0.9 + 0.1, base[2] * 0.9 + 0.1]);
  }

  // The ground is struck (a landing, something heavy falling): dust ring, chips of road thrown up.
  groundHit(x, y, z, power = 1) {
    const { debris, particles } = this.app;
    this.app.audio?.debris(x, y, z, power); if (this.app.mine?.at(x, y, z)) { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; particles.dustBurst(x + Math.cos(a) * power, y + 0.2, z + Math.sin(a) * power, Math.cos(a) * 2, 0.06, Math.sin(a) * 2, 0.1 * power, [0.62, 0.6, 0.56], 4); } this.app.mine.strike({ x, y, z, nx: 0, ny: 1, nz: 0, ground: true }, 1 + power * 0.7, 'slam'); return; }          /* a floor of his own */
    /* on grass and gravel it is earth that flies, not slabs of road */
    const use = Math.abs(y - this.app.solids.groundAt(x, z)) < 0.6 ? this.app.outland?.use(x, z) : 'concrete', soft = use === 'grass' || use === 'gravel', dust = soft ? (use === 'grass' ? [0.3, 0.23, 0.15] : [0.48, 0.42, 0.33]) : [0.5, 0.48, 0.44];
    if (soft) this._c.setRGB(0.075, 0.048, 0.026); else this._c.setRGB(0.2, 0.2, 0.2);
    const n = Math.round((5 + power * 9) * (soft ? 1.7 : 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.6 * power, sp = 3 + Math.random() * 7 * power;
      debris.spawn(x + Math.cos(a) * r, y + 0.3, z + Math.sin(a) * r, Math.cos(a) * sp, 4 + Math.random() * 6 * power, Math.sin(a) * sp, !soft && Math.random() < 0.25 ? 0.5 + Math.random() * 0.5 : 0.12 + Math.random() * 0.25, this._c);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i + Math.random()) / 16 * 6.283;
      particles.dustBurst(x + Math.cos(a) * 1.0 * power, y + 0.3, z + Math.sin(a) * 1.0 * power, Math.cos(a) * 2.2, 0.06, Math.sin(a) * 2.2, 0.1 * power, dust, 5);
    }
    particles.dustBurst(x, y + 0.5, z, 0, 1, 0, power * 0.5, dust);
    this.app.decals?.add(soft ? 3 : 0, x, z, (3.2 + power * 3.2) * (soft ? 0.8 : 1), 1);
    this.app.crowd?.alarm(x, z, 22 + power * 16, 2);
  }

  startFire(x, y, z, size = 1, life = 40) { this.fires.push({ x, y, z, size, t: 0, life, acc: 0 }); if (this.fires.length > 40) this.fires.shift(); }

  update(dt) {
    const { particles } = this.app;
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.t += dt; f.acc += dt;
      if (f.t > f.life) { this.fires.splice(i, 1); continue; }
      const fade = Math.min(1, (f.life - f.t) / 6);
      while (f.acc > 0.05) { f.acc -= 0.05; if (f.win) particles.fireWindow(f.x, f.y, f.z, f.win.nx, f.win.nz, f.win.w, f.win.h, f.size * (0.5 + 0.5 * fade)); else particles.fire(f.x, f.y, f.z, f.size * (0.5 + 0.5 * fade)); }
    }
  }
}
