// Quality presets and URL switches.

export const VERSION = '0.1.0';

const q = new URLSearchParams(location.search);
export const params = {
  debug: q.has('debug'),                 // debug mode: fixed camera spots, frame stepping, fixed seed
  seed: Number(q.get('seed') || 20261227),
  preset: q.get('q'),                    // low | medium | high | ultra (overrides the saved setting)
  forceGL: q.has('gl'),                  // force the WebGL2 fallback
  intro: q.has('intro'),                 // the guided first flight, whatever is saved (automated checks)
  nolock: q.has('nolock'),               // play without pointer lock (automated checks)
  auto: q.has('auto'),                   // skip the title screen
  hour: q.has('hour') ? Number(q.get('hour')) : null,      // stay at this hour of the day (tests)
  rain: Number(q.get('rain') || 0),       // start in the rain (tests)
  spot: q.get('spot'),                   // start at a fixed camera spot (debug)
  save: q.has('save'),                   // keep progress even in automated checks
  nocap: q.has('nocap'),                 // no frame limit (measurements)
  fixedRes: q.has('fixedres'),           // switch dynamic resolution off
  noClouds: q.has('noclouds'),           // the sky as it was (comparisons)
  noEarlyZ: q.has('noearlyz'),           // draw the city the old way (comparisons)
  muted: q.has('mute') || window.__testMuted === true,
};

// scale: render resolution as a share of the CSS size (dynamic resolution moves below it, never above).
// maxPixels: ceiling on the pixels drawn, whatever the window size, so an ultrawide or 4K screen costs no more than
// the preset was built for; the picture is scaled up to fit.
export const PRESETS = {
  low: {
    label: 'Low', maxPixels: 1.3e6, scale: 0.75, minScale: 0.5, aa: 'fxaa', ao: false, bloom: true, shafts: false, motionBlur: false,
    shadowSize: 1024, cascades: 2, shadowFar: 220, reflections: 0, anisotropy: 2,
    crowd: 90, traffic: 30, debris: 140, particles: 0.5, drawDist: 0.7, interiorDetail: 0,
  },
  medium: {
    label: 'Medium', maxPixels: 3.2e6, scale: 0.85, minScale: 0.6, aa: 'traa', ao: true, aoScale: 0.5, bloom: true, shafts: false, motionBlur: false,
    shadowSize: 2048, cascades: 3, shadowFar: 320, reflections: 1, anisotropy: 4,
    crowd: 170, traffic: 58, debris: 240, particles: 0.75, drawDist: 0.85, interiorDetail: 1,
  },
  high: {
    label: 'High', maxPixels: 7.6e6, scale: 1.0, minScale: 0.9, aa: 'traa', ao: true, aoScale: 0.5, bloom: true, shafts: true, motionBlur: true,
    shadowSize: 2048, cascades: 4, shadowFar: 450, reflections: 2, anisotropy: 8,
    crowd: 280, traffic: 88, debris: 360, particles: 1, drawDist: 1, interiorDetail: 1,
  },
  ultra: {
    label: 'Ultra', maxPixels: 8.3e6, scale: 1.0, minScale: 1.0, aa: 'traa', ao: true, aoScale: 1.0, bloom: true, shafts: true, motionBlur: true,
    shadowSize: 4096, cascades: 4, shadowFar: 600, reflections: 3, anisotropy: 16,
    crowd: 430, traffic: 116, debris: 520, particles: 1.5, drawDist: 1.3, interiorDetail: 2,
  },
};

export const PRESET_ORDER = ['low', 'medium', 'high', 'ultra'];
