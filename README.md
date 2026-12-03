[![Make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Crimson Mesa GP

A bright, golden-hour desert-canyon arcade racer for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) bounty on make.fun. A lightning-bolt zigzag circuit cut through a mesa canyon at sunset — and a full-track overhead view, so the whole circuit, all eight cars, the lap counter, the speed readout and the checkered finish line are readable in a single screenshot.

Built with make.fun — [try it yourself](https://make.fun/r/m4psg5rh) (referral code `m4psg5rh`).

## How to play

Pick a track and a car, and race 3 laps against 7 AI rivals. Win races to score championship points; between cup races, spend a garage upgrade on your car.

- **Championship** — 3 races, one on each track, points 25/18/15/12/10/8/6/4, with a garage upgrade offered between races.
- **Single Race** — one 3-lap race on the track of your choice.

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
| Mouse | Menus, track/car select, garage upgrades |

## Tracks

- **Crimson Mesa GP** — the hero track: a lightning-bolt zigzag through a desert canyon, with Ember Descent, Mesa Chicane, Serpent Switchback and Bolt Hairpin.
- **Alpine Lake GP** — a lakeside switchback "Z" with a hairpin: Lake Hairpin, Switchback Z, Pine Esses.
- **Sunset Coast GP** — a serpentine coast road at sunset: Serpent Coast, Cliff Hairpin, Tide Turn.

Every track has named corners painted on the asphalt, braking-point markers, a next-corner callout ("BRAKE 80m — Serpent Switchback"), boost pads and oil slicks.

## Cars

Four cars with distinct silhouettes and handling:

- **Ember Dart** — open-wheel dart, top speed, twitchy.
- **Mesa GT** — balanced GT coupe.
- **Canyon Hauler** — chunky pickup, planted, forgiving.
- **Solstice Proto** — sleek prototype, best drift, loose rear.

Each car has its own colour and shape, so all eight cars on the grid read clearly at a glance.

## Racing depth

- Corners reward braking early — braking-point markers and the corner callout tell you when.
- Drifting charges nitro; nitro pays off on the straights.
- **Slipstream**: tuck behind a rival to charge boost — a "SLIPSTREAM!" indicator lights up on the HUD.
- Boost pads and oil slicks on every track.
- AI rubber-banding keeps the field close, and AI cars make mistakes (brake late, run wide) so overtakes happen.
- Drift smoke, nitro flame, position tags, best-lap banner, 3-2-1-GO start gantry, checkered flag on finish.
- Synthesised WebAudio engine, skid and nitro sounds — no audio files.

## Garage upgrades

Between championship races, pick 1 of 3 upgrades for your car: **+engine** (top speed), **+tyres** (grip), or **+aero** (cornering). Simple stat bumps, shown on screen.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network — plain HTML/CSS/vanilla JS canvas. Screenshots are reproducible renders of the game's own code: deterministic `?shot=` modes (hero / menu / start / results).

## Entry layout

- `main.ts` — entrypoint: copies `game/` + `screenshots/` to `MAKEFUN_OUTPUT_DIR` and writes `dossier.json` (Node 22 stdlib only).
- `game/` — the game: `index.html`, `src/*.js`.
- `screenshots/` — the four 1280×800 JPEG screenshots (cover first).
- `serve.ts` — local static server.
- `METHODOLOGY.md` — design, what changed vs round 3, and verification.
- `LICENSE` — MIT.

## License

MIT — see [LICENSE](LICENSE).
