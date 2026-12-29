// What is painted, pasted and grown on walls: murals, graffiti, posters and ivy. All of it is drawn here at start-up
// into one picture (nothing is downloaded), every name and word is made up, and no real person or artwork is shown.
// The material cuts the paint away where the wall behind it has been holed, and blackens it where it was scorched.
import * as THREE from 'three/webgpu';
import { attribute, texture, vec2, vec4, Fn, smoothstep, mix } from 'three/tsl';
import { DAMAGE_TEXEL, DAMAGE_DEPTH } from './facade.js';

const SIZE = 4096, MW = 1024, MH = 704, TW = 512, TH = 256, PW = 256, PH = 384, IW = 1024;
const cell = (x, y, w, h, pad = 6) => [(x + pad) / SIZE, (y + pad) / SIZE, (x + w - pad) / SIZE, (y + h - pad) / SIZE];
// [u0, v0 (top), u1, v1 (bottom)] of every picture; v runs down the canvas
export const ART = {
  mural: Array.from({ length: 12 }, (_, i) => cell((i % 4) * MW, Math.floor(i / 4) * MH, MW, MH)), muralAspect: MW / MH,
  tag: Array.from({ length: 16 }, (_, i) => cell((i % 8) * TW, 2112 + Math.floor(i / 8) * TH, TW, TH, 3)),
  poster: Array.from({ length: 16 }, (_, i) => cell(i * PW, 2624, PW, PH, 3)),
  ivy: Array.from({ length: 4 }, (_, i) => cell(i * IW, 3008, IW, IW, 4)),
};
const rnd = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const BLACK = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', HAND = '"Segoe Script", "Brush Script MT", "Comic Sans MS", cursive';

const poly = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } };
const disc = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); };
const oval = (g, x, y, rx, ry, rot, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fillStyle = fill; g.fill(); };
const star = (g, x, y, r, fill, n = 5) => poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), fill);
const word = (g, t, x, y, size, fill, { font = BLACK, weight = 900, stroke = null, lw = 8, align = 'center', max = 0, italic = false } = {}) => {
  g.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'alphabetic'; const w = g.measureText(t).width, k = max && w > max ? max / w : 1;
  g.save(); g.translate(x, y); g.scale(k, 1); if (stroke) { g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(t, 0, 0); } g.fillStyle = fill; g.fillText(t, 0, 0); g.restore();
};
// paint that has worn thin: the wall shows through in specks; a hand-painted edge
function worn(g, W, H, R, specks, edge = true) {
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < specks; i++) { const x = R() * W, y = R() * H, s = 1.5 + R() * 3; g.globalAlpha = 0.5 + R() * 0.4; g.fillRect(x, y, s * (1 + R() * 2), s); }
  g.globalAlpha = 1; if (edge) for (let i = 0; i < 260; i++) { const t = R(), side = Math.floor(R() * 4), r = 5 + R() * 13; const x = side < 2 ? t * W : side === 2 ? 0 : W, y = side < 2 ? (side ? H : 0) : t * H; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.07; g.fillStyle = '#000'; for (let y = 9; y < H; y += 20) g.fillRect(0, y, W, 2); g.restore();      /* the courses of the wall under the paint */
}

