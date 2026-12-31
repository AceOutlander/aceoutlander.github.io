// Pings (texts), Dial (calls) and Swoon (the dating app that only ever asks one thing).
import { C, SW, TOP, BOT, PAD, W, card, head, para, btn, row, foot, end, start, bubble, vis } from './osui.js';
import { CONTACTS, THREADS, BEATS, DATES, DATE_OPEN, DATE_REPLY, pick } from './ostext.js';

const face = (H, c, x, y, d) => { const g = H.g; g.fillStyle = c.color || c.col; if (c.org) { H.rr(x, y, d, d, d * 0.26); g.fill(); } else { g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.fill(); } g.fillStyle = 'rgba(10,11,14,0.82)'; H.font(d * 0.4, 700); g.textAlign = 'center'; g.fillText((c.name || c.n).replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(''), x + d / 2, y + d * 0.64); g.textAlign = 'left'; };
const shown = (os, id) => id === 'fam' ? !!os.app.family?.s.on || !!os.s.th.fam : id === 'rival' ? !!os.app.saga?.s.warned || !!os.s.th.rival : id === 'crew' ? !!os.s.th.crew : true;
const who = (os, id) => id === 'rival' ? { ...CONTACTS.rival, name: (os.app.saga?.foe.name || 'Halcyon').replace(/^(.)(.*)$/, (_, a, b) => a + b.toLowerCase()) } : CONTACTS[id];

