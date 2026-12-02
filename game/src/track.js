// Track geometry: a closed Catmull-Rom spline through the circuit's control
// points, sampled into a dense polyline with cumulative distances. Everything
// the race needs — position at a distance, curvature ahead, nearest point to a
// car, boost pads and oil slicks — is answered from that polyline.

import { TRACK_HALF_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

/** Catmull-Rom point for segment p0..p3 at t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build a track from a TRACKS definition. Returns the sampled centreline
 * (pts), cumulative distances (cum), total length, and the hazards placed at
 * fixed fractions of the lap.
 */
export function buildTrack(def) {
  const pts = [];
  const n = def.points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = def.points[(i - 1 + n) % n];
    const p1 = def.points[i];
    const p2 = def.points[(i + 1) % n];
    const p3 = def.points[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      pts.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  const cum = [0];
  for (let i = 1; i <= pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[pts.length];
  const track = {
    def,
    pts,
    cum,
    length,
    halfWidth: TRACK_HALF_WIDTH,
    boosts: def.boosts.map((b) => ({ ...b, s: b.at * length })),
    oils: def.oils.map((o) => ({ ...o, s: o.at * length })),
  };
  return track;
}

/** Wrap a distance into [0, length). */
export function wrapS(track, s) {
  const L = track.length;
  return ((s % L) + L) % L;
}

/**
 * Centreline point, heading and curvature at distance s. Curvature is the
 * heading change over a short window ahead, in radians per pixel.
 */
export function pointAt(track, s) {
  const L = track.length;
  const w = wrapS(track, s);
  const pts = track.pts;
  const cum = track.cum;
  let lo = 0;
  let hi = pts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid + 1] < w) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, pts.length - 1);
  const a = pts[i];
  const b = pts[(i + 1) % pts.length];
  const segLen = cum[i + 1] - cum[i] || 1;
  const f = Math.min(1, Math.max(0, (w - cum[i]) / segLen));
  const x = a[0] + (b[0] - a[0]) * f;
  const y = a[1] + (b[1] - a[1]) * f;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const ahead = pointAngle(track, w + 90);
  const behind = pointAngle(track, w - 90);
  let curve = ahead - behind;
  while (curve > Math.PI) curve -= 2 * Math.PI;
  while (curve < -Math.PI) curve += 2 * Math.PI;
  return { x, y, angle, curvature: curve / 180, index: i };
}

function pointAngle(track, s) {
  const p = pointAtRaw(track, s);
  return p.angle;
}

function pointAtRaw(track, s) {
  const L = track.length;
  const w = wrapS(track, s);
  const pts = track.pts;
  const cum = track.cum;
  let lo = 0;
  let hi = pts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid + 1] < w) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, pts.length - 1);
  const a = pts[i];
  const b = pts[(i + 1) % pts.length];
  const segLen = cum[i + 1] - cum[i] || 1;
  const f = Math.min(1, Math.max(0, (w - cum[i]) / segLen));
  return {
    x: a[0] + (b[0] - a[0]) * f,
    y: a[1] + (b[1] - a[1]) * f,
    angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
    index: i,
  };
}

/**
 * Nearest centreline sample to (x, y). The search stays in a window around
 * `hint` (the car's last sample index), so a car near a crossing or a pinch
 * never snaps to the wrong stretch of road. Returns distance along the track,
 * lateral offset (positive = left of travel) and straight-line distance.
 */
export function nearestOnTrack(track, x, y, hint) {
  const pts = track.pts;
  const n = pts.length;
  const WINDOW = 150;
  let best = -1;
  let bestD2 = Infinity;
  if (hint == null || hint < 0) {
    for (let i = 0; i < n; i += 1) {
      const dx = pts[i][0] - x;
      const dy = pts[i][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  } else {
    for (let k = -WINDOW; k <= WINDOW; k += 1) {
      const i = (((hint + k) % n) + n) % n;
      const dx = pts[i][0] - x;
      const dy = pts[i][1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  const p = pts[best];
  const q = pts[(best + 1) % n];
  const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const dx = x - p[0];
  const dy = y - p[1];
  const lateral = -dx * Math.sin(angle) + dy * Math.cos(angle);
  return { index: best, s: track.cum[best], lateral, dist: Math.sqrt(bestD2), angle };
}

/** World position of a point at distance s and lateral offset from the line. */
export function offsetPoint(track, s, lateral) {
  const p = pointAt(track, s);
  return {
    x: p.x - Math.sin(p.angle) * lateral,
    y: p.y + Math.cos(p.angle) * lateral,
    angle: p.angle,
  };
}