// ---------------------------------------------------------------- murals, 1024 x 704 each
const MURALS = [
  (g, W, H, R) => {      /* sunrise over roofs */
    const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#f6c35a'); l.addColorStop(0.6, '#ef7f4a'); l.addColorStop(1, '#c9485b'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 18; i++) { const a = -Math.PI + i * Math.PI / 17 - 0.09; poly(g, [[W / 2, H * 0.78], [W / 2 + Math.cos(a) * 1200, H * 0.78 + Math.sin(a) * 1200], [W / 2 + Math.cos(a + 0.09) * 1200, H * 0.78 + Math.sin(a + 0.09) * 1200]], 'rgba(255,236,170,0.5)'); }
    disc(g, W / 2, H * 0.78, 190, '#fff1c2'); disc(g, W / 2, H * 0.78, 150, '#ffd866');
    let x = 0; while (x < W) { const w = 40 + R() * 90, h = 90 + R() * 210; g.fillStyle = '#2b2440'; g.fillRect(x, H - h, w, h); g.fillStyle = '#f6c35a'; for (let k = 0; k < 6; k++) if (R() < 0.5) g.fillRect(x + 8 + R() * (w - 22), H - h + 12 + R() * (h - 30), 8, 12); x += w + 3; }
    g.strokeStyle = '#2b2440'; g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const bx = 130 + R() * 760, by = 70 + R() * 190, s = 16 + R() * 14; g.beginPath(); g.moveTo(bx - s, by - s * 0.4); g.quadraticCurveTo(bx - s * 0.4, by - s * 0.9, bx, by); g.quadraticCurveTo(bx + s * 0.4, by - s * 0.9, bx + s, by - s * 0.4); g.stroke(); }
  },
  (g, W, H, R) => {      /* two fish in the waves */
    g.fillStyle = '#12606b'; g.fillRect(0, 0, W, H); g.strokeStyle = '#3c9ba3'; g.lineWidth = 5;
    for (let r = 0; r < 9; r++) for (let c = -1; c < 12; c++) { const cx = c * 96 + (r % 2 ? 48 : 0), cy = H - r * 84 + 30; for (const q of [44, 30, 16]) { g.beginPath(); g.arc(cx, cy, q, Math.PI, 0); g.stroke(); } }
    const fish = (x, y, s, rot, body, spot) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
      poly(g, [[-150, 0], [-250, -70], [-225, 0], [-250, 70]], body); oval(g, 0, 0, 170, 62, 0, body); poly(g, [[-20, -55], [50, -105], [70, -52]], body); poly(g, [[10, 52], [50, 96], [78, 48]], body);
      for (const [sx, sy, sr] of [[-60, -14, 30], [20, 16, 24], [84, -18, 18], [-112, 10, 16]]) oval(g, sx, sy, sr * 1.3, sr * 0.8, 0.3, spot); disc(g, 122, -14, 9, '#16181c'); g.restore(); };
    fish(330, 250, 1.25, -0.25, '#f2f0e6', '#e8622c'); fish(690, 470, 1.1, Math.PI + 0.2, '#e8622c', '#16181c');
    for (let i = 0; i < 26; i++) disc(g, R() * W, R() * H, 4 + R() * 8, 'rgba(215,240,240,0.55)');
  },
  (g, W, H, R) => {      /* colour blocks */
    const C = ['#f2b632', '#e2573e', '#2a6f8f', '#1d2b3a', '#f1ead9', '#57a98a']; const s = 88;
    for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) { const a = C[Math.floor(R() * 6)], b = C[Math.floor(R() * 6)]; g.fillStyle = a; g.fillRect(x, y, s + 1, s + 1); const k = Math.floor(R() * 4); if (k === 0) poly(g, [[x, y], [x + s, y], [x, y + s]], b); else if (k === 1) poly(g, [[x + s, y], [x + s, y + s], [x, y + s]], b); else if (k === 2) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, s, 0, Math.PI / 2); g.closePath(); g.fillStyle = b; g.fill(); } else disc(g, x + s / 2, y + s / 2, s * 0.3, b); }
  },
  (g, W, H) => {      /* two hands and a seedling */
    g.fillStyle = '#f0c64a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; if (i % 2) poly(g, [[W / 2, H * 0.52], [W / 2 + Math.cos(a) * 1100, H * 0.52 + Math.sin(a) * 1100], [W / 2 + Math.cos(a + Math.PI / 12) * 1100, H * 0.52 + Math.sin(a + Math.PI / 12) * 1100]], '#f6d877'); }
    for (const s of [-1, 1]) { g.save(); g.translate(W / 2, H * 0.74); g.scale(s, 1); g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(60, 70, 200, 60, 270, -40); g.bezierCurveTo(300, -80, 262, -110, 232, -78); g.bezierCurveTo(190, -30, 120, -8, 0, -22); g.closePath(); g.fillStyle = s < 0 ? '#8a5a3c' : '#a66f4a'; g.fill(); g.strokeStyle = '#3b2415'; g.lineWidth = 7; g.stroke(); g.restore(); }
    oval(g, W / 2, H * 0.71, 150, 34, 0, '#4a2f1c'); g.strokeStyle = '#2f7a3a'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(W / 2, H * 0.7); g.quadraticCurveTo(W / 2 - 16, H * 0.5, W / 2 + 6, H * 0.3); g.stroke();
    for (const [dx, dy, r, c] of [[-70, -250, -0.7, '#3f9a4a'], [84, -215, 0.75, '#57b35f'], [-58, -150, -0.9, '#57b35f'], [70, -120, 0.9, '#3f9a4a']]) oval(g, W / 2 + dx, H * 0.7 + dy, 74, 30, r, c);
    word(g, 'GROW HERE', W / 2, 96, 84, '#1f3d24', { max: 700 });
  },
  (g, W, H, R) => {      /* an old painted advert, nearly gone */
    g.fillStyle = '#e9e0c6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1d3b2a'; g.lineWidth = 12; g.strokeRect(26, 26, W - 52, H - 52); g.lineWidth = 4; g.strokeRect(46, 46, W - 92, H - 92);
    word(g, 'PELLAM & SONS', W / 2, 220, 118, '#1d3b2a', { font: SERIF, max: 860 }); g.fillStyle = '#8c2f22'; g.fillRect(140, 262, W - 280, 10);
    word(g, 'TEAS  \u00b7  COFFEES  \u00b7  SPICES', W / 2, 372, 64, '#8c2f22', { font: SERIF, weight: 700, max: 820 }); word(g, 'Importers and Blenders', W / 2, 476, 58, '#1d3b2a', { font: SERIF, weight: 600, italic: true });
    word(g, 'ESTABLISHED 1911', W / 2, 600, 46, '#1d3b2a', { font: SERIF, weight: 700 }); worn(g, W, H, R, 5200, false);
  },
  (g, W, H, R) => {      /* a whale under the moon */
    const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#0d1b3d'); l.addColorStop(1, '#1f4b7a'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) disc(g, R() * W, R() * H * 0.6, 1.5 + R() * 3, '#f4efd8'); disc(g, 830, 130, 70, '#f4efd8'); disc(g, 858, 112, 62, '#12254c');
    g.beginPath(); g.moveTo(120, 420); g.bezierCurveTo(200, 250, 520, 220, 720, 330); g.bezierCurveTo(800, 372, 850, 330, 930, 250); g.bezierCurveTo(930, 330, 960, 380, 900, 430); g.bezierCurveTo(820, 480, 700, 520, 520, 540); g.bezierCurveTo(330, 560, 160, 520, 120, 420); g.closePath(); g.fillStyle = '#6fb1cf'; g.fill();
    g.beginPath(); g.moveTo(140, 450); g.bezierCurveTo(300, 530, 520, 520, 640, 480); g.bezierCurveTo(520, 548, 300, 562, 140, 450); g.fillStyle = '#e4f1f2'; g.fill(); disc(g, 250, 390, 9, '#0d1b3d');
    g.strokeStyle = '#e4f1f2'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(200 + i * 60, 492 + i * 5); g.lineTo(240 + i * 60, 512 + i * 3); g.stroke(); }
    g.strokeStyle = 'rgba(180,220,235,0.6)'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); const y = 600 + i * 16; g.moveTo(0, y); for (let x = 0; x <= W; x += 64) g.quadraticCurveTo(x + 32, y - 14, x + 64, y); g.stroke(); }
  },
  (g, W, H, R) => {      /* big leaves and a bird */
    g.fillStyle = '#0f3b2c'; g.fillRect(0, 0, W, H); const G = ['#1f6b3f', '#2f8f4f', '#57b35f', '#176046', '#8cc56a'];
    for (let i = 0; i < 34; i++) { const x = R() * W, y = R() * H, a = R() * 6.28, s = 0.7 + R() * 0.9; g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); oval(g, 0, 0, 150, 56, 0, G[i % 5]); g.strokeStyle = 'rgba(10,40,28,0.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-140, 0); g.lineTo(140, 0); for (let k = -3; k <= 3; k++) { g.moveTo(k * 36, 0); g.lineTo(k * 36 + 24, -40); g.moveTo(k * 36, 0); g.lineTo(k * 36 + 24, 40); } g.stroke(); g.restore(); }
    oval(g, 560, 360, 130, 86, -0.5, '#16181c'); disc(g, 640, 260, 62, '#16181c'); oval(g, 596, 318, 46, 60, -0.4, '#f4f1e8'); poly(g, [[680, 230], [860, 250], [850, 292], [690, 296]], '#f08a24'); poly(g, [[690, 266], [852, 272], [850, 292], [690, 296]], '#d9541e'); disc(g, 652, 246, 12, '#f4f1e8'); disc(g, 654, 246, 6, '#16181c');
    poly(g, [[470, 420], [360, 560], [430, 560], [520, 440]], '#16181c'); for (const [x, y] of [[170, 150], [880, 560], [300, 600], [900, 120]]) { for (let k = 0; k < 6; k++) oval(g, x + Math.cos(k * 1.05) * 30, y + Math.sin(k * 1.05) * 30, 26, 14, k * 1.05, '#e8475f'); disc(g, x, y, 14, '#f6c945'); }
  },
  (g, W, H) => {      /* the docks: an anchor in a rope */
    g.fillStyle = '#d99a2b'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#c4871f' : '#d99a2b'; g.fillRect(0, i * 80, W, 80); }
    g.strokeStyle = '#f1ead9'; g.lineWidth = 22; g.setLineDash([34, 14]); g.beginPath(); g.arc(W / 2, 300, 230, 0, 7); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#1b2f4d'; g.lineCap = 'round'; g.lineWidth = 34; g.beginPath(); g.moveTo(W / 2, 150); g.lineTo(W / 2, 450); g.moveTo(W / 2 - 80, 205); g.lineTo(W / 2 + 80, 205); g.stroke(); g.beginPath(); g.arc(W / 2, 330, 130, 0.25, Math.PI - 0.25); g.stroke();
    g.lineWidth = 16; g.beginPath(); g.arc(W / 2, 122, 28, 0, 7); g.stroke(); poly(g, [[W / 2 - 150, 330], [W / 2 - 96, 350], [W / 2 - 142, 392]], '#1b2f4d'); poly(g, [[W / 2 + 150, 330], [W / 2 + 96, 350], [W / 2 + 142, 392]], '#1b2f4d');
    word(g, 'CORMORANT DOCKS', W / 2, 640, 88, '#1b2f4d', { max: 900, stroke: '#f1ead9', lw: 10 });
  },
  (g, W, H) => {      /* music on Lantern Row */
    const C = ['#5b2a86', '#c2185b', '#f0b400', '#0e8fa8']; g.save(); g.translate(W / 2, H / 2); g.rotate(-0.35); for (let i = -8; i < 8; i++) { g.fillStyle = C[(i + 8) % 4]; g.fillRect(-900, i * 90, 1800, 91); } g.restore();
    g.fillStyle = '#16181c'; g.beginPath(); g.roundRect(232, 170, 560, 330, 30); g.fill(); g.fillStyle = '#f1ead9'; g.beginPath(); g.roundRect(268, 204, 488, 180, 16); g.fill();
    for (const x of [400, 624]) { disc(g, x, 300, 62, '#16181c'); disc(g, x, 300, 22, '#f1ead9'); for (let k = 0; k < 6; k++) disc(g, x + Math.cos(k * 1.05) * 42, 300 + Math.sin(k * 1.05) * 42, 6, '#f1ead9'); } poly(g, [[330, 500], [370, 420], [654, 420], [694, 500]], '#2b2e36');
    word(g, 'ALL NIGHT', W / 2, 136, 100, '#f1ead9', { stroke: '#16181c', lw: 14 }); word(g, 'LANTERN ROW', W / 2, 628, 104, '#f0b400', { stroke: '#16181c', lw: 14, max: 880 });
  },
  (g, W, H, R) => {      /* a ringed planet */
    g.fillStyle = '#0c0b1e'; g.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) disc(g, R() * W, R() * H, 1 + R() * 3, ['#f4efd8', '#9ad0ff', '#ffc9a8'][i % 3]);
    const l = g.createLinearGradient(330, 150, 700, 560); l.addColorStop(0, '#f2a65a'); l.addColorStop(0.5, '#d9603f'); l.addColorStop(1, '#6b2a4a'); disc(g, 512, 352, 210, l);
    g.save(); g.beginPath(); g.arc(512, 352, 210, 0, 7); g.clip(); g.fillStyle = 'rgba(255,230,190,0.28)'; for (let i = 0; i < 5; i++) g.fillRect(250, 210 + i * 70, 540, 22); g.restore();
    g.strokeStyle = '#e9d9a8'; g.lineWidth = 20; g.beginPath(); g.ellipse(512, 352, 370, 84, -0.3, 0.15, Math.PI - 0.15); g.stroke(); g.lineWidth = 7; g.strokeStyle = '#9ad0ff'; g.beginPath(); g.ellipse(512, 352, 410, 98, -0.3, 0.1, Math.PI - 0.1); g.stroke();
    g.save(); g.translate(170, 170); g.rotate(0.7); poly(g, [[0, -60], [24, -10], [24, 50], [-24, 50], [-24, -10]], '#f4efd8'); poly(g, [[-24, 20], [-52, 60], [-24, 50]], '#e2573e'); poly(g, [[24, 20], [52, 60], [24, 50]], '#e2573e'); disc(g, 0, 0, 12, '#2a6f8f'); poly(g, [[-14, 52], [0, 96], [14, 52]], '#f0b400'); g.restore();
  },
  (g, W, H, R) => {      /* sunflowers */
    g.fillStyle = '#8ecbe8'; g.fillRect(0, 0, W, H); g.fillStyle = '#5aa05a'; g.fillRect(0, H - 90, W, 90);
    for (let i = 0; i < 5; i++) { const x = 110 + i * 200 + (R() - 0.5) * 40, y = 190 + (i % 2) * 110 + R() * 40, r = 62 + R() * 22; g.strokeStyle = '#2f7a3a'; g.lineWidth = 20; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 24, (y + H) / 2, x, H); g.stroke(); oval(g, x + 62, y + 230, 66, 26, -0.5, '#3f9a4a'); oval(g, x - 58, y + 300, 66, 26, 0.5, '#2f8f4f');
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; oval(g, x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25, r * 0.62, r * 0.24, a, k % 2 ? '#f6c12e' : '#f0a81e'); } disc(g, x, y, r * 0.8, '#5a3418'); for (let k = 0; k < 40; k++) disc(g, x + (R() - 0.5) * r * 1.1, y + (R() - 0.5) * r * 1.1, 3, '#3a2010'); }
    for (const [x, y] of [[300, 90], [720, 150], [920, 420]]) { oval(g, x, y, 15, 10, 0, '#f6c12e'); g.fillStyle = '#16181c'; g.fillRect(x - 4, y - 10, 4, 20); g.fillRect(x + 4, y - 10, 3, 20); oval(g, x - 4, y - 13, 10, 6, -0.5, 'rgba(255,255,255,0.8)'); oval(g, x + 8, y - 13, 10, 6, 0.5, 'rgba(255,255,255,0.8)'); }
  },
  (g, W, H) => {      /* a pair of wings to stand in front of */
    g.fillStyle = '#14454a'; g.fillRect(0, 0, W, H); const C = ['#f4f1e8', '#f0d58a', '#e9b44c'];
    for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let k = 0; k < 9 - row * 2; k++) { const a = -0.25 + k * 0.2 + row * 0.1, L = 330 - row * 80 - k * 6, x = W / 2 + s * 60, y = 230 + row * 30; g.save(); g.translate(x, y); g.scale(s, 1); g.rotate(a); oval(g, L / 2 + 20, 0, L / 2, 30 - row * 4, 0, C[row]); g.strokeStyle = 'rgba(20,69,74,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(24, 0); g.lineTo(L + 10, 0); g.stroke(); g.restore(); }
    word(g, 'STAND HERE', W / 2, 650, 60, '#f0d58a', { max: 500 });
  },
];

