// Shop names and everything printed on a shopfront: the fascia boards, the round signs that hang over the sidewalk,
// opening hours, sale posters. Drawn here at start-up; every name is made up.
// One texture: colour in rgb, "this part glows" in alpha.
import * as THREE from 'three/webgpu';

const SANS = '"Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', BLACK = '"Arial Black", Impact, "Helvetica Neue", sans-serif', SCRIPT = '"Segoe Script", "Snell Roundhand", "Brush Script MT", cursive', THIN = '"Segoe UI Light", "Helvetica Neue", Arial, sans-serif', MONO = '"Courier New", monospace', COND = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const W = 4096, H = 3072, SW = 1024, SH = 128, SCOLS = 4, SROWS = 16, D0 = 2048, DS = 256, DCOLS = 16;

// name, small line, board colour, letter colour, font, weight, style, frame style, awning colours (or null)
// style: lit (letters that glow), paint (flat paint), gold (raised gilt), neon
const S = (kind, name, sub, board, ink, font, weight, style, front, awn) => ({ kind, name, sub, board, ink, font, weight, style, front, awn });
export const SHOPS = [
  S('market', 'Corner & Main', 'GROCERY  DELI  OPEN LATE', '#0f5132', '#fff7d8', SANS, 800, 'lit', 'bright', ['#0f5132', '#e9e4d2']), S('market', 'Juniper Market', 'FRESH EVERY DAY', '#f2ead6', '#234d2c', SERIF, 700, 'paint', 'classic', ['#2d5a34', '#efe9d8']),
  S('market_b', 'QuikNook', '24 HOURS', '#c8321e', '#ffffff', BLACK, 900, 'lit', 'bright', null), S('market_b', 'Halden Foods', 'SODA  SNACKS  LOTTERY', '#113a6b', '#ffd93b', BLACK, 900, 'lit', 'bright', ['#113a6b', '#113a6b']),
  S('cafe', 'Little Anvil', 'coffee roasters', '#16181a', '#f0e4cf', SERIF, 700, 'paint', 'classic', null), S('cafe', 'Half Past Nine', 'COFFEE', '#e8dfcd', '#2b2320', THIN, 400, 'paint', 'modern', ['#31302c', '#31302c']),
  S('cafe', 'Paper Crane', 'coffee and tea', '#8f3b2a', '#ffe9cf', SCRIPT, 700, 'lit', 'classic', ['#8f3b2a', '#efe2cb']), S('bakery', 'Ostler Bread', 'BAKED HERE SINCE FOUR A.M.', '#3b2618', '#ecc98a', SERIF, 700, 'gold', 'classic', ['#7a4a24', '#f1e4c8']),
  S('bakery', 'Two Ovens', 'BREAD  PIES  COFFEE', '#f4c542', '#3a2413', BLACK, 900, 'paint', 'bright', ['#c8551f', '#f5ead0']), S('clothes', 'Marlowe & Finch', '', '#101112', '#e7d8b4', SERIF, 400, 'gold', 'classic', null),
  S('clothes', 'NORTH / ROOM', '', '#d9d9d6', '#111111', THIN, 400, 'lit', 'modern', null), S('clothes_b', 'VOLT DENIM', 'JEANS  JACKETS  REPAIRS', '#1b2b44', '#f3f3ee', BLACK, 900, 'lit', 'modern', null),
  S('clothes_b', 'Second Sleeve', 'vintage', '#5b2b4a', '#ffd9e6', SCRIPT, 700, 'lit', 'classic', ['#5b2b4a', '#d9a9b9']), S('tech', 'ollo', '', '#f3f3f3', '#111214', SANS, 700, 'lit', 'modern', null),
  S('tech', 'BRIGHTWIRE', 'PHONES  AUDIO  REPAIR', '#0b1a2e', '#4fd1ff', SANS, 800, 'lit', 'modern', null), S('tech', 'Circuit House', 'ELECTRONICS', '#222427', '#ff8a1f', SANS, 800, 'lit', 'bright', null),
  S('bank', 'Calder Trust', 'SINCE 1887', '#2a2d2b', '#e6cf98', SERIF, 700, 'gold', 'stone', null), S('bank', 'First Harbor Bank', '', '#0d2b4d', '#ffffff', SERIF, 700, 'lit', 'stone', null), S('bank', 'MERIDIAN SAVINGS', '', '#3d2f22', '#f0dcae', SANS, 700, 'gold', 'stone', null),
  S('diner', "Dottie's", 'DINER', '#8f1414', '#ffe9a8', SCRIPT, 700, 'neon', 'diner', null), S('diner', 'The Blue Plate', 'BREAKFAST ALL DAY', '#123a55', '#9fe8ff', SCRIPT, 700, 'neon', 'diner', ['#123a55', '#e8eef0']), S('diner', 'MOONSHOT GRILL', 'BURGERS  SHAKES', '#1c1c1f', '#ff5a3c', BLACK, 900, 'neon', 'diner', null),
  S('books', 'The Loose Page', 'books old and new', '#1f3d36', '#f2e6c6', SERIF, 700, 'gold', 'classic', ['#1f3d36', '#1f3d36']), S('books', 'Footnote', 'BOOKSHOP', '#c9b48a', '#2a211a', SERIF, 700, 'paint', 'classic', null),
  S('florist', 'Wild Quarter', 'flowers', '#e9e6dc', '#33513a', SCRIPT, 700, 'paint', 'classic', ['#8fa98a', '#f1efe6']), S('florist', 'Stem', 'FLOWERS  PLANTS', '#26382c', '#f4efe2', THIN, 400, 'lit', 'modern', null),
  S('barber', 'Sharp & Sons', 'BARBERS', '#14233b', '#f1d9a6', SERIF, 700, 'gold', 'classic', null), S('barber', 'Clean Cut', 'NO APPOINTMENT NEEDED', '#b3202a', '#ffffff', BLACK, 900, 'lit', 'bright', ['#b3202a', '#f3f3f0']),
  S('laundry', 'Spin City', 'COIN LAUNDRY', '#1f7fae', '#fff3b0', BLACK, 900, 'lit', 'bright', null), S('laundry', 'Bubble & Co', 'WASH  DRY  FOLD', '#f3d33c', '#1b3c5a', SANS, 800, 'lit', 'bright', null),
  S('shoes', 'Heel & Toe', 'SHOES', '#25211e', '#f3ede2', SERIF, 700, 'lit', 'classic', null), S('shoes', 'STRIDE LAB', '', '#eceae4', '#e2401c', BLACK, 900, 'lit', 'modern', null),
  S('market', 'Verity Pantry', 'WINE  CHEESE  PROVISIONS', '#4a1d24', '#f3dfb6', SERIF, 700, 'gold', 'classic', ['#4a1d24', '#e8d8b8']), S('cafe', 'BLACKBIRD', 'ESPRESSO BAR', '#e7e4de', '#17181a', COND, 700, 'lit', 'modern', null),
  S('clothes', 'Pell Street Tailors', '', '#2b3329', '#e9dcc0', SERIF, 700, 'gold', 'classic', ['#2b3329', '#2b3329']), S('tech', 'PIXEL PAWN', 'BUY  SELL  FIX', '#3a1466', '#7dffb2', BLACK, 900, 'neon', 'bright', null),
  S('diner', 'Noodle Theory', 'RAMEN  DUMPLINGS', '#b2341f', '#fff1d6', COND, 700, 'lit', 'bright', ['#b2341f', '#b2341f']), S('bakery', 'Sugar Lantern', 'cakes', '#e9b7bd', '#5a1f35', SCRIPT, 700, 'lit', 'classic', ['#d98c98', '#f7ece9']),
  S('market_b', 'Lantern Liquors', 'BEER  WINE  ICE', '#13130f', '#ffcc33', COND, 700, 'neon', 'bright', null), S('records', 'Signal & Noise', 'RECORDS', '#23201c', '#ff9d2e', BLACK, 900, 'lit', 'classic', ['#c4581d', '#efe3cc']),
  S('fam_trattoria', 'Trattoria Fiorente', 'SINCE 1961', '#3a0f14', '#f0d9a0', SERIF, 700, 'gold', 'classic', ['#5a1219', '#efe4cf']), S('fam_marine', 'Sarto Marine Supply', 'ROPE  PAINT  FREIGHT', '#12303a', '#f0c65a', COND, 700, 'paint', 'bright', ['#12303a', '#e4dcc4']),
  S('fam_casino', 'The Gilded Gull', 'CARDS  COCKTAILS', '#0c1a14', '#ffcf5a', SERIF, 700, 'neon', 'stone', null), S('fam_brandt', 'Brandt & Sons', 'CONSTRUCTION SINCE 1948', '#d08a12', '#17150f', BLACK, 900, 'paint', 'bright', null), S('fam_vermilion', 'VERMILION', '', '#2a0508', '#ff4a3a', THIN, 400, 'neon', 'modern', null),          /* the family's own houses: never handed out by the street plan */
  /* the trades world/shops.js mixes in afterwards (mixShops), and hotels in the place of some lobbies */
  S('pharmacy', 'Greenleaf Pharmacy', 'PRESCRIPTIONS  HEALTH', '#f2f4ee', '#0f6b3c', SANS, 800, 'lit', 'bright', ['#0f6b3c', '#f2f4ee']), S('pharmacy', 'Harrow Chemist', 'DISPENSING SINCE 1921', '#12352a', '#e9dcb4', SERIF, 700, 'gold', 'classic', null), S('pharmacy', 'WELLWAY', 'PHARMACY', '#fbfbf8', '#0c8a5a', SANS, 800, 'lit', 'modern', null),
  S('gym', 'IRON ROOM', 'GYM  OPEN 24 HOURS', '#151515', '#ff6a1f', BLACK, 900, 'lit', 'modern', null), S('gym', 'Tideline Fitness', 'CLASSES  WEIGHTS  CARDIO', '#0d3b4a', '#e8f6f4', SANS, 800, 'lit', 'bright', null), S('gym', "Kessler's Boxing Club", '', '#5a1414', '#f0dcae', SERIF, 700, 'paint', 'classic', null),
  S('arcade', 'PIXEL PIER', 'ARCADE', '#1a0b3a', '#ff4fd8', BLACK, 900, 'neon', 'bright', null), S('arcade', 'Coin Comet', 'GAMES  PRIZES', '#0b1030', '#ffe14a', BLACK, 900, 'neon', 'bright', null), S('arcade', 'HIGH SCORE HALL', '', '#101014', '#4fe0ff', COND, 700, 'neon', 'modern', null),
  S('records', 'Wax Harbor', 'RECORDS  TAPES', '#e6d8b8', '#7a1f1f', SERIF, 700, 'paint', 'classic', ['#7a1f1f', '#e6d8b8']), S('records', 'Low Tide Records', 'NEW AND USED VINYL', '#102a3a', '#ffb347', COND, 700, 'lit', 'bright', null),
  S('books', 'Margin & Spine', 'BOOKSELLERS', '#5a1a22', '#f0dcae', SERIF, 700, 'gold', 'classic', ['#5a1a22', '#5a1a22']), S('barber', 'The Fade Room', 'BARBERSHOP', '#101112', '#f3f3ee', COND, 700, 'lit', 'modern', null),
  S('hotel', 'Hotel Calloway', '', '#1b2a24', '#e8d49a', SERIF, 700, 'gold', 'stone', ['#1b2a24', '#1b2a24']), S('hotel', 'The Harrow Grand', 'HOTEL', '#2a1a14', '#ecd29a', SERIF, 700, 'gold', 'stone', ['#5a1219', '#5a1219']),
  S('hotel', 'Gull & Anchor Hotel', '', '#14263a', '#f2ead6', SERIF, 700, 'lit', 'stone', ['#14263a', '#e8dfca']), S('hotel', 'THE SABLE', 'HOTEL  BAR', '#0e0e10', '#e6cf98', THIN, 400, 'lit', 'stone', null),
];
export const LOBBIES = ['One Calder Plaza', 'The Meridian Building', '400 Sable', 'Verity House', 'Harrow Tower', 'Quayside Centre', 'Kessler Building', 'Dunmore Place'];
export const FASCIA = { w: SW, h: SH };

