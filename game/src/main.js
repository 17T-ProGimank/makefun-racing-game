// Coral Coast Grand Prix: the game object, its state machine (menu, countdown,
// race, results) and the frame loop. Play it with keyboard and mouse; the
// ?shot= scenes stage fixed moments of a real race for screenshots.

import { CARS, RACE_LAPS, RIVALS, TRACKS, VIEW_H, VIEW_W } from './config.js';
import { buildTrack } from './track.js';
import { makeCar, racePosition, stepCar } from './physics.js';
import { driveAI, driveAutopilot } from './ai.js';
import { beepCountdown, muteEngine, playFanfare, playScrape, unlockAudio, updateEngine } from './audio.js';
import { consumeClicks, initInput, keys, playerInput } from './input.js';
import { cameraFor, drawCar, drawWorld, makeWorld } from './render.js';
import { drawCentreBanner, drawCountdown, drawHUD, drawMenu, drawResults, hitButton } from './hud.js';
import { SCREEN_COUNTDOWN, SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  state: SCREEN_MENU,
  trackIndex: 0,
  carIndex: 0,
  track: null,
  world: null,
  cars: [],
  player: null,
  raceTime: 0,
  countdown: 3,
  countdownTimer: 0,
  banner: null,
  bannerTimer: 0,
  resultsTimer: -1,
  skidMarks: [],
  lastMark: new Map(),
  menuButtons: {},
  resultsButtons: {},
  wide: false,
  shotMode: false,
  time: 0,
};

function loadTrack(index) {
  game.trackIndex = index;
  game.track = buildTrack(TRACKS[index]);
  game.world = makeWorld(game.track);
}

/** Fresh grid: the player and three rivals, staggered behind the line. */
game.resetRace = function resetRace() {
  const playerSpec = CARS[game.carIndex];
  game.player = makeCar(game.track, playerSpec, 0, true);
  game.cars = [game.player];
  RIVALS.forEach((rival, i) => {
    const spec = {
      name: rival.name,
      color: rival.color,
      dark: rival.dark,
      accent: rival.accent,
      skill: rival.skill,
      topSpeed: 520 + rival.skill * 45,
      accel: 400 + rival.skill * 40,
      grip: 9.2,
      turn: 2.5,
    };
    game.cars.push(makeCar(game.track, spec, i + 1, false));
  });
  game.raceTime = 0;
  game.countdown = 3;
  game.countdownTimer = 0;
  game.banner = null;
  game.bannerTimer = 0;
  game.resultsTimer = -1;
  game.skidMarks = [];
  game.lastMark = new Map();
};

function recordSkid(car, dt) {
  const rearX = car.x - Math.cos(car.angle) * 14;
  const rearY = car.y - Math.sin(car.angle) * 14;
  const prev = game.lastMark.get(car);
  if (car.drifting && prev) {
    game.skidMarks.push({ x1: prev.x, y1: prev.y, x2: rearX, y2: rearY, life: 4 });
    if (game.skidMarks.length > 500) game.skidMarks.splice(0, game.skidMarks.length - 500);
  }
  game.lastMark.set(car, { x: rearX, y: rearY });
  for (let i = game.skidMarks.length - 1; i >= 0; i -= 1) {
    game.skidMarks[i].life -= dt;
    if (game.skidMarks[i].life <= 0) game.skidMarks.splice(i, 1);
  }
}

/** One physics step for the whole field. `silent` skips sounds (screenshots). */
game.stepRace = function stepRace(dt, input, silent) {
  const playerEvents = stepCar(game.player, input, game.track, dt, game.raceTime);
  recordSkid(game.player, dt);
  for (let i = 1; i < game.cars.length; i += 1) {
    const rival = game.cars[i];
    const aiInput = driveAI(rival, game.track, dt, game.player.progress);
    stepCar(rival, aiInput, game.track, dt, game.raceTime);
    recordSkid(rival, dt);
  }
  if (!silent) {
    if (playerEvents.scrape) playScrape();
    updateEngine(Math.min(1, game.player.speed / 560), game.player.drifting);
  }
  game.position = racePosition(game.cars, game.player);
  if (game.player.lap === RACE_LAPS && !game.banner && !game.player.finished) {
    game.banner = 'FINAL LAP';
    game.bannerTimer = 2.5;
  }
  if (game.player.finished && game.resultsTimer < 0) {
    // Give the rivals a few seconds to cross the line too, so the results
    // table shows real times instead of DNFs.
    game.resultsTimer = 6;
    if (!silent) playFanfare();
  }
};

function startRace() {
  unlockAudio();
  game.resetRace();
  game.state = SCREEN_COUNTDOWN;
  game.countdown = 3;
  game.countdownTimer = 0;
  beepCountdown(false);
}

function toMenu() {
  muteEngine();
  game.state = SCREEN_MENU;
  game.resultsTimer = -1;
}

