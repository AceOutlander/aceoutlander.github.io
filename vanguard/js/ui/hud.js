// The heads-up display: Love and Fear, speed and height, short control hints that change with what he is doing,
// Vanguard's lines as text, and a notice for each deed saying who saw it.
import { Vector3 } from 'three/webgpu';

const PV = new Vector3();
const LABEL = {
  rescue: 'Rescue', crime_stopped: 'Crime stopped', crime_ignored: 'Crime ignored', civilian_hurt: 'Civilians hurt', attack_police: 'Police attacked',
  attack_military: 'Military attacked', property: 'Property damage', building_down: 'Building destroyed', intimidate: 'Intimidation', flyby: 'Fly-by',
  lowtide: 'LOW TIDE', stillwater: 'Operation STILLWATER', selfie: 'Selfie', speech: 'Public statement', plane: 'Flight emergency', leak: 'Footage leaked', escalation: 'Response', rival: 'Rival', mission: 'Help call', post: 'Post',
};

export class Hud {
  constructor(app, root) {
    this.app = app; this.root = root;
    root.hidden = false;
    root.innerHTML = `
      <div class="hud-meters">
        <div class="hud-name">VANGUARD</div>
        <div class="meter love"><span>Love</span><div class="bar"><div class="fill"></div></div><span class="val">0</span></div>
        <div class="meter fear"><span>Fear</span><div class="bar"><div class="fill"></div></div><span class="val">0</span></div>
        <div class="meter crim" style="display:none"><span>Criminals fear you</span><div class="bar"><div class="fill"></div></div><span class="val">0</span></div>
        <div class="hud-sub"></div>
      </div>
      <div class="hud-toasts"></div>
      <div class="hud-news"><b></b><span></span></div>
      <div class="hud-reticle"></div>
      <div class="hud-line"></div>
      <div class="hud-flight"></div>
      <div class="hud-phone"></div>
      ${'<div class="hud-way call"><i></i><span></span></div>'.repeat(6)}
      <div class="hud-way"><i></i><span></span></div>
      <div class="hud-hints"></div>`;
    const q = s => root.querySelector(s);
    this.el = { love: q('.meter.love'), fear: q('.meter.fear'), crim: q('.meter.crim'), sub: q('.hud-sub'), toasts: q('.hud-toasts'), reticle: q('.hud-reticle'), line: q('.hud-line'), flight: q('.hud-flight'), hints: q('.hud-hints'), news: q('.hud-news'), phone: q('.hud-phone'), ways: [...root.querySelectorAll('.hud-way')] };
    this._t = 0; this._hintKey = ''; this._lineT = 0;
    app.rep.on((ev, d) => this.notice(ev, d));
  }

