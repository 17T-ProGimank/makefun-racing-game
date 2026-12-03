// physics.js — Arcade car physics for TIDEBREAK NIGHT GP.
// Deterministic: no Math.random inside stepCarPhysics; any randomness must
// arrive as seeded values passed in. dt is in seconds.

import { trackLength, trackPointAt } from './tracks.js';

// 238 km/h maps to ~520 px/s, so 1 km/h ~= 2.184 px/s.
const KMH_TO_PX = 520 / 238;
const DRIFT_BOOST_MAX = 90; // px/s added at a full drift charge

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Nearest point on the closed centerline polyline to (x, y).
// Returns { dist (along loop), lateral (signed distance), gap (abs distance) }.
function nearestOnTrack(track, x, y) {
  const pts = track.points;
  const total = trackLength(track);
  let best = { dist: 0, lateral: 0, gap: Infinity };
  let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const segLen = Math.hypot(abx, aby);
    const apx = x - a[0];
    const apy = y - a[1];
    const t = segLen === 0 ? 0 : clamp((apx * abx + apy * aby) / (segLen * segLen), 0, 1);
    const px = a[0] + abx * t;
    const py = a[1] + aby * t;
    const dx = x - px;
    const dy = y - py;
    const gap = Math.hypot(dx, dy);
    if (gap < best.gap) {
      // Signed lateral distance: positive to the left of travel direction.
      const dirx = segLen === 0 ? 1 : abx / segLen;
      const diry = segLen === 0 ? 0 : aby / segLen;
      best = { dist: acc + segLen * t, lateral: dx * -diry + dy * dirx, gap };
    }
    acc += segLen;
  }
  return { ...best, total };
}

export function createCarState(track, carClass, x, y, angle) {
  const near = nearestOnTrack(track, x, y);
  return {
    x,
    y,
    angle,
    speed: 0,
    vx: 0,
    vy: 0,
    lap: 1,
    checkpoint: 0,
    progress: near.dist,
    totalProgress: near.dist,
    offTrack: false,
    drifting: false,
    boost: 0,
    finished: false,
    finishTime: null,
    lapTimes: [],
    lastLapStart: 0,
    // internal (not part of the public spec, kept on the state object):
    _carClass: carClass,
    _driftCharge: 0,
    _slickTimer: 0,
    _padCooldown: 0,
    _prevProgress: near.dist,
    _raceTime: 0,
  };
}

// Progress (distance along the centerline) of a car state, plus lateral gap.
export function lapProgress(state, track) {
  const near = nearestOnTrack(track, state.x, state.y);
  return { progress: near.dist, lateral: near.lateral, gap: near.gap, total: near.total };
}

