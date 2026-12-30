// Title screen, pause menu, settings and the controls list. Works with mouse, keyboard and gamepad.
import { PRESETS, VERSION, params } from '../core/config.js';
import { settings, saveSettings } from '../core/settings.js';
import { POWERS } from '../sim/progress.js';
import { perkOf } from '../sim/perks.js';

const CONTROLS = [
  ['Move', 'move'], ['Look', 'look'], ['Take off / up', 'ascend'], ['Down / land', 'descend'], ['Boost / super speed', 'boost'], ['Punch', 'punch'], ['Block (hold; X works too)', 'block'],
  ['Heat vision', 'heat'], ['Stare (eyes glow)', 'stare'], ['Grab / put down', 'grab'], ['Throw (while holding)', 'punch'], ['Landing in the air: tap = soft, hold = shockwave', 'slam'], ['Arrest', 'arrest'],
  ['Speak', 'speak'], ['Phone', 'phone'], ['Map', 'map'], ['Skip to later in the day', 'later'], ['Rain on / off', 'weather'], ['Mute the phone', 'mute'], ['Helmet on / off', 'helmet'], ['Photo mode', 'photo'], ['Pause', 'pause'],
];

const perkHtml = (k, n) => { const d = perkOf(k, n); return d ? `<span class="m-perks">${d.up.map(u => `<em><b>${u[0]}</b> ${u[1]}</em>`).join('')}<em class="bad"><b>${d.down[0]}</b> ${d.down[1]}</em><em class="see">${d.see}</em></span>` : ''; };
const upHtml = (app, btn) => { const P = app.perks, k = app.wardrobe.want, c = P.price(k), m = app.phone.os.s.money; return btn('upsuit', c ? `Upgrade ${app.wardrobe.list[k].label}<i class="m-badge">$${c.toLocaleString('en-US')}</i>` : `${app.wardrobe.list[k].label} is fully upgraded`, c ? `Level ${P.level(k)} of 3. Both strengths a third better. ${m >= c ? 'You have' : 'Not enough: you have'} $${Math.floor(m).toLocaleString('en-US')}` : 'Level 3 of 3'); };
const SKIES = { changes: 'Changes', clear: 'Clear', rain: 'Rain' };
const HOURS = { cycle: ['Changes', 'cycle'], day: ['Day', 12.5], sunset: ['Sunset', 17.6], dusk: ['Dusk', 19.4], night: ['Night', 22.5] };

