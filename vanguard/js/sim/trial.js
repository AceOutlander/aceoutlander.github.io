// Training missions: a power he does not own yet, lent to him for a minute on the pitch of the Harrow Bowl, against men who
// have been hired for it. What happens there stays there: name, record and experience are put back as they were.
import { S } from './crowd.js';
import { card } from './training.js';

const N = { freeze: 4, clap: 4, xray: 3, slow: 3, upper: 2, pound: 4, shield: 25, bullets: 30, stand: 5, kneel: 4 };
const SAY = {
  freeze: 'Turn 4 of them to ice at once', clap: 'Knock 4 of them down with it', xray: 'Switch it on and look around for 3 seconds', slow: 'Knock 3 of them out while time is slow', upper: 'Send 2 of them into the air', pound: 'Take 4 of them out of the fight with it',
  shield: 'Let 25 bullets hit the shield', bullets: 'Stop 30 bullets in the air', stand: 'Stand in the open for 5 seconds with it', kneel: 'Bring 4 of them to their knees',
};

export class Trial {
  constructor(app) { this.app = app; this.on = null; }
  can(k) { return k in N; }
  // why not now, or ''
  why() { const a = this.app; if (this.on) return 'A trial is running'; if (!a.bowl) return 'The Bowl is closed'; if (a.stadium?.ev) return 'There is an event at the Bowl. Try again when it is over'; if (a.rival?.on || a.siege?.on || a.escalation.level > 0 || a.saga?.scene || a.conductor?.busy) return 'Not in the middle of a fight'; if (a.powers.held || a.home?.asleep || a.decor?.on) return 'Not with his hands full'; return ''; }
  start(k) {
    const app = this.app, K = app.skills, p = app.player, r = app.rep, G = app.progress; if (this.why()) return false;
    this.was = { x: p.pos.x, y: p.pos.y, z: p.pos.z, mode: p.mode, yaw: p.yaw, love: r.love, fear: r.fear, followers: r.followers, crim: r.crim, owed: r.owed, blood: r.blood, history: r.history.slice(), xp: G.xp, stats: { ...G.stats }, sel: K.sel, timer: app.crimes.timer, tx: app.phone?.os?.s.money };
    K._stop(); K.real = { ...K.pw }; K.trial = k; if (k in K.pw) K.pw[k] = 3; K.sel = k; const b = app.bowl; p.teleport(b.x, app.solids.groundAt(b.x, b.z + 14) + 0.05, b.z + 14); p.mode = 'ground'; p.yaw = app.cam.yaw = 0; app.cam.pitch = -0.06; this.on = { k, n: 0, t: 0, left: 75, end: 0, down: new Set(), c: null }; this._men();
    if (!this.el) { this.el = document.createElement('div'); this.el.className = 'hud-tr'; app.hud.root.append(this.el); } this.el.style.display = ''; app.audio?.play?.('whistle', p.pos.x, p.pos.y + 2, p.pos.z, { gain: 0.5 }); return true;
  }
  _men() {
    const app = this.app, o = this.on, p = app.player.pos, f = app.cam.yaw, thugs = []; this._clear(); for (let i = 0; i < 6; i++) { const a = f + (i - 2.5) * 0.17, d = (o.k === 'pound' ? 5 : 9) + (i % 2) * 2.5, x = p.x - Math.sin(a) * d, z = p.z - Math.cos(a) * d, m = app.troubles._man(0, x, z, Math.atan2(p.x - x, p.z - z), 'aim_pistol'); if (m) { m.mode = 'shoot'; m.ag.brave = 0.8; m.shotT = 0.8 + i * 0.12; thugs.push(m); } }
    o.c = { id: ++app.crimes.count, kind: 'trial', state: 'active', t: 0, seenHero: true, victims: [], thugs, x: p.x, z: p.z - 9, limit: 1e9, place: 'the Harrow Bowl', what: 'Training', radio: '', eased: true }; app.crimes.list.push(o.c);
  }
  _clear() { const app = this.app, c = this.on?.c; if (!c) return; for (const t of c.thugs) if (app.crowd.byPerson.get(t.ag.id) === t.ag) { if (t.ag.custody) { const L = app.custody.men, i = L.indexOf(t.ag.custody); if (i >= 0) L.splice(i, 1); t.ag.custody = null; } app.crowd.remove(t.ag); } const i = app.crimes.list.indexOf(c); if (i >= 0) app.crimes.list.splice(i, 1); this.on.c = null; }
  step(dt) {
    const o = this.on; if (!o) return; const app = this.app, K = app.skills, p = app.player; o.t += dt; app.crimes.timer = Math.max(app.crimes.timer, 20); app.escalation.threat = 0; if (o.end) { if ((o.end -= dt) <= 0) this.stop(true); return; } o.left -= dt; if ((K.cd[o.k] || 0) > app.time + 3) K.cd[o.k] = app.time + 3;
    const T = o.c.thugs, up = K.slowOn > 0; for (const t of T) { const a = t.ag; if (a.state === S.DOWN && !o.down.has(a)) { o.down.add(a); if (o.k !== 'slow' || up) { if (['clap', 'upper', 'slow'].includes(o.k)) o.n++; } } }
    if (o.k === 'pound' && (app.skills.left('pound') > 0 || o.n)) o.n = Math.max(o.n, T.filter(t => t.ag.state === S.DOWN || t.mode === 'surrender').length); if (o.k === 'freeze') o.n = Math.max(o.n, T.filter(t => K.iced.has(t.ag)).length); else if (o.k === 'xray') { if (K.xT > 0) o.n += dt; } else if (o.k === 'stand') { if (app.paths.standT > 0) o.n += dt; } else if (o.k === 'kneel') { if (app.paths.kneelT > 0) o.n = Math.max(o.n, T.filter(t => t.mode === 'surrender').length); } else if (o.k === 'shield' || o.k === 'bullets') { o.n += K.tally || 0; } K.tally = 0;
    const gone = Math.hypot(p.pos.x - app.bowl.x, p.pos.z - app.bowl.z) > 170; if (o.n >= N[o.k]) this._end(true); else if (o.left <= 0 || gone) this._end(false); else if (T.every(t => t.ag.state === S.DOWN || ['surrender', 'gone', 'out', 'down', 'arrested'].includes(t.mode)) && (o.wait = (o.wait || 0) + dt) > 2.5) { o.wait = 0; o.down.clear(); this._men(); }
    const s = `<b>${card(o.k).label}</b><span>${SAY[o.k]}</span><i>${Math.min(N[o.k], Math.floor(o.n))} / ${N[o.k]}</i><em>${Math.max(0, Math.ceil(o.left))} s</em><small><kbd>${app.input.label('power')}</kbd> use it</small>`; if (s !== this._s && !o.end) { this._s = s; this.el.innerHTML = s; }
  }
  _end(good) { const o = this.on, app = this.app, G = app.progress; o.end = good ? 2.2 : 1.6; o.good = good; const first = good && !G.pr.tried.includes(o.k); if (first) G.pr.tried.push(o.k); o.first = first; this.el.innerHTML = `<b>${good ? 'That is how it works' : 'Not this time'}</b><span>${first ? 'First time: 100 experience' : 'Back to where he was'}</span>`; this._s = ''; app.audio?.ui?.(good ? 'notify' : 'tap'); }
  // everything back as it was; open = show the page he came from
  stop(open) {
    const o = this.on, app = this.app, K = app.skills, w = this.was, r = app.rep, G = app.progress, p = app.player; if (!o) return; this._clear(); app.custody?.guns?.splice?.(0); this.on = null; this.el.style.display = 'none'; K._stop(); app.paths.standT = app.paths.kneelT = 0; for (const k in K.real) K.pw[k] = K.real[k]; K.real = null; K.trial = null; K.sel = K.owned.includes(w.sel) ? w.sel : K.owned[0] || '';
    for (const k of ['love', 'fear', 'followers', 'crim', 'owed', 'blood', 'history']) r[k] = w[k]; G.xp = w.xp; Object.assign(G.stats, w.stats); app.crimes.timer = Math.max(8, w.timer); p.teleport(w.x, w.y, w.z); p.mode = w.mode; p.yaw = app.cam.yaw = w.yaw; if (o.first) G.gain(100); G.save(); if (open) { app.menu.pause(); app.menu.sk = o.k; app.menu.act('training'); }
  }
}
