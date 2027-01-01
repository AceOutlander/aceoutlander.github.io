// The big screens of the city as television. Every headline becomes a card: the outlet, the words, and the picture a
// witness really took of it (until that arrives, a street map with a pin). A new story cuts in on all screens at once;
// afterwards the last two stories run between the advertisements, over a ticker that never stops.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

const W = 1024, CH = 400, TH = 64, ROWS = 3, H = 1024, F = '"Helvetica Neue", Arial, sans-serif';
const LOOK = { 'LOW TIDE': ['#08090a', '#f4f6f2', '#d8ff3e'], 'MERIDIAN 7': ['#0d2a52', '#e7ecf5', '#f0b429'], 'THE HARROW LEDGER': ['#1b1b1d', '#f2efe6', '#b23a2e'], CITYWIRE: ['#123c39', '#e9f5f1', '#37c8a8'], 'QUAY RADIO 98.2': ['#3a1c4a', '#f5eaf8', '#ff8a5c'] };
export const NEWS_H = H, NEWS_CARD = CH, NEWS_TICK = TH, NEWS_ROWS = ROWS;

export class Broadcast {
  // made before the street furniture, whose screens read it
  static screen() { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { tex: t, g: c.getContext('2d'), count: uniform(0), cut: uniform(-1) }; }
  constructor(app) {
    this.app = app; this.scr = app.propGfx.news; this.cards = [null, null]; this.next = 0; this.cutT = 0; this.dirty = false; this.wait = 0; this.live = null; app.news.on(i => this.story(i)); this._ticker();
  }
  // the remote control at home: the other of the last two stories, big on every screen for a while
  skip() { if (this.live) return false; const n = this.cards[1] ? 1 : this.cards[0] ? 0 : -1; if (n < 0) return false; const now = this.cutT > 0 ? this.cutTo : -1; this.cutTo = this.cards[1] && now === 1 ? 0 : this.cards[1] && now === 0 ? 1 : n; this.cutT = 20; this.arm = 0; this.scr.cut.value = this.cutTo; return true; }
  story(item) {
    if (this.live && this.live.on) { this.tickDirty = true; return; }
    const big = !!item.ev, slot = this.next; if (!big && this.cutT > 0) return; this.next ^= 1; this.cards[slot] = { item, img: item.ev?.snapshot || null, big }; this.todo = [() => this._card(slot), () => this._ticker()]; if (big) { this.cutTo = slot; this.cutT = 26; this.arm = 0.4; }
  }
  // the picture arrives a moment after the words
  attach(ev, img) { this.app.progress?.picture(ev, img); for (let i = 0; i < 2; i++) { const c = this.cards[i]; if (c && c.item.ev === ev) { c.img = img; this._card(i); this.dirty = true; } } }
  // a live programme (a press conference): the same card again and again with a fresh picture
  show(live) { this.live = live; if (!live) { this.cutT = 0; return; } const slot = 0; this.cards[slot] = { item: { hack: live.hack, sub: live.sub, text: live.text, outlet: live.outlet || 'MERIDIAN 7', tone: 'live' }, img: live.img || null, big: true, live: true }; this._card(slot); this.dirty = true; this.cutTo = slot; this.cutT = 9; this.next = 1; }

