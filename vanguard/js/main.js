// VANGUARD: boot, loading screen, main loop.
import * as THREE from 'three/webgpu';
import { color, screenUV } from 'three/tsl';
import { params, VERSION, PRESETS } from './core/config.js';
import { Gfx } from './gfx/renderer.js';
import { Sky } from './gfx/sky.js';
import { Textures } from './gfx/textures.js';
import { buildCity, SIDEWALK } from './world/city.js';
import { Outland } from './world/outland.js';
import { Made } from './world/made.js';
import { Locals } from './sim/locals.js';
import { Penthouse } from './world/penthouse.js';
import { makeRng } from './core/rng.js';
import { Debug } from './core/debug.js';
import { Input } from './core/input.js';
import { EventLog } from './core/events.js';
import { Solids, solidsFromBuildings } from './sim/solids.js';
import { ContactShadows } from './gfx/contact.js';
import { Goods } from './sim/goods.js';
import { Collapse } from './sim/collapse.js';
import { Intro } from './sim/intro.js';
import { WallHoles } from './gfx/wallholes.js';
import { Shops } from './sim/shopsim.js';
import { planShops } from './world/shops.js';
import { loadRooms, roomPicture } from './gfx/shopmat.js';
import { Player, ChaseCamera } from './sim/player.js';
import { Hero } from './sim/hero.js';
import { Physics, Debris } from './sim/physics.js';
import { Particles } from './gfx/particles.js';
import { Destruction } from './sim/destruction.js';
import { People } from './gfx/people.js';
import { Crowd } from './sim/crowd.js';
import { Ragdolls } from './sim/ragdoll.js';
import { Powers } from './sim/powers.js';
import { Guard } from './sim/guard.js';
import { Bigs } from './sim/bigs.js';
import { Family } from './sim/family.js';
import { Conductor } from './sim/conductor.js';
import { Rewards } from './sim/rewards.js';
import { SponsorWorld } from './sim/sponsorworld.js';
import { Staff } from './sim/staff.js';
import { GuardRoll } from './sim/guardroll.js';
import { Loyal } from './sim/loyal.js';
import { Slots } from './sim/slots.js';
import { SITE, under } from './world/northland.js';
import { SiloSite } from './world/silo.js';
import { Silo } from './sim/silo.js';
import { Siege } from './sim/siege.js';
import { Amends } from './sim/amends.js'; import { Calm } from './sim/calm.js'; import { Mine } from './sim/mine.js'; import { Ahead } from './sim/ahead.js';
import { Cameras } from './sim/cameras.js';
import { AdQuads } from './gfx/adquads.js';
import { Helmets } from './gfx/helmets.js';
import { Keeper } from './core/keeper.js';
import { Background } from './gfx/background.js';
import { Statue } from './gfx/statue.js';
import { SlamRing } from './gfx/slamring.js';
import { Decor } from './sim/decor.js';
import { Fort } from './sim/fort.js';
import { Cape } from './gfx/cape.js';
import { SunThrow } from './sim/sunthrow.js';
import { Snipers } from './sim/snipers.js';
import { Railway } from './world/railway.js';
import { Reputation } from './sim/reputation.js';
import { Fx } from './gfx/fx.js';
import { Decals, DECAL } from './gfx/decals.js';
import { Hud } from './ui/hud.js';
import { Talk } from './sim/talk.js';
import { Lines } from './sim/lines.js';
import { Crimes } from './sim/crimes.js';
import { wetUniforms } from './gfx/wet.js';
import { Progress } from './sim/progress.js';
import { Wardrobe } from './gfx/suits.js';
import { Perks } from './sim/perks.js';
import { Skills } from './sim/skills.js';
import { Gear } from './sim/gear.js';
import { Trails } from './sim/trails.js';
import { Paths } from './sim/paths.js';
import { Trial } from './sim/trial.js';
import { PhotoMode } from './ui/photomode.js';
import { Plumes } from './gfx/plumes.js';
import { Beat } from './sim/beat.js';
import { Home } from './sim/home.js';
import { Mods } from './sim/mods.js';
import { Stores } from './sim/stores.js';
import { Stadium } from './sim/stadium.js';
import { Handhelds } from './gfx/handheld.js';
import { Arsenal } from './gfx/arsenal.js';
import { Appearances } from './sim/appearances.js';
import { Broadcast } from './sim/broadcast.js';
import { Weather } from './gfx/weather.js';
import { Daytime } from './gfx/daytime.js';
import { NightLights } from './gfx/nightlight.js';
import { Rival } from './sim/rival.js';
import { Saga } from './sim/saga.js';
import { Streets } from './sim/streets.js';
import { Custody } from './sim/custody.js';
import { Troubles } from './sim/troubles.js';
import { Forces } from './sim/forces.js';
import { Airliners, parkedSolids } from './sim/airliner.js';
import { Missions } from './sim/missions.js';
import { Vehicles } from './gfx/vehicles.js';
import { Traffic } from './sim/traffic.js';
import { Props } from './gfx/props.js';
import { Hits } from './sim/hits.js';
import { HitView } from './ui/hitview.js';
import { PropSim } from './sim/propsim.js';
import { GameAudio } from './audio/audio.js';
import { Escalation } from './sim/escalation.js';
import { Menu } from './ui/menu.js';
import { Land, WATER_Y } from './world/land.js';
import { Water } from './sim/water.js';
import { Rafts } from './sim/rafts.js';
import { News } from './sim/news.js';
import { Phone } from './phone/phone.js';
import { Snapshots } from './phone/snapshots.js';
import { placeName, setRegions } from './world/names.js';
import { settings } from './core/settings.js';
import { uniform, texture, uv } from 'three/tsl';