const SUB = ['settings', 'controls', 'suits', 'training', 'record'];
const TIERS_NAME = app => { const f = app.fort; return f ? `Tier ${f.s.tier} of 6` : ''; };
export class Menu {
  constructor(app, root) {
    this.app = app; this.root = root; this.screen = null; this.focus = 0; this._padPrev = {}; this._repeat = 0;
    this.apply(); const ui = () => document.documentElement.style.setProperty('--ui', Math.max(1, Math.min(2, innerHeight / 1080)).toFixed(3)); ui(); addEventListener('resize', ui);
    addEventListener('keydown', e => {
      if (this.screen === 'photo') return;
      if (e.code === 'Escape') { e.preventDefault(); if (SUB.includes(this.screen)) this.back(); else if (this.screen === 'pause') this.resume(); else if (!this.screen) this.pause(); return; }
      if (!this.screen) return;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.move(1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') this.move(-1);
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
    app.gfx.dynOff = !s.dynRes || params.fixedRes;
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
        <div class="m-list">${btn('play', app.progress?.found ? 'Continue' : 'Play', app.progress?.found ? `Rank ${app.progress.rank} · love ${Math.round(app.rep.love)} · fear ${Math.round(app.rep.fear)}` : '')}${btn('settings', 'Settings')}${btn('controls', 'Controls')}${app.progress?.found ? btn('restart', 'New game', 'Start again with a clean record') : ''}</div>
        <p class="m-foot">v${VERSION} · ${app.gfx.isWebGPU ? 'WebGPU' : 'WebGL2'} · <a href="CREDITS.md" target="_blank" rel="noopener">Credits</a></p></div>`;
    } else if (name === 'pause') {
      R.innerHTML = `<div class="m-panel"><h2>Paused</h2><div class="m-list">${btn('resume', 'Resume')}${btn('suits', 'Suits')}${btn('training', 'Training' + (app.progress.points > 0 ? `<i class="m-badge">${app.progress.points}</i>` : ''))}${btn('record', 'Record')}${btn('forget', 'Reset reputation', 'Love, Fear, police and the mood on the street')}${btn('home', 'Go home', 'The penthouse')}${app.fort?.owned ? btn('fort', 'Go to the fortress', TIERS_NAME(app)) : ''}${btn('photo', 'Photo mode')}${btn('settings', 'Settings')}${btn('controls', 'Controls')}${btn('code', 'Enter a code')}${btn('restart', 'New game', 'Start again with a clean record')}</div></div>`;
    } else if (name === 'suits') {
      const W = app.wardrobe; R.innerHTML = `<div class="m-title m-side"><h2>Suits</h2><div class="m-list">${W.names().map(k => btn('wear:' + k, W.list[k].label + (W.want === k ? '<i class="m-badge">worn</i>' : ''), W.list[k].description + (app.perks.level(k) ? ` · level ${app.perks.level(k)}` : '') + perkHtml(k, app.perks.level(k)))).join('')}${upHtml(app, btn)}${btn('back', 'Back')}</div></div>`; this._cam = null; this.focus = W.names().indexOf(W.want);
    } else if (name === 'training') {
      const G = app.progress, pip = k => [1, 2, 3].map(i => `<u class="${G.lv[k] >= i ? 'on' : ''}"></u>`).join('');
      R.innerHTML = `<div class="m-panel wide"><h2>Training</h2><div class="m-xp"><b>Rank ${G.rank}</b><div><u style="width:${(G.toNext * 100).toFixed(1)}%"></u></div><span>${G.points} point${G.points === 1 ? '' : 's'} to spend</span></div>
        <div class="m-list">${Object.entries(POWERS).map(([k, P]) => `<button class="m-btn m-pow${G.cost(k) && G.points >= G.cost(k) ? '' : ' no'}" data-act="train:${k}"><span>${P.label}<small>${G.lv[k] ? P.text[G.lv[k]] + (G.lv[k] < 3 ? ' · next: ' + P.text[G.lv[k] + 1] : '') : P.text[0] + ' · next: ' + P.text[1]}</small></span><em>${pip(k)}</em><b>${G.cost(k) ? G.cost(k) + (G.cost(k) > 1 ? ' points' : ' point') : 'Mastered'}</b></button>`).join('')}${btn('back', 'Back')}</div></div>`;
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
        ${toggle('dynRes', 'Dynamic resolution')}
        ${slider('master', 'Master volume', 0, 1, 0.05)}${slider('sfx', 'Effects', 0, 1, 0.05)}${slider('ambience', 'Ambience', 0, 1, 0.05)}${slider('music', 'Music', 0, 1, 0.05)}
        ${slider('sensitivity', 'Look sensitivity', 0.3, 2.5, 0.05)}${toggle('invertY', 'Invert vertical look')}${toggle('hints', 'Control hints')}
        <div class="m-list">${btn('back', 'Back')}</div></div>`;
    } else if (name === 'controls') {
      const kb = app.input.usingPad; app.input.usingPad = false; const k = CONTROLS.map(c => app.input.label(c[1])); app.input.usingPad = true; const g = CONTROLS.map(c => app.input.label(c[1])); app.input.usingPad = kb;
      R.innerHTML = `<div class="m-panel wide"><h2>Controls</h2><table class="m-ctl"><tr><th></th><th>Keyboard and mouse</th><th>Gamepad</th></tr>
        ${CONTROLS.map((c, i) => `<tr><td>${c[0]}</td><td>${k[i]}</td><td>${g[i]}</td></tr>`).join('')}</table><div class="m-list">${btn('back', 'Back')}</div></div>`;
    }
    R.onclick = e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.act) this.act(t.dataset.act);
      else if (t.dataset.toggle) this.set(t.dataset.toggle, !settings[t.dataset.toggle]);
      else if (t.dataset.quality) this.quality(t.dataset.quality);
      else if (t.dataset.hour) this.hours(t.dataset.hour);
      else if (t.dataset.notify) this.app.phone?.setNotify(t.dataset.notify, true);
      else if (t.dataset.weather) this.skies(t.dataset.weather);
    };
    R.oninput = e => { const row = e.target.closest('[data-key]'); if (row && e.target.type === 'range') this.set(row.dataset.key, parseFloat(e.target.value), true); };
    R.onmousemove = e => { const f = e.target.closest('.m-btn, .m-focus'); if (f) { const i = this.items().indexOf(f); if (i >= 0 && i !== this.focus) { this.focus = i; this.paint(); } } };
    this.paint();
    void pad;
  }

