// The time of day. A clock runs from midnight to midnight; it says where the sun and the moon stand, how bright and what
// colour they are, which two sky photographs are blended, how far the lamps are up and how wide the camera's eye is open.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Sky } from './sky.js';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, RAD = Math.PI / 180;
const RISE = 6.1, SET = 18.9;                       // sun up, sun down
export const GOLDEN = 17.6;                         // the hour the game opens on
// photographs through the day: [from, to, photograph before, photograph after]
const CROSS = [[4.7, 5.7, 'night', 'dusk'], [5.9, 6.7, 'dusk', 'golden'], [8.2, 9.8, 'golden', 'day'], [15.0, 16.9, 'day', 'golden'], [18.45, 19.15, 'golden', 'dusk'], [19.5, 20.5, 'dusk', 'night']];
// by the sun's elevation in degrees: sun strength and colour
const SUN = [[-1.2, 0, 1, 0.32, 0.08], [1, 1.6, 1, 0.42, 0.13], [5, 7, 1, 0.62, 0.26], [15.66, 15.4, 1, 0.8, 0.4], [30, 15.5, 1, 0.92, 0.76], [50, 15.5, 1, 0.95, 0.85]];
// how bright each photograph is shown, and its tint
const GAIN = { golden: [1, 1, 1], day: [2.0, 1.95, 1.75], dusk: [0.46, 0.47, 0.42], night: [0.038, 0.053, 0.09] };
const WEYE = { golden: 0.86, day: 0.66, dusk: 0.95, night: 1.02 };
const EYE = { golden: 0.375, day: 0.27, dusk: 0.56, night: 0.95 }, LAMPS = { golden: 0, day: 0, dusk: 0.75, night: 1 }, ROOMS = { golden: 1, day: 1, dusk: 0.8, night: 0.62 };
const mixn = (a, b, k) => a + (b - a) * k;

