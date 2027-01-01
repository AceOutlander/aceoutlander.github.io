// Calder (bank, shop, giving), Endorse (sponsors), The Wire (news and the scanner), Spindle (music), Jot (notes),
// Skies (weather), Record (achievements and numbers) and Settings.
import { C, SW, PAD, W, card, head, para, btn, chips, row, end, start, vis, money, lines } from './osui.js';
import { ACH } from './ostext.js';
import { effectOf } from '../sim/furnuse.js';
import { BRANDS, brand, PERIOD, JOBS, STYLES, PRODUCTS, NAME_A, NAME_B, COLORS, BRAND_COST, REBRAND_COST, WEAR_TIME, CONTRACTS, BONUSES } from './sponsors.js';
import { contractDraw } from './apps_crew.js';
import { LINES } from './brandtext.js';
import { CATALOG, most } from '../gfx/furniture.js';
import { SITES, TIERS as FORT } from '../sim/fort.js';
import { WALLS, CASES, RINGS, TINTS } from './os.js';
import { STATS } from '../sim/progress.js';
import { CLUES, clueText } from '../sim/famtext.js';
import { NOTIFY } from './phone.js';

const HOME = CATALOG.map(q => [q.id, q.name, q.price]);
const GIVE = [['hosp', 'St. Brigid Hospital fund', 500, 1.2, 0], ['shelter', 'Harbour night shelter', 250, 0.7, 0], ['police', 'Police families fund', 1000, 1.8, 0], ['rebuild', 'City rebuilding fund', 2000, 3, -1]];
const tabs = (os, H, y, list) => chips(H, y, list, os.tab?.[os.cur] || list[0][0], id => { (os.tab || (os.tab = {}))[os.cur] = id; H.scT[os.key] = 0; });
const tab = (os, def) => os.tab?.[os.cur] || def;

const calder = {
  name: 'Calder', col: '#2a2d2b',
  draw(os, H) {
    const g = H.g, s = os.s; let y = start(H, os), y0 = y;
    card(H, y, 190, '#1b1e1c'); H.font(21, 600); g.fillStyle = '#e6cf98'; g.fillText('CALDER TRUST · SINCE 1887', PAD + 24, y + 44); H.font(64, 800); g.fillStyle = C.text; g.fillText(money(s.money), PAD + 24, y + 122); H.font(21, 400); g.fillStyle = C.dim; g.fillText('In-game money. Nothing here costs real money.', PAD + 24, y + 162); y += 206;
    y = tabs(os, H, y, [['bank', 'Activity'], ['shop', 'Shop'], ['give', 'Give']]); const t = tab(os, 'bank');
    if (t === 'bank') {
      if (!s.tx.length) y = para(H, 'No activity yet. Appearances pay a fee. Sponsors pay every payday.', PAD + 8, y + 10, 24, 400, C.dim);
      for (const x of s.tx) y += row(H, y, x.w, x.c, (x.n > 0 ? '+' : '') + money(x.n), null, { rcol: x.n > 0 ? C.green : C.text, h: 84 });
    } else if (t === 'shop') {
      y = head(H, 'Suit finish', y); for (const [i, [name, , price, made]] of TINTS.entries()) { const can = !made || (os.app.staff?.k('designer') || 0) > 0, own = can && (!price || s.own['t' + i]), on = s.tint === i; y += row(H, y, name, on ? 'Wearing it now' : !can ? 'Only a suit designer of your own makes this one' : own ? (made ? 'Made by your designer. Tap to wear' : 'Yours. Tap to wear') : 'A wash of colour over whichever suit you wear', on ? 'On' : !can ? 'Crew' : own ? 'Wear' : money(price), () => { if (!can) { os.say('Hire a suit designer in Crew.'); return; } if (!own && !os.spend(price, `Suit finish: ${name}`)) return; s.own['t' + i] = 1; s.tint = i; os.applyTint(); os.save(); }, { rcol: on ? C.green : own ? C.text : C.gold, h: 84 }); }
      { const f = os.app.fort; y = head(H, 'The Vanguard Fortress', y + 14);
        if (f && !f.owned) { y = para(H, `Your own stronghold: ${FORT[1].text} You choose where it stands. ${money(f.cost(FORT[1]))}.`, PAD + 8, y - 6, 21, 400, C.dim) + 10; for (const k in SITES) y += row(H, y, SITES[k][0], SITES[k][1], 'Build', () => { if (!f.buy(k)) os.say('You cannot afford it yet.'); }, { rcol: C.gold, h: 84 }); }
        else if (f) { const T = f.next; y = para(H, `Tier ${f.s.tier} of 6: ${FORT[f.s.tier].name}. It stands ${SITES[f.s.site][0].toLowerCase()}. Pause the game to go there.`, PAD + 8, y - 6, 21, 400, C.dim) + 10; if (T) y += row(H, y, `Upgrade: ${T.name}`, T.text, money(f.cost(T)), () => { if (!f.upgrade()) os.say('You cannot afford it yet.'); }, { rcol: C.gold, h: 110 }); else y += row(H, y, 'Fully built', 'There is nothing higher to build.', 'Max', null, { rcol: C.green, h: 84 }); for (const k in SITES) if (k !== f.s.site) y += row(H, y, `Move it: ${SITES[k][0].toLowerCase()}`, SITES[k][1], f.moveCost(k) ? money(f.moveCost(k)) : 'Free, once', () => { if (!f.move(k)) os.say('You cannot afford it yet.'); }, { rcol: C.text, h: 84 }); } }
      y = head(H, 'For the penthouse', y + 14); y = para(H, 'Bought pieces go into storage. At home, press ' + os.app.input.label('slam') + ' to decorate.', PAD + 8, y - 6, 21, 400, C.dim) + 10;
      for (const [id, name, price] of HOME) { const c = os.app.decor?.count(id) || { own: Number(s.own['p_' + id]) || 0, left: 0, most: most(id) }, full = c.own >= c.most; y += row(H, y, name, (c.own ? `You own ${c.own}, ${c.left} in storage. ` : c.most === 1 ? 'There is only one. ' : '') + effectOf(id), full ? c.most === 1 ? 'Yours' : `All ${c.most}` : money(price), full ? null : () => { if (os.spend(price, name)) { if (!os.app.decor?.add(id)) s.own['p_' + id] = c.own + 1; os.save(); os.say(`${name} delivered to storage. You own ${c.own + 1}.`); } }, { rcol: full ? C.green : C.gold, h: 84 }); }
      y = para(H, 'Phone cases and wallpapers are in Settings.', PAD + 8, y + 8, 21, 400, C.dim);
    } else {
      y = para(H, 'Give to the city. People notice, the first few times most of all.', PAD + 8, y, 22, 400, C.dim) + 12;
      for (const [id, name, price, love, fear] of GIVE) y += row(H, y, name, `${money(price)} · up to ${love} more Love${fear < 0 ? `, ${-fear} less Fear` : ''}`, 'Give', () => { if (!os.spend(price, `Gift: ${name}`)) return; const recent = (os.gave || []).filter(q => os.app.time - q.t < 600).reduce((n, q) => n + q.n, 0), k = 1 / (1 + recent / 2500); (os.gave || (os.gave = [])).push({ t: os.app.time, n: price }); s.given += price; os.rep(love * k, fear * k, `gave ${money(price)} to the ${name}`); const F = os.app.phone.feed; F.post({ author: { voice: 'O', name, handle: id + '_hb', color: '#9bd2a0', org: true, verified: true, reach: 9000, stance: 0 }, text: `Thank you, Vanguard, for a gift of ${money(price)}. It will be put to work this week. #HarrowBay`, tone: 'good', weight: 1.4 }); os.say('Thank you. They will hear about it.'); }, { rcol: C.teal });
      y = para(H, `Given so far: ${money(s.given)}`, PAD + 8, y + 8, 22, 600, C.text);
    }
    end(H, os, y, y0);
  },
};

