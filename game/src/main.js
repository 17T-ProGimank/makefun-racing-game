// main.js — boot, keyboard/mouse input, game loop, ?shot= modes.
// Deterministic: seeded RNG in the game, fixed 1/60s timestep for shots.

import { Game } from './game.js';
import { render, MENU_HITS } from './render.js';
import { AudioEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = new Game();
const audio = new AudioEngine();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
if (seedParam) game.seed = Number(seedParam) || game.seed;

window.__game = {
  state: null,
  startRace: (trackIdx, carIdx) => { game.startRace(trackIdx ?? 0, carIdx ?? 1, 'single'); return game.getState(); },
  setShot: (mode) => { game.setShot(mode); render(ctx, game); syncState(); return game.getState(); },
};
function syncState() { window.__game.state = game.getState(); }

const keys = {};
let mouse = { x: 0, y: 0 };

function readInput() {
  const up = keys['KeyW'] || keys['ArrowUp'];
  const down = keys['KeyS'] || keys['ArrowDown'];
  const left = keys['KeyA'] || keys['ArrowLeft'];
  const right = keys['KeyD'] || keys['ArrowRight'];
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift: !!keys['Space'],
    nitro: !!(keys['ShiftLeft'] || keys['ShiftRight']),
  };
}

function hitTest(list, x, y) {
  for (const h of list || []) if (h && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  return null;
}

canvas.addEventListener('click', (e) => {
  audio.resume();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * (canvas.width / r.width);
  const y = (e.clientY - r.top) * (canvas.height / r.height);
  if (game.phase === 'menu') {
    const t = hitTest(MENU_HITS.tracks, x, y);
    if (t) { game.menuSel.track = t.i; return; }
    const c = hitTest(MENU_HITS.cars, x, y);
    if (c) { game.menuSel.car = c.i; return; }
    if (hitTest([MENU_HITS.start], x, y)) { audio.countdownBeep(false); game.startCup(); }
  } else if (game.phase === 'results') {
    if (hitTest([MENU_HITS.start], x, y)) game.nextCupRace();
  } else if (game.phase === 'garage') {
    const u = hitTest(MENU_HITS.modes, x, y);
    if (u) game.applyUpgrade(u.id);
  }
});

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
  mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  keys[e.code] = true;
  audio.resume();
  if (e.code === 'Enter') {
    if (game.phase === 'menu') game.startCup();
    else if (game.phase === 'results') game.nextCupRace();
  }
  if (e.code === 'KeyR' && (game.phase === 'racing' || game.phase === 'paused')) {
    game.startRace(game.trackIdx, game.carIdx, game.mode);
  }
  if (e.code === 'KeyP' && game.phase === 'racing') game.phase = 'paused';
  else if (e.code === 'KeyP' && game.phase === 'paused') game.phase = 'racing';
  if (e.code === 'KeyM') audio.setMuted(!audio.muted);
  if (game.phase === 'garage') {
    if (e.code === 'Digit1') game.applyUpgrade('engine');
    if (e.code === 'Digit2') game.applyUpgrade('tyres');
    if (e.code === 'Digit3') game.applyUpgrade('aero');
  }
  if (game.phase === 'menu') {
    if (e.code === 'ArrowLeft') game.menuSel.track = (game.menuSel.track + 2) % 3;
    if (e.code === 'ArrowRight') game.menuSel.track = (game.menuSel.track + 1) % 3;
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Countdown beeps: track the displayed number.
let lastCount = -1;

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const before = game.phase;
      game.update(STEP, readInput());
      if (game.phase === 'countdown' && game.countdown !== lastCount) {
        lastCount = game.countdown;
        audio.countdownBeep(game.countdown === 0);
      }
      if (before === 'countdown' && game.phase === 'racing') audio.countdownBeep(true);
    }
    const p = game.player;
    if (p && game.phase === 'racing') {
      audio.engine(Math.abs(p.speed) / 430, p.drifting);
      if (p.drifting && Math.random() < 0.1) audio.skid();
    }
    if (game.phase === 'results' && !frame._cheered) { frame._cheered = true; audio.cheer(); }
    if (game.phase !== 'results') frame._cheered = false;
  }
  render(ctx, game);
  syncState();
  requestAnimationFrame(frame);
}

if (shot) {
  // Deterministic staged scene: build it once, render frozen frames.
  game.setShot(shot);
  render(ctx, game);
  syncState();
  // Keep repainting the same frozen frame so the canvas stays live for screenshots.
  (function frozen() {
    render(ctx, game);
    requestAnimationFrame(frozen);
  })();
} else {
  requestAnimationFrame(frame);
}
