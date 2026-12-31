// Shopping: at a counter with somebody behind it he can buy things, and everything he can buy does something.
// Also what a big store has besides its furniture: the cars in the showroom of the dealer.
import * as THREE from 'three/webgpu';
import { M } from './traffic.js';
import { CATALOG, most } from '../gfx/furniture.js';
import { effectOf } from './furnuse.js';
const UP = new THREE.Vector3(0, 1, 0), dollars = n => '$' + n.toLocaleString('en-US'), pick = l => l[Math.floor(Math.random() * l.length)];

// id: [name, price, what it does (shown), act]. act gets (stores, app). own: bought once. wait: minutes before it can be had again
const mod = (label, k, min) => (s, app, id) => app.mods.add(id, label, k, min * 60);
const GOODS = {
  coffee: ['Coffee', 5, '+10% speed, 4 minutes', mod('Coffee', { speed: 1.1 }, 4)], cola: ['Cold cola', 4, '+8% speed, 3 minutes', mod('Cola', { speed: 1.08 }, 3)], pastry: ['Almond pastry', 6, '+8% strength, 3 minutes', mod('Pastry', { strength: 1.08 }, 3)],
  meal: ['A proper meal', 28, 'Knocked about 15% less, 6 minutes', mod('Good meal', { tough: 0.85 }, 6)], steak: ['Steak dinner', 64, '+15% strength, tougher, 6 minutes', mod('Steak', { strength: 1.15, tough: 0.88 }, 6)], noodles: ['Fire noodles', 14, '+15% heat vision, 4 minutes', mod('Fire noodles', { heat: 1.15 }, 4)],
  shake: ['Protein shake', 9, '+20% strength, 5 minutes', mod('Protein', { strength: 1.2 }, 5)], train: ['Session with a coach', 80, '30 experience', (s, app) => app.progress.gain(30), { wait: 10 }], gloves: ['Lifting gloves', 1200, '+4% strength, for good', 0, { own: { strength: 1.04 } }],
  drops: ['Eye drops', 12, '+20% heat vision, 5 minutes', mod('Eye drops', { heat: 1.2 }, 5)], tonic: ['Iron tonic', 18, 'Knocked about 20% less, 5 minutes', mod('Iron tonic', { tough: 0.8 }, 5)], medicine: ['Medicine for St. Brigid', 250, 'People love you a little more', (s, app) => app.rep.nudge(0.9, 0, 'bought medicine for St. Brigid Hospital'), { wait: 6 }],
  shelter: ['Groceries for the shelter', 140, 'People love you a little more', (s, app) => app.rep.nudge(0.7, 0, 'filled the shelves of the night shelter'), { wait: 6 }], flowers: ['Flowers for the crowd', 35, 'Smiles outside. A little love', (s, app) => { app.rep.nudge(0.35, 0, 'handed out flowers'); const p = app.player.pos; app.crowd.cheer?.(p.x, p.z, 26); }, { wait: 4 }],
  book: ['A good book', 22, '20 experience. Six to collect', (s, app) => { s.os.s.own['n_books'] = Math.min(6, (s.os.s.own['n_books'] || 0) + 1); app.progress.gain(20); app.hud.toast('Bookshop', `"${BOOKS[(s.os.s.own['n_books'] - 1) % 6]}". ${s.os.s.own['n_books']} of 6 read.`); }, { max: ['n_books', 6] }], atlas: ['City atlas', 90, '+4% speed, for good: you know the way', 0, { own: { speed: 1.04 } }],
  mic: ['Clip microphone', 900, '+5% love won, for good', 0, { own: { presence: 1.05 } }], lens: ['Heat lenses', 2400, '+4% heat vision, for good', 0, { own: { heat: 1.04 } }], boots: ['Steel soles', 1800, '+5% shockwave reach, for good', 0, { own: { shock: 1.05 } }], rebuild: ['Bricks for the rebuilding', 600, 'People love you more', (s, app) => app.rep.nudge(1.6, -0.3, 'sent bricks and beams to the rebuilding'), { wait: 8 }],
  scent: ['Cologne', 60, '+12% love won, 8 minutes', mod('Cologne', { presence: 1.12 }, 8)], tailor: ['Have the suit pressed', 45, '+8% love won, 6 minutes', mod('Pressed suit', { presence: 1.08 }, 6)], trim: ['Haircut', 30, '+8% love won, 6 minutes', mod('Fresh cut', { presence: 1.08 }, 6)],
  bond: ['City bond', 1000, 'Pays back $1,120 in ten minutes', (s, app) => { (s.os.s.bonds = s.os.s.bonds || []).push(600); app.hud.toast('Bank', 'Your money goes to work for the city.'); }, { wait: 2 }], film: ['A ticket for the film', 14, 'Two hours pass. 15 experience', (s, app) => s._film(), { wait: 5 }], popcorn: ['Popcorn', 8, '+6% love won, 5 minutes. You share it', mod('Popcorn', { presence: 1.06 }, 5)],
  token: ['A cup of tokens', 10, '8 experience. You let a child win', (s, app) => { app.progress.gain(8); app.rep.nudge(0.15, 0, 'let a child win at the arcade'); }, { wait: 3 }], ambulance: ['A car for the hospital', 18000, 'People love you a lot more', (s, app) => { app.rep.nudge(4, -0.5, 'gave the hospital a new car'); s.os.news?.('VANGUARD BUYS ST. BRIGID HOSPITAL A NEW CAR', 'good'); }, { wait: 15 }], record: ['A record for the flight', 26, '+8% speed, 6 minutes', mod('That song', { speed: 1.08 }, 6)],
};
const BOOKS = ['Bridges of Port Calder', 'How Steel Remembers', 'The Night Ferry', 'Weather for Pilots', 'A Short History of Harrow', 'What the Harbour Knows'];
const SELL = {
  super: ['cola', 'shelter', 'flowers'], market: ['cola', 'pastry', 'shelter'], cafe: ['coffee', 'pastry'], bakery: ['pastry', 'coffee'], diner: ['meal', 'coffee', 'cola'], resto: ['steak', 'meal', 'coffee'], foodhall: ['noodles', 'meal', 'coffee'], gym: ['shake', 'train', 'gloves'], biggym: ['shake', 'train', 'gloves'],
  pharmacy: ['drops', 'tonic', 'medicine'], bigpharm: ['drops', 'tonic', 'medicine'], books: ['book', 'atlas', 'coffee'], bigbooks: ['book', 'atlas', 'coffee'], florist: ['flowers'], tech: ['mic', 'lens'], electro: ['mic', 'lens'], hardware: ['rebuild', 'boots', 'gloves'], depart: ['scent', 'tailor', 'flowers'], clothes: ['tailor', 'scent'], shoes: ['boots', 'tailor'],
  barber: ['trim'], bank: ['bond'], bigbank: ['bond'], cinema: ['film', 'popcorn'], arcade: ['token', 'cola'], dealer: ['ambulance'], records: ['record'],
};
const HELLO = { super: 'Did you find everything?', foodhall: 'Hungry? You must burn a lot.', cinema: 'We kept you a seat at the back. For the cape.', bigbank: 'Good day, sir. How may we help?', dealer: 'You do know you can fly?', furni: 'Lie down on anything you like. Gently.', gym: 'Please do not lift the building.', biggym: 'Please do not lift the building.' };

