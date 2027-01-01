// Who comes on foot, and how each kind fights: police who aim and warn, a riot line behind shields, soldiers who move in two teams and
// kneel to shoot, a strike force that comes from all sides, and five or six people who were made to stop him. escalation.js says how many.
import { PSTATE as S } from './crowd.js';
import { strike } from './condfights.js';

const R = Math.random, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(R() * a.length)], turn = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + cl(d, -k, k); };
// side: whose doors they come out of. kind: whose people they are to everybody else. stand: how near they come (m)
export const SQUAD = {
  police: { ids: ['fo_po_a', 'fo_po_b', 'fo_po_c'], kind: 'police', side: 'police', gun: 'kessler', stand: [11, 9], gap: [0.35, 0.9] },
  riot: { ids: ['fo_ri_a', 'fo_ri_b', 'fo_ri_c'], kind: 'police', side: 'riot', shield: true, stand: [5.4, 0] },
  riotgun: { ids: ['fo_ri_a', 'fo_ri_b', 'fo_ri_c'], kind: 'police', side: 'riot', gun: 'tolland', alt: 'ostler', stand: [10, 5], gap: [1, 1.2] },
  soldier: { ids: ['fo_mi_a', 'fo_mi_b', 'fo_mi_c'], kind: 'military', side: 'military', gun: 'halden', stand: [18, 14], gap: [0.7, 1.2] },
  strike: { ids: ['fo_sk_a', 'fo_sk_b', 'fo_sk_c'], kind: 'military', side: 'strike', gun: 'nocturne', stand: [12, 9], gap: [0.45, 0.7], armour: 1 },
  super: { ids: ['fo_su_a', 'fo_su_b'], kind: 'military', side: 'super', gun: 'corvin', stand: [16, 8], gap: [0.8, 0.9], armour: 6 },
};
const SAY = {
  police: ['Hands where I can see them!', 'Sir, please. Get down on the ground.', 'Do not make me do this.', 'Stay where you are! Backup is on its way!', 'We know who you are. Stand still.'],
  riot: ['Shields! Close up!', 'Hold the line! Step!', 'Nobody moves back. Together!', 'Batons! Forward!', 'Leave the street! Last warning!'],
  soldier: ['Team one, move! Team two, cover!', 'Contact front!', 'Reloading!', 'Keep his head down!', 'Aim for the eyes. It annoys him.'],
  strike: ['Nightfall, in position.', 'Left side clear. Closing.', 'Switch. Go.', 'He turns to the right after a blow. Use it.', 'No names. Finish it.'],
  super: ['You are smaller than they told us.', 'Again. Get up.', 'They cut me open for this.', 'It does not hurt any more. Does it hurt you?', 'We were made after your picture.'],
};
export const TITLE = { police: 'Officer', riot: 'Riot line', soldier: 'Soldier', strike: 'Strike force', super: 'Bio-soldier' };

export class Squads {
  constructor(app) { this.app = app; this.strain = 100; this.downT = 0; this.sinceHit = 99; this.sayT = 0; this.lineA = 0; this.team = 0; this.teamT = 0; this.gas = []; this.t = 0; this.knocked = 0; this.beaten = 0; }
  key(k) { return k === 'riotgun' ? 'riot' : k; }
  say(k, min = 7) { if (this.t < this.sayT) return; this.sayT = this.t + min + R() * 6; k = this.key(k); const l = SAY[k]; let s = pick(l); if (s === this.lastSay) s = pick(l); this.lastSay = s; this.app.hud?.toast(TITLE[k], `"${s}"`, 'radio'); }
  // a sound of their own when a kind of them arrives
  voice(k, x, y, z) { const A = this.app.audio; if (!A?.play) return; k = this.key(k); if (k === 'riot') { for (let i = 0; i < 4; i++) A.play('hit_metal', x, y, z, { gain: 0.5, ref: 12, rate: 0.62, delay: i * 0.32 }); } else if (k === 'strike') { A.play('radio_squelch', x, y, z, { gain: 0.7, ref: 12, rate: 0.7 }); } else if (k === 'super') { A.play('scream_m', x, y, z, { gain: 0.9, ref: 22, rate: 0.46, wet: 0.5 }); } else A.play('radio_squelch', x, y, z, { gain: 0.5, ref: 8 }); }

