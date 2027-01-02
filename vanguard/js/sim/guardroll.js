// HIS GUARDS, THE ROLL: who serves him, at what rank, and what it costs. (How they look and stand is sim/guards.js, which is only read at the fortress.)
// They are hired like his other people, but they are few and dear: the fortress holds 2 at tier 1 and 24 at tier 6, one recruit comes at a time,
// and every rank is tougher and is paid more. Up to eight may follow him outside; the rest guard his places. Nothing can kill one of them.
import { PAYDAY } from './staff.js';

export const COUNT = [0, 2, 4, 8, 12, 18, 24];          /* how many the fortress holds, by its tier */
export const OUT = 8;                                    /* how many may follow him outside */
export const RECRUIT = 30000, EVERY = 360;               /* what a recruit costs to sign, and the seconds until the next one stands at the gate */
/* tough: how much more he takes than a guard; xp: paydays served (a fight counts too) until he is raised by himself; cost: to raise him now */
export const RANKS = [
  { id: 'guard', name: 'Guard', wage: 3000, tough: 1, xp: 0, cost: 0, text: 'Helm, shoulder plates, a short cape and the spear.' },
  { id: 'veteran', name: 'Veteran', wage: 4000, tough: 1.25, xp: 6, cost: 40000, text: 'A second plate on each shoulder and a longer cape.' },
  { id: 'elite', name: 'Elite', wage: 5500, tough: 1.5, xp: 16, cost: 90000, text: 'Three plates on each shoulder, a ridged helm and a longer cape still.' },
  { id: 'captain', name: 'Captain', wage: 8000, tough: 2, xp: 32, cost: 180000, text: 'The gold crest, the long cape and a shield. One captain for every eight guards.' },
];
/* what he can tell those who are out with him (the small wheel: hold the key) */
export const ORDERS = [
  { id: 'follow', icon: '\u25B2', name: 'Follow me', text: 'Up to eight, in a V' },
  { id: 'hold', icon: '\u25C6', name: 'Guard here', text: 'They hold this place' },
  { id: 'attack', icon: '\u2726', name: 'Attack', text: 'Every enemy near you' },
  { id: 'rescue', icon: '\u271A', name: 'Rescue people', text: 'They catch whoever falls' },
  { id: 'home', icon: '\u2302', name: 'Go home', text: 'Back to the Fortress' },
];
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const LAST = ['Adair', 'Brandt', 'Calloway', 'Dray', 'Eskola', 'Farrow', 'Galt', 'Harrow', 'Ibarra', 'Joss', 'Keane', 'Lund', 'Marek', 'Nakoa', 'Oduya', 'Pell', 'Quill', 'Rask', 'Soren', 'Tamsin', 'Ulloa', 'Varga', 'Wren', 'Yarrow', 'Zell', 'Acker', 'Bohm', 'Corvin', 'Devan', 'Emery', 'Fenn', 'Garrick', 'Holt', 'Ives', 'Jarn', 'Kessel', 'Lorne', 'Maddox', 'Nyland', 'Orrin'];
const num = (x, a, b, or) => Number.isFinite(+x) ? Math.max(a, Math.min(b, +x)) : or, usd = n => '$' + Math.round(n).toLocaleString('en-US');

