// physics.js — car movement, track-edge collision, lap and checkpoint
// logic, boost pads, oil slicks and car-to-car nudges. Arcade model:
// forward speed + heading + a slip angle so drifting visibly slides.

export const KMH_PER_UNIT = 1.55; // display scale: world units/s -> km/h

export function createCarState(track, carDef, gridSlot, isPlayer, name) {
  // Grid slots sit behind the start line, two abreast, alternating sides.
  const row = Math.floor(gridSlot / 2);
  const side = gridSlot % 2 === 0 ? -1 : 1;
  const back = 34 + row * 56;
  const start = track.sampleAt(0);
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  const x = start.x - Math.cos(start.angle) * back + nx * side * 19;
  const y = start.y - Math.sin(start.angle) * back + ny * side * 19;
  return {
    name,
    car: carDef,
    stats: { ...carDef },
    isPlayer: !!isPlayer,
    x, y,
    angle: start.angle,
    speed: 0,
    slip: 0,            // slip angle: velocity points heading + slip
    nitro: 0,           // 0..100 charge
    nitroActive: false,
    drifting: false,
    offTrack: false,
    wallHit: false,
    spinT: 0,           // control-lock timer after an oil slick
    padCool: 0,
    slickCool: 0,
    lap: 1,
    along: 0,
    started: false,     // becomes true on the first start-line crossing
    maxFrac: 0,         // furthest lap fraction reached this lap
    totalProgress: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    lapTimes: [],
    position: gridSlot + 1,
    prevPosition: gridSlot + 1,
    nearestIdx: 0,
    smokeT: 0,
  };
}

// input: {throttle 0..1, brake 0..1, steer -1..1, drift bool, nitro bool}
// dt in seconds. Returns an event bag for effects/sound.
export function stepCar(car, input, dt, track, raceTime) {
  const ev = { boost: false, slick: false, wall: false, lapDone: false, finished: false };
  const s = car.stats;
  const halfW = track.width / 2;

  if (car.spinT > 0) {
    car.spinT -= dt;
    input = { throttle: 0, brake: 0.2, steer: 0, drift: false, nitro: false };
  }

  // --- longitudinal ---
  let top = s.topSpeed;
  if (car.offTrack) top *= 0.55;
  if (car.nitroActive && car.nitro > 0) top *= 1.32;
  const accel = s.accel * (car.nitroActive && car.nitro > 0 ? 1.55 : 1);
  if (input.throttle > 0) {
    car.speed += accel * input.throttle * dt * (1 - Math.max(0, car.speed) / (top * 1.15));
  }
  if (input.brake > 0) {
    if (car.speed > 4) car.speed -= 280 * input.brake * dt;
    else car.speed -= 100 * input.brake * dt; // reverse
  }
  // drag + rolling resistance
  car.speed -= car.speed * (car.offTrack ? 0.85 : 0.22) * dt;
  if (car.speed < -35) car.speed = -35;
  if (car.speed > top * 1.45) car.speed = top * 1.45;
  if (Math.abs(car.speed) < 0.6 && input.throttle === 0) car.speed = 0;

  // --- steering ---
  const spd = Math.abs(car.speed);
  const steerAuthority = s.steer * (0.42 + 0.58 * Math.min(1, spd / 130));
  let yaw = input.steer * steerAuthority * 2.6 * (car.speed >= 0 ? 1 : -1);
  car.drifting = !!input.drift && spd > 40 && input.throttle > 0;
  if (car.drifting) {
    yaw *= 1.65;
    car.speed -= car.speed * 0.12 * dt; // drift scrubs a little speed
    car.nitro = Math.min(100, car.nitro + 26 * s.driftGain * dt);
    car.smokeT -= dt;
    if (car.smokeT <= 0) { car.smokeT = 0.03; ev.smoke = true; }
  }
  car.angle += yaw * dt;

  // --- slip angle: velocity lags the heading while drifting ---
  const targetSlip = car.drifting ? input.steer * 0.55 : 0;
  car.slip += (targetSlip - car.slip) * Math.min(1, dt * (car.drifting ? 7 : 5));

  // --- nitro ---
  car.nitroActive = !!input.nitro && car.nitro > 1 && car.speed > 15;
  if (car.nitroActive) car.nitro = Math.max(0, car.nitro - 34 * dt);

  // --- integrate ---
  const dir = car.angle + car.slip;
  car.x += Math.cos(dir) * car.speed * dt;
  car.y += Math.sin(dir) * car.speed * dt;

  // --- track edge ---
  const near = track.nearest(car.x, car.y, car.nearestIdx);
  car.nearestIdx = near.idx;
  const halfCar = s.width / 2 + 2;
  car.offTrack = Math.abs(near.lateral) > halfW - 4;
  if (Math.abs(near.lateral) > halfW + halfCar) {
    // Wall scrape: clamp back inside, lose speed, spark.
    const over = Math.abs(near.lateral) - (halfW + halfCar);
    const sign = near.lateral > 0 ? 1 : -1;
    const nx = Math.cos(near.angle + Math.PI / 2) * sign;
    const ny = Math.sin(near.angle + Math.PI / 2) * sign;
    car.x -= nx * over;
    car.y -= ny * over;
    if (Math.abs(car.speed) > 40) {
      car.speed *= 0.62;
      car.wallHit = true;
      ev.wall = true;
    }
  } else {
    car.wallHit = false;
  }

  // --- boost pads ---
  if (car.padCool > 0) car.padCool -= dt;
  if (car.slickCool > 0) car.slickCool -= dt;
  for (const pad of track.pads) {
    const dx = car.x - pad.x, dy = car.y - pad.y;
    if (dx * dx + dy * dy < 34 * 34 && car.padCool <= 0) {
      car.speed = Math.min(car.speed + 95, s.topSpeed * 1.5);
      car.nitro = Math.min(100, car.nitro + 30);
      car.padCool = 2;
      ev.boost = true;
    }
  }
  for (const slick of track.slicks) {
    const dx = car.x - slick.x, dy = car.y - slick.y;
    if (dx * dx + dy * dy < 27 * 27 && car.slickCool <= 0 && car.spinT <= 0) {
      car.angle += (Math.random() - 0.5) * 1.9;
      car.speed *= 0.55;
      car.spinT = 0.7;
      car.slickCool = 3;
      ev.slick = true;
    }
  }

  // --- lap / progress tracking ---
  updateProgress(car, near, track, raceTime, ev);
  return ev;
}

