// One thing that goes wrong must not stop the game. Everything that runs once a frame is called through here: what throws is written
// down and left out for that frame, and the rest of the picture goes on. When the graphics card or the physics engine itself has given
// up, there is nothing to go on with: then the game is saved where it stands and the page comes back to the very same spot.
const EACH = ['keys', 'step', 'update', 'frame', 'late', 'run', 'draw', 'after', 'endFrame', 'frame2', 'interpolate'], AGAIN = 'vanguard.recovered', DEAD = /unreachable|recursive use of an object|memory access out of bounds|null pointer passed to rust/;

export class Keeper {
  constructor(app) { this.app = app; this.faults = new Map(); this.bad = 0; }

  // what went wrong, and how often; the console hears the first three of each kind
  note(where, e) {
    const f = this.faults.get(where) || { n: 0, first: String(e && e.stack || e).slice(0, 600), at: this.app.time }; f.n++; f.last = this.app.time; this.faults.set(where, f); if (f.n <= 3) console.error('left out:', where, e);
    if (DEAD.test(String(e && e.message || e)) && ++this.bad > 20) this.back('the physics engine stopped');
  }
  call(where, f) { try { return f(); } catch (e) { this.note(where, e); return undefined; } }

  wrap(o, name) {
    if (!o || typeof o !== 'object' || o.__guarded) return; for (const k of EACH) { const f = o[k]; if (typeof f !== 'function') continue; const where = name + '.' + k, self = this; o[k] = function (...a) { try { return f.apply(this, a); } catch (e) { self.note(where, e); return undefined; } }; }
    Object.defineProperty(o, '__guarded', { value: true });
  }
  all() { const a = this.app; for (const n of Object.keys(a)) { const o = a[n]; if (o && typeof o === 'object' && !Array.isArray(o) && !ArrayBuffer.isView(o) && !o.isNode && !o.isObject3D && n !== 'keeper' && n !== 'env' && n !== 'gfx') this.wrap(o, n); } this.wrap(a.penthouse?.down, 'penthouse.down'); this.wrap(a.outland?.north, 'north'); }

  // Save, and begin again at this very spot. Not twice within three minutes: then he is told instead.
  back(why) {
    if (this.going) return; this.going = true; console.error('starting again:', why); let last = 0; try { last = +sessionStorage.getItem(AGAIN) || 0; } catch { /* no storage */ }
    const again = Date.now() - last > 180000, box = document.createElement('div'); box.setAttribute('role', 'alert'); box.style.cssText = 'position:fixed;inset:auto 0 12% 0;margin:auto;width:max-content;max-width:86vw;padding:16px 24px;background:#0d1016ee;color:#f2ead8;font:600 18px/1.45 "Segoe UI",system-ui,sans-serif;border-radius:10px;z-index:99;text-align:center'; box.textContent = again ? 'The game was interrupted. It is saved and comes back in a moment.' : 'The game was interrupted twice. It is saved: reload the page to go on, and try the Medium setting.'; document.body.append(box);
    this.call('save', () => this.app.slots?.keepPlace()); if (!again) return; try { sessionStorage.setItem(AGAIN, String(Date.now())); } catch { return; } this.app.progress.gone = true; setTimeout(() => location.reload(), 1400);
  }
}