  // a deed was logged: say what it was and who saw it
  notice(ev, d) {
    if (ev.type === 'rival' && Math.abs(d.love || 0) + Math.abs(d.fear || 0) < 0.05) return;
    if (!ev.witnesses && !ev.killed && this.app.rival?.fighting) return;          /* no small change while they fight */
    if (ev.unknown && ev.type === 'property') return;          /* one line for the deaths is enough */
    if (ev.theirs) { if (ev.type === 'property' || this.app.time - (this._theirT || -9) < 3) return; this._theirT = this.app.time; const t = document.createElement('div'); t.className = 'toast cold'; t.innerHTML = `<b>${ev.why.replace(/^./, c => c.toUpperCase())}${ev.killed ? ' · ' + ev.killed + ' killed' : ''}</b>That is on them, not on you. ${ev.witnesses ? ev.witnesses + (ev.witnesses === 1 ? ' witness' : ' witnesses') : 'Nobody saw it'}.`; const box = this.el.toasts; box.prepend(t); while (box.children.length > 5) box.lastChild.remove(); setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 5800); return; }
    { const k = (ev.why || ev.type) + (ev.witnesses > 0), L = this._last, n = performance.now(); if (L && L.k === k && n - L.at < 9000 && L.el.isConnected && !L.el.classList.contains('out')) { ev = { ...ev, killed: (ev.killed || 0) + (L.ev.killed || 0), hurt: (ev.hurt || 0) + (L.ev.hurt || 0), saved: (ev.saved || 0) + (L.ev.saved || 0), witnesses: Math.max(ev.witnesses, L.ev.witnesses), filmed: Math.max(ev.filmed || 0, L.ev.filmed || 0), why: ev.why }; d = { love: (d.love || 0) + (L.d.love || 0), fear: (d.fear || 0) + (L.d.fear || 0) }; L.el.remove(); ev.n = (L.ev.n || 1) + 1; } this._last = { k, at: n, ev, d, el: null }; }
    const t = document.createElement('div');
    const seen = ev.witnesses > 0;
    const bad = (d.love || 0) < 0;
    t.className = 'toast' + (seen ? (bad ? ' bad' : '') : ' unseen');
    this._last.el = t;
    const parts = []; if (ev.n) parts.push('×' + ev.n);
    if (ev.killed) parts.push(ev.killed + ' killed');
    if (ev.hurt) parts.push(ev.hurt + ' hurt');
    if (ev.saved) parts.push(ev.saved + ' saved');
    const who = !seen ? (ev.unknown ? 'Nobody saw who did it. Cause unknown.' : 'No witnesses. Nobody will know.') : ev.witnesses + (ev.witnesses === 1 ? ' witness' : ' witnesses') + (ev.filmed ? ', ' + ev.filmed + ' filming' : '');
    const delta = seen ? ` <span style="color:${bad ? '#ff8f7d' : '#f0b27a'}">${fmt(d.love, 'Love')}${fmt(d.fear, 'Fear')}</span>` : '';
    const moved = [['Love', d.love], ['Fear', d.fear]].filter(q => Math.abs(q[1] || 0) >= 0.05).map(([n, v]) => `${n} ${v > 0 ? '+' : '−'}${Math.abs(v) >= 9.95 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1).replace(/\.0$/, '')}`).join(', ');
    if (seen && moved) t.innerHTML = `<b style="color:${bad ? '#ff8f7d' : '#f0b27a'}">${moved}</b>${(ev.why || LABEL[ev.type] || ev.type).replace(/^./, c => c.toUpperCase())}${ev.n ? ' ×' + ev.n : ''}, ${who}`;
    else t.innerHTML = `<b>${LABEL[ev.type] || ev.type}${parts.length ? ' · ' + parts.join(', ') : ''}</b>${who}${delta}`;
    const box = this.el.toasts;
    box.prepend(t);
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(() => t.classList.add('out'), 5200);
    setTimeout(() => t.remove(), 5800);
    for (const [k, v] of [['love', d.love], ['fear', d.fear]]) if (v) { const m = this.el[k]; m.classList.add('bump'); setTimeout(() => m.classList.remove('bump'), 500); }
  }

  // a headline slides in at the top, holds, and leaves
  headline(item) {
    const n = this.el.news;
    n.className = 'hud-news on ' + item.tone;
    n.querySelector('b').textContent = item.outlet; n.querySelector('span').textContent = item.text;
    clearTimeout(this._newsT); this._newsT = setTimeout(() => n.classList.remove('on'), 7500);
  }

  toast(title, text, cls = '') {
    { const k = title + '|' + text, n = performance.now(); if (this._lastToast === k && n - this._lastToastT < 5000) return; this._lastToast = k; this._lastToastT = n; }          /* the same line again straight away is shown once */
    const t = document.createElement('div');
    t.className = 'toast ' + cls;
    if (cls === 'radio') this.app.audio?.ui('radio');
    t.innerHTML = `<b>${title}</b>${text}`;
    const box = this.el.toasts; box.prepend(t);
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(() => t.classList.add('out'), 6500); setTimeout(() => t.remove(), 7100);
  }

  // the phone buzzed in his pocket: how many posts are waiting, and who from
  phoneChip(n, p, quiet, silent) {
    const c = this.el.phone;
    if (!n) { c.classList.remove('on'); return; }
    if (silent && !c.classList.contains('on')) return;          /* an unimportant post only counts up a chip that is already showing */
    c.innerHTML = `<b>HARK</b><span>${n} new ${n === 1 ? 'post' : 'posts'}${p ? ' · ' + p.author.name : ''}</span><kbd>${this.app.input.label('phone')}</kbd>`;
    c.classList.add('on'); if (!quiet) { c.classList.remove('buzz'); void c.offsetWidth; c.classList.add('buzz'); }
  }

  // Vanguard speaks. mode: 'public' or 'private'
  say(text, mode = 'public', seconds = 3.6, who = 'VANGUARD') {
    const l = this.el.line;
    l.className = 'hud-line on' + (mode === 'private' ? ' private' : '');
    l.innerHTML = `<small>${who}${mode === 'private' ? ' · UNHEARD' : ''}</small>${text}`;
    this._lineT = seconds;
  }

  // Labels that would cover each other are moved apart.
  // Markers over places in the world: the two that matter most (sim/calm.js; all of them with "Show all"), one for a place marked on the map. A place out of view
  // sits at the edge of the screen on the side to turn to.
  markers(cam, hide) {
    { const n = performance.now(); this._threats(cam, Math.min(0.1, (n - (this._thrT || n)) / 1000), hide); this._thrT = n; }
    const app = this.app, calls = app.missions.live(), w = app.waypoint, p = app.player.pos, W = innerWidth, H = innerHeight;
    const rv = app.rival, foe = rv?.on && !['gone', 'scene', 'down'].includes(rv.state) ? (this._foe || (this._foe = { pos: rv.view, get what() { return rv.name; }, get kind() { return ['ally', 'follow', 'leave'].includes(rv.visiting) ? 'visit' : 'foe'; } })) : null, lead = app.stadium?.lead() || app.conductor?.lead() || app.family?.lead() || app.rewards?.tributes.lead(), N = this.el.ways.length - 1, at = app.calm.pick(calls, [[9.5, foe], [6, lead]]); at.length = N; at[N] = w && !w.mission ? w : null;
    const placed = this._placed || (this._placed = []); placed.length = 0;
    for (let i = 0; i <= N; i++) {
      const el = this.el.ways[i], m = at[i], on = !!m && !hide && !(m.kind === 'plane' && app.powers.held?.kind === 'plane');
      if (el._on !== on) { el._on = on; el.classList.toggle('on', on); }
      if (!on) continue;
      const x = i < N ? m.pos.x : m.x, z = i < N ? m.pos.z : m.z;
      const v = PV.set(x, i < N ? (m.pos.y || 0) + (m.kind === 'plane' ? 9 : 2.5) : (m.y || 0) + 2.5, z).applyMatrix4(cam.matrixWorldInverse), t = Math.tan(cam.fov * Math.PI / 360), behind = v.z > -0.1, d = Math.max(0.1, Math.abs(v.z));
      let sx = W / 2 + v.x / (d * t * cam.aspect) * W / 2, sy = H / 2 - v.y / (d * t) * H / 2;
      if (behind) { sx = v.x < 0 ? -1 : W + 1; sy = H * 0.55; }
      const x0 = 34, x1 = W - 40, y0 = 130, y1 = H - 110, side = sx < x0 ? -1 : sx > x1 ? 1 : 0;
      sx = Math.max(x0, Math.min(x1, sx)); sy = Math.max(y0, Math.min(y1, sy));
      // clear of the meters on the left and of the messages on the right
      const ui = this._ui || (this._ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1); if (sx < 330 * ui) sy = Math.max(sy, 196 * ui); else if (sx > W - 400 * ui && this.el.toasts.children.length) sy = Math.max(sy, (30 + this.el.toasts.offsetHeight) * ui + 40);
      const dist = Math.hypot(x - p.x, z - p.z), text = (i < N ? m.what.split(',')[0] : m.label) + ' · ' + (dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1) + ' km') + (side < 0 ? '  ◀' : side > 0 ? '  ▶' : '');
      if (el._text !== text) { el._text = text; el.lastElementChild.textContent = text; }
      const flip = sx > W - 260;                       // near the right edge the label goes on the left of the pin
      if (el._flip !== flip) { el._flip = flip; el.classList.toggle('flip', flip); }
      { const w = 40 + text.length * 7.4 * ui, a0 = flip ? sx - w : sx, a1 = flip ? sx : sx + w, step = 34 * ui; let down = true; for (let t = 0; t < 6; t++) { const o = placed.find(o => a0 < o[1] && a1 > o[0] && Math.abs(sy - o[2]) < step - 1); if (!o) break; if (down && o[2] + step > y1) down = false; sy = o[2] + (down ? step : -step); } placed.push([a0, a1, sy]); }
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(${flip ? 'calc(-100% + 10px)' : '-10px'}, -100%)`;
    }
  }

  // Somebody fires at him from (x, z): a mark round the middle of the screen shows which way to turn. big: a shell or a rocket.
  threat(x, y, z, big = false) {
    const L = this._thr || (this._thr = Array.from({ length: 6 }, () => { const el = document.createElement('div'); el.className = 'hud-threat'; this.el.reticle.parentNode.append(el); return { el, t: 0, x: 0, z: 0 }; }));
    let s = L.find(o => o.t > 0 && Math.hypot(o.x - x, o.z - z) < 14) || L.reduce((a, b) => a.t <= b.t ? a : b); s.big = big || (s.t > 0 && s.big); s.t = s.big ? 1.6 : 0.9; s.x = x; s.y = y; s.z = z;
  }
  _threats(cam, dt, hide) {
    const p = this.app.player.view, R = Math.min(innerWidth, innerHeight) * 0.27, e = cam.matrixWorld.elements;
    for (const s of this._thr || []) {
      s.t = Math.max(0, s.t - dt); const dx = s.x - p.x, dz = s.z - p.z, rx = dx * e[0] + dz * e[2], fw = -(dx * e[8] + dz * e[10]), a = Math.atan2(rx, fw), seen = Math.abs(a) < Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * 0.8;
      const o = hide || (seen && !s.big) ? 0 : Math.min(1, s.t / 0.5); if (o !== s.o) { s.o = o; s.el.style.opacity = o.toFixed(2); s.el.style.display = o ? 'block' : 'none'; } if (!o) continue;
      if (s.k !== s.big) { s.k = s.big; s.el.classList.toggle('big', s.big); } s.el.style.transform = `translate(-50%, -50%) rotate(${a.toFixed(3)}rad) translateY(${-R.toFixed(0)}px)`;
    }
  }

  // a bracket on the one person his eyes are on, and what they are to him
  _stareMark(cam) {
    const app = this.app, ag = app.powers.stareAt; let e = this.stareEl; if (!e) { e = this.stareEl = document.createElement('div'); e.className = 'hud-stare'; e.innerHTML = '<i></i><b></b>'; this.root.appendChild(e); }
    if (!ag || app.crowd.byPerson.get(ag.id) !== ag) { if (this._st) { this._st = false; e.style.display = 'none'; } return; }
    const v = (this._sv || (this._sv = new Vector3())).set(ag.x, ag.y + 1.25, ag.z), d = v.distanceTo(cam.position); v.project(cam); if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { e.style.display = 'none'; this._st = false; return; }
    const w = this.root.clientWidth, h = this.root.clientHeight, s = Math.max(30, Math.min(190, h * 1.5 / Math.max(1, d))), bad = ag.kind !== 'thug', lost = !bad && app.time - (ag.staredAt ?? -99) < 20;
    this._st = true; e.style.display = 'block'; e.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`; e.style.setProperty('--s', s + 'px'); e.className = 'hud-stare' + (bad ? ' bad' : lost ? ' done' : ''); const t = bad ? (ag.kind ? 'Not a criminal' : 'Bystander: this frightens people') : lost ? 'He has lost his nerve' : 'Criminal: hold it'; if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
  }
  update(dt) {
    const app = this.app;
    if (this._lineT > 0) { this._lineT -= dt; if (this._lineT <= 0) this.el.line.classList.remove('on'); }
    this._t -= dt;
    if (this._t > 0) return;
    this._t = 0.1;
    const rep = app.rep, p = app.player, input = app.input, pw = app.powers;
    const cs = rep.crim >= 1; if (cs !== this._cs) { this._cs = cs; this.el.crim.style.display = cs ? '' : 'none'; }
    for (const [k, v] of [['love', rep.love], ['fear', rep.fear], ['crim', rep.crim]]) {
      const m = this.el[k];
      m.querySelector('.fill').style.width = v.toFixed(1) + '%';
      m.querySelector('.val').textContent = Math.round(v);
    }
    const f = rep.followers;
    this.el.sub.textContent = (f >= 1e6 ? (f / 1e6).toFixed(1) + 'M' : Math.round(f / 1e3) + 'K') + ' followers · the city is ' + ({ adored: 'in love with you', liked: 'on your side', wary: 'uneasy', afraid: 'afraid of you', terrified: 'terrified' })[rep.mood];
    const kmh = p.speed * 3.6;
    this.el.flight.innerHTML = p.mode === 'air' || p.speed > 20
      ? `<span><b>${p.speed > 343 ? 'MACH ' + (p.speed / 343).toFixed(1) : Math.round(kmh)}</b>${p.speed > 343 ? '' : 'km/h'}</span><span><b>${Math.round(p.altitude)}</b>m</span>` : '';
    const ch = pw.charge > 0.12 ? pw.charge : 0; this.el.reticle.style.setProperty('--ch', ch.toFixed(2));
    this.el.reticle.className = 'hud-reticle' + (ch ? ' charge' + (ch > 0.5 ? ' full' : '') : '') + (pw.glow > 0.1 || p.mode === 'air' ? ' on' : '') + (pw.firing ? ' hot' : '');
    // hints: only what is useful right now
    const L = a => input.label(a);
    let hints;
    const thug = app.crimes?.target(4.5), cuffed = !thug && !pw.held && app.custody?.near(3);
    if (app.phone?.isOpen) hints = input.usingPad ? [['look', 'Move thumb'], ['ascend', 'Tap'], ['descend', 'Back'], ['boost', 'Scroll'], ['phone', 'Put away']] : [['look', 'Move thumb'], ['punch', 'Tap'], ['heat', 'Back'], ['wheel', 'Scroll'], ['phone', 'Put away']];
    else if (app.home?.hint()) hints = app.home.hint();
    else if (app.saga?.scene) hints = [];
    else if (app.rival?.state === 'beaten') hints = [['punch', 'Finish'], ['arrest', 'Spare'], [input.usingPad ? 'rightTap' : 'opt3', 'Humiliate on camera']];
    else if (app.sun?.hint()) hints = app.sun.hint();
    else if (app.conductor?.hints()) hints = app.conductor.hints();
    else if (app.family?.hints()) hints = app.family.hints();
    else if (thug && !pw.held) hints = [['arrest', 'Arrest'], ['stare', 'Scare'], ['grab', 'Grab'], ['heat', 'Burn']];
    else if (cuffed) hints = [['arrest', 'Hold: let him go'], ['grab', 'Grab'], ['stare', 'Stare']];
    else if (pw.held?.kind === 'plane') hints = [['move', 'Faster / slower'], ['look', 'Steer'], ['ascend', 'Climb'], ['descend', 'Sink'], ['grab', 'Let go']];
    else if (app.airliners?.reach(p.pos.x, p.pos.y + 1.2, p.pos.z) < 14) hints = [['grab', 'Take hold of the airliner']];
    else if (pw.held?.kind === 'big') hints = pw.held.big.hints || [['grab', 'Let go']];
    else if (app.bigs?.reach(p.pos.x, p.pos.y + 1.2, p.pos.z)) hints = [['grab', 'Take hold of it']];
    else if (pw.held) hints = [['grab', 'Put down'], ['punch', pw.held.kind === 'person' ? 'Tap: toss · Hold: throw' : 'Throw'], ['ascend', 'Take them up']];
    else if (p.slam) hints = [];
    else if (app.rival?.fighting && app.rival.state !== 'arrive') hints = [['punch', 'Punch'], ['heat', 'Heat vision'], ['block', app.guard.broken ? 'Guard broken' : 'Block', app.guard.tell && !app.guard.broken], ['boost', 'Boost'], p.mode === 'air' ? ['slam', 'Tap: soft landing · hold: shockwave'] : ['ascend', 'Fly']];
    else if (p.mode === 'swim') hints = [['ascend', 'Out of the water'], ['descend', 'Dive'], ['boost', 'Swim fast'], ['grab', 'Grab']];
    else if (p.mode === 'air') hints = [['boost', 'Boost'], ['slam', 'Tap: soft landing · hold: shockwave'], ['heat', 'Heat vision'], ['stare', 'Stare'], ['descend', 'Down']];
    else {
      const near = app.crowd.nearest(p.pos.x, p.pos.y + 1, p.pos.z, 2.4);
      hints = app.talk?.target ? [['speak', 'Talk'], ['grab', 'Grab'], ['punch', 'Punch'], ['stare', 'Stare']] : near ? [['grab', 'Grab'], ['punch', 'Punch'], ['stare', 'Stare'], ['heat', 'Heat vision']] : [['ascend', 'Fly'], ['boost', 'Super speed'], ['punch', 'Punch'], ['heat', 'Heat vision'], ['stare', 'Stare'], ['speak', 'Speak']];
    }
    const key = hints.map(h => h[0] + h[1] + (h[2] ? '!' : '')).join('|') + (input.usingPad ? 'p' : 'k');
    if (key !== this._hintKey) { this._hintKey = key; this.el.hints.innerHTML = hints.map(([a, t, now]) => `<span${now ? ' class="now"' : ''}><kbd>${L(a)}</kbd>${t}</span>`).join(''); }
  }
}

function fmt(v, name) { if (!v || Math.abs(v) < 0.05) return ''; return ` ${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} ${name}`; }
