// Lens (camera), Roll (gallery), Beam (live stream) and the two arcade games.
import * as THREE from 'three/webgpu';
import { C, SW, SH, TOP, BOT, PAD, W, card, head, para, btn, chips, end, start, vis, money } from './osui.js';
import { CHAT, NAMES, pick } from './ostext.js';
import { EV } from '../core/events.js';
import { fmtN } from './hark.js';

export const FILTERS = [['none', 'Plain', 'none'], ['noir', 'Noir', 'grayscale(1) contrast(1.35)'], ['sunset', 'Sunset', 'sepia(0.55) saturate(1.6) hue-rotate(-12deg)'], ['comic', 'Comic', 'contrast(1.6) saturate(1.9)'], ['frost', 'Frost', 'hue-rotate(150deg) saturate(0.7) brightness(1.08)'], ['faded', 'Faded', 'contrast(0.8) brightness(1.12) saturate(0.7)']];
const filtered = (src, f) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.filter = f || 'none'; g.drawImage(src, 0, 0); g.filter = 'none'; return c; };
const small = c => { const s = document.createElement('canvas'); s.width = 320; s.height = 240; s.getContext('2d').drawImage(c, 0, 0, 320, 240); try { return s.toDataURL('image/jpeg', 0.6); } catch { return ''; } };

// What the camera really has in front of it at the moment of the picture.
const _fr = new THREE.Frustum(), _m = new THREE.Matrix4(), _v = new THREE.Vector3();
export function sceneInfo(app, cam, selfie) {
  cam.updateMatrixWorld(true); _m.copy(cam.matrixWorld).invert(); _fr.setFromProjectionMatrix(_m.premultiply(cam.projectionMatrix)); const c = cam.position, see = (x, y, z, max) => { _v.set(x, y, z); return _v.distanceTo(c) < max && _fr.containsPoint(_v); };
  const o = { selfie, fans: 0, down: 0, dead: 0, thugs: 0, cops: 0, fire: 0, rubble: 0, rival: false, landmark: '', high: (app.player.altitude || 0) > 120, night: (app.env?.nightU?.value || 0) > 0.5, rain: app.weather?.rain > 0.4, place: app.placeName?.(c.x, c.z) || '' };
  const bad = new Set(); for (const k of app.crimes.active) for (const th of k.thugs) bad.add(th.ag);
  for (const ag of app.crowd.around(c.x, c.z, 45)) { if (!see(ag.x, ag.y + 1.2, ag.z, 40)) continue; if (ag.dead) o.dead++; else if (ag.state === 5) o.down++; else if (bad.has(ag)) o.thugs++; else if (ag.kind) o.cops++; else o.fans++; }
  for (const k of app.traffic.cars) if (k.burnt > 0 && see(k.x, (k.y || 0) + 1, k.z, 120)) o.fire++;
  for (const b of app.buildings.list) { if ((b.down || b.fall) && see(b.x, 6, b.z, 400)) o.rubble++; else if (b.landmark && !o.landmark && see(b.x, 40, b.z, 700)) o.landmark = b.landmark; }
  const R = app.rival; if (R?.on && R.state !== 'gone' && see(R.pos.x, R.pos.y + 1, R.pos.z, 200)) o.rival = true;
  return o;
}
// How the public takes it: [caption, love, fear, what people write underneath]
export function react(i, events = []) {
  const acted = events.some(t => t === EV.RESCUE || t === EV.CRIME_STOPPED), hurt = events.some(t => t === EV.CIVILIAN_HURT || t === EV.ATTACK_POLICE);
  if (hurt) return ['No caption.', -3, 2.5, ['He FILMED it?', 'I am going to be sick.', 'Somebody send this to the police.', 'Why would you post this']];
  if (i.dead) return ['Just me tonight.', -2.5, 2, ['Is that a person on the ground behind you??', 'DELETE THIS', 'Why are you smiling', 'zoom in. no. do not zoom in.']];
  if (i.down) return ['Busy day.', -1, 0.4, ['Someone is hurt back there and he is taking photos', 'Help them first maybe??', 'read the room']];
  if (acted) return ['Caught it on camera.', 1.6, 0, ['THE FOOTAGE', 'He filmed his own rescue. Iconic.', 'This is going straight on the news.', 'best clip of the year']];
  if (i.selfie && (i.fire || i.rubble)) return ['Everything is under control.', -0.8, 0.4, ['is the thing behind you ON FIRE', 'Sir. Behind you.', '"under control"', 'the smile is sending me']];
  if (i.fire || i.rubble) return ['It could have been worse.', 0, 0, ['That street will never be the same.', 'Who is paying for this', 'Stay safe everyone']];
  if (i.thugs) return ['Smile, gentlemen.', 0.7, 0, ['CAUGHT IN 4K', 'the guy at the back is NOT having a good day', 'evidence!! love to see it']];
  if (i.rival) return ['Company.', 0.5, 0, ['IS THAT HALCYON', 'two of them in one photo, the city is doomed', 'frame this']];
  if (i.selfie && i.fans) return [pick(['Out with my favourite people.', 'This city. These faces.', 'They asked. I can never say no.']), Math.min(2, 0.5 + i.fans * 0.2), 0, ['THAT IS ME BEHIND HIM', 'my mum is in this photo!!', 'I was THERE', 'best day of my life']];
  if (i.cops) return ['With the people who do the paperwork.', 0.5, 0, ['officer in the back looks so proud', 'Harrow Bay PD stay winning']];
  if (i.fans >= 3) return ['Harrow Bay, going about its day.', 0.4, 0, ['he is watching over us', 'I think that is my bus', 'wholesome']];
  if (i.landmark) return [`${i.landmark}. Home.`, 0.4, 0, [`${i.landmark} never looked better`, 'new wallpaper', 'the framing!! he has an eye']];
  if (i.high) return ['The office.', 0.4, 0, ['THE VIEW', 'I can see my flat', 'my knees went weak']];
  if (i.rain) return ['Lovely weather for it.', 0.2, 0, ['he gets rained on too!!', 'cape must weigh a ton right now']];
  return [i.night ? 'Quiet night.' : 'Quiet day.', 0.2, 0, ['nice', 'just vibes', 'post more']];
}

