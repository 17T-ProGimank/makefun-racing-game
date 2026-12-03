// main.js — Tidebreak Night GP game: state machine, race loop, input.
// Imports the shared data contract (tracks / cars / physics / ai) plus
// render, hud, audio and shots. ES modules only, no external loads.
// States: menu -> tracks -> countdown -> race -> results.

import { TRACKS, trackLength, trackPointAt } from "./tracks.js";
import { CAR_CLASSES, DRIVERS } from "./cars.js";
import { createCarState, stepCarPhysics, lapProgress } from "./physics.js";
import { createAiDriver, updateAiDriver } from "./ai.js";
import { drawScene, drawTrackPreview } from "./render.js";
import { drawHud, getCarCardRects, getTrackCardRects } from "./hud.js";
import { createAudio } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = 1280;
const H = 800;
const FIXED_DT = 1 / 60;
const TOTAL_LAPS = 3;

// Seeded PRNG for rain (deterministic start, cheap live jitter is fine).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRain(seed) {
  const rnd = mulberry32(seed);
  const rain = [];
  for (let i = 0; i < 110; i++) {
    rain.push({ x: rnd() * W, y: rnd() * H, speed: 520 + rnd() * 260 });
  }
  return rain;
}

function kmhOf(state) {
  if (!state) return 0;
  const s = Math.abs(state.speed || 0);
  return s * 3.6;
}

const audio = createAudio();

const game = {
  state: "menu",
  tracks: TRACKS,
  carClasses: CAR_CLASSES,
  drivers: DRIVERS,
  track: TRACKS[0],
  trackPointAt,
  selectedCarIdx: 0,
  selectedTrackIdx: 0,
  trackPreviews: [],
  carStates: [],
  playerCar: null,
  playerPosition: 1,
  standings: [],
  raceTime: 0,
  bestLap: null,
  displaySpeedKmh: 0,
  gear: 1,
  driftBoost: 0,
  nextCorner: null,
  showFinalLap: false,
  showFinish: false,
  countdownLights: 0,
  countdownGo: false,
  countdownT: 0,
  paused: false,
  results: null,
  camera: { x: 0, y: 0, zoom: 1.0 },
  rain: makeRain(20261203),
  tyreMarks: [],
  sparks: [],
  input: { up: false, down: false, left: false, right: false, handbrake: false },
  keys: {},
  audio,
  muted: false,
  overtakes: 0,
  cleanCorners: 0,
  topSpeedKmh: 0,
  tyreWear: 0,
  shotMode: null,
  time: 0,
  _lastCornerIdx: -1,
  _lastCornerRatingAt: 0,
  _prevPosition: 1,
  _finalLapAnnounced: false,
};

// Build small offscreen track previews for the menu / minimap.
function buildPreviews() {
  game.trackPreviews = (TRACKS || []).map((t) => {
    const c = document.createElement("canvas");
    c.width = 320;
    c.height = 150;
    const cctx = c.getContext("2d");
    drawTrackPreview(cctx, t, 320, 150);
    return c;
  });
}

// ---- race setup ----
function startRace(trackIdx, carIdx) {
  const track = TRACKS[trackIdx];
  const playerClass = CAR_CLASSES[carIdx];
  game.track = track;
  game.selectedTrackIdx = trackIdx;
  game.selectedCarIdx = carIdx;
  game.carStates = [];
  game.tyreMarks = [];
  game.sparks = [];
  game.raceTime = 0;
  game.bestLap = null;
  game.displaySpeedKmh = 0;
  game.gear = 1;
  game.driftBoost = 0;
  game.nextCorner = null;
  game.showFinalLap = false;
  game.showFinish = false;
  game.overtakes = 0;
  game.cleanCorners = 0;
  game.topSpeedKmh = 0;
  game.tyreWear = 0;
  game.results = null;
  game._lastCornerIdx = -1;
  game._prevPosition = 1;
  game._finalLapAnnounced = false;
  game.paused = false;

  const len = trackLength(track);
  DRIVERS.forEach((driver, i) => {
    const cls = i === 0 ? playerClass : (CAR_CLASSES.find((c) => c.id === driver.carClass) || CAR_CLASSES[i % CAR_CLASSES.length]);
    // Stagger the grid behind the start line so cars do not overlap.
    const back = i * 46;
    const side = (i % 2 === 0 ? -1 : 1) * 26;
    const a = track.start.angle || 0;
    const x = track.start.x - Math.cos(a) * back - Math.sin(a) * side;
    const y = track.start.y - Math.sin(a) * back + Math.cos(a) * side;
    const state = createCarState(track, cls, x, y, a);
    const car = {
      driver,
      carClass: cls,
      state,
      isPlayer: i === 0,
      ai: i === 0 ? null : createAiDriver(driver, track, cls),
      input: { up: false, down: false, left: false, right: false, handbrake: false },
      prevX: x,
      prevY: y,
      bestLap: null,
    };
    game.carStates.push(car);
    if (i === 0) game.playerCar = car;
  });
  game.camera.x = game.playerCar.state.x;
  game.camera.y = game.playerCar.state.y;
  updateStandings();
  updateNextCorner();
  game.state = "countdown";
  game.countdownT = 0;
  game.countdownLights = 0;
  game.countdownGo = false;
  audio.start();
}

