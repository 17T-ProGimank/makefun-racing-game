// main.js — boot, game loop and screen state machine for Sunbreak Coast GP.
// Owns the race lifecycle (menu → car → track → race → results → garage),
// input, particles, tyre marks, camera and the deterministic ?shot= modes.

import { TRACK_DEFS, prepareTrack } from './tracks.js';
import { CARS, AI_NAMES, AI_COLORS, applyUpgradeToStats } from './cars.js';
import { createCarState, stepCar, resolveCarCollisions, rankCars, formatTime, KMH_PER_UNIT } from './physics.js';
import { createDriver, aiInput } from './ai.js';
import { computeView, drawScene, drawCar } from './render.js';
import { drawHUD, drawMenu, drawCarSelect, drawTrackSelect, drawResults, drawGarage, drawPause } from './hud.js';
import { AudioEngine } from './audio.js';
import { createCup, addRaceResult, cupStandings, UPGRADES } from './championship.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 800;
const TRACK_AREA = { x: 204, y: 72, w: W - 212, h: H - 80 };
const LAPS = 3;

const preparedTracks = TRACK_DEFS.map(prepareTrack);

const G = {
  screen: 'menu',
  mode: 'champ',
  selectedCar: 1,
  selectedTrack: 0,
  race: null,
  cup: null,
  champTrackOrder: [0, 1, 2],
  upgrades: [],
  resultsData: null,
  garagePicked: null,
  particles: [],
  marks: [],
  keys: new Set(),
  mouse: { x: 0, y: 0 },
  hoverId: null,
  buttons: [],
  audio: new AudioEngine(),
  cameraMode: 'full',
  shake: 0,
  frozen: false,
  paused: false,
  lastTime: 0,
};

window.__game = G; // for headless play-testing

// ---------- race setup ----------

function buildRace(trackIdx, carIdx, mode) {
  const track = preparedTracks[trackIdx];
  const playerDef = CARS[carIdx];
  let playerStats = { ...playerDef };
  for (const u of G.upgrades) playerStats = applyUpgradeToStats(playerStats, u);

  const cars = [];
  const drivers = [];
  const aiDefs = [];
  for (let i = 0; i < 7; i++) aiDefs.push(CARS[(i + carIdx + 1) % CARS.length]);
  const slots = [3, 0, 1, 2, 4, 5, 6, 7]; // player starts P4
  const player = createCarState(track, playerDef, slots[0], true, 'YOU');
  player.stats = playerStats;
  cars.push(player);
  for (let i = 0; i < 7; i++) {
    const ai = createCarState(track, aiDefs[i], slots[i + 1], false, AI_NAMES[i]);
    ai.car = { ...aiDefs[i], color: AI_COLORS[i] };
    cars.push(ai);
    drivers.push(createDriver(0.55 + Math.random() * 0.4, Math.random()));
  }
  if (mode === 'tt') {
    cars.length = 1; // time trial: just you against the clock
  }
  const modeLabel = mode === 'champ'
    ? 'CHAMPIONSHIP R' + (G.cup ? G.cup.raceIndex + 1 : 1) + '/3'
    : mode === 'tt' ? 'TIME TRIAL' : 'SINGLE RACE';
  G.race = {
    track, cars, drivers, player,
    mode, modeLabel, laps: LAPS,
    raceTime: 0, phase: 'countdown', countdownT: 3.0,
    countdownLights: [false, false, false], countdownGo: false,
    lastBeep: 4, messages: [], resultsAt: 0,
  };
  G.particles = [];
  G.marks = [];
  G.screen = 'race';
  G.paused = false;
}

G.startRace = function (trackIdx, carIdx, mode) {
  buildRace(trackIdx, carIdx, mode);
};

// ---------- messages / effects ----------

function addMessage(text, sub, color, life) {
  const race = G.race;
  if (!race) return;
  race.messages.push({ text, sub: sub || '', color: color || '#ffffff', t: race.raceTime, life: life || 2.6 });
  if (race.messages.length > 3) race.messages.shift();
}

