// ai.js — AI drivers for TIDEBREAK NIGHT GP.
// Each AI follows the racing line (a lookahead point on the centerline),
// brakes before corners using the corner apex speeds, and rubber-bands
// against the player's total progress. Wobble comes only from a per-driver
// seeded value — no Math.random here.

import { trackLength, trackPointAt } from './tracks.js';
import { lapProgress } from './physics.js';

const KMH_TO_PX = 520 / 238;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Tiny deterministic hash -> [0, 1) from a driver name. Seeds the wobble.
function seedFromName(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function createAiDriver(driver, track, carClass) {
  return {
    driver,
    track,
    carClass,
    skill: driver.skill ?? 0.9,
    seed: seedFromName(driver.name),
    wobblePhase: seedFromName(driver.name) * Math.PI * 2,
    time: 0,
  };
}

export function updateAiDriver(ai, state, rivals, dt, track) {
  ai.time += dt;
  const total = trackLength(track);
  const prog = lapProgress(state, track);
  const speed = Math.abs(state.speed);
  const cc = ai.carClass;

  // --- target point: lookahead scales with speed ---------------------------
  // If the car is off the road, aim at the nearest centerline point to
  // recover instead of chasing a far lookahead point.
  const lookahead = 120 + speed * 0.55;
  const wobble =
    Math.sin(ai.time * 0.9 + ai.wobblePhase) * 14 * (1 - ai.skill + 0.15);
  const recovering = prog.gap > track.width;
  const aimDist = recovering ? prog.progress : prog.progress + lookahead;
  const target = trackPointAt(track, aimDist);
  // Offset the target laterally by the wobble so drivers don't run identical lines.
  const tx = target.x + Math.cos(target.angle + Math.PI / 2) * wobble;
  const ty = target.y + Math.sin(target.angle + Math.PI / 2) * wobble;

  const desired = Math.atan2(ty - state.y, tx - state.x);
  const angleErr = wrapAngle(desired - state.angle);
  const steerThreshold = 0.06 + (1 - ai.skill) * 0.12;
  const left = angleErr < -steerThreshold;
  const right = angleErr > steerThreshold;

  // --- corner braking: find the next corner ahead ---------------------------
  let targetSpeed = cc.topSpeed * KMH_TO_PX;
  const corners = track.corners || [];
  let nearestCornerDist = Infinity;
  let nearestApex = 200;
  for (const corner of corners) {
    // Distance along the loop from the car to this corner point.
    const cornerDist = cornerPointDist(track, prog.progress, corner);
    if (cornerDist > 0 && cornerDist < nearestCornerDist) {
      nearestCornerDist = cornerDist;
      nearestApex = corner.apex;
    }
  }
  if (nearestCornerDist < Infinity) {
    // Apex speed (km/h) -> px/s; brake earlier for lower skill. Squared
    // falloff so braking bites well before the corner, not just at it.
    const apexPx = nearestApex * KMH_TO_PX;
    const brakeDistance = 520 + (1 - ai.skill) * 260;
    if (nearestCornerDist < brakeDistance && speed > apexPx) {
      const t = clamp(nearestCornerDist / brakeDistance, 0, 1);
      targetSpeed = apexPx + (targetSpeed - apexPx) * t * t;
    }
  }
  // Slow for a big heading error: the car is not lined up for what's ahead.
  if (Math.abs(angleErr) > 0.4) targetSpeed = Math.min(targetSpeed, 300);

  // --- rubber-banding vs the player (rivals[0] is the player) ---------------
  const player = rivals && rivals.length > 0 ? rivals[0] : null;
  if (player && typeof player.totalProgress === 'number') {
    const gap = player.totalProgress - state.totalProgress;
    if (gap > 600) targetSpeed *= 1.06; // far behind: catch up
    else if (gap < -600) targetSpeed *= 0.95; // far ahead: ease off
  }

  // --- drift on sharp turns when the car supports it ------------------------
  const handbrake = Math.abs(angleErr) > 0.55 && speed > 200 && cc.drift >= 70;
  const up = speed < targetSpeed;
  const down = speed > targetSpeed * 1.08;

  return { up, down, left, right, handbrake };
}

// Distance along the loop from `progress` to a corner (0..total).
// Corners store `at` as an index into track.points, so convert via the
// polyline: approximate by the point's own distance along the loop.
function cornerPointDist(track, progress, corner) {
  const pts = track.points;
  const total = trackLength(track);
  let acc = 0;
  let cornerDist = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i === corner.at) {
      cornerDist = acc;
      break;
    }
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  let d = cornerDist - progress;
  if (d < 0) d += total;
  return d;
}
