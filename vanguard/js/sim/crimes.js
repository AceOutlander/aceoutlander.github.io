// Street crime. Armed thugs hold people up; Vanguard can land in front of them and choose: arrest, scare, throw or
// burn. Bullets do nothing to him. Each ending is logged with who saw it, and the city judges the choice.
import * as THREE from 'three/webgpu';
import { EV } from '../core/events.js';
import { PSTATE as S } from './crowd.js';
import { P as PART } from '../gfx/particles.js';
import { placeName } from '../world/names.js';

const v1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), s1 = new THREE.Vector3(1, 1, 1), s2 = new THREE.Vector3(1.3, 1.5, 3.6), UP = new THREE.Vector3(0, 1, 0), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

// a lone man with a pistol, and what he does when the sky lands in front of him: [clip, what he says]
const FUNNY = [['shrug', '"This? This is a lighter. It is a novelty lighter. Look, I am throwing it away."'], ['hands_up', '"NOPE. Nope nope nope. Here. Take the gun. Take the wallet. Take MY wallet."'], ['wave', '"Officer! I caught this man robbing... me. I caught me."'], ['clap', '"Wow. Great landing. Ten out of ten. I was just leaving, on my knees."'], ['scared', '"I told Kevin. I SAID Vanguard lives here. Kevin said he would be busy."'], ['nod', '"You know what, this is the push I needed. I am going back to dental school."'], ['refuse', '"Can we say a bus hit me? My cousins are going to ask."'], ['kneel', '"I have been kneeling this whole time. Ask anyone."'], ['take_photo', '"Before you arrest me, one selfie? No? No. That is fair."'], ['scared', 'He looks at you, looks at the pistol, and says sorry to the pistol.'], ['present', 'He holds the gun out to you like a waiter with the bill.']];

