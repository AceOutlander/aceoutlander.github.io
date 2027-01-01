// Physics (Rapier): the static city, pooled debris chunks with real weight, and rubble that stays.
// Debris bodies are created once and reused. When a chunk comes to rest it gives its body back to the pool and
// is drawn from then on as static rubble, so the mess a fight leaves behind does not disappear.
import * as THREE from 'three/webgpu';
import { texture, positionLocal, normalLocal, vec2, vec3, abs, mix, float } from 'three/tsl';
import RAPIER from 'rapier';

export { RAPIER };

export const GROUP_STATIC = 0x0001, GROUP_DEBRIS = 0x0002, GROUP_HERO = 0x0004, GROUP_BIG = 0x0008;
const TILE = 60;
export const groups = (member, filter) => (member << 16) | filter;

export class Physics {
  async init(app) {
    await RAPIER.init();
    this.app = app;
    const world = this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = 1 / 60;
    world.numSolverIterations = 4;
    // ground
    const g = world.createCollider(RAPIER.ColliderDesc.cuboid(4000, 5, 4000).setTranslation(0, -5, 0).setFriction(0.9).setRestitution(0.05)
      .setCollisionGroups(groups(GROUP_STATIC, 0xffff)));
    this.ground = g;
    // the hero pushes loose things around
    const hb = this.heroBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0));
    world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.45).setCollisionGroups(groups(GROUP_HERO, GROUP_DEBRIS | GROUP_BIG | 0x0010)), hb);
    return this;
  }

  addStaticBox(minX, minY, minZ, maxX, maxY, maxZ) {
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid((maxX - minX) / 2, (maxY - minY) / 2, (maxZ - minZ) / 2)
      .setTranslation((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2).setFriction(0.8).setRestitution(0.05)
      .setCollisionGroups(groups(GROUP_STATIC, 0xffff)));
  }

  // The fixed things of the city, by 60 m squares. Only the squares round him, and round whatever flies about, are in
  // the simulation: twenty thousand boxes would cost milliseconds in every step.
  /* the surface of a ruin in one piece: heights on a grid, x across and z along; below -20 means nothing there */
  addRuin(x0, z0, w, d, nx, nz, H) { return this.world.createCollider(RAPIER.ColliderDesc.heightfield(nz, nx, H, { x: w, y: 1, z: d }).setTranslation(x0 + w / 2, 0, z0 + d / 2).setFriction(0.9).setRestitution(0.05).setCollisionGroups(groups(GROUP_STATIC, 0xffff))); }
  addCity(solids, uneven) {
    this.solids = solids; this.tiles = new Map(); const key = (x, z) => Math.floor(x / TILE) * 65536 + Math.floor(z / TILE);
    const tile = (x, z) => { const k = key(x, z); let t = this.tiles.get(k); if (!t) { const i = Math.floor(x / TILE), j = Math.floor(z / TILE); this.tiles.set(k, t = { i, j, x: (i + 0.5) * TILE, z: (j + 0.5) * TILE, boxes: [], on: false, reach: TILE * 0.7, land: null, own: [], uneven: uneven((i + 0.5) * TILE, (j + 0.5) * TILE, TILE / 2) }); } return t; };
    this._tile = tile; const put = q => { const x = (q.minX + q.maxX) / 2, z = (q.minZ + q.maxZ) / 2, t = tile(x, z); t.boxes.push(q); q.tile = t; t.reach = Math.max(t.reach, TILE * 0.35 + Math.hypot(q.maxX - q.minX, q.maxZ - q.minZ) / 2); };
    /* something built later on: the same for its boxes */ this.put = L => { for (const q of L) { if (!q.tile) put(q); this.refresh(q); } };
    for (const b of solids.boxes) put(b); for (const p of solids.pads) if (!p.fn) put({ minX: p.x0, minY: -1, minZ: p.z0, maxX: p.x1, maxY: p.h, maxZ: p.z1, off: false }); this.live = new Set(); this.focus = [];
  }

  _box(q) { q.collider = q.off ? null : this.addStaticBox(q.minX, q.minY, q.minZ, q.maxX, q.maxY, q.maxZ); }
  // a box was switched off or changed its size
  refresh(q) { if (q.collider) { this.world.removeCollider(q.collider, true); q.collider = null; } if (q.tile && q.tile.on) this._box(q); }
  _load(t) {
    t.on = true; this.live.add(t); for (const q of t.boxes) this._box(q); if (!t.uneven) return; const n = 12, H = new Float32Array((n + 1) * (n + 1)), s = TILE / n; let top = 0;
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) { const h = H[a * (n + 1) + b] = this.solids.groundAt(t.i * TILE + a * s, t.j * TILE + b * s); if (h > top) top = h; } if (top < 0.05) return;
    t.land = this.world.createCollider(RAPIER.ColliderDesc.heightfield(n, n, H, { x: TILE, y: 1, z: TILE }).setTranslation(t.x, 0, t.z).setFriction(0.9).setRestitution(0.05).setCollisionGroups(groups(GROUP_STATIC, 0xffff)));
  }
  _unload(t) { t.on = false; this.live.delete(t); for (const q of t.boxes) if (q.collider) { this.world.removeCollider(q.collider, false); q.collider = null; } if (t.land) { this.world.removeCollider(t.land, false); t.land = null; } }

  // the squares wanted now: near him, and along the way of cars and pieces that are flying
  _tiles(p) {
    const F = this.focus; F.length = 0; F.push(p.x, p.z, 190); const cars = this.app.traffic?.cars; if (cars) for (const c of cars) if (c.mode === 3 && c.body && !c.body.isSleeping() && F.length < 60) { const v = c.body.linvel(); F.push(c.x + v.x * 0.25, c.z + v.z * 0.25, 45 + Math.hypot(v.x, v.z) * 0.4); }
    for (const t of this.live) { let keep = false; for (let i = 0; i < F.length && !keep; i += 3) keep = Math.hypot(t.x - F[i], t.z - F[i + 1]) < F[i + 2] + t.reach + 70; if (!keep) this._unload(t); }
    let n = 0; for (let i = 0; i < F.length; i += 3) { const r = F[i + 2] + TILE; for (let x = F[i] - r; x <= F[i] + r; x += TILE) for (let z = F[i + 1] - r; z <= F[i + 1] + r; z += TILE) { const t = this._tile(x, z); if (t.on || Math.hypot(t.x - F[i], t.z - F[i + 1]) > F[i + 2] + t.reach) continue; const near = Math.hypot(t.x - p.x, t.z - p.z) < 70; if (n > 5 && !near && this._warm) continue; this._load(t); n++; } } this._warm = true;
  }

  step(player) {
    if (player && this.tiles && ((this._tk = (this._tk || 0) + 1) % 4 === 1)) this._tiles(player.pos);
    if (player) this.heroBody.setNextKinematicTranslation({ x: player.pos.x, y: player.pos.y + 0.95, z: player.pos.z });
    this.world.step();
  }
}