  items() { return [...this.root.querySelectorAll('.m-btn, .m-focus')]; }
  paint() { this.items().forEach((el, i) => el.classList.toggle('focus', i === this.focus)); }
  move(d) { const n = this.items().length; if (!n) return; this.focus = (this.focus + d + n) % n; this.paint(); this.app.audio.ui('tap'); }
  activate() { const el = this.items()[this.focus]; if (!el) return; if (el.classList.contains('m-btn')) this.act(el.dataset.act); else { const k = el.dataset.key; if (typeof settings[k] === 'boolean') this.set(k, !settings[k]); } }
  adjust(d) {
    const el = this.items()[this.focus]; if (!el || !el.dataset.key) return;
    const k = el.dataset.key;
    if (k === 'quality') { const keys = Object.keys(PRESETS), i = keys.indexOf(this.app.gfx.presetName); const n = keys[i + d]; if (n) this.quality(n); return; }
    if (k === 'weather') { const keys = Object.keys(SKIES), n = keys[keys.indexOf(settings.weather) + d]; if (n) this.skies(n); return; }
    if (k === 'notify') { const keys = ['all', 'important', 'muted'], n = keys[keys.indexOf(settings.phoneNotify || 'important') + d]; if (n) this.app.phone?.setNotify(n, true); return; }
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

  act(id) {
    this.app.audio.ui('tap');
    if (id.startsWith('wear:')) { const k = id.slice(5), i = this.focus; this.app.progress.suit = k; this.app.wardrobe.wear(k).then(() => this.app.progress.save()); this.show('suits'); this.focus = i; this.paint(); return; }
    if (id.startsWith('train:')) { const i = this.focus, ok = this.app.progress.buy(id.slice(6)); if (ok) this.app.audio.ui('notify'); this.show('training'); this.focus = i; this.paint(); return; }
    if (id === 'upsuit') { const i = this.focus; if (this.app.perks.buy(this.app.wardrobe.want)) this.app.audio?.ui?.('notify'); else this.app.audio?.ui?.('tap'); this.show('suits'); this.focus = i; this.paint(); return; }
    if (id === 'suits' || id === 'training' || id === 'record') { this.show(id); return; }
    if (id === 'photo') { this.resume(); this.app.photo.open(); return; }
    if (id === 'home') { this.resume(); this.app.home.goto(); return; }
    if (id === 'fort') { this.resume(); this.app.fort.goto(); return; }
    if (id === 'play' || id === 'resume') { this.resume(); if (this.app.progress?.repaired) { this.app.progress.repaired = false; this.app.progress.save(); setTimeout(() => this.app.hud.toast('Reputation repaired', 'Punches had been counting hits that never happened. Love and Fear are back to neutral; your rank, suits and record are kept.'), 2500); } if (id === 'play' && !this.app.progress?.found) this.app.intro?.begin(); }
    else if (id === 'settings' || id === 'controls') this.show(id);
    else if (id === 'back') this.back();
    else if (id === 'code') { const t = window.prompt('Code'); if (t) this.app.phone?.os?.redeem(t).then(m => this.app.hud?.toast('Code', m)); }
    else if (id === 'forget') { const b = this.root.querySelector('[data-act=forget]'); if (this.sure !== 'forget') { this.sure = 'forget'; b.innerHTML = 'Sure?<small>Love and Fear go back to neutral and the police go home. Your rank and record stay. Press again.</small>'; setTimeout(() => { if (this.sure === 'forget') { this.sure = null; if (b.isConnected) b.innerHTML = 'Reset reputation<small>Love, Fear, police and the mood on the street</small>'; } }, 5000); return; } this.sure = null; this.app.rep.reset('you reset your reputation'); this.app.progress.save(); this.resume(); this.app.hud.toast('Reputation reset', 'The city has not made up its mind about you. Your rank, suits and record are untouched.'); }
    else if (id === 'restart') { if (this.sure !== 'restart') { this.sure = 'restart'; const b = this.root.querySelector('[data-act=restart]'); b.innerHTML = 'Sure?<small>Rank, training and record will be gone. Press again.</small>'; setTimeout(() => { this.sure = null; }, 4000); return; } this.app.progress.wipe(); const u = new URL(location.href); u.searchParams.set('auto', ''); location.href = u.toString().replace('auto=', 'auto'); }
  }

  // out of a page: to the menu it was opened from, or straight back into the game (a page opened at home)
  back() { if (this._back) this.show(this._back); else this.resume(); }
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
    if (this.screen === 'photo') { if (hit(9)) this.app.photo.close(); return; }
    if (hit(9)) { if (!this.screen) this.pause(); else if (this.screen === 'pause') this.resume(); return; }
    if (!this.screen) { was[0] = b(0); was[1] = b(1); return; }
    const y = (b(12) ? -1 : 0) + (b(13) ? 1 : 0) + (Math.abs(gp.axes[1]) > 0.55 ? Math.sign(gp.axes[1]) : 0);
    const x = (b(14) ? -1 : 0) + (b(15) ? 1 : 0) + (Math.abs(gp.axes[0]) > 0.55 ? Math.sign(gp.axes[0]) : 0);
    this._repeat -= dt;
    if (!x && !y) this._repeat = 0;
    else if (this._repeat <= 0) { this._repeat = 0.22; if (y) this.move(Math.sign(y)); else this.adjust(Math.sign(x)); }
    if (hit(0)) this.activate();
    if (hit(1)) { if (SUB.includes(this.screen)) this.back(); else if (this.screen === 'pause') this.resume(); }
  }
}

function fmtVal(key, v) { return key === 'sensitivity' ? v.toFixed(2) + '×' : Math.round(v * 100) + '%'; }