export function stepCarPhysics(state, input, dt, track) {
  if (state.finished || dt <= 0) return state;
  const cc = state._carClass;
  const total = trackLength(track);
  state._raceTime += dt;

  // --- effective top speed -------------------------------------------------
  let topPx = cc.topSpeed * KMH_TO_PX;
  // Rubber-band / boost handled by caller via state.boost; drift boost adds on.
  const driftBonus = state._driftCharge * DRIFT_BOOST_MAX;
  const boostBonus = state.boost > 0 ? 110 : 0;
  const effectiveTop = topPx + driftBonus + boostBonus;
  if (state.boost > 0) state.boost = Math.max(0, state.boost - dt);

  // --- grip (oil slicks cut it briefly) ------------------------------------
  let grip = cc.grip / 100;
  if (state._slickTimer > 0) {
    state._slickTimer -= dt;
    grip *= 0.45;
  }
  const handbrake = !!input.handbrake;
  if (handbrake) grip *= 0.45;

  // --- acceleration / braking ----------------------------------------------
  const accelRate = (140 + cc.accel * 3.2) * (handbrake ? 0.35 : 1);
  if (input.up) state.speed += accelRate * dt;
  if (input.down) state.speed -= (input.up ? 260 : 420) * dt; // brake / reverse
  // Drag + rolling resistance pull toward the effective top speed.
  const drag = 0.35 + (1 - cc.accel / 160);
  state.speed -= state.speed * drag * dt * 0.6;
  if (!input.up && state.speed > 0) state.speed -= 60 * dt; // coast drag
  state.speed = clamp(state.speed, input.down ? -140 : 0, effectiveTop * 1.15);

  // --- steering --------------------------------------------------------------
  const speedFactor = clamp(Math.abs(state.speed) / 220, 0, 1);
  const steerRate = (1.9 + grip * 1.5) * (0.35 + 0.65 * speedFactor);
  const steerDir = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const reverse = state.speed < -1 ? -1 : 1;
  state.angle += steerDir * steerRate * dt * reverse * (handbrake ? 1.55 : 1);

  // --- drift -----------------------------------------------------------------
  const sliding = handbrake && Math.abs(state.speed) > 140 && steerDir !== 0;
  state.drifting = sliding;
  if (sliding) {
    state._driftCharge = clamp(state._driftCharge + dt * 0.55, 0, 1);
    // Extra yaw while sliding, scaled by the car's drift stat.
    state.angle += steerDir * (cc.drift / 100) * 0.9 * dt * reverse;
  } else if (state._driftCharge > 0.55) {
    // Releasing a charged drift fires the boost.
    state.boost = 1.1;
    state._driftCharge = 0;
  } else {
    state._driftCharge = Math.max(0, state._driftCharge - dt * 1.5);
  }

  // --- integrate ---------------------------------------------------------------
  const forwardX = Math.cos(state.angle);
  const forwardY = Math.sin(state.angle);
  // Velocity blends toward the heading; low grip keeps more of the old slide.
  const blend = clamp(grip * 6 * dt + (handbrake ? 0.02 : 0.12), 0, 1);
  const targetVx = forwardX * state.speed;
  const targetVy = forwardY * state.speed;
  state.vx += (targetVx - state.vx) * blend;
  state.vy += (targetVy - state.vy) * blend;
  state.x += state.vx * dt;
  state.y += state.vy * dt;

  // --- track position: off-track, walls, pads, slicks -------------------------
  const near = nearestOnTrack(track, state.x, state.y);
  const w = track.width;
  state.offTrack = near.gap > w;
  if (state.offTrack && Math.abs(state.speed) > 80) {
    // Wet grass / quay runoff scrubs speed (only once moving).
    state.speed *= Math.max(0, 1 - 1.6 * dt);
    state.vx *= Math.max(0, 1 - 1.2 * dt);
    state.vy *= Math.max(0, 1 - 1.2 * dt);
  }
  if (near.gap > w + 18) {
    // Wall bounce: push back inside the barrier. Only bleed speed when
    // still moving outward into the wall, so a slow car can crawl free.
    const seg = trackPointAt(track, near.dist);
    const nx = (state.x - seg.x) / (near.gap || 1);
    const ny = (state.y - seg.y) / (near.gap || 1);
    state.x = seg.x + nx * (w + 18);
    state.y = seg.y + ny * (w + 18);
    if (state.vx * nx + state.vy * ny > 0) {
      state.speed *= 0.55;
      state.vx *= 0.5;
      state.vy *= 0.5;
    }
  }

  if (state._padCooldown > 0) state._padCooldown -= dt;
  if (state._padCooldown <= 0) {
    for (const pad of track.pads || []) {
      if (Math.hypot(state.x - pad.x, state.y - pad.y) < 40) {
        state.boost = Math.max(state.boost, 1.4);
        state.speed = Math.min(state.speed + 130, effectiveTop + 130);
        state._padCooldown = 1.5;
        break;
      }
    }
  }
  if (state._slickTimer <= 0) {
    for (const slick of track.slicks || []) {
      if (Math.hypot(state.x - slick.x, state.y - slick.y) < 36) {
        state._slickTimer = 0.9;
        break;
      }
    }
  }

  // --- lap / checkpoint counting ---------------------------------------------
  const prev = state._prevProgress;
  let delta = near.dist - prev;
  if (delta < -total / 2) delta += total; // wrapped forward over start/finish
  if (delta > total / 2) delta -= total; // wrapped backward (reversing)
  state.progress = near.dist;
  state.totalProgress += delta;
  state._prevProgress = near.dist;

  // Checkpoints are the lap quarters; a lap only counts if all were passed.
  // The start/finish crossing MUST be checked before the quarter advance:
  // on wrap, quarter drops to 0, which would otherwise reset the checkpoint
  // (quarter 0 == (3 + 1) % 4) and swallow the lap.
  const quarter = Math.floor(near.dist / (total / 4));
  if (near.dist < total / 8 && prev > total * 0.875 && state.checkpoint === 3) {
    const lapTime = state._raceTime - state.lastLapStart;
    state.lapTimes.push(lapTime);
    state.lastLapStart = state._raceTime;
    state.checkpoint = 0;
    state.lap += 1;
    if (state.lap > track.laps) {
      state.finished = true;
      state.finishTime = state._raceTime;
      state.lap = track.laps;
    }
  } else if (quarter === (state.checkpoint + 1) % 4) {
    state.checkpoint = quarter;
  }

  return state;
}
