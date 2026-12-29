// The Conductor's theme, played by the machine she hears in her head: strings, plucked notes, a small bell with the five
// notes she hums, and drums that come in as it gets serious. Written here note by note; nothing is recorded.
// Everything she commands moves to `beat`, which runs whether or not there is any sound.
const BPM = 92, SPB = 60 / BPM, HZ = n => 440 * Math.pow(2, (n - 69) / 12);
// eight bars: the bass note and the three voices above it
const BARS = [[38, 57, 62, 65], [34, 58, 62, 65], [31, 55, 58, 62], [33, 57, 61, 64], [38, 57, 62, 65], [41, 57, 60, 65], [31, 58, 62, 67], [33, 57, 61, 67]];
export const TUNE = [[0, 74, 1], [1, 77, 0.5], [1.5, 76, 0.5], [2, 73, 1], [3, 74, 1]];          // the five notes: beat, pitch, length
const ANSWER = [[0, 69, 0.75], [0.75, 70, 0.25], [1, 69, 1], [2, 67, 1], [3, 65, 1]];

export class Theme {
  constructor(app) { this.app = app; this.level = 0; this.want = 0; this.beat = 0; this.bar = 0; this.next = 0; this.t0 = 0; this.out = null; this.k = 0; }
  // 0 off, 1 near, 2 at work, 3 all of it
  set(level) { this.want = level; }
  get on() { return this.want > 0 || this.level > 0.02; }
  // how close the moment is to a beat: 1 on it, 0 between two
  pulse(div = 1) { const f = (this.beat / div) % 1; return Math.pow(1 - f, 3); }

  step(dt) { if (this.on) this.beat += dt / SPB; else this.beat = 0; this.level += (this.want - this.level) * Math.min(1, dt * (this.want > this.level ? 1.5 : 0.8)); if (this.want === 0 && this.level < 0.02) this.level = 0; }