const lens = {
  name: 'Lens', col: '#3a3f4b',
  title: os => os.view === 'review' ? 'Your shot' : 'Lens',
  opened(os) { os.cam = os.cam || { f: 'none', shot: null }; },
  event(os, e) { os.app.snaps?.rec?.ev.push(e.type); },
  take(os, kind) { const S = os.app.snaps; if (!S) return; os.cam.shot = null; S.shoot(kind, res => { if (kind === 'clip') os.s.flags.clip = 1; const [cap, love, fear, says] = react(res.info, res.events); os.cam.shot = { ...res, kind, cap, love, fear, says }; os.open('lens', 'review'); }); },
  keep(os, post) {
    const sh = os.cam.shot, app = os.app, f = FILTERS.find(q => q[0] === os.cam.f)[2], c = filtered(sh.frames[0], f), frames = sh.frames.length > 1 ? sh.frames.map(x => filtered(x, f)) : null;
    os.pics.unshift({ c, u: small(c), cap: sh.cap, clip: frames, posted: post }); if (os.pics.length > 12) os.pics.length = 12; os.cam.shot = null;
    if (post) lens.post(os, os.pics[0], sh);
    os.save(); os.open(post ? 'lens' : 'roll'); os.say(post ? `Posted. ${sh.love > 0.9 ? 'They love it.' : sh.love < 0 ? 'That did not go down well.' : 'People are looking.'}` : 'Saved to Roll.');
  },
  post(os, pic, sh) {
    const app = os.app, p = app.player.pos, F = app.phone.feed, info = sh?.info || {}, [, love, fear, says] = sh ? [0, sh.love, sh.fear, sh.says] : react(info); pic.posted = true;
    const r = F.vanguardPost('selfie', pic.c, (pic.clip ? '▶ ' : '') + pic.cap); for (const t of says.slice(0, 3)) r.post.replies.unshift({ author: F._witness(), text: t, nods: Math.round(40 + Math.random() * 900) });
    if (love || fear) app.rep.nudge(love, fear, pic.clip ? 'posted a clip' : info.selfie ? 'posted a selfie' : 'posted a photo');
    if (info.selfie) { const w = app.rep.witnessesOf(p.x, p.y, p.z, 14); const ev = app.rep.report({ type: EV.SELFIE, x: p.x, y: p.y, z: p.z, witnesses: w, detail: { fans: info.fans, text: pic.cap } }); if (ev) ev.snapshot = pic.c; if (info.fans && love > 0) app.crowd.cheer?.(p.x, p.z, 14); }
  },
  step(os) { return os.view === 'review' && os.cam?.shot?.frames.length > 1; },
  draw(os, H) {
    const g = H.g, cam = os.cam || (os.cam = { f: 'none', shot: null }); let y = start(H, os), y0 = y;
    if (os.view === 'review' && cam.shot) {
      const sh = cam.shot, f = FILTERS.find(q => q[0] === cam.f)[2], fr = sh.frames[Math.floor(os.t * 4) % sh.frames.length], ih = W * 0.75;
      g.save(); H.rr(PAD, y, W, ih, 20); g.clip(); g.filter = f; g.drawImage(fr, PAD, y, W, ih); g.filter = 'none'; g.restore(); if (sh.frames.length > 1) { H.rr(PAD + 16, y + 16, 110, 38, 19); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill(); H.font(20, 700); g.fillStyle = '#fff'; g.fillText('▶ CLIP 3s', PAD + 30, y + 42); } y += ih + 16;
      y = chips(H, y, FILTERS, cam.f, id => { cam.f = id; });
      card(H, y, 150); H.font(20, 700); g.fillStyle = C.dim; g.fillText('CAPTION', PAD + 24, y + 36); para(H, sh.cap, PAD + 24, y + 44, 28, 600, C.text, W - 48);
      const I = sh.info, seen = [I.fans && `${I.fans} ${I.fans === 1 ? 'person' : 'people'}`, I.thugs && 'criminals', I.cops && 'officers', I.down && 'someone hurt', I.dead && 'a body', I.fire && 'a burning car', I.rubble && 'a ruined building', I.rival && 'Halcyon', I.landmark].filter(Boolean); H.font(20, 400); g.fillStyle = C.dim; g.fillText('In the frame: ' + (seen.length ? seen.join(', ') : I.high ? 'the skyline' : 'not much'), PAD + 24, y + 128, W - 48); y += 166;
      btn(H, PAD, y, W, 72, 'Post to HARK', C.accent, '#fff', () => lens.keep(os, true), 28); y += 84; const bw = (W - 14) / 2; btn(H, PAD, y, bw, 64, 'Save to Roll', C.card2, C.text, () => lens.keep(os, false)); btn(H, PAD + bw + 14, y, bw, 64, 'Throw away', C.card2, C.red, () => { cam.shot = null; os.back(); }); y += 80;
      return end(H, os, y, y0);
    }
    y = para(H, 'The view becomes the camera. Aim with the mouse, click to shoot, right-click to cancel. People react to what is really in the picture.', PAD + 8, y, 22, 400, C.dim) + 16;
    const big = (title, sub, col, kind) => { card(H, y, 128, C.card); g.fillStyle = col; g.beginPath(); g.arc(PAD + 66, y + 64, 38, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); if (kind === 'clip') { g.moveTo(PAD + 56, y + 46); g.lineTo(PAD + 84, y + 64); g.lineTo(PAD + 56, y + 82); g.closePath(); } else g.arc(PAD + 66, y + 64, kind === 'selfie' ? 14 : 20, 0, 7); g.stroke(); H.font(32, 800); g.fillStyle = C.text; g.fillText(title, PAD + 128, y + 58); H.font(22, 400); g.fillStyle = C.dim; g.fillText(sub, PAD + 128, y + 92, W - 150); H.hit(PAD, y, W, 128, () => lens.take(os, kind)); y += 140; };
    big('Selfie', 'Front camera. Fans in the shot love it.', '#e84a7a', 'selfie'); big('Photo', 'Back camera. Point it at anything.', '#3d8fd1', 'photo'); big('Video clip', 'Three seconds. Whatever happens, happens.', '#e0453a', 'clip');
    y = head(H, 'Filter', y + 8); y = chips(H, y, FILTERS, cam.f, id => { cam.f = id; });
    btn(H, PAD, y + 6, W, 60, `Open Roll (${os.pics.length})`, C.card2, C.text, () => os.open('roll')); y += 80;
    end(H, os, y, y0);
  },
};

