// A small copy of the picture that was just drawn, made on the graphics card: the game does not wait for it. Reading the big
// picture itself back takes the graphics card 40 to 60 ms on a wide screen, and nothing is drawn in that time.
const CODE = `
@group(0) @binding(0) var T: texture_2d<f32>; @group(0) @binding(1) var S: sampler; @group(0) @binding(2) var<uniform> U: vec4f;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { var c = vec3f(0.0); for (var y = 0; y < 5; y++) { for (var x = 0; x < 5; x++) { let q = (p.xy + (vec2f(f32(x), f32(y)) - 2.0) * 0.2) / vec2f(W, H); c += textureSampleLevel(T, S, U.xy + q * U.zw, 0.0).rgb; } } return vec4f(c / 25.0, 1.0); }`;
export class Shrink {
  constructor(renderer) { this.r = renderer; }
  /** in the same task as the frame. The middle of the picture, in the shape of w by h: a promise of ImageData */
  async take(w = 480, h = 270) {
    const B = this.r.backend, d = B?.isWebGPUBackend ? B.device : null; if (!d) throw new Error('no WebGPU'); const src = this.r.domElement.getContext('webgpu').getCurrentTexture(), W = src.width, H = src.height, f = src.format;
    if (!this.pipe || this.key !== f + w + h) { this.key = f + w + h; const m = d.createShaderModule({ code: CODE.replace('(W, H)', `(${w}.0, ${h}.0)`) }); this.pipe = d.createRenderPipelineAsync({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] }, primitive: { topology: 'triangle-list' } }); this.samp = d.createSampler({ magFilter: 'linear', minFilter: 'linear' }); }
    const full = d.createTexture({ size: [W, H], format: f, usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING }), e0 = d.createCommandEncoder(); e0.copyTextureToTexture({ texture: src }, { texture: full }, [W, H]); d.queue.submit([e0.finish()]);          /* now, while the frame is there; the rest may come later */
    let small, buf, box; try {
      const pipe = await this.pipe, k = Math.min(W / w, H / h), cw = k * w / W, ch = k * h / H, row = Math.ceil(w * 4 / 256) * 256; box = d.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); d.queue.writeBuffer(box, 0, new Float32Array([(1 - cw) / 2, (1 - ch) / 2, cw, ch]));
      small = d.createTexture({ size: [w, h], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC }); buf = d.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const e = d.createCommandEncoder(), p = e.beginRenderPass({ colorAttachments: [{ view: small.createView(), loadOp: 'clear', storeOp: 'store' }] }); p.setPipeline(pipe); p.setBindGroup(0, d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: full.createView() }, { binding: 1, resource: this.samp }, { binding: 2, resource: { buffer: box } }] })); p.draw(3); p.end();
      e.copyTextureToBuffer({ texture: small }, { buffer: buf, bytesPerRow: row }, [w, h]); d.queue.submit([e.finish()]); await buf.mapAsync(GPUMapMode.READ); const a = new Uint8Array(buf.getMappedRange()), out = new ImageData(w, h); for (let y = 0; y < h; y++) out.data.set(a.subarray(y * row, y * row + w * 4), y * w * 4); buf.unmap(); return out;
    } finally { full.destroy(); small?.destroy(); buf?.destroy(); box?.destroy(); }
  }
}
