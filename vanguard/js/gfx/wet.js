// Wet ground. Water darkens the surface, lies in puddles, and mirrors the street: a ray is followed through the depth of
// the picture being drawn and, where it meets something, takes the colour that stood there one frame ago.
import * as THREE from 'three/webgpu';
import { Fn, Loop, If, Break, uniform, texture, textureLoad, vec2, vec3, vec4, float, ivec2, mix, smoothstep, saturate, dot, reflect, normalize, max, pow, exp, sin, fract, floor, length, positionWorld, positionView, positionViewDirection, normalView, transformNormalToView, cameraProjectionMatrix, cameraWorldMatrix, cameraPosition, interleavedGradientNoise, screenCoordinate, perspectiveDepthToViewZ, cameraNear, cameraFar, time, getScreenPosition, hash } from 'three/tsl';

export const wetUniforms = () => ({ wetU: uniform(0), rainU: uniform(0) });
const prevVP = uniform(new THREE.Matrix4()), M = new THREE.Matrix4(); let G = null, prevTex = null, depthN = null, sizeU = uniform(new THREE.Vector2(1, 1)), turnU = uniform(0);

// what the mirror needs from the renderer; called before every frame
export function wetFrame(gfx) {
  G = gfx; turnU.value = (turnU.value + 1) % 32; if (!gfx.traaPass || !gfx.prePassDepth) return; const t = gfx.traaPass._resolveRenderTarget.texture; if (prevTex) prevTex.value = t; if (depthN) depthN.value = gfx.prePassDepth.value; sizeU.value.set(t.image.width, t.image.height); prevVP.value.copy(M); const c = gfx.camera; M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
}

class MirrorNode extends THREE.Node {
  static get type() { return 'VgMirrorNode'; }
  constructor(env, n, spread, worth) { super('vec3'); this.worth = worth; this.env = env; this.n = n; this.spread = spread; }
  setup(builder) {
    // only in the main picture: not in the depth pass itself, nor in photos taken by phones
    if (!builder.context.ao || !G?.traaPass || !G.prePassDepth) { const v = reflect(normalize(positionWorld.sub(cameraPosition)), normalize(this.n)); return this.env.sky.radiance(vec3(v.x, max(v.y, 0.03), v.z), false).mul(0.35); }
    depthN ||= textureLoad(G.prePassDepth.value, ivec2(0)); const env = this.env, load = q => { const c = depthN.clone(); c.uvNode = ivec2(q.mul(sizeU)); c.referenceNode = depthN; return c.r; }, n = this.n, spread = this.spread; prevTex ||= textureLoad(G.traaPass._resolveRenderTarget.texture, ivec2(0)); const old = prevTex;
    return Fn(() => {
      const out = vec3(0).toVar(); If(env.wetU.greaterThan(0.01).and(this.worth.greaterThan(0.012)), () => {
        const g = interleavedGradientNoise(screenCoordinate.xy.add(turnU.mul(5.588238))), g2 = interleavedGradientNoise(screenCoordinate.yx.add(turnU.mul(3.79).add(37))), wn = normalize(n.add(vec3(g.sub(0.5), 0, g2.sub(0.5)).mul(spread))), P = positionView, R = reflect(positionViewDirection.negate(), transformNormalToView(wn)).toVar();
        const wr = reflect(normalize(positionWorld.sub(cameraPosition)), wn), t = float(0.22).mul(g.mul(0.4).add(0.8)).toVar(), last = float(0).toVar(), hit = float(0).toVar(), sky = float(0).toVar(), hp = vec3(0).toVar();
        Loop(15, () => {
          const p = P.add(R.mul(t)), uv = getScreenPosition(p, cameraProjectionMatrix); If(uv.x.lessThan(0).or(uv.x.greaterThan(1)).or(uv.y.lessThan(0)).or(uv.y.greaterThan(1)).or(p.z.greaterThan(-0.05)), () => { sky.assign(0); Break(); });
          const d = load(uv), z = perspectiveDepthToViewZ(d, cameraNear, cameraFar), behind = z.sub(p.z); sky.assign(d.greaterThan(0.9999999).select(1, 0));
          If(behind.greaterThan(0).and(behind.lessThan(t.sub(last).mul(1.5).add(0.25))), () => { hit.assign(1); hp.assign(p); Break(); }); last.assign(t); t.mulAssign(1.52);
        });
        If(hit.greaterThan(0.5), () => {
          const lo = last.toVar(), hi = t.toVar(); Loop(4, () => { const m = lo.add(hi).mul(0.5), p = P.add(R.mul(m)), uv = getScreenPosition(p, cameraProjectionMatrix), z = perspectiveDepthToViewZ(load(uv), cameraNear, cameraFar); If(z.greaterThan(p.z), () => { hi.assign(m); }).Else(() => { lo.assign(m); }); }); hp.assign(P.add(R.mul(hi)));
          const c = prevVP.mul(cameraWorldMatrix.mul(vec4(hp, 1))), q = vec2(c.x.div(c.w).mul(0.5).add(0.5), float(0.5).sub(c.y.div(c.w).mul(0.5))).clamp(0.001, 0.999); out.assign(textureSample(old, q));
        }).Else(() => { out.assign(env.sky.radiance(vec3(wr.x, max(wr.y, 0.03), wr.z), false).mul(mix(float(0.22), float(1), sky))); });
      }); return out;
    })();
  }
}
const textureSample = (node, q) => { const n = node.clone(); n.uvNode = ivec2(q.mul(sizeU)); n.referenceNode = node; return n.rgb.min(vec3(5)); };