  arm(u) {
    const A = this.app.arsenal, q = SQUAD[u.k], ag = u.ag; ag.squad = u.k; if (!A) return; if (q.shield) A.give(ag, null, { shield: true, baton: true, pitch: 0 }); else if (u.fists) A.give(ag, null, { fists: true }); else A.give(ag, q.alt && R() < 0.35 ? q.alt : q.gun); ag.tough = q.armour ? q.armour * (this.app.skills?.foe || 1) : 0; if (u.k === 'super') { this.app.people.scale[ag.id] = u.fists ? 1.24 : 1.18; }
  }
  // crowd.knock asks here first: true when the blow did not bring them down
  takes(ag, vx, vy, vz, o) {
    const app = this.app, v = Math.hypot(vx, vy, vz), p = app.player.pos, h = ag.holds, dt = Math.min(0.05, app.time - (ag.toldT || 0)); ag.toldT = app.time; const heat = o.dead !== false && v < 5, front = Math.sin(ag.yaw) * (p.x - ag.x) + Math.cos(ag.yaw) * (p.z - ag.z) > 0;
    if (h?.shield && front && !o.car) { if (heat) { ag.shieldT = (ag.shieldT || 0) + dt; if (ag.shieldT < 1.1) { if (R() < 0.3) app.particles.sparks(ag.x + Math.sin(ag.yaw) * 0.6, ag.y + 1.2, ag.z + Math.cos(ag.yaw) * 0.6, Math.sin(ag.yaw), 0.5, Math.cos(ag.yaw), 3, [1, 0.8, 0.5]); return true; } } app.arsenal.tear(ag, vx * 0.22, vz * 0.22); this._back(ag, vx, vz, 3.2); app.cam.addShake(0.18); ag.shoved = app.time; return true; }
    if (!(ag.tough > 0)) return false; if (heat) ag.tough -= dt * 1.7; else if (app.time - (ag.shoved || 0) > 0.12) { ag.tough -= v > 34 ? 2.4 : v > 16 ? 1.4 : 0.8; this._back(ag, vx, vz, ag.squad === 'super' ? 5 : 2.6); app.audio?.play?.('hit_metal', ag.x, ag.y + 1.2, ag.z, { gain: 0.8, ref: 14, rate: ag.squad === 'super' ? 0.55 : 0.9 }); app.particles.sparks(ag.x, ag.y + 1.3, ag.z, -vx / (v || 1), 0.4, -vz / (v || 1), 14, ag.squad === 'super' ? [0.5, 1, 0.35] : [1, 0.6, 0.4]); ag.shoved = app.time; app.cam.addShake(0.12); }
    if (ag.tough > 0) return true; if (ag.squad === 'super') { this.beaten++; app.fx.ring(ag.x, ag.y + 1, ag.z, 14); } return false;
  }
  _back(ag, vx, vz, k) { const l = Math.hypot(vx, vz) || 1; ag.bx = vx / l * k * 2.6; ag.bz = vz / l * k * 2.6; ag.stunT = 0.42; this.app.people.play(ag.id, 'hit', 0.06, { restart: true }); }

