// The training page: his six skills and the powers he can buy on the left, everything about the chosen one on the right.
import { SKILLS, NEW, COST, NCOST } from '../sim/training.js';

const pts = n => n + (n === 1 ? ' point' : ' points'), ICON = { speed: '➤', heat: '✹', strength: '⚒', shock: '◎', tough: '⬢', presence: '★' };
const pips = (n, max, cut) => Array.from({ length: max }, (_, i) => `<u class="${n > i ? 'on' : ''}${cut && (i === 4 || i === 9) ? ' two' : ''}"></u>`).join('');

export function trainHtml(app, sel, btn) {
  const G = app.progress, K = app.skills, row = (k, name, icon, n, max, cost, isNew) => `<button class="m-btn m-sk${isNew ? ' new' : ''}${sel === k ? ' sel' : ''}${cost && G.points >= cost ? '' : ' no'}" data-act="train:${k}" data-sk="${k}"><b>${icon}</b><span>${name}</span><em>${pips(n, max, !isNew)}</em><i>${cost ? cost : '✓'}</i></button>`;
  return `<div class="m-panel m-train"><h2>Training</h2><div class="m-xp"><b>Rank ${G.rank}</b><div><u style="width:${(G.toNext * 100).toFixed(1)}%"></u></div><span>${pts(G.points)} to spend</span></div>
    <div class="m-two"><div class="m-list"><h3>Skills <small>ten levels, a choice at ◆</small></h3>${Object.entries(SKILLS).map(([k, P]) => row(k, P.label, ICON[k], G.lv[k], 10, G.cost(k))).join('')}<h3>Powers <small>${app.input.label('power')} uses the chosen one${K.owned.length > 1 ? ', ' + app.input.label('nextpower') + ' or the wheel changes it' : ''}</small></h3><div class="m-grid">${Object.entries(NEW).map(([k, P]) => row(k, P.label, P.icon, K.pw[k], 3, K.price(k), true)).join('')}</div></div>
    <div class="m-det">${detail(app, sel)}</div></div>${btn('back', 'Back')}</div>`;
}

export function detail(app, k) {
  const G = app.progress, K = app.skills; if (NEW[k]) {
    const P = NEW[k], n = K.pw[k], c = K.price(k); return `<header><b>${P.icon}</b><div><h4>${P.label}</h4><small>${n ? 'Level ' + n + ' of 3 · wait ' + P.wait[n - 1] + ' s' : 'Not learned yet'}</small></div></header><p>${P.text}</p><p class="he"><b>Hero</b>${P.hero}</p><p class="ty"><b>Tyrant</b>${P.evil}</p>
      <ol>${P.lv.map((t, i) => `<li class="${i < n ? 'have' : i === n ? 'next' : ''}"><i>${i + 1}</i><span>${t} · wait ${P.wait[i]} s</span><em>${i < n ? '✓' : NCOST[i]}</em></li>`).join('')}</ol>${buy(G, k, c, n ? 'Level ' + (n + 1) : P.label)}`;
  }
  const P = SKILLS[k], n = G.lv[k], c = G.cost(k), pick = m => { const now = K.pk[k + m] || 0, fresh = K.pk[k + m] === undefined, open = n >= m; return `<li class="pick ${open ? 'have' : n === m - 1 ? 'next' : ''}"><i>◆</i><div>${open ? fresh ? '<small class="ask">Choose one of the two</small>' : K.home ? '<small>Free to switch, here at home</small>' : '<small>Switch for free at the penthouse or the fortress</small>' : `<small>Level ${m}: one of these two</small>`}${P[m].map((q, i) => open ? `<button class="m-btn m-ch${now === i ? ' on' : ''}${!fresh && !K.home && now !== i ? ' no' : ''}" data-act="pick:${k}:${m}:${i}"><b>${q[0]}</b>${q[1]}</button>` : `<div class="m-ch"><b>${q[0]}</b>${q[1]}</div>`).join('')}</div><em>${open ? '✓' : COST[m - 1]}</em></li>`; };
  return `<header><b>${ICON[k]}</b><div><h4>${P.label}</h4><small>Level ${n} of 10 · ${P.text[0]}</small></div></header><ol>${COST.map((x, i) => P[i + 1] ? pick(i + 1) : `<li class="${i < n ? 'have' : i === n ? 'next' : ''}"><i>${i + 1}</i><span>${P.text[i + 1]}</span><em>${i < n ? '✓' : x}</em></li>`).join('')}</ol>${buy(G, k, c, 'Level ' + (n + 1))}`;
}
const buy = (G, k, c, name) => c ? `<button class="m-btn m-buy${G.points >= c ? '' : ' no'}" data-act="buy:${k}">${G.points >= c ? `Learn ${name} for ${pts(c)}` : `${name} costs ${pts(c)}. You have ${G.points}.`}</button>` : '<div class="m-done">Mastered</div>';