export const mark = (H, b, x, y, s) => { const g = H.g; H.rr(x, y, s, s, s * 0.24); g.fillStyle = b.col; g.fill(); g.fillStyle = g.strokeStyle = b.ink; g.lineWidth = s * 0.09; g.lineCap = 'round'; g.lineJoin = 'round'; const cx = x + s / 2, cy = y + s / 2, r = s * 0.26; g.beginPath();
  if (b.mark === 'bolt') { g.moveTo(cx + r * 0.3, cy - r * 1.3); g.lineTo(cx - r * 0.7, cy + r * 0.2); g.lineTo(cx, cy + r * 0.2); g.lineTo(cx - r * 0.3, cy + r * 1.3); g.lineTo(cx + r * 0.7, cy - r * 0.2); g.lineTo(cx, cy - r * 0.2); g.closePath(); g.fill(); }
  else if (b.mark === 'drop') { g.moveTo(cx, cy - r * 1.2); g.quadraticCurveTo(cx + r * 1.3, cy + r * 0.4, cx, cy + r * 1.2); g.quadraticCurveTo(cx - r * 1.3, cy + r * 0.4, cx, cy - r * 1.2); g.fill(); }
  else if (b.mark === 'wing') { g.moveTo(cx - r * 1.3, cy + r * 0.6); g.quadraticCurveTo(cx, cy - r * 1.4, cx + r * 1.3, cy - r * 0.6); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.6, cy + r * 0.9); g.quadraticCurveTo(cx + r * 0.3, cy, cx + r * 1.1, cy + r * 0.1); g.stroke(); }
  else if (b.mark === 'slash') { g.moveTo(cx - r, cy + r); g.lineTo(cx + r, cy - r); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.2, cy + r); g.lineTo(cx + r, cy - r * 0.2); g.stroke(); }
  else if (b.mark === 'ring') { g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, r * 0.25, 0, 7); g.fill(); }
  else if (b.mark === 'bar') { g.fillRect(cx - r * 1.1, cy - r * 0.9, r * 2.2, r * 0.5); g.fillRect(cx - r * 1.1, cy - r * 0.1, r * 1.5, r * 0.5); g.fillRect(cx - r * 1.1, cy + r * 0.7, r * 2.2, r * 0.5); }
  else if (b.mark === 'vee') { g.moveTo(cx - r * 1.1, cy - r); g.lineTo(cx, cy + r * 1.1); g.lineTo(cx + r * 1.1, cy - r); g.stroke(); }
  else { g.moveTo(cx, cy - r * 1.2); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r * 1.2); g.lineTo(cx - r, cy); g.closePath(); g.stroke(); }
  g.lineCap = 'butt'; };

