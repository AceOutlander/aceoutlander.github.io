// Living in the penthouse (world/penthouse.js): what each corner of it does, the suits on their stands, the front pages
// on the wall, and the way back there. E uses what he stands at.
import { hush, pressing } from './quiet.js';
import { FurnUse } from './furnuse.js';
import * as THREE from 'three/webgpu';
import { float, vec3, normalWorld, positionLocal, smoothstep, texture, uv, uniform, saturate, mix } from 'three/tsl';

const USE = { suits: 'Change suit', training: 'Train', trophies: 'Read the record', bed: 'Rest', screen: 'Next story' };
const PARTS = ['the morning', 'midday', 'the evening light', 'dusk', 'night'];

export class Home {
  constructor(app) {
    this.app = app; this.pent = app.penthouse; this.near = null; this.dirty = true; this.lit = uniform(1); this.known = false; this.t = 0; this.asleep = 0; this.furn = new FurnUse(app);
    const v = this.veil = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;background:#050506;opacity:0;pointer-events:none;transition:opacity .55s ease;z-index:30'; document.body.append(v);
    app.progress.onPage = () => { this.dirty = true; };
  }
  get pos() { return this.pent.spawn; }

  // ---------------------------------------------------------------- suits on stands
  // His own suit, stood still in one pose and without the head: one shape, five sets of cloth.
  build() {
    const app = this.app, H = app.hero, mesh = H.meshes.find(m => m.material.name === 'body' && /LOD0/.test(m.name + m.parent?.name)) || H.meshes[0], sk = mesh.skeleton, keep = sk.bones.map(b => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
    const clip = H.clips[H.first('idle', 'idle_a', 'idle_calm', 'stand') || Object.keys(H.clips).find(n => /idle/.test(n) && !/hover|hold|fly/.test(n))];
    if (clip) { const mx = new THREE.AnimationMixer(H.model); mx.clipAction(clip).play(); mx.setTime(0.01); H.root.updateMatrixWorld(true); this._bake(mesh, sk); mx.stopAllAction(); mx.uncacheRoot(H.model); } else { H.root.updateMatrixWorld(true); this._bake(mesh, sk); }
    for (const [b, p, q, s] of keep) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(s); } H.root.updateMatrixWorld(true);
    const g = this.group = new THREE.Group(), std = mesh.material; g.name = 'suit_stands'; this.stands = [];
    const cap = new THREE.MeshStandardNodeMaterial({ color: '#1b1c1f', roughness: 0.45, metalness: 0.6 });
    for (const [i, a] of this.pent.alcoves.entries()) {
      const m = new THREE.MeshStandardNodeMaterial(); m.name = 'stand_' + a.name; m.map = std.map; m.normalMap = std.normalMap; m.normalScale.copy(std.normalScale); m.roughnessMap = m.metalnessMap = std.roughnessMap; m.roughness = std.roughness; m.metalness = std.metalness; m.envMapIntensity = 1; m.side = THREE.DoubleSide;
      // no sky in there: a lamp over the shoulders, a bright line on each side, the room in front
      const n = normalWorld, lamp = saturate(n.y).mul(0.95).mul(smoothstep(0.1, 1.7, positionLocal.y).mul(0.6).add(0.4)), edge = n.x.abs().pow(1.5).mul(0.55), front = saturate(n.z.negate()).mul(0.5);          /* they look along -z of the world */
      const c = this._maps ||= []; const t = texture(std.map, uv()); c.push(t); m.aoNode = float(0.22); m.emissiveNode = t.rgb.mul(vec3(0.94, 0.98, 1.05)).mul(lamp.add(edge).add(front).add(0.12)).mul(this.lit); 
      const o = new THREE.Mesh(this.geo, m), p = new THREE.Mesh(this.capGeo, cap); o.add(p); o.position.set(a.x, a.y, a.z); o.rotation.y = a.yaw; o.castShadow = false; o.receiveShadow = false; g.add(o); this.stands.push({ o, m, t, name: a.name.toLowerCase().replace(/\s/g, '') }); void i;
    }
    if (app.helmets?.ready) for (const s of this.stands) app.helmets.stand(s.name, this.sk, this.boneAt).then(h => s.o.add(h)).catch(e => console.warn('stand helmet', e));
    app.gfx.scene.add(g); return this;
  }
  _bake(mesh, sk) {
    const G = mesh.geometry, P = G.attributes.position, N = G.attributes.normal, n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), inv = this.app.hero.root.matrixWorld.clone().invert().multiply(mesh.matrixWorld), nm = new THREE.Matrix3().setFromMatrix4(inv);
    const hi = sk.bones.findIndex(q => q.name === 'head'), under = new Set(); this.boneAt = {}; for (const q of sk.bones) if (q.name === 'head' || q.name === 'neck') this.boneAt[q.name] = this.app.hero.root.matrixWorld.clone().invert().multiply(q.matrixWorld); this.sk = sk; sk.bones.forEach((q, j) => { for (let k = q; k; k = k.parent) if (k === sk.bones[hi]) { under.add(j); break; } });
    const J = G.attributes.skinIndex, W = G.attributes.skinWeight, isHead = new Uint8Array(n), neck = sk.bones.find(q => /^neck/.test(q.name)), nk = neck ? sk.bones.indexOf(neck) : -1; let low = 1e9;
    for (let i = 0; i < n; i++) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(N, i).multiplyScalar(0.01).add(a); mesh.applyBoneTransform(i, a); mesh.applyBoneTransform(i, b); b.sub(a).applyMatrix3(nm).normalize(); a.applyMatrix4(inv); a.toArray(pos, i * 3); b.toArray(nor, i * 3);
      let h = 0; for (let k = 0; k < 4; k++) { const j = J.getComponent(i, k), w = W.getComponent(i, k); if (under.has(j)) h += w; else if (j === nk) h += w * 0.45; } isHead[i] = h > 0.42 ? 1 : 0; low = Math.min(low, a.y);
    }
    const ix = G.index.array, out = []; const rim = new THREE.Vector3(); let rn = 0, rr = 0; const edge = []; for (let k = 0; k < ix.length; k += 3) { const q = isHead[ix[k]] + isHead[ix[k + 1]] + isHead[ix[k + 2]]; if (!q) out.push(ix[k], ix[k + 1], ix[k + 2]); else if (q < 3) for (let u = 0; u < 3; u++) if (!isHead[ix[k + u]]) edge.push(ix[k + u]); }
    for (const e of edge) { rim.x += pos[e * 3]; rim.y += pos[e * 3 + 1]; rim.z += pos[e * 3 + 2]; rn++; } rim.divideScalar(rn || 1); for (const e of edge) rr = Math.max(rr, Math.hypot(pos[e * 3] - rim.x, pos[e * 3 + 2] - rim.z)); for (let i = 0; i < n; i++) pos[i * 3 + 1] -= low; rim.y -= low;
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', G.attributes.uv.clone()); g.setIndex(out); g.computeBoundingSphere();
    rr = Math.min(rr, 0.075) * 0.94; this.rim = { y: rim.y, r: rr, n: rn }; this.capGeo = new THREE.LatheGeometry([[0, 0.05], [rr * 0.35, 0.046], [rr * 0.75, 0.028], [rr, 0], [rr, -0.09]].map(p => new THREE.Vector2(...p)).reverse(), 28); this.capGeo.translate(rim.x, rim.y + 0.004, rim.z);
  }
  // the four other sets of cloth, half size, fetched quietly once he is out playing
  async load() {
    const W = this.app.wardrobe, L = new THREE.ImageBitmapLoader(); L.setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' });
    const std = W.sets.get('standard'), get = async (f, like) => { const t = new THREE.Texture(await L.loadAsync(W.base + f)); for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'anisotropy', 'channel', 'minFilter', 'magFilter']) t[k] = like[k]; t.flipY = false; t.generateMipmaps = true; t.needsUpdate = true; return t; };
    for (const s of this.stands) { const d = W.list[s.name]; if (!d || s.name === 'standard') continue; const map = await get(d.color, std.map), orm = await get(d.orm, std.orm), n = d.normal === W.list.standard.normal ? std.normal : await get(d.normal, std.normal); s.m.map = map; s.t.value = map; s.m.roughnessMap = s.m.metalnessMap = orm; s.m.normalMap = n; await new Promise(r => setTimeout(r, 120)); }
    this.loaded = true;
  }

  // ---------------------------------------------------------------- what he can do there
  hint() { if (this.app.decor?.on) return []; const q = this.app.stores?.hint() || this.app.stadium?.hint() || this.app.staff?.hint() || this.app.silo?.hint() || this.app.amends?.hint(); if (q) return q; const f = this.app.fort?.hint(); if (f) return f; const lift = this.atHome && this.pent.down.hint(); if (lift) return lift; const h = this.near && !this.asleep ? [['grab', this.near.id === 'screen' ? 'Next story' : USE[this.near.id]]] : this.atHome && !this.asleep ? this.furn.hint() : null; return this.atHome ? [...(h || []), ['slam', 'Decorate']] : h; }
  step(dt, input) {
    const app = this.app, p = app.player.pos, P = this.pent; this.t += dt; if (!this.loading && this.t > 3) { this.loading = true; this.load().catch(e => console.warn('suit stands', e)); }
    if (!this.told && this.t > 75 && app.escalation.level === 0 && !app.params?.nolock) { this.told = true; app.hud.toast('Home', `Your penthouse is on the roof near ${this.street()}. It is marked on the map.`); }
    this.atHome = !app.siege?.on && !!app.decor?.where(p.x, p.y + 0.6, p.z) && app.player.mode === 'ground' && !app.powers.held; if (app.decor?.on) { this.near = null; return; } if (this.atHome && !this.asleep && input.pressed('slam')) { input.state.slam.pressed = false; app.decor.enter(); return; }
    this._room(); this.near = null; this.furn.near = null; if (this.atHome && !this.asleep && P.down.hint()) { if (input.pressed('grab')) { input.state.grab.pressed = false; P.down.use(); } return; } if (this.atHome) { const st = P.inside(p.x, p.y + 0.6, p.z) && P.stations.some(s => Math.abs(s.y - p.y) < 1.2 && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 0.3); if (this.furn.step(input, st ? 0.62 : 1.15)) return; }          /* right in front of a piece of furniture the piece comes first, otherwise the corner he stands in */ if (!P.inside(p.x, p.y + 0.6, p.z) || app.powers.held) return; let best = 1; for (const s of P.stations) { if (Math.abs(s.y - p.y) > 1.2) continue; const d = Math.hypot(s.x - p.x, s.z - p.z) / (s.r + 0.3); if (d < best) { best = d; this.near = s; } }
    if (this.near && !this.asleep && input.pressed('grab')) { input.state.grab.pressed = false; this.use(this.near.id); }
  }
  // The lower floor and the bar came later: whatever he had put where they are now goes into storage, once per game.
  _room() {
    const app = this.app, D = app.decor, own = app.phone?.os?.s?.own, U = this.pent.down.upBoxes; if (!D || D.on || !own || !U || own.n_floors) return; own.n_floors = 1;
    const L = D.items.filter(i => { if (i.place !== 'home') return false; const B = D._box(i), a = this.pent.local(B[0], B[1], B[2]), b = this.pent.local(B[3], B[4], B[5]), lo = a.map((v, k) => Math.min(v, b[k]) + 0.03), hi = a.map((v, k) => Math.max(v, b[k]) - 0.03); if (hi[1] < 0) return false; return [...U.map(q => [q[0], q[1] - 4.2, q[2], q[3], q[4] - 4.2, q[5]]), [-5.6, 0, -16.4, 4.6, 3, -13.9]].some(q => lo[0] < q[3] && hi[0] > q[0] && lo[1] < q[4] && hi[1] > q[1] && lo[2] < q[5] && hi[2] > q[2]); });
    for (const i of L) D._drop(i); if (L.length) { app.hud?.toast('Home', `${L.length === 1 ? 'One piece' : L.length + ' pieces'} stood where the stairs, the bar and the dining table are now. You find ${L.length === 1 ? 'it' : 'them'} in storage.`); app.progress?.save?.(); }
  }
  street() { const p = this.pos; return this.app.placeName ? this.app.placeName(p.x, p.z) : 'downtown'; }
  use(id) {
    const app = this.app;
    if (id === 'suits') { const p = app.player, s = this.near; p.pos.set(s.x, p.pos.y, s.z); p.prev.copy(p.pos); p.view.copy(p.pos); p.yaw = s.yaw + Math.PI; app.menu.page('suits'); } else if (id === 'training') app.menu.page('training'); else if (id === 'trophies') app.menu.page('record');
    else if (id === 'screen') { app.audio?.ui('tap'); if (!app.broadcast.skip()) app.hud.toast('Meridian 7', 'Nothing new on the news. A quiet day.'); }
    else if (id === 'bed') this.rest();
  }
  dark(f, s = 750) { if (this.asleep) return; this.asleep = 1; this.veil.style.opacity = 1; setTimeout(() => { f(); setTimeout(() => { this.veil.style.opacity = 0; this.asleep = 0; }, s); }, 620); }
  rest(sure = false) {
    /* Only soldiers or worse keep him awake. Police who cover for him, or who are merely looking, are gone by morning: no penalty. */
    const app = this.app, D = app.daytime, E = app.escalation; if (E.level >= 3 && !E.cover) { const s = E.eta; app.hud.toast('Home', `${E.who}${E.why ? ': ' + E.why : ''}. No sleep until they stop. Clear in about ${s > 90 ? Math.round(s / 60) + ' minutes' : Math.max(5, Math.round(s / 5) * 5) + ' seconds'}${E.hidden ? ', sooner while you stay hidden here' : ''}.`); return; }
    const cleared = !E.level ? '' : E.cover ? ' The police tidied up for you while you slept.' : ' By morning they had stopped looking for you.';
    const why = pressing(app); if (why && !sure) { app.saga.ask({ who: 'Home', text: `You could sleep. But ${why}.`, css: '#9bd2ff', t: 20, def: 0, a: [['Stay up', 'Go and deal with it'], ['Sleep anyway', 'Somebody else handles it. Nothing is held against you']], pick: i => { if (i === 1) this.rest(true); } }); return; }
    this.dark(() => { hush(app); if (cleared) E.standDown(); const L = [8.2, 12.5, 17.6, 19.5, 22.5], i = L.findIndex(h => h > D.hour + 1.5), n = i < 0 ? 0 : i; const hrs = ((L[n] - D.hour) % 24 + 24) % 24 || 24; for (const q of app.phone?.feed?.posts || []) if (Number.isFinite(q.t)) q.t -= hrs * 3600;          /* what was posted before he slept is hours old now */ const good = this.furn.rested(app.decor?.where(app.player.pos.x, app.player.pos.y + 0.6, app.player.pos.z)?.name); if (i < 0) D.day++; D.set(L[n]); D.mode = 'cycle'; D.rush = 0; app.progress.save(); app.hud.toast('Home', `You sleep until ${PARTS[n]}. It is ${D.clock()}.${cleared}${good}`); });
  }
  // from the pause menu
  goto() {
    const app = this.app, s = this.pos; if (app.powers.held || app.escalation.level >= 3 && !app.escalation.cover) { app.hud.toast('Home', app.powers.held ? 'Put down what you are holding first.' : 'You would lead them straight to your door.'); return; }
    this.dark(() => { app.player.teleport(s.x, s.y + 0.02, s.z); app.player.mode = 'ground'; app.player.yaw = app.cam.yaw = s.yaw; app.cam.pitch = 0; }, 350);
  }

  frame() {
    const app = this.app, c = app.gfx.camera.position, d = Math.hypot(c.x - this.pos.x, c.y - this.pos.y, c.z - this.pos.z), on = app.warming || this.pent.down.vis.has('p_wardrobe'); if (!this.group) return; this.group.visible = on;
    if (on) for (const s of this.stands) s.o.visible = app.warming || s.name !== (app.wardrobe.now || 'standard'); this.lit.value = app.fort?.here ? 1.5 : 0.62 - 0.2 * app.env.nightU.value;
    if (this.dirty && d < 420) { this.dirty = false; const L = app.progress.pages.slice().reverse(); for (let i = 0; i < 8; i++) this._hang(i, L[i]); }
  }
  _hang(i, p) {
    const key = p ? p.headline + (p.img ? 1 : 0) : ''; this.hung ||= []; if (this.hung[i] === key) return; this.hung[i] = key; if (!p) { this.pent.setPage(i, null); return; } if (typeof p.img !== 'string') { this.pent.setPage(i, p); return; }
    const im = new Image(); im.onload = () => { if (this.hung[i] === key) this.pent.setPage(i, { ...p, img: im }); }; im.onerror = () => this.pent.setPage(i, { ...p, img: null }); im.src = p.img;
  }
}