// ---------------------------------------------------------------- graffiti, 512 x 256 each: white takes the spray colour, black stays
const TAG_WORDS = ['ZEK', 'MORO', 'KITE', 'VEX', 'OWLS', 'RIZE', 'TULA', 'DUSK'], HANDS = ['nox', 'ember', 'jinx', 'halo'];
function tag(g, i, R) {
  const W = TW, H = TH; g.lineJoin = g.lineCap = 'round';
  if (i < 8) {
    g.save(); g.translate(W / 2, H * 0.72); g.transform(1, i % 2 ? -0.08 : 0.06, -0.22, 1, 0, 0); const t = TAG_WORDS[i], size = 150;
    for (let d = 10; d > 0; d -= 2) word(g, t, d, d, size, '#000', { max: 400, stroke: '#000', lw: 20, italic: true });
    word(g, t, 0, 0, size, '#fff', { max: 400, stroke: '#000', lw: 20, italic: true }); g.globalAlpha = 0.35; word(g, t, 0, 22, size, '#999', { max: 400, italic: true }); g.globalAlpha = 1; word(g, t, -3, -5, size, '#fff', { max: 400, italic: true }); g.restore();
    g.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { const x = 90 + R() * 330; g.fillRect(x, H * 0.76, 5, 18 + R() * 34); }
  } else if (i < 12) {
    g.save(); g.translate(W / 2, H * 0.62); g.rotate(-0.1); word(g, HANDS[i - 8], 0, 0, 132, '#fff', { font: HAND, weight: 700, max: 400, stroke: '#fff', lw: 5 }); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(-190, 44); g.quadraticCurveTo(0, 70, 200, 26); g.quadraticCurveTo(120, 50, 150, 64); g.stroke(); star(g, 206, -92, 22, '#fff'); g.restore();
  } else if (i === 12) { g.strokeStyle = '#000'; g.lineWidth = 12; poly(g, [[136, 196], [112, 76], [192, 136], [256, 50], [320, 136], [400, 76], [376, 196]], '#fff'); g.stroke(); for (const x of [112, 256, 400]) { disc(g, x, x === 256 ? 44 : 70, 15, '#fff'); g.stroke(); } }
  else if (i === 13) { g.strokeStyle = '#000'; g.lineWidth = 12; g.beginPath(); g.moveTo(256, 214); g.bezierCurveTo(90, 120, 150, 20, 256, 86); g.bezierCurveTo(362, 20, 422, 120, 256, 214); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(96, 190); g.lineTo(420, 50); g.moveTo(420, 50); g.lineTo(380, 48); g.moveTo(420, 50); g.lineTo(404, 86); g.stroke(); }
  else if (i === 14) { g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.arc(256, 128, 96, 0, 7); g.stroke(); g.beginPath(); g.arc(256, 140, 56, 0.25, Math.PI - 0.25); g.stroke(); for (const x of [222, 290]) { g.beginPath(); g.moveTo(x - 12, 88); g.lineTo(x + 12, 112); g.moveTo(x + 12, 88); g.lineTo(x - 12, 112); g.stroke(); } }
  else { g.strokeStyle = '#000'; g.lineWidth = 12; poly(g, [[60, 150], [300, 150], [300, 196], [452, 118], [300, 40], [300, 86], [60, 86]], '#fff'); g.stroke(); word(g, 'THIS WAY', 190, 136, 40, '#000', { max: 210 }); }
}