// ---- Endorse: deals, jobs, ad shoots and a brand of his own
const MOOD = m => m >= 80 ? ['Thrilled with you', C.green] : m >= 55 ? ['Happy', C.green] : m >= 30 ? ['Uneasy', C.gold] : ['About to walk', C.red];
const mins = t => t >= 90 ? Math.ceil(t / 60) + ' min' : Math.max(1, Math.ceil(t)) + ' s';
const brandHead = (H, b, y, sub) => { const g = H.g; mark(H, b, PAD + 20, y + 20, 84); H.font(28, 800); g.fillStyle = C.text; g.fillText(b.name, PAD + 124, y + 50, W - 150); H.font(21, 400); g.fillStyle = C.dim; g.fillText(sub || `${b.what} · "${b.slogan}"`, PAD + 124, y + 80, W - 150); };
function shootDraw(os, H, S, y, y0) {
  const g = H.g, sh = S.sh, b = brand(sh.b); card(H, y, 124, '#18201f'); brandHead(H, b, y, 'Ad shoot · the crew is waiting'); y += 140;
  if (sh.step === 0) {
    y = head(H, 'Your line', y); y = para(H, `"${LINES[b.id]}"`, PAD + 8, y, 30, 700, C.text, W - 16) + 18; y = head(H, 'How do you read it?', y);
    STYLES.forEach(([, l, d], i) => { card(H, y, 96, i === 2 ? '#2a1d1a' : C.card2); H.font(27, 700); g.fillStyle = C.text; g.fillText(l, PAD + 24, y + 42); H.font(21, 400); g.fillStyle = C.dim; g.fillText(d, PAD + 24, y + 72); H.hit(PAD, y, W, 96, () => S.shootStyle(i)); y += 108; });
  } else if (sh.step === 1) {
    y = head(H, 'You said', y); y = para(H, sh.said, PAD + 8, y, 26, 600, C.text, W - 16) + 18; y = head(H, 'Pick the take they air', y);
    sh.takes.forEach(([t], i) => { const n = lines(H, t, 24, 600, W - 48), h = 40 + n * 33; card(H, y, h, C.card2); para(H, t, PAD + 24, y + 12, 24, 600, C.text, W - 48, 33); H.hit(PAD, y, W, h, () => S.shootTake(i)); y += h + 12; });
  } else {
    const r = sh.res, [t, c] = r.tier === 'great' ? ['THEY LOVE IT', C.green] : r.tier === 'fine' ? ['IT WILL DO', C.gold] : ['A DISASTER. ALSO: VIRAL', C.red];
    H.font(38, 800); g.fillStyle = c; g.fillText(t, PAD + 8, y + 40, W - 16); y += 62; y = para(H, r.text, PAD + 8, y, 26, 400, C.text, W - 16) + 14; H.font(30, 800); g.fillStyle = C.green; g.fillText(`${money(r.pay)} paid`, PAD + 8, y + 34); y += 62;
    btn(H, PAD, y, W, 64, 'Done', C.teal, '#04211d', () => S.shootEnd(), 26); y += 80;
  }
  end(H, os, y, y0);
}
const spons = {
  name: 'Endorse', col: '#35a3c9',
  closed(os) { if (os.sponsors.sh) os.sponsors.shootEnd(); os.sponsors.con = null; },
  step(os, dt) { if ((os.spT = (os.spT || 0) - dt) > 0) return false; os.spT = 1; return true; },          /* timers tick once a second, not every frame */
  draw(os, H) {
    const g = H.g, S = os.sponsors, s = S.s; let y = start(H, os), y0 = y; if (S.sh) return shootDraw(os, H, S, y, y0); if (S.con && !s.offers.includes(S.con.o)) S.con = null; if (S.con) return contractDraw(os, H, S, y, y0, brandHead);
    const nj = s.deals.filter(d => d.job).length; y = tabs(os, H, y, [['deals', 'Deals'], ['jobs', nj ? `Jobs (${nj})` : 'Jobs'], ['own', 'Your brand']]); const t = tab(os, 'deals'), bw = (W - 54) / 2;
    if (t === 'deals') {
      card(H, y, 120, C.card); H.font(22, 600); g.fillStyle = C.dim; g.fillText('NEXT PAYDAY', PAD + 24, y + 42); H.font(40, 800); g.fillStyle = C.text; const total = s.deals.reduce((n, d) => n + d.pay, 0) + (s.own ? S.ownIncome() : 0); g.fillText(total ? `${money(total)} in ${Math.ceil(s.pay / 60)} min` : 'No sponsors yet', PAD + 24, y + 92); H.rr(PAD + 24, y + 104, W - 48, 6, 3); g.fillStyle = C.line; g.fill(); H.rr(PAD + 24, y + 104, (W - 48) * (1 - s.pay / PERIOD), 6, 3); g.fillStyle = C.teal; g.fill(); y += 136;
      y = head(H, `Your sponsors (${s.deals.length} of 3)`, y);
      if (!s.deals.length) y = para(H, 'Nobody yet. Offers arrive when the city likes you. A few arrive when it is afraid of you.', PAD + 8, y, 23, 400, C.dim) + 14;
      for (const d of s.deals) { const b = brand(d.b), [mw, mc] = MOOD(d.mood), on = s.patchOn && s.patch === d.b; if (vis(y, 212)) { card(H, y, 212); brandHead(H, b, y, d.term ? `${CONTRACTS.find(c => c.id === d.kind)?.name || 'Contract'}: ${d.term} payday${d.term > 1 ? 's' : ''} to go · extra for ${BONUSES.find(q => q.id === d.bonus)?.name.toLowerCase() || 'nothing'}` : ''); H.font(23, 700); g.fillStyle = C.green; g.fillText(`${money(d.pay)} a payday · ${money(d.got)} so far`, PAD + 124, y + 114, W - 150); H.font(21, 600); g.fillStyle = mc; g.fillText(mw + (d.done ? ` · ${d.done} job${d.done > 1 ? 's' : ''} done` : ''), PAD + 20, y + 142, W - 40);
        btn(H, PAD + 20, y + 154, bw, 46, on ? 'Logo on your suit ✓' : 'Wear their logo', on ? C.teal : C.card2, on ? '#04211d' : C.text, () => S.wear(d.b), 20); btn(H, PAD + 34 + bw, y + 154, bw, 46, d.term ? `Leave: ${money(S.exitFee(d))}` : 'End deal', C.card2, C.red, () => S.quit(d), 20); } y += 224; }
      const D = S.drinks(); if (D.length) { y = head(H, 'In your pocket', y + 6); for (const b of D) y += row(H, y, `Have a ${b.own ? b.name : b.name}`, 'A short, small burst of speed. And a silly moment.', 'Now', () => S.drink(b), { dot: b.col }); }
      y = head(H, 'Offers', y + 10); if (!s.offers.length) y = para(H, 'No offers on the table. They arrive as messages.', PAD + 8, y, 23, 400, C.dim) + 14;
      for (const o of s.offers) { const b = brand(o.b), full = s.deals.length >= 3, rv = S.rivalOf(b), h = rv || full ? 316 : 280; if (vis(y, h)) { card(H, y, h, '#18201f'); brandHead(H, b, y); H.font(23, 700); g.fillStyle = C.gold; g.fillText(`${money(o.pay)} a payday${b.shady ? ' · pays well, asks no questions' : ''}`, PAD + 124, y + 116, W - 150);
        btn(H, PAD + 20, y + 140, bw, 56, full ? 'Cannot sign' : rv ? 'Sign anyway' : 'Sign', full ? C.card2 : C.teal, full ? C.dim : '#04211d', () => S.contract(o), 24); btn(H, PAD + 34 + bw, y + 140, bw, 56, 'Refuse', C.card2, C.text, () => S.refuse(o), 24);
        btn(H, PAD + 20, y + 208, W - 40, 52, o.hag ? 'Ask for even more' : 'Ask for more money', C.card2, C.gold, () => S.haggle(o), 22); if (rv || full) { H.font(20, 400); g.fillStyle = C.red; g.fillText(full ? 'Three sponsors at most. End a deal first.' : `${brand(rv.b).name} will walk out if you do.`, PAD + 24, y + 292, W - 48); } } y += h + 12; }
      y = para(H, 'Hurt people where it can be seen and sponsors walk away. A few have the stomach for it. The ones who pay best are the ones a reporter would love to read about.', PAD + 8, y + 6, 21, 400, C.dim);
    } else if (t === 'jobs') {
      const L = s.deals.filter(d => d.job); if (!L.length) y = para(H, s.deals.length ? 'No jobs right now. Your sponsors send one every few minutes.' : 'Sign a sponsor and they will send you jobs: a rooftop drink, an ad, a launch, a stunt.', PAD + 8, y + 6, 24, 400, C.dim) + 14;
      for (const d of L) { const b = brand(d.b), j = d.job, txt = S.jobText(d), n = lines(H, txt, 23, 400, W - 48), h = 236 + n * 31, wearing = j.k === 'wear' && s.patchOn && s.patch === d.b; if (vis(y, h)) { card(H, y, h); brandHead(H, b, y, JOBS[j.k].t); para(H, txt, PAD + 24, y + 112, 23, 400, C.text, W - 48, 31); const yy = y + 124 + n * 31; H.font(23, 700); g.fillStyle = C.green; g.fillText(`Pays ${money(S.jobPay(d))}`, PAD + 24, yy + 22); g.fillStyle = j.left < 120 ? C.red : C.dim; g.textAlign = 'right'; g.fillText(j.k === 'wear' ? `${Math.floor(j.prog / WEAR_TIME * 100)}% worn · ${mins(j.left)} left` : `${mins(j.left)} left`, SW - PAD - 24, yy + 22); g.textAlign = 'left';
        btn(H, PAD + 20, yy + 42, W - 40, 56, j.k === 'drink' ? 'Do it now' : j.k === 'ad' ? 'Start the shoot' : j.k === 'wear' ? (wearing ? 'Wearing it ✓' : 'Put their logo on') : j.k === 'mention' ? 'How?' : 'Mark it on the map', wearing ? C.card2 : C.teal, wearing ? C.dim : '#04211d', () => { S.go(d); H.scT[os.key] = 0; }, 24); } y += h + 12; }
      y = para(H, `Jobs done: ${s.jobs}. Miss one and they like you a little less.`, PAD + 8, y + 6, 21, 400, C.dim);
    } else {
      const o = S.own, why = S.canBrand(), B = os.bd || (os.bd = s.own ? { a: s.own.a, b: s.own.b, c: s.own.c, p: s.own.p } : { a: 0, b: 0, c: 0, p: 0 });
      if (o) { const on = s.patchOn && s.patch === 'own'; card(H, y, 190, '#18201f'); brandHead(H, o, y); H.font(23, 700); g.fillStyle = C.green; g.fillText(`${money(s.own.got)} sold · about ${money(S.ownIncome())} a payday`, PAD + 124, y + 114, W - 150); btn(H, PAD + 20, y + 132, W - 40, 46, on ? 'Your logo is on your suit ✓' : 'Wear your own logo', on ? C.teal : C.card2, on ? '#04211d' : C.text, () => S.wear('own'), 20); y += 204; y = head(H, 'Change it', y); }
      else { y = para(H, 'Late in the game you stop selling other people\'s things and sell your own. Pick a name, a colour and a product, and watch it appear around the city.', PAD + 8, y + 4, 23, 400, C.text) + 14; if (why) { card(H, y, 40 + lines(H, why, 23, 600, W - 48) * 32, '#2a1d1a'); y = para(H, why, PAD + 24, y + 14, 23, 600, C.gold, W - 48, 32) + 30; } }
      if (!why) {
        const set = (k, v) => { B[k] = v; H.dirty = true; }; y = head(H, 'Name', y); y = chips(H, y, NAME_A.map((n, i) => [i, n]), B.a, v => set('a', v)); y = chips(H, y, NAME_B.map((n, i) => [i, n || '(nothing)']), B.b, v => set('b', v));
        y = head(H, 'Product', y + 4); y = chips(H, y, PRODUCTS.map((n, i) => [i, n]), B.p, v => set('p', v)); y = head(H, 'Colour', y + 4);
        COLORS.forEach((c, i) => { const x = PAD + 8 + i * 72; g.fillStyle = c; g.beginPath(); g.arc(x + 28, y + 28, i === B.c ? 28 : 22, 0, 7); g.fill(); if (i === B.c) { g.strokeStyle = C.text; g.lineWidth = 4; g.beginPath(); g.arc(x + 28, y + 28, 32, 0, 7); g.stroke(); } H.hit(x - 4, y - 6, 68, 68, () => set('c', i)); }); y += 78;
        const pv = { name: (NAME_A[B.a] + ' ' + NAME_B[B.b]).trim(), what: PRODUCTS[B.p], col: COLORS[B.c], ink: '#111', mark: 'vee' }, same = s.own && s.own.a === B.a && s.own.b === B.b && s.own.c === B.c && s.own.p === B.p, cost = s.own ? REBRAND_COST : BRAND_COST;
        card(H, y, 124, C.card2); mark(H, pv, PAD + 20, y + 20, 84); H.font(30, 800); g.fillStyle = C.text; g.fillText(pv.name, PAD + 124, y + 56, W - 150); H.font(22, 400); g.fillStyle = C.dim; g.fillText(pv.what, PAD + 124, y + 90, W - 150); y += 138;
        if (!same) { btn(H, PAD, y, W, 64, `${s.own ? 'Rebrand' : 'Start your brand'}: ${money(cost)}`, os.s.money >= cost ? C.teal : C.card2, os.s.money >= cost ? '#04211d' : C.dim, () => { S.brandStart(B.a, B.b, B.c, B.p); }, 26); y += 80; }
        y = para(H, 'In-game money only. Sales land every payday and grow with how much the city loves you, or fears you.', PAD + 8, y, 21, 400, C.dim);
      }
    }
    end(H, os, y, y0);
  },
};