  // ------------------------------------------------------------ all of them, once a step
  step(dt, units, o) {
    const app = this.app, p = app.player, hp = p.pos; this.t += dt; this.teamT -= dt; if (this.teamT <= 0) { this.team ^= 1; this.teamT = 3.4 + R() * 1.6; } this.sinceHit += dt; if (this.sinceHit > 3.5) this.strain = Math.min(100, this.strain + 9 * dt * (app.skills?.has('tough', 4) ? 1.5 : 1)); if (this.downT > 0) { this.downT -= dt; p.stagger = Math.max(p.stagger, 0.2); if (p.mode === 'air') { p.vel.x *= 1 - dt * 1.5; p.vel.z *= 1 - dt * 1.5; p.vel.y = Math.max(-55, p.vel.y - 45 * dt); } if (this.downT <= 0) this.strain = 70; } this._gas(dt);
    /* the riot line stands across the way he is looking at them from: one line, not a ring */
    const line = units.filter(u => u.k === 'riot' && u.mode === 'fight' && u.ag.state === S.SCRIPT); if (line.length) { let x = 0, z = 0; for (const u of line) { x += u.ag.x - hp.x; z += u.ag.z - hp.z; } const a = Math.atan2(x, z); this.lineA = Math.abs(Math.atan2(Math.sin(a - this.lineA), Math.cos(a - this.lineA))) > 1.2 || !this.lineOn ? a : turn(this.lineA, a, dt * 0.25); this.lineOn = true; line.sort((q, w) => (q.no ??= R()) - (w.no ??= R())); line.forEach((u, i) => { u.slot = i - (line.length - 1) / 2; }); } else this.lineOn = false;
    /* one of those does not stay in his hand: a second, a knee in the chest, and they are loose, at whatever height */
    const H = app.powers.held, big = H?.kind === 'person' && H.ag.squad === 'super' ? units.find(u => u.ag === H.ag) : null; if (big) { big.holdT = (big.holdT || 0) + dt; if (big.holdT > 0.7) app.cam.addShake(0.05); if (big.holdT > 1.3) { const ag = big.ag, up = p.altitude > 2.5; big.holdT = 0; app.powers.held = null; ag.state = S.SCRIPT; ag.y = up ? hp.y : Math.max(hp.y, app.solids.groundAt(ag.x, ag.z)); big.air = up; big.vx = big.vz = 0; big.vy = 4; big.struck = true; this._blow(big, hp.x - ag.x || 0.01, 0.2, hp.z - ag.z || 0.01, 26, 0.7, 20); if (!this.told2) { this.told2 = 1; app.hud?.toast('Too strong', 'You cannot hold one of these. Throw them at once, or hit first.', ''); } } } else for (const u of units) if (u.holdT) u.holdT = 0;
    let i = 0; for (const u of units) if (u.k === 'strike') u.ring = i++; this.ringN = i;
  }
  // a walk or run to a place; false once they are there
  _go(u, x, z, v, dt, clip, face = null) {
    const app = this.app, ag = u.ag, P = app.people, dx = x - ag.x, dz = z - ag.z, d = Math.hypot(dx, dz); if (d < 0.35) return false; let yaw = Math.atan2(dx, dz); if (u.dodge > 0) { u.dodge -= dt; yaw += u.dodgeA; } const s = Math.min(d, v * dt), nx = ag.x + Math.sin(yaw) * s, nz = ag.z + Math.cos(yaw) * s, g = app.solids.groundAt(nx, nz); if (app.solids.boxAt(nx, ag.y + 1, nz) || g - ag.y > 0.9) { u.dodge = 0.7; u.dodgeA = (u.dodgeA > 0 ? -1 : 1) * (1.1 + R() * 0.6); u.block = (u.block || 0) + 1; return u.block < 7; } ag.x = nx; ag.z = nz; ag.y = g > ag.y ? g : Math.max(g, ag.y - 9 * dt); ag.yaw = turn(ag.yaw, face ?? yaw, dt * 7); if (P.current(ag.id) !== clip) P.play(ag.id, clip, 0.2, { time: 'random' }); return true;
  }
  _still(u, clip) { const P = this.app.people; if (P.current(u.ag.id) !== clip) P.play(u.ag.id, clip, 0.22, { time: clip === 'crouch_idle' || clip.startsWith('aim') ? 'random' : 0 }); }
  _clear(u, d) { const a = u.ag, p = this.app.player.pos; return d < 110 && this.app.solids.clear(a.x, a.y + 1.45, a.z, p.x, p.y + 1.2, p.z); }

