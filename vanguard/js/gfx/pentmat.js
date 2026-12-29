// Surfaces of the penthouse (world/penthouse.js): one material for everything solid, one for the glass, one for the
// pool, the wood grain and the print sheet. The scene has a fixed number of lights, so the lamps in the house are not
// lights: what every point receives from the sky and from the lamps is worked out once while loading (world/pentset.js)
// and stored with the corner points; here it is only turned up and down with the hour.
import * as THREE from 'three/webgpu';
import { Fn, attribute, texture, float, vec2, vec3, mix, step, smoothstep, floor, fract, sin, abs, max, min, dot, pow, exp, normalize, length, saturate, fwidth, dFdx, dFdy, reflect, refract, select, positionWorld, normalWorld, cameraPosition, uniform, time } from 'three/tsl';
import { NEWS_H, NEWS_CARD, NEWS_TICK, NEWS_ROWS } from '../sim/broadcast.js';

export const PK = { PLAIN: 0, WOOD: 1, PLANK: 2, SLAB: 3, CONCRETE: 4, FABRIC: 5, MARBLE: 6, BRUSHED: 7, PRINT: 8, SCREEN: 9, LAMP: 10, SPOT: 11, LEAF: 12, RUG: 13, PANEL: 14 };
export const PLAN = { hx: 11, zb: -16.4, zf: -2.4, ceil: 3.6, lines: [-4.7, -9.2, -13.7], lineX: 10.2 };
const F = '"Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', S = 2048;
export const SUIT_NAMES = ['Sovereign', 'Saint', 'Monarch', 'Thunderhead', 'Bare Steel'];
// places on the print sheet, in pixels
export const AREA = { page: i => [(i % 4) * 480, Math.floor(i / 4) * 640, 480, 640], idle: [0, 1280, 1024, 480], console: [1024, 1280, 704, 396], side: [1024, 1684, 352, 200], side2: [1376, 1684, 352, 200], plate: i => [1728, 1280 + i * 64, 320, 64], art: [1728, 1616, 320, 420] };

// ---------------------------------------------------------------- wood
// R growth rings, G fibre, B pores, A slow change of tone; u runs along the grain. Repeats in both directions.
export function woodTexture(W = 1024, H = 512) {
  const lat = new Float32Array(65536); let seed = 99173; for (let i = 0; i < 65536; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; lat[i] = seed / 4294967296; }
  const nz = (x, y, px, py, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), X0 = x0 % px, X1 = (x0 + 1) % px, Y0 = (y0 % py) * 257 + s * 7919, Y1 = ((y0 + 1) % py) * 257 + s * 7919, p = lat[(X0 + Y0) & 65535], q = lat[(X1 + Y0) & 65535], r = lat[(X0 + Y1) & 65535], t = lat[(X1 + Y1) & 65535]; return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v; };
  const d = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, warp = (nz(u * 2, v * 4, 2, 4, 1) - 0.5) * 5.6 + (nz(u * 3, v * 9, 3, 9, 2) - 0.5) * 1.1 + (nz(u * 6, v * 30, 6, 30, 3) - 0.5) * 0.3, f = v * 20 + warp, q = f - Math.floor(f), ring = q < 0.84 ? Math.pow(q / 0.84, 1.8) : 1 - (q - 0.84) / 0.16;
    const fib = nz(u * 18, v * 170, 18, 170, 4) * 0.6 + nz(u * 60, v * 256, 60, 256, 5) * 0.4, por = Math.max(0, nz(u * 44, v * 230, 44, 230, 6) - 0.6) * 2.5 * (0.4 + ring * 0.6), o = (y * W + x) * 4; d[o] = ring * 255; d[o + 1] = fib * 255; d[o + 2] = Math.min(255, por * 255); d[o + 3] = nz(u * 2, v * 6, 2, 6, 7) * 255; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ---------------------------------------------------------------- the print sheet
