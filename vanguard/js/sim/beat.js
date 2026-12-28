// Officers on the beat. They walk the same pavements as everybody else, and their manners show how things stand: a salute
// for the hero the city loves, a hand on the radio for one it is not sure about, and nobody walks a beat in a war.
import { PSTATE as S } from './crowd.js';

export class Beat {
  constructor(app) { this.app = app; this.list = []; this.t = 6; this.chars = app.people.withTag('police'); }
  _spawn() {
    const C = this.app.crowd, app = this.app, rng = C.rng, p = app.player.pos, cam = app.gfx.camera, e = cam.matrixWorld.elements, near = C._nearBlocks(150); if (!near.length) return;
    for (let k = 0; k < 12; k++) {
      const b = near[Math.floor(rng() * near.length)], dir = rng() < 0.5 ? 1 : -1, lat = C._lat(dir), side = Math.floor(rng() * 4), t = 0.1 + rng() * 0.8, from = dir > 0 ? side : (side + 1) % 4, to = dir > 0 ? (side + 1) % 4 : side, a = C.corner(b, from, lat, {}), c = C.corner(b, to, lat, {}), x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t, d = Math.hypot(x - p.x, z - p.z);
      if (d < 26 || d > 170 || (d < 90 && p.y < 60 && (x - cam.position.x) * -e[8] + (z - cam.position.z) * -e[10] > 0)) continue;
      const ag = C._add(b, x, z, Math.atan2(c.x - a.x, c.z - a.z), S.WALK, { char: this.chars[Math.floor(rng() * this.chars.length)] }); if (!ag) return; ag.kind = 'police'; ag.beat = true; ag.gait = 'stroll'; ag.dir = dir; ag.lat = lat; ag.to = to; ag.tx = c.x; ag.tz = c.z; ag.t = 1e9; C._gait(ag); this.list.push({ ag, cd: 0, mode: null, t: 0 }); return;
    }
  }
  step(dt) {
    const app = this.app, C = app.crowd, P = app.people, rep = app.rep, p = app.player.pos, war = app.escalation.level > 0;
    if ((this.t -= dt) < 0) { this.t = 3; if (!war && rep.fear < 60 && this.list.length < 4) this._spawn(); }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const u = this.list[i], ag = u.ag, d = Math.hypot(p.x - ag.x, p.z - ag.z); if (!C.byPerson.has(ag.id) || C.byPerson.get(ag.id) !== ag) { this.list.splice(i, 1); continue; }
      if (ag.state === S.DOWN || ag.state === S.HELD) { u.mode = null; continue; } if (d > 260) { C.remove(ag); this.list.splice(i, 1); continue; } if (war && !ag.despawnAt) ag.despawnAt = app.time + 4; else if (!war) ag.despawnAt = 0;
      u.cd -= dt; const low = p.y - ag.y < 7;
      if (!u.mode) {
        if (ag.state !== S.WALK) continue; ag.t = 1e9; if (u.cd > 0 || d > 11 || !low || ag.crossing || app.powers.held) continue;
        if (rep.love > 55 && rep.fear < 35) { u.mode = 'salute'; u.t = 3.1; ag.state = S.SCRIPT; ag.speed = 0; P.play(ag.id, 'idle_a', 0.3); u.up = 0; }
        else if (rep.fear >= 35 || rep.love < 40) { u.mode = 'wary'; u.t = 14; ag.state = S.SCRIPT; ag.speed = 0; P.play(ag.id, 'phone_talk', 0.35); } continue;
      }
      if (ag.state !== S.SCRIPT) { u.mode = null; continue; }
      u.t -= dt; let a = Math.atan2(p.x - ag.x, p.z - ag.z) - ag.yaw; while (a > Math.PI) a -= 6.28318; while (a < -Math.PI) a += 6.28318; ag.yaw += Math.max(-dt * 5, Math.min(dt * 5, a));
      if (u.mode === 'salute') { if (!u.up && Math.abs(a) < 0.5) { u.up = 1; P.play(ag.id, 'salute', 0.24); u.t = 2.9; } else if (u.up === 1 && u.t < 0.4) { u.up = 2; P.play(ag.id, 'idle_a', 0.32); } }
      else if (u.t < 9 && !u.up) { u.up = 1; P.play(ag.id, 'idle_nervous', 0.4); }
      if (u.t < 0 || (u.mode === 'wary' && d > 20)) { u.mode = null; u.up = 0; u.cd = 22; ag.state = S.WALK; ag.t = 1e9; C._gait(ag); }
    }
  }
}
