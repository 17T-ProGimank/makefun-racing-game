// cars.js — the 4 cars of Sunbreak Coast GP.
// Each car has a distinct silhouette (drawn from its `shape` tag in
// render.js), a distinct colour, and handling that genuinely plays
// differently: top speed, acceleration, grip and drift character.

export const CARS = [
  {
    id: 'dart',
    name: 'Comet Dart',
    tag: 'Open-wheel dart',
    desc: 'Fastest in a straight line, twitchy in the corners.',
    color: '#ff3b30',
    dark: '#a3120a',
    accent: '#ffd60a',
    shape: 'dart',
    topSpeed: 166,   // world units / s  (~257 km/h on the HUD scale)
    accel: 155,
    grip: 0.82,      // lower = slides more
    steer: 1.12,     // steering authority
    driftGain: 1.35, // nitro charge rate while drifting
    length: 34,
    width: 15,
  },
  {
    id: 'gt',
    name: 'Coral GT',
    tag: 'GT coupe',
    desc: 'The balanced all-rounder. Easy to drive, hard to beat.',
    color: '#0a84ff',
    dark: '#064a94',
    accent: '#ffffff',
    shape: 'gt',
    topSpeed: 154,
    accel: 144,
    grip: 1.0,
    steer: 1.0,
    driftGain: 1.0,
    length: 34,
    width: 17,
  },
  {
    id: 'pickup',
    name: 'Dune Hauler',
    tag: 'Chunky pickup',
    desc: 'Planted and forgiving. Slow on the straights, steady everywhere.',
    color: '#ffcc00',
    dark: '#8a6d00',
    accent: '#2b2b2b',
    shape: 'pickup',
    topSpeed: 140,
    accel: 133,
    grip: 1.18,
    steer: 0.86,
    driftGain: 0.8,
    length: 36,
    width: 19,
  },
  {
    id: 'proto',
    name: 'Solar Prototype',
    tag: 'Sleek prototype',
    desc: 'Best drift in the field — feeds nitro all day, fragile grip.',
    color: '#bf5af2',
    dark: '#6d1f96',
    accent: '#30d5c8',
    shape: 'proto',
    topSpeed: 159,
    accel: 149,
    grip: 0.88,
    steer: 1.06,
    driftGain: 1.5,
    length: 36,
    width: 16,
  },
];

export const AI_NAMES = ['Mara', 'Juno', 'Kip', 'Sana', 'Rex', 'Lila', 'Otto'];

export const AI_COLORS = ['#ff9f0a', '#30d158', '#ff375f', '#64d2ff', '#ffd60a', '#ff6482', '#a8a8a8'];

// Stat bars for the car-select screen (0..1, computed from the raw stats).
export function statBars(car) {
  return [
    { label: 'TOP SPEED', value: (car.topSpeed - 125) / 50 },
    { label: 'ACCEL', value: (car.accel - 115) / 50 },
    { label: 'GRIP', value: (car.grip - 0.7) / 0.6 },
    { label: 'DRIFT', value: (car.driftGain - 0.6) / 1.1 },
  ];
}

// Apply a garage upgrade (championship.js picks one between races).
export function applyUpgradeToStats(stats, upgradeId) {
  const s = { ...stats };
  if (upgradeId === 'engine') s.topSpeed += 12;
  if (upgradeId === 'tyres') s.grip += 0.10;
  if (upgradeId === 'aero') { s.topSpeed += 6; s.steer += 0.06; }
  return s;
}