// ---------------------------------------------------------------- posters, 256 x 384 each
const POSTERS = [
  ['#f2e9d8', '#1b1b1e', '#c8321e', 'LIVE', 'THE PARALLELS', 'FRIDAY  \u00b7  DOORS 8'], ['#1f4e8c', '#ffffff', '#f2c230', 'OPEN MIC', 'EVERY TUESDAY', 'ALL WELCOME'], ['#f4f1e8', '#17181b', '#2e7d4f', 'MISSING', 'GREY CAT "BISCUIT"', 'ASK AT THE BAKERY'], ['#c8321e', '#ffffff', '#17181b', 'FIGHT NIGHT', 'AT THE HARROW BOWL', 'TWELVE ROUNDS'],
  ['#e9c341', '#17181b', '#c8321e', 'YARD SALE', 'SATURDAY 9 TO 2', 'BOOKS  LAMPS  CHAIRS'], ['#17181b', '#e86a92', '#ffffff', 'NEON CLUB', 'LANTERN ROW', 'OPEN LATE'], ['#2e7d4f', '#f4f1e8', '#e9c341', 'MARKET', 'FRESH EVERY DAY', 'EASTMARKET SQUARE'], ['#7a2a6b', '#ffffff', '#f2c230', 'CIRCUS', 'ONE WEEK ONLY', 'ON THE COMMON'],
  ['#f4f1e8', '#1f4e8c', '#c8321e', 'VOTE', 'COUNCIL  \u00b7  WARD 4', 'YOUR STREET, YOUR SAY'], ['#e07a2a', '#17181b', '#ffffff', 'FOR RENT', 'TWO ROOMS', 'ASK INSIDE'], ['#0e8fa8', '#ffffff', '#17181b', 'SWIM', 'THE COMMON BATHS', 'OPEN ALL SUMMER'], ['#1b1b1e', '#f2c230', '#c8321e', 'JAZZ', 'THE BLUE HOUR TRIO', 'THURSDAYS'],
  ['#d7263d', '#ffffff', '#17181b', 'SALE', 'EVERYTHING GOES', 'LAST DAYS'], ['#f2e9d8', '#6b3a5b', '#2e7d4f', 'BOOK FAIR', 'NORTHGATE HALL', 'SUNDAY'], ['#4f7fa3', '#ffffff', '#e9c341', 'LOST', 'ONE LEFT GLOVE', 'REWARD: A COFFEE'], ['#c9a24a', '#17181b', '#7a1f2b', 'FILM', 'UNDER THE STARS', 'BRING A CHAIR'],
];
function poster(g, i, R) {
  const [bg, fg, ac, head, sub, foot] = POSTERS[i], W = PW, H = PH; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = ac; const k = i % 4;
  if (k === 0) { poly(g, [[150, 40], [70, 190], [124, 190], [96, 300], [196, 150], [138, 150], [176, 40]], ac); } else if (k === 1) star(g, W / 2, 150, 86, ac); else if (k === 2) { disc(g, W / 2, 150, 82, ac); disc(g, W / 2 + 28, 132, 66, bg); } else { for (let q = 0; q < 5; q++) g.fillRect(28, 60 + q * 38, W - 56, 18); }
  g.fillStyle = fg; g.fillRect(0, 232, W, 78); word(g, head, W / 2, 292, 62, bg, { max: W - 26 }); word(g, sub, W / 2, 338, 22, fg, { max: W - 24, weight: 800 }); word(g, foot, W / 2, 366, 15, fg, { max: W - 24, weight: 700, font: '"Helvetica Neue", Arial, sans-serif' });
  g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16);
  g.save(); g.globalCompositeOperation = 'destination-out'; const c = Math.floor(R() * 4), cx = c % 2 ? W : 0, cy = c > 1 ? H : 0, s = 18 + R() * 30; poly(g, [[cx, cy], [cx + (c % 2 ? -s : s), cy], [cx, cy + (c > 1 ? -s : s)]], '#000'); g.restore();
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.1; g.fillStyle = '#000'; for (let q = 0; q < 3; q++) g.fillRect(R() * W, 0, 2, H); g.restore();
}

