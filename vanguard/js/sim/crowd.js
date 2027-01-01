// The crowd: pedestrians who walk the sidewalks, cross at the crosswalks, stand talking or on their phones, and
// react to what happens around them (watch and film, flee, cower). Drawn through gfx/people.js.

import { Vector3 } from 'three/webgpu';
import { segSeg } from './hits.js';
const A1 = new Vector3(), A2 = new Vector3(), BODY = { a: new Vector3(), b: new Vector3(), r: 0.26 };
const INSET = 2.4;                 // walking line, metres in from the curb (lines up with the crosswalks)
export const S = { WALK: 0, STAND: 1, WATCH: 2, FLEE: 3, COWER: 4, DOWN: 5, FROZEN: 6, HELD: 7, SCRIPT: 8, INDOOR: 9, ARRESTED: 10 };
// Not free to react to anything: on the ground, in his hand, cuffed, or playing a part in somebody else's scene.
const BOUND = ag => ag.state === S.DOWN || ag.state === S.HELD || ag.state === S.ARRESTED || ag.state === S.SCRIPT || ag.custody || ag.victim || ag.dead;
export const PSTATE = S;

const STAND_ACTS = [
  ['idle_a', 3], ['idle_b', 3], ['idle_look', 2], ['idle_look_b', 2], ['phone_text', 4], ['phone_talk', 3], ['scratch', 0.6],
];
const TALK_ACTS = ['talk_a', 'talk_b', 'listen', 'listen', 'laugh', 'shrug', 'nod', 'present'];
const GAITS = [['stroll', 2], ['walk', 6], ['walk_fast', 2]];

function pickW(rng, list) {
  let t = 0; for (const [, w] of list) t += w;
  let r = rng() * t;
  for (const [v, w] of list) { r -= w; if (r <= 0) return v; }
  return list[0][0];
}

export class Crowd {
  constructor(app, people, rng) {
    this.S = S;
    this._gone = [];
    this.app = app; this.people = people; this.rng = rng;
    this.list = [];                  // agents
    this.grid = new Map(); this.cell = 3;
    const city = app.city;
    this.blocks = city.blocks; this.all = city.blocks;
    // neighbours of each block across the avenue (east/west) and the street (north/south)
    // (city.js says who is across the road from each corner of a block: block.nb)
    this.civ = people.withTag('civilian').concat(people.withTag('business'));
    if (!this.civ.length) this.civ = people.chars.map((c, i) => i).filter(i => /^(civ|biz)_/.test(people.chars[i].id));
    this._alarms = [];
    this.byPerson = new Map();
  }

  // corner k of a block's walking rectangle, shifted in by `lat`: 0 NW, 1 NE, 2 SE, 3 SW (north is -Z)
  corner(b, k, lat, out) {
    const d = INSET + lat;
    out.x = (k === 0 || k === 3) ? b.x0 + d : b.x1 - d;
    out.z = (k === 0 || k === 1) ? b.z0 + d : b.z1 - d;
    return out;
  }

  // blocks whose centre is within r of the hero
  _nearBlocks(r) { const p = this.app.player.pos; return this.all.filter(b => b.i === b.i1 && b.j === b.j1 ? Math.hypot(b.cx - p.x, b.cz - p.z) < r : Math.hypot(Math.max(b.x0 - p.x, p.x - b.x1, 0), Math.max(b.z0 - p.z, p.z - b.z1, 0)) < r - 90); }

