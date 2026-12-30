// Lamp light on the streets at night. A map of the ground around the camera, seen from above, is painted every frame:
// one soft pool for every street lamp, two cones for every car, a patch in front of every open shop, blue and red for
// police. Every lit material then reads that map (one light for all of them), so a hundred lamps cost one small picture.
import * as THREE from 'three/webgpu';
import { uniform, vec2, vec3, vec4, float, positionWorld, normalWorld, textureLoad, ivec2, mix, smoothstep, saturate, dot, attribute, uv, normalize, length, max, step, exp, Fn } from 'three/tsl';

const N = 768, SPAN = 384, MAX = 700;               // texels, metres across, lights painted
const map = new THREE.RenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false }); map.texture.minFilter = map.texture.magFilter = THREE.NearestFilter; map.texture.generateMipmaps = false;
const U = { org: uniform(new THREE.Vector2()), k: uniform(0), base: uniform(0), bowl: uniform(new THREE.Vector4(1e6, 0, 1, 1)), flood: uniform(0) };
// the floodlights of the stadium: everything inside its ring, up to the roof, is lit from above
export const setFlood = (x, z, a, b, k) => { U.bowl.value.set(x, z, a, b); U.flood.value = k * 7; };

export class StreetLight extends THREE.Light { constructor() { super(0xffffff, 1); this.isStreetLight = true; this.type = 'StreetLight'; } }
class StreetLightNode extends THREE.AnalyticLightNode {
  static get type() { return 'StreetLightNode'; }
  setup(builder) {
    const p = positionWorld.xz.sub(U.org).div(SPAN / N).sub(0.5), i = p.floor(), f = p.sub(i), at = (x, y) => textureLoad(map.texture, ivec2(i.add(vec2(x, y)).clamp(0, N - 1))).rgb;
    const a = at(0, 0), b = at(1, 0), c = at(0, 1), d = at(1, 1), col = mix(mix(a, b, f.x), mix(c, d, f.x), f.y).toVar(), L = vec3(0.3, 0.6, 0.1), la = dot(a, L), lb = dot(b, L), lc = dot(c, L), ld = dot(d, L);
    // brighter on the side that faces the light: the slope of the map says where that is
    const g = vec2(lb.add(ld).sub(la).sub(lc), lc.add(ld).sub(la).sub(lb)), dir = g.div(length(g).add(dot(col, L).mul(0.02)).add(1e-4)), n = normalWorld;
    const e = positionWorld.xz.sub(U.org).div(SPAN).sub(0.5).abs(), edge = smoothstep(0.5, 0.44, max(e.x, e.y)), h = positionWorld.y.sub(U.base), rise = smoothstep(8.5, 3.5, h).mul(step(-3, h));
    const face = saturate(n.y).mul(0.85).add(saturate(float(1).sub(n.y.abs())).mul(saturate(dot(n.xz, dir).mul(0.6).add(0.42)))).add(0.06);
    builder.context.irradiance.addAssign(col.mul(face).mul(rise).mul(edge).mul(U.k));
    const q = positionWorld.xz.sub(U.bowl.xy).div(U.bowl.zw), q2 = q.mul(q), ring = smoothstep(0.96, 0.86, dot(q2, q2)), under = smoothstep(33, 30, positionWorld.y), up = saturate(n.y).mul(0.72).mul(smoothstep(27, 25.5, positionWorld.y)).add(saturate(dot(n.xz, q).mul(-0.5)).mul(0.5)).add(0.26);
    builder.context.irradiance.addAssign(vec3(1, 0.975, 0.93).mul(ring.mul(under).mul(up).mul(U.flood)));
  }
}
StreetLight.registerNode?.(StreetLightNode);

