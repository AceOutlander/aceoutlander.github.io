// Sound. Recordings (assets/sound, all licensed, see CREDITS) placed in 3D over a mixer that follows the place: echo off
// the walls that are really there, air that swallows the highs with distance, muffling behind buildings and indoors,
// a delay for far bangs, doppler for what moves. Everything has a synthesised stand-in, so nothing is silent while the
// recordings load. bank.js holds the recordings, world.js what is heard all the time, music.js the music.
// Under test (`params.muted`) the whole graph still runs but is never connected to the speakers; `level()` reads the mix.
import { params } from '../core/config.js';
import { Bank } from './bank.js';
import { SoundWorld } from './world.js';
import { Music } from './music.js';
import { Pursuit } from './pursuit.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random;
// corrections by ear and meter on top of the common loudness of the files
const TRIM = { bed_: 1, wind_: 1.5, eng_: 2.2, tyre_roll: 1.8, siren_: 2.6, alarm: 1.8, crowd_: 2.2, fire: 2.2, water_jet: 2, sizzle: 2.4, rumble: 2.6, step_: 0.8 };

export class GameAudio {
  constructor(app) {
    this.app = app; this.ctx = null; this.ready = false; this.muted = !!params.muted; this.serial = 0;
    this.vol = { master: 0.8, sfx: 1, ambience: 0.8, music: 0.55 };
    this.voices = 0; this.maxVoices = 64; this.maxLoops = 34; this.live = []; this._screamT = 0; this._cheerT = 0; this.count = {}; this._trim = {}; this._o = {};
    const start = () => { if (!this.ctx) this._init(); else if (this.ctx.state === 'suspended') this.ctx.resume(); };
    addEventListener('pointerdown', start, true); addEventListener('keydown', start, true); addEventListener('gamepadconnected', start);
  }