const mark = (g, x, y, s, col, w = 0.12) => { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-0.62, -0.36); g.lineTo(0, 0.5); g.lineTo(0.62, -0.36); g.stroke(); g.beginPath(); g.moveTo(-0.3, -0.42); g.lineTo(0, 0.02); g.lineTo(0.3, -0.42); g.stroke(); g.restore(); };
const wrap = (g, text, w) => { const out = []; let l = ''; for (const t of String(text).split(/\s+/)) { const n = l ? l + ' ' + t : t; if (l && g.measureText(n).width > w) { out.push(l); l = t; } else l = n; } if (l) out.push(l); return out; };

export class PrintSheet {
  constructor() {
    const c = this.canvas = document.createElement('canvas'); c.width = c.height = S; const g = this.g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, S, S); for (let i = 0; i < 8; i++) this.page(i, null);
    this._idle(); this._console(); this._plates(); this._art();
    const t = this.tex = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  }
  _clip([x, y, w, h], f) { const g = this.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(g, w, h); g.restore(); }

  // A framed front page, or with no page an empty mount with the mark pressed into it.
  page(i, p) {
    this._clip(AREA.page(i), (g, w, h) => {
      g.fillStyle = '#ece7db'; g.fillRect(0, 0, w, h);
      if (!p) { g.strokeStyle = 'rgba(70,60,45,.28)'; g.lineWidth = 2; g.strokeRect(46, 46, w - 92, h - 92); g.strokeStyle = 'rgba(255,255,255,.7)'; g.strokeRect(48.5, 48.5, w - 92, h - 92); mark(g, w / 2 + 1.5, h * 0.44 + 1.5, 84, 'rgba(255,255,255,.8)', 0.1); mark(g, w / 2, h * 0.44, 84, 'rgba(120,105,80,.42)', 0.1); g.fillStyle = 'rgba(90,78,58,.6)'; g.textAlign = 'center'; g.font = `600 17px ${F}`; g.fillText('H A R R O W   B A Y', w / 2, h * 0.7); return; }
      const m = 30; g.fillStyle = '#16140f'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; let s = 50; const name = String(p.outlet || 'The Harrow Ledger'); do { g.font = `700 ${s}px ${SERIF}`; s -= 2; } while (g.measureText(name).width > w - m * 2 && s > 18); g.fillText(name, w / 2, 66);
      g.lineWidth = 1.5; g.strokeStyle = '#16140f'; for (const y of [80, 104]) { g.beginPath(); g.moveTo(m, y); g.lineTo(w - m, y); g.stroke(); } g.font = `400 13px ${SERIF}`; g.fillText(String(p.date || ''), w / 2, 97); g.textAlign = 'left'; g.fillText('City edition', m, 97); g.textAlign = 'right'; g.fillText('$2.50', w - m, 97);
      let z = 60, L; do { g.font = `800 ${z}px ${SERIF}`; L = wrap(g, p.headline || '', w - m * 2); z -= 2; } while ((L.length > 3 || L.some(l => g.measureText(l).width > w - m * 2)) && z > 16); z += 2; g.textAlign = 'center'; let y = 112; for (const l of L) { y += z * 1.04; g.fillText(l, w / 2, y); } y += 18;
      const ih = Math.max(150, Math.min(290, h - y - 120)), iw = w - m * 2; g.save(); g.beginPath(); g.rect(m, y, iw, ih); g.clip(); g.fillStyle = '#b9b4a6'; g.fillRect(m, y, iw, ih); const im = p.img, W = im && (im.width || im.videoWidth), H = im && (im.height || im.videoHeight);
      if (W && H) { try { const k = Math.max(iw / W, ih / H); g.drawImage(im, m + (iw - W * k) / 2, y + (ih - H * k) / 2, W * k, H * k); } catch { mark(g, w / 2, y + ih / 2, 60, 'rgba(40,36,28,.5)'); } } else mark(g, w / 2, y + ih / 2, 60, 'rgba(40,36,28,.5)'); g.restore(); y += ih + 14;
      // body copy, too small to read
      let r = 17 + i * 31; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; g.fillStyle = 'rgba(28,25,18,.62)'; for (let c = 0; c < 3; c++) { const cw = (iw - 28) / 3, x = m + c * (cw + 14); for (let q = y; q < h - 24; q += 7.2) { let a = 0; const end = rnd() < 0.14 ? cw * 0.6 : cw; while (a < end - 6) { const k = Math.min(end - a, 5 + rnd() * 17); g.fillRect(x + a, q, k, 2.7); a += k + 3; } } }
    });
    if (this.tex) this.tex.needsUpdate = true;
  }
  _idle() { this._clip(AREA.idle, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0a1626'); l.addColorStop(0.55, '#2c4a63'); l.addColorStop(0.72, '#d08a54'); l.addColorStop(1, '#f0bf86'); g.fillStyle = l; g.fillRect(0, 0, w, h); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(${10 + k * 3},${18 + k * 2},${30 - k},${0.35 + k * 0.09})`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.56 + k * 0.065) - Math.sin(x * 0.006 + k * 1.7) * 26 - Math.sin(x * 0.017 + k * 4.1) * 11); g.lineTo(w, h); g.fill(); } mark(g, w - 74, 66, 34, 'rgba(255,255,255,.75)', 0.1); }); }
  _console() {
    const line = '#53d6e6', dim = 'rgba(83,214,230,.32)', hot = '#ffb45a';
    this._clip(AREA.console, (g, w, h) => {
      g.fillStyle = '#04121a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(83,214,230,.1)'; g.lineWidth = 1; for (let x = 0; x < w; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.strokeStyle = line; const cx = w * 0.5, cy = h * 0.53; for (const [r, a, b, lw] of [[150, 0.2, 2.6, 3], [150, 3.3, 5.9, 3], [128, 0, 6.29, 1], [96, 1, 5.2, 6], [58, 0, 6.29, 1.5]]) { g.lineWidth = lw; g.beginPath(); g.arc(cx, cy, r, a, b); g.stroke(); } mark(g, cx, cy, 46, hot, 0.13); g.font = `700 19px ${F}`; g.fillStyle = line; g.textAlign = 'left'; g.fillText('TRAINING', 24, 36); g.textAlign = 'right'; g.fillText('READY', w - 24, 36);
      [['FLIGHT', 0.86], ['STRENGTH', 0.94], ['HEAT', 0.71], ['ENDURANCE', 0.9]].forEach(([t, v], i) => { const y = 92 + i * 66; g.textAlign = 'left'; g.font = `600 13px ${F}`; g.fillStyle = line; g.fillText(t, 24, y); g.fillStyle = dim; g.fillRect(24, y + 10, 150, 9); g.fillStyle = i === 2 ? hot : line; g.fillRect(24, y + 10, 150 * v, 9); });
      g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.strokeStyle = i === 1 ? hot : line; g.beginPath(); for (let x = 0; x <= 150; x += 3) { const y = 104 + i * 92 + Math.sin(x * 0.13 + i * 2) * 13 * Math.sin(x * 0.021 + i) + Math.sin(x * 0.5) * 3; x ? g.lineTo(w - 174 + x, y) : g.moveTo(w - 174, y); } g.stroke(); }
    });
    for (const [k, A] of [[0, AREA.side], [1, AREA.side2]]) this._clip(A, (g, w, h) => { g.fillStyle = '#051019'; g.fillRect(0, 0, w, h); g.strokeStyle = dim; g.fillStyle = line; g.lineWidth = 1; if (k) { for (let i = 0; i < 22; i++) { const v = 18 + Math.abs(Math.sin(i * 1.7) * 90) + i * 2; g.fillStyle = i % 7 === 3 ? hot : line; g.globalAlpha = 0.85; g.fillRect(14 + i * 15, h - 20 - v, 9, v); } } else { for (let i = 1; i < 5; i++) { g.beginPath(); g.ellipse(w / 2, h / 2 + 8, i * 38, i * 18, 0, 0, 7); g.stroke(); } for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 24 + (i * 37) % 130; g.fillStyle = i % 5 ? line : hot; g.fillRect(w / 2 + Math.cos(a) * r - 3, h / 2 + 8 + Math.sin(a) * r * 0.47 - 3, 6, 6); } } });
  }
  _plates() { SUIT_NAMES.forEach((n, i) => this._clip(AREA.plate(i), (g, w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#b98f52'); l.addColorStop(0.45, '#dcbb80'); l.addColorStop(1, '#a87c42'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.globalAlpha = 0.12; g.fillStyle = '#fff'; for (let y = 0; y < h; y += 2) if ((y * 7919) % 5 < 2) g.fillRect(0, y, w, 1); g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 30px ${F}`; const T = n.toUpperCase().split('').join('\u200a\u2009'); g.fillStyle = 'rgba(255,240,205,.75)'; g.fillText(T, w / 2 + 1, h / 2 + 3); g.fillStyle = '#2a1c0b'; g.fillText(T, w / 2, h / 2 + 1.5); })); }
  _art() { this._clip(AREA.art, (g, w, h) => { g.fillStyle = '#e4dccb'; g.fillRect(0, 0, w, h); g.fillStyle = '#b4532a'; g.beginPath(); g.arc(w * 0.62, h * 0.3, 66, 0, 7); g.fill(); g.fillStyle = '#1d2a33'; g.beginPath(); g.moveTo(0, h * 0.62); g.lineTo(w * 0.35, h * 0.36); g.lineTo(w * 0.7, h * 0.7); g.lineTo(w, h * 0.5); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#c99a5b'; g.fillRect(0, h * 0.82, w, 10); }); }
}

// ---------------------------------------------------------------- materials
const h1 = x => fract(sin(x.mul(127.1)).mul(43758.5453)), h2 = p => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453));
export const levels = () => ({ warm: uniform(0.4), cool: uniform(0.6), pool: uniform(0), screen: uniform(1), lamp: uniform(1) });

// at: { x, y, z, yaw } of the house; pool: its rectangle in the house's own frame; news: the picture the city's screens show
export function pentMaterials(env, { at, pool, sheet, news, L }) {
  const { tex, sky, skyAmbient: amb, sunIrradiance: sun } = env, noise = tex.noise, conc = tex.set('concrete'), wood = woodTexture();
  const cs = Math.cos(at.yaw), sn = Math.sin(at.yaw), org = vec3(at.x, at.y, at.z), toLocal = v => vec3(v.x.mul(cs).sub(v.z.mul(sn)), v.y, v.x.mul(sn).add(v.z.mul(cs)));
  const WARM = vec3(1, 0.79, 0.57), COOL = vec3(0.9, 0.95, 1);

  const m = new THREE.MeshStandardNodeMaterial();
  {
    const col = attribute('pc', 'vec3'), kd = attribute('pk', 'vec4'), bk = attribute('pb', 'vec4'), q = attribute('uv', 'vec2'), k = floor(kd.x.add(0.5)), is = n => step(abs(k.sub(n)), 0.5), P = positionWorld, N = normalize(normalWorld), V = normalize(cameraPosition.sub(P)), nv = saturate(dot(N, V)), lp = toLocal(P.sub(org)), w4 = max(kd.w, 0.001);
    const fw = fwidth(q), n1 = texture(noise, q.mul(0.37)), n2 = texture(noise, q.mul(2.3)), dx = dFdx(q), dy = dFdy(q);
    // wood: a board, or planks laid side by side
    const row = floor(q.y.div(w4)), hr = h1(row.add(3.7)), al = q.x.div(2.6).add(hr.mul(5.3)), pid = h2(vec2(row, floor(al))), isP = is(PK.PLANK), sc = vec2(1 / 1.9, 1 / 0.75);
    const g = texture(wood, q.mul(sc).add(vec2(pid.mul(3.1), pid.mul(7.7)).mul(isP))).grad(dx.mul(sc), dy.mul(sc)), grain = g.r.mul(0.5).add(g.g.mul(0.36)).add(g.b.mul(0.3));
    const jy = min(fract(q.y.div(w4)), fract(q.y.div(w4)).oneMinus()).mul(w4), jx = min(fract(al), fract(al).oneMinus()).mul(2.6), gap = max(smoothstep(float(0.002).add(fw.y.mul(0.8)), float(0.0005), jy).mul(smoothstep(0.35, 0.05, fw.y.div(w4))), smoothstep(float(0.0022).add(fw.x), float(0.0006), jx).mul(smoothstep(0.03, 0.006, fw.x.max(fw.y.mul(1.5))))).mul(isP);
    const woodC = col.mul(mix(1.2, 0.72, grain)).mul(mix(0.88, 1.12, g.a)).mul(mix(float(1), mix(0.8, 1.16, pid), isP)).mul(gap.mul(0.55).oneMinus());
    // stone and concrete
    const cc = texture(conc.c, q.mul(0.28)).rgb, cl = dot(cc, vec3(0.33)).div(0.24).clamp(0.55, 1.45), sq = q.div(vec2(w4, w4.mul(0.5))), so = vec2(sq.x.add(floor(sq.y).mul(0.5)), sq.y), sf = fract(so), se = min(min(sf.x, sf.x.oneMinus()).mul(w4), min(sf.y, sf.y.oneMinus()).mul(w4.mul(0.5))), sj = smoothstep(float(0.004).add(fw.x.add(fw.y).mul(0.6)), float(0.001), se).mul(smoothstep(0.12, 0.03, fw.x.add(fw.y))), sid = h2(floor(so)), stoneC = col.mul(mix(0.86, 1.1, sid)).mul(mix(1, cl, 0.55)).mul(mix(0.93, 1.05, n2.g)).mul(sj.mul(0.6).oneMinus());
    const concC = col.mul(cl).mul(mix(0.86, 1.08, n1.g));
    const ve = texture(noise, q.mul(0.21).add(n1.rg.mul(0.16))), v1 = smoothstep(0.03, 0.0, abs(ve.r.sub(0.5))), v2 = smoothstep(0.022, 0.0, abs(ve.g.sub(0.52))).mul(0.5), lum = dot(col, vec3(0.3, 0.6, 0.1)), marC = mix(col.mul(mix(0.82, 1.12, ve.b)), mix(vec3(0.5, 0.47, 0.42), vec3(0.24, 0.23, 0.22), step(0.2, lum)), max(v1, v2.mul(0.7)).mul(0.3));
    // cloth: threads close by, a soft light edge
    const th = q.mul(420), weave = sin(th.x).mul(sin(th.y)).mul(smoothstep(0.0045, 0.001, fw.x.add(fw.y))), fuzz = pow(nv.oneMinus(), 3), fabC = col.mul(mix(0.86, 1.08, n2.g)).mul(weave.mul(0.16).add(1)).add(col.mul(0.7).add(0.05).mul(fuzz).mul(0.55));
    const pile = texture(noise, q.mul(7)).b, rugC = mix(col, col.mul(0.78), smoothstep(0.3, 0.7, texture(noise, vec2(q.x.mul(0.35), q.y.mul(3.1))).g).mul(0.6)).mul(mix(0.78, 1.14, pile)).mul(sin(q.y.mul(420)).mul(smoothstep(0.008, 0.002, fw.y)).mul(0.1).add(1));
    const brC = col.mul(mix(0.9, 1.08, texture(noise, vec2(q.x.mul(0.4), q.y.mul(9))).b)), leafC = col.mul(mix(0.6, 1.25, q.y)), plC = col.mul(mix(0.95, 1.04, n1.g));
    const pr = texture(sheet, q).rgb, isPr = is(PK.PRINT), isSc = is(PK.SCREEN), isL = is(PK.LAMP), isS = is(PK.SPOT);
    // the wall screen: what the big screens of the city show, or a quiet picture
    const tk = step(0.862, q.y), tx = q.x.mul(0.72).add(time.mul(0.05)), tr = floor(tx).mod(NEWS_ROWS), card = select(news.cut.greaterThan(-0.5), news.cut, floor(time.div(14)).mod(max(news.count, 1))), on = news.cut.greaterThan(-0.5).or(news.count.greaterThan(0.5)).select(1, 0);
    const nu = vec2(mix(q.x.clamp(0.002, 0.998), fract(tx).clamp(0.001, 0.999), tk), mix(card.add(q.y.div(0.862).clamp(0.004, 0.996)).mul(NEWS_CARD), tr.mul(NEWS_TICK).add(NEWS_CARD * 2).add(q.y.sub(0.862).div(0.138).clamp(0.03, 0.97).mul(NEWS_TICK)), tk).div(NEWS_H)), nw = texture(news.tex, nu).grad(vec2(dx.x, dx.y.mul(0.45)), vec2(dy.x, dy.y.mul(0.45))).rgb;
    const A = AREA.idle, idle = texture(sheet, vec2(q.x.mul(A[2]).add(A[0]), q.y.mul(A[3]).add(A[1])).div(S)).grad(dx.mul(0.5), dy.mul(0.24)).rgb, scr = mix(idle, nw, on);
    const flat = is(PK.PLAIN).add(is(PK.PANEL));
    let c = plC.mul(flat).add(woodC.mul(is(PK.WOOD).add(isP))).add(stoneC.mul(is(PK.SLAB))).add(concC.mul(is(PK.CONCRETE))).add(marC.mul(is(PK.MARBLE))).add(fabC.mul(is(PK.FABRIC))).add(rugC.mul(is(PK.RUG))).add(brC.mul(is(PK.BRUSHED))).add(leafC.mul(is(PK.LEAF))).add(pr.mul(isPr).mul(step(kd.w, 0.01).mul(0.9).add(0.02))).add(vec3(0.012).mul(isSc)).add(col.mul(isL.add(isS)).mul(0.5));
    // rain on the terrace: dark stone, standing water that shows the sky. bk.w: 1 under the roof
    const wetK = env.wetU.mul(bk.w.oneMinus()).mul(smoothstep(0.6, 0.9, N.y)), lie = texture(noise, P.xz.div(5.3)).r.mul(0.6).add(texture(noise, P.xz.div(1.7)).b.mul(0.4)), pud = smoothstep(0.5, 0.56, lie).mul(wetK); c = c.mul(mix(float(1), float(0.45), wetK)).mul(mix(float(1), float(0.75), pud));
    m.colorNode = c;
    const rough = mix(kd.y.add(g.r.sub(0.4).mul(0.14).mul(is(PK.WOOD).add(isP))).add(n2.r.sub(0.5).mul(0.12).mul(flat.oneMinus())).add(sj.add(gap).mul(0.3)), float(0.3), wetK.mul(0.8)).clamp(0.05, 1); m.roughnessNode = rough; m.metalnessNode = kd.z; m.aoNode = bk.x;
    // the lamps, by what was stored in the corner points
    const bounce = sun.mul(max(sky.sunDirU.y, 0)).mul(bk.x.mul(0.075)).mul(bk.w).mul(vec3(1, 0.86, 0.68)); const lampE = bounce.add(WARM.mul(bk.y).mul(L.warm).add(COOL.mul(bk.z).mul(L.cool))), body = c.mul(lampE).mul(mix(float(1), float(0.75), kd.z));
    // polished things indoors show the light lines of the ceiling and the bright open side
    const R = reflect(V.negate(), N), Rl = toLocal(R), gloss = smoothstep(0.5, 0.15, kd.y).mul(bk.w), fr = pow(nv.oneMinus(), 5).mul(0.75).add(0.045), t = select(Rl.y.greaterThan(0), float(PLAN.ceil).sub(lp.y), lp.y).div(max(abs(Rl.y), 0.04)), hx = lp.x.add(Rl.x.mul(t)), hz = lp.z.add(Rl.z.mul(t)), sf2 = rough.mul(0.9).mul(min(t, 6)).mul(0.22).add(0.03);
    let ln = float(0); for (const z of PLAN.lines) ln = ln.add(smoothstep(sf2.add(0.02), float(0), abs(hz.sub(z)))); ln = ln.mul(smoothstep(PLAN.lineX + 0.3, PLAN.lineX - 0.2, abs(hx))).mul(step(0, Rl.y)).mul(float(0.03).div(sf2).min(1));
    const outF = smoothstep(PLAN.zf - 0.8, PLAN.zf + 0.4, hz).max(smoothstep(PLAN.hx - 0.3, PLAN.hx + 0.6, abs(hx))), open = outF.mul(gloss), skyR = mix(amb.mul(0.55), sky.radiance(vec3(R.x, max(R.y, 0.02), R.z), false), smoothstep(-0.12, 0.1, R.y));
    const refl = WARM.mul(ln).mul(L.lamp).mul(7).mul(gloss).add(skyR.mul(open).mul(0.65)).add(WARM.mul(L.warm).mul(0.09).mul(gloss).mul(outF.oneMinus())).mul(fr);
    const fw2 = pow(nv.oneMinus(), 5).mul(0.9).add(0.03), wetR = skyR.mul(fw2).mul(mix(float(0.35), float(1), pud)).mul(wetK);
    m.emissiveNode = body.add(refl).add(wetR).add(pr.mul(isPr).mul(kd.w)).add(scr.mul(isSc).mul(L.screen)).add(col.mul(isL).mul(kd.w).mul(L.lamp)).add(col.mul(isS).mul(kd.w).mul(L.cool)).add(leafC.mul(is(PK.LEAF)).mul(sun).mul(0.025).mul(bk.x));
  }

  // glass: only what it mirrors, and a little dirt. gk: 0 the house, 1 the railing
  const glass = new THREE.MeshBasicNodeMaterial(); glass.transparent = true; glass.depthWrite = false; glass.side = THREE.DoubleSide; glass.fog = false; glass.blending = THREE.CustomBlending; glass.blendSrc = THREE.OneFactor; glass.blendDst = THREE.OneMinusSrcAlphaFactor;
  {
    const q = attribute('uv', 'vec2'), gk = attribute('gk', 'float'), N0 = normalize(normalWorld), V = normalize(cameraPosition.sub(positionWorld)), sd = dot(V, N0).sign(), N = N0.mul(sd), wob = texture(noise, q.mul(0.11).add(gk)).rg.sub(0.5).mul(0.012), N2 = normalize(N.add(vec3(wob.x, wob.y, wob.x.negate()))), R = reflect(V.negate(), N2), cp = toLocal(cameraPosition.sub(org)), inside = step(abs(cp.x), PLAN.hx).mul(step(cp.z, PLAN.zf)).mul(step(PLAN.zb, cp.z)).mul(step(cp.y, PLAN.ceil)).mul(step(gk, 0.5));
    const f = pow(saturate(dot(V, N2)).oneMinus(), 5).mul(0.88).add(0.065), rad = mix(sky.radiance(vec3(R.x, max(R.y, 0.015), R.z), false), WARM.mul(L.warm).mul(0.16).add(amb.mul(0.12)), inside), streak = texture(noise, vec2(q.x.mul(0.8), q.y.mul(0.13))).a, edge = smoothstep(0.02, 0.0, q.y).mul(gk).mul(0.35);
    glass.colorNode = Fn(() => rad.mul(f).add(amb.mul(streak.mul(0.012))).add(vec3(0.1, 0.22, 0.17).mul(amb).mul(edge)))(); glass.opacityNode = saturate(f.mul(0.9).add(0.045).add(edge));
  }

  // the pool: the tiled basin is worked out behind the surface, bent by the ripples
  const water = new THREE.MeshBasicNodeMaterial(); water.fog = false;
  {
    const P = positionWorld, lp = toLocal(P.sub(org)), D = 1.25, V = normalize(cameraPosition.sub(P)), t = time, rp = (s, a, b) => texture(noise, lp.xz.mul(s).add(vec2(t.mul(a), t.mul(b)))).rg.sub(0.5), far = smoothstep(60, 12, length(cameraPosition.sub(P))), rain = env.rainU.mul(0.05), slope = rp(0.21, 0.017, 0.011).add(rp(0.53, -0.024, 0.019).mul(0.6)).mul(0.17).add(rp(2.1, 0.2, -0.17).mul(rain)).mul(far.mul(0.8).add(0.2)), nl = normalize(vec3(slope.x, 1, slope.y)), Vl = toLocal(V), Rl = reflect(Vl.negate(), nl), Tl = refract(Vl.negate(), nl, float(1 / 1.33));
    const inv = v => float(1).div(select(abs(v).lessThan(1e-3), 1e-3, v)), a = vec3(lp.x.sub(pool.x0), 0, lp.z.sub(pool.z0)), W = pool.x1 - pool.x0, Z = pool.z1 - pool.z0, tx = select(Tl.x.greaterThan(0), float(W).sub(a.x), a.x.negate()).mul(inv(Tl.x)), tz = select(Tl.z.greaterThan(0), float(Z).sub(a.z), a.z.negate()).mul(inv(Tl.z)), ty = float(D).mul(inv(Tl.y.negate())), d = min(ty, min(tx, tz)), H = vec3(a.x.add(Tl.x.mul(d)), Tl.y.mul(d), a.z.add(Tl.z.mul(d)));
    const onF = step(ty, min(tx, tz).add(0.001)), tq = select(onF.greaterThan(0.5), H.xz, vec2(H.x.add(H.z), H.y)).div(0.09), aa = smoothstep(0.55, 0.15, fwidth(tq.x).add(fwidth(tq.y))), gr = max(smoothstep(0.42, 0.48, abs(fract(tq.x).sub(0.5))), smoothstep(0.42, 0.48, abs(fract(tq.y).sub(0.5)))).mul(aa), tone = h2(floor(tq)).sub(0.5).mul(aa).mul(0.24).add(1), tile = vec3(0.36, 0.55, 0.57).mul(tone).mul(gr.mul(0.3).oneMinus());
    const ca = q => texture(noise, q).r, cq = H.xz.mul(0.33), c1 = abs(ca(cq.add(t.mul(0.021))).sub(ca(cq.mul(1.13).add(vec2(0.37, 0.71)).sub(t.mul(0.018))))), caus = pow(saturate(float(1).sub(c1.mul(5.5))), 3), absb = exp(vec3(0.62, 0.13, 0.1).mul(d.negate().mul(0.95)));
    const lampsX = abs(fract(H.x.div(3.4)).sub(0.5)).mul(3.4), glow = exp(lampsX.mul(lampsX).mul(-0.35)).mul(exp(a.z.add(Tl.z.mul(d)).mul(-0.28))).add(0.4), under = tile.mul(sun.mul(max(sky.sunDirU.y, 0.05)).mul(caus.mul(0.62).add(0.12)).mul(0.3).add(amb.mul(0.85)).add(vec3(0.3, 0.95, 1).mul(L.pool).mul(glow).mul(caus.mul(0.5).add(0.8)))).mul(absb);
    const Rw = vec3(Rl.x.mul(cs).add(Rl.z.mul(sn)), max(Rl.y, 0.02), Rl.z.mul(cs).sub(Rl.x.mul(sn))), f = pow(saturate(dot(Vl, nl)).oneMinus(), 5).mul(0.98).add(0.02), glint = pow(saturate(dot(normalize(Rw), sky.sunDirU)), 900).mul(sun).mul(3);
    water.colorNode = under.mul(f.oneMinus()).add(sky.radiance(Rw, false).add(glint).mul(f));
  }
  return { solid: m, glass, water };
}