function addSmoke(car) {
  G.particles.push({
    kind: 'smoke',
    x: car.x - Math.cos(car.angle) * 18,
    y: car.y - Math.sin(car.angle) * 18,
    r: 7 + Math.random() * 5,
    life: 0.9, maxLife: 0.9,
  });
}

function addSparks(car) {
  for (let i = 0; i < 6; i++) {
    G.particles.push({
      kind: 'spark',
      x: car.x, y: car.y,
      vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.5) * 300,
      r: 2, life: 0.35, maxLife: 0.35,
    });
  }
  G.shake = 7;
}

// ---------- race update ----------

function playerInput() {
  const k = G.keys;
  return {
    throttle: (k.has('KeyW') || k.has('ArrowUp')) ? 1 : 0,
    brake: (k.has('KeyS') || k.has('ArrowDown')) ? 1 : 0,
    steer: ((k.has('KeyA') || k.has('ArrowLeft')) ? -1 : 0) + ((k.has('KeyD') || k.has('ArrowRight')) ? 1 : 0),
    drift: k.has('Space'),
    nitro: k.has('ShiftLeft') || k.has('ShiftRight'),
  };
}

function updateRace(dt) {
  const race = G.race;
  if (!race) return;
  if (race.phase === 'countdown') {
    race.countdownT -= dt;
    const t = race.countdownT;
    race.countdownLights = [t <= 3.0, t <= 2.0, t <= 1.0];
    const n = Math.ceil(t);
    if (n < race.lastBeep && n >= 0) {
      race.lastBeep = n;
      G.audio.countdownBeep(n);
    }
    if (t <= 0) {
      race.phase = 'racing';
      race.countdownGo = true;
      G.audio.countdownBeep(0);
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceTime += dt;

  for (let i = 0; i < race.cars.length; i++) {
    const car = race.cars[i];
    if (car.finished) continue;
    const input = car.isPlayer
      ? (G.testAuto ? aiInput(race.testDriver, car, race.track, race.player, dt, race.raceTime) : playerInput())
      : aiInput(race.drivers[i - 1], car, race.track, race.player, dt, race.raceTime);
    const prevX = car.x, prevY = car.y;
    const ev = stepCar(car, input, dt, race.track, race.raceTime);
    if (ev.smoke) addSmoke(car);
    if (ev.wall) addSparks(car);
    if (car.drifting && Math.abs(car.speed) > 50) {
      G.marks.push({ x1: prevX, y1: prevY, x2: car.x, y2: car.y, life: 5, maxLife: 5 });
      if (G.marks.length > 600) G.marks.splice(0, 100);
    }
    if (ev.boost && car.isPlayer) {
      addMessage('BOOST!', 'Pad hit — hold on', '#00e5ff');
      G.audio.nitroWhoosh();
    }
    if (ev.slick && car.isPlayer) addMessage('OIL SLICK!', 'Spun out — recover!', '#ff9f0a');
    if (ev.lapDone && car.isPlayer) {
      if (car.lap > race.laps) {
        car.finished = true;
        car.finishTime = race.raceTime;
        addMessage('FINISH!', 'P' + car.position + ' — ' + formatTime(car.finishTime), '#2ee66b', 4);
        G.audio.fanfare();
        race.resultsAt = race.raceTime + 8;
      } else if (car.lap === race.laps) {
        addMessage('FINAL LAP!', 'Bring it home', '#ffd60a');
      } else {
        addMessage('LAP ' + car.lap + '/' + race.laps, 'Last lap ' + formatTime(car.lastLap), '#ffffff');
      }
    }
    if (ev.lapDone && !car.isPlayer && car.lap > race.laps) {
      car.finished = true;
      car.finishTime = race.raceTime;
    }
  }
  resolveCarCollisions(race.cars);
  rankCars(race.cars);

  // Position-change popups for the player.
  const p = race.player;
  if (p.prevPosition !== p.position && p.started && !p.finished) {
    const dir = p.position < p.prevPosition ? '▲' : '▼';
    addMessage('P' + p.prevPosition + ' → P' + p.position + ' ' + dir, '', p.position < p.prevPosition ? '#2ee66b' : '#ff9f0a', 1.8);
  }

  // Results when the player finished and the field is in (or time is up).
  if (p.finished && race.phase === 'racing') {
    const allIn = race.cars.every((c) => c.finished);
    if (allIn || race.raceTime >= race.resultsAt) {
      race.phase = 'finished';
      showResults();
    }
  }

  // Particles and marks decay.
  for (const pt of G.particles) pt.life -= dt;
  G.particles = G.particles.filter((pt) => pt.life > 0);
  for (const m of G.marks) m.life -= dt;
  G.marks = G.marks.filter((m) => m.life > 0);
  G.shake = Math.max(0, G.shake - dt * 30);

  // Engine sound follows the player.
  G.audio.setEngine(Math.min(1, Math.abs(p.speed) / 170), p.drifting, true);
}

// ---------- results / garage ----------

function showResults() {
  const race = G.race;
  const order = [...race.cars].sort((a, b) => a.position - b.position).map((c) => ({
    name: c.name,
    color: c.car.color,
    carName: c.car.name,
    isPlayer: c.isPlayer,
    points: 0,
    finishTime: c.finishTime || race.raceTime + 30,
  }));
  if (race.mode === 'tt') {
    G.resultsData = {
      title: 'TIME TRIAL COMPLETE',
      subtitle: race.track.name + '  •  3 laps  •  best lap ' + formatTime(race.player.bestLap),
      order,
      mode: 'tt',
      bestLapText: 'Lap times: ' + race.player.lapTimes.map(formatTime).join('   •   '),
      buttons: [
        { id: 'results-again', label: 'GO AGAIN' },
        { id: 'results-menu', label: 'MENU' },
      ],
    };
  } else if (race.mode === 'champ') {
    const result = addRaceResult(G.cup, order.map((o) => race.cars.find((c) => c.name === o.name)));
    order.forEach((o) => { o.points = result.find((r) => r.name === o.name).points; });
    const isFinal = G.cup.raceIndex >= 3;
    const p = race.player;
    if (isFinal) {
      const standings = cupStandings(G.cup).map((s) => {
        const car = race.cars.find((c) => c.name === s.name) || { car: { name: '' }, color: '#888888', isPlayer: false };
        return { name: s.name, color: car.car.color, carName: car.car.name, isPlayer: s.name === 'YOU', points: s.points, finishTime: 0 };
      });
      G.resultsData = {
        title: standings[0].name === 'YOU' ? '🏆 YOU WIN THE CUP!' : 'CUP STANDINGS',
        subtitle: 'Sunbreak Coast GP  •  3 races  •  final standings',
        order: standings,
        mode: 'champ',
        bestLapText: 'Your cup total: ' + G.cup.totals.YOU + ' points',
        buttons: [
          { id: 'results-menu', label: 'MENU' },
          { id: 'results-again', label: 'RACE AGAIN' },
        ],
      };
    } else {
      G.resultsData = {
        title: p.position === 1 ? 'RACE ' + G.cup.raceIndex + ' — YOU WIN!' : 'RACE ' + G.cup.raceIndex + ' — P' + p.position,
        subtitle: race.track.name + '  •  Championship cup  •  Race ' + G.cup.raceIndex + ' of 3',
        order,
        mode: 'champ',
        bestLapText: 'Your best lap ' + formatTime(p.bestLap) + '  •  Cup points: ' + G.cup.totals.YOU,
        buttons: [
          { id: 'results-garage', label: 'GARAGE →' },
          { id: 'results-next', label: 'NEXT RACE →' },
          { id: 'results-menu', label: 'MENU' },
        ],
      };
    }
  } else {
    const p = race.player;
    G.resultsData = {
      title: p.position === 1 ? '🏆 YOU WIN!' : 'RACE OVER — P' + p.position,
      subtitle: race.track.name + '  •  Single race  •  3 laps',
      order,
      mode: 'single',
      bestLapText: 'Your best lap ' + formatTime(p.bestLap),
      buttons: [
        { id: 'results-again', label: 'RACE AGAIN' },
        { id: 'results-menu', label: 'MENU' },
      ],
    };
  }
  G.screen = 'results';
}

// ---------- rendering ----------

function currentView() {
  const race = G.race;
  if (G.cameraMode === 'follow' && race) {
    const base = computeView(race.track, TRACK_AREA);
    const scale = base.scale * 1.9;
    const cx = TRACK_AREA.x + TRACK_AREA.w / 2;
    const cy = TRACK_AREA.y + TRACK_AREA.h / 2;
    return { scale, ox: cx - race.player.x * scale, oy: cy - race.player.y * scale };
  }
  return computeView(race.track, TRACK_AREA);
}

function render() {
  ctx.clearRect(0, 0, W, H);
  if (G.screen === 'menu') {
    G.buttons = drawMenu(ctx, G.hoverId);
  } else if (G.screen === 'cars') {
    G.buttons = drawCarSelect(ctx, CARS, G.selectedCar, G.hoverId);
  } else if (G.screen === 'tracks') {
    G.buttons = drawTrackSelect(ctx, preparedTracks, G.selectedTrack, G.hoverId);
  } else if (G.screen === 'race' || G.screen === 'pause') {
    const race = G.race;
    const view = currentView();
    const opts = {
      shake: G.shake,
      countdownLights: race.countdownLights,
      countdownGo: race.countdownGo,
      nitroLines: race.player.nitroActive,
    };
    drawScene(ctx, view, race.track, race.cars, G.marks, G.particles, opts);
    G.buttons = drawHUD(ctx, race, G.hoverId);
    if (G.screen === 'pause') {
      const pb = drawPause(ctx, G.hoverId);
      G.buttons = G.buttons.concat(pb);
    }
  } else if (G.screen === 'results') {
    G.buttons = drawResults(ctx, G.resultsData, G.hoverId);
  } else if (G.screen === 'garage') {
    G.buttons = drawGarage(ctx, UPGRADES, G.garagePicked, G.hoverId);
  }
}

// ---------- loop ----------

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - G.lastTime) / 1000 || 0.016));
  G.lastTime = now;
  if (!G.frozen && !G.paused) {
    if (G.screen === 'race') updateRace(dt);
  }
  render();
  requestAnimationFrame(frame);
}

