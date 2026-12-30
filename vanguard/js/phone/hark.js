// HARK: the social app on Vanguard's phone, drawn on a canvas that becomes the phone's screen.
// An invented app: its name, mark, colours and layout are this game's own.
import { DISTRICTS } from '../world/city.js';
import { drawFamily, mapFamily } from './family.js';
export const SW = 640, SH = 1376;
const C = { bg: '#0c0d11', card: '#16181f', card2: '#1d2029', line: '#272a34', text: '#ece8df', dim: '#8d919d', accent: '#ff5a3c', teal: '#35c9b3', gold: '#e9b24a', red: '#e0453a', green: '#58c27a' };
const F = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';
const TOP = 150, BOTTOM = SH - 124, PAD = 18;
const TABS = [['feed', 'Feed'], ['trend', 'Trending'], ['calls', 'Calls'], ['map', 'Map'], ['me', 'Me']], TABS6 = [...TABS.slice(0, 4), ['family', 'Family'], TABS[4]];

export const fmtN = n => { n = Math.round(n); return n < 1000 ? String(n) : n < 1e4 ? (n / 1e3).toFixed(1) + 'K' : n < 1e6 ? Math.round(n / 1e3) + 'K' : (n / 1e6).toFixed(1) + 'M'; };

export class Hark {
  constructor(app, feed, canvas) {
    this.app = app; this.feed = feed; this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.tab = 'feed'; this.detail = null; this.sheet = null; this.filter = null;
    this.sc = {}; this.scT = {}; this.max = {};
    this.ptr = { x: SW * 0.5, y: SH * 0.55, down: false, sx: 0, sy: 0, moved: 0, drag: false, show: 0 };
    this.vel = 0; this.regions = []; this.dirty = true; this.banner = null; this.note = null;
    this.wrapCache = new Map(); this.mapZoom = 0.62; this.clockT = 0;
    feed.on(p => this._arrived(p));
  }

  get key() { if (this.os?.front) return this.os.key; return this.detail ? 'detail' : this.sheet ? 'sheet' : this.tab; }

  open(tab) { if (tab) { this.tab = tab; this.detail = null; this.sheet = null; } if (this.tab === 'feed' && (this.sc.feed || 0) < 40) this.feed.unread = 0; this.dirty = true; }

  _arrived(p) {
    this.dirty = true; const ph = this.app.phone, loud = !ph || ph.notify === 'all' || (ph.notify === 'important' && ph.important(p));
    // keep the reader's place: a post that lands above what he is reading pushes the list down, it does not jump
    if ((this.sc.feed || 0) > 40 || this.key !== 'feed') { if (this._fits(p)) { const h = this._height(p) + 14; this.sc.feed = (this.sc.feed || 0) + h; this.scT.feed = (this.scT.feed || 0) + h; } }
    else this.slide = this._fits(p) ? this._height(p) + 14 : 0;
    if (this.key !== 'feed' && loud) this.banner = { p, t: 3.2 };
  }

  _fits(p) { return !this.filter || p.text.includes(this.filter) || p.placeTag === this.filter; }

  // ---- input (canvas pixels) ----
  input(dx, dy, wheel, down, back, stick, dt) {
    const P = this.ptr;
    if (dx || dy) { P.x = Math.max(8, Math.min(SW - 8, P.x + dx)); P.y = Math.max(8, Math.min(SH - 8, P.y + dy)); P.show = 2.5; this.dirty = true; }
    const k = this.key;
    if (wheel) { this.scT[k] = (this.scT[k] || 0) + wheel * 150; this.vel = 0; if (k === 'map') { this.mapZoom = Math.max(0.14, Math.min(2.6, this.mapZoom * (wheel < 0 ? 1.15 : 0.87))); this.dirty = true; } }
    if (stick) this.scT[k] = (this.scT[k] || 0) + stick * 900 * dt;
    if (down && !P.down) { P.down = true; P.sx = P.x; P.sy = P.y; P.moved = 0; P.drag = false; P.s0 = this.sc[k] || 0; P.show = 2.5; this.vel = 0; this.dirty = true; }
    else if (down && P.down) {
      P.moved = Math.max(P.moved, Math.hypot(P.x - P.sx, P.y - P.sy));
      if (P.moved > 14) P.drag = true;
      if (P.drag && k === 'map') { const o = this.mapPan || (this.mapPan = { x: this.app.player.pos.x, z: this.app.player.pos.z }); o.x -= dx / this.mapZoom; o.z -= dy / this.mapZoom; this.dirty = true; }      // the map is pushed about
      else if (P.drag) { const want = P.s0 - (P.y - P.sy); this.vel = (want - (this.sc[k] || 0)) / Math.max(dt, 0.004); this.sc[k] = this.scT[k] = want; this.dirty = true; }
    } else if (!down && P.down) {
      P.down = false; this.dirty = true;
      if (!P.drag) this.tapAt(P.x, P.y); else if (k !== 'map') this.scT[k] = (this.sc[k] || 0) + this.vel * 0.22;       // a flick carries on
    }
    if (back && !this._back) this.back();
    this._back = back;
  }

  back() {
    if (this.os?.front) { const r = this.os.back(); this.dirty = true; if (r) this.app.audio?.ui('tap'); return r; }
    if (this.sheet) this.sheet = null; else if (this.detail) this.detail = null; else if (this.filter) this.filter = null; else if (this.os) this.os.home(); else return false;
    this.dirty = true; this.app.audio?.ui('tap'); return true;
  }

