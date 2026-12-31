// Music: calm over a quiet city, heroic when he goes to work or really flies, menacing once the city fears him or he is
// hunted. Tracks are streamed, fade into one another, and leave long rests so that they never wear out.
const FADE = 4.5;

export class Music {
  constructor(app, ctx, out, bank) {
    this.app = app; this.ctx = ctx; this.out = out; this.bank = bank; this.mood = null; this.cur = null; this.hold = 0; this.rest = 6; this.busy = 0; this.log = []; this.last = {};
  }
  _tracks(mood) { const M = this.bank.meta, key = { calm: 'music_calm', hero: 'music_hero', menace: 'music_menace' }[mood]; return Object.keys(M).filter(n => n === key || n.startsWith(key + '_')); }

  want(dt) {
    const app = this.app, p = app.player, rep = app.rep, esc = app.escalation;
    if (esc.level >= 2 || rep.fear > 62) return 'menace';
    // work to do: near a crime he is on, carrying on with a call, or flying properly for a while
    const on = app.crimes.active.some(c => Math.hypot(c.x - p.pos.x, c.z - p.pos.z) < 90) || app.missions.list.some(m => m.state === 'active');
    this.busy = Math.max(0, Math.min(12, this.busy + dt * (on ? 3 : p.speed > 75 ? 1 : -0.7)));
    if (this.busy > 6 || (this.mood === 'hero' && this.busy > 0.5)) return 'hero';
    return 'calm';
  }

  update(dt, quiet) {
    const app = this.app, t = this.ctx.currentTime; if (!Object.keys(this.bank.meta).length) return;
    this.hold -= dt; this.rest -= dt;
    if (app.conductor?.theme.on) { if (this.cur) this._stop(1.4); this.rest = 9; return; }          /* hers */
    if (app.audio?.pursuit?.want && !this.manual) { if (this.cur) this._stop(1.6); this.rest = 6; return; }          /* the hunt has its own (pursuit.js) */
    if (this.manual) { const c = this.cur; if (!c || c.el.ended || (c.el.duration && c.el.currentTime > c.el.duration - 0.4)) { this.manual = null; if (c) this._stop(0.5); this.rest = 10; } else c.g.gain.setTargetAtTime(c.level * (quiet ? 0.45 : 1), t, 0.6); return; }
    const m = app.titleMode ? 'calm' : this.want(dt);
    const urgent = this.cur && this.cur.mood !== m;
    if (urgent && this.hold <= 0) { this._stop(m === 'menace' ? 1.8 : FADE); this.rest = m === 'calm' ? 14 : 0.6; }
    if (!this.cur && (this.rest <= 0 || (m !== 'calm' && this.mood === 'calm' && this.hold <= 0))) this._start(m);
    this.mood = m;
    if (this.cur) {
      const c = this.cur, el = c.el; c.g.gain.setTargetAtTime(c.level * (quiet ? 0.45 : 1), t, 0.6);
      // the end of a track: let it go out, then be silent for a while
      if (el.ended || (!c.loop && el.duration && el.currentTime > el.duration - 0.4)) { this._stop(0.5); this.rest = (m === 'calm' ? 45 : 14) + Math.random() * 40; }
      else if (c.loop && el.currentTime > (el.duration || 1e9) * 2.98) this._stop(FADE);
    }
  }
  // the phone's music player: he picks the track himself, and the city's own choice waits until it ends or he stops it
  play(n) { if (!this.bank.meta[n]) return; this._stop(0.5); this.manual = n; this._start('hero', n); }
  stopManual() { if (!this.manual) return; this.manual = null; this._stop(1.2); this.rest = 8; }
  _start(mood, pickN = null) {
    const l = pickN ? [pickN] : this._tracks(mood); if (!l.length) { this.rest = 5; return; }
    let n = l[Math.floor(Math.random() * l.length)]; if (l.length > 1 && n === this.last[mood]) n = l[(l.indexOf(n) + 1) % l.length]; if (!pickN) this.last[mood] = n;
    const meta = this.bank.meta[n], el = new Audio(this.bank.base + meta.file); el.preload = 'auto'; el.loop = !!meta.loop; el.crossOrigin = 'anonymous';
    const src = this.ctx.createMediaElementSource(el), f = this.ctx.createGain(), g = this.ctx.createGain(), t = this.ctx.currentTime; f.gain.setValueAtTime(0.0001, t); f.gain.linearRampToValueAtTime(1, t + (mood === 'calm' ? 5 : 1.6)); g.gain.value = 1;
    src.connect(f); f.connect(g); g.connect(this.out); el.play().catch(() => { this.rest = 4; });
    this.cur = { mood, n, el, f, g, src, level: 1, loop: el.loop }; this.hold = 16; this.log.push([Math.round(this.app.time), mood, n]);
  }
  _stop(fade) {
    const c = this.cur; if (!c) return; this.cur = null; const t = this.ctx.currentTime; c.f.gain.cancelScheduledValues(t); c.f.gain.setTargetAtTime(0, t, fade / 3);
    setTimeout(() => { c.el.pause(); c.el.removeAttribute('src'); c.el.load(); c.src.disconnect(); c.f.disconnect(); c.g.disconnect(); }, fade * 1000 + 600); this.hold = 6;
  }
}
