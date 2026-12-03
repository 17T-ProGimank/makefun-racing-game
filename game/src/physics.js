// physics.js — top-down car physics: accel/brake/steer, off-track slowdown,
// drift (charges nitro), nitro boost, boost pads, oil-slick spins, slipstream.
// Units: pixels, seconds. Top speed ~ 430 px/s ≈ 260 km/h on screen.
// Seeded RNG (mulberry32) keeps ?shot= scenes deterministic.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4];

export function makeCar(driver, carDef, track, gridSlot, isPlayer, rng) {
  const back = track.total - (gridSlot * 34 + 14);
  const side = (gridSlot % 2 === 0 ? -1 : 1) * 15;
  const p = trackPointAtSafe(track, back);
  const nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
  return {
    name: driver.name, color: driver.color, car: carDef,
    x: p.x + nx * side, y: p.y + ny * side, angle: p.angle,
    speed: 0, dist: back, hint: p.index, lap: 1, progress: 0,
    position: gridSlot + 1, nitro: 35, drifting: false, driftCharge: 0,
    slipstream: false, slipTimer: 0, spin: 0, boostTimer: 0, offTrack: false,
    lapStartMs: 0, lastLapMs: 0, bestLapMs: 0, lapTimes: [],
    finished: false, finishMs: 0, gapMs: 0, isPlayer,
    checkpoints: [false, false, false], // 25% / 50% / 75% gates for lap counting
    skill: isPlayer ? 1 : 0.86 + rng() * 0.12,
    aggression: isPlayer ? 0.5 : 0.25 + rng() * 0.6,
    lineOffset: (rng() - 0.5) * 22,
    mistakeTimer: 4 + rng() * 8, mistake: 0,
    finishedLapCount: 0,
  };
}

import { trackPointAt as trackPointAtSafe } from './tracks.js';

