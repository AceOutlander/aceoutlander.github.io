// Runs on a thread of its own from the first moment: asks for every file the loading will need, many at a time, so the downloads
// run side by side and do not wait for the city to be built. The files land in the browser's cache, where the loaders find them.
self.onmessage = async e => {
  const { base, list, many } = e.data; let i = 0, stop = false; self.onmessage = () => { stop = true; };
  const one = async () => { while (i < list.length && !stop) { const u = list[i++]; try { const r = await fetch(base + u); await r.arrayBuffer(); } catch { /* the loader will say so itself */ } } };
  await Promise.all(Array.from({ length: many }, one)); self.postMessage(i);
};
