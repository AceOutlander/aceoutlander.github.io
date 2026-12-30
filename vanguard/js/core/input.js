// Input: keyboard + mouse and gamepad, mapped to the same set of actions.
// Axes are read every step; buttons have `down` (held), `pressed` (went down this step) and `released`.
import { params } from './config.js';

const KEYMAP = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  // Fly down is never Ctrl: with W held that is the browser's own "close tab".
  Space: 'ascend', KeyC: 'descend', ShiftLeft: 'boost', ShiftRight: 'boost',
  KeyE: 'grab', KeyF: 'slam', KeyQ: 'stare', KeyR: 'arrest', KeyV: 'speak', KeyB: 'block', KeyX: 'block',
  KeyP: 'phone', KeyM: 'map', KeyG: 'photo', KeyT: 'later', KeyY: 'weather', KeyN: 'mute', KeyH: 'helmet', Escape: 'pause', Tab: 'scan',
  Digit1: 'opt1', Digit2: 'opt2', Digit3: 'opt3', Digit4: 'opt4', Enter: 'confirm', Backspace: 'cancel',
};
const BUTTONS = ['ascend', 'descend', 'boost', 'punch', 'heat', 'grab', 'slam', 'stare', 'arrest', 'speak', 'block', 'phone', 'map', 'later', 'weather', 'mute', 'helmet', 'photo', 'pause', 'scan',
  'opt1', 'opt2', 'opt3', 'opt4', 'confirm', 'cancel', 'up', 'down', 'leftTap', 'rightTap'];
// standard gamepad layout
const PADMAP = { 0: 'ascend', 1: 'descend', 2: 'punch', 3: 'grab', 4: 'stare', 5: 'slam', 6: 'heat', 7: 'boost', 8: 'map', 9: 'pause', 10: 'boost', 11: 'arrest',
  12: 'phone', 13: 'scan', 14: 'leftTap', 15: 'rightTap' };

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
    this._bind();
  }

  _bind() {
    this.taps = new Set(); this.clicks = new Set();          // pressed since the last frame, even if already let go again
    // A habit from other games: Ctrl held while moving. The browser closes the tab on Ctrl+W and a page cannot stop
    // that, but it can make the browser ask first. Only while Ctrl is down, so a normal reload or close is not nagged.
    let ctrl = false;
    addEventListener('keydown', e => { ctrl = e.ctrlKey; if (e.ctrlKey && KEYMAP[e.code] && this.enabled) e.preventDefault(); }, true);
    addEventListener('keyup', e => { ctrl = e.ctrlKey; }, true);
    addEventListener('beforeunload', e => { if (ctrl) { ctrl = false; e.preventDefault(); e.returnValue = ''; } });
    addEventListener('keydown', e => {
      if (KEYMAP[e.code]) { this.keys.add(e.code); if (!e.repeat) this.taps.add(e.code); this.usingPad = false; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); }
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
      for (const code of this.taps.size ? new Set([...this.keys, ...this.taps]) : this.keys) {
        const a = KEYMAP[code];
        if (a === 'fwd') my += 1; else if (a === 'back') my -= 1; else if (a === 'left') mx -= 1; else if (a === 'right') mx += 1;
        else if (a) s[a] = true;
      }
      const mb = b => this.mouseButtons.has(b) || this.clicks.has(b);
      if (mb(0)) s.punch = true;
      if (mb(2)) s.heat = true;
      if (mb(1)) s.stare = true;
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
        if (b.pressed || b.value > 0.4) { any = true; const a = PADMAP[i]; if (a && this.enabled && !(this.phoneMode && a !== 'phone' && a !== 'pause' && a !== 'map')) s[a] = true; if (i === 12 && this.enabled) s.up = true; }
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
  clearEdges() { for (const b of BUTTONS) { this.state[b].pressed = false; this.state[b].released = false; } }

  down(a) { return this.state[a].down; }
  pressed(a) { return this.state[a].pressed; }
  released(a) { return this.state[a].released; }

  rumble(strength = 0.5, ms = 120) {
    const act = this.pad && this.pad.vibrationActuator;
    if (act && this.usingPad) act.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }).catch(() => {});
  }

  // Name of the control for an action, for on-screen hints.
  label(a) {
    const kb = { move: 'WASD', look: 'Mouse', ascend: 'Space', descend: 'C', boost: 'Shift', punch: 'Left click', heat: 'Right click', grab: 'E', slam: 'F',
      stare: 'Q', arrest: 'R', speak: 'V', block: 'B', phone: 'P', map: 'M', pause: 'Esc', scan: 'Tab', wheel: 'Wheel', later: 'T', weather: 'Y', photo: 'G', opt1: '1', opt2: '2', opt3: '3' };
    const pad = { move: 'L stick', look: 'R stick', ascend: 'A', descend: 'B', boost: 'RT', punch: 'X', heat: 'LT', grab: 'Y', slam: 'RB',
      stare: 'LB', arrest: 'R3', speak: 'L3', block: 'LB', phone: 'D-pad up', map: 'Back', pause: 'Start', scan: 'D-pad down', later: 'Settings', weather: 'Settings', photo: 'Pause menu', leftTap: 'D-pad left', rightTap: 'D-pad right' };
    return (this.usingPad ? pad : kb)[a] || a;
  }
}
