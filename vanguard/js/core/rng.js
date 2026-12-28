// Seeded random numbers (mulberry32): the same seed always builds the same city and the same crowd.
export function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = list => list[Math.floor(r() * list.length) % list.length];
  r.chance = p => r() < p;
  r.fork = () => makeRng(Math.floor(r() * 4294967296));
  return r;
}