// ---------- input ----------

function hitButton(x, y) {
  for (const b of G.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}

canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  G.mouse = p;
  const b = hitButton(p.x, p.y);
  G.hoverId = b ? b.id : null;
});

canvas.addEventListener('click', (e) => {
  G.audio.ensure();
  const p = canvasPos(e);
  const b = hitButton(p.x, p.y);
  if (b) handleButton(b.id);
});

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  G.audio.ensure();
  G.keys.add(e.code);
  if (e.code === 'KeyM') {
    const muted = G.audio.toggleMute();
    addMessage(muted ? 'SOUND OFF' : 'SOUND ON', '', '#ffffff', 1.2);
  }
  if (e.code === 'KeyC' && G.screen === 'race') {
    G.cameraMode = G.cameraMode === 'full' ? 'follow' : 'full';
  }
  if (e.code === 'KeyP' && (G.screen === 'race' || G.screen === 'pause')) {
    G.screen = G.screen === 'race' ? 'pause' : 'race';
    G.paused = G.screen === 'pause';
  }
  if (e.code === 'KeyR' && (G.screen === 'race' || G.screen === 'pause')) {
    const race = G.race;
    G.startRace(preparedTracks.indexOf(race.track), G.selectedCar, race.mode);
  }
  if (e.code === 'Escape') {
    if (G.screen === 'pause') { G.screen = 'race'; G.paused = false; }
    else if (G.screen === 'tracks') G.screen = 'cars';
    else if (G.screen === 'cars') G.screen = 'menu';
  }
  if (G.screen === 'cars' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    G.selectedCar = Number(e.code.slice(-1)) - 1;
  }
  if (G.screen === 'tracks' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) {
    G.selectedTrack = Number(e.code.slice(-1)) - 1;
  }
  if (e.code === 'Enter') {
    if (G.screen === 'cars') G.screen = 'tracks';
    else if (G.screen === 'tracks') startSelectedRace();
  }
});