  _wrap(g, text, max, lines) { const out = []; let l = ''; for (const w of text.split(' ')) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } out.push(l); return out.length <= lines ? out : null; }
  _map(g, x, y, w, h, ev) {
    const cx = ev?.x ?? 0, cz = ev?.z ?? 0, k = 0.92; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#c9ccc4'; g.fillRect(x, y, w, h); g.fillStyle = '#eceee8'; const px = v => x + w * 0.5 + (v - cx) * k, pz = v => y + h * 0.42 + (v - cz) * k;
    for (const b of this.app.buildings.list) { const X = px(b.x), Y = pz(b.z); if (X < x - 60 || X > x + w + 60 || Y < y - 60 || Y > y + h + 60) continue; g.fillRect(X - b.w * k / 2, Y - b.d * k / 2, b.w * k, b.d * k); }
    const X = px(cx), Y = pz(cz); g.fillStyle = 'rgba(214,40,40,.22)'; g.beginPath(); g.arc(X, Y, 58, 0, 7); g.fill(); g.fillStyle = '#d62828'; g.beginPath(); g.arc(X, Y - 26, 17, 0, 7); g.fill(); g.beginPath(); g.moveTo(X - 14, Y - 17); g.lineTo(X + 14, Y - 17); g.lineTo(X, Y + 6); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y - 26, 6.5, 0, 7); g.fill(); g.restore();
  }
  _card(i) {
    if (this.cards[i].item.hack) return this._hack(i, this.cards[i].item);
    const c = this.cards[i], g = this.scr.g, y0 = i * CH, it = c.item, [ink, paper, hot] = LOOK[it.outlet] || LOOK.CITYWIRE, bad = it.tone === 'bad', pw = 470, h = CH; g.save(); g.beginPath(); g.rect(0, y0, W, h); g.clip(); g.translate(0, y0); g.fillStyle = ink; g.fillRect(0, 0, W, h);
    if (c.img) { const s = Math.max((W - pw + 60) / c.img.width, h / c.img.height), w2 = c.img.width * s, h2 = c.img.height * s; g.drawImage(c.img, W - w2 + (w2 - (W - pw + 60)) / 2, (h - h2) / 2, w2, h2); } else if (it.ev) this._map(g, pw - 60, 0, W - pw + 60, h, it.ev); else { g.fillStyle = hot; g.globalAlpha = 0.16; for (let n = 0; n < 7; n++) { g.beginPath(); g.moveTo(pw + n * 110, h); g.lineTo(pw + n * 110 + 60, h); g.lineTo(pw + n * 110 + 260, 0); g.lineTo(pw + n * 110 + 200, 0); g.fill(); } g.globalAlpha = 1; }
    g.fillStyle = ink; g.beginPath(); g.moveTo(0, 0); g.lineTo(pw + 40, 0); g.lineTo(pw - 30, h); g.lineTo(0, h); g.fill(); g.fillStyle = hot; g.beginPath(); g.moveTo(pw + 40, 0); g.lineTo(pw + 50, 0); g.lineTo(pw - 20, h); g.lineTo(pw - 30, h); g.fill();
    g.textBaseline = 'alphabetic'; g.fillStyle = paper; g.font = `800 25px ${F}`; g.fillText(it.outlet, 34, 48); const tag = c.live ? 'LIVE' : c.big ? (bad ? 'BREAKING' : 'JUST IN') : 'TODAY'; g.font = `800 22px ${F}`; const tw = g.measureText(tag).width; g.fillStyle = c.live || bad ? '#d62828' : hot; g.fillRect(34, 68, tw + 24, 34); g.fillStyle = c.live || bad ? '#fff' : '#14161a'; g.fillText(tag, 46, 93);
    g.fillStyle = paper; let size = 46, L; do { g.font = `700 ${size}px ${F}`; L = this._wrap(g, it.text, pw - 62, Math.floor(222 / (size * 1.12))); size -= 2; } while (!L && size > 18); size += 2; (L || [it.text]).forEach((l, n) => g.fillText(l, 34, 146 + n * size * 1.12)); g.restore();
  }
  // the Conductor's: five copper lines, five notes, and what she has to say
  _hack(i, it) {
    const g = this.scr.g, y0 = i * CH; g.save(); g.beginPath(); g.rect(0, y0, W, CH); g.clip(); g.translate(0, y0); g.fillStyle = '#0b0709'; g.fillRect(0, 0, W, CH); g.strokeStyle = '#d9752f'; g.lineWidth = 3; const wv = (x, k) => 74 + k * 17 + Math.sin(x * 0.012) * 12; for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = 0; x <= W; x += 16) x ? g.lineTo(x, wv(x, k)) : g.moveTo(x, wv(x, k)); g.stroke(); }
    g.fillStyle = '#ffb27a'; for (const [x, k, l] of [[250, 2.5, 1], [390, 1, 1], [470, 1.5, 1], [610, 3, 1], [750, 2.5, 0]]) { const y = wv(x, k); g.beginPath(); g.ellipse(x, y, 14, 10, -0.35, 0, 7); g.fill(); g.fillRect(x + 11, y - 58, 4, 56); if (l === 0) g.fillRect(x + 26, y - 4, 7, 7); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; let s = 66, L; if (it.text) { do { g.font = `700 ${s}px Georgia, 'Times New Roman', serif`; s -= 3; } while (g.measureText(it.text).width > W - 90 && s > 26); g.fillStyle = '#fff2e4'; g.fillText(it.text, W / 2, 262); } s = 32; if (it.sub) { do { g.font = `400 ${s}px Georgia, 'Times New Roman', serif`; L = this._wrap(g, it.sub, W - 120, 2); s -= 2; } while (!L && s > 16); g.fillStyle = '#e2b795'; (L || [it.sub]).forEach((l, n) => g.fillText(l, W / 2, 316 + n * 38)); } g.textAlign = 'left'; g.restore();
  }
  // one line of text laid over three rows of the picture, read as an endless band
  _ticker() {
    const g = this.scr.g, y0 = CH * 2, app = this.app, list = app.news.items.slice(-5).reverse().map(i => i.text); if (!list.length) list.push('Clear skies over Harrow Bay', 'Ferries running on time'); const r = app.rep; list.push(`Vanguard approval ${Math.round(r.love)} percent`); g.fillStyle = '#0b0d11'; g.fillRect(0, y0, W, TH * ROWS); g.font = `600 33px ${F}`; g.textBaseline = 'middle';
    const total = W * ROWS, parts = []; let x = 24; for (let n = 0; x < total - 60; n++) { const t = list[n % list.length], w = g.measureText(t).width; if (x + w > total - 30) { if (n > list.length) break; } parts.push([t, x]); x += w + 64; if (n > 30) break; }
    const spare = Math.max(0, total - x) / parts.length; parts.forEach((p, n) => { p[1] += spare * n; });
    for (let row = 0; row < ROWS; row++) { g.save(); g.beginPath(); g.rect(0, y0 + row * TH, W, TH); g.clip(); for (const [t, X] of parts) { g.fillStyle = '#d62828'; g.fillRect(X - row * W - 30, y0 + row * TH + TH / 2 - 6, 12, 12); g.fillStyle = '#e8eaee'; g.fillText(t, X - row * W, y0 + row * TH + TH / 2 + 2); } g.restore(); }
  }
  update(dt) {
    if (this.todo?.length && !(this.app.collapse?.fresh > 0)) { this.todo.shift()(); this.dirty = true; }          /* one drawing in a step, never in the same one the thing happened in */
    this.wait -= dt; if (this.arm > 0 && (this.arm -= dt) <= 0) this.scr.cut.value = this.cutTo; if (this.live && this.cutTo !== undefined) this.scr.cut.value = this.cutTo;
    if (this.cutT > 0 && (this.cutT -= dt) <= 0 && !this.live) this.scr.cut.value = -1;
    if (this.dirty && this.wait <= 0) { this.dirty = false; this.wait = 0.5; this.scr.count.value = this.cards[1] ? 2 : this.cards[0] ? 1 : 0; this.scr.tex.needsUpdate = true; }
  }
}