export class GuardRoll {
  constructor(app) { this.app = app; this.s = { on: [], next: 0, seq: 1, pay: PAYDAY, gift: 0, order: '', at: null }; this.v = 0; }
  get os() { return this.app.phone?.os; }
  get max() { return COUNT[Math.min(6, this.app.fort?.s.tier | 0)] || 0; }
  get wages() { return this.s.on.reduce((n, g) => n + RANKS[g.rank].wage, 0); }
  get outside() { return this.s.on.filter(g => g.out); }
  get waiting() { return this.s.on.length < this.max && this.s.next <= 0; }          /* a recruit stands at the gate */
  rank(g) { return RANKS[g.rank]; }
  title(g) { return RANKS[g.rank].name + ' ' + g.name; }
  captains() { return this.s.on.filter(g => g.rank === 3).length; }
  captainRoom() { return Math.max(1, Math.ceil(this.s.on.length / 8)); }
  _name() { const used = new Set(this.s.on.map(g => g.name)); for (let i = 0; i < 60; i++) { const n = LAST[(Math.random() * LAST.length) | 0]; if (!used.has(n)) return n; } return 'No. ' + this.s.seq; }
  _new(rank = 0) { const s = this.s, g = { n: s.seq++, name: this._name(), rank, xp: RANKS[rank].xp, out: 0, got: 0, late: 0 }; s.on.push(g); this.v++; return g; }
  data() { const s = this.s; return { on: s.on.map(g => ({ n: g.n, name: g.name, rank: g.rank, xp: Math.round(g.xp * 10) / 10, out: g.out ? 1 : 0, got: Math.round(g.got), late: g.late })), next: Math.round(s.next), seq: s.seq, pay: Math.round(s.pay), gift: s.gift ? 1 : 0 }; }
  load(d) {
    const s = this.s = { on: [], next: num(d?.next, 0, EVERY, 0), seq: num(d?.seq, 1, 1e9, 1) | 0, pay: num(d?.pay, 0, PAYDAY, PAYDAY), gift: d?.gift ? 1 : 0 }, seen = new Set(); let out = 0;
    for (const q of Array.isArray(d?.on) ? d.on : []) { if (s.on.length >= 24) break; const n = num(q?.n, 1, 1e9, 0) | 0; if (!n || seen.has(n)) continue; seen.add(n); const o = q.out && out < OUT ? 1 : 0; out += o; s.on.push({ n, name: String(q.name || 'Guard').replace(/[^\p{L}\p{N} .'-]/gu, '').slice(0, 24) || 'Guard', rank: num(q.rank, 0, 3, 0) | 0, xp: num(q.xp, 0, 1e6, 0), out: o, got: num(q.got, 0, 1e12, 0), late: num(q.late, 0, 9, 0) | 0 }); s.seq = Math.max(s.seq, n + 1); }
    s.order = out ? 'follow' : ''; s.at = null; this.v++;
  }
  // ---------------------------------------------------------------- orders
  get order() { return this.outside.length ? (this.s.order || 'follow') : ''; }
  command(id) {
    const s = this.s, app = this.app, p = app.player.pos, T = (a, b) => app.hud?.toast?.(a, b);
    if (!s.on.length) { T('The Guard', app.fort?.owned ? 'Nobody is on the roll yet. Open Crew on your phone.' : 'Guards serve at the Fortress. Build it first.'); return false; }
    if (id === 'follow') { let n = this.outside.length; if (!n || s.order === 'home') for (const g of s.on.filter(g => !g.out && !g.spent).sort((a, b) => b.rank - a.rank || a.n - b.n)) { if (n >= OUT) break; g.out = 1; n++; }          /* spent: dazed three times, he sits this fight out */ s.order = 'follow'; s.at = null; T('The Guard', n === 1 ? 'One guard flies with you.' : `${n} guards fly with you.`); }
    else if (!this.outside.length) { T('The Guard', 'None of them is with you. Call them first.'); return false; }
    else if (id === 'hold') { s.order = 'hold'; s.at = [p.x, p.y, p.z, app.player.mode === 'ground' ? 0 : 1]; T('The Guard', 'They hold this place until you call them.'); }
    else if (id === 'attack') { s.order = 'attack'; s.at = null; T('The Guard', 'They go for every enemy near you.'); }
    else if (id === 'rescue') { s.order = 'rescue'; s.at = null; T('The Guard', 'They look out for people in danger.'); }
    else if (id === 'home') { s.order = 'home'; s.at = null; T('The Guard', 'They fly home to the Fortress.'); }
    else return false;
    this.v++; app.audio?.ui?.('tap'); return true;
  }
  /* one of them has reached home (sim/guards.js says so) */
  home(g) { g.out = 0; this.v++; if (!this.outside.length) { this.s.order = ''; this.os?.save(); } }
  /* the key: a tap calls them or sends them home, holding it opens the wheel */
  keys(dt, input) {
    const app = this.app; if (!this.s.on.length || app.phone?.isOpen || app.saga?.scene || app.menu?.screen || app.trial?.on) { this.wheel = null; this.held = 0; this._hud(); return; }
    const d = input.down('guards') || input.pressed('guards'); if (d) { this.held = (this.held || 0) + dt; if (this.held > 0.28 && !this.wheel) this.wheel = { x: 0, y: 0, i: Math.max(0, ORDERS.findIndex(o => o.id === this.order)) }; }
    if (this.wheel) { const W = this.wheel, n = ORDERS.length; W.x = cl(W.x + input.look.x * -9, -1, 1); W.y = cl(W.y + input.look.y * -9, -1, 1); input.look.x = input.look.y = 0; if (Math.hypot(W.x, W.y) > 0.35) { const a = (Math.atan2(W.x, W.y) + 6.2832) % 6.2832, i = Math.round(a / 6.2832 * n) % n; if (i !== W.i) { W.i = i; app.audio?.ui?.('tap'); } } }
    if (!d && this.held > 0) { if (this.wheel) { const o = ORDERS[this.wheel.i]; this.wheel = null; this.command(o.id); } else this.command(this.order === 'follow' ? 'home' : 'follow'); this.held = 0; }
    this._hud();
  }
  _hud() {
    const app = this.app, W = this.wheel; if (!this.we) { if (!W || !app.hud?.root) return; this.we = document.createElement('div'); this.we.className = 'hud-wheel'; app.hud.root.append(this.we); }
    const w = W ? 'w' + W.i : ''; if (w === this._w) return; this._w = w; this.we.style.display = W ? 'block' : 'none'; const n = ORDERS.length;
    if (W) this.we.innerHTML = ORDERS.map((o, i) => { const a = i / n * 6.2832; return `<i class="${i === W.i ? 'on' : ''}" style="left:${50 + 34 * Math.sin(a)}%;top:${50 - 34 * Math.cos(a)}%"><b>${o.icon}</b></i>`; }).join('') + `<span>${ORDERS[W.i].name}<small>${ORDERS[W.i].text}</small></span>`;
  }
  // ---------------------------------------------------------------- hiring
  why() { const f = this.app.fort; if (!f?.owned) return 'Guards serve at the Fortress. Build it first.'; if (this.s.on.length >= this.max) return this.max >= 24 ? 'Twenty-four guards: the Fortress is full.' : `The Fortress holds ${this.max} guards at this tier. A bigger one holds more.`; if (this.s.next > 0) return `No recruit at the gate. The next one comes in ${Math.max(1, Math.ceil(this.s.next / 60))} min.`; return ''; }
  hire() {
    const os = this.os, w = this.why(); if (w) { os?.say(w); return null; } if (!os.spend(RECRUIT, 'A guard is sworn in')) return null;
    const g = this._new(0); g.got = RECRUIT; this.s.next = EVERY; os.text('crew', `${this.title(g)}, sir. Sworn in. I take my post at the Fortress.`, { from: this.title(g) }); this.app.audio?.ui('notify'); os.save(); return g;
  }
  promoCost(g) { return g.rank < 3 ? RANKS[g.rank + 1].cost : 0; }
  cannot(g) { if (g.rank >= 3) return 'Captain: the top.'; if (g.rank === 2 && this.captains() >= this.captainRoom()) return 'One captain for every eight guards.'; return ''; }
  promote(g) { const os = this.os, w = this.cannot(g); if (w) { os?.say(w); return false; } if (!os.spend(this.promoCost(g), `${this.title(g)}: raised`)) return false; this._raise(g); os.save(); return true; }
  _raise(g) { g.rank++; g.xp = Math.max(g.xp, RANKS[g.rank].xp); this.v++; this.os?.text('crew', `${RANKS[g.rank].name} now, sir. The armour fits.`, { from: this.title(g) }); }
  follow(g, on = !g.out) { if (on && !g.out && this.outside.length >= OUT) { this.os?.say(`Eight follow you at most. Send one home first.`); return false; } g.out = on ? 1 : 0; this.v++; this.os?.save(); return true; }
  dismiss(g) { const i = this.s.on.indexOf(g); if (i < 0) return false; this.s.on.splice(i, 1); this.v++; this.os?.text('crew', 'It was an honour, sir.', { from: this.title(g) }); this.os?.save(); return true; }
  /* a fight they stood in counts like a payday served */
  fought(g, k = 1) { g.xp += k; this._due(g); }
  _due(g) { if (g.rank < 3 && g.xp >= RANKS[g.rank + 1].xp && !this.cannot(g)) this._raise(g); }
  _payday() {
    const os = this.os, L = this.s.on.slice(); if (!L.length || !os) return; let paid = 0, n = 0, late = 0;
    for (const g of L) { const w = RANKS[g.rank].wage; if (os.s.money >= w + paid) { paid += w; n++; g.got += w; g.late = 0; g.xp += 1; this._due(g); } else if (++g.late >= 3) { this.dismiss(g); } else late++; }
    if (paid) os.pay(-paid, `Guards: ${n} ${n === 1 ? 'wage' : 'wages'}`); if (late) os.text('crew', `The guard was not paid: ${late} ${late === 1 ? 'man' : 'of us'}. We hold the posts. Three times, and a guard hands back the spear.`, { from: this.title(L[0]) }); os.save();
  }
  step(dt) {
    const s = this.s, f = this.app.fort; if (!f?.owned) return;
    /* the founding pair: whoever has a fortress has two at its gate, old saves included */
    if (!s.gift) { s.gift = 1; if (!s.on.length) { this._new(0); this._new(0); this.os?.text('crew', 'Two of us hold your gate, sir. More will come when you send for them: open Crew.', { from: this.title(s.on[0]) }); } }
    if (s.on.length < this.max && s.next > 0) { s.next -= dt; if (s.next <= 0) { s.next = 0; this.os?.notify?.('Crew', 'A recruit for the guard stands at the gate of the Fortress.', 'crew'); } }
    if (s.on.length && (s.pay -= dt) <= 0) { s.pay = PAYDAY; this._payday(); }
    while (this.outside.length > OUT) this.outside.pop().out = 0;
  }
}
export { usd as guardUsd };