// Advance one car one fixed step. input: {throttle 0..1, brake 0..1, steer -1..1, drift, nitro}
// Returns events: {pad, slick, spin} for sound/render hooks.
export function stepCar(car, input, track, dt, upgrades) {
  const ev = { pad: false, slick: false, spin: false };
  const up = upgrades || { engine: 0, tyres: 0, aero: 0 };
  const gripBase = track.grip * car.car.grip * (1 + up.tyres * 0.05);
  if (car.spin > 0) {
    car.spin -= dt;
    car.angle += dt * 9 * (car.spin > 0 ? 1 : 0);
    car.speed *= Math.pow(0.25, dt);
    return ev;
  }
  const topSpeed = 430 * car.car.speed * car.skill * (1 + up.engine * 0.06) * (0.94 + gripBase * 0.06);
  const accel = 300 * car.car.accel * (1 + up.engine * 0.04);
  const brakePow = 520;
  if (input.throttle > 0) car.speed += accel * input.throttle * dt;
  if (input.brake > 0) {
    car.speed -= brakePow * input.brake * dt;
    if (car.speed < -70) car.speed = -70;
  }
  // Drag + rolling resistance; nitro pays on straights.
  car.speed -= car.speed * 0.22 * dt;
  if (input.nitro && car.nitro > 0 && car.speed > 40) {
    car.speed += 260 * dt;
    car.nitro = Math.max(0, car.nitro - 55 * dt);
    car.boostTimer = 0.25;
  }
  if (car.boostTimer > 0) car.boostTimer -= dt;
  // Steering: sharper at low speed, aero helps high-speed cornering.
  const steerAuthority = 2.6 * (1 + up.aero * 0.07) * Math.min(1, Math.abs(car.speed) / 140 + 0.25);
  const driftFactor = input.drift && Math.abs(car.speed) > 120 ? 1.55 : 1;
  car.angle += input.steer * steerAuthority * driftFactor * dt * Math.sign(car.speed || 1);
  // Drift: sideways slide + nitro charge, costs a little speed.
  car.drifting = !!(input.drift && Math.abs(input.steer) > 0.3 && Math.abs(car.speed) > 120);
  if (car.drifting) {
    car.nitro = Math.min(100, car.nitro + 34 * dt);
    car.driftCharge = Math.min(3, car.driftCharge + dt);
    car.speed *= Math.pow(0.985, dt * 60);
  } else {
    car.driftCharge = Math.max(0, car.driftCharge - dt * 2);
  }
  const vx = Math.cos(car.angle) * car.speed;
  const vy = Math.sin(car.angle) * car.speed;
  car.x += vx * dt;
  car.y += vy * dt;
  // Off-track: rough ground slows hard.
  const near = nearestSafe(track, car);
  const edge = track.width / 2;
  car.offTrack = near.dist > edge;
  if (car.offTrack) car.speed *= Math.pow(0.45, dt);
  // Boost pads: pink/cyan chevrons on the asphalt.
  for (const pad of track.pads) {
    if (Math.hypot(car.x - pad.x, car.y - pad.y) < 26 && car.speed > 0) {
      if (!car._padCooldown || car._padCooldown <= 0) {
        car.speed = Math.min(topSpeed * 1.25, car.speed + 130);
        car.nitro = Math.min(100, car.nitro + 20);
        car.boostTimer = 0.4; car._padCooldown = 1.2; ev.pad = true;
      }
    }
  }
  if (car._padCooldown > 0) car._padCooldown -= dt;
  // Oil slicks: spin out.
  for (const s of track.slicks) {
    if (Math.hypot(car.x - s.x, car.y - s.y) < 24 && Math.abs(car.speed) > 90) {
      car.spin = 0.85; car.speed *= 0.35; ev.slick = true; ev.spin = true;
      break;
    }
  }
  if (car.speed > topSpeed * 1.3) car.speed = topSpeed * 1.3;
  // Lap / progress bookkeeping from nearest centreline sample.
  const prev = car.dist;
  car.dist = nearestDist(track, car);
  car.progress = car.dist / track.total;
  const frac = car.progress;
  if (frac > 0.25) car.checkpoints[0] = true;
  if (frac > 0.5) car.checkpoints[1] = true;
  if (frac > 0.75) car.checkpoints[2] = true;
  if (prev > track.total * 0.9 && car.dist < track.total * 0.1 && car.checkpoints.every(Boolean)) {
    car.lap += 1;
    car.checkpoints = [false, false, false];
    car.finishedLapCount += 1;
  }
  return ev;
}

import { nearestIndex, offTrackDistance } from './tracks.js';
function nearestSafe(track, car) { return offTrackDistance(track, car.x, car.y, car.hint); }
function nearestDist(track, car) {
  const i = nearestIndex(track, car.x, car.y, car.hint);
  car.hint = i;
  return track.cum[i];
}

// Slipstream / drafting: tuck behind a rival within 70px and within a 25-degree
// cone behind them to charge boost. Sets car.slipstream; call once per step.
export function updateSlipstream(car, others) {
  car.slipstream = false;
  for (const o of others) {
    if (o === car || o.finished) continue;
    const dx = o.x - car.x, dy = o.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 26 || d > 85) continue;
    // Car must be roughly behind the rival, pointing the same way.
    const behind = Math.cos(car.angle) * dx + Math.sin(car.angle) * dy;
    if (behind < d * 0.86) continue;
    const align = Math.cos(car.angle - o.angle);
    if (align < 0.86) continue;
    car.slipstream = true;
    car.slipTimer += 1 / 60;
    car.nitro = Math.min(100, car.nitro + 0.9);
    car.speed += 14 * (1 / 60);
    return;
  }
  car.slipTimer = 0;
}

export function formatTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const th = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(th).padStart(3, '0')}`;
}

export function formatGap(ms) {
  if (!ms || ms <= 0) return '';
  return '+' + (ms / 1000).toFixed(3);
}
