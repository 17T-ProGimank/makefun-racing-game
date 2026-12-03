// tracks.js — the 3 circuits of Crimson Mesa GP: centreline, corners, pads, slicks.
// Every track is a closed polyline in 1280x800 canvas space. Sampling + smoothing
// happens in buildTrack(): dense samples, light corner rounding, cumulative length.
// Corner / pad / slick positions are given as progress t (0..1 along the lap) so
// they always sit exactly on the centreline, whatever the sampling does.

export const CARS = [
  { id: 0, name: 'Ember Dart', kind: 'dart', color: '#ff2e4d', dark: '#8f0f22', speed: 0.98, accel: 0.92, grip: 0.86, desc: 'Open-wheel dart — top speed, twitchy' },
  { id: 1, name: 'Mesa GT', kind: 'gt', color: '#ffb400', dark: '#8a5c00', speed: 0.90, accel: 0.95, grip: 0.94, desc: 'Balanced GT coupe — easy to drive fast' },
  { id: 2, name: 'Canyon Hauler', kind: 'pickup', color: '#22c55e', dark: '#14532d', speed: 0.84, accel: 0.88, grip: 0.98, desc: 'Chunky pickup — planted, forgiving' },
  { id: 3, name: 'Solstice Proto', kind: 'proto', color: '#22d3ee', dark: '#155e75', speed: 0.94, accel: 0.99, grip: 0.90, desc: 'Sleek prototype — best drift, loose rear' },
];

export const DRIVERS = [
  { name: 'YOU', color: '#ff2e4d' },
  { name: 'Vera Kross', color: '#ffb400' },
  { name: 'Dario Flint', color: '#22c55e' },
  { name: 'Mina Sol', color: '#22d3ee' },
  { name: 'Rex Boulder', color: '#a855f7' },
  { name: 'Tara Quinn', color: '#f97316' },
  { name: 'Ivo Marsh', color: '#e5e7eb' },
  { name: 'Lena Frost', color: '#ec4899' },
];

export const TRACK_DEFS = [
  {
    id: 0, name: 'Crimson Mesa GP', short: 'CRIMSON MESA',
    subtitle: 'Golden-hour desert canyon — lightning-bolt zigzag',
    weather: 'SUNSET — DRY', grip: 0.92, timeOfDay: 'Golden hour',
    width: 52,
    // Lightning-bolt zigzag: stepped teeth, no oval anywhere.
    // First point is mid-straight so the start/finish sits on a straight.
    points: [
      [360, 620], [540, 620], [540, 360], [820, 360], [820, 620],
      [1090, 620], [1090, 340], [900, 340], [900, 170], [620, 170],
      [620, 340], [380, 340], [380, 170], [180, 170], [180, 620],
    ],
    corners: [
      { t: 0.095, name: 'EMBER DESCENT' },
      { t: 0.185, name: 'MESA CHICANE' },
      { t: 0.30, name: 'SERPENT SWITCHBACK' },
      { t: 0.385, name: 'BOLT HAIRPIN' },
      { t: 0.55, name: 'CANYON KINK' },
      { t: 0.66, name: 'SUNSET SWEEPER' },
      { t: 0.78, name: 'RIDGE ESSes' },
      { t: 0.90, name: 'THUNDER TURN' },
    ],
    pads: [{ t: 0.05 }, { t: 0.36 }, { t: 0.62 }, { t: 0.84 }],
    slicks: [{ t: 0.24 }, { t: 0.48 }, { t: 0.72 }],
  },
  {
    id: 1, name: 'Alpine Lake GP', short: 'ALPINE LAKE',
    subtitle: 'Lakeside switchback "Z" with a lakeside hairpin',
    weather: 'SUNSET — DRY', grip: 0.90, timeOfDay: 'Late afternoon',
    width: 50,
    points: [
      [640, 180], [1080, 180], [1080, 380], [560, 380], [560, 560],
      [1080, 560], [1080, 690], [200, 690], [200, 180],
    ],
    corners: [
      { t: 0.10, name: 'LAKE HAIRPIN' },
      { t: 0.28, name: 'SWITCHBACK Z' },
      { t: 0.44, name: 'PINE ESSes' },
      { t: 0.60, name: 'SUMMIT KINK' },
      { t: 0.76, name: 'GLACIER TURN' },
      { t: 0.92, name: 'SHORE SWEEPER' },
    ],
    pads: [{ t: 0.06 }, { t: 0.40 }, { t: 0.68 }],
    slicks: [{ t: 0.22 }, { t: 0.52 }, { t: 0.82 }],
  },
  {
    id: 2, name: 'Sunset Coast GP', short: 'SUNSET COAST',
    subtitle: 'Serpentine coast road at sunset',
    weather: 'SUNSET — DRY', grip: 0.92, timeOfDay: 'Sunset',
    width: 50,
    points: [
      [250, 650], [350, 650], [450, 450], [650, 450], [750, 650],
      [950, 650], [1050, 450], [1150, 450], [1150, 200], [900, 200],
      [800, 380], [550, 380], [450, 200], [150, 200], [150, 650],
    ],
    corners: [
      { t: 0.08, name: 'DUNE SWEEPER' },
      { t: 0.22, name: 'COAST ESSes' },
      { t: 0.36, name: 'SERPENT COAST' },
      { t: 0.50, name: 'CLIFF HAIRPIN' },
      { t: 0.64, name: 'TIDE TURN' },
      { t: 0.78, name: 'PALM KINK' },
      { t: 0.90, name: 'HARBOUR BEND' },
    ],
    pads: [{ t: 0.04 }, { t: 0.30 }, { t: 0.58 }, { t: 0.86 }],
    slicks: [{ t: 0.18 }, { t: 0.46 }, { t: 0.74 }],
  },
];