  tapAt(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { this.app.audio?.ui('tap'); r.fn(x, y); this.dirty = true; return true; }
    }
    return false;
  }

  scrollBy(px) { const k = this.key; this.scT[k] = (this.scT[k] || 0) + px; }

  // ---- frame ----
  update(dt) {
    const k = this.key, max = this.max[k] || 0;
    let t = this.scT[k] || 0, c = this.sc[k] || 0;
    t = Math.max(0, Math.min(max, t)); this.scT[k] = t;
    if (!this.ptr.drag || !this.ptr.down) { const n = c + (t - c) * (1 - Math.exp(-16 * dt)); if (Math.abs(n - c) > 0.05) { this.sc[k] = Math.abs(t - n) < 0.3 ? t : n; this.dirty = true; } }
    if (this.slide > 0.5) { this.slide *= Math.exp(-11 * dt); this.dirty = true; } else this.slide = 0;
    if (this.ptr.show > 0) { this.ptr.show -= dt; if (this.ptr.show <= 0.4) this.dirty = true; }
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; this.dirty = true; }
    if (this.note) { this.note.t -= dt; if (this.note.t <= 0) this.note = null; this.dirty = true; }
    this.clockT -= dt; if (this.clockT <= 0) { this.clockT = 5; this.dirty = true; }
    if (k === 'map') this.dirty = true;
    if (k === 'feed' && (this.sc.feed || 0) < 40 && this.feed.unread) this.feed.unread = 0;
    if (this.feed.dirty) { this.feed.dirty = false; this.dirty = true; }
    if (!this.dirty) return false;
    this.dirty = false;
    this.draw();
    return true;
  }

  // ---- drawing helpers ----
  rr(x, y, w, h, r) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); }
  font(px, weight = 400) { this.g.font = `${weight} ${px}px ${F}`; }
  hit(x, y, w, h, fn) { this.regions.push({ x, y, w, h, fn }); }
  wrap(text, px, weight, width) {
    const key = px + '|' + weight + '|' + width + '|' + text; let lines = this.wrapCache.get(key);
    if (lines) return lines;
    this.font(px, weight); lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (this.g.measureText(t).width > width && line) { lines.push(line); line = word; } else line = t;
      }
      lines.push(line);
    }
    if (this.wrapCache.size > 1500) this.wrapCache.clear();
    this.wrapCache.set(key, lines); return lines;
  }
  ago(t) { const s = this.app.time - t; return s < 45 ? 'now' : s < 3600 ? Math.round(s / 60) + 'm' : Math.floor(s / 3600) + 'h'; }

  avatar(a, x, y, d) {
    const g = this.g, r = d / 2;
    if (a.me) {
      g.fillStyle = '#e9e4d8'; g.beginPath(); g.arc(x + r, y + r, r, 0, 7); g.fill();
      g.strokeStyle = '#c9834a'; g.lineWidth = d * 0.07; g.beginPath(); g.arc(x + r, y + r, r - d * 0.035, 0, 7); g.stroke();
      g.strokeStyle = '#1e2024'; g.lineWidth = d * 0.13; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(x + d * 0.27, y + d * 0.3); g.lineTo(x + r, y + d * 0.72); g.lineTo(x + d * 0.73, y + d * 0.3); g.stroke();
      return;
    }
    g.fillStyle = a.color || '#888';
    if (a.org) { this.rr(x, y, d, d, d * 0.26); g.fill(); } else { g.beginPath(); g.arc(x + r, y + r, r, 0, 7); g.fill(); }
    const ini = a.name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    g.fillStyle = 'rgba(10,11,14,0.82)'; this.font(d * 0.4, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ini, x + r, y + r + d * 0.02); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }

  tick(x, y, d) {
    const g = this.g; g.fillStyle = C.teal; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.fill();
    g.strokeStyle = '#06231f'; g.lineWidth = d * 0.14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + d * 0.28, y + d * 0.52); g.lineTo(x + d * 0.44, y + d * 0.68); g.lineTo(x + d * 0.73, y + d * 0.34); g.stroke(); g.lineCap = 'butt';
  }

  logo(x, y, s, col = C.accent) {
    // the HARK mark: a dot and three arcs opening to the right, a voice carrying
    const g = this.g; g.fillStyle = col; g.beginPath(); g.arc(x + s * 0.2, y + s * 0.5, s * 0.11, 0, 7); g.fill();
    g.strokeStyle = col; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.lineWidth = s * 0.09; g.globalAlpha = 1 - i * 0.25; g.beginPath(); g.arc(x + s * 0.2, y + s * 0.5, s * (0.28 + i * 0.2), -0.9, 0.9); g.stroke(); }
    g.globalAlpha = 1; g.lineCap = 'butt';
  }

  // ---- posts ----
  _height(p) {
    if (p._h) return p._h;
    const lines = this.wrap(p.text, 29, 400, SW - PAD * 2 - 44);
    p._lines = lines;
    p._h = 22 + 64 + 14 + lines.length * 39 + (p.image || p.wantsImage ? 14 + 405 : 0) + (p.place ? 50 : 0) + (p.mission ? 74 : 0) + 16 + 34 + 20;
    return p._h;
  }

  card(p, y, full = false) {
    const g = this.g, x = PAD, w = SW - PAD * 2, h = this._height(p);
    if (y + h < TOP - 10 || y > BOTTOM + 10) return h;
    this.rr(x, y, w, h, 24); g.fillStyle = p.mission ? '#22171a' : C.card; g.fill();
    if (p.fresh > 0) { g.globalAlpha = Math.min(1, p.fresh); g.fillStyle = C.accent; this.rr(x, y + 18, 5, h - 36, 3); g.fill(); g.globalAlpha = 1; }
    const a = p.author; let cy = y + 22;
    this.avatar(a, x + 22, cy, 64);
    this.font(28, 700); g.fillStyle = C.text;
    let name = a.name; const maxW = w - 22 - 64 - 16 - 110;
    while (g.measureText(name).width > maxW && name.length > 4) name = name.slice(0, -2);
    if (name !== a.name) name += '…';
    g.fillText(name, x + 102, cy + 28);
    if (a.verified) this.tick(x + 102 + g.measureText(name).width + 10, cy + 6, 26);
    this.font(22, 400); g.fillStyle = C.dim; g.fillText('@' + a.handle, x + 102, cy + 58);
    g.textAlign = 'right'; g.fillText(this.ago(p.t), x + w - 22, cy + 28); g.textAlign = 'left';
    cy += 64 + 14;
    this.font(29, 400); g.fillStyle = C.text;
    for (const line of p._lines) {
      // tags in the accent colour
      let lx = x + 22;
      for (const part of line.split(/(#\w+|@\w+)/)) { if (!part) continue; g.fillStyle = part[0] === '#' || part[0] === '@' ? C.teal : C.text; g.fillText(part, lx, cy + 29); lx += g.measureText(part).width; }
      cy += 39;
    }
    if (p.image || p.wantsImage) {
      cy += 14; const iw = w - 44, ih = 405;
      g.save(); this.rr(x + 22, cy, iw, ih, 16); g.clip();
      if (p.image) g.drawImage(p.image, x + 22, cy, iw, ih);
      else { g.fillStyle = '#20232c'; g.fillRect(x + 22, cy, iw, ih); g.fillStyle = C.dim; this.font(22, 400); g.textAlign = 'center'; g.fillText('Loading photo…', x + 22 + iw / 2, cy + ih / 2); g.textAlign = 'left'; }
      g.restore(); cy += ih;
    }
    if (p.place) {
      cy += 12; this.font(22, 600); const label = p.place, tw = g.measureText(label).width + 62;
      this.rr(x + 22, cy, tw, 36, 18); g.fillStyle = C.card2; g.fill();
      g.strokeStyle = C.accent; g.lineWidth = 3; g.beginPath(); g.arc(x + 44, cy + 16, 7, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + 44, cy + 23); g.lineTo(x + 44, cy + 30); g.stroke();
      g.fillStyle = C.text; g.fillText(label, x + 62, cy + 26);
      if (p.pos) this.hit(x + 22, cy - 4, tw, 44, () => this.mark(p));
      cy += 38;
    }
    if (p.mission) {
      cy += 12; const m = p.mission, open = m.state === 'open';
      this.rr(x + 22, cy, w - 44, 56, 16); g.fillStyle = open ? C.red : m.state === 'active' ? C.gold : C.card2; g.fill();
      g.fillStyle = open || m.state === 'active' ? '#140606' : C.dim; this.font(26, 700); g.textAlign = 'center';
      g.fillText(open ? 'RESPOND TO THIS CALL' : m.state === 'active' ? 'ON YOUR WAY' : m.state === 'done' ? 'YOU ANSWERED' : 'TOO LATE', x + w / 2, cy + 37); g.textAlign = 'left';
      if (open) this.hit(x + 22, cy, w - 44, 56, () => { this.app.missions?.accept(m); this.mark(p, true); });
      cy += 62;
    }
    cy += 16;
    // nods, echoes, answers
    this.font(23, 600);
    const items = [['nod', p.nods], ['echo', p.echoes], ['ans', p.answers]]; let ix = x + 22;
    for (const [kind, n] of items) {
      g.strokeStyle = C.dim; g.fillStyle = C.dim; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round';
      const iy = cy + 4;
      if (kind === 'nod') { g.beginPath(); g.moveTo(ix + 2, iy + 16); g.lineTo(ix + 12, iy + 5); g.lineTo(ix + 22, iy + 16); g.stroke(); g.beginPath(); g.moveTo(ix + 2, iy + 26); g.lineTo(ix + 12, iy + 15); g.lineTo(ix + 22, iy + 26); g.stroke(); }
      else if (kind === 'echo') { g.beginPath(); g.arc(ix + 8, iy + 15, 4, 0, 7); g.fill(); g.beginPath(); g.arc(ix + 8, iy + 15, 11, -0.8, 0.8); g.stroke(); g.beginPath(); g.arc(ix + 8, iy + 15, 18, -0.8, 0.8); g.stroke(); }
      else { this.rr(ix + 1, iy + 4, 23, 17, 6); g.stroke(); g.beginPath(); g.moveTo(ix + 7, iy + 21); g.lineTo(ix + 5, iy + 28); g.lineTo(ix + 14, iy + 21); g.stroke(); }
      g.lineCap = 'butt';
      g.fillText(fmtN(n), ix + 34, cy + 26); ix += 34 + Math.max(110, g.measureText(fmtN(n)).width + 60);
    }
    if (!full) this.hit(x, y, w, h, () => { this.detail = p; this.sc.detail = this.scT.detail = 0; });
    return h;
  }

  mark(p, quiet) {
    this.app.waypoint = { x: p.pos.x, z: p.pos.z, label: p.place, mission: p.mission || null, t: this.app.time };
    if (!quiet) { this.detail = null; this.tab = 'map'; }
    this.note = { text: 'Marked on your map: ' + p.place, t: 2.6 };
  }

  // ---- screens ----
  draw() {
    const g = this.g; this.regions.length = 0;
    g.fillStyle = C.bg; g.fillRect(0, 0, SW, SH);
    if (this.os?.front) this.os.draw(this); else { g.save(); g.beginPath(); g.rect(0, TOP, SW, BOTTOM - TOP); g.clip();
    const k = this.key;
    if (k === 'feed') this.drawFeed(); else if (k === 'detail') this.drawDetail(); else if (k === 'trend') this.drawTrend(); else if (k === 'calls') this.drawCalls(); else if (k === 'map') this.drawMap(); else if (k === 'family') drawFamily(this, TOP, BOTTOM); else if (k === 'me') this.drawMe(); else if (k === 'sheet') this.drawSheet();
    g.restore();
    this.chrome(); }
    if (this.note) { const a = Math.min(1, this.note.t * 3); g.globalAlpha = a; this.font(24, 600); const tw = Math.min(SW - 60, g.measureText(this.note.text).width + 48); this.rr((SW - tw) / 2, BOTTOM - 76, tw, 54, 27); g.fillStyle = '#ece8df'; g.fill(); g.fillStyle = '#0c0d11'; g.textAlign = 'center'; g.fillText(this.note.text, SW / 2, BOTTOM - 41, tw - 30); g.textAlign = 'left'; g.globalAlpha = 1; }
    // the thumb
    const P = this.ptr;
    if (P.show > 0 || P.down) {
      const a = P.down ? 0.9 : Math.min(0.7, P.show * 1.5), r = P.down ? 19 : 23;
      g.globalAlpha = a; g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(P.x, P.y, r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.beginPath(); g.arc(P.x, P.y, r, 0, 7); g.stroke(); g.globalAlpha = 1;
    }
  }

  chrome() {
    const g = this.g, app = this.app;
    // status bar
    g.fillStyle = C.bg; g.fillRect(0, 0, SW, TOP);
    this.font(25, 700); g.fillStyle = C.text; g.fillText(app.daytime.clock(), 34, 42);
    for (let i = 0; i < 4; i++) { g.fillStyle = C.text; g.fillRect(SW - 150 + i * 9, 40 - 6 - i * 4, 6, 6 + i * 4); }
    this.font(20, 700); g.fillText('5G', SW - 108, 41);
    g.strokeStyle = C.text; g.lineWidth = 2; this.rr(SW - 70, 23, 38, 19, 5); g.stroke(); g.fillRect(SW - 67, 26, 26, 13); g.fillRect(SW - 30, 29, 3, 7);
    // header
    const k = this.key;
    if (k === 'detail' || k === 'sheet' || this.filter) {
      g.strokeStyle = C.text; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(46, 84); g.lineTo(30, 100); g.lineTo(46, 116); g.stroke(); g.lineCap = 'butt';
      this.font(32, 700); g.fillStyle = C.text; g.fillText(k === 'detail' ? 'Post' : k === 'sheet' ? 'New post' : this.filter, 70, 111);
      this.hit(0, 60, 220, 84, () => this.back());
    } else {
      this.logo(22, 70, 60);
      this.font(38, 800); g.fillStyle = C.text; g.fillText('HARK', 92, 114);
      // the bell: tap it to go round All, Important only, Muted
      const mode = app.phone ? app.phone.notify : 'important', bx = SW - 62, by = 100, muted = mode === 'muted';
      g.strokeStyle = muted ? C.dim : C.text; g.fillStyle = muted ? C.dim : C.text; g.lineWidth = 3.5; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx - 17, by + 10); g.lineTo(bx + 17, by + 10); g.lineTo(bx + 12, by + 3); g.lineTo(bx + 12, by - 8); g.arc(bx, by - 8, 12, 0, Math.PI, true); g.lineTo(bx - 12, by + 3); g.closePath(); g.stroke(); if (mode === 'all') g.fill();
      g.beginPath(); g.arc(bx, by + 15, 4, 0, Math.PI); g.fill(); g.beginPath(); g.moveTo(bx, by - 20); g.lineTo(bx, by - 24); g.stroke();
      if (muted) { g.strokeStyle = C.bad || '#e5484d'; g.lineWidth = 4; g.beginPath(); g.moveTo(bx - 20, by - 22); g.lineTo(bx + 20, by + 20); g.stroke(); }
      else if (mode === 'important') { g.fillStyle = C.accent; g.beginPath(); g.arc(bx + 14, by - 16, 7, 0, Math.PI * 2); g.fill(); }
      g.lineCap = 'butt'; this.font(20, 600); g.fillStyle = muted ? C.dim : C.text; g.textAlign = 'right'; g.fillText(mode === 'all' ? 'All' : mode === 'important' ? 'Important only' : 'Muted', bx - 30, 108); g.textAlign = 'left';
      this.hit(SW - 270, 60, 270, 84, () => app.phone?.cycleNotify());
    }
    g.fillStyle = C.line; g.fillRect(0, TOP - 1, SW, 1);
    // banner for a post that arrived while he was elsewhere in the app
    if (this.banner) {
      const b = this.banner, a = Math.min(1, b.t * 4, (3.2 - b.t) * 6), y = 60 - (1 - a) * 90;
      this.rr(14, y, SW - 28, 84, 22); g.fillStyle = '#262a35'; g.fill();
      this.avatar(b.p.author, 28, y + 14, 56);
      this.font(23, 700); g.fillStyle = C.text; g.fillText(b.p.author.name, 98, y + 36, SW - 150);
      this.font(22, 400); g.fillStyle = C.dim; g.fillText(b.p.text.replace(/\n/g, ' '), 98, y + 66, SW - 140);
      this.hit(14, y, SW - 28, 84, () => { this.tab = 'feed'; this.detail = b.p; this.sheet = null; this.sc.detail = this.scT.detail = 0; this.banner = null; });
    }
    // tab bar
    g.fillStyle = '#101116'; g.fillRect(0, BOTTOM, SW, SH - BOTTOM); g.fillStyle = C.line; g.fillRect(0, BOTTOM, SW, 1);
    const tabs = app.family?.s.on ? TABS6 : TABS, tw = SW / tabs.length; if (this.tab === 'family' && tabs === TABS) this.tab = 'feed';
    tabs.forEach(([id, label], i) => {
      const on = this.tab === id && !this.sheet, cx = i * tw + tw / 2, cy = BOTTOM + 38, col = on ? C.accent : C.dim;
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3.5; g.lineJoin = 'round'; g.lineCap = 'round';
      if (id === 'feed') { for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(cx - 15, cy - 11 + j * 11); g.lineTo(cx + 15, cy - 11 + j * 11); g.stroke(); } }
      else if (id === 'trend') { g.beginPath(); g.moveTo(cx - 16, cy + 10); g.lineTo(cx - 5, cy - 2); g.lineTo(cx + 3, cy + 5); g.lineTo(cx + 16, cy - 12); g.stroke(); }
      else if (id === 'calls') { g.beginPath(); g.moveTo(cx, cy - 15); g.lineTo(cx + 16, cy + 12); g.lineTo(cx - 16, cy + 12); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx, cy + 3); g.stroke(); g.beginPath(); g.arc(cx, cy + 8, 1.5, 0, 7); g.fill(); }
      else if (id === 'family') { g.beginPath(); g.moveTo(cx, cy - 17); g.lineTo(cx + 17, cy); g.lineTo(cx, cy + 17); g.lineTo(cx - 17, cy); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(cx - 6, cy + 6); g.lineTo(cx - 6, cy - 5); g.lineTo(cx, cy + 2); g.lineTo(cx + 6, cy - 5); g.lineTo(cx + 6, cy + 6); g.lineWidth = 3; g.stroke(); }
      else if (id === 'map') { g.beginPath(); g.arc(cx, cy - 4, 10, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - 7, cy + 4); g.lineTo(cx, cy + 16); g.lineTo(cx + 7, cy + 4); g.stroke(); }
      else { g.beginPath(); g.arc(cx, cy - 7, 8, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy + 20, 17, Math.PI * 1.18, Math.PI * 1.82); g.stroke(); }
      g.lineCap = 'butt';
      this.font(19, on ? 700 : 500); g.textAlign = 'center'; g.fillText(label, cx, BOTTOM + 86); g.textAlign = 'left';
      const badge = id === 'feed' ? this.feed.unread : id === 'calls' ? (app.missions?.open().length || 0) : 0;
      if (badge && !on) { this.font(18, 700); const t = badge > 99 ? '99+' : String(badge), bw = Math.max(28, g.measureText(t).width + 16); this.rr(cx + 10, BOTTOM + 12, bw, 28, 14); g.fillStyle = id === 'calls' ? C.red : C.accent; g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, cx + 10 + bw / 2, BOTTOM + 33); g.textAlign = 'left'; }
      this.hit(i * tw, BOTTOM, tw, SH - BOTTOM, () => { if (this.tab === id && !this.detail && !this.sheet) this.scT[id] = 0; this.tab = id; this.detail = null; this.sheet = null; this.filter = id === 'feed' ? this.filter : null; if (id === 'feed') this.feed.unread = 0; });
    });
    g.fillStyle = '#3a3d48'; this.rr(SW / 2 - 90, SH - 16, 180, 7, 4); g.fill(); if (this.os) this.hit(SW / 2 - 150, SH - 30, 300, 30, () => this.os.home());
  }

  drawFeed() {
    const g = this.g, list = this.filter ? this.feed.posts.filter(p => this._fits(p)) : this.feed.posts;
    let y = TOP + 14 - (this.sc.feed || 0) - (this.slide || 0), total = 14;
    for (const p of list) { const h = this._height(p); if (y < BOTTOM + 20 && y + h > TOP - 20) this.card(p, y); y += h + 14; total += h + 14; }
    this.max.feed = Math.max(0, total - (BOTTOM - TOP) + 10);
    if (!list.length) { this.font(26, 400); g.fillStyle = C.dim; g.textAlign = 'center'; g.fillText('Nothing here yet.', SW / 2, TOP + 200); g.textAlign = 'left'; }
    if (this.feed.unread && (this.sc.feed || 0) > 40) {
      const t = this.feed.unread + (this.feed.unread === 1 ? ' new post' : ' new posts'); this.font(24, 700); const tw = g.measureText(t).width + 56;
      this.rr((SW - tw) / 2, TOP + 14, tw, 50, 25); g.fillStyle = C.accent; g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, SW / 2, TOP + 47); g.textAlign = 'left';
      this.hit((SW - tw) / 2, TOP + 8, tw, 62, () => { this.scT.feed = 0; this.feed.unread = 0; });
    }
  }

  drawDetail() {
    const g = this.g, p = this.detail; let y = TOP + 14 - (this.sc.detail || 0), y0 = y;
    y += this.card(p, y, true) + 20;
    this.font(24, 700); g.fillStyle = C.dim; g.fillText(fmtN(p.answers) + ' answers', PAD + 8, y + 22); y += 44;
    for (const r of p.replies) {
      const lines = this.wrap(r.text, 27, 400, SW - PAD * 2 - 110), h = 30 + 40 + lines.length * 36 + 8;
      if (y < BOTTOM && y + h > TOP) {
        this.avatar(r.author, PAD + 8, y + 6, 52);
        this.font(24, 700); g.fillStyle = C.text; g.fillText(r.author.name, PAD + 76, y + 28, SW - 200);
        this.font(20, 400); g.fillStyle = C.dim; g.textAlign = 'right'; g.fillText(fmtN(r.nods) + ' nods', SW - PAD - 10, y + 28); g.textAlign = 'left';
        this.font(27, 400); g.fillStyle = C.text; lines.forEach((l, i) => g.fillText(l, PAD + 76, y + 66 + i * 36));
      }
      y += h; g.fillStyle = C.line; g.fillRect(PAD + 76, y, SW - PAD * 2 - 76, 1); y += 14;
    }
    this.max.detail = Math.max(0, y - y0 + 40 - (BOTTOM - TOP));
  }

  drawTrend() {
    const g = this.g, rep = this.app.rep; let y = TOP + 16 - (this.sc.trend || 0), y0 = y;
    this.rr(PAD, y, SW - PAD * 2, 250, 24); g.fillStyle = C.card; g.fill();
    this.avatar(this.feed.me, PAD + 24, y + 24, 76);
    this.font(30, 700); g.fillStyle = C.text; g.fillText('Vanguard', PAD + 116, y + 56); this.tick(PAD + 116 + g.measureText('Vanguard').width + 10, y + 33, 28);
    this.font(22, 400); g.fillStyle = C.dim; g.fillText('@vanguard · ' + fmtN(rep.followers) + ' followers', PAD + 116, y + 88);
    const ap = Math.round(rep.love);
    this.font(22, 600); g.fillStyle = C.dim; g.fillText('PUBLIC APPROVAL', PAD + 24, y + 144);
    this.font(64, 800); g.fillStyle = ap >= 60 ? C.gold : ap >= 35 ? C.text : C.red; g.fillText(ap + '%', PAD + 24, y + 212);
    const bx = PAD + 190, bw = SW - PAD * 2 - 214;
    this.rr(bx, y + 176, bw, 14, 7); g.fillStyle = C.line; g.fill(); this.rr(bx, y + 176, bw * ap / 100, 14, 7); g.fillStyle = ap >= 60 ? C.gold : ap >= 35 ? C.text : C.red; g.fill();
    this.font(21, 500); g.fillStyle = rep.fear > 40 ? C.red : C.dim;
    g.fillText(rep.fear > 70 ? 'People are terrified of you' : rep.fear > 40 ? 'People are afraid of you' : rep.fear > 18 ? 'People are uneasy' : ap > 70 ? 'The city adores you' : 'The city is on your side', bx, y + 220);
    y += 250 + 26;
    this.font(24, 700); g.fillStyle = C.dim; g.fillText('TRENDING IN HARROW BAY', PAD + 8, y + 20); y += 40;
    const list = this.feed.trending(9);
    list.forEach((t, i) => {
      this.rr(PAD, y, SW - PAD * 2, 84, 20); g.fillStyle = C.card; g.fill();
      this.font(24, 700); g.fillStyle = C.dim; g.fillText(String(i + 1), PAD + 22, y + 52);
      this.font(30, 700); g.fillStyle = C.text; g.fillText(t.tag, PAD + 62, y + 40);
      this.font(21, 400); g.fillStyle = C.dim; g.fillText(fmtN(t.posts) + ' posts', PAD + 62, y + 68);
      const prev = this._trendPrev?.[t.tag] ?? t.heat, up = t.heat >= prev - 0.02;
      g.fillStyle = up ? C.green : C.dim; g.beginPath(); if (up) { g.moveTo(SW - PAD - 44, y + 50); g.lineTo(SW - PAD - 32, y + 32); g.lineTo(SW - PAD - 20, y + 50); } else { g.moveTo(SW - PAD - 44, y + 34); g.lineTo(SW - PAD - 32, y + 52); g.lineTo(SW - PAD - 20, y + 34); } g.fill();
      this.hit(PAD, y, SW - PAD * 2, 84, () => { this.filter = t.tag; this.tab = 'feed'; this.sc.feed = this.scT.feed = 0; });
      y += 94;
    });
    if (!this._trendT || this.app.time - this._trendT > 8) { this._trendT = this.app.time; this._trendPrev = Object.fromEntries(list.map(t => [t.tag, t.heat])); }
    if (!list.length) { this.font(25, 400); g.fillStyle = C.dim; g.fillText('A quiet evening. Nothing is trending.', PAD + 8, y + 30); }
    this.max.trend = Math.max(0, y - y0 + 30 - (BOTTOM - TOP));
  }

  drawCalls() {
    const g = this.g, ms = this.app.missions; let y = TOP + 16 - (this.sc.calls || 0), y0 = y;
    this.font(24, 700); g.fillStyle = C.dim; g.fillText('CALLS FOR HELP', PAD + 8, y + 22); y += 44;
    const list = ms ? ms.list.slice().reverse() : [];
    if (!list.length) { this.font(26, 400); g.fillStyle = C.dim; for (const [i, l] of this.wrap('Nobody is calling for you right now. Enjoy the quiet, or go and be seen.', 26, 400, SW - 80).entries()) g.fillText(l, PAD + 8, y + 40 + i * 36); }
    for (const m of list) {
      const open = m.state === 'open', act = m.state === 'active', lines = this.wrap(m.what + ' on ' + m.place, 28, 600, SW - PAD * 2 - 44), h = 30 + lines.length * 38 + 44 + (open || act ? 74 : 8);
      this.rr(PAD, y, SW - PAD * 2, h, 22); g.fillStyle = open ? '#22171a' : C.card; g.fill();
      this.font(28, 600); g.fillStyle = open || act ? C.text : C.dim; lines.forEach((l, i) => g.fillText(l, PAD + 22, y + 46 + i * 38));
      let cy = y + 30 + lines.length * 38;
      const hero = this.app.player.pos, d = Math.hypot(m.pos.x - hero.x, m.pos.z - hero.z);
      this.font(22, 500); g.fillStyle = open ? C.red : act ? C.gold : C.dim;
      g.fillText(open || act ? Math.round(d) + ' m away · ' + Math.max(0, Math.ceil(m.until - this.app.time)) + ' s left' : m.state === 'done' ? 'Answered · ' + (m.saved || 0) + ' saved' : 'Nobody came', PAD + 22, cy + 22);
      cy += 40;
      if (open || act) {
        this.rr(PAD + 22, cy, SW - PAD * 2 - 44, 56, 16); g.fillStyle = open ? C.red : C.gold; g.fill();
        g.fillStyle = '#140606'; this.font(25, 700); g.textAlign = 'center'; g.fillText(open ? 'RESPOND' : 'SHOW ON MAP', SW / 2, cy + 37); g.textAlign = 'left';
        this.hit(PAD + 22, cy, SW - PAD * 2 - 44, 56, () => { if (open) ms.accept(m); this.mark({ pos: m.pos, place: m.place, mission: m }, open); });
      }
      y += h + 14;
    }
    this.max.calls = Math.max(0, y - y0 + 30 - (BOTTOM - TOP));
  }

  drawMap() {
    const g = this.g, app = this.app, city = app.city, hero = app.player.pos, z = this.mapZoom;
    const cx = SW / 2, cy = (TOP + BOTTOM) / 2, ox = this.mapPan ? this.mapPan.x : hero.x, oz = this.mapPan ? this.mapPan.z : hero.z, vx0 = ox - cx / z, vx1 = ox + cx / z, vh = (BOTTOM - TOP) / 2 / z, vz0 = oz - vh, vz1 = oz + vh;
    const X = x => cx + (x - ox) * z, Y = v => cy + (v - oz) * z;
    g.fillStyle = '#1a2a1c'; g.fillRect(0, TOP, SW, BOTTOM - TOP);                           // land
    // the bay
    g.fillStyle = '#12303f'; g.beginPath(); g.moveTo(0, TOP);
    for (let v = vz0 - 60; v <= vz1 + 60; v += 50) g.lineTo(X(app.land ? app.land.coastX(v) : city.shoreX), Y(v));
    g.lineTo(0, BOTTOM); g.closePath(); g.fill();
    const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = Math.max(2, w * z); g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); }, box = (x0, z0, x1, z1, col) => { if (x1 < vx0 || x0 > vx1 || z1 < vz0 || z0 > vz1) return; g.fillStyle = col; g.fillRect(X(x0), Y(z0), (x1 - x0) * z, (z1 - z0) * z); };
    const O = app.outland; if (O) {
      g.fillStyle = '#24402a'; g.beginPath(); g.ellipse(X(city.bounds.x0 - 2150), Y(city.zs[4]), 640 * z, 520 * z, 0, 0, 7); g.fill();                     // the headland
      for (const s of O.strips) line(s.p.filter((_, i) => i % 3 === 0 || i === s.p.length - 1).map(p => [p.x, p.z]), s.half * 2, '#4b4d50');
      const A = O.airport; if (A) { const R = A.runway, a = A.apron; box(-900, a[1] - 90, 1220, R.z + 60, '#2c3a2c'); box(...a, '#3d3f44'); box(R.x0 + 40, A.taxi - 9, R.x1 - 40, A.taxi + 9, '#46484d'); box(R.x0, R.z - R.half, R.x1, R.z + R.half, '#5a5c62'); box(360, a[1] - 50, 940, a[1] - 20, '#6b6f7a'); }
    }
    // streets as the gaps between blocks
    if (O && O.north && vz0 < -1200) { O.north.map({ box, poly: (p, col) => { g.fillStyle = col; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.closePath(); g.fill(); } }); for (const s of O.strips) if (s.p.some(p => p.z < -1300)) line(s.p.filter((_, i) => i % 3 === 0 || i === s.p.length - 1).map(p => [p.x, p.z]), s.half * 2, '#4b4d50'); box(-67, -2352, 763, -1508, '#3a3d45'); }
    const b = city.bounds; g.fillStyle = '#3a3d45'; g.fillRect(X(b.x0), Y(b.z0), (b.x1 - b.x0) * z, (b.z1 - b.z0) * z);
    for (const blk of city.blocks) { const green = blk.park || blk.common; if (z > 0.3 || green) box(blk.x0, blk.z0, blk.x1, blk.z1, green ? '#2f5a35' : DISTRICTS[blk.district]?.map || '#23262e'); else box(blk.x0 - 9, blk.z0 - 6, blk.x1 + 9, blk.z1 + 6, DISTRICTS[blk.district]?.map || '#23262e'); }
    for (const r of city.roads) if (r.outer || r.through) { const w = r.half || 8; r.axis === 1 ? box(Math.min(r.x0, r.x1), r.z0 - w, Math.max(r.x0, r.x1), r.z0 + w, r.h ? '#8a5a3c' : '#4b4d50') : box(r.x0 - w, Math.min(r.z0, r.z1), r.x0 + w, Math.max(r.z0, r.z1), '#4b4d50'); }
    if (O && O.park) { const P = O.park, pts = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, l = P.lakeR(a); pts.push([P.lx + Math.cos(a) * l * 1.35, P.lz + Math.sin(a) * l]); } g.fillStyle = '#12303f'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.fill(); if (z > 0.3) for (const [p, w] of P.paths) line(p, w, '#6a7a58'); }
    if (z > 0.42) for (const bd of app.buildings.list) box(bd.x - bd.w / 2, bd.z - bd.d / 2, bd.x + bd.w / 2, bd.z + bd.d / 2, bd.fall || bd.down ? '#5a3a30' : bd.landmark ? '#7d7260' : '#4a4f5c');
    mapFamily(this, X, Y, z);
    // names of the districts, and of the landmarks when close enough
    if (!this.mapNames) { const m = new Map(); for (const blk of city.blocks) { const d = blk.district; let e = m.get(d); if (!e) m.set(d, e = [0, 0, 0]); e[0] += blk.cx; e[1] += blk.cz; e[2]++; } this.mapNames = [...m].map(([d, e]) => [DISTRICTS[d]?.name || d, e[0] / e[2], e[1] / e[2], 0]); this.mapNames.push(['Harrow Bay Airport', 520, city.bounds.z1 + 620, 0], ['Bay Bridge', city.bounds.x0 - 800, city.zs[4] - 60, 0], ['Wren Head', city.bounds.x0 - 2150, city.zs[4], 0], ['Sable Hills', city.bounds.x1 + 420, city.zs[9], 0], ...(O?.north?.names || [])); { const i = this.mapNames.findIndex(q => q[0] === 'Port Calder'); if (i > 0) this.mapNames.unshift(this.mapNames.splice(i, 1)[0]); } for (const b2 of app.buildings.list) if (b2.landmark) this.mapNames.push([b2.landmark, b2.x, b2.z, 0.3]); for (const blk of city.blocks) { const n = { stadium: 'Harrow Bowl', power: 'Power station', arcade: 'Arcade', railyard: 'Rail yard', mall: 'Eastmarket Mall' }[blk.kind]; if (n) this.mapNames.push([n, blk.cx, blk.cz, 0.3]); } }
    g.textAlign = 'center'; const put = []; for (const [n, x, v, min] of this.mapNames) { if (z < min || x < vx0 || x > vx1 || v < vz0 || v > vz1) continue; this.font(min ? 18 : 22, min ? 500 : 700); const hw = g.measureText(n).width / 2 + 5, lx = X(x), ly = Y(v); if (put.some(o => Math.abs(o[0] - lx) < o[2] + hw && Math.abs(o[1] - ly) < 23)) continue; put.push([lx, ly, hw]);          /* a crowded name waits until you zoom in */
      g.lineWidth = 5; g.strokeStyle = 'rgba(10,11,14,0.8)'; g.fillStyle = min ? 'rgba(236,232,223,0.75)' : 'rgba(236,232,223,0.92)'; g.strokeText(n, X(x), Y(v)); g.fillText(n, X(x), Y(v)); } g.textAlign = 'left';
    // what the public has seen lately
    const t = app.time;
    for (const e of app.log.events) {
      if (!e.pos || !e.public || t - e.time > 400 || e.type === 'speech' || e.type === 'escalation') continue;
      const bad = ['civilian_hurt', 'attack_police', 'attack_military', 'building_down', 'property', 'intimidate', 'leak'].includes(e.type) || e.method === 'lethal'; if (this.mapF === 'calls' || (this.mapF === 'bad' && !bad) || (this.mapF === 'good' && bad)) continue;
      g.globalAlpha = Math.max(0.25, 1 - (t - e.time) / 400); g.fillStyle = bad ? C.red : C.gold; g.beginPath(); g.arc(X(e.pos.x), Y(e.pos.z), 8, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    for (const m of app.missions?.list || []) if (m.state === 'open' || m.state === 'active') {
      const px = X(m.pos.x), py = Y(m.pos.z), pulse = 12 + (Math.sin(t * 5) * 0.5 + 0.5) * 12;
      g.strokeStyle = C.red; g.lineWidth = 4; g.beginPath(); g.arc(px, py, pulse, 0, 7); g.stroke(); g.fillStyle = C.red; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill();
    }
    // home
    if (app.home) { const h = app.home.pos, px = X(h.x), py = Y(h.z); g.fillStyle = '#c9834a'; g.beginPath(); g.arc(px, py, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(px - 10, py); g.lineTo(px, py - 10); g.lineTo(px + 10, py); g.lineTo(px + 7, py); g.lineTo(px + 7, py + 8); g.lineTo(px - 7, py + 8); g.lineTo(px - 7, py); g.fill(); }
    const w = app.waypoint;
    if (w) { const px = X(w.x), py = Y(w.z); g.fillStyle = C.accent; g.beginPath(); g.arc(px, py - 22, 14, 0, 7); g.fill(); g.beginPath(); g.moveTo(px - 10, py - 12); g.lineTo(px, py + 2); g.lineTo(px + 10, py - 12); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py - 22, 5, 0, 7); g.fill();
      this.font(22, 700); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 5; g.strokeText(w.label, px + 20, py - 16); g.fillText(w.label, px + 20, py - 16); }
    // Vanguard: an arrow pointing where he faces
    const yaw = app.player.yaw; g.save(); g.translate(X(hero.x), Y(hero.z)); g.rotate(-yaw);
    g.fillStyle = '#e9e4d8'; g.strokeStyle = '#c9834a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -20); g.lineTo(13, 14); g.lineTo(0, 7); g.lineTo(-13, 14); g.closePath(); g.fill(); g.stroke(); g.restore();
    // tap to set a mark; hint
    this.hit(0, TOP, SW, BOTTOM - TOP, (x, y) => { const wx = ox + (x - cx) / z, wz = oz + (y - cy) / z; app.waypoint = { x: wx, z: wz, label: app.placeName ? app.placeName(wx, wz) : 'Mark', t: app.time }; this.note = { text: 'Marked: ' + app.waypoint.label, t: 2.2 }; });
    this.later?.(); this.later = null;
    if (app.home) { const h = app.home.pos; this.hit(X(h.x) - 26, Y(h.z) - 26, 52, 52, () => { app.waypoint = { x: h.x, y: h.y, z: h.z, label: 'Home', t: app.time }; this.note = { text: 'Marked: Home', t: 2.2 }; }); }
    this.font(21, 500); g.fillStyle = 'rgba(236,232,223,0.75)'; g.fillText('Tap to mark, drag to move, scroll to zoom.', PAD + 6, TOP + 34);
    if (this.mapPan) { this.rr(SW - 190, BOTTOM - 62, 172, 46, 23); g.fillStyle = 'rgba(12,13,17,0.85)'; g.fill(); g.fillStyle = C.text; this.font(21, 600); g.textAlign = 'center'; g.fillText('Back to me', SW - 104, BOTTOM - 32); g.textAlign = 'left'; this.hit(SW - 190, BOTTOM - 68, 172, 58, () => { this.mapPan = null; }); }
    if (w) { this.rr(SW - 190, TOP + 12, 172, 46, 23); g.fillStyle = 'rgba(12,13,17,0.85)'; g.fill(); g.fillStyle = C.text; this.font(21, 600); g.textAlign = 'center'; g.fillText('Clear mark', SW - 104, TOP + 42); g.textAlign = 'left'; this.hit(SW - 190, TOP + 6, 172, 58, () => { app.waypoint = null; }); }
    // pins he has kept, what the dots show, and the way home
    const os = this.os, marks = os?.s.marks || []; for (const m of marks) { const px = X(m.x), py = Y(m.z); if (px < -20 || px > SW + 20 || py < TOP || py > BOTTOM) continue; g.fillStyle = C.teal; g.beginPath(); g.arc(px, py, 11, 0, 7); g.fill(); g.fillStyle = '#04211d'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); this.font(19, 600); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 4; g.strokeText(m.label, px + 16, py + 6); g.fillText(m.label, px + 16, py + 6); this.hit(px - 22, py - 22, 44, 44, () => { if (w && Math.hypot(w.x - m.x, w.z - m.z) < 2) { marks.splice(marks.indexOf(m), 1); app.waypoint = null; this.note = { text: 'Pin removed', t: 2 }; } else { app.waypoint = { x: m.x, z: m.z, label: m.label, t: app.time }; this.note = { text: 'Marked: ' + m.label, t: 2 }; } }); }
    { let cx2 = PAD; this.font(19, 600); for (const [id, label] of [['', 'All'], ['calls', 'Calls only'], ['bad', 'Trouble'], ['good', 'Good deeds']]) { const on = (this.mapF || '') === id, tw = g.measureText(label).width + 28; this.rr(cx2, TOP + 48, tw, 38, 19); g.fillStyle = on ? C.text : 'rgba(12,13,17,0.85)'; g.fill(); g.fillStyle = on ? C.bg : C.text; g.fillText(label, cx2 + 14, TOP + 74); this.hit(cx2, TOP + 44, tw, 46, () => { this.mapF = id; }); cx2 += tw + 8; } }
    const pill = (x, label, fn) => { this.rr(x, BOTTOM - 62, 172, 46, 23); g.fillStyle = 'rgba(12,13,17,0.85)'; g.fill(); g.fillStyle = C.text; this.font(21, 600); g.textAlign = 'center'; g.fillText(label, x + 86, BOTTOM - 32); g.textAlign = 'left'; this.hit(x, BOTTOM - 68, 172, 58, fn); };
    if (app.home) pill(PAD, 'Fly home', () => { app.phone.close(); app.home.goto(); });
    if (w && os && !marks.some(m => Math.hypot(w.x - m.x, w.z - m.z) < 2)) pill(PAD + 184, 'Keep as pin', () => { marks.push({ x: w.x, z: w.z, label: w.label }); if (marks.length > 5) marks.shift(); this.note = { text: 'Pinned: ' + w.label, t: 2 }; os.save(); });
  }

  drawMe() {
    const g = this.g, rep = this.app.rep, me = this.feed.me; let y = TOP + 16 - (this.sc.me || 0), y0 = y;
    this.rr(PAD, y, SW - PAD * 2, 300, 24); g.fillStyle = C.card; g.fill();
    this.avatar(me, PAD + 24, y + 24, 110);
    this.font(36, 800); g.fillStyle = C.text; g.fillText('Vanguard', PAD + 152, y + 68); this.tick(PAD + 152 + g.measureText('Vanguard').width + 12, y + 40, 32);
    this.font(23, 400); g.fillStyle = C.dim; g.fillText('@vanguard', PAD + 152, y + 100);
    this.font(23, 400); g.fillStyle = C.text; g.fillText('Protector of Harrow Bay. Yours, always.', PAD + 24, y + 172, SW - 80);
    const stats = [[fmtN(rep.followers), 'followers'], [Math.round(rep.love) + '%', 'approval'], [String(this.feed.myPosts), 'posts']];
    stats.forEach(([v, l], i) => { const sx = PAD + 24 + i * 190; this.font(34, 800); g.fillStyle = C.text; g.fillText(v, sx, y + 236); this.font(21, 400); g.fillStyle = C.dim; g.fillText(l, sx, y + 266); });
    y += 300 + 16;
    const bw = (SW - PAD * 2 - 14) / 2;
    this.rr(PAD, y, bw, 76, 22); g.fillStyle = C.accent; g.fill(); this.font(28, 700); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('Write a post', PAD + bw / 2, y + 48);
    this.hit(PAD, y, bw, 76, () => { this.sheet = 'compose'; this.sc.sheet = this.scT.sheet = 0; });
    this.rr(PAD + bw + 14, y, bw, 76, 22); g.fillStyle = C.card2; g.fill(); g.fillStyle = C.text; g.fillText('Take a selfie', PAD + bw + 14 + bw / 2, y + 48); g.textAlign = 'left';
    this.hit(PAD + bw + 14, y, bw, 76, () => this.app.phone?.selfie());
    y += 76 + 26;
    // why the city thinks what it thinks
    this.font(24, 700); g.fillStyle = C.dim; g.fillText('WHY IT CHANGED', PAD + 8, y + 20); this.font(21, 400); g.textAlign = 'right'; g.fillText(`Love ${Math.round(rep.love)} · Fear ${Math.round(rep.fear)}`, SW - PAD - 8, y + 20); g.textAlign = 'left'; y += 36;
    const H = rep.history, show = H.slice(0, this.allWhy ? 60 : 6), sg = v => (v > 0 ? '+' : '−') + (Math.abs(v) >= 9.95 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1).replace(/\.0$/, ''));
    if (H.length) { const hh = show.length * 74 + 20; this.rr(PAD, y, SW - PAD * 2, hh, 22); g.fillStyle = C.card; g.fill(); show.forEach((h, i) => { const ry = y + 10 + i * 74; if (ry > BOTTOM || ry < TOP - 80) return; if (i) { g.fillStyle = C.line; g.fillRect(PAD + 22, ry, SW - PAD * 2 - 44, 1); }
      this.font(24, 600); g.fillStyle = C.text; g.fillText(h.why.replace(/^./, c => c.toUpperCase()) + (h.n > 1 ? ' ×' + h.n : ''), PAD + 22, ry + 32, SW - PAD * 2 - 230); this.font(20, 400); g.fillStyle = C.dim; g.fillText([h.at, h.who].filter(Boolean).join(' · '), PAD + 22, ry + 60, SW - PAD * 2 - 230);
      g.textAlign = 'right'; const L = Math.abs(h.love) >= 0.05, F = Math.abs(h.fear) >= 0.05; this.font(23, 700); if (L) { g.fillStyle = h.love > 0 ? C.teal : C.red; g.fillText('Love ' + sg(h.love), SW - PAD - 22, ry + (F ? 32 : 45)); } if (F) { g.fillStyle = h.fear > 0 ? C.red : C.teal; g.fillText('Fear ' + sg(h.fear), SW - PAD - 22, ry + (L ? 60 : 45)); } g.textAlign = 'left'; }); y += hh + 12;
      if (H.length > 6) { this.font(23, 600); g.fillStyle = C.accent; g.fillText(this.allWhy ? 'Show less' : `Show all ${H.length}`, PAD + 22, y + 24); this.hit(PAD, y - 6, 300, 50, () => { this.allWhy = !this.allWhy; }); y += 46; } }
    else { this.font(25, 400); g.fillStyle = C.dim; g.fillText('Nothing has moved it yet.', PAD + 8, y + 30); y += 50; } y += 18;
    this.font(24, 700); g.fillStyle = C.dim; g.fillText('YOUR POSTS', PAD + 8, y + 20); y += 40;
    const mine = this.feed.posts.filter(p => p.author.me);
    for (const p of mine) { y += this.card(p, y) + 14; }
    if (!mine.length) { this.font(25, 400); g.fillStyle = C.dim; g.fillText('You have not posted today. They are waiting.', PAD + 8, y + 30); y += 60; }
    this.max.me = Math.max(0, y - y0 + 30 - (BOTTOM - TOP));
  }

  drawSheet() {
    const g = this.g, feed = this.feed, c = feed.context(); let y = TOP + 18 - (this.sc.sheet || 0), y0 = y;
    this.font(24, 400); g.fillStyle = C.dim;
    const intro = c.ctx === 'bad' ? (c.footage ? 'People saw what you did, and there is footage. Choose your words.' : 'People saw what you did. Nobody filmed it. Choose your words.') : c.ctx === 'good' ? 'They are talking about what you did today. Say something.' : 'Nothing much is happening. Say something anyway.';
    for (const l of this.wrap(intro, 24, 400, SW - 70)) { g.fillText(l, PAD + 8, y + 24); y += 34; }
    y += 14;
    const tones = [['humble', C.gold], ['apology', C.teal], ['deny', C.text], ['threaten', C.red]];
    for (const [tone, col] of tones) {
      const text = feed.preview(tone), lines = this.wrap(text, 28, 400, SW - PAD * 2 - 48), h = 62 + lines.length * 38 + 22;
      this.rr(PAD, y, SW - PAD * 2, h, 22); g.fillStyle = C.card; g.fill(); g.fillStyle = col; this.rr(PAD, y + 18, 6, h - 36, 3); g.fill();
      this.font(22, 800); g.fillStyle = col; g.fillText(VLABEL[tone][0].toUpperCase(), PAD + 26, y + 40);
      this.font(21, 400); g.fillStyle = C.dim; g.textAlign = 'right'; g.fillText(VLABEL[tone][1], SW - PAD - 24, y + 40); g.textAlign = 'left';
      this.font(28, 400); g.fillStyle = C.text; lines.forEach((l, i) => g.fillText(l, PAD + 26, y + 84 + i * 38));
      this.hit(PAD, y, SW - PAD * 2, h, () => { this.app.phone?.post(tone); this.sheet = null; this.tab = 'feed'; this.sc.feed = this.scT.feed = 0; });
      y += h + 14;
    }
    this.max.sheet = Math.max(0, y - y0 + 30 - (BOTTOM - TOP));
  }
}

const VLABEL = { humble: ['Humble', 'charm them'], apology: ['Apologise', 'sound sorry'], deny: ['Deny', 'it never happened'], threaten: ['Threaten', 'remind them who you are'] };
