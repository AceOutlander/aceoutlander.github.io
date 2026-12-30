// Small changes to what he can do: a coffee for a few minutes, gloves for good, later the perks of a suit.
// Each one multiplies the numbers of the six powers (progress.k). Shown under the reputation bars while it lasts.
export class Mods {
  constructor(app) { this.app = app; this.list = []; this.fixed = {}; this.t = 0; this.shown = ''; }
  // a change that wears off: k = { speed: 1.1, ... }. The same one again starts its time anew.
  add(id, label, k, secs, col = '#f0c070') { const o = this.list.find(m => m.id === id); if (o) Object.assign(o, { label, k, left: secs, all: secs, col }); else this.list.push({ id, label, k, left: secs, all: secs, col }); this.apply(); this._draw(); }
  // one that stays until it is taken away (k = null)
  fix(id, k) { if (k) this.fixed[id] = k; else delete this.fixed[id]; this.apply(); }
  // all he has eaten and drunk together gives at most a third more
  mul(p) { let v = 1; for (const m of this.list) v *= m.k[p] || 1; v = Math.max(0.7, Math.min(1.35, v)); for (const id in this.fixed) v *= this.fixed[id][p] || 1; return v; }
  has(id) { return this.list.some(m => m.id === id); }
  apply() { this.app.progress?._apply(); }
  step(dt) { if (!this.list.length && !this.shown) return; let gone = false; for (const m of this.list) if ((m.left -= dt) <= 0) gone = true; if (gone) { this.list = this.list.filter(m => m.left > 0); this.apply(); } if ((this.t -= dt) <= 0 || gone) { this.t = 0.5; this._draw(); } }
  _draw() {
    const root = this.app.hud?.root; if (!root) return; if (!this.el) { this.el = document.createElement('div'); this.el.className = 'hud-mods'; root.appendChild(this.el); }
    const h = this.list.map(m => `<span style="--c:${m.col};--p:${Math.max(0, m.left / m.all).toFixed(3)}"><b>${m.label}</b><i>${Math.floor(m.left / 60)}:${String(Math.floor(m.left % 60)).padStart(2, '0')}</i></span>`).join(''); if (h !== this.shown) { this.shown = h; this.el.innerHTML = h; }
  }
}
