// Furniture he can buy and place at home. The models are made in Blender (tools/vanguard/props/assets_home.py and
// assets_homeb.py) and come in two files that are only fetched when a piece is needed. A piece stands on its own origin:
// floor pieces on the floor at their centre, wall pieces with their back on the wall (z = 0), looking along +z, hung by
// their middle. Sizes are metres: w across, d deep, h high. What he may colour is a part of its own in the model, baked pale.
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { THINGS, isThing, setupThings, buildThing, forgetThing, readyThing, detailThing } from './things.js';

// colours a piece can be given: [name, hex, 1 = made of metal]
const FABRIC = [['Cream', 0xe7dcc6], ['Charcoal', 0x33363c], ['Navy', 0x22324f], ['Forest', 0x2c5340], ['Wine', 0x6e2433], ['Mustard', 0xc79a2b]];
const LEATHERS = [['Cognac', 0x8a4a24], ['Black', 0x1c1c1f], ['Oxblood', 0x571c1e], ['Bottle green', 0x1f3d30], ['Cream', 0xe2d6bf]];
const WOODS = [['Walnut', 0x6b4a2f], ['Oak', 0xb48a5a], ['Black', 0x1b1c20], ['White', 0xf1efe9]];
const METALS = [['Brass', 0xb8893a], ['Steel', 0x8d939c], ['Black', 0x1b1c20], ['Gold', 0xd9a938]];
const GLOW = [['Red', 0xff3b30], ['Gold', 0xffc04a], ['Blue', 0x4aa8ff], ['Pink', 0xff5fb0], ['Green', 0x59e08a], ['White', 0xffffff]];
const ART = [['Dawn', 0xe08a3a], ['Harbour', 0x2f6f9f], ['Ember', 0xa32a2a], ['Moss', 0x3f7a4a], ['Ink', 0x22242a]];

