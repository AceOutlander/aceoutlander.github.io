// Photo mode: the world stands still, the camera is free, and the picture is his to keep. The blur of a real lens is made
// the slow honest way: dozens of views from points across the lens, added up in linear light while nothing moves.
import * as THREE from 'three/webgpu';
import { params } from '../core/config.js';
import { frontPage } from './frontpage.js';

const LOOKS = [['Natural', 'none'], ['Vivid', 'saturate(1.35) contrast(1.08)'], ['Golden', 'sepia(.28) saturate(1.3) contrast(1.04) brightness(1.03)'], ['Cold', 'saturate(.72) hue-rotate(-8deg) contrast(1.1) brightness(1.02)'], ['Faded', 'saturate(.62) contrast(.86) brightness(1.08) sepia(.12)'], ['Noir', 'grayscale(1) contrast(1.32) brightness(.98)'], ['Old print', 'sepia(.85) contrast(1.05) brightness(.98)']];
const FRAMES = ['Full', 'Cinema', 'Square', 'Portrait', 'Front page'];
const LENS = [['Off', 0], ['Soft', 0.012], ['Portrait', 0.03], ['Dream', 0.065]];
const POSES = [['As he was', null], ['Arms crossed', 'hover_arms_crossed'], ['Hero', 'arms_wide'], ['Wave', 'wave_crowd'], ['Charge', 'fly_fast', 1], ['Glide', 'fly_cruise', 1], ['Hover', 'hover_idle'], ['Stride', 'walk_proud'], ['Lift', 'hold_overhead'], ['Lands', 'land_impact']];
const DEG = Math.PI / 180, V = () => new THREE.Vector3(), N = 120;

