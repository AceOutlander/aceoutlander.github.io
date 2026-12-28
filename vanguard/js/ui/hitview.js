// F2: the hit view. Draws, over the picture, every body's collision shape, the path the fist really took and the area a
// punch searched, and lists what the last punches touched. Off unless asked for; it never changes the game.
import * as THREE from 'three/webgpu';

const V = new THREE.Vector3(), W = new THREE.Vector3(), O = { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.26 };

export class HitView {
  constructor(app) { this.app = app; this.on = false; addEventListener('keydown', e => { if (e.code === 'F2' && !e.repeat) { e.preventDefault(); this.toggle(); } }); if (new URLSearchParams(location.search).has('hits')) this.toggle(true); }
  toggle(on = !this.on) {
    this.on = on; if (on && !this.c) { this.c = document.createElement('canvas'); this.c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9'; document.body.append(this.c); }
    if (this.c) this.c.style.display = on ? '' : 'none';
  }
  _to(v) { V.copy(v).project(this.cam); return V.z < 1 && V.z > -1 ? [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h] : null; }
  _ball(g, p, r, col, fill) { const q = this._to(p); if (!q) return; W.setFromMatrixColumn(this.cam.matrixWorld, 0).multiplyScalar(r).add(p); const e = this._to(W); if (!e) return; g.beginPath(); g.arc(q[0], q[1], Math.max(1, Math.hypot(e[0] - q[0], e[1] - q[1])), 0, 6.3); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = col; g.stroke(); }
  _capsule(g, a, b, r, col) { this._ball(g, a, r, col); this._ball(g, b, r, col); const p = this._to(a), q = this._to(b); W.setFromMatrixColumn(this.cam.matrixWorld, 0).multiplyScalar(r).add(a); const e = this._to(W); if (!p || !q || !e) return; const k = Math.hypot(e[0] - p[0], e[1] - p[1]); g.strokeStyle = col; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(p[0] + k * s, p[1]); g.lineTo(q[0] + k * s, q[1]); } g.stroke(); }
  frame() {
    if (!this.on) return; const app = this.app, c = this.c, H = app.hits, g = c.getContext('2d'), now = app.time; this.cam = app.gfx.camera; this.w = innerWidth; this.h = innerHeight; if (c.width !== this.w || c.height !== this.h) { c.width = this.w; c.height = this.h; } g.clearRect(0, 0, this.w, this.h); g.lineWidth = 1.5;
    const p = app.player.pos, last = H.log[H.log.length - 1];
    for (const ag of app.crowd.around(p.x, p.z, 30)) { H.body(ag, O); this._capsule(g, O.a, O.b, O.r, last?.hit === ag && now - last.t < 3 ? '#ff4a3a' : ag.state === 5 ? '#8a8a8a' : ag.kind ? '#ffb02e' : '#4fd0ff'); }
    if (last && now - last.t < 3) { if (last.area) this._ball(g, last.area.at, last.area.r, '#ff4a3a', 'rgba(255,70,50,.13)'); g.strokeStyle = '#7dff6a'; g.lineWidth = 3; g.beginPath(); let up = false; for (const q of last.path) { const s = this._to(q); if (!s) { up = false; continue; } up ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); up = true; } g.stroke(); for (const q of last.path) this._ball(g, q, 0.13, '#7dff6a'); }
    g.font = '13px monospace'; g.textAlign = 'right'; const L = H.log.slice(-10).reverse(); g.fillStyle = 'rgba(8,10,14,.72)'; g.fillRect(this.w - 470, 130, 456, 26 + L.length * 18); g.fillStyle = '#fff'; g.fillText('HIT VIEW (F2)', this.w - 24, 148); L.forEach((s, i) => { g.fillStyle = s.what === 'nothing' ? '#9fb0bd' : '#ffb39c'; g.fillText(`#${s.id} ${s.kind || 'punch'}: ${s.what}${s.near !== undefined ? ' · fist to body ' + s.near.toFixed(2) + ' m' : ''}`, this.w - 24, 168 + i * 18); });
  }
}