const vg = window.__vg = { ready: false, progress: 0, error: null, version: VERSION, t: [] };
const mark = n => vg.t.push([n, Math.round(performance.now())]);          /* how long each part of loading took */

const el = id => document.getElementById(id);
// Loading files is the first part of the bar, building the shaders on the graphics card the rest: that part is the longer one.
const FILES = 0.58, WARM_LIMIT = 75;
const TIPS = ['Hold Shift while flying to go much faster.', 'Press O to call your guards to fly with you. Hold it for their orders.', 'Press J to take out your gear. Hold it for the gear wheel.', 'The city remembers what you do: people cheer a hero and run from a tyrant.', 'Buildings can be brought down, and the city does not forget it.', 'Your game is saved by itself every few minutes.', 'Look at your phone to see what the city says about you.'];
{ const tip = document.getElementById('load-tip'); if (tip) { let i = Math.floor(Math.random() * TIPS.length); const next = () => { tip.textContent = 'Tip: ' + TIPS[i++ % TIPS.length]; }; next(); const iv = setInterval(() => { if (window.__vg?.ready) clearInterval(iv); else next(); }, 4500); } }
function progress(p, what) { bar(p * FILES, what); }
function bar(p, what) {
  vg.progress = p;
  el('load-fill').style.width = Math.round(p * 100) + '%';
  el('load-pct').textContent = Math.round(p * 100) + '%';
  if (what) el('load-what').textContent = what;
}
function fail(e) {
  console.error(e);
  vg.error = String(e && e.stack || e);
  const box = document.querySelector('.load-box');
  const pre = document.createElement('div'); pre.className = 'load-error'; pre.textContent = vg.error;
  box.appendChild(pre);
}

class App {
  constructor() {
    this.time = 0;
    this.frame = 0;
    this.paused = false;
    this.frozen = false;      // debug: the loop does not advance by itself
    this.fps = 0;
    this._last = 0;
    this._acc = 0;
    this._fpsT = 0; this._fpsN = 0;
  }

