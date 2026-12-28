// What is bolted on to walls outside downtown: roller doors, downpipes, loading docks and sawtooth roofs in the works,
// fire escapes, cornices and front steps in the brick quarter, balconies on the apartment houses.
import { Kit } from './kit.js';
import { CURB_H } from './ground.js';

const steel = [0.26, 0.27, 0.28], iron = [0.035, 0.036, 0.038], conc = [0.42, 0.41, 0.38];
const YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

export function dressBuildings(city, rng, scene, mat, solids) {
  const kits = new Map(), kit = b => { const k = Math.floor(b.x / 464) + ',' + Math.floor(b.z / 410); let q = kits.get(k); if (!q) kits.set(k, q = new Kit()); return q; }, r = (a, b) => a + (b - a) * rng(), out = [];
  for (const b of city.buildings.list) {
    const f = DRESS[b.style]; if (!f || b.district === 'downtown' || !b.district) continue; const k = kit(b), n0 = k.n; f(b, k, rng, r, (face, d = 0) => k.at(b.x + Math.round(Math.sin(YAW[face])) * (b.w / 2 + d), b.base + CURB_H, b.z + Math.round(Math.cos(YAW[face])) * (b.d / 2 + d), YAW[face]), solids); if (k.n > n0) { (b.parts || (b.parts = [])).push([k, n0, k.n - n0]); out.push(b); }
  }
  for (const k of kits.values()) { const m = k.mesh(mat, 'dress'); if (m) { scene.add(m); k.geo = m.geometry; } }
  for (const b of out) for (const p of b.parts) if (p[0].geo) p[0] = p[0].geo;
}

const len = (b, f) => (f % 2 ? b.d : b.w), top = b => b.height - CURB_H;

function roller(k, x, w, h, col, dock) {
  k.paint(steel, 0, 0.5, 0.5); for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.09) - 0.09, dock, 0, x + s * (w / 2 + 0.09) + 0.09, dock + h, 0.16, 'b'); k.box(x - w / 2 - 0.18, dock + h, 0, x + w / 2 + 0.18, dock + h + 0.5, 0.34, 'b');
  k.paint(col, 0, 0.45, 0.35); const n = Math.round(h / 0.3); for (let i = 0; i < n; i++) { const y = dock + i * h / n, y2 = dock + (i + 1) * h / n, m = (y + y2) / 2; k.quad([x - w / 2, y, 0.05], [x + w / 2, y, 0.05], [x + w / 2, m, 0.1], [x - w / 2, m, 0.1]); k.quad([x - w / 2, m, 0.1], [x + w / 2, m, 0.1], [x + w / 2, y2, 0.05], [x - w / 2, y2, 0.05]); }
  if (dock) { k.paint(conc, 1, 0.9).box(x - w / 2 - 0.4, 0, 0, x + w / 2 + 0.4, dock, 1.1, 'bu'); k.paint([0.02, 0.02, 0.02], 0, 0.9); for (const s of [-1, 1]) k.box(x + s * w * 0.32 - 0.12, dock - 0.55, 1.1, x + s * w * 0.32 + 0.12, dock - 0.1, 1.24, 'b'); } else { k.paint([0.55, 0.4, 0.03], 0, 0.5); for (const s of [-1, 1]) k.cyl(x + s * (w / 2 + 0.55), 0.55, 0.09, 0, 1.05, 8); }
}
const pipe = (k, x, h) => { k.paint(steel, 0, 0.45, 0.6).box(x - 0.07, 0.25, 0.03, x + 0.07, h - 0.4, 0.17, 'b'); k.box(x - 0.18, h - 0.55, 0.02, x + 0.18, h - 0.2, 0.26, 'b'); };

