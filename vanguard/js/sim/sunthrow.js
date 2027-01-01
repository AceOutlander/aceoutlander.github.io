// A criminal, the sun, and the straight line between them. Held by the collar, high enough, by day, with the sun in the
// middle of the view: the throw does not come back down. It is a killing, and it is judged as one.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { placeName } from '../world/names.js';

const D = new THREE.Vector3(), pick = a => a[Math.floor(Math.random() * a.length)];
export const HIGH = 500, FLIGHT = 9;
const SEEN = ['did he just throw a guy INTO THE SUN', 'I watched a man go up until he was a dot and then the dot went *tink*', 'nobody talk to me about sunscreen today', 'ok so the sun did a little sparkle and my physics teacher has left the building', 'he was a mugger. he had a mother. he is weather now.', 'I am a big fan. I am also never jaywalking again.'];
const NEWS = ['CRIMINAL THROWN INTO SUN, WITNESSES SAY "IT TWINKLED"', 'ASTRONOMERS DECLINE TO COMMENT ON SMALL FLASH'];

export class SunThrow {
  constructor(app) { this.app = app; this.fly = null; }
  get up() { return this.app.sky.sunDirU.value.y > 0.03 && this.app.sky.sunK.value > 0.05; }
  // is he lined up for it: high, holding somebody, the sun in front of him
  ready(aim = this.app.player.aim) { const h = this.app.powers.held; return h?.kind === 'person' && this.app.player.altitude > HIGH && this.up && aim.dot(this.app.sky.sunDirU.value) > 0.955; }
  hint() { const h = this.app.powers.held; if (h?.kind !== 'person') return null; if (this.ready()) return [['punch', 'Throw them into the sun'], ['grab', 'Let go']]; if (this.up && this.app.player.altitude > HIGH * 0.6) return [['look', this.app.player.altitude > HIGH ? 'Aim at the sun...' : 'Higher...'], ['punch', 'Throw'], ['grab', 'Let go']]; return null; }

  throwIt(h) {
    const app = this.app, ag = h.ag, p = app.player, w = app.rep.witnessesOf(h.x, h.y + 1, h.z, 70); app.crowd.release(ag); for (const c of app.crimes.list) for (const th of c.thugs) if (th.ag === ag) { th.mode = 'down'; th.armed = false; c.lethal = true; if (c.state === 'active') app.crimes._freed(c); }          /* he did not run away, whatever the news would like to say */
    ag.state = S.SCRIPT; ag.speed = 0; ag.victim = true; app.people.play(ag.id, app.people.hasClip(ag.id, 'scared') ? 'scared' : 'hands_up', 0.1);
    this.fly = { ag, t: 0, x: ag.x, y: ag.y, z: ag.z, dir: D.copy(app.sky.sunDirU.value).clone().normalize(), d: 0, v: 90, w, thug: ag.kind === 'thug', at: { x: h.x, y: h.y, z: h.z } }; app.hero.once(app.hero.first('throw_one_hand', 'wave'), 0.05, 1.6); app.audio?.whoosh(p.pos.x, p.pos.y, p.pos.z, 1.8); app.audio?.boom?.(p.pos.x, p.pos.y, p.pos.z); app.audio?.scream?.(ag.x, ag.y, ag.z); app.fx.ring(ag.x, ag.y, ag.z, 20); app.cam.addShake(0.5);
  }
  step(dt) {
    const f = this.fly; if (!f) return; const app = this.app; f.t += dt; if (f.ag && f.ag.kind === 'staff' && app.loyal && f.t > 1) { const a = f.ag; app.particles?.dustBurst?.(a.x, a.y, a.z, 0, 1, 0, 0.5, [0.9, 0.9, 0.9], 8); a.victim = false; app.loyal.away(a, 'sun', 5); this.fly = null; return; }          /* one of his own: slips out, and is home in a moment with a smoking jacket */ if (f.ag) { f.v = Math.min(1500, f.v + 160 * dt); f.d += f.v * dt; const x = f.x + f.dir.x * f.d, y = f.y + f.dir.y * f.d, z = f.z + f.dir.z * f.d; app.crowd.carry(f.ag, x, y, z, f.ag.yaw + dt * 5); if (f.t < 2.2 && (f.p = (f.p || 0) + dt) > 0.05) { f.p = 0; app.particles.spawn(1, x, y, z, { size: 0.5, grow: 2, life: 1.2, alpha: 0.3, color: [0.85, 0.85, 0.85], drag: 1, gravity: 0 }); } if (f.d > 3200 || f.t > FLIGHT - 1) { f.ag.dead = true; f.ag.victim = false; app.crowd.remove(f.ag); f.ag = null; } }
    if (f.t >= FLIGHT && !f.lit) { f.lit = true; this._flash(f.dir); this._told(f); } if (f.t > FLIGHT + 1.4) this.fly = null;
  }
  // one small star, for less than a second
  _flash(dir) {
    if (!this.star) { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,120,20,.95)'); r.addColorStop(0.16, 'rgba(255,130,25,.75)'); r.addColorStop(0.45, 'rgba(255,150,40,.16)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const star = (R, q, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? q : R; g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); } g.fill(); }; star(62, 7, 'rgba(255,105,10,.95)'); star(34, 4, '#fff');          /* orange, because behind it everything is already white */ const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, depthTest: false, transparent: true, fog: false }); this.star = new THREE.Sprite(m); this.star.frustumCulled = false; this.star.renderOrder = 20; this.app.gfx.scene.add(this.star); }
    this.star.visible = true; this.dir = dir; this.k = 0; this.app.audio?.play?.('hit_metal', 0, 0, 0, { gain: 0.0 }); this.app.audio?.ui?.('notify');
  }
  frame(dt) { const s = this.star; if (!s?.visible) return; this.k += dt; if (this.k > 0.9) { s.visible = false; return; } const c = this.app.gfx.camera.position, e = Math.sin(Math.min(1, this.k / 0.9) * 3.1416); s.position.copy(c).addScaledVector(this.dir, 900); s.scale.setScalar(130 * e + 1); s.material.opacity = e; }
  _told(f) {
    const app = this.app, P = app.progress, n = f.w.count, at = f.at, love = app.rep.love; P.stats.sun = (P.stats.sun || 0) + 1; app.rep.report({ type: EV.CIVILIAN_HURT, x: at.x, y: at.y + 1, z: at.z, killed: 1, method: 'sun', target: f.thug ? 'thug' : 'civilian', witnesses: f.w, detail: { sun: true, place: placeName(at.x, at.z) } }); if (love > 45) app.rep.nudge(-5, 0, 'threw somebody into the sun');
    app.hud?.toast(P.stats.sun === 1 ? 'Achievement: Solar powered' : 'Into the sun', P.stats.sun === 1 ? 'You threw somebody into the sun. Eight light minutes, one way.' : `That is ${P.stats.sun} now. The sun has not changed.`, 'rank'); P.save();
    if (n) { const F = app.phone?.feed, l = SEEN.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(5, 2 + Math.floor(n / 3))); l.forEach((t, i) => app.conductor.later(3 + i * 6, () => F?.post({ author: F._witness(), text: t, tone: 'bad', cat: 'lethal_thug', weight: 4 }))); app.conductor.later(9, () => app.news?.push(pick(NEWS), 'bad')); }
  }
}
