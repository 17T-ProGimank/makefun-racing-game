// AI rivals: follow a racing line ahead of the car, brake for corners by their
// curvature, and rubber-band to the player so the field stays close and the
// last lap is always contested. The same driver also steers the player car
// in the screenshot scenes.

import { PHYSICS } from './config.js';
import { pointAt } from './track.js';

/** Shortest signed angle from `from` to `to`, in [-PI, PI]. */
function angleDiff(to, from) {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Drive `car` on `track`. `playerProgress` is the player's continuous race
 * distance; rivals ahead of it ease off slightly and rivals behind it push
 * harder, so the pack never strings out. Returns a physics input.
 */
export function driveAI(car, track, dt, playerProgress) {
  const speed = car.speed;
  const lookahead = 70 + speed * 0.42;
  const target = pointAt(track, car.s + lookahead);
  // Aim slightly inside the corner: the racing line cuts the apex.
  const corner = pointAt(track, car.s + lookahead * 1.6);
  const curveAhead = corner.curvature;
  const lateral = Math.max(-22, Math.min(22, -curveAhead * 2600));
  const aimX = target.x - Math.sin(target.angle) * lateral;
  const aimY = target.y + Math.cos(target.angle) * lateral;
  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(wantAngle, car.angle) * 2.4));

  // Target speed from the corner ahead: tight bends need braking, straights
  // are flat out. Skill scales the corner speed a fast rival carries.
  const skill = car.spec.skill ?? 0.9;
  const cornerSlow = Math.min(1, Math.abs(curveAhead) * 900);
  let targetSpeed = (car.spec.topSpeed ?? PHYSICS.topSpeed) * (1 - 0.62 * cornerSlow);
  targetSpeed *= 0.9 + 0.1 * skill;

  // Rubber-band: up to +/-10% around the player so the race stays a race.
  if (playerProgress != null) {
    const gap = playerProgress - car.progress;
    const band = Math.max(-0.1, Math.min(0.1, gap / track.length * 1.4));
    targetSpeed *= 1 + band;
  }

  const throttle = speed < targetSpeed ? 1 : 0;
  const brake = speed > targetSpeed + 45;
  return { throttle, brake, steer, handbrake: false };
}

/** Autopilot for the screenshot scenes: the AI driver, at full pace. */
export function driveAutopilot(car, track, dt) {
  const input = driveAI(car, track, dt, null);
  input.throttle = 1;
  return input;
}