export class Daytime {
  constructor(app) {
    this.app = app; this.hour = GOLDEN; this.day = 1; this.rate = 1 / 75;         // hours a second: a day lasts half an hour
    this.mode = 'cycle'; this._shown = -99; this._env = -99; this.night = 0; this.dir = new THREE.Vector3(); this.moon = new THREE.Vector3(0.52, 0.62, -0.58).normalize(); this.sunCol = new THREE.Color();
  }
  static uniforms() { return { nightU: uniform(0), lampU: uniform(0), cutU: uniform(1) };          /* cutU: 0 when the power is out */ }
  static phase(h) { for (const [a, b, p, q] of CROSS) { if (h < a) return [p, p, 0]; if (h < b) return [p, q, ss(a, b, h)]; } return ['night', 'night', 0]; }
  sunAt(h, out) { const t = (h - RISE) / (SET - RISE), up = h > 1 && h < 23 ? Math.sin(Math.PI * cl(t, -0.3, 1.3)) : -0.8, el = 50 * up, az = (2 + 181.3 * cl(t, -0.02, 1.02)) * RAD, e = Math.max(el, 0.8) * RAD; out.set(Math.cos(e) * Math.cos(az), Math.sin(e), Math.cos(e) * Math.sin(az)); return el; }
  clock() { const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
  // the T key: on to the next part of the day, as a quick change of light
  later() { const L = [8.2, 12.5, GOLDEN, 19.5, 22.5], n = L.find(h => h > this.hour + 0.3); this.rush = n ?? 24 + L[0]; if (this.mode !== 'cycle') this.mode = 'cycle'; return n; }
  // 'cycle', or an hour to stay at
  set(mode) { this.mode = mode; if (mode !== 'cycle') { this.hour = mode; } this._shown = this._env = -99; }

  frame(dt) {
    if (this.rush) { this.hour += dt * Math.max(0.5, Math.min(2.2, (this.rush - this.hour) * 1.2)); if (this.hour >= this.rush) { this.hour = this.rush; this.rush = 0; } if (this.hour >= 24) { this.hour -= 24; this.rush = this.rush ? this.rush - 24 : 0; this.day++; } }
    else if (this.mode === 'cycle') { const quick = this.hour > 21 || this.hour < 4.5 ? 1.6 : 1; this.hour += dt * this.rate * quick; if (this.hour >= 24) { this.hour -= 24; this.day++; } }
    const h = this.hour; const wr = this.app.weather, rain = wr ? ss(0, 1, wr.rain) : 0, bolt = wr?.light || 0; if (Math.abs(h - this._shown) < 0.0008 && Math.abs(rain - (this._rain || 0)) < 0.002 && bolt === (this._bolt || 0)) return; const app = this.app, sky = app.sky, gfx = app.gfx, env = app.env, rained = Math.abs(rain - (this._rainEnv ?? -1)); this._shown = h; this._rain = rain; this._bolt = bolt;
    const el = this.sunAt(h, this.dir), [qa, qb, qk] = Daytime.phase(h), pa = rain > 0.01 ? (qk < 0.5 ? qa : qb) : qa, pb = rain > 0.01 ? 'rain' : qa === qb ? (qa === 'day' ? 'golden' : 'day') : qb, k = rain > 0.01 ? rain : qk, A = sky.photos[pa], B = sky.photos[pb], under = { golden: 0.62, day: 0.95, dusk: 0.26, night: 0.085 }, ul = mixn(under[qa], under[qb], qk) * (1 + bolt * 5); { const n = mixn(qa === 'night' ? 1 : 0, qb === 'night' ? 1 : 0, qk); GAIN.rain = [ul * (0.93 + 0.27 * n), ul * (1.0 - 0.02 * n), ul * (1.12 - 0.12 * n)]; } /* low cloud over a lit city glows a little */ EYE.rain = mixn(WEYE[qa], WEYE[qb], qk); LAMPS.rain = Math.max(mixn(LAMPS[qa], LAMPS[qb], qk), 0.4); ROOMS.rain = mixn(ROOMS[qa], ROOMS[qb], qk); const az = Math.atan2(this.dir.z, this.dir.x), e = Math.asin(this.dir.y);
    // the two photographs: the sun of each stands where the game's sun is
    const place = (P, yaw, bend, gain) => { yaw.value = (P.name === 'dusk' || P.name === 'night' ? (h < 12 ? 6 : 176) * RAD : az) - P.az; bend.value = P.name === 'dusk' || P.name === 'night' || P.name === 'rain' ? 1 : Sky.bend(P.el, e); const g = GAIN[P.name], low = P.name === 'golden' ? 1 - ss(0, 9, el) : 0; gain.value.setRGB(g[0] * (1 - 0.35 * low), g[1] * (1 - 0.52 * low), g[2] * (1 - 0.6 * low)); };
    sky.texA.value = A.tex; sky.texB.value = B.tex; place(A, sky.yaw, sky.warpK, sky.gainA); place(B, sky.yawB, sky.warpB, sky.gainB); sky.mixK.value = k; sky.blend.a = A; sky.blend.b = B; sky.blend.k = k; sky.mapDirty = Math.abs(h - (this._map ?? -9)) > 0.01 || Math.abs(rain - (this._mapR ?? -9)) > 0.02 || bolt > 0; if (sky.mapDirty) { this._map = h; this._mapR = rain; }
    const N = mixn(LAMPS[pa], LAMPS[pb], k), nightK = mixn(qa === 'night' ? 1 : 0, qb === 'night' ? 1 : 0, qk); this.night = N; this.deep = nightK; sky.night = nightK; if (sky.fogDensity) sky.fogDensity.value = 0.00011 * (1 + rain * 7);
    const hz = (key, u) => { const a = A.meta[key], b = B.meta[key], ga = GAIN[pa], gb = GAIN[pb]; u.value.setRGB(mixn(a[0] * ga[0], b[0] * gb[0], k), mixn(a[1] * ga[1], b[1] * gb[1], k), mixn(a[2] * ga[2], b[2] * gb[2], k)); }; hz('horizonSunSide', sky.hazeSun); hz('horizonAway', sky.hazeAway); hz('zenith', sky.zenith);
    // the sun, or after it has set the moon: one light that changes hands while it is dark
    let i = 0; while (i < SUN.length - 2 && el > SUN[i + 1][0]) i++; const a = SUN[i], b = SUN[i + 1], q = cl((el - a[0]) / (b[0] - a[0])), I = mixn(a[1], b[1], q), veil = 1 - 0.96 * rain, moon = el < -1.2 ? nightK * 0.8 * veil : 0; this.moonlit = el < -1.2;
    if (this.moonlit) this.sunCol.setRGB(0.52, 0.68, 1); else this.sunCol.setRGB(1, mixn(a[3], b[3], q), mixn(a[4], b[4], q));
    const D = this.moonlit ? this.moon : this.dir; gfx.setSunDirection(D); gfx.sun.color.copy(this.sunCol); gfx.sun.intensity = this.moonlit ? moon : I * veil;
    sky.sunDirU.value.copy(D); sky.sunColorU.value.copy(this.sunCol); sky.sunK.value = this.moonlit ? 0 : cl((el + 1.2) / 3) * ss(-0.5, 1.5, el) * (1 - rain) ** 2; sky.glowK.value = this.moonlit ? 0.02 * nightK : cl(I / 14.4) * (1 - rain); sky.moonDirU.value.copy(this.moon); sky.moonK.value = nightK * (1 - rain) ** 2; sky.cloudK.value = 1 - nightK;
    env.sunIrradiance.value.copy(this.sunCol).multiplyScalar(gfx.sun.intensity); gfx.shaftStrength = this.moonlit ? 0 : 0.42 * (1 - rain) * cl(I / 14.4) * (1 - 0.6 * ss(20, 45, el));
    gfx.exposure.value = mixn(EYE[pa], EYE[pb], k); env.nightU.value = N; env.lampU.value = N; env.lampK.value = mixn(ROOMS[pa], ROOMS[pb], k); if (app.propGfx) app.propGfx.lampK.value = env.lampK.value; app.dark = N > 0.3 ? 1 : 0;
    // light from the whole sky: every few minutes on the city's clock
    if (Math.abs(h - this._env) > 0.05 || rained > 0.08 || (rained > 0.001 && (rain < 0.003 || rain > 0.997))) { this._env = h; this._rainEnv = rain; sky.groundGlow = [0.05 * (1 - N) + 0.13 * N, 0.04 * (1 - N) + 0.092 * N, 0.03 * (1 - N) + 0.06 * N]; { /* the light in the shade: low sun comes back warm off the walls and the haze; at midday the pale streets throw more of it up */
        const w = p => (pa === p ? 1 - k : 0) + (pb === p ? k : 0), G = w('golden') * ss(-1, 4, el), Y = w('day'); sky.envTint = [1 + 0.42 * G + 0.16 * Y, 1 + 0.11 * G + 0.15 * Y, 1 - 0.16 * G + 0.12 * Y]; const q = sky.groundGlow; q[0] += 0.34 * G + 0.16 * Y; q[1] += 0.2 * G + 0.15 * Y; q[2] += 0.11 * G + 0.13 * Y; }
      sky.fillEnvironment(); env.skyAmbient.value.setRGB(...sky.ambient); }
  }
}
