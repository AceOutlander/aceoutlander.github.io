// A football match in the Harrow Bowl: two invented teams of eleven, a referee and one ball. Nobody follows a script:
// whoever is nearest goes for the ball, the one who has it dribbles, passes to the best placed man or shoots, keepers
// dive, the score is what happens. He can walk on, kick the ball himself, and even score, which does not count.
import * as THREE from 'three/webgpu';
import { PSTATE as S } from './crowd.js';
import { G, PITCH, GOAL } from '../world/bowl.js';

const R = Math.random, cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick = l => l[Math.floor(R() * l.length)], HALF = 95;
export const HOME = { name: 'MARINERS', full: 'Harrow Mariners', col: '#1d4f9c', kit: [0.035, 0.13, 0.42] };
export const AWAY = [{ name: 'WOLVES', full: 'Calder Wolves', col: '#9c1f1a', kit: [0.42, 0.03, 0.025] }, { name: 'ATHLETIC', full: 'Eastmarket Athletic', col: '#b98a06', kit: [0.6, 0.4, 0.02] }, { name: 'SALTWAY', full: 'Saltway Town', col: '#17733f', kit: [0.03, 0.27, 0.1] }, { name: 'UNION', full: 'Union Quays', col: '#c25a10', kit: [0.6, 0.2, 0.02] }, { name: 'GARRISON', full: 'Tolliver Garrison', col: '#33363b', kit: [0.045, 0.05, 0.055] }];
// place on the pitch: from the own goal (-1) to the other (1), and across
const FORM = [[-0.95, 0], [-0.62, 0.72], [-0.68, 0.24], [-0.68, -0.24], [-0.62, -0.72], [-0.18, 0.74], [-0.26, 0.24], [-0.26, -0.24], [-0.18, -0.74], [0.32, 0.3], [0.32, -0.3]];