  async init() {
    progress(0.02, 'Starting the renderer');
    const gfx = this.gfx = new Gfx(el('view'));
    await gfx.init(params.preset || settings.quality || 'high');
    mark('renderer'); progress(0.1, 'Loading the sky');
    this.sky = new Sky(gfx);
    await this.sky.load(null, gfx.presetName);
    this.sky.build();
    mark('sky'); progress(0.2, 'Building the test scene');
    await this._testScene(); mark('city built');
    this.log = new EventLog();
    this.log.clock = () => this.time;
    this.input = new Input(el('view'));
    this.solids = solidsFromBuildings(this.buildings);
    this.shops.addSolids(this.solids);
    for (const h of this.city.houses || []) this.solids.addRoof(h);
    this.penthouse = new Penthouse(this);          // picks its tower and puts down what one can bump into; the rest in build()
    for (const b of this.city.blocks) if (!b.common) this.solids.addPad(b.x0, b.z0, b.x1, b.z1, 0.15); else for (const [x0, z0, x1, z1] of [[b.x0, b.z0, b.x1, b.z0 + SIDEWALK], [b.x0, b.z1 - SIDEWALK, b.x1, b.z1], [b.x0, b.z0, b.x0 + SIDEWALK, b.z1], [b.x1 - SIDEWALK, b.z0, b.x1, b.z1]]) this.solids.addPad(x0, z0, x1, z1, 0.15);
    { const r = this.land.promRect; this.solids.addPad(r.x0, r.z0, r.x1, r.z1, r.h); }
    // outside the street grid the ground is the terrain; over the bay it is the water surface (he can stand ankle-deep)
    this.solids.terrain = (x, z) => x > SITE.dig.x0 && x < SITE.dig.x1 && under(x, z) ? SITE.floor : this.solids.sub ? Math.min(this.land.meshAt(x, z), this.land.heightAt(x, z)) : Math.max(WATER_Y - 0.15, this.land.meshAt(x, z));          /* sub: whoever asks is in the water and wants the bed (sim/water.js) */
    this.outland.addSolids(this.solids); this.railway.addSolids(this.solids); { const b = this.city.bounds; this.solids.flat = [b.x0, b.z0, b.x1, b.z1]; } this.districtMix = (x, z) => this.outland.mix(x, z); this.landUse = (x, z) => this.outland.use(x, z);
    mark('solids'); progress(0.56, 'Starting physics');
    this.env.solids = this.solids;
    this.physics = await new Physics().init(this);
    parkedSolids(this); { const b = this.city.bounds, P = this.outland.park; this.physics.addCity(this.solids, (x, z, r) => x + r > b.x1 || x - r < b.x0 - 1500 || z + r > b.z1 || z - r < b.z0 || (x + r > P.x0 && x - r < P.x1 && z + r > P.z0 && z - r < P.z1)); }
    this.debris = new Debris(this, this.physics, gfx.preset.debris);
    this.goods = new Goods(this, this.physics);
    this.particles = new Particles(this.env, gfx.preset.particles);
    this.destruction = new Destruction(this);
    this.decals = new Decals(this.env, gfx.presetName === 'low' ? 250 : 600);
    this.player = new Player(this);
    this.cam = new ChaseCamera(this);
    this.cam.target.copy(this.player.pos);
    mark('physics'); progress(0.58, 'Waking Vanguard');
    this.hero = new Hero(this);
    /* him, the cars, the trees and the people come at the same time: each waits for its own files only */
    const part = [0, 0, 0, 0], tell = (i, p) => { part[i] = p; progress(0.58 + 0.4 * (part[0] + part[1] + part[2] + part[3]) / 4, 'Gathering the people, the cars and the trees'); };
    const heroReady = this.hero.load({ model: 'hero/vanguard.glb', anims: ['hero/anims_hero.glb', 'people/anims_male.glb'] }).then(() => tell(0, 1));
    this.vehicles = new Vehicles(this.env, gfx.preset.traffic + 40 + ({ low: 140, medium: 300, high: 560, ultra: 800 }[gfx.presetName] || 400));
    const carsReady = this.vehicles.load(p => tell(1, p));
    this.propGfx = new Props(this.env); this.propGfx.renderer = this.gfx.renderer;
    const treesReady = this.propGfx.load(p => tell(2, p));
    this.people = new People(this.env, gfx.preset.crowd + 80);
    const crowdReady = this.people.load(p => tell(3, p));
    await Promise.all([heroReady, carsReady, treesReady, crowdReady]);
    mark('people'); this.crowd = new Crowd(this, this.people, makeRng(params.seed + 7)); this.locals = new Locals(this);
    this.crowd.populate(gfx.preset.crowd);
    this.ragdolls = new Ragdolls(this, this.people, this.physics, gfx.presetName === 'low' ? 8 : 14);
    this.ragdolls.onRest = id => { const ag = this.crowd.byPerson.get(id); if (ag && ag.dead && !ag.burned) this.decals.add(DECAL.BLOOD, this.people.px[id] + (Math.random() - 0.5) * 0.3, this.people.pz[id] + (Math.random() - 0.5) * 0.3, 0.55 + Math.random() * 0.35, 0.9); };
    this.ragdolls.shops = this.shops;
    this.ragdolls.onImpact = (id, sev, H) => { const ag = this.crowd.byPerson.get(id); if (ag) this.crowd.landed(ag, sev, H); };
    this.ragdolls.onHang = (id, g) => { const ag = this.crowd.byPerson.get(id); if (!ag) return; ag.hang = !!g; if (g) { this.audio?.scream(ag.x, ag.y + 1, ag.z, ag); if (Math.hypot(ag.x - this.player.pos.x, ag.z - this.player.pos.z) < 160) this.hud?.toast('Hanging from a ledge', 'Somebody caught the edge of a roof. Fly to them slowly and grab them.'); } else this.audio?.scream(ag.x, ag.y + 1, ag.z, ag); };
    this.ragdolls.onEvict = id => { const ag = this.crowd.byPerson.get(id); if (ag) this.crowd.remove(ag); };
    this.traffic = new Traffic(this, this.vehicles, makeRng(params.seed + 19));
    this.traffic.populate();
    this.collapse = new Collapse(this);
    this.props = new PropSim(this, this.propGfx).populate(makeRng(params.seed + 23)); this.penthouse.build(); this.penthouse.down.build().catch(e => console.error('lower floor', e));
    this.rep = new Reputation(this);
    this.fx = new Fx(this.env);
    this.hits = new Hits(this); this.hitView = new HitView(this); this.powers = new Powers(this); this.guard = new Guard(this); this.skills = null;
    this.lines = new Lines(this);
    this.rep.on(ev => this.lines.noteEvent(ev));
    this.calm = new Calm(this); this.hud = new Hud(this, el('hud')); this.ahead = new Ahead(this);
    this.crimes = new Crimes(this); this.troubles = new Troubles(this); this.bigs = new Bigs(this); this.custody = new Custody(this); this.streets = new Streets(this); this.weather = new Weather(this); if (params.rain) this.weather.now(params.rain); this.daytime = new Daytime(this); if (params.hour !== null) this.daytime.set(params.hour); this.nightlights = new NightLights(this); this.rival = await new Rival(this).load();
    this.audio = new GameAudio(this);
    this.escalation = new Escalation(this); this.forces = new Forces(this);
    this.news = new News(this);
    this.news.on(item => this.hud.headline(item)); this.broadcast = new Broadcast(this);
    this.seed = params.seed;
    if (!this.placeName) this.placeName = placeName;
    this.missions = new Missions(this); this.airliners = new Airliners(this); this.water = new Water(this); this.rafts = new Rafts(this);
    this.phone = new Phone(this);
    this.beat = new Beat(this); this.handhelds = new Handhelds(this); this.arsenal = new Arsenal(this); this.plumes = new Plumes(this, this.outland.places.smoke); this.snaps = new Snapshots(this); this.appearances = new Appearances(this);
    this.mods = new Mods(this); this.perks = new Perks(this); this.paths = new Paths(this); this.trial = new Trial(this); this.skills = new Skills(this); this.gear = new Gear(this); this.trails = new Trails(this); this.stores = new Stores(this); this.stadium = this.bowl ? new Stadium(this) : null; this.saga = new Saga(this); this.sponsorWorld = new SponsorWorld(this); this.staff = new Staff(this); this.guardroll = new GuardRoll(this); this.loyal = new Loyal(this); this.cameras = new Cameras(this); this.siloSite = new SiloSite(this); this.silo = new Silo(this); this.silo.load(this.siloSaved); this.siege = new Siege(this); this.siege.load(this.siegeSaved); this.amends = new Amends(this); this.amends.load(this.amendsSaved); this.adquads = new AdQuads(this); this.helmets = new Helmets(this); this.statue = new Statue(this); this.slamRing = new SlamRing(this); this.decor = new Decor(this); this.mine = new Mine(this); this.decor.addPlace('home', 'Penthouse', (x, y, z) => this.penthouse.inside(x, y, z) || this.penthouse.onTerrace(x, y, z)); if (this.progress?.decorSaved) this.decor.load(this.progress.decorSaved); this.fort = new Fort(this); if (this.progress?.fortSaved) this.fort.load(this.progress.fortSaved); this.snipers = new Snipers(this); this.family = new Family(this); this.conductor = new Conductor(this); this.sun = new SunThrow(this); this.rewards = new Rewards(this); this.cape = new Cape(this); this.progress = new Progress(this); this.skills.load(this.progress.skSaved); this.progress._apply(); this.wardrobe = await new Wardrobe(this).load(); if (this.progress.suit !== 'standard') await this.wardrobe.wear(this.progress.suit);
    this.talk = new Talk(this); this.photo = new PhotoMode(this); this.menu = new Menu(this, el('overlay')); this.home = new Home(this).build();
    this.intro = new Intro(this); if (params.intro || (!params.auto && !params.nolock && !params.debug && !params.spot)) this.intro.place(); if (params.intro) this.intro.begin();
    this.slots = new Slots(this); this.slots.resume(); this.slots.ready.then(() => { if (this.menu.screen === 'title') this.menu.show('title'); });
    if (!params.auto && !params.nolock && !params.debug) this.menu.title();
    this.player.on('land', e => {
      this.hero.once(e.impact > 25 ? 'land_impact' : 'land_soft'); this.cam.addShake(Math.min(1.2, e.impact / 80));
      if (e.impact > 6) this.audio.impact(e.x, e.y, e.z, Math.min(2.5, e.impact / 45));
      if (e.impact > 1 && e.impact <= 25) { const wet = this.weather?.wet > 0.3; this.particles.dustBurst(e.x, e.y + 0.05, e.z, 0, 1, 0, 0.22 + Math.min(0.5, e.impact / 40), wet ? [0.75, 0.8, 0.86] : [0.55, 0.53, 0.5], wet ? 9 : 5); }          /* a small puff, or a splash on a wet roof */
      if (e.impact > 25) this.destruction.groundHit(e.x, e.y, e.z, Math.min(2.2, e.impact / 70));
      if (e.slam) { if (e.big) { this.powers.shockwave(e.x, e.y, e.z, this.progress.k.shock * (this.skills.slamPow || 1)); this.skills.slamPow = this.skills.pound = 0; } else this.powers.stomp(e.x, e.y, e.z); }
    });
    this.player.on('takeoff', () => { this.hero.once('takeoff'); const p = this.player.pos; this.audio.whoosh(p.x, p.y, p.z, 1); });
    this.player.on('smash', e => {
      this.cam.addShake(0.8);
      this.audio.impact(e.x, e.y, e.z, 1.6); this.audio.glass(e.x, e.y + 1, e.z, 1.3);
      const v = this.player.vel;
      this.destruction.wallHit(e.box, e.x, e.y + 0.6, e.z, e.exit ? -e.nx : e.nx, 0, e.exit ? -e.nz : e.nz, { radius: 2.6, depth: 1.2, shatter: 7.5, vel: { x: v.x, y: v.y, z: v.z }, outward: e.exit, by: this.rep.pushed ? 'rival' : undefined, light: this.rep.pushed });
      if (!e.exit) this.rep.report({ type: 'property', x: e.x, y: e.y, z: e.z, method: 'ram', detail: { what: 'building', speed: Math.round(e.speed) } });
    });
    this.player.on('bump', e => {
      if (e.box?.ref?.type === 'siege') { if (e.speed > 25) this.siege.strike(true, e.speed); return; }
      if (e.box?.ref?.type === 'bunker') { this.silo?.strike(e.box.ref, e.speed > 70 ? 3 : e.speed > 25 ? 2 : 0); return; }
      if (e.box && e.speed > 14 && this.mine?.bump(e)) { this.cam.addShake(Math.min(0.8, e.speed / 80)); this.audio.impact(e.x, e.y, e.z, Math.min(1.8, e.speed / 45)); return; }
      if (e.box && e.speed > 14) this.destruction.wallHit(e.box, e.x, e.y + 0.6, e.z, e.nx, 0, e.nz, { radius: 0.9, depth: Math.min(0.3, e.speed * 0.012), shatter: Math.min(4, e.speed * 0.2), debris: 0.4 });
    });
    this.player.on('sonicBoom', () => { this.cam.addShake(0.7); const p = this.player.pos; this.gfx.clouds?.punch?.(p.x, p.y, p.z, 150); this.audio.boom(p.x, p.y, p.z); if (p.altitude < 70) this.props.blast(p.x, 0, p.z, 26, 0.55, { by: 'hero', breaks: false }); this.crowd.alarm(p.x, p.z, p.altitude < 120 ? 90 : 0, 1); });
    this.debug = vg.debug = new Debug(this);
    vg.spot = n => this.debug.spot(n);
    vg.cam = (...a) => this.debug.cam(...a);
    vg.guardsTest = async ranks => { if (!this.guards) this.guards = new (await import('./sim/guards.js')).Guards(this); for (const r of ranks) await this.guards.add(r); return this.guards.list; };          /* his guards, while they are being made: not in the game yet */
    if (params.spot) this.debug.spot(params.spot);
    addEventListener('resize', () => gfx.resize());
    mark('game set up'); progress(1, 'Preparing the graphics');
  }