const roll = {
  name: 'Roll', col: '#d18f3d',
  title: os => os.view === 'pic' ? 'Photo' : 'Roll',
  step(os) { return os.view === 'pic' && !!os.pics[os.arg]?.clip; },
  draw(os, H) {
    const g = H.g, P = os.pics; let y = start(H, os), y0 = y;
    if (os.view === 'pic' && P[os.arg]) {
      const p = P[os.arg], ih = W * 0.75, fr = p.clip ? p.clip[Math.floor(os.t * 4) % p.clip.length] : p.c; g.save(); H.rr(PAD, y, W, ih, 20); g.clip(); g.drawImage(fr, PAD, y, W, ih); g.restore(); y += ih + 16;
      y = para(H, p.cap || '', PAD + 8, y, 27, 600, C.text) + 8; y = para(H, p.clip ? 'Video clip' : p.was ? 'Video clip (first frame kept)' : 'Photo', PAD + 8, y, 21, 400, C.dim) + 16;
      if (!p.posted) { btn(H, PAD, y, W, 68, 'Post to HARK', C.accent, '#fff', () => { roll.lens.post(os, p, null); os.say('Posted.'); }, 26); y += 80; }
      btn(H, PAD, y, W, 60, 'Delete', C.card2, C.red, () => { P.splice(os.arg, 1); os.back(); os.save(); }); y += 76; return end(H, os, y, y0);
    }
    if (!P.length) { y = para(H, 'No pictures yet. Take some with Lens.', PAD + 8, y + 10, 24, 400, C.dim); btn(H, PAD, y + 20, W, 64, 'Open Lens', C.card2, C.text, () => os.open('lens')); return end(H, os, y + 100, y0); }
    const cw = (W - 12) / 2, ch = cw * 0.75; P.forEach((p, i) => { const x = PAD + (i % 2) * (cw + 12), yy = y + Math.floor(i / 2) * (ch + 12); if (vis(yy, ch)) { g.save(); H.rr(x, yy, cw, ch, 14); g.clip(); g.drawImage(p.c, x, yy, cw, ch); g.restore(); if (p.clip || p.was) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(x + 30, yy + 30, 18, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 24, yy + 20); g.lineTo(x + 40, yy + 30); g.lineTo(x + 24, yy + 40); g.fill(); } H.hit(x, yy, cw, ch, () => os.push('pic', i)); } });
    y += Math.ceil(P.length / 2) * (ch + 12) + 8; y = para(H, 'The newest twelve are kept. Eight survive closing the game.', PAD + 8, y, 20, 400, C.dim);
    end(H, os, y, y0);
  },
};
roll.lens = lens;