  // called with the picture: notes are written down a quarter of a second ahead
  update() {
    const A = this.app.audio; if (!A?.ready || !this.on || this.app.paused) { if (this.out) { const g = this.out.gain; g.cancelScheduledValues(0); g.setTargetAtTime(0, A.ctx.currentTime, 0.2); this.live = false; } return; } const ctx = A.ctx;
    if (!this.out) { this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(A.musDuck); this.wet = ctx.createGain(); this.wet.gain.value = 0.32; this.wet.connect(A.verb); }
    if (!this.live) { this.live = true; this.next = Math.ceil(this.beat * 2) / 2; } this.out.gain.setTargetAtTime(Math.min(1, this.level) * 0.62, ctx.currentTime, 0.4);
    if (this.next < this.beat - 0.5) this.next = Math.ceil(this.beat * 2) / 2; while (this.next < this.beat + 0.3 / SPB) { const at = ctx.currentTime + Math.max(0.005, (this.next - this.beat) * SPB); this._half(this.next, at); this.next += 0.5; }
  }
  _half(b, at) {
    const L = this.level, bar = Math.floor(b / 4), in4 = b - bar * 4, c = BARS[bar % 8], ph = bar % 4;
    if (in4 === 0) { for (const n of c.slice(1)) this._string(n, at, 4 * SPB, 0.05); this._string(c[0], at, 4 * SPB, 0.085, 420); if (L > 2.3) this._brass(c[0] + 12, at, 1.7 * SPB, 0.09); }
    if (L > 0.6) { const arp = [c[1], c[2], c[3], c[2] + 12, c[3], c[2], c[1] + 12, c[2]]; this._pluck(arp[Math.round(in4 * 2) % 8] + (L > 1.6 && in4 % 1 ? 12 : 0), at, 0.07 + 0.02 * (in4 % 2 === 0)); }
    if (ph === 0 || ph === 2) for (const [q, n, l] of ph ? ANSWER : TUNE) if (q === in4 || (q % 0.5 !== 0 && Math.floor(q * 2) / 2 === in4)) this._bell(n + (L > 2.3 ? 0 : 12), at + (q - in4) * SPB, l * SPB, 0.11);
    if (L > 1.5 && (in4 === 0 || in4 === 2.5 || (in4 === 3 && bar % 2))) this._drum(at, in4 === 0 ? 0.5 : 0.32);
    if (L > 2.3) { this._tick(at, in4 % 1 ? 0.02 : 0.05); if (in4 === 2) this._brass(c[2], at, 1.6 * SPB, 0.06); }
  }
  _env(g, at, a, peak, hold, r) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.setValueAtTime(peak, at + Math.max(a, hold)); g.gain.setTargetAtTime(0, at + Math.max(a, hold), r); }
  _voice(type, f, at, end, det = 0) { const o = this.app.audio.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(at); o.stop(end); return o; }
  _to(node) { node.connect(this.out); node.connect(this.wet); }
  _string(n, at, len, vol, cut = 1500) { const ctx = this.app.audio.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(cut * 0.4, at); f.frequency.linearRampToValueAtTime(cut * (0.7 + 0.2 * this.level), at + len * 0.6); this._env(g, at, len * 0.28, vol, len * 0.85, 0.25); for (const d of [-9, 0, 8]) this._voice('sawtooth', HZ(n), at, at + len + 1.4, d).connect(f); f.connect(g); this._to(g); }
  _pluck(n, at, vol) { const ctx = this.app.audio.ctx, g = ctx.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0006, at + 0.34); this._voice('triangle', HZ(n), at, at + 0.36).connect(g); this._to(g); }
  _bell(n, at, len, vol) { const ctx = this.app.audio.ctx; for (const [m, v, d] of [[1, 1, 1.6], [2.76, 0.3, 0.5], [5.4, 0.12, 0.2]]) { const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, at + d + len * 0.4); this._voice('sine', HZ(n) * m, at, at + d + len * 0.4 + 0.05).connect(g); this._to(g); } }
  _brass(n, at, len, vol) { const ctx = this.app.audio.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(260, at); f.frequency.linearRampToValueAtTime(1300, at + 0.12); f.frequency.linearRampToValueAtTime(500, at + len); this._env(g, at, 0.05, vol, len * 0.7, 0.12); for (const d of [-6, 6]) this._voice('sawtooth', HZ(n), at, at + len + 0.7, d).connect(f); f.connect(g); this._to(g); }
  _drum(at, vol) { const A = this.app.audio, ctx = A.ctx, g = ctx.createGain(), o = this._voice('sine', 96, at, at + 0.6); o.frequency.setValueAtTime(96, at); o.frequency.exponentialRampToValueAtTime(52, at + 0.16); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.55); o.connect(g); this._to(g); }
  _tick(at, vol) { const A = this.app.audio, ctx = A.ctx, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = A.noise.white; f.type = 'highpass'; f.frequency.value = 6500; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.05); s.connect(f); f.connect(g); this._to(g); s.start(at, Math.random() * 2, 0.08); }
  // the five notes alone, hummed by whatever is near: a drone, a phone, a lamp
  hum(vol = 0.1, x = null) { const A = this.app.audio; if (!A?.ready) return; const at = A.ctx.currentTime + 0.05, k = 0.62, to = x ? A._out(A._panner(x.x, x.y, x.z, 16, 1), 0.35) : A.uiOut; for (const [b, n, l] of TUNE) { const g = A.ctx.createGain(), t = at + b * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol, t + l * k * 0.7); g.gain.linearRampToValueAtTime(0, t + l * k * 0.98); const o = this._voice('triangle', HZ(n), t, t + l * k + 0.05), v = this._voice('sine', HZ(n) * 2, t, t + l * k + 0.05); o.connect(g); const g2 = A.ctx.createGain(); g2.gain.value = 0.25; v.connect(g2); g2.connect(g); g.connect(to); } }
}
