// The recordings. assets/sound/sounds.json lists them; they are fetched and decoded in the background after the first
// click, the most needed kinds first. Until one is there (or if a browser cannot read it) the synthesised version plays.
const ORDER = ['impact', 'bed', 'wind', 'vehicle', 'crowd', 'step', 'weapon', 'misc'];

export class Bank {
  constructor(ctx, base = 'assets/sound/') {
    this.ctx = ctx; this.base = base; this.meta = {}; this.buf = new Map(); this.takes = new Map(); this.last = new Map(); this.failed = []; this.done = false;
    this.ready = this._load();
  }
  async _load() {
    try { const r = await fetch(this.base + 'sounds.json'); if (!r.ok) return; this.meta = await r.json(); } catch { return; }
    const names = Object.keys(this.meta).filter(n => this.meta[n].kind !== 'music').sort((a, b) => ORDER.indexOf(this.meta[a].kind) - ORDER.indexOf(this.meta[b].kind));
    let k = 0;
    const work = async () => {
      while (k < names.length) {
        const n = names[k++];
        try {
          const b = await this.ctx.decodeAudioData(await (await fetch(this.base + this.meta[n].file)).arrayBuffer()); this.buf.set(n, b);
          const m = /^(.*)_(\d+)$/.exec(n); if (m) { if (!this.takes.has(m[1])) this.takes.set(m[1], []); this.takes.get(m[1]).push(n); }
        } catch { this.failed.push(n); }
      }
    };
    await Promise.all([work(), work(), work()]); this.done = true;
  }
  has(n) { return this.buf.has(n) || this.takes.has(n); }
  get(n) { return this.buf.get(n) || null; }
  // one of the takes, never the same twice in a row; `pick` 0..1 always gives the same one (the horn of one car)
  take(n, pick = -1) {
    const l = this.takes.get(n); if (!l) return this.buf.get(n) || null;
    if (pick >= 0) return this.buf.get(l[Math.min(l.length - 1, Math.floor(pick * l.length))]);
    let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === this.last.get(n)) i = (i + 1) % l.length;
    this.last.set(n, i); return this.buf.get(l[i]);
  }
}
