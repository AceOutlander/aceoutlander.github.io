// Drawing helpers shared by every app on the phone. H is the screen (the Hark object: canvas, pointer, scrolling, taps).
import { SW, SH } from './hark.js';
export { SW, SH };
export const C = { bg: '#0c0d11', card: '#16181f', card2: '#1d2029', line: '#272a34', text: '#ece8df', dim: '#8d919d', accent: '#ff5a3c', teal: '#35c9b3', gold: '#e9b24a', red: '#e0453a', green: '#58c27a', blue: '#6fa8dc' };
export const TOP = 150, BOT = SH - 46, PAD = 18, W = SW - PAD * 2;
export const money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
// the same, short enough for a tight spot: $1.25M, $3.4B, $1.00T
export const short = n => { const a = Math.abs(n), s = n < 0 ? '−$' : '$'; for (const [v, u] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M']]) if (a >= v) { const q = a / v, d = q >= 100 ? 1 : q >= 10 ? 10 : 100; return s + (Math.floor(q * d + 1e-6) / d).toFixed(d === 1 ? 0 : d === 10 ? 1 : 2) + u; } return money(n); };
export const vis = (y, h) => y + h > TOP - 20 && y < BOT + 20;

export function card(H, y, h, col = C.card, x = PAD, w = W, r = 22) { H.rr(x, y, w, h, r); H.g.fillStyle = col; H.g.fill(); }
export function head(H, text, y) { H.font(22, 700); H.g.fillStyle = C.dim; H.g.fillText(text.toUpperCase(), PAD + 8, y + 22); return y + 40; }
// wrapped text; returns the y below it
export function para(H, text, x, y, px = 26, weight = 400, col = C.text, width = W - 44, lh = Math.round(px * 1.36)) {
  const lines = H.wrap(String(text), px, weight, width), g = H.g; H.font(px, weight); g.fillStyle = col;
  for (let i = 0; i < lines.length; i++) { const ly = y + px + i * lh; if (ly > TOP - 40 && ly < SH) g.fillText(lines[i], x, ly); }
  return y + lines.length * lh;
}
export function lines(H, text, px, weight, width) { return H.wrap(String(text), px, weight, width).length; }
export function btn(H, x, y, w, h, text, bg, fg, fn, px = 25) {
  const g = H.g; H.rr(x, y, w, h, Math.min(22, h / 2)); g.fillStyle = bg; g.fill(); H.font(px, 700); g.fillStyle = fg; g.textAlign = 'center'; g.fillText(text, x + w / 2, y + h / 2 + px * 0.35, w - 16); g.textAlign = 'left'; if (fn) H.hit(x, y, w, h, fn);
}
// a row of choices; returns the y below
export function chips(H, y, list, cur, fn, x0 = PAD) {
  const g = H.g; let x = x0; H.font(22, 600);
  for (const [id, label] of list) { const w = g.measureText(label).width + 36; if (x + w > SW - PAD) { x = x0; y += 56; } H.rr(x, y, w, 46, 23); g.fillStyle = id === cur ? C.text : C.card2; g.fill(); g.fillStyle = id === cur ? C.bg : C.text; H.font(22, 600); g.fillText(label, x + 18, y + 31); H.hit(x, y - 4, w, 54, () => fn(id)); x += w + 10; }
  return y + 60;
}
// a list row with a title, a line under it and something on the right
export function row(H, y, title, sub, right, fn, o = {}) {
  const g = H.g, h = o.h || (sub ? 92 : 70); if (vis(y, h)) {
    card(H, y, h, o.bg || C.card); let x = PAD + 22; if (o.dot) { g.fillStyle = o.dot; g.beginPath(); g.arc(x + 12, y + h / 2, 12, 0, 7); g.fill(); x += 40; }
    H.font(27, 700); g.fillStyle = o.col || C.text; g.fillText(title, x, y + (sub ? 40 : 45), SW - x - PAD - (right ? 170 : 30)); if (sub) { H.font(21, 400); g.fillStyle = C.dim; g.fillText(sub, x, y + 70, SW - x - PAD - (right ? 170 : 30)); }
    if (right) { H.font(o.rpx || 24, 700); g.fillStyle = o.rcol || C.dim; g.textAlign = 'right'; g.fillText(right, SW - PAD - 22, y + h / 2 + 9); g.textAlign = 'left'; }
    if (fn) H.hit(PAD, y, W, h, fn);
  }
  return h + 12;
}
// the bottom strip that stays put while the page scrolls; returns its top
export function foot(H, h) { const g = H.g, y = BOT - h; g.fillStyle = C.bg; g.fillRect(0, y, SW, h); g.fillStyle = C.line; g.fillRect(0, y, SW, 1); H.hit(0, y, SW, h, () => {}); return y; }
export function end(H, os, y, y0, footH = 0) { H.max[os.key] = Math.max(0, y - y0 + 30 + footH - (BOT - TOP)); }
export function start(H, os) { return TOP + 16 - (H.sc[os.key] || 0); }
export function bubble(H, y, text, me, from) {
  const g = H.g, w = W - 110, ls = H.wrap(text, 26, 400, w - 44), tw = Math.min(w, Math.max(...ls.map(l => { H.font(26, 400); return g.measureText(l).width; })) + 44), h = ls.length * 35 + 26 + (from ? 28 : 0), x = me ? SW - PAD - tw : PAD;
  if (vis(y, h)) { H.rr(x, y, tw, h, 22); g.fillStyle = me ? '#2b5fd9' : C.card2; g.fill(); let ty = y + 16; if (from) { H.font(19, 700); g.fillStyle = C.gold; g.fillText(from, x + 22, ty + 16); ty += 28; } H.font(26, 400); g.fillStyle = me ? '#fff' : C.text; ls.forEach((l, i) => g.fillText(l, x + 22, ty + 24 + i * 35)); }
  return h + 12;
}
// an app's badge: rounded square with a simple mark drawn in white
export function icon(H, id, col, x, y, s) {
  const g = H.g; H.rr(x, y, s, s, s * 0.26); g.fillStyle = col; g.fill(); const cx = x + s / 2, cy = y + s / 2, u = s / 100; g.save(); g.translate(cx, cy); g.scale(u, u);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; const L = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }, O = (x0, y0, r, f) => { g.beginPath(); g.arc(x0, y0, r, 0, 7); f ? g.fill() : g.stroke(); };
  switch (id) {
    case 'hark': O(-22, 0, 7, 1); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-22, 0, 18 + i * 13, -0.9, 0.9); g.stroke(); } break;
    case 'pings': g.beginPath(); g.roundRect(-28, -22, 56, 38, 12); g.stroke(); L(-12, 16, -18, 30, -2, 16); break;
    case 'dial': g.beginPath(); g.moveTo(-22, -26); g.quadraticCurveTo(-30, 0, -6, 12); g.quadraticCurveTo(10, 30, 26, 20); g.stroke(); O(-22, -26, 5, 1); O(26, 20, 5, 1); break;
    case 'lens': g.beginPath(); g.roundRect(-30, -20, 60, 42, 10); g.stroke(); O(0, 2, 11); L(-12, -20, -8, -28, 8, -28, 12, -20); break;
    case 'roll': g.beginPath(); g.roundRect(-28, -24, 56, 48, 8); g.stroke(); L(-28, 14, -10, -4, 4, 10, 12, 2, 28, 16); O(12, -10, 4, 1); break;
    case 'beam': O(0, 0, 9, 1); g.beginPath(); g.arc(0, 0, 22, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(0, 0, 22, Math.PI - 0.8, Math.PI + 0.8); g.stroke(); g.beginPath(); g.arc(0, 0, 34, -0.7, 0.7); g.stroke(); g.beginPath(); g.arc(0, 0, 34, Math.PI - 0.7, Math.PI + 0.7); g.stroke(); break;
    case 'map': O(0, -8, 14); L(-10, 4, 0, 28, 10, 4); O(0, -8, 4, 1); break;
    case 'calder': L(-28, -8, 0, -26, 28, -8); L(-22, -4, -22, 18); L(-8, -4, -8, 18); L(8, -4, 8, 18); L(22, -4, 22, 18); L(-30, 24, 30, 24); break;
    case 'spons': L(-26, 10, -8, -8, 4, 4, 26, -18); L(12, -18, 26, -18, 26, -4); L(-26, 26, 26, 26); break;
    case 'crew': O(-11, -10, 10); O(14, -7, 8); g.beginPath(); g.arc(-11, 24, 19, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(17, 24, 15, Math.PI * 1.25, 0); g.stroke(); break;
    case 'wire': g.beginPath(); g.roundRect(-28, -24, 56, 48, 6); g.stroke(); L(-18, -10, 18, -10); L(-18, 2, 18, 2); L(-18, 14, 4, 14); break;
    case 'spin': O(0, 0, 28); O(0, 0, 8, 1); g.beginPath(); g.arc(0, 0, 18, -1.2, -0.3); g.stroke(); break;
    case 'jot': L(-20, -26, 20, -26, 20, 26, -20, 26, -20, -26); L(-10, -10, 10, -10); L(-10, 2, 10, 2); L(-10, 14, 2, 14); break;
    case 'skies': O(-8, -6, 12); g.beginPath(); g.moveTo(-18, 20); g.quadraticCurveTo(-30, 20, -28, 8); g.quadraticCurveTo(-24, -2, -12, 2); g.quadraticCurveTo(0, -14, 14, 0); g.quadraticCurveTo(30, 0, 28, 12); g.quadraticCurveTo(28, 20, 18, 20); g.closePath(); g.fillStyle = '#fff'; g.fill(); break;
    case 'record': L(-16, -26, 16, -26, 16, -6); g.beginPath(); g.arc(0, -6, 16, 0, Math.PI); g.stroke(); L(-16, -6, -16, -26); L(0, 10, 0, 22); L(-14, 26, 14, 26); break;
    case 'swoon': g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-40, -4, -18, -32, 0, -10); g.bezierCurveTo(18, -32, 40, -4, 0, 24); g.fill(); break;
    case 'rise': for (let i = 0; i < 4; i++) g.fillRect(-22 + i * 5, 14 - i * 14, 44 - i * 10, 11); break;
    case 'storm': L(-26, -6, -10, -18, 0, -6, 10, -18, 26, -6); O(0, 18, 9, 1); break;
    case 'set': O(0, 0, 10); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L(Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 29, Math.sin(a) * 29); } break;
    default: O(0, 0, 18);
  }
  g.restore(); g.lineCap = 'butt';
}