  // one person. o: { hostile, cover, hold }
  fight(u, dt, o) {
    const app = this.app, ag = u.ag, hp = app.player.pos, q = SQUAD[u.k], dx = hp.x - ag.x, dz = hp.z - ag.z, d = Math.hypot(dx, dz), up = hp.y - ag.y, face = Math.atan2(dx, dz); if (!ag.holds && app.arsenal) { const t = ag.tough; this.arm(u); ag.tough = t; } const h = ag.holds; if (h) h.pitch = Math.atan2(up + (u.k === 'super' ? -0.3 : 0), Math.max(2, d));
    if (ag.stunT > 0) { ag.stunT -= dt; const nx = ag.x + ag.bx * dt, nz = ag.z + ag.bz * dt; if (!app.solids.boxAt(nx, ag.y + 1, nz)) { ag.x = nx; ag.z = nz; } ag.bx *= Math.exp(-dt * 6); ag.bz *= Math.exp(-dt * 6); return; }
    this['_' + this.key(u.k)](u, dt, o, d, up, face, q);
  }
  // shots in bursts, as the gun has them
  _shoot(u, dt, d, q, spread = 0) {
    const app = this.app, ag = u.ag, G = ag.holds?.G; u.shotT -= dt; if (u.shotT > 0 || !G || app.arsenal.busy(ag)) return; if (!u.left) { if (!this._clear(u, d)) { u.shotT = 0.4; return; } u.left = G.burst || 1; } u.left--; u.shotT = u.left ? G.gap : q.gap[0] + R() * q.gap[1];
    if (u.k === 'riotgun' && ag.holds.id === 'ostler') { u.shotT = 5 + R() * 4; const m = app.arsenal.fire(ag, { x: 0, y: 0, z: 0, applyMatrix4(M) { const e = M.elements, { x, y, z } = this; this.x = e[0] * x + e[4] * y + e[8] * z + e[12]; this.y = e[1] * x + e[5] * y + e[9] * z + e[13]; this.z = e[2] * x + e[6] * y + e[10] * z + e[14]; return this; }, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }); if (m) { app.audio?.gun?.(m.x, m.y, m.z, G); this.throwGas(m); } return; }
    if (u.k === 'strike' || u.k === 'super') { const F = app.forces, m = this._m || (this._m = F.shots && app.player.pos.clone()); if (!app.arsenal.fire(ag, m)) return; F._fire(m, app.player, u.k === 'strike' ? 0.011 : 0.022, d); app.crimes.flash.position.copy(m); app.crimes.flash.intensity = 45; if (u.k === 'strike' || u.left % 2 === 0) app.audio?.gun?.(m.x, m.y, m.z, G); if (u.k === 'super') this.hurt(app.guard.on ? 0.05 : 0.28, 0); return; }
    app.crimes._shot(ag, app.player, G.snd); void spread;
  }

