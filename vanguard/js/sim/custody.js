// CUSTODY: what happens to somebody from the moment Vanguard says stop. He drops the gun, puts his hands up, kneels and is
// cuffed, and stays exactly there until officers come for him: by car when there is a road, on foot when there is not. They walk him
// to the car, put him in the back and drive off. "Arrested" is a state of its own (crowd.js): nothing the crowd does can reach him.
import * as THREE from 'three/webgpu';
import { PSTATE as S } from './crowd.js';
import { EV } from '../core/events.js';
import { findWay } from './footpath.js';

const V = () => new THREE.Vector3(), A = V(), B = V(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = V().set(1, 1, 1), UP = V().set(0, 1, 0);
const pick = a => a[Math.floor(Math.random() * a.length)], turnTo = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); };
const LINES = {
  scared: ['"Okay! Okay! Please, just do not lift me up!"', '"I put it down! I put it down!"', '"Do not look at me like that. Please."'],
  angry: ['"You think this changes anything?"', '"Real brave, when nothing can hurt you."', '"Take a good look. I will be out by Friday."'],
  begging: ['"I have two kids. Please. I was never going to shoot."', '"Let me go and you will never see me again, I swear."', '"Please, man. I needed the money."'],
  silent: null,
};
const THANKS = { warm: ['"Thank you. Oh, thank you. I thought that was it."', '"I am all right. I am all right. Thank you."', '"You came. I cannot believe you came."'], cold: ['"Thank... thank you. Can I go now?"', '"I am fine. Please, I just want to go home."'] };
const POSE = { scared: 'cuffed_plead', begging: 'cuffed_plead', angry: 'cuffed_glare', silent: 'cuffed_down' };

