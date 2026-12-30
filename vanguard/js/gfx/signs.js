// Everything printed or shown on street furniture: street-name blades, posters in the bus shelters, and what runs on
// the big screens. All of it is drawn here at start-up; every brand is made up.
import * as THREE from 'three/webgpu';

const FONT = '"Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

function canvasTexture(w, h, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = false;
  t.ctx = g; return t;
}

// ---- street names ----
export const NAME_COLS = 4, NAME_ROWS = 36;
export class StreetNames {
  constructor() {
    this.index = new Map();
    this.tex = canvasTexture(2048, 2048, (g, w, h) => { g.fillStyle = '#0c4a2a'; g.fillRect(0, 0, w, h); });
  }
  // number of the cell that shows this name (drawn the first time it is asked for)
  get(name) {
    let i = this.index.get(name); if (i !== undefined) return i;
    i = this.index.size; if (i >= NAME_COLS * NAME_ROWS) return 0; this.index.set(name, i);
    const g = this.tex.ctx, cw = 2048 / NAME_COLS, ch = 2048 / NAME_ROWS, x = (i % NAME_COLS) * cw, y = Math.floor(i / NAME_COLS) * ch;
    g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.fillStyle = '#0b4d2c'; g.fillRect(x, y, cw, ch);
    g.strokeStyle = '#dfe6df'; g.lineWidth = 2; g.strokeRect(x + 5, y + 4, cw - 10, ch - 8);
    const m = /^(.*) (Ave|St|Blvd|Dr|Rd|Way|Ln)$/.exec(name), a = m ? m[1] : name, b = m ? m[2] : '';
    g.fillStyle = '#f2f5f0'; g.textBaseline = 'middle'; g.font = `600 ${ch * 0.62}px ${FONT}`; const wa = g.measureText(a).width; g.font = `600 ${ch * 0.36}px ${FONT}`; const wb = b ? g.measureText(b).width + 10 : 0;
    const k = Math.min(1, (cw - 44) / (wa + wb)); g.translate(x + cw / 2 - (wa + wb) * k / 2, y + ch / 2 + 2); g.scale(k, 1);
    g.font = `600 ${ch * 0.62}px ${FONT}`; g.fillText(a, 0, 0); g.font = `600 ${ch * 0.36}px ${FONT}`; if (b) g.fillText(b, wa + 10, -ch * 0.1);
    g.restore(); this.tex.needsUpdate = true; return i;
  }
}

