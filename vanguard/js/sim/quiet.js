// He slept, and the city got on without him: every crime, rescue and call that was running is over, the police handled it,
// everybody is all right, and nobody holds it against him. Nothing is counted, reported, posted or remembered.
import { PSTATE as S } from './crowd.js';

export function hush(app) {
  const C = app.crowd, F = app.family, K = app.custody, T = app.time, S0 = app.solids, gone = ag => { if (ag && C.byPerson.get(ag.id) === ag) C.remove(ag); };
  const held = app.powers.held; if (held && (held.kind === 'big' || held.kind === 'plane')) app.powers.held = null;
  // what the family had going
  if (F) { for (const f of F.fronts) { if (f.raid) f.raid = null; try { f._leave(); } catch { /* it was not there */ } } for (const u of [F.racket?.u, F.tail?.u, F.van?.u, F.flight?.u, F.meet?.car, F.jobs.live?.car]) if (u) u.own = false; F.racket = F.tail = F.van = F.flight = F.meet = null; F.jobs.live = null; F.racketT = Math.max(F.racketT, 70); F.jobs.timer = Math.max(F.jobs.timer, 150); F.meetT = Math.max(F.meetT, 110); }
  // every crime and every rescue: the men are in a van, the people have gone home
  for (const c of app.crimes.list.slice()) {
    if (c.state === 'active' && c.big) { try { c.done?.(c); } catch { /* nothing left to clear */ } }
    for (const th of c.thugs || []) gone(th.ag);
    for (const v of [...(c.victims || []), ...(c.targets || [])]) { if (!v || C.byPerson.get(v.id) !== v) continue; v.victim = v.sworn = false; v.shield = null; if (v.state === S.DOWN && !v.dead) { gone(v); continue; } if (v.state !== S.SCRIPT && v.state !== S.HELD) continue; if (v.shop || Math.abs(v.y - S0.groundAt(v.x, v.z)) > 0.5 || S0.boxAt(v.x, v.y + 1, v.z)) gone(v); else { v.state = S.WALK; v.t = 6; C._gait(v); } }
    if (c.u) c.u.own = false; c.quiet = true; c.state = 'over'; c.t = 99; c.run = null; app.crimes.list.splice(app.crimes.list.indexOf(c), 1);
  }
  if (app.snipers) app.snipers.set.length = 0;
  // the men in handcuffs and the officers who came for them
  for (const m of K.men.slice()) gone(m.ag); for (const k of K.calls) { for (const o of k.officers) gone(o); if (k.unit) k.unit.own = false; } K.men.length = 0; K.calls.length = 0;
  // an airliner in trouble landed somewhere else
  const A = app.airliners, e = A.ev; if (e && e.state !== 'over') { A.clear(e); A._show(e.p, false); e.state = 'over'; } A.nextRescue = Math.max(A.nextRescue, T + 300);
  // Halcyon, the resistance, the police: another day
  if (app.rival?.fighting) app.rival.callOff?.(); app.saga?.calm?.(); app.escalation.standDown();
  // cars that were part of it drive off; fires burn out; whoever lay hurt in the street has been picked up
  for (const u of app.forces.units) if (['getaway', 'chaser', 'pickup', 'delivery'].includes(u.kind) && u.mode !== 'leave') { u.own = false; u.mode = 'leave'; u.t = 0; }
  for (const f of app.destruction.fires) f.life = Math.min(f.life, f.t + 0.6);
  const p = app.player.pos; for (const ag of C.list.slice()) if (ag.state === S.DOWN && Math.hypot(ag.x - p.x, ag.z - p.z) > 25) gone(ag); C.calm();
  // no marker, no call, no missed call
  const M = app.missions; for (let i = M.list.length - 1; i >= 0; i--) { const m = M.list[i]; if (m.state === 'open' || m.state === 'active') { M.list.splice(i, 1); if (app.waypoint?.mission === m) app.waypoint = null; } }
  if (app.phone?.feed?.queue) app.phone.feed.queue.length = 0;          /* nobody posts about what he slept through */
  // and for a minute or two after he wakes, nothing
  app.crimes.timer = Math.max(app.crimes.timer, 70 + Math.random() * 50); app.bigs.timer = Math.max(app.bigs.timer, 190);
}
// what he would be walking away from, if anything: the bed asks before it lets him
export function pressing(app) {
  const A = app.airliners.ev; if (A && A.blown && A.state !== 'over' && A.state !== 'down') return 'an airliner is coming down over the city';
  if (app.conductor?.busy) return 'the Conductor is not finished with you'; if (app.rival?.fighting) return 'Halcyon is still out there, and angry';
  if (app.family?.raid) return 'a Marchetti house is in the middle of a raid'; if (app.bigs.live.some(c => c.seenHero)) return 'a rescue is half done'; return null;
}
