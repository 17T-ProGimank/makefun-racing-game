// ai.js — rival drivers for Sunbreak Coast GP.
// Each AI follows the racing line with its own lateral offset and skill,
// brakes for corners using the track's curvature, rubber-bands to keep
// the field close, and occasionally runs wide on hairpins so the player
// can actually overtake.

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

export function createDriver(skill, seed) {
  // skill 0..1: higher = faster reactions, braver cornering, fewer mistakes.
  return {
    skill,
    offset: (seed - 0.5) * 36,   // preferred line offset from centre
    offsetT: 0,
    mistakeT: 0,                 // >0 while running wide after a mistake
    mistakeCool: 4 + seed * 8,   // seconds until the next possible mistake
    nitroT: 0,
    targetSpeed: 0,
  };
}

// Returns an input object {throttle, brake, steer, drift, nitro}.
export function aiInput(driver, car, track, player, dt, raceTime) {
  const s = car.stats;
  const speed = Math.abs(car.speed);

  // Look ahead further the faster we go.
  const lookAhead = 46 + speed * 0.62;
  const target = track.sampleAt(car.along + lookAhead);
  // Corner speed from curvature a little ahead of the car.
  const ahead = track.sampleAt(car.along + Math.min(lookAhead + 90, 320));
  const curvIdx = ahead.idx;
  const curv = Math.abs(track.curvature[curvIdx]);
  let cornerSpeed = 999;
  if (curv > 0.0004) cornerSpeed = Math.sqrt(1500 / curv);
  cornerSpeed = clamp(cornerSpeed, 60, s.topSpeed);

  // Mistakes: on a tight corner, sometimes commit too fast and run wide.
  driver.mistakeCool -= dt;
  if (driver.mistakeCool <= 0 && curv > 0.0016 && speed > 95) {
    if (Math.random() < 0.5 * (1 - driver.skill)) {
      driver.mistakeT = 1.1;
      driver.mistakeCool = 7 + Math.random() * 9;
    } else {
      driver.mistakeCool = 3 + Math.random() * 5;
    }
  }
  if (driver.mistakeT > 0) {
    driver.mistakeT -= dt;
    cornerSpeed *= 0.72; // lift off while wide
  }

  // Rubber-band: chase the player when behind, ease off when far ahead.
  let band = 1;
  if (player && !player.finished) {
    const gap = player.totalProgress - car.totalProgress;
    if (gap > 500) band = 1.06;       // player pulling away: speed up
    else if (gap < -500) band = 0.94; // AI far ahead: ease off
  }
  const wantSpeed = Math.min(s.topSpeed, cornerSpeed * (0.92 + driver.skill * 0.10) * band);
  driver.targetSpeed = wantSpeed;

  // Steering toward the target point with this driver's line offset.
  const lateral = driver.mistakeT > 0 ? driver.offset * 2.4 : driver.offset;
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * lateral;
  const ty = target.y + ny * lateral;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let steerErr = wantAngle - car.angle;
  while (steerErr > Math.PI) steerErr -= 2 * Math.PI;
  while (steerErr < -Math.PI) steerErr += 2 * Math.PI;
  const steer = clamp(steerErr * 2.4, -1, 1);

  // Drift on long corners to charge nitro, then fire it on straights.
  const drift = curv > 0.0012 && speed > 80 && Math.abs(steer) > 0.25;
  let nitro = false;
  if (car.nitro > 55 && curv < 0.0005 && speed > 75) nitro = true;

  const throttle = speed < wantSpeed ? 1 : 0;
  const brake = speed > wantSpeed + 12 ? 1 : 0;
  return { throttle, brake, steer, drift, nitro };
}