export class PhotoMode {
  constructor(app) {
    this.app = app; this.on = false; this.pos = V(); this.dir = V(); this.right = V(); this.up = V(); this.foc = V(); this.q = new THREE.Quaternion(); this.look = this.fr = this.lens = this.pose = 0; this.count = 0; this.last = null; this.dry = params.nolock;
    const r = this.root = document.createElement('div'); r.id = 'photo'; r.innerHTML = '<canvas></canvas><div class="fr"></div><div class="fl"></div><div class="pn"></div><div class="dn"></div>'; document.body.appendChild(r); this.cv = r.children[0]; this.frEl = r.children[1]; this.flash = r.children[2]; this.panel = r.children[3]; this.done = r.children[4];
    addEventListener('keydown', e => { if (!this.on || e.repeat) return; if (this.app.input.km.get(e.code)?.includes('photo') || e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } else if (e.code === 'KeyH') { this.bare = !this.bare; this._paint(); } }, true);
    addEventListener('wheel', e => { if (this.on) { this.fovT = Math.max(9, Math.min(100, this.fovT * (1 + Math.sign(e.deltaY) * 0.07))); this._moved(); } }, { passive: true });
  }
  open() {
    const app = this.app; if (this.on || app.titleMode) return; if (app.phone.isOpen) app.phone.toggle(); this.on = true; app.paused = true; app.menu.screen = 'photo'; app.cameraHeld = true; app.hud.root.style.visibility = 'hidden'; const c = app.gfx.camera; this.pos.copy(c.position); c.getWorldDirection(this.dir); this.yaw = Math.atan2(-this.dir.x, -this.dir.z); this.pitch = Math.asin(Math.max(-1, Math.min(1, this.dir.y))); this.roll = 0; this.fov = this.fovT = this.fov0 = c.fov;
    this.pose = this.lens = 0; this.bare = false; this.shoot = 0; this.busy = false; app.input.clearEdges(); this.root.classList.add('on'); app.audio.ui('tap'); this._pose(); this._moved(); this._paint();
  }
  close() {
    const app = this.app; if (!this.on) return; this.on = false; this.busy = false; app.hero.posing = null; const c = app.gfx.camera; c.up.set(0, 1, 0); c.fov = this.fov0; c.updateProjectionMatrix(); this.root.classList.remove('on'); app.gfx.renderer.domElement.style.filter = ''; app.menu.screen = null; app.paused = false; app.cameraHeld = false; app.hud.root.style.visibility = ''; app.input.clear?.(); app.input.clearEdges(); app.audio.ui('tap');
    if (app.input.wantsLock && !app.input.locked) { try { app.input.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed right now */ } }
  }
  _moved() { this.still = 0; this.n = 0; this.cv.style.opacity = 0; }
  _pose() { const p = POSES[this.pose]; this.app.hero.posing = p[1] ? { clip: p[1], prone: !!p[2] } : null; this._moved(); this.settle = 0.6; }
  _paint() {
    const L = a => `<kbd>${a}</kbd>`, K = a => this.app.input.label(a), pad = this.app.input.usingPad, row = (k, t, v) => `<div>${L(k)}<span>${t}</span><b>${v}</b></div>`;
    this.panel.innerHTML = `<h3>Photo</h3>${row(pad ? '▶' : 1, 'Look', LOOKS[this.look][0])}${row(pad ? '◀' : 2, 'Frame', FRAMES[this.fr])}${row(pad ? 'R3' : 3, 'Pose', POSES[this.pose][0])}${row(pad ? 'Y' : 4, 'Lens blur', LENS[this.lens][0])}<p>${pad ? 'A / B up and down · D-pad zoom · LB RB tilt · RT faster<br>X take the picture · Start leave' : `${K('move')} ${K('ascend')} ${K('descend')} move · ${K('boost')} faster · Wheel zoom · ${K('stare')} ${K('grab')} tilt<br>H hide this · ${K('punch')} takes it · ${K('photo')} leave`}</p>`;
    this.panel.style.display = this.bare ? 'none' : ''; const f = LOOKS[this.look][1]; this.cv.style.filter = f; this.app.gfx.renderer.domElement.style.filter = f === 'none' ? '' : f; this._guides();
  }
  _crop(W, H) { const a = [0, 2.39, 1, 0.8, 16 / 9][this.fr] || W / H, w = Math.min(W, H * a), h = Math.min(H, W / a); return [(W - w) / 2, (H - h) / 2, w, h]; }
  _guides() { const [x, y, w, h] = this._crop(innerWidth, innerHeight), F = this.frEl.style; F.left = x + 'px'; F.top = y + 'px'; F.width = w + 'px'; F.height = h + 'px'; this.frEl.classList.toggle('on', this.fr > 0); }