game.startRace = startRace;

function toMenu() {
  game.state = "menu";
  game.paused = false;
  game.showFinish = false;
  game.results = null;
}

// ---- standings / corners ----
function updateStandings() {
  const sorted = game.carStates.slice().sort((a, b) => {
    const pa = a.state.finished ? 1e12 + (1e6 - (a.state.finishTime || 0)) : (a.state.totalProgress ?? a.state.progress ?? 0);
    const pb = b.state.finished ? 1e12 + (1e6 - (b.state.finishTime || 0)) : (b.state.totalProgress ?? b.state.progress ?? 0);
    return pb - pa;
  });
  const leader = sorted[0];
  const leaderProg = leader?.state.totalProgress ?? leader?.state.progress ?? 0;
  game.standings = sorted.map((c) => ({
    name: c.driver?.name || "",
    color: c.driver?.color || c.carClass?.color || "#2dd4bf",
    isPlayer: !!c.isPlayer,
    gap: c === leader ? 0 : Math.max(0, (leaderProg - (c.state.totalProgress ?? c.state.progress ?? 0)) / 50),
    bestLap: c.bestLap,
    totalTime: c.state.finishTime ?? null,
  }));
  const idx = sorted.findIndex((c) => c.isPlayer);
  if (idx >= 0) {
    const pos = idx + 1;
    if (pos < game._prevPosition) game.overtakes += (game._prevPosition - pos);
    game._prevPosition = pos;
    game.playerPosition = pos;
  }
}

function updateNextCorner() {
  const track = game.track;
  if (!track?.corners?.length) { game.nextCorner = null; return; }
  const st = game.playerCar?.state;
  if (!st) return;
  const prog = lapProgress ? (lapProgress(st, track) ?? st.progress ?? 0) : (st.progress ?? 0);
  const len = trackLength(track) || 1;
  const inLap = ((prog % len) + len) % len;
  // Next corner ahead of the player on this lap (wrap to lap start).
  let next = null;
  let nextIdx = -1;
  for (let i = 0; i < track.corners.length; i++) {
    if (track.corners[i].at > inLap + 5) { next = track.corners[i]; nextIdx = i; break; }
  }
  if (!next) { next = track.corners[0]; nextIdx = 0; }
  const dist = nextIdx === 0 && next.at <= inLap ? (len - inLap) + next.at : Math.max(0, next.at - inLap);
  const prev = game.nextCorner;
  game.nextCorner = {
    name: next.name,
    index: nextIdx,
    brakeDist: Math.max(0, dist - (next.brake ?? 0)),
    apex: next.apex ?? 80,
    rating: prev && prev.index === nextIdx ? prev.rating : null,
    delta: prev && prev.index === nextIdx ? prev.delta : null,
  };
}

function checkCornerCrossing() {
  const track = game.track;
  const st = game.playerCar?.state;
  if (!track?.corners?.length || !st) return;
  const prog = lapProgress ? (lapProgress(st, track) ?? st.progress ?? 0) : (st.progress ?? 0);
  const len = trackLength(track) || 1;
  const inLap = ((prog % len) + len) % len;
  for (let i = 0; i < track.corners.length; i++) {
    const c = track.corners[i];
    if (i === game._lastCornerIdx) continue;
    // Crossing detected when the player is within a small window past the apex.
    if (Math.abs(inLap - c.at) < 18) {
      game._lastCornerIdx = i;
      const speed = game.displaySpeedKmh;
      const apex = c.apex ?? 80;
      const ratio = apex > 0 ? speed / apex : 1;
      let rating;
      if (ratio >= 0.95 && ratio <= 1.05) rating = "PERFECT";
      else if (ratio >= 0.85 && ratio <= 1.15) rating = "GOOD";
      else if (ratio > 1.15) rating = "LATE";
      else rating = "EARLY";
      if (rating === "PERFECT" || rating === "GOOD") game.cleanCorners += 1;
      const delta = ((apex - speed) / Math.max(1, apex)) * 1.6;
      game.nextCorner = {
        ...(game.nextCorner || {}),
        name: c.name,
        index: i,
        brakeDist: 0,
        apex,
        rating,
        delta,
      };
      game._lastCornerRatingAt = game.raceTime;
      break;
    }
  }
  // Clear a stale rating after a few seconds.
  if (game.nextCorner?.rating && game.raceTime - game._lastCornerRatingAt > 4) {
    game.nextCorner.rating = null;
    game.nextCorner.delta = null;
  }
  // Reset the crossing guard when the player moves well past the corner.
  if (game._lastCornerIdx >= 0) {
    const c = track.corners[game._lastCornerIdx];
    if (Math.abs(inLap - c.at) > 60) game._lastCornerIdx = -1;
  }
}

