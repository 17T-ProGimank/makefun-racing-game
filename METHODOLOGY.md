# Tidebreak Night GP — Methodology

## Game

**Tidebreak Night GP** (site/entry display name: "Amber Wake") is a top-down 2D
canvas racer for the make.fun best-racing-game bounty. The theme is a night
harbor in monsoon rain: teal and navy water and asphalt under amber dock
lights, rain streaking the track, six cars racing three laps. There are three
tracks (Harbor Loop, Monsoon Causeway, Lantern Alley) and three car classes
(Squall GT, Breakwater, Typhoon R). The race is driven by a zoomed-in follow
camera, a dense HUD (live standings, lap/position, minimap, boost meter), a
corner-coaching box that calls out the next corner, drift-to-charge boost,
boost pads, and oil slicks. Sound is synthesized with the Web Audio API
(engine, rain, skids); no audio files are shipped.

## What changed vs round 1

Round 1 was a full-track, tiny-car top-down view with a thin HUD — the whole
circuit fit on screen at once, so corners never demanded a braking point and
the race felt distant. Round 2 changes the feel of the game:

- **Zoomed-in follow camera** instead of the whole track on screen; the
  camera tracks the player's car closely, so corner entries and braking
  points matter.
- **Dense HUD**: live standings, lap and position, a circuit minimap, and a
  boost meter, replacing the thin round-1 HUD.
- **Corner-coaching box**: a live hint panel that names the next corner, its
  sharpness, and the braking point / line to take.
- **3 tracks / 3 car classes / 6 cars** (round 1 had fewer choices and a
  smaller field).
- **Night-harbor rain theme**: teal/navy palette with amber lights and
  monsoon rain, replacing round 1's flatter daytime look.
- Drift-boost, boost pads, and oil slicks are kept and tuned around the
  closer camera.

## Design sources

The design follows the leader pattern observed on the round-1 leaderboard:
zoomed-in camera plus corner coaching is what the strongest entries share.
The *design* was copied from that pattern; all code in this entry was written
fresh for round 2 — no leader code, no round-1 code, and no kit starter game
code was reused.

## File layout

- `main.ts` — entrypoint: copies `game/` and `screenshots/` into
  `MAKEFUN_OUTPUT_DIR` (default `/output`) and builds `dossier.json` via the
  vendor `buildDossier` helper. Node 22, stdlib only, deterministic output.
- `game/index.html` — page shell that loads the game.
- `game/game.js` — the whole game: rendering, physics, AI, camera, HUD,
  menus, tracks, car classes, audio.
- `game/style.css` — page and HUD styling.
- `screenshots/1-hero.jpg` — hero shot: race action on Harbor Loop.
- `screenshots/2-menu.jpg` — main menu / car and track selection.
- `screenshots/3-tracks.jpg` — track select view.
- `screenshots/4-results.jpg` — results screen after a race.
- `tools/shots.mjs` — takes the four screenshots with headless Chromium and
  ffmpeg (see below).
- `serve.ts` — local static server for testing (`node serve.ts`,
  http://localhost:8080).
- `README.md` — entry description, controls, and referral code.
- `LICENSE` — MIT license.
- `.makefun/owner.json` — owner wallet for the submission.
- `METHODOLOGY.md` — this note.
- `vendor/makefun-game.ts` — make.fun dossier builder (placed by the
  coordinator; not written by this builder).

## Screenshots

Run `node tools/shots.mjs` from the entry directory. It starts a temporary
static server for `game/`, loads `index.html?shot=<name>` in headless Chromium
at 1280x800 with a 6-second virtual-time budget, waits ~1.5 s for the scene to
settle, then converts each PNG to JPEG with ffmpeg at quality ~82
(`-q:v 3`), re-encoding lower if a shot exceeds 256 KiB. The four `?shot=`
modes render the hero race, menu, track select, and results screens
deterministically.

## Verification

- `main.ts` was syntax-checked with Node's type-stripping parser; it is not
  run here because `vendor/makefun-game.ts` is placed by the coordinator.
- Screenshots were checked to be JPEG, 1280x800, and each at most 256 KiB.
- The kit check and full dossier build are run by the coordinator.

## Verification fixes (coordinator, 3 Dec ~10:45 WITA)
- Fixed `NAVY is not defined` crash in main.js menu branch (menu/tracks shots were blank).
- Fixed stat-bar divisors in hud.js (accel/grip/drift are 0–100, were divided by 20/1.2) and a textAlign leak from statBar that pushed the SELECTED label out of its card; shortened car descriptions to fit.
- Fixed PAR display (par stored as string, fmtTime expects seconds — now numeric: Harbor 67.81, Causeway 67.12, Lantern 64.31).
- Reshaped Causeway (long thin loop with S-wiggle) and Lantern (compact loop with deep hairpin notch) so the three track previews are visibly distinct; moved one Harbor oil slick onto the road.
- Headless AI simulation: all 6 cars finish 3 laps on all 3 tracks (times 63–73 s, near par).
- main.ts run twice: outputs byte-identical. Kit check: 4 passed, 1 failed (transcripts_present — parent bundles), 5 at-submission checks pending parent upload/submit.
