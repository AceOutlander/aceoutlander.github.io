// Sponsors, out in the city: his face on the posters, billboards and big screens; the logo on his suit; a can on a
// rooftop with a short, small lift; people quoting the ads at him; and where a launch or a billboard stunt takes place.
// The deals themselves live in the phone (phone/sponsors.js). Invented companies, in-game money only.
import * as THREE from 'three/webgpu';
import { faceReady, paintBrands, POSTER_COLS, POSTER_ROWS, SCREEN_COLS, SCREEN_ROWS } from '../gfx/signs.js';
import { placeName } from '../world/names.js';
import { QUOTES, OWNQUOTES } from '../phone/brandtext.js';

const PEP = 1.12, PEP_TIME = 25, DRINK_GAP = 60;
// where the patch sits on him: bone, offset in metres, turn (tuned by eye in the game)
export const PATCH = { bone: 'upperarm_l', along: 0.42, out: 0.058, size: 0.085 };
const CAN = { p: [0.0605, 0.0184, 0.0078], lift: 0.05 };
const pick = a => a[Math.floor(Math.random() * a.length)];

export class SponsorWorld {
  constructor(app) { this.app = app; this.dirty = 2; this.pepT = 0; this.gapT = 0; this.dr = null; this.sayT = 70; this.paintT = 0; this.key = ''; }
  get S() { return this.app.phone?.os?.sponsors || null; }
  fresh() { this.dirty = 2; }