// what is on the radio right now, from what is really going on in the city
function scan(os) {
  const a = os.app, out = [], P = (ch, t, c) => out.push({ ch, t, c });
  for (const c of a.crimes.active.slice(0, 3)) P('POLICE', `All units: ${String(c.kind || 'disturbance').replace(/_/g, ' ')} in progress, ${c.place || os.place(c)}.${c.thugs?.some(t => t.armed) ? ' Suspects armed.' : ''}`, c);
  const lv = a.escalation?.level || 0; if (lv >= 1) P('POLICE', lv >= 3 ? 'Command to all units: the subject is hostile. Military has the airspace. Stay off the streets.' : lv === 2 ? 'Air unit has eyes on the subject. Do not, repeat, do not engage alone.' : 'Be advised, the flying man is in the area. Keep your distance and keep your cameras on.');
  if (a.custody?.men?.length) P('POLICE', `Transport requested: ${a.custody.men.length} in cuffs waiting at the kerb.`);
  if (a.rival?.on) P('POLICE', 'Second flier confirmed over the city. Yes, a second one. No, I do not know either.');
  const F = a.family; if (F?.s.on && !F.over) { const f = F.cur; P('UNKNOWN', F.raid ? 'They are at the door. Burn the books. Burn all of it.' : f && f.s.st === 'known' ? `Keep the lights off at ${f.d.name}. He has been seen on that street.` : pick2(['The Donna wants the envelopes counted twice this week.', 'Tell the drivers: new route. The old one has eyes on it.', 'If the man in the cape comes in, you sell him a coffee and you smile.'])); }
  if (!out.length) P('POLICE', pick2(['Quiet board. Somebody check the coffee machine.', 'Car nine, that cat is still in the tree on Quay Street.', 'Dispatch, nothing to report. Suspiciously nothing.']));
  return out;
}
const pick2 = a => a[Math.floor(Math.random() * a.length)];
const wire = {
  name: 'The Wire', col: '#c0392b',
  opened(os) { os.scanL = []; os.scanT = 0; },
  step(os, dt) { if (tab(os, 'news') !== 'scan') return false; if ((os.scanT -= dt) > 0) return false; os.scanT = 5.5; const L = scan(os), n = L[Math.floor(Math.random() * L.length)]; if (os.scanL[0]?.t === n.t && L.length > 1) return false; os.scanL.unshift({ ...n, at: os.app.daytime.clock() }); if (os.scanL.length > 14) os.scanL.length = 14; if (os.phone.notify !== 'muted') os.app.audio?.ui('radio'); return true; },
  draw(os, H) {
    const g = H.g; let y = start(H, os), y0 = y; y = tabs(os, H, y, [['news', 'Headlines'], ['scan', 'Scanner']]);
    if (tab(os, 'news') === 'news') {
      const L = os.app.news.items.slice().reverse(); if (!L.length) y = para(H, 'No headlines yet today.', PAD + 8, y + 10, 24, 400, C.dim);
      for (const it of L) { const n = lines(H, it.text, 28, 700, W - 60), h = 62 + n * 38; if (vis(y, h)) { card(H, y, h); g.fillStyle = it.tone === 'bad' ? C.red : it.tone === 'good' ? C.gold : C.dim; H.rr(PAD, y + 16, 6, h - 32, 3); g.fill(); H.font(19, 700); g.fillText(it.outlet, PAD + 26, y + 34); para(H, it.text, PAD + 26, y + 44, 28, 700, C.text, W - 60, 38); } y += h + 12; }
    } else {
      y = para(H, 'Listening in. Tap a police call to mark it on your map.', PAD + 8, y, 21, 400, C.dim) + 12;
      for (const l of os.scanL || []) { const n = lines(H, l.t, 25, 400, W - 60), h = 54 + n * 34; if (vis(y, h)) { card(H, y, h, l.ch === 'UNKNOWN' ? '#22171a' : C.card); H.font(19, 800); g.fillStyle = l.ch === 'UNKNOWN' ? C.red : C.blue; g.fillText(`${l.ch === 'UNKNOWN' ? 'UNLISTED CHANNEL' : 'POLICE BAND'} · ${l.at}`, PAD + 24, y + 32); para(H, l.t, PAD + 24, y + 40, 25, 400, C.text, W - 60, 34); if (l.c) H.hit(PAD, y, W, h, () => os.mark(l.c.x, l.c.z, l.c.place || os.place(l.c))); } y += h + 10; }
      if (!os.scanL?.length) y = para(H, 'Static…', PAD + 8, y + 10, 24, 400, C.dim);
    }
    end(H, os, y, y0);
  },
};