// small cells
export const DECAL = { OPEN: 0, HOURS: 1, SALE: 2, SALE2: 3, CARDS: 4, PULL: 5, POSTER_A: 6, POSTER_B: 7, TAG_A: 8, TAG_B: 9, NEW: 10, WIFI: 11, OPEN2: 12, ATM: 13, LEASE: 14, NOTICE: 15, CROSS: 33, PLAY: 34, STRIPES: 35, VINYL: 36, GYM: 37, BREAD: 38, READS: 39, ROOMS: 40, SHUT: 41 };
const BLADE0 = 16, KINDS = ['market', 'cafe', 'bakery', 'clothes', 'tech', 'bank', 'diner', 'books', 'florist', 'barber', 'laundry', 'shoes', 'gym', 'arcade', 'pharmacy', 'records', 'hotel'];
export const bladeCell = kind => BLADE0 + Math.max(0, KINDS.indexOf(kind.replace(/_b$/, '')));

export const lin = hex => { const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
// uv rectangles inside the texture: [u0, vTop, u1, vBottom]
/* boards: sixteen rows of four from the top; past those, two more rows at the very bottom, under the small cells */
const boardAt = i => i < SCOLS * SROWS ? [(i % SCOLS) * SW, Math.floor(i / SCOLS) * SH] : [((i - SCOLS * SROWS) % SCOLS) * SW, D0 + 3 * DS + Math.floor((i - SCOLS * SROWS) / SCOLS) * SH];
export const fasciaUV = i => { const [x, y] = boardAt(i); return [(x + 2) / W, (y + 2) / H, (x + SW - 2) / W, (y + SH - 2) / H]; };
export const decalUV = i => { const c = i % DCOLS, r = Math.floor(i / DCOLS); return [(c * DS + 2) / W, (D0 + r * DS + 2) / H, ((c + 1) * DS - 2) / W, (D0 + (r + 1) * DS - 2) / H]; };

export function signTexture() {
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); }, g = mk(), m = mk();
  g.fillStyle = '#222'; g.fillRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  const fit = (c, t, size, font, weight, max) => { c.font = `${weight} ${size}px ${font}`; const w = c.measureText(t).width; if (w > max) { size *= max / w; c.font = `${weight} ${size}px ${font}`; } return Math.min(w, max); };
  const cell = (x, y, w, h, fn) => { for (const c of [g, m]) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); } fn(w, h); g.restore(); m.restore(); };
  const both = fn => { fn(g, false); fn(m, true); };

  const board = (i, s) => cell(...boardAt(i), SW, SH, (w, h) => {
    g.fillStyle = s.board; g.fillRect(0, 0, w, h); const two = s.sub && s.name.length < 16, size = h * (s.font === SCRIPT ? 0.66 : s.font === BLACK ? 0.6 : 0.68);
    let nx = w / 2, sx = 0; g.textBaseline = m.textBaseline = 'middle';
    const wn = fit(g, s.name, size, s.font, s.weight, two ? w * 0.62 : w * 0.94), font = g.font; let ws = 0, sf = '';
    if (two) { ws = fit(g, s.sub, h * 0.2, SANS, 600, w * 0.3); sf = g.font; const T = wn + 34 + ws; nx = (w - T) / 2 + wn / 2; sx = (w - T) / 2 + wn + 34; }
    g.textAlign = m.textAlign = 'center'; const y = h * 0.53;
    if (s.style === 'paint') { g.font = font; g.fillStyle = s.ink; g.fillText(s.name, nx, y); }
    else if (s.style === 'neon') {
      g.font = m.font = font; g.lineJoin = m.lineJoin = 'round'; g.save(); g.shadowColor = s.ink; g.shadowBlur = 26; g.strokeStyle = s.ink; g.lineWidth = 7; g.globalAlpha = 0.75; g.strokeText(s.name, nx, y); g.restore();
      g.strokeStyle = s.ink; g.lineWidth = 6; g.strokeText(s.name, nx, y); m.strokeStyle = '#fff'; m.lineWidth = 6; m.strokeText(s.name, nx, y); m.save(); m.filter = 'blur(9px)'; m.globalAlpha = 0.3; m.strokeText(s.name, nx, y); m.restore();
    } else {
      // raised letters: a cast shadow, the side of the letter, the face
      g.font = m.font = font; g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9; g.shadowOffsetX = 5; g.shadowOffsetY = 8; g.fillStyle = s.style === 'gold' ? '#5d4318' : '#3a3a3a'; g.fillText(s.name, nx + 2, y + 3); g.restore();
      if (s.style === 'gold') { const l = g.createLinearGradient(0, h * 0.2, 0, h * 0.85); l.addColorStop(0, '#fff3cd'); l.addColorStop(0.45, s.ink); l.addColorStop(1, '#8c6a30'); g.fillStyle = l; } else g.fillStyle = s.ink;
      g.fillText(s.name, nx, y); if (s.style === 'lit') { m.fillStyle = '#fff'; m.fillText(s.name, nx, y); m.save(); m.filter = 'blur(12px)'; m.globalAlpha = 0.16; m.fillText(s.name, nx, y); m.restore(); }
    }
    if (two) { g.font = m.font = sf; g.textAlign = m.textAlign = 'left'; g.fillStyle = s.ink; g.globalAlpha = 0.9; g.fillText(s.sub, sx, y + 2); g.globalAlpha = 1; if (s.style === 'lit' || s.style === 'neon') { m.fillStyle = '#999'; m.fillText(s.sub, sx, y + 2); } g.fillStyle = s.ink; g.globalAlpha = 0.5; g.fillRect(sx - 18, h * 0.28, 2, h * 0.5); g.globalAlpha = 1; }
  });
  SHOPS.forEach((s, i) => board(i, s));
  LOBBIES.forEach((n, i) => board(SHOPS.length + i, { name: n, sub: '', board: ['#17191a', '#2a2622', '#1d2226', '#30302e'][i % 4], ink: ['#e8d9b0', '#f2f2ee'][i % 2], font: i % 3 ? SERIF : SANS, weight: 600, style: i % 2 ? 'lit' : 'gold' }));

  // ---- small cells ----
  const small = (i, fn) => cell((i % DCOLS) * DS, D0 + Math.floor(i / DCOLS) * DS, DS, DS, fn), txt = (c, t, x, y, size, font, weight, color, max = 236) => { c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, t, size, font, weight, max); c.fillStyle = color; c.fillText(t, x, y); };
  const neon = (i, a, b, t) => small(i, (w, h) => { g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, w, h); both((c, mask) => { c.lineWidth = 7; c.strokeStyle = mask ? '#fff' : b; c.beginPath(); c.roundRect(14, 62, w - 28, h - 124, 40); c.stroke(); c.font = `700 84px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = mask ? '#fff' : a; c.strokeText(t, w / 2, h / 2 + 4, w - 60); }); });
  neon(DECAL.OPEN, '#ff3b2f', '#3aa0ff', 'OPEN'); neon(DECAL.OPEN2, '#4dff9a', '#ff5bd0', 'OPEN');
  small(DECAL.HOURS, (w, h) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); txt(g, 'HOURS', w / 2, 34, 34, SANS, 800, '#1c1c1c'); ['Mon - Thu   8 to 9', 'Friday   8 to 11', 'Saturday   9 to 11', 'Sunday   10 to 6'].forEach((t, k) => txt(g, t, w / 2, 84 + k * 38, 25, SANS, 500, '#2a2a2a')); });
  small(DECAL.SALE, (w, h) => { g.fillStyle = '#d81f26'; g.fillRect(0, 0, w, h); txt(g, 'SALE', w / 2, 92, 96, BLACK, 900, '#fff'); txt(g, 'up to half off', w / 2, 176, 34, SANS, 700, '#ffe2a8'); txt(g, 'everything must go', w / 2, 216, 24, SANS, 500, '#fff'); });
  small(DECAL.SALE2, (w, h) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); txt(g, '30%', w / 2, 96, 116, BLACK, 900, '#121212'); txt(g, 'OFF THIS WEEK', w / 2, 190, 34, SANS, 800, '#121212'); });
  small(DECAL.CARDS, (w, h) => { g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, w, h); ['#28509a', '#c74a1e', '#2d8a57', '#6b3fa0'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.roundRect(22 + (k % 2) * 110, 34 + Math.floor(k / 2) * 84, 98, 64, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(30 + (k % 2) * 110, 78 + Math.floor(k / 2) * 84, 46, 8); }); txt(g, 'CARDS WELCOME', w / 2, 224, 24, SANS, 700, '#222'); });
  small(DECAL.PULL, (w, h) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); txt(g, 'PULL', w / 2, h / 2, 92, SANS, 700, '#f4f4f0'); });
  small(DECAL.POSTER_A, (w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#24407a'); l.addColorStop(1, '#e2703a'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe7b8'; g.beginPath(); g.arc(w * 0.68, h * 0.36, 46, 0, 7); g.fill(); txt(g, 'HARBOR', w / 2, 170, 50, BLACK, 900, '#fff'); txt(g, 'SUMMER CONCERTS', w / 2, 212, 24, SANS, 700, '#fff'); });
  small(DECAL.POSTER_B, (w, h) => { g.fillStyle = '#f1ede2'; g.fillRect(0, 0, w, h); txt(g, 'LOST', w / 2, 40, 54, BLACK, 900, '#b11f1f'); g.fillStyle = '#54483a'; g.beginPath(); g.ellipse(w / 2, 128, 54, 40, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(w / 2 - 50, 110); g.lineTo(w / 2 - 44, 66); g.lineTo(w / 2 - 14, 92); g.moveTo(w / 2 + 50, 110); g.lineTo(w / 2 + 44, 66); g.lineTo(w / 2 + 14, 92); g.fill(); txt(g, 'grey cat, answers to Biscuit', w / 2, 200, 22, SANS, 600, '#222'); txt(g, 'reward', w / 2, 230, 24, SANS, 700, '#222'); });
  const tag = (i, bg, c1, c2, t) => small(i, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.rotate(-0.13); g.font = `900 88px ${SCRIPT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = c2; g.strokeText(t, 0, 0, 230); g.fillStyle = c1; g.fillText(t, 0, 0, 230); g.restore(); });
  tag(DECAL.TAG_A, '#77797a', '#ff5ea8', '#1b1b22', 'KESK'); tag(DECAL.TAG_B, '#77797a', '#7be0ff', '#20303f', 'rook 7');
  small(DECAL.NEW, (w, h) => { g.fillStyle = '#f6f4ef'; g.fillRect(0, 0, w, h); txt(g, 'NEW', w / 2, 88, 84, THIN, 400, '#111'); txt(g, 'season is here', w / 2, 160, 34, SERIF, 400, '#333'); });
  small(DECAL.WIFI, (w, h) => { g.fillStyle = '#20302a'; g.fillRect(0, 0, w, h); txt(g, 'free wifi', w / 2, 100, 56, SCRIPT, 700, '#f3ecd8'); txt(g, 'come in, sit down', w / 2, 170, 26, SERIF, 400, '#f3ecd8'); });
  small(DECAL.ATM, (w, h) => { g.fillStyle = '#0c3f8a'; g.fillRect(0, 0, w, h); m.fillStyle = '#777'; m.fillRect(0, 0, w, h); txt(g, 'ATM', w / 2, h / 2, 108, BLACK, 900, '#fff'); });
  small(DECAL.LEASE, (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#c21d1d'; g.fillRect(0, 0, w, 108); txt(g, 'FOR LEASE', w / 2, 56, 50, BLACK, 900, '#fff'); txt(g, 'Harrow Property', w / 2, 160, 34, SANS, 700, '#222'); txt(g, 'ask next door', w / 2, 206, 26, SANS, 500, '#444'); });
  small(DECAL.SHUT, (w, h) => { g.fillStyle = '#b3201c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(12, 12, w - 24, 6); g.fillRect(12, h - 18, w - 24, 6); txt(g, 'CLOSED', w / 2, 104, 62, BLACK, 900, '#fff'); txt(g, 'sorry, come back soon', w / 2, 176, 24, SANS, 600, '#ffe9e4'); });
  small(DECAL.NOTICE, (w, h) => { g.fillStyle = '#efece3'; g.fillRect(0, 0, w, h); txt(g, 'BACK IN', w / 2, 80, 52, SANS, 800, '#23313d'); txt(g, '10 MIN', w / 2, 150, 66, SANS, 800, '#23313d'); });

  // what the newer trades put in their windows
  small(DECAL.CROSS, (w, h) => { g.fillStyle = '#f4f6f2'; g.fillRect(0, 0, w, h); both((c, mask) => { c.fillStyle = mask ? '#fff' : '#12a05a'; c.fillRect(98, 34, 60, 188); c.fillRect(34, 98, 188, 60); }); });
  neon(DECAL.PLAY, '#ffe14a', '#ff4fd8', 'PLAY'); neon(DECAL.ROOMS, '#ffb347', '#ff6a5a', 'ROOMS');
  small(DECAL.STRIPES, (w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); for (let k = -2; k < 8; k++) { g.fillStyle = k % 2 ? '#b3202a' : '#1f3f8a'; g.beginPath(); g.moveTo(k * 44, 0); g.lineTo(k * 44 + 22, 0); g.lineTo(k * 44 + 22 + 96, h); g.lineTo(k * 44 + 96, h); g.fill(); } });
  small(DECAL.VINYL, (w, h) => { g.fillStyle = '#e8b93a'; g.fillRect(0, 0, w, h); g.fillStyle = '#141414'; g.beginPath(); g.arc(w / 2, 104, 78, 0, 7); g.fill(); g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; for (const r of [40, 52, 64]) { g.beginPath(); g.arc(w / 2, 104, r, 0, 7); g.stroke(); } g.fillStyle = '#c8321e'; g.beginPath(); g.arc(w / 2, 104, 26, 0, 7); g.fill(); g.fillStyle = '#e8b93a'; g.beginPath(); g.arc(w / 2, 104, 5, 0, 7); g.fill(); txt(g, 'WE BUY RECORDS', w / 2, 216, 28, BLACK, 900, '#141414'); });
  small(DECAL.GYM, (w, h) => { g.fillStyle = '#161616'; g.fillRect(0, 0, w, h); txt(g, 'FIRST', w / 2, 52, 58, BLACK, 900, '#ff6a1f'); txt(g, 'WEEK', w / 2, 116, 66, BLACK, 900, '#ffffff'); txt(g, 'FREE', w / 2, 184, 74, BLACK, 900, '#ff6a1f'); txt(g, 'ask inside', w / 2, 234, 22, SANS, 500, '#ddd'); });
  small(DECAL.BREAD, (w, h) => { g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8752e'; g.beginPath(); g.ellipse(w / 2, 96, 86, 46, 0, 0, 7); g.fill(); g.strokeStyle = '#7a4a1c'; g.lineWidth = 6; for (const k of [-40, 0, 40]) { g.beginPath(); g.moveTo(w / 2 + k - 12, 66); g.lineTo(w / 2 + k + 12, 126); g.stroke(); } txt(g, 'fresh today', w / 2, 190, 44, SCRIPT, 700, '#5a3212'); });
  small(DECAL.READS, (w, h) => { g.fillStyle = '#20302a'; g.fillRect(0, 0, w, h); txt(g, 'BOOK CLUB', w / 2, 64, 40, SERIF, 700, '#f2e6c6'); txt(g, 'thursdays at seven', w / 2, 122, 26, SERIF, 400, '#f2e6c6'); txt(g, 'all welcome', w / 2, 180, 40, SCRIPT, 700, '#e8c56a'); });

  // hanging signs: one drawing per trade
  const icon = {
    market: c => { c.beginPath(); c.arc(128, 142, 50, 0, 7); c.fill(); c.fillRect(124, 66, 8, 34); c.beginPath(); c.ellipse(152, 80, 24, 11, -0.5, 0, 7); c.fill(); }, cafe: c => { c.beginPath(); c.roundRect(76, 104, 88, 74, [6, 6, 34, 34]); c.fill(); c.lineWidth = 12; c.beginPath(); c.arc(168, 132, 20, -1.4, 1.5); c.stroke(); c.lineWidth = 7; for (const x of [100, 122, 144]) { c.beginPath(); c.moveTo(x, 92); c.quadraticCurveTo(x - 12, 78, x, 66); c.stroke(); } },
    bakery: c => { c.beginPath(); c.ellipse(128, 132, 66, 34, -0.35, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 7; for (const k of [-30, 0, 30]) { c.beginPath(); c.moveTo(120 + k, 108 - k * 0.3); c.lineTo(140 + k, 150 - k * 0.3); c.stroke(); } c.globalCompositeOperation = 'source-over'; }, clothes: c => { c.beginPath(); c.moveTo(96, 74); c.lineTo(160, 74); c.lineTo(200, 104); c.lineTo(180, 130); c.lineTo(164, 120); c.lineTo(164, 186); c.lineTo(92, 186); c.lineTo(92, 120); c.lineTo(76, 130); c.lineTo(56, 104); c.fill(); },
    tech: c => { c.beginPath(); c.roundRect(94, 62, 68, 130, 12); c.fill(); }, bank: c => { c.beginPath(); c.moveTo(58, 104); c.lineTo(128, 62); c.lineTo(198, 104); c.fill(); for (const x of [72, 104, 136, 168]) c.fillRect(x, 112, 16, 56); c.fillRect(60, 174, 136, 14); }, diner: c => { c.beginPath(); c.arc(128, 128, 44, 0, 7); c.fill(); c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 60, 0, 7); c.stroke(); c.fillRect(48, 74, 7, 112); c.fillRect(200, 74, 9, 112); },
    books: c => { c.beginPath(); c.moveTo(56, 88); c.quadraticCurveTo(96, 74, 124, 96); c.lineTo(124, 182); c.quadraticCurveTo(96, 162, 56, 174); c.fill(); c.beginPath(); c.moveTo(200, 88); c.quadraticCurveTo(160, 74, 132, 96); c.lineTo(132, 182); c.quadraticCurveTo(160, 162, 200, 174); c.fill(); }, florist: c => { for (let k = 0; k < 6; k++) { const a = k * 1.047; c.beginPath(); c.arc(128 + Math.cos(a) * 28, 108 + Math.sin(a) * 28, 19, 0, 7); c.fill(); } c.fillRect(124, 130, 8, 66); },
    barber: c => { c.lineWidth = 11; c.beginPath(); c.moveTo(84, 66); c.lineTo(160, 160); c.moveTo(172, 66); c.lineTo(96, 160); c.stroke(); for (const x of [88, 168]) { c.beginPath(); c.arc(x, 174, 17, 0, 7); c.stroke(); } }, laundry: c => { c.lineWidth = 11; c.beginPath(); c.roundRect(76, 66, 104, 124, 12); c.stroke(); c.beginPath(); c.arc(128, 136, 32, 0, 7); c.stroke(); c.fillRect(90, 80, 22, 9); }, shoes: c => { c.beginPath(); c.moveTo(62, 100); c.lineTo(104, 100); c.quadraticCurveTo(124, 134, 178, 140); c.quadraticCurveTo(204, 146, 202, 168); c.lineTo(62, 168); c.fill(); },
    gym: c => { c.fillRect(70, 118, 116, 20); for (const x of [48, 70, 170, 192]) c.fillRect(x, x === 48 || x === 192 ? 96 : 80, 18, x === 48 || x === 192 ? 64 : 96); }, arcade: c => { c.beginPath(); c.roundRect(64, 150, 128, 40, 10); c.fill(); c.fillRect(120, 92, 16, 62); c.beginPath(); c.arc(128, 84, 26, 0, 7); c.fill(); c.beginPath(); c.arc(168, 142, 11, 0, 7); c.fill(); },
    pharmacy: c => { c.fillRect(104, 62, 48, 132); c.fillRect(62, 104, 132, 48); }, records: c => { c.beginPath(); c.arc(128, 128, 70, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(128, 128, 24, 0, 7); c.fill(); c.lineWidth = 3; for (const r of [40, 52]) { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } c.globalCompositeOperation = 'source-over'; c.beginPath(); c.arc(128, 128, 7, 0, 7); c.fill(); },
    hotel: c => { c.beginPath(); c.arc(128, 150, 62, Math.PI, 0); c.fill(); c.fillRect(56, 156, 144, 14); c.fillRect(122, 72, 12, 18); c.beginPath(); c.arc(128, 70, 10, 0, 7); c.fill(); },
  }, bg = { gym: '#1a1a1a', arcade: '#2a0f5a', pharmacy: '#0f6b3c', records: '#2a1f1a', hotel: '#3a1418', market: '#1f5c38', cafe: '#201a17', bakery: '#6d4020', clothes: '#141416', tech: '#0b1a2e', bank: '#22304a', diner: '#8f1414', books: '#1f3d36', florist: '#5b7a5e', barber: '#14233b', laundry: '#1f7fae', shoes: '#2a2522' };
  KINDS.forEach((k, i) => small(BLADE0 + i, (w, h) => { g.fillStyle = bg[k]; g.fillRect(0, 0, w, h); const t = document.createElement('canvas'); t.width = t.height = 256; const c = t.getContext('2d'); c.fillStyle = c.strokeStyle = '#f4ead2'; icon[k](c); g.drawImage(t, 0, 0); g.strokeStyle = '#f4ead2'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); m.globalAlpha = 0.5; m.drawImage(t, 0, 0); m.globalAlpha = 1; }));

  const a = g.getImageData(0, 0, W, H).data, b = m.getImageData(0, 0, W, H).data, out = new Uint8Array(a.buffer.slice(0)); for (let i = 0; i < W * H; i++) out[i * 4 + 3] = b[i * 4];
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = false; t.needsUpdate = true; return t;
}