function handleClicks() {
  const clicks = consumeClicks();
  if (clicks.length === 0) return;
  if (game.state === SCREEN_MENU) {
    for (const click of clicks) {
      unlockAudio();
      if (hitButton(game.menuButtons.start, click)) {
        startRace();
        return;
      }
      for (let i = 0; i < TRACKS.length; i += 1) {
        if (hitButton(game.menuButtons[`track${i}`], click)) {
          loadTrack(i);
          game.resetRace();
          return;
        }
      }
      for (let i = 0; i < CARS.length; i += 1) {
        if (hitButton(game.menuButtons[`car${i}`], click)) {
          game.carIndex = i;
          game.resetRace();
          return;
        }
      }
    }
  } else if (game.state === SCREEN_RESULTS) {
    for (const click of clicks) {
      unlockAudio();
      if (hitButton(game.resultsButtons.again, click)) {
        startRace();
        return;
      }
      if (hitButton(game.resultsButtons.menu, click)) {
        toMenu();
        return;
      }
    }
  } else if (game.state === SCREEN_RACE || game.state === SCREEN_COUNTDOWN) {
    unlockAudio();
  }
}

function frame(now) {
  const dt = Math.min(1 / 30, (now - (frame.last || now)) / 1000 || 1 / 60);
  frame.last = now;
  game.time += dt;
  handleClicks();

  if (game.state === SCREEN_COUNTDOWN) {
    game.countdownTimer += dt;
    const shown = 3 - Math.floor(game.countdownTimer);
    if (shown !== game.countdown && shown >= 0) {
      game.countdown = shown;
      beepCountdown(shown === 0);
    }
    if (game.countdownTimer >= 3) {
      game.state = SCREEN_RACE;
      game.raceTime = 0;
      for (const car of game.cars) {
        car.lapStart = 0;
      }
    }
  } else if (game.state === SCREEN_RACE) {
    game.raceTime += dt;
    game.stepRace(dt, playerInput(), false);
    if (game.bannerTimer > 0) game.bannerTimer -= dt;
    if (game.resultsTimer > 0) {
      game.resultsTimer -= dt;
      if (game.resultsTimer <= 0) {
        game.state = SCREEN_RESULTS;
        muteEngine();
      }
    }
  }

  render(game.time);
  if (!game.shotMode) requestAnimationFrame(frame);
}

function render(time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (game.state === SCREEN_MENU) {
    game.menuButtons = drawMenu(ctx, TRACKS, CARS, game.trackIndex, game.carIndex, time);
    return;
  }
  const speedRatio = Math.min(1, game.player.speed / 560);
  const cam = cameraFor(game.player, speedRatio, game.wide);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, game.track, game.world, game.skidMarks, time);
  const ordered = [...game.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car, time);
  ctx.restore();

  if (game.state === SCREEN_COUNTDOWN) {
    drawHUD(ctx, { player: game.player, cars: game.cars, track: game.track, raceTime: 0, position: 4 });
    drawCountdown(ctx, Math.max(0, game.countdown));
  } else if (game.state === SCREEN_RACE) {
    drawHUD(ctx, { player: game.player, cars: game.cars, track: game.track, raceTime: game.raceTime, position: game.position });
    if (game.bannerTimer > 0 && game.banner) drawCentreBanner(ctx, game.banner, 'One more lap to the flag');
    if (game.player.boostTimer > 0) drawCentreBanner(ctx, 'BOOST!', null);
  } else if (game.state === SCREEN_RESULTS) {
    game.resultsButtons = drawResults(ctx, game.cars, game.player, TRACKS[game.trackIndex].name);
  }
}

// Keyboard shortcuts: R restarts the race, Esc returns to the menu.
initInput(canvas, (event) => {
  if (event.code === 'KeyR' && (game.state === SCREEN_RACE || game.state === SCREEN_RESULTS || game.state === SCREEN_COUNTDOWN)) {
    startRace();
  }
  if (event.code === 'Escape' && game.state !== SCREEN_MENU) toMenu();
  if (event.code === 'Enter' && game.state === SCREEN_MENU) startRace();
  if (event.code === 'Enter' && game.state === SCREEN_RESULTS) startRace();
  unlockAudio();
});

loadTrack(0);
game.resetRace();
game.position = 4;

// Screenshot scenes: stage a fixed moment, draw one frame, and stop. The
// frame is fully drawn before the browser is asked for a screenshot.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.shotMode = true;
  game.wide = shot === 'race' || shot === 'drift';
  const staged = stageShot(shot, game);
  game.state = staged;
  render(shot === 'menu' ? 2.4 : 0.6);
  document.title = `Coral Coast Grand Prix — shot ${shot}`;
} else {
  requestAnimationFrame(frame);
}

// Exposed for the screenshot driver and for debugging in the console.
window.__game = game;