export const CATALOG = [
  // ---- the eight he could already buy
  { id: 'sofa', name: 'Cloud sofa', price: 1800, w: 2.4, d: 1.0, h: 0.85, cols: FABRIC },
  { id: 'lamp', name: 'Arc floor lamp', price: 450, w: 0.5, d: 1.5, h: 2.0, cols: METALS },
  { id: 'plant', name: 'Fiddle-leaf fig', price: 220, w: 0.7, d: 0.7, h: 1.7, cols: [['Terracotta', 0x8c5a3c], ['White', 0xf1efe9], ['Black', 0x1b1c20], ['Brass', 0xb8893a]] },
  { id: 'art', name: 'Large abstract canvas', price: 2600, w: 1.8, d: 0.06, h: 1.2, wall: true, cols: ART, canvas: 'abstract' },
  { id: 'rug', name: 'Wool rug', price: 900, w: 3.0, d: 2.0, h: 0.02, flat: true, cols: FABRIC.slice(1).concat([FABRIC[0]]) },
  { id: 'scope', name: 'Brass telescope', price: 1500, w: 0.9, d: 0.9, h: 1.5, cols: METALS },
  { id: 'neon', name: 'Neon "V" sign', price: 1200, w: 0.9, d: 0.08, h: 0.9, wall: true, cols: GLOW },
  { id: 'case', name: 'Trophy cabinet', price: 2000, w: 1.4, d: 0.45, h: 2.0, cols: WOODS },
  // ---- seating and tables
  { id: 'armchair', name: 'Wing armchair', price: 950, w: 0.95, d: 0.95, h: 1.05, cols: FABRIC },
  { id: 'coffee', name: 'Low coffee table', price: 700, w: 1.3, d: 0.7, h: 0.4, cols: WOODS },
  { id: 'dining', name: 'Dining table for six', price: 3200, w: 2.2, d: 1.0, h: 0.76, cols: WOODS },
  { id: 'chair', name: 'Dining chair', price: 260, w: 0.48, d: 0.5, h: 0.92, cols: FABRIC },
  { id: 'stool', name: 'Bar stool', price: 180, w: 0.42, d: 0.42, h: 0.78, cols: FABRIC },
  { id: 'bench', name: 'Leather bench', price: 640, w: 1.5, d: 0.45, h: 0.46, cols: FABRIC },
  { id: 'desk', name: 'Writing desk', price: 1400, w: 1.5, d: 0.7, h: 0.76, cols: WOODS },
  { id: 'side', name: 'Side table', price: 320, w: 0.5, d: 0.5, h: 0.55, cols: WOODS },
  // ---- storage and display
  { id: 'shelf', name: 'Tall bookshelf', price: 1100, w: 1.2, d: 0.35, h: 2.1, cols: WOODS },
  { id: 'wallshelf', name: 'Floating shelf', price: 280, w: 1.2, d: 0.24, h: 0.3, wall: true, cols: WOODS },
  { id: 'cart', name: 'Brass bar cart', price: 850, w: 0.85, d: 0.45, h: 0.85, cols: METALS },
  { id: 'mirror', name: 'Standing mirror', price: 520, w: 0.7, d: 0.4, h: 1.8, cols: METALS },
  { id: 'clock', name: 'Wall clock', price: 240, w: 0.5, d: 0.06, h: 0.5, wall: true, cols: METALS },
  { id: 'banner', name: 'Vanguard banner', price: 380, w: 0.9, d: 0.05, h: 2.0, wall: true, cols: [['Green', 0x1f4a34], ['White', 0xf1efe9], ['Black', 0x15161a], ['Red', 0x8a1f24], ['Blue', 0x1f3a66]] },
  { id: 'canvas2', name: 'Skyline painting', price: 1900, w: 1.4, d: 0.06, h: 0.9, wall: true, cols: ART, canvas: 'skyline' },
  { id: 'photo', name: 'Framed front page', price: 300, w: 0.6, d: 0.04, h: 0.8, wall: true, cols: WOODS, canvas: 'page' },
  // ---- plants
  { id: 'palm', name: 'Potted palm', price: 340, w: 1.0, d: 1.0, h: 2.1, cols: [['Terracotta', 0x8c5a3c], ['White', 0xf1efe9], ['Black', 0x1b1c20]] },
  { id: 'bonsai', name: 'Bonsai on a stand', price: 480, w: 0.5, d: 0.4, h: 1.2, cols: WOODS },
  { id: 'vase', name: 'Tall floor vase', price: 420, w: 0.4, d: 0.4, h: 1.3, cols: [['Ivory', 0xf1efe9], ['Cobalt', 0x23408f], ['Jade', 0x3f8a6a], ['Black', 0x1b1c20]] },
  // ---- big toys
  { id: 'piano', name: 'Baby grand piano', price: 18000, w: 1.5, d: 1.7, h: 1.0, cols: [['Black', 0x0c0c0e], ['White', 0xf1efe9], ['Walnut', 0x6b4a2f]] },
  { id: 'pool', name: 'Billiard table', price: 9500, w: 2.6, d: 1.45, h: 0.85, cols: [['Green', 0x1f6b4a], ['Blue', 0x24508a], ['Red', 0x8a2430], ['Black', 0x15161a]] },
  { id: 'arcade', name: 'Arcade cabinet', price: 4200, w: 0.75, d: 0.85, h: 1.8, cols: GLOW, canvas: 'game', sign: 'STARFALL' },
  { id: 'globe', name: 'Floor globe', price: 780, w: 0.7, d: 0.7, h: 1.1, cols: WOODS },
  { id: 'aquarium', name: 'Aquarium', price: 5200, w: 1.6, d: 0.5, h: 1.4, cols: WOODS, light: 0xbfe6ff },
  { id: 'bust', name: 'Marble bust', price: 2400, w: 0.5, d: 0.5, h: 1.75, cols: [['Marble', 0xe9e6df], ['Bronze', 0x7a5632, 1], ['Gold', 0xd9a938, 1], ['Obsidian', 0x17181c]] },
  { id: 'speaker', name: 'Tower speakers', price: 1600, w: 0.36, d: 0.4, h: 1.2, cols: WOODS },
  { id: 'bag', name: 'Heavy punching bag', price: 900, w: 0.9, d: 0.9, h: 2.2, cols: [['Black', 0x17181c], ['Red', 0x8a1f24], ['Tan', 0x9a6a3c]] },
  { id: 'weights', name: 'Dumbbell rack', price: 1300, w: 1.4, d: 0.5, h: 0.9, cols: METALS },
  { id: 'firepit', name: 'Terrace fire bowl', price: 2800, w: 1.1, d: 1.1, h: 0.6, cols: [['Concrete', 0x8f8f8a], ['Black', 0x1b1c20], ['Copper', 0xa8623a, 1]], glow: 0xff7a2a, fire: true },
  { id: 'lounger', name: 'Sun lounger', price: 760, w: 0.75, d: 2.0, h: 0.5, cols: FABRIC },
  { id: 'hoop', name: 'Basketball hoop', price: 1100, w: 1.2, d: 1.2, h: 3.4, cols: GLOW },
  { id: 'cinema', name: 'Projector screen', price: 3600, w: 3.2, d: 0.08, h: 1.9, wall: true, cols: [['Night city', 0x1f3a66], ['Sunset', 0xc0602a], ['Static', 0x8a8a8a]], canvas: 'screen' },
  // ---- the second collection
  { id: 'bed', name: 'King-size bed', price: 4200, w: 1.96, d: 2.2, h: 1.2, cols: FABRIC },
  { id: 'nightstand', name: 'Bedside table', price: 290, w: 0.5, d: 0.42, h: 0.92, cols: WOODS },
  { id: 'wardrobe', name: 'Four-door wardrobe', price: 1600, w: 1.84, d: 0.64, h: 2.2, cols: WOODS },
  { id: 'chester', name: 'Buttoned leather sofa', price: 3400, w: 2.1, d: 0.95, h: 0.76, cols: LEATHERS },
  { id: 'chaise', name: 'Reading chaise', price: 1700, w: 0.74, d: 1.86, h: 1.0, cols: LEATHERS },
  { id: 'egg', name: 'Egg chair', price: 1900, w: 0.96, d: 0.9, h: 1.2, cols: FABRIC },
  { id: 'throne', name: 'Throne', price: 25000, w: 1.26, d: 1.2, h: 2.06, cols: METALS },
  { id: 'tvunit', name: 'Television wall', price: 2900, w: 1.92, d: 0.46, h: 1.46, cols: WOODS, canvas: 'tv' },
  { id: 'turntable', name: 'Record corner', price: 2200, w: 1.0, d: 0.46, h: 1.04, cols: WOODS, glow: 0xff8a3a },
  { id: 'guitar', name: 'Electric guitar', price: 1500, w: 0.42, d: 0.42, h: 1.12, cols: [['Cherry', 0xa31d22], ['Sea green', 0x6fb8a0], ['Black', 0x121316], ['Cream', 0xeadfbe], ['Midnight', 0x1f2f5a]] },
  { id: 'drums', name: 'Drum kit', price: 3800, w: 1.8, d: 1.5, h: 1.25, cols: [['Black', 0x15161a], ['Red', 0x8a1f24], ['Blue', 0x1f3f7a], ['White', 0xf1efe9]] },
  { id: 'chess', name: 'Chess table', price: 900, w: 0.72, d: 0.72, h: 0.84, cols: WOODS },
  { id: 'treadmill', name: 'Treadmill', price: 3200, w: 0.82, d: 1.8, h: 1.36, cols: METALS, canvas: 'run' },
  { id: 'tallclock', name: 'Grandfather clock', price: 2600, w: 0.5, d: 0.32, h: 2.1, cols: WOODS },
  { id: 'fireplace', name: 'Stone fireplace', price: 4800, w: 1.62, d: 0.48, h: 1.2, cols: [['Limestone', 0xe6e0d2], ['Slate', 0x4a4e55], ['White', 0xf3f1ec]], glow: 0xff7a2a, fire: true },
  { id: 'monstera', name: 'Swiss cheese plant', price: 260, w: 1.0, d: 1.0, h: 1.35, cols: [['White', 0xf1efe9], ['Terracotta', 0x8c5a3c], ['Black', 0x1b1c20], ['Sage', 0x7f9a80]] },
  { id: 'lantern', name: 'Paper floor lantern', price: 240, w: 0.44, d: 0.44, h: 1.35, cols: WOODS },
  { id: 'jukebox', name: 'Jukebox', price: 8500, w: 0.88, d: 0.64, h: 1.52, cols: GLOW },
  { id: 'winerack', name: 'Wine wall', price: 3900, w: 1.04, d: 0.4, h: 1.9, cols: WOODS },
  { id: 'hottub', name: 'Hot tub', price: 11000, w: 2.04, d: 2.36, h: 0.92, cols: [['White', 0xf1efe9], ['Sand', 0xd9c7a4], ['Graphite', 0x3a3d42]] },
];
const BYID = new Map(); export const item = id => BYID.get(id) || (BYID.size ? undefined : (CATALOG.forEach(q => BYID.set(q.id, q)), BYID.get(id)));
// how many of one piece he can have: of some there is only one in the world
export const MOST = 6, ONLY = new Set(['throne']); export const most = id => { const q = item(id); return !q ? 0 : q.one || ONLY.has(id) ? 1 : MOST; };