const TITLES = { calm: ['Harbour Lights', 'Slow Tide', 'Morning Over the Quay', 'Ferry Home'], hero: ['Up and Away', 'Bright Work', 'The Long Climb', 'Rooftops'], menace: ['Low Ceiling', 'What They Whisper', 'Red Sky', 'No Witnesses'] };
const spin = {
  name: 'Spindle', col: '#7b2cbf',
  list(os) { const M = os.app.audio?.bank?.meta || {}, n = {}; return Object.keys(M).filter(k => M[k].kind === 'music').sort().map(k => { const mood = /calm/.test(k) ? 'calm' : /hero/.test(k) ? 'hero' : 'menace', i = n[mood] = (n[mood] ?? -1) + 1; return { k, mood, title: TITLES[mood][i % 4] + (i >= 4 ? ' ' + (Math.floor(i / 4) + 1) : '') }; }); },
  step(os) { return !!os.app.audio?.music?.manual; },
  draw(os, H) {
    const g = H.g, mu = os.app.audio?.music, L = this.list(os), now = L.find(t => t.k === mu?.manual); let y = start(H, os), y0 = y;
    card(H, y, 250, '#1d1630'); const cx = PAD + 130, cy = y + 125, a = os.t * (now ? 1.6 : 0); g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = '#0b0b0e'; g.beginPath(); g.arc(0, 0, 96, 0, 7); g.fill(); g.strokeStyle = '#2a2a33'; g.lineWidth = 2; for (const r of [40, 56, 72, 86]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.fillStyle = '#7b2cbf'; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(-2, -24, 4, 12); g.restore();
    H.font(21, 600); g.fillStyle = C.dim; g.fillText(now ? 'NOW PLAYING' : 'NOTHING CHOSEN', PAD + 250, y + 80); H.font(32, 800); g.fillStyle = C.text; g.fillText(now ? now.title : 'The city picks', PAD + 250, y + 124, W - 270); H.font(22, 400); g.fillStyle = C.dim; g.fillText(now ? now.mood : 'Music follows what you do', PAD + 250, y + 156);
    if (now) btn(H, PAD + 250, y + 176, 150, 50, 'Stop', C.card2, C.text, () => mu.stopManual(), 22); y += 266;
    if (!mu || !L.length) y = para(H, 'Music is still loading, or sound is switched off.', PAD + 8, y, 24, 400, C.dim);
    for (const t of L) y += row(H, y, t.title, t.mood === 'calm' ? 'Calm' : t.mood === 'hero' ? 'Heroic' : 'Dark', mu?.manual === t.k ? 'Playing' : 'Play', () => mu.play(t.k), { rcol: mu?.manual === t.k ? C.green : C.text, h: 84, dot: t.mood === 'calm' ? C.teal : t.mood === 'hero' ? C.gold : C.red });
    end(H, os, y, y0);
  },
};

const jot = {
  name: 'Jot', col: '#e9b24a',
  notes(os) {
    const a = os.app, out = [], F = a.family, s = a.saga?.s;
    if (F?.s.on) for (const f of F.fronts) { if (f.s.st === 'hidden') continue; const got = Object.keys(CLUES).filter(id => f.s.clues[id]); out.push({ h: `${f.d.name} (${f.s.st === 'shut' ? 'shut' : F.clues(f) + ' of ' + f.need + ' pieces'})`, t: [f.street, f.s.cap !== 'unknown' ? `Captain: ${f.d.captain.name}, "${f.d.captain.alias}".` : 'Captain not identified yet.', ...got.map(id => '• ' + clueText(f.d, id).done), f.s.st !== 'shut' && F.clues(f) < f.need ? 'Still needed: ' + Object.keys(CLUES).filter(id => !f.s.clues[id]).map(id => clueText(f.d, id).gain).slice(0, 2).join(' ') : ''].filter(Boolean).join('\n') }); }
    if (s?.warned && s.outcome !== 'finished') out.push({ h: a.saga.foe.name, t: s.ally ? 'On my side, for now. Dial has his number.' : a.rival?.counter ? `He read my ${({ fist: 'punches', heat: 'heat vision', ram: 'charge', car: 'thrown cars', shock: 'ground slam' })[a.rival.counter] || 'last trick'} last time. Open with something else.` : 'He is watching what I do. Good deeds seem to give him doubts.' });
    if (a.conductor?.s.named) out.push({ h: 'The Conductor', t: 'Dr. Ilse Kestrel. The lamps, the drones and the trains are hers.' });
    if (a.rep.fear > 40) out.push({ h: 'The mood', t: 'People cross the street when I land. Sponsors and the Chief both notice.' });
    return out;
  },
  draw(os, H) {
    const g = H.g; let y = start(H, os), y0 = y; const auto = this.notes(os);
    y = head(H, 'Case notes', y); if (!auto.length) y = para(H, 'Nothing to work on yet. Clues you find are written down here by themselves.', PAD + 8, y, 23, 400, C.dim) + 12;
    for (const n of auto) { const k = lines(H, n.t, 23, 400, W - 52), h = 64 + k * 31; if (vis(y, h)) { card(H, y, h, '#201c12'); H.font(26, 800); g.fillStyle = C.gold; g.fillText(n.h, PAD + 24, y + 42, W - 48); para(H, n.t, PAD + 24, y + 54, 23, 400, C.text, W - 52, 31); } y += h + 12; }
    y = head(H, 'Saved', y + 10); if (!os.s.notes.length) y = para(H, 'Tips from the people who text you are kept here.', PAD + 8, y, 23, 400, C.dim);
    for (const n of os.s.notes) { const k = lines(H, n.t, 23, 400, W - 52), h = 50 + k * 31; if (vis(y, h)) { card(H, y, h); H.font(19, 600); g.fillStyle = C.dim; g.fillText(n.d, PAD + 24, y + 30); para(H, n.t, PAD + 24, y + 36, 23, 400, C.text, W - 52, 31); } y += h + 12; }
    end(H, os, y, y0);
  },
};

const skies = {
  name: 'Skies', col: '#3d8fd1',
  step: () => true,
  draw(os, H) {
    const g = H.g, a = os.app, Wt = a.weather, D = a.daytime, rain = Wt.rain > 0.35, night = (a.env?.nightU?.value || 0) > 0.5, hour = D.hour; let y = start(H, os), y0 = y;
    const temp = h => Math.round(14 + 7 * Math.sin((h - 9) / 24 * 6.283) - (rain ? 3 : 0)), gr = g.createLinearGradient(0, y, 0, y + 420); gr.addColorStop(0, rain ? '#3a4656' : night ? '#0d1730' : '#3d8fd1'); gr.addColorStop(1, rain ? '#1e2630' : night ? '#1c2748' : '#8cc4ee'); H.rr(PAD, y, W, 420, 26); g.fillStyle = gr; g.fill();
    H.font(26, 600); g.fillStyle = '#fff'; g.fillText('Harrow Bay', PAD + 28, y + 52); H.font(150, 200); g.fillText(temp(hour) + '°', PAD + 22, y + 210); H.font(30, 600); g.fillText(rain ? (Wt.rain > 0.8 ? 'Heavy rain' : 'Rain') : Wt.wet > 0.3 ? 'Drying out' : night ? 'Clear night' : 'Clear', PAD + 28, y + 262);
    const left = Wt.mode === 'changes' && Wt.t < 1e6 ? Math.max(1, Math.round(Wt.t / 60)) : 0; H.font(23, 400); g.globalAlpha = 0.9; g.fillText(Wt.mode === 'rain' ? 'Rain all day (set in Settings).' : Wt.mode === 'clear' ? 'Clear all day (set in Settings).' : Wt.want > 0.5 ? `Rain easing in about ${left} min.` : `Dry for about ${left} more min, then showers.`, PAD + 28, y + 302, W - 56); g.fillText(`Wind from the bay · ${a.player.altitude > 150 ? 'Colder up where you are' : 'Streets ' + (Wt.wet > 0.3 ? 'wet' : 'dry')}`, PAD + 28, y + 336, W - 56); g.globalAlpha = 1;
    const sx = SW - PAD - 130, sy = y + 120; if (rain) { g.fillStyle = '#dfe7f0'; g.beginPath(); g.arc(sx, sy, 44, 0, 7); g.arc(sx + 46, sy + 10, 34, 0, 7); g.arc(sx - 40, sy + 14, 30, 0, 7); g.fill(); g.strokeStyle = '#bfe0ff'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const o = (os.t * 60 + i * 17) % 40; g.beginPath(); g.moveTo(sx - 40 + i * 28, sy + 50 + o); g.lineTo(sx - 46 + i * 28, sy + 66 + o); g.stroke(); } g.lineCap = 'butt'; } else { g.fillStyle = night ? '#f3f0d8' : '#ffd95a'; g.beginPath(); g.arc(sx, sy, 50, 0, 7); g.fill(); if (night) { g.fillStyle = '#16203d'; g.beginPath(); g.arc(sx + 22, sy - 14, 44, 0, 7); g.fill(); } }
    y += 436; card(H, y, 170); const cw = (W - 20) / 6; for (let i = 0; i < 6; i++) { const h = (Math.floor(hour) + i * 2) % 24, x = PAD + 10 + i * cw, wet = i === 0 ? rain : Wt.mode === 'rain' || (Wt.mode === 'changes' && ((Wt.want > 0.5) !== (i * 12 > left))); H.font(21, 600); g.fillStyle = C.dim; g.textAlign = 'center'; g.fillText(i ? String(h).padStart(2, '0') + ':00' : 'Now', x + cw / 2, y + 38); g.fillStyle = wet ? '#8fc2ee' : h < 6 || h > 20 ? '#f3f0d8' : '#ffd95a'; g.beginPath(); g.arc(x + cw / 2, y + 82, wet ? 14 : 18, 0, 7); g.fill(); H.font(28, 700); g.fillStyle = C.text; g.fillText(temp(h) + '°', x + cw / 2, y + 142); g.textAlign = 'left'; } y += 186;
    y = para(H, `Sunrise 06:10 · Sunset 20:40 · It is ${D.clock()}. Press ${a.input.label('weather')} to change the weather yourself, ${a.input.label('later')} to skip ahead.`, PAD + 8, y, 21, 400, C.dim);
    end(H, os, y, y0);
  },
};