  _init() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC({ latencyHint: 'interactive' }), G = (v = 1, to = null) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // out: a gentle glue, then a hard limiter and a soft ceiling, so that no pile-up of explosions ever clips
    const ceil = ctx.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17)); } ceil.curve = cv;
    const pre = G(0.5, ceil), limit = ctx.createDynamicsCompressor(); limit.threshold.value = -5; limit.knee.value = 2; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.12; limit.connect(pre);
    const back = G(0.75, limit), glue = ctx.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 16; glue.ratio.value = 2.6; glue.attack.value = 0.012; glue.release.value = 0.3; glue.connect(back);
    this.master = G(this.vol.master, glue); this.out = ceil;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048; ceil.connect(this.analyser); if (!this.muted) ceil.connect(ctx.destination);                      // tests never reach the speakers
    // buses: placed effects and ambience pass the "behind glass" filter; the interface and music do not
    this.muffle = ctx.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.muffle.Q.value = 0.2; this.world = G(1, this.master);
    this.amb = G(this.vol.ambience, this.world); this.ambDuck = G(1, this.amb); this.muffle.connect(this.ambDuck); this.ambOut = this.muffle;
    this.sfx = G(this.vol.sfx, this.world); this.sfxOut = this.sfx; this.uiOut = G(this.vol.sfx, this.master);
    this.music_ = G(this.vol.music, this.master); this.musDuck = G(1, this.music_);
    // echo: a tail for the streets, a short one for rooms, and two single slaps from the nearest walls left and right
    this.echo = G(1); this.verb = ctx.createConvolver(); this.verb.buffer = this._impulse(2.6, 2.6, 2600); this.vg = G(0, this.sfx); this.echo.connect(this.verb); this.verb.connect(this.vg);
    this.room = ctx.createConvolver(); this.room.buffer = this._impulse(0.5, 2.2, 5200); this.rg = G(0, this.sfx); this.echo.connect(this.room); this.room.connect(this.rg);
    this.slap = [-0.8, 0.8].map(pan => { const d = ctx.createDelay(1), f = ctx.createBiquadFilter(), g = G(0), p = ctx.createStereoPanner(); d.delayTime.value = 0.15; f.type = 'lowpass'; f.frequency.value = 2400; p.pan.value = pan; this.echo.connect(d); d.connect(f); f.connect(g); g.connect(p); p.connect(this.sfx); return { d, g }; });
    this.noise = { white: this._noise('white'), pink: this._noise('pink'), brown: this._noise('brown') };
    this._beam(); this.bank = new Bank(ctx); this.around = new SoundWorld(this); this.music = new Music(this.app, ctx, this.musDuck, this.bank); this.pursuit = new Pursuit(this);
    this.ready = true;
  }

  _noise(kind) {
    const ctx = this.ctx, n = ctx.sampleRate * 3, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < n; i++) { const w = R() * 2 - 1; if (kind === 'white') d[i] = w; else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22; } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } }
    return buf;
  }
  // a tail that gets darker as it dies away, as air and stone make it
  _impulse(seconds, decay, bright) {
    const ctx = this.ctx, n = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let y = 0, e = 0; for (let i = 0; i < n; i++) { const u = i / n, a = 1 - Math.exp(-6.283 * bright * Math.pow(1 - u, 2.2) / ctx.sampleRate - 0.004); y += ((R() * 2 - 1) - y) * a; d[i] = y * Math.pow(1 - u, decay) * Math.min(1, i / 500); e += d[i] * d[i]; } const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= k; }
    return buf;
  }
  // stand-ins for loops whose recording is not there: shaped noise
  fallback(name) {
    const F = this._fb || (this._fb = {}); if (F[name] !== undefined) return F[name]; const p = { wind_soft: [300, 0.9], wind_strong: [600, 0.9], wind_rush: [240, 1.4], bed_downtown: [260, 0.8], bed_high: [180, 0.8], eng_idle: [90, 1], eng_low: [130, 1], eng_mid: [180, 1], eng_truck: [80, 1.2], tyre_roll: [900, 0.7], fire: [700, 0.8], water_jet: [3000, 0.8], sizzle: [5000, 0.7], rumble: [90, 1.6], crowd_murmur: [520, 0.6] }[name]; if (!p) return F[name] = null;
    const ctx = this.ctx, n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), a = 1 - Math.exp(-6.283 * p[0] / ctx.sampleRate); let y = 0, z = 0, e = 0; for (let i = 0; i < n; i++) { y += ((R() * 2 - 1) - y) * a; z += (y - z) * a; d[i] = z; e += z * z; } const k = 0.07 * p[1] / Math.sqrt(e / n), m = 8000; for (let i = 0; i < n; i++) d[i] *= k; for (let i = 0; i < m; i++) { const u = i / m; d[i] = d[i] * Math.sqrt(u) + d[n - m + i] * Math.sqrt(1 - u); } return F[name] = b;
  }
  trim(name) { let v = this._trim[name]; if (v === undefined) { v = 1; for (const k in TRIM) if (name.startsWith(k)) v = TRIM[k]; this._trim[name] = v; } return v; }

  _beam() {
    const ctx = this.ctx, b = this.beam = { g: ctx.createGain(), f: ctx.createBiquadFilter() }; b.g.gain.value = 0; b.f.type = 'bandpass'; b.f.frequency.value = 520; b.f.Q.value = 0.8;
    // a low electric hum with a slow beat, and a thread of hiss on top
    for (const [fr, v] of [[55, 0.5], [55.7, 0.5], [110.4, 0.3], [164.6, 0.22], [220.9, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; g.gain.value = v; o.connect(g); g.connect(b.f); o.start(); }
    const w = ctx.createOscillator(), wg = ctx.createGain(); w.frequency.value = 6.3; wg.gain.value = 90; w.connect(wg); wg.connect(b.f.frequency); w.start(); b.f.connect(b.g); b.g.connect(this.sfx);
    const s = ctx.createBufferSource(), hf = ctx.createBiquadFilter(), hg = this.hissG = ctx.createGain(); s.buffer = this.noise.white; s.loop = true; hf.type = 'bandpass'; hf.frequency.value = 5200; hf.Q.value = 0.6; hg.gain.value = 0; s.connect(hf); hf.connect(hg); hg.connect(this.sfx); s.start();
    const c = this.charge = { o: ctx.createOscillator(), g: ctx.createGain() }; c.o.type = 'sine'; c.o.frequency.value = 500; c.g.gain.value = 0; c.o.connect(c.g); c.g.connect(this.sfx); c.o.start();
  }

  setVolume(k, v) { this.vol[k] = v; if (!this.ready) return; if (k === 'sfx') this.uiOut.gain.value = v; ({ master: this.master, sfx: this.sfx, ambience: this.amb, music: this.music_ })[k].gain.value = v; }

  // RMS of the final mix (0..1), for silent tests
  level() { if (!this.ready) return 0; const a = this._buf || (this._buf = new Float32Array(this.analyser.fftSize)); this.analyser.getFloatTimeDomainData(a); let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / a.length); }

  update(dt, camera) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime, app = this.app, L = ctx.listener, e = camera.matrixWorld.elements, cp = camera.position;
    if (L.positionX) { L.positionX.value = cp.x; L.positionY.value = cp.y; L.positionZ.value = cp.z; L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10]; L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6]; } else { L.setPosition(cp.x, cp.y, cp.z); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
    const paused = app.paused; this.world.gain.setTargetAtTime(paused ? 0 : app.titleMode ? 0.5 : 1, t, 0.12);
    const pw = app.powers, f = pw.firing && !paused ? 1 : 0; this.beam.g.gain.setTargetAtTime(f * 0.2, t, f ? 0.05 : 0.09); this.hissG.gain.setTargetAtTime(f * 0.05, t, 0.05); this.charge.g.gain.setTargetAtTime(paused ? 0 : f ? 0.008 : pw.glow * 0.02, t, 0.08); this.charge.o.frequency.setTargetAtTime(320 + pw.glow * 520, t, 0.08);
    if (f && !this._was) this.play('whoosh', cp.x, cp.y, cp.z, { gain: 0.4, rate: 1.5, ref: 6, dry: true }); this._was = f;
    this.around.update(Math.min(0.1, dt), cp, e, paused); this.music.update(Math.min(0.1, dt), paused); this.pursuit.update(Math.min(0.1, dt), paused);
  }

  setSpace(sp) {
    const t = this.ctx.currentTime, k = 0.25, out = sp.indoor ? 0 : 1; this.vg.gain.setTargetAtTime(out * (0.1 + sp.encl * 0.75), t, k); this.rg.gain.setTargetAtTime(sp.indoor * 0.55, t, k);
    for (const [s, d] of [[this.slap[0], sp.l], [this.slap[1], sp.r]]) { s.d.delayTime.setTargetAtTime(clamp(d * 2 / 343, 0.02, 0.6), t, 0.3); s.g.gain.setTargetAtTime(out * (d < 85 ? clamp(6 / (6 + d * 0.5), 0.1, 0.5) : 0), t, k); }
  }
  air(d) { return clamp(20000 * Math.exp(-d / 170), 420, 20000); }              // the highs go first
  occluded(x, y, z) { const c = this.app.gfx.camera.position, S = this.app.solids; return S ? !S.clear(c.x, c.y, c.z, x, y, z) : false; }

  // loud things push the rest back for a moment
  duck(k) { const t = this.ctx.currentTime; for (const [g, v] of [[this.ambDuck, 1 - 0.65 * k], [this.musDuck, 1 - 0.55 * k]]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, 0.03); g.gain.setTargetAtTime(1, t + 0.5 + k * 0.8, 0.9); } }

  // the whole city holds its breath for some seconds
  hush(sec) { if (!this.ready) return; const t = this.ctx.currentTime; for (const g of [this.ambDuck, this.musDuck]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.04, t, 0.25); g.gain.setTargetAtTime(1, t + sec, 1.4); } }

  // ---- one recording, somewhere ----
  _panner(x, y, z, ref = 6, roll = 1.1) { const pn = this.ctx.createPanner(); pn.panningModel = 'equalpower'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.rolloffFactor = roll; pn.maxDistance = 4000; pn.positionX.value = x; pn.positionY.value = y; pn.positionZ.value = z; return pn; }
  // returns false when there is no such recording (the caller then plays its stand-in)
  play(name, x, y, z, o = {}) {
    if (!this.ready || this.app.paused) return true; const buf = this.bank.take(name, o.pick ?? -1); if (!buf) return false;
    const ctx = this.ctx, c = this.app.gfx.camera.position, d = Math.hypot(x - c.x, y - c.y, z - c.z), ref = o.ref || 6, loud = (o.gain ?? 1) * ref / Math.max(ref, d) * (o.prio || 1); if (loud < 0.008) return true;
    if (!this._room(loud)) return true;
    const t = ctx.currentTime + (o.delay || 0) + (d > 30 ? Math.min(3, d / 343) : 0), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), pn = this._panner(x, y, z, ref, o.roll || 1), occ = d > 3 && this.occluded(x, y, z), rate = o.rate || 0.94 + R() * 0.12;
    src.buffer = buf; src.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = 0.2; f.frequency.value = Math.min(o.lp || 20000, this.air(d)) * (occ ? 0.3 : 1); g.gain.value = (o.gain ?? 1) * (occ ? 0.6 : 1) * this.trim(name);
    const len = Math.min(o.dur || 1e9, buf.duration / rate); if (o.dur && o.dur < buf.duration / rate) { g.gain.setValueAtTime(g.gain.value, t + len - 0.08); g.gain.linearRampToValueAtTime(0.0001, t + len); }
    if (o.attack) { const v = g.gain.value; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + o.attack); }
    src.connect(f); f.connect(g); g.connect(pn); pn.connect(this.sfxOut); let w = null; if (!o.dry) { w = ctx.createGain(); w.gain.value = (o.wet ?? 0.3) * (occ ? 1.5 : 1); pn.connect(w); w.connect(this.echo); }
    src.start(t, 0); src.stop(t + len + 0.02); this._track(src, g, loud, () => { pn.disconnect(); w?.disconnect(); }); return true;
  }
  _track(src, g, loud, end) { const v = { src, g, loud }; this.live.push(v); this.voices = this.live.length; src.onended = () => { const i = this.live.indexOf(v); if (i >= 0) this.live.splice(i, 1); this.voices = this.live.length; end?.(); }; }
  // room for one more? The quietest makes way for a louder one
  _room(loud) { if (this.live.length < this.maxVoices) return true; let q = null; for (const v of this.live) if (!v.out && (!q || v.loud < q.loud)) q = v; if (!q || q.loud >= loud) return false; q.out = true; const t = this.ctx.currentTime; try { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, 0.015); q.src.stop(t + 0.07); } catch { /* already over */ } return true; }

  _can(name, x, y, z, far) {
    this.count[name] = (this.count[name] || 0) + 1; if (!this.ready || this.app.paused) return false;
    if (x !== undefined) { const c = this.app.gfx.camera.position; if ((x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2 > far * far) return false; } return true;
  }
  // at most one of these every `gap` seconds: ten cars hitting one another in one frame are one crash
  _gap(k, gap) { const t = this.ctx.currentTime, o = this._gaps || (this._gaps = {}); if (t - (o[k] ?? -9) < gap) return false; o[k] = t; return true; }

  // ---- synthesis: weight under the recordings, and stand-ins ----
  _burst(buffer, dest, { type = 'lowpass', f0 = 1000, f1 = f0, q = 0.7, gain = 1, attack = 0.002, decay = 0.2, rate = 1, delay = 0 }) {
    const ctx = this.ctx, t = ctx.currentTime + delay, src = ctx.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate; if (!this._room(gain * 0.5)) return;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + decay);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t, R() * 2); src.stop(t + attack + decay + 0.05); this._track(src, g, gain * 0.5);
  }
  _tone(dest, { type = 'sine', f0 = 100, f1 = f0, gain = 1, attack = 0.002, decay = 0.2, delay = 0 }) {
    const ctx = this.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); if (!this._room(gain * 0.5)) return; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + attack + decay);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); o.connect(g); g.connect(dest); o.start(t); o.stop(t + attack + decay + 0.05); this._track(o, g, gain * 0.5);
  }
  _out(pn, wet = 0) { pn.connect(this.sfx); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; pn.connect(w); w.connect(this.echo); } return pn; }
  // the push in the chest that no small recording has
  _sub(x, y, z, k, ref = 14, len = 0.5) { const c = this.app.gfx.camera.position, d = Math.hypot(x - c.x, y - c.y, z - c.z); this._tone(this._out(this._panner(x, y, z, ref, 0.9)), { f0: 92, f1: 26, gain: 0.8 * k, decay: len, delay: d > 30 ? Math.min(3, d / 343) : 0 }); }
  _tap(x, y, z, k) { this._burst(this.noise.brown, this._out(this._panner(x, y, z, 3, 1)), { f0: 700, f1: 120, gain: k, decay: 0.07 }); }

  // ---- what happens in the game ----
  // heavy hit: ground slam, wall smash, thrown car. power 0..3
  impact(x, y, z, power = 1, mat = null) {
    if (!this._can('impact', x, y, z, 900) || !this._gap('impact', 0.04)) return; const k = clamp(power, 0.15, 3), m = mat || 'concrete'; if (k > 0.8) this.duck(Math.min(0.8, k * 0.35)); this._sub(x, y, z, Math.min(1.3, k * 0.8), 14, 0.35 + k * 0.2);
    if (!this.play('hit_' + m, x, y, z, { gain: 0.8 + k * 0.5, rate: 1.05 - k * 0.12, ref: 13, wet: 0.5 })) { const pn = this._out(this._panner(x, y, z, 14, 0.9), 0.4); this._burst(this.noise.brown, pn, { f0: 900, f1: 90, gain: 0.9 * Math.min(1.5, k), decay: 0.6 + k * 0.4 }); this._burst(this.noise.white, pn, { type: 'bandpass', f0: 2400, f1: 500, q: 0.8, gain: 0.3 * k, decay: 0.14 }); }
    if (k > 0.9) { this.play('land_heavy', x, y, z, { gain: 0.8 * k, rate: 0.9, ref: 14, wet: 0.4 }); this.play('rubble', x, y, z, { gain: 0.35 * k, ref: 11, delay: 0.12, wet: 0.35 }); } else if (k > 0.4) this.play('pebbles', x, y, z, { gain: 0.4, ref: 7, delay: 0.08 });
  }
  // masonry coming down
  debris(x, y, z, amount = 1) {
    if (!this._can('debris', x, y, z, 500) || !this._gap('debris', 0.07)) return;
    if (this.play(amount > 0.6 ? 'rubble' : 'pebbles', x, y, z, { gain: 0.45 + Math.min(0.9, amount * 0.4), rate: 1.1 - Math.min(0.3, amount * 0.1) + R() * 0.1, ref: 9, wet: 0.35 })) { if (amount > 0.9) this.play('hit_concrete', x, y, z, { gain: 0.5 * Math.min(1.5, amount), ref: 9, rate: 0.85 + R() * 0.2, delay: 0.02 }); return; }
    const pn = this._out(this._panner(x, y, z, 8, 1), 0.3), n = Math.round(3 + amount * 4); for (let i = 0; i < n; i++) this._burst(this.noise.pink, pn, { type: 'bandpass', f0: 300 + R() * 1400, f1: 180, q: 1.5, gain: 0.25 + R() * 0.3, decay: 0.05 + R() * 0.14, delay: 0.05 + R() * (0.5 + amount * 0.7), rate: 0.6 + R() });
  }
  glass(x, y, z, amount = 1) {
    if (!this._can('glass', x, y, z, 500) || !this._gap('glass', 0.05)) return;
    if (this.play(amount > 0.55 ? 'shatter' : 'hit_glass', x, y, z, { gain: 0.5 + Math.min(0.8, amount * 0.45), rate: 0.95 + R() * 0.15, ref: 8, wet: 0.35 })) { if (amount > 1.2) this.play('hit_glass', x, y - 2, z, { gain: 0.5, ref: 7, delay: 0.35 + R() * 0.3 }); return; }
    const pn = this._out(this._panner(x, y, z, 8, 1), 0.35), n = Math.round(5 + amount * 7); this._burst(this.noise.white, pn, { type: 'highpass', f0: 2500, f1: 5000, gain: 0.4, decay: 0.28 }); for (let i = 0; i < n; i++) this._tone(pn, { type: 'triangle', f0: 2200 + R() * 5200, gain: 0.05 + R() * 0.06, decay: 0.03 + R() * 0.12, delay: 0.03 + R() * (0.6 + amount * 0.5) });
  }
  shot(x, y, z, kind = 'pistol') {
    if (!this._can('shot', x, y, z, 1200)) return; const heavy = kind === 'cannon' ? 2.2 : kind === 'rifle' ? 1.3 : 1, name = kind === 'cannon' ? 'cannon' : kind === 'rifle' ? 'rifle' : 'pistol';
    if (kind === 'cannon') { this.duck(0.8); this._sub(x, y, z, 1.3, 26, 0.7); }
    if (this.play(name, x, y, z, { gain: 0.9 * heavy, ref: 13 * heavy, wet: 0.6 })) return;
    const pn = this._out(this._panner(x, y, z, 12 * heavy, 1), 0.6); this._burst(this.noise.white, pn, { type: 'bandpass', f0: 3200 / heavy, f1: 600 / heavy, q: 0.6, gain: 1.0, decay: 0.09 * heavy }); this._tone(pn, { f0: 190 / heavy, f1: 55 / heavy, gain: 0.8, decay: 0.12 * heavy });
  }
  // one particular gun (gfx/arsenal.js): the same recordings, at its own pitch and weight
  gun(x, y, z, G) {
    if (!this._can('shot', x, y, z, 1200)) return; const g = G.gain, r = G.rate * (0.96 + R() * 0.08); if (this.play(G.snd, x, y, z, { gain: 0.9 * g, rate: r, ref: 13 * g, wet: 0.6 })) { if (G.shot) this._sub(x, y, z, 0.5, 16, 0.22); return; } this.shot(x, y, z, G.snd);
  }
  ricochet(x, y, z) {
    if (!this._can('ricochet', x, y, z, 200)) return; const c = this.app.gfx.camera.position; if (Math.hypot(x - c.x, y - c.y, z - c.z) < 14 && R() < 0.5) this.play('bullet_by', x, y, z, { gain: 0.5, ref: 5, dry: true });
    if (this.play('ricochet', x, y, z, { gain: 0.4, ref: 4, wet: 0.25 })) return; const pn = this._out(this._panner(x, y, z, 4, 1), 0.2), f = 1800 + R() * 2600; this._tone(pn, { type: 'triangle', f0: f, f1: f * 0.55, gain: 0.12, decay: 0.16 }); this._burst(this.noise.white, pn, { type: 'bandpass', f0: 5200, f1: 2600, q: 3, gain: 0.16, decay: 0.05 });
  }
  // sheet metal folding
  crash(x, y, z, power = 1) {
    if (!this._can('crash', x, y, z, 700) || !this._gap(power > 0.7 ? 'crash' : 'clank', 0.06)) return; const k = clamp(power, 0.15, 2); if (k > 0.8) { this._sub(x, y, z, k * 0.45, 10, 0.25); this.duck(k * 0.25); }
    if (this.play(k > 0.65 ? 'crash' : 'hit_metal', x, y, z, { gain: 0.35 + k * 0.6, rate: 1.08 - k * 0.1 + R() * 0.08, ref: 9, wet: 0.35 })) { if (k > 1.1) this.play('hit_metal', x, y, z, { gain: 0.5, ref: 9, delay: 0.09 + R() * 0.1 }); return; }
    const pn = this._out(this._panner(x, y, z, 10, 1), 0.35); this._burst(this.noise.white, pn, { type: 'bandpass', f0: 1900, f1: 420, q: 0.9, gain: 0.5 * k, decay: 0.2 + 0.12 * k }); for (let i = 0; i < 5; i++) this._tone(pn, { type: 'triangle', f0: 260 + R() * 900, f1: 180 + R() * 500, gain: 0.07 * k, decay: 0.12 + R() * 0.3, delay: R() * 0.09 });
  }
  // every car keeps its own horn
  horn(x, y, z, seed = 0.5, len = 0.4, big = false) {
    if (!this._can('horn', x, y, z, 300)) return; if (this.play(big ? 'horn_truck' : 'horn', x, y, z, { pick: big ? -1 : (seed * 7.3) % 1, gain: 0.55, rate: 0.95 + seed * 0.1, dur: len + 0.12, ref: 7, wet: 0.35 })) return;
    const pn = this._out(this._panner(x, y, z, 7, 1.1), 0.25), f = 330 + seed * 130; for (const m of [1, 1.26]) this._tone(pn, { type: 'sawtooth', f0: f * m, gain: 0.05, attack: 0.015, decay: len });
  }
  // the loop in world.js plays the recording; this is only the stand-in
  alarm(x, y, z, seed = 0.5) { if (!this._can('alarm', x, y, z, 220) || this.bank.has('alarm')) return; const pn = this._out(this._panner(x, y, z, 6, 1.2), 0.2), f = 620 + seed * 500; this._tone(pn, { type: 'square', f0: f, f1: f * 1.5, gain: 0.035, attack: 0.02, decay: 0.26 }); this._tone(pn, { type: 'square', f0: f * 1.5, f1: f, gain: 0.035, attack: 0.02, decay: 0.26, delay: 0.3 }); }
  skid(x, y, z, k = 1) {
    if (!this._can('skid', x, y, z, 260)) return; if (this.play('skid', x, y, z, { gain: 0.35 + 0.45 * k, ref: 7, dur: 0.6 + k * 0.9, wet: 0.3 })) return;
    const pn = this._out(this._panner(x, y, z, 7, 1.1), 0.25); this._burst(this.noise.white, pn, { type: 'bandpass', f0: 1500, f1: 1050, q: 7, gain: 0.4 * k, attack: 0.04, decay: 0.7 });
  }
  explosion(x, y, z, size = 1) {
    if (!this._can('explosion', x, y, z, 4000)) return; const c = this.app.gfx.camera.position, d = Math.hypot(x - c.x, y - c.y, z - c.z); this.duck(clamp(1.1 - d / 300, 0, 1)); this._sub(x, y, z, 1.4 * size, 30, 0.9);
    const near = this.play(d < 160 ? 'explosion' : 'explosion_far', x, y, z, { gain: 1.5 * size, rate: 1.05 - size * 0.12, ref: 26, roll: 0.85, wet: 0.7 }); if (near) { if (d < 160) this.play('rubble', x, y, z, { gain: 0.5, ref: 12, delay: 0.5 }); return; }
    const pn = this._out(this._panner(x, y, z, 26, 0.8), 0.7); this._burst(this.noise.white, pn, { f0: 6000, f1: 300, q: 0.4, gain: 0.9, decay: 0.16 }); this._burst(this.noise.brown, pn, { f0: 1100, f1: 60, gain: 1.4 * size, decay: 2.2 });
  }
  // steel and concrete under too much load
  // an electronic beep, heard from where it is
  blip(x, y, z, f = 1760) { if (!this._can('blip', x, y, z, 260)) return; this._tone(this._out(this._panner(x, y, z, 9, 1), 0.1), { type: 'square', f0: f, f1: f, gain: 0.06, attack: 0.003, decay: 0.09 }); }
  groan(x, y, z, k = 1) {
    if (!this._can('groan', x, y, z, 900)) return; const a = this.play('metal_groan', x, y, z, { gain: 0.6 + 0.5 * k, rate: 0.7 + R() * 0.25, ref: 20, wet: 0.6 }); for (let i = 0; i < 1 + k * 2; i++) this.play('crack', x + (R() - 0.5) * 12, y + R() * 8, z + (R() - 0.5) * 12, { gain: 0.4 + 0.4 * k, rate: 0.75 + R() * 0.3, ref: 14, delay: R() * 1.4, wet: 0.5 }); if (a) return;
    const pn = this._out(this._panner(x, y, z, 24, 0.9), 0.6), f = 46 + R() * 34; for (const m of [1, 1.52, 2.27]) this._tone(pn, { type: 'sawtooth', f0: f * m, f1: f * m * (0.62 + R() * 0.2), gain: 0.07 * k / m, attack: 0.25, decay: 1.3 + R() }); this._burst(this.noise.brown, pn, { type: 'bandpass', f0: 320, f1: 140, q: 5, gain: 0.5 * k, attack: 0.15, decay: 1.3 });
  }
  // the whole thing coming down: a long roar with the floors going one after another
  collapse(x, y, z, k = 1) {
    if (!this._can('collapse', x, y, z, 5000)) return; const h = Math.min(30, y); this.duck(1); const rec = this.play('collapse', x, h, z, { gain: 1.8 * k, rate: 0.95 - k * 0.06, ref: 55, roll: 0.75, delay: 0.7, wet: 0.7, attack: 0.5 }); this.play('crack', x, h, z, { gain: 1.3, rate: 0.6, ref: 40, wet: 0.7 }); this.play('metal_groan', x, h, z, { gain: 1.1, rate: 0.6, ref: 36, wet: 0.7 });
    const pn = this._out(this._panner(x, h, z, 60, 0.7), 0.5); this._tone(pn, { f0: 44, f1: 25, gain: 0.8 * k, attack: 1.6, decay: 6 }); if (!rec) this._burst(this.noise.brown, pn, { f0: 260, f1: 70, gain: 1.8 * k, attack: 1.6, decay: 7.5 });
    for (let i = 0; i < 11; i++) { const d = 1.7 + i * 0.42 + R() * 0.3, a = R() * 6.28, q = 6 + R() * 14; if (!this.play(i % 3 ? 'rubble' : 'hit_concrete', x + Math.sin(a) * q, 3, z + Math.cos(a) * q, { gain: 0.9 * k, rate: 0.62 + R() * 0.25, ref: 30, delay: d, wet: 0.5 })) this._burst(this.noise.brown, pn, { f0: 1100, f1: 130, gain: 0.7 * k, decay: 0.4, delay: d }); }
  }
  // body blow or punch
  punch(x, y, z, power = 1) { if (!this._can('punch', x, y, z, 300)) return; this._sub(x, y, z, 0.5 * power, 6, 0.14); if (this.play('hit_body', x, y, z, { gain: 0.9 * power, rate: 0.95 + R() * 0.1, ref: 6, wet: 0.25 })) return; const pn = this._out(this._panner(x, y, z, 6, 1), 0.25); this._burst(this.noise.pink, pn, { f0: 1800, f1: 300, gain: 0.5 * power, decay: 0.08 }); }
  // sonic boom: the double crack, then the long roll, and every car alarm in the street
  boom(x, y, z) {
    if (!this._can('boom', x, y, z, 5000)) return; this.duck(0.9); const pn = this._out(this._panner(x, y, z, 60, 0.6), 0.8); for (const d of [0, 0.1]) this._tone(pn, { f0: 88, f1: 24, gain: 1.0, decay: 0.45, delay: d });
    if (!this.play('boom', x, y, z, { gain: 1.6, ref: 60, roll: 0.7, wet: 0.8 })) for (const d of [0, 0.11]) this._burst(this.noise.white, pn, { type: 'bandpass', f0: 1500, f1: 200, q: 0.5, gain: 0.8, decay: 0.12, delay: d });
    if (!this.play('thunder_far', x, y, z, { gain: 0.9, ref: 60, roll: 0.7, delay: 0.25, wet: 0.5 })) this._burst(this.noise.brown, pn, { f0: 500, f1: 60, gain: 1.0, decay: 3.2, delay: 0.1 });
    for (const c of this.app.traffic.cars) if (c.mode === 1 && !c.burnt && y < 90 && (c.x - x) ** 2 + (c.z - z) ** 2 < 3600 && R() < 0.22) c.alarmT = Math.max(c.alarmT, 5 + R() * 9);
  }
  whoosh(x, y, z, power = 1) { if (!this._can('whoosh', x, y, z, 300)) return; if (this.play('whoosh', x, y, z, { gain: 0.6 * power, ref: 8, wet: 0.2 })) return; this._burst(this.noise.pink, this._out(this._panner(x, y, z, 8, 1)), { type: 'bandpass', f0: 300, f1: 1800, q: 0.9, gain: 0.5 * power, attack: 0.12, decay: 0.5 }); }
  scream(x, y, z, ag = null) {
    if (!this._can('scream', x, y, z, 160) || !this._gap('scream', 0.12)) return; const s = ag && ag.id !== undefined ? this.around.sexOf(ag) : R() < 0.5 ? 'f' : 'm', pick = ag && ag.id !== undefined ? (ag.id * 0.618) % 1 : -1;
    if (this.play('scream_' + s, x, y, z, { gain: 0.55, rate: 0.93 + R() * 0.14, pick, ref: 6, wet: 0.35 })) return; const ctx = this.ctx, t = ctx.currentTime, pn = this._out(this._panner(x, y, z, 5, 1.2), 0.25), f = s === 'f' ? 420 + R() * 260 : 260 + R() * 160, dur = 0.35 + R() * 0.6, o = ctx.createOscillator(); if (!this._room(0.3)) return; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.35, t + dur * 0.35); o.frequency.linearRampToValueAtTime(f * 0.95, t + dur);
    const f1 = ctx.createBiquadFilter(), g = ctx.createGain(); f1.type = 'bandpass'; f1.frequency.value = 1100 + R() * 300; f1.Q.value = 3; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(f1); f1.connect(g); g.connect(pn); o.start(t); o.stop(t + dur + 0.05); this._track(o, g, 0.3);
  }
  gasp(x, y, z) { if (this._can('gasp', x, y, z, 60) && this._gap('gasp', 0.6)) this.play('gasp', x, y, z, { gain: 0.5, ref: 5 }); }
  cheer(x, y, z, size = 1) { if (!this._can('cheer', x, y, z, 250) || this.ctx.currentTime < this._cheerT) return; this._cheerT = this.ctx.currentTime + 1.5; if (this.play('cheer', x, y, z, { gain: 0.7 * size, ref: 11, wet: 0.35 })) return; this._burst(this.noise.pink, this._out(this._panner(x, y, z, 10, 1), 0.4), { type: 'bandpass', f0: 1100, f1: 1500, q: 0.7, gain: 0.3 * size, attack: 0.5, decay: 2.4 }); }
  // interface sounds, not placed in the world
  _flat(name, gain, rate = 1) { const b = this.bank.take(name); if (!b) return false; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(this.uiOut); s.start(); return true; }
  ui(kind) {
    this.count['ui:' + kind] = (this.count['ui:' + kind] || 0) + 1; if (!this.ready) return; const d = this.uiOut;
    if (kind === 'buzz') { if (!this._flat('buzz', 0.35)) for (const dl of [0, 0.22]) this._tone(d, { type: 'square', f0: 155, f1: 150, gain: 0.05, attack: 0.01, decay: 0.14, delay: dl }); }
    else if (kind === 'notify') { this._tone(d, { f0: 880, gain: 0.06, decay: 0.12 }); this._tone(d, { f0: 1320, gain: 0.05, decay: 0.22, delay: 0.09 }); }
    else if (kind === 'tap') this._burst(this.noise.white, d, { type: 'bandpass', f0: 2600, f1: 1800, q: 1.2, gain: 0.05, decay: 0.018 });
    else if (kind === 'shutter') { if (!this._flat('shutter', 0.5)) { this._burst(this.noise.white, d, { type: 'highpass', f0: 3000, gain: 0.12, decay: 0.03 }); this._burst(this.noise.white, d, { type: 'highpass', f0: 2500, gain: 0.1, decay: 0.05, delay: 0.07 }); } }
    else if (kind === 'radio') { if (!this._flat('radio_squelch', 0.25)) { this._burst(this.noise.white, d, { type: 'bandpass', f0: 1800, q: 2, gain: 0.06, decay: 0.09 }); this._tone(d, { type: 'square', f0: 1200, gain: 0.015, decay: 0.05, delay: 0.1 }); } }
    else this._tone(d, { f0: 660, gain: 0.05, decay: 0.08 });
  }
}