window.addEventListener('keyup', (e) => G.keys.delete(e.code));

function startSelectedRace() {
  if (G.mode === 'champ') {
    const names = ['YOU', ...AI_NAMES];
    G.cup = createCup(names);
    G.upgrades = [];
    G.champTrackOrder = [G.selectedTrack, ...[0, 1, 2].filter((t) => t !== G.selectedTrack)];
    G.startRace(G.champTrackOrder[0], G.selectedCar, 'champ');
  } else {
    G.startRace(G.selectedTrack, G.selectedCar, G.mode);
  }
}

function handleButton(id) {
  if (id === 'mode-champ' || id === 'mode-single' || id === 'mode-tt') {
    G.mode = id.slice(5);
    G.screen = 'cars';
  } else if (id.startsWith('car-')) {
    G.selectedCar = Number(id.slice(4));
    G.screen = 'tracks';
  } else if (id.startsWith('track-')) {
    G.selectedTrack = Number(id.slice(6));
  } else if (id === 'start-race') {
    startSelectedRace();
  } else if (id === 'back-menu') {
    G.screen = 'menu';
  } else if (id === 'back-cars') {
    G.screen = 'cars';
  } else if (id === 'pause') {
    G.screen = 'pause';
    G.paused = true;
  } else if (id === 'resume') {
    G.screen = 'race';
    G.paused = false;
  } else if (id === 'restart') {
    const race = G.race;
    G.startRace(preparedTracks.indexOf(race.track), G.selectedCar, race.mode);
  } else if (id === 'quit-menu') {
    G.screen = 'menu';
    G.paused = false;
  } else if (id === 'results-garage') {
    G.garagePicked = null;
    G.screen = 'garage';
  } else if (id === 'results-next') {
    const next = G.champTrackOrder[G.cup.raceIndex];
    G.startRace(next, G.selectedCar, 'champ');
  } else if (id === 'results-menu') {
    G.screen = 'menu';
  } else if (id === 'results-again') {
    const race = G.race;
    G.startRace(preparedTracks.indexOf(race.track), G.selectedCar, race.mode);
  } else if (id.startsWith('upgrade-')) {
    G.garagePicked = Number(id.slice(8));
  } else if (id === 'garage-next') {
    if (G.garagePicked != null) G.upgrades.push(UPGRADES[G.garagePicked].id);
    const next = G.champTrackOrder[G.cup.raceIndex];
    G.startRace(next, G.selectedCar, 'champ');
  }
}

