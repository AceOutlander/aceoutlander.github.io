// Vanguard's phone: a real object in his hand. Opening it brings the camera in close so the screen can be read;
// the city keeps running behind it and he can still fly. The screen is a canvas drawn by the HARK app.
import * as THREE from 'three/webgpu';
import { texture, uv, uniform, vec3, float } from 'three/tsl';
import { Hark, SW, SH } from './hark.js';
import { Feed } from './feed.js';
import { PhoneOS } from './os.js';
import { EV } from '../core/events.js';
import { settings, saveSettings } from '../core/settings.js';

export const NOTIFY = { all: 'All', important: 'Important only', muted: 'Muted' };

// from assets/hero/manifest.json: where a phone sits in each hand (bone space)
const GRIP = {
  hand_l: { p: [0.0604, 0.0202, 0.0], q: [0.55593, 0.55181, 0.44799, -0.431] },
  hand_r: { p: [0.0605, 0.0184, 0.0078], q: [-0.44799, -0.431, -0.55592, 0.55181] },
};
const W = 0.072, H = 0.148, D = 0.0082;

function rounded(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

export class Phone {
  constructor(app) {
    this.app = app;
    this.isOpen = false; this.t = 0; this.mode = 'read';      // 'read' | 'selfie'
    this.canvas = document.createElement('canvas'); this.canvas.width = SW; this.canvas.height = SH;
    this.feed = new Feed(app, app.seed || 1);
    this.ui = new Hark(app, this.feed, this.canvas); this.os = new PhoneOS(app, this, this.ui); this.ui.os = this.os;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.tex.magFilter = THREE.LinearFilter;
    this.bright = uniform(0);
    this._build();
    this.buzzT = 0; this.pending = 0;
    this.feed.on(p => this._notify(p));
    this._v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this._q = new THREE.Quaternion(); this._m = new THREE.Matrix4();
    this.ui.draw(); this.tex.needsUpdate = true;
  }

  _build() {
    const g = this.group = new THREE.Group(); g.name = 'phone';
    const body = new THREE.Mesh(
      new THREE.ExtrudeGeometry(rounded(W, H, 0.0095), { depth: D - 0.0016, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 3, curveSegments: 8 }),
      new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.85, roughness: 0.32 }));
    body.position.z = -(D - 0.0016) / 2; body.castShadow = true;
    g.add(body);
    // the glass: black, mirror-smooth, lit from behind by the screen
    const sg = new THREE.ShapeGeometry(rounded(W - 0.0046, H - 0.0046, 0.0076), 8);
    const pos = sg.attributes.position, uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uvs[i * 2] = pos.getX(i) / (W - 0.0046) + 0.5; uvs[i * 2 + 1] = pos.getY(i) / (H - 0.0046) + 0.5; }
    sg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const glass = new THREE.MeshPhysicalNodeMaterial();
    glass.colorNode = vec3(0.012, 0.012, 0.014); glass.roughnessNode = float(0.03); glass.metalnessNode = float(0); glass.ior = 1.65;      // coated glass: a clear reflection of the sky
    glass.emissiveNode = texture(this.tex, uv()).rgb.mul(this.bright);
    const screen = this.screen = new THREE.Mesh(sg, glass); screen.position.z = D / 2 + 0.0002;
    g.add(screen);
    // camera bump on the back, lens on the front
    const lensM = new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0.4, roughness: 0.1 });
    const bump = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.0018), new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.8, roughness: 0.3 })); bump.position.set(-0.014, 0.05, -D / 2 - 0.0008); g.add(bump);
    for (const [x, y] of [[-0.02, 0.056], [-0.008, 0.056], [-0.014, 0.044]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.001, 16), lensM); l.rotation.x = Math.PI / 2; l.position.set(x, y, -D / 2 - 0.002); g.add(l); }
    for (const [y, h] of [[0.03, 0.016], [0.008, 0.01]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.0012, h, 0.003), body.material); b.position.set(W / 2 + 0.0004, y, 0); g.add(b); }
    // the screen lights whatever it faces: his face, his chest
    this.light = new THREE.PointLight(0xbfd4ff, 0, 1.3, 2); this.lightAt = new THREE.Object3D(); this.lightAt.position.set(0, 0.01, -0.001); g.add(this.lightAt); this.app.gfx.scene.add(this.light);   // always in the scene: a light that comes and goes makes every shader compile again
      // just behind the glass, so it lights his face without a hot spot on the screen
    g.visible = false;
    this._hand = null;
    this.app.gfx.scene.add(g);            // parked in the scene until a hand takes it (keeps the light count constant)
  }

  _attach(bone) {
    if (this._hand === bone) return;
    const b = this.app.hero.bones[bone]; if (!b) return;
    this._hand = bone;
    b.add(this.group);
    const G = GRIP[bone], s = new THREE.Vector3(); b.getWorldScale(s);
    this.group.position.set(G.p[0], G.p[1], G.p[2]).divideScalar(1);
    this.group.quaternion.set(G.q[0], G.q[1], G.q[2], G.q[3]);
    this.group.scale.setScalar(1 / (s.x || 1));
    if (Math.abs(s.x - 1) > 0.01) this.group.position.multiplyScalar(1 / s.x);
    // the suggested grip puts the phone inside the hand: lift it clear of the palm, towards the side the screen faces
    this.group.position.add(new THREE.Vector3(0, 0, this.lift ?? 0.019).applyQuaternion(this.group.quaternion));
  }

  // What is worth interrupting him for: a call for help, the news desks and the city's officials, and anything big.
  important(p) { return !!(p.mission || p.tone === 'call' || p.author.voice === 'N' || p.author.voice === 'O' || (p.weight || 0) >= 3); }
  get notify() { return NOTIFY[settings.phoneNotify] ? settings.phoneNotify : 'important'; }
  setNotify(mode, quiet) { if (!NOTIFY[mode]) return; if (mode !== 'muted') this._lastNotify = mode; settings.phoneNotify = mode; saveSettings(); this.ui.dirty = true; if (mode === 'muted') this.app.hud?.phoneChip?.(0); if (!quiet) this.app.hud?.toast('Phone: ' + NOTIFY[mode], mode === 'muted' ? 'No buzzing, no pop-ups. Posts still arrive: open the phone to read them.' : mode === 'important' ? 'Only calls for help, the news and big moments interrupt you.' : 'Every new post buzzes.'); this.app.menu?.notifyChanged?.(mode); }
  cycleNotify() { const k = Object.keys(NOTIFY); this.setNotify(k[(k.indexOf(this.notify) + 1) % k.length]); }
  mute() { this.setNotify(this.notify === 'muted' ? (this._lastNotify || 'important') : 'muted'); }

  _notify(p) {
    const mode = this.notify, loud = mode === 'all' || (mode === 'important' && this.important(p));
    if (this.isOpen) { if (p.author.me) return; if (this.ui.key !== 'feed' && loud) this.app.audio?.ui('notify'); return; }
    this.pending++;
    if (!loud) { if (mode !== 'muted') this.app.hud?.phoneChip?.(this.pending, null, true, true); return; }          /* it is there when he looks; it does not ask him to */
    if (this.buzzT <= 0) { this.buzzT = 4; this.app.audio?.ui('buzz'); this.app.input?.rumble(0.25, 160); this.app.hud?.phoneChip?.(this.pending, p); }
    else this.app.hud?.phoneChip?.(this.pending, p, true);
  }

  toggle(tab) { if (this.isOpen && !tab) this.close(); else this.open(tab); }

  open(tab) {
    if (this.app.titleMode) return;
    this.isOpen = true; this.mode = 'read'; this.pending = 0;
    this._attach('hand_l'); this.group.visible = true;
    if (tab) this.os.open(tab === 'map' ? 'map' : 'hark');
    this.ui.open(tab || (this.app.missions?.open().length ? this.ui.tab : this.ui.tab));
    this.app.input.phoneMode = true;
    this.app.audio?.ui('tap');
    this.app.hud?.phoneChip?.(0);
  }

  close() {
    this.isOpen = false; this.mode = 'read';
    this.app.input.phoneMode = false;
    if (this.app.snaps?.selfieOn) this.app.snaps.endSelfie();
  }

  // Vanguard posts in one of four voices; the public reacts to what it knows.
  post(tone) {
    const r = this.feed.vanguardPost(tone), rep = this.app.rep, p = this.app.player.pos;
    rep.nudge(r.love, r.fear, `your ${tone} post on HARK`);
    this.app.log.add({ type: EV.POST, pos: { x: p.x, y: p.y, z: p.z }, place: this.app.placeName?.(p.x, p.z) || '', witnesses: 0, public: true, method: tone, detail: { text: r.post.text, context: r.ctx, love: r.love, fear: r.fear } });
    if (tone === 'threaten' && this.app.escalation) this.app.escalation.threat = (this.app.escalation.threat || 0) + 6;
    this.ui.note = { text: r.note, t: 4 };
    this.app.hud?.toast('Posted on HARK', r.note + (r.love || r.fear ? ` <span style="color:${r.love < 0 ? '#ff8f7d' : '#f0b27a'}">${r.love ? (r.love > 0 ? '+' : '−') + Math.abs(r.love).toFixed(1) + ' Love ' : ''}${r.fear ? (r.fear > 0 ? '+' : '−') + Math.abs(r.fear).toFixed(1) + ' Fear' : ''}</span>` : ''));
    return r;
  }

  selfie() { this.app.snaps?.startSelfie?.(); }

  // once per rendered frame, after the hero's pose is known
  frame(dt) {
    const app = this.app, input = app.input;
    this.buzzT -= dt;
    const want = this.isOpen ? 1 : 0;
    this.t += (want - this.t) * (1 - Math.exp(-(want ? 9 : 12) * dt));
    if (!this.isOpen && this.t < 0.02 && this.group.visible) { this.group.visible = false; this.t = 0; }
    this.bright.value = 2.7 * Math.min(1, this.t * 1.6);
    if (this.group.visible && this.lent) { this.lent = false; this.light.color.setHex(0xbfd4ff); this.light.distance = 1.3; } if (!this.lent) this.light.intensity = this.group.visible ? 0.42 * this.t : 0;          /* lent: the sun blade burns with it while the phone is away */
    if (this.group.visible) this.lightAt.getWorldPosition(this.light.position);
    this.feed.update(dt); this.os.tick(dt);
    if (!this.group.visible) return;
    if (this.isOpen && this.mode === 'selfie') { this.bright.value = 0.6; return; }       // the snapshots module reads the taps
    if (this.isOpen && this.mode === 'read') {
      const P = input.ptr, k = SH / (app.gfx.cssH * 0.80);            // the screen is about 80% of the view's height
      this.ui.input(P.dx * k, P.dy * k, P.wheel, P.down, P.back, P.stick, dt);
    }
    input.ptr.dx = input.ptr.dy = input.ptr.wheel = 0;
    if (this.ui.update(dt)) this.tex.needsUpdate = true;
  }

  // Blends the camera from wherever the chase camera put it to the reading position in front of the screen.
  camera(cam) {
    if (this.t < 0.004 || !this.group.visible || this.mode !== 'read') return false;
    const [pos, R, U, N, cp, tp] = this._v, m = this.group.matrixWorld;
    this.group.updateWorldMatrix(true, false);
    pos.setFromMatrixPosition(m); R.setFromMatrixColumn(m, 0).normalize(); U.setFromMatrixColumn(m, 1).normalize(); N.setFromMatrixColumn(m, 2).normalize();
    // a little to the left of square-on, so the glass catches the sky and the city shows beside the phone
    cp.copy(pos).addScaledVector(N, 0.268).addScaledVector(R, -0.062).addScaledVector(U, 0.002);
    tp.copy(pos).addScaledVector(R, -0.034).addScaledVector(U, 0.002);
    this._m.lookAt(cp, tp, U); this._q.setFromRotationMatrix(this._m);
    const k = this.t * this.t * (3 - 2 * this.t);
    cam.position.lerp(cp, k); cam.quaternion.slerp(this._q, k);
    const fov = cam.fov + (35 - cam.fov) * k;
    if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    return true;
  }
}
