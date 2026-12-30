// Calls for help. Every street crime becomes a call: it is listed on the phone, posted in the feed by somebody on the
// spot, and marked on screen until it is over. States: open -> active (accepted, or he turned up) -> done | failed.
import { placeName } from '../world/names.js';
const WHAT = ['Armed hold-up', 'Man with a gun', 'Robbery at gunpoint', 'Mugging, he has a pistol,'];

export class Missions {
  constructor(app) { this.app = app; this.list = []; this.byCrime = new Map(); this.count = 0; }

  open() { return this.list.filter(m => m.state === 'open'); }
  live() { return this.list.filter(m => m.state === 'open' || m.state === 'active'); }

  accept(m) {
    if (m.state !== 'open') return;
    m.state = 'active'; m.yes = true;
    if (m.crime && !m.extended) { m.extended = true; m.crime.limit += 45; m.until += 45; }     // time to get there
  }

  step() {
    const app = this.app;
    for (const c of app.crimes.list) {
      if (this.byCrime.has(c.id) || c.state !== 'active' || c.quiet) continue;
      const m = { id: ++this.count, kind: c.kind, crime: c, what: c.what || WHAT[c.id % WHAT.length], place: c.place, pos: { x: c.x, y: c.y || 0, z: c.z }, state: 'open', t: app.time, until: app.time + c.limit - c.t, saved: 0, postAt: app.time + 3 };
      this.byCrime.set(c.id, m); this.list.push(m); if (app.calm) app.calm.last = app.time;
      if (this.list.length > 24) this.byCrime.delete(this.list.shift().crime?.id);
    }
    for (const m of this.list) {
      if (m.state !== 'open' && m.state !== 'active') continue;
      const c = m.crime; if (!c) { if (m.on && !m.on()) this._end(m, 'over'); continue; }                    // the others say themselves when they are over, and `on` checks that they did
      if (c.state === 'escaped') this._end(m, 'failed');
      else if (c.state !== 'active') { m.saved = c.saved ?? c.victims.length - (c.lost || 0); this._end(m, 'done'); }
      else {
        if (c.seenHero) m.state = 'active'; m.pos.x = c.x; m.pos.z = c.z; m.pos.y = c.y || 0; if (c.move) { m.place = c.place = placeName(c.x, c.z); const w = app.waypoint; if (w?.mission === m) { w.x = c.x; w.z = c.z; } }
        if (m.postAt && app.time > m.postAt) { m.postAt = 0; app.phone.feed.helpCall(m); }
      }
    }
    const w = app.waypoint, p = app.player.pos; if (w?.mission && w.mission.state !== 'open' && w.mission.state !== 'active') app.waypoint = null;
    if (w && !w.mission && Math.hypot(w.x - p.x, w.z - p.z) < 10 && Math.abs(p.y - (w.y || 0)) < 30) app.waypoint = null;
  }

  _end(m, state) {
    m.state = state;
    if (this.app.waypoint?.mission === m) this.app.waypoint = null;
  }
}
