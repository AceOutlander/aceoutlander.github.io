// The block: both fists up before his face for as long as the button is held. It takes most of a blow (a charge, a thrown car,
// a dive, heat vision, shells) and he turns to face whoever he is fighting. Raised in the last moment before the blow, it
// takes all of it and throws the attacker off balance. Every blow costs guard; with none left it breaks, so it cannot
// be held for a whole fight. Nothing blocks a falling building, or hands that already have hold of him.
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const COST = { fist: 24, charge: 34, car: 28, dive: 30 }, PERFECT = 0.3, REST = 0.35;

export class Guard {
  constructor(app) { this.app = app; this.yaw = 0; this.blocks = this.perfects = this.breaks = 0; this.reset(); }
  reset() { this.on = false; this.t = 0; this.k = 0; this.power = 100; this.broken = 0; this.drop = 0; this.jolt = 0; this.idle = 9; this.fresh = false; }

  step(dt, input) {
    const app = this.app, p = app.player, R = app.rival, duel = !!R?.fighting;
    if (this.broken && (this.broken = Math.max(0, this.broken - dt)) === 0) this.power = Math.max(this.power, 40);          /* back up, good for one more */ this.drop = Math.max(0, this.drop - dt); this.jolt = Math.max(0, this.jolt - dt * 4.5);
    if (this.on && (input.pressed('punch') || input.pressed('grab'))) this.drop = 0.45;          /* a blow out of the block: the arms come down for it */
    const want = input.down('block');
    const sh = app.gear?.out === 'bulwark' && !app.gear.fly, on = want && !app.gear?.rides(input) && !this.drop && !this.broken && !app.powers.held && !p.slam && !app.phone?.isOpen && !app.saga?.scene && !(R?.on && R.outT > 0) && !(duel && ['haul', 'seize'].includes(R.state));
    if (on && !this.on) { this.t = 0; this.fresh = this.idle > REST; app.audio?.whoosh(p.pos.x, p.pos.y + 1.2, p.pos.z, 0.3); }
    this.on = on;
    if (on) { this.t += dt; this.idle = 0; this.power = Math.max(Math.min(this.power, 20), this.power - (sh ? 1.5 : 4) * dt); } else { this.idle += dt; if (this.idle > 0.7 && !this.broken) this.power = Math.min(100, this.power + 24 * (app.skills?.has('tough', 4) ? 2 : 1) * (1 + 0.4 * (app.staff?.k('engineer') || 0)) * dt); }
    this.k = cl(this.k + (on ? dt / 0.09 : -dt / 0.16));
    if (duel) { const x = R.pos.x - p.pos.x, z = R.pos.z - p.pos.z; if (Math.hypot(x, z) > 0.4) this.yaw = Math.atan2(-x, -z); } else this.yaw = app.cam.yaw;
  }

  // a blow meets the block. Says how much of it gets through (k), and whether it was caught at the last moment or broke the guard
  take(kind, dx, dy, dz) {
    const app = this.app, p = app.player.pos, x = p.x - dx * 0.55, y = p.y + 1.35, z = p.z - dz * 0.55; this.jolt = 1; app.perks?.blocked(x, y, z);
    if (this.fresh && this.t < PERFECT) { this.perfects++; this.power = Math.min(100, this.power + 20); app.particles.sparks(x, y, z, -dx, 0.5, -dz, 40, [1, 0.85, 0.5]); app.fx.ring(x, y, z, 12); app.audio?.play('hit_metal', x, y, z, { gain: 1, ref: 20 }); app.audio?.boom?.(x, y, z); app.cam.addShake(0.45); app.input.rumble?.(0.9, 160); return { k: 0, perfect: true }; }
    this.power -= (COST[kind] || 25) * (app.gear?.cover ? 0.5 : 1) * (app.perks?.guard || 1) * (app.skills?.has('tough', 9) ? 0.71 : 1); app.particles.sparks(x, y, z, -dx, 0.4, -dz, 18, [1, 0.75, 0.45]); app.audio?.play('hit_metal', x, y, z, { gain: 0.8, ref: 16 }); app.cam.addShake(0.4); app.input.rumble?.(0.6, 110);
    if (this.power <= 0) { this._break(); return { k: 0.6, broke: true }; } this.blocks++; return { k: app.gear?.cover ? 0.08 : 0.18 };
  }
  // something that goes on (heat vision) or bursts (a shell): what share still reaches him
  soak(cost) { if (!this.on) return 1; this.jolt = Math.max(this.jolt, 0.35); this.power -= cost * (this.app.gear?.cover ? 0.5 : 1) * (this.app.perks?.guard || 1) * (this.app.skills?.has('tough', 9) ? 0.71 : 1); if (this.power <= 0) this._break(); return this.app.gear?.cover ? 0.1 : 0.25; }
  _break() { const p = this.app.player.pos; if (this.app.skills?.unbreak) { this.power = 45; return; } this.power = 0; this.broken = 2.4; this.on = false; this.breaks++; this.app.hero.once('stagger_back', 0.05, 1); this.app.audio?.play('energy_hit', p.x, p.y + 1, p.z, { gain: 0.8, ref: 16 }); }
  // is something on its way that he could block right now (for the hint on the screen)
  get tell() { const R = this.app.rival; return !!R?.fighting && (R.state === 'charge' || R.state === 'dive' || R.state === 'beam' || !!R.thrown); }
}
