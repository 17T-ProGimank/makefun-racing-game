// Screenshot scenes behind ?shot=menu|race|drift|results. Each one plays the
// real race forward from a fresh start for a fixed number of steps, steered
// by the same AI driver the rivals use, so every frame is what a real game
// looks like and the same seed always gives the same frame.

import { driveAutopilot } from './ai.js';
import { stepCar } from './physics.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_RACE = 'race';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RESULTS = 'results';

const STEP = 1 / 60;
const RACE_SECONDS = 24;
const DRIFT_SECONDS = 33;
const MAX_RACE_SECONDS = 400;
const RESULTS_TAIL_SECONDS = 6;

/**
 * Set the game up for the named scene and return the screen to draw.
 * `game` is the live game object from main.js (track, cars, timers).
 */
export function stageShot(name, game) {
  if (name === 'menu' || name === 'countdown') {
    game.resetRace();
    game.state = name === 'menu' ? SCREEN_MENU : SCREEN_COUNTDOWN;
    game.countdown = 2;
    game.countdownTimer = 0;
    // A rolling start behind the grid for the countdown frame: the cars sit
    // on the line, lights on, engines ready.
    return game.state;
  }
  if (name === 'results') {
    game.resetRace();
    game.state = SCREEN_RACE;
    game.countdown = 0;
    game.raceTime = 0;
    for (let i = 0; i < MAX_RACE_SECONDS / STEP; i += 1) {
      const input = driveAutopilot(game.player, game.track, STEP);
      game.raceTime += STEP;
      game.stepRace(STEP, input, true);
      if (game.player.finished) {
        // Let the rivals cross the line too, as the real game does.
        for (let j = 0; j < RESULTS_TAIL_SECONDS / STEP; j += 1) {
          game.raceTime += STEP;
          game.stepRace(STEP, driveAutopilot(game.player, game.track, STEP), true);
        }
        break;
      }
    }
    game.state = SCREEN_RESULTS;
    return game.state;
  }
  // race / drift: run the race forward with the autopilot at the wheel.
  game.resetRace();
  game.state = SCREEN_RACE;
  game.countdown = 0;
  game.raceTime = 0;
  const seconds = name === 'drift' ? DRIFT_SECONDS : RACE_SECONDS;
  const driftHold = name === 'drift';
  for (let i = 0; i < seconds / STEP; i += 1) {
    const input = driveAutopilot(game.player, game.track, STEP);
    if (driftHold && i > (seconds - 3.0) / STEP) input.handbrake = true;
    game.raceTime += STEP;
    game.stepRace(STEP, input, true);
    if (game.player.finished) break;
  }
  return SCREEN_RACE;
}