// ---------------------------------------------------------------- ivy, 1024 x 1024 each: grows up from the bottom edge
function ivy(g, R) {
  const W = IW, H = IW, cx = W / 2 + (R() - 0.5) * 160, ph = R() * 6, leaf = (x, y, s, a, c) => { const ex = (x - cx) / (W * 0.4), ey = (H - y) / (H * 0.84); if (ex * ex + ey * ey > 0.74 + 0.26 * Math.sin(x * 0.013 + ph) * Math.cos(y * 0.011 + ph)) return; g.save();      /* an uneven outline, never the square it is drawn in */ g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, s); g.bezierCurveTo(s * 1.1, s * 0.5, s * 0.9, -s * 0.7, 0, -s); g.bezierCurveTo(-s * 0.9, -s * 0.7, -s * 1.1, s * 0.5, 0, s); g.fill(); g.restore(); };
  const stems = []; for (let i = 0; i < 9; i++) stems.push({ x: 230 + R() * (W - 460), y: H, a: -Math.PI / 2 + (R() - 0.5) * 0.5, life: 0.5 + R() * 0.38 });      /* nothing may reach the edge of its square: a cut edge shows as a straight line on the wall */
  g.lineCap = 'round';
  for (let n = 0; n < stems.length && n < 60; n++) { const s = stems[n]; let { x, y, a } = s; const top = H * (1 - s.life);
    while (y > Math.max(top, 120) && x > 130 && x < W - 130) { const nx = x + Math.cos(a) * 26, ny = y + Math.sin(a) * 26; g.strokeStyle = '#3a2c1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (R() - 0.5) * 0.7; a = Math.max(-2.6, Math.min(-0.54, a));
      const dens = 3 + Math.floor(4 * y / H); for (let k = 0; k < dens; k++) { const d = R() * 70, q = R() * 6.28; leaf(x + Math.cos(q) * d, y + Math.sin(q) * d * 0.8, 13 + R() * 11, R() * 6.28, `hsl(${92 + R() * 36},${34 + R() * 26}%,${15 + R() * 20}%)`); }
      if (R() < 0.09 && stems.length < 60) stems.push({ x, y, a: a + (R() < 0.5 ? -0.8 : 0.8), life: Math.min(0.88, (H - y) / H + R() * 0.3) }); }
  }
  for (let i = 0; i < 300; i++) { const x = 150 + R() * (W - 300), y = H - R() * R() * 150; leaf(x, y, 14 + R() * 11, R() * 6.28, `hsl(${92 + R() * 36},${34 + R() * 26}%,${14 + R() * 18}%)`); }
}

