// The weather: clear spells and rain. Rain brings its own grey sky, wets the ground slowly and leaves it to dry slower.
// Falling streaks are one mesh wrapped around the camera; the splashes are another.
import * as THREE from 'three/webgpu';
import { attribute, uniform, vec2, vec3, vec4, float, fract, floor, sin, dot, mod, mix, smoothstep, normalize, cross, cameraPosition, positionGeometry, time, saturate, length, step } from 'three/tsl';

const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Weather {
  constructor(app) {
    this.app = app; this.rain = 0; this.wet = 0; this.want = 0; this.mode = 'changes'; this.t = 260 + Math.random() * 160; this.flash = 0; this.boltT = 20; const env = app.env, scene = app.gfx.scene, low = app.gfx.presetName === 'low' ? 0.4 : 1;
    this.k = uniform(0); this.wind = uniform(new THREE.Vector3(1.6, -11.5, 0.7)); this.cover = uniform(0); const lit = env.skyAmbient.mul(0.55).add(vec3(1, 0.8, 0.55).mul(env.nightU).mul(0.05));
    const N = Math.round(5200 * low), g = new THREE.InstancedBufferGeometry(), r = new Float32Array(N * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = N;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), a = attribute('rnd', 'vec4'), big = step(0.45, a.w), box = mix(vec3(13, 11, 13), vec3(52, 30, 52), big), W = this.wind, fall = W.mul(a.w.mul(0.25).add(0.9)), p0 = a.xyz.mul(box).add(fall.mul(time)), rel = mod(p0.sub(cameraPosition).add(box.mul(0.5)), box).sub(box.mul(0.5)), base = cameraPosition.add(rel), dir = normalize(fall), side = normalize(cross(dir, normalize(rel.add(vec3(0.001))))), len = mix(float(0.34), float(0.85), big), wid = mix(float(0.0022), float(0.0065), big);
    m.positionNode = base.add(side.mul(positionGeometry.x).mul(wid)).sub(dir.mul(positionGeometry.y).mul(len)); const y = base.y.toVarying('rnY'), far = length(rel).div(mix(float(6), float(26), big)).toVarying('rnF'); m.colorNode = lit.mul(2.1); m.opacityNode = this.k.mul(0.34).mul(smoothstep(0, 0.35, positionGeometry.y.toVarying('rnV'))).mul(smoothstep(1, 0.45, far)).mul(smoothstep(0.12, 0.45, far)).mul(step(0.03, y)); m.fog = false;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.name = 'rain'; this.mesh.visible = false; scene.add(this.mesh);
    // splashes on flat ground near the camera: a small crown that opens and is gone
    const n2 = Math.round(620 * low), g2 = new THREE.InstancedBufferGeometry(), r2 = new Float32Array(n2 * 4); for (let i = 0; i < r2.length; i++) r2[i] = Math.random(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g2.setIndex([0, 1, 2, 0, 2, 3]); g2.setAttribute('rnd', new THREE.InstancedBufferAttribute(r2, 4)); g2.instanceCount = n2;
    const s = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), b = attribute('rnd', 'vec4'), clock = time.mul(3.6).add(b.w.mul(9)), age = fract(clock), turn = floor(clock), h = vec2(fract(sin(turn.mul(12.99).add(b.x.mul(78.2))).mul(4375.85)), fract(sin(turn.mul(39.35).add(b.y.mul(11.1))).mul(2437.31))), SP = 26, q = mod(h.mul(SP).sub(cameraPosition.xz), SP).sub(SP / 2), at = vec3(cameraPosition.x.add(q.x), this.floor = uniform(0), cameraPosition.z.add(q.y)), cr = normalize(vec3(cameraPosition.z.sub(at.z), 0, at.x.sub(cameraPosition.x))), sz = age.mul(0.022).add(0.008).mul(b.z.mul(0.7).add(0.6));
    s.positionNode = at.add(cr.mul(positionGeometry.x).mul(sz)).add(vec3(0, 1, 0).mul(positionGeometry.y).mul(sz.mul(1.5))); const sp = vec2(positionGeometry.x, positionGeometry.y).toVarying('spQ'), ag = age.toVarying('spA'), arc = sp.x.mul(sp.x).mul(0.75).add(0.12); s.colorNode = lit.mul(2.6); s.opacityNode = smoothstep(0.24, 0.02, sp.y.sub(arc).abs()).mul(ag.oneMinus()).mul(0.5).mul(this.k).mul(smoothstep(13, 8, length(q).toVarying('spD'))); s.fog = false; void vec4; void dot; void saturate;
    this.splash = new THREE.Mesh(g2, s); this.splash.frustumCulled = false; this.splash.renderOrder = 14; this.splash.name = 'splashes'; this.splash.visible = false; scene.add(this.splash);
  }
  set(mode) { this.mode = mode; if (mode === 'clear') this.want = 0; else if (mode === 'rain') this.want = 1; else this.t = Math.min(this.t, 120); }
  toggle() { this.want = this.want > 0.5 ? 0 : 1; if (this.mode !== 'changes') this.mode = 'changes'; this.t = 150 + Math.random() * 120; }
  // straight to a state, for tests
  now(k) { this.want = this.rain = this.wet = k; this.t = 1e9; }

  frame(dt) {
    const app = this.app, env = app.env, c = app.gfx.camera.position; if (this.mode === 'changes' && (this.t -= dt) < 0) { this.want = this.want > 0.5 ? 0 : 0.6 + Math.random() * 0.4; this.t = this.want ? 110 + Math.random() * 100 : 260 + Math.random() * 240; }
    const d = this.want - this.rain; this.rain += Math.max(-dt / 14, Math.min(dt / 12, d)); this.wet += this.rain > this.wet ? dt / 16 * this.rain : -dt / 80; this.wet = Math.max(0, Math.min(1, Math.max(this.wet, 0))); if (this.wet > this.rain && this.rain > 0.4) this.wet = Math.max(this.wet, 0.4);
    const inside = app.shops?.roomAt(c.x, Math.max(0.3, c.y - 0.4), c.z) || app.penthouse?.inside(c.x, c.y, c.z) || app.siloSite?.inside(c.x, c.y, c.z) ? 1 : 0; this.in = (this.in || 0) + (inside - (this.in || 0)) * Math.min(1, dt * 8); env.rainU.value = this.rain; env.wetU.value = ss(0, 1, this.wet); this.k.value = this.rain * (1 - this.in); const on = this.k.value > 0.01; this.mesh.visible = on && c.y < 900; this.splash.visible = on && c.y < 14; this.floor.value = app.solids.groundAt(c.x, c.z) + 0.02;
    if (app.propGfx) app.propGfx.windK.value = 1 + this.rain * 1.1;
    // lightning: a flicker behind the clouds, and thunder a little later
    if (this.rain > 0.75) { this.boltT -= dt; if (this.boltT < 0) { this.boltT = 14 + Math.random() * 34; this.flash = 1; const a = Math.random() * 6.28; this.th = { t: 1 + Math.random() * 3, x: c.x + Math.sin(a) * 200, z: c.z + Math.cos(a) * 200 }; } } if (this.th && (this.th.t -= dt) < 0) { app.audio?.play('thunder_far', this.th.x, 120, this.th.z, { gain: 1, ref: 120, wet: 0.5 }); this.th = null; }
    this.flash = Math.max(0, this.flash - dt * 2.6); this.light = this.flash > 0 ? Math.max(0, Math.sin(this.flash * 17)) * this.flash : 0;
  }
}