function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

// Dense-sample a closed polyline, then 2 passes of light smoothing to round corners.
export function buildTrack(def) {
  const raw = def.points;
  const dense = [];
  const SEG = 6;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const n = Math.max(2, Math.round(dist(a, b) / SEG));
    for (let k = 0; k < n; k++) {
      dense.push([a[0] + (b[0] - a[0]) * (k / n), a[1] + (b[1] - a[1]) * (k / n)]);
    }
  }
  let pts = dense;
  for (let pass = 0; pass < 2; pass++) {
    const sm = pts.map((p, i) => {
      const q = pts[(i - 1 + pts.length) % pts.length];
      const r = pts[(i + 1) % pts.length];
      return [(q[0] + p[0] * 2 + r[0]) / 4, (q[1] + p[1] * 2 + r[1]) / 4];
    });
    pts = sm;
  }
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i % pts.length]));
  const total = cum[pts.length];
  const track = { ...def, pts, cum, total, lengthKm: (total / 1000).toFixed(2) };
  track.corners = def.corners.map((c) => ({ ...c, ...trackPointAt(track, c.t * total) }));
  track.pads = def.pads.map((p) => ({ ...p, ...trackPointAt(track, p.t * total) }));
  track.slicks = def.slicks.map((s) => ({ ...s, ...trackPointAt(track, s.t * total) }));
  track.start = trackPointAt(track, 0);
  return track;
}

export function trackPointAt(track, d) {
  const total = track.total;
  d = ((d % total) + total) % total;
  let lo = 0, hi = track.cum.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (track.cum[mid] <= d) lo = mid; else hi = mid; }
  const i = lo % track.pts.length, j = (i + 1) % track.pts.length;
  const seg = track.cum[i + 1] - track.cum[i] || 1;
  const f = (d - track.cum[i]) / seg;
  const x = track.pts[i][0] + (track.pts[j][0] - track.pts[i][0]) * f;
  const y = track.pts[i][1] + (track.pts[j][1] - track.pts[i][1]) * f;
  return { x, y, angle: Math.atan2(track.pts[j][1] - track.pts[i][1], track.pts[j][0] - track.pts[i][0]), index: i };
}

// Curvature ahead of a distance: 0 = straight, 1 = tight hairpin. Used by AI + callouts.
export function curvatureAt(track, d, ahead = 90) {
  const a0 = trackPointAt(track, d).angle;
  const a1 = trackPointAt(track, d + ahead).angle;
  let da = a1 - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  return Math.min(1, Math.abs(da) / 1.9);
}

// Next named corner ahead of distance d (for the HUD callout).
export function nextCorner(track, d) {
  let best = null;
  for (const c of track.corners) {
    let dd = c.t * track.total - d;
    if (dd < 0) dd += track.total;
    if (!best || dd < best.dist) best = { ...c, dist: dd };
  }
  return best;
}

// Nearest sample index to (x,y), searching around a hint first (cheap), full scan fallback.
export function nearestIndex(track, x, y, hint = 0) {
  const n = track.pts.length;
  let best = hint, bd = Infinity;
  const scan = (from, to) => {
    for (let i = from; i < to; i++) {
      const p = track.pts[i % n];
      const dd = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (dd < bd) { bd = dd; best = i % n; }
    }
  };
  scan(Math.max(0, hint - 80), hint + 80);
  if (bd > 60 * 60) { scan(0, n); }
  return best;
}

export function offTrackDistance(track, x, y, hint = 0) {
  const i = nearestIndex(track, x, y, hint);
  const p = track.pts[i];
  return { dist: Math.hypot(p[0] - x, p[1] - y), index: i };
}