export class Match {
  constructor(st, away) {
    this.st = st; this.app = st.app; this.b = st.bowl; this.teams = [HOME, away]; this.score = [0, 0]; this.t = 0; this.half = 1; this.phase = 'walk'; this.wait = 7; this.men = []; this.ref = null; this.ball = { x: 0, y: G + 0.3, z: 0, vx: 0, vy: 0, vz: 0, own: null, last: -1, by: null, spin: 0 }; this.live = false; this.sim = 0; this.touches = 0; this.fun = 0;
    const g = new THREE.IcosahedronGeometry(0.15, 2).toNonIndexed(), n = g.attributes.position.count, c = new Float32Array(n * 3), v = new THREE.Vector3(), P = new THREE.IcosahedronGeometry(1, 0).attributes.position, spots = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); if (!spots.some(q => q.distanceTo(v) < 0.1)) spots.push(v.clone()); } for (let i = 0; i < n; i += 3) { v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(g.attributes.position, i + k)); v.normalize(); const dark = spots.some(q => q.dot(v) > 0.93); for (let k = 0; k < 3; k++) c.set(dark ? [0.02, 0.02, 0.025] : [0.85, 0.85, 0.83], (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
    this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })); this.m.castShadow = true; this.m.visible = false; this.app.gfx.scene.add(this.m); this._board();
  }
  get clock() { return `${Math.min(90, Math.floor(((this.half - 1) * HALF + Math.min(HALF, this.sim)) / (HALF * 2) * 90))}'`; }
  _board(text = '') { this.b.show({ a: { name: this.teams[0].name, col: this.teams[0].col, n: this.score[0] }, b: { name: this.teams[1].name, col: this.teams[1].col, n: this.score[1] }, clock: this.phase === 'break' ? 'HT' : this.phase === 'end' ? 'FT' : this.clock, text }); this.shown = this.clock; }

  // the players are only there while he is near enough to see them
  _enter() {
    const app = this.app, P = app.people, men = ['sport_m_04', 'civ_m_track', 'civ_m_polo', 'civ_m_sixteen', 'civ_m_denim', 'biz_m_navy'].map(id => P.chars.findIndex(c => c.id === id)).filter(i => i >= 0), K = P.kits.array; K[1].set(...this.teams[0].kit); K[2].set(...this.teams[1].kit); K[3].set(0.5, 0.52, 0.04); K[4].set(0.03, 0.03, 0.035);
    for (let t = 0; t < 2; t++) for (let i = 0; i < 11; i++) { const q = this._home(t, i, {}), a = this._man(this.phase === 'walk' ? this.b.x + this.b.A * 0.7 - 20 - i * 1.5 : q.x, this.phase === 'walk' ? this.b.z + (t ? 1.2 : -1.2) : q.z, men[(i * 5 + t * 3) % men.length], i ? 1 + t : 3); if (!a) continue; a.team = t; a.i = i; this.men.push(a); } this.ref = this._man(this.b.x + 2, this.b.z + 6, men[0], 4); this.live = true; this.m.visible = true;
  }
  _man(x, z, char, kit) { const C = this.app.crowd, ag = C._add(null, x, z, 0, S.SCRIPT, { act: 'idle_a', char }); if (!ag) return null; ag.y = G + 0.09; ag.player = true; this.app.people.indoor[ag.id] = 1 + kit; ag.v = 0; ag.gone = false; ag.think = R() * 0.4; ag.skill = 0.7 + R() * 0.3; ag.anim = ''; return ag; }
  _leave() { const C = this.app.crowd; for (const a of [...this.men, this.ref]) if (a && a.state === S.SCRIPT && C.byPerson.get(a.id) === a) C.remove(a); this.men = []; this.ref = null; this.live = false; this.m.visible = false; this.ball.own = null; }
  ok(a) { return a && a.state === S.SCRIPT && !a.dead && this.app.crowd.byPerson.get(a.id) === a; }
  dir(t) { return (t ? -1 : 1) * (this.half === 2 ? -1 : 1); }
  _home(t, i, o) { const d = this.dir(t), [u, v] = FORM[i], kick = this.phase === 'kick' || this.phase === 'walk', bx = kick ? 0 : (this.ball.x - 0) / PITCH.x * d, w = kick ? Math.min(-0.04, u) : i ? cl(u + bx * 0.5 + (this.ball.own?.team === t ? 0.14 : -0.06), -0.9, 0.86) : -0.95 + Math.max(0, bx) * 0.12; o.x = this.b.x + d * w * PITCH.x; o.z = this.b.z + v * PITCH.z * (i ? 0.92 : 1) + (kick || !i ? 0 : (this.ball.z * 0.3)); if (!i) o.z = this.b.z + cl(this.ball.z * 0.22, -2.6, 2.6); return o; }

  // somebody runs to a place. v: how fast at most
  _go(a, x, z, v, dt, look = null) {
    const P = this.app.people, dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz), want = d < 0.25 ? 0 : Math.min(v, d * 2.2); a.v += cl(want - a.v, -9 * dt, 6 * dt); if (a.v < 0.15) a.v = want ? 0.15 : 0; if (d > 0.05 && a.v) { const s = Math.min(d, a.v * dt); a.x += dx / d * s; a.z += dz / d * s; }
    const face = look ? Math.atan2(look.x - a.x, look.z - a.z) : d > 0.3 ? Math.atan2(dx, dz) : a.yaw, e = Math.atan2(Math.sin(face - a.yaw), Math.cos(face - a.yaw)); a.yaw += cl(e, -7 * dt, 7 * dt); if ((a.busy = (a.busy || 0) - dt) > 0) return d; const n = a.v < 0.3 ? 'idle_a' : a.v < 2.1 ? 'walk' : a.v < 4 ? 'jog' : a.v < 6.2 ? 'run' : 'sprint', c = P.clip(a.id, n); P.play(a.id, n, 0.22, { rate: c?.speed && a.v > 0.3 ? cl(a.v / c.speed, 0.6, 1.5) : 1, ...(n !== a.anim && n === 'idle_a' ? { time: 'random' } : {}) }); a.anim = n; return d;
  }
  _act(a, clip, sec) { if (!this.ok(a)) return; a.busy = sec; a.anim = ''; this.app.people.play(a.id, clip, 0.2); }

  _kick(x, y, z, v, by) { const b = this.ball, l = Math.hypot(x, y, z) || 1; b.vx = x / l * v; b.vy = y / l * v; b.vz = z / l * v; b.own = null; b.by = by; if (by?.team !== undefined) b.last = by.team; this.app.audio?.play?.('hit_body', this.b.x + b.x, b.y, this.b.z + b.z, { gain: 0.5, ref: 14, rate: 1.7 }); }
  whistle(n = 1) { const a = this.app.audio; for (let i = 0; i < n; i++) setTimeout(() => a?.blip?.(this.b.x, 2, this.b.z, 2900), i * 260); }

  step(dt) {
    const st = this.st, near = st.dist < 260; if (near && !this.live) this._enter(); if (!near && this.live && st.dist > 300) this._leave(); this.t += dt; if (this.phase === 'end') { this.wait -= dt; if (this.live) for (const a of this.men) if (this.ok(a)) this._go(a, this.b.x + this.b.A * 0.8, this.b.z + (a.i - 5) * 0.8, 1.6, dt); return this.wait <= 0; }
    /* something large lies on the pitch: everybody to the far touchline until it has been carried off */
    if (st.stopPlay && this.live && this.phase !== 'break') { if (!this.halted) { this.halted = true; this.whistle(2); this.ball.own = null; } for (const a of this.men) if (this.ok(a)) this._go(a, this.b.x + (a.i - 5) * 2.4 + (a.team ? 1.1 : 0), this.b.z - Math.sign(st.stopPlay.z - this.b.z || 1) * (PITCH.z - 2 - a.team * 1.4), 4.5, dt, st.stopPlay); this._ref(dt); this._frameBall(0); return false; } if (this.halted) { this.halted = false; if (this.phase !== 'end') this._kickoff(this.from ?? 0); }
    if (this.clock !== this.shown && this.phase === 'play') this._board(); if (!this.live) { this._far(dt); return false; }
    if (this.phase === 'walk') { this.wait -= dt; for (const a of this.men) if (this.ok(a)) this._go(a, this._home(a.team, a.i, {}).x, this._home(a.team, a.i, {}).z, 3.4, dt); if (this.wait < -9) this._kickoff(0); this._frameBall(0); return false; }
    if (this.phase === 'kick') { this.wait -= dt; let all = true; for (const a of this.men) if (this.ok(a)) { const h = this._home(a.team, a.i, {}); if (a.team === this.from && a.i === 9) { h.x = this.b.x - this.dir(a.team) * 0.5; h.z = this.b.z; } if (this._go(a, h.x, h.z, 5, dt, this._ballAt()) > 1.5) all = false; } this._ref(dt); if (this.wait <= 0 && (all || this.wait < -7)) { this.phase = 'play'; this.whistle(); this.ball.own = this.men.find(a => a.team === this.from && a.i === 9 && this.ok(a)) || null; if (this.ball.own) this.ball.own.think = 0.3; } this._frameBall(0); return false; }
    if (this.phase === 'goal') { this.wait -= dt; for (const a of this.men) if (this.ok(a)) { if (a.team === this.happy) this._go(a, this.hero9.x + Math.sin(a.i * 2.1) * 1.7, this.hero9.z + Math.cos(a.i * 2.1) * 1.7, 6, dt); else this._go(a, this._home(a.team, a.i, {}).x, this._home(a.team, a.i, {}).z, 2, dt); } if (this.wait <= 0) this._kickoff(1 - this.happy); this._fly(dt); this._frameBall(dt); return false; }
    if (this.phase === 'break') { this.wait -= dt; for (const a of this.men) if (this.ok(a)) this._go(a, this.b.x + 14 + a.i * 0.9, this.b.z + PITCH.z + 3 - a.team * 1.3, 2.2, dt); if (this.wait <= 0) { this.half = 2; this.sim = 0; this._kickoff(1); } return false; }
    this.sim += dt; if (this.sim > HALF && Math.abs(this.ball.x) < 30) { this.whistle(this.half === 2 ? 3 : 2); this.ball.own = null; this.ball.vx = this.ball.vz = 0; if (this.half === 1) { this.phase = 'break'; this.wait = 14; this._board('HALF TIME'); st.stands.wave(); st.halftime?.(); } else this._end(); return false; }
    if (this.dead > 0) { this.dead -= dt; if (this.dead <= 0) this._restart(); } this._play(dt); this._ref(dt); this._hero(dt); this._frameBall(dt); return false;
  }
  _far(dt) { if (this.phase !== 'play' && this.phase !== 'break') { this.phase = 'play'; } this.sim += dt; if (R() < dt / 85) { const t = R() < 0.55 ? 0 : 1; this.score[t]++; this._board('GOAL'); this.st.stands.feel('cheer', 7, t ? 1 : -1); this.st.roar?.(1); } if (this.sim > HALF) { if (this.half === 1) { this.half = 2; this.sim = 0; } else this._end(); } }
  _end() { this.phase = 'end'; this.wait = 16; const [a, b] = this.score; this._board('FULL TIME'); this.st.stands.feel(a > b ? 'cheer' : 'clap', 12, -1); this.st.stands.feel(b > a ? 'cheer' : 'clap', 12, 1); this.result = `${this.teams[0].full} ${a}, ${this.teams[1].full} ${b}`; }
  _kickoff(from) { this.from = from; this.phase = 'kick'; this.wait = 2.5; const b = this.ball; b.x = b.z = 0; b.y = G + 0.25; b.vx = b.vy = b.vz = 0; b.own = b.by = null; this.dead = 0; this._board(); }
  _ballAt() { return { x: this.b.x + this.ball.x, z: this.b.z + this.ball.z }; }
  _ref(dt) { if (!this.ok(this.ref)) return; const q = this._ballAt(); this._go(this.ref, q.x - 7, q.z + 8, 5.2, dt, q); }
  _nearest(t, x, z, skip = null) { let best = null, bd = 1e9; for (const a of this.men) { if (a.team !== t || a === skip || !this.ok(a)) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; best = a; } } this.nd = bd; return best; }

  _play(dt) {
    const b = this.ball, X = this.b.x, Z = this.b.z; if (b.own && !this.ok(b.own)) b.own = null; const o = b.own;
    const px = b.x + b.vx * 0.45, pz = b.z + b.vz * 0.45, go = o ? [] : [this._nearest(0, X + px, Z + pz), this._nearest(1, X + px, Z + pz)], press = o ? [this._nearest(1 - o.team, o.x, o.z)] : []; const stop = this.dead > 0;
    for (const a of this.men) {
      if (!this.ok(a) || a === o) continue; if (this.stare > 0) { this._go(a, a.x, a.z, 1, dt, this.app.player.pos); continue; } if (!stop && (go.includes(a) && (a.i || Math.abs(px) > PITCH.x - 16))) { this._go(a, X + px, Z + pz, 7.4 * a.skill + 0.6, dt); this._get(a, dt); continue; } if (!stop && press.includes(a) && a.i) { this._go(a, o.x + this.dir(o.team) * 0.4, o.z, 6.6, dt); if (Math.hypot(a.x - o.x, a.z - o.z) < 1.05 && R() < dt * 1.5) { b.own = a; b.last = a.team; a.think = 0.5; this._act(o, 'stagger', 0.8); } continue; }
      const h = this._home(a.team, a.i, this._h || (this._h = {})); this._go(a, h.x, h.z, a.i ? 4.6 : 4, dt, Math.hypot(h.x - a.x, h.z - a.z) < 1.5 ? this._ballAt() : null); if (!a.i) this._get(a, dt);
    }
    if (o) this._carry(o, dt); else this._fly(dt);
  }
  _get(a, dt) {
    const b = this.ball, d = Math.hypot(this.b.x + b.x - a.x, this.b.z + b.z - a.z), v = Math.hypot(b.vx, b.vz), keeper = !a.i && Math.abs(b.x) > PITCH.x - 13; if (b.own || b.free > 0 || this.dead > 0) return; if (a === b.by && v > 5) return;
    if (keeper && v > 9 && d < 2.6 && b.y < 2.7) { if (b.tried === a) return; b.tried = a; if (R() < 0.62 * a.skill) { this._act(a, 'crouch_in', 0.9); b.own = a; a.think = 1.4; b.last = a.team; this.st.stands.feel('clap', 4, a.team ? 1 : -1); this.st.shot?.('save', a.team); } else this._act(a, 'fall_back', 1.2); return; }
    if (d < 0.85 && b.y < G + 1.5 && (v < 17 || R() < dt * 9)) { b.own = a; b.last = a.team; a.think = 0.25 + R() * 0.5; b.tried = null; this.touches++; }
  }
  _carry(o, dt) {
    const b = this.ball, X = this.b.x, Z = this.b.z, d = this.dir(o.team), gx = d * PITCH.x, ox = o.x - X, oz = o.z - Z, opp = this._nearest(1 - o.team, o.x, o.z), od = this.nd; let tz = Math.abs(ox) > PITCH.x - 18 ? 0 : oz * 0.9; if (opp && od < 4) tz += Math.sign(oz - (opp.z - Z) || 1) * 5; if (o.i) this._go(o, X + cl(ox + d * 9, -PITCH.x + 2, PITCH.x - 2), Z + cl(tz, -PITCH.z + 2, PITCH.z - 2), 5.6, dt); else this._go(o, o.x + d, o.z, 1, dt);
    b.x = ox + Math.sin(o.yaw) * 0.6; b.z = oz + Math.cos(o.yaw) * 0.6; b.y = G + 0.25; b.vx = Math.sin(o.yaw) * o.v; b.vz = Math.cos(o.yaw) * o.v; b.vy = 0; if ((o.think -= dt) > 0) return; o.think = 0.35 + R() * 0.3; const far = Math.hypot(gx - ox, oz);
    if (o.i && far < 23 && R() < (far < 12 ? 0.85 : 0.3)) { const k = R() < 0.72 ? 3.3 : 5.5; this._kick(gx - ox, (0.4 + R() * 2.1) * (far > 14 ? 1.5 : 1), (R() * 2 - 1) * k - oz, 21 + R() * 7, o); b.tried = null; b.shot = true; this.st.stands.feel('clap', 2.5, o.team ? 1 : -1); return; }
    if (!o.i || od < 2.4 && R() < 0.75 || R() < 0.2) { let best = null, bs = -1e9; for (const a of this.men) { if (a.team !== o.team || a === o || !this.ok(a) || !a.i) continue; const ax = a.x - X, az = a.z - Z, l = Math.hypot(ax - ox, az - oz); if (l < 5 || l > 38) continue; let s = (ax - ox) * d * 0.7 - l * 0.25 + R() * 8; this._nearest(1 - o.team, a.x, a.z); s += Math.min(this.nd, 7) * 2; if (s > bs) { bs = s; best = a; } } if (best) { const l = Math.hypot(best.x - o.x, best.z - o.z), tx = best.x - X + Math.sin(best.yaw) * best.v * 0.5, tz2 = best.z - Z + Math.cos(best.yaw) * best.v * 0.5; this._kick(tx - ox, l > 19 ? l * 0.3 : 0.3, tz2 - oz, Math.min(26, 8 + l * 0.72), o); } }
  }
  _fly(dt) {
    const b = this.ball, floor = G + 0.25; if (b.free > 0) b.free -= dt; b.vy -= 9.81 * dt; const ox = b.x; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const f = b.y <= floor + 0.02 ? 0.55 : 0.06; b.vx *= 1 - f * dt; b.vz *= 1 - f * dt; if (b.y < floor) { b.y = floor; b.vy = Math.abs(b.vy) > 1.1 ? -b.vy * 0.56 : 0; }
    // the wall round the pitch, the nets and the posts
    const g = Math.abs(b.x) > PITCH.x && Math.abs(b.z) < GOAL.w && b.y < G + GOAL.h; if (g && Math.abs(ox) <= PITCH.x && this.phase === 'play' && !(this.dead > 0)) return this._goal(Math.sign(b.x)); if (g || this.net > 0) { this.net = (this.net || 0.8) - dt; if (Math.abs(b.x) > PITCH.x + 1.7) { b.x = Math.sign(b.x) * (PITCH.x + 1.7); b.vx *= -0.1; } b.vz *= 1 - 4 * dt; } if (this.b.k(this.b.x + b.x, this.b.z + b.z) > 0.655 && b.y < 4) { const l = Math.hypot(b.x, b.z); if (b.vx * b.x + b.vz * b.z > 0) { b.vx *= -0.35; b.vz *= -0.35; b.x *= 0.995; b.z *= 0.995; } void l; }
    if (this.phase === 'play' && !(this.dead > 0) && (Math.abs(b.x) > PITCH.x + 0.2 || Math.abs(b.z) > PITCH.z + 0.2)) { this.dead = 1.5; const end = Math.abs(b.x) > PITCH.x + 0.2, side = Math.sign(b.x), att = [0, 1].find(t => this.dir(t) === side); this.next = end ? (b.last === att ? { t: 1 - att, i: 0, x: side * (PITCH.x - 5), z: 0 } : { t: att, i: 5, x: side * PITCH.x, z: Math.sign(b.z) * PITCH.z }) : { t: b.last === 0 ? 1 : 0, x: cl(b.x, -PITCH.x, PITCH.x), z: Math.sign(b.z) * PITCH.z }; if (b.shot && end) { this.st.stands.feel('clap', 3); } b.shot = false; }
  }
  _restart() { const n = this.next, b = this.ball; if (!n) return; this.next = null; const a = n.i === 0 ? this.men.find(m => m.team === n.t && !m.i && this.ok(m)) : this._nearest(n.t, this.b.x + n.x, this.b.z + n.z); b.x = n.x; b.z = n.z; b.y = G + 0.25; b.vx = b.vy = b.vz = 0; b.tried = null; if (a) { a.x = this.b.x + n.x * 0.985; a.z = this.b.z + n.z * 0.985; a.yaw = Math.atan2(-n.x, -n.z); b.own = a; b.last = n.t; a.think = 0.6; } }
  _goal(side) {
    const b = this.ball, st = this.st, t = [0, 1].find(q => this.dir(q) === side); b.shot = false; this.net = 0.8; if (b.hero) { b.hero = false; this.fun++; this.dead = 3.5; this.next = { t: 1 - t, i: 0, x: side * (PITCH.x - 5), z: 0 }; st.heroGoal?.(this.fun); return; }
    this.score[t]++; this.phase = 'goal'; this.wait = 7.5; this.happy = t; const s = b.by && b.by.team === t && this.ok(b.by) ? b.by : this._nearest(t, this.b.x + b.x, this.b.z + b.z); this.hero9 = { x: this.b.x + side * (PITCH.x - 4), z: this.b.z + PITCH.z * (R() < 0.5 ? -0.8 : 0.8) }; this.whistle(); for (const a of this.men) if (a.team === t) setTimeout(() => this._act(a, pick(['cheer_a', 'cheer_b', 'cheer_c', 'wave_b']), 4.5), 1500 + R() * 1200); else setTimeout(() => this._act(a, 'shrug', 2), 400 + R() * 900); void s; this._board('GOAL!'); st.stands.feel('cheer', 9, t ? 1 : -1); st.stands.feel('boo', 5, t ? -1 : 1); st.roar?.(t ? 0.6 : 1); st.goal?.(t);
  }
  // he is on the pitch, or in the way of the ball
  _hero(dt) {
    const p = this.app.player, b = this.ball, x = p.pos.x - this.b.x, z = p.pos.z - this.b.z, bx = b.x - x, bz = b.z - z; if (this.stare > 0) this.stare -= dt; if (b.cool > 0) b.cool -= dt; if (b.cool > 0 || Math.hypot(bx, bz) > 0.95 || Math.abs(b.y - p.pos.y - 0.4) > 1.5) return; const v = Math.hypot(p.vel.x, p.vel.z); if (v < 0.7 && b.own) return;
    const f = v > 1 ? [p.vel.x / v, p.vel.z / v] : [-Math.sin(this.app.cam.yaw), -Math.cos(this.app.cam.yaw)]; b.own = null; this._kick(f[0], 0.16 + Math.min(0.25, v * 0.006), f[1], cl(v * 1.45, 11, 62), { hero: true }); b.hero = true; b.free = 0.35; b.cool = 0.5; b.last = -1; b.tried = null; this.st.heroTouch?.(v); setTimeout(() => { b.hero = b.hero && !b.own; }, 4000);
  }
  _frameBall(dt) { const b = this.ball; if (b.own) b.hero = false; this.m.position.set(this.b.x + b.x, b.y, this.b.z + b.z); const v = Math.hypot(b.vx, b.vz); if (v > 0.1) this.m.rotateOnWorldAxis(new THREE.Vector3(b.vz / v, 0, -b.vx / v), v * dt / 0.15); }
  close() { this._leave(); this.m.removeFromParent(); this.m.geometry.dispose(); }
  panel() { return null; }
}
