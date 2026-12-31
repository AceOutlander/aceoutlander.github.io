// Title screen, pause menu, settings and the controls list. Works with mouse, keyboard and gamepad.
import { PRESETS, VERSION, params } from '../core/config.js';
import { settings, saveSettings } from '../core/settings.js';
import { GROUPS, NAME, PAD_NAME, keysOf, padOf, bind, bindPad, reset, users, padUsers, clashes, refuse, codeName, changed } from '../core/keys.js';
import { trainHtml, detail, tabOf, FIRST } from './skilltree.js';
import { STEPS } from '../sim/training.js';
import { gearHtml } from './gearpage.js';
import { trailsHtml, TRAILS } from '../sim/trails.js';
import { perkOf } from '../sim/perks.js';
import { MANUAL } from '../sim/slots.js';


const perkHtml = (k, n) => { const d = perkOf(k, n); return d ? `<span class="m-perks">${d.up.map(u => `<em><b>${u[0]}</b> ${u[1]}</em>`).join('')}<em class="bad"><b>${d.down[0]}</b> ${d.down[1]}</em><em class="see">${d.see}</em></span>` : ''; };
const upHtml = (app, btn) => { const P = app.perks, k = app.wardrobe.want, c = P.price(k), m = app.phone.os.s.money; return btn('upsuit', c ? `Upgrade ${app.wardrobe.list[k].label}<i class="m-badge">$${c.toLocaleString('en-US')}</i>` : `${app.wardrobe.list[k].label} is fully upgraded`, c ? `Level ${P.level(k)} of 3. Both strengths a third better. ${m >= c ? 'You have' : 'Not enough: you have'} $${Math.floor(m).toLocaleString('en-US')}` : 'Level 3 of 3'); };
const SKIES = { changes: 'Changes', clear: 'Clear', rain: 'Rain' };
const HOURS = { cycle: ['Changes', 'cycle'], day: ['Day', 12.5], sunset: ['Sunset', 17.6], dusk: ['Dusk', 19.4], night: ['Night', 22.5] };

const SUB = ['settings', 'controls', 'suits', 'training', 'gear', 'record', 'saves', 'slot', 'trails'];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slotName = s => s.kind === 'auto' ? esc(s.why || 'Autosave') : 'Slot ' + s.id.slice(1);
const TIERS_NAME = app => { const f = app.fort; return f ? `Tier ${f.s.tier} of 6` : ''; };
const CHATTER = [['lots', 'A lot'], ['some', 'Normal'], ['few', 'A little'], ['off', 'Off']];
const SORRY = [['on', 'On'], ['rare', 'Rare'], ['off', 'Off']];
export class Menu {
  constructor(app, root) {
    this.app = app; this.root = root; this.screen = null; this.focus = 0; this._padPrev = {}; this._repeat = 0;
    this.apply(); const ui = () => document.documentElement.style.setProperty('--ui', Math.max(1, Math.min(2, innerHeight / 1080)).toFixed(3)); ui(); addEventListener('resize', ui);
    // while it waits for a new key, that key belongs to nobody else
    const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    addEventListener('keydown', e => { if (!this.hear || this.screen !== 'controls') return; eat(e); if (!e.repeat) this._heard(e.code); }, true);
    addEventListener('mousedown', e => { if (!this.hear || this.screen !== 'controls') return; eat(e); if (!e.button) this.muteClick = performance.now(); this._heard('Mouse' + e.button); }, true);
    for (const n of ['click', 'contextmenu', 'auxclick', 'mouseup']) addEventListener(n, e => { if (this.muteClick && performance.now() - this.muteClick < 600) { eat(e); if (n === 'click') this.muteClick = 0; } }, true);
    addEventListener('keydown', e => {
      if (this.screen === 'photo') return;
      if (e.code === 'Escape') { e.preventDefault(); if (SUB.includes(this.screen)) this.back(); else if (this.screen === 'pause') this.resume(); else if (!this.screen) this.pause(); return; }
      if (!this.screen) return;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.move(1, 1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.move(-1, 1);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.adjust(-1); else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.adjust(1);
      else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.activate(); }
    });
    // leaving pointer lock (Esc in the browser) pauses the game
    app.input.onLockChange = locked => { if (!locked && this.screen === 'photo' && this._wasLocked) app.photo.close(); else if (!locked && !this.screen && app.input.wantsLock && this._wasLocked) this.pause(); this._wasLocked = locked; };
    addEventListener('blur', () => { if (!this.screen && !params.nolock) this.pause(); });
  }

  // push the saved settings into the running game
  apply() {
    const app = this.app, s = settings;
    app.input.sensitivity = s.sensitivity; app.input.invertY = s.invertY;
    app.gfx.dynOff = !s.dynRes || params.fixedRes; app.gfx.setSharp(s.sharp); app.gfx.setMotionBlur(s.motionBlur); app.gfx.setScale(s.resScale); app.fpsBox(s.fpsShow);
    for (const k of ['master', 'sfx', 'ambience', 'music']) app.audio.setVolume(k, s[k]);
    app.hud.el.hints.style.display = s.hints ? '' : 'none';
    if (app.weather && !params.rain && app.weather.mode !== s.weather) app.weather.set(s.weather);
    if (app.daytime && params.hour === null) { const H = HOURS[s.daytime]?.[1] ?? 'cycle'; if (H === 'cycle') app.daytime.mode = 'cycle'; else if (app.daytime.mode !== H) app.daytime.set(H); }
  }

