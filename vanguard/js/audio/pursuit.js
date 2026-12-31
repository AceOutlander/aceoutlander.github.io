// The music of the hunt, made while it is played: each of the five levels has its own. Ordinary police: a low pulse and a clock.
// Riot police: marching drums and shields. The army: snare rolls and low brass. The strike force: a cold machine beat. The last
// ones: something slow, broken and very large. music.js is silent while this plays.
const HZ = n => 440 * Math.pow(2, (n - 69) / 12);
// bpm; chords by bar (bass, third, fifth); k kick, s snare, h tick, m metal, b bass steps, a arpeggio steps (16 to a bar)
const SCORE = [null,
  { bpm: 92, bars: [[38, 53, 57], [38, 53, 57], [36, 52, 55], [38, 53, 57]], b: [0, 6, 8, 14], h: [0, 4, 8, 12], k: [], s: [], m: [], a: [], pad: 0.035, bass: 0.16 },
  { bpm: 104, bars: [[36, 51, 55], [36, 51, 55], [34, 50, 53], [35, 50, 55]], k: [0, 3, 8, 11], s: [4, 12, 14, 15], m: [0, 8], h: [2, 6, 10], b: [0, 3, 8, 11], a: [], pad: 0.03, bass: 0.17 },
  { bpm: 116, bars: [[33, 48, 52], [29, 45, 48], [31, 47, 50], [28, 44, 47]], k: [0, 6, 8, 14], s: [2, 4, 5, 6, 10, 12, 13, 14, 15], m: [], h: [0, 4, 8, 12], b: [0, 2, 6, 8, 10, 14], a: [], brass: [0, 6], pad: 0.03, bass: 0.17 },
  { bpm: 128, bars: [[30, 45, 49], [30, 45, 49], [31, 46, 50], [27, 42, 46]], k: [0, 4, 8, 12], s: [4, 12], m: [7, 15], h: [2, 6, 10, 14, 15], b: [0, 3, 6, 9, 11, 14], a: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], pad: 0.02, bass: 0.15 },
  { bpm: 84, bars: [[26, 41, 44], [26, 41, 44], [27, 42, 45], [25, 40, 43]], k: [0, 3, 6, 10, 11], s: [8], m: [4, 12, 13], h: [], b: [0, 1, 3, 6, 8, 10, 11], a: [0, 8], brass: [0, 10], growl: 1, pad: 0.05, bass: 0.2 },
];
export class Pursuit {
  constructor(A) { this.A = A; this.app = A.app; this.level = 0; this.gain = 0; this.step16 = 0; this.next = 0; }
  // is it his turn to be hunted, with music
  get want() { const e = this.app.escalation, a = this.app; return !e || e.cover || a.titleMode || a.rival?.fighting || a.conductor?.theme?.on || a.saga?.hesitate ? 0 : e.level; }
  update(dt, quiet) {
    const A = this.A, ctx = A.ctx, w = this.want; if (!w && !this.level) return; if (!this.out) { this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(A.musDuck); this.wet = ctx.createGain(); this.wet.gain.value = 0.3; this.wet.connect(A.verb); this.dist = ctx.createWaveShaper(); const c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 5); this.dist.curve = c; this.dist.connect(this.out); }
    const near = this.app.escalation?.units.length ? 1 : 0.55, fall = this.app.escalation?.falling ? 0.45 : 1; this.out.gain.setTargetAtTime(w && !quiet ? 0.6 * near * fall : 0, ctx.currentTime, w ? 0.5 : 1.2); if (!w) { if ((this.off = (this.off || 0) + dt) > 4) { this.level = 0; this.off = 0; } return; } this.off = 0;
    if (!this.level) { this.level = w; this.step16 = 0; this.next = ctx.currentTime + 0.08; } if (this.next < ctx.currentTime - 0.3) this.next = ctx.currentTime + 0.05; while (this.next < ctx.currentTime + 0.22) { if (this.step16 % 16 === 0) this.level = w; const S = SCORE[this.level]; this._note(S, this.step16, this.next); this.next += 60 / S.bpm / 4; this.step16++; }
  }
  _note(S, n, at) {
    const i = n % 16, bar = Math.floor(n / 16), c = S.bars[bar % 4], q = 60 / S.bpm / 4, has = l => l && l.includes(i), acc = i % 4 === 0 ? 1 : 0.75; if (i === 0) for (const p of [c[1], c[2], c[1] + 12]) this._pad(p, at, q * 16, S.pad); if (has(S.b)) this._bass(c[0], at, q * 1.7, S.bass * acc, S.growl); if (has(S.k)) this._kick(at, 0.5 * acc, S.growl ? 38 : 48); if (has(S.s)) this._hiss(at, 0.13 * (i % 4 === 0 ? 1.3 : 0.7), 1700, 0.13, 'bandpass'); if (has(S.h)) this._hiss(at, 0.05 * acc, 7000, 0.035, 'highpass'); if (has(S.m)) this._metal(at, 0.07); if (S.brass && bar % 2 === 0 && has(S.brass)) this._brass(c[0] + 12, at, q * 5, 0.085, S.growl);
    if (has(S.a)) { const l = [c[1], c[2], c[1] + 12, c[2] + 12, c[1] + 24]; this._pluck(l[(n * 3) % 5] + 12, at, S.growl ? 0.05 : 0.045); }
  }
  _o(type, f, at, end, det = 0) { const o = this.A.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(at); o.stop(end); return o; }
  _g(at, a, v, hold, r) { const g = this.A.ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + a); g.gain.setValueAtTime(v, at + Math.max(a, hold)); g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(a, hold) + r); return g; }
  _f(type, f, q = 0.7) { const x = this.A.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
  _to(n, dirty) { n.connect(dirty ? this.dist : this.out); n.connect(this.wet); }
  _pad(n, at, len, v) { const g = this._g(at, len * 0.3, v, len * 0.8, 0.6), f = this._f('lowpass', 700); for (const d of [-8, 7]) this._o('sawtooth', HZ(n), at, at + len + 0.8, d).connect(f); f.connect(g); this._to(g); }
  _bass(n, at, len, v, dirty) { const g = this._g(at, 0.006, v * (dirty ? 0.5 : 1), len * 0.5, len * 0.6), f = this._f('lowpass', 300, 5); f.frequency.setValueAtTime(dirty ? 900 : 620, at); f.frequency.exponentialRampToValueAtTime(130, at + len); this._o('sawtooth', HZ(n), at, at + len * 1.3).connect(f); this._o('square', HZ(n - 12), at, at + len * 1.3).connect(f); f.connect(g); this._to(g, dirty); }
  _kick(at, v, f) { const o = this._o('sine', f * 3, at, at + 0.4), g = this._g(at, 0.002, v, 0.03, 0.3); o.frequency.setValueAtTime(f * 3, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.09); o.connect(g); g.connect(this.out); }
  _hiss(at, v, f, d, type) { const s = this.A.ctx.createBufferSource(), x = this._f(type, f, 0.8), g = this._g(at, 0.001, v, 0.004, d); s.buffer = this.A.noise.white; s.connect(x); x.connect(g); this._to(g); s.start(at, Math.random() * 1.5, d + 0.05); }
  _metal(at, v) { for (const m of [1, 1.47, 2.09, 2.71]) { const g = this._g(at, 0.001, v / m, 0.01, 0.35 / m); this._o('square', 212 * m, at, at + 0.5).connect(g); this._to(g); } }
  _brass(n, at, len, v, dirty) { const g = this._g(at, 0.05, v, len * 0.7, 0.2), f = this._f('lowpass', 400, 1.2); f.frequency.setValueAtTime(260, at); f.frequency.linearRampToValueAtTime(1500, at + 0.12); f.frequency.linearRampToValueAtTime(500, at + len); for (const [d, k] of [[-7, 0], [6, 0], [0, 7]]) this._o('sawtooth', HZ(n + k), at, at + len + 0.4, d).connect(f); f.connect(g); this._to(g, dirty); }
  _pluck(n, at, v) { const g = this._g(at, 0.002, v, 0.01, 0.16), f = this._f('lowpass', 2600, 3); this._o('square', HZ(n), at, at + 0.25).connect(f); f.connect(g); this._to(g); }
}