const record = {
  name: 'Record', col: '#b8860b',
  draw(os, H) {
    const g = H.g, P = os.app.progress, s = os.s; let y = start(H, os), y0 = y; y = tabs(os, H, y, [['ach', 'Achievements'], ['stats', 'Numbers']]);
    if (tab(os, 'ach') === 'ach') {
      const n = ACH.filter(a => s.ach[a[0]]).length; y = para(H, `${n} of ${ACH.length} earned`, PAD + 8, y, 24, 700, C.text) + 12;
      for (const [id, name, what] of ACH) { const has = !!s.ach[id]; if (vis(y, 92)) { card(H, y, 92, has ? '#201c12' : C.card); g.strokeStyle = has ? C.gold : '#4a4e59'; g.fillStyle = C.gold; g.lineWidth = 4; g.beginPath(); g.arc(PAD + 46, y + 46, 22, 0, 7); has ? g.fill() : g.stroke(); if (has) { g.strokeStyle = '#201c12'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(PAD + 36, y + 47); g.lineTo(PAD + 44, y + 55); g.lineTo(PAD + 57, y + 38); g.stroke(); g.lineCap = 'butt'; } H.font(27, 700); g.fillStyle = has ? C.text : C.dim; g.fillText(name, PAD + 88, y + 40, W - 110); H.font(21, 400); g.fillStyle = C.dim; g.fillText(what, PAD + 88, y + 70, W - 110); } y += 104; }
    } else {
      card(H, y, 120); H.font(22, 600); g.fillStyle = C.dim; g.fillText('RANK', PAD + 24, y + 42); H.font(48, 800); g.fillStyle = C.text; g.fillText(String(P.rank), PAD + 24, y + 96); H.font(22, 400); g.fillStyle = C.dim; g.textAlign = 'right'; g.fillText(`${Math.round(P.time / 60)} min played · ${Math.round(P.toNext * 100)}% to next rank`, SW - PAD - 24, y + 90); g.textAlign = 'left'; y += 136;
      for (const [k, label] of STATS) y += row(H, y, label, '', (k === 'km' ? (P.stats[k] || 0).toFixed(1) : Math.round(P.stats[k] || 0).toLocaleString('en-US')), null, { rcol: C.text, rpx: 28 });
      y += row(H, y, 'Most viewers on a stream', '', Math.round(s.best).toLocaleString('en-US'), null, { rcol: C.text, rpx: 28 }); y += row(H, y, 'Given to the city', '', money(s.given), null, { rcol: C.text, rpx: 28 });
    }
    end(H, os, y, y0);
  },
};

