// Texture loading (KTX2, GPU-compressed) and the shared noise texture used to break up tiling and add wear.
import * as THREE from 'three/webgpu';
import { texture, vec2, vec3, vec4, float, mix, Fn, positionWorld, normalWorld, abs, pow, dot, max } from 'three/tsl';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const base = new URL('../../assets/tex/', import.meta.url).href;

export class Textures {
  constructor(gfx) {
    this.gfx = gfx;
    this.sets = {};
    this.ktx2 = new KTX2Loader().setTranscoderPath(new URL('../../lib/three/addons/libs/basis/', import.meta.url).href);
    this.ktx2.detectSupport(gfx.renderer);
    this.noise = makeNoiseTexture();
  }

  async loadSets(names, onProgress) {
    let done = 0;
    const total = names.length * 3;
    const one = async (name, suffix, srgb) => {
      const t = await this.ktx2.loadAsync(`${base}${name}_${suffix}.ktx2`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = this.gfx.preset.anisotropy;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      onProgress?.(++done / total);
      return t;
    };
    await Promise.all(names.map(async name => {
      if (this.sets[name]) { done += 3; return; }
      const [c, n, arm] = await Promise.all([one(name, 'c', true), one(name, 'n', false), one(name, 'arm', false)]);
      this.sets[name] = { c, n, arm };
    }));
    return this.sets;
  }

  set(name) {
    const s = this.sets[name];
    if (!s) throw new Error('texture set not loaded: ' + name);
    return s;
  }
}

// 256x256 tileable value-noise texture, four independent fractal channels, built once on the CPU.
// R: 4 octaves from 4 cells, G: from 8 cells, B: from 16 cells, A: from 32 cells (per tile).
function makeNoiseTexture() {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const layer = (cells) => {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return (x, y) => {
      const fx = x * cells, fy = y * cells;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
  };
  const chans = [4, 8, 16, 32].map(c0 => {
    const ls = [layer(c0), layer(c0 * 2), layer(c0 * 4), layer(c0 * 8)];
    return (x, y) => (ls[0](x, y) * 0.5 + ls[1](x, y) * 0.26 + ls[2](x, y) * 0.15 + ls[3](x, y) * 0.09);
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    for (let c = 0; c < 4; c++) data[o + c] = Math.max(0, Math.min(255, Math.round(chans[c](x / N, y / N) * 255)));
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

// ---- TSL helpers -------------------------------------------------------------------------------------------------

// Samples a tiling texture twice (second copy turned and shifted) and blends by low-frequency noise, so the repeat
// never lines up across a large surface.
export function untile(tex, uv, noiseTex, noiseScale = 0.031) {
  const n = texture(noiseTex, uv.mul(noiseScale)).r;
  const uv2 = vec2(uv.y.mul(-0.83).add(uv.x.mul(0.56)), uv.x.mul(0.83).add(uv.y.mul(0.56))).add(vec2(0.37, 0.71));
  const w = n.sub(0.5).mul(5.0).add(0.5).clamp();
  return mix(texture(tex, uv), texture(tex, uv2), w);
}

// Same blend for a normal map; the second sample's XY is turned back to match its rotated UVs.
export function untileNormal(tex, uv, noiseTex, noiseScale = 0.031) {
  const n = texture(noiseTex, uv.mul(noiseScale)).r;
  const uv2 = vec2(uv.y.mul(-0.83).add(uv.x.mul(0.56)), uv.x.mul(0.83).add(uv.y.mul(0.56))).add(vec2(0.37, 0.71));
  const w = n.sub(0.5).mul(5.0).add(0.5).clamp();
  const a = texture(tex, uv).xyz.mul(2).sub(1);
  const b0 = texture(tex, uv2).xyz.mul(2).sub(1);
  // rotation of uv2 relative to uv: (0.56, 0.83) -> turn the tangent-space XY by the inverse
  const b = vec3(b0.x.mul(0.56).add(b0.y.mul(0.83)), b0.y.mul(0.56).sub(b0.x.mul(0.83)), b0.z);
  return mix(a, b, w).normalize();
}
