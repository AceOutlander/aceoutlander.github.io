// The cameras of the city, and what they could really have seen. Some cars carry one behind the windscreen, some crossings
// have one on the arm of the traffic light, some shops have one over the door. When he hurts somebody and nobody is there,
// only one of these can give him away: it must be near enough, look that way, have nothing in between, and have him in
// view as well as what he did. No camera, no clip. And he is told, so he can get to it before the clip gets out.
import * as THREE from 'three/webgpu';

const hash = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const FLEET = new Set(['taxi', 'police_car', 'bus', 'box_truck']), CAR = { taxi: 'Dashcam in a taxi', police_car: 'Camera in a patrol car', bus: 'Camera on a bus', box_truck: 'Dashcam in a truck' };
const MAX = 90, HER = 1.2;          // how many are drawn; the height on him that must be in view
const V = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Object3D(), OUT = {};

export class Cameras {
  constructor(app) {
    this.app = app; this.broken = new Set(); this.watch = null; this.t = 0; this.near = [];
    this.signals = (app.props?.list || []).filter(p => p.type === 'traffic_signal' && hash(p.x * 0.31 + p.z * 0.77) < 0.42);
    /* a pale housing under a little roof, dark glass in front, a bracket, and one red light */
    const P = [], N = [], C = [], I = [], box = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); const n = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(c, c, c * 1.03); for (const i of g.index.array) I.push(i + n); g.dispose(); };
    box(0.11, 0.1, 0.28, 0, 0, 0, 0.62); box(0.135, 0.014, 0.36, 0, 0.062, 0.03, 0.5); box(0.092, 0.082, 0.012, 0, 0, 0.142, 0.012); box(0.04, 0.2, 0.04, 0, 0.16, -0.08, 0.3); box(0.09, 0.014, 0.09, 0, 0.255, -0.08, 0.3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.1 }), MAX); const lens = new THREE.SphereGeometry(0.009, 6, 5); lens.translate(0.03, -0.026, 0.15); this.led = new THREE.InstancedMesh(lens, new THREE.MeshBasicMaterial({ color: 0xff2a1c }), MAX);
    for (const m of [this.mesh, this.led]) { m.frustumCulled = false; m.count = 0; m.castShadow = false; app.gfx.scene.add(m); }
  }

  // ---------------------------------------------------------------- which ones there are
  // is there one in this car? A parked one only films when its owner left it on
  inCar(c) { return !c.gone && (FLEET.has(c.type) || (c.r * 13.7) % 1 < 0.45) && (c.mode === 0 || (c.mode === 1 && (FLEET.has(c.type) || (c.r * 29.3) % 1 < 0.6))) && c.hp > 60 && c.burnT < 0; }
  _car(c) { const y = c.h * 0.86, z = c.z0 + (c.z1 - c.z0) * 0.62; V.set(0, y, z).applyQuaternion(c.q); W.set(0, 0, 1).applyQuaternion(c.q); return { ref: c, kind: 'car', label: CAR[c.type] || (c.mode === 1 ? 'Dashcam in a parked car' : 'Dashcam in a car'), x: c.x + V.x, y: c.y + V.y, z: c.z + V.z, dx: W.x, dy: W.y, dz: W.z, fov: 0.5, r: 48, out: c.z1 - z + 0.15 }; }
  _signal(p) { V.set(p.x0 * 0.12, p.hi - 1.52, 0).applyQuaternion(p.q); return { ref: p, kind: 'signal', label: 'Traffic camera', x: p.x + V.x, y: p.y + V.y, z: p.z + V.z, dx: 0, dy: -1, dz: 0, yaw: p.yaw, fov: -0.15, r: 62, out: 0.3 }; }
  _shop(u) { const m = (u.door.x0 + u.door.x1) / 2 + 1.25, a = this.app.shops.at(u, Math.min(u.W - 0.3, m), 0.34); return { ref: u, kind: 'shop', label: 'Camera over a shop door', name: u.name, x: a[0], y: 2.68, z: a[1], dx: u.nx * 0.93, dy: -0.36, dz: u.nz * 0.93, fov: 0.36, r: 26, out: 0.25 }; }
  hasShop(u) { return u.open && u.door && !u.wrecked && !this.broken.has(u) && !u.b?.down && !(u.burn > 0.3) && (/bank|jewel|bigpharm|super|electro|dealer/.test(u.kind) || hash(u.id * 1.7) < 0.4); }
  alive(k) { const o = k.ref; if (k.kind === 'car') return o.gone || (o.hp > 60 && o.burnT < 0); if (k.kind === 'signal') return !o.dead && o.st === 0 && !this.broken.has(o); return this.hasShop(o); }
  around(x, z, r) {
    const out = [], a = this.app; for (const c of a.traffic.cars) if (Math.abs(c.x - x) < r && Math.abs(c.z - z) < r && this.inCar(c)) out.push(this._car(c));
    for (const p of this.signals) if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && !p.dead && p.st === 0 && !this.broken.has(p)) out.push(this._signal(p));
    if (a.shops?.around) for (const u of a.shops.around(x, z, r)) if (this.hasShop(u)) out.push(this._shop(u)); return out;
  }

  // ---------------------------------------------------------------- what one of them can see
  sees(k, x, y, z, r = k.r) {
    let dx = x - k.x, dy = y - k.y, dz = z - k.z; const d = Math.hypot(dx, dy, dz); if (d > r) return false; if (d < 0.5) return true; dx /= d; dy /= d; dz /= d; if (dx * k.dx + dy * k.dy + dz * k.dz < k.fov) return false;
    const s = Math.min(k.out, d * 0.5), ox = k.x + dx * s, oy = k.y + dy * s, oz = k.z + dz * s, l = d - s - 0.5; if (l <= 0) return true; if (this.app.solids.raycast(ox, oy, oz, dx, dy, dz, l, OUT)) return false;
    if (this.app.traffic.rayHit(ox, oy, oz, dx, dy, dz, l - 0.6, {})) return false; const b = this.app.props?.rayHit(ox, oy, oz, dx, dy, dz, l - 0.6, {}); return !b || b === k.ref || b.hw < 0.45;          /* a kiosk hides him, a post does not */
  }
  // the best camera that has both of them: what happened, and him doing it. blind: one that only has what happened
  saw(e, c) {
    const p = this.app.player.pos, L = this.around(e.x, e.z, 64), out = { cam: null, blind: null }; let bd = 1e9;
    for (const k of L) { const d = Math.hypot(e.x - k.x, e.y - k.y, e.z - k.z); if (d > k.r || !this.sees(k, e.x, e.y + 0.9, e.z)) continue; const him = this.sees(k, p.x, p.y + HER, p.z, k.r * 1.5) || (c?.hx !== undefined && this.sees(k, c.hx, c.hy + HER, c.hz, k.r * 1.5)); if (!him) { out.blind = out.blind || k; continue; } if (d < bd) { bd = d; out.cam = k; } }
    this.last = { n: L.length, ...out }; return out;
  }

  // ---------------------------------------------------------------- the clip that is about to get out
  warn(l) { const a = this.app, p = a.player.pos, k = l.cam, d = Math.round(Math.hypot(k.x - p.x, k.z - p.z)); this.watch = l; if (d < 400) a.hud?.toast('A camera saw that', `${k.label}, ${d} m away. Smash it in time and nobody ever sees the clip.`, 'bad'); }
  // still there? A car that drove off with the clip is out of his hands
  lost(l) { return !this.alive(l.cam); }
  gone(l) { this.app.hud?.toast('Nobody will see it', `${l.cam.label}: smashed, and the clip with it.`, 'good'); if (this.watch === l) this.watch = null; this.smashed = (this.smashed || 0) + 1; }
  // something hit the world here: the small ones break
  hit(x, y, z, r = 0.6) { let n = 0; for (const k of this.near) if (k.kind !== 'car' && !this.broken.has(k.ref) && Math.hypot(k.x - x, k.y - y, k.z - z) < r) { this.broken.add(k.ref); n++; this.app.particles?.sparks?.(k.x, k.y, k.z, k.dx, 0.4, k.dz, 10); this.app.audio?.glass?.(k.x, k.y, k.z, 0.3); } if (n) this.t = 0; return n; }

  // his eyes sweep past one: small things melt at once
  beam(o, d, t) { for (const k of this.near) { if (k.kind === 'car' || this.broken.has(k.ref)) continue; const x = k.x - o.x, y = k.y - o.y, z = k.z - o.z, u = x * d.x + y * d.y + z * d.z; if (u > 0 && u < t + 1 && x * x + y * y + z * z - u * u < 0.16) this.hit(k.x, k.y, k.z, 0.1); } }

  step(dt) {
    const a = this.app, p = a.player.pos; if ((this.t -= dt) <= 0) { this.t = 0.4; const L = this.around(p.x, p.z, 75); for (const k of L) k.d = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z); this.near = L.sort((x, y) => x.d - y.d).slice(0, MAX); }
    if (this.watch && !a.rep.leaks.includes(this.watch)) this.watch = null;
  }
  // drawn where they are; the ones in cars ride along
  frame() {
    let n = 0; for (const k of this.near) { if (this.broken.has(k.ref)) continue; let s = 1; if (k.kind === 'car') { const c = k.ref; if (k.d > 45 || c.gone || c.mode > 1) continue; D.position.set(0, c.h * 0.84, c.z0 + (c.z1 - c.z0) * 0.6).applyQuaternion(c.q); D.position.x += c.x; D.position.y += c.y; D.position.z += c.z; D.quaternion.copy(c.q); s = 0.55; } else { D.position.set(k.x, k.y, k.z); D.rotation.set(0.42, k.kind === 'signal' ? k.yaw : Math.atan2(k.dx, k.dz), 0, 'YXZ'); if (k.kind === 'signal') s = 1.4; } D.scale.setScalar(s); D.updateMatrix(); this.mesh.setMatrixAt(n, D.matrix); this.led.setMatrixAt(n, D.matrix); n++; }
    for (const m of [this.mesh, this.led]) { m.count = n; m.instanceMatrix.needsUpdate = true; } this._pin();
  }
  // where it is, and how long he has
  _pin() {
    const a = this.app, l = this.watch, on = !!l && !a.titleMode && !a.paused && !a.phone?.open && !a.phone?.up; if (!this.el) { if (!on) return; const root = document.querySelector('.hud-way')?.parentElement; if (!root) return; this.el = document.createElement('div'); this.el.className = 'hud-way call cam'; this.el.innerHTML = '<i></i><span></span>'; root.appendChild(this.el); }
    if (this._on !== on) { this._on = on; this.el.classList.toggle('on', on); } if (!on) return; const k = l.cam, o = k.kind === 'car' && !k.ref.gone ? k.ref : k, cam = a.gfx.camera, W2 = innerWidth, H = innerHeight, p = a.player.pos, v = V.set(o.x, (k.kind === 'car' ? o.y + 1.6 : k.y + 0.3), o.z), dist = Math.hypot(o.x - p.x, o.z - p.z); v.applyMatrix4(cam.matrixWorldInverse);
    const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(0.1, Math.abs(v.z)); let sx = W2 / 2 + v.x / (d * t * cam.aspect) * W2 / 2, sy = H / 2 - v.y / (d * t) * H / 2; if (v.z > -0.1) { sx = v.x < 0 ? -1 : W2 + 1; sy = H * 0.5; } sx = Math.max(40, Math.min(W2 - 260, sx)); sy = Math.max(150, Math.min(H - 130, sy));
    const text = `${k.label} · ${Math.round(dist)} m · ${Math.max(0, Math.ceil(l.at - a.time))} s`; if (this._tx !== text) { this._tx = text; this.el.lastElementChild.textContent = text; } this.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-10px, -100%)`;
  }
}