const pings = {
  name: 'Pings', col: '#2b5fd9',
  title: os => os.view === 'thread' ? who(os, os.arg).name : 'Pings',
  draw(os, H) {
    const g = H.g, s = os.s; let y = start(H, os), y0 = y;
    if (os.view !== 'thread') {
      for (const id of THREADS) {
        if (!shown(os, id)) continue; const c = who(os, id), L = s.th[id] || [], last = L[L.length - 1], n = s.un[id] || 0;
        if (vis(y, 112)) { card(H, y, 112, n ? '#1a2233' : C.card); face(H, c, PAD + 20, y + 22, 68); H.font(28, 700); g.fillStyle = C.text; g.fillText(c.name, PAD + 106, y + 46, W - 200); H.font(22, 400); g.fillStyle = n ? C.text : C.dim; g.fillText(last ? (last.m ? 'You: ' : '') + last.t.replace(/\n/g, ' ') : c.role, PAD + 106, y + 82, W - 180);
          if (n) { g.fillStyle = C.red; g.beginPath(); g.arc(SW - PAD - 40, y + 56, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; H.font(19, 800); g.textAlign = 'center'; g.fillText(String(n), SW - PAD - 40, y + 63); g.textAlign = 'left'; } else if (s.ask[id]) { H.font(19, 700); g.fillStyle = C.gold; g.textAlign = 'right'; g.fillText('WAITING', SW - PAD - 20, y + 46); g.textAlign = 'left'; }
          H.hit(PAD, y, W, 112, () => { s.un[id] = 0; os.push('thread', id); H.scT[os.key] = 1e6; H.sc[os.key] = 1e6; }); }
        y += 124;
      }
      y = para(H, 'Answers matter. People remember what you tell them.', PAD + 8, y + 8, 21, 400, C.dim);
      return end(H, os, y, y0);
    }
    const id = os.arg, L = s.th[id] || [], b = BEATS.find(q => q.id === s.ask[id]) || os.sponsors.beat(s.ask[id]), fh = b ? 34 + b.opts.length * 70 : 0; s.un[id] = 0;
    if (!L.length) y = para(H, id === 'rival' && os.app.saga?.s.outcome === 'finished' ? 'This number is no longer in service.' : 'Nothing here yet. They will write when they want something.', PAD + 8, y + 20, 24, 400, C.dim);
    for (const m of L) y += bubble(H, y, m.t, !!m.m, m.f);
    end(H, os, y, y0, fh);
    if (b) { const fy = foot(H, fh); H.font(19, 700); g.fillStyle = C.dim; g.fillText('YOUR REPLY', PAD + 8, fy + 24); b.opts.forEach((o, i) => btn(H, PAD, fy + 34 + i * 70, W, 60, o.l, i === 0 ? '#2b5fd9' : C.card2, '#fff', () => { os.answer(id, i); H.scT[os.key] = 1e6; }, 24)); }
  },
};

const LINES = [['police', 'Harrow Bay Police', 'Hand a crime to the police', C.blue, os => os.police(false)], ['ambulance', 'Ambulance', 'For injured people near you', '#e0453a', os => os.ambulance()], ['visit', 'St. Brigid Hospital', 'Visit the people in the beds', '#5fc0b0', os => os.app.amends?.visit()], ['press', 'City Hall press office', 'Call a press conference', '#d8c28a', os => os.app.amends?.press()], ['crew', 'Meridian 7 news desk', 'Bring a camera crew to where you stand', C.gold, os => os.crew()], ['ally', 'Halcyon', os => os.app.saga?.stand || '', '#b9a4ff', os => os.ally()]];
const dial = {
  name: 'Dial', col: '#3fae5a',
  draw(os, H) {
    const g = H.g; let y = start(H, os), y0 = y; y = head(H, 'Ring somebody', y);
    for (const [id, name, sub, col, fn] of LINES) { if (id === 'ally' && !os.app.saga?.s.warned) continue; y += row(H, y, id === 'ally' ? who(os, 'rival').name : name, typeof sub === 'function' ? sub(os) : sub, 'Call', () => { os.app.audio?.ui('notify'); const r = fn(os); os.s.log = [{ n: name, t: os.app.daytime.clock(), out: 1 }, ...(os.s.log || [])].slice(0, 8); if (r) os.say(r, 4.5); else os.say('Connected. Help is on the way.', 3); }, { dot: col, rcol: C.green }); }
    y = head(H, 'People who ring you', y + 14);
    for (const id of ['mayor', 'mgr', 'chief', 'press']) { const c = CONTACTS[id]; y += row(H, y, c.name, c.role, '', null, { dot: c.color }); }
    y = para(H, 'When somebody rings, the phone rings out loud unless it is muted. Answer, or hang up on them. Hanging up on the Mayor is allowed. It is noticed.', PAD + 8, y + 10, 21, 400, C.dim);
    if (os.s.log?.length) { y = head(H, 'Recent', y + 20); for (const l of os.s.log) y += row(H, y, l.n, (l.out ? 'Outgoing · ' : 'Incoming · ') + l.t, '', null, { h: 84 }); }
    end(H, os, y, y0);
  },
};

const swoon = {
  name: 'Swoon', col: '#e84a7a',
  title: os => os.view === 'chat' ? DATES[os.arg].n : 'Swoon',
  draw(os, H) {
    const g = H.g, s = os.s, D = s.date; let y = start(H, os), y0 = y;
    if (os.view === 'chat') {
      const i = os.arg, k = 'c' + i, chat = (os.chats || (os.chats = {}))[k] || (os.chats[k] = [{ t: pick(DATE_OPEN) }]), d = DATES[i], over = chat.length >= 7;
      for (const m of chat) y += bubble(H, y, m.t, !!m.m); if (over) y = para(H, `${d.n} has left the chat.`, PAD + 8, y + 10, 22, 400, C.dim);
      end(H, os, y, y0, over ? 0 : 244);
      if (!over) { const fy = foot(H, 244), say = (label, kind) => { chat.push({ t: label, m: 1 }); chat.push({ t: chat.length >= 5 ? pick(DATE_REPLY.end) : pick(DATE_REPLY[kind]) }); s.asked = (s.asked || 0) + 1; H.scT[os.key] = 1e6; }; H.font(19, 700); g.fillStyle = C.dim; g.fillText('YOUR REPLY', PAD + 8, fy + 24); btn(H, PAD, fy + 34, W, 60, 'Yes. That was me.', '#e84a7a', '#fff', () => say('Yes. That was me.', 'yes'), 24); btn(H, PAD, fy + 104, W, 60, 'No. You must mean someone else.', C.card2, '#fff', () => say('No. You must mean someone else.', 'no'), 24); btn(H, PAD, fy + 174, W, 60, 'So, what do you do for fun?', C.card2, '#fff', () => say('So, what do you do for fun?', 'dodge'), 24); }
      return;
    }
    y = para(H, 'Grown-ups only. Everyone here is over 25 and has seen the news.', PAD + 8, y, 21, 400, C.dim) + 14;
    const i = (D.at || 0) % DATES.length, d = DATES[i];
    card(H, y, 520, C.card); g.fillStyle = d.col; H.rr(PAD + 20, y + 20, W - 40, 300, 20); g.fill(); g.fillStyle = 'rgba(10,11,14,0.78)'; g.beginPath(); g.arc(SW / 2, y + 140, 60, 0, 7); g.fill(); g.beginPath(); g.ellipse(SW / 2, y + 300, 120, 96, 0, Math.PI, 0); g.fill();
    H.font(38, 800); g.fillStyle = C.text; g.fillText(`${d.n}, ${d.age}`, PAD + 26, y + 376); H.font(24, 500); g.fillStyle = C.dim; g.fillText(d.job, PAD + 26, y + 412); para(H, d.bio, PAD + 26, y + 428, 25, 400, C.text, W - 52);
    y += 536; const bw = (W - 14) / 2; btn(H, PAD, y, bw, 76, 'Pass', C.card2, C.text, () => { D.at = i + 1; }, 28); btn(H, PAD + bw + 14, y, bw, 76, 'Like', '#e84a7a', '#fff', () => { D['m' + i] = 1; D.at = i + 1; os.say(`It is a match! ${d.n} is typing…`); }, 28); y += 96;
    const M = DATES.map((q, j) => j).filter(j => D['m' + j]); if (M.length) { y = head(H, 'Matches', y + 6); for (const j of M) y += row(H, y, DATES[j].n, 'Has a question for you', 'Open', () => os.push('chat', j), { dot: DATES[j].col, rcol: '#e84a7a' }); }
    end(H, os, y, y0);
  },
};

export const APPS_TALK = { pings, dial, swoon };
export { TOP, BOT };