  frame(dt) {
    if (!this.on) return; const app = this.app, I = app.input, cam = app.gfx.camera; if (!this.busy) {
      const m = I.move, lx = I.look.x, ly = I.look.y, z = this.fov / 62; if (lx || ly) { this.yaw -= lx * z; this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - ly * z)); this._moved(); }
      const up = (I.down('ascend') ? 1 : 0) - (I.down('descend') ? 1 : 0), tilt = ((I.usingPad ? I.down('block') : I.down('stare')) ? 1 : 0) - ((I.usingPad ? I.down('slam') : I.down('grab')) ? 1 : 0), zp = I.usingPad ? (I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0) : 0, v = (I.down('boost') ? 26 : 5) * dt;
      if (tilt) { this.roll += tilt * dt * 0.6; this._moved(); } if (zp) { this.fovT = Math.max(9, Math.min(100, this.fovT * (1 + zp * dt))); this._moved(); } if (Math.abs(this.fovT - this.fov) > 0.02) { this.fov += (this.fovT - this.fov) * Math.min(1, dt * 10); this._moved(); }
      if (m.x || m.y || up) { const cp = Math.cos(this.pitch); const dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp; this._go((dx * m.y + Math.cos(this.yaw) * m.x) * v, (dy * m.y + up) * v, (dz * m.y - Math.sin(this.yaw) * m.x) * v); this._moved(); }
      const next = (k, list) => { this[k] = (this[k] + 1) % list.length; app.audio.ui('tap'); this._paint(); };
      if (I.pressed('opt1') || I.pressed('rightTap')) next('look', LOOKS); if (I.pressed('opt2') || I.pressed('leftTap')) next('fr', FRAMES); if (I.pressed('opt3') || I.pressed('arrest')) { next('pose', POSES); this._pose(); } if (I.pressed('opt4') || (I.usingPad && I.pressed('grab'))) { next('lens', LENS); this._moved(); }
      if (I.pressed('punch') || I.pressed('confirm')) { this.busy = true; this.n = 0; this.still = 0; if (LENS[this.lens][1]) { this.done.textContent = 'Developing…'; this.done.classList.add('on'); } }
    }
    I.clearEdges(); if (this.pose && this.settle <= 0) app.hero.posing.still = true; if (this.settle > 0) { this.settle -= dt; if (this.settle <= 0) this._moved(); } this.still += dt;
    const cp = Math.cos(this.pitch); this.dir.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.up.crossVectors(this.right, this.dir); const r = LENS[this.lens][1]; this.adding = r > 0 && (this.busy || this.still > 0.25) && this.n < N && !(this.settle > 0);
    cam.up.copy(this.up).applyAxisAngle(this.dir, this.roll); cam.position.copy(this.pos);
    if (this.adding) {
      // sharp where he is, if he is in the picture; otherwise at whatever is in the middle
      const h = app.hero.head.getWorldPosition(this.foc), t = h.sub(this.pos).dot(this.dir), off = Math.acos(Math.min(1, t / (h.length() || 1))); let d = t; if (t < 0.4 || off > this.fov * DEG * 0.75 || t > 60) { const hit = app.solids.raycast(this.pos.x, this.pos.y, this.pos.z, this.dir.x, this.dir.y, this.dir.z, 400, this._ray || (this._ray = {})); d = hit ? hit.t : 200; }
      this.foc.copy(this.pos).addScaledVector(this.dir, d); const s = Math.sqrt((this.n + 0.5) / N), a = s * 6.2 * Math.PI * 2, q = r * s * Math.max(1, Math.min(3, d / 4)); cam.position.addScaledVector(this.right, Math.cos(a) * q).addScaledVector(this.up, Math.sin(a) * q); cam.lookAt(this.foc);
    } else cam.lookAt(this.foc.copy(this.pos).add(this.dir));
    if (Math.abs(cam.fov - this.fov) > 0.001) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
  // the camera is solid: it slides along walls and stays above the ground, and not further away than the story
  _go(x, y, z) {
    const S = this.app.solids, p = this.pos, l = Math.hypot(x, y, z) || 1, hit = S.raycast(p.x, p.y, p.z, x / l, y / l, z / l, l + 0.25, this._r2 || (this._r2 = {})); if (hit) { const n = x * hit.nx + y * hit.ny + z * hit.nz; x -= hit.nx * n; y -= hit.ny * n; z -= hit.nz * n; const l2 = Math.hypot(x, y, z); if (l2 < 1e-5 || S.raycast(p.x, p.y, p.z, x / l2, y / l2, z / l2, l2 + 0.25, this._r2)) return; }
    p.x += x; p.y += y; p.z += z; const h = this.app.player.pos, d = p.distanceTo(h); if (d > 140) p.lerp(h, 1 - 140 / d); const g = S.groundAt(p.x, p.z) + 0.18; if (p.y < g && p.y > g - 3) p.y = g;
  }

  // straight after the frame was drawn, while the canvas still holds it
  after() {
    if (!this.on) return; const src = this.app.gfx.renderer.domElement;
    if (this.adding) {
      if (!this.sum) this.sum = new Adder(this.cv); this.sum.add(src, this.n === 0); this.n++;
      if (this.n === N || (!this.busy && this.n % 8 === 0 && this.n > 15)) { this.sum.show(this.n); this.cv.style.opacity = 1; }
      if (this.busy && this.n === N) { const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; c.getContext('2d').drawImage(this.cv, 0, 0); this._keep(c); }
    } else if (this.busy) { if (this.still < 0.12) return; const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); this._keep(c); }
  }
  _keep(pic) {
    const app = this.app; this.busy = false; const [x, y, w, h] = this._crop(pic.width, pic.height).map(Math.round), out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d'); c.filter = LOOKS[this.look][1]; c.drawImage(pic, x, y, w, h, 0, 0, w, h); c.filter = 'none'; const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.56); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.26)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    let end = out; if (this.fr === 4) { const n = app.news.items.at(-1), W = Math.min(1800, Math.max(1100, w)); end = document.createElement('canvas'); end.width = W; end.height = Math.round(W * 1.32); frontPage(end.getContext('2d'), 0, 0, W, end.height, { headline: n?.text || 'He was here, and we have the picture', outlet: n?.outlet || undefined, date: new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), img: out }); }
    this.last = end; this.count++; app.audio.ui('shutter'); this.flash.classList.remove('on'); void this.flash.offsetWidth; this.flash.classList.add('on'); this.done.textContent = 'Saved to your downloads'; this.done.classList.add('on'); clearTimeout(this._dt); this._dt = setTimeout(() => this.done.classList.remove('on'), 2200); this._moved();
    if (this.dry) return; const d = new Date(), z = n => String(n).padStart(2, '0'), name = `vanguard-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.jpg`; end.toBlob(b => { if (!b) { this.done.textContent = 'The picture could not be saved'; return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }, 'image/jpeg', 0.94);
  }
}