  title() { this.app.paused = false; this.app.titleMode = true; this.app.input.enabled = false; this.show('title'); }
  pause() { if (this.app.titleMode) return; this.app.paused = true; this.app.input.enabled = false; document.exitPointerLock?.(); this.show('pause'); }
  resume() {
    const app = this.app; this.screen = null; this.root.innerHTML = ''; this.root.classList.remove('open');
    app.paused = false; app.titleMode = false; app.cameraHeld = app.debug?.held || false; app.input.enabled = true; app.input.clear?.();
    app.hud.root.style.visibility = '';
    if (app.input.wantsLock) { try { app.input.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed right now */ } }
    app.input.canvas.focus();
  }

  show(name) {
    const app = this.app, pad = app.input.usingPad;
    if (SUB.includes(name) && !SUB.includes(this.screen)) this._back = this.screen;
    this.screen = name; this.focus = 0;
    app.hud.root.style.visibility = 'hidden';
    const R = this.root; R.classList.add('open'); R.dataset.screen = name;
    const btn = (id, label, sub = '') => `<button class="m-btn" data-act="${id}">${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
    if (name === 'title') {
      R.innerHTML = `<div class="m-title"><h1>VANGUARD</h1><p class="m-tag">They love you. Keep it that way. Or don't.</p>
        <div class="m-list">${btn('play', app.progress?.found ? 'Continue' : 'Play', app.progress?.found ? `Rank ${app.progress.rank} · love ${Math.round(app.rep.love)} · fear ${Math.round(app.rep.fear)}` : '')}${app.slots?.on && app.slots.list.some(s => s.kind !== 'step') ? btn('saves', 'Load a save', 'Your own saves and the last autosaves') : ''}${btn('settings', 'Settings')}${btn('controls', 'Controls')}${app.progress?.found ? btn('restart', 'New game', 'Start again with a clean record') : ''}</div>
        <p class="m-foot">v${VERSION} · ${app.gfx.isWebGPU ? 'WebGPU' : 'WebGL2'} · <a href="CREDITS.md" target="_blank" rel="noopener">Credits</a></p></div>`;
    } else if (name === 'pause') {
      R.innerHTML = `<div class="m-panel"><h2>Paused</h2><div class="m-list">${btn('resume', 'Resume')}${btn('saves', 'Save and load', 'Go back five minutes, too')}${btn('suits', 'Suits')}${btn('training', 'Training' + (app.progress.points > 0 ? `<i class="m-badge">${app.progress.points}</i>` : ''))}${btn('gear', 'Gear')}${btn('record', 'Record')}${btn('forget', 'Reset reputation', 'Love, Fear, police and the mood on the street')}${btn('home', 'Go home', 'The penthouse')}${app.fort?.owned ? btn('fort', 'Go to the fortress', TIERS_NAME(app)) : ''}${btn('photo', 'Photo mode')}${btn('settings', 'Settings')}${btn('controls', 'Controls')}${btn('code', 'Enter a code')}${btn('restart', 'New game', 'Start again with a clean record')}</div></div>`;
    } else if (name === 'saves') {
      const S = app.slots, u = S.undo, t = app.titleMode, card = (id, s, tag) => s ? `<button class="m-btn m-save" data-act="slot:${id}">${s.shot ? `<img src="${s.shot}" alt="">` : '<i class="none"></i>'}<b>${tag}</b><span>${esc(s.place)}</span><small>Day ${s.day}, ${esc(s.clock)} · ${S.when(s)}</small><small>${S.line(s)}</small></button>` : `<button class="m-btn m-save empty" data-act="${t ? 'none' : 'saveto:' + id}"><i class="none">${t ? '' : '+'}</i><b>${tag}</b><span>${t ? 'Empty' : 'Save here'}</span></button>`;
      R.innerHTML = `<div class="m-panel m-saves"><h2>Save and load</h2><div class="m-bar">${t ? '' : btn('undo', u ? `Undo the last ${u.min === 1 ? 'minute' : u.min + ' minutes'}` : 'Undo last 5 minutes', u ? 'You, the city and everything you did since' : 'Nothing to go back to yet. It is noted once a minute')}${btn('import', 'Load from a file', 'A save you kept or were sent')}${btn('back', 'Back')}</div><p class="m-note" id="m-snote">${esc(this.note || '')}</p>
        <h3>Your saves</h3><div class="m-grid">${Array.from({ length: MANUAL }, (_, i) => card('m' + (i + 1), S.slot('m' + (i + 1)), 'Slot ' + (i + 1))).join('')}</div>
        <h3>Autosaves</h3><div class="m-grid">${S.autos.map(s => card(s.id, s, slotName(s))).join('') || '<p class="m-note">The game saves by itself every four minutes and before big moments. The last five are kept here.</p>'}</div></div>`; this.note = '';
    } else if (name === 'slot') {
      const S = app.slots, s = S.slot(this.slot); if (!s) { this.screen = null; this.show('saves'); return; } const own = s.kind === 'own';
      R.innerHTML = `<div class="m-panel wide m-one"><h2>${slotName(s)}</h2>${s.shot ? `<img src="${s.shot}" alt="">` : ''}<p><b>${esc(s.place)}</b> Day ${s.day}, ${esc(s.clock)}</p><p>${S.line(s)}</p><p class="m-note">Saved ${S.when(s)}${own && s.why ? ' · ' + esc(s.why) : ''}</p>
        <div class="m-list">${btn('sload', 'Load', 'What you have now is kept as an autosave first')}${own && !app.titleMode ? btn('sover', 'Overwrite', 'Put the present moment in its place') : ''}${btn('sfile', 'Save to a file', 'To keep it, or to play it in another browser')}${btn('sdel', 'Delete')}${btn('back', 'Back')}</div><p class="m-note" id="m-snote"></p></div>`;
    } else if (name === 'suits') {
      const W = app.wardrobe; R.innerHTML = `<div class="m-title m-side"><h2>Suits</h2><div class="m-list">${W.names().map(k => btn('wear:' + k, W.list[k].label + (W.want === k ? '<i class="m-badge">worn</i>' : ''), W.list[k].description + (app.perks.level(k) ? ` · level ${app.perks.level(k)}` : '') + perkHtml(k, app.perks.level(k)))).join('')}${upHtml(app, btn)}${btn('trails', 'Flight trails', app.trails.worn === 'none' ? 'Light behind his boots when he flies fast' : TRAILS[app.trails.worn].label + ' is worn')}${btn('back', 'Back')}</div></div>`; this._cam = null; this.focus = W.names().indexOf(W.want);
    } else if (name === 'trails') {
      R.innerHTML = trailsHtml(app, btn);
    } else if (name === 'training') {
      this.sk = this.sk || 'speed'; (this.skWas = this.skWas || {})[tabOf(this.sk)] = this.sk; R.innerHTML = trainHtml(app, this.sk, btn); const L = this.items(), i = L.findIndex(e => e.dataset.sk === this.sk); if (i >= 0) this.focus = i;
    } else if (name === 'gear') {
      this.gk = this.gk || app.gear.sel || 'bulwark'; R.innerHTML = gearHtml(app, this.gk, btn); const L = this.items(), i = L.findIndex(e => e.dataset.gk === this.gk); if (i >= 0) this.focus = i;
    } else if (name === 'record') {
      R.innerHTML = `<div class="m-panel wide"><h2>Record</h2><table class="m-ctl">${app.progress.record().map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table><div class="m-list">${btn('back', 'Back')}</div></div>`;
    } else if (name === 'settings') {
      const s = settings;
      const slider = (key, label, min, max, step) => `<label class="m-row m-focus" data-key="${key}"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${s[key]}"><em>${fmtVal(key, s[key])}</em></label>`;
      const toggle = (key, label) => `<label class="m-row m-focus" data-key="${key}"><span>${label}</span><button class="m-toggle${s[key] ? ' on' : ''}" data-toggle="${key}">${s[key] ? 'On' : 'Off'}</button></label>`;
      R.innerHTML = `<div class="m-panel wide"><h2>Settings</h2>
        <div class="m-row m-focus" data-key="quality"><span>Graphics quality</span><div class="m-seg">${Object.keys(PRESETS).map(k => `<button data-quality="${k}" class="${k === app.gfx.presetName ? 'on' : ''}">${PRESETS[k].label}</button>`).join('')}</div></div>
        <p class="m-note" id="m-qnote">Changing quality reloads the game.</p>
        <div class="m-row m-focus" data-key="daytime"><span>Time of day</span><div class="m-seg">${Object.keys(HOURS).map(k => `<button data-hour="${k}" class="${k === s.daytime ? 'on' : ''}">${HOURS[k][0]}</button>`).join('')}</div></div>
        <div class="m-row m-focus" data-key="weather"><span>Weather</span><div class="m-seg">${Object.keys(SKIES).map(k => `<button data-weather="${k}" class="${k === s.weather ? 'on' : ''}">${SKIES[k]}</button>`).join('')}</div></div>
        <div class="m-row m-focus" data-key="notify"><span>Phone notifications</span><div class="m-seg">${[['all', 'All'], ['important', 'Important only'], ['muted', 'Muted']].map(([k, l]) => `<button data-notify="${k}" class="${k === (s.phoneNotify || 'important') ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div class="m-row m-focus" data-key="apology"><span>Apology events</span><div class="m-seg">${SORRY.map(([k, l]) => `<button data-sorry="${k}" class="${k === s.apology ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <p class="m-note">After something really bad, one message on the phone, at most one in half an hour. Off: none at all. You can always ring the hospital or the press office yourself.</p>
        <div class="m-row m-focus" data-key="chatter"><span>People talking</span><div class="m-seg">${CHATTER.map(([k, l]) => `<button data-chatter="${k}" class="${k === s.chatter ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        ${toggle('showAll', 'Show all mission markers')}
        ${slider('resScale', 'Resolution scale', 0.5, 1, 0.05)}${toggle('dynRes', 'Dynamic resolution')}
        <p class="m-note">Dynamic resolution lowers the picture a little only while the game runs below 57 fps. On High it never goes under 90%.</p>
        ${slider('sharp', 'Sharpness', 0, 1, 0.05)}${toggle('motionBlur', 'Motion blur')}${toggle('fpsShow', 'Show frames per second')}
        ${slider('master', 'Master volume', 0, 1, 0.05)}${slider('sfx', 'Effects', 0, 1, 0.05)}${slider('ambience', 'Ambience', 0, 1, 0.05)}${slider('music', 'Music', 0, 1, 0.05)}
        ${slider('sensitivity', 'Look sensitivity', 0.3, 2.5, 0.05)}${toggle('invertY', 'Invert vertical look')}${toggle('hints', 'Control hints')}
        <div class="m-list">${btn('controls', 'Keys and buttons', 'Change what every key does')}${btn('back', 'Back')}</div></div>`;
    } else if (name === 'controls') {
      R.innerHTML = '<div class="m-panel wide m-keys"></div>'; this.hear = this.ask = null; this.saidNo = ''; this.slotI = this.slotI || 0; this._keys();
    }
    R.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.bind) { const [a, i] = t.dataset.bind.split(':'); this._listen(a, +i); }
      else if (t.dataset.act) this.act(t.dataset.act);
      else if (t.dataset.toggle) this.set(t.dataset.toggle, !settings[t.dataset.toggle]);
      else if (t.dataset.quality) this.quality(t.dataset.quality);
      else if (t.dataset.hour) this.hours(t.dataset.hour);
      else if (t.dataset.chatter) this.chatter(t.dataset.chatter);
      else if (t.dataset.notify) this.app.phone?.setNotify(t.dataset.notify, true);
      else if (t.dataset.weather) this.skies(t.dataset.weather);
      else if (t.dataset.sorry) this.sorry(t.dataset.sorry);
    };
    R.oninput = e => { const row = e.target.closest('[data-key]'); if (row && e.target.type === 'range') this.set(row.dataset.key, parseFloat(e.target.value), true); };
    R.onmousemove = e => { const f = e.target.closest('.m-btn, .m-focus'); if (f) { const i = this.items().indexOf(f); if (i >= 0 && i !== this.focus) { this.focus = i; this.paint(); } } };
    this.paint();
    void pad;
  }

  // ---------------------------------------------------------------- keys and buttons
  _keys() {
    const box = this.root.querySelector('.m-keys'); if (!box) return; const y = box.scrollTop, bad = clashes(), H = this.hear, btn = (id, l, s = '') => `<button class="m-btn" data-act="${id}">${l}${s ? `<small>${s}</small>` : ''}</button>`, both = c => c !== null && c !== undefined && c !== '' && bad.some(b => b[2] === c);
    const cell = (a, i) => { const c = i === 2 ? padOf(a) : keysOf(a)[i] || '', on = H && H.a === a && H.i === i, t = on ? (i === 2 ? 'Press a button…' : 'Press a key…') : i === 2 ? (c === null ? '' : PAD_NAME[c]) : codeName(c); return `<td><button class="m-key${on ? ' hear' : ''}${both(c) ? ' clash' : ''}${t ? '' : ' none'}" data-bind="${a}:${i}">${esc(t) || '–'}</button></td>`; }, list = L => L.map(a => `<b>${NAME[a]}</b>`).join(' and ');
    const q = this.ask, top = q ? `<div class="m-ask"><p><b>${esc(q.name)}</b> is already used for ${list(q.who)}. Use it for <b>${NAME[q.a]}</b>?</p><div class="m-bar">${btn('kswap', 'Swap the two')}${btn('kboth', 'Use it for both')}${btn('kno', 'Leave it as it was')}</div></div>` : H ? `<p class="m-note m-hot">New ${H.i === 2 ? 'button' : 'key'} for <b>${NAME[H.a]}</b>. Esc: leave it as it is. Delete: take it away.</p>` : this.saidNo ? `<p class="m-note m-hot">${esc(this.saidNo)}</p>` : bad.length ? `<p class="m-note m-hot">${bad.map(b => `<b>${esc(b[0])}</b> does two things: ${list(b[1])}.`).join('<br>')}</p>` : '<p class="m-note">Choose a key to change it. Esc always pauses the game. Moving and looking with a gamepad stay on the sticks.</p>';
    box.innerHTML = `<h2>Keys and buttons</h2>${top}<table class="m-ctl"><tr><th></th><th>Key</th><th>Second key</th><th>Gamepad</th></tr>${GROUPS.map(g => `<tr><th colspan="4">${g[0]}</th></tr>` + g[1].map(([a, n]) => `<tr class="m-focus" data-key="bind" data-a="${a}"><td>${n}</td>${cell(a, 0)}${cell(a, 1)}${cell(a, 2)}</tr>`).join('')).join('')}</table><div class="m-list">${changed() ? btn('kreset', 'Back to the standard keys', 'Everything on this page') : ''}${btn('back', 'Back')}</div>`; box.scrollTop = y; if (q) this.focus = 0; this.paint();
  }
  _listen(a, i) { this.ask = null; this.saidNo = ''; this.hear = { a, i }; this.slotI = i; const L = this.items(), n = L.findIndex(e => e.dataset.a === a); if (n >= 0) this.focus = n; this.app.audio.ui('tap'); this._pads = null; this._keys(); }
  _heard(code) {
    const H = this.hear; if (!H) return; const pad = typeof code === 'number'; if (code === 'Escape') { this.hear = null; this._keys(); return; } if (code === 'Delete') { this.hear = null; H.i === 2 ? bindPad(H.a, null) : bind(H.a, H.i, null); this._bound(); return; } if (!pad && H.i === 2) return; if (pad && H.i !== 2) return;
    const no = pad ? (code === 9 ? 'Start always pauses the game.' : code > 15 ? 'That button belongs to the gamepad itself.' : '') : refuse(code); if (no) { this.hear = null; this.saidNo = no; this._keys(); return; } const who = (pad ? padUsers(code) : users(code)).filter(a => a !== H.a); this.hear = null; if (who.length) { this.ask = { ...H, code, who, name: pad ? PAD_NAME[code] : codeName(code), pad }; this._row = this.focus; this._keys(); this.root.querySelector('.m-keys').scrollTop = 0; return; } pad ? bindPad(H.a, code) : bind(H.a, H.i, code); this._bound();
  }
  _bound() { this.app.input.rebind(); this.app.hud._hintKey = null; this.app.audio.ui('notify'); this._keys(); }
  _answer(how) {
    const q = this.ask; if (!q) return; this.ask = null; const old = q.pad ? padOf(q.a) : keysOf(q.a)[q.i] || null; if (how === 'swap') for (const a of q.who) { if (q.pad) bindPad(a, old); else bind(a, keysOf(a).indexOf(q.code), old); } if (how !== 'no') q.pad ? bindPad(q.a, q.code) : bind(q.a, q.i, q.code); this.focus = this._row || 0; this._bound();
  }

  items() { return [...this.root.querySelectorAll('.m-btn, .m-focus')]; }
  paint() { this.items().forEach((el, i) => { el.classList.toggle('focus', i === this.focus); if (el.dataset.a) el.querySelectorAll('.m-key').forEach((b, n) => b.classList.toggle('at', i === this.focus && n === (this.slotI || 0))); if (i === this.focus && (this.screen === 'controls' || this.screen === 'training') && this.byKey) el.scrollIntoView({ block: 'nearest' }); }); }
  move(d, cols = 0) { const n = this.items().length; if (!n) return; if (cols && this.screen === 'saves') { const L = this.items(), a = L[this.focus].getBoundingClientRect(); let b = null, bd = 1e9; L.forEach((el, i) => { const r = el.getBoundingClientRect(), dy = (r.top - a.top) * d; if (dy > 20) { const q = dy + Math.abs(r.left - a.left) * 0.6; if (q < bd) { bd = q; b = i; } } }); if (b !== null) { this.focus = b; this.paint(); L[b].scrollIntoView({ block: 'nearest' }); this.app.audio.ui('tap'); return; } if (d > 0) return; d = -this.focus; } this.focus = (this.focus + d + n) % n; this.byKey = true; this._look(); this.paint(); this.byKey = false; this.app.audio.ui('tap'); }
  activate() { const el = this.items()[this.focus]; if (!el) return; if (el.dataset.a) { this._listen(el.dataset.a, this.slotI || 0); return; } if (el.classList.contains('m-btn')) this.act(el.dataset.act); else { const k = el.dataset.key; if (typeof settings[k] === 'boolean') this.set(k, !settings[k]); } }
  adjust(d) {
    if (this.screen === 'saves') { this.move(d); return; }
    if (this.screen === 'training') { const L = this.items(), a = L[this.focus], i = d > 0 ? L.findIndex(e => /^(pick|buy|boost|cash|glow|ascend|try)/.test(e.dataset.act)) : L.findIndex(e => e.dataset.sk === this.sk); if (i >= 0 && !(d > 0 && !a?.dataset.sk) && !(d < 0 && a?.dataset.sk)) { this.focus = i; this.byKey = true; this.paint(); this.byKey = false; this.app.audio.ui('tap'); } return; }
    const el = this.items()[this.focus]; if (!el || !el.dataset.key) return;
    const k = el.dataset.key; if (k === 'bind') { this.slotI = Math.max(0, Math.min(2, (this.slotI || 0) + d)); this.paint(); this.app.audio.ui('tap'); return; }
    if (k === 'quality') { const keys = Object.keys(PRESETS), i = keys.indexOf(this.app.gfx.presetName); const n = keys[i + d]; if (n) this.quality(n); return; }
    if (k === 'weather') { const keys = Object.keys(SKIES), n = keys[keys.indexOf(settings.weather) + d]; if (n) this.skies(n); return; }
    if (k === 'notify') { const keys = ['all', 'important', 'muted'], n = keys[keys.indexOf(settings.phoneNotify || 'important') + d]; if (n) this.app.phone?.setNotify(n, true); return; }
    if (k === 'apology') { const keys = SORRY.map(q => q[0]), n = keys[keys.indexOf(settings.apology) + d]; if (n) this.sorry(n); return; }
    if (k === 'daytime') { const keys = Object.keys(HOURS), n = keys[keys.indexOf(settings.daytime) + d]; if (n) this.hours(n); return; }
    if (typeof settings[k] === 'boolean') { this.set(k, d > 0); return; }
    const inp = el.querySelector('input'); const v = Math.min(+inp.max, Math.max(+inp.min, settings[k] + d * +inp.step)); this.set(k, +v.toFixed(2));
  }

  set(key, value, fromInput = false) {
    settings[key] = value; saveSettings(); this.apply();
    const row = this.root.querySelector(`[data-key="${key}"]`); if (!row) return;
    const t = row.querySelector('.m-toggle'); if (t) { t.classList.toggle('on', !!value); t.textContent = value ? 'On' : 'Off'; }
    const inp = row.querySelector('input'); if (inp) { if (!fromInput) inp.value = value; row.querySelector('em').textContent = fmtVal(key, value); }
  }

  chatter(v) { settings.chatter = v; saveSettings(); this.root.querySelectorAll('[data-chatter]').forEach(b => b.classList.toggle('on', b.dataset.chatter === v)); }
  sorry(v) { settings.apology = v; saveSettings(); this.root.querySelectorAll('[data-sorry]').forEach(b => b.classList.toggle('on', b.dataset.sorry === v)); }
  skies(name) { settings.weather = name; saveSettings(); this.app.weather.set(name); this.root.querySelectorAll('[data-weather]').forEach(b => b.classList.toggle('on', b.dataset.weather === name)); }
  notifyChanged(mode) { this.root?.querySelectorAll('[data-notify]').forEach(b => b.classList.toggle('on', b.dataset.notify === mode)); }
  hours(name) { settings.daytime = name; saveSettings(); this.apply(); this.root.querySelectorAll('[data-hour]').forEach(b => b.classList.toggle('on', b.dataset.hour === name)); }

  quality(name) {
    if (name === this.app.gfx.presetName) return;
    settings.quality = name; saveSettings();
    const u = new URL(location.href); u.searchParams.delete('q'); u.searchParams.set('auto', '');
    this.root.querySelector('#m-qnote').textContent = 'Reloading with ' + PRESETS[name].label + ' quality…';
    setTimeout(() => { location.href = u.toString().replace('auto=', 'auto'); }, 150);
  }

  // the training page: a row chooses, a second press (or the button on the right) learns it
  _train([what, k, n, i]) {
    const A = this.app, G = A.progress, K = A.skills; let ok = false;
    if (what === 'tab') { this.sk = this.skWas?.[k] || FIRST[k]; this._repaint('train:' + this.sk); return; } if (what === 'glow' || what === 'perk') { if (what === 'glow' || !G.perk(k)) this.asc[what] = k; this._repaint(what + ':' + k); return; }
    if (what === 'try') { if (A.trial.why()) return; this.resume(); if (!A.trial.start(k)) this.pause(); return; }
    if (what === 'boost' || what === 'cash') { ok = what === 'cash' ? G.cash() : G.boost(k); this._repaint(what + ':' + k); if (ok) A.audio.ui('notify'); return; }
    if (what === 'ascend') { if (!G.canAscend || !this._sure('ascend:1', 'Begin again?', 'All skills, powers and paths go back to nothing. Press again.')) return; if (G.ascend(this.asc.glow, this.asc.perk)) A.audio.ui('notify'); this.asc = null; this._repaint('ascend:1'); return; }
    if (/^(rk|bo|as)-/.test(k)) { this.sk = k; this._repaint('train:' + k); return; } if (what === 'pick') { ok = K.choose(k, +n, +i); this._repaint(`pick:${k}:${n}:${i}`); } else { if (what === 'train' && this.sk !== k) { this.sk = k; this._repaint('train:' + k); return; } this.sk = k; ok = k in G.lv ? G.buy(k) : k in STEPS ? A.paths.buy(k) : K.buy(k); this._repaint((what === 'buy' ? 'buy:' : 'train:') + k); } if (ok) A.audio.ui('notify');
  }
  _repaint(act) { const y = this.root.querySelector('.m-det')?.scrollTop || 0; this.show('training'); const L = this.items(), i = L.findIndex(e => e.dataset.act === act); if (i >= 0) this.focus = i; const d = this.root.querySelector('.m-det'); if (d) d.scrollTop = y; this.paint(); }
  _look() { const el = this.items()[this.focus]; if (this.screen !== 'training' || !el?.dataset.sk || el.dataset.sk === this.sk) return; this.sk = el.dataset.sk; this.root.querySelector('.m-det').innerHTML = detail(this.app, this.sk); this.root.querySelectorAll('.m-sk').forEach(q => q.classList.toggle('sel', q === el)); }

  act(id) {
    this.app.audio.ui('tap');
    if (id.startsWith('wear:')) { const k = id.slice(5), i = this.focus; this.app.progress.suit = k; this.app.wardrobe.wear(k).then(() => this.app.progress.save()); this.show('suits'); this.focus = i; this.paint(); return; }
    if (/^(buy|pick|train|tab|glow|perk|boost|cash|ascend|try):/.test(id)) { this._train(id.split(':')); return; }
    if (id.startsWith('train:')) { const i = this.focus, ok = this.app.progress.buy(id.slice(6)); if (ok) this.app.audio.ui('notify'); this.show('training'); this.focus = i; this.paint(); return; }
    if (id === 'upsuit') { const i = this.focus; if (this.app.perks.buy(this.app.wardrobe.want)) this.app.audio?.ui?.('notify'); else this.app.audio?.ui?.('tap'); this.show('suits'); this.focus = i; this.paint(); return; }
    if (/^(gear|gbuy):/.test(id)) { const [w, k] = id.split(':'), y = this.root.querySelector('.m-det')?.scrollTop || 0; if (w === 'gbuy') { if (this.app.gear.buy(k)) this.app.audio.ui('notify'); } else this.gk = k; this.show('gear'); const i = this.items().findIndex(e => e.dataset.act === id); if (i >= 0) this.focus = i; const d = this.root.querySelector('.m-det'); if (d && w === 'gbuy') d.scrollTop = y; this.paint(); return; }
    if (id.startsWith('trail:')) { const i = this.focus; this.app.audio?.ui?.(this.app.trails.pick(id.slice(6)) ? 'notify' : 'tap'); this.show('trails'); this.focus = i; this.paint(); return; }
    if (id === 'trails') { this.show(id); return; }
    if (id === 'suits' || id === 'training' || id === 'gear' || id === 'record') { this.show(id); return; }
    if (id === 'saves') { this.show('saves'); return; }
    if (id === 'none') return; if (id === 'kswap' || id === 'kboth' || id === 'kno') { this._answer(id.slice(1)); return; }
    if (id === 'kreset') { if (this._sure('kreset', 'Back to the standard keys?', 'What you have changed here is gone. Press again.')) { reset(); this._bound(); } return; }
    if (id.startsWith('slot:')) { this.slot = id.slice(5); this.show('slot'); return; }
    if (id.startsWith('saveto:')) { this._slots(S => S.save(id.slice(7)), 'Saving…', 'Saved.'); return; }
    if (id === 'sover') { if (this._sure('sover', 'Overwrite it?', 'The old save will be gone. Press again.')) this._slots(S => S.save(this.slot), 'Saving…', 'Saved.'); return; }
    if (id === 'sdel') { if (this._sure('sdel', 'Delete it?', 'It cannot be brought back. Press again.')) this._slots(async S => { await S.remove(this.slot); return ''; }, 'Deleting…', 'Deleted.'); return; }
    if (id === 'sfile') { const n = this.root.querySelector('#m-snote'); this.app.slots.export(this.slot).then(e => { n.textContent = e || 'Saved to your downloads.'; }); return; }
    if (id === 'sload') { this._slots(S => S.load(this.slot), 'Loading…', 'Loading…', true); return; }
    if (id === 'undo') { const u = this.app.slots.undo; if (!u) return; if (this._sure('undo', 'Go back?', `Everything of the last ${u.min === 1 ? 'minute' : u.min + ' minutes'} is undone. Press again.`)) this._slots(S => S.load(u.id, { step: true }), 'Going back…', 'Going back…', true); return; }
    if (id === 'import') { this.app.slots.pick().then(e => { this.note = e || 'The save from the file is in your list.'; if (this.screen === 'saves') this.show('saves'); }); return; }
    if (id === 'photo') { this.resume(); this.app.photo.open(); return; }
    if (id === 'home') { this.resume(); this.app.home.goto(); return; }
    if (id === 'fort') { this.resume(); this.app.fort.goto(); return; }
    if (id === 'play' || id === 'resume') { this.resume(); if (this.app.progress?.repaired) { this.app.progress.repaired = false; this.app.progress.save(); setTimeout(() => this.app.hud.toast('Reputation repaired', 'Punches had been counting hits that never happened. Love and Fear are back to neutral; your rank, suits and record are kept.'), 2500); } if (id === 'play' && !this.app.progress?.found) this.app.intro?.begin(); }
    else if (id === 'settings' || id === 'controls') this.show(id);
    else if (id === 'back') this.back();
    else if (id === 'code') { const t = window.prompt('Code'); if (t) this.app.phone?.os?.redeem(t).then(m => this.app.hud?.toast('Code', m)); }
    else if (id === 'forget') { const b = this.root.querySelector('[data-act=forget]'); if (this.sure !== 'forget') { this.sure = 'forget'; b.innerHTML = 'Sure?<small>Love and Fear go back to neutral and the police go home. Your rank and record stay. Press again.</small>'; setTimeout(() => { if (this.sure === 'forget') { this.sure = null; if (b.isConnected) b.innerHTML = 'Reset reputation<small>Love, Fear, police and the mood on the street</small>'; } }, 5000); return; } this.sure = null; this.app.rep.reset('you reset your reputation'); this.app.progress.save(); this.resume(); this.app.hud.toast('Reputation reset', 'The city has not made up its mind about you. Your rank, suits and record are untouched.'); }
    else if (id === 'restart') { if (this.sure !== 'restart') { this.sure = 'restart'; const b = this.root.querySelector('[data-act=restart]'); b.innerHTML = 'Sure?<small>Rank, training and record will be gone. Press again.</small>'; setTimeout(() => { this.sure = null; }, 4000); return; } if (!this._wiping) { this._wiping = true; this.app.slots.auto('Before the new game').finally(() => this.act('restart')); return; } this.app.progress.wipe(); const u = new URL(location.href); u.searchParams.set('auto', ''); location.href = u.toString().replace('auto=', 'auto'); }
  }

  // press twice for what cannot be taken back
  _sure(id, label, sub) { if (this.sure === id) { this.sure = null; return true; } this.sure = id; const b = this.root.querySelector(`[data-act="${id}"]`), was = b.innerHTML; b.innerHTML = `${label}<small>${sub}</small>`; setTimeout(() => { if (this.sure === id) this.sure = null; if (b.isConnected) b.innerHTML = was; }, 4000); return false; }
  // run something on the saves, then show the list again with what came of it
  async _slots(f, doing, done, leave = false) { if (this._busy) return; this._busy = true; const n = this.root.querySelector('#m-snote'); if (n) n.textContent = doing; let e; try { e = await f(this.app.slots); } catch (x) { console.error(x); e = 'That did not work.'; } this._busy = false; if (leave && !e) return; this.note = e || done; this.screen = 'saves'; this.show('saves'); }
  // out of a page: to the menu it was opened from, or straight back into the game (a page opened at home)
  back() { if (this.screen === 'slot') { this.show('saves'); return; } if (this.screen === 'trails') { this.show('suits'); return; } if (this._back) this.show(this._back); else this.resume(); }
  // a page opened from inside the game
  page(name) { const app = this.app; app.paused = true; app.input.enabled = false; document.exitPointerLock?.(); this.screen = null; this.show(name); }
  // the wardrobe looks at him from the front, wherever there is room
  camera(cam, dt) {
    if (this.screen !== 'suits') { if (this._cam) { this._cam = null; this.app.cameraHeld = this._held; } return; }
    const app = this.app, p = app.player.view, S = app.solids; if (!this._cam) { this._held = app.cameraHeld; let best = 0, ba = 0; const y0 = app.player.yaw; for (const o of [0.25, -0.3, 0.7, -0.8, 1.3, -1.4, 2.2, -2.3, 3.1]) { const a = y0 + o, h = S.raycast(p.x, p.y + 1.3, p.z, -Math.sin(a), 0.04, -Math.cos(a), 3.6, this._r || (this._r = {})), d = h ? h.t : 3.6; if (d > best + 0.4) { best = d; ba = a; } } this._cam = { a: ba, d: Math.max(1.2, best - 0.3), t: 0 }; }
    app.cameraHeld = true; const c = this._cam; c.t += dt; const a = c.a + Math.sin(c.t * 0.35) * 0.35, d = Math.min(c.d, 3.3), rx = Math.cos(a), rz = -Math.sin(a), k = 0.75; cam.up.set(0, 1, 0); if (cam.fov !== 40) { cam.fov = 40; cam.updateProjectionMatrix(); } cam.position.set(p.x - Math.sin(a) * d, p.y + 1.25, p.z - Math.cos(a) * d); cam.lookAt(p.x + rx * k * 0.2, p.y + 1.02, p.z + rz * k * 0.2);
  }

  // gamepad: Start pauses; in a menu the stick or D-pad moves, A selects, B goes back
  update(dt) {
    const gp = (navigator.getGamepads?.() || []).find(g => g && g.connected); if (!gp) return;
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = this._padPrev, hit = i => { const p = b(i), r = p && !was[i]; was[i] = p; return r; };
    if (this.hear) { const now = gp.buttons.map(q => q.pressed || q.value > 0.5), P = this._pads; this._pads = now; if (P) { const i = now.findIndex((v, n) => v && !P[n]); if (i >= 0) { if (this.hear.i === 2) this._heard(i); else if (i === 1) this._heard('Escape'); } } for (let i = 0; i < 16; i++) was[i] = b(i); return; }
    if (this.screen === 'photo') { if (hit(9)) this.app.photo.close(); return; }
    if (hit(9)) { if (!this.screen) this.pause(); else if (this.screen === 'pause') this.resume(); return; }
    if (!this.screen) { was[0] = b(0); was[1] = b(1); return; }
    const y = (b(12) ? -1 : 0) + (b(13) ? 1 : 0) + (Math.abs(gp.axes[1]) > 0.55 ? Math.sign(gp.axes[1]) : 0);
    const x = (b(14) ? -1 : 0) + (b(15) ? 1 : 0) + (Math.abs(gp.axes[0]) > 0.55 ? Math.sign(gp.axes[0]) : 0);
    this._repeat -= dt;
    if (!x && !y) this._repeat = 0;
    else if (this._repeat <= 0) { this._repeat = 0.22; if (y) this.move(Math.sign(y), 1); else this.adjust(Math.sign(x)); }
    if (hit(0)) this.activate();
    if (hit(1)) { if (SUB.includes(this.screen)) this.back(); else if (this.screen === 'pause') this.resume(); }
  }
}

function fmtVal(key, v) { return key === 'sensitivity' ? v.toFixed(2) + '×' : Math.round(v * 100) + '%'; }