// ---------------------------------------------------------------------------------------------------------------

const SIZE_CLASSES = [
  { share: 0.5, min: 0.12, max: 0.3 },     // gravel and fist-sized bits
  { share: 0.34, min: 0.3, max: 0.75 },    // blocks
  { share: 0.16, min: 0.75, max: 1.7 },    // slabs and beams
];

export function chunkGeometry() {
  // an irregular block: a subdivided box with its corners pushed about, flat-shaded
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed();
  const p = g.attributes.position;
  const jitter = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2)).join(',');
    let j = jitter.get(k);
    if (!j) {
      const h = n => { const s = Math.sin(k.length * 3.3 + n * 12.9898 + p.getX(i) * 78.233 + p.getY(i) * 37.719 + p.getZ(i) * 53.11) * 43758.5453; return (s - Math.floor(s)) - 0.5; };
      j = [h(1) * 0.2, h(2) * 0.2, h(3) * 0.2]; jitter.set(k, j);
    }
    p.setXYZ(i, p.getX(i) + j[0], p.getY(i) + j[1], p.getZ(i) + j[2]);
  }
  g.computeVertexNormals();
  return g;
}

export class Debris {
  constructor(app, physics, max = 360, rubbleMax = 2600) {
    this.app = app; this.physics = physics; this.max = max;
    const world = physics.world;
    this.items = [];
    this.free = [[], [], []];
    const rnd = mulberry(77);
    for (let i = 0; i < max; i++) {
      const r = i / max;
      const c = r < SIZE_CLASSES[0].share ? 0 : (r < SIZE_CLASSES[0].share + SIZE_CLASSES[1].share ? 1 : 2);
      const sc = SIZE_CLASSES[c];
      const s = sc.min + (sc.max - sc.min) * rnd();
      // slabs are flat, beams long, blocks chunky
      const kind = rnd();
      const sx = s * (kind < 0.3 ? 1.5 : 1) * (0.7 + rnd() * 0.5), sy = s * (kind < 0.3 ? 0.28 : (kind < 0.45 ? 0.3 : 0.75)) * (0.7 + rnd() * 0.5),
        sz = s * (kind >= 0.3 && kind < 0.45 ? 2.2 : 1) * (0.7 + rnd() * 0.5);
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, -100 - i, 0).setLinearDamping(0.02).setAngularDamping(0.25).setCanSleep(true));
      world.createCollider(RAPIER.ColliderDesc.cuboid(sx * 0.46, sy * 0.46, sz * 0.46).setDensity(2300).setFriction(0.85).setRestitution(0.12)
        .setCollisionGroups(groups(GROUP_DEBRIS, GROUP_STATIC | GROUP_HERO | GROUP_BIG | (c > 0 ? GROUP_DEBRIS : 0))), body);
      body.setEnabled(false);
      const it = { i, body, cls: c, sx, sy, sz, size: s, active: false, age: 0, still: 0, color: new THREE.Color(1, 1, 1) };
      this.items.push(it);
      this.free[c].push(it);
    }
    const geo = chunkGeometry();
    const set = app.tex.set('concrete');
    const mat = new THREE.MeshStandardNodeMaterial();
    // box-projected concrete so chunks of any shape are textured; tint per chunk
    const p = positionLocal.mul(0.9), n = abs(normalLocal);
    const tri = texture(set.c, p.zy).rgb.mul(n.x).add(texture(set.c, p.xz).rgb.mul(n.y)).add(texture(set.c, p.xy).rgb.mul(n.z)).div(n.x.add(n.y).add(n.z));
    mat.colorNode = tri.mul(1.5);
    mat.roughnessNode = float(0.92);
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.count = max;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
   
    this.rubble = new THREE.InstancedMesh(geo, mat, rubbleMax);
    this.rubble.count = 0; this.rubbleMax = rubbleMax; this.rubbleNext = 0;
    this.rubble.frustumCulled = false;
    this.rubble.castShadow = true; this.rubble.receiveShadow = true;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < max; i++) { this.mesh.setMatrixAt(i, hide); this.mesh.setColorAt(i, white); }
    for (let i = 0; i < rubbleMax; i++) { this.rubble.setMatrixAt(i, hide); this.rubble.setColorAt(i, white); }
    app.gfx.scene.add(this.mesh, this.rubble);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
    this.activeCount = 0;
    this._rnd = rnd;
  }

  // size: metres (picks the nearest class with a free body; steals the oldest active one when the pool is empty)
  spawn(x, y, z, vx, vy, vz, size, color) {
    let c = size < 0.3 ? 0 : (size < 0.75 ? 1 : 2);
    let it = this.free[c].pop();
    if (!it) { for (const alt of [c - 1, c + 1, c - 2, c + 2]) if (this.free[alt] && this.free[alt].length) { it = this.free[alt].pop(); break; } }
    if (!it) {
      let oldest = null;
      for (const o of this.items) if (o.active && (!oldest || o.age > oldest.age)) oldest = o;
      if (!oldest) return null;
      this._settle(oldest);
      it = this.free[oldest.cls].pop();
    }
    const r = this._rnd, b = it.body;
    b.setEnabled(true);
    b.setTranslation({ x, y, z }, true);
    this._q.set(r() - 0.5, r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    b.setRotation({ x: this._q.x, y: this._q.y, z: this._q.z, w: this._q.w }, true);
    b.setLinvel({ x: vx, y: vy, z: vz }, true);
    b.setAngvel({ x: (r() - 0.5) * 9, y: (r() - 0.5) * 9, z: (r() - 0.5) * 9 }, true);
    it.active = true; it.age = 0; it.still = 0;
    if (color) it.color.copy(color); else it.color.setRGB(1, 1, 1);
    it.color.multiplyScalar(0.8 + r() * 0.4);
    this.mesh.setColorAt(it.i, it.color);
    this.mesh.instanceColor.needsUpdate = true;
    this.activeCount++;
    return it;
  }

  // push every loose chunk within R away from a point
  blast(x, y, z, R, strength) {
    for (const it of this.items) {
      if (!it.active) continue;
      const t = it.body.translation(), dx = t.x - x, dy = t.y - y + 0.5, dz = t.z - z, d = Math.hypot(dx, dy, dz);
      if (d > R || d < 0.01) continue;
      const k = strength * (1 - d / R) * it.body.mass() / d;
      it.body.applyImpulse({ x: dx * k, y: dy * k + strength * 0.4 * it.body.mass(), z: dz * k }, true);
      it.still = 0;
    }
  }

  // The chunk has come to rest: free its body and leave it lying there as rubble.
  _settle(it) {
    const b = it.body, t = b.translation(), q = b.rotation();
    this._p.set(t.x, t.y, t.z); this._q.set(q.x, q.y, q.z, q.w); this._s.set(it.sx, it.sy, it.sz);
    const k = this.rubbleNext; this.rubbleNext = (k + 1) % this.rubbleMax;
    this.rubble.setMatrixAt(k, this._m.compose(this._p, this._q, this._s));
    this.rubble.setColorAt(k, it.color);
    this.rubble.count = Math.min(this.rubbleMax, Math.max(this.rubble.count, k + 1));
    this.rubble.instanceMatrix.needsUpdate = true; this.rubble.instanceColor.needsUpdate = true;
    b.setEnabled(false);
    b.setTranslation({ x: 0, y: -100 - it.i, z: 0 }, false);
    it.active = false;
    this.mesh.setMatrixAt(it.i, this._m.makeScale(0, 0, 0));
    this.free[it.cls].push(it);
    this.activeCount--;
  }

  update(dt) {
    if (this.activeCount === 0) return;
    for (const it of this.items) {
      if (!it.active) continue;
      it.age += dt;
      const b = it.body, t = b.translation(), q = b.rotation();
      this._p.set(t.x, t.y, t.z); this._q.set(q.x, q.y, q.z, q.w); this._s.set(it.sx, it.sy, it.sz);
      this.mesh.setMatrixAt(it.i, this._m.compose(this._p, this._q, this._s));
      const v = b.linvel();
      const slow = v.x * v.x + v.y * v.y + v.z * v.z < 0.04;
      it.still = slow ? it.still + dt : 0;
      if (b.isSleeping() || it.still > 1.2 || it.age > 25 || t.y < -20) this._settle(it);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

function mulberry(a) {
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