// Adds pictures up in a floating-point texture on the graphics card, brighter parts counting for more, as light does.
class Adder {
  constructor(canvas) {
    const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }); g.getExtension('EXT_color_buffer_float'); g.getExtension('EXT_float_blend'); this.cv = canvas;
    const make = fs => { const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, '#version 300 es\nout vec2 u;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);u=p*.5+.5;gl_Position=vec4(p,0.,1.);}'], [g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;in vec2 u;out vec4 o;uniform sampler2D t;uniform float k;' + fs]]) { const h = g.createShader(k); g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); } g.linkProgram(p); return p; };
    this.pa = make('void main(){vec3 c=pow(texture(t,u).rgb,vec3(2.2));o=vec4(c/(1.06-.92*c*c),1.);}');
    // the inverse of that curve has no short formula: a few steps of Newton's method find it
    this.ps = make('void main(){vec3 y=texture(t,u).rgb*k,c=min(y,vec3(1.));for(int i=0;i<9;i++){vec3 f=.92*y*c*c+c-1.06*y;c=clamp(c-f/(1.84*y*c+1.),0.,1.);}o=vec4(pow(c,vec3(1./2.2)),1.);}');
    const tex = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); return t; }; this.src = tex(); this.acc = tex(); this.fb = g.createFramebuffer(); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
  }
  add(src, first) {
    const g = this.g, w = src.width, h = src.height; if (this.cv.width !== w || this.cv.height !== h || !this.w) { this.cv.width = this.w = w; this.cv.height = h; g.bindTexture(g.TEXTURE_2D, this.acc); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, w, h, 0, g.RGBA, g.FLOAT, null); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.acc, 0); }
    g.bindTexture(g.TEXTURE_2D, this.src); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, src); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, w, h); if (first) { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); } g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.useProgram(this.pa); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  show(n) { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, null); g.disable(g.BLEND); g.bindTexture(g.TEXTURE_2D, this.acc); g.useProgram(this.ps); g.uniform1f(g.getUniformLocation(this.ps, 'k'), 1 / n); g.drawArrays(g.TRIANGLES, 0, 3); }
}
