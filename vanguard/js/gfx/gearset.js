// The things he carries, as models made in Blender (tools/vanguard/fortress/gear.py). This file loads them the first time one is taken out
// and puts each where the old shapes were: the same grips, the same length, the same way round.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { FortLook } from '../world/fortlook.js';
import { gearMaterial, prep, U } from './gearmat.js';

// what each thing is made of (further pieces belong to a higher level), and how strongly its light answers to sim/gear.js
const REAL = { bulwark: [['g_shield', 'g_shield2', 'g_shield3'], 14], dawnspear: [['g_spear', 'g_spear2', 'g_spear3'], 1.3], warhammer: [['g_hammer', 'g_hammer2', 'g_hammer3'], 0.8], sunblade: [['g_blade', 'g_blade2', 'g_blade3'], 0.6], skychain: [['g_chain'], 14], gauntlets: [['g_glove', 'g_glove2', 'g_glove3', 'g_fist', 'g_fist3'], 0.75, [1, 2, 3, 1, 3]], sheath: [['g_sheath'], 1], drone: [['g_drone', 'g_fan'], 0.9, [1, 1]], medkit: [['g_medkit'], 1], smoke: [['g_smoke'], 0.8], trap: [['g_trap'], 1.1], flares: [['g_flare'], 1.4] }, FANS = [[-0.16, 0.012, -0.1], [-0.16, 0.012, 0.1], [0.16, 0.012, -0.1], [0.16, 0.012, 0.1]];
export class GearSet {
  constructor(app) { this.app = app; this.far = app.gfx.preset.label === 'Low'; this.mats = {}; this.glow = {}; }
  has(k) { return !!REAL[k]; }
  look() { return (this.L ||= new FortLook(this.app, { small: true, base: 'gear', dim: true })); }
  // a group that can be placed at once; the model arrives in it a moment later. stowed: the copy he wears on his back or hip
  make(k, stowed = false) {
    const [ids, f, from] = REAL[k], G = new THREE.Group(), glow = (this.glow[k] ||= uniform(1)), parts = k === 'gauntlets' ? [-1, 1].map(s => { const g = new THREE.Group(); g.scale.x = s; G.add(g); return g; }) : [G];
    G.glow = { get emissiveIntensity() { return glow.value / f; }, set emissiveIntensity(v) { glow.value = v * f; } }; G.tiers = []; ids.forEach((id, i) => { const own = (id === 'g_fan' ? FANS : parts).map((o, j) => { const g = new THREE.Group(); if (id === 'g_fan') { g.position.fromArray(o); g.scale.x = j % 3 ? -1 : 1; G.add(g); } else o.add(g); return g; }); G.tiers.push(own); if (id === 'g_fan') G.fans = own; if (id.startsWith('g_fist')) (G.fists ||= []).push(own); this._fill(id, own, k, glow, stowed); void i; });
    G.level = n => G.tiers.forEach((t, i) => t.forEach(o => { o.visible = n >= (from ? from[i] : i + 1); })); return G;
  }
  async _fill(id, parts, k, glow, stowed) {
    const L = this.look(); try {
      await L.list(); const g = (await L.part(id)).map(prep), I = L.index.chunks[id], mat = (this.mats[id] ||= gearMaterial({ s: I.s, c: I.c, blade: k === 'sunblade', glow }));
      for (const o of parts) { const put = (i, on) => { const m = new THREE.Mesh(g[Math.min(i, g.length - 1)], mat); m.name = id; m.position.fromArray(I.c); m.scale.setScalar(I.s); m.castShadow = !on; m.receiveShadow = on; if (!on) m.layers.set(3); o.add(m); }; put(this.far || stowed ? 1 : 0, true); put(this.far || stowed ? 2 : 1, false); }
    } catch (e) { console.warn('gear model', id, e); }
  }
  // Each of them is drawn once, far below the ground, while the game is loading: without this the first thing he took out held everything up for a second.
  /* the same while he plays: one after the other, each stays below the ground until nothing of it is missing */
  async warmQuietly(keys = Object.keys(REAL)) {
    const wait = ms => new Promise(r => setTimeout(r, ms)), B = this.app.background, has = G => G.tiers.every(t => t.every(o => { let n = 0; o.traverse(q => { if (q.isMesh) n++; }); return n > 1; }));
    for (const k of keys) { const G = this.make(k); G.position.set(this.app.player.pos.x, -300, this.app.player.pos.z); this.app.gfx.scene.add(G); for (let i = 0; i < 80 && !has(G); i++) await wait(50); G.traverse(o => { o.visible = true; o.frustumCulled = false; }); await wait(200); if (B) await B.quiet(8000, 250); G.removeFromParent(); await wait(120); }
  }
  async warm(then = null, keys = Object.keys(REAL)) {
    const wait = ms => new Promise(r => setTimeout(r, ms)), B = this.app.background, list = keys.map(k => { const G = this.make(k); G.position.set(this.app.player.pos.x, -300, this.app.player.pos.z); this.app.gfx.scene.add(G); return G; }), has = G => G.tiers.every(t => t.every(o => { let n = 0; o.traverse(q => { if (q.isMesh) n++; }); return n > 1; }));
    for (let i = 0; i < 80 && !list.every(has); i++) await wait(50); for (const G of list) G.traverse(o => { o.visible = true; o.frustumCulled = false; }); await wait(250); if (B) { await B.settled(); await wait(120); } if (then) await then().catch(e => console.warn('late warm-up failed', e)); for (const G of list) G.removeFromParent();
  }
  /* the lamps nearest to him, for their glints in the metal; now and then is often enough */
  frame(dt) {
    const app = this.app; U.night.value = app.daytime?.night ?? app.env.nightU.value; if ((this.t = (this.t || 0) - dt) > 0) return; this.t = 0.4; const p = app.player.pos, L = app.nightlights?.lamps || app.nights?.lamps || []; let b = this.best || (this.best = [0, 1, 2, 3].map(() => ({ d: 0, q: null }))); for (const o of b) { o.d = 2500; o.q = null; }
    for (const q of L) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d >= b[3].d) continue; b[3].d = d; b[3].q = q; b.sort((u, w) => u.d - w.d); } let st = 0; for (const o of b) if (o.q) st += 1 / (1 + (o.d + (p.y - (o.q.y || 0)) ** 2) / 110); U.street.value = Math.min(1, st); /* how much of the lit street he stands in */ for (let i = 0; i < 4; i++) { const v = U.lamps.array[i], q = b[i].q; q ? v.set(q.x, (q.y || 0) + 6.2, q.z, 1) : v.set(0, 9999, 0, 0); }
  }
  // the links of the chain: many of one piece
  links(n) {
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const m = new THREE.InstancedMesh(g0, new THREE.MeshBasicMaterial(), n); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
    (async () => { const L = this.look(); try { await L.list(); const src = prep((await L.part('g_link'))[1]), I = L.index.chunks.g_link, g = src.clone(), p = src.attributes.position, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { P[i * 3] = p.getX(i) * I.s + I.c[0]; P[i * 3 + 1] = p.getY(i) * I.s + I.c[1]; P[i * 3 + 2] = p.getZ(i) * I.s + I.c[2]; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.geometry = g; m.material = gearMaterial({ s: 1, c: [0, 0, 0] }); } catch (e) { console.warn('gear model g_link', e); } })();
    return m;
  }
}
