// Sends only the changed rows of a float table to the graphics card. three uploads a whole texture whenever one value
// in it changes; the prop table is 1.5 MB and something in it moves in every frame.
// rows: one byte per texture row, 1 = changed (cleared here).
export function uploadRows(renderer, tex, rows) {
  const n = rows.length, runs = []; let changed = 0;
  for (let r = 0; r < n; r++) if (rows[r]) { const s = r; let last = r; while (r < n && r - last <= 6) { if (rows[r]) last = r; r++; } r = last; runs.push(s, last - s + 1); changed += last - s + 1; }
  rows.fill(0); if (!runs.length) return;
  const device = renderer?.backend?.isWebGPUBackend ? renderer.backend.device : null, gpu = device ? renderer.backend.get(tex)?.texture : null;
  if (!gpu || changed > n * 0.5 || runs.length > 60 || tex.version !== tex._sentVersion) { tex.needsUpdate = true; tex._sentVersion = tex.version; return; }
  const { width, data } = tex.image, stride = width * 16;
  for (let k = 0; k < runs.length; k += 2) device.queue.writeTexture({ texture: gpu, origin: [0, runs[k], 0] }, data, { offset: runs[k] * stride, bytesPerRow: stride, rowsPerImage: runs[k + 1] }, [width, runs[k + 1], 1]);
}
