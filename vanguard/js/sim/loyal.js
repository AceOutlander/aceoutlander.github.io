// Whoever works for him cannot die. A blow, a fall, a bullet, a car, a wall coming down: it dazes them. They lie for three to five
// seconds, get up, say something dry and go back to their place. Thrown far off or into the sea, they are back after a minute.
// Thrown at the sun, they slip out and are home a few seconds later with a smoking jacket. None of it costs him love or counts
// as a crime; who is hit often gets grumpy and asks for a raise, and never leaves for it.
const pick = L => L[Math.floor(Math.random() * L.length)];
const SAY = {
  his: ['Good morning to you too, sir.', 'Noted, sir.', 'That goes in the report, sir.', 'The floor is clean, sir. I checked.', 'Was that my performance review, sir?', 'Still employed, I assume.', 'I will walk it off, sir.', 'Duly dazed, sir.', 'A memo would have done, sir.', 'Always a pleasure, sir.'],
  other: ['Fine. I am fine.', 'That goes on the invoice.', 'Hazard pay. We talked about hazard pay.', 'Somebody will hear about this.', 'I have had worse Mondays.', 'Back to work, then.'],
  far: ['You could have just called, sir.', 'Long walk back. Lovely view, though.', 'I took the scenic route, sir.', 'My shoes were not made for that, sir.'],
  sea: ['The water is cold, sir. For your information.', 'I will need a new jacket. Salt water.', 'I swam, sir. In these shoes.'],
  sun: ['The jacket was new, sir.', 'Too warm for my taste, sir.', 'I would rather not do that again, sir.', 'Sunscreen would not have helped, sir.'],
  raise: ['That is the fourth time this week, sir. I would like to talk about my wage. Open Crew to answer.', 'I have counted the bruises, sir. They add up to a raise. Open Crew to answer.'],
};

const STAND = ['idle_a', 'idle_b', 'idle_look', 'idle_look_b', 'at_ease', 'talk_a', 'talk_b', 'listen'], SALUTE = ['guard', 'security', 'pilot', 'trainer', 'armorer'];
export class Loyal {
  constructor(app) { this.app = app; this.busy = []; this.out = []; this.t = 0; }
  is(ag) { return !!ag && ag.kind === 'staff'; }
  /** is this one away just now (thrown far, in the sea, at the sun)? q: the crew entry or the fortress post */
  gone(q) { return this.out.some(o => o.q === q || o.fq === q); }
  _all() { const L = []; for (const b of this.app.staff?.bodies || []) L.push(b.ag); for (const a of this.app.fort?.staff || []) if (a.kind === 'staff') L.push(a); return L; }
  /** where they belong, and how they stand there */
  _post(ag) {
    const app = this.app, P = app.people;
    if (ag.fort) { const q = ag.fort; return { x: q.x, y: q.y + (q.up || 0), z: q.z, yaw: q.yaw, back: () => { if (app.fort.alert && q.who !== 'patient' && q.who !== 'guard') P.play(ag.id, 'cower', 0.3, { time: 'random' }); else app.fort._pose(ag); } }; }
    const b = app.staff?.bodies.find(b => b.ag === ag); return b ? { x: b.x, y: b.y, z: b.z, yaw: b.yaw, back: () => P.play(ag.id, b.act, 0.3, { time: 'random' }) } : null;
  }

