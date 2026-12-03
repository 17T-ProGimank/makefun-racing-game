[![Make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Sunbreak Coast GP

A bright, sunlit arcade racer for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) bounty on make.fun. Turquoise sea, white sand, sun-bleached asphalt — and a full-track overhead view, so the whole circuit, all eight cars, the lap counter, the speed readout and the checkered finish line are readable in a single screenshot.

Built with make.fun — [try it yourself](https://make.fun/r/m4psg5rh) (referral code `m4psg5rh`).

## How to play

Pick a mode, pick a car, pick a track, and race 3 laps against 7 AI rivals. Win races to score championship points; between cup races, spend a garage upgrade on your car.

- **Championship** — 3 races, one on each track, points 25/18/15/12/10/8/6/4, with a garage upgrade offered between races.
- **Single Race** — one 3-lap race on the track of your choice.
- **Time Trial** — you alone against the clock, chasing your best lap.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A / D | Steer |
| SPACE | Drift (charges nitro) |
| SHIFT | Nitro boost |
| R | Restart race |
| P | Pause |
| M | Mute |
| C | Toggle camera (full-track / follow-cam) |
| Mouse | Menus, car/track select, upgrades |

## Tracks

- **Crescent Bay** — a bold breaking-wave crescent with a bridge straight; the signature circuit, with the Wave Hairpin, Palm Esses, Crescent Sweep, Lighthouse Bend and Bridge Approach.
- **Volcano Ring** — a ring around a volcano cone with an inner hairpin spiral: Ash Hairpin, Crater Climb, Cone Hairpin.
- **Crosswind Eight** — a figure-8 with a bridge crossover and the Crosswind Kink.

Every track has named corners, braking-point markers, a next-corner callout ("BRAKE 80m — Hairpin"), boost pads and oil slicks.

## Cars

Four cars with distinct silhouettes and handling:

- **Comet Dart** — open-wheel dart, top speed, twitchy.
- **Coral GT** — balanced GT coupe.
- **Dune Hauler** — chunky pickup, planted, slower.
- **Solar Prototype** — sleek prototype, best drift, fragile grip.

Each car has its own colour and shape, so all eight cars on the grid read clearly at a glance.

## Racing depth

- Corners reward braking early — braking-point markers and the corner callout tell you when.
- Drifting charges nitro; nitro pays off on the straights.
- Boost pads and oil slicks on every track.
- AI rubber-banding keeps the field close, and AI cars make mistakes (wide on hairpins) so overtakes happen.
- Drift smoke, persistent tyre marks, nitro flame and speed lines, sparks and screen shake on wall scrapes, position-change popups ("P5 → P3!"), best-lap banner, 3-2-1-GO start gantry, checkered flag on finish.
- Synthesised WebAudio engine, skid and nitro sounds — no audio files.

## Garage upgrades

Between championship races, pick 1 of 3 upgrades for your car: **+engine** (top speed), **+tyres** (grip), or **+aero** (cornering). Simple stat bumps, shown on screen.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network — plain HTML/CSS/vanilla JS canvas. Screenshots are reproducible renders of the game's own code: `node tools/shots.mjs` (headless Chromium + ffmpeg) captures the four `?shot=` scenes.

## Entry layout

- `main.ts` — entrypoint: copies `game/` + `screenshots/` to `MAKEFUN_OUTPUT_DIR` and writes `dossier.json` (Node 22 stdlib only).
- `game/` — the game: `index.html`, `style.css`, `src/*.js`.
- `screenshots/` — the four 1280×800 JPEG screenshots (cover first).
- `tools/shots.mjs` — screenshot runner.
- `serve.ts` — local static server.
- `METHODOLOGY.md` — design, what changed vs round 2, and verification.
- `LICENSE` — MIT.

## License

MIT — see [LICENSE](LICENSE).