function works(b, k, rng, r, face) {
  const col = [[0.36, 0.37, 0.38], [0.06, 0.14, 0.26], [0.3, 0.08, 0.05], [0.42, 0.4, 0.34], [0.06, 0.16, 0.1]][Math.floor(rng() * 5)], shed = b.style === 'shed', h = top(b), hd = Math.min(b.groundH - 0.7, shed ? 5.2 : 3.9);
  for (let f = 0; f < 4; f++) {
    const L = len(b, f), n = Math.max(1, Math.round(L / b.bayW)), w = L / n; face(f); for (let x = -L / 2 + 0.5; x < L / 2; x += Math.max(12, w * 3)) pipe(k, Math.round((x + L / 2) / w) * w - L / 2 + 0.2, h);
    const busy = rng() < 0.75; for (let i = 1; i < n - 1; i++) { if (!busy || rng() > (shed ? 0.42 : 0.3)) continue; const x = -L / 2 + (i + 0.5) * w; roller(k, x, Math.min(w - 0.8, 4.6), hd - (shed ? 0 : 0.9), col, shed || rng() < 0.4 ? 0 : 0.9); if (rng() < 0.5) { k.paint([0.2, 0.21, 0.22], 2, 0.5, 0.3).quad([x - w / 2, hd + 0.7, 2.2], [x + w / 2, hd + 0.7, 2.2], [x + w / 2, hd + 1.15, 0.02], [x - w / 2, hd + 1.15, 0.02]); k.quad([x + w / 2, hd + 0.65, 2.2], [x - w / 2, hd + 0.65, 2.2], [x - w / 2, hd + 1.1, 0.02], [x + w / 2, hd + 1.1, 0.02]); } if (rng() < 0.6) { k.paint([1, 0.8, 0.5], 6).box(x + w / 2 - 0.15, hd + 0.2, 0.05, x + w / 2 + 0.15, hd + 0.32, 0.4); } i += rng() < 0.5 ? 1 : 0; }
    // an office door and a ladder up the wall
    if (rng() < 0.7) { const x = -L / 2 + 1.6; k.paint([0.06, 0.07, 0.08], 0, 0.4).box(x - 0.5, 0, 0, x + 0.5, 2.15, 0.07, 'bu'); k.paint([0.45, 0.45, 0.43], 0, 0.5).box(x - 0.6, 2.15, 0, x + 0.6, 2.3, 0.9, 'b'); }
    if (rng() < 0.35) { const x = L / 2 - 1.2; k.paint(steel, 0, 0.5, 0.5); for (const s of [-0.24, 0.24]) k.box(x + s - 0.03, 2.4, 0.2, x + s + 0.03, h + 1, 0.26); for (let y = 2.6; y < h + 1; y += 0.6) k.box(x - 0.24, y, 0.21, x + 0.24, y + 0.04, 0.25, 'lr'); }
  }
  if (shed) { // skirting, corner trims and a coloured band under the eaves
    for (let f = 0; f < 4; f++) { const L = len(b, f); face(f); k.paint(conc, 1, 0.9).box(-L / 2 - 0.05, 0, -0.1, L / 2 + 0.05, 0.9, 0.05, 'bu'); k.paint(col, 0, 0.45, 0.2).box(-L / 2 - 0.08, h - 1.1, -0.1, L / 2 + 0.08, h + 0.05, 0.09, 'b'); k.box(-L / 2 - 0.09, 0.9, -0.1, -L / 2 + 0.3, h - 1.1, 0.06, 'b'); k.box(L / 2 - 0.3, 0.9, -0.1, L / 2 + 0.09, h - 1.1, 0.06, 'b'); }
    k.at(b.x, b.base + b.height - 0.3, b.z); const n = Math.max(2, Math.round(b.w / 9)), w = b.w / n, D = b.d / 2 - 0.3; if (b.spec.saw) for (let i = 0; i < n; i++) { const x = -b.w / 2 + i * w; k.paint([0.3, 0.31, 0.32], 2, 0.6, 0.3).quad([x + 0.6, 3.4, D], [x + w, 0, D], [x + w, 0, -D], [x + 0.6, 3.4, -D]); k.paint([0.07, 0.1, 0.11], 4).quad([x + 0.2, 0.5, D], [x + 0.6, 3.4, D], [x + 0.6, 3.4, -D], [x + 0.2, 0.5, -D]); k.quad([x + 0.2, 0.5, -D], [x + 0.6, 3.4, -D], [x + 0.6, 3.4, D], [x + 0.2, 0.5, D]); k.paint(col, 2, 0.5, 0.3).tri([x + 0.1, 0, D], [x + w, 0, D], [x + 0.6, 3.4, D]); k.tri([x + w, 0, -D], [x + 0.1, 0, -D], [x + 0.6, 3.4, -D]); k.paint(steel, 0, 0.5, 0.5); for (let z = -D; z < D; z += 3) k.beam([x + 0.17, 0.5, z], [x + 0.57, 3.4, z], 0.12); }
    else { k.paint([0.34, 0.35, 0.35], 2, 0.6, 0.3).quad([-b.w / 2, 0, b.d / 2], [b.w / 2, 0, b.d / 2], [b.w / 2, 3.2, 0], [-b.w / 2, 3.2, 0]); k.quad([b.w / 2, 0, -b.d / 2], [-b.w / 2, 0, -b.d / 2], [-b.w / 2, 3.2, 0], [b.w / 2, 3.2, 0]); k.paint(col, 2, 0.5, 0.3).tri([b.w / 2, 0, b.d / 2], [b.w / 2, 0, -b.d / 2], [b.w / 2, 3.2, 0]); k.tri([-b.w / 2, 0, -b.d / 2], [-b.w / 2, 0, b.d / 2], [-b.w / 2, 3.2, 0]); k.paint([0.4, 0.41, 0.42], 0, 0.5, 0.4); for (let x = -b.w / 2 + 6; x < b.w / 2 - 3; x += 11) k.cyl(x, 0, 0.5, 2.8, 4.2, 12); }
  }
}

