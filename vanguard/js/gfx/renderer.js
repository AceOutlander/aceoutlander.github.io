// Renderer, sun with cascaded shadows, and the post-processing chain.
// WebGPU when the browser has it, otherwise the same renderer on its WebGL2 backend.
import { wetFrame } from './wet.js';
import * as THREE from 'three/webgpu';
import { pass, mrt, output, velocity, normalView, packNormalToRGB, unpackRGBToNormal, sample, screenUV, builtinAOContext, uniform, vec3, vec4, float, Fn, mix, smoothstep, luminance, vec2, If, Loop, step, exp, dot, screenCoordinate, interleavedGradientNoise, renderOutput, perspectiveDepthToViewZ, cameraNear, cameraFar } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { PRESETS, params } from '../core/config.js';

// No shader may hand an invalid number to the anti-aliasing: it would spread from one pixel into a black blob.
const setupOutput = THREE.NodeMaterial.prototype.setupOutput;
THREE.NodeMaterial.prototype.setupOutput = function (builder, out) { return setupOutput.call(this, builder, out).max(0).min(400); };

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
      prePass.setMRT(mrt({ output: packNormalToRGB(normalView), velocity }));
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
        aoPass.resolutionScale = p.aoScale;
        aoPass.radius.value = 0.9;
        aoPass.thickness.value = 1.2;
        aoPass.scale.value = 1.15;
        aoPass.samples.value = this.presetName === 'ultra' ? 16 : 10;
        aoPass.useTemporalFiltering = p.aa === 'traa';
        scenePass.contextNode = builtinAOContext(aoPass.getTextureNode().sample(screenUV).r);
        this.aoPass = aoPass;
      }
      this.scenePass = scenePass;
      this.prePassDepth = prePassDepth;
      if (p.aa === 'traa') {
        const traaPass = traa(scenePass, prePassDepth, prePassVelocity, camera);
        traaPass.useSubpixelCorrection = true;
        this.traaPass = traaPass;
        out = traaPass;
      } else {
        out = fxaa(scenePass);
      }
    } else {
      const scenePass = pass(scene, camera, { samples: 0 });
      this.scenePass = scenePass;
      out = scenePass;
    }

    wetFrame(this);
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
    // scaling to a large screen take away. 0 is strongest, 2 is off.
    this.sharpness = uniform(0.25);
    pipeline.outputColorTransform = false;
    out = sharpen(renderOutput(out), this.sharpness);
    pipeline.outputNode = out;
    this.pipeline = pipeline;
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

  get renderScale() { return Math.min(this.preset.scale, Math.sqrt(this.preset.maxPixels / Math.max(1, (this.cssW || 1) * (this.cssH || 1)))) * this.dynScale; }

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
    const floor = this.preset.minScale / this.preset.scale;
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