function buildResults() {
  const laps = game.playerCar?.state?.lapTimes || [];
  const rows = (game.standings || []).map((r) => ({
    ...r,
    bestLap: r.bestLap,
    totalTime: r.totalTime ?? game.raceTime,
  }));
  game.results = {
    playerPosition: game.playerPosition,
    standings: rows,
    lapTimes: laps.slice(),
    report: {
      cleanCorners: game.cleanCorners,
      cornersTotal: (game.track?.corners?.length || 0) * TOTAL_LAPS,
      overtakes: game.overtakes,
      topSpeedKmh: Math.round(game.topSpeedKmh),
      tyreWear: Math.round(Math.min(100, game.tyreWear)),
    },
  };
  game.state = "results";
}

// ---- input ----
const KEYMAP = {
  KeyW: "up", ArrowUp: "up",
  KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  Space: "handbrake",
};

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
  game.keys[e.code] = true;
  audio.start();
  if (e.code === "KeyM") {
    game.muted = audio.toggleMute();
    return;
  }
  if (e.code === "KeyP" && (game.state === "race" || game.state === "countdown")) {
    game.paused = !game.paused;
    return;
  }
  if (e.code === "KeyR" && (game.state === "race" || game.state === "results" || game.state === "countdown")) {
    startRace(game.selectedTrackIdx, game.selectedCarIdx);
    return;
  }
  if (e.code === "Enter") {
    if (game.state === "menu") game.state = "tracks";
    else if (game.state === "tracks") startRace(game.selectedTrackIdx, game.selectedCarIdx);
    else if (game.state === "results") toMenu();
    return;
  }
  if (e.code === "Escape" && game.state === "tracks") game.state = "menu";
});

window.addEventListener("keyup", (e) => {
  game.keys[e.code] = false;
});

window.addEventListener("blur", () => {
  if (game.state === "race") game.paused = true;
});

function readKeyboardInput() {
  const k = game.keys;
  return {
    up: !!(k.KeyW || k.ArrowUp),
    down: !!(k.KeyS || k.ArrowDown),
    left: !!(k.KeyA || k.ArrowLeft),
    right: !!(k.KeyD || k.ArrowRight),
    handbrake: !!k.Space,
  };
}

function pointInRect(x, y, r) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

canvas.addEventListener("click", (e) => {
  audio.start();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  if (game.state === "menu") {
    for (const r of getCarCardRects(game)) {
      if (pointInRect(x, y, r)) { game.selectedCarIdx = r.index; return; }
    }
    if (pointInRect(x, y, game.nextButtonRect)) game.state = "tracks";
  } else if (game.state === "tracks") {
    for (const r of getTrackCardRects(game)) {
      if (pointInRect(x, y, r)) { game.selectedTrackIdx = r.index; return; }
    }
    if (pointInRect(x, y, game.raceButtonRect)) startRace(game.selectedTrackIdx, game.selectedCarIdx);
  } else if (game.state === "results") {
    // Clicking the results screen returns to the menu.
    toMenu();
  }
});

