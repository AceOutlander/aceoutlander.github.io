// The gear page in the pause menu: what he owns and can buy on the left, the chosen thing on the right.
import { GEAR, ORDER } from '../sim/gearlist.js';
const usd = n => '$' + n.toLocaleString('en-US');
export function gearHtml(app, sel, btn) {
  const g = app.gear, os = app.phone?.os, G = GEAR[sel], n = g.lv[sel], cost = g.price(sel), can = (os?.s.money || 0) >= cost;
  return `<div class="m-panel m-train m-gear"><h2>Gear</h2><div class="m-xp"><b>One thing at a time <small>${app.input.label('gear')} takes it out and puts it away${g.owned.length > 1 ? ', hold it to choose' : ''}</small></b><div style="visibility:hidden"></div><span>${usd(os?.s.money || 0)}</span></div>
    <div class="m-two"><div class="m-list">${ORDER.map(k => `<button class="m-btn m-sk m-st${k === sel ? ' sel' : ''}" data-act="gear:${k}" data-gk="${k}"><b>${GEAR[k].icon}</b><span>${GEAR[k].label}</span><em>${[1, 2, 3].map(i => `<u class="${g.lv[k] >= i ? 'on' : ''}"></u>`).join('')}</em></button>`).join('')}</div>
    <div class="m-det"><img class="m-pic" src="img/gear/${sel}.jpg" alt="" onerror="this.remove()"><header><b>${G.icon}</b><div><h4>${G.label}</h4><small>${n ? `Level ${n} of 3` : 'Not bought yet'}</small></div></header><p>${G.about}</p>${G.use.map(([k, t]) => `<p class="he"><b><kbd>${app.input.label(k)}</kbd></b>${t}</p>`).join('')}<p class="he"><b>Hero</b>${G.hero}</p><p class="ty"><b>Tyrant</b>${G.evil}</p>
    <ol>${G.levels.map((t, i) => `<li class="${n > i ? 'on' : n === i ? 'next' : ''} wide"><i>${i + 1}</i><span>${t}</span><b>${n > i ? '✓' : ''}</b></li>`).join('')}</ol>${cost ? `<button class="m-btn m-buy${can ? '' : ' no'}" data-act="gbuy:${sel}">${can ? `${n ? 'Upgrade to level ' + (n + 1) : 'Buy'} for ${usd(cost)}` : `${usd(cost)}: ${usd(Math.ceil(cost - (os?.s.money || 0)))} short`}</button>` : '<p class="m-note">Fully upgraded.</p>'}</div></div>${btn('back', 'Back')}</div>`;
}