export class Stores {
  constructor(app) { this.app = app; this.cars = new Map(); this.near = null; this.wait = {}; this._own(); }
  get os() { return this.app.phone?.os; }
  // what he bought for good works from the start of the game
  _own() { const own = this.os?.s?.own; if (!own) return; for (const id in GOODS) { const o = GOODS[id][4]; if (o?.own) this.app.mods.fix('g_' + id, own['g_' + id] ? o.own : null); } this.owned = own; }
  opened(u) { if (u.kind === 'dealer') this._cars(u); }
  closed(u) { const L = this.cars.get(u.id), T = this.app.traffic; if (!L) return; this.cars.delete(u.id); for (const c of L) if (T.cars.includes(c) && c.mode === M.PARKED && Math.hypot(c.x - c.x00, c.z - c.z00) < 1) T.remove(c); }
  _cars(u) {
    if (this.cars.has(u.id)) return; const T = this.app.traffic, S = this.app.shops, L = [], kinds = ['sedan', 'suv', 'hatchback', 'sedan_b', 'suv_b', 'sedan_c', 'hatchback_b'], rows = u.D > 15 ? [-5.2, -12.4] : [-6.5]; let i = 0;
    for (const z of rows) for (let x = 4; x < u.W - (z < -9 ? 6 : 3); x += 5.6, i++) { if (z > -8 && Math.abs(x - (u.door.x0 + u.door.x1) / 2) < 2.4) continue; const c = T.make(kinds[(i + u.id) % kinds.length], (0.13 + i * 0.217 + u.seed) % 1); if (!c) break; const [wx, wz] = S.at(u, x, -0.16 + z), yaw = u.yaw + (i % 2 ? 0.6 : -0.6); c.mode = M.PARKED; c.x = c.px = c.x00 = wx; c.z = c.pz = c.z00 = wz; c.y = c.py = 0.165; c.yaw = yaw; c.q.setFromAxisAngle(UP, yaw); c.pq.copy(c.q); L.push(c); }
    this.cars.set(u.id, L);
  }
  // three pieces he does not own yet, cheaper than in the catalogue
  _furniture(u) { const own = this.os.s.own, L = CATALOG.filter(q => (Number(own['p_' + q.id]) || 0) < most(q.id)); const out = []; for (let i = 0; i < 3 && L.length; i++) out.push(L.splice((u.id * 7 + i * 5 + (this._turn || 0)) % L.length, 1)[0]); return out; }