const SECOND = new Set(CATALOG.slice(40).map(q => q.id)); CATALOG.push(...THINGS);          /* which file a piece is in */
const HANG = { art: 0.63, neon: 0.45, wallshelf: 0.15, clock: 0.25, banner: 1.02, canvas2: 0.48, photo: 0.42, cinema: 1.0 };          // from the foot of the model to the nail
const NEAR = 13;          // metres: closer than this the full model is drawn

// ---- pictures, drawn once per kind and colour. Read from the top left, like the models' pictures.
const SIZE = { abstract: [1200, 800], skyline: [1200, 770], page: [720, 1032], game: [560, 360], run: [420, 200], screen: [1024, 587] };
function picture(kind, hex) {
  const [W, H] = SIZE[kind], cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), css = h => '#' + h.toString(16).padStart(6, '0'), col = css(hex); let seed = hex % 9973 + kind.length * 31 + 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mixc = (a, b, k) => css([16, 8, 0].reduce((s, sh) => s | (Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k) << sh), 0));
  /* one pull of a flat brush: many hairs, each a little lighter or darker, running dry towards the end */
  const brush = (x0, y0, x1, y1, w, hexc, bend = 0) => { g.strokeStyle = css(hexc); g.lineWidth = w * 0.86; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(x0 + (x1 - x0) * 0.02, y0 + (y1 - y0) * 0.02); g.quadraticCurveTo((x0 + x1) / 2 - (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * bend, (y0 + y1) / 2 + (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * bend, x0 + (x1 - x0) * 0.72, y0 + (y1 - y0) * 0.72); g.stroke(); const n = Math.max(6, Math.round(w / 2)), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * w, k = R(); g.strokeStyle = mixc(hexc, k > 0.5 ? 0xffffff : 0x000000, Math.abs(k - 0.5) * 0.36); g.globalAlpha = 0.72 + R() * 0.28; g.lineWidth = 1.6 + R() * 3.2; const e = 1 - R() * R() * 0.4, s = R() * 0.03; g.beginPath(); g.moveTo(x0 + dx * s + nx * o, y0 + dy * s + ny * o); g.quadraticCurveTo(x0 + dx * 0.5 + nx * (o + bend), y0 + dy * 0.5 + ny * (o + bend), x0 + dx * e + nx * o, y0 + dy * e + ny * o); g.stroke(); } g.globalAlpha = 1; };
  if (kind === 'abstract') {
    g.fillStyle = '#ece4d3'; g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) brush(-40, R() * H, W + 40, R() * H, 90, 0xece4d3, R() * 60 - 30);
    for (let i = 0; i < 5; i++) brush(W * (0.05 + R() * 0.3), H * (0.15 + i * 0.14), W * (0.55 + R() * 0.4), H * (0.10 + i * 0.16), 90 + R() * 90, i % 2 ? mixc2(hex, 0xffffff, 0.35) : hex, R() * 120 - 60);
    brush(W * 0.70, H * 0.05, W * 0.62, H * 0.96, 150, 0x1d1f25, 60); brush(W * 0.12, H * 0.82, W * 0.9, H * 0.74, 60, 0xd2a13a, -70); for (let i = 0; i < 3; i++) brush(W * (0.2 + 0.2 * i), H * 0.1, W * (0.28 + 0.2 * i), H * 0.5, 22, 0xf6f1e4, 40);
    g.fillStyle = mixc(hex, 0x000000, 0.35); for (let i = 0; i < 90; i++) { g.globalAlpha = 0.8; g.beginPath(); g.arc(R() * W, R() * H, R() * R() * 9, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#1d1f25'; g.font = 'italic 26px Georgia'; g.fillText('M. Oriel', W - 130, H - 28);
  } else if (kind === 'skyline') {
    for (let i = 0; i < 34; i++) { const k = i / 33; brush(-30, k * H * 0.78, W * 1.45, k * H * 0.78 + R() * 20 - 10, 44, mixc2(hex, 0xf4d9a6, k), R() * 30 - 15); } g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(W * 0.74, H * 0.40, 58, 0, 7); g.fill();
    for (let l = 0; l < 3; l++) { let x = -20; const c = [mixc2(hex, 0xb9a48a, 0.6), mixc2(hex, 0x3a3f4c, 0.75), 0x15171e][l]; while (x < W + 20) { const w = 40 + R() * 80, h = [330, 250, 150][l] * (0.6 + R() * 0.75), y = H * 0.86 - h; for (let q = x; q < x + w; q += 14) brush(q + 7, y, q + 7, H * 1.05, 17, c); if (R() > 0.7) brush(x + w / 2, y - 50 * R() - 10, x + w / 2, y, 5, c); if (l > 0) for (let k = 0; k < (l > 1 ? 10 : 5); k++) { g.fillStyle = '#f6cf78'; g.globalAlpha = 0.5 + R() * 0.5; g.fillRect(x + 6 + R() * (w - 16), y + 12 + R() * (h - 26), 5, 7); } g.globalAlpha = 1; x += w + 3; } }
    for (let i = 0; i < 16; i++) brush(-20, H * (0.88 + i * 0.008), W * 1.45, H * (0.88 + i * 0.008), 14, i % 3 ? 0x1b2230 : mixc2(hex, 0xf4d9a6, 0.6), R() * 8 - 4);
  } else if (kind === 'page') {
    g.fillStyle = '#ece5d3'; g.fillRect(0, 0, W, H); g.fillStyle = '#17181b'; g.textAlign = 'center'; g.font = '700 64px Georgia'; g.fillText('The Harrow Ledger', W / 2, 84, W - 60); g.fillRect(36, 104, W - 72, 3); g.fillRect(36, 142, W - 72, 2); g.font = '20px Georgia'; g.fillText('HARROW CITY   ·   MORNING EDITION   ·   ONE DOLLAR', W / 2, 131); g.font = '700 82px Georgia'; g.fillText('VANGUARD', W / 2, 232, W - 72); g.font = '700 58px Georgia'; g.fillText('SAVES THE DAY', W / 2, 296, W - 72);
    const sky = g.createLinearGradient(0, 330, 0, 640); sky.addColorStop(0, '#70706b'); sky.addColorStop(1, '#cfcabd'); g.fillStyle = sky; g.fillRect(36, 326, W - 72, 330); let x = 36; g.fillStyle = '#4b4b48'; while (x < W - 40) { const w = 24 + R() * 46, h = 60 + R() * 150; g.fillRect(x, 656 - h, Math.min(w, W - 36 - x), h); x += w + 2; }
    g.save(); g.translate(W * 0.56, 440); g.rotate(-0.5); g.fillStyle = '#1b1b1c'; g.beginPath(); g.ellipse(0, 0, 60, 13, 0, 0, 7); g.fill(); g.beginPath(); g.arc(66, -3, 12, 0, 7); g.fill(); g.fillRect(60, -8, 62, 8); g.beginPath(); g.moveTo(40, -9); g.quadraticCurveTo(-60, -62, -150, -34); g.quadraticCurveTo(-120, 4, -70, 14); g.quadraticCurveTo(0, 18, 40, 6); g.fill(); g.fillRect(-122, -4, 80, 9); g.fillRect(-118, 7, 76, 8); g.restore();
    g.fillStyle = '#5a5953'; for (let c = 0; c < 3; c++) for (let i = 0; i < 25; i++) g.fillRect(36 + c * 220, 684 + i * 13, i % 7 === 6 ? 120 : 196 + R() * 12, 5);
  } else if (kind === 'game') {
    g.fillStyle = '#05060f'; g.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.8})`; g.fillRect(R() * W, R() * H, 2, 2); } const bug = ['0100010', '0111110', '1101011', '1111111', '0101010'], px = (map, x, y, s, c) => { g.fillStyle = c; map.forEach((r, j) => [...r].forEach((q, i) => q === '1' && g.fillRect(x + i * s, y + j * s, s, s))); };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) if (R() > 0.12) px(bug, 48 + i * 58, 64 + j * 42, 5, [col, '#ffc04a', '#59e08a', '#ff5fb0'][j]); px(['0001000', '0011100', '1111111', '1101011'], W / 2 - 20, H - 54, 6, '#e8f0ff'); g.fillStyle = '#ffe88a'; g.fillRect(W / 2, H - 120, 4, 24); g.fillRect(W / 2 + 90, 230, 4, 24); g.font = '700 26px monospace'; g.fillStyle = '#ffffff'; g.fillText('1UP 048200', 22, 34); g.fillText('HI 120000', W - 176, 34);
  } else if (kind === 'run') {
    g.fillStyle = '#070b12'; g.fillRect(0, 0, W, H); g.strokeStyle = '#59e08a'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(20 + i * 9.5, 120 - 34 * Math.sin(i * 0.33) - 14 * Math.sin(i * 0.9)); g.stroke(); g.fillStyle = '#e8f0ff'; g.font = '700 34px sans-serif'; g.fillText('12.4 km/h', 20, 182); g.fillText('31:07', W - 116, 182); g.fillStyle = '#ff6a5a'; g.font = '700 26px sans-serif'; g.fillText('148', W - 70, 36);
  } else {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0a0c16'); sky.addColorStop(0.75, col); sky.addColorStop(1, mixc(hex, 0xffffff, 0.35)); g.fillStyle = sky; g.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + R() * 0.7})`; g.fillRect(R() * W, R() * H * 0.55, 2, 2); }
    for (let l = 0; l < 2; l++) { let x = -10; while (x < W) { const w = 26 + R() * 60, h = (l ? 90 : 170) + R() * 190; g.fillStyle = l ? '#06070b' : mixc(hex, 0x10131c, 0.75); g.fillRect(x, H - h, w, h); if (l) for (let k = 0; k < h * w / 700; k++) { g.fillStyle = R() > 0.3 ? '#f4c869' : '#a8d4ff'; g.globalAlpha = 0.35 + R() * 0.6; g.fillRect(x + 5 + R() * (w - 12), H - h + 8 + R() * (h - 16), 3, 4); } g.globalAlpha = 1; x += w + 1; } }
  }
  return texture(cv);
  function mixc2(a, b, k) { return parseInt(mixc(a, b, k).slice(1), 16); }
}
function sign(text, hex) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'), c = '#' + hex.toString(16).padStart(6, '0'), l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#0a0c1a'); l.addColorStop(1, c); g.fillStyle = l; g.fillRect(0, 0, 512, 128); g.font = 'italic 900 84px Impact, sans-serif'; g.textAlign = 'center'; g.lineWidth = 12; g.strokeStyle = '#0a0c1a'; g.strokeText(text, 256, 96, 460); g.fillStyle = '#fff6da'; g.fillText(text, 256, 96, 460); return texture(cv); }
function texture(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; }