// ---- race step ----
function stepRace(dt) {
  const playerInput = readKeyboardInput();
  game.input = playerInput;

  for (const car of game.carStates) {
    car.prevX = car.state.x;
    car.prevY = car.state.y;
    let input;
    if (car.isPlayer) {
      input = playerInput;
      car.input = input;
    } else if (car.ai) {
      input = updateAiDriver(car.ai, car.state, game.carStates.map((c) => c.state), dt, game.track) || {};
      car.input = input;
    } else {
      input = { up: false, down: false, left: false, right: false, handbrake: false };
    }
    stepCarPhysics(car.state, input, dt, game.track);
    // Drift tyre marks + sparks for the player (and AI when drifting).
    if (car.state.drifting) {
      game.tyreMarks.push({
        x1: car.prevX, y1: car.prevY,
        x2: car.state.x, y2: car.state.y,
        width: 5,
      });
      if (game.tyreMarks.length > 900) game.tyreMarks.splice(0, game.tyreMarks.length - 900);
      if (car.isPlayer && Math.random() < 0.35) {
        game.sparks.push({ x: car.state.x, y: car.state.y, life: 1 });
      }
    }
    // Best lap per car.
    const laps = car.state.lapTimes || [];
    if (laps.length) {
      const best = Math.min(...laps);
      if (car.bestLap == null || best < car.bestLap) car.bestLap = best;
    }
  }

  // Player lap / timing bookkeeping.
  const pst = game.playerCar.state;
  const laps = pst.lapTimes || [];
  if (laps.length) {
    const best = Math.min(...laps);
    if (game.bestLap == null || best < game.bestLap) game.bestLap = best;
  }
  game.displaySpeedKmh = kmhOf(pst);
  if (game.displaySpeedKmh > game.topSpeedKmh) game.topSpeedKmh = game.displaySpeedKmh;
  const topSpeed = game.playerCar.carClass?.topSpeed || 200;
  const frac = Math.min(1, game.displaySpeedKmh / Math.max(1, topSpeed));
  game.gear = Math.min(6, 1 + Math.floor(frac * 5.99));
  if (pst.drifting) {
    game.driftBoost = Math.min(1, game.driftBoost + dt * 0.45);
    game.tyreWear = Math.min(100, game.tyreWear + dt * 1.5);
    if (game.driftBoost >= 1 && pst.boost !== true) {
      // Full meter: spend it as a boost.
      game.driftBoost = 0;
      pst.boost = true;
      audio.boost();
    }
  } else {
    game.driftBoost = Math.max(0, game.driftBoost - dt * 0.12);
  }
  if (pst.boost && !pst.drifting) pst.boost = false;

  if (pst.lap >= TOTAL_LAPS && !game._finalLapAnnounced) {
    game._finalLapAnnounced = true;
    game.showFinalLap = true;
  }
  if (pst.lap > TOTAL_LAPS) game.showFinalLap = false;

  updateStandings();
  updateNextCorner();
  checkCornerCrossing();
  audio.setSpeed(frac, !!pst.drifting);

  // Finish: player completes 3 laps, or everybody finishes.
  const playerDone = pst.finished || (pst.lap || 1) > TOTAL_LAPS || (pst.lapTimes || []).length >= TOTAL_LAPS;
  const allDone = game.carStates.every((c) => c.state.finished || (c.state.lapTimes || []).length >= TOTAL_LAPS);
  if (playerDone || allDone) {
    if (!pst.finishTime) pst.finishTime = game.raceTime;
    game.showFinish = true;
    audio.fanfare();
    buildResults();
  }
}

function stepCountdown(dt) {
  const prevLights = game.countdownLights;
  game.countdownT += dt;
  // One light every 0.6s, GO at 3.0s + a short beat.
  game.countdownLights = Math.min(5, Math.floor(game.countdownT / 0.6));
  if (game.countdownLights > prevLights && game.countdownLights <= 5) audio.beep(false);
  if (game.countdownT >= 3.2 && !game.countdownGo) {
    game.countdownGo = true;
    audio.beep(true);
    game.state = "race";
  }
}

function updateRain(dt) {
  for (const d of game.rain) {
    d.y += d.speed * dt;
    d.x -= d.speed * dt * 0.12;
    if (d.y > H + 20) { d.y = -20; d.x = Math.random() * W; }
    if (d.x < -20) d.x = W + 20;
  }
  for (const s of game.sparks) s.life -= dt * 3;
  game.sparks = game.sparks.filter((s) => s.life > 0);
}

// ---- main loop ----
let lastT = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastT) / 1000;
  lastT = now;
  if (dt > 0.25) dt = 0.25;
  game.time += dt;

  if (game.shotMode) {
    // Deterministic shot: keep rain drifting subtly, do not advance the race.
    updateRain(dt);
  } else if (game.state === "countdown" && !game.paused) {
    acc += dt;
    while (acc >= FIXED_DT) { stepCountdown(FIXED_DT); acc -= FIXED_DT; if (game.state !== "countdown") break; }
    updateRain(dt);
  } else if (game.state === "race" && !game.paused) {
    game.raceTime += dt;
    acc += dt;
    while (acc >= FIXED_DT) { stepRace(FIXED_DT); acc -= FIXED_DT; if (game.state !== "race") break; }
    updateRain(dt);
  } else {
    updateRain(dt);
  }

  // Render: menu / tracks screens paint their own background first.
  if (game.state === "menu" || game.state === "tracks") {
    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, W, H);
    drawHud(ctx, game);
  } else if (game.state === "results") {
    // Keep the last race scene faintly visible behind the results panel.
    if (game.carStates.length) drawScene(ctx, game);
    drawHud(ctx, game);
  } else {
    drawScene(ctx, game);
    drawHud(ctx, game);
  }
}

// ---- init ----
buildPreviews();
window.__game = game;

// Deterministic shot mode: ?shot=hero|menu|tracks|results
const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot) {
  game.shotMode = shot;
  applyShot(game, shot);
}
requestAnimationFrame(frame);
