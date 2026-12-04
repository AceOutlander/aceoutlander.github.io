// The web shop's catalogue: every name, price, description and "can be bought now" flag the shop page shows, in this
// one file. shop.js only draws what is written here.
//
// - Prices are CAD cents (`cad`), and each `id` is the item's id in the server's own catalogue of what Steel Tide sells
//   for real money. A price here is only what the page SHOWS: the server decides what is charged, so when a price
//   changes there it must be changed here too. Never write "+ tax": tax appears on the payment page only.
// - `canBuy: true` means the server can sell it today. That is the Credit packs and nothing else. Everything with
//   `canBuy: false` is drawn as designed with a switched-off "Coming soon" button. Turning the flag on for anything
//   but a Credit pack changes nothing by itself: shop.js and the server must learn to sell that kind of item first.
// - PLACEHOLDER marks anything that is not final: sample numbers and wording from the design that no rule stands
//   behind yet, and pictures still to be made.
// - No secret, key or address of a person belongs in this file: it is public.
window.SHOP_CATALOG = {
  api: 'https://api.hunteracedev.com', // the backend (it answers only pages on hunteracedev.com)
  credit: '⚓',                    // the Credits sign, as in the game

  // the "Select game" box in the header: only Steel Tide has a store
  games: [{ name: 'STEEL TIDE', open: true }, { name: 'TIN HATS', open: false }, { name: 'BULWARK', open: false }],

  // PLACEHOLDER: the launch banner. `endsAt` is the moment the countdown runs to, for example '2027-01-15T17:00:00Z';
  // while it is null the clock shows dashes (there is no launch date yet). The headline is the design's sample.
  banner: { kicker: 'LAUNCH WEEK', title: '+20% BONUS CREDITS', endsAt: null },

  // ---- Featured ----
  // PLACEHOLDER: `was` (the crossed-out price) and the words "Save 50%" and "Price drops for items you own" are the
  // design's; the server has no rule for either yet.
  bundle: { id: 'bundle_all_cosmetics', cad: 6499, was: 13341, tag: 'BEST VALUE', name: 'All Cosmetics Bundle', text: 'Every current cosmetic. Save 50%. Price drops for items you own.', canBuy: false },
  // the featured subscription: its price and flag are the Champion entry's in `subs` below
  featuredSub: { sub: 'sub_champion', tag: 'TOP TIER', name: 'Champion Subscription', text: '7,000⚓ every day, +150% rank XP, monthly exclusives, and 24 Karat Gold paint free.' },

  // ---- Battle Pass ---- (PLACEHOLDER: the rewards are the design's plan for Season 1; the pass is not built yet)
  pass: {
    title: 'BATTLE PASS', season: 'SEASON 1: FIRST TIDE', pill: '50 TIERS · 10 WEEKS',
    premium: {
      id: 'bp_s1_premium', cad: 999, name: 'Premium Pass', canBuy: false,
      points: [
        { b: 'Instantly:', t: 'Storm Rider helmet + 5,000⚓' },
        { b: 'Tier 15:', t: 'Storm Rider outfit (full set)' },
        { b: 'Tier 25:', t: 'Dazzle ship paint' },
        { b: 'Tier 50:', t: 'Night Stalker set (helmet + outfit)' },
        { t: 'About 7,000⚓ more across the tiers (12,000⚓ total)' },
        { t: 'Season reticle gradient, reticle colours, ship emblems, a kill feed banner' },
        { t: 'Accessories and rank XP boosts' },
        { t: 'A reward on every single tier' },
      ],
      note: 'Season items are exclusive and never return. Included free with Legend (Champions get the Gold Pass).',
    },
    // the second line of the "Get Pass" menu
    premium20: { id: 'bp_s1_premium_20', cad: 2499, name: 'Premium Pass + 20 Tiers', note: 'BEST DEAL · Full Storm Rider set instantly · save $4.80', canBuy: false },
    gold: {
      id: 'bp_s1_gold', cad: 4999, name: 'GOLD PASS', pill: 'FREE WITH CHAMPION*', canBuy: false,
      points: [
        { b: 'Everything in the Premium Pass' },
        { b: '4x rewards:', t: '20,000⚓ instantly, about 48,000⚓ total, 4x XP boosts' },
        { b: 'Gilded skins:', t: 'pure gold versions of every pass skin' },
        { t: 'Gilded Storm Rider helmet + outfit' },
        { t: 'Gilded Dazzle ship paint' },
        { t: 'Gilded Night Stalker set' },
      ],
      small: '*Gold Pass included with Champion is active only while your Champion subscription is active. If you cancel, Gold Pass progress and future Gold rewards stop. Rewards you already claimed are yours to keep. Buying the Gold Pass ($49.99) unlocks it for the whole season.',
    },
    skip: { id: 'bp_s1_tier_skip', cad: 99, name: 'Single tier skip', canBuy: false },
    free: 'Free track for everyone: Credits, an emblem, a reticle colour, and XP boosts every 5 tiers. Also unlockable in-game for 100,000⚓.',
  },

  // ---- Credits ---- the only things on sale today. `credits` is what arrives; `base` + `bonus` is how the design
  // shows it. The server names the packs too: its price label is shown when it differs from the one here.
  packs: [
    { id: 'p1000', cad: 99, credits: 1000, base: 1000, bonus: 0, tag: '', canBuy: true },
    { id: 'p6000', cad: 499, credits: 6000, base: 5000, bonus: 1000, tag: '', canBuy: true },
    { id: 'p10000', cad: 649, credits: 10000, base: 8500, bonus: 1500, tag: 'POPULAR', canBuy: true },
    { id: 'p25000', cad: 1499, credits: 25000, base: 20000, bonus: 5000, tag: '', canBuy: true },
    { id: 'p50000', cad: 2799, credits: 50000, base: 40000, bonus: 10000, tag: 'BEST VALUE', best: true, canBuy: true },
  ],

  // ---- Subscriptions ---- (PLACEHOLDER: the perks are the design's plan; memberships are not built yet)
  subs: [
    { id: 'sub_hunter', cad: 499, name: 'HUNTER', color: '#7d8fa3', perks: '500⚓ daily · +25% rank XP · monthly paint', canBuy: false },
    { id: 'sub_heroic', cad: 1099, name: 'HEROIC', color: '#9ccbec', perks: '1,200⚓ daily · +50% rank XP · paint + helmet', canBuy: false },
    { id: 'sub_warlord', cad: 1999, name: 'WARLORD', color: '#7d5ca3', perks: '2,500⚓ daily · +75% rank XP · paint, helmet, uniform', canBuy: false },
    { id: 'sub_legend', cad: 2999, name: 'LEGEND', color: '#c3cad3', perks: '4,000⚓ daily · +100% rank XP · monthly set · early access', canBuy: false },
    { id: 'sub_champion', cad: 4999, name: 'CHAMPION', color: '#d6a72c', perks: '7,000⚓ daily · +150% rank XP · Gold Pass · 24 Karat Gold', canBuy: false },
  ],

  // ---- Ranks ----
  ranks: {
    up: {
      name: 'Rank Up Now', text: 'Skip to your next rank instantly.', canBuy: false,
      steps: [{ id: 'rank_up_2_5', cad: 99, label: 'Ranks 2–5' }, { id: 'rank_up_6_9', cad: 299, label: '6–9' }, { id: 'rank_up_10_12', cad: 499, label: '10–12' }],
    },
    fast: { id: 'rank_fast_track_lieutenant', cad: 499, name: 'Fast-Track to Lieutenant', text: 'Jump straight to Lieutenant and its +10% Credits.', canBuy: false },
  },

  // ---- Premium items ---- PLACEHOLDER: the five previews are coloured panels standing in for real screenshots, and
  // the items themselves are not built yet. `bar` is the stripe on the card; the first shot is the big one.
  items: [
    { id: 'prem_prismatic_scopes', cad: 199, name: 'Prismatic Scopes', text: 'A slow rainbow wave reticle for every sight.', canBuy: false,
      bar: 'linear-gradient(90deg,#ef4444,#f59e0b,#eab308,#22c55e,#3b82f6,#a855f7)',
      shots: [
        { cap: 'Rainbow wave through a holographic sight', bg: 'linear-gradient(135deg,#1e3a5f,#ef4444 30%,#eab308 50%,#22c55e 65%,#3b82f6 80%,#a855f7)' },
        { cap: 'Combat sight at sunset', bg: 'linear-gradient(135deg,#7a2f14,#f59e0b)' },
        { cap: 'Sniper scope, 12x', bg: 'linear-gradient(135deg,#0f2f4a,#22c55e)' },
        { cap: 'Night + NVGs', bg: 'linear-gradient(135deg,#052e16,#3b82f6)' },
        { cap: 'Reflex on a pistol', bg: 'linear-gradient(135deg,#3b0764,#a855f7)' },
      ] },
    { id: 'prem_durable_parachutes', cad: 299, name: 'Durable Parachutes', text: 'Your canopy can never tear or break.', canBuy: false,
      bar: '#9ca3af',
      shots: [
        { cap: 'Drop over an island under fire', bg: 'linear-gradient(180deg,#60a5fa,#1e3a5f 70%,#14532d)' },
        { cap: 'Bullet holes, still flying', bg: 'linear-gradient(135deg,#334155,#94a3b8)' },
        { cap: 'Jump from a transport', bg: 'linear-gradient(135deg,#1f2937,#6b7280)' },
        { cap: 'Flak bursts nearby', bg: 'linear-gradient(135deg,#451a03,#f97316)' },
        { cap: 'Safe landing on deck', bg: 'linear-gradient(135deg,#0f172a,#38bdf8)' },
      ] },
    { id: 'prem_more_guns', cad: 499, name: 'More Guns', text: 'Adds 4 extra machine gun turrets to every ship you command.', canBuy: false,
      bar: '#dc2626',
      shots: [
        { cap: '4 extra turrets blazing on a Battlecruiser', bg: 'linear-gradient(135deg,#1f2937,#dc2626 60%,#f59e0b)' },
        { cap: 'Patrol boat, armed to the teeth', bg: 'linear-gradient(135deg,#0f2f4a,#64748b)' },
        { cap: 'Shredding an attack helicopter', bg: 'linear-gradient(135deg,#1e293b,#f97316)' },
        { cap: 'Carrier deck defenses', bg: 'linear-gradient(135deg,#0b1220,#94a3b8)' },
        { cap: 'Night tracers from every side', bg: 'linear-gradient(135deg,#020617,#facc15)' },
      ] },
    { id: 'prem_flamethrower', cad: 399, name: 'Flamethrower', text: 'A realistic napalm flamer for close and mid range. Sticks, burns, clears rooms.', canBuy: false,
      bar: 'linear-gradient(90deg,#7c2d12,#f97316,#facc15)',
      shots: [
        { cap: 'Napalm stream clearing a ship corridor', bg: 'linear-gradient(135deg,#1c1917,#ea580c 55%,#facc15)' },
        { cap: 'Burning deck, area denied', bg: 'linear-gradient(135deg,#292524,#f97316)' },
        { cap: 'Pilot light at night', bg: 'radial-gradient(circle at 60% 60%,#fbbf24,#020617 55%)' },
        { cap: 'Backpack tanks up close', bg: 'linear-gradient(135deg,#1f2937,#6b7280)' },
        { cap: 'Island bunker, smoked out', bg: 'linear-gradient(135deg,#14532d,#ea580c)' },
      ] },
    { id: 'prem_quad_nvgs', cad: 99, name: 'Quad NVGs', text: 'Panoramic white-phosphor night vision.', canBuy: false,
      bar: '#22c55e',
      shots: [
        { cap: 'Panoramic white-phosphor view', bg: 'radial-gradient(ellipse at 50% 50%,#e5e7eb,#6b7280 55%,#111827)' },
        { cap: 'Quad tubes on the helmet', bg: 'linear-gradient(135deg,#111827,#4b5563)' },
        { cap: 'Night deck assault', bg: 'linear-gradient(135deg,#0b1220,#d1d5db)' },
        { cap: 'Tracers at night', bg: 'linear-gradient(135deg,#020617,#f59e0b)' },
        { cap: 'Binocular vs Quad', bg: 'linear-gradient(90deg,#14532d 50%,#9ca3af 50%)' },
      ] },
  ],

  // ---- Sales & events ---- PLACEHOLDER: the list and its percentages are the design's plan; no sale is set up.
  sales: {
    title: 'SALES & EVENTS',
    text: "We run sales throughout the year, with bonus Credits, discounted bundles, and limited-time deals during holidays and special events. Keep an eye on this page (and the banner at the top) so you don't miss them.",
    events: [{ n: 'Black Friday', off: 10 }, { n: 'Cyber Monday', off: 10 }, { n: 'Christmas', off: 25 }, { n: "New Year's", off: 15 }, { n: 'Easter', off: 15 }, { n: 'Summer Sale', off: 10 }, { n: 'Halloween', off: 15 }, { n: 'Steel Tide Anniversary', off: 25 }],
    note: 'Discounts apply to real-money items in this shop while the event is running. Exact dates are shown in the banner.',
  },
  // PLACEHOLDER: the advent calendar is drawn but its doors do not open yet. `rows` is the tree from the top down
  // (the last two rows are the trunk); the star on top is door 25.
  advent: {
    title: 'HOLIDAY ADVENT CALENDAR', canClaim: false,
    text: 'Sign in to this shop every day from December 1–25 to open a door: free Credits from 500⚓ a day, growing into exclusive holiday skins. Day 25: a free 1-week Champion trial. No credit card needed.',
    small: 'Free for everyone · Only claimable here in the web shop',
    star: 25, rows: [[23, 24], [20, 21, 22], [16, 17, 18, 19], [11, 12, 13, 14, 15], [5, 6, 7, 8, 9, 10], [1, 2], [3, 4]], trunkRows: 2,
  },

  // The early-visitor gift: the server decides the amount and whether it is open (EARLY_CLAIM_UNTIL); this is only the wording.
  early: { text: "pssst... you're early... here's $5 in store credit, enjoy", button: 'Claim $5', canClaim: false },

  // ---- Footer ---- PLACEHOLDER: the three links go to the game's page about the store, accounts and privacy until
  // the shop has pages of its own. "Restore purchases" opens the sign-in panel: purchases are kept with the account.
  footer: {
    lines: ['Real-money items only', 'Spend Credits in-game in the Hangar', 'Payments by Stripe', 'Prices in CAD', "Purchases may need a parent's permission"],
    links: [{ label: 'Terms & Conditions', href: '/steel-tide/store.html' }, { label: 'Refunds & support', href: '/steel-tide/store.html' }, { label: 'Restore purchases', act: 'account' }, { label: 'Privacy', href: '/steel-tide/store.html' }],
  },
};