  // the counter he stands at: somebody works there and is not afraid
  _find() {
    const app = this.app, p = app.player.pos; if (app.player.mode !== 'ground' || app.powers.held || app.decor?.on || app.saga?.panel || app.saga?.scene || p.y > 1.4 || app.phone?.isOpen || app.escalation?.level > 1) return null;
    const u = app.shops.roomAt(p.x, p.y + 0.6, p.z); if (!u || !u.folk || u.wrecked || u.fam || !(SELL[u.kind.replace(/_b$/, '')] || u.kind === 'furni')) return null; let best = null, bd = 2.6;
    for (const ag of u.folk) { if (!ag.clerk || ag.shop !== u || ag.state !== app.crowd.S.INDOOR || ag.dead || ag.leaving) continue; const d = Math.hypot(ag.x - p.x, ag.z - p.z); if (d < bd) { bd = d; best = ag; } } return best && { u, ag: best };
  }
  hint() { return this.near ? [['grab', this.near.u.kind === 'cinema' ? 'Tickets and popcorn' : 'Shop here'], ['stare', 'Stare']] : null; }
  keys(input) { this.near = this._find(); if (this.near && input.pressed('grab')) { input.state.grab.pressed = false; this.open(this.near); } }

  open({ u, ag }) {
    const app = this.app, kind = u.kind.replace(/_b$/, ''), own = this.os.s.own, t = app.time, list = kind === 'furni' ? this._furniture(u).map(q => ({ name: q.name, price: Math.round(q.price * 0.85 / 5) * 5, what: effectOf(q.id), go: () => { if (!app.decor?.add(q.id)) own['p_' + q.id] = (Number(own['p_' + q.id]) || 0) + 1; this._turn = (this._turn || 0) + 1; app.hud.toast(u.name, `${q.name} will be waiting at home. It is in storage until you place it.`); } })) :
      SELL[kind].filter(id => { const o = GOODS[id][4]; return !(o?.own && own['g_' + id]) && !(o?.max && (own[o.max[0]] || 0) >= o.max[1]); }).slice(0, 3).map(id => { const [name, price, what, act, o] = GOODS[id], left = o?.wait ? Math.ceil(((this.wait[id] || 0) - t) / 60) : 0; return { id, name, price, what: left > 0 ? `Come back in ${left} min` : what, shut: left > 0, go: () => { if (o?.own) { own['g_' + id] = 1; app.mods.fix('g_' + id, o.own); app.hud.toast(u.name, `${name}: ${what}.`); } else act(this, app, id); if (o?.wait) this.wait[id] = app.time + o.wait * 60; } }; });
    if (!list.length) { app.hud.toast(u.name, 'You have everything they sell that is any use to you.'); return; } const feared = app.rep.fear > 55, opts = list.map(q => [`${q.name} · ${dollars(q.price)}`, q.what]); opts.push(feared ? ['Take what you want', 'You do not pay. They will talk'] : ['Nothing, thank you', 'Leave the counter']);
    ag.yaw = Math.atan2(app.player.pos.x - ag.x, app.player.pos.z - ag.z); app.people.play?.(ag.id, 'talk_a', 0.3);
    app.saga.ask({ who: u.name, css: '#e6cf98', t: 30, def: 99, text: feared ? pick(['Please. Take whatever you need.', 'We do not want any trouble.']) : HELLO[kind] || pick(['What can I get you?', 'On the house? No? You always insist.', 'It is really you. What will it be?']), a: opts, pick: i => {
      const q = list[i]; if (!q) { if (feared && i === list.length) this._take(u, list[0]); return; } if (q.shut) { app.hud.toast(u.name, q.what + '.'); return; } if (!this.os.spend(q.price, `${q.name} · ${u.name}`)) { app.hud.toast(u.name, `That is ${dollars(q.price)}. You have ${dollars(Math.floor(this.os.s.money))}.`); return; } q.go(); app.audio?.ui?.('tap'); if (Math.random() < 0.4) app.crowd.cheer?.(app.player.pos.x, app.player.pos.z, 9); app.progress.save(); } });
  }
  _take(u, q) { const app = this.app; q.go(); app.rep.nudge(-1.6, 1.4, 'took things from a shop without paying'); app.hud.toast(u.name, `You walk out with it. Nobody says a word.`); app.crowd.alarm?.(app.player.pos.x, app.player.pos.z, 10, 1); app.progress.save(); }
  // two hours in the dark: the clock goes on, the street outside calms down
  _film() { const app = this.app, D = app.daytime, v = document.createElement('div'); v.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;transition:opacity .9s;z-index:30;display:grid;place-items:center;color:#d8c9a0;font:600 22px system-ui;letter-spacing:.2em'; v.textContent = pick(['THE LAST TRAM TO HARROW', 'NIGHT OVER THE BREAKWATER', 'A MAN CALLED TUESDAY']); app.hud.root.appendChild(v); requestAnimationFrame(() => { v.style.opacity = 1; }); setTimeout(() => { D.mode = 'cycle'; D.rush = D.hour + 2; app.progress.gain(15); }, 1500); setTimeout(() => { v.style.opacity = 0; setTimeout(() => v.remove(), 1000); }, 3600); }
  step(dt) {
    const s = this.os?.s; if (!s) return; if (s.own !== this.owned) this._own();
    if (s.bonds?.length) { for (let i = s.bonds.length - 1; i >= 0; i--) if ((s.bonds[i] -= dt) <= 0) { s.bonds.splice(i, 1); this.os.pay(1120, 'City bond paid back'); } }
  }
}
