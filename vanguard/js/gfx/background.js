// The first time a thing is drawn the graphics card needs a program for it, and making one takes a tenth to half a second in which
// the whole picture stands still. While he plays they are made in the background instead: the thing stays out of the picture until its
// program is ready, and nothing waits. Writing the program's text takes 10 ms as well, so there is one new text in a frame at most. What is on the screen already, and the full-screen passes the picture is made of, are not left out.
export class Background {
  constructor(app) {
    this.app = app; this.on = false; this.waiting = 0; this.made = 0; this.missed = 0; this.frame = -1; this.photo = false; this.later = []; const P = this.P = app.gfx.renderer._pipelines; if (!P?.getForRender || !P.isReady || !app.gfx.isWebGPU) return; const get = P.getForRender.bind(P), self = this;
    P.getForRender = function (e, promises = null) {
      if (promises !== null || !(app.playing || self.on) || e.object.isQuadMesh || P.get(e).pipeline !== undefined) return get(e, promises);
      const L = [], r = get(e, L); if (L.length) { self.waiting++; self.made++; Promise.all(L).finally(() => { self.waiting--; }); } return r;
    };
    const ready = P.isReady.bind(P); P.isReady = e => { const r = ready(e); if (!r) this.missed++; return r; };
    /* NOT is thrown from inside and caught one step out: that thing is simply not in the picture this time */
    const N = app.gfx.renderer._nodes, text = N.getForRender.bind(N), NOT = { later: true }, D = app.gfx.renderer, draw = D._renderObjectDirect;
    N.getForRender = function (e) {
      if (!(app.playing || self.on) || e.object.isQuadMesh || N.get(e).nodeBuilderState !== undefined || N.nodeBuilderCache.has(N.getForRenderCacheKey(e)) || P.get(e).pipeline !== undefined) return text(e);
      if (self.photo && !self.on) { self.later.push(() => text(e)); throw NOT; } if (self.frame === app.frame && !self.on) throw NOT; const t = performance.now(), r = text(e); if (performance.now() - t > 2) self.frame = app.frame; return r;
    };
    /* and a thing that cannot be drawn at all is left out for good, by itself: the rest of the picture is not lost with it */
    const bad = new WeakMap(); D._renderObjectDirect = function (o, ...a) { if (bad.get(o) > 2) return; try { return draw.call(this, o, ...a); } catch (e) { if (e === NOT) { self.missed++; return; } bad.set(o, (bad.get(o) || 0) + 1); console.error('not drawn: ' + (o.name || o.type) + ' in ' + (o.parent?.name || o.parent?.type), e); } };
  }
  /* once a frame: a text that a photo asked for, by itself, in a frame that is not late */
  step(dt) { if (this.later.length && (dt < 0.03 || ++this.held > 30)) { this.held = 0; this.frame = this.app.frame; try { this.later.shift()(); } catch (e) { console.warn('text', e); } } }
  /* until nothing has been left out of a picture for a while */
  async quiet(ms = 20000, still = 400) { const t = performance.now(); let m = this.missed, since = t; while (performance.now() - t < ms) { await new Promise(r => setTimeout(r, 60)); if (this.missed !== m || this.waiting || this.later.length) { m = this.missed; since = performance.now(); } else if (performance.now() - since > still) return; } }
  // until everything that was asked for is there
  async settled(ms = 15000) { const t = performance.now(); while (this.waiting && performance.now() - t < ms) await new Promise(r => setTimeout(r, 30)); }
}
