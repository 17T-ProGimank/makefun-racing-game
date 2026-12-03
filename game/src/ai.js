// ai.js — 7 AI drivers: distinct skill/aggression, racing-line following with
// per-driver offsets, rubber-banding, and occasional mistakes (brake late / wide).
// Every decision is pure arithmetic on the track + seeded RNG: fully deterministic.

import { trackPointAt, curvatureAt } from './tracks.js';

// AI input for one car this step. race: {track, cars, player} for rubber-banding.
export function aiInput(car, race, rng, dt) {
  const track = race.track;
  const lookAhead = 70 + Math.abs(car.speed) * 0.55;
  const target = trackPointAt(track, car.dist + lookAhead);
  // Racing line: centreline + per-driver lateral offset, weaving gently.
  const wobble = Math.sin(car.dist * 0.004 + car.lineOffset) * 6;
  const lat = car.lineOffset + wobble;
  const nx = Math.cos(target.angle + Math.PI / 2), ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * lat, ty = target.y + ny * lat;
  // Steer toward the target point.
  const want = Math.atan2(ty - car.y, tx - car.x);
  let da = want - car.angle;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  let steer = Math.max(-1, Math.min(1, da * 2.4));
  // Mistakes: every few seconds a driver brakes late or runs wide for a moment.
  car.mistakeTimer -= dt;
  if (car.mistakeTimer <= 0) {
    car.mistake = 0.5 + rng() * 0.9;
    car.mistakeKind = rng() < 0.5 ? 'late' : 'wide';
    car.mistakeTimer = 5 + rng() * 9;
  }
  if (car.mistake > 0) {
    car.mistake -= dt;
    if (car.mistakeKind === 'wide') steer *= 0.45;
  }
  // Corner speed: brake early for tight corners, more so when the mistake is 'late'
  // (they brake late, overshoot, then scrub speed off-track — overtakes happen).
  const curve = curvatureAt(track, car.dist + 60, 110);
  const cornerSpeed = 430 * (1 - curve * 0.62) * car.car.speed;
  // Rubber-banding: catch up when behind the player, ease off when ahead.
  // Keeps the field close for a whole race without ever feeling scripted.
  const player = race.player;
  let band = 1;
  if (player && !car.isPlayer) {
    const gap = raceProgress(player, track) - raceProgress(car, track);
    band = Math.max(0.88, Math.min(1.14, 1 + gap * 0.00012));
    if (player.finished) band = 0.97;
  }
  const targetSpeed = cornerSpeed * car.skill * band * (car.mistakeKind === 'late' && car.mistake > 0 ? 1.06 : 1);
  let throttle = 0, brake = 0;
  if (car.speed < targetSpeed) throttle = 1;
  else if (car.speed > targetSpeed + 25) brake = 0.85;
  // Drift on tight corners when fast — charges nitro, looks alive in stills.
  const drift = curve > 0.45 && Math.abs(car.speed) > 150 && car.aggression > 0.45;
  const nitro = car.nitro > 75 && curve < 0.18 && car.speed > 200;
  // Avoid the car ahead: steer a touch wider if a rival is right in front.
  for (const o of race.cars) {
    if (o === car) continue;
    const dx = o.x - car.x, dy = o.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 46 && d > 1) {
      const ahead = Math.cos(car.angle) * dx + Math.sin(car.angle) * dy;
      if (ahead > 0) {
        const side = Math.cos(car.angle + Math.PI / 2) * dx + Math.sin(car.angle + Math.PI / 2) * dy;
        steer += side > 0 ? -0.35 : 0.35;
        if (d < 30) throttle = Math.min(throttle, 0.55);
      }
    }
  }
  return { throttle, brake, steer: Math.max(-1, Math.min(1, steer)), drift, nitro };
}

export function raceProgress(car, track) {
  let d = car.dist;
  if (car.finishedLapCount === 0 && d > track.total * 0.9) d -= track.total;
  return car.finishedLapCount * track.total + d;
}

// Rank the field by race progress; sets position + gapMs (to the car ahead).
export function rankField(cars, track, raceTimeMs) {
  const sorted = [...cars].sort((a, b) => raceProgress(b, track) - raceProgress(a, track));
  sorted.forEach((c, i) => {
    c.position = i + 1;
    if (i === 0) c.gapMs = 0;
    else {
      // Gap in ms estimated from distance gap at the leader's speed.
      const dg = raceProgress(sorted[0], track) - raceProgress(c, track);
      const v = Math.max(120, sorted[0].speed);
      c.gapMs = (dg / v) * 1000;
    }
  });
  return sorted;
}
