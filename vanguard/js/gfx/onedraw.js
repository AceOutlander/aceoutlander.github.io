// Many kinds of the same sort of thing (people, cars) drawn in one go: their shapes stand end to end in one buffer, and a table tells the
// graphics card which part to draw how often. Preparing a draw costs the processor far more than the card, so thirty kinds cost as much as one.
// A list holds { mesh, geo, n, [key]: the attribute with the numbers of who is drawn }. Null where the card cannot do it: then each kind is drawn on its own.
import * as THREE from 'three/webgpu';

export function oneDraw(env, items, key, name) {
  const dev = env.gfx.renderer.backend.device; if (!dev || !dev.features.has('indirect-first-instance')) return null;
  const sets = new Map(), all = [];
  for (const L of items) { const m = L.mesh, k = m.material.uuid + m.castShadow + m.layers.mask + m.renderOrder; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(L); }
  for (const S of sets.values()) {
    const g = new THREE.InstancedBufferGeometry(), nv = S.reduce((a, L) => a + L.geo.attributes.position.count, 0), ni = S.reduce((a, L) => a + L.geo.index.count, 0);
    for (const n of Object.keys(S[0].geo.attributes)) {
      if (n === key) continue; const A = S.map(L => L.geo.attributes[n]), a0 = A[0], z = a0.itemSize, same = A.every(a => !a.isInterleavedBufferAttribute && a.array.constructor === a0.array.constructor && a.normalized === a0.normalized), T = same ? a0.array.constructor : Float32Array, out = new T(nv * z); let o = 0;
      for (const a of A) { if (same) out.set(a.array.subarray(0, a.count * z), o); else for (let i = 0; i < a.count; i++) for (let j = 0; j < z; j++) out[o + i * z + j] = a.getComponent(i, j); o += a.count * z; }
      g.setAttribute(n, new THREE.BufferAttribute(out, z, same && a0.normalized));
    }
    const idx = new Uint32Array(ni), table = new Uint32Array(S.length * 5); let v = 0, q = 0;
    S.forEach((L, k) => { const I = L.geo.index; for (let i = 0; i < I.count; i++) idx[q + i] = I.getX(i) + v; table.set([I.count, 0, q, 0, 0], k * 5); q += I.count; v += L.geo.attributes.position.count; });
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.instanceCount = 1; const m0 = S[0].mesh, mesh = new THREE.Mesh(g, m0.material), B = { S, geo: g, mesh, table: new THREE.IndirectStorageBufferAttribute(table, 5), cap: 256, ids: null };
    B.ids = new THREE.InstancedBufferAttribute(new Float32Array(B.cap), 1); g.setAttribute(key, B.ids); g.setIndirect(B.table, []);
    mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = m0.castShadow; mesh.receiveShadow = m0.receiveShadow; mesh.layers.mask = m0.layers.mask; mesh.renderOrder = m0.renderOrder; mesh.visible = false;
    for (const L of S) env.gfx.scene.remove(L.mesh); env.gfx.scene.add(mesh); all.push(B);
  }
  return {
    all,
    flush() {
      for (const B of all) {
        let n = 0; for (const L of B.S) n += L.n; B.mesh.visible = n > 0; if (!n) continue;
        if (n > B.cap) { while (B.cap < n) B.cap *= 2; B.ids = new THREE.InstancedBufferAttribute(new Float32Array(B.cap), 1); B.geo.setAttribute(key, B.ids); B.was = null; }
        const T = B.table.array, P = B.ids.array, offs = []; let o = 0, ch = false, ct = false;
        for (let k = 0; k < B.S.length; k++) { const L = B.S[k]; if (T[k * 5 + 1] !== L.n || T[k * 5 + 4] !== o) { T[k * 5 + 1] = L.n; T[k * 5 + 4] = o; ct = true; } if (!L.n) continue; const a = L[key].array; for (let i = 0; i < L.n; i++) if (P[o + i] !== a[i]) { P[o + i] = a[i]; ch = true; } o += L.n; offs.push(k * 20); }
        if (ct) { B.table.needsUpdate = true; B.geo.indirectOffset = offs; } if (ch || !B.was) { B.ids.clearUpdateRanges(); B.ids.addUpdateRange(0, o); B.ids.needsUpdate = true; B.was = true; }
      }
    },
  };
}
