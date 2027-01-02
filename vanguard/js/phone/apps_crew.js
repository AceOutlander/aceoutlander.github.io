// Crew: the people who work for him. Everybody on one page with the wages of a day; hire, thank, pay, move, promote and dismiss them,
// pick the squad, and tell the pilot where to go.
// Also the contract page of Endorse. The rules are in sim/staff.js and phone/sponsors.js.
import { C, SW, BOT, PAD, W, card, head, para, btn, chips, row, end, start, money, vis } from './osui.js';
import { ROLES, PEOPLE, TRAITS, STOPS, FACES, RARE, PAYDAY, role, person } from '../sim/staff.js';
import { CONTRACTS, BONUSES, brand, PERIOD } from './sponsors.js';
import { RANKS, RECRUIT } from '../sim/guardroll.js';

// their faces: one picture with everybody, in the order of FACES (sim/staff.js); initials until it has arrived
const FIMG = new Image(); FIMG.src = new URL('../../assets/people/staff/faces.webp', import.meta.url).href;
const face = (H, p, col, x, y, d) => {
  const g = H.g, i = FACES.indexOf(p.char); if (i >= 0 && FIMG.complete && FIMG.naturalWidth) { g.save(); g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.clip(); g.drawImage(FIMG, (i % 8) * 128, ((i / 8) | 0) * 128, 128, 128, x, y, d, d); g.restore(); g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2 - 1.5, 0, 7); g.stroke(); return; }
  g.fillStyle = col; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.fill(); g.fillStyle = 'rgba(10,11,14,0.82)'; H.font(d * 0.38, 800); g.textAlign = 'center'; g.fillText(p.name.replace('Dr. ', '').split(' ').map(w => w[0]).join(''), x + d / 2, y + d * 0.64); g.textAlign = 'left';
};
const bar = (H, x, y, w, k, col) => { const g = H.g; H.rr(x, y, w, 8, 4); g.fillStyle = C.line; g.fill(); H.rr(x, y, Math.max(8, w * k), 8, 4); g.fillStyle = col; g.fill(); };
const SHORT = ['Home', 'Fortress', 'On patrol', 'With you'], flies = p => ['pilot', 'heli', 'driver'].includes(p.role);
// paydays in one day of the game (the night runs faster)
const perDay = os => { const r = os.app.daytime?.rate || 0.02; return (7.5 / (r * 1.6) + 16.5 / r) / PAYDAY; };
const crew = {
  name: 'Crew', col: '#4f7bd0',
  title: os => os.view === 'role' ? role(os.arg)?.name || 'Crew' : os.view === 'who' ? person(os.arg)?.name || 'Crew' : os.view === 'fly' ? 'Where to?' : os.view === 'hire' ? 'Hire people' : os.view === 'guards' ? 'The Guard' : os.view === 'guard' ? (g => g ? os.app.guardroll.title(g) : 'The Guard')(os.app.guardroll?.s.on.find(o => o.n === os.arg)) : 'Crew',
  step(os, dt) { if ((os.crT = (os.crT || 0) - dt) > 0) return false; os.crT = 1; return true; },
  closed(os) { os.fireAsk = null; },
  draw(os, H) {
    const g = H.g, S = os.app.staff; let y = start(H, os), y0 = y; if (!S) return;
    if (os.view === 'fly') {
      y = para(H, S.fly > 0 ? `Refuelling: ${Math.ceil(S.fly)} seconds.` : 'Pick a place. They are outside with the engine running.', PAD + 8, y, 23, 400, C.dim) + 12;
      for (const [id, n, sub] of STOPS(os.app)) y += row(H, y, n, sub, 'Go', () => { const w = S.flyTo(id); if (w) os.say(w); }, { rcol: S.fly > 0 ? C.dim : C.teal });
      return end(H, os, y, y0);
    }
    if (os.view === 'who') { const q = S.s.on.find(o => o.id === os.arg); if (!q) { y = para(H, 'They do not work for you any more.', PAD + 8, y, 24, 400, C.dim); return end(H, os, y, y0); } return worker(os, H, S, role(person(q.id).role), q, y, y0); }
    if (os.view === 'role') {
      const r = role(os.arg), L = S.list(r.id); y = para(H, r.does(1) + '.', PAD + 8, y, 25, 600, C.text) + 6; y = para(H, r.soon || `More people help more, each one a little less. ${L.length} of 6 places taken.`, PAD + 8, y, 21, 400, r.soon ? C.gold : C.dim) + 12;
      if (L.length) { y = head(H, 'Working for you', y); for (const q of L) y += who(os, H, S, q, y); y += 6; }
      const A = r.soon ? [] : [...PEOPLE.filter(o => o.role === r.id), ...S.s.pool.filter(o => o.role === r.id)].filter(o => !S.s.on.some(q => q.id === o.id)); y = head(H, A.length ? 'Applicants' : r.soon ? 'Not yet' : 'Nobody is applying right now', y); for (const o of A) y += applicant(os, H, S, o, y);
      if (!A.length && !r.soon) y = para(H, 'New people apply twice a day. Some only come when the city loves you, some only when it fears you.', PAD + 8, y, 22, 400, C.dim) + 10;
      return end(H, os, y, y0);
    }
    if (os.view === 'guards' || os.view === 'guard') { const R = os.app.guardroll; if (!R) return end(H, os, y, y0); if (os.view === 'guard') { const q = R.s.on.find(o => o.n === os.arg); if (!q) { y = para(H, 'He does not serve you any more.', PAD + 8, y, 24, 400, C.dim); return end(H, os, y, y0); } return guardPage(os, H, R, q, y, y0); } return guardList(os, H, R, y, y0); }
    if (os.view === 'hire') {
      y = para(H, `${S.s.on.length} of ${S.cap} places taken.${S.cap < 60 ? ' Every tier of the Fortress holds nine more.' : ''} New people apply twice a day.`, PAD + 8, y, 22, 400, C.dim) + 12;
      if (S.s.pool.length) { y = head(H, 'Applying now', y); for (const o of S.s.pool.slice().sort((a, b) => b.rare - a.rare)) y += applicant(os, H, S, o, y); y += 6; }
      y = head(H, 'Every job', y);
      for (const r of ROLES) { const n = S.count(r.id), a = r.soon ? 0 : S.s.pool.filter(o => o.role === r.id).length + PEOPLE.filter(o => o.role === r.id && !S.s.on.some(q => q.id === o.id)).length; const t = r.soon || r.does(1) + '.', h = 62 + H.wrap(t, 20, 400, W - 84).length * 27; if (vis(y, h)) { card(H, y, h); g.fillStyle = r.col; g.beginPath(); g.arc(PAD + 34, y + 34, 11, 0, 7); g.fill(); H.font(26, 700); g.fillStyle = C.text; g.fillText(r.name, PAD + 60, y + 43, W - 260); H.font(21, 700); g.textAlign = 'right'; g.fillStyle = n ? C.green : a ? C.teal : C.dim; g.fillText(r.soon ? 'Later' : n ? `${n} of 6` : a ? `${a} applying` : '', SW - PAD - 22, y + 43); g.textAlign = 'left'; para(H, t, PAD + 60, y + 56, 20, 400, r.soon ? C.gold : C.dim, W - 84, 27); H.hit(PAD, y, W, h, () => os.push('role', r.id)); } y += h + 10; }
      return end(H, os, y, y0);
    }
    const n = S.s.on.length, ap = S.s.pool.length; card(H, y, 150); H.font(22, 600); g.fillStyle = C.dim; g.fillText(`WAGES · ${n} OF ${S.cap} PEOPLE`, PAD + 24, y + 42); H.font(38, 800); g.fillStyle = C.text; g.fillText(n ? `${money(S.wages * perDay(os))} a day` : 'Nobody works for you yet', PAD + 24, y + 92, W - 48); H.font(21, 400); g.fillStyle = C.dim; g.fillText(n ? `${money(S.wages)} every payday · next in ${Math.max(1, Math.ceil(S.s.pay / 60))} min` : 'Wages leave your account every payday', PAD + 24, y + 126, W - 48); y += 164;
    btn(H, PAD, y, W, 62, ap ? `Hire people: ${ap} applying now` : 'Hire people', C.teal, '#04211d', () => os.push('hire'), 25); y += 78;
    { const R = os.app.guardroll; if (R && os.app.fort?.owned) { card(H, y, 100, '#221c10'); H.font(27, 800); g.fillStyle = C.gold; g.fillText('The Guard', PAD + 24, y + 42); H.font(21, 400); g.fillStyle = R.waiting ? C.teal : C.dim; g.fillText(`${R.s.on.length} of ${R.max} · ${money(R.wages)} every payday${R.waiting ? ' · a recruit is waiting' : ''}`, PAD + 24, y + 76, W - 48); H.hit(PAD, y, W, 100, () => os.push('guards')); y += 114; } }
    if (n) {
      y = chips(H, y, [['job', 'Job'], ['place', 'Place'], ['level', 'Level'], ['mood', 'Mood'], ['wage', 'Wage']], os.crSort || 'job', id => { os.crSort = id; H.dirty = true; }); const k = os.crSort || 'job', ri = q => ROLES.indexOf(role(person(q.id).role));
      const L = S.s.on.slice().sort((a, b) => k === 'mood' ? a.mood - b.mood : k === 'wage' ? b.wage - a.wage : k === 'level' ? (b.lvl || 1) - (a.lvl || 1) || (b.lead || 0) - (a.lead || 0) : k === 'place' ? b.at - a.at || ri(a) - ri(b) : ri(a) - ri(b) || S.eff(b) - S.eff(a)); for (const q of L) y += who(os, H, S, q, y);
    }
    y = para(H, 'Tap somebody to thank, pay, move, promote or dismiss them. Everybody has a temper: read about it before you hire. Nothing can kill anybody who works for you.', PAD + 8, y + 6, 21, 400, C.dim); end(H, os, y, y0);
  },
};
// one of his people in a list
function who(os, H, S, q, y) {
  const g = H.g, p = person(q.id), r = role(p.role), h = 112;
  if (vis(y, h)) { const [mw, mc] = S.mood(q); card(H, y, h); face(H, p, p.rare ? RARE[p.rare][1] : r.col, PAD + 16, y + 17, 78); H.font(26, 700); g.fillStyle = p.rare ? RARE[p.rare][1] : C.text; g.fillText(p.name + (q.lead ? ' ★' : ''), PAD + 110, y + 40, W - 300); H.font(20, 400); g.fillStyle = C.dim; g.fillText(`${r.name} · Level ${q.lvl || 1} · ${SHORT[q.at]}`, PAD + 110, y + 68, W - 300); g.textAlign = 'right'; H.font(22, 700); g.fillStyle = q.ask ? C.gold : C.dim; g.fillText(q.ask ? 'Wants more' : money(q.wage), SW - PAD - 22, y + 40); H.font(20, 600); g.fillStyle = C[mc]; g.fillText(mw, SW - PAD - 22, y + 68); g.textAlign = 'left'; bar(H, PAD + 110, y + 86, W - 132, q.mood / 100, C[mc] === C.text ? C.teal : C[mc]); H.hit(PAD, y, W, h, () => os.push('who', q.id)); }
  return h + 10;
}
// somebody who would like the job: picture, what they ask, what they are like, one thing about them
function applicant(os, H, S, p, y) {
  const g = H.g, r = role(p.role), T = TRAITS[p.trait], no = S.refuses(p), col = p.rare ? RARE[p.rare][1] : C.text, tag = p.rare ? RARE[p.rare][0] : p.from ? { saved: 'You saved them', soldier: 'Soldier', crook: 'Second chance' }[p.from] : '', t1 = H.wrap(p.bio, 23, 400, W - 48).length, t2 = H.wrap(`${T.name}: ${T.text}`, 22, 400, W - 48).length, t3 = H.wrap(r.does(p.k) + '.', 22, 600, W - 48).length, h = 246 + t1 * 31 + (t2 + t3) * 30 + (no ? 34 : 0);
  if (vis(y, h)) {
    card(H, y, h, p.rare === 2 ? '#2b2415' : p.rare ? '#16202c' : C.card); face(H, p, p.rare ? col : r.col, PAD + 20, y + 20, 76); H.font(29, 800); g.fillStyle = col; g.fillText(p.name, PAD + 114, y + 52, W - 140); H.font(22, 700); g.fillStyle = C.green; g.fillText(`${r.name} · ${money(p.wage)} a payday`, PAD + 114, y + 84, W - 140);
    H.font(20, 600); g.fillStyle = p.rare ? col : C.dim; g.fillText(`Skill ${Math.round(p.k * 100)}${tag ? ' · ' + tag : ''}${p.need ? (p.need === 'love' ? ' · wants you loved' : ' · wants you feared') : ''}${p.left ? ` · here ${Math.max(1, Math.ceil(p.left / 60))} more min` : ''}`, PAD + 24, y + 126, W - 48);
    let z = y + 144; z = para(H, p.bio, PAD + 24, z, 23, 400, C.dim, W - 48, 31) + 4; z = para(H, `${T.name}: ${T.text}`, PAD + 24, z, 22, 400, C.gold, W - 48, 30) + 4; z = para(H, r.does(p.k) + '.', PAD + 24, z, 22, 600, C.text, W - 48, 30) + 12;
    if (no) { H.font(21, 500); g.fillStyle = C.red; g.fillText(no, PAD + 24, z + 18, W - 48); z += 34; } btn(H, PAD + 20, z, W - 40, 56, no ? 'Not interested' : `Hire: ${money(p.wage)} now`, no ? C.card2 : C.teal, no ? C.dim : '#04211d', () => { if (S.hire(p.id)) H.dirty = true; }, 24);
  }
  return h + 12;
}
function worker(os, H, S, r, q, y, y0) {
  const g = H.g, p = person(q.id), T = TRAITS[p.trait], [mw, mc] = S.mood(q), bw = (W - 54) / 2, lv = q.lvl || 1, n = S.count(r.id); card(H, y, 212); face(H, p, p.rare ? RARE[p.rare][1] : r.col, PAD + 20, y + 22, 96); H.font(31, 800); g.fillStyle = p.rare ? RARE[p.rare][1] : C.text; g.fillText(p.name, PAD + 136, y + 58, W - 160); H.font(22, 600); g.fillStyle = C.green; g.fillText(`${money(q.wage)} a payday · ${money(q.got)} so far`, PAD + 136, y + 92, W - 160); H.font(21, 400); g.fillStyle = C.dim; g.fillText(`${r.name} · Level ${lv}${q.lead ? ' · Team leader ★' : ''}`, PAD + 136, y + 122, W - 160); H.font(22, 700); g.fillStyle = C[mc]; g.fillText(mw, PAD + 24, y + 162); bar(H, PAD + 24, y + 178, W - 48, q.mood / 100, C[mc] === C.text ? C.teal : C[mc]); y += 228;
  if (q.ask) { const nw = Math.round(q.wage * 1.15 / 50) * 50; card(H, y, 130, '#2b2415'); H.font(23, 600); g.fillStyle = C.gold; g.fillText(`Wants ${money(nw)} a payday from now on.`, PAD + 22, y + 42, W - 44); btn(H, PAD + 20, y + 62, bw, 50, 'Agree', C.teal, '#04211d', () => S.raise(q, true), 22); btn(H, PAD + 34 + bw, y + 62, bw, 50, 'Refuse', C.card2, C.text, () => S.raise(q, false), 22); y += 144; }
  y = head(H, 'What they do for you', y); y = para(H, r.does(S.eff(q)) + (q.mood < 30 ? '. Half as well as they could: they are unhappy.' : '.'), PAD + 8, y, 24, 600, C.text) + 6; if (n > 1) y = para(H, `All ${n} together: ${r.does(S.k(r.id))}.`, PAD + 8, y, 22, 400, C.dim) + 6; y += 6;
  y = head(H, 'Where they work', y); y = chips(H, y, [[0, 'Home'], [1, 'Fortress'], [2, 'On patrol'], [3, 'With you']].filter(c => c[0] !== 1 || os.app.fort?.owned), q.at, id => { S.move(q, id); H.dirty = true; });
  y = para(H, ['Stands at your place.', 'Stands at their post in the Fortress.', 'Out in the city: every one on patrol wins you a little Love each payday.', 'Your squad, four at most: walks behind you, follows by air when you fly, and makes criminals near you give up. They get dazed, never worse.'][q.at], PAD + 8, y, 21, 400, C.dim) + 12;
  y = head(H, `${T.name}`, y); y = para(H, T.text, PAD + 8, y, 23, 400, C.dim) + 14;
  if (flies(p)) { btn(H, PAD, y, W, 60, S.fly > 0 ? `Refuelling: ${Math.ceil(S.fly)} s` : p.role === 'driver' ? 'Drive me somewhere' : 'Fly me somewhere', C.blue, '#071522', () => os.push('fly'), 25); y += 74; }
  if (p.role === 'publicist') { btn(H, PAD, y, W, 60, S.s.spin > 0 ? `Next statement in ${Math.ceil(S.s.spin / 60)} min` : 'Put out a statement', C.blue, '#071522', () => { const w = S.statement(); if (w) os.say(w); }, 25); y += 74; }
  btn(H, PAD, y, (W - 14) / 2, 60, q.th ? 'Thanked today' : 'Thank them', C.card2, q.th ? C.dim : C.text, () => S.thank(q), 24); btn(H, PAD + (W + 14) / 2, y, (W - 14) / 2, 60, `Bonus ${money(q.wage)}`, C.card2, C.green, () => { if (S.bonus(q)) os.say(`${p.name} is very pleased.`); }, 24); y += 74;
  btn(H, PAD, y, (W - 14) / 2, 60, lv >= 5 ? 'Level 5: the top' : `Promote: ${money(S.promoCost(q))}`, C.card2, lv >= 5 ? C.dim : C.gold, () => { if (lv < 5 && S.promote(q)) os.say(`${p.name}: level ${q.lvl}.`); }, 23); btn(H, PAD + (W + 14) / 2, y, (W - 14) / 2, 60, q.lead ? 'Team leader ★' : 'Make team leader', C.card2, q.lead ? C.gold : C.text, () => { S.lead(q); H.dirty = true; }, 23); y += 74;
  if (os.fireAsk !== q.id) { btn(H, PAD, y, W, 56, 'Let them go', C.card2, C.red, () => { os.fireAsk = q.id; H.dirty = true; }, 23); y += 70; }
  else { y = para(H, `Give ${p.name} three wages and they leave quietly. Without it they will talk to the Ledger.`, PAD + 8, y, 23, 400, C.dim) + 10; btn(H, PAD, y, W, 56, `Part as friends: ${money(q.wage * 3)}`, C.card2, C.text, () => { if (S.fire(q, true)) { os.fireAsk = null; os.back(); } }, 23); y += 68; btn(H, PAD, y, W, 56, 'Fire them now', C.red, '#fff', () => { if (S.fire(q, false)) { os.fireAsk = null; os.back(); } }, 23); y += 68; btn(H, PAD, y, W, 56, 'Keep them', C.card2, C.text, () => { os.fireAsk = null; H.dirty = true; }, 23); y += 70; }
  end(H, os, y, y0);
}
// ---- the Guard: the few who carry the spear (rules in sim/guardroll.js)
const GCOL = ['#9aa3ad', '#c98f5a', '#cfd8e6', '#ffc94a'];
function guardList(os, H, R, y, y0) {
  const g = H.g, L = R.s.on.slice().sort((a, b) => b.rank - a.rank || a.n - b.n), w = R.why();
  y = para(H, 'They are not staff. They wear your colours and carry the spear. They stand at the gate, the throne, the lift, the stair and the cells, the highest rank nearest to you, and salute when you pass. Press O and up to eight fly with you in a V; hold O for their orders. The rest keep the Fortress: a pair over the gate, a patrol round the towers. Out with you they fight whoever shoots: they throw the spear, strike in dives and catch people who fall. They cannot die; a dazed guard kneels, shakes it off and comes back.', PAD + 8, y, 22, 400, C.dim) + 12;
  card(H, y, 118); H.font(22, 600); g.fillStyle = C.dim; g.fillText(`${L.length} OF ${R.max} GUARDS`, PAD + 24, y + 42); H.font(34, 800); g.fillStyle = C.text; g.fillText(L.length ? `${money(R.wages)} every payday` : 'Nobody holds your gate', PAD + 24, y + 88, W - 48); y += 132;
  btn(H, PAD, y, W, 62, w ? (R.s.on.length >= R.max ? 'The Fortress is full' : 'No recruit at the gate') : `Swear in a recruit: ${money(RECRUIT)}`, w ? C.card2 : C.gold, w ? C.dim : '#221a05', () => { if (R.hire()) H.dirty = true; }, 25); y += 74; if (w) y = para(H, w, PAD + 8, y, 21, 400, C.dim) + 8;
  if (L.length) { y = head(H, 'Serving you', y + 4); for (const q of L) { const h = 92; if (vis(y, h)) { const r = RANKS[q.rank]; card(H, y, h); g.fillStyle = GCOL[q.rank]; g.beginPath(); g.moveTo(PAD + 44, y + 20); g.lineTo(PAD + 66, y + 32); g.lineTo(PAD + 62, y + 60); g.lineTo(PAD + 44, y + 74); g.lineTo(PAD + 26, y + 60); g.lineTo(PAD + 22, y + 32); g.closePath(); g.fill(); H.font(26, 700); g.fillStyle = q.rank === 3 ? C.gold : C.text; g.fillText(R.title(q), PAD + 86, y + 42, W - 270); H.font(20, 400); g.fillStyle = C.dim; g.fillText(q.late ? `Not paid ${q.late} ${q.late === 1 ? 'time' : 'times'}` : 'At the Fortress', PAD + 86, y + 70, W - 270); g.textAlign = 'right'; H.font(22, 700); g.fillStyle = C.dim; g.fillText(money(r.wage), SW - PAD - 22, y + 42); g.textAlign = 'left'; H.hit(PAD, y, W, h, () => os.push('guard', q.n)); } y += h + 10; } }
  y = para(H, 'A recruit comes to the gate every few minutes, one at a time. Service and fighting raise a guard by themselves; you can also raise him now.', PAD + 8, y + 4, 21, 400, C.dim); end(H, os, y, y0);
}
function guardPage(os, H, R, q, y, y0) {
  const g = H.g, r = RANKS[q.rank], nx = RANKS[q.rank + 1], no = R.cannot(q); card(H, y, 176, '#221c10'); H.font(31, 800); g.fillStyle = GCOL[q.rank]; g.fillText(R.title(q), PAD + 24, y + 52, W - 48); H.font(22, 600); g.fillStyle = C.green; g.fillText(`${money(r.wage)} a payday · ${money(q.got)} so far`, PAD + 24, y + 88, W - 48);
  H.font(21, 400); g.fillStyle = C.dim; g.fillText(nx ? `Service towards ${nx.name}` : 'The highest rank', PAD + 24, y + 124, W - 48); bar(H, PAD + 24, y + 142, W - 48, nx ? Math.min(1, (q.xp - r.xp) / Math.max(1, nx.xp - r.xp)) : 1, GCOL[Math.min(3, q.rank + 1)]); y += 192;
  y = head(H, r.name, y); y = para(H, r.text, PAD + 8, y, 23, 400, C.text) + 14;
  btn(H, PAD, y, W, 60, !nx ? 'Captain: the top' : no ? no : `Raise to ${nx.name}: ${money(R.promoCost(q))}`, C.card2, !nx || no ? C.dim : C.gold, () => { if (nx && !no && R.promote(q)) { os.say(`${R.title(q)}.`); H.dirty = true; } }, 23); y += 74; if (nx) y = para(H, nx.text + ` ${money(nx.wage)} a payday.`, PAD + 8, y, 21, 400, C.dim) + 12;
  const k = 'g' + q.n; if (os.fireAsk !== k) { btn(H, PAD, y, W, 56, 'Release him from service', C.card2, C.red, () => { os.fireAsk = k; H.dirty = true; }, 23); y += 70; }
  else { y = para(H, `${R.title(q)} hands back the spear and goes. What you paid to swear him in is not returned.`, PAD + 8, y, 23, 400, C.dim) + 10; btn(H, PAD, y, W, 56, 'Release him', C.red, '#fff', () => { if (R.dismiss(q)) { os.fireAsk = null; os.back(); } }, 23); y += 68; btn(H, PAD, y, W, 56, 'Keep him', C.card2, C.text, () => { os.fireAsk = null; H.dirty = true; }, 23); y += 70; }
  end(H, os, y, y0);
}
// Endorse: which contract, and what he is paid extra for
export function contractDraw(os, H, S, y, y0, brandHead) {
  const g = H.g, N = S.con, o = N.o, b = brand(o.b); card(H, y, 124, '#18201f'); brandHead(H, b, y, `Offer: ${money(o.pay)} a payday`); y += 140; y = head(H, 'The contract', y);
  for (const c of CONTRACTS) {
    const no = S.cannot(o, c), n = H.wrap(c.text, 22, 400, W - 48).length, h = 84 + n * 30 + (no ? 32 : 0), on = N.k === c.id; if (vis(y, h)) { card(H, y, h, on ? '#1c3a34' : C.card2); H.font(26, 800); g.fillStyle = no ? C.dim : C.text; g.fillText(c.name, PAD + 24, y + 42, W - 260); g.textAlign = 'right'; g.fillStyle = no ? C.dim : C.green; H.font(24, 700); g.fillText(money(S.rate(o, c)), SW - PAD - 22, y + 42); g.textAlign = 'left'; para(H, c.text, PAD + 24, y + 56, 22, 400, C.dim, W - 48, 30); if (no) { H.font(20, 600); g.fillStyle = C.red; g.fillText(no, PAD + 24, y + h - 16, W - 48); } if (!no) H.hit(PAD, y, W, h, () => { N.k = c.id; H.dirty = true; }); } y += h + 10;
  }
  const c = CONTRACTS.find(q => q.id === N.k); y = head(H, 'Paid extra for', y + 6);
  if (c.term) { y = chips(H, y, BONUSES.map(q => [q.id, q.name]), N.b, id => { N.b = id; H.dirty = true; }); const q = BONUSES.find(z => z.id === N.b); y = para(H, q.text(money(S.extra(o, c, q))), PAD + 8, y, 23, 400, C.text) + 12; y = para(H, `Runs for ${c.term} paydays, about ${Math.round(c.term * PERIOD / 60)} minutes. Leaving early costs ${money(S.exitFee({ pay: S.rate(o, c), term: c.term }))}. Finishing it pays ${money(S.rate(o, c) * c.end)}.`, PAD + 8, y, 22, 400, C.dim) + 14; } else y = para(H, 'Nothing: a handshake has no small print. You can walk away whenever you like, and so can they.', PAD + 8, y, 22, 400, C.dim) + 14;
  btn(H, PAD, y, W, 64, `Sign: ${money(S.rate(o, c) * c.sign)} now`, C.teal, '#04211d', () => S.sign(), 26); y += 76; btn(H, PAD, y, W, 54, 'Back', C.card2, C.text, () => { S.con = null; H.dirty = true; H.scT[os.key] = 0; }, 23); y += 66; end(H, os, y, y0); void BOT;
}
export const APPS_CREW = { crew };