const CONFESS = ['"Okay! Okay. It was not even my gun."', '"I will tell them everything. The car is round the corner, the keys are in it."', '"Do not look at me like that. Please. I am putting it down."', '"It was Benny\'s idea. Benny is the one in the green jacket. I hate Benny."', '"I did the pharmacy on Tuesday as well. I do not know why I said that."', '"There is a man who pays us. I never saw his face. I swear I never saw it."'];
export class Crimes {
  constructor(app) {
    this.app = app; this.list = []; this.extraArmed = []; this.timer = 14; this.count = 0; this.maxActive = 2;
    const P = app.people;
    this.thugChars = P.withTag('thug'); if (!this.thugChars.length) P.chars.forEach((c, i) => { if (c.id.startsWith('thug')) this.thugChars.push(i); });
    // pistols: one small instanced mesh, placed in the gun hand each frame
    const parts = [new THREE.BoxGeometry(0.028, 0.034, 0.19).translate(0, 0.03, 0.06), new THREE.BoxGeometry(0.026, 0.11, 0.04).rotateX(0.25).translate(0, -0.03, 0)];
    const g = mergeBoxes(parts);
    this.guns = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.42, metalness: 0.75 }), 24);
    this.guns.count = 0; this.guns.frustumCulled = false; this.guns.castShadow = true;
    app.env.gfx.scene.add(this.guns);
    this.flash = new THREE.PointLight(0xffc27a, 0, 9, 2); app.env.gfx.scene.add(this.flash);
  }

  get active() { return this.list.filter(c => c.state === 'active' && !c.quiet); }

  // Start a hold-up on a pedestrian who is already on the street, some way from the hero and (if possible) out of sight.
  start(near = null) {
    const app = this.app, crowd = app.crowd, rng = crowd.rng, p = app.player.pos;
    let best = null, bs = -1;
    for (const ag of crowd.list) {
      if (ag.state !== S.WALK && ag.state !== S.STAND) continue;
      if (ag.crossing || ag.kind) continue;
      const d = Math.hypot(ag.x - p.x, ag.z - p.z);
      let score;
      if (near) score = 1000 - Math.hypot(ag.x - near.x, ag.z - near.z);
      else { if (d < 45 || d > 190) continue; score = rng() + (d > 70 && d < 140 ? 0.5 : 0); }
      if (score > bs) { bs = score; best = ag; }
    }
    if (!best || !this.thugChars.length) return null;
    const vic = best, S0 = app.solids; let yaw = rng() * 6.283; for (let i = 0; i < 12; i++, yaw += 0.52) { const x = vic.x + Math.sin(yaw) * 2.3, z = vic.z + Math.cos(yaw) * 2.3; if (!S0.boxAt(x, vic.y + 1, z) && S0.clear(vic.x, vic.y + 1, vic.z, x, vic.y + 1, z) && !app.shops.roomAt?.(x, 1, z)) break; }          /* on the pavement, not in a shop window */
    const tx = vic.x + Math.sin(yaw) * 1.7, tz = vic.z + Math.cos(yaw) * 1.7;
    const thug = crowd._add(vic.b, tx, tz, yaw + Math.PI, S.SCRIPT, { act: 'aim_pistol', char: this.thugChars[Math.floor(rng() * this.thugChars.length)] });
    if (!thug) return null;
    thug.kind = 'thug'; thug.brave = 0.35 + rng() * 0.65;
    app.people.play(thug.id, 'aim_pistol', 0, {});
    vic.prev = vic.state; vic.state = S.SCRIPT; vic.speed = 0; vic.yaw = yaw; vic.victim = true;
    app.people.play(vic.id, rng() < 0.6 ? 'hands_up' : 'scared', 0.25, { time: 'random' });
    const c = { id: ++this.count, kind: 'mugging', x: vic.x, z: vic.z, place: placeName(vic.x, vic.z), thugs: [{ ag: thug, mode: 'rob', shotT: 0, t: 0, armed: true }], victims: [vic], state: 'active', t: 0, limit: 75 + rng() * 40, seenHero: false };
    // now and then he has a friend with him
    if (this.count > 3 && rng() < 0.14) { const a = yaw + 0.9, m = crowd._add(vic.b, vic.x + Math.sin(a) * 2.6, vic.z + Math.cos(a) * 2.6, a + Math.PI, S.SCRIPT, { act: 'aim_pistol', char: this.thugChars[Math.floor(rng() * this.thugChars.length)] }); if (m) { m.kind = 'thug'; m.brave = 0.35 + rng() * 0.65; app.people.play(m.id, 'aim_pistol', 0, {}); c.thugs.push({ ag: m, mode: 'rob', shotT: 0, t: 0, armed: true }); } }
    this.list.push(c);
    crowd.alarm(c.x, c.z, 9, 1);
    app.hud?.toast('Police radio', `Armed hold-up, ${c.place}. Units are four minutes out. Follow the red marker.`, 'radio');
    app.log.add({ type: EV.MISSION, x: c.x, y: 0, z: c.z, detail: { kind: 'mugging', place: c.place, crime: c.id }, witnesses: 0 });
    return c;
  }

  // nearest thug who is still a threat or can be arrested, within r of the hero and roughly in front of him
  target(r = 3.4) {
    const p = this.app.player.pos; let best = null, bd = r;
    for (const c of this.list) for (const th of c.thugs) {
      if (th.mode === 'arrested' || th.mode === 'cuffing' || th.mode === 'gone' || (th.ag.state === S.DOWN && (th.ag.dead || th.ag.rising)) || th.ag.state === S.HELD) continue;
      const d = Math.hypot(th.ag.x - p.x, th.ag.z - p.z);
      if (d < bd && Math.abs(th.ag.y - p.y) < 2) { bd = d; best = th; best.crime = c; }
    }
    return best;
  }

  arrest() {
    const th = this.target(); if (!th) return false;
    if (th.shield) this._freeShield(th.crime, th); this.app.custody.arrest(th.crime, th); return true;
  }
  // the cuffs are on, or he has given up for good: is anybody left who could still hurt somebody?
  settle(c) { if (c.state === 'active' && c.thugs.every(th => ['arrested', 'gone', 'surrender', 'down', 'out'].includes(th.mode) || th.ag.dead)) this._resolve(c, c.thugs.some(th => th.mode === 'arrested') ? 'arrest' : c.lethal ? 'lethal' : c.thugs.some(th => th.mode === 'out') ? 'knockout' : 'scare'); }

  _resolve(c, method) {
    if (c.state !== 'active') return;
    if (c.thugs.some(th => th.mode !== 'arrested' && th.mode !== 'gone' && th.mode !== 'surrender' && th.ag.state !== S.DOWN)) return;
    const app = this.app, crowd = app.crowd, P = app.people;
    c.state = 'resolved'; c.method = method; c.t = 0; if (c.lost) app.rep.nudge(-3 * c.lost, 0, c.lost > 1 ? c.lost + ' hostages were shot' : 'a hostage was shot');
    const lethal = method === 'lethal';
    if (!lethal) app.rep.report({ type: EV.CRIME_STOPPED, x: c.x, y: 0.5, z: c.z, saved: c.victims.length - (c.lost || 0), method, detail: { kind: c.kind, place: c.place, crime: c.id, by: c.by, stared: c.stared } });
    for (const [i, vic] of c.victims.entries()) {
      if (method === 'arrest' && (vic.state === S.SCRIPT || (vic.state === S.WATCH && c.freed && Math.hypot(vic.x - c.x, vic.z - c.z) < 20))) { app.custody.thank(vic, i); continue; }
      if (vic.state !== S.SCRIPT) continue;
      vic.victim = false;
      if (!lethal) { app.custody.thank(vic, i); continue; } else { vic.state = S.WALK; vic.fx = c.x; vic.fz = c.z; crowd._flee(vic, 2, 0.3); }
    }
    for (const th of c.thugs) if (!lethal && ['surrender', 'out'].includes(th.mode) && !th.ag.dead && !th.ag.custody && c.t < 1) app.custody.keep(c, th);          /* whoever else gave up waits for the police as well */
    if (!lethal) crowd.cheer(c.x, c.z, 26);
  }

  step(dt) {
    const app = this.app, crowd = app.crowd, P = app.people, rng = crowd.rng, hero = app.player, hp = hero.pos, rep = app.rep;
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = 38 + rng() * 34; if (this.active.length < this.maxActive && app.calm.room && !app.debug?.noCrime && !app.conductor?.busy && !(((this.turn = (this.turn || 0) + 1) % 4 === 1 ? this.start() : app.troubles.next()) || this.turn % 4 === 3 && this.start())) this.timer = 4; }
    if (app.input.pressed('arrest')) this.arrest();
    this.flash.intensity *= Math.exp(-dt * 40);
    for (let k = this.list.length - 1; k >= 0; k--) {
      const c = this.list[k]; c.t += dt;
      const dHero = Math.hypot(hp.x - c.x, hp.z - c.z); if (c.run && c.state === 'active') { app.troubles.run(c, dt); continue; }
      if (c.state !== 'active') {
        // tidy up: arrested men wait for the police, then are taken away once nobody is near
        for (const th of c.thugs) if (!th.ag.custody && th.mode === 'out' && th.ag.woke && (th.up = (th.up || 0) + dt) > 1.3) { th.mode = 'gone'; const ag = th.ag; ag.woke = false; ag.state = S.WALK; ag.fx = hp.x; ag.fz = hp.z; crowd._flee(ag, 1, 0.8); ag.despawnAt = app.time + 25; }
        if (c.t > 40 && dHero > 70) { for (const th of c.thugs) if (th.ag.state !== S.DOWN && th.mode !== 'gone' && !th.ag.custody && crowd.byPerson.get(th.ag.id) === th.ag) crowd.remove(th.ag); this.list.splice(k, 1); }
        continue;
      }
      let threat = 0;
      for (const th of c.thugs) {
        const ag = th.ag; th.t += dt;
        if (th.mode === 'gone' || th.mode === 'arrested' || ag.custody) continue; if (ag.iced > 0) { threat++; continue; }          /* a block of ice */ if (ag.spooked) { ag.spooked = false; if (th.hard) { if (!th.toldHard) { th.toldHard = true; app.hud?.toast('Captain', '"Lovely eyes. I have been stared at by judges."'); } } else if (ag.panic && !th.shield && !th.inside) { ag.panic = false; if (th.armed) app.custody._drop(ag); th.armed = false; c.scared = true; this._bolts(c, th); } else if (th.mode !== 'surrender') { ag.panic = false; if (th.shield) this._freeShield(c, th); if (th.armed) app.custody._drop(ag); th.mode = 'surrender'; th.armed = false; th.t = 0; c.scared = c.stared = true; P.play(ag.id, 'hands_up', 0.2); if (rng() < 0.45) app.hud?.toast(c.thugs.length > 1 ? 'One of them' : 'Gunman', CONFESS[Math.floor(rng() * CONFESS.length)]); } }
        if (ag.state === S.DOWN) { if (th.shield) this._freeShield(c, th); if (ag.dead ? th.mode !== 'down' : th.mode !== 'out') { th.mode = ag.dead ? 'down' : 'out'; th.armed = false; th.t = 0; if (ag.dead) c.lethal = true; } continue; }
        if (ag.woke) { ag.woke = false; th.mode = 'surrender'; th.t = 0; P.play(ag.id, 'hands_up', 0.4); }
        if (ag.state === S.HELD) { if (th.shield) this._freeShield(c, th); th.armed = false; continue; }
        // the stare, or a deed he saw, took him out of our hands: he has lost his nerve
        if (th.mode === 'run') { threat++; this._runs(c, th, dt); continue; }
        if (ag.state !== S.SCRIPT) { if (th.shield) this._freeShield(c, th); if (th.mode !== 'surrender') { th.mode = 'surrender'; th.armed = false; th.t = 0; c.scared = true; } else if (ag.state === S.FLEE || ag.state === S.WALK) { th.mode = 'gone'; ag.despawnAt = app.time + 25; } continue; }
        const dx = hp.x - ag.x, dz = hp.z - ag.z, d = Math.hypot(dx, dz), low = hp.y - ag.y < 9;
        if (th.mode === 'post') { threat++; c.think(c, th, dt, d, low); }
        else if (th.mode === 'fight' || th.mode === 'hold') { threat++; app.troubles.think(c, th, dt, d, low); }
        else if (th.mode === 'cover' || th.mode === 'shield') { threat++; this._tactics(c, th, dt, d, low); }
        else if (th.mode === 'rob') {
          threat++;
          if (d < 17 && low) { th.mode = this._plan(c, th); th.t = 0; c.seenHero = true; if (th.mode === 'surrender') { th.armed = false; c.scared = true; if (th.funny) app.custody._drop(ag); P.play(ag.id, th.funny || 'hands_up', 0.2); } }
        } else if (th.mode === 'shoot') {
          threat++;
          ag.yaw = turnTo(ag.yaw, Math.atan2(dx, dz), dt * 6);
          th.shotT -= dt;
          if (th.shotT <= 0 && d < 40) {
            th.shotT = 0.22 + rng() * 0.5;
            this._shot(ag, hero);
            if (!th.fired) { th.fired = true; crowd.alarm(ag.x, ag.z, 34, 1); }
          }
          // it dawns on him that this is pointless
          if (th.t > 4 + ag.brave * 6 && d > 3 && app.powers.stareAt !== ag && !c.easy && !th.inside && rng() < 0.7) this._bolts(c, th);
          else if (th.role === 'raider' && !app.siege?.beaten() && (d > 45 || th.t > 9)) { th.mode = 'post'; th.see = d > 45 ? 0 : -3; th.t = 0; P.play(ag.id, th.set ? 'aim_rifle' : 'run', 0.2, {}); }          /* these have not come to give up: back to the walls */
          else if (th.t > 4 + ag.brave * 6 || d > 45) { th.mode = 'surrender'; th.t = 0; th.armed = false; P.play(ag.id, 'hands_up', 0.2); }
        } else if (th.mode === 'surrender') {
          ag.yaw = turnTo(ag.yaw, Math.atan2(dx, dz), dt * 5); if (th.funny && th.funny !== 'hands_up' && th.t > 4) { th.funny = ''; P.play(ag.id, 'hands_up', 0.5); }
          // left alone long enough, he takes his chance and runs
          if (th.t > (c.fam ? 30 : 9) && d > 6 && !th.roof) { th.mode = 'gone'; if (th.inside) { ag.shop = c.unit; ag.state = S.INDOOR; crowd._bolt(ag, 2, false); } else { ag.state = S.WALK; ag.fx = hp.x; ag.fz = hp.z; crowd._flee(ag, 2, 0); } ag.despawnAt = app.time + 25; }
        }
      }
      const left = c.thugs.filter(th => ['post', 'rob', 'shoot', 'fight', 'hold', 'cover', 'shield', 'run'].includes(th.mode)).length;
      if (!left) {
        if (c.thugs.some(th => th.mode === 'arrested') && c.thugs.every(th => th.mode !== 'cuffing')) this.settle(c);
        else if (c.thugs.every(th => th.mode === 'down')) { c.state = 'resolved'; c.method = 'lethal'; c.t = 0; this._resolve2(c); }
        else if (c.thugs.every(th => th.mode === 'gone' || th.mode === 'down') && !c.seenHero && c.kind === 'gang') app.troubles._over(c, 'escaped');          // they ran out of bullets, not out of courage
        else if (c.thugs.some(th => th.mode === 'out') && c.thugs.every(th => th.mode !== 'surrender')) { c.outT = (c.outT || 0) + dt; this._freed(c); if (c.outT > 5) this._resolve(c, c.lethal ? 'lethal' : 'knockout'); }          /* a moment to cuff him, then it counts */
        else if (c.ran && c.thugs.every(th => th.mode === 'gone' || th.mode === 'down')) { c.state = 'escaped'; c.t = 0; this._freed(c); app.log.add({ type: EV.MISSION, outcome: 'failed', x: c.x, y: 0, z: c.z, witnesses: 0, detail: { kind: c.kind, place: c.place, ran: true } }); }
        else if (c.thugs.every(th => th.mode === 'gone' || th.mode === 'down')) this._resolve(c, 'scare');
        else if (c.thugs.every(th => th.mode !== 'rob' && th.mode !== 'shoot') && c.thugs.some(th => th.mode === 'surrender') && !c.freed) {
          // victims are safe as soon as the gun is down, whatever he does with the man next
          this._freed(c);
        }
      } else if (c.t > c.limit && !c.seenHero) {
        // nobody came: he takes the wallet and runs
        for (const th of c.thugs) { th.mode = 'gone'; th.ag.state = S.WALK; th.ag.fx = c.x; th.ag.fz = c.z; crowd._flee(th.ag, 2, 0); th.ag.despawnAt = app.time + 25; }
        for (const vic of c.victims) if (vic.state === S.SCRIPT) { vic.victim = false; vic.state = S.COWER; vic.t = 6; P.play(vic.id, 'cower', 0.3); }
        c.state = 'escaped'; c.t = 0; if (c.flee && this.active.length < this.maxActive) app.troubles.start('chase');
        const w = rep.witnessesOf(hp.x, hp.y, hp.z, 40);
        if (dHero < 90 && w.count) rep.report({ type: EV.CRIME_IGNORED, x: c.x, y: 0.5, z: c.z, detail: { kind: c.kind, place: c.place, crime: c.id } });
        else app.log.add({ type: EV.CRIME_IGNORED, x: c.x, y: 0, z: c.z, witnesses: 0, detail: { kind: c.kind, place: c.place, crime: c.id, unseen: true } });
      }
    }
  }

  // victims are safe as soon as nobody threatens them any more
  _freed(c) {
    if (c.freed) return; c.freed = true; if (c.onFree) return c.onFree(c); const P = this.app.people;
    for (const vic of c.victims) if (vic.state === S.SCRIPT) { vic.victim = false; vic.state = S.WATCH; vic.t = 8; vic.act = 'idle_nervous'; vic.filming = false; vic.prev = S.WALK; P.play(vic.id, 'idle_nervous', 0.6); }          /* hands down, and breathing again */
  }

  // ---- what a gunman does when Vanguard comes down in front of him ----
  _plan(c, th) {
    const app = this.app, ag = th.ag, r = app.crowd.rng(), hp = app.player.pos; if (c.kind === 'mugging' && c.thugs.length === 1 && app.crowd.rng() < 0.82) return this._funny(c, th); if (app.rep.dread > 55 ? ag.brave < 0.85 : ag.brave < 0.42) return 'surrender'; if (c.easy) return 'shoot';
    const vic = c.victims.find(v => v.state === S.SCRIPT && !v.shield && Math.hypot(v.x - ag.x, v.z - ag.z) < 4);
    if (vic && r < 0.36 && !c.thugs.some(t => t.shield)) { th.shield = vic; vic.shield = th; th.clock = 15; th.arm = 0; app.hud?.toast('Gunman', ['"One step closer and I shoot!"', '"Stay back! I will do it!"', '"Do not even look at me! Back off!"'][Math.floor(app.crowd.rng() * 3)], 'radio'); app.people.play(vic.id, 'hands_up', 0.2); return 'shield'; }
    if (th.inside) return 'shoot';
    if (r < 0.8) {          /* the far side of a parked car */
      let best = null, bs = 15; for (const k of app.traffic.cars) { if (k.dead || (k.mode !== 1 && k.mode !== 2) || k.y > 0.6) continue; const d = Math.hypot(k.x - ag.x, k.z - ag.z); if (d > bs || Math.hypot(k.x - hp.x, k.z - hp.z) < 4) continue; bs = d; best = k; }
      if (best) { th.car = best; th.phase = 'go'; th.pops = 0; th.shotT = 1; app.people.play(ag.id, 'sprint', 0.15, {}); return 'cover'; }
    }
    return 'shoot';
  }
  // most of them take one look and think again
  _funny(c, th) { const app = this.app, l = FUNNY.filter(q => q !== this.lastFunny && app.people.hasClip(th.ag.id, q[0])), q = this.lastFunny = l[Math.floor(app.crowd.rng() * l.length)] || FUNNY[1]; app.hud?.toast('Gunman', q[1], 'radio'); th.funny = q[0]; return 'surrender'; }
  _freeShield(c, th) { const v = th.shield; th.shield = null; if (!v) return; v.shield = null; if (v.state === S.SCRIPT && !c.thugs.some(t => t !== th && (t.mode === 'rob' || t.mode === 'shoot' || t.mode === 'shield'))) this._freed(c); }

  // run for it: on foot, and faster than he looks
  _bolts(c, th) {
    const app = this.app, ag = th.ag, hp = app.player.pos; if (th.inside) { if (th.shield) this._freeShield(c, th); th.mode = 'surrender'; th.t = 0; th.armed = false; app.people.play(ag.id, 'hands_up', 0.2); return; } th.mode = 'run'; th.t = 0; th.far = 0; c.ran = true; if (th.shield) this._freeShield(c, th); ag.state = S.WALK; ag.fx = hp.x; ag.fz = hp.z; ag.b = ag.b || app.crowd._nearBlocks(200)[0]; app.crowd._flee(ag, 2, 0);
    if (!c.told) { c.told = true; app.hud?.toast('Police radio', 'Suspect is running. He is still armed.', 'radio'); } if (!c.thugs.some(t => t.mode === 'rob' || t.mode === 'shoot' || t.mode === 'shield')) this._freed(c);
  }
  _runs(c, th, dt) {
    const app = this.app, ag = th.ag, hp = app.player.pos, d = Math.hypot(hp.x - ag.x, hp.z - ag.z); c.x = ag.x; c.z = ag.z; ag.t = 5;
    if (ag.state !== S.FLEE) { if (ag.state === S.HELD) return; ag.state = S.WALK; ag.fx = hp.x; ag.fz = hp.z; app.crowd._flee(ag, 2, 0); }
    // caught up with, or cut off: that is that
    if (d < 2.6 && Math.abs(hp.y - ag.y) < 1.6) { th.close = (th.close || 0) + dt; if (th.close > 0.35 || app.player.landTimer > 0) { th.mode = 'surrender'; th.t = 0; th.armed = false; ag.state = S.SCRIPT; ag.speed = 0; c.ran = false; app.people.play(ag.id, 'hands_up', 0.15); return; } } else th.close = 0;
    th.far = d > 85 ? th.far + dt : 0; if (th.far > 6 || th.t > 50) { th.mode = 'gone'; ag.despawnAt = app.time + 5; app.hud?.toast('Police radio', 'We lost him. He is gone.', 'radio'); }
  }

  _tactics(c, th, dt, d, low) {
    const app = this.app, ag = th.ag, P = app.people, hp = app.player.pos, rng = app.crowd.rng, glare = app.powers.stareAt === ag;
    const yield_ = () => { if (th.shield) this._freeShield(c, th); th.mode = 'surrender'; th.t = 0; th.armed = false; c.scared = c.scared || glare; ag.speed = 0; P.play(ag.id, 'hands_up', 0.2); };
    if (th.mode === 'shield') {
      const v = th.shield; if (!v || v.state !== S.SCRIPT) { th.shield = null; th.mode = 'shoot'; th.t = 0; return; }
      // behind them, gun to the head, always keeping them between himself and Vanguard
      const a = Math.atan2(hp.x - v.x, hp.z - v.z); v.yaw = turnTo(v.yaw, a, dt * 3); ag.yaw = turnTo(ag.yaw, a, dt * 4); const tx = v.x - Math.sin(v.yaw) * 0.52 - Math.cos(v.yaw) * 0.16, tz = v.z - Math.cos(v.yaw) * 0.52 + Math.sin(v.yaw) * 0.16, k = Math.min(1, dt * 4); ag.x += (tx - ag.x) * k; ag.z += (tz - ag.z) * k;
      if (th.t < 1) return; if (app.rep.dread > 70 && ag.brave < 0.7 || (glare && th.t > 1.8 && ag.brave < 0.85)) return yield_();
      if (d < 40 && low) th.clock -= dt * (d < 6 ? 1.8 : 1); if (d > 60) th.clock -= dt * 0.4;
      if (th.clock < 5 && !th.warned) { th.warned = true; app.hud?.toast('Gunman', '"I am counting to three!"', 'radio'); }
      if (th.clock <= 0) { app.troubles._bullet(ag, v, true); th.shield = null; v.shield = null; app.crowd.knock(v, Math.sin(v.yaw) * 1.6, 0.6, Math.cos(v.yaw) * 1.6, { dead: true, spin: 0.6 }); c.lost = (c.lost || 0) + 1; app.crowd.alarm(c.x, c.z, 45, 2); app.hud?.toast('Police radio', 'Shot fired. The hostage is down.', 'radio'); this._bolts(c, th); }
      return;
    }
    const k = th.car; if (!k || k.dead || (k.mode !== 1 && k.mode !== 2)) { P.play(ag.id, 'aim_pistol', 0.2, {}); th.mode = 'shoot'; th.t = 0; return; }
    if (glare && th.t > 1 && th.phase !== 'go') return yield_();
    // the side of the car away from him
    const dx = k.x - hp.x, dz = k.z - hp.z, sx = Math.cos(k.yaw), sz = -Math.sin(k.yaw), s = dx * sx + dz * sz >= 0 ? 1 : -1, w = k.hw + 0.55, gx = k.x + sx * s * w, gz = k.z + sz * s * w, ex = gx - ag.x, ez = gz - ag.z, e = Math.hypot(ex, ez), face = Math.atan2(hp.x - ag.x, hp.z - ag.z);
    if (th.phase === 'go' || (th.phase !== 'up' && e > 1.6)) {
      if (th.phase !== 'go') { th.phase = 'go'; th.legs = 0; P.play(ag.id, 'sprint', 0.15, {}); } th.legs = (th.legs || 0) + dt;
      // round the end of the car, not through it
      let qx = ex, qz = ez; const L = app.traffic.toLocal(k, ag.x, ag.y + 0.5, ag.z, v1); const past = L.z > k.z1 + 0.4 || L.z < k.z0 - 0.4; if (Math.sign(L.x || -s) !== s || (past && Math.abs(L.x) < k.hw + 0.3)) { const end = L.z >= 0 ? k.z1 + 0.9 : k.z0 - 0.9, off = (past ? s : -s) * (k.hw + 0.6), fx = Math.sin(k.yaw), fz = Math.cos(k.yaw); qx = k.x + fx * end + sx * off - ag.x; qz = k.z + fz * end + sz * off - ag.z; }
      const q = Math.hypot(qx, qz) || 1; ag.yaw = turnTo(ag.yaw, Math.atan2(qx, qz), dt * 10); ag.x += qx / q * 5.4 * dt; ag.z += qz / q * 5.4 * dt; ag.y = app.solids.groundAt(ag.x, ag.z);
      if (e < 0.35 || th.legs > 6) { th.phase = 'hide'; th.t = 0; th.next = 0.8 + rng() * 1.4; P.play(ag.id, 'crouch_idle', 0.25, {}); } return;
    }
    ag.yaw = turnTo(ag.yaw, face, dt * 6);
    if (d < 3.4 && low) { if (rng() < 0.55 && !c.easy) this._bolts(c, th); else if (rng() < 0.6) yield_(); else { th.mode = 'shoot'; th.t = 0; P.play(ag.id, 'aim_pistol', 0.15, {}); } return; }
    if (th.phase === 'hide' && th.t > th.next) { th.phase = 'up'; th.t = 0; th.next = 1.6 + rng() * 1.6; th.shotT = 0.35; P.play(ag.id, 'aim_pistol', 0.2, {}); }
    else if (th.phase === 'up') { th.shotT -= dt; if (th.shotT <= 0 && d < 60) { th.shotT = 0.24 + rng() * 0.4; this._shot(ag, app.player); if (!th.fired) { th.fired = true; app.crowd.alarm(ag.x, ag.z, 34, 1); } } if (th.t > th.next) { th.pops++; th.t = 0; if (th.pops > 3 + ag.brave * 2) { if (rng() < 0.65) this._bolts(c, th); else yield_(); return; } th.phase = 'hide'; th.next = 1 + rng() * 1.8; P.play(ag.id, 'crouch_idle', 0.25, {}); } }
  }

  // every thug is down: victims run from what they saw
  _resolve2(c) {
    const crowd = this.app.crowd;
    for (const vic of c.victims) if (vic.state === S.SCRIPT) { vic.victim = false; vic.state = S.WALK; vic.fx = c.x; vic.fz = c.z; crowd._flee(vic, 2, 0.4); }
  }

  _shot(ag, hero, kind = 'pistol') { this.app.hud?.threat(ag.x, ag.y + 1.3, ag.z);
    const app = this.app, P = app.people, part = app.particles;
    const g = P.jointPos(ag.id, 'hand_r', v1);
    const q0 = app.skills?.decoy(), off = q0?.off ? 9 : 0.3, at = q0 && !q0.off ? q0 : hero.pos, hx = at.x + (Math.random() - 0.5) * off, hy = at.y + 1.05 + Math.random() * 0.5 + (off > 1 ? 1 : 0), hz = at.z + (Math.random() - 0.5) * off;
    const dx = hx - g.x, dy = hy - g.y, dz = hz - g.z, d = Math.hypot(dx, dy, dz) || 1;
    part.sparks(g.x + dx / d * 0.2, g.y + 0.04, g.z + dz / d * 0.2, dx / d, dy / d, dz / d, 3, [1, 0.8, 0.45]);
    part.spawn(PART.SMOKE, g.x + dx / d * 0.25, g.y + 0.05, g.z + dz / d * 0.25, { size: 0.12, life: 0.5, alpha: 0.25, vx: dx / d, vy: 0.3, vz: dz / d, grow: 1.2 });
    // the round flattens on him, unless he has learned something better
    this.flash.position.set(g.x + dx / d * 0.3, g.y + 0.05, g.z + dz / d * 0.3); this.flash.intensity = 60; app.audio?.shot(g.x, g.y, g.z, kind); this.shots = (this.shots || 0) + 1; if (q0 || app.skills?.shot(ag)) return;
    part.sparks(hx - dx / d * 0.18, hy, hz - dz / d * 0.18, -dx / d, -dy / d + 0.3, -dz / d, 5, [1, 0.72, 0.35]);
    app.hero.flinch?.(0.1);
    app.audio?.ricochet(hx, hy, hz);
  }

  // place a pistol in each armed hand
  frame() {
    const P = this.app.people; let n = 0;
    for (const c of this.list) for (const th of c.thugs) {
      const ag = th.ag;
      if (!th.armed || P.hidden[ag.id] || n >= 24) continue;
      const g = P.jointPos(ag.id, 'hand_r', v1);
      g.y -= 0.035; g.x += Math.sin(ag.yaw) * 0.05; g.z += Math.cos(ag.yaw) * 0.05;
      q1.setFromAxisAngle(UP, ag.yaw);
      this.guns.setMatrixAt(n++, m1.compose(g, q1, th.long ? s2 : s1));
    }
    for (const ag of this.extraArmed) {
      if (P.hidden[ag.id] || n >= 24 || ag.state === S.DOWN) continue;
      const g = P.jointPos(ag.id, 'hand_r', v1), long = ag.kind === 'military';
      g.y -= 0.035; g.x += Math.sin(ag.yaw) * 0.05; g.z += Math.cos(ag.yaw) * 0.05;
      q1.setFromAxisAngle(UP, ag.yaw);
      this.guns.setMatrixAt(n++, m1.compose(g, q1, long ? s2 : s1));
    }
    for (const g of this.app.custody.dropped) if (n < 24) this.guns.setMatrixAt(n++, m1.compose(v1.set(g.x, g.y, g.z), q1.setFromAxisAngle(UP, g.yaw).multiply(FLAT), s1));          /* on the ground, where he let go of them */
    this.guns.count = n; this.guns.instanceMatrix.needsUpdate = true;
  }
}

function turnTo(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
function mergeBoxes(list) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g of list) {
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (const i of g.index.array) idx.push(i + base);
    base += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx);
  return out;
}