// ---- the model files
const files = {}, mats = new Map(), waiting = new Set(), fires = []; let low = false, news = null;
export function setup({ small, tv, app }) { low = !!small; news = tv || null; if (app) setupThings(app); }
const fileOf = id => SECOND.has(id) ? 'homeb' : 'home';
function fetchFile(f) {
  if (files[f]) return files[f].p; const F = files[f] = { root: null };
  F.p = (async () => {
    const base = new URL('../../assets/props/props_' + f, import.meta.url).href, loader = new GLTFLoader(), tl = new THREE.TextureLoader(); loader.setMeshoptDecoder(MeshoptDecoder); loader.register(() => ({ name: 'skip', loadTexture: () => Promise.resolve(new THREE.Texture()) }));
    const tex = async (n, srgb) => { const t = await tl.loadAsync(base + n + '.webp'); if (low && t.image.width > 2048) { const c = document.createElement('canvas'); c.width = c.height = 2048; c.getContext('2d').drawImage(t.image, 0, 0, 2048, 2048); t.image = c; } t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = low ? 4 : 8; return t; };
    const [glb, c, n, o] = await Promise.all([loader.loadAsync(base + '.glb'), tex('_c', true), tex('_n'), tex('_orm')]);
    F.mat = new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughnessMap: o, metalnessMap: o, aoMap: o, roughness: 1, metalness: 1 }); F.root = glb.scene; F.root.updateMatrixWorld(true);
    for (const G of [...waiting]) if (fileOf(G.userData.id) === f) { waiting.delete(G); dress(G); }
  })().catch(e => { delete files[f]; console.warn('furniture', f, e.message); });
  return F.p;
}