function updateProgress(car, near, track, raceTime, ev) {
  const prevAlong = car.along;
  car.along = near.along;
  const wrappedForward = prevAlong > track.total * 0.75 && near.along < track.total * 0.25;
  const wrappedBackward = prevAlong < track.total * 0.25 && near.along > track.total * 0.75;
  if (!car.started) {
    // The grid sits behind the line: the first crossing arms the lap
    // counter instead of counting as a lap.
    if (wrappedForward) {
      car.started = true;
      car.lapStart = raceTime;
    }
    car.totalProgress = near.along - track.total;
    return;
  }
  const frac = near.along / track.total;
  if (frac > car.maxFrac) car.maxFrac = frac;
  car.totalProgress = (car.lap - 1) * track.total + near.along;
  // A genuine lap: wrapped forward and covered most of the circuit.
  if (wrappedForward && car.maxFrac > 0.6) {
    car.lap += 1;
    car.maxFrac = 0;
    const lapTime = raceTime - car.lapStart;
    car.lapStart = raceTime;
    car.lastLap = lapTime;
    if (lapTime > 0) {
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    }
    ev.lapDone = true;
  }
  // Driving backward across the line: undo a lap, never below 1.
  if (wrappedBackward) {
    car.lap = Math.max(1, car.lap - 1);
    car.totalProgress = (car.lap - 1) * track.total + near.along;
  }
}

// Soft circle repulsion so cars can bump and overtake without stacking.
export function resolveCarCollisions(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 30;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.96;
        b.speed = avg * 0.96;
      }
    }
  }
}

// Rank cars: finished first (by finish time), then by total progress.
export function rankCars(cars) {
  const sorted = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  sorted.forEach((c, i) => {
    c.prevPosition = c.position;
    c.position = i + 1;
  });
  return sorted;
}

export function formatTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + s.toFixed(3).padStart(6, '0');
}
