// Smoke from the factory stacks and steam from the cooling towers: columns of puffs that rise, swell, lean into the wind
// and thin out. Everything moves in the vertex shader, so a skyline of them costs one draw call and no work per frame.
import * as THREE from 'three/webgpu';
import { attribute, instancedBufferAttribute, vec2, vec3, vec4, float, uv, texture, mix, smoothstep, saturate, step, sin, length, dot, sqrt, max, exp, time, positionView, cameraViewMatrix } from 'three/tsl';

export class Plumes {
  constructor(app, places) {
    const env = app.env, A = [], B = []; void attribute;
    for (const s of places) { const n = s.steam ? 44 : 30; for (let i = 0; i < n; i++) { A.push(s.x, s.y, s.z, s.k); B.push((i + Math.random() * 0.5) / n, Math.random(), s.steam ? 1 : 0, Math.random() * 6.283); } }
    if (!A.length) return; const a = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(A), 4), 'vec4'), b = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(B), 4), 'vec4');
    const m = new THREE.SpriteNodeMaterial(), st = b.z, t = b.x.add(time.mul(mix(0.026, 0.017, st))).fract(), j = b.y.sub(0.5), j2 = b.y.mul(7.31).fract().sub(0.5);
    const wide = mix(a.w.mul(1.1), float(15), st), rise = mix(a.w.mul(9).add(16), float(74), st), run = mix(float(78), float(120), st), grow = mix(a.w.mul(3.6).add(6), float(30), st), gust = sin(time.mul(0.11).add(a.x.mul(0.05)).add(t.mul(2.4))).mul(0.22);
    const spread = wide.mul(0.45).add(t.mul(grow).mul(0.55));
    m.positionNode = a.xyz.add(vec3(t.mul(t).mul(run).add(t.mul(run).mul(0.25)).add(j.mul(spread)), float(1).sub(exp(t.mul(-2.2))).mul(rise).add(j2.mul(spread).mul(0.5)).sub(wide.mul(0.25)), t.mul(run).mul(0.38).add(t.mul(run).mul(gust)).add(j2.mul(spread)))); m.scaleNode = vec2(wide.mul(1.25).add(t.mul(grow).mul(2)));
    m.rotationNode = b.w.add(t.mul(j).mul(3)); m.transparent = true; m.depthWrite = false;
    const p = uv().mul(2).sub(1), r = length(p), n = texture(env.tex.noise, uv().mul(0.36).add(vec2(b.y, b.y.mul(1.7)))).r, n2 = texture(env.tex.noise, uv().mul(1.1).add(vec2(b.y.mul(2.3), b.y))).g;
    const N = vec3(p.x, p.y, sqrt(max(float(1).sub(r.mul(r)), 0)).mul(0.9).add(0.1)).normalize(), L = cameraViewMatrix.transformDirection(env.sky.sunDirU), w = saturate(dot(N, L).mul(0.58).add(0.42));
    const tint = mix(vec3(0.34, 0.33, 0.32), vec3(0.92, 0.93, 0.95), st), light = env.sunIrradiance.mul(w.mul(w)).mul(0.3).add(env.skyAmbient.mul(mix(0.6, 1, N.y.mul(0.5).add(0.5))));
    m.colorNode = vec4(tint.mul(light).mul(mix(0.84, 1.08, n2)), 1);
    m.opacityNode = smoothstep(1, 0.15, r.add(n.sub(0.5).mul(0.95)).add(n2.sub(0.5).mul(0.35))).mul(smoothstep(0, 0.05, t)).mul(float(1).sub(t).pow(1.5)).mul(mix(0.5, 0.62, st)).mul(smoothstep(4, 22, positionView.z.negate())); void step; void vec4;
    const s = this.sprite = new THREE.Sprite(m); s.count = A.length / 4; s.frustumCulled = false; s.renderOrder = 9; s.castShadow = false; s.name = 'plumes'; app.gfx.scene.add(s);
  }
}