  async _testScene() {
    const { scene, camera, sun } = this.gfx;
    const tex = this.tex = new Textures(this.gfx);
    mark('start of city'); await tex.loadSets(['asphalt', 'asphalt_aerial', 'concrete', 'concrete_panel', 'cladding', 'brick', 'granite', 'roof', 'sidewalk', 'grass', 'terrain', 'plaza', 'metal'], p => progress(0.2 + p * 0.35, 'Loading surfaces'));
    mark('surfaces'); const sunIrradiance = uniform(new THREE.Color().copy(sun.color).multiplyScalar(sun.intensity));
    const skyAmbient = uniform(new THREE.Color().setRGB(...this.sky.meta.skyAverage));
    const env = this.env = { gfx: this.gfx, sky: this.sky, tex, sunIrradiance, skyAmbient, ...Daytime.uniforms(), ...wetUniforms() };
    const rng = makeRng(params.seed);
    const city = this.city = buildCity(env, rng, makeRng(params.seed + 57)); setRegions(city);
    const B = this.buildings = city.buildings;
    this.units = planShops(city, makeRng(params.seed + 31));
    const rooms = await loadRooms(); env.lampK = this.lampK = uniform(1); { const pic = roomPicture(rooms); env.picture = (...a) => pic(...a); }
    city.ground.build(scene);
    const land = this.land = new Land(env, city);
    land.build(scene);
    const rs = tex.set('roof');
    const roofMat = new THREE.MeshStandardNodeMaterial();
    roofMat.colorNode = texture(rs.c, uv().mul(0.25));
    roofMat.roughnessNode = texture(rs.arm, uv().mul(0.25)).g;
    this.made = new Made(this); this.outland = new Outland(this, makeRng(params.seed + 77)).build(scene); this.railway = new Railway(this); this.railway.build(scene);
    B.build(scene, roofMat);
    B.buildStructure(scene);
    this.holes = new WallHoles(scene, tex.noise);
    this.contact = new ContactShadows(scene);
    this.shops = new Shops(this, this.units).build(scene, env, rooms);
    camera.position.set(0, 1.7, 30);
    camera.lookAt(10, 20, -100);
  }

