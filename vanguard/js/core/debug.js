// Debug mode: fixed camera spots, frame stepping, and a free camera for looking around.
// The same spots are used for every review round so screenshots can be compared.
import * as THREE from 'three/webgpu';

export const SPOTS = {
  street:   { pos: [-62, 1.7, 52],    look: [-20, 18, 0],    note: 'street corner, looking up at the first block' },
  sunward:  { pos: [70, 1.7, 41],     look: [-200, 9, 41],   note: 'down a street into the low sun' },
  facade:   { pos: [-30, 14, 62],     look: [-34, 22, -10],  note: 'close on the glass tower' },
  midair:   { pos: [-174, 95, 123],   look: [10, 40, -20],   note: 'hovering at tower height over an intersection' },
  high:     { pos: [-420, 420, 520],  look: [0, 0, 0],       note: 'high over the city' },
  skyline:  { pos: [640, 90, -150],   look: [0, 70, 0],      note: 'from the east edge, looking back towards the sun across the roofs' },
  water:    { pos: [-380, 60, 160],   look: [-700, 0, -60],  note: 'over the waterfront, looking across the bay' },
  park:     { pos: [-175, 26, 60],    look: [-250, 0, -30],  note: 'over the park' },
  far:      { pos: [900, 1500, 1500], look: [-300, 0, -200], note: 'very high: city, bay and hills' },
};

export class Debug {
  constructor(app) {
    this.app = app;
    this.spotName = null;
  }
  cam(px, py, pz, tx, ty, tz, fov) {
    const c = this.app.gfx.camera;
    c.position.set(px, py, pz);
    c.lookAt(tx, ty, tz);
    if (fov) { c.fov = fov; c.updateProjectionMatrix(); }
    this.app.cameraHeld = true;         // the game camera leaves it alone until released
    return 'ok';
  }
  spot(name) {
    const s = SPOTS[name];
    if (!s) return 'no such spot: ' + Object.keys(SPOTS).join(', ');
    this.spotName = name;
    return this.cam(...s.pos, ...s.look, s.fov || 62);
  }
  release() { this.app.cameraHeld = false; }
  freeze(on = true) { this.app.frozen = on; }
  // advance exactly n simulation steps while frozen
  stepFrames(n = 1) { this.app._pending = (this.app._pending || 0) + n; return this.app.frame + n; }
}