function once(key, make) { let m = mats.get(key); if (!m) mats.set(key, m = make()); return m; }
function materialFor(name, it, ci, F) {
  const [, col, metal] = it.cols[ci], glow = (hex, k = 2.2, x) => { const m = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, ...x }); m.emissive = new THREE.Color(hex); m.emissiveIntensity = k; return m; };
  if (name.endsWith('_main')) return once(name + col, () => { const m = F.mat.clone(), k = it.cols === METALS ? 0.94 : 0.88; m.color.setHex(col); m.color.multiplyScalar(1 / k); if (metal) { m.metalnessMap = null; m.metalness = 0.9; m.roughness = 0.55; } return m; });
  if (name === 'glass') return once('glass', () => new THREE.MeshStandardMaterial({ color: 0xbfd6dc, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide }));
  if (name === 'lamp') { const c = it.light || 0xffe2b0; return once('lamp' + c, () => glow(c, it.id === 'lantern' ? 1.1 : 2.4)); }
  if (name === 'neon') {
    if (it.sign) return once('sign' + it.sign + col, () => { const t = sign(it.sign, col), m = glow(0xffffff, 1.3); m.emissiveMap = t; return m; });
    const c = it.glow || (it.cols === GLOW ? col : 0xffe2b0); return once('neon' + c + (it.fire ? 'f' : ''), () => { const m = glow(c, 2.4); if (it.fire) fires.push(m); return m; });
  }
  if (name === 'screen') {
    if (it.canvas === 'tv') return once('tv', () => { const m = glow(0xffffff, 0.95, { roughness: 0.2 }); m.emissiveMap = telly(); return m; });
    const lit = it.canvas === 'screen' || it.canvas === 'game' || it.canvas === 'run'; return once(it.canvas + (it.canvas === 'page' ? '' : col), () => { const t = picture(it.canvas, it.canvas === 'page' ? 1 : col); if (!lit) return new THREE.MeshStandardMaterial({ map: t, roughness: 0.82 }); const m = glow(0xffffff, it.canvas === 'screen' ? 1.5 : 1.1, { roughness: 0.5 }); m.emissiveMap = t; return m; });
  }
  return F.mat;
}
function dress(G) {
  const { id, ci } = G.userData, it = item(id), F = files[fileOf(id)]; G.userData.lods = [0, 1].map(l => {
    const n = F.root.getObjectByName('home_' + id + '_LOD' + l), g = new THREE.Group(); if (!n) return g; const c = n.clone(true); g.add(c);
    c.traverse(m => { if (!m.isMesh) return; const name = m.material.name; m.material = materialFor(name, it, ci, F); const solid = m.material === F.mat || name.endsWith('_main'); m.castShadow = solid && !it.flat; m.receiveShadow = solid || !m.material.emissiveMap && name === 'screen'; if (name === 'glass') m.renderOrder = 2; });
    if (HANG[id]) c.position.y -= HANG[id]; if (id === 'hottub') c.position.z -= 0.15; g.visible = l === 0; G.add(g); return g;
  });
}

