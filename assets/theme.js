/* The site's look. Runs in the page head, before anything is drawn, so a saved choice never flashes the default first.
   Colours: blue (default), red, orange. Designs: grid (default), stars, diamonds, and the
   three in backgrounds.js: aurora, tide, hole. Kept in this browser as "site.look". */
(function () {
  'use strict';
  var THEMES = ['blue', 'red', 'orange'], SCENE = ['aurora', 'tide', 'hole'], DESIGNS = ['grid', 'stars', 'diamonds'].concat(SCENE), KEY = 'site.look';
  var BAR = { blue: '#04070b', red: '#070303', orange: '#090603' };
  var ICON = { blue: ['%236cc0ff', '%2304121f'], red: ['%23b80f1f', '%23ffffff'], orange: ['%23ff8c2e', '%231f0f02'] };
  var root = document.documentElement, look = { theme: 'blue', design: 'grid' };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    if (THEMES.indexOf(saved.theme) >= 0) look.theme = saved.theme;
    if (DESIGNS.indexOf(saved.design) >= 0) look.design = saved.design;
  } catch (e) { /* no storage: the defaults */ }

  // a sign-in opened from inside a game wears that game's colours, not the site's
  if (/^\/account\//.test(location.pathname) && new URLSearchParams(location.search).get('game')) return;

  var icon = document.querySelector('link[rel="icon"]'), bar = document.querySelector('meta[name="theme-color"]'), iconHref = icon && icon.getAttribute('href');
  function apply() {
    root.setAttribute('data-theme', look.theme); root.setAttribute('data-design', look.design);
    if (bar) bar.content = BAR[look.theme];
    if (icon) icon.href = iconHref.replace("rx='8' fill='%236cc0ff'", "rx='8' fill='" + ICON[look.theme][0] + "'").replace("fill='%2304121f'", "fill='" + ICON[look.theme][1] + "'");
    document.querySelectorAll('[data-set-theme],[data-set-design]').forEach(function (b) {
      var on = b.hasAttribute('data-set-theme') ? b.getAttribute('data-set-theme') === look.theme : b.getAttribute('data-set-design') === look.design;
      b.setAttribute('aria-pressed', String(on));
    });
    if (document.body) { sky(); scene(); }
  }
  function choose(what, value) {
    look[what] = value; apply();
    try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { /* not kept, still applied */ }
  }
  apply();
  document.addEventListener('DOMContentLoaded', function () {
    apply();
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-set-theme],[data-set-design]'); if (!b) return;
      if (b.hasAttribute('data-set-theme')) choose('theme', b.getAttribute('data-set-theme')); else choose('design', b.getAttribute('data-set-design'));
    });
  });

  /* ---------- aurora, tide, black hole: fetched the first time one is picked ---------- */
  var asked = false;
  function scene() {
    var want = SCENE.indexOf(look.design) >= 0 && !document.body.hasAttribute('data-no-sky');
    if (window.SCENES) { if (want) window.SCENES.start(look.design, look.theme); else window.SCENES.stop(); return; }
    if (!want || asked) return;
    asked = true; var s = document.createElement('script'); s.src = '/assets/backgrounds.js?v=1'; s.onload = scene; s.onerror = function () { asked = false; }; document.head.appendChild(s);
  }

  /* ---------- star fall ---------- */
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var cv = null, g, W, H, D, back, twinkle, falls, raf = 0, last = 0, next = 0, tint = '';
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function sky() {
    var want = look.design === 'stars' && !!window.CanvasRenderingContext2D && !document.body.hasAttribute('data-no-sky');
    if (!want) { if (cv) { cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = null; } return; }
    tint = getComputedStyle(root).getPropertyValue('--rgb').trim() || '108,192,255';
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(cv, document.body.firstChild); g = cv.getContext('2d'); W = 0; falls = [];
      size();
      for (var i = 0; i < 7; i++) { var f = fall(); f.age = rnd(0, f.life * .6); f.x += f.vx * f.age; f.y += f.vy * f.age; falls.push(f); }
    }
    run();
  }
  // far stars: painted once, tiny, uneven in brightness and slightly in colour, thicker along one soft band
  function size() {
    var w = window.innerWidth, h = window.innerHeight;
    if (w === W && Math.abs(h - H) < 120) return;                       // a phone's address bar sliding away is not a resize
    W = w; H = h; D = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height;
    var b = back.getContext('2d'); b.scale(D, D); twinkle = [];
    var n = Math.min(620, Math.round(W * H / 3000)), hue = ['255,255,255', '214,228,255', '255,240,220'];
    for (var i = 0; i < n; i++) {
      var x = rnd(0, W), y = rnd(0, H), m = Math.pow(Math.random(), 4);
      if (i % 3 === 0) y = H * .75 - x / W * H * .6 + (Math.random() + Math.random() - 1) * H * .28;
      var s = { x: x, y: y, r: .35 + m * .85, a: .16 + m * .7, c: hue[i % 7 === 0 ? 2 : i % 2], p: rnd(0, 6.28), s: rnd(.5, 1.6) };
      if (m > .35 && twinkle.length < 40) twinkle.push(s); else dot(b, s, s.a);
    }
  }
  function dot(c, s, a) { c.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(3) + ')'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.2832); c.fill(); }
  // one falling star. near = 0 is a faint far one, 1 a bright close one; far ones are the most common
  function fall() {
    var near = Math.pow(Math.random(), 2.2), a = 2.03 + rnd(-.05, .05), v = 260 + near * 620 + rnd(0, 120);
    return { x: rnd(.02, 1.45) * W, y: rnd(-.25, .45) * H, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ux: Math.cos(a), uy: Math.sin(a),
      len: 90 + near * 220, w: .65 + near * .95, a: .5 + near * .5, age: 0, life: rnd(1.1, 2) };
  }
  function drawFall(f) {
    var t = f.age / f.life, k = f.a * Math.min(1, t / .18) * Math.pow(1 - t, .8), L = f.len * Math.min(1, t / .3), tx = f.x - f.ux * L, ty = f.y - f.uy * L, nx = -f.uy * f.w, ny = f.ux * f.w;
    var q = g.createLinearGradient(f.x, f.y, tx, ty);
    q.addColorStop(0, 'rgba(255,255,255,' + k + ')'); q.addColorStop(.12, 'rgba(255,255,255,' + k * .62 + ')'); q.addColorStop(.45, 'rgba(' + tint + ',' + k * .3 + ')'); q.addColorStop(1, 'rgba(' + tint + ',0)');
    g.fillStyle = q; g.beginPath(); g.moveTo(f.x + nx, f.y + ny); g.lineTo(tx, ty); g.lineTo(f.x - nx, f.y - ny); g.arc(f.x, f.y, f.w, 0, 6.2832); g.fill();
    var r = f.w * 6, o = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
    o.addColorStop(0, 'rgba(255,255,255,' + k * .5 + ')'); o.addColorStop(.3, 'rgba(' + tint + ',' + k * .2 + ')'); o.addColorStop(1, 'rgba(' + tint + ',0)');
    g.fillStyle = o; g.beginPath(); g.arc(f.x, f.y, r, 0, 6.2832); g.fill();
  }
  function frame(now) {
    raf = 0; if (!cv) return;
    var dt = Math.min(.05, (now - last) / 1000 || 0), move = !still.matches; last = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(back, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
    twinkle.forEach(function (s) { dot(g, s, s.a * (move ? .72 + .28 * Math.sin(now / 1000 * s.s + s.p) : 1)); });
    if (!move) return;                                                  // reduced motion: a still sky
    next -= dt;
    if (next <= 0) { falls.push(fall()); next = rnd(.06, .34) * Math.max(.7, Math.min(1.8, 1100 / W)); }
    falls = falls.filter(function (f) { f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt; return f.age < f.life && f.y - f.len < H; });
    falls.forEach(drawFall);
    raf = requestAnimationFrame(frame);
  }
  function run() { if (cv && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  window.addEventListener('resize', function () { if (cv) { size(); run(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else run(); });
  if (still.addEventListener) still.addEventListener('change', run);
})();
