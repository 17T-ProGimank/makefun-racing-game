// shots.js — deterministic ?shot= scenes so the 4 screenshots are
// reproducible renders of this game's own code. Each mode sets up a
// fixed scene and freezes it; main.js renders exactly one frame.

import { rankCars, formatTime } from './physics.js';

export const SHOT_MODES = ['hero', 'menu', 'start', 'results'];

export function applyShot(mode, G) {
  if (mode === 'hero') return shotHero(G);
  if (mode === 'menu') return shotMenu(G);
  if (mode === 'start') return shotStart(G);
  if (mode === 'results') return shotResults(G);
  return false;
}

// Cover: mid-race on Crescent Bay, LAP 2/3, the field bunched at the
// Wave Hairpin with drift smoke, finish line and gantry in frame.
function shotHero(G) {
  G.startRace(0, 1, 'single'); // Crescent Bay, Coral GT
  const race = G.race;
  const track = race.track;
  race.phase = 'racing';
  race.raceTime = 41.2;
  // The Wave Hairpin is the leftmost point of the crescent: bunch the
  // field there, spread along the road so every car reads.
  let hairpinAlong = 0;
  let minX = Infinity;
  track.pts.forEach((p, i) => {
    if (p.x < minX) { minX = p.x; hairpinAlong = track.cum[i]; }
  });
  const slots = [
    { d: -88, lat: -15 }, { d: -44, lat: 16 }, { d: 0, lat: -17 },
    { d: 44, lat: 10 }, { d: 88, lat: -10 }, { d: 132, lat: 17 },
    { d: 176, lat: -16 }, { d: 220, lat: 8 },
  ];
  race.cars.forEach((car, i) => {
    const s = track.sampleAt(hairpinAlong + slots[i].d);
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    car.x = s.x + nx * slots[i].lat;
    car.y = s.y + ny * slots[i].lat;
    car.angle = s.angle + (i % 2 === 0 ? 0.12 : -0.1);
    car.speed = 105 + (i % 3) * 12;
    car.started = true;
    car.lap = 2;
    car.lapStart = 21.4;
    car.bestLap = 19.842;
    car.along = s.along;
    car.totalProgress = track.total + s.along;
    car.nitro = 40 + i * 7;
    car.drifting = i === 2 || i === 5;
    if (i === 1) car.nitroActive = true;
    car.nearestIdx = s.idx;
  });
  // Player is P3, chasing the two leaders through the hairpin: move the
  // player to 3rd in the running order and renumber everyone.
  const order = rankCars(race.cars);
  const pi = order.indexOf(race.cars[0]);
  order.splice(pi, 1);
  order.splice(2, 0, race.cars[0]);
  order.forEach((c, i) => { c.position = i + 1; c.prevPosition = i + 1; });
  // Make the gaps consistent with the staged order: ~0.4s between cars.
  const topProgress = Math.max(...order.map((c) => c.totalProgress));
  order.forEach((c, i) => { c.totalProgress = topProgress - i * 90; });
  race.player = race.cars[0];
  race.messages = [
    { text: 'P5 → P3!', sub: 'Great overtake at the hairpin', t: 40.2, life: 3, color: '#2ee66b' },
  ];
  // Drift smoke behind the two sliding cars.
  for (let i = 0; i < 14; i++) {
    const c = race.cars[i % 2 === 0 ? 2 : 5];
    G.particles.push({
      kind: 'smoke',
      x: c.x - Math.cos(c.angle) * (20 + i * 6),
      y: c.y - Math.sin(c.angle) * (20 + i * 6),
      r: 8 + (i % 4) * 3,
      life: 1.2 - (i % 5) * 0.15,
      maxLife: 1.2,
    });
  }
  // Tyre marks through the hairpin.
  for (let i = 0; i < 10; i++) {
    const s = track.sampleAt(hairpinAlong - 60 + i * 14);
    G.marks.push({
      x1: s.x - 8, y1: s.y - 6, x2: s.x + 8, y2: s.y + 6,
      life: 4, maxLife: 6,
    });
  }
  G.frozen = true;
  G.screen = 'race';
  return true;
}

// Menu shot: the car-select screen — the main menu's second step, with
// all 4 distinct car silhouettes visible at once.
function shotMenu(G) {
  G.selectedCar = 1;
  G.screen = 'cars';
  G.frozen = true;
  return true;
}

// Race start on Volcano Ring: grid formed, gantry on red 3.
function shotStart(G) {
  G.startRace(1, 0, 'single'); // Volcano Ring, Comet Dart
  const race = G.race;
  race.phase = 'countdown';
  race.countdownT = 2.6;
  race.countdownLights = [true, false, false];
  race.raceTime = 0;
  G.frozen = true;
  G.screen = 'race';
  return true;
}

// Championship results after race 1: podium + points table.
function shotResults(G) {
  const names = ['YOU', 'Mara', 'Juno', 'Kip', 'Sana', 'Rex', 'Lila', 'Otto'];
  const colors = ['#0a84ff', '#ff9f0a', '#30d158', '#ff375f', '#64d2ff', '#ffd60a', '#ff6482', '#a8a8a8'];
  const carNames = ['Coral GT', 'Comet Dart', 'Solar Prototype', 'Dune Hauler', 'Comet Dart', 'Coral GT', 'Solar Prototype', 'Dune Hauler'];
  const points = [25, 18, 15, 12, 10, 8, 6, 4];
  const times = [62.412, 64.204, 66.930, 69.455, 71.102, 73.670, 76.211, 79.845];
  const order = names.map((n, i) => ({
    name: n,
    color: colors[i],
    carName: carNames[i],
    isPlayer: i === 0,
    points: points[i],
    finishTime: times[i],
  }));
  G.resultsData = {
    title: 'RACE 1 — YOU WIN!',
    subtitle: 'Crescent Bay  •  Championship cup  •  Race 1 of 3',
    order,
    mode: 'champ',
    bestLapText: 'Your best lap ' + formatTime(19.842) + ' — fastest of the race!',
    buttons: [
      { id: 'results-garage', label: 'GARAGE →' },
      { id: 'results-next', label: 'NEXT RACE →' },
      { id: 'results-menu', label: 'MENU' },
    ],
  };
  G.screen = 'results';
  G.frozen = true;
  return true;
}