// ---- advertising ----
const grad = (g, x0, y0, x1, y1, stops) => { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s)); return l; };
const glow = (g, x, y, r, c) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); };
function words(g, t, x, y, size, { font = FONT, weight = 700, color = '#fff', align = 'left', max = 0, spacing = 0 } = {}) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
  const w = g.measureText(t).width; if (max && w > max) { g.font = `${weight} ${size * max / w}px ${font}`; } g.fillText(t, x, y); if ('letterSpacing' in g) g.letterSpacing = '0px';
}
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// Each one lays itself out for the space it gets: upright posters and wide screens.
export const ADS = [
  function zephyrade(g, w, h) {                                      // a cold drink
    g.fillStyle = grad(g, 0, 0, w, h, ['#ff7a1a', '#ff3d5a', '#b3165f']); g.fillRect(0, 0, w, h);
    const wide = w > h, cx = wide ? w * 0.78 : w * 0.5, cy = wide ? h * 0.52 : h * 0.56, s = wide ? h * 0.86 : h * 0.62;
    glow(g, cx, cy, s * 0.8, 'rgba(255,230,160,.85)');
    g.save(); g.translate(cx, cy); g.rotate(0.12); const bw = s * 0.27;
    g.fillStyle = grad(g, -bw / 2, 0, bw / 2, 0, ['#8f1230', '#ff5a4a', '#ffd0a0', '#ff5a4a', '#7a0e2a']); round(g, -bw / 2, -s * 0.42, bw, s * 0.86, bw * 0.16); g.fill();
    g.fillStyle = grad(g, -bw / 2, 0, bw / 2, 0, ['#777', '#f5f5f5', '#999']); round(g, -bw * 0.44, -s * 0.46, bw * 0.88, s * 0.06, 6); g.fill();
    g.save(); g.rotate(-Math.PI / 2); words(g, 'zephyrade', 0, bw * 0.16, bw * 0.46, { align: 'center', weight: 900, max: s * 0.7 }); g.restore();
    g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 40; i++) { const a = i * 2.399, r = bw * (0.1 + (i % 7) * 0.055); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a * 1.7) * s * 0.38, 1 + (i % 4) * s * 0.0022, 0, 7); g.fill(); }
    g.restore();
    if (wide) { words(g, 'WIND', w * 0.05, h * 0.42, h * 0.32, { weight: 900 }); words(g, 'IN A CAN.', w * 0.05, h * 0.72, h * 0.27, { weight: 900, max: w * 0.55 }); words(g, 'Blood orange  /  zero sugar', w * 0.052, h * 0.88, h * 0.085, { weight: 500 }); }
    else { words(g, 'WIND', w / 2, h * 0.12, h * 0.115, { weight: 900, align: 'center' }); words(g, 'IN A CAN.', w / 2, h * 0.215, h * 0.09, { weight: 900, align: 'center' }); words(g, 'Blood orange. Zero sugar.', w / 2, h * 0.955, h * 0.032, { weight: 500, align: 'center' }); }
  },
  function ollo(g, w, h) {                                           // a phone
    g.fillStyle = grad(g, 0, 0, 0, h, ['#07080c', '#12162a', '#05060a']); g.fillRect(0, 0, w, h); const wide = w > h, s = wide ? h * 0.88 : h * 0.6, cx = wide ? w * 0.74 : w / 2, cy = wide ? h * 0.5 : h * 0.58;
    glow(g, cx, cy, s, 'rgba(70,110,255,.6)'); glow(g, cx + s * 0.25, cy - s * 0.2, s * 0.6, 'rgba(255,80,190,.45)');
    for (const [dx, r] of [[-0.24, -0.2], [0.16, 0.1]]) { g.save(); g.translate(cx + s * dx, cy); g.rotate(r); const pw = s * 0.44; round(g, -pw / 2, -s / 2 * 0.94, pw, s * 0.94, pw * 0.14); g.fillStyle = '#1b1d24'; g.fill(); round(g, -pw / 2 + 5, -s * 0.47 + 5, pw - 10, s * 0.94 - 10, pw * 0.12); g.fillStyle = grad(g, -pw / 2, -s / 2, pw / 2, s / 2, ['#ffb36b', '#ff4f8b', '#5a3dff', '#0fd0ff']); g.fill(); words(g, '9:41', 0, -s * 0.3, pw * 0.26, { weight: 300, align: 'center' }); g.restore(); }
    if (wide) { words(g, 'ollo 9', w * 0.05, h * 0.46, h * 0.34, { weight: 300 }); words(g, 'See the whole sky.', w * 0.054, h * 0.68, h * 0.13, { weight: 400, color: '#b9c3e6', max: w * 0.42 }); words(g, 'At Nodewell stores', w * 0.054, h * 0.88, h * 0.075, { weight: 500, color: '#7f8bb5' }); }
    else { words(g, 'ollo 9', w / 2, h * 0.13, h * 0.1, { weight: 300, align: 'center' }); words(g, 'See the whole sky.', w / 2, h * 0.19, h * 0.036, { weight: 400, color: '#b9c3e6', align: 'center' }); words(g, 'At Nodewell stores', w / 2, h * 0.96, h * 0.026, { weight: 500, color: '#7f8bb5', align: 'center' }); }
  },
  function longQuiet(g, w, h) {                                      // a film
    g.fillStyle = grad(g, 0, 0, 0, h, ['#0a1a26', '#1d4a5c', '#d98a4a', '#2a1510']); g.fillRect(0, 0, w, h); const hz = h * 0.66, sx = w * (w > h ? 0.68 : 0.5);
    glow(g, sx, hz, Math.min(w, h) * 0.75, 'rgba(255,190,110,.9)'); g.fillStyle = '#fff0cf'; g.beginPath(); g.arc(sx, hz - h * 0.05, Math.min(w, h) * 0.12, 0, 7); g.fill();
    g.fillStyle = '#120b0a'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, hz); for (let i = 0; i <= 40; i++) g.lineTo(i / 40 * w, hz + Math.sin(i * 0.9) * h * 0.02 + Math.sin(i * 0.31) * h * 0.035); g.lineTo(w, h); g.fill();
    const u = Math.min(w, h) * 0.0045; g.save(); g.translate(sx, hz + h * 0.02); g.scale(u, u); g.beginPath(); g.arc(0, -46, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(-9, -39); g.lineTo(9, -39); g.lineTo(12, -14); g.lineTo(7, -14); g.lineTo(8, 4); g.lineTo(-8, 4); g.lineTo(-7, -14); g.lineTo(-12, -14); g.fill(); g.restore();
    if (w > h) { words(g, 'THE LONG QUIET', w * 0.045, h * 0.3, h * 0.17, { font: SERIF, weight: 400, spacing: h * 0.02, max: w * 0.52 }); words(g, 'Nobody came back the same.', w * 0.047, h * 0.44, h * 0.075, { font: SERIF, weight: 400, color: '#f3dcc0' }); words(g, 'IN CINEMAS FRIDAY', w * 0.047, h * 0.92, h * 0.075, { weight: 600, spacing: 3, color: '#f0b070' }); }
    else { words(g, 'THE LONG', w / 2, h * 0.12, h * 0.075, { font: SERIF, weight: 400, align: 'center', spacing: 8 }); words(g, 'QUIET', w / 2, h * 0.2, h * 0.075, { font: SERIF, weight: 400, align: 'center', spacing: 8 }); words(g, 'Nobody came back the same.', w / 2, h * 0.25, h * 0.026, { font: SERIF, weight: 400, align: 'center', color: '#f3dcc0' }); words(g, 'IN CINEMAS FRIDAY', w / 2, h * 0.94, h * 0.034, { weight: 600, align: 'center', color: '#f0b070', spacing: 3 }); }
  },
  function norvane(g, w, h) {                                        // an airline
    g.fillStyle = grad(g, 0, 0, 0, h, ['#0b3f7a', '#3f8fd0', '#bfe3f2', '#f4e6cf']); g.fillRect(0, 0, w, h); const wide = w > h;
    for (let i = 0; i < 26; i++) { const x = (i * 0.618 % 1) * w, y = h * (0.72 + (i * 0.37 % 1) * 0.26), r = Math.min(w, h) * (0.09 + (i % 5) * 0.03); glow(g, x, y, r * 1.6, 'rgba(255,255,255,.75)'); }
    const s = wide ? h * 0.0085 : w * 0.0062; g.save(); g.translate(w * (wide ? 0.72 : 0.52), h * (wide ? 0.42 : 0.48)); g.rotate(-0.22); g.scale(s, s); g.fillStyle = '#f6f8fa';
    g.beginPath(); g.moveTo(-62, 4); g.quadraticCurveTo(-40, -7, 40, -7); g.quadraticCurveTo(62, -6, 66, 1); g.quadraticCurveTo(58, 8, 36, 8); g.lineTo(-40, 8); g.closePath(); g.fill();
    g.fillStyle = '#d9e2ea'; g.beginPath(); g.moveTo(8, 3); g.lineTo(-22, 36); g.lineTo(-32, 36); g.lineTo(-12, 3); g.fill(); g.fillStyle = '#0b3f7a'; g.beginPath(); g.moveTo(-44, -3); g.lineTo(-66, -28); g.lineTo(-56, -28); g.lineTo(-30, -6); g.fill(); g.fillStyle = '#274b66'; for (let i = 0; i < 18; i++) g.fillRect(-32 + i * 4.6, -2.5, 2, 2.6); g.restore();
    if (wide) { words(g, 'Norvane Air', w * 0.045, h * 0.24, h * 0.13, { weight: 600 }); words(g, 'Somewhere else', w * 0.045, h * 0.56, h * 0.17, { weight: 300, max: w * 0.5 }); words(g, 'is closer.', w * 0.045, h * 0.75, h * 0.17, { weight: 300 }); }
    else { words(g, 'Norvane Air', w * 0.08, h * 0.085, h * 0.042, { weight: 600 }); words(g, 'Somewhere', w * 0.08, h * 0.19, h * 0.082, { weight: 300 }); words(g, 'else is closer.', w * 0.08, h * 0.27, h * 0.07, { weight: 300, max: w * 0.84 }); }
  },
  function solenne(g, w, h) {                                        // perfume
    g.fillStyle = grad(g, 0, 0, w, h, ['#f3e7dc', '#e2c7b4', '#b98f7c']); g.fillRect(0, 0, w, h); const wide = w > h, s = wide ? h * 0.7 : h * 0.4, cx = wide ? w * 0.73 : w / 2, cy = wide ? h * 0.55 : h * 0.55;
    glow(g, cx - s * 0.3, cy - s * 0.4, s, 'rgba(255,255,255,.9)'); g.fillStyle = 'rgba(90,50,40,.25)'; g.beginPath(); g.ellipse(cx + s * 0.16, cy + s * 0.44, s * 0.5, s * 0.07, 0, 0, 7); g.fill();
    g.fillStyle = grad(g, cx - s * 0.3, cy, cx + s * 0.3, cy, ['#c9824a', '#f6cf98', '#fff0d2', '#dc9a5c', '#a7602f']); round(g, cx - s * 0.3, cy - s * 0.2, s * 0.6, s * 0.64, s * 0.05); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = s * 0.012; g.stroke();
    g.fillStyle = grad(g, cx - s * 0.1, 0, cx + s * 0.1, 0, ['#6d5a2e', '#f4dfa0', '#8a7038']); g.fillRect(cx - s * 0.09, cy - s * 0.3, s * 0.18, s * 0.1); round(g, cx - s * 0.13, cy - s * 0.5, s * 0.26, s * 0.21, s * 0.02); g.fillStyle = '#1c1512'; g.fill(); words(g, 'solenne', cx, cy + s * 0.16, s * 0.1, { font: SERIF, weight: 400, align: 'center', color: '#5a2f1a' });
    if (wide) { words(g, 'Solenne', w * 0.05, h * 0.55, h * 0.3, { font: SERIF, weight: 400, color: '#3a221a' }); words(g, 'the last hour of light', w * 0.055, h * 0.73, h * 0.085, { font: SERIF, weight: 400, color: '#6b463a' }); }
    else { words(g, 'Solenne', w / 2, h * 0.17, h * 0.1, { font: SERIF, weight: 400, align: 'center', color: '#3a221a' }); words(g, 'the last hour of light', w / 2, h * 0.92, h * 0.036, { font: SERIF, weight: 400, align: 'center', color: '#5b3a2f' }); }
  },
  function hark(g, w, h) {                                           // the social app
    g.fillStyle = '#e8402a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d4321e'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(w * (w > h ? 0.86 : 0.5), h * (w > h ? 0.5 : 0.72), Math.min(w, h) * (1.2 - i * 0.13), 0, 7); g.fillStyle = i % 2 ? '#e8402a' : '#d93822'; g.fill(); }
    if (w > h) { words(g, 'HARK', w * 0.05, h * 0.5, h * 0.42, { weight: 900 }); words(g, 'He just flew over your street.', w * 0.054, h * 0.7, h * 0.11, { weight: 500, max: w * 0.62 }); words(g, 'Did you post it?', w * 0.054, h * 0.87, h * 0.11, { weight: 800 }); }
    else { words(g, 'HARK', w / 2, h * 0.2, h * 0.14, { weight: 900, align: 'center' }); words(g, 'He just flew over', w / 2, h * 0.52, h * 0.05, { weight: 500, align: 'center' }); words(g, 'your street.', w / 2, h * 0.58, h * 0.05, { weight: 500, align: 'center' }); words(g, 'Did you post it?', w / 2, h * 0.7, h * 0.06, { weight: 800, align: 'center', max: w * 0.88 }); }
  },
  function tessel(g, w, h) {                                         // a bank
    g.fillStyle = '#0d2f2a'; g.fillRect(0, 0, w, h); const wide = w > h, n = 9, s = (wide ? h : w) / n * 1.05, ox = wide ? w - s * 8 : 0, oy = wide ? 0 : h * 0.5, cols = ['#1a5a4c', '#2b8a6d', '#e6c25a', '#f0e7cc', '#134238'];
    for (let i = 0; i < n + 1; i++) for (let j = 0; j < n + 1; j++) { const k = (i * 7 + j * 13 + i * j) % 5, x = ox + i * s, y = oy + j * s; g.fillStyle = cols[k]; g.beginPath(); if ((i + j) % 2) { g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x, y + s); } else { g.moveTo(x + s, y + s); g.lineTo(x + s, y); g.lineTo(x, y + s); } g.fill(); }
    if (wide) { words(g, 'tessel bank', w * 0.045, h * 0.3, h * 0.15, { weight: 700, color: '#f0e7cc' }); words(g, 'Small pieces.', w * 0.045, h * 0.62, h * 0.15, { weight: 300, max: w * 0.4 }); words(g, 'Whole lives.', w * 0.045, h * 0.8, h * 0.15, { weight: 300, max: w * 0.4 }); }
    else { words(g, 'tessel bank', w * 0.08, h * 0.12, h * 0.062, { weight: 700, color: '#f0e7cc' }); words(g, 'Small pieces.', w * 0.08, h * 0.3, h * 0.06, { weight: 300 }); words(g, 'Whole lives.', w * 0.08, h * 0.38, h * 0.06, { weight: 300 }); }
  },
  function moonrise(g, w, h) {                                       // the diner
    g.fillStyle = grad(g, 0, 0, 0, h, ['#101a3a', '#27336b', '#0b1028']); g.fillRect(0, 0, w, h); const wide = w > h, cx = wide ? w * 0.78 : w / 2, cy = wide ? h * 0.5 : h * 0.62, r = Math.min(w, h) * (wide ? 0.38 : 0.36);
    glow(g, cx, cy, r * 2, 'rgba(255,220,150,.5)'); g.fillStyle = '#f7f1e2'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#e4dcc6'; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, 7); g.fill();
    g.fillStyle = '#c98a3c'; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(cx, cy + r * 0.22 - i * r * 0.13, r * 0.56, r * 0.17, 0, 0, 7); g.fillStyle = i % 2 ? '#d99a48' : '#b87730'; g.fill(); } g.fillStyle = '#ffe79a'; g.fillRect(cx - r * 0.13, cy - r * 0.34, r * 0.26, r * 0.16); g.fillStyle = 'rgba(150,70,10,.75)'; g.beginPath(); g.ellipse(cx + r * 0.2, cy - r * 0.12, r * 0.3, r * 0.08, 0.2, 0, 7); g.fill();
    if (wide) { words(g, 'Moonrise Diner', w * 0.045, h * 0.42, h * 0.2, { font: SERIF, weight: 700, color: '#ffd98a', max: w * 0.5 }); words(g, 'Pancakes at midnight.', w * 0.047, h * 0.63, h * 0.1, { weight: 400, color: '#dfe5ff' }); words(g, 'Always open', w * 0.047, h * 0.82, h * 0.085, { weight: 700, color: '#ff8b6b' }); }
    else { words(g, 'Moonrise', w / 2, h * 0.13, h * 0.09, { font: SERIF, weight: 700, color: '#ffd98a', align: 'center' }); words(g, 'Diner', w / 2, h * 0.22, h * 0.09, { font: SERIF, weight: 700, color: '#ffd98a', align: 'center' }); words(g, 'Pancakes at midnight.', w / 2, h * 0.93, h * 0.04, { weight: 400, color: '#dfe5ff', align: 'center' }); }
  },
];