export class NightLights {
  constructor(app) {
    this.app = app; const r = app.gfx.renderer; if (!StreetLight.registerNode) r.library.addLight(StreetLightNode, StreetLight); this.light = new StreetLight(); app.gfx.scene.add(this.light);
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 400); this.cam.up.set(0, 0, -1); this.v = new THREE.Vector3();
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('lp', this.P = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); g.setAttribute('lq', this.Q = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); g.setAttribute('lc', this.C = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide }); m.fog = false; m.toneMapped = false; const lp = attribute('lp', 'vec4'), lq = attribute('lq', 'vec4'), lc = attribute('lc', 'vec4').toVarying('nlC'), l = attribute('position', 'vec3'), kind = lq.w.toVarying('nlK'), sz = lq.xy.toVarying('nlS');
    // lp: x, z, sine and cosine of the heading; lq: width, length, forward shift, kind (0 lamp, 1 headlights, 2 shop front)
    const w = l.x.mul(lq.x), z = l.z.mul(lq.y).add(lq.z); m.positionNode = vec3(lp.x.add(z.mul(lp.z)).add(w.mul(lp.w)), 0, lp.y.add(z.mul(lp.w)).sub(w.mul(lp.z)));
    m.colorNode = Fn(() => {
      const q = vec2(l.x, l.z).toVarying('nlU'), r2 = dot(q, q).mul(4), fall = saturate(float(1).sub(r2)), pool = fall.mul(fall).div(r2.mul(sz.x.mul(sz.x)).mul(0.25 / 60).add(1).pow(1.5));
      const t = q.y.add(0.5), across = q.x.mul(sz.x).div(t.mul(sz.y).mul(0.36).add(0.75)), cone = exp(across.mul(across).mul(-2.2)).mul(smoothstep(0, 0.12, t)).mul(smoothstep(1, 0.35, t)).div(t.mul(3.4).add(0.6));
      const front = smoothstep(0.5, 0.3, q.x.abs()).mul(smoothstep(1, 0, t).pow(1.6)).mul(smoothstep(0, 0.03, t)); void uv; void normalize; void vec4;
      return lc.rgb.mul(mix(mix(pool, cone, step(0.5, kind)), front, step(1.5, kind)));
    })(); m.opacityNode = float(1);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.count = 1; this.g = g; g.instanceCount = 0; this.geo = new THREE.InstancedBufferGeometry(); this.geo.index = g.index; for (const k of ['position', 'normal', 'uv', 'lp', 'lq', 'lc']) this.geo.setAttribute(k, g.attributes[k]); this.geo.instanceCount = 1; this.mesh.geometry = this.geo; this.scene.add(this.mesh);
    this.lamps = app.props.list.filter(p => p.type === 'street_light'); this.shops = app.units.filter(u => u.door); this.n = 0; this.frame();
  }
  put(x, z, yaw, w, l, shift, kind, r, g, b) { const i = this.n * 4; if (this.n >= MAX) return; const P = this.P.array, Q = this.Q.array, C = this.C.array; P[i] = x; P[i + 1] = z; P[i + 2] = Math.sin(yaw); P[i + 3] = Math.cos(yaw); Q[i] = w; Q[i + 1] = l; Q[i + 2] = shift; Q[i + 3] = kind; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = 1; this.n++; }

  frame() {
    const app = this.app, k = U.k.value = (app.daytime?.night || 0) * (app.daytime?.cut ?? 1); if (k < 0.01 && this.ready) return; const c = app.gfx.camera, px = SPAN / N; this.n = 0;
    c.getWorldDirection(this.v); const cx = Math.round((c.position.x + this.v.x * 110) / px) * px, cz = Math.round((c.position.z + this.v.z * 110) / px) * px, R = SPAN / 2 + 14, near = (x, z) => Math.abs(x - cx) < R && Math.abs(z - cz) < R;
    U.org.value.set(cx - SPAN / 2, cz - SPAN / 2); U.base.value = app.solids.groundAt ? app.solids.groundAt(app.player.pos.x, app.player.pos.z) || 0 : 0;
    for (const p of this.lamps) if (p.st === 0 && !p.dead && near(p.x, p.z)) { const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), ax = p.x1 > 1 ? 1.6 : p.x0 < -1 ? -1.6 : 0, az = ax ? 0 : p.z1 > 1 ? 1.6 : -1.6; this.put(p.x + ax * cs + az * sn, p.z + az * cs - ax * sn, 0, 46, 46, 0, 0, 10, 7.2, 4.3); }
    for (const q of app.outland?.north?.glow || []) if (near(q[0], q[1])) this.put(q[0], q[1], 0, q[2], q[2], 0, 0, q[3], q[4], q[5]);          /* the pier, the beach, the market */
    for (const u of this.shops) if (!u.closed && !u.gone && !u.wrecked && near(u.x, u.z)) this.put(u.x, u.z, Math.atan2(u.nx, u.nz), u.u1 - u.u0 + 3, 7, 3.4, 2, 2.8, 2.45, 1.9);
    const t = app.time; for (const v of app.traffic.cars) { if (!near(v.x, v.z)) continue; const L = app.vehicles.lightsOf?.(v.id) ?? 0; if (L & 1) this.put(v.x, v.z, v.yaw, 22, 30, 16.6, 1, 8, 7.6, 6.8); if (L & 16) { const on = (t * 2.6) % 1 < 0.5; this.put(v.x, v.z, 0, 26, 26, 0, 0, on ? 5 : 0.1, 0.2, on ? 0.3 : 6); } if (L & 2) this.put(v.x, v.z, v.yaw + Math.PI, 7, 6, 5, 2, 0.9, 0.03, 0.02); }
    for (const a of ['P', 'Q', 'C']) { this[a].clearUpdateRanges(); this[a].addUpdateRange(0, Math.max(1, this.n) * 4); this[a].needsUpdate = true; } this.geo.instanceCount = Math.max(1, this.n); if (!this.n) this.C.array.fill(0, 0, 4);
    this.cam.position.set(cx, 200, cz); this.cam.lookAt(cx, 0, cz); this.cam.updateMatrixWorld(); const r = app.gfx.renderer, o = r.getRenderTarget(), m = r.getMRT(); r.setMRT(null); r.setRenderTarget(map); r.render(this.scene, this.cam); r.setRenderTarget(o); r.setMRT(m); this.ready = true;
  }
}