// The live stream. It keeps running with the phone put away; the chat watches what he really does.
export class Live {
  constructor(os) { this.os = os; this.on = false; this.t = 0; this.viewers = 0; this.peak = 0; this.chat = []; this.tips = 0; this.gain = 0; this.hot = 0; this.cT = 0; this.tipT = 20; this.chipT = 0; this.el = null; }
  say(cat, n = 1) { const L = CHAT[cat]; if (!L) return; for (let i = 0; i < n; i++) { this.chat.push({ n: pick(NAMES), t: pick(L).replace('{n}', pick(NAMES)), c: cat }); } if (this.chat.length > 40) this.chat.splice(0, this.chat.length - 40); this.os.H.dirty = true; }
  start() {
    if (this.on) return; const os = this.os, F = os.app.phone.feed; this.on = true; this.t = 0; this.viewers = 0; this.peak = 0; this.chat = []; this.tips = 0; this.gain = 0; this.hot = 0.6; this.cT = 0.5;
    F.post({ author: F.me, text: 'Going live on Beam. Come and fly with me. #VanguardLive', tone: 'neutral', weight: 1.6 }); this.say('join', 3); os.say('You are live. Put the phone away and keep going.');
  }
  stop() {
    if (!this.on) return; const os = this.os; this.on = false; os.s.best = Math.max(os.s.best, this.peak); os.fans(Math.round(this.gain)); if (this.tips > 0) os.pay(Math.round(this.tips), 'Beam viewer tips');
    this.last = { peak: this.peak, gain: this.gain, tips: this.tips, t: this.t }; if (this.el) this.el.style.display = 'none'; os.app.hud?.toast('Stream ended', `${fmtN(this.peak)} watching at the peak · ${fmtN(this.gain)} new followers${this.tips > 0 ? ' · ' + money(this.tips) + ' in tips' : ''}`); os.save(); os.H.dirty = true;
  }
  event(e) {
    if (!this.on) return; const T = e.type, cat = T === EV.RESCUE ? 'rescue' : T === EV.CRIME_STOPPED ? 'crime' : T === EV.CIVILIAN_HURT ? 'hurt' : T === EV.ATTACK_POLICE || T === EV.ATTACK_MILITARY ? 'cops' : T === EV.PROPERTY || T === EV.BUILDING_DOWN ? 'property' : T === EV.INTIMIDATE ? 'stare' : T === EV.RIVAL ? 'rival' : T === EV.PLANE ? 'plane' : T === EV.POST || T === EV.SELFIE ? 'post' : '';
    if (!cat) return; this.hot = Math.min(4, this.hot + (cat === 'plane' || cat === 'rival' ? 2 : cat === 'hurt' || cat === 'cops' ? 1.6 : cat === 'rescue' ? 1.4 : 0.8)); this.say(cat, cat === 'post' ? 1 : 3);
  }
  step(dt) {
    if (!this.on) return; const os = this.os, app = os.app, r = app.rep, p = app.player, alt = p.altitude || 0; this.t += dt;
    const move = p.speed > 90 ? 1.2 : p.mode === 'air' ? 0.5 : 0, target = r.followers * 0.0005 * (0.35 + this.hot + move) * (r.fear > 50 ? 1.5 : 1);
    this.viewers += (target - this.viewers) * Math.min(1, dt * (target > this.viewers ? 0.22 : 0.08)); this.peak = Math.max(this.peak, this.viewers); this.hot = Math.max(0, this.hot - dt * 0.035);
    this.gain += this.viewers * dt * 0.004 * (r.love > 40 ? 1 : 0.3);
    if ((this.cT -= dt) <= 0) { this.cT = 1.1 + Math.random() * 2.2 / (1 + this.hot); const k = Math.random(); this.say(k < 0.18 ? (r.fear > 45 ? 'feared' : r.love > 60 ? 'loved' : 'idle') : p.speed > 90 ? 'fast' : alt > 250 ? 'high' : p.mode === 'air' && p.speed > 6 ? 'fly' : p.speed > 1 ? 'walk' : 'idle'); }
    if ((this.tipT -= dt) <= 0) { this.tipT = 14 + Math.random() * 22; if (this.viewers > 4000 && r.love > 50 && r.fear < 35) { const n = [2, 5, 5, 10, 20][Math.floor(Math.random() * 5)] * Math.max(1, Math.round(this.viewers / 20000)); this.tips += n; this.chat.push({ n: '', t: pick(CHAT.tip).replace('{n}', pick(NAMES)).replace(/\$\d+/, '$' + n), c: 'tip' }); } }
    if ((this.chipT -= dt) <= 0) { this.chipT = 0.5; this.chip(); }
    if (os.phone.isOpen && os.cur === 'beam') os.H.dirty = true;
  }
  chip() {
    const os = this.os, hud = os.app.hud; if (!hud?.root) return; let el = this.el; if (!el) { el = this.el = document.createElement('div'); el.style.cssText = 'position:absolute;right:18px;top:132px;max-width:300px;padding:8px 12px;border-radius:12px;background:rgba(12,13,17,.72);color:#ece8df;font:600 13px/1.35 system-ui,sans-serif;pointer-events:none;display:none'; hud.root.append(el); }
    const show = this.on && !os.phone.isOpen && !os.app.titleMode; el.style.display = show ? 'block' : 'none'; if (!show) return; const c = this.chat[this.chat.length - 1];
    el.innerHTML = `<span style="color:#ff5a4a">● LIVE</span> ${fmtN(this.viewers)} watching${c ? `<div style="font-weight:400;opacity:.85;margin-top:2px">${c.n ? '<b>' + c.n + '</b> ' : ''}${c.t}</div>` : ''}`;
  }
}