export const POSTER_COLS = 4, POSTER_ROWS = 2;
export function posterTexture() {
  return canvasTexture(2048, 1536, (g, w, h) => { const cw = w / POSTER_COLS, ch = h / POSTER_ROWS; ADS.forEach((ad, i) => { g.save(); g.translate((i % POSTER_COLS) * cw, Math.floor(i / POSTER_COLS) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); ad(g, cw, ch); g.restore(); }); });
}
// What plays on the machines in an arcade: two made-up games, drawn in big square dots. They fill the last row of the screen picture.
const GAMES = [
  function starHopper(g, w, h) {
    g.fillStyle = '#05061a'; g.fillRect(0, 0, w, h); const px = w / 64, py = h / 48, dot = (x, y, c, a = 1, b = 1) => { g.fillStyle = c; g.fillRect(Math.round(x * px), Math.round(y * py), Math.ceil(a * px), Math.ceil(b * py)); };
    let k = 77; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) dot(Math.floor(r() * 64), Math.floor(r() * 48), ['#ffffff', '#7fd8ff', '#ffe27a', '#5a6ab0'][i % 4]);
    const foe = (x, y, c) => { for (const [a, b] of [[1, 0], [5, 0], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [4, 2], [5, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [0, 4], [2, 4], [4, 4], [6, 4], [1, 5], [5, 5]]) dot(x + a, y + b, c); };
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) if ((row * 6 + i) % 7 !== 3) foe(6 + i * 9 + (row % 2) * 2, 7 + row * 8, ['#ff4f7a', '#ffb02e', '#4fe0a0'][row]);
    for (const [a, b] of [[3, 0], [3, 1], [2, 2], [3, 2], [4, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [0, 5], [3, 5], [6, 5]]) dot(27 + a, 39 + b, '#7fd8ff'); dot(30, 33, '#ffffff', 1, 3); dot(30, 26, '#ffffff', 1, 2); dot(17, 31, '#ffe27a', 1, 2);
    for (const [a, b] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) dot(45 + a, 23 + b, '#ffb02e'); words(g, 'STAR HOPPER', w / 2, h * 0.012, h * 0.085, { weight: 800, color: '#ffe27a', align: 'center' }); words(g, '1UP 004820', w * 0.03, h * 0.91, h * 0.07, { weight: 700, color: '#ffffff' }); words(g, 'HI 031400', w * 0.97, h * 0.91, h * 0.07, { weight: 700, color: '#ff4f7a', align: 'right' });
  },
  function mazeRush(g, w, h) {
    g.fillStyle = '#04040c'; g.fillRect(0, 0, w, h); const cols = 16, rows = 10, cx = w / cols, cy = h * 0.8 / rows, y0 = h * 0.12; let k = 311; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
    g.strokeStyle = '#2f5bff'; g.lineWidth = Math.max(2, h * 0.012); g.lineCap = 'round'; g.strokeRect(cx * 0.3, y0, w - cx * 0.6, cy * rows);
    for (let j = 1; j < rows; j += 2) for (let i = 1; i < cols - 1; i++) { if (r() < 0.62) { g.beginPath(); g.moveTo(i * cx, y0 + j * cy); r() < 0.7 ? g.lineTo((i + 1) * cx, y0 + j * cy) : g.lineTo(i * cx, y0 + (j + 1) * cy); g.stroke(); } }
    g.fillStyle = '#ffd9b0'; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if ((i + j * 3) % 5 !== 0 && !(j === 6 && i < 7)) { g.beginPath(); g.arc((i + 0.5) * cx, y0 + (j + 0.5) * cy, h * 0.012, 0, 7); g.fill(); }
    const X = 7.5 * cx, Y = y0 + 6.5 * cy, R = cy * 0.42; g.fillStyle = '#ffe32e'; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, R, 0.55, 6.283 - 0.55); g.closePath(); g.fill();
    const ghost = (x, y, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, R, Math.PI, 0); g.lineTo(x + R, y + R); for (let i = 0; i < 3; i++) { g.lineTo(x + R - (i * 2 + 1) * R / 3, y + R * 0.6); g.lineTo(x + R - (i * 2 + 2) * R / 3, y + R); } g.closePath(); g.fill(); g.fillStyle = '#fff'; for (const s of [-0.4, 0.4]) { g.beginPath(); g.arc(x + s * R, y - R * 0.1, R * 0.26, 0, 7); g.fill(); } g.fillStyle = '#123'; for (const s of [-0.3, 0.5]) { g.beginPath(); g.arc(x + s * R, y - R * 0.1, R * 0.12, 0, 7); g.fill(); } };
    ghost(11.5 * cx, y0 + 6.5 * cy, '#ff4f6a'); ghost(3.5 * cx, y0 + 2.5 * cy, '#3fe0e0'); ghost(12.5 * cx, y0 + 1.5 * cy, '#ff9a3c'); words(g, 'MAZE RUSH', w / 2, h * 0.012, h * 0.085, { weight: 800, color: '#3fe0e0', align: 'center' }); words(g, 'SCORE 12750', w * 0.03, h * 0.925, h * 0.065, { weight: 700, color: '#ffffff' }); words(g, 'LEVEL 4', w * 0.97, h * 0.925, h * 0.065, { weight: 700, color: '#ffe32e', align: 'right' });
  },
];
// wide screens: the eight ads, then one live cell the news can draw into
export const SCREEN_COLS = 2, SCREEN_ROWS = 5;
export function screenTexture() {
  return canvasTexture(2048, 2048, (g, w, h) => { const cw = w / SCREEN_COLS, ch = h / SCREEN_ROWS; ADS.forEach((ad, i) => { g.save(); g.translate((i % SCREEN_COLS) * cw, Math.floor(i / SCREEN_COLS) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); ad(g, cw, ch); g.restore(); }); g.fillStyle = '#0a1420'; g.fillRect(0, ch * 4, w, ch); GAMES.forEach((game, i) => { g.save(); g.translate(i * cw, ch * 4); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); game(g, cw, ch); g.restore(); }); });
}

