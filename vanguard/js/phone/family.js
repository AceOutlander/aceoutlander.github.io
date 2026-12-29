// The Family page on the phone: who they are, what is known, what is left. And their streets on the map.
import { CLUES, clueText } from '../sim/famtext.js';
const C = { card: '#16181f', card2: '#1d2029', line: '#272a34', text: '#ece8df', dim: '#8d919d', gold: '#e9b24a', red: '#e0453a', green: '#58c27a', accent: '#ff5a3c' }, SW = 640, PAD = 18;
const CAP = { unknown: ['Not identified', C.dim], named: ['Named', C.gold], free: ['On the run', C.red], arrested: ['Arrested', C.green], dead: ['Dead', C.dim] };

// a face without a face: a head and shoulders in the family's diamond
function portrait(H, x, y, r, st, letter) {
  const g = H.g, out = st === 'arrested' || st === 'dead', col = out ? '#4a4e59' : st === 'unknown' ? '#3a3d48' : C.red; g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.closePath(); g.fillStyle = '#0f1015'; g.fill(); g.lineWidth = 4; g.strokeStyle = col; g.stroke(); g.save(); g.clip();
  g.fillStyle = st === 'unknown' ? '#2a2d37' : '#c9c3b6'; g.beginPath(); g.arc(0, -r * 0.2, r * 0.24, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, r * 0.5, r * 0.46, r * 0.42, 0, Math.PI, 0); g.fill(); g.restore();
  if (st === 'unknown') { H.font(r * 0.5, 800); g.fillStyle = C.dim; g.textAlign = 'center'; g.fillText('?', 0, r * 0.1); } if (out) { g.strokeStyle = st === 'dead' ? C.dim : C.green; g.lineWidth = 6; g.beginPath(); g.moveTo(-r * 0.6, r * 0.6); g.lineTo(r * 0.6, -r * 0.6); g.stroke(); } g.restore(); g.textAlign = 'left'; void letter;
}

