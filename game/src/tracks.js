// tracks.js — Track definitions for TIDEBREAK NIGHT GP.
// Three night-harbor circuits as closed-loop centerline polylines in a
// ~3600x2400 world. trackLength / trackPointAt work on any track object.

export const TRACKS = [
  {
    id: 'harbor',
    name: 'Harbor Loop',
    theme: 'quays and cranes',
    laps: 3,
    width: 46,
    points: [
      [700, 500], [1400, 480], [2050, 500], [2600, 560], [2950, 760],
      [3000, 1150], [2680, 1380], [2620, 1750], [2300, 1950], [1750, 1980],
      [1300, 1900], [950, 1750], [700, 1500], [560, 1150], [580, 820],
    ],
    corners: [
      { name: 'Crane 90', at: 4, brake: 'BRAKE 120m', apex: 88 },
      { name: 'Quay Hook', at: 6, brake: 'BRAKE 100m', apex: 82 },
      { name: 'Container Chicane', at: 8, brake: 'BRAKE 90m', apex: 95 },
      { name: 'Dockside Hairpin', at: 12, brake: 'BRAKE 140m', apex: 70 },
      { name: 'Harbor Exit', at: 14, brake: 'BRAKE 80m', apex: 102 },
    ],
    start: { x: 700, y: 500, angle: 0 },
    pads: [
      { x: 1725, y: 490 },
      { x: 1525, y: 1940 },
    ],
    slicks: [
      { x: 2975, y: 950 },
      { x: 2460, y: 1860 },
      { x: 640, y: 1320 },
    ],
    par: 67.81,
  },
  {
    id: 'causeway',
    name: 'Monsoon Causeway',
    theme: 'rain-slick sea causeway',
    laps: 3,
    width: 46,
    points: [
      [300, 800], [1000, 720], [1800, 700], [2600, 760], [3200, 900],
      [3350, 1200], [3200, 1500], [2600, 1650], [2100, 1500], [1800, 1680],
      [1300, 1700], [800, 1580], [400, 1350], [280, 1050],
    ],
    corners: [
      { name: 'Sea Wall', at: 4, brake: 'BRAKE 110m', apex: 92 },
      { name: 'Causeway Bend', at: 6, brake: 'BRAKE 90m', apex: 100 },
      { name: 'Monsoon S', at: 8, brake: 'BRAKE 120m', apex: 86 },
      { name: 'Tide Turn', at: 10, brake: 'BRAKE 100m', apex: 90 },
      { name: 'Storm Gate', at: 12, brake: 'BRAKE 80m', apex: 104 },
    ],
    start: { x: 300, y: 800, angle: -0.08 },
    pads: [
      { x: 1400, y: 710 },
      { x: 2350, y: 1575 },
    ],
    slicks: [
      { x: 3275, y: 1350 },
      { x: 1950, y: 1590 },
      { x: 340, y: 1200 },
    ],
    par: 67.12,
  },
  {
    id: 'lantern',
    name: 'Lantern Alley',
    theme: 'old-town streets',
    laps: 3,
    width: 46,
    points: [
      [800, 700], [1400, 620], [1900, 700], [2300, 950], [2450, 1250],
      [2100, 1350], [1850, 1500], [2100, 1700], [1700, 1900], [1200, 1850],
      [800, 1650], [620, 1300], [600, 1000], [650, 820],
    ],
    corners: [
      { name: 'Lantern Hairpin', at: 3, brake: 'BRAKE 150m', apex: 62 },
      { name: 'Shrine Corner', at: 6, brake: 'BRAKE 130m', apex: 74 },
      { name: 'Alley Switchback', at: 8, brake: 'BRAKE 140m', apex: 66 },
      { name: 'Market Hairpin', at: 10, brake: 'BRAKE 150m', apex: 60 },
      { name: 'Old Gate', at: 13, brake: 'BRAKE 90m', apex: 96 },
    ],
    start: { x: 800, y: 700, angle: -0.13 },
    pads: [
      { x: 1150, y: 660 },
      { x: 1450, y: 1875 },
    ],
    slicks: [
      { x: 2375, y: 1100 },
      { x: 1975, y: 1425 },
      { x: 610, y: 1150 },
    ],
    par: 64.31,
  },
];

// ---- helpers ---------------------------------------------------------------

function segmentLengths(points) {
  const lens = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    lens.push(Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return lens;
}

// Total length of the closed loop, in world pixels.
export function trackLength(track) {
  return segmentLengths(track.points).reduce((sum, l) => sum + l, 0);
}

// Interpolated point on the centerline at `distance` along the loop.
// Distance wraps around the loop. Returns { x, y, angle } where angle is
// the direction of travel (radians).
export function trackPointAt(track, distance) {
  const pts = track.points;
  const lens = segmentLengths(pts);
  const total = lens.reduce((sum, l) => sum + l, 0);
  let d = ((distance % total) + total) % total;
  for (let i = 0; i < pts.length; i++) {
    if (d <= lens[i] || i === pts.length - 1) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const t = lens[i] === 0 ? 0 : Math.min(1, Math.max(0, d / lens[i]));
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
      };
    }
    d -= lens[i];
  }
  const p0 = pts[0];
  const p1 = pts[1];
  return { x: p0[0], y: p0[1], angle: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) };
}