  /** crowd.knock, for one of his: up into the air as anybody, but nobody dies of it. Always false: whoever struck gets no blood and no report. */
  knock(ag, vx, vy, vz, o = {}) {
    const app = this.app, C = app.crowd, S = C.S, R = app.ragdolls;
    if (ag.state === S.DOWN) { ag.dead = false; ag.lie = Math.max(Math.min(ag.lie || 0, 2.5), 1); R.impulse(ag.id, vx * 0.5, vy * 0.5, vz * 0.5); return false; }
    if (ag.state === S.HELD) return false;
    if (!R.launch(ag.id, vx, vy, vz, o.spin !== undefined ? o.spin : 3, { alive: true, noHang: true, fell: !!o.fell, clear: false })) return false;
    const lie = 1 + Math.random() * 1.5 /* on the ground; with the fall and the getting up it comes to three to five seconds */, p = app.player.pos, his = o.by === 'hero' || !o.by && Math.hypot(p.x - ag.x, p.y - ag.y, p.z - ag.z) < 40;
    ag.flung = { by: null, method: o.method || 'throw', lie, cause: null, mild: true }; ag.landed = null; ag.afloat = false; ag.hang = false; ag.state = S.DOWN; ag.dead = false; ag.speed = 0; ag.lie = lie; ag.rising = false; ag.filming = false; ag.victim = false;
    ag.loy = { t: 0, ph: 'down', his }; if (!this.busy.includes(ag)) this.busy.push(ag); app.audio?.punch(ag.x, ag.y + 1, ag.z, 0.9);
    if (his) this._count(ag);
    return false;
  }
  /* hit often: grumpy, and a word about the wage. Never a reason to leave. */
  _count(ag) {
    const q = ag.crew, St = this.app.staff; if (!q || !St) return; q.hit = (q.hit || 0) + 1;
    if (q.hit % 4 === 0) { q.mood = Math.max(Math.min(q.mood, 30), q.mood - 6); if (!q.ask) { q.ask = 1; St.grumble(q, pick(SAY.raise)); } }
  }
  /** out of the heap again (crowd._lying): dust off, say it, walk back */
  rose(ag) { const S = this.app.crowd.S; ag.state = S.SCRIPT; ag.hurt = false; ag.bad = false; ag.loy = { t: 0, ph: 'up', his: ag.loy?.his ?? true }; if (!this.busy.includes(ag)) this.busy.push(ag); }

  /** gone for a while: out of the world now, back at their place after `secs` */
  away(ag, why, secs = 60) {
    const app = this.app, C = app.crowd, St = app.staff, F = app.fort; this.busy = this.busy.filter(a => a !== ag);
    const o = { t: secs, why, q: ag.crew || null, fq: ag.fort || null, char: ag.char };
    if (St) St.bodies = St.bodies.filter(b => b.ag !== ag); if (F) { const i = F.staff.indexOf(ag); if (i >= 0) F.staff.splice(i, 1); }
    if (app.powers?.held?.ag === ag) app.powers.held = null; ag.loy = null; if (C.list.includes(ag)) C.remove(ag); this.out.push(o);
  }
  _return(o) {
    const app = this.app, St = app.staff, F = app.fort; let ag = null;
    if (o.q) { if (St?.s.on.includes(o.q) && St.here && !St.bodies.some(b => b.q === o.q) && !!o.q.at === St.here.startsWith('f')) ag = St._place(o.q)?.ag; }
    else if (o.fq) { if (F?.here && !F.staff.some(a => a.fort === o.fq)) ag = F._put(o.fq, 0, o.char); }
    if (!ag) return; app.particles?.dustBurst?.(ag.x, ag.y + 0.05, ag.z, 0, 1, 0, 0.25, [0.6, 0.6, 0.62], 5);
    if (o.why === 'sun') ag.smoke = 12; app.talk?.say(ag, pick(SAY[o.why] || SAY.far), { first: true, far: 40 }); if (app.people.hasClip(ag.id, 'shrug')) { app.people.play(ag.id, 'shrug', 0.2, { restart: true }); ag.loy = { t: 0, ph: 'tidy', his: true }; this.busy.push(ag); }
  }

  /** they know who pays them: when he comes by on foot, who guards or flies salutes, the rest nod; then back to what they did */
  _greet(ag, p) {
    const app = this.app, P = app.people, S = app.crowd.S; if (ag.hail > 0) ag.hail -= 0.5;
    if (ag.greet > 0) { if ((ag.greet -= 0.5) <= 0 && ag.state === S.SCRIPT && !ag.loy) this._post(ag)?.back(); return; }
    if (ag.hail > 0 || ag.state !== S.SCRIPT || ag.loy || app.fort?.alert || app.player.speed > 9) return;
    const dx = p.x - ag.x, dz = p.z - ag.z, d = Math.hypot(dx, dz); if (d > 5 || Math.abs(p.y - ag.y) > 1.6 || Math.sin(ag.yaw) * dx + Math.cos(ag.yaw) * dz < d * 0.2) return;
    const b = ag.fort ? null : app.staff?.bodies.find(b => b.ag === ag), act = ag.fort ? ag.fort.act : b?.act, role = ag.fort ? ag.fort.who : b?.p.role; if (act && !STAND.includes(act)) return;
    const sal = SALUTE.includes(role); P.play(ag.id, sal ? 'salute' : 'nod', 0.22); ag.greet = sal ? 2 : 1.5; ag.hail = 45;
  }

