[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/17T-ProGimank/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Tidebreak Night GP

A top-down 2D canvas racer set on a rain-soaked night harbor, built for the [make.fun best-racing-game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Six cars race three laps under amber dock lights while monsoon rain streaks across the track. Pick a car class, learn each corner from the on-screen coaching box, drift through the wet hairpins to charge your boost, and mind the oil slicks glistening on the asphalt.

Referral code: `m4psg5rh` — https://make.fun/r/m4psg5rh

## How to play

Open `game/index.html` directly in a browser, or serve the `game/` folder with a static server (for example `node serve.ts`, then visit http://localhost:8080).

## Controls

- **W / ↑** — accelerate
- **S / ↓** — brake / reverse
- **A / D or ← / →** — steer
- **SPACE** — handbrake / drift (drifting charges your boost meter)
- **R** — restart the race
- **P** — pause
- **M** — mute / unmute
- **Mouse** — click through menus, track and car selection

## The race

- **3 laps, 6 cars** — you plus five AI rivals.
- **3 tracks** — Harbor Loop, Monsoon Causeway, and Lantern Alley, each with its own layout, rain intensity, and corner rhythm.
- **3 car classes** — Squall GT (balanced), Breakwater (heavy, planted, hard to unsettle), and Typhoon R (light, twitchy, fastest on a clean line).
- **Zoomed-in follow camera** — the view tracks your car closely, so braking points and corner entries matter.
- **Corner-coaching box** — a live hint panel calls out the next corner: how sharp it is, when to brake, and which line to take.
- **Drift-boost** — hold a slide through a corner to fill the boost meter, then spend it on the straights.
- **Boost pads** — glowing strips on the track give a burst of speed.
- **Oil slicks** — dark patches that break traction; hit one mid-corner and you'll be fighting the wheel.

The HUD shows live standings, lap and position, a minimap of the whole circuit, and your boost meter, so you always know where the fight is.

## Sound

Engine hum, rain, and skid effects are generated with the Web Audio API — no audio files needed. Press **M** to mute.