const set = {
  name: 'Settings', col: '#6b7280',
  draw(os, H) {
    const g = H.g, s = os.s; let y = start(H, os), y0 = y; const buy = (key, price, name) => !price || s.own[key] || (os.spend(price, name) && (s.own[key] = 1));
    y = head(H, 'Wallpaper', y); const cw = (W - 20) / 3;
    WALLS.forEach(([name, a, b, price], i) => { const x = PAD + (i % 3) * (cw + 10), yy = y + Math.floor(i / 3) * 196, own = !price || s.own['w' + i], gr = g.createLinearGradient(x, yy, x + cw * 0.5, yy + 150); gr.addColorStop(0, a); gr.addColorStop(1, b); H.rr(x, yy, cw, 150, 18); g.fillStyle = gr; g.fill(); if (s.wall === i) { g.strokeStyle = C.text; g.lineWidth = 5; H.rr(x, yy, cw, 150, 18); g.stroke(); } H.font(20, 600); g.fillStyle = C.text; g.textAlign = 'center'; g.fillText(own ? name : `${name} · ${money(price)}`, x + cw / 2, yy + 178, cw); g.textAlign = 'left'; H.hit(x, yy, cw, 186, () => { if (buy('w' + i, price, 'Wallpaper: ' + name)) { s.wall = i; os.save(); } }); });
    y += Math.ceil(WALLS.length / 3) * 196 + 10;
    y = head(H, 'Case', y); CASES.forEach(([name, hex, price], i) => { const own = !price || s.own['c' + i]; y += row(H, y, name, s.case === i ? 'On the phone now' : own ? '' : 'Buy and fit', s.case === i ? 'On' : own ? 'Fit' : money(price), () => { if (buy('c' + i, price, 'Phone case: ' + name)) { s.case = i; os.applyCase(); os.save(); } }, { dot: '#' + hex.toString(16).padStart(6, '0'), rcol: s.case === i ? C.green : own ? C.text : C.gold, h: 84 }); });
    y = head(H, 'Ringtone', y + 12); RINGS.forEach(([name], i) => { y += row(H, y, name, '', s.ring === i ? 'Chosen' : 'Choose', () => { s.ring = i; os.ring(); os.save(); }, { rcol: s.ring === i ? C.green : C.text }); });
    y = head(H, 'Notifications', y + 12); y = chips(H, y, Object.entries(NOTIFY), os.phone.notify, id => os.phone.setNotify(id, true));
    y = para(H, os.phone.notify === 'muted' ? 'Muted: no ringing, no buzzing, no pop-ups. Everything still arrives.' : os.phone.notify === 'important' ? 'Important only: calls, texts, calls for help and big news interrupt you.' : 'All: every new post buzzes too.', PAD + 8, y, 21, 400, C.dim);
    y = para(H, 'Oriel One · HarkOS 5 · Everything on this phone works offline and is saved in this browser only.', PAD + 8, y + 24, 20, 400, C.dim);
    end(H, os, y, y0);
  },
};

export const APPS_LIFE = { calder, spons, wire, spin, jot, skies, record, set };
export { BRANDS };