  step(dt) {
    const app = this.app, C = app.crowd, P = app.people, S = C.S;
    for (let i = this.out.length - 1; i >= 0; i--) { const o = this.out[i]; if ((o.t -= dt) <= 0) { this.out.splice(i, 1); this._return(o); } }
    if ((this.t -= dt) <= 0) {          /* now and then: nobody of his stays dead, nobody drifts in the sea, nobody lies a kilometre away */
      this.t = 0.5; const p = app.player.pos;
      for (const ag of this._all()) {
        if (ag.dead) { ag.dead = false; if (ag.state === S.DOWN) ag.lie = Math.min(ag.lie || 2, 2.5); }
        this._greet(ag, p);
        if (ag.smoke > 0) { ag.smoke -= 0.5; for (let k = 0; k < 2; k++) app.particles?.spawn(1, ag.x + (Math.random() - 0.5) * 0.3, ag.y + 1.25 + Math.random() * 0.3, ag.z + (Math.random() - 0.5) * 0.3, { vy: 0.7 + Math.random() * 0.4, size: 0.22, grow: 0.5, life: 1.8, alpha: 0.32, color: [0.2, 0.2, 0.2], drag: 0.5, gravity: -0.25 }); }
        if (ag.state !== S.DOWN) continue; const post = this._post(ag); if (!post) continue;
        if (ag.afloat) { if ((ag.wet = (ag.wet || 0) + 0.5) > 3) this.away(ag, 'sea'); continue; }
        const d = Math.hypot(ag.x - post.x, ag.z - post.z), dy = Math.abs(ag.y - post.y); if ((d > 90 || dy > 30 && d > 25) && Math.hypot(p.x - ag.x, p.y - ag.y, p.z - ag.z) > 25 && app.ragdolls.resting?.(ag.id)) this.away(ag, 'far');
      }
    }
    for (let i = this.busy.length - 1; i >= 0; i--) {
      const ag = this.busy[i], L = ag.loy; if (!L || !C.list.includes(ag)) { this.busy.splice(i, 1); continue; } if (L.ph === 'down') { if (ag.state !== S.DOWN) this.busy.splice(i, 1); continue; }          /* crowd._lying gets them up, and calls rose() */
      if (ag.state !== S.SCRIPT) { ag.loy = null; this.busy.splice(i, 1); continue; } L.t += dt; const post = this._post(ag);
      if (!post) { ag.loy = null; this.busy.splice(i, 1); continue; }
      if (L.ph === 'up' && L.t > 0.9) { L.ph = 'tidy'; L.t = 0; app.talk?.say(ag, pick(L.his ? SAY.his : SAY.other), { first: true, far: 40 }); if (P.hasClip(ag.id, 'shrug')) P.play(ag.id, 'shrug', 0.2, { restart: true }); }
      else if (L.ph === 'tidy' && L.t > 1.7) {
        const d = Math.hypot(ag.x - post.x, ag.z - post.z), dy = Math.abs(ag.y - post.y);
        if (d < 0.25 && dy < 0.3) L.ph = 'turn'; else if (d < 16 && dy < 0.6) { L.ph = 'walk'; P.play(ag.id, 'walk', 0.25); } else { this.away(ag, 'far', Math.min(60, 8 + d * 0.7)); continue; }
      }
      else if (L.ph === 'walk') {
        const dx = post.x - ag.x, dz = post.z - ag.z, d = Math.hypot(dx, dz); if (d < 0.12 || L.t > 25) { L.ph = 'turn'; continue; }
        const v = Math.min(d, 1.45 * dt), yaw = Math.atan2(dx, dz); ag.x += dx / d * v; ag.z += dz / d * v; ag.y += (post.y - ag.y) * Math.min(1, v / Math.max(d, 0.01)); ag.yaw += Math.atan2(Math.sin(yaw - ag.yaw), Math.cos(yaw - ag.yaw)) * Math.min(1, dt * 8); P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw);
      }
      else if (L.ph === 'turn') { ag.x = post.x; ag.y = post.y; ag.z = post.z; ag.yaw = post.yaw; P.place(ag.id, ag.x, ag.y, ag.z, ag.yaw); post.back(); ag.loy = null; this.busy.splice(i, 1); }
    }
  }
}