  _police(u, dt, o, d, up, face, q) {
    const ag = u.ag; if (d > u.stand + 12 && up < 40) { this._go(u, this.app.player.pos.x, this.app.player.pos.z, 4.4, dt, 'run'); return; } if (d < 5 && !o.fire) { this._go(u, ag.x - Math.sin(face) * 3, ag.z - Math.cos(face) * 3, 1.5, dt, 'walk', face); return; }
    ag.yaw = turn(ag.yaw, face, dt * 5); this._still(u, o.hold && ag.brave < 0.75 ? 'idle_nervous' : 'aim_pistol'); if (o.fire) this._shoot(u, dt, d, q); else if (d < 26) this.say('police', 8);
  }
  _riot(u, dt, o, d, up, face, q) {
    const app = this.app, ag = u.ag, h = ag.holds, p = app.player.pos; if (u.k === 'riotgun') { const a = this.lineOn ? this.lineA + (u.no ??= R() - 0.5) * 0.5 : face + 3.1416, x = p.x + Math.sin(a) * u.stand, z = p.z + Math.cos(a) * u.stand; if (Math.hypot(x - ag.x, z - ag.z) > 2.4 && this._go(u, x, z, 3.4, dt, 'jog')) { return; } ag.yaw = turn(ag.yaw, face, dt * 5); this._still(u, 'aim_rifle'); if (o.fire) this._shoot(u, dt, d, q); return; }
    if (!h) return; if (!h.shield && !u.mad) { u.mad = 1; }          /* without the shield: straight at him */
    u.atk = (u.atk || 2 + R() * 4) - dt; const low = up < 2.2, go = u.atk <= 0 && low && o.fire, rush = go || u.mad; const line = this.lineA, R0 = rush ? 1.35 : 5.4, px = Math.cos(line), pz = -Math.sin(line), x = p.x + (rush ? -Math.sin(face) * R0 : Math.sin(line) * R0 + px * u.slot * 0.86), z = p.z + (rush ? -Math.cos(face) * R0 : Math.cos(line) * R0 + pz * u.slot * 0.86), e = Math.hypot(x - ag.x, z - ag.z);
    if (e > (rush ? 0.5 : u.set ? 1.1 : 0.4)) { u.set = false; this._go(u, x, z, e > 12 ? 5.2 : rush ? 4.2 : 1.7, dt, e > 12 ? 'run' : rush ? 'jog' : 'walk', e > 12 ? null : face); } else { u.set = true; ag.yaw = turn(ag.yaw, face, dt * 5); this._still(u, 'crouch_idle'.length && d < 8 ? 'idle_look' : 'idle_look'); if (!rush && d < 12) this.say('riot', 9); }
    if (rush && d < 2.3 && low && !(h.sw > 0) && (u.hitT = (u.hitT || 0) - dt) <= 0) { h.sw = 0.001; h.swT = 0.6; u.hitT = 1.1 + R() * 0.7; u.hit = 0.3; } if (u.hit > 0 && (u.hit -= dt) <= 0 && d < 2.5) { u.hit = 0; const g = app.guard.on ? app.guard.take('fist', dx(face), 0, dz(face)) : null; app.audio?.punch(p.x, p.y + 1.3, p.z, 0.5); app.particles.sparks(p.x - Math.sin(face) * 0.35, p.y + 1.35, p.z - Math.cos(face) * 0.35, -Math.sin(face), 0.4, -Math.cos(face), 6, [1, 0.85, 0.6]); if (!g) { app.hero.flinch?.(0.3); app.cam.addShake(0.12); this.hurt(1.5, 0); } if (!u.mad && ++u.n > 1) { u.n = 0; u.atk = 5 + R() * 5; } u.n ??= 0; }
  }
  _soldier(u, dt, o, d, up, face, q) {
    const app = this.app, ag = u.ag, p = app.player.pos; u.tm ??= R() < 0.5 ? 0 : 1; const far = d > u.stand + 20 && up < 60; if (!u.to || far || u.moveT <= 0 && u.tm === this.team) { const a = face + 3.1416 + (R() - 0.5) * 1.5, r = u.stand + R() * 8; u.to = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; u.moveT = 6 + R() * 4; u.block = 0; u.there = false; if (u.shown) this.say('soldier', 10); u.shown = 1; }
    if (!u.there) { u.there = !this._go(u, u.to.x, u.to.z, 5, dt, 'run'); if (o.fire && d < 40) this._shoot(u, dt, d, q); return; } u.moveT -= dt; ag.yaw = turn(ag.yaw, face, dt * 5); u.low ??= R() < 0.6; this._still(u, o.hold ? 'idle_look' : u.low && Math.abs(up) < 12 ? 'crouch_idle' : 'aim_rifle'); if (o.fire) this._shoot(u, dt, d, q);
  }
  _strike(u, dt, o, d, up, face, q) {
    const app = this.app, ag = u.ag, p = app.player.pos; if (u.drop) { ag.y -= dt * 11; const g = app.solids.groundAt(ag.x, ag.z); app.people.play(ag.id, 'crouch_idle', 0.1); ag.yaw = turn(ag.yaw, face, dt * 4); if (ag.y <= g) { ag.y = g; u.drop = 0; app.particles.dustBurst(ag.x, g + 0.1, ag.z, 0, 0.4, 0, 0.6, [0.5, 0.48, 0.45], 6); } else { if (o.fire) this._shoot(u, dt, d, q); return; } }
    u.moveT = (u.moveT || 0) - dt; if (!u.to || u.moveT <= 0 || d > u.stand + 16 && up < 60) { const a = (u.ring || 0) / Math.max(1, this.ringN) * 6.283 + this.t * 0.12 + (R() - 0.5) * 0.7, r = u.stand + R() * 5; u.to = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }; u.moveT = 2.4 + R() * 2; u.block = 0; u.there = false; this.say('strike', 11); }
    if (!u.there) { u.there = !this._go(u, u.to.x, u.to.z, 6.4, dt, 'run', d < 26 ? undefined : null); } else { ag.yaw = turn(ag.yaw, face, dt * 7); this._still(u, 'aim_rifle'); } if (o.fire) this._shoot(u, dt, d, q);
    /* their other load: it takes the strength out of his arms for a moment */
    if (o.fire && u.there && (u.net = (u.net ?? 4 + R() * 8) - dt) <= 0 && this._clear(u, d) && d < 45) { u.net = 11 + R() * 6; const g = app.guard.soak(12); for (let i = 0; i < 26; i++) { const k = R(), a = R() * 6.28; app.particles.sparks(ag.x + (p.x - ag.x) * k, ag.y + 1.3 + (p.y - ag.y) * k, ag.z + (p.z - ag.z) * k, Math.cos(a), 0.6, Math.sin(a), 1, [0.5, 0.8, 2]); } app.audio?.play?.('energy_hit', p.x, p.y + 1, p.z, { gain: 0.8, ref: 16, rate: 1.4 }); app.player.stagger = Math.max(app.player.stagger, 0.45 * g); app.hero.flinch?.(0.5); this.hurt(5 * g, 1); if (!this.told) { this.told = 1; app.hud?.toast('Shock rounds', 'They take his strength for half a second. Block, or keep moving.', ''); } }
  }
  _super(u, dt, o, d, up, face, q) {
    const app = this.app, ag = u.ag, P = app.player, p = P.pos, h = ag.holds, g = app.solids.groundAt(ag.x, ag.z);
    if (u.air) { /* a leap, or the fall they arrive with */ u.vy -= 26 * dt; ag.x += u.vx * dt; ag.z += u.vz * dt; ag.y += u.vy * dt; ag.yaw = turn(ag.yaw, face, dt * 6); if (u.fists && o.fire && Math.hypot(d, up) < 2.6 && !u.struck) this._blow(u, p.x - ag.x, up, p.z - ag.z, 40, 0.55, 17); if (app.solids.boxAt(ag.x, ag.y + 1, ag.z)) { u.vx *= -0.2; u.vz *= -0.2; } if (ag.y <= g && u.vy < 0) { ag.y = g; u.air = false; u.struck = false; const k = cl(-u.vy / 40, 0.2); app.particles.dustBurst(ag.x, g + 0.1, ag.z, 0, 0.8, 0, 2 * k + 0.4); app.fx.ring(ag.x, g + 0.2, ag.z, 16 * k); if (g < 1) app.decals.add(1, ag.x, ag.z, 1.6 * k + 0.6, 0.9); app.audio?.play?.('land_heavy', ag.x, g, ag.z, { gain: 1, ref: 26 }); app.cam.addShake(cl(0.7 * k - d / 90, 0, 0.6)); app.props.blast?.(ag.x, g, ag.z, 5 * k, 0.6, {}); app.crowd.alarm(ag.x, ag.z, 40, 2); if (u.first) { u.first = false; this.voice('super', ag.x, g + 1.5, ag.z); this.say('super', 6); } } return; }
    if (this.downT > 0) { ag.yaw = turn(ag.yaw, face, dt * 4); if (d < 4) this._go(u, ag.x - Math.sin(face) * 4, ag.z - Math.cos(face) * 4, 2, dt, 'walk', face); else this._still(u, 'idle_angry'); this.say('super', 5); return; }
    u.leapT = (u.leapT ?? 1.5 + R() * 2) - dt; const reach = Math.hypot(d, up);
    if (u.fists) {
      if (u.hit > 0) { ag.yaw = turn(ag.yaw, face, dt * 9); if ((u.hit -= dt) <= 0 && reach < 3) this._blow(u, p.x - ag.x, up, p.z - ag.z, u.combo > 1 ? 44 : 16, u.combo > 1 ? 0.6 : 0.3, u.combo > 1 ? 18 : 10); return; } if (h.sw > 0) return;
      if (reach < 2.4) { this._still(u, 'idle_angry'); if (o.fire) { u.combo = ((u.combo || 0) + 1) % 3; h.sw = 0.001; h.swT = 0.58; u.hit = 0.27; } return; } if (u.leapT <= 0 && o.fire && reach < 75 && (up > 2.2 || d > 13)) return this._leap(u, p, reach); this._go(u, p.x, p.z, d > 9 ? 13 : 6, dt, 'sprint'); return;
    }
    if (u.leapT <= 0 && (d > 38 || up > 45) && reach < 140) return this._leap(u, { x: p.x - Math.sin(face) * 12, y: Math.min(p.y, 30), z: p.z - Math.cos(face) * 12 }, reach); if (d > u.stand + 8 && up < 40) this._go(u, p.x, p.z, 3, dt, 'walk_fast'); else { ag.yaw = turn(ag.yaw, face, dt * 4); this._still(u, 'aim_rifle'); } if (o.fire && d < 90) this._shoot(u, dt, d, q);
  }
  _leap(u, p, reach) { const ag = u.ag, v = this.app.player.vel, T = cl(reach / 38, 0.45, 1.8), k = u.fists ? 0.7 : 0; u.air = true; u.struck = false; u.leapT = 3.2 + R() * 2.4; u.vx = (p.x + v.x * T * k - ag.x) / T; u.vz = (p.z + v.z * T * k - ag.z) / T; u.vy = (p.y + (u.fists ? v.y * T * k : 0) - ag.y) / T + 13 * T; this.app.people.play(ag.id, 'run', 0.1); this.app.particles.dustBurst(ag.x, ag.y + 0.1, ag.z, 0, 0.8, 0, 1.3); this.app.audio?.whoosh(ag.x, ag.y + 1, ag.z, 1); this.app.fx.ring(ag.x, ag.y + 0.2, ag.z, 8); }
  _blow(u, x, y, z, v, st, dmg) {
    const app = this.app, l = Math.hypot(x, y, z) || 1, r = this.downT > 0 ? 'down' : strike(app, x / l, cl(y / l, -0.4, 0.24), z / l, v, st, 'charge'); u.struck = true; u.leapT = Math.max(u.leapT, 1.2); if (r === 'perfect') { const a = u.ag; a.tough -= 1.5; this._back(a, -x, -z, 7); return; } if (r === 'down') return; const p = app.player.pos; app.audio?.punch(p.x, p.y + 1, p.z, 1.5); app.particles.sparks(p.x - x / l * 0.4, p.y + 1.2, p.z - z / l * 0.4, -x / l, 0.4, -z / l, 18, [0.6, 1, 0.4]); if (r === 'hit') app.particles.blood?.(p.x, p.y + 1.4, p.z); this.hurt(dmg * (r === 'blocked' ? 0.15 : r === 'broke' ? 0.6 : 1) * (1 / (app.skills?.foe || 1) * 0.5 + 0.5), 1);
  }
  // what gets through to him. At nothing left he goes down, and that costs him
  hurt(n, hard) { if (this.downT > 0) return; this.sinceHit = hard ? 0 : Math.min(this.sinceHit, 2); this.strain -= n; if (this.strain > 0) return; const app = this.app, p = app.player; this.strain = 0; this.downT = 4.2; this.knocked++; p.stagger = 4.2; if (app.powers.held) app.powers.letGo?.(); app.hero.once?.('stagger_back', 0.05, 1); app.cam.addShake(1); app.audio?.boom?.(p.pos.x, p.pos.y, p.pos.z); app.particles.blood?.(p.pos.x, p.pos.y + 1.3, p.pos.z); app.input?.rumble?.(1, 500); app.rep.nudge(0, -6, 'was beaten to the ground'); app.hud?.toast('He is down', 'It has never taken him this long to get up. Block (their blows glow green), strike back after a block, or get away and rest.', 'bad'); }

  // tear gas: it does nothing to his lungs, but he cannot see through it, and everybody else leaves
  throwGas(m) { const p = this.app.player.pos, a = R() * 6.28, r = 1 + R() * 3; this.gas.push({ x: m.x, y: m.y, z: m.z, tx: p.x + Math.cos(a) * r, tz: p.z + Math.sin(a) * r, sx: m.x, sy: m.y, sz: m.z, t: 0, T: 0.9 }); }
  _gas(dt) { const app = this.app; for (let i = this.gas.length - 1; i >= 0; i--) { const g = this.gas[i]; g.t += dt; if (g.t < g.T) { const k = g.t / g.T, e = app.solids.groundAt(g.tx, g.tz); g.x = g.sx + (g.tx - g.sx) * k; g.z = g.sz + (g.tz - g.sz) * k; g.y = g.sy + (e - g.sy) * k + Math.sin(k * 3.1416) * 3; app.particles.spawn(1, g.x, g.y, g.z, { size: 0.16, grow: 0.8, life: 0.8, alpha: 0.5, color: [0.8, 0.8, 0.78] }); continue; } if (!g.on) { g.on = true; g.y = app.solids.groundAt(g.tx, g.tz); app.audio?.play?.('sizzle', g.x, g.y, g.z, { gain: 0.5, ref: 8 }); app.crowd.alarm(g.x, g.z, 22, 1); } if (g.t > 10) { this.gas.splice(i, 1); continue; } if ((g.p = (g.p || 0) - dt) <= 0 && g.t < 8) { g.p = 0.11; const a = R() * 6.28; app.particles.spawn(1, g.x, g.y + 0.2, g.z, { vx: Math.cos(a) * 1.8, vy: 0.5 + R() * 0.6, vz: Math.sin(a) * 1.8, size: 0.5, grow: 1.5, life: 3.4, alpha: 0.34, color: [0.78, 0.78, 0.74], drag: 0.8, gravity: -0.1 }); } } }
}
function dx(a) { return Math.sin(a); } function dz(a) { return Math.cos(a); }
