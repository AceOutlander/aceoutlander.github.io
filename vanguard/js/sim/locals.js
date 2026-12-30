// The people of the places that are not streets: bathers and stallholders, farmers, villagers, soldiers. Each has a spot;
// they stand on it while he is near and are nobody at all while he is far. Frightened, they run along the nearest path
// like everybody else. Paths of the north (seafront, waterline, pier, lanes) are walked by the city's own strollers.
import { S } from './crowd.js';
import { M } from './traffic.js';
import * as THREE from 'three/webgpu';
import { PIER, PROM_X, WALL_X, TOWN, BASE, zAt } from '../world/northland.js';

const UP = new THREE.Vector3(0, 1, 0);
const NEAR = 135, FAR = 190, MOST = 62, KIND = { soldier: ['soldier_m_01', 'soldier_m_02', 'soldier_m_03'], farmer: ['civ_m_denim', 'civ_m_polo', 'civ_f_tee', 'civ_m_shirt'], guard: ['civ_m_track', 'civ_f_tee'], any: null };
const STAY = /^(sit|crouch_idle)$/;

export class Locals {
  constructor(app) {
    this.app = app; this.N = app.outland.north; this.list = this.N.spots.map(s => ({ ...s, ag: null, until: 0 })); this.t = 0; this.cars = []; this.grid = new Map();
    for (const s of this.list) { const k = this._key(s.x, s.z); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(s); } this.trails = this._paths(); this.here = new Set();
  }
  _key(x, z) { return Math.floor(x / 80) * 4096 + Math.floor(z / 80); }

  // the paths: { p: points, w: how far to the sides, y: the height of what is walked on where it is not the ground }
  _paths() {
    const line = (x0, z0, x1, z1, s = 20) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / s)); return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); }, a = zAt(TOWN.j0) - 28, b = -1450, land = this.app.land, water = []; for (let z = a; z < b; z += 18) water.push([land.coastX(z) + 7, z]);
    const deck = (x, z) => x < PIER.x0 - 14 ? PIER.y : x < PIER.x0 + 1 ? 0.15 + (PIER.y - 0.15) * (PIER.x0 + 1 - x) / 15 : 0.15, h = PIER.x1 - 50, road = this.N.road?.p.filter((_, i) => i % 2 === 0).map(q => [q.x, q.z]);
    const T = [{ p: line((PROM_X + WALL_X) / 2, a, (PROM_X + WALL_X) / 2, b), w: 6 }, { p: water, w: 3 }, { p: [...line(PROM_X - 4, PIER.z + 2.5, PIER.x1 - 6, PIER.z + 2.5), [h, PIER.z + 28], [h - 40, PIER.z + 30], [h - 46, PIER.z - 14], [h - 10, PIER.z - 26], ...line(PIER.x1 - 6, PIER.z - 2.5, PROM_X - 4, PIER.z - 2.5)], w: 2.2, y: deck }, { p: [...line(110, BASE.z1 - 24, 270, BASE.z1 - 40), ...line(300, -2710, 720, -2710), ...line(720, -2790, 340, -2790)], w: 3 }];
    if (road) T.push({ p: road, w: 2.4, y: (x, z) => this.app.solids.groundAt(x, z) }); return T;
  }

  _in(s) {
    const app = this.app, C = app.crowd, P = app.people, L = KIND[s.kind], o = { act: s.act }; if (L) { const id = L[Math.floor(Math.abs(s.x * 7 + s.z * 3)) % L.length], c = P.chars.findIndex(q => q.id === id); if (c >= 0) o.char = c; }
    const ag = C._add(null, s.x, s.z, s.yaw, S.STAND, o); if (!ag) return false; ag.y = s.y; ag.local = s; if (STAY.test(s.act)) ag.t = 1e9; if (!P.hasClip(ag.id, s.act)) { ag.act = 'idle_a'; P.play(ag.id, 'idle_a', 0, { time: 'random' }); } let best = null, bd = 90; for (const T of this.trails) for (let i = 0; i < T.p.length; i++) { const d = Math.hypot(T.p[i][0] - s.x, T.p[i][1] - s.z); if (d < bd) { bd = d; best = [T, i]; } } if (best) { ag.trail = best[0]; ag.ti = best[1]; ag.td = 1; ag.toff = 0.4 + Math.random() * best[0].w; }
    P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); s.ag = ag; this.here.add(s); return true;
  }
  // gone from their place, hurt or carried off: the spot stays empty for a while
  _out(s, keep) { const C = this.app.crowd, ag = s.ag; s.ag = null; this.here.delete(s); if (keep) { s.until = this.app.time + 90; if (ag) ag.local = null; } else if (ag && C.list.includes(ag)) C.remove(ag); }

  step(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.5; const app = this.app, p = app.player.pos, cam = app.gfx.camera, e = cam.matrixWorld.elements;
    for (const s of [...this.here]) { const ag = s.ag, d = Math.hypot(s.x - p.x, s.z - p.z); if (!app.crowd.byPerson.has(ag.id) || app.crowd.byPerson.get(ag.id) !== ag) { this._out(s, true); s.ag = null; continue; } if (ag.state !== S.STAND && ag.state !== S.WATCH) { if (ag.state !== S.FROZEN && ag.state !== S.COWER || ag.dead) this._out(s, true); continue; } if (d > FAR) this._out(s, false); }
    if (p.y < 170 && this.here.size < MOST) { let n = 0; const L = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = this.grid.get(this._key(p.x + i * 80, p.z + j * 80)); if (c) for (const s of c) { if (s.ag || s.until > app.time) continue; const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < NEAR) L.push([d, s]); } } L.sort((a, b) => a[0] - b[0]); for (const [d, s] of L) { if (n >= 9 || this.here.size >= MOST) break; const ahead = (s.x - cam.position.x) * -e[8] + (s.z - cam.position.z) * -e[10] > 0; if (d < 40 && ahead && this.t0) continue; if (!this._in(s)) break; n++; } this.t0 = true; }
    this._garage(p);
  }
  // army vehicles on their stands
  _garage(p) {
    const T = this.app.traffic, N = this.N, d = Math.hypot(p.x - 560, p.z + 2820); if (d < 620 && !this.cars.length && N.garage) { N.garage.forEach(([x, z, yaw], i) => { const c = T.make(i % 3 === 1 ? 'apc' : 'tank', 0.3 + i * 0.07); if (!c) return; c.mode = M.PARKED; c.x = c.px = x; c.z = c.pz = z; c.y = c.py = this.app.solids.groundAt(x, z); c.yaw = yaw; c.army = true; c.q.setFromAxisAngle(UP, yaw); c.pq.copy(c.q); this.cars.push(c); }); for (const [x, y, z] of N.pad) { const c = T.make('helicopter', 0.4); if (!c) break; T.V.data[c.id * 64 + 16] = 0.05; T.V.data[c.id * 64 + 17] = 0.06; T.V.data[c.id * 64 + 18] = 0.035; c.mode = M.PARKED; c.x = c.px = x; c.z = c.pz = z; c.y = c.py = y; c.yaw = 0.3; c.army = true; c.q.setFromAxisAngle(UP, 0.3); c.pq.copy(c.q); this.cars.push(c); } } else if (d > 760 && this.cars.length) { for (const c of this.cars) if (T.cars.includes(c)) T.remove(c); this.cars = []; }
  }
}