// Build one piece in colour number ci. The group is there at once; the model joins it as soon as its file is loaded.
export function build(id, ci = 0) {
  if (isThing(id)) return buildThing(id, ci);
  const it = item(id); if (!it) return null; const G = new THREE.Group(); G.name = 'decor_' + id;
  G.userData = { id, ci: Math.max(0, Math.min(it.cols.length - 1, ci | 0)), w: it.w, d: it.d, h: it.h, wall: !!it.wall, flat: !!it.flat };
  const F = files[fileOf(id)]; if (F?.root) dress(G); else { waiting.add(G); fetchFile(fileOf(id)); } return G;
}
// A piece that is taken away for good while its file is still on the way
export function forget(G) { waiting.delete(G); if (G.userData.thing) forgetThing(G); }
export function ready(id) { return isThing(id) ? readyThing(id) : fetchFile(fileOf(id)); }
// The simpler model further off; dist in metres
export function detail(G, dist) { if (G.userData.thing) return detailThing(G, dist); const L = G.userData.lods; if (!L) return; const far = dist > (L[1].visible ? NEAR : NEAR + 1); L[0].visible = !far; L[1].visible = far; }
// The television: the last two stories as the city's screens show them, with the station's own pictures and the weather in between.
let TV = null;
function telly() { if (!TV) { const c = document.createElement('canvas'); c.width = 768; c.height = 432; TV = { g: c.getContext('2d'), tex: texture(c), t: -1 }; TV.tex.generateMipmaps = false; TV.tex.minFilter = THREE.LinearFilter; watch(0, {}); } return TV.tex; }
export function watch(t, o) {
  if (!TV || t - TV.t < 0.1 && t >= TV.t) return; TV.t = t; const g = TV.g, W = 768, H = 366, N = news, n = N ? N.count.value : 0, on = N && N.cut.value > -0.5 ? N.cut.value : -1, show = Math.floor(t / 9), k = on >= 0 ? on : show % 3 < n ? show % 3 : -1, u = t % 9;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const F = '"Helvetica Neue", Arial, sans-serif';
  if (k >= 0) g.drawImage(N.g.canvas, 0, k * 400, 1024, 400, 0, 0, W, H);
  else if (show % 2) {          /* the weather */
    const s = g.createLinearGradient(0, 0, 0, H); if (o.rain) { s.addColorStop(0, '#26323f'); s.addColorStop(1, '#5d6f80'); } else { s.addColorStop(0, '#12406f'); s.addColorStop(1, '#6fa8cf'); } g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '800 30px ' + F; g.fillText('HARROW BAY WEATHER', 40, 58); g.font = '500 22px ' + F; g.globalAlpha = 0.8; g.fillText(o.clock ? 'Now, ' + o.clock : 'Now', 40, 90); g.globalAlpha = 1;
    [['Tonight', 14, 0], ['Tomorrow', 19, 1], ['After that', 21, 2]].forEach(([d, c, i]) => { const x = 40 + i * 236, e = Math.min(1, Math.max(0, u * 2 - i * 0.3)); g.globalAlpha = e; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, 124, 216, 200); g.fillStyle = '#fff'; g.font = '600 22px ' + F; g.fillText(d, x + 18, 156); g.font = '800 58px ' + F; g.fillText((o.rain ? c - 4 : c) + '°', x + 18, 300); const cx = x + 142, cy = 214; g.fillStyle = '#ffd34d'; if (!o.rain || i) { g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill(); } if (o.rain || i === 1) { g.fillStyle = '#eef3f8'; for (const [a, b, r] of [[-20, 16, 20], [4, 6, 27], [30, 18, 18]]) { g.beginPath(); g.arc(cx + a, cy + b, r, 0, 7); g.fill(); } g.fillRect(cx - 22, cy + 16, 54, 20); } g.globalAlpha = 1; });
  } else {          /* the station's own picture */
    const s = g.createLinearGradient(0, 0, W, H); s.addColorStop(0, '#0a2145'); s.addColorStop(1, '#1b4f92'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(240,180,41,' + (0.12 + i * 0.05) + ')'; g.beginPath(); g.ellipse(W / 2, H / 2, 150 + i * 44 + Math.sin(t * 0.8 + i) * 10, 70 + i * 26, -0.2 + Math.sin(t * 0.3) * 0.1, 0, 7); g.stroke(); }
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 62px ' + F; g.fillText('MERIDIAN 7', W / 2, H / 2 + 14); g.font = '500 23px ' + F; g.fillStyle = '#f0b429'; g.fillText('The city, as it happens', W / 2, H / 2 + 54); g.textAlign = 'left';
  }
  g.fillStyle = '#0b0d11'; g.fillRect(0, H, W, 66); if (N) { const T = 1024 * 3, a = t * 90 % T, r = Math.floor(a / 1024), x = a - r * 1024, sc = 1.03; g.save(); g.beginPath(); g.rect(0, H, W, 66); g.clip(); g.drawImage(N.g.canvas, 0, 800 + r * 64, 1024, 64, -x * sc, H, 1024 * sc, 66); g.drawImage(N.g.canvas, 0, 800 + (r + 1) % 3 * 64, 1024, 64, (1024 - x) * sc - 1, H, 1024 * sc, 66); g.restore(); }
  TV.tex.needsUpdate = true;
}
export function flicker(t) { for (const m of fires) m.emissiveIntensity = 2.1 + 0.55 * Math.sin(t * 9.1) + 0.45 * Math.sin(t * 14.7 + 1.3) + 0.3 * Math.sin(t * 23.9); }