  // ---------------------------------------------------------------- places
  roof() { const p = this.app.player; return p.mode === 'ground' && p.pos.y > 12; }
  // somewhere a few streets away for a launch
  spot() {
    const app = this.app, p = app.player.pos, N = app.traffic?.net?.nodes; let best = null;
    if (Array.isArray(N) && N.length) for (let i = 0; i < 40; i++) { const n = N[Math.floor(Math.random() * N.length)], d = Math.hypot(n.x - p.x, n.z - p.z); if (d > 140 && d < 520 && (!best || Math.random() < 0.5)) best = n; }
    const x = best ? best.x : p.x + 220, z = best ? best.z : p.z + 60; return { x, y: 0, z, label: placeName(x, z) };
  }
  // one of the rooftop billboards, not too near
  board() {
    const app = this.app, p = app.player.pos, L = []; for (const q of app.props?.list || []) { if (q.type !== 'billboard_roof' || q.dead || q.loose) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 110 && d < 800) L.push(q); }
    if (!L.length) return null; const q = pick(L); return { x: q.x, y: q.y + 3, z: q.z, label: placeName(q.x, q.z) };
  }
  cheer(x, z) { this.app.crowd?.cheer?.(x, z, 30); }

  // ---------------------------------------------------------------- the can
  _can(b) {
    const hand = this.app.hero?.bones?.hand_r; if (!hand) return null;
    if (!this.can) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.6 })); m.castShadow = false; m.frustumCulled = false; this.can = m; const s = new THREE.Vector3(); hand.getWorldScale(s); const k = 1 / (s.x || 1); m.scale.setScalar(k); m.position.set(CAN.p[0] * k, (CAN.p[1] + CAN.lift) * k, CAN.p[2] * k); hand.add(m); }
    this.can.material.color.set(b.col); this.can.visible = true; return this.can;
  }
  // '' when he drinks it, otherwise why not
  drink(b) {
    const app = this.app; if (this.dr) return 'You are already having one.'; if (this.gapT > 0) return `You just had one. Give it ${Math.ceil(this.gapT)} seconds.`; if (app.rival?.fighting || app.powers?.held) return 'Not right now.';
    this._can(b); this.dr = { b, t: 0, st: 0 }; this.gapT = DRINK_GAP; const H = app.hero; H?.once?.(H.first('hold_one_hand', 'grab_one_hand', 'phone_hold'), 0.15); return '';
  }
  _drink(dt) {
    const d = this.dr, app = this.app, H = app.hero; d.t += dt;
    if (d.st === 0 && d.t > 1.5) { d.st = 1; H?.once?.(H.first('throw_one_hand', 'punch_r'), 0.1); }          /* finishes it and tosses the can over his shoulder */
    if (d.st === 1 && d.t > 1.95) { d.st = 2; if (this.can) this.can.visible = false; this.pepT = PEP_TIME; app.player.pep = PEP; app.audio?.ui?.('notify'); app.hud?.toast(d.b.name, `${d.b.slogan} You feel faster for ${PEP_TIME} seconds.`); }
    if (d.t > 2.6) this.dr = null;
  }

  // ---------------------------------------------------------------- the patch on his suit
  _patch(b) {
    const bone = this.app.hero?.bones?.[PATCH.bone]; if (!bone) return;
    if (!this.pm) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.pc = c; this.pt = t;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, transparent: true })); m.frustumCulled = false; m.castShadow = false; this.pm = m;
      /* Sit it on the outside of the upper arm, whatever way the bone happens to point: half way down the arm, pushed out
         from the body along the line between the shoulders, facing outwards, its top towards the shoulder. */
      const B = this.app.hero.bones, V = () => new THREE.Vector3(), a = bone.getWorldPosition(V()), e = (B.forearm_l || bone).getWorldPosition(V()), r = (B.upperarm_r || bone).getWorldPosition(V());
      const axis = V().subVectors(a, e).normalize(), out = V().subVectors(a, r); out.addScaledVector(axis, -out.dot(axis)).normalize(); const side = V().crossVectors(axis, out).normalize();
      const pos = V().lerpVectors(a, e, PATCH.along).addScaledVector(out, PATCH.out), wq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, axis, out)), bq = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
      const sc = V(); bone.getWorldScale(sc); m.scale.setScalar(PATCH.size / (sc.x || 1)); bone.worldToLocal(pos); m.position.copy(pos); m.quaternion.copy(bq.multiply(wq)); bone.add(m);
    }
    this.pm.visible = !!b; if (!b) return;
    const g = this.pc.getContext('2d'), n = 128; g.clearRect(0, 0, n, n); g.fillStyle = b.col; g.beginPath(); g.roundRect(4, 4, n - 8, n - 8, 22); g.fill(); g.strokeStyle = b.ink; g.lineWidth = 5; g.stroke();
    g.fillStyle = b.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; const words = b.name.split(' ').slice(0, 2), fs = words.length > 1 ? 30 : 36; g.font = `900 ${fs}px system-ui, sans-serif`;
    words.forEach((w, i) => g.fillText(w, n / 2, n / 2 + (i - (words.length - 1) / 2) * (fs + 4), n - 22)); this.pt.needsUpdate = true;
  }

  step(dt) {
    const app = this.app, S = this.S; if (!S) return; if (S.world !== this) { S.world = this; this.dirty = 2; }
    if (this.gapT > 0) this.gapT -= dt; if (this.dr) this._drink(dt);
    if (this.pepT > 0 && (this.pepT -= dt) <= 0) app.player.pep = 1;
    if (!this.faced && faceReady()) { this.faced = true; this.dirty = 2; }
    // repaint what changed, one picture a frame so nothing stutters
    if (this.dirty && (this.paintT -= dt) <= 0) {
      const G = app.propGfx, F = S.faces();
      if (this.dirty === 2) { if (G?.posters) paintBrands(G.posters, POSTER_COLS, POSTER_ROWS, F); this.dirty = 1; this.paintT = 0.25; }
      else { if (G?.screens) paintBrands(G.screens, SCREEN_COLS, SCREEN_ROWS, F); this.dirty = 0; const b = S.patch, key = b ? [b.id, b.name, b.col].join('|') : ''; const P = app.player; if (key !== this.key) { if (!this.pm && b && !(P.mode === 'ground' && (P.speed || 0) < 1.5)) this.dirty = 1; else { this.key = key; try { this._patch(b); } catch (e) { console.error(e); } } }          /* it is first sewn on while he stands, arms at his sides */ }
    }
    // people quote the ads at him
    if ((this.sayT -= dt) <= 0) {
      this.sayT = 70 + Math.random() * 60; const p = app.player, F = S.faces();
      if (F.length && p.mode === 'ground' && (p.speed || 0) < 7 && app.rep.fear < 55 && !app.rival?.fighting && (app.crowd?.around?.(p.pos.x, p.pos.z, 14) || []).some(a => !a.dead && !a.hurt)) {
        const q = S.s.quotes.length && Math.random() < 0.6 ? S.by(S.s.quotes[0]) : null, b = q && F.includes(q) ? q : pick(F);
        app.hud?.toast('Somebody in the crowd', pick(b.own ? OWNQUOTES : QUOTES).replace(/\{(\w+)\}/g, (_, k) => k === 'prod' ? b.what.toLowerCase() : k === 'what' ? b.what.toLowerCase() : b[k] ?? ''));
      }
    }
  }
}
