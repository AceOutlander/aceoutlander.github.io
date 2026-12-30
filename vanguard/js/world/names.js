// Invented place names, so every logged event, radio call and post can say where it happened.
import { DISTRICTS } from './city.js';
import { NORTH_PLACES } from './north.js';
const AVES = ['Calder', 'Marrow', 'Ostler', 'Quay', 'Halden', 'Verity', 'Lantern', 'Sable', 'Brandt', 'Cormorant', 'Ashby', 'Pell', 'Tolliver', 'Wren', 'Harrow', 'Meridian', 'Kessler', 'Dunmore'];
const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'][n % 10]);
export const aveName = x => AVES[((Math.round(x / 116 - 0.5) + 9) % AVES.length + AVES.length) % AVES.length] + ' Ave';
const street = n => n >= 1 ? ord(n) + ' St' : ord(Math.max(1, -n - 4)) + ' St North';          /* the streets of Port Calder count up from its south end */
export const stName = z => street(Math.round(z / 82 - 0.5) + 14);
let city = null;
// Places off the street grid, first match wins: [name, x0, z0, x1, z1]
const REGIONS = [];
export function setRegions(c) {
  city = c; const b = c.bounds, common = c.blocks.find(q => q.common); REGIONS.length = 0;
  REGIONS.push(['the Bay Bridge', b.x0 - 1600, c.zs[4] - 30, b.x0, c.zs[4] + 30], ['Wren Head', -4000, -1700, b.x0 - 1500, 500], ['Harrow Bay Airport', -1000, b.z1 + 60, b.x1 + 300, b.z1 + 1000], ['Sable Hills', b.x1 + 60, -2600, 9000, 2600], ['the bay', -9000, -9000, b.x0, 9000], ['the north road', b.x0, -9000, 9000, b.z0 - 20], ['the south road', b.x0, b.z1 + 20, 9000, 9000]);
  REGIONS.unshift(...NORTH_PLACES);
  if (common) REGIONS.unshift(['Harrow Common', common.x0 + 5, common.z0 + 5, common.x1 - 5, common.z1 - 5]);
  for (const q of c.blocks) { const n = { stadium: 'the Harrow Bowl', power: 'Brandt power station', containers: 'Cormorant Docks', arcade: 'Lantern Arcade', railyard: 'the rail yard', tanks: 'the tank farm', mall: 'Eastmarket Mall' }[q.kind]; if (n) REGIONS.unshift([n, q.x0 + 4, q.z0 + 4, q.x1 - 4, q.z1 - 4]); }
}
export function regionName(x, z) { if (z < -1430 && city?.blockAt(x, z)) return null; for (const r of REGIONS) if (x > r[1] && z > r[2] && x < r[3] && z < r[4]) return r[0]; return null; }
export function districtName(x, z) { const d = city && city.districtOf(x, z); return regionName(x, z) || (d ? DISTRICTS[d].name : 'Harrow Bay'); }
export function placeName(x, z) {
  const r = regionName(x, z); if (r) return r;
  const ia = Math.round(x / 116 - 0.5), is = Math.round(z / 82 - 0.5);
  const ave = AVES[((ia + 9) % AVES.length + AVES.length) % AVES.length] + ' Ave';
  const st = street(is + 14);
  const dx = Math.abs(x - (ia + 0.5) * 116), dz = Math.abs(z - (is + 0.5) * 82);
  if (dx < 20 && dz < 20) return ave + ' & ' + st;
  return dx < dz ? ave + ' near ' + st : st + ' near ' + ave;
}