function brick(b, k, rng, r, face, solids) {
  const front = b.spec.escape > 0 ? 2 : 0, L = len(b, front), n = Math.max(1, Math.round(L / b.bayW)), w = L / n, h = top(b), t = [[0.4, 0.36, 0.28], [0.12, 0.085, 0.06], [0.05, 0.09, 0.075], [0.3, 0.12, 0.08]][Math.floor(rng() * 4)];
  face(front); // cornice on brackets
  k.paint(t, 0, 0.75).box(-L / 2, h - 0.55, 0, L / 2, h - 0.2, 0.42, 'b'); k.box(-L / 2, h - 0.2, 0, L / 2, h + 0.05, 0.6, 'b'); k.box(-L / 2, h - 1.15, 0, L / 2, h - 0.95, 0.1, 'b'); for (let x = -L / 2 + 0.25; x < L / 2; x += 0.95) k.box(x - 0.09, h - 0.95, 0, x + 0.09, h - 0.55, 0.32, 'bt');
  k.paint([0.36, 0.33, 0.28], 1, 0.85); for (let i = 0; i < n; i++) for (let fl = 0; fl < b.floors; fl++) { const x = -L / 2 + (i + 0.5) * w, y = b.groundH + fl * b.floorH - CURB_H, a = w / 2 - b.marginX + 0.12; k.box(x - a, y + b.sill - 0.14, 0, x + a, y + b.sill, 0.1, 'b'); k.box(x - a, y + b.floorH - b.head, 0, x + a, y + b.floorH - b.head + 0.24, 0.06, 'b'); }
  if (b.noShops) {                                                                             // steps up to a front door, a rail on each side
    const x = -L / 2 + (Math.floor(n / 2) + 0.5) * w, dw = 0.62; k.paint([0.3, 0.27, 0.23], 1, 0.9); for (let i = 0; i < 4; i++) k.box(x - 0.95, 0, 0, x + 0.95, 0.17 * (4 - i), 0.35 + i * 0.3, 'bu'); k.paint(t, 0, 0.6).box(x - dw - 0.3, 0.68, 0, x + dw + 0.3, 3.35, 0.16, 'b'); k.paint([[0.12, 0.02, 0.015], [0.02, 0.05, 0.035], [0.02, 0.03, 0.06], [0.05, 0.03, 0.02]][Math.floor(rng() * 4)], 0, 0.35).box(x - dw, 0.7, 0.1, x + dw, 2.85, 0.19, 'bu'); k.paint([0.05, 0.07, 0.08], 4).box(x - dw + 0.18, 1.7, 0.15, x + dw - 0.18, 2.6, 0.2, 'b'); k.box(x - dw, 2.95, 0.1, x + dw, 3.25, 0.19, 'b'); k.paint(iron, 0, 0.5, 0.4); for (const s of [-0.9, 0.9]) { k.beam([x + s, 1.6, 0.1], [x + s, 0.95, 1.3], 0.05); k.beam([x + s, 0, 1.3], [x + s, 0.95, 1.3], 0.05); } solids.push([b.x - Math.cos(YAW[front]) * -x - 0.95, 0, b.z + Math.cos(YAW[front]) * b.d / 2 - 0.6, b.x + Math.cos(YAW[front]) * x + 0.95, CURB_H + 0.68, b.z + Math.cos(YAW[front]) * b.d / 2 + 0.6]);
  }
  if (rng() < 0.62 && b.floors > 2 && n > 1) {                                                 // fire escape: landings, flights and rails
    const m = Math.min(n - 1, Math.floor(rng() * n)), xa = -L / 2 + m * w + 0.25, xb = Math.min(L / 2 - 0.1, xa + w * 1.5), d = 1.15; k.paint(iron, 0, 0.6, 0.3);
    for (let fl = 0; fl < b.floors; fl++) {
      const y = b.groundH + fl * b.floorH - CURB_H + 0.25; for (let z = 0.12; z < d; z += 0.17) k.box(xa, y - 0.03, z, xb, y, z + 0.09, 'lr'); k.box(xa, y - 0.12, d - 0.05, xb, y + 0.01, d); for (const x of [xa, xb]) { k.box(x - 0.03, y - 0.1, 0, x + 0.03, y, d); k.beam([x, y - 0.8, 0.02], [x, y - 0.06, d - 0.1], 0.05); }
      for (const q of [0.5, 0.98]) { k.box(xa, y + q, d - 0.03, xb, y + q + 0.035, d); for (const x of [xa, xb]) k.box(x - 0.018, y + q, 0, x + 0.018, y + q + 0.035, d); } for (let x = xa; x <= xb + 0.01; x += (xb - xa) / 12) k.box(x - 0.011, y, d - 0.025, x + 0.011, y + 1, d - 0.003, 'tu');
      if (fl < b.floors - 1) { const s = fl % 2 ? -1 : 1, x0 = s > 0 ? xa + 0.3 : xb - 0.3, x1 = s > 0 ? xb - 0.5 : xa + 0.5; for (const z of [0.42, 0.98]) k.beam([x0, y, z], [x1, y + b.floorH, z], 0.045, 0.14); for (let i = 1; i < 12; i++) { const x = x0 + (x1 - x0) * i / 12, yy = y + b.floorH * i / 12; k.box(x - 0.11, yy - 0.02, 0.42, x + 0.11, yy, 0.98, 'lr'); } k.beam([x0, y + 0.9, 1.0], [x1, y + b.floorH + 0.9, 1.0], 0.035); }
    }
    { const y = b.groundH - CURB_H + 0.25; for (const s of [0, 0.42]) k.box(xa + 0.2 + s, y - 1.7, d - 0.12, xa + 0.24 + s, y + 0.9, d - 0.08); for (let q = y - 1.6; q < y + 0.8; q += 0.3) k.box(xa + 0.2, q, d - 0.12, xa + 0.62, q + 0.03, d - 0.09, 'lr'); }
  } else if (rng() < 0.7) for (let i = 0; i < 3; i++) { const x = -L / 2 + (Math.floor(rng() * n) + 0.5) * w, y = b.groundH + Math.floor(rng() * b.floors) * b.floorH - CURB_H + b.sill; k.paint([0.45, 0.45, 0.42], 0, 0.6).box(x - 0.32, y, 0, x + 0.32, y + 0.42, 0.42, 'b'); k.paint([0.08, 0.08, 0.08], 0, 0.7).box(x - 0.27, y + 0.06, 0.42, x + 0.27, y + 0.36, 0.425, 'b'); }
}

