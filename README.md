[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Coral Coast Grand Prix

An original racing game for the [make.fun best-racing-game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

Referral code: `m4psg5rh` — https://make.fun/r/m4psg5rh

A complete, original top-down racing game that plays offline in a desktop
browser from static files. Three laps, four cars, two circuits, one coastline.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). Pick a track and a car on the menu, then press **START RACE**.

- **Arrows / WASD** — steer, accelerate, brake / reverse
- **Space** — handbrake: throw the car into a drift (leaves tyre marks)
- **R** — restart the race
- **Esc** — back to the menu
- **Mouse** — click the menu buttons, track and car cards

## The race

- **3 laps** around the circuit against three AI rivals (VEX, JUNO, ORIN).
  Rivals rubber-band to you, so the pack stays close to the flag.
- **Checkpoints and lap counting** are by distance along the centreline, so
  cutting across the grass or reversing over the line never counts a lap.
- **HUD**: lap counter and position top-left, race time and best lap
  top-right, speedometer bottom-right, live minimap bottom-left.
- **Hazards**: cyan boost pads shove you forward; black oil slicks kill your
  grip. Off the asphalt you slow down; kiss the wall and you bounce off in
  sparks.
- **Two tracks**: Coral Coast Circuit (a pinched peanut loop along the shore)
  and Ember Ridge Loop (a long loop with a hairpin notch).
- **Two cars**: Kestrel GT (grippy, brakes late) and Manta S (drifty, faster
  flat out). They drive differently through the same corners.
- **Sound**: engine hum, countdown beeps, skid hiss and a finish fanfare,
  all generated in code with WebAudio — no audio files.

## Screenshots

`screenshots/` holds four real renders of the game: the menu, a mid-corner
race shot (the cover), a drift moment, and the results table.

## Files

- `main.ts` — Node 22 entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`.
- `game/index.html` — the playable page.
- `game/src/` — the game, one job per file: `config.js` (tracks, cars,
  physics constants), `track.js` (spline geometry), `physics.js` (car
  movement, walls, laps), `ai.js` (rival drivers, rubber-banding),
  `audio.js` (WebAudio sounds), `input.js` (keyboard and mouse),
  `render.js` (world and cars), `hud.js` (HUD, menu, results),
  `shots.js` (deterministic screenshot scenes), `main.js` (game loop).
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