const beam = {
  name: 'Beam', col: '#e0453a',
  step: os => os.live.on,
  draw(os, H) {
    const g = H.g, L = os.live; let y = start(H, os), y0 = y;
    if (!L.on) {
      card(H, y, 250, '#22171a'); H.font(40, 800); g.fillStyle = C.text; g.fillText('Go live', PAD + 24, y + 62); para(H, 'Stream yourself flying, working or fighting. The chat reacts to what you really do, and while you are live, Love moves half as fast again, up or down.', PAD + 24, y + 78, 23, 400, C.dim, W - 48);
      y += 262; btn(H, PAD, y, W, 84, '● Start the stream', C.red, '#fff', () => L.start(), 30); y += 104;
      if (L.last) { y = head(H, 'Last stream', y); card(H, y, 132); const s = L.last; H.font(26, 700); g.fillStyle = C.text; g.fillText(`${fmtN(s.peak)} watching at the peak`, PAD + 24, y + 46); H.font(22, 400); g.fillStyle = C.dim; g.fillText(`${Math.round(s.t / 60)} min · ${fmtN(s.gain)} new followers · ${money(s.tips)} in tips`, PAD + 24, y + 84); g.fillText(`Best ever: ${fmtN(os.s.best)}`, PAD + 24, y + 114); y += 148; }
      return end(H, os, y, y0);
    }
    card(H, y, 150, '#22171a'); g.fillStyle = C.red; H.rr(PAD + 22, y + 22, 96, 38, 19); g.fill(); H.font(22, 800); g.fillStyle = '#fff'; g.fillText('● LIVE', PAD + 36, y + 49); H.font(22, 500); g.fillStyle = C.dim; g.fillText(`${Math.floor(L.t / 60)}:${String(Math.floor(L.t % 60)).padStart(2, '0')}`, PAD + 134, y + 49);
    H.font(54, 800); g.fillStyle = C.text; g.fillText(fmtN(L.viewers), PAD + 22, y + 122); H.font(22, 400); g.fillStyle = C.dim; g.fillText('watching', PAD + 34 + g.measureText(fmtN(L.viewers)).width * 2.45, y + 122); g.textAlign = 'right'; g.fillText(`+${fmtN(L.gain)} followers · ${money(L.tips)} tips`, SW - PAD - 22, y + 49); g.textAlign = 'left'; y += 162;
    const top = y, bottom = BOT - 100; g.save(); g.beginPath(); g.rect(0, top, SW, bottom - top); g.clip(); let cy = bottom - 8; for (let i = L.chat.length - 1; i >= 0 && cy > top; i--) { const c = L.chat[i], ls = H.wrap((c.n ? c.n + '  ' : '') + c.t, 24, 400, W - 30); cy -= ls.length * 32 + 10; H.font(24, 400); ls.forEach((l, j) => { g.fillStyle = c.c === 'tip' ? C.gold : c.c === 'hurt' || c.c === 'cops' || c.c === 'feared' ? '#ff9c8f' : C.text; g.fillText(l, PAD + 12, cy + 26 + j * 32); if (!j && c.n) { g.fillStyle = C.teal; H.font(24, 700); g.fillText(c.n, PAD + 12, cy + 26); H.font(24, 400); } }); } g.restore();
    btn(H, PAD, BOT - 84, W, 68, 'End the stream', C.card2, C.red, () => L.stop(), 26); H.max[os.key] = 0;
  },
};

