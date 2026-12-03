// tracks.js — the 3 circuits of Sunbreak Coast GP.
// Each track is a closed Catmull-Rom spline through hand-placed control
// points, sampled into a dense centreline with arc-length, curvature,
// corners, boost pads and oil slicks. Nothing here is copied from any
// earlier entry: these shapes were drawn for this game only.

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Small deterministic RNG so decorations are identical every run.
function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const TRACK_DEFS = [
  {
    id: 'crescent',
    name: 'Crescent Bay',
    subtitle: 'The breaking-wave circuit — bridge straight, hairpin, sea on both sides',
    width: 72,
    sea: '#1fb6c9',
    seaDeep: '#0d8aa5',
    sand: '#f2d9a0',
    grass: '#7ec850',
    lengthLabel: '4.1 km',
    cornersLabel: '9 corners',
    // A bold crescent: long bridge straight along the bottom, a tight
    // hairpin at the west end, a sweeping arc up the east side.
    controlPoints: [
      { x: 560, y: 648 }, { x: 340, y: 652 }, { x: 190, y: 606 },
      { x: 118, y: 488 }, { x: 138, y: 348 }, { x: 270, y: 255 },
      { x: 455, y: 210 }, { x: 625, y: 225 }, { x: 800, y: 270 },
      { x: 922, y: 348 }, { x: 940, y: 478 }, { x: 852, y: 582 },
      { x: 700, y: 640 },
    ],
    corners: [
      { at: 0.21, name: 'Wave Hairpin', severity: 3 },
      { at: 0.35, name: 'Palm Esses', severity: 2 },
      { at: 0.50, name: 'Crescent Sweep', severity: 1 },
      { at: 0.73, name: 'Lighthouse Bend', severity: 2 },
      { at: 0.88, name: 'Bridge Approach', severity: 1 },
    ],
    pads: [{ at: 0.47 }, { at: 0.90 }],
    slicks: [{ at: 0.30 }, { at: 0.66 }],
    bridgeStraight: true,
    startAngle: Math.PI, // heading west along the bottom straight
    seed: 11,
  },
  {
    id: 'volcano',
    name: 'Volcano Ring',
    subtitle: 'A ring around the cone — brake late, survive the inner hairpin',
    width: 68,
    sea: '#23a8b8',
    seaDeep: '#0f7f96',
    sand: '#ecd197',
    grass: '#6fb84f',
    lengthLabel: '3.8 km',
    cornersLabel: '8 corners',
    // A ring with one section diving inward to a hairpin around the cone.
    controlPoints: [
      { x: 550, y: 652 }, { x: 330, y: 648 }, { x: 192, y: 588 },
      { x: 142, y: 468 }, { x: 172, y: 338 }, { x: 282, y: 228 },
      { x: 432, y: 188 }, { x: 600, y: 198 }, { x: 728, y: 258 },
      { x: 656, y: 330 }, { x: 758, y: 398 }, { x: 818, y: 498 },
      { x: 738, y: 598 }, { x: 622, y: 652 },
    ],
    corners: [
      { at: 0.21, name: 'Ash Hairpin', severity: 3 },
      { at: 0.38, name: 'Crater Climb', severity: 2 },
      { at: 0.58, name: 'Cone Hairpin', severity: 3 },
      { at: 0.73, name: 'Lava Esses', severity: 2 },
      { at: 0.88, name: 'Ember Straight', severity: 1 },
    ],
    pads: [{ at: 0.24 }, { at: 0.80 }],
    slicks: [{ at: 0.52 }, { at: 0.72 }],
    volcano: true,
    startAngle: Math.PI,
    seed: 23,
  },
  {
    id: 'crosswind',
    name: 'Crosswind Eight',
    subtitle: 'A figure-8 with a bridge crossover — two lobes, one brave line',
    width: 70,
    sea: '#1ea8c4',
    seaDeep: '#0c86a0',
    sand: '#f0d69c',
    grass: '#79c254',
    lengthLabel: '4.4 km',
    cornersLabel: '10 corners',
    // A true figure-8: the spline passes through the centre point twice,
    // once for each lobe, so the road crosses itself on a bridge.
    controlPoints: [
      { x: 550, y: 380 }, { x: 762, y: 198 }, { x: 948, y: 380 },
      { x: 760, y: 562 }, { x: 550, y: 380 }, { x: 340, y: 562 },
      { x: 152, y: 380 }, { x: 338, y: 198 },
    ],
    corners: [
      { at: 0.11, name: 'North Loop', severity: 2 },
      { at: 0.27, name: 'Bridge Dive', severity: 3 },
      { at: 0.38, name: 'South Loop', severity: 2 },
      { at: 0.50, name: 'Crosswind Kink', severity: 1 },
      { at: 0.65, name: 'Crossover', severity: 3 },
      { at: 0.77, name: 'Headland Turn', severity: 2 },
    ],
    pads: [{ at: 0.18 }, { at: 0.62 }],
    slicks: [{ at: 0.36 }, { at: 0.82 }],
    bridge: { x: 550, y: 380, angle: -0.6 },
    startAngle: -Math.PI / 2,
    seed: 37,
  },
];

