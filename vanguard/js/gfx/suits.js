// His wardrobe: five sets of textures for the same suit. Only the body material changes, so the face, the eyes and every
// shader stay as they are.
import * as THREE from 'three/webgpu';

/** suits of earlier versions and the ones that took their place (old saves name them) */
export const OLD_SUITS = { standard: 'sovereign', parade: 'saint', ember: 'monarch', midnight: 'thunderhead', worn: 'baresteel' };
export class Wardrobe {
  constructor(app) { this.app = app; this.list = null; this.sets = new Map(); this.now = 'standard'; this.want = 'standard'; }
  async load() {
    this.base = new URL('../../assets/hero/', import.meta.url).href; this.list = await (await fetch(this.base + 'suits.json')).json();
    this.mats = [...new Set(this.app.hero.meshes.map(m => m.material).filter(m => m.name === 'body'))]; const m = this.mats[0]; this.sets.set('standard', { map: m.map, normal: m.normalMap, orm: m.roughnessMap }); return this;
  }
  names() { return Object.keys(this.list).filter(k => !this.list[k].hidden); }
  async wear(name) {
    name = OLD_SUITS[name] || name; if (!this.list[name]) name = 'sovereign'; this.want = name; let s = this.sets.get(name);
    if (!s) {
      const d = this.list[name], std = this.sets.get('standard'), loader = new THREE.TextureLoader(), get = async (f, like) => { const t = await loader.loadAsync(this.base + f); for (const k of ['flipY', 'colorSpace', 'wrapS', 'wrapT', 'anisotropy', 'channel', 'minFilter', 'magFilter']) t[k] = like[k]; t.needsUpdate = true; this.app.gfx.renderer.initTexture?.(t); return t; };
      const [map, orm, normal] = await Promise.all([get(d.color, std.map), get(d.orm, std.orm), d.normal === this.list.standard.normal ? std.normal : get(d.normal, std.normal)]); this.sets.set(name, s = { map, normal, orm });
    }
    if (this.want !== name) return false;                  // he picked another one meanwhile
    for (const m of this.mats) { m.map = s.map; m.normalMap = s.normal; m.roughnessMap = m.metalnessMap = s.orm; if (m.aoMap) m.aoMap = s.orm; } this.now = name; try { this.app.helmets?.wear(name); } catch (e) { console.error(e); } this.app.cape?.set(this.list[name].cape || ''); if (this.app.cape) this.app.cape.lines = !!this.list[name].lines; return true;
  }
}
