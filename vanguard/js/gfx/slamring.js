// The ring on the ground while he charges a shockwave landing: where it will land and how far it reaches. The inner ring
// is where people get hurt; both turn red when a bystander stands inside it. A line on the screen says how many.
import * as THREE from 'three/webgpu';

export const HOLD = 0.5;          /* seconds the key must be held for the big one */

export class SlamRing {
  constructor(app) {
    this.app = app; this.t = 0; this.info = null; this.g = new THREE.Group(); this.g.visible = false;
    const ring = (a, b, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 5; this.g.add(m); return m; };
    this.outer = ring(0.965, 1, 0.9); this.inner = ring(0.52, 0.55, 0.75); this.fill = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.12, depthWrite: false })); this.fill.renderOrder = 4; this.g.add(this.fill);
    app.gfx.scene.add(this.g); const d = this.el = document.createElement('div'); d.className = 'hud-slam'; app.hud?.root?.append(d);
  }
  // the ground straight under him
  _under() { const p = this.app.player.pos, S = this.app.solids, h = S.raycast(p.x, p.y + 0.3, p.z, 0, -1, 0, 600, this._ray || (this._ray = {})); return h ? p.y + 0.3 - h.t : (S.groundAt?.(p.x, p.z) ?? 0); }
  step(dt) {
    const app = this.app, P = app.player, c = P.charge, big = P.slam && P.slam.big, on = !!(c && c.t > 0.12) || !!big;
    if (!on) { if (this.g.visible) { this.g.visible = false; this.el.classList.remove('on'); this.info = null; } return; }
    const k = c ? Math.min(1, c.t / HOLD) : 1, R = 15 * (app.progress?.k.shock || 1);
    if (!big || !this.at) { const y = this._under(); this.at = { x: P.pos.x, y, z: P.pos.z }; }
    if ((this.t -= dt) <= 0 || !this.info) { this.t = 0.1; this.info = app.powers.slamWho(this.at.x, this.at.y, this.at.z, app.progress?.k.shock || 1); }
    const I = this.info, red = I.civ > 0, col = red ? 0xff3b30 : I.hit > 0 ? 0xffc04a : 0x9fd8ff, pulse = 0.75 + 0.25 * Math.sin(app.time * (red ? 14 : 6));
    this.g.visible = true; this.g.position.set(this.at.x, this.at.y + 0.1, this.at.z); this.g.scale.set(R, 1, R); for (const m of [this.outer, this.inner, this.fill]) m.material.color.setHex(col);
    this.outer.material.opacity = (0.35 + 0.55 * k) * pulse; this.inner.material.opacity = k >= 1 ? 0.8 * pulse : 0.3; this.fill.material.opacity = k >= 1 ? (red ? 0.22 : 0.12) : 0.05; this.fill.scale.setScalar(k);
    const who = I.hit ? `${I.hit} ${I.hit === 1 ? 'person' : 'people'} in the blast` + (I.civ ? `, ${I.civ} of them bystander${I.civ === 1 ? '' : 's'}` : ', no bystanders') : 'Nobody in the blast';
    const t = (k < 1 ? 'Charging…  ' : 'SHOCKWAVE READY  ') + who + (big ? '' : `  ·  let go to drop  ·  ${app.input.label('block')} cancels`), cls = 'hud-slam on' + (red ? ' red' : '') + (k >= 1 ? ' full' : '');
    if (this._t !== t) { this._t = t; this.el.textContent = t; } if (this.el.className !== cls) this.el.className = cls;
    if (!big) this.at = null;
  }
}