export function drawFamily(H, TOP, BOTTOM) {
  const g = H.g, fam = H.app.family, S = fam.s, y0 = TOP + 14 - (H.sc.family || 0); let y = y0; const open = fam.fronts.filter(f => f.s.st !== 'shut'), take = open.reduce((n, f) => n + f.d.take, 0), shops = open.reduce((n, f) => n + (f.shutN || 0), 0);
  // the top of the tree
  H.rr(PAD, y, SW - PAD * 2, 206, 20); g.fillStyle = C.card; g.fill(); const boss = fam.fronts.find(f => f.d.boss), bs = boss?.s.cap || 'unknown'; portrait(H, PAD + 84, y + 90, 62, bs); H.font(32, 800); g.fillStyle = C.text; g.fillText('The Marchetti family', PAD + 166, y + 56); H.font(23, 400); g.fillStyle = C.dim; g.fillText(bs === 'arrested' ? 'Donna Marchetti, in a cell.' : bs === 'free' ? 'Donna Marchetti, out of the country.' : bs === 'dead' ? 'Donna Marchetti is dead.' : 'Donna Marchetti. Nobody has a photo of her.', PAD + 166, y + 92, SW - PAD * 2 - 186);
  const row = (k, v, x, col) => { H.font(20, 500); g.fillStyle = C.dim; g.fillText(k, x, y + 142); H.font(28, 800); g.fillStyle = col; g.fillText(v, x, y + 176); }; row('Income a week', take ? '$' + take + ',000' : 'Nothing', PAD + 166, take ? C.red : C.green); row('Shops closed', String(shops), PAD + 356, shops ? C.red : C.green); row('Fronts left', open.length + ' of ' + fam.fronts.length, PAD + 486, open.length ? C.gold : C.green); y += 206;
  // each front hangs off her
  for (const [i, f] of fam.fronts.entries()) {
    const NEED = f.need, s = f.s, live = fam.open(f), known = s.st !== 'hidden', shut = s.st === 'shut', n = fam.clues(f), [cs, cc] = CAP[s.cap], ids = Object.keys(CLUES), rows = known && !shut ? ids.length : 0, h = 168 + (rows ? 22 + rows * 92 + 70 : shut || !known ? 0 : 0);
    g.strokeStyle = shut ? '#2f5a3c' : '#5a2a28'; g.lineWidth = 4; g.beginPath(); g.moveTo(PAD + 84, y - (i ? 14 : 0)); g.lineTo(PAD + 84, y + 26); g.stroke(); y += 26; H.rr(PAD, y, SW - PAD * 2, h, 20); g.fillStyle = C.card; g.fill(); portrait(H, PAD + 84, y + 84, 54, s.cap);
    H.font(28, 800); g.fillStyle = known ? C.text : C.dim; g.fillText(known ? f.d.name : 'A front somewhere', PAD + 166, y + 46, SW - PAD * 2 - 300); H.font(22, 400); g.fillStyle = C.dim; g.fillText(known ? f.street : live ? `Somewhere in ${f.d.district}. Follow the money.` : 'Nothing yet. Work on the others first.', PAD + 166, y + 78, SW - PAD * 2 - 186);
    H.font(23, 700); g.fillStyle = C.text; g.fillText(s.cap === 'unknown' ? 'Captain unknown' : `${f.d.captain.name}, "${f.d.captain.alias}"`, PAD + 166, y + 112, SW - PAD * 2 - 186); H.font(21, 700); g.fillStyle = cc; g.fillText(cs, PAD + 166, y + 143); const w = g.measureText(cs).width; if (s.cap !== 'unknown') { H.font(20, 400); g.fillStyle = C.dim; g.fillText(f.d.captain.trait, PAD + 180 + w, y + 143, SW - PAD * 2 - 200 - w); }
    const tag = shut ? 'SHUT' : s.back > 0 ? 'EMPTY' : !known ? 'HIDDEN' : n >= NEED ? 'READY' : 'OPEN', tc = shut ? C.green : n >= NEED && known ? C.gold : known ? C.red : C.dim; H.font(18, 800); const tw = g.measureText(tag).width + 24; H.rr(SW - PAD - 18 - tw, y + 20, tw, 32, 16); g.strokeStyle = tc; g.lineWidth = 2.5; g.stroke(); g.fillStyle = tc; g.fillText(tag, SW - PAD - 6 - tw, y + 43);
    if (rows) {
      let q = y + 176; g.fillStyle = C.line; g.fillRect(PAD + 20, q, SW - PAD * 2 - 40, 1); q += 22; for (const id of ids) { const c = CLUES[id], has = !!s.clues[id]; g.lineWidth = 3.5; g.strokeStyle = has ? C.green : '#4a4e59'; g.beginPath(); g.arc(PAD + 40, q + 22, 14, 0, 7); g.stroke(); if (has) { g.beginPath(); g.moveTo(PAD + 33, q + 22); g.lineTo(PAD + 39, q + 28); g.lineTo(PAD + 48, q + 15); g.stroke(); } H.font(24, 700); g.fillStyle = has ? C.green : C.text; g.fillText(c.t, PAD + 68, q + 22); H.font(20, 400); g.fillStyle = C.dim; const lines = H.wrap((has ? clueText(f.d, id).gain : c.how).replace('{scan}', H.app.input.label?.('scan') || 'Tab'), 20, 400, SW - PAD * 2 - 92); lines.slice(0, 2).forEach((l, j) => g.fillText(l, PAD + 68, q + 48 + j * 24, SW - PAD * 2 - 88)); q += 92; }
      H.rr(PAD + 22, q, SW - PAD * 2 - 44, 54, 16); g.fillStyle = n >= NEED ? C.gold : C.card2; g.fill(); g.fillStyle = n >= NEED ? '#140606' : C.text; H.font(23, 700); g.textAlign = 'center'; g.fillText(n >= NEED ? 'READY TO RAID. SHOW ON MAP' : `Evidence ${n} of ${NEED}. Show on map`, SW / 2, q + 35); g.textAlign = 'left'; H.hit(PAD + 22, q, SW - PAD * 2 - 44, 54, () => { fam.s.cur = f.d.id; H.mark({ pos: f.door, place: f.d.name }, false); });
    }
    y += h;
  }
  const B0 = S.bought; for (const [k, a, b] of [['cop', 'Somebody at the police station warns them.', 'Sergeant Doyle: exposed.'], ['politician', 'A councilman blocks the warrants.', 'Councilman Prye: exposed.']]) if (B0[k] !== 'off') { y += 14; H.rr(PAD, y, SW - PAD * 2, 62, 16); g.fillStyle = C.card; g.fill(); H.font(22, 600); g.fillStyle = B0[k] === 'on' ? C.gold : C.green; g.fillText(B0[k] === 'on' ? a : b, PAD + 24, y + 39, SW - PAD * 2 - 48); y += 62; }
  y += 24; H.font(20, 400); g.fillStyle = C.dim; H.rr(PAD, y, SW - PAD * 2, 60, 16); g.fillStyle = C.card2; g.fill(); g.fillStyle = C.text; H.font(22, 600); g.textAlign = 'center'; g.fillText(fam.track ? 'Marker on screen: on' : 'Marker on screen: off', SW / 2, y + 38); g.textAlign = 'left'; H.hit(PAD, y, SW - PAD * 2, 60, () => { fam.track = !fam.track; H.dirty = true; }); y += 60;
  H.max.family = Math.max(0, y - y0 + 30 - (BOTTOM - TOP));
}

// their streets, in red, and every shop that has its shutter down
export function mapFamily(H, X, Y, z) {
  const g = H.g, fam = H.app.family; if (!fam?.s.on) return; for (const f of fam.fronts) {
    if (f.s.st === 'shut') { g.fillStyle = 'rgba(88,194,122,0.10)'; g.beginPath(); g.arc(X(f.u.x), Y(f.u.z), f.d.near * z, 0, 7); g.fill(); continue; } g.fillStyle = `rgba(224,69,58,${(0.10 + f.s.turf * 0.22).toFixed(2)})`; g.strokeStyle = 'rgba(224,69,58,0.55)'; g.lineWidth = 2.5; g.beginPath(); g.arc(X(f.u.x), Y(f.u.z), f.d.near * z, 0, 7); g.fill(); g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]);
    if (z > 0.35) for (const u of f.units || []) if (u.closed) { g.fillStyle = C.red; g.fillRect(X(u.x) - 3, Y(u.z) - 3, 6, 6); }
    if (f.s.st === 'known') { const x = X(f.u.x), y = Y(f.u.z); g.beginPath(); g.moveTo(x, y - 17); g.lineTo(x + 17, y); g.lineTo(x, y + 17); g.lineTo(x - 17, y); g.closePath(); g.fillStyle = '#1a0c0c'; g.fill(); g.strokeStyle = C.red; g.lineWidth = 3.5; g.stroke(); H.font(18, 800); g.fillStyle = C.red; g.textAlign = 'center'; g.fillText('M', x, y + 7); g.textAlign = 'left'; H.later = () => H.hit(x - 24, y - 24, 48, 48, () => H.mark({ pos: f.door, place: f.d.name }, false)); }
  }
}