function flats(b, k, rng, r, face) {                                                           // balconies one above the other, every second bay
  if (b.floors < 4 || b.spec.setbacks) return; const glass = rng() < 0.5, faces = b.w > b.d ? [0, 2] : [1, 3], off = Math.floor(rng() * 2), d = 1.3; if (b.floors * (b.w + b.d) > 2600) return;
  for (const f of faces) { const L = len(b, f), n = Math.max(1, Math.round(L / b.bayW)), w = L / n; face(f); for (let i = off; i < n; i += 2) for (let fl = 0; fl < b.floors; fl++) { const x = -L / 2 + (i + 0.5) * w, y = b.groundH + fl * b.floorH - CURB_H, a = w / 2 - 0.12; k.paint([0.46, 0.45, 0.42], 1, 0.85).box(x - a, y - 0.14, 0, x + a, y + 0.06, d, 'b'); if (glass) { k.paint([0.09, 0.13, 0.14], 4).box(x - a, y + 0.12, d - 0.05, x + a, y + 1.0, d - 0.02, 'lrtu'); k.paint(steel, 0, 0.4, 0.6).box(x - a, y + 1.0, d - 0.07, x + a, y + 1.05, d); for (const s of [-1, 1]) k.box(x + s * a - 0.025, y + 0.06, 0, x + s * a + 0.025, y + 1.05, d, 'bu'); } else { k.paint([0.05, 0.052, 0.055], 0, 0.5, 0.4).box(x - a, y + 0.98, d - 0.06, x + a, y + 1.04, d); for (let j = 0; j <= 14; j++) k.box(x - a + j / 14 * a * 2 - 0.012, y + 0.06, d - 0.045, x - a + j / 14 * a * 2 + 0.012, y + 0.98, d - 0.02, 'tub'); for (const s of [-1, 1]) k.box(x + s * a - 0.02, y + 0.98, 0, x + s * a + 0.02, y + 1.04, d, 'bu'); } } }
}

const DRESS = { shed: works, warehouse: works, tenement: brick, workshop: (b, k, rng, r, face) => { const L = len(b, 0); face(0); roller(k, 0, Math.min(3.4, L - 2), Math.min(3, b.groundH - 0.9), [0.2, 0.22, 0.24], 0); }, apartment: flats };
