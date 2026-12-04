// The web shop page (hunteracedev.com/shop/). Plain JavaScript, no build step. It draws what catalog.js lists.
//
// Open to everyone. (The page as written, "Store coming soon", is only what shows without JavaScript.) Who may pay
// is the server's call: it sells only while it is in live mode with the store open.
//
// What works for real: signing in (an emailed 6-digit code, no password) and buying Credit packs through the
// backend's Stripe checkout, and the Wallet (store credit: the early-visitor $5, spent on packs at checkout). The page
// shares the game's sign-in, so one sign-in covers both. Everything else in the catalogue is drawn with a switched-off
// "Coming soon" button: nothing but a Credit pack can start a payment here.
(function () {
  'use strict';
  var C = window.SHOP_CATALOG;
  // the game's own storage names (js/core/store.js in Steel Tide): the shop is on the same site, so it shares them
  var KEY = { tester: 'steelTide.tester', session: 'steelTide.session.v1', pending: 'steelTide.shop.pending' };
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* storage blocked or full */ } },
  };
  var params; try { params = new URLSearchParams(location.search); } catch (e) { return; }

  // ---- the tester switch, exactly as in the game: ?tester=1 on, ?tester=0 off (and signed out) -----------------------
  // (When the game next opens after ?tester=0 it finds no sign-in and puts the guest's own save back by itself.)
  var sw = params.get('tester');
  if (sw === '1') LS.set(KEY.tester, '1');
  else if (sw === '0' && LS.get(KEY.tester)) { LS.set(KEY.tester, null); LS.set(KEY.session, null); }
  if (!C) return;

  // ---- small helpers ---------------------------------------------------------------------------------------------------
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t === undefined || t === null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var num = function (n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); };
  var cr = function (n) { return num(n) + C.credit; };                       // 6,000 and the Credits sign
  var money = function (cents) { return '$' + (cents / 100).toFixed(2); };   // $4.99
  var cad = function (cents) { return money(cents) + ' CAD'; };              // $4.99 CAD  (never "+ tax")
  var noTax = function (label) { return String(label).replace(/\s*\+\s*tax(es)?/ig, '').trim(); };
  var token = function () { return LS.get(KEY.session) || ''; };
  var walletCents = function () { var c = S.me && Number(S.me.walletCents); return c > 0 ? Math.round(c) : 0; }; // store credit, in cents (CAD)
  // a switched-off button for everything that cannot be bought yet
  var soon = function (cls, what) { return '<button type="button" class="btn ' + cls + '" disabled>Coming soon<span class="sr-only">: ' + esc(what) + '</span></button>'; };

  var S = {
    me: null,          // the signed-in account, as the server last described it
    packs: null,       // the server's list of Credit packs (null until it answers)
    mode: '',          // 'test' or 'live', from the server
    reach: 'loading',  // 'loading' | 'ok' | 'down'
    busy: '',          // the pack whose checkout is being opened
    useWallet: true,   // take Wallet credit off the price at checkout (the box above the packs)
    claiming: false,   // the early-visitor claim is being sent
    packMsg: { text: '', bad: false },
    acct: { step: 'email', email: '', msg: '', bad: false, busy: false },
  };

  // ---- the backend -----------------------------------------------------------------------------------------------------
  function call(path, body) {
    var t = token(), headers = { 'Content-Type': 'application/json' }; if (t) headers.Authorization = 'Bearer ' + t;
    return fetch(C.api + path, { method: body ? 'POST' : 'GET', headers: headers, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          d.ok = r.ok; d.status = r.status;
          if (r.status === 401 && t && token() === t) { LS.set(KEY.session, null); setMe(null); } // the sign-in is no longer good
          return d;
        });
      })
      .catch(function () { return { ok: false, error: 'offline', message: 'The store cannot be reached right now. Try again shortly.' }; });
  }
  function setMe(me) { S.me = me || null; drawHead(); drawEarly(); drawPacks(); if ($('acct').open) drawAcct(); }
  function loadPacks() {
    S.reach = 'loading'; drawPacks();
    return call('/packs').then(function (r) {
      if (r.ok && Array.isArray(r.packs)) { S.packs = r.packs; S.mode = r.mode || ''; S.taxIn = !!r.taxIncluded; S.earlyOpen = !!r.earlyClaim; S.reach = 'ok'; drawEarly(); } else S.reach = 'down';
      drawPacks();
    });
  }
  function loadMe() { if (!token()) return Promise.resolve(null); return call('/me').then(function (r) { if (r.ok && r.me) { setMe(r.me); lateArrival(r); } return r; }); }

  // ---- drawing: the header ---------------------------------------------------------------------------------------------
  function drawTools() {
    $('tools').innerHTML =
      '<label for="game">Select game</label>' +
      '<select id="game">' + C.games.map(function (g) { return '<option' + (g.open ? '' : ' disabled') + '>' + esc(g.name) + (g.open ? '' : ' (soon)') + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="wallet" id="wallet" data-act="account"><svg viewBox="0 0 24 24" fill="none" stroke="#e8a066" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 14h.01"/></svg><small>Wallet</small><span id="wallet-amt"></span></button>' +
      '<button type="button" class="sign" id="sign" data-act="account"></button>';
    $('tools').hidden = false;
  }
  function drawHead() {
    var inn = !!token(), w = $('wallet'); if (!w) return;
    // The Wallet is store credit in Canadian dollars for this shop, never the game's Credits (`walletCents` from the server).
    var amt = money(walletCents());
    $('wallet-amt').textContent = inn && !S.me ? '…' : amt;
    w.title = inn ? 'Wallet: your store credit, in Canadian dollars' : 'Wallet: store credit. Sign in to see yours';
    w.setAttribute('aria-label', inn && S.me ? 'Wallet: ' + amt + ' store credit. Open your account' : 'Wallet: store credit. Sign in to see yours');
    $('sign').textContent = inn ? 'Account' : 'Sign in';
  }

  // ---- drawing: the store ----------------------------------------------------------------------------------------------
  function points(list) { return '<ul>' + list.map(function (p) { return '<li>' + (p.b ? '<b>' + esc(p.b) + '</b>' + (p.t ? ' ' : '') : '') + esc(p.t || '') + '</li>'; }).join('') + '</ul>'; }
  // a membership's badge: a plain shield in its colour with a darker rim, drawn here (no picture is loaded)
  // a subscription's badge is the owner's drawing in badges.js; this plain shield is only drawn if one is missing
  function shield(color, id) {
    var pts = '55,0 110,19 104.5,77 55,128 5.5,77 0,19';
    return '<svg class="badge" viewBox="0 0 110 128" aria-hidden="true"><defs><clipPath id="clip-' + esc(id) + '"><polygon points="' + pts + '"/></clipPath></defs>' +
      '<polygon points="' + pts + '" fill="' + esc(color) + '"/><polygon points="' + pts + '" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="12" clip-path="url(#clip-' + esc(id) + ')"/></svg>';
  }
  function drawStore() {
    var P = C.pass, champ = C.subs.filter(function (s) { return s.id === C.featuredSub.sub; })[0], h = '';
    h += '<h1 class="sr-only">Steel Tide shop</h1><div id="notice" role="status" aria-live="polite"></div>';

    // the launch banner and its countdown
    h += '<section class="banner" aria-label="' + esc(C.banner.kicker) + '"><div><p class="kick">' + esc(C.banner.kicker) + '</p><h2>' + esc(C.banner.title) + '</h2></div>' +
      '<div class="timer" id="timer" role="timer">' + ['DAYS', 'HRS', 'MIN', 'SEC'].map(function (l) { return '<div><b>--</b><span>' + l + '</span></div>'; }).join('') + '</div></section>';

    // featured
    h += '<section class="sec" id="featured"><h2>FEATURED</h2><div class="grid">' +
      '<div class="card feature best"><span class="pill rust">' + esc(C.bundle.tag) + '</span><h3>' + esc(C.bundle.name) + '</h3><p>' + esc(C.bundle.text) + '</p>' +
        '<div class="foot-row"><span class="price">' + (C.bundle.was ? '<s>' + money(C.bundle.was) + '</s> ' : '') + cad(C.bundle.cad) + '</span>' + soon('', C.bundle.name) + '</div></div>' +
      '<div class="card feature champ"><span class="pill">' + esc(C.featuredSub.tag) + '</span><h3>' + esc(C.featuredSub.name) + '</h3><p>' + esc(C.featuredSub.text) + '</p>' +
        '<div class="foot-row"><span class="price">' + cad(champ.cad) + ' / month</span>' + soon('dark', C.featuredSub.name) + '</div></div>' +
      '</div></section>';

    // battle pass
    h += '<section class="pass" id="battle-pass"><div class="pass-head"><h2>' + esc(P.title) + '</h2><span class="season">' + esc(P.season) + '</span><span class="pill">' + esc(P.pill) + '</span></div><div class="grid">' +
      '<div class="card prem"><h3>' + esc(P.premium.name) + '</h3>' + points(P.premium.points) + '<p class="note">' + esc(P.premium.note) + '</p>' +
        '<div class="foot-row"><span class="price">' + cad(P.premium.cad) + '</span>' +
          '<div class="gp" id="gp"><button type="button" class="btn sky" id="gp-btn" aria-expanded="false" aria-controls="gp-menu">Get Pass <span class="caret" aria-hidden="true">▼</span></button>' +
          '<div class="gp-menu" id="gp-menu" role="group" aria-label="Battle Pass options">' +
            '<button type="button" class="gp-opt" disabled><span class="row"><span>' + esc(P.premium.name) + '</span><b>' + money(P.premium.cad) + '</b></span><span class="soon">Coming soon</span></button>' +
            '<button type="button" class="gp-opt deal" disabled><span class="row"><span>' + esc(P.premium20.name) + '</span><span>' + money(P.premium20.cad) + '</span></span><span class="why">' + esc(P.premium20.note) + '</span><span class="soon">Coming soon</span></button>' +
          '</div></div></div></div>' +
      '<div class="card goldp"><div class="name"><h3>' + esc(P.gold.name) + '</h3><span class="pill">' + esc(P.gold.pill) + '</span></div>' + points(P.gold.points) +
        '<div class="foot-row"><span class="price">' + cad(P.gold.cad) + '</span><div class="acts">' + soon('gold', P.gold.name) + '<a class="btn line" href="#subscriptions">or Go Champion</a></div></div>' +
        '<p class="small">' + esc(P.gold.small) + ' See <a href="' + esc(C.footer.links[0].href) + '">Terms &amp; Conditions</a>.</p></div>' +
      '</div><div class="pass-foot"><p>' + esc(P.free) + '</p><div class="skip"><b>' + esc(P.skip.name) + ' · ' + cad(P.skip.cad) + '</b>' + soon('sky', P.skip.name) + '</div></div></section>';

    // credits: the packs are drawn by drawPacks()
    h += '<section class="sec" id="credits"><h2>CREDITS</h2><div id="test-note"></div><div class="packs" id="packs"></div>' +
      '<p class="pack-msg" id="pack-msg" role="status" aria-live="polite"></p>' +
      '<p class="pack-note">You pay on Stripe’s secure page and come straight back here. Credits are kept with your account and are spent in the game.</p></section>';

    // subscriptions
    h += '<section class="sec" id="subscriptions"><h2>SUBSCRIPTIONS</h2><div class="grid subs">' + C.subs.map(function (s) {
      return '<div class="card sub" style="--c:' + esc(s.color) + '">' + ((window.SHOP_BADGES || {})[s.id] || shield(s.color, s.id)) + '<h3>' + esc(s.name) + '</h3><b>' + cad(s.cad) + ' / month</b><p>' + esc(s.perks) + '</p>' + soon('ghost wide', s.name + ' subscription') + '</div>';
    }).join('') + '</div></section>';

    // ranks
    var up = C.ranks.up, fast = C.ranks.fast;
    h += '<section class="sec" id="ranks"><h2>RANKS</h2><div class="grid">' +
      '<div class="card"><h3>' + esc(up.name) + '</h3><p>' + esc(up.text) + ' ' + up.steps.map(function (s) { return esc(s.label) + ' ' + money(s.cad); }).join(' · ') + ' (CAD)</p>' + soon('wide', up.name) + '</div>' +
      '<div class="card"><h3>' + esc(fast.name) + '</h3><p>' + esc(fast.text) + '</p><div class="foot-row"><span class="price">' + cad(fast.cad) + '</span>' + soon('', fast.name) + '</div></div>' +
      '</div></section>';

    // premium items, each with its preview
    h += '<section class="sec" id="premium"><h2>PREMIUM ITEMS</h2><div class="grid items">' + C.items.map(function (it, i) {
      return '<div class="card item" data-item="' + i + '">' +
        '<div class="pv" id="pv-' + i + '" role="group" aria-label="Preview: ' + esc(it.name) + '"><div class="shots">' + it.shots.map(function (sh) { return '<div class="shot" style="background:' + esc(sh.bg) + '"><span>' + esc(sh.cap) + '</span></div>'; }).join('') + '</div><p>Preview · ' + esc(it.name) + '</p></div>' +
        '<div class="bar" style="background:' + esc(it.bar) + '"></div><h3>' + esc(it.name) + '</h3><p>' + esc(it.text) + '</p>' +
        '<div class="foot-row"><span class="price">' + cad(it.cad) + '</span><div class="acts"><button type="button" class="btn plain" data-preview="' + i + '" aria-expanded="false" aria-controls="pv-' + i + '">Preview<span class="sr-only">: ' + esc(it.name) + '</span></button>' + soon('', it.name) + '</div></div></div>';
    }).join('') + '</div></section>';

    // sales, events and the advent calendar
    var A = C.advent, ring = ['#dc2626', '#facc15', '#f8fafc'];
    h += '<section class="sales" id="sales"><h2>' + esc(C.sales.title) + '</h2><p>' + esc(C.sales.text) + '</p><ul class="events">' +
      C.sales.events.map(function (e) { return '<li>' + esc(e.n) + '<span class="pill green">' + esc(e.off) + '% OFF</span></li>'; }).join('') + '</ul><p class="dim">' + esc(C.sales.note) + '</p>' +
      '<div class="advent"><div class="tree" role="img" aria-label="An advent calendar shaped like a tree, with doors 1 to 25"><div class="star">' + esc(A.star) + '</div>' +
        A.rows.map(function (row, ri) { var trunk = ri >= A.rows.length - A.trunkRows; return '<div class="row">' + row.map(function (n) { return '<span class="door' + (trunk ? ' trunk' : '') + '"' + (trunk ? '' : ' style="--r:' + ring[n % 3] + '"') + '>' + esc(n) + '</span>'; }).join('') + '</div>'; }).join('') + '</div>' +
        '<div class="advent-text"><div class="name"><h3>' + esc(A.title) + '</h3>' + (A.canClaim ? '' : '<span class="pill">COMING SOON</span>') + '</div><p>' + esc(A.text) + '</p><p class="small">' + esc(A.small) + '</p></div></div></section>';

    $('store').innerHTML = h;

    // the footer's store lines and the early-visitor gift
    $('foot-store').innerHTML = '<div class="foot-legal"><span>' + C.footer.lines.map(esc).join(' · ') + '</span><span class="links">' +
      C.footer.links.map(function (l) { return l.act ? '<button type="button" class="linkish" data-act="' + esc(l.act) + '">' + esc(l.label) + '</button>' : '<a href="' + esc(l.href) + '">' + esc(l.label) + '</a>'; }).join('<span aria-hidden="true">·</span>') + '</span></div>' +
      '<div class="early" id="early"></div>';
    drawEarly();
    $('foot-store').hidden = false;
    $('closed').hidden = true; $('store').hidden = false;
  }

  // The early-visitor gift: $5 of Wallet credit, once per account, while the server says it is open (until launch day).
  function drawEarly() {
    var e = $('early'); if (!e) return;
    var m = S.me, ec = m && m.earlyClaim, b;
    if (!token()) b = S.earlyOpen ? '<button type="button" data-act="claim">' + esc(C.early.button) + '</button>' : '<button type="button" disabled>' + esc(C.early.button) + ': coming soon</button>'; // signing in comes first
    else if (!m) b = '<button type="button" disabled>' + esc(C.early.button) + '</button>';
    else if (ec && ec.claimed) b = '<button type="button" disabled>Claimed: it is in your Wallet</button>';
    else if (ec && ec.open) b = '<button type="button" data-act="claim"' + (S.claiming ? ' disabled' : '') + '>' + (S.claiming ? 'Claiming…' : 'Claim ' + '$' + (ec.cents % 100 ? (ec.cents / 100).toFixed(2) : ec.cents / 100)) + '</button>';
    else b = '<button type="button" disabled>' + esc(C.early.button) + (ec && ec.until && ec.until * 1000 < Date.now() ? ': ended' : ': coming soon') + '</button>';
    e.innerHTML = '<span>' + esc(C.early.text) + '</span>' + b;
  }
  function claim() {
    if (!token()) { S.acct.msg = 'Sign in to claim your store credit. It is kept with your account.'; S.acct.bad = false; openAcct(); return; }
    if (S.claiming) return; S.claiming = true; drawEarly();
    call('/wallet/claim', {}).then(function (r) {
      S.claiming = false;
      if (r.ok) notice('good', 'Claimed: ' + money(r.claimed) + ' is in your Wallet. It comes off the price of anything in this shop.');
      else notice(r.error === 'already_claimed' ? 'info' : 'bad', r.message || 'Could not claim it right now. Try again shortly.');
      return loadMe();
    }).then(function () { drawEarly(); });
  }

  // the Credit packs: the one part of the store that sells
  function drawPacks() {
    var box = $('packs'); if (!box) return;
    var srv = {}; (S.packs || []).forEach(function (p) { srv[p.id] = p; });
    box.innerHTML = C.packs.map(function (p, i) {
      var s = srv[p.id], price = s && s.label ? noTax(s.label) : cad(p.cad), tag = p.tag || (s && s.best ? 'BEST VALUE' : ''), best = p.best || (s && s.best);
      var btn = !p.canBuy ? soon('', cr(p.credits))
        : S.packs && !s ? '<button type="button" class="btn" disabled>Not on sale</button>'
        : '<button type="button" class="btn' + (S.busy === p.id ? ' busy' : '') + '" data-buy="' + esc(p.id) + '"' + (S.busy ? ' disabled' : '') + '>' + (S.busy === p.id ? 'Opening…' : 'Buy') + '<span class="sr-only"> ' + num(p.credits) + ' Credits for ' + esc(price) + '</span></button>';
      return '<div class="pack' + (best ? ' best' : '') + '"><div class="pack-main"><div class="ico" style="font-size:' + (20 + i * 2) + 'px" aria-hidden="true">' + C.credit + '</div>' +
        '<span class="amt">' + num(p.base) + ' Credits</span>' + (p.bonus ? '<span class="pill green">+' + num(p.bonus) + ' BONUS</span>' : '') + (tag ? '<span class="pill rust">' + esc(tag) + '</span>' : '') + '</div>' +
        '<div class="pack-buy"><span class="total">' + num(p.credits) + ' total</span><span class="price">' + esc(price) + '</span>' + btn + '</div></div>';
    }).join('');
    // (taxIn: the server says this buyer is in the EU, the UK or Australia, where the price shown already includes tax)
    var w = walletCents();
    $('test-note').innerHTML = (w > 0 ? '<label class="use-wallet"><input type="checkbox" id="use-wallet"' + (S.useWallet ? ' checked' : '') + '><span>Use my Wallet: <b>' + money(w) + '</b> off at checkout. If it covers the whole price, the Credits arrive straight away.</span></label>' : '') + (S.taxIn ? '<p class="pack-note">Prices include tax.</p>' : '') + (S.mode === 'test' ? '<p class="test"><b>TEST MODE.</b> No real money is taken. Pay with the test card 4242 4242 4242 4242, any future date and any three digits. Only tester accounts can check out.</p>' : '');
    var m = $('pack-msg');
    if (S.packMsg.text) { m.textContent = S.packMsg.text; m.className = 'pack-msg' + (S.packMsg.bad ? ' bad' : ''); }
    else if (S.reach === 'down') { m.className = 'pack-msg bad'; m.innerHTML = 'The store cannot be reached right now. <button type="button" class="linkish" data-act="retry">Try again</button>'; }
    else { m.textContent = ''; m.className = 'pack-msg'; }
  }
  function packMsg(text, bad) { S.packMsg = { text: text || '', bad: !!bad }; drawPacks(); }

  // a line across the top of the store: what happened after the payment page
  function notice(kind, text) {
    var n = $('notice'); if (!n) return;
    if (!text) { n.innerHTML = ''; return; }
    n.innerHTML = '<div class="notice ' + kind + '">' + (kind === 'wait' ? '<span class="spin" aria-hidden="true"></span>' : '') + '<span>' + esc(text) + '</span>' + (kind === 'wait' ? '' : '<button type="button" class="x" data-act="notice-x" aria-label="Close this message">×</button>') + '</div>';
  }

  // the countdown in the banner: dashes until the catalogue names a date
  function tick() {
    var cells = $('timer') ? $('timer').querySelectorAll('b') : [], end = C.banner.endsAt ? Date.parse(C.banner.endsAt) : NaN; if (!cells.length) return;
    if (isNaN(end)) { for (var i = 0; i < 4; i++) cells[i].textContent = '--'; return; }
    var left = Math.max(0, Math.floor((end - Date.now()) / 1000)), v = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
    for (var j = 0; j < 4; j++) cells[j].textContent = (v[j] < 10 ? '0' : '') + v[j];
  }

  // ---- buying a Credit pack --------------------------------------------------------------------------------------------
  function buy(id) {
    var pack = C.packs.filter(function (p) { return p.id === id && p.canBuy; })[0]; if (!pack || S.busy) return;
    if (!token()) { S.acct.msg = 'Sign in to buy Credits, so they are kept with your account.'; S.acct.bad = false; openAcct(); return; }
    S.busy = id; packMsg('Opening the payment page…');
    var useW = S.useWallet && walletCents() > 0;
    call('/checkout', { pack: id, from: 'shop', useWallet: useW }).then(function (r) {
      if (r.ok && r.paidWithWallet) {                                                     // the Wallet paid it all: no payment page
        S.busy = ''; packMsg('');
        notice('good', 'Paid with your Wallet: +' + cr(pack.credits) + ' arrived. Your Credits: ' + cr(r.credits) + '. Wallet left: ' + money(r.walletCents) + '.');
        loadMe(); return;
      }
      // the payment page's address comes from the server: it must be a secure address (or this very site)
      var ok = r.ok && typeof r.url === 'string' && (r.url.indexOf('https://') === 0 || r.url.indexOf(location.origin + '/') === 0);
      if (!ok) { S.busy = ''; packMsg(r.message || 'Could not start the checkout.', true); return; }
      // remember the balance, so the page can say what arrived when the buyer comes back
      LS.set(KEY.pending, JSON.stringify({ pack: id, credits: S.me ? S.me.credits : null, at: Date.now() }));
      location.assign(r.url);
    });
  }
  // the purchase this browser last sent to the payment page (forgotten after two hours)
  function pending() {
    var p = null; try { p = JSON.parse(LS.get(KEY.pending) || 'null'); } catch (e) { p = null; }
    return p && typeof p.at === 'number' && Date.now() - p.at < 2 * 3600000 ? p : null;
  }
  var paidSince = function (me, since) { return (me.purchases || []).filter(function (x) { return x.status === 'paid' && x.created * 1000 >= since; })[0] || null; };
  // what a finished purchase added: the balance went up, or (when the balance from before is not known) a new paid purchase is listed
  function arrived(me, pend, since) {
    if (pend && typeof pend.credits === 'number') return me.credits > pend.credits ? me.credits - pend.credits : 0;
    var p = paidSince(me, since); return p ? p.credits : 0;
  }
  // A purchase started here whose way back did not pass this page (the payment page sent the buyer somewhere else, such
  // as the game): the next time the shop opens it says what arrived. Only when a new paid purchase is listed AND the
  // balance is above the one remembered, so Credits earned in battle are never called a purchase.
  function lateArrival(r) {
    var pend = pending(); if (!pend || !r || !r.ok || !r.me) return;
    var p = paidSince(r.me, pend.at - 120000); if (!p || typeof pend.credits !== 'number' || !(r.me.credits > pend.credits)) return;
    LS.set(KEY.pending, null); notice('good', 'Purchase complete: +' + cr(p.credits) + ' arrived. Your Credits: ' + cr(r.me.credits) + '.');
  }
  // Back from Stripe (?paid=1 or ?paid=0): wait for the new balance (the payment reaches the server a moment later) and say what arrived.
  function backFromStripe() {
    var paid = params.get('paid'); if (paid === null) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* the address just keeps its ?paid */ }
    var pend = pending(); LS.set(KEY.pending, null);
    if (paid !== '1') {
      notice('info', 'Checkout cancelled. Nothing was charged.');
      // Wallet credit set aside for that checkout comes back now (it would anyway when the checkout runs out)
      if (token()) call('/wallet/release', {}).then(function (r) { if (r.ok && r.returned > 0) notice('info', 'Checkout cancelled. Nothing was charged, and your Wallet credit is back: ' + money(r.walletCents) + '.'); loadMe(); });
      return;
    }
    if (!token()) { notice('info', 'Thank you. Sign in to see your Credits.'); return; }
    notice('wait', 'Payment received. Waiting for your Credits to arrive…');
    var n = 0, since = (pend ? pend.at : Date.now() - 30 * 60000) - 120000;
    (function look() {
      n++;
      call('/me').then(function (r) {
        if (!token()) { notice('info', 'Sign in to see your Credits.'); return; }
        if (r.ok && r.me) {
          setMe(r.me); var got = arrived(r.me, pend, since);
          if (got > 0) { notice('good', 'Purchase complete: +' + cr(got) + ' arrived. Your Credits: ' + cr(r.me.credits) + '.'); return; }
        }
        if (n >= 20) { notice('info', 'No payment seen yet. If you paid, your Credits will appear shortly: open Account to check.'); return; }
        setTimeout(look, 3000);
      });
    })();
  }

  var WHY = { early_visitor: 'Early-visitor gift', purchase: 'Spent', checkout_hold: 'Set aside for a checkout', checkout_paid: 'Checkout paid', checkout_return: 'Back from an unpaid checkout' };
  // ---- the sign-in and account panel -----------------------------------------------------------------------------------
  function drawAcct() {
    var d = $('acct'), a = S.acct, h;
    if (token()) {
      var m = S.me, pur = (m && m.purchases) || [];
      h = '<div class="acct"><h2 id="acct-title">Account</h2>' +
        '<div><div class="stat"><span>Signed in as</span><span>' + (m ? esc(m.email) : '…') + '</span></div><div class="stat"><span>Wallet (store credit)</span><span>' + (m ? cad(walletCents()) : '…') + '</span></div><div class="stat"><span>Steel Tide Credits</span><span>' + (m ? cr(m.credits) : '…') + '</span></div></div>' +
        '<h3>Purchases</h3><div class="list">' + (pur.length ? pur.map(function (p) { return '<div class="stat"><span>' + esc(new Date(p.created * 1000).toLocaleDateString()) + ' · ' + esc(p.status) + '</span><span>' + cr(p.credits) + ' · ' + (p.wallet ? 'Wallet' : money(p.amount || 0) + ' ' + esc(String(p.currency || 'cad').toUpperCase())) + '</span></div>'; }).join('') : '<p>No purchases yet.</p>') + '</div>' +
        (m && m.walletLog && m.walletLog.length ? '<h3>Wallet history</h3><div class="list">' + m.walletLog.map(function (l) { return '<div class="stat"><span>' + esc(new Date(l.created * 1000).toLocaleDateString()) + ' · ' + esc(WHY[l.reason] || l.reason) + '</span><span>' + (l.cents < 0 ? '−' : '+') + money(Math.abs(l.cents)) + ' · ' + money(l.balance) + '</span></div>'; }).join('') + '</div>' : '') +
        '<p>The Wallet is store credit for this shop: it comes off the price at checkout, and it can’t be cashed out or refunded. Credits are spent in Steel Tide: looks in the Hangar, looks and marine gear in the Armory. This sign-in is the game’s too, in this browser.</p>' +
        '<p class="msg' + (a.bad ? ' bad' : '') + '" role="status">' + esc(a.msg) + '</p>' +
        '<div class="acts"><button type="button" class="btn plain" data-act="signout"' + (a.busy ? ' disabled' : '') + '>Sign out</button><button type="button" class="btn" data-act="close" id="acct-close">Close</button></div></div>';
    } else {
      var code = a.step === 'code';
      h = '<form id="acct-form" novalidate><h2 id="acct-title">Sign in</h2>' +
        '<p>Sign in with your email. We send a one-time code: there is no password. Credits you buy are kept with the account, on any computer. Signing in here also signs you in to Steel Tide in this browser: what you earned there as a guest is put aside, and is back when you sign out.</p>' +
        '<div class="fields"><label>Email<input id="acct-email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" placeholder="Your email address" value="' + esc(a.email) + '"></label>' +
        (code ? '<label>Code from the email<input id="acct-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 digits"></label>' : '') + '</div>' +
        '<p class="msg' + (a.bad ? ' bad' : '') + '" role="status">' + esc(a.msg) + '</p>' +
        '<div class="acts">' + (code ? '<button type="submit" class="btn"' + (a.busy ? ' disabled' : '') + '>Sign in</button><button type="button" class="btn plain" data-act="sendcode"' + (a.busy ? ' disabled' : '') + '>Send a new code</button>' : '<button type="submit" class="btn"' + (a.busy ? ' disabled' : '') + '>Email me a code</button>') +
        '<button type="button" class="btn plain" data-act="close">Close</button></div></form>';
    }
    d.innerHTML = h;
  }
  function openAcct() {
    var d = $('acct'); drawAcct();
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    focusAcct();
    if (token()) loadMe();
  }
  // (what was typed is selected, so a wrong address or code can be typed over at once)
  function focusAcct() { var f = $('acct-code') || (token() ? $('acct-close') : $('acct-email')); if (f) { try { f.focus(); if (f.select && f.value) f.select(); } catch (e) { /* ignore */ } } }
  function closeAcct() { var d = $('acct'); if (d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } S.acct.msg = ''; S.acct.bad = false; }
  function acctMsg(text, bad, busy) { var a = S.acct; a.msg = text || ''; a.bad = !!bad; a.busy = !!busy; var e = $('acct-email'); if (e) a.email = e.value.trim(); var c = $('acct-code'), keep = c ? c.value : ''; drawAcct(); if ($('acct-code') && keep) $('acct-code').value = keep; }
  function sendCode() {
    var a = S.acct, e = $('acct-email'); if (e) a.email = e.value.trim(); if (a.busy) return;
    if (!a.email) { acctMsg('Enter your email address.', true); focusAcct(); return; }
    acctMsg('Sending…', false, true);
    call('/auth/request', { email: a.email }).then(function (r) {
      if (r.ok) a.step = 'code';
      acctMsg(r.ok ? 'Code sent. Check your email (it works for 10 minutes).' : r.message || 'Could not send the code.', !r.ok); focusAcct();
    });
  }
  function verify() {
    var a = S.acct, c = $('acct-code'), code = c ? c.value.trim() : ''; if (a.busy) return;
    acctMsg('Checking…', false, true);
    call('/auth/verify', { email: a.email, code: code }).then(function (r) {
      if (r.ok && r.token) {
        LS.set(KEY.session, r.token); S.acct = { step: 'email', email: '', msg: 'Signed in. Your Credits and purchases are kept with this account.', bad: false, busy: false };
        setMe(r.me); drawAcct(); focusAcct(); packMsg('');
      } else { acctMsg(r.message || 'That code is not right.', true); focusAcct(); }
    });
  }
  function signOut() {
    acctMsg('Signing out…', false, true);
    call('/signout', {}).then(function () {
      LS.set(KEY.session, null); S.acct = { step: 'email', email: '', msg: 'Signed out.', bad: false, busy: false };
      setMe(null); drawAcct(); focusAcct();
    });
  }

  // ---- things that open: the Get Pass menu and the item previews ---------------------------------------------------
  // Open while the mouse is over it, or pinned open by a click, a tap or the keyboard (Enter or Space on its button).
  // A pinned one closes on a second press, on Escape, or on a press anywhere else.
  var poppers = [];
  function popper(box, btn, onOpen) {
    var p = { box: box, btn: btn, hover: false, pin: false };
    p.set = function () {
      box.classList.toggle('hover', p.hover); box.classList.toggle('pin', p.pin); box.classList.toggle('open', p.hover || p.pin);
      btn.setAttribute('aria-expanded', p.hover || p.pin ? 'true' : 'false'); if ((p.hover || p.pin) && onOpen) onOpen(box);
    };
    p.close = function () { if (p.hover || p.pin) { p.hover = p.pin = false; p.set(); } };
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { p.hover = true; p.set(); } });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { p.hover = false; p.set(); } });
    btn.addEventListener('click', function () { if (p.pin) { p.pin = p.hover = false; } else { poppers.forEach(function (o) { if (o !== p) o.close(); }); p.pin = true; } p.set(); });
    poppers.push(p); return p;
  }
  // keep a floating preview on the screen: slide it sideways off the edges, and drop it below the card when the top is cut off
  function placePreview(card) {
    var pv = card.querySelector('.pv'); if (!pv) return;
    card.classList.remove('below'); pv.style.setProperty('--dx', '0px');
    if (getComputedStyle(pv).position !== 'absolute') return;
    var r = pv.getBoundingClientRect(), w = document.documentElement.clientWidth, dx = 0;
    if (r.left < 12) dx = 12 - r.left; else if (r.right > w - 12) dx = w - 12 - r.right;
    pv.style.setProperty('--dx', dx + 'px');
    if (r.top < 8) card.classList.add('below');
  }
  function wirePoppers() {
    popper($('gp'), $('gp-btn'));
    Array.prototype.forEach.call(document.querySelectorAll('.item'), function (card) { popper(card, card.querySelector('[data-preview]'), placePreview); });
    document.addEventListener('pointerdown', function (e) { poppers.forEach(function (p) { if (p.pin && !p.box.contains(e.target)) { p.pin = false; p.set(); } }); });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; poppers.forEach(function (p) { if (p.hover || p.pin) { var had = p.box.contains(document.activeElement); p.close(); if (had) p.btn.focus(); } }); });
    addEventListener('resize', function () { poppers.forEach(function (p) { if ((p.hover || p.pin) && p.box.classList.contains('item')) placePreview(p.box); }); });
  }

  // ---- start -----------------------------------------------------------------------------------------------------------
  drawTools(); drawStore(); drawHead(); drawPacks(); wirePoppers(); tick(); if (C.banner.endsAt) setInterval(tick, 1000);
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-buy],[data-act]') : null; if (!t || t.disabled) return;
    if (t.hasAttribute('data-buy')) { buy(t.getAttribute('data-buy')); return; }
    var act = t.getAttribute('data-act');
    if (act === 'account') openAcct();
    else if (act === 'close') closeAcct();
    else if (act === 'sendcode') sendCode();
    else if (act === 'signout') signOut();
    else if (act === 'retry') loadPacks();
    else if (act === 'notice-x') notice('', '');
    else if (act === 'claim') claim();
  });
  $('acct').addEventListener('submit', function (e) { e.preventDefault(); if (S.acct.step === 'code') verify(); else sendCode(); });
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'use-wallet') S.useWallet = !!e.target.checked; });
  $('acct').addEventListener('click', function (e) { if (e.target === $('acct')) closeAcct(); }); // a press on the dimmed page behind the panel
  $('acct').addEventListener('close', function () { S.acct.msg = ''; S.acct.bad = false; });
  // the game (or another shop tab) signed in or out in this browser
  addEventListener('storage', function (e) { if (e.key === KEY.session || e.key === null) { if (token()) loadMe(); else setMe(null); } });
  // a page restored from the browser's back/forward cache (Back from the payment page) must not stay on "Opening…"
  addEventListener('pageshow', function (e) { if (e.persisted) { S.busy = ''; packMsg(''); loadMe(); } });

  loadPacks();
  if (params.get('paid') !== '1') loadMe(); // (after a payment, backFromStripe asks for the account itself, until the Credits are there)
  backFromStripe();
})();
