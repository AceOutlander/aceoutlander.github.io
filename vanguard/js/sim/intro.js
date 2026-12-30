// Where a session begins: on his own terrace over the avenue. Somebody new to it gets a short first flight: take off,
// fly to a mark, stop one hold-up, look at the phone. Nothing is locked meanwhile, and doing something else is fine.
const STEPS = ['Take off', 'First flight', 'First call', 'What they say'];

export class Intro {
  constructor(app) { this.app = app; this.i = -1; this.t = 0; this.crime = null; this.el = document.createElement('div'); this.el.className = 'hud-goal'; app.hud.root.append(this.el); }
  get on() { return this.i >= 0; }

  // stand him at the open edge of the terrace, looking down the avenue
  place() {
    const app = this.app, p = app.player, at = app.penthouse?.edge?.() || null; if (!at) return; p.teleport(at.x, at.y, at.z); p.mode = 'ground'; p.onGround = true; p.yaw = at.yaw; app.cam.yaw = at.yaw; app.cam.pitch = -0.16; app.cam.snap?.();
  }
  begin() { this.i = 0; this.t = 0; this.app.crimes.timer = 1e6; this._say(); }
  end(quiet) { if (!this.on) return; this.i = -1; this.el.classList.remove('on'); const w = this.app.waypoint; if (w?.intro) this.app.waypoint = null; this.app.crimes.timer = Math.min(this.app.crimes.timer, 30); this.app.progress.introDone?.(); if (!quiet) this.app.hud.toast('Harrow Bay', 'The city is yours. Calls for help come in on the police radio. E at home opens your wardrobe.'); }

  _say(extra = '') {
    const L = a => `<kbd>${this.app.input.label(a)}</kbd>`, i = this.i;
    const text = [`Press ${L('ascend')} to leave the ground.`, `Look where you want to go, ${this.app.input.usingPad ? 'push ' + L('move') + ' forward and hold' : 'hold ' + L('fwd') + ' and'} ${L('boost')} to boost. Fly to the copper marker. ${L('descend')} takes you down.`,
      `Someone is being held up at the red marker. Land by the gunman. A tap on ${L('punch')} knocks him out, ${L('arrest')} arrests him, ${L('stare')} scares him. Holding ${L('punch')} back first kills.`, `Everyone had a phone out. Press ${L('phone')} to read what the city makes of it.`][i];
    this.el.innerHTML = `<small>${i + 1} of ${STEPS.length} · ${STEPS[i]}</small>${text}${extra}`; this.el.classList.add('on'); this._label = this.app.input.usingPad;
  }
  _next() { this.i++; this.t = 0; if (this.i >= STEPS.length) return this.end(); this.app.audio?.ui?.('notify'); this._say(); }

  step(dt) {
    if (!this.on) return; const app = this.app, p = app.player, q = p.pos; this.t += dt; if (this._label !== app.input.usingPad) this._say();
    if (app.escalation.level > 1 || app.rep.fear > 40) return this.end(true);
    if (this.i === 0) { if (p.mode === 'air' && this.t > 0.6) this._next(); return; }
    if (this.i === 1) {
      if (!this.mark) { const f = { x: -Math.sin(app.cam.yaw), z: -Math.cos(app.cam.yaw) }, b = app.city.bounds, along = Math.abs(f.z) >= Math.abs(f.x) ? 'z' : 'x', m = this.mark = { x: q.x, z: q.z, y: 42 }; m[along] += Math.sign(f[along]) * 420; m.x = Math.max(b.x0 + 60, Math.min(b.x1 - 60, m.x)); m.z = Math.max(b.z0 + 60, Math.min(b.z1 - 60, m.z)); const av = this._avenue(m); m.x = av.x; m.z = av.z; app.waypoint = { ...m, label: 'Fly here', t: app.time, intro: true }; }
      if (Math.hypot(q.x - this.mark.x, q.z - this.mark.z) < 55) { app.waypoint = null; this._next(); }
      else if (!app.waypoint && this.t > 2) app.waypoint = { ...this.mark, label: 'Fly here', t: app.time, intro: true };
      return;
    }
    if (this.i === 2) {
      if (!this.crime) { this.wait = (this.wait || 0) - dt; if (this.wait > 0) return; this.wait = 1.5; const k = app.crimes.start({ x: q.x + p.fwd.x * 60, z: q.z + p.fwd.z * 60 }); if (k) { this.crime = k; k.easy = true; k.limit = 400; for (const t of k.thugs) t.ag.brave = 0.6; } else if (this.t > 25) this.end(); return; }
      if (this.crime.state !== 'active') this._next(); return;
    }
    if (this.i === 3 && (app.phone.isOpen || this.t > 14)) { this.seen = (this.seen || 0) + dt; this.el.classList.remove('on'); if (this.seen > 2 || this.t > 14) this.end(); }
  }
  // the middle of the nearest street running north and south
  _avenue(m) { let best = m.x, bd = 1e9; for (const x of this.app.city.xs) { const d = Math.abs(x - m.x); if (d < bd) { bd = d; best = x; } } return { x: best, z: m.z }; }
}