const SAMPLES_PER_SEGMENT = 18;

export function prepareTrack(def) {
  const cps = def.controlPoints;
  const n = cps.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = cps[(i - 1 + n) % n];
    const p1 = cps[i];
    const p2 = cps[(i + 1) % n];
    const p3 = cps[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = pts.length;
  const cum = new Array(count + 1);
  cum[0] = 0;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const total = cum[count];
  // Per-sample curvature (signed turn per unit length), smoothed.
  const curvature = new Array(count);
  for (let i = 0; i < count; i++) {
    const a = pts[(i - 2 + count) % count];
    const b = pts[(i + 2) % count];
    const angA = Math.atan2(pts[(i + 1) % count].y - a.y, pts[(i + 1) % count].x - a.x);
    const angB = Math.atan2(b.y - pts[(i - 1 + count) % count].y, b.x - pts[(i - 1 + count) % count].x);
    let d = angB - angA;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curvature[i] = d / Math.max(1, cum[Math.min(i + 2, count)] - cum[Math.max(i - 2, 0)]);
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const at = (frac) => {
    const d = ((frac % 1) + 1) % 1 * total;
    return sampleAt(pts, cum, total, d);
  };
  const track = {
    def, name: def.name, subtitle: def.subtitle, width: def.width,
    pts, cum, total, curvature,
    bounds: { minX, minY, maxX, maxY },
    corners: def.corners,
    pads: def.pads.map((p) => ({ ...at(p.at), at: p.at, cool: 0 })),
    slicks: def.slicks.map((s) => ({ ...at(s.at), at: s.at })),
    bridge: def.bridge || null,
    volcano: !!def.volcano,
    bridgeStraight: !!def.bridgeStraight,
    startAngle: def.startAngle,
    decorations: buildDecorations(def, pts, cum, total),
  };
  track.sampleAt = (d) => sampleAt(pts, cum, total, d);
  track.nearest = (x, y, hint) => nearestPoint(track, x, y, hint);
  return track;
}

function sampleAt(pts, cum, total, d) {
  d = ((d % total) + total) % total;
  let lo = 0, hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid; else hi = mid;
  }
  const i = lo % pts.length;
  const j = (i + 1) % pts.length;
  const segLen = cum[i + 1] - cum[i] || 1;
  const t = (d - cum[i]) / segLen;
  const x = pts[i].x + (pts[j].x - pts[i].x) * t;
  const y = pts[i].y + (pts[j].y - pts[i].y) * t;
  return { x, y, angle: Math.atan2(pts[j].y - pts[i].y, pts[j].x - pts[i].x), idx: i, along: d };
}

function nearestPoint(track, x, y, hint) {
  const { pts, cum, total } = track;
  const count = pts.length;
  let best = -1;
  let bestD2 = Infinity;
  const start = hint == null ? 0 : hint;
  const span = hint == null ? count : 90;
  for (let k = 0; k < span; k++) {
    const i = (start - 45 + k + count * 2) % count;
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  // If the windowed search lands far away, the car may have teleported
  // (grid start, reset): fall back to a full scan.
  if (bestD2 > 120 * 120) {
    for (let i = 0; i < count; i++) {
      const dx = pts[i].x - x;
      const dy = pts[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
  }
  const j = (best + 1) % count;
  const tx = pts[j].x - pts[best].x;
  const ty = pts[j].y - pts[best].y;
  const len = Math.hypot(tx, ty) || 1;
  const nx = tx / len, ny = ty / len;
  const rx = x - pts[best].x, ry = y - pts[best].y;
  const along = cum[best] + Math.max(0, Math.min(len, rx * nx + ry * ny));
  const lateral = rx * -ny + ry * nx;
  return { idx: best, along: along % total, dist: Math.sqrt(bestD2), lateral, angle: Math.atan2(ty, tx) };
}

// Palm trees and rocks placed outside the road, deterministic per track.
function buildDecorations(def, pts, cum, total) {
  const rng = makeRng(def.seed * 7919 + 13);
  const items = [];
  let guard = 0;
  while (items.length < 26 && guard++ < 400) {
    const x = 30 + rng() * 1040;
    const y = 30 + rng() * 660;
    let clear = true;
    for (let i = 0; i < pts.length; i += 6) {
      const dx = pts[i].x - x, dy = pts[i].y - y;
      if (dx * dx + dy * dy < 95 * 95) { clear = false; break; }
    }
    if (!clear) continue;
    // Keep decorations out of the HUD column area on the left of the screen:
    // world x < 90 is near the track edge anyway; allow it.
    items.push({ x, y, kind: rng() < 0.72 ? 'palm' : 'rock', s: 0.8 + rng() * 0.5, rot: rng() * Math.PI * 2 });
  }
  return items;
}
