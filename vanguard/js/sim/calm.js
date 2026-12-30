// Peace and quiet. Everything that wants something from him (a call, a message, an invitation, an event) asks here first. When several
// come within a few minutes the important one is kept and the rest wait; no more than two mission markers are up at once, the two that
// matter most, unless he has turned on "Show all" in the settings.
import { settings } from '../core/settings.js';

export const FEW = 170;          /* seconds that count as "a few minutes" */
const KIND = { plane: 10, crime: 5 };
const ID = [[/^siege/, 9], [/^silo/, 7], [/^op\d/, 7], [/^b\d/, 2], [/^tide/, 3], [/^a\d/, 2], [/^trip/, 2]];

export class Calm {
  constructor(app) { this.app = app; this.t = -1e9; this.w = 0; this.held = 0; this.last = -1e9; }
  get all() { return !!settings.showAll; }
  // how much a mission matters. One he has said yes to, or has marked on the map, comes before one that merely turned up
  weight(m) {
    if (m._w === undefined) { const id = String(m.id), k = ID.find(([r]) => r.test(id)); m._w = KIND[m.kind] ?? (m.crime?.big ? 8 : k ? k[1] : m.crime ? 5 : 3); }
    return m._w + (m.yes ? 2.5 : 0) + (m.state === 'active' ? 1 : 0) + (this.app.waypoint?.mission === m ? 20 : 0);
  }
  live() { return this.app.missions?.live() || []; }
  // may something of this weight speak up now? 1 small talk, 2 an invitation, 3 a call that can wait, 4 and more: never held
  can(w) {
    if (this.all || w >= 4) return true; const t = this.app.time, busy = this.live().length;
    const ok = busy < 2 && t - this.last > 20 && (t - this.t > FEW || (w > this.w && t - this.t > 30)); if (!ok) this.held++; return ok;
  }
  took(w) { const t = this.app.time; if (w >= this.w || t - this.t > FEW) { this.t = t; this.w = w; } }
  // is there room for one more street crime?
  get room() { return this.all || this.live().length < 2; }
  // the two (or, with "show all", six) places to mark, the most important first. The older one wins a tie, so markers do not swap about
  pick(L, extra) {
    const n = this.all ? 6 : 2, Q = L.map(m => [this.weight(m), m.t || 0, m]); for (const [w, m] of extra) if (m) Q.push([w, 0, m]);
    Q.sort((a, b) => b[0] - a[0] || a[1] - b[1]); return Q.slice(0, n).map(q => q[2]);
  }
}
