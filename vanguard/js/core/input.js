// Input: keyboard + mouse and gamepad, mapped to the same set of actions.
// Axes are read every step; buttons have `down` (held), `pressed` (went down this step) and `released`.
import { params } from './config.js';
import { maps, label } from './keys.js';

// Which key does what lives in keys.js: he can change every one of them in the settings.
const BUTTONS = ['ascend', 'descend', 'boost', 'walk', 'punch', 'heat', 'grab', 'slam', 'stare', 'arrest', 'speak', 'block', 'phone', 'map', 'later', 'weather', 'mute', 'power', 'nextpower', 'gear', 'guards', 'helmet', 'photo', 'pause', 'scan',
  'opt1', 'opt2', 'opt3', 'opt4', 'confirm', 'cancel', 'up', 'down', 'leftTap', 'rightTap'];
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseButtons = new Set();
    this.lookDX = 0; this.lookDY = 0;       // accumulated mouse movement since the last read
    this.wheel = 0;
    this.locked = false;
    this.usingPad = false;
    this.sensitivity = 1;
    this.invertY = false;
    this.state = {};                          // action -> { down, pressed, released }
    for (const b of BUTTONS) this.state[b] = { down: false, pressed: false, released: false };
    this.move = { x: 0, y: 0 };               // x: right, y: forward, each -1..1
    this.look = { x: 0, y: 0 };               // radians to turn this step
    this._padPrev = {};
    this._last = {};
    this.enabled = true;
    this.phoneMode = false;                   // the phone is out: the mouse moves his thumb, not the camera
    this.ptr = { dx: 0, dy: 0, wheel: 0, down: false, back: false, stick: 0 };
    this.wantsLock = !params.nolock;
    this.rebind(); this._bind();
  }

  // read the key table again, after he has changed something
  rebind() { const m = maps(); this.km = m.key; this.pm = m.pad; this.keys?.clear(); this.mouseButtons?.clear(); }

  _bind() {
    this.taps = new Set(); this.clicks = new Set();          // pressed since the last frame, even if already let go again
    // A habit from other games: Ctrl held while moving. The browser closes the tab on Ctrl+W and a page cannot stop
    // that, but it can make the browser ask first. Only while Ctrl is down, so a normal reload or close is not nagged.
    let ctrl = false;
    addEventListener('keydown', e => { ctrl = e.ctrlKey; if (e.ctrlKey && this.km.has(e.code) && this.enabled) e.preventDefault(); }, true);
    addEventListener('keyup', e => { ctrl = e.ctrlKey; }, true);
    addEventListener('beforeunload', e => { if (ctrl) { ctrl = false; e.preventDefault(); e.returnValue = ''; } });
    addEventListener('keydown', e => {
      if (this.km.has(e.code)) { this.keys.add(e.code); if (!e.repeat) this.taps.add(e.code); this.usingPad = false; if (/^(Tab|Space|Arrow|Page|Home|End|Quote|Slash|Backspace)/.test(e.code) && this.enabled || e.code === 'Tab') e.preventDefault(); }
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseButtons.clear(); });
    this.canvas.addEventListener('mousedown', e => {
      // the click that only takes hold of the mouse is not a punch (unless the browser refuses to hand the mouse over)
      if (this.wantsLock && !this.locked && this.enabled) { try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed right now */ } if ((this._asks = (this._asks || 0) + 1) < 2) return; }
      this.mouseButtons.add(e.button); this.clicks.add(e.button); this.usingPad = false;
    });
    addEventListener('mouseup', e => this.mouseButtons.delete(e.button));
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (this.locked) { this.lookDX += e.movementX; this.lookDY += e.movementY; }
      else if (!this.wantsLock && (this.mouseButtons.size || params.nolock)) {
        // no pointer lock (automated checks): use position changes
        if (this._mx !== undefined) { this.lookDX += e.clientX - this._mx; this.lookDY += e.clientY - this._my; }
      }
      this._mx = e.clientX; this._my = e.clientY;
    });
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.canvas; this._asks = 0; this.onLockChange?.(this.locked); });
  }

  releasePointer() { if (document.pointerLockElement) document.exitPointerLock(); }

  // Called once per rendered frame, before the simulation steps.
  poll() {
    const s = {};
    for (const b of BUTTONS) s[b] = false;
    let mx = 0, my = 0, lx = 0, ly = 0;
    if (this.enabled) {
      const go = a => { if (a === 'fwd') my += 1; else if (a === 'back') my -= 1; else if (a === 'left') mx -= 1; else if (a === 'right') mx += 1; else s[a] = true; };
      for (const code of this.taps.size ? new Set([...this.keys, ...this.taps]) : this.keys) {
        for (const a of this.km.get(code) || []) go(a);
      }
      const mb = b => this.mouseButtons.has(b) || this.clicks.has(b);
      for (let b = 0; b < 3; b++) if (mb(b)) for (const a of this.km.get('Mouse' + b) || []) go(a);
      lx += this.lookDX * 0.0022 * this.sensitivity;
      ly += this.lookDY * 0.0022 * this.sensitivity * (this.invertY ? -1 : 1);
    }
    if (this.phoneMode) {
      const P = this.ptr; P.dx += this.lookDX; P.dy += this.lookDY; P.wheel += this.wheel; P.stick = 0;
      P.down = this.mouseButtons.has(0) || this.clicks.has(0); P.back = this.mouseButtons.has(2) || this.clicks.has(2) || this.keys.has('Backspace');
      lx = ly = 0; s.punch = s.heat = s.stare = s.grab = s.slam = s.arrest = false;
    }
    /* a mode that takes the action keys for itself (decorating): the game sees them as up, the mode reads this.raw */
    if (this.mask) { const R = this.raw || (this.raw = {}), H = this.rawHit || (this.rawHit = {}); for (const a of this.mask) { if (s[a] && !R[a]) H[a] = true;          /* went down: kept until the mode has read it */ R[a] = s[a]; s[a] = false; } R.boost = s.boost; } else { this.raw = null; this.rawHit = null; }
    this.taps.clear(); this.clicks.clear();
    if (this.wheel && this.enabled && !this.phoneMode && !this.mask) this.spun = Math.sign(this.wheel);          /* kept until a step has seen it */
    this.wheel = 0;
    this.lookDX = 0; this.lookDY = 0;
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const dz = v => Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84;
      const ax = dz(p.axes[0] || 0), ay = dz(p.axes[1] || 0), rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
      let any = Math.abs(ax) + Math.abs(ay) + Math.abs(rx) + Math.abs(ry) > 0;
      if (this.enabled && this.phoneMode) {
        // on the phone: right stick moves the thumb, left stick still flies him, A taps, B goes back, triggers scroll
        mx += ax; my -= ay;
        const P = this.ptr; P.dx += rx * 14; P.dy += ry * 14;
        P.stick = (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0);
        if (p.buttons[0]?.pressed) P.down = true;
        if (p.buttons[1]?.pressed) P.back = true;
      } else if (this.enabled) {
        mx += ax; my -= ay;
        lx += rx * Math.abs(rx) * 0.055 * this.sensitivity;
        ly += ry * Math.abs(ry) * 0.04 * this.sensitivity * (this.invertY ? -1 : 1);
      }
      p.buttons.forEach((b, i) => {
        if (b.pressed || b.value > 0.4) { any = true; for (const a of this.pm.get(i) || []) if (this.enabled && !(this.phoneMode && a !== 'phone' && a !== 'pause' && a !== 'map')) { if (a === 'fwd') my += 1; else if (a === 'back') my -= 1; else if (a === 'left') mx -= 1; else if (a === 'right') mx += 1; else s[a] = true; } }
      });
      if (any) this.usingPad = true;
      this.pad = p;
      break;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    this.move.x = mx; this.move.y = my;
    this.look.x = lx; this.look.y = ly;
    for (const b of BUTTONS) {
      const st = this.state[b], was = st.down;
      // edges stay set until a simulation step has seen them (frames can outnumber steps)
      st.down = s[b]; st.pressed = st.pressed || (s[b] && !was); st.released = st.released || (!s[b] && was);
    }
  }

  // Buttons are edge-triggered once per frame; steps after the first in the same frame must not see the edge again.
  clearEdges() { for (const b of BUTTONS) { this.state[b].pressed = false; this.state[b].released = false; } this.spun = 0; }

  down(a) { return this.state[a].down; }
  pressed(a) { return this.state[a].pressed; }
  released(a) { return this.state[a].released; }

  rumble(strength = 0.5, ms = 120) {
    const act = this.pad && this.pad.vibrationActuator;
    if (act && this.usingPad) act.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }).catch(() => {});
  }

  // Name of the control for an action, for on-screen hints.
  label(a) {
    return label(a, this.usingPad);
  }
}