  // A soft dark patch on whatever is below him, wider and fainter the higher he is: how far up he is, at a glance.
  // the clouds: what the weather does to them, and what he does to them on his way through
  _air(dt) {
    const C = this.gfx.clouds; if (!C?.on) { this.mistIn = 0; return; } const p = this.player.pos, v = this.player.vel, A = this.gfx.air || (this.gfx.air = {}); this.gfx.sky3 = this.env; A.rain = this.weather.rain; A.flash = this.weather.light || 0;
    const c = this.gfx.camera.position, d = C.at(c.x, c.y, c.z); this.mistIn = (this.mistIn || 0) + (d - (this.mistIn || 0)) * Math.min(1, dt * 6); const sp = v.length(); if (sp > 25 && p.y > 500 && p.y < 900) { const L = this._lastPuff || (this._lastPuff = p.clone().setY(-999)), r = Math.min(46, 13 + sp * 0.11); if (L.distanceTo(p) > r * 0.95) { L.copy(p); C.punch(p.x + v.x * 0.05, p.y + v.y * 0.05, p.z + v.z * 0.05, r); } }
  }

  _heightShadow() {
    const p = this.player.view, S = this.solids; let q = this.hShadow;
    if (!q) { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.45, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      q = this.hShadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false })); q.renderOrder = 30; q.frustumCulled = false; q.name = 'heightShadow'; this.gfx.scene.add(q); }
    if (this.titleMode || p.y > 400 || this.penthouse?.inside(p.x, p.y + 0.5, p.z) || this.siloSite?.inside(p.x, p.y + 0.5, p.z) || this.shops?.roomAt?.(p.x, p.y + 0.5, p.z)) { q.visible = false; return; } const r = this._hs || (this._hs = {});
    let y = S.groundAt(p.x, p.z); const hit = S.raycast(p.x, p.y + 0.6, p.z, 0, -1, 0, 90, r); if (hit && !hit.ground && hit.y > y) y = hit.y; const ry = S.roofAt(p.x, p.z); if (ry !== null && ry > y && ry < p.y + 0.6) y = ry;
    for (const t of [this.traffic?.topAt(p.x, p.z, p.y + 0.3), this.props?.topAt(p.x, p.z, p.y + 0.3)]) if (t !== null && t !== undefined && t > y && t < p.y + 0.6) y = t;
    const h = Math.max(0, p.y - y); if (h > 80) { q.visible = false; return; } const k = Math.min(1, h / 40), w = 0.42 + h * 0.05;
    q.visible = true; q.position.set(p.x, y + 0.04, p.z); q.scale.set(w, 1, w * 0.82); q.rotation.y = this.player.yaw; q.material.opacity = (0.6 - 0.38 * k) * (1 - 0.3 * (this.env?.nightU?.value || 0));
  }

  step(dt) {
    this.time += dt;
    this.frame++; this.airliners.keep();
    this.railway.step(dt); this.guard.step(dt, this.input); this.skills.run(dt); this.skills.step(dt, this.input);
    this.stores.keys(this.input); this.stadium?.keys(this.input); this.staff.keys(this.input); this.fort.keys(this.input); this.silo?.keys(this.input); this.amends?.keys(this.input); this.penthouse.down.step(dt); this.home.step(dt, this.input); this.intro.step(dt); this.gear.step(dt, this.input); this.guardroll.keys(dt, this.input); this.crowd.mine = true; this.powers.step(dt, this.input); this.crowd.mine = false;
    this.rep.update(dt);
    this.talk.keys(this.input); if (this.input.pressed('speak')) { this.lines.speak(); this.skills.spoke(); }
    if (this.input.pressed('later')) this.daytime.later();
    if (this.input.pressed('weather')) this.weather.toggle();
    if (this.helmets.ready && this.input.pressed('helmet') && !this.phone?.isOpen) try { this.helmets.toggle(); } catch (e) { console.error(e); }
    if (this.input.pressed('mute')) this.phone.mute();
    if (this.input.pressed('phone')) this.phone.toggle();
    if (this.input.pressed('map')) this.phone.toggle(this.phone.isOpen && !this.phone.os.front && this.phone.ui.tab === 'map' ? null : 'map');
    if (!this._ts && this.audio?.around) { this._ts = true; this.audio.around.sources.push((W, cp) => this.troubles.sounds(W, cp)); }
    if (this.input.pressed('photo')) this.photo.open();
    this.ahead.step(dt); this.beat.step(dt); this.mods.step(dt); this.perks.step(dt); this.staff.step(dt); this.guardroll.step(dt); this.loyal.step(dt); this.slots.step(dt); this.cameras.step(dt); this.silo?.step(dt); this.siege?.step(dt); this.amends?.step(dt); this.stores.step(dt); this.stadium?.step(dt); this.locals.step(dt); this.made.step(dt); this.outland.north.update(dt, this.gfx.camera.position); this.helmets.step(dt); this.slamRing.step(dt); this.decor.step(dt); this.fort.step(dt); this.mine.step(dt); this.sponsorWorld.step(dt); if (!this._stOff) try { this.statue.step(dt); } catch (e) { this._stOff = true; console.error(e); } this.progress.step(dt); this.streets.step(dt); this.crimes.step(dt); this.bigs.step(dt); this.snipers.step(); this.family.step(dt); this.conductor.step(dt); this.rewards.step(dt); this.sun.step(dt); this.custody.step(dt);
    this.talk.step(dt); this.missions.step(); this.rival.step(dt, this.input); if (this.guards) this.guards.step(dt); else if ((this.fort?.here || this.guardroll.outside.length) && !this._gl) this._gl = import('./sim/guards.js').then(m => { this.guards = new m.Guards(this); }); this.saga.step(dt, this.input); this.appearances.step(dt, this.input);
    this.escalation.step(dt);
    this.news.update(dt); this.broadcast.update(dt);
    this.traffic.step(dt); this.bigs.late(); this.forces.step(dt);
    this.props.step(dt);
    this.physics.step(this.player);
    this.ragdolls.update(dt);
    this.goods.update(dt); this.debris.update(dt); this.water.step(dt); this.rafts.step(dt);
    this.destruction.update(dt); this.collapse.step(dt); this.airliners.step(dt);
  }

  loop(now) {
    // On very fast screens (over 165 Hz) draw every second refresh: past about 120 fps the extra frames only keep the
    // graphics card at its limit, which adds input delay.
    if (!params.nocap && this._last && now - this._last < 5.6) return;
    const dtMs = Math.min(100, now - (this._last || now));
    this._last = now;
    this.input.poll();
    if (!this.frozen && !this.paused) {
      if (this.slowT > 0) this.slowT -= dtMs / 1000;          /* a moment stretched: something he hit is about to land on somebody */
      this._acc += dtMs / 1000 * (this.slowT > 0 ? 0.3 : this.skills.slowOn > 0 ? 0.33 : 1);
      let n = 0;
      while (this._acc >= 1 / 60 && n < 4) { try { this.step(1 / 60); } catch (e) { this.keeper.note('step', e); } this._acc -= 1 / 60; n++; this.input.clearEdges(); }
      if (n === 4) this._acc = 0;
    }
    this.player.interpolate(this.frozen || this.paused ? 1 : Math.min(1, this._acc * 60));
    let fdt = this.frozen || this.paused ? 0 : dtMs / 1000 * (this.slowT > 0 ? 0.3 : this.skills.slowOn > 0 ? 0.33 : 1); const mine = fdt && this.skills.slowOn > 0 ? dtMs / 1000 : fdt;          /* his own time */
    if (this.frozen && this._pending) {          // debug frame stepping
      for (let i = 0; i < this._pending; i++) this.step(1 / 60);
      fdt = this._pending / 60; this._pending = 0;
    }
    this.bigs.frame(); { const k = this.frozen || this.paused ? 1 : Math.min(1, this._acc * 60); this.airliners.frame(k); this.railway.frame(k); }
    this.hero.update(this.menu.screen === 'suits' || this.photo.on ? dtMs / 1000 : mine, this.player);
    this.rival.interpolate(this.frozen || this.paused ? 1 : Math.min(1, this._acc * 60)); this.rival.frame(fdt); this.crowd.update(fdt);
    this.powers.frame(); this.ahead.frame(); this.skills.frame(fdt); this.gear.frame(fdt); this.trails.frame(fdt);
    this.traffic.frame(fdt, this.frozen || this.paused ? 1 : Math.min(1, this._acc * 60));
    this.crimes.frame(); this.family.frame(); this.conductor.frame(fdt); this.stadium?.frame(fdt); this.rewards.frame(); this.sun.frame(fdt); this.snipers.frame(); this.forces.frame(); this.custody.frame();
    this.decals.clock.value = this.time;
    this.fx.update(fdt);
    this.phone.frame(dtMs / 1000);
    this.hud.update(dtMs / 1000); this.talk.frame(fdt);
    this.audio.update(dtMs / 1000, this.env.gfx.camera);
    this.menu.update(dtMs / 1000);
    if (this.titleMode) {
      // title screen: a slow orbit of the man himself
      const a = now * 0.00007 + 0.6, p = this.player.pos, c = this.gfx.camera;
      c.position.set(p.x + Math.sin(a) * 4.6, p.y + 1.35, p.z + Math.cos(a) * 4.6); c.lookAt(p.x + Math.cos(a) * 1.6, p.y + 1.55, p.z - Math.sin(a) * 1.6);
      this.cameraHeld = true;
    }
    if (!this.titleMode) this.saga.camera(this.gfx.camera); this.menu.camera(this.gfx.camera, dtMs / 1000); this.photo.frame(dtMs / 1000);
    const seat = !this.cameraHeld && this.fort?.throne?.camera(dtMs / 1000, this.input, this.gfx.camera);
    if (!this.cameraHeld && !seat) this.cam.update(dtMs / 1000, this.input, this.player, this.gfx.camera);
    this.water.frame(this.gfx.camera);
    let onPhone = !this.cameraHeld && this.phone.camera(this.gfx.camera);
    if (!this.cameraHeld && this.snaps.selfieOn) { this.snaps.selfieCamera(this.gfx.camera); onPhone = true; }
    this.gfx.camera.updateMatrixWorld();
    // the camera pressed up against him (backed into a wall): do not look out through his head
    this.hero.setLod(this.gfx.camera);
    this.hero.root.visible = this.cameraHeld || onPhone || this.gfx.camera.position.distanceToSquared(this.powers.eyeMid) > 0.55;
    this.arsenal.frame(fdt); this.people.update(fdt, this.gfx.camera, this.gfx.renderer); this.arsenal.draw(); this.handhelds.frame(); this.rafts.frame();
    this.collapse.frame(); this.vehicles.update(this.gfx.camera);
    this.shops.update(fdt, this.gfx.camera); this.penthouse.frame(fdt); this.home.frame(); this.decor.frame2(); this.adquads.frame(); this._heightShadow();
    this.propGfx.update(fdt, this.gfx.camera); this.wallArt?.update(this.gfx.camera);
    this.particles.update(fdt, this.gfx.camera);
    this.buildings.flushDamage(this.gfx.renderer);
    this.siloSite.frame(Math.min(0.1, dtMs / 1000)); this.cameras.frame(); this.hud.markers(this.gfx.camera, onPhone || this.titleMode); this.hud._stareMark(this.gfx.camera);
    this.worstMs = Math.max(this.worstMs || 0, dtMs);
    this.weather.frame(fdt); this.daytime.frame(fdt); this.silo?.lights(); this.sky.update(); this.nightlights.frame();
    const undo = this.warming ? this.snaps.openAll() : null, unseen = undo ? null : this.snaps.trickle(dtMs);
    this.cape.frame(this.menu.screen === 'suits' || this.photo.on ? dtMs / 1000 : mine);          /* last of all: the cape is sewn to the pose that is about to be drawn */
    this._air(fdt); unseen?.(); this.gfx.render(dtMs);
    undo?.();
    this.photo.after(); this.slots.after(); this.hitView.frame();
    this.background?.step(dtMs / 1000); this.snaps.frame();                     // after the main picture: before it, the engine rebuilds its shadow shaders
    this.vehicles.endFrame(); this.propGfx.endFrame();
    this._fpsN++; this._fpsT += dtMs;
    this._fpsW = Math.max(this._fpsW || 0, dtMs);
    if (this._fpsT >= 500) { this.fps = this._fpsN * 1000 / this._fpsT; if (this._fpsEl) this._fpsEl.textContent = `${Math.round(this.fps)} fps · ${Math.round(this._fpsW)} ms`; this._fpsN = 0; this._fpsT = 0; this._fpsW = 0; }
  }
  // the small counter from the settings page: frames per second, and the longest frame of the last half second
  fpsBox(on) { if (on && !this._fpsEl) { this._fpsEl = Object.assign(document.createElement('div'), { className: 'fps-box' }); document.body.append(this._fpsEl); } else if (!on && this._fpsEl) { this._fpsEl.remove(); this._fpsEl = null; } }

  start() {
    this.background = new Background(this); const G = this.keeper = new Keeper(this), R = this.gfx.renderer, lost = R.onDeviceLost; G.all(); vg.faults = G.faults;
    R.onDeviceLost = i => { try { lost?.call(R, i); } finally { if (i?.reason !== 'destroyed') G.back('the graphics card: ' + (i?.message || '')); } };
    R.setAnimationLoop(t => { try { this.loop(t); } catch (e) { G.note('loop', e); } });
  }
}