// rings where drops fall into standing water
const rings = Fn(([p, seed]) => {
  const c = floor(p), f = fract(p).sub(0.5), h = fract(sin(dot(c.add(seed), vec2(12.9898, 78.233))).mul(43758.5453)), t = fract(time.mul(1.15).add(h)), o = vec2(fract(h.mul(17.3)), fract(h.mul(91.7))).sub(0.5).mul(0.5), d = f.sub(o), r = length(d), w = sin(r.sub(t.mul(0.42)).mul(62)).mul(smoothstep(0.075, 0.0, r.sub(t.mul(0.42)).abs())).mul(t.oneMinus()).mul(smoothstep(0.5, 0.4, r)); return d.div(r.add(0.001)).mul(w);
});

// mat: a ground material facing up. level: how readily water stands on it
export function makeWet(env, mat, bump, level = 1, mask = float(1)) {
  const noise = env.tex.noise, wp = positionWorld.xz, wet = env.wetU, up = smoothstep(0.7, 0.95, positionWorld.y.mul(0).add(1)); void up;
  const lie = texture(noise, wp.div(17)).r.mul(0.62).add(texture(noise, wp.div(4.7)).b.mul(0.38)), pud = smoothstep(0.0, 0.07, lie.sub(mix(float(0.8), float(0.5), wet.mul(level)))).mul(wet).mul(mask).toVar('wetP'), film = wet.mul(mask).mul(0.75);
  const near = smoothstep(40, 14, length(positionWorld.sub(cameraPosition))), rip = rings(wp.mul(2.3), float(0)).add(rings(wp.mul(3.7).add(11), float(5))).mul(env.rainU).mul(near).mul(0.32), flat = vec3(rip.x.mul(pud.mul(0.8).add(0.2)).add(bump.x.mul(0.3).mul(pud.oneMinus())), 1, rip.y.mul(pud.mul(0.8).add(0.2)).add(bump.z.mul(0.3).mul(pud.oneMinus()))).normalize();
  const V = normalize(cameraPosition.sub(positionWorld)), f = pow(float(1).sub(saturate(dot(V, flat))), 5).mul(0.9).add(mix(float(0.03), float(0.05), pud)), k = max(film.mul(0.95), pud), base = mat.colorNode, rough = mat.roughnessNode, nn = mat.normalNode;
  mat.colorNode = vec4(base.rgb.mul(mix(float(1), float(0.42), film)).mul(mix(float(1), float(0.72), pud)), 1);
  mat.roughnessNode = mix(rough, float(0.62), k); mat.normalNode = normalize(mix(nn, transformNormalToView(flat), pud)); mat.emissiveNode = new MirrorNode(env, flat, mix(float(0.1), float(0.008), pud), f.mul(k)).mul(f).mul(k).mul(smoothstep(0.012, 0.03, f.mul(k))); void normalView; void exp; void hash; return mat;
}
