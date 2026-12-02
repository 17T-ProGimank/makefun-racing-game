// Car physics and race progress: a velocity-vector model with real drift.
// Each car keeps a forward speed and a lateral slide; grip bleeds the slide
// away, the handbrake (and oil) cut the grip, and the walls push back.

import { CAR_LENGTH, CAR_WIDTH, PHYSICS, RACE_LAPS } from './config.js';
import { nearestOnTrack, offsetPoint, wrapS } from './track.js';

/** A fresh car on the grid, behind the start line at a staggered slot. */
export function makeCar(track, spec, slot, isPlayer) {
  const back = 26 + slot * 34;
  const lateral = slot % 2 === 0 ? -16 : 16;
  const spot = offsetPoint(track, -back, lateral);
  return {
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    accent: spec.accent,
    isPlayer,
    spec,
    x: spot.x,
    y: spot.y,
    angle: spot.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    trackIndex: 0,
    s: wrapS(track, -back),
    progress: -back,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: null,
    offTrack: false,
    drifting: false,
    oilTimer: 0,
    boostTimer: 0,
    sparks: [],
    steerVisual: 0,
  };
}

/**
 * Advance one car by dt seconds. `input` is { throttle, brake, steer,
 * handbrake } in [-1, 1] / booleans. Returns events for sound and particles:
 * scrape (wall hit), boost (pad), oil (slick), drift (tyre smoke).
 */
export function stepCar(car, input, track, dt, time) {
  const spec = car.spec;
  const topSpeed = spec.topSpeed ?? PHYSICS.topSpeed;
  const accel = spec.accel ?? PHYSICS.engineAccel;
  const gripBase = spec.grip ?? PHYSICS.grip;
  const turnBase = spec.turn ?? PHYSICS.turnRate;
  const events = { scrape: false, boost: false, oil: false, drift: false };

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const px = -fy;
  const py = fx;
  let forward = car.vx * fx + car.vy * fy;
  let lateral = car.vx * px + car.vy * py;

  // Engine and brakes work along the car's nose.
  if (input.throttle > 0) forward += accel * input.throttle * dt;
  if (input.brake) {
    forward -= PHYSICS.brakeDecel * dt;
    if (forward < -PHYSICS.reverseMax) forward = -PHYSICS.reverseMax;
  }
  if (forward > topSpeed) forward = topSpeed;

  // Drag: heavier off the asphalt, heavier still while sliding sideways.
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = Math.abs(near.lateral) > track.halfWidth - 4;
  let drag = PHYSICS.drag + (car.offTrack ? PHYSICS.offTrackDrag : 0);
  forward *= Math.max(0, 1 - drag * dt);

  // Steering turns the nose; the rate grows with speed and with the handbrake.
  const speedFactor = Math.min(1, Math.abs(forward) / 260);
  const direction = forward >= 0 ? 1 : -1;
  const steerAmount = input.steer * turnBase * speedFactor * direction * (input.handbrake ? 1.45 : 1);
  car.angle += steerAmount * dt;
  car.steerVisual += (input.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Grip bleeds lateral slide away. Handbrake, oil and grass cut the grip, so
  // the car keeps sliding and the rear steps out: a drift.
  let grip = gripBase;
  if (input.handbrake) grip = PHYSICS.driftGrip;
  if (car.offTrack) grip = Math.min(grip, PHYSICS.offTrackGrip);
  if (car.oilTimer > 0) {
    grip = Math.min(grip, PHYSICS.oilGrip);
    car.oilTimer -= dt;
  }
  lateral *= Math.exp(-grip * dt);
  car.drifting = Math.abs(lateral) > 55 && Math.abs(forward) > 170;
  if (car.drifting) events.drift = true;

  // Recompose velocity from the (possibly rotated) nose and the leftover slide.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const npx = -nfy;
  const npy = nfx;
  car.vx = nfx * forward + npx * lateral;
  car.vy = nfy * forward + npy * lateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Walls: the track edge pushes the car back onto the road, kills the
  // outward speed and throws sparks. No car ever leaves the circuit.
  const after = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = after.index;
  const limit = track.halfWidth - CAR_WIDTH / 2 - 2;
  if (Math.abs(after.lateral) > limit) {
    const side = after.lateral > 0 ? 1 : -1;
    // Unit vector from the centreline toward the car's side of the road.
    const ox = -Math.sin(after.angle) * side;
    const oy = Math.cos(after.angle) * side;
    const push = Math.abs(after.lateral) - limit;
    car.x -= ox * push;
    car.y -= oy * push;
    const outward = car.vx * ox + car.vy * oy;
    if (outward > 0) {
      car.vx -= ox * outward * (1 + PHYSICS.wallBounce);
      car.vy -= oy * outward * (1 + PHYSICS.wallBounce);
      if (outward > 60) {
        events.scrape = true;
        car.sparks.push({ x: car.x, y: car.y, t: 0.35 });
      }
    }
    car.speed = Math.hypot(car.vx, car.vy);
  }
  for (let i = car.sparks.length - 1; i >= 0; i -= 1) {
    car.sparks[i].t -= dt;
    if (car.sparks[i].t <= 0) car.sparks.splice(i, 1);
  }

  // Hazards on the road: boost pads shove the car forward, oil slicks cut grip.
  if (car.boostTimer > 0) car.boostTimer -= dt;
  for (const pad of track.boosts) {
    const d = Math.abs(wrapS(track, car.s - pad.s));
    const along = Math.min(d, track.length - d);
    if (along < 26 && car.boostTimer <= 0) {
      const spot = offsetPoint(track, pad.s, pad.lateral);
      if (Math.hypot(car.x - spot.x, car.y - spot.y) < 46) {
        car.vx += Math.cos(car.angle) * 240;
        car.vy += Math.sin(car.angle) * 240;
        car.boostTimer = 1.2;
        events.boost = true;
      }
    }
  }
  for (const slick of track.oils) {
    const d = Math.abs(wrapS(track, car.s - slick.s));
    const along = Math.min(d, track.length - d);
    if (along < 22 && car.oilTimer <= 0) {
      const spot = offsetPoint(track, slick.s, slick.lateral);
      if (Math.hypot(car.x - spot.x, car.y - spot.y) < 34) {
        car.oilTimer = 1.4;
        events.oil = true;
      }
    }
  }

  // Race progress: unwrap s into a continuous distance so laps count even
  // if a car spins or reverses across the line. A lap only counts after the
  // car has covered the full loop.
  const prevS = car.s;
  car.s = after.s;
  let ds = car.s - prevS;
  if (ds > track.length / 2) ds -= track.length;
  if (ds < -track.length / 2) ds += track.length;
  car.progress += ds;
  const lapsDone = Math.floor(car.progress / track.length);
  if (lapsDone >= car.lap && !car.finished) {
    const lapTime = time - car.lapStart;
    car.lapTimes.push(lapTime);
    if (lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = time;
    car.lap = lapsDone + 1;
    if (car.lap > RACE_LAPS) {
      car.finished = true;
      car.finishTime = time;
    }
  }
  return events;
}

/** Rank cars by race progress (laps, then distance). Returns 1-based place. */
export function racePosition(cars, car) {
  let place = 1;
  for (const other of cars) {
    if (other !== car && other.progress > car.progress) place += 1;
  }
  return place;
}
