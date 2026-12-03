// shots.js — deterministic staged scenes for Tidebreak Night GP.
// Exports applyShot(game, name). Fixed seeded values only: no Math.random,
// no user input needed. Each shot must render a complete, legible frame
// on first paint. Shots: hero | menu | tracks | results.

import { trackPointAt, trackLength } from "./tracks.js";

// Tiny seeded PRNG (mulberry32) — deterministic tyre marks / rain offsets.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function findTrack(game, name, fallbackIdx) {
  const idx = (game.tracks || []).findIndex((t) => t.name === name || t.id === name);
  return idx >= 0 ? idx : fallbackIdx;
}

function findCar(game, name, fallbackIdx) {
  const idx = (game.carClasses || []).findIndex((c) => c.name === name || c.id === name);
  return idx >= 0 ? idx : fallbackIdx;
}

function placeCarOnTrack(game, car, distance, lateral) {
  const pt = trackPointAt(game.track, distance);
  if (!pt) return;
  const a = pt.angle || 0;
  car.state.x = pt.x - Math.sin(a) * (lateral || 0);
  car.state.y = pt.y + Math.cos(a) * (lateral || 0);
  car.state.angle = a;
  car.state.speed = 0;
  car.prevX = car.state.x;
  car.prevY = car.state.y;
}

export function applyShot(game, name) {
  if (name === "menu") {
    game.state = "menu";
    game.selectedCarIdx = findCar(game, "Squall GT", 0);
    game.selectedTrackIdx = 0;
    return;
  }

  if (name === "tracks") {
    game.state = "tracks";
    game.selectedTrackIdx = findTrack(game, "Monsoon Causeway", 1);
    game.selectedCarIdx = findCar(game, "Squall GT", 0);
    return;
  }

  if (name === "results") {
    const trackIdx = findTrack(game, "Monsoon Causeway", 1);
    const carIdx = findCar(game, "Squall GT", 0);
    game.startRace(trackIdx, carIdx);
    // Player P2: put one rival ahead on total progress, the rest behind.
    const len = trackLength(game.track) || 3000;
    const lapTimes = [58.42, 57.91, 58.03];
    game.carStates.forEach((car, i) => {
      const st = car.state;
      st.lap = 3;
      st.lapTimes = lapTimes.map((t) => t + i * 0.9 - 0.4);
      st.finished = true;
      st.finishTime = 174.36 + i * 1.8;
      st.totalProgress = len * 3 - i * 120;
      st.progress = st.totalProgress % len;
      car.bestLap = Math.min(...st.lapTimes);
    });
    // Rival 0 (index 1) wins: give it the largest progress / earliest finish.
    game.carStates[1].state.totalProgress = len * 3 + 40;
    game.carStates[1].state.finishTime = 172.18;
    game.carStates[1].bestLap = 57.44;
    game.carStates[0].state.totalProgress = len * 3;
    game.carStates[0].state.finishTime = 174.36;
    game.carStates[0].bestLap = 57.91;
    game.raceTime = 174.36;
    game.bestLap = 57.91;
    game.playerPosition = 2;
    game.displaySpeedKmh = 0;
    game.showFinish = false;
    game.showFinalLap = false;
    // Rebuild standings in finishing order, then build the results screen.
    game.standings = game.carStates
      .slice()
      .sort((a, b) => (b.state.totalProgress || 0) - (a.state.totalProgress || 0))
      .map((c, i) => ({
        name: c.driver?.name || "",
        color: c.driver?.color || c.carClass?.color || "#2dd4bf",
        isPlayer: !!c.isPlayer,
        gap: i === 0 ? 0 : (c.state.finishTime - 172.18),
        bestLap: c.bestLap,
        totalTime: c.state.finishTime,
      }));
    game.results = {
      playerPosition: 2,
      standings: game.standings,
      lapTimes,
      report: {
        cleanCorners: 7,
        cornersTotal: (game.track?.corners?.length || 4) * 3,
        overtakes: 3,
        topSpeedKmh: 214,
        tyreWear: 38,
      },
    };
    game.state = "results";
    return;
  }

  // Default / 'hero': a live race frame, lap 2/3, player P3 mid-corner.
  const trackIdx = findTrack(game, "Harbor Loop", 0);
  const carIdx = findCar(game, "Squall GT", 0);
  game.startRace(trackIdx, carIdx);
  const len = trackLength(game.track) || 3000;
  const rnd = mulberry32(77031);
  // Lap 2 progress: one full lap plus part of the second. The player sits
  // at the reference distance with two rivals ahead of them (P3).
  const playerDist = len + len * 0.55;
  const spread = [0, 260, 130, -140, -290, -430]; // carStates[0] is the player
  game.carStates.forEach((car, i) => {
    placeCarOnTrack(game, car, playerDist + spread[i], (i % 2 === 0 ? -1 : 1) * 22);
    const st = car.state;
    st.lap = 2;
    st.progress = (playerDist + spread[i]) % len;
    st.totalProgress = playerDist + spread[i];
    st.speed = 52; // ~187 km/h
    st.vx = Math.cos(st.angle) * 52;
    st.vy = Math.sin(st.angle) * 52;
    st.drifting = car.isPlayer; // the player is mid-drift
    st.lapTimes = [61.20];
    car.bestLap = 61.20;
  });
  // Deterministic tyre marks trailing the player through the corner.
  game.tyreMarks = [];
  const p = game.playerCar.state;
  for (let i = 0; i < 14; i++) {
    const back = (i + 1) * 14;
    const bx = p.x - Math.cos(p.angle) * back + (rnd() - 0.5) * 6;
    const by = p.y - Math.sin(p.angle) * back + (rnd() - 0.5) * 6;
    game.tyreMarks.push({
      x1: bx, y1: by - 8,
      x2: bx - Math.cos(p.angle) * 12, y2: by - 8 - Math.sin(p.angle) * 12,
      width: 5,
    });
    game.tyreMarks.push({
      x1: bx, y1: by + 8,
      x2: bx - Math.cos(p.angle) * 12, y2: by + 8 - Math.sin(p.angle) * 12,
      width: 5,
    });
  }
  game.state = "race";
  game.paused = false;
  game.raceTime = 161.07; // 2:41.07
  game.bestLap = 61.20;
  game.displaySpeedKmh = 187;
  game.gear = 5;
  game.driftBoost = 0.72;
  game.topSpeedKmh = 203;
  game.overtakes = 2;
  game.cleanCorners = 4;
  game.tyreWear = 21;
  game.showFinalLap = false;
  game.showFinish = false;
  game.countdownGo = true;
  // Standings: player P3 (two rivals ahead).
  const sorted = game.carStates.slice().sort((a, b) => (b.state.totalProgress || 0) - (a.state.totalProgress || 0));
  game.standings = sorted.map((c, i) => ({
    name: c.driver?.name || "",
    color: c.driver?.color || c.carClass?.color || "#2dd4bf",
    isPlayer: !!c.isPlayer,
    gap: i === 0 ? 0 : ((sorted[0].state.totalProgress - c.state.totalProgress) / 52),
    bestLap: c.bestLap,
    totalTime: null,
  }));
  game.playerPosition = sorted.findIndex((c) => c.isPlayer) + 1;
  game.nextCorner = {
    name: "Crane Hairpin",
    index: 0,
    brakeDist: 80,
    apex: 74,
    rating: "PERFECT",
    delta: 0.42,
  };
  game.camera.x = p.x;
  game.camera.y = p.y;
  game.camera.zoom = 1.0;
}