// ---- his sponsors: Vanguard's own face on the posters, billboards and big screens ----
// One ad per company that pays him (or his own brand), drawn in its colours with him in it. Invented companies only.
function heroShape(g, cx, cy, s, ink) {
  g.save(); g.translate(cx, cy); g.fillStyle = ink; g.strokeStyle = ink;
  /* the cape, blown to one side */ g.globalAlpha = 0.55; g.beginPath(); g.moveTo(-s * 0.16, -s * 0.2); g.bezierCurveTo(-s * 0.7, -s * 0.05, -s * 0.75, s * 0.35, -s * 0.5, s * 0.5); g.bezierCurveTo(-s * 0.3, s * 0.3, -s * 0.05, s * 0.3, s * 0.16, -s * 0.2); g.fill(); g.globalAlpha = 1;
  /* head, shoulders, arms folded */ g.beginPath(); g.arc(0, -s * 0.36, s * 0.105, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-s * 0.3, -s * 0.2); g.quadraticCurveTo(0, -s * 0.3, s * 0.3, -s * 0.2); g.lineTo(s * 0.2, s * 0.5); g.lineTo(-s * 0.2, s * 0.5); g.closePath(); g.fill();
  g.restore();
}
// his picture for the advertisements: himself, photographed in the game
const FACE = typeof Image === 'undefined' ? null : new Image(); if (FACE) FACE.src = new URL('../../assets/hero/portrait.webp', import.meta.url).href;
export const faceReady = () => !!FACE?.complete && FACE.naturalWidth > 0;
export function brandAd(g, w, h, b) {
  const wide = w > h, ink = b.ink || '#fff', dark = ink.toLowerCase() !== '#111' && ink.toLowerCase() !== '#111111';
  g.fillStyle = b.col; g.fillRect(0, 0, w, h); g.fillStyle = grad(g, 0, 0, w, h, ['rgba(255,255,255,.16)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.28)']); g.fillRect(0, 0, w, h);
  const cx = wide ? w * 0.8 : w * 0.5, cy = wide ? h * 0.56 : h * 0.6, s = wide ? h * 0.92 : h * 0.6; glow(g, cx, cy - s * 0.1, s * 0.75, dark ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.6)'); if (faceReady()) { const k = wide ? h * 1.02 : h * 0.66, fw = k * FACE.naturalWidth / FACE.naturalHeight; g.drawImage(FACE, cx - fw / 2, h - k + (wide ? h * 0.04 : 0), fw, k); } else { heroShape(g, cx, cy, s, ink);
  /* a V on his chest in the company colour */ g.strokeStyle = b.col; g.lineWidth = s * 0.03; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - s * 0.08, cy - s * 0.12); g.lineTo(cx, cy + s * 0.02); g.lineTo(cx + s * 0.08, cy - s * 0.12); g.stroke(); }
  const tag = b.own ? 'BY VANGUARD' : 'VANGUARD  ×  ' + b.name.toUpperCase();
  if (wide) { words(g, b.name, w * 0.045, h * 0.36, h * 0.22, { weight: 900, color: ink, max: w * 0.56 }); words(g, b.slogan, w * 0.047, h * 0.58, h * 0.105, { weight: 500, color: ink, max: w * 0.56 }); words(g, b.what.toUpperCase(), w * 0.047, h * 0.76, h * 0.07, { weight: 700, color: ink, spacing: 3, max: w * 0.5 }); words(g, tag, w * 0.047, h * 0.92, h * 0.06, { weight: 600, color: ink, spacing: 2, max: w * 0.56 }); }
  else { words(g, b.name, w / 2, h * 0.13, h * 0.085, { weight: 900, color: ink, align: 'center', max: w * 0.9 }); words(g, b.slogan, w / 2, h * 0.2, h * 0.036, { weight: 500, color: ink, align: 'center', max: w * 0.9 }); words(g, b.what.toUpperCase(), w / 2, h * 0.25, h * 0.026, { weight: 700, color: ink, align: 'center', spacing: 3, max: w * 0.9 }); g.fillStyle = b.col; g.globalAlpha = 0.9; g.fillRect(0, h * 0.932, w, h * 0.068); g.globalAlpha = 1; words(g, tag, w / 2, h * 0.975, h * 0.026, { weight: 600, color: ink, align: 'center', spacing: 2, max: w * 0.9 }); }
  g.textAlign = 'left';
}
// Which of the eight ad cells his sponsors take over, in order; the rest keep the city's ordinary ads.
export const BRAND_CELLS = [1, 6, 3, 4];
export function paintBrands(tex, cols, rows, faces) {
  const g = tex.ctx, c = tex.image; if (!g || !c) return false; const cw = c.width / cols, ch = c.height / rows, cur = tex.cells || (tex.cells = []); let changed = false;
  for (let i = 0; i < ADS.length; i++) {
    const b = faces[BRAND_CELLS.indexOf(i)] || null, key = b ? [b.id, b.name, b.col, b.what, faceReady()].join('|') : ''; if ((cur[i] || '') === key) continue; cur[i] = key; changed = true;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate((i % cols) * cw, Math.floor(i / cols) * ch); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); if (b) brandAd(g, cw, ch, b); else ADS[i](g, cw, ch); g.restore();
  }
  if (changed) tex.needsUpdate = true; return changed;
}
