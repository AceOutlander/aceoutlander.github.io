// Renderer, sun with cascaded shadows, and the post-processing chain.
// WebGPU when the browser has it, otherwise the same renderer on its WebGL2 backend.
import { wetFrame } from './wet.js';
import * as THREE from 'three/webgpu';
import { pass, mrt, output, velocity, normalView, packNormalToRGB, unpackRGBToNormal, sample, screenUV, uniform, vec3, vec4, float, Fn, mix, smoothstep, luminance, vec2, If, Loop, step, exp, dot, screenCoordinate, interleavedGradientNoise, renderOutput, perspectiveDepthToViewZ, cameraNear, cameraFar, context, convertToTexture, textureSize, ivec2, vec3 as v3, min, max, exp2 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { PRESETS, params } from '../core/config.js';
import { Clouds } from './clouds.js';

// No shader may hand an invalid number to the anti-aliasing: it would spread from one pixel into a black blob.
const setupOutput = THREE.NodeMaterial.prototype.setupOutput;
THREE.NodeMaterial.prototype.setupOutput = function (builder, out) { return setupOutput.call(this, builder, out).max(0).min(400); };

/* The smoothing reads last frame's picture again and again. With the ordinary soft reading every step of a moving camera
   blurs it a little more, and that is what looks smeared in motion. This reads it with a sharper curve (Catmull-Rom, five looks). */
function crispHistory(node) {
  const h = node._historyTextureNode, soft = h.sample.bind(h);
  h.sample = at => {
    const size = vec2(node.beautyNode.size()).toConst(), p = at.mul(size).toConst(), c = p.sub(0.5).floor().add(0.5).toConst(), f = p.sub(c).toConst();
    const w0 = f.mul(f.mul(float(1).sub(f.mul(0.5))).sub(0.5)).toConst(), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toConst(), w2 = f.mul(f.mul(float(2).sub(f.mul(1.5))).add(0.5)).toConst(), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toConst();
    const w = w1.add(w2).toConst(), a = c.sub(1).div(size).toConst(), b = c.add(w2.div(w)).div(size).toConst(), d = c.add(2).div(size).toConst();
    const k = [w.x.mul(w0.y), w0.x.mul(w.y), w.x.mul(w.y), w3.x.mul(w.y), w.x.mul(w3.y)].map(q => q.toConst());
    return soft(vec2(b.x, a.y)).mul(k[0]).add(soft(vec2(a.x, b.y)).mul(k[1])).add(soft(b).mul(k[2])).add(soft(vec2(d.x, b.y)).mul(k[3])).add(soft(vec2(b.x, d.y)).mul(k[4])).div(k[0].add(k[1]).add(k[2]).add(k[3]).add(k[4])).max(0);
  };
}

/* Light sharpening that knows when to stop (RCAS, after AMD FidelityFX, MIT): five looks, never past what is around it. Done in the
   last step, straight to the screen. sharpness: 0 is strongest, large is off. */
const crisp = (tex, sharpness) => Fn(() => {
  const size = ivec2(textureSize(tex, 0)).toConst(), p = ivec2(screenUV.mul(vec2(size))).toConst(), at = (x, y) => tex.load(p.add(ivec2(x, y)).clamp(ivec2(0), size.sub(1)));
  const e = at(0, 0).toConst(), b = at(0, -1).rgb.toConst(), d = at(-1, 0).rgb.toConst(), f = at(1, 0).rgb.toConst(), h = at(0, 1).rgb.toConst();
  const lo = min(min(b, d), min(f, h)).toConst(), hi = max(max(b, d), max(f, h)).toConst(), a = min(lo, e.rgb).div(hi.mul(4).max(1e-4)), c = v3(1).sub(max(hi, e.rgb)).div(lo.mul(4).sub(4).min(-1e-4)), l = max(a.negate(), c).toConst();
  const k = max(float(-0.1875), min(max(l.r, max(l.g, l.b)), float(0))).mul(exp2(sharpness.negate())).toConst();
  return vec4(b.add(d).add(f).add(h).mul(k).add(e.rgb).div(k.mul(4).add(1)), 1);
})();

export class Gfx {
  constructor(canvas) {
    this.canvas = canvas;
    this.presetName = 'high';
    this.preset = PRESETS.high;
    this.dynScale = 1;          // dynamic resolution multiplier (<= 1)
    this.shaftStrength = 0.42;
    this.frameMs = 16.7;        // smoothed frame time
    this.exposure = uniform(0.36);
    this._sinceResChange = 0;
    this.userScale = 1;         // resolution scale from the settings page
    this.sharpness = uniform(0.32); this.blurK = uniform(0);          // made once: the settings page writes them, whatever the preset
  }

  async init(presetName) {
    this.presetName = presetName in PRESETS ? presetName : 'high';
    this.preset = PRESETS[this.presetName];

    const renderer = new THREE.WebGPURenderer({
      canvas: this.canvas, antialias: false, powerPreference: 'high-performance',
      forceWebGL: params.forceGL, alpha: false, logarithmicDepthBuffer: false, requiredLimits: await Gfx.limits(),
    });
    await renderer.init();
    this.renderer = renderer;
    this.isWebGPU = renderer.backend.isWebGPUBackend === true;
    // A new buffer that starts out open to the processor makes the browser wait for the graphics card (up to 40 ms while it is busy): here it is
    // made closed, and its content goes through the ordinary queue.
    if (this.isWebGPU) {
      const dev = renderer.backend.device, make = dev.createBuffer.bind(dev);
      dev.createBuffer = d => {
        if (!d.mappedAtCreation || !(d.usage & GPUBufferUsage.COPY_DST)) return make(d);
        const b = make({ label: d.label, size: d.size, usage: d.usage }), mem = new ArrayBuffer(d.size); let open = true;
        b.getMappedRange = () => mem; b.unmap = () => { if (open) { open = false; dev.queue.writeBuffer(b, 0, mem); } }; return b;
      };
    }
    // the engine sends every changed number of a small table on its own, eight hundred little parcels a frame: here they go as one parcel per table
    { const be = renderer.backend, send = be.updateBinding.bind(be); be.updateBinding = b => { const R = b.updateRanges; if (R && R.length > 1 && b.byteLength <= 16384) { let lo = Infinity, hi = 0; for (const r of R) { if (r.start < lo) lo = r.start; if (r.start + r.count > hi) hi = r.start + r.count; } R.length = 1; R[0] = { start: lo, count: hi - lo }; } return send(b); }; }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.12, 12000); this.camera.layers.enable(1); this.camera.layers.enable(2);
    this.camera.position.set(0, 2, 6);

    // The sun: one directional light with cascaded shadow maps.
    this.sunDir = new THREE.Vector3(-0.93, 0.27, 0.25).normalize();   // direction TO the sun: low, over the bay to the west
    this.sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.846, 0.47), 14.4);   // measured from the sky photograph (tools/vanguard/sky.mjs)
    this.sun.castShadow = true;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this._buildShadows();

    this._buildPipeline();
    this.resize();
    return this;
  }

  // walls at night read 17 pictures at once; the standard promise is 16, nearly every graphics card can do more
  static async limits() { try { const a = await navigator.gpu?.requestAdapter(), n = a?.limits.maxSampledTexturesPerShaderStage || 16; return n > 16 ? { maxSampledTexturesPerShaderStage: Math.min(32, n) } : {}; } catch { return {}; } }

  _buildShadows() {
    const p = this.preset, sun = this.sun;
    sun.shadow.mapSize.set(p.shadowSize, p.shadowSize);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 3000;
    sun.shadow.bias = -0.00012;
    sun.shadow.normalBias = 0.06;
    sun.shadow.radius = 1.4;
    const csm = new CSMShadowNode(sun, { cascades: this.isWebGPU ? p.cascades : Math.min(3, p.cascades), maxFar: p.shadowFar, mode: 'practical', lightMargin: 400 });
    csm.fade = true;
    sun.shadow.shadowNode = csm;
    this.csm = csm;
    this.setSunDirection(this.sunDir);
  }

  setSunDirection(dir) {
    this.sunDir.copy(dir).normalize();
    this.sun.position.copy(this.sunDir).multiplyScalar(1000);
    this.sun.target.position.set(0, 0, 0);
  }

  _buildPipeline() {
    const { renderer, scene, camera, preset: p } = this;
    const pipeline = new THREE.RenderPipeline(renderer);
    let out;

    if (p.aa === 'traa' || p.ao) {
      // Pre-pass: depth, normals and motion vectors for ambient occlusion and temporal anti-aliasing.
      const prePass = pass(scene, camera, { type: THREE.UnsignedByteType });
      prePass.name = 'Pre-Pass';
      prePass.transparent = false;
      prePass.setMRT(mrt({ output: packNormalToRGB(normalView), velocity })); prePass.contextNode = context({ invariant: true });          /* the same corner lands on the same depth in both drawings */
      const prePassNormal = sample(uv => unpackRGBToNormal(prePass.getTextureNode().sample(uv)));
      const prePassDepth = prePass.getTextureNode('depth');
      const prePassVelocity = prePass.getTextureNode('velocity');
      const velTex = prePass.getTexture('velocity');
      velTex.type = THREE.HalfFloatType;
      velTex.format = THREE.RGFormat;

      const scenePass = pass(scene, camera, { samples: 0 });
      scenePass.name = 'Scene';
      if (p.ao) {
        const aoPass = ao(prePassDepth, prePassNormal, camera);
        /* every new surface asks for the shading once more, and the engine would then throw its program away and make the same one again */ { const setup = aoPass.setup; let done = null; aoPass.setup = function (b) { return done || (done = setup.call(this, b)); }; }
        aoPass.resolutionScale = p.aoScale;
        aoPass.radius.value = 0.9;
        aoPass.thickness.value = 1.2;
        aoPass.scale.value = 1.15;
        aoPass.samples.value = this.presetName === 'ultra' ? 16 : 10;
        aoPass.useTemporalFiltering = p.aa === 'traa';
        scenePass.contextNode = context({ ao: aoPass.getTextureNode().sample(screenUV).r, invariant: true });
        this.aoPass = aoPass;
      } else scenePass.contextNode = context({ invariant: true });
      this._shareDepth(prePass, scenePass);
      this.scenePass = scenePass;
      this.prePassDepth = prePassDepth;
      if (p.aa === 'traa') {
        const traaPass = traa(scenePass, prePassDepth, prePassVelocity, camera);
        traaPass.useSubpixelCorrection = true;
        this.traaPass = traaPass; crispHistory(traaPass);
        // motion blur (settings, off unless asked for): along each pixel's own movement, so the man himself stays sharp
        const still = traaPass.getTextureNode(), K = this.blurK, noise = interleavedGradientNoise(screenCoordinate.xy);
        out = Fn(() => {
          const c = still.sample(screenUV).toVar();
          If(K.greaterThan(0.001), () => {
            const v = prePassVelocity.sample(screenUV).xy.mul(vec2(0.5, -0.5)).mul(K).toVar(), l = v.length().toVar(); v.mulAssign(float(0.035).div(l.max(0.035)));
            If(l.greaterThan(0.0006), () => { const s = c.toVar(); Loop(6, ({ i }) => { s.addAssign(still.sample(screenUV.add(v.mul(float(i).add(noise).div(6).sub(0.5))).clamp(0.001, 0.999))); }); c.assign(s.div(7)); });
          });
          return c;
        })();
      } else {
        out = fxaa(scenePass);
      }
    } else {
      const scenePass = pass(scene, camera, { samples: 0 });
      this.scenePass = scenePass;
      out = scenePass;
    }

    wetFrame(this);
    this.clouds?.dispose(); this.clouds = new Clouds(this); if (!this.prePassDepth || params.noClouds) this.clouds.on = false; out = this.clouds.on ? this.clouds.compose(out, this.prePassDepth) : out;          /* the clouds are laid over the finished picture (clouds.js) */
    if (p.bloom) {
      const bloomPass = bloom(out.min(vec4(9, 9, 9, 1)), 0.16, 0.45, 4.0);   // clamped so a sun glint in a window gives a small glow, not a fog bank
      this.bloomPass = bloomPass;
      out = out.add(bloomPass);
    }
    if (p.aa === 'fxaa' && !(p.ao)) out = fxaa(out);

    if (p.shafts && this.prePassDepth) {
      // Sun shafts: light from the glow around the sun streams past whatever stands in front of it. A radial march
      // from each pixel towards the sun's place on screen counts how much open sky near the sun it passes.
      const N = this.presetName === 'ultra' ? 44 : 28, depthTex = this.prePassDepth;
      this.sunUV = uniform(new THREE.Vector2(0.5, 0.5)); this.shaftK = uniform(0); this.aspectU = uniform(16 / 9);
      this.shaftColor = uniform(new THREE.Color(1.0, 0.72, 0.42));
      const sunUV = this.sunUV, aspect = this.aspectU;
      const amount = Fn(() => {
        // only when the sun is in or near the picture: 28 looks per pixel are not free
        const sum = float(0).toVar();
        If(this.shaftK.greaterThan(0.001), () => {
        const delta = sunUV.sub(screenUV).mul(0.92 / N);
        const puv = screenUV.add(delta.mul(interleavedGradientNoise(screenCoordinate.xy))).toVar();
        const acc = float(0).toVar(), w = float(1).toVar();
        Loop(N, () => {
          const r = puv.sub(sunUV).mul(vec2(aspect, 1));
          const open = step(0.999995, depthTex.sample(puv).r).mul(exp(dot(r, r).mul(-20.0)));
          acc.addAssign(open.mul(w)); w.mulAssign(0.955); puv.addAssign(delta);
        });
        // little lit air lies in front of something close: a man ten metres away keeps his colours against the sun
        const far = perspectiveDepthToViewZ(depthTex.sample(screenUV).r, cameraNear, cameraFar).negate(); sum.assign(acc.div(N).mul(mix(float(0.16), float(1), smoothstep(6, 170, far))));
        });
        return sum;
      })();
      out = out.add(vec4(this.shaftColor.mul(amount).mul(this.shaftK), 0));
    }

    // Sharpening on the finished picture (after tone mapping): wins back the edge the temporal smoothing and the
    // scaling to a large screen take away. 0 is strongest; setSharp turns the slider (0 to 1) into this.
    pipeline.outputColorTransform = false;
    out = crisp(convertToTexture(renderOutput(out)), this.sharpness);
    pipeline.outputNode = out;
    this.pipeline = pipeline;
  }

  // The first look has already found what is in front. The real drawing starts from that depth, so nothing that ends up
  // hidden behind something else is ever lit or textured. earlyZ = false: the old way (for comparing).
  _shareDepth(prePass, scenePass) {
    const r = this.renderer, was = scenePass.updateBefore.bind(scenePass); this.earlyZ = this.isWebGPU && !params.noEarlyZ;
    scenePass.updateBefore = frame => {
      scenePass.autoClearDepth = !this.earlyZ; if (!this.earlyZ) return was(frame);
      const render = r.render; r.render = (scene, camera) => {
        r.render = render; const a = prePass.renderTarget.depthTexture, b = scenePass.renderTarget.depthTexture, { width, height } = a.image;
        if (b.image.width !== width || b.image.height !== height || !b._mine) { b.image.width = width; b.image.height = height; b.format = a.format; b.type = a.type; b.needsUpdate = true; b._mine = true; }
        r.copyTextureToTexture(a, b); return render.call(r, scene, camera);
      };
      try { return was(frame); } finally { r.render = render; }
    };
  }

  setPreset(name) {
    if (!(name in PRESETS) || name === this.presetName) return;
    this.presetName = name;
    this.preset = PRESETS[name];
    this.dynScale = 1;
    if (this.pipeline) this.pipeline.dispose?.();
    this.aoPass = this.traaPass = this.bloomPass = null;
    this._buildShadows();
    this._buildPipeline();
    this.resize();
  }

  get renderScale() { return Math.min(this.preset.scale, Math.sqrt(this.preset.maxPixels / Math.max(1, (this.cssW || 1) * (this.cssH || 1)))) * this.userScale * this.dynScale; }

  // ---- the settings page
  setSharp(k) { this.sharpness.value = k > 0.01 ? -Math.log2(Math.min(1, k)) : 40; }
  setMotionBlur(on) { this.blurK.value = on ? 1 : 0; }
  setScale(k) { k = Math.max(0.5, Math.min(1, k || 1)); if (k === this.userScale) return; this.userScale = k; this.dynScale = 1; if (this.renderer) this.resize(); }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth | 0), h = Math.max(1, this.canvas.clientHeight | 0);
    this.cssW = w; this.cssH = h;
    this.renderer.setPixelRatio(this.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.csm?.updateFrustums?.();
  }

  // Dynamic resolution: steps the render scale down when frames run long, back up when there is headroom.
  _dynamicResolution(dtMs) {
    if (this.dynOff) { if (this.dynScale !== 1) { this.dynScale = 1; this.resize?.(); } return; }
    this.frameMs += (Math.min(dtMs, this.frameMs * 2 + 2) - this.frameMs) * 0.05;                 // one long frame says nothing about the graphics card
    if (params.fixedRes || this.preset.minScale >= 1) return;
    this._sinceResChange += dtMs; this._slow = this.frameMs > 17.6 ? Math.min(4000, (this._slow || 0) + Math.min(dtMs, 60)) : Math.max(0, (this._slow || 0) - dtMs * 2);
    const floor = Math.min(1, this.preset.minScale / (this.preset.scale * this.userScale));
    let next = this.dynScale;
    // Too slow: go straight to the scale that should fit (each change rebuilds the buffers, so few big steps beat
    // many small ones). Faster than needed for a good while: one careful step back up.
    if (this._slow > 2600 && this._sinceResChange > 1500) next = Math.max(floor, this.dynScale * Math.max(0.7, Math.sqrt(14.5 / this.frameMs)));
    else if (this.frameMs < 9 && this._sinceResChange > 2500) next = 1;                       // plenty to spare: straight back to full sharpness
    else if (this.frameMs < 12.5 && this._sinceResChange > 4000) next = 1;
    if (Math.abs(next - this.dynScale) < 0.02 && next !== 1) next = this.dynScale;
    if (next !== this.dynScale) {
      this.dynScale = next;
      this._sinceResChange = this._slow = 0;
      this.frameMs = 14;
      this.resize();
    }
  }

  // where the sun is on screen, and how much of the shaft effect to show
  _updateShafts() {
    if (!this.sunUV) return;
    const c = this.camera, v = this._sv || (this._sv = new THREE.Vector3());
    v.copy(this.sunDir).multiplyScalar(1e5).add(c.position).project(c);
    const fwd = this._fv || (this._fv = new THREE.Vector3()); c.getWorldDirection(fwd);
    const facing = fwd.dot(this.sunDir);
    this.sunUV.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5);
    this.aspectU.value = c.aspect;
    const off = Math.max(Math.abs(v.x), Math.abs(v.y));
    this.shaftK.value = facing > 0.05 ? this.shaftStrength * Math.min(1, (facing - 0.05) * 4) * Math.max(0, Math.min(1, (1.9 - off) / 0.7)) : 0;
  }

  // Which shadow ranges a mesh is drawn into: 'near' only the first two, 'far' only the last two, otherwise all.
  static shadowRange(mesh, range) { mesh.layers.set(range === 'near' ? 1 : range === 'far' ? 2 : 0); }

  // The two far ranges are redrawn in turn: the third in every second frame, the last in every fourth.
  _shadowRanges() {
    const L = this.csm?.lights; if (!L || !L.length) return; const n = this._sf = (this._sf || 0) + 1;
    for (let i = 0; i < L.length; i++) {
      const s = L[i].shadow, back = L.length - 1 - i; s.camera.layers.mask = i < 2 ? 0b1011 : 0b1101;
      if (L.length < 3 || back > 1 || n < 8) { s.autoUpdate = true; continue; }
      s.autoUpdate = false; if (n % 4 === (back ? 0 : 1) || (back && n % 4 === 2)) s.needsUpdate = true;
    }
  }

  render(dtMs = 16.7) {
    wetFrame(this);
    this._shadowRanges();
    this._dynamicResolution(dtMs);
    this._updateShafts();
    if (this.clouds?.on && this.sky3) this.clouds.frame(this.renderer, this.sky3, dtMs / 1000, this.air || (this.air = {}));
    this.renderer.toneMappingExposure = this.exposure.value;
    this.pipeline.render();
  }

  async renderAsync() {
    this.renderer.toneMappingExposure = this.exposure.value;
    await this.pipeline.renderAsync?.() ?? this.pipeline.render();
  }

  info() {
    const i = this.renderer.info;
    return {
      backend: this.isWebGPU ? 'WebGPU' : 'WebGL2', preset: this.presetName, scale: +this.renderScale.toFixed(2),
      size: [this.renderer.domElement.width, this.renderer.domElement.height],
      calls: i.render.drawCalls ?? i.render.calls, tris: i.render.triangles, frameMs: +this.frameMs.toFixed(2),
    };
  }
}