// ---- High Rise: drop each floor on the one below. What hangs over the edge is lost.
const FW = 520, FX = (SW - FW) / 2, BH = 44;
const rise = {
  name: 'High Rise', col: '#2f8f8f',
  opened(os) { os.g1 = { st: 'ready', blocks: [], cur: null, score: 0, cam: 0 }; },
  begin(os) { const G = os.g1; G.st = 'play'; G.blocks = [{ x: FX + 110, w: 300 }]; G.score = 0; G.cam = 0; G.cur = { x: FX, w: 300, dir: 1, v: 260 }; roof(os); },
  drop(os) {
    const G = os.g1; if (G.st !== 'play') return rise.begin(os); const c = G.cur, t = G.blocks[G.blocks.length - 1], x0 = Math.max(c.x, t.x), x1 = Math.min(c.x + c.w, t.x + t.w), w = x1 - x0;
    if (w < 6) { G.st = 'over'; G.fall = { x: c.x, w: c.w, y: 0 }; if (G.score > os.s.hi.stack) { os.s.hi.stack = G.score; os.save(); } os.app.audio?.ui('buzz'); return; }
    G.blocks.push({ x: x0, w }); G.score++; os.app.audio?.ui(w > c.w - 4 ? 'notify' : 'tap'); G.cur = { x: G.score % 2 ? FX + FW - w : FX, w, dir: G.score % 2 ? -1 : 1, v: Math.min(760, 260 + G.score * 22) };
  },
  step(os, dt) { const G = os.g1; if (!G) return false; if (G.st === 'play') { const c = G.cur; c.x += c.dir * c.v * dt; if (c.x < FX) { c.x = FX; c.dir = 1; } if (c.x + c.w > FX + FW) { c.x = FX + FW - c.w; c.dir = -1; } G.cam += (Math.max(0, G.blocks.length - 9) * BH - G.cam) * Math.min(1, dt * 6); return true; } if (G.st === 'over' && G.fall && G.fall.y < 900) { G.fall.y += dt * 900; return true; } return false; },
  draw(os, H) {
    const g = H.g, G = os.g1 || (rise.opened(os), os.g1), base = BOT - 140; H.max[os.key] = 0;
    const gr = g.createLinearGradient(0, TOP, 0, BOT); gr.addColorStop(0, '#0e2233'); gr.addColorStop(1, '#27506a'); g.fillStyle = gr; g.fillRect(0, TOP, SW, BOT - TOP); g.fillStyle = '#16303f'; g.fillRect(0, base + BH + G.cam, SW, 400);
    G.blocks.forEach((b, i) => { const y = base - i * BH + G.cam; if (y > BOT || y < TOP - BH) return; g.fillStyle = `hsl(${(190 + i * 9) % 360} 55% ${52 - (i % 2) * 6}%)`; g.fillRect(b.x, y, b.w, BH - 3); g.fillStyle = 'rgba(255,255,255,0.25)'; for (let x = b.x + 10; x < b.x + b.w - 12; x += 26) g.fillRect(x, y + 12, 12, 16); });
    if (G.st === 'play') { const c = G.cur, y = base - G.blocks.length * BH + G.cam; g.fillStyle = '#f2d16b'; g.fillRect(c.x, y, c.w, BH - 3); }
    if (G.st === 'over' && G.fall) { g.fillStyle = '#d9694a'; g.fillRect(G.fall.x, base - G.blocks.length * BH + G.cam + G.fall.y, G.fall.w, BH - 3); }
    H.font(72, 800); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(String(G.score), SW / 2, TOP + 96); H.font(22, 600); g.globalAlpha = 0.8; g.fillText(`Best ${os.s.hi.stack}`, SW / 2, TOP + 130); g.globalAlpha = 1;
    if (G.st !== 'play') { H.rr(60, TOP + 300, SW - 120, 220, 26); g.fillStyle = 'rgba(8,10,14,0.82)'; g.fill(); g.fillStyle = '#fff'; H.font(40, 800); g.fillText(G.st === 'over' ? `${G.score} floors` : 'High Rise', SW / 2, TOP + 372); H.font(24, 400); g.fillText(G.st === 'over' ? 'Tap to build again' : 'Tap to drop each floor', SW / 2, TOP + 420); g.fillText('What hangs over the edge is lost', SW / 2, TOP + 456); }
    g.textAlign = 'left'; H.hit(0, TOP, SW, BOT - TOP, () => rise.drop(os));
  },
};
const roof = os => { const p = os.app.player; if (p.mode === 'ground' && p.pos.y > 18) os.s.flags.roof = 1; };