(async () => {
  try {
    const app = vg.app = new App();
    await app.init();
    const frames2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    el('load-note').hidden = new URLSearchParams(location.search).has('fullwarm') ? false : true; el('loading').classList.add('busy');
    await frames2(); mark('init done');                       // the text is on screen before the first, long frame
    const quick = !new URLSearchParams(location.search).has('fullwarm'), many = quick && !new URLSearchParams(location.search).has('oneby');
    /* the programs for what is around him are made side by side on the graphics card's own threads instead of one after the other */
    const unwarm = app.collapse.warm(); mark('collapse warm'); app.start(); if (many) app.background.on = true;
    // two frames so the first shaders are compiled before the loading screen goes
    await frames2(); mark('first two frames'); bar(quick ? 0.86 : 0.62, quick ? 'Finishing the picture' : undefined);
    // the warm-up only prevents later hitches, so it may not keep him out of the game: seconds count while the page is visible
    let tick; const limit = new Promise(r => { let n = 0; tick = setInterval(() => { if (!document.hidden && ++n >= WARM_LIMIT) { console.warn('warm-up cut short'); r(); } }, 1000); });
    if (many) { await app.background.quiet(60000, 150); app.background.on = false; mark('programs'); }
    if (quick) {
      /* he plays as soon as what is around him is drawn; the rest gets its programs in small steps while he plays (phone/snapshots.js trickle) */
      app.sky.relight(); await frames2(); mark('two more frames'); clearInterval(tick); bar(1, 'Ready'); app.playing = true; el('loading').classList.add('done'); vg.ready = true;
      (async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); try { await wait(6000); await app.background.quiet(30000, 1500); unwarm(); await app.gear.set.warmQuietly(); await wait(2000); await app.people.force?.(); } catch (e) { console.warn('quiet warm-up failed', e); } app.sky.relight(); vg.warmed = Math.round(performance.now()); })();
      return;
    }
    const police = app.people.force?.();
    await Promise.race([app.snaps.warm(k => bar(0.62 + 0.34 * k)).catch(e => console.warn('snapshot warm-up failed', e)).then(() => { app.background.on = true; return police; }).then(() => app.gear.set.warm(() => app.snaps.warmLate())).catch(e => console.warn('gear warm-up failed', e)), limit]);
    mark('warm-up'); clearInterval(tick); app.snaps.stopWarm(); app.background.on = false; unwarm(); bar(1, 'Ready'); app.sky.relight(); await frames2();
    app.playing = true; el('loading').classList.add('done');
    vg.ready = true;
  } catch (e) { fail(e); }
})();