  // The city is bigger than the crowd: people far behind him are quietly moved to streets near him.
  _recycle(dt) {
    this._recT = (this._recT || 0) - dt; if (this._recT > 0) return; this._recT = 0.2;
    const app = this.app, p = app.player.pos, list = this.list, rng = this.rng, P = this.people, cam = app.env.gfx.camera;
    const near = this._nearBlocks(170); if (!list.length) return;
    const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10];
    let moved = 0, tries = 0; const trail = this._trails(p), onTrail = !near.length ? 1 : trail.length ? Math.min(0.45, trail.length / (trail.length + near.length * 9)) : 0;
    for (let k = 0; k < 60 && moved < 14; k++) {
      const ag = list[this._recI = ((this._recI || 0) + 1) % list.length];
      if (ag.kind || ag.victim || ag.crossing || ag.local || (ag.state !== S.WALK && ag.state !== S.STAND)) continue;
      if (!near.length && (!trail.length || tries++ > 5)) return;          /* open country: only the paths there, and few of them */
      { const gx = ag.x - p.x, gz = ag.z - p.z, g = Math.hypot(gx, gz); if (g < (gx * fx + gz * fz < 0 ? 105 : p.y > 60 ? 230 : 165)) continue; }          /* behind him they are needed ahead sooner */
      if (ag.trail) { ag.trail = null; ag.gait = null; ag.pace = 0; }
      if (rng() < onTrail) { if (this._stroll(ag, trail, p, fx, fz, cam)) moved++; continue; } if (!near.length) return;
      for (let t = 0; t < 7; t++) {
        const b = near[Math.floor(rng() * near.length)];
        const dir = rng() < 0.5 ? 1 : -1, stand = rng() < 0.25, lat = stand ? 1.25 + rng() * 0.5 : this._lat(dir), side = Math.floor(rng() * 4), tt = 0.05 + rng() * 0.9;
        const from = dir > 0 ? side : (side + 1) % 4, to = dir > 0 ? (side + 1) % 4 : side;
        const a = this.corner(b, from, lat, {}), c = this.corner(b, to, lat, {});
        const x = a.x + (c.x - a.x) * tt, z = a.z + (c.z - a.z) * tt, d = Math.hypot(x - p.x, z - p.z);
        const ahead = (x - cam.position.x) * fx + (z - cam.position.z) * fz > 0;
        if (d < 26 || d > 175 || (d > 120 && rng() < 0.5) || (d < 130 && ahead && p.y < 60 && app.solids.clear(cam.position.x, cam.position.y, cam.position.z, x, 1.4, z))) continue;                 // never pop in where he is looking, close by
        ag.b = b; ag.x = x; ag.z = z; ag.y = app.solids.groundAt(x, z); ag.hurt = false; ag.crossing = false; ag.alarm = 0; ag.filming = false;
        if (stand) { ag.state = S.STAND; ag.speed = 0; ag.talk = false; ag.act = 'idle_a'; ag.yaw = rng() * 6.283; ag.t = rng() * 5; P.play(ag.id, 'idle_a', 0, { time: 'random' }); }
        else { ag.state = S.WALK; ag.yaw = Math.atan2(c.x - a.x, c.z - a.z); ag.dir = dir; ag.lat = lat; ag.to = to; ag.tx = c.x; ag.tz = c.z; this._gait(ag); }
        app.talk?.placed(ag); if (stand) this._pair(ag, x, z); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw);
        moved++; break;
      }
    }
  }

  // Where people stroll and jog away from the streets: the paths of the big park and the promenade. Points within reach of him.
  _trails(p) {
    if (!this.trails) { const L = this.app.land.promRect, z = []; for (let q = L.z0 + 12; q < L.z1 - 8; q += 22) z.push([(L.x0 + L.x1) / 2, q]); this.trails = [...this.app.outland.park.paths.map(([q, w]) => ({ p: q, w: w * 0.36 })), { p: z, w: 5 }, ...(this.app.locals?.trails || [])]; }
    const out = []; for (const T of this.trails) for (let i = 0; i < T.p.length; i++) if (Math.hypot(T.p[i][0] - p.x, T.p[i][1] - p.z) < 200) out.push([T, i]); return out;
  }
  _aimTrail(ag) { const T = ag.trail, q = T.p[ag.ti], o = T.p[Math.max(0, Math.min(T.p.length - 1, ag.ti - ag.td))], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; ag.tx = q[0] - (q[1] - o[1]) / l * ag.toff * ag.td; ag.tz = q[1] + (q[0] - o[0]) / l * ag.toff * ag.td; }
  _along(ag) { const n = ag.trail.p.length; ag.ti += ag.td; if (ag.ti < 0 || ag.ti >= n) { const a = ag.trail.p[0], b = ag.trail.p[n - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 6) ag.ti = ag.td > 0 ? 1 : n - 2; else { ag.td = -ag.td; ag.ti = Math.max(0, Math.min(n - 1, ag.ti + ag.td * 2)); } } this._aimTrail(ag); }
  _stroll(ag, trail, p, fx, fz, cam) {
    const rng = this.rng, [T, i] = trail[Math.floor(rng() * trail.length)], q = T.p[i], d = Math.hypot(q[0] - p.x, q[1] - p.z), ahead = (q[0] - cam.position.x) * fx + (q[1] - cam.position.z) * fz > 0; if (d < 30 || (d < 110 && ahead && p.y < 60)) return false;
    ag.trail = T; ag.td = rng() < 0.5 ? 1 : -1; ag.ti = i; ag.toff = 0.25 + rng() * T.w; ag.b = this.app.city.blocks.find(b => b.common) || ag.b; ag.crossing = false; ag.alarm = 0; ag.filming = false; ag.x = q[0]; ag.z = q[1]; this._along(ag); ag.y = T.y ? T.y(ag.x, ag.z) : this.app.solids.groundAt(ag.x, ag.z); ag.yaw = Math.atan2(ag.tx - ag.x, ag.tz - ag.z);
    ag.state = S.WALK; ag.lat = 0; ag.gait = rng() < 0.24 ? 'jog' : rng() < 0.6 ? 'stroll' : 'walk'; ag.pace = 0; this._gait(ag); this.app.talk?.placed(ag); this.people.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); return true;
  }
  // Two who were put down one after the other stand together and talk.
  _pair(ag, x, z) {
    const L = this._lone, app = this.app, p = app.player.pos; this._lone = null; if (!L || L === ag || this.byPerson.get(L.id) !== L || L.state !== S.STAND || L.mate || L.talk || L.cross || Math.hypot(L.x - p.x, L.z - p.z) < 40) { this._lone = ag; return; }
    const a = this.rng() * 6.283, qx = L.x + Math.sin(a) * 1.05, qz = L.z + Math.cos(a) * 1.05; if (app.solids.boxAt(qx, L.y + 1, qz) || !app.solids.clear(L.x, L.y + 1, L.z, qx, L.y + 1, qz)) { this._lone = ag; return; }
    ag.b = L.b; ag.x = qx; ag.z = qz; ag.y = app.solids.groundAt(qx, qz); ag.talk = L.talk = true; ag.mate = L; L.mate = ag; ag.yaw = Math.atan2(L.x - qx, L.z - qz); L.yaw = ag.yaw + Math.PI; ag.act = 'talk_a'; L.act = 'listen'; this.people.play(ag.id, 'talk_a', 0, { time: 'random' }); this.people.play(L.id, 'listen', 0, { time: 'random' }); void x; void z;
  }

  populate(count) {
    const rng = this.rng, P = this.people;
    const near = this._nearBlocks(210);
    this.blocks = near.length ? near : this.all;
    const per = [];
    let total = 0;
    for (const b of this.blocks) { const len = 2 * ((b.x1 - b.x0) + (b.z1 - b.z0)); per.push(len); total += len; }
    const standers = Math.round(count * 0.3);
    let made = 0;
    // groups and lone standers by the walls
    while (made < standers) {
      const b = this.blocks[Math.floor(rng() * this.blocks.length)];
      const side = Math.floor(rng() * 4), t = 0.08 + rng() * 0.84;
      const lat = 1.25 + rng() * 0.5;
      const a = this.corner(b, side, lat, {}), c = this.corner(b, (side + 1) % 4, lat, {});
      const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t;
      // facing out to the street
      const ox = side === 3 ? -1 : side === 1 ? 1 : 0, oz = side === 0 ? -1 : side === 2 ? 1 : 0;
      const group = rng() < 0.45 ? 2 + (rng() < 0.3 ? 1 : 0) : 1;
      if (group === 1) {
        this._add(b, x, z, Math.atan2(ox, oz) + (rng() - 0.5) * 1.4, S.STAND, { act: pickW(rng, STAND_ACTS) });
        made++;
      } else {
        const r = 0.55 + group * 0.08, a0 = rng() * 6.283;
        for (let g = 0; g < group; g++) {
          const an = a0 + g / group * 6.283;
          const gx = x + Math.sin(an) * r, gz = z + Math.cos(an) * r;
          const q = this._add(b, gx, gz, Math.atan2(x - gx, z - gz), S.STAND, { talk: true, act: TALK_ACTS[Math.floor(rng() * TALK_ACTS.length)] }); if (g === 1 && q && this._one) { q.mate = this._one; this._one.mate = q; } this._one = g ? null : q;
          made++;
        }
      }
    }
    // walkers
    for (let bi = 0; bi < this.blocks.length; bi++) {
      const b = this.blocks[bi];
      const n = Math.round((count - standers) * per[bi] / total);
      for (let i = 0; i < n; i++) {
        const dir = rng() < 0.5 ? 1 : -1;
        const lat = this._lat(dir);
        const side = Math.floor(rng() * 4), t = rng();
        const from = dir > 0 ? side : (side + 1) % 4, to = dir > 0 ? (side + 1) % 4 : side;
        const a = this.corner(b, from, lat, {}), c = this.corner(b, to, lat, {});
        const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t;
        const ag = this._add(b, x, z, Math.atan2(c.x - a.x, c.z - a.z), S.WALK, {});
        if (!ag) continue;
        ag.dir = dir; ag.lat = lat; ag.to = to; ag.tx = c.x; ag.tz = c.z;
        this._gait(ag);
      }
    }
  }

  // (populate leaves this.blocks narrowed to the start area; everything else uses the whole city)

  // keep right: walking clockwise (block on the right) uses the building side, the other way the curb side
  _lat(dir) { return dir > 0 ? 0.25 + this.rng() * 0.95 : -0.25 - this.rng() * 0.85; }

  // whoever is seen least around here
  _who(x, z) {
    const P = this.people, C = this.civ, near = this._nw || (this._nw = new Uint8Array(P.chars.length)); near.fill(0); for (let i = 0; i < P.count; i++) if (P.alive[i] && Math.abs(P.px[i] - x) < 30 && Math.abs(P.pz[i] - z) < 30 && near[P.char[i]] < 250) near[P.char[i]]++;
    let best = C[0], n = 1e9; for (let k = 0; k < 7; k++) { const c = C[Math.floor(this.rng() * C.length)]; if (near[c] < n) { n = near[c]; best = c; } } return best;
  }
  _add(b, x, z, yaw, state, o) {
    const P = this.people, rng = this.rng; if (!b || b.x0 === undefined) { let bd = 1e9; for (const q of this.all) { const d = Math.hypot(Math.max(q.x0 - x, x - q.x1, 0), Math.max(q.z0 - z, z - q.z1, 0)); if (d < bd) { bd = d; b = q; } } }          /* everybody belongs to a block, or they have nowhere to run to */
    const ci = o.char !== undefined ? o.char : this._who(x, z);
    const y = this.app.solids.groundAt(x, z);
    const id = P.spawn(ci, x, y, z, yaw, 0.95 + rng() * 0.09);
    if (id < 0) return null;
    const ag = { id, b, x, y, z, yaw, state, t: rng() * 6, speed: 0, want: 0, dir: 1, lat: 0, to: 0, tx: x, tz: z, act: o.act || 'idle_a', talk: !!o.talk,
      home: { x, z, yaw, state, act: o.act || 'idle_a' }, calm: 0.4 + rng() * 0.6, brave: rng(), fx: 0, fz: 0, alarm: 0, seen: 0, char: ci };
    if (state === S.STAND) P.play(id, ag.act, 0, { time: 'random' });
    this.list.push(ag);
    this.byPerson.set(id, ag); this.app.talk?.placed(ag, true);
    return ag;
  }

  _gait(ag, hurry = 0) {
    const P = this.people, rng = this.rng;
    const name = ag.hurt ? 'limp' : hurry > 1 ? 'sprint' : hurry > 0 ? 'run' : (ag.gait || (ag.gait = pickW(rng, GAITS)));
    const clip = P.clip(ag.id, name) || P.clip(ag.id, 'walk');
    const rate = hurry ? 0.92 + ag.calm * 0.2 : (ag.pace || (ag.pace = 0.9 + rng() * 0.22));
    ag.want = clip.speed * rate;
    P.play(ag.id, clip.name, hurry ? 0.18 : 0.3, { rate, time: P.current(ag.id) === clip.name ? undefined : 'random' });
  }

  // Hit hard enough to leave the ground: the person becomes a ragdoll moving at (vx, vy, vz).
  knock(ag, vx, vy, vz, o = {}) {
    if (ag.kind === 'staff' && this.app.loyal) return this.app.loyal.knock(ag, vx, vy, vz, o);          /* whoever works for him is dazed, never more (sim/loyal.js) */
    const R = this.app.ragdolls;
    if (!this.mine && ag.state !== S.DOWN && this.app.rewards?.shield(ag)) return false;          /* he stands over them with his guard up */
    if (!this.mine && ag.state !== S.DOWN && this.app.gear?.safe(ag)) return false;          /* behind his shield */ if (o.dead !== false && this.app.paths?.safe(ag)) o = { ...o, dead: false, alive: false, lie: 5 };          /* nobody innocent dies beside him just now */
    if (ag.squad && ag.state !== S.DOWN && this.app.escalation.squads.takes(ag, vx, vy, vz, o)) return false;          /* a shield, or somebody who is hard to bring down */
    if (ag.state === S.DOWN) { if (o.dead !== false) ag.dead = true; ag.lie = Math.max(ag.lie || 0, 3); return R.impulse(ag.id, vx * 0.5, vy * 0.5, vz * 0.5) || !ag.rising; }
    const live = o.dead === false || !!o.alive;          /* not killed by the blow: they are alive in the air, and what they land on decides the rest */
    if (!R.launch(ag.id, vx, vy, vz, o.spin !== undefined ? o.spin : 3, live ? { alive: true, noHang: !o.alive, fell: !!o.fell, clear: !!o.alive && o.by === 'hero' } : null)) return false;
    ag.flung = live ? { by: o.by || null, method: o.method || 'throw', lie: o.lie || 0, cause: o.by === 'hero' ? this.app.rep.cause(ag.x, ag.y, ag.z) : null } : null; ag.landed = null; ag.afloat = false; ag.hang = false;
    ag.state = S.DOWN; ag.dead = !live; ag.speed = 0; ag.lie = o.lie || 3 + this.rng() * 4; ag.rising = false; ag.filming = false;
    this.app.audio?.punch(ag.x, ag.y + 1, ag.z, 0.9);
    return true;
  }

  // Whatever stopped them, and how hard (m/s lost): a stumble, a bad hurt, or the end. Water, a tree, a car roof soften it.
  landed(ag, sev, H = {}) {
    const app = this.app, P = this.people, x = P.px[ag.id], y = P.py[ag.id], z = P.pz[ag.id], fl = ag.flung || {}, gy = app.solids.groundAt(x, z); ag.flung = null; if (ag.dead) return; let soft = '';
    const sea = !!H.sea && y < 0.5;
    if (sea) { sev = Math.max(sev * 0.35, (H.v0 || 0) * 0.45); soft = 'water'; }          /* water gives, but not at any speed */
    else if (H.tree) { sev *= 0.5; soft = 'tree'; }
    else if (app.traffic.reach(H.x ?? x, (H.y ?? y) - 0.2, H.z ?? z, 1.5)) { sev *= 0.6; soft = 'car'; }
    else for (const p of app.props.near(H.x ?? x, H.z ?? z, 3.2, this._pn || (this._pn = []))) if (p.sp && p.sp.tree && (H.y ?? y) > p.y + 1.5) { sev *= 0.5; soft = 'tree'; break; }
    if (fl.mild) sev = Math.min(sev, 16);          /* thrown up by somebody who does not kill */ if (ag.kind === 'staff') sev = Math.min(sev, 8);          /* his own people get up from anything */ const out = sev >= 17 ? 'dead' : sev >= 9 ? 'bad' : 'light'; ag.landed = { out, sev, soft, air: H.air || 0, peak: H.peak || 0, dv: H.dv || 0, h: H.h || 0 };
    app.audio?.punch(x, y, z, Math.min(1.2, 0.35 + sev / 20)); if (!sea) app.particles.dustBurst(x, Math.max(gy, y - 0.6) + 0.05, z, 0, 1, 0, 0.2 + Math.min(0.5, sev / 40), [0.55, 0.53, 0.5], 5);
    if (out === 'dead') { ag.dead = true; app.particles.blood(x, y, z); }
    else { ag.lie = sea ? 1e9 : out === 'bad' ? 9 + this.rng() * 6 : (fl.lie || 1.2 + this.rng() * 1.4); ag.bad = out === 'bad'; ag.afloat = sea; }
    if (fl.by === 'hero' && ag.kind !== 'staff') app.rep.report({ type: 'civilian_hurt', x, y, z, killed: out === 'dead' ? 1 : 0, hurt: out === 'dead' ? 0 : 1, minor: out === 'light', method: fl.method, target: ag.kind || 'civilian', victim: ag, cause: fl.cause });          /* who saw him throw them, not who finds them */
  }
  // somebody flying through people takes them down with him, and it costs him half his speed
  _through(ag) {
    const R = this.app.ragdolls, v = R.vel(ag.id, this._fv || (this._fv = {})); if (!v || Math.hypot(v.x, v.y, v.z) < 7) return; const y = this.people.py[ag.id];
    for (const o of this.around(ag.x, ag.z, 0.9)) { if (o === ag || o.state === S.DOWN || o.state === S.HELD || o.dead || o.custody || ag.flung.soft && !o.kind || Math.abs(o.y + 0.9 - y) > 1.1) continue; if (this.knock(o, v.x * 0.45, 2 + Math.abs(v.y) * 0.2, v.z * 0.45, { dead: false, by: ag.flung.by, method: 'throw', spin: 3 })) { R.strike(ag.id, 0.5); break; } }
  }
  // somebody in the air, hanging from a ledge or adrift in the sea, within his reach
  catchable(x, y, z, r) { const R = this.app.ragdolls; let best = null, bd = r; for (const ag of this.list) { if (ag.state !== S.DOWN || ag.dead || ag.rising) continue; const d = Math.hypot(ag.x - x, ag.y + 0.9 - y, ag.z - z); if (d >= bd || !(ag.afloat || R.flying(ag.id))) continue; bd = d; best = ag; } return best; }
  // He has them. How fast he came at them decides whether it hurt.
  caught(ag, hv) {
    const R = this.app.ragdolls, v = R.vel(ag.id, {}), rel = v ? Math.hypot(v.x - hv.x, v.y - hv.y, v.z - hv.z) : Math.hypot(hv.x, hv.y, hv.z), fl = ag.flung || {}; if (!R.end(ag.id)) R.release(ag.id);
    const sv = { by: fl.by || (ag.landed ? 'hero' : null), rel, hard: rel > (this.app.paths?.has('soft') ? 103 : 12), hung: !!ag.hang, wet: !!ag.afloat }; ag.flung = null; ag.afloat = false; ag.hang = false; ag.dead = false; ag.lie = 0; ag.rising = false; ag.state = S.STAND; if (sv.hard) ag.hurt = true; this.hold(ag); return sv;
  }

  // knocked down but alive: lies there a while, then gets up and makes off (a crook does as his scene says)
  _lying(ag, dt) {
    const R = this.app.ragdolls, P = this.people; if (ag.rising || !R.resting(ag.id)) return; ag.lie -= dt; if (ag.lie > 0) return;
    const y = P.py[ag.id], h = this.app.solids.raycast(ag.x, y + 0.5, ag.z, 0, -1, 0, 3, this._lay || (this._lay = {})), gy = h ? h.y : this.app.solids.groundAt(ag.x, ag.z);
    ag.rising = R.rise(ag.id, gy, (yaw, x, yy, z) => {
      ag.rising = false; ag.x = x; ag.y = yy; ag.z = z; ag.yaw = yaw; ag.dodge = null; if (ag.custody) return this.app.custody.back(ag); ag.hurt = !ag.kind && !ag.cured; ag.cured = false; P.play(ag.id, 'crouch_out', 0, { restart: true });          /* hurt people limp away; they do not sprint, film or clap */
      if (ag.kind === 'staff' && this.app.loyal) { this.app.loyal.rose(ag); return; }
      if (ag.kind === 'thug') { ag.state = S.SCRIPT; ag.woke = true; return; }
      ag.state = S.STAND; ag.t = 1.2; const h = this.app.player.pos; ag.fx = h.x; ag.fz = h.z; if (ag.shop) { ag.state = S.INDOOR; this._bolt(ag, 1, false); } else if (ag.b) { ag.state = S.WALK; this._flee(ag, 1, 0.9); }
    }); if (!ag.rising) ag.lie = 5;
  }

  // Somebody rushes at them: they jump out of the lane. (dx, dz) is the direction it comes along.
  jumpAside(ag, x, z, dx, dz) {
    if (ag.dodge || ag.state === S.DOWN || ag.state === S.HELD || ag.state === S.COWER || ag.kind === 'thug' || ag.state === S.ARRESTED) return; const side = (ag.x - x) * dz - (ag.z - z) * dx >= 0 ? 1 : -1; if (!this._yields(ag)) return; if (this._aside(ag, dz * side, -dx * side, true) && ag.state !== S.INDOOR && ag.seen !== 30) { ag.fx = x; ag.fz = z; if (this.rng() < 0.5 && !ag.crossing) ag.dodge.watch = true; }
  }
  // who makes room for him at all: passers-by. Never a robber, a hostage, somebody waiting to be saved, or an officer at work
  _yields(ag) { return (ag.state === S.WALK || ag.state === S.STAND || ag.state === S.WATCH || (ag.state === S.INDOOR && !ag.clerk)) && !ag.victim && !ag.custody && !ag.custodian && ag.kind !== 'thug' && ag.kind !== 'cuffed'; }
  // One or two real steps to a side with a clear place to stand; the other side if that one is taken; otherwise they stay where they are
  // The surface somebody at height y stands on: the ground, or a deck over it (the pier, a bridge, a terrace).
  foot(x, z, y) {
    const S0 = this.app.solids, g = S0.groundAt(x, z); if (y - g < 0.4) return g;
    const h = S0.raycast(x, y + 0.7, z, 0, -1, 0, 3.2, this._ft || (this._ft = {})); return h && h.y > g ? h.y : g;
  }
  _aside(ag, x, z, fast) {
    if (ag.dodge) return false; const S0 = this.app.solids, P = this.people, L = fast ? 2 : 1.1, y0 = ag.y, up = y0 - S0.groundAt(ag.x, ag.z) > 0.4, g = this.foot(ag.x, ag.z, y0), ok = (a, b) => (!up || Math.abs(this.foot(ag.x + a * L, ag.z + b * L, y0) - g) < 0.4) && !S0.boxAt(ag.x + a * L, ag.y + 1, ag.z + b * L) && !S0.boxAt(ag.x + a * L * 0.5, ag.y + 1, ag.z + b * L * 0.5) && (fast || ag.shop || ag.crossing || Math.abs(this.foot(ag.x + a * L, ag.z + b * L, y0) - g) < 0.06);
    if (!ok(x, z)) { x = -x; z = -z; if (!ok(x, z)) return false; }
    const name = fast && P.hasClip(ag.id, 'run') ? 'run' : 'walk', clip = P.clip(ag.id, name); if (!clip) return false; const back = P.current(ag.id);
    ag.dodge = { x, z, t: 0, T: fast ? 0.62 : 0.72, v: fast ? 3.4 : 1.35, s: Math.min(ag.speed || 0, fast ? 3.4 : 1.35), clip, back }; P.play(ag.id, clip.name, 0.14, { time: 'random' }); ag.filming = false; return true;
  }
  _step(ag, dt) {
    const D = ag.dodge, P = this.people; D.t += dt; const to = Math.atan2(D.x, D.z), off = Math.abs(turn(ag.yaw, to, 9) - ag.yaw); ag.yaw = turn(ag.yaw, to, dt * 11);
    const goal = D.t < D.T ? D.v * Math.max(0.12, Math.cos(Math.min(1.5, off))) : 0; D.s += (goal - D.s) * Math.min(1, dt * (goal > D.s ? 9 : 12));
    const nx = ag.x + Math.sin(ag.yaw) * D.s * dt, nz = ag.z + Math.cos(ag.yaw) * D.s * dt; const gy = this.foot(nx, nz, ag.y); if (this.app.solids.boxAt(nx, ag.y + 1, nz) || gy < ag.y - 1.2) { D.t = Math.max(D.t, D.T); D.s = 0; } else { ag.x = nx; ag.z = nz; if (!ag.shop) ag.y += (gy - ag.y) * Math.min(1, dt * 12); }
    if (P.c1[ag.id] === D.clip) P.rate1[ag.id] = Math.max(0.35, D.s / D.clip.speed);
    if (D.t < D.T || D.s > 0.12) return; ag.dodge = null; ag.speed = 0;
    if (P.c1[ag.id] !== D.clip) return; if (D.watch) { ag.seen = 0; this._watch(ag, !D.cheer); if (P.c1[ag.id] !== D.clip) return; } if (ag.state === S.WALK) this._gait(ag); else P.play(ag.id, D.back || 'idle_a', 0.3, { time: 'random' });
  }

  remove(ag) { this.app.talk?.gone(ag);
    const k = this.list.indexOf(ag);
    if (k >= 0) this.list.splice(k, 1);
    this.byPerson.delete(ag.id);
    this.app.ragdolls?.release(ag.id);
    this.people.despawn(ag.id);
  }

  // nearest living person to a point within r (optionally only in front of a direction)
  nearest(x, y, z, r, dx, dy, dz, minDot = -1) {
    let best = null, bd = r * r;
    for (const ag of this.list) {
      const ex = ag.x - x, ey = ag.y + 0.9 - y, ez = ag.z - z, d2 = ex * ex + ey * ey + ez * ez;
      if (d2 > bd) continue;
      if (dx !== undefined) { const d = Math.sqrt(d2) || 1; if ((ex * dx + ey * dy + ez * dz) / d < minDot) continue; }
      bd = d2; best = ag;
    }
    return best;
  }

  // people within r of (x, z), any state
  around(x, z, r) {
    const out = this._around || (this._around = []); out.length = 0;
    const cell = this.cell, x0 = Math.floor((x - r) / cell), x1 = Math.floor((x + r) / cell), z0 = Math.floor((z - r) / cell), z1 = Math.floor((z + r) / cell);
    if ((x1 - x0) * (z1 - z0) > 400) { for (const ag of this.list) if (Math.abs(ag.x - x) < r && Math.abs(ag.z - z) < r) out.push(ag); return out; }
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const c = this.grid.get(gx * 4096 + gz); if (c) for (const ag of c) out.push(ag); }
    return out;
  }

  // first living person a ray meets before tMax; out.t is the distance
  rayHit(ox, oy, oz, dx, dy, dz, tMax, out) {
    let best = null, bt = tMax;
    for (const ag of this.list) {
      if (ag.state === S.DOWN || ag.state === S.HELD) continue;
      const ex = ag.x - ox, ey = ag.y + 0.95 - oy, ez = ag.z - oz;
      const t = ex * dx + ey * dy + ez * dz;
      if (t < 0.3 || t > bt) continue;
      const px = ox + dx * t - ag.x, pz = oz + dz * t - ag.z, py = oy + dy * t - ag.y;
      if (px * px + pz * pz > 0.36 || py < -0.3 || py > 2.1) continue;
      A1.set(ox, oy, oz); A2.set(ox + dx * (t + 0.5), oy + dy * (t + 0.5), oz + dz * (t + 0.5)); const b = this.app.hits.body(ag, BODY); if (segSeg(A1, A2, b.a, b.b) > b.r + 0.05) continue;
      bt = t; best = ag;
    }
    if (best) out.t = bt;
    return best;
  }

  // The glowing eyes sweep over people: those in the cone with a clear view freeze. Returns how many newly did.
  intimidate(ox, oy, oz, dx, dy, dz, cosCone, range) {
    const P = this.people, solids = this.app.solids, rng = this.rng;
    let n = 0;
    for (const ag of this.list) {
      if (ag.state === S.DOWN || ag.state === S.HELD || ag.state === S.ARRESTED || ag.victim || ag.custodian) continue;          /* a cuffed man, a hostage: they are already as still as they can be */
      const ex = ag.x - ox, ey = ag.y + 1.5 - oy, ez = ag.z - oz, d = Math.hypot(ex, ey, ez);
      if (d > range || d < 0.01) continue;
      if ((ex * dx + ey * dy + ez * dz) / d < cosCone) continue;
      if (ag.state === S.FROZEN) { ag.t = Math.max(ag.t, 1.5); continue; }
      if (solids.raycast(ox, oy, oz, ex / d, ey / d, ez / d, d - 0.4, this._ray || (this._ray = {}))) continue;
      ag.state = S.FROZEN; ag.t = 2.5 + rng() * 3; ag.speed = 0; ag.filming = false; ag.crossing = false;
      ag.fx = ox; ag.fz = oz;
      const act = ag.brave < 0.3 ? 'cower' : ag.brave < 0.8 ? 'hands_up' : 'scared';
      P.play(ag.id, P.hasClip(ag.id, act) ? act : 'crouch_idle', 0.25);
      n++;
    }
    return n;
  }

  // The one person in his eyes: nearest to the line he looks along, with a clear view. A criminal a little off the line counts before a bystander on it.
  stareTarget(ox, oy, oz, dx, dy, dz, range, cam) {
    const c = [], cx = cam ? cam.x : ox, cy = cam ? cam.y : oy, cz = cam ? cam.z : oz; for (const ag of this.list) {
      if (ag.state === S.DOWN || ag.state === S.HELD || ag.state === S.ARRESTED || ag.victim || ag.custodian || ag.kind === 'cuffed' || ag.dead) continue;
      const ex = ag.x - ox, ey = ag.y + 1.4 - oy, ez = ag.z - oz, d = Math.hypot(ex, ey, ez); if (d > range || d < 0.6 || ex * dx + ey * dy + ez * dz < 0) continue; /* measured from where the player looks from, so it is the one under the dot */ const qx = ag.x - cx, qy = ag.y + 1.25 - cy, qz = ag.z - cz, cs = (qx * dx + qy * dy + qz * dz) / (Math.hypot(qx, qy, qz) || 1), bad = ag.kind === 'thug'; if (cs < (bad ? 0.955 : 0.985)) continue; c.push({ ag, d, k: Math.acos(Math.min(1, cs)) - (bad ? 0.14 : 0) + d * 0.0006 });
    }
    c.sort((a, b) => a.k - b.k); const r = this._ray || (this._ray = {});
    for (let i = 0; i < Math.min(4, c.length); i++) { const { ag, d } = c[i], ex = ag.x - ox, ey = ag.y + 1.4 - oy, ez = ag.z - oz; if (!this.app.solids.raycast(ox, oy, oz, ex / d, ey / d, ez / d, d - 0.4, r)) return ag; }
    return null;
  }
  freeze(ag, ox, oz) {
    if (![S.WALK, S.STAND, S.WATCH, S.FLEE, S.COWER, S.FROZEN].includes(ag.state)) return; const P = this.people; ag.dodge = null; ag.state = S.FROZEN; ag.t = 2.5 + this.rng() * 3; ag.speed = 0; ag.filming = false; ag.crossing = false; ag.fx = ox; ag.fz = oz;
    const act = ag.brave < 0.3 ? 'cower' : ag.brave < 0.8 ? 'hands_up' : 'scared'; P.play(ag.id, P.hasClip(ag.id, act) ? act : 'crouch_idle', 0.25);
  }
  count(x, z, r) { let n = 0; for (const ag of this.around(x, z, r)) if (!ag.kind && ag.state < 3) n++; return n; }
  uneasy(x, z, r) { let n = 0; for (const ag of this.around(x, z, r)) if (!ag.kind && (ag.state === S.WALK || ag.state === S.STAND) && !ag.crossing && n++ < 6) { ag.seen = 0; this._watch(ag, true); ag.act = 'idle_nervous'; ag.filming = false; this.people.play(ag.id, 'idle_nervous', 0.4); } }
  // He stares a criminal down: the people around read it. Those who like him give the two of them room, then film or cheer;
  // those who are not sure go quiet; those who fear him back away. Nobody is frightened of him for it.
  sideWith(thug, ox, oz) {
    const mood = this.app.rep.mood, good = mood === 'adored' || mood === 'liked'; let n = 0;
    for (const ag of this.around(thug.x, thug.z, 15)) {
      if (ag === thug || ag.kind || ag.victim || ag.crossing || (ag.state !== S.WALK && ag.state !== S.STAND && ag.state !== S.WATCH) || n > 9) continue; n++; const dx = ag.x - thug.x, dz = ag.z - thug.z, d = Math.hypot(dx, dz) || 1; ag.fx = thug.x; ag.fz = thug.z;
      if (mood === 'afraid' || mood === 'terrified') { this._flee(ag, 1, 0.2 + this.rng() * 0.6); continue; }
      if (d < 6 && this._aside(ag, dx / d, dz / d, false)) { ag.dodge.watch = true; ag.dodge.cheer = good; } else { ag.seen = 0; this._watch(ag, !good); }
    } void ox; void oz;
  }
  lineFor(thug) { const m = this.app.rep.mood; if (m !== 'adored' && m !== 'liked') return null; if (!this.around(thug.x, thug.z, 15).some(a => !a.kind && !a.victim)) return null; return ['"Ohhh, he is done."', '"He is just LOOKING at him. Look at his knees!"', '"Do not blink, do not blink, he blinked."', '"That is the look. My mother has that look."', '"Somebody film this. Is somebody filming this?"'][Math.floor(this.rng() * 5)]; }

  // What the people who saw an event do next.
  witnessed(e, w) {
    const rng = this.rng, P = this.people;
    const bad = e.type === 'civilian_hurt' || e.type === 'attack_police' || e.type === 'building_down' || (e.type === 'property' && e.method !== 'ram');
    const good = e.type === 'rescue' || (e.type === 'crime_stopped' && e.method === 'arrest'), mood = this.app.rep.mood, warm = mood === 'adored' || mood === 'liked';
    for (const id of w.ids) {
      const ag = this.byPerson.get(id);
      if (!ag || ag.state === S.FROZEN || ag.state === S.COWER) continue;
      // the arrested man was in this list too, and clapped at his own arrest. Nobody who is bound takes part in the crowd's opinion
      if (BOUND(ag) || ag.kind === 'cuffed') { if (bad && !e.minor && ag.kind === 'thug' && ag.state === S.SCRIPT) ag.spooked = true; continue; }
      const d = Math.hypot(ag.x - e.x, ag.z - e.z);
      if (bad && e.minor) {          /* one accident: those next to it back away, a few further off look round. Nobody else changes their day */
        if (ag.state === S.FLEE || ag.state === S.SCRIPT || ag.state === S.INDOOR) continue; if (d < 7) { ag.fx = e.x; ag.fz = e.z; this._flee(ag, 1, 0); } else if (d < 16 && rng() < 0.5) { ag.fx = e.x; ag.fz = e.z; this._watch(ag, true); ag.t = 3 + rng() * 3; } continue;
      }
      if (e.type === 'crime_stopped' && e.method === 'released') { if (d < 40 && !ag.hurt && (ag.state === S.WALK || ag.state === S.STAND || ag.state === S.WATCH)) { this._watch(ag, true); ag.t = 5 + rng() * 5; } continue; }
      if (bad) {
        if (!ag.hurt && d > 16 && ag.brave > 0.55 && rng() < 0.5 && ag.state !== S.FLEE) {
          // stays back and films it
          ag.prev = S.WALK; ag.state = S.WATCH; ag.t = 5 + rng() * 6; ag.act = 'film'; ag.filming = true; ag.speed = 0; ag.fleeAfter = true;
          P.play(ag.id, 'film', 0.3);
        } else { ag.fx = e.x; ag.fz = e.z; this._flee(ag, d < 25 ? 2 : 1, 0); }
      } else if (good && ag.state !== S.FLEE && ag.state !== S.INDOOR && !ag.hurt && !ag.kind) {
        if (!warm) {          /* they are glad it is over, and stay well back from him */
          const h = this.app.player.pos; if (Math.hypot(ag.x - h.x, ag.z - h.z) < 9) { ag.fx = h.x; ag.fz = h.z; this._flee(ag, 1, 0); } else if (rng() < 0.6) { this._watch(ag, true); ag.t = 4 + rng() * 5; } continue;
        }
        ag.prev = ag.state === S.STAND ? S.STAND : S.WALK; ag.state = S.WATCH; ag.t = 5 + rng() * 6; ag.speed = 0;
        const r = rng();
        ag.act = r < 0.35 ? 'film' : r < 0.6 ? 'cheer_a' : r < 0.8 ? 'clap' : 'cheer_c'; ag.filming = ag.act === 'film';
        P.play(ag.id, ag.act, 0.3);
      }
    }
  }

  // people near (x, z) who are not afraid cheer and clap
  cheer(x, z, r) {
    const mood = this.app.rep.mood; if (mood !== 'adored' && mood !== 'liked') return; this.app.audio?.cheer(x, 1.5, z, 1);
    const P = this.people, rng = this.rng;
    for (const ag of this.around(x, z, r)) {
      if (ag.state !== S.WATCH && ag.state !== S.STAND && ag.state !== S.WALK) continue;
      if (ag.kind || BOUND(ag) || ag.hurt || Math.hypot(ag.x - x, ag.z - z) > r || rng() < 0.35) continue;
      if (ag.state !== S.WATCH) { ag.prev = ag.state; ag.state = S.WATCH; ag.speed = 0; }
      ag.t = 4 + rng() * 5; ag.act = ['cheer_a', 'cheer_b', 'cheer_c', 'clap'][Math.floor(rng() * 4)]; ag.filming = false;
      P.play(ag.id, ag.act, 0.3);
    }
  }

  // grabbed by the collar
  hold(ag) {
    if (ag.state === S.DOWN) return false;
    ag.state = S.HELD; ag.speed = 0; ag.filming = false;
    this.people.play(ag.id, this.people.hasClip(ag.id, 'scared') ? 'scared' : 'idle_nervous', 0.12, { rate: 1.6 });
    return true;
  }
  carry(ag, x, y, z, yaw) { ag.x = x; ag.y = y; ag.z = z; ag.yaw = yaw; }
  release(ag) { if (ag.state !== S.HELD) return; if (ag.custody) this.app.custody.back(ag); else ag.state = S.WALK; }

  // knocked off balance by a blast, then runs
  stagger(ag, x, z) {
    if (ag.state === S.DOWN || ag.state === S.HELD || ag.state === S.ARRESTED) return;
    ag.fx = x; ag.fz = z;
    this.people.play(ag.id, 'hit', 0.08, { restart: true });
    ag.state = S.COWER; ag.t = 0.7;
  }

  // Something frightening happened at (x, z): people within the radius run from it; the nearest may drop and cower.
  // the street forgets: nobody runs, hides or films any more
  calm() { this._alarms.length = 0; for (const ag of this.list) { ag.seen = 0; ag.fleeAfter = false; if (ag.kind || (ag.state !== S.FLEE && ag.state !== S.COWER && ag.state !== S.WATCH && ag.state !== S.FROZEN)) continue; ag.filming = false; if (ag.b) { ag.state = S.WALK; ag.t = 8 + this.rng() * 10; this._gait(ag); } } }

  alarm(x, z, radius, level = 1) { if (this.app.mine?.hush(x, z)) return; this._alarms.push({ x, z, radius, level, k: 0, of: radius > 80 ? 10 : 1 });          /* a big one reaches hundreds of people: a tenth of them in each step, everybody within a sixth of a second */ this.app.traffic?.alarm(x, z, radius, level); }

  _nextTarget(ag) {
    // reached corner ag.to: go on round the block, or cross to the neighbouring block
    const rng = this.rng, b = ag.b, k = ag.to;
    const fleeing = ag.state === S.FLEE;
    const opts = [];
    // carry on round this block (either way when fleeing)
    opts.push({ b, to: (k + ag.dir + 4) % 4, dir: ag.dir, w: 3 });
    if (fleeing) opts.push({ b, to: (k - ag.dir + 4) % 4, dir: -ag.dir, w: 3 });
    // crossings from this corner: across the avenue (east or west) and across the street (north or south)
    const { ew, ns } = b.nb[k];
    if (ew) { const k2 = k === 1 ? 0 : k === 2 ? 3 : k === 0 ? 1 : 2; opts.push({ b: ew, arrive: k2, w: 1.1, axis: 0 }); }
    if (ns) { const k2 = k === 0 ? 3 : k === 1 ? 2 : k === 3 ? 0 : 1; opts.push({ b: ns, arrive: k2, w: 0.9, axis: 1 }); }
    let pick;
    const tmp = {};
    if (fleeing) {
      // the way that gets furthest from the danger
      let best = -1e9;
      for (const o of opts) {
        const c = this.corner(o.b, o.arrive !== undefined ? o.arrive : o.to, 0, tmp);
        const sc = Math.hypot(c.x - ag.fx, c.z - ag.fz) + rng() * 8;
        if (sc > best) { best = sc; pick = o; }
      }
    } else {
      let t = 0; for (const o of opts) t += o.w;
      let r = rng() * t;
      for (const o of opts) { r -= o.w; if (r <= 0) { pick = o; break; } }
      pick = pick || opts[0];
    }
    if (pick.arrive !== undefined) {
      // the signals: wait at the kerb for the walk light (nobody running for their life does)
      const T = this.app.traffic, axis = pick.axis;
      if (T && !fleeing && !T.net.walkOpen(T.net.nodeNear(ag.x, ag.z), axis, T._t)) {
        ag.state = S.STAND; ag.act = 'idle_look'; ag.speed = 0; ag.t = 60; ag.talk = false; ag.cross = { pick, axis, node: T.net.nodeNear(ag.x, ag.z), b };
        const q = this.corner(pick.b, pick.arrive, ag.lat, tmp); ag.want2 = Math.atan2(q.x - ag.x, q.z - ag.z); this.people.play(ag.id, rng() < 0.3 ? 'phone_text' : 'idle_look', 0.35); return;
      }
      // cross: walk to the matching corner of the other block, then choose a way round it
      ag.b = pick.b; ag.to = pick.arrive; ag.crossing = true;
      ag.dir = rng() < 0.5 ? 1 : -1;
      if (!fleeing) ag.lat = this._lat(ag.dir);
    } else {
      ag.b = pick.b; ag.to = pick.to;
      if (pick.dir !== ag.dir) { ag.dir = pick.dir; if (!fleeing) ag.lat = this._lat(ag.dir); }
      ag.crossing = false;
    }
    const c = this.corner(ag.b, ag.to, ag.lat, tmp);
    ag.tx = c.x; ag.tz = c.z;
  }

  update(dt) {
    if (dt <= 0) return;
    this._recycle(dt);
    const P = this.people, app = this.app, rng = this.rng, list = this.list;
    const hero = app.player, hx = hero.pos.x, hy = hero.pos.y, hz = hero.pos.z;
    // spatial grid for keeping apart
    const grid = this.grid, cell = this.cell;
    /* only who has stepped into another square is moved: all the lists anew sixty times a second had to be swept up again */
    const was = this._was || (this._was = []); let same = was.length === list.length; for (let i = 0; same && i < was.length; i++) same = was[i] === list[i];
    if (!same || grid.size > 4000) { grid.clear(); was.length = 0; for (const ag of list) { ag.gk = undefined; was.push(ag); } }
    for (const ag of list) {
      const key = Math.floor(ag.x / cell) * 4096 + Math.floor(ag.z / cell); if (ag.gk === key) continue;
      if (ag.gk !== undefined) { const o = grid.get(ag.gk), n = o ? o.indexOf(ag) : -1; if (n >= 0) { o[n] = o[o.length - 1]; o.pop(); } } ag.gk = key;
      let c = grid.get(key); if (!c) grid.set(key, c = []);
      c.push(ag);
    }
    const alarms = this._alarms;
    for (const ag of list) {
      if (ag.state === S.DOWN) { ag.x = P.px[ag.id]; ag.y = P.py[ag.id] - 0.9; ag.z = P.pz[ag.id]; if (ag.flung && !ag.hang) this._through(ag); if (!ag.dead && !ag.afloat) this._lying(ag, dt); continue; }
      if (ag.state === S.HELD) { P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); continue; }        // in his hand: no running from alarms
      if (ag.dodge && !this._yields(ag)) ag.dodge = null;
      if (ag.state === S.SCRIPT || ag.state === S.ARRESTED) { if (ag.fort) P.indoor[ag.id] = this.app.fort.F.model.lightAt(ag.x, ag.y + 0.5, ag.z); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); continue; }      // driven by a scenario (crimes, police)
      if (ag.despawnAt && this.app.time > ag.despawnAt && Math.hypot(hx - ag.x, hz - ag.z) > 60) { this._gone.push(ag); continue; }
      ag.t -= dt;
      // ---- alarms ----
      for (const al of alarms) {
        const d = Math.hypot(ag.x - al.x, ag.z - al.z);
        if (d > al.radius || al.of > 1 && (ag.id + al.k) % al.of) continue;
        ag.fx = al.x; ag.fz = al.z; ag.alarm = Math.max(ag.alarm, al.level);
        if (ag.shop && ag.state === S.INDOOR) { this._bolt(ag, al.level, d < al.radius * 0.3); continue; }
        if (ag.shop && ag.state === S.COWER) { ag.t = Math.max(ag.t, 5); continue; }
        const close = d < al.radius * 0.28;
        if (close && al.level >= 2 && rng() < 0.3 + (1 - ag.brave) * 0.3) this._cower(ag);
        else this._flee(ag, d < al.radius * 0.6 ? 2 : 1, d / 60 * (0.6 + rng() * 0.8));
      }
      const dxh = hx - ag.x, dzh = hz - ag.z, dh = Math.hypot(dxh, dzh);
      // he comes through a crowd: whoever stands in his way sees him coming and takes a step aside; when he stops, so do they
      if (ag.dodge) { if (this._yields(ag)) { this._step(ag, dt); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); continue; } ag.dodge = null; }
      if (dh < 7 && dh > 0.01 && hy - ag.y < 1.9 && hy - ag.y > -1.2 && this._yields(ag)) {
        const hv = this.app.player.vel, sp = Math.hypot(hv.x, hv.z), reach = Math.min(7, Math.max(1.9, 0.8 + sp * 0.62));
        if (sp > 0.5) { if (dh < reach) { const f = -(dxh * hv.x + dzh * hv.z) / sp, lat = (-dxh * hv.z + dzh * hv.x) / sp; if (f > -0.1 && Math.abs(lat) < 0.72) { const s = lat >= 0 ? 1 : -1; this._aside(ag, hv.z / sp * s, -hv.x / sp * s, sp > 4.5); } } }
        else if (dh < 0.42) this._aside(ag, -dxh / dh, -dzh / dh, false);
        if (ag.dodge) { P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); continue; }
      }
      const near = dh < 18 && hy - ag.y < 24;
      switch (ag.state) {
        case S.INDOOR: this._indoors(ag, dt); break;
        case S.WALK: {
          this._walk(ag, dt);
          // notice the hero close by and low: stop and watch
          if (near && ag.t < 0 && !ag.crossing) {
            ag.t = 0.4 + rng() * 0.8;
            this._notice(ag, dh);
          }
          break;
        }
        case S.STAND: {
          if (ag.cross) {
            ag.yaw = turn(ag.yaw, ag.want2, dt * 3); const T = app.traffic, w = ag.cross;
            if (T.net.walkOpen(w.node, w.axis, T._t)) {
              ag.cross = null; ag.state = S.WALK; ag.b = w.pick.b; ag.to = w.pick.arrive; ag.crossing = true; ag.dir = rng() < 0.5 ? 1 : -1; const q = this.corner(ag.b, ag.to, ag.lat, {}); ag.tx = q.x; ag.tz = q.z; ag.t = 5; this._gait(ag);
            } else if (P.finished(ag.id)) P.play(ag.id, 'idle_look', 0.4);
            break;
          }
          if (ag.t < 0) {
            ag.t = 4 + rng() * 9;
            ag.act = ag.talk ? TALK_ACTS[Math.floor(rng() * TALK_ACTS.length)] : pickW(rng, STAND_ACTS);
            P.play(ag.id, ag.act, 0.45);
          } else if (P.finished(ag.id)) P.play(ag.id, ag.talk ? 'listen' : 'idle_a', 0.4);
          if (near && ag.seen <= 0 && rng() < dt * 1.5) this._notice(ag, dh);
          ag.seen -= dt;
          break;
        }
        case S.WATCH: {
          // face him
          ag.yaw = turn(ag.yaw, Math.atan2(dxh, dzh), dt * 4);
          if (P.finished(ag.id) && ag.act === 'take_photo') { ag.act = 'film'; P.play(ag.id, 'film', 0.2); }
          if (dh > 30 || hy - ag.y > 45 || ag.t < 0) { ag.filming = false; if (ag.fleeAfter) { ag.fleeAfter = false; ag.fx = hx; ag.fz = hz; this._flee(ag, 1, 0); } else this._resume(ag); }
          break;
        }
        case S.FLEE: {
          this._walk(ag, dt);
          const d = Math.hypot(ag.x - ag.fx, ag.z - ag.fz);
          if (ag.t < 0 && d > 45) {
            if (ag.hurry > 1) { ag.hurry = 1; this._gait(ag, 1); ag.t = 2 + rng() * 4; }
            else { ag.alarm = 0; ag.state = S.WALK; ag.gait = 'walk_fast'; this._gait(ag); if (!ag.trail) ag.lat = this._lat(ag.dir); }
          }
          break;
        }
        case S.FROZEN: {
          const L = ag.look; ag.yaw = turn(ag.yaw, L ? Math.atan2(L.x - ag.x, L.z - ag.z) : Math.atan2(dxh, dzh), dt * 5);
          if (ag.knelt) { if (dh < 26 && hy - ag.y < 22 && app.saga?.rules) ag.t = Math.max(ag.t, 1.2); else if (ag.t < 0) { ag.knelt = false; ag.prev = ag.trail || ag.b ? S.WALK : S.STAND; this._resume(ag); } break; }          /* on their knees until he has gone */
          if (ag.t < 0 && L && !app.saga?.rules && this.app.rep.fear < 40) { ag.look = null; ag.filming = false; ag.prev = S.WALK; this._resume(ag); break; }
          if (ag.t < 0) { ag.look = null; ag.filming = false; ag.fx = hx; ag.fz = hz; this._flee(ag, ag.brave < 0.5 ? 2 : 1, 0); }
          break;
        }
        case S.COWER: {
          if (ag.t < 0 && ag.shop) { ag.state = S.INDOOR; ag.alarm = 0; ag.t = 4; if (!ag.clerk) this._bolt(ag, 1, false); else P.play(ag.id, 'idle_look', 0.5); break; }
          if (ag.t < 0) { ag.alarm = 0; this._flee(ag, 1, 0); }
          break;
        }
      }
      if (ag.kit) P.indoor[ag.id] = ag.kit + 1; else if (ag.shop || P.indoor[ag.id] > 0) { const v = ag.shop && this.app.shops._inside(ag.shop, ag.x, ag.y, ag.z) ? 1 : 0; P.indoor[ag.id] += Math.sign(v - P.indoor[ag.id]) * Math.min(Math.abs(v - P.indoor[ag.id]), dt * 5); }
      P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw);
    }
    { let n = 0; for (const al of alarms) if (++al.k < al.of) alarms[n++] = al; alarms.length = n; }
    if (this._gone.length) { for (const ag of this._gone) this.remove(ag); this._gone.length = 0; }
  }

  // He is close: what this person does depends on how the city feels about him.
  _notice(ag, dh) {
    const rng = this.rng, mood = this.app.rep ? this.app.rep.mood : 'adored'; if (ag.hurt) return;
    if (this.app.saga?.rules) { this.app.saga.meet(ag, dh); return; }
    if (mood === 'adored' || mood === 'liked') { if (rng() < (mood === 'adored' ? 0.6 : 0.35)) this._watch(ag); return; }
    const hero = this.app.player;
    if (mood === 'wary') {
      if (rng() < 0.25) this._watch(ag, true);
      else if (dh < 9) { ag.fx = hero.pos.x; ag.fz = hero.pos.z; this._flee(ag, 1, 0); }
      return;
    }
    // afraid or terrified: get away, or freeze where they stand
    ag.fx = hero.pos.x; ag.fz = hero.pos.z;
    if (mood === 'terrified' && dh < 10 && rng() < 0.4) { ag.state = S.FROZEN; ag.t = 3 + rng() * 3; ag.speed = 0; this.people.play(ag.id, ag.brave < 0.5 ? 'cower' : 'hands_up', 0.25); }
    else this._flee(ag, dh < 12 ? 2 : 1, 0);
  }

  _watch(ag, quiet = false) {
    const P = this.people, rng = this.rng; if (BOUND(ag) || ag.hurt) return;
    ag.prev = ag.state; ag.state = S.WATCH; ag.t = 6 + rng() * 14; ag.seen = 30;
    const r = rng();
    ag.act = quiet ? (r < 0.6 ? 'take_photo' : 'idle_nervous') : r < 0.42 ? 'take_photo' : r < 0.58 ? 'wave' : r < 0.7 ? 'cheer_a' : r < 0.78 ? 'clap' : r < 0.86 ? 'cheer_b' : 'idle_look';
    ag.filming = ag.act === 'take_photo'; ag.fleeAfter = false;
    P.play(ag.id, ag.act, 0.3, ag.act === 'take_photo' ? { time: 1.2 } : undefined);
    ag.speed = 0;
  }

  _resume(ag) {
    const P = this.people;
    if (ag.prev === S.STAND) { ag.state = S.STAND; ag.t = 3 + this.rng() * 5; P.play(ag.id, ag.talk ? 'listen' : 'idle_a', 0.4); }
    else { ag.state = S.WALK; ag.t = 8 + this.rng() * 10; this._gait(ag); }
  }

  _flee(ag, hurry, delay) {
    if (ag.state === S.FLEE && ag.hurry >= hurry) { ag.t = Math.max(ag.t, 4); return; }
    if (ag.state === S.COWER || ag.state === S.ARRESTED || ag.state === S.HELD || ag.state === S.DOWN) return;
    ag.cross = null;
    const wasStanding = ag.state === S.STAND || ag.state === S.WATCH;
    ag.state = S.FLEE; ag.hurry = hurry; ag.t = 5 + this.rng() * 5; ag.crossing = false;
    if (ag.trail) {                                          // in the park: whichever way along the path gets away
      const p = ag.trail.p, i = ag.ti, a = p[Math.max(0, Math.min(p.length - 1, i))], b = p[Math.max(0, Math.min(p.length - 1, i - ag.td))]; if (Math.hypot(b[0] - ag.fx, b[1] - ag.fz) > Math.hypot(a[0] - ag.fx, a[1] - ag.fz)) { ag.ti = Math.max(0, Math.min(p.length - 1, i - ag.td)); ag.td = -ag.td; } this._aimTrail(ag);
    } else if (wasStanding || true) {
      // join the walking line of this block, heading for the corner furthest from the danger
      const tmp = {};
      let best = -1e9, bk = 0;
      for (let k = 0; k < 4; k++) {
        const c = this.corner(ag.b, k, 0, tmp);
        // only the two corners at the ends of the side this person is on are sensible
        const along = Math.min(Math.abs(c.x - ag.x), Math.abs(c.z - ag.z));
        if (along > 6) continue;
        const sc = Math.hypot(c.x - ag.fx, c.z - ag.fz);
        if (sc > best) { best = sc; bk = k; }
      }
      ag.to = bk;
      ag.lat = (this.rng() - 0.5) * 2.4;
      const c = this.corner(ag.b, bk, ag.lat, tmp);
      ag.tx = c.x; ag.tz = c.z;
      // which way round is that?
      const prev = this.corner(ag.b, (bk + 3) % 4, ag.lat, {});
      const onPrevSide = Math.min(Math.abs(prev.x - ag.x), Math.abs(prev.z - ag.z)) < 6;
      ag.dir = onPrevSide ? 1 : -1;
    }
    this._gait(ag, hurry);
  }

  // In a shop: stands about until something frightens them, then out by the door, or down behind the counter.
  _indoors(ag, dt) {
    const P = this.people, sh = this.app.shops;
    if (!ag.leaving) { if (ag.t < 0) { ag.t = 5 + this.rng() * 9; P.play(ag.id, ag.clerk ? ['idle_a', 'idle_look', 'listen'][Math.floor(this.rng() * 3)] : pickW(this.rng, STAND_ACTS), 0.45); } else if (P.finished(ag.id)) P.play(ag.id, 'idle_a', 0.4); return; }
    const L = ag.leaving, q = L.path[0]; if (!q) { ag.leaving = null; if (L.stay) { ag.speed = 0; ag.t = 6 + this.rng() * 14; ag.hx = ag.x; ag.hz = ag.z; P.play(ag.id, 'idle_look', 0.4); return; } const was = ag.shop; ag.shop = null; if (was?.folk) { const i = was.folk.indexOf(ag); if (i >= 0) was.folk.splice(i, 1); } ag.state = S.WALK; ag.alarm = 0; if (L.calm) { this._nextTarget(ag); this._gait(ag, 0); } else this._flee(ag, 2, 0); return; }
    const dx = q[0] - ag.x, dz = q[1] - ag.z; if (Math.hypot(dx, dz) < 0.55 || (L.t += dt) > 9) { L.path.shift(); L.t = 0; return; }
    let side = this.app.props.steer(ag, Math.sin(ag.yaw), Math.cos(ag.yaw)); ag.yaw = turn(ag.yaw, Math.atan2(dx, dz) + Math.max(-1.1, Math.min(1.1, side)), dt * 7); ag.speed += (ag.want - ag.speed) * Math.min(1, dt * 4); ag.x += Math.sin(ag.yaw) * ag.speed * dt; ag.z += Math.cos(ag.yaw) * ag.speed * dt; void sh;
  }
  _bolt(ag, level, close) {
    if (ag.clerk || !ag.shop.door || (close && ag.brave < 0.35)) { if (level >= 2 || close) this._cower(ag); return; }
    if (ag.leaving) return; ag.leaving = { path: this.app.shops.doorOut(ag.shop), t: 0 }; this._gait(ag, 2);
  }

  _cower(ag) {
    const P = this.people; if (ag.state === S.ARRESTED || ag.state === S.HELD || ag.state === S.DOWN) return;
    if (ag.state === S.COWER) { ag.t = Math.max(ag.t, 5); return; }
    ag.state = S.COWER; ag.t = 7 + this.rng() * 8; ag.speed = 0;
    P.play(ag.id, P.hasClip(ag.id, 'cower') ? 'cower' : 'crouch_idle', 0.3);
  }

  _walk(ag, dt) {
    const rng = this.rng;
    let dx = ag.tx - ag.x, dz = ag.tz - ag.z;
    const dist = Math.hypot(dx, dz);
    if (dist < (ag.trail ? 1.4 : 0.7)) { if (ag.trail) this._along(ag); else this._nextTarget(ag); dx = ag.tx - ag.x; dz = ag.tz - ag.z; }
    let want = Math.atan2(dx, dz);
    // keep apart from the people just ahead
    const cell = this.cell, gx = Math.floor(ag.x / cell), gz = Math.floor(ag.z / cell);
    const fx = Math.sin(ag.yaw), fz = Math.cos(ag.yaw);
    let slow = 1, side = 0;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const c = this.grid.get((gx + ox) * 4096 + gz + oz);
      if (!c) continue;
      for (const o of c) {
        if (o === ag) continue;
        const rx = o.x - ag.x, rz = o.z - ag.z, d2 = rx * rx + rz * rz;
        if (d2 > 3.2 || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), ahead = (rx * fx + rz * fz) / d;
        if (ahead < 0.25) continue;
        const lateral = rx * fz - rz * fx;              // + means the other is to the right
        side += (lateral > 0 ? -1 : 1) * (1.8 - d) * 0.55;
        if (d < 0.8) slow = Math.min(slow, 0.35 + d * 0.5);
        // push apart if overlapping
        if (d < 0.5) { const k = Math.min((0.5 - d) * 0.5, dt * 0.35) / d; ag.x -= rx * k; ag.z -= rz * k; }          /* a drift inside the walk, never a jump */
      }
    }
    // round trees, shelters and whatever lies about
    if (this.app.props && !ag.crossing) side += this.app.props.steer(ag, fx, fz);
    want += Math.max(-0.9, Math.min(0.9, side));
    ag.yaw = turn(ag.yaw, want, dt * (ag.state === S.FLEE ? 5 : 3));
    const target = ag.want * slow;
    ag.speed += (target - ag.speed) * Math.min(1, dt * 3);
    const ox = ag.x, oz = ag.z; ag.x += Math.sin(ag.yaw) * ag.speed * dt; ag.z += Math.cos(ag.yaw) * ag.speed * dt;
    let gy = ag.trail?.y ? ag.trail.y(ag.x, ag.z) : this.foot(ag.x, ag.z, ag.y);
    if (gy < ag.y - 1.2 && !ag.crossing) { /* the edge of a deck: nobody walks off it */ ag.x = ox; ag.z = oz; gy = ag.y; ag.speed = 0; ag.yaw += dt * 4; }
    ag.y += (gy - ag.y) * Math.min(1, dt * 12);
    // feet follow the real speed
    const clip = this.people.c1[ag.id];
    if (clip && clip.speed > 0) this.people.rate1[ag.id] = Math.max(0.4, ag.speed / clip.speed);
  }
}

function turn(a, b, max) {
  let d = b - a;
  d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + Math.max(-max, Math.min(max, d));
}