// ---- Pigeon Storm: slide left and right, do not get hit.
const storm = {
  name: 'Pigeon Storm', col: '#5b6ee1',
  opened(os) { os.g2 = { st: 'ready', x: SW / 2, birds: [], t: 0, spawn: 0 }; },
  step(os, dt, H) {
    const G = os.g2; if (!G || G.st !== 'play') return false; G.t += dt; G.x += (Math.max(40, Math.min(SW - 40, H.ptr.x)) - G.x) * Math.min(1, dt * 14);
    if ((G.spawn -= dt) <= 0) { G.spawn = Math.max(0.16, 0.7 - G.t * 0.012); G.birds.push({ x: 30 + Math.random() * (SW - 60), y: TOP - 30, v: 330 + Math.random() * 200 + G.t * 6, s: Math.random() < 0.15 ? 1.6 : 1, a: Math.random() * 6 }); }
    const py = BOT - 150; for (const b of G.birds) { b.y += b.v * dt; b.a += dt * 14; if (Math.abs(b.x - G.x) < 26 * b.s + 16 && Math.abs(b.y - py) < 22 * b.s + 26) { G.st = 'over'; const sc = Math.floor(G.t); if (sc > os.s.hi.dodge) { os.s.hi.dodge = sc; os.save(); } os.app.audio?.ui('buzz'); } }
    G.birds = G.birds.filter(b => b.y < BOT + 40); return true;
  },
  draw(os, H) {
    const g = H.g, G = os.g2 || (storm.opened(os), os.g2), py = BOT - 150; H.max[os.key] = 0;
    const gr = g.createLinearGradient(0, TOP, 0, BOT); gr.addColorStop(0, '#2b3566'); gr.addColorStop(1, '#8a6fb0'); g.fillStyle = gr; g.fillRect(0, TOP, SW, BOT - TOP); g.fillStyle = '#3a3050'; g.fillRect(0, py + 44, SW, 200); for (let x = 20; x < SW; x += 90) { g.fillStyle = '#4a4066'; g.fillRect(x, py + 44, 50, 14); }
    for (const b of G.birds) { g.save(); g.translate(b.x, b.y); g.scale(b.s, b.s); g.fillStyle = '#d9dce6'; g.beginPath(); g.ellipse(0, 0, 16, 11, 0, 0, 7); g.fill(); const f = Math.sin(b.a) * 12; g.beginPath(); g.moveTo(-6, -4); g.lineTo(-30, -8 - f); g.lineTo(-10, 4); g.fill(); g.beginPath(); g.moveTo(6, -4); g.lineTo(30, -8 - f); g.lineTo(10, 4); g.fill(); g.fillStyle = '#f2a03d'; g.beginPath(); g.moveTo(-3, 9); g.lineTo(0, 17); g.lineTo(3, 9); g.fill(); g.restore(); }
    g.save(); g.translate(G.x, py); g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(-14, -8); g.lineTo(-26, 34); g.lineTo(26, 34); g.lineTo(14, -8); g.fill(); g.fillStyle = '#e9e4d8'; g.fillRect(-11, -10, 22, 40); g.beginPath(); g.arc(0, -22, 13, 0, 7); g.fill(); g.fillRect(-10, 30, 8, 16); g.fillRect(2, 30, 8, 16); g.restore();
    H.font(72, 800); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(String(Math.floor(G.t)), SW / 2, TOP + 96); H.font(22, 600); g.globalAlpha = 0.8; g.fillText(`Best ${os.s.hi.dodge} s`, SW / 2, TOP + 130); g.globalAlpha = 1;
    if (G.st !== 'play') { H.rr(60, TOP + 300, SW - 120, 220, 26); g.fillStyle = 'rgba(8,10,14,0.82)'; g.fill(); g.fillStyle = '#fff'; H.font(40, 800); g.fillText(G.st === 'over' ? `${Math.floor(G.t)} seconds` : 'Pigeon Storm', SW / 2, TOP + 372); H.font(24, 400); g.fillText(G.st === 'over' ? 'Tap to try again' : 'Tap to start', SW / 2, TOP + 420); g.fillText('Slide left and right. Do not get hit.', SW / 2, TOP + 456); H.hit(0, TOP, SW, BOT - TOP, () => { G.st = 'play'; G.birds = []; G.t = 0; G.spawn = 0.5; G.x = H.ptr.x; roof(os); }); }
    g.textAlign = 'left';
  },
};

export const APPS_CAM = { lens, roll, beam, rise, storm };
export { SH };
