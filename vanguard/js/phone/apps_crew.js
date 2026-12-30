// Crew: the people who work for him. Hire, thank, pay, move and dismiss them, and tell the pilot where to go.
// Also the contract page of Endorse. The rules are in sim/staff.js and phone/sponsors.js.
import { C, SW, BOT, PAD, W, card, head, para, btn, chips, row, end, start, money, vis } from './osui.js';
import { ROLES, PEOPLE, TRAITS, STOPS, role, person } from '../sim/staff.js';
import { CONTRACTS, BONUSES, brand, PERIOD } from './sponsors.js';

const face = (H, p, col, x, y, d) => { const g = H.g; g.fillStyle = col; g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.fill(); g.fillStyle = 'rgba(10,11,14,0.82)'; H.font(d * 0.38, 800); g.textAlign = 'center'; g.fillText(p.name.replace('Dr. ', '').split(' ').map(w => w[0]).join(''), x + d / 2, y + d * 0.64); g.textAlign = 'left'; };
const bar = (H, x, y, w, k, col) => { const g = H.g; H.rr(x, y, w, 8, 4); g.fillStyle = C.line; g.fill(); H.rr(x, y, Math.max(8, w * k), 8, 4); g.fillStyle = col; g.fill(); };
const crew = {
  name: 'Crew', col: '#4f7bd0',
  title: os => os.view === 'role' ? role(os.arg)?.name || 'Crew' : os.view === 'fly' ? 'Where to?' : 'Crew',
  step(os, dt) { if ((os.crT = (os.crT || 0) - dt) > 0) return false; os.crT = 1; return true; },
  closed(os) { os.fireAsk = null; },
  draw(os, H) {
    const g = H.g, S = os.app.staff; let y = start(H, os), y0 = y; if (!S) return;
    if (os.view === 'fly') {
      y = para(H, S.fly > 0 ? `Refuelling: ${Math.ceil(S.fly)} seconds.` : 'Pick a place. The pilot is outside with the engine running.', PAD + 8, y, 23, 400, C.dim) + 12;
      for (const [id, n, sub] of STOPS(os.app)) y += row(H, y, n, sub, 'Fly', () => { const w = S.flyTo(id); if (w) os.say(w); }, { rcol: S.fly > 0 ? C.dim : C.teal });
      return end(H, os, y, y0);
    }
    if (os.view === 'role') {
      const r = role(os.arg), q = S.of(r.id); if (q) return worker(os, H, S, r, q, y, y0);
      y = para(H, r.does(1) + '.', PAD + 8, y, 25, 600, C.text) + 14; y = head(H, 'Applicants', y);
      for (const p of PEOPLE.filter(o => o.role === r.id)) {
        const T = TRAITS[p.trait], no = S.refuses(p), t1 = H.wrap(p.bio, 23, 400, W - 48).length, t2 = H.wrap(`${T.name}: ${T.text}`, 22, 400, W - 48).length, t3 = H.wrap(r.does(p.k) + '.', 22, 600, W - 48).length, h = 214 + t1 * 31 + (t2 + t3) * 30 + (no ? 34 : 0);
        if (vis(y, h)) { card(H, y, h); face(H, p, r.col, PAD + 20, y + 20, 76); H.font(29, 800); g.fillStyle = C.text; g.fillText(p.name, PAD + 114, y + 52, W - 140); H.font(23, 700); g.fillStyle = C.green; g.fillText(`${money(p.wage)} a payday`, PAD + 114, y + 84); let z = y + 112; z = para(H, p.bio, PAD + 24, z, 23, 400, C.dim, W - 48, 31) + 4; z = para(H, `${T.name}: ${T.text}`, PAD + 24, z, 22, 400, C.gold, W - 48, 30) + 4; z = para(H, r.does(p.k) + '.', PAD + 24, z, 22, 600, C.text, W - 48, 30) + 12;
          if (no) { H.font(21, 500); g.fillStyle = C.red; g.fillText(no, PAD + 24, z + 18, W - 48); z += 34; } btn(H, PAD + 20, z, W - 40, 56, no ? 'Not interested' : `Hire: ${money(p.wage)} now`, no ? C.card2 : C.teal, no ? C.dim : '#04211d', () => S.hire(p.id), 24); }
        y += h + 12;
      }
      return end(H, os, y, y0);
    }
    card(H, y, 120); H.font(22, 600); g.fillStyle = C.dim; g.fillText('WAGES', PAD + 24, y + 42); H.font(38, 800); g.fillStyle = C.text; g.fillText(S.s.on.length ? `${money(S.wages)} in ${Math.max(1, Math.ceil(S.s.pay / 60))} min` : 'Nobody works for you yet', PAD + 24, y + 92, W - 48); y += 136;
    const n = S.s.on.length; y = head(H, `${n} of ${ROLES.length} jobs filled`, y);
    for (const r of ROLES) {
      const q = S.of(r.id), p = q && person(q.id), h = 118; if (vis(y, h)) { card(H, y, h, q ? C.card : '#12141a'); if (p) face(H, p, r.col, PAD + 18, y + 20, 78); else { g.strokeStyle = r.col; g.lineWidth = 3; g.setLineDash([8, 8]); g.beginPath(); g.arc(PAD + 57, y + 59, 37, 0, 7); g.stroke(); g.setLineDash([]); H.font(40, 400); g.fillStyle = r.col; g.textAlign = 'center'; g.fillText('+', PAD + 57, y + 72); g.textAlign = 'left'; }
        H.font(27, 700); g.fillStyle = C.text; g.fillText(p ? p.name : r.name, PAD + 116, y + 42, W - 290); H.font(21, 400); g.fillStyle = C.dim; g.fillText(p ? r.name : 'Nobody has this job', PAD + 116, y + 72, W - 290); H.font(23, 700); g.textAlign = 'right';
        if (q) { const [mw, mc] = S.mood(q); g.fillStyle = q.ask ? C.gold : C.dim; g.fillText(q.ask ? 'Wants more' : money(q.wage), SW - PAD - 22, y + 42); g.fillStyle = C[mc]; H.font(20, 600); g.fillText(mw, SW - PAD - 22, y + 72); g.textAlign = 'left'; bar(H, PAD + 116, y + 92, W - 138, q.mood / 100, C[mc] === C.text ? C.teal : C[mc]); } else { g.fillStyle = C.teal; g.fillText('See who applied', SW - PAD - 22, y + 42, 200); g.textAlign = 'left'; H.font(20, 400); g.fillStyle = C.dim; }
        H.hit(PAD, y, W, h, () => os.push('role', r.id)); } y += h + 12;
    }
    y = para(H, 'Wages leave your account every payday. Everybody has a temper: read about it before you hire. If the money does not come, or they cannot live with what you do, they leave, and some of them talk.', PAD + 8, y + 6, 21, 400, C.dim); end(H, os, y, y0);
  },
};
function worker(os, H, S, r, q, y, y0) {
  const g = H.g, p = person(q.id), T = TRAITS[p.trait], [mw, mc] = S.mood(q), bw = (W - 54) / 2; card(H, y, 212); face(H, p, r.col, PAD + 20, y + 22, 96); H.font(31, 800); g.fillStyle = C.text; g.fillText(p.name, PAD + 136, y + 58, W - 160); H.font(22, 600); g.fillStyle = C.green; g.fillText(`${money(q.wage)} a payday · ${money(q.got)} so far`, PAD + 136, y + 92, W - 160); H.font(22, 700); g.fillStyle = C[mc]; g.fillText(mw, PAD + 24, y + 158); bar(H, PAD + 24, y + 174, W - 48, q.mood / 100, C[mc] === C.text ? C.teal : C[mc]); y += 228;
  if (q.ask) { const nw = Math.round(q.wage * 1.15 / 50) * 50; card(H, y, 130, '#2b2415'); H.font(23, 600); g.fillStyle = C.gold; g.fillText(`Wants ${money(nw)} a payday from now on.`, PAD + 22, y + 42, W - 44); btn(H, PAD + 20, y + 62, bw, 50, 'Agree', C.teal, '#04211d', () => S.raise(q, true), 22); btn(H, PAD + 34 + bw, y + 62, bw, 50, 'Refuse', C.card2, C.text, () => S.raise(q, false), 22); y += 144; }
  y = head(H, 'What they do for you', y); y = para(H, r.does(p.k * (q.mood < 30 ? 0.5 : 1)) + (q.mood < 30 ? '. Half as well as they could: they are unhappy.' : '.'), PAD + 8, y, 24, 600, C.text) + 12; y = head(H, `${T.name}`, y); y = para(H, T.text, PAD + 8, y, 23, 400, C.dim) + 14;
  if (p.role === 'pilot') { btn(H, PAD, y, W, 60, S.fly > 0 ? `Refuelling: ${Math.ceil(S.fly)} s` : 'Fly me somewhere', C.blue, '#071522', () => os.push('fly'), 25); y += 74; }
  if (p.role === 'publicist') { btn(H, PAD, y, W, 60, S.s.spin > 0 ? `Next statement in ${Math.ceil(S.s.spin / 60)} min` : 'Put out a statement', C.blue, '#071522', () => { const w = S.statement(); if (w) os.say(w); }, 25); y += 74; }
  btn(H, PAD, y, (W - 14) / 2, 60, q.th ? 'Thanked today' : 'Thank them', C.card2, q.th ? C.dim : C.text, () => S.thank(q), 24); btn(H, PAD + (W + 14) / 2, y, (W - 14) / 2, 60, `Bonus ${money(q.wage)}`, C.card2, C.green, () => { if (S.bonus(q)) os.say(`${p.name} is very pleased.`); }, 24); y += 74;
  if (os.app.fort?.owned) { btn(H, PAD, y, W, 56, q.at ? 'Works at the Fortress. Move home' : 'Works at home. Move to the Fortress', C.card2, C.text, () => S.move(q), 23); y += 70; }
  if (os.fireAsk !== q.id) { btn(H, PAD, y, W, 56, 'Let them go', C.card2, C.red, () => { os.fireAsk = q.id; H.dirty = true; }, 23); y += 70; }
  else { y = para(H, `Give ${p.name} three wages and they leave quietly. Without it they will talk to the Ledger.`, PAD + 8, y, 23, 400, C.dim) + 10; btn(H, PAD, y, W, 56, `Part as friends: ${money(q.wage * 3)}`, C.card2, C.text, () => { if (S.fire(q, true)) { os.fireAsk = null; os.back(); } }, 23); y += 68; btn(H, PAD, y, W, 56, 'Fire them now', C.red, '#fff', () => { if (S.fire(q, false)) { os.fireAsk = null; os.back(); } }, 23); y += 68; btn(H, PAD, y, W, 56, 'Keep them', C.card2, C.text, () => { os.fireAsk = null; H.dirty = true; }, 23); y += 70; }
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