export function wallArtTexture(aniso = 8) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'), R = rnd(4711);
  const into = (x, y, w, h, f) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(); g.restore(); };
  MURALS.forEach((f, i) => into((i % 4) * MW, Math.floor(i / 4) * MH, MW, MH, () => { f(g, MW, MH, R); if (i !== 4) worn(g, MW, MH, R, 140); }));
  for (let i = 0; i < 16; i++) into((i % 8) * TW, 2112 + Math.floor(i / 8) * TH, TW, TH, () => tag(g, i, R));
  for (let i = 0; i < 16; i++) into(i * PW, 2624, PW, PH, () => poster(g, i, R));
  for (let i = 0; i < 4; i++) into(i * IW, 3008, IW, IW, () => ivy(g, R));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = false; return t;
}

// kc: the colour the picture is multiplied with; wd: where the point is on its wall for the damage map (origin x, y in texels, metres along, metres up)
export function wallArtMaterial(env, tex, damageTex, damageSize) {
  const m = new THREE.MeshStandardNodeMaterial(), q = attribute('uv', 'vec2'), kc = attribute('kc', 'vec3'), wd = attribute('wd', 'vec4'), noise = env.tex.noise, t = texture(tex, q);
  const dn = texture(noise, wd.zw.mul(0.21)).rg.sub(0.5), dmg = texture(damageTex, vec2(wd.x.add(wd.z.div(DAMAGE_TEXEL)), wd.y.add(wd.w.div(DAMAGE_TEXEL))).add(dn.mul(1.6)).div(damageSize)).r.mul(255 * DAMAGE_DEPTH);
  const wear = texture(noise, wd.zw.mul(0.31)).g, burnt = smoothstep(0.0, 0.25, dmg);
  m.colorNode = Fn(() => { t.a.lessThan(0.5).or(dmg.add(dn.x.mul(0.2)).greaterThan(0.26)).discard(); return vec4(mix(t.rgb.mul(kc).mul(mix(0.8, 1.04, wear)), t.rgb.mul(0.05), burnt), 1); })();
  m.roughnessNode = mix(0.86, 0.97, wear); m.metalnessNode = mix(0, 0, wear); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
  return m;
}