// ---------- boot ----------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const test = params.get('test');
if (shot) {
  // Screenshots are exactly the 1280x800 canvas: hide the page help line
  // and the wrapper padding while a shot mode is active.
  const help = document.getElementById('help');
  if (help) help.style.display = 'none';
  const wrap = document.getElementById('wrap');
  if (wrap) { wrap.style.padding = '0'; wrap.style.width = '1280px'; }
}
if (test === 'race') {
  // Headless self-test: AI drives the player car, fast-forward a full race.
  G.testAuto = true;
  const trackIdx = Number(params.get('track') || 0);
  G.startRace(trackIdx, 1, 'single');
  G.race.testDriver = createDriver(0.85, 0.5);
  G.race.phase = 'racing';
  G.race.countdownGo = true;
  let steps = 0;
  while (G.screen !== 'results' && steps < 240 * 60) {
    updateRace(1 / 60);
    steps++;
  }
  const p = G.race.player;
  document.title = 'TEST laps=' + p.lap + ' finished=' + p.finished + ' pos=' + p.position +
    ' time=' + G.race.raceTime.toFixed(1) + ' screen=' + G.screen +
    ' bestLap=' + p.bestLap.toFixed(2) + ' steps=' + steps;
  render();
} else if (shot) {
  const ok = applyShot(shot, G);
  if (!ok) G.screen = 'menu';
  render();
  if (G.frozen) {
    // Keep rendering the frozen frame so the screenshot is stable.
    requestAnimationFrame(function frozenFrame() {
      render();
      requestAnimationFrame(frozenFrame);
    });
  } else {
    requestAnimationFrame(frame);
  }
} else {
  G.lastTime = performance.now();
  requestAnimationFrame(frame);
}