export class Custody {
  constructor(app) {
    this.app = app; this.men = []; this.calls = []; this.riders = []; this.dropped = []; this.log = [];
    // two bracelets and the link between them
    const ring = s => new THREE.TorusGeometry(0.036, 0.007, 6, 14).rotateY(Math.PI / 2).translate(s * 0.045, 0, 0), parts = [ring(-1), ring(1), new THREE.BoxGeometry(0.05, 0.008, 0.008)], pos = [], nor = [], idx = []; let b = 0;
    for (const g of parts) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(i + b); b += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    this.cuffs = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xc6cace, roughness: 0.25, metalness: 0.95 }), 12); this.cuffs.count = 0; this.cuffs.frustumCulled = false; this.cuffs.name = 'handcuffs'; app.gfx.scene.add(this.cuffs);
  }
  of(ag) { return ag.custody || null; }
  busy(c) { return this.men.some(m => m.c === c); }

  // ---------------------------------------------------------------- the arrest

  // Vanguard takes him: gun down, hands up, knees, cuffs
  arrest(c, th) {
    const app = this.app, ag = th.ag, P = app.people; let m = ag.custody; if (!m) m = this._add(c, th);
    m.hero = true; if (th.armed) this._drop(ag); th.armed = false; th.mode = 'cuffing'; ag.speed = 0; ag.filming = false; ag.dodge = null;
    if (ag.state === S.DOWN) { ag.lie = 1e9; m.stage = 'floor'; m.t = 0; app.hero.once(app.hero.first('grab_one_hand', 'present'), 0.12); this._cuff(m); return m; }
    ag.state = S.ARRESTED; m.stage = m.stage === 'yield' ? 'kneel' : 'hands'; m.t = 0; if (m.stage === 'hands') P.play(ag.id, 'hands_up', 0.14);
    // now and then one of them tries it, before the cuffs are on
    m.bolt = m.stage === 'hands' && !c.easy && ag.brave > 0.5 && app.rep.dread < 50 && Math.random() < 0.14; return m;
  }
  // he has given up, or lies there knocked out: nobody has cuffed him, but he is going nowhere
  keep(c, th) { const ag = th.ag; if (ag.custody || ag.dead) return ag.custody; const m = this._add(c, th); if (th.armed) this._drop(ag); th.armed = false; if (ag.state === S.DOWN) { m.stage = 'floor'; ag.lie = 1e9; } else { ag.state = S.ARRESTED; m.stage = 'yield'; ag.speed = 0; this.app.people.play(ag.id, 'kneel_arrest', 0.4); } return m; }
  _add(c, th) {
    const ag = th.ag, app = this.app, f = app.rep.dread, r = Math.random(), m = { c, th, ag, stage: 'hands', t: 0, cuffed: false, react: f > 55 ? (r < 0.55 ? 'scared' : r < 0.85 ? 'begging' : 'silent') : ag.brave > 0.7 ? (r < 0.75 ? 'angry' : 'silent') : r < 0.3 ? 'scared' : r < 0.6 ? 'begging' : r < 0.8 ? 'silent' : 'angry' };
    ag.custody = m; ag.victim = false; ag.despawnAt = 0; this.men.push(m); let k = this.calls.find(q => q.c === c); if (!k) this.calls.push(k = { c, state: 'call', t: 0, tries: 0, men: [], officers: [], unit: null, wait: 4 + Math.random() * 3 }); k.men.push(m); m.call = k; return m;
  }
  _drop(ag) { const g = this.app.people.jointPos(ag.id, 'hand_r', A); this.dropped.push({ x: g.x + Math.sin(ag.yaw) * 0.1, y: g.y, z: g.z + Math.cos(ag.yaw) * 0.1, vy: 0.4, yaw: ag.yaw + 1.1, t: 0, gun: ag.holds?.id }); }
  _cuff(m) {
    const ag = m.ag, app = this.app; m.cuffed = true; m.stage = ag.state === S.DOWN ? 'floor' : 'cuffed'; m.t = 0; m.th.mode = 'arrested'; ag.kind = 'cuffed'; if (ag.state !== S.DOWN) this._pose(m, 0.35); app.audio?.play('hit_metal', ag.x, ag.y + 0.6, ag.z, { gain: 0.22, ref: 3, rate: 2.2 });
    const L = LINES[m.react]; if (L && ag.state !== S.DOWN) app.hud?.toast('Suspect', pick(L), 'radio'); if (m.hero) app.crimes.settle(m.c);
  }
  _pose(m, fade = 0.4) { const P = this.app.people; P.play(m.ag.id, m.cuffed ? POSE[m.react] : 'kneel_arrest', fade, { rate: m.cuffed ? (POSE[m.react] === 'cuffed_plead' ? 0.42 : 0.25) : 1 }); }

  // hurt, held, dropped again or back on his feet: whatever it was, he ends up kneeling where he is (crowd.js, powers.js)
  back(ag) { const m = ag.custody; ag.state = S.ARRESTED; ag.speed = 0; ag.filming = false; ag.dodge = null; m.stage = m.cuffed ? 'cuffed' : 'yield'; m.t = 0; m.way = null; this._pose(m, 0.35); this._undone(m, 'surrender'); }
  // something came between him and the cuffs: he has still given up, and the crime must not wait for ever
  _undone(m, mode) { if (m.cuffed || m.th.mode !== 'cuffing') return; m.th.mode = mode; m.reach = false; this.app.crimes.settle(m.c); }

  // the nearest man he could let go
  near(r = 2.6) { const p = this.app.player.pos; let best = null, bd = r; for (const m of this.men) { if (!m.cuffed || !['cuffed', 'walk'].includes(m.stage)) continue; const d = Math.hypot(m.ag.x - p.x, m.ag.z - p.z); if (d < bd && Math.abs(m.ag.y - p.y) < 2) { bd = d; best = m; } } return best; }
  release(m) {
    const app = this.app, ag = m.ag; this._forget(m); m.th.mode = 'gone'; ag.custody = null; ag.kind = 'thug'; app.hero.once(app.hero.first('grab_one_hand', 'present'), 0.12);
    app.hud?.toast('Suspect', pick(['"You... you mean it?"', '"I will not forget this. I swear."', '"You will not see me again."']), 'radio');
    app.rep.report({ type: EV.CRIME_STOPPED, x: ag.x, y: ag.y + 0.5, z: ag.z, method: 'released', victim: ag, detail: { kind: m.c.kind, place: m.c.place, crime: m.c.id } });
    ag.state = S.WALK; ag.fx = app.player.pos.x; ag.fz = app.player.pos.z; app.crowd._flee(ag, 1, 0); ag.despawnAt = app.time + 25;
  }
  _forget(m) { for (const l of [this.men, m.call.men]) { const i = l.indexOf(m); if (i >= 0) l.splice(i, 1); } }

  // ---------------------------------------------------------------- every step

  step(dt) {
    const app = this.app, P = app.people, hp = app.player.pos, input = app.input;
    for (const g of this.dropped) { g.t += dt; if (!g.down) { g.vy -= 9.8 * dt; g.y += g.vy * dt; const f = app.solids.groundAt(g.x, g.z) + 0.02; if (g.y <= f) { g.y = f; g.down = true; app.audio?.play('hit_metal', g.x, g.y, g.z, { gain: 0.3, ref: 3, rate: 1.6 }); } } }
    if (this.dropped.length && (this.dropped[0].t > 90 || this.dropped.length > 10)) this.dropped.shift();
    // held down beside a cuffed man: the cuffs come off
    const n = !app.crimes.target() && !app.powers.held && this.near(); this.freeT = n && input.down('arrest') && n.t > 1 ? (this.freeT || 0) + dt : 0; if (this.freeT > 0.8) { this.freeT = 0; this.release(n); }
    for (let i = this.men.length - 1; i >= 0; i--) {
      const m = this.men[i], ag = m.ag; m.t += dt;
      if (ag.dead) { m.th.mode = 'down'; this._forget(m); ag.custody = null; if (m.cuffed) app.hud?.toast('Police radio', 'Suspect is dead. He was in handcuffs.', 'radio'); continue; }
      if (ag.state === S.HELD) { m.way = null; m.taken = true; continue; }
      if (ag.state === S.DOWN) { if (m.stage !== 'floor') { m.stage = 'floor'; m.way = null; ag.lie = Math.min(ag.lie, 6); } this._undone(m, 'out'); continue; }
      if (ag.state !== S.ARRESTED) { this.back(ag); }
      if (m.stage === 'hands' && m.t > 0.6) { if (m.bolt) { this._forget(m); ag.custody = null; app.crimes._bolts(m.c, m.th); continue; } m.stage = 'kneel'; m.t = 0; P.play(ag.id, 'kneel_arrest', 0.4); }
      else if (m.stage === 'kneel' && m.t > 0.55) {
        const d = Math.hypot(hp.x - ag.x, hp.z - ag.z); if (d > 6) { m.stage = 'yield'; m.th.mode = 'surrender'; m.t = 0; app.crimes.settle(m.c); }          /* he left before the cuffs were on */
        else if (!m.reach) { m.reach = true; app.hero.once(app.hero.first('grab_one_hand', 'present'), 0.12); } else if (m.t > 1) this._cuff(m);
      }
      // the angry ones follow him with their eyes
      if (m.stage === 'cuffed' && m.react !== 'silent' && Math.hypot(hp.x - ag.x, hp.z - ag.z) < 14) ag.yaw = turnTo(ag.yaw, Math.atan2(hp.x - ag.x, hp.z - ag.z), dt * 0.7);
    }
    for (let i = this.calls.length - 1; i >= 0; i--) if (this._call(this.calls[i], dt)) this.calls.splice(i, 1);
    for (let i = this.riders.length - 1; i >= 0; i--) if (this.riders[i].c.dead) { P.despawn(this.riders[i].id); this.riders.splice(i, 1); }
  }

  // ---------------------------------------------------------------- the officers

  _note(k, s) { k.state = s; k.t = 0; this.log.push([+this.app.time.toFixed(1), k.c.id, s]); if (this.log.length > 60) this.log.shift(); }
  _call(k, dt) {
    const app = this.app, F = app.forces, T = app.traffic; k.t += dt; k.officers = k.officers.filter(o => this._alive(o));
    const u = k.unit; if (u && (u.c.dead || u.c.mode !== 5 || !u.c.occ || u.c.burnT >= 0)) { k.unit = null; if (!['call', 'leave'].includes(k.state) && k.men.length) { this._note(k, 'call'); k.wait = 9; } }
    if (!k.men.length && !['ride', 'off'].includes(k.state)) return this._home(k);
    const w = k.men[0]; if (w) { k.x = w.ag.x; k.y = w.ag.y; k.z = w.ag.z; }
    if (k.state === 'call') {
      if (k.c.state === 'active' || k.t < k.wait || w.ag.state === S.HELD) return false; if (k.officers.length) { this._note(k, 'walkin'); return false; }
      if (k.y > app.solids.groundAt(k.x, k.z) + 2.5 || app.solids.boxAt(k.x, k.y + 1, k.z)) { if (!k.told) { k.told = true; app.hud?.toast('Police radio', 'We cannot get up there. Bring him down to the street.', 'radio'); } k.t = k.wait - 3; return false; }
      k.goal = { x: k.x, y: k.y, z: k.z }; k.unit = k.tries++ < 5 ? F.pickup(k.goal) : null; if (k.unit) { this._note(k, 'drive'); app.hud?.toast('Police radio', `Unit on the way to ${k.c.place} for ${k.men.length > 1 ? 'the suspects' : 'the suspect'}.`, 'radio'); }
      else if (k.tries >= 5) { if (this._onFoot(k)) { this._note(k, 'walkin'); app.hud?.toast('Police radio', `No way through by car. Officers coming on foot to ${k.c.place}.`, 'radio'); } else k.t = k.wait - 2; } else k.t = k.wait - 1;
      return false;
    }
    if (k.state === 'drive') {
      const c = k.unit.c, d = Math.hypot(c.x - k.x, c.z - k.z); k.goal.x = k.x; k.goal.z = k.z; if (k.unit.mode === 'stand' || (k.t > 45 && c.v < 1 && d < 120)) { k.unit.mode = 'stand'; c.v = 0; if (d > 130) { k.unit.mode = 'come'; k.unit.path = F._route(c.x, c.z, k.goal) || k.unit.path; k.t = 0; return false; } if (k.t < 0.6) return false; this._out(k); this._note(k, 'walkin'); }
      else if (k.t > 80) { k.unit.mode = 'leave'; F._away(k.unit); k.unit = null; k.tries = 9; this._note(k, 'call'); k.wait = 0; }
      return false;
    }
    if (k.state === 'walkin') {
      if (!k.officers.length) { this._note(k, 'call'); k.wait = 12; return false; }
      let ready = true; k.officers.forEach((o, i) => { const m = k.men[Math.min(i, k.men.length - 1)], ag = m.ag, a = ag.yaw + Math.PI + (i >= k.men.length ? 0.9 : -0.35), r = 0.72, d = Math.hypot(ag.x - o.x, ag.z - o.z); o.m = m;
        if (ag.state === S.HELD) { ready = false; if (d > 7) this._walk(o, ag.x, ag.z, 1, dt, 5); else this._idle(o, ag, dt); return; }
        if (this._walk(o, ag.x + Math.sin(a) * r, ag.z + Math.cos(a) * r, d > 14 ? 1 : 0, dt, 0.35)) this._idle(o, ag, dt, 'present'); else ready = false; });
      for (const m of k.men) { const ag = m.ag; if (!k.officers.some(o => Math.hypot(o.x - ag.x, o.z - ag.z) < 1.3)) { if (k.officers.length >= k.men.length) ready = false; continue; } if (ag.state === S.DOWN) { ag.lie = Math.min(ag.lie, 0.4); ready = false; } else if (ag.state === S.ARRESTED && !m.cuffed && m.stage !== 'kneel' && m.stage !== 'hands') { ready = false; if ((m.by = (m.by || 0) + dt) > 1) this._cuff(m); } else if (ag.state !== S.ARRESTED) ready = false; }
      if (ready && k.men.every(m => m.cuffed)) { k.up = (k.up || 0) + dt; if (k.up > 0.7) { k.up = 0; k.men.forEach(m => { m.stage = 'walk'; m.t = 0; m.way = null; app.people.play(m.ag.id, 'cuffed_stand', 0.8, { rate: 0.25 }); }); this.dropped = this.dropped.filter(g => Math.hypot(g.x - k.x, g.z - k.z) > 5); this._note(k, 'lead'); } } else k.up = 0;
      return false;
    }
    if (k.state === 'lead') {
      if (!k.officers.length) { for (const m of k.men) this.back(m.ag); this._note(k, 'call'); k.wait = 12; return false; }
      if (k.men.some(m => m.stage !== 'walk' || m.ag.state !== S.ARRESTED)) { for (const m of k.men) if (m.stage === 'walk') { m.way = null; app.people.play(m.ag.id, 'cuffed_stand', 0.3, { rate: 0.25 }); m.stage = 'cuffed'; } this._note(k, 'walkin'); return false; }
      if (k.t < 0.9) return false; const c = k.unit?.c; if (!c && !k.exit) k.exit = this._exit(k);
      let all = true; k.men.forEach((m, i) => {
        const ag = m.ag, s = i ? -1 : 1; let x, z; if (c) { A.set(s * (c.hw + 0.55), 0, -0.75).applyQuaternion(c.q); x = c.x + A.x; z = c.z + A.z; } else { x = k.exit.x + i * 1.2; z = k.exit.z; }
        const there = !!m.seat || this._walk(ag, x, z, 0, dt, 0.4, 'cuffed_walk'); if (!there) all = false; else if (c && !m.seat) this._board(k, m, s);
        k.officers.forEach((o, j) => { if (o.m !== m && k.men.length > 1) return; if (o.boarded) return; const e = j === i || k.men.length > 1 ? -0.5 : 0.62, b = j === i || k.men.length > 1 ? -0.35 : -0.75, fx = Math.sin(ag.yaw), fz = Math.cos(ag.yaw), ox = ag.x + fx * b + fz * e, oz = ag.z + fz * b - fx * e; const near = Math.hypot(ox - o.x, oz - o.z); if (m.seat || there) return this._idle(o, ag, dt); if (near < 0.9) { o.x += (ox - o.x) * Math.min(1, dt * 6); o.z += (oz - o.z) * Math.min(1, dt * 6); o.y = app.solids.groundAt(o.x, o.z); o.yaw = turnTo(o.yaw, ag.yaw, dt * 6); this._clip(o, 'walk', 1.25); } else this._walk(o, ox, oz, near > 5 ? 1 : 0, dt, 0.3); });
      });
      if (c ? k.men.every(m => m.seat && m.seat.t >= 1) : false) { this._note(k, 'board'); return false; }
      if (c) for (const m of k.men) if (m.seat) this._sitting(k, m, dt);
      if (!c && all) { const seen = k.men.some(m => T._seen({ x: m.ag.x, z: m.ag.z }, 260)) || Math.hypot(hp0(app).x - k.x, hp0(app).z - k.z) < 60; if (!seen) { for (const m of k.men.slice()) { this._forget(m); m.ag.custody = null; app.crowd.remove(m.ag); } for (const o of k.officers) app.crowd.remove(o); k.officers.length = 0; this._done(k); return true; } k.exit = this._exit(k); }
      if (k.t > 90 && !k.men.some(m => m.seat)) { for (const m of k.men) m.way = null; k.t = 1; }
      return false;
    }
    if (k.state === 'board') {          /* the men are in: their officers follow, one in the front, one beside them */
      const c = k.unit?.c; if (!c) return false; for (const m of k.men.slice()) { this._ride(m.ag, c, m.seat.s, -1.27, m); this._forget(m); m.ag.custody = null; app.crowd.remove(m.ag); } this._note(k, 'ride'); return false;
    }
    if (k.state === 'ride') {
      const c = k.unit?.c; if (!c) return this._home(k); let all = true; k.officers.forEach((o, i) => { const s = i ? 1 : -1, zz = i ? -1.27 : -0.42, two = this.riders.filter(r => r.c === c && r.z === -1.27).length > 1; A.set(s * (c.hw + 0.55), 0, zz + 0.45).applyQuaternion(c.q); if (o.seat) { this._sitting(k, o, dt, zz, s); if (o.seat.t < 1) all = false; return; } all = false; if (this._walk(o, c.x + A.x, c.z + A.z, 0, dt, 0.45)) { o.seat = { t: 0, s, x: o.x, y: o.y, z: o.z }; o.ag = o; app.audio?.play('door_car', o.x, 1, o.z, { gain: 0.7, ref: 6 }); app.people.play(o.id, 'sit', 0.7); } void two; });
      if (all || k.t > 25) { k.officers.forEach((o, i) => { if (o.seat && !(i && this.riders.filter(r => r.c === c && r.x > 0 && r.z === -1.27).length)) this._ride(o, c, o.seat.s, i ? -1.27 : -0.42); app.crowd.remove(o); }); k.officers.length = 0; k.unit.mode = 'leave'; k.unit.t = 0; k.unit.c.siren = false; F._away(k.unit); app.hud?.toast('Police radio', 'Suspect is in the car. We will take him from here.', 'radio'); this._note(k, 'off'); }
      return false;
    }
    if (k.state === 'off') { if (!k.said) { k.said = true; this._done(k); } return !k.unit || k.t > 5; }
    return false;
  }
  _done(k) { this.closed = (this.closed || 0) + 1; k.c.taken = true; }
  // nobody left to fetch: the officers walk back and go
  _home(k) { const F = this.app.forces; for (const o of k.officers) { o.custodian = false; o.state = S.WALK; o.fx = k.x || o.x; o.fz = k.z || o.z; this.app.crowd._gait(o); o.despawnAt = this.app.time + 12; } k.officers.length = 0; if (k.unit && !k.unit.c.dead) { k.unit.mode = 'leave'; k.unit.t = 0; k.unit.c.siren = false; F._away(k.unit); } return true; }
  _alive(o) { return o.state === S.SCRIPT && !o.dead && this.app.crowd.byPerson.get(o.id) === o; }

  _officer(x, z, yaw) { const app = this.app, L = app.escalation.chars.police; if (!L.length) return null; const o = app.crowd._add(0, x, z, yaw, S.SCRIPT, { act: 'idle_look', char: pick(L) }); if (!o) return null; o.kind = 'police'; o.custodian = true; o.brave = 0.6 + Math.random() * 0.4; app.people.play(o.id, 'idle_look', 0); return o; }
  _out(k) { const c = k.unit.c; for (const s of [-1, 1]) { A.set(s * (c.hw + 0.5), 0, s < 0 ? 0.1 : -0.9).applyQuaternion(c.q); const o = this._officer(c.x + A.x, c.z + A.z, c.yaw + s * Math.PI / 2); if (o) k.officers.push(o); } this.app.audio?.play('door_car', c.x, 1, c.z, { gain: 0.7, ref: 6 }); }
  // no road to him: two of them walk in from somewhere he is not looking
  _onFoot(k) {
    const app = this.app; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, r = 34 + Math.random() * 34, x = k.x + Math.sin(a) * r, z = k.z + Math.cos(a) * r; if (app.solids.boxAt(x, app.solids.groundAt(x, z) + 1, z) || app.traffic._seen({ x, z }, 260)) continue; const way = findWay(app, x, z, k.x, k.z); if (!way) continue;
      for (const s of [0, 1]) { const o = this._officer(x + s * 0.9, z + s * 0.4, a + Math.PI); if (o) k.officers.push(o); } return k.officers.length > 0; } return false;
  }
  _exit(k) { const app = this.app, hp = app.player.pos; let best = null, bs = -1e9; for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, r = 40 + Math.random() * 25, x = k.x + Math.sin(a) * r, z = k.z + Math.cos(a) * r; if (app.solids.boxAt(x, app.solids.groundAt(x, z) + 1, z)) continue; const s = Math.hypot(x - hp.x, z - hp.z) + (app.solids.clear(hp.x, hp.y + 1.6, hp.z, x, 1.6, z) ? 0 : 70); if (s > bs && findWay(app, k.x, k.z, x, z)) { bs = s; best = { x, z }; } } return best || { x: k.x + 30, z: k.z }; }

  // ---------------------------------------------------------------- walking and sitting

  _clip(o, name, v) { const P = this.app.people, c = P.clip(o.id, name) || P.clip(o.id, 'walk'); P.play(o.id, c.name, 0.25, { rate: c.speed > 0 ? v / c.speed : 1 }); }
  _idle(o, at, dt, act = 'idle_look') { o.yaw = turnTo(o.yaw, Math.atan2(at.x - o.x, at.z - o.z), dt * 6); o.way = null; this.app.people.play(o.id, act, 0.3); }
  // one step towards (x, z) round whatever is in the way; true when there
  _walk(o, x, z, run, dt, stop, clip) {
    const app = this.app, d = Math.hypot(x - o.x, z - o.z); if (d < stop) { o.way = null; return true; }
    if (!o.way || Math.hypot(o.way.x - x, o.way.z - z) > 1.2 || (o.way.t += dt) > 6) { const p = findWay(app, o.x, o.z, x, z) || [{ x, z }]; o.way = { p, x, z, t: 0 }; }
    let q = o.way.p[0]; while (o.way.p.length > 1 && Math.hypot(q.x - o.x, q.z - o.z) < 0.45) { o.way.p.shift(); q = o.way.p[0]; }
    const e = Math.hypot(q.x - o.x, q.z - o.z) || 1, v = clip ? 1.4 : run ? 3.6 : 1.55, l = Math.min(e, v * dt); o.yaw = turnTo(o.yaw, Math.atan2(q.x - o.x, q.z - o.z), dt * 8); o.x += (q.x - o.x) / e * l; o.z += (q.z - o.z) / e * l; const g = app.solids.groundAt(o.x, o.z); o.y += (g - o.y) * Math.min(1, dt * 12);
    this._clip(o, clip || (run ? 'jog' : 'walk'), v); return false;
  }
  _board(k, m, s) { const ag = m.ag, app = this.app; m.seat = { t: 0, s, x: ag.x, y: ag.y, z: ag.z }; app.audio?.play('door_car', ag.x, 1, ag.z, { gain: 0.7, ref: 6 }); app.people.play(ag.id, 'cuffed_sit', 0.75); }
  // down and into the seat
  _sitting(k, m, dt, zz = -1.27, side) { const ag = m.ag, c = k.unit.c, e = m.seat, P = this.app.people; e.t = Math.min(1, e.t + dt / 1.1); const u = e.t * e.t * (3 - 2 * e.t), h = c.t.info.driver_head; A.set((side ?? e.s) * Math.abs(h[0]), 0, zz).applyQuaternion(c.q); ag.x = e.x + (c.x + A.x - e.x) * u; ag.z = e.z + (c.z + A.z - e.z) * u; ag.y = e.y + (c.y - 0.02 - e.y) * u; ag.yaw = turnTo(ag.yaw, c.yaw, dt * 5); void P; }
  // from now on he is part of the car
  _ride(ag, c, s, z, m) { const P = this.app.people, id = P.spawn(P.char[ag.id], ag.x, ag.y, ag.z, c.yaw, P.scale[ag.id]); if (id < 0) return; P.play(id, m ? 'cuffed_sit' : 'sit', 0); this.riders.push({ id, c, x: s * Math.abs(c.t.info.driver_head[0]), z }); }

  frame() {
    const app = this.app, P = app.people, D = app.traffic.V.data; let n = 0;
    for (const r of this.riders) { const c = r.c; if (c.dead) continue; const k = c.id * 64; if (!r.off) { P.jointPos(r.id, 'head', B); const y = B.y - P.py[r.id]; if (y > 0.4 && y < 1.36) r.off = [y, (B.x - P.px[r.id]) * Math.sin(P.yaw[r.id]) + (B.z - P.pz[r.id]) * Math.cos(P.yaw[r.id])]; }
      const o = r.off || [1.1, 0]; Q.set(D[k + 4], D[k + 5], D[k + 6], D[k + 7]); A.set(r.x, c.t.info.driver_head[1] - 0.06, r.z).applyQuaternion(Q); P.place(r.id, D[k] + A.x - Math.sin(c.yaw) * o[1], D[k + 1] + A.y - o[0], D[k + 2] + A.z - Math.cos(c.yaw) * o[1], c.yaw); }
    for (const m of this.men) { if (!m.cuffed || n >= 12 || m.ag.state === S.DOWN || P.hidden[m.ag.id]) continue; P.jointPos(m.ag.id, 'hand_l', A); P.jointPos(m.ag.id, 'hand_r', B); if (A.distanceTo(B) > 0.4) continue; A.add(B).multiplyScalar(0.5); this.cuffs.setMatrixAt(n++, M.compose(A, Q.setFromAxisAngle(UP, m.ag.yaw), ONE)); }
    this.cuffs.count = n; this.cuffs.instanceMatrix.needsUpdate = true;
  }

  // the person he saved: hands come down, breath comes back
  thank(v, i) { const app = this.app, cold = app.rep.mood === 'afraid' || app.rep.mood === 'terrified'; v.victim = false; v.state = S.WATCH; v.prev = S.WALK; v.filming = false; v.speed = 0; v.t = cold ? 3 : 7; v.act = cold ? 'idle_nervous' : 'nod'; app.people.play(v.id, v.act, 0.5); if (!i) app.hud?.toast('Victim', pick(cold ? THANKS.cold : THANKS.warm), 'radio'); }
}
const hp0 = app => app.player.pos;
