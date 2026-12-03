# Sunbreak Coast GP — Methodology

## The game

Sunbreak Coast GP is a bright, sunlit 2D arcade racer (HTML5 canvas, vanilla
JavaScript, no libraries, no network). You race 3 laps against 7 AI rivals on
one of 3 tracks, in Championship (3-race cup), Single Race, or Time Trial
mode. The default view is a full-track overhead: the entire circuit fits on
screen, cars are drawn large, and the HUD — LAP 2/3, position P3/8, speed in
km/h, race time, best lap, live 8-row standings with gaps, nitro meter and a
next-corner callout — sits off the road so nothing is hidden.

- **Tracks:** Crescent Bay (breaking-wave crescent, bridge straight), Volcano
  Ring (ring with inner hairpin spiral around a volcano cone), Crosswind Eight
  (figure-8 with a bridge crossover). Every track has named corners,
  braking-point markers, boost pads and oil slicks.
- **Cars:** Comet Dart (open-wheel, top speed, twitchy), Coral GT (balanced),
  Dune Hauler (chunky pickup, planted, slow), Solar Prototype (sleek
  prototype, best drift, fragile grip). Each has a distinct silhouette and
  colour.
- **Systems:** drift charges nitro, nitro pays on straights, braking-point
  markers + corner callouts reward braking early, AI rubber-banding keeps
  the field close, AI cars make mistakes wide on hairpins so overtakes
  happen. Championship points are 25/18/15/12/10/8/6/4; between cup races
  the garage offers 1 of 3 upgrades (+engine / +tyres / +aero).
- **Feel:** drift smoke, persistent tyre marks, nitro flame + speed lines,
  sparks + screen shake on wall scrapes, position-change popups, best-lap
  banner, 3-2-1-GO gantry, checkered flag, WebAudio synth engine/skid/nitro
  (no audio files).

## What changed vs round 2

Round 2 ("Tidebreak Night GP") ranked 590/5,516 (score 571723), outside the
paid top 50; round 1 was 1,022/4,221 (577212). Reviewing round 2's own hero
screenshot showed the problem: a dark night harbour, zoomed follow-cam — the
track was a thin dark ribbon whose shape was not recognisable from one
screenshot, most of the frame was empty dark water, the finish line was
invisible, the cars were small, and the speed did not read.

Round 3 is a deliberate contrast, built around the judge's first criterion
(a track you can recognise from one screenshot, a car on it, a lap counter,
a speed readout, a finish line that means something):

- **Bright full-track daytime view** instead of dark zoomed night harbour —
  turquoise sea, white sand, sun-bleached asphalt, saturated colours that pop
  on the judge's contact sheet.
- **Whole-track cover shot:** the entire Crescent Bay circuit fits in frame,
  cars drawn big, the checkered start/finish line spanning the full track
  width with its gantry and 3-2-1-GO lights visible.
- **Garage upgrades** between championship races (+engine / +tyres / +aero).
- **4 distinct-silhouette cars** (open-wheel dart, GT coupe, chunky pickup,
  sleek prototype) instead of same-shape colour swaps.
- **Named corners + braking-point markers + next-corner callout** so the
  racing line reads in a still frame.

## Design sources

The competition is blind (only ranks 51–100 are visible), so the design
pattern comes from the neighbours around round 2's rank 590: "APEX DRIFT —
6 Cars, 3 Tracks, 3-Lap Championship", "SWITCHBACK SUMMIT GP — alpine
pseudo-3D, 3 circuits, 8 racers", and especially rank 591 "CINDER PEAK GP —
drift the figure-8 crossover, nitro pays on the straight: 3 tracks, 4 cars,
8-car fields, 3-race cup, garage upgrades". The shared pattern across
neighbours — 3 tracks, 4–8 cars, 3-lap championship/cup, drift/nitro,
garage upgrades, named corners — is the design that was copied; all code in
this entry is written fresh for this game, no neighbour or earlier-round code
was reused.

## File layout

```
main.ts                  entrypoint (Node 22 stdlib only): copies game/ +
                         screenshots/ to MAKEFUN_OUTPUT_DIR, writes
                         /output/dossier.json via buildDossier
game/index.html          page shell, loads src/main.js as a module
game/style.css           page + HUD styling
game/src/main.js         boot, game loop, screen state machine
game/src/tracks.js       the 3 track definitions (centreline, widths,
                         corners, pads, slicks)
game/src/cars.js         the 4 car classes (silhouette, stats, colours)
game/src/physics.js      car movement, track-edge collision, lap/checkpoints
game/src/ai.js           rival AI (racing line, rubber-band, mistakes)
game/src/render.js       canvas drawing: track, cars, smoke, sparks,
                         tyre marks, gantry
game/src/hud.js          HUD + menus + results drawing
game/src/audio.js        WebAudio synth (engine, skid, nitro, beeps)
game/src/championship.js cup points, standings, garage upgrades
game/src/shots.js        deterministic ?shot= scene modes for screenshots
serve.ts                 local static server (node serve.ts → :8080)
tools/shots.mjs          screenshot runner (headless Chromium + ffmpeg)
screenshots/             1-hero.jpg, 2-menu.jpg, 3-start.jpg, 4-results.jpg
vendor/makefun-game.ts   kit copy, unchanged
```

## Screenshots

Four 1280×800 JPEGs, each ≤256 KiB, real renders of this game's own code
via deterministic `?shot=` modes in `game/src/shots.js` (fixed scenes,
frozen frames — reproducible, not hand-staged):

1. `1-hero.jpg` — cover: mid-race on Crescent Bay, LAP 2/3, the field
   bunched at the Wave Hairpin with drift smoke, finish line + gantry in
   frame, big HUD.
2. `2-menu.jpg` — main menu + car select, 4 distinct car silhouettes.
3. `3-start.jpg` — race start on Volcano Ring, light gantry at 3-2-1-GO,
   8 cars on the grid.
4. `4-results.jpg` — championship results / podium, points table visible.

`tools/shots.mjs` takes them with the Playwright headless shell at
`~/.cache/ms-playwright/chromium_headless_shell-1255/chrome-linux/headless_shell`
(`--headless=new --window-size=1280,800 --virtual-time-budget=6000`), then
ffmpeg to JPEG q82, re-encoding lower if a shot exceeds 256 KiB. Note:
`/opt/meta-chromium/chrome` fails to start in this VM, so the Playwright
headless shell is the working Chromium here.

## Verification

- `main.ts` run twice into separate output dirs with `MAKEFUN_OUTPUT_DIR`
  set (3 Dec 2026 ~16:58 WITA): `diff -r out1 out2` — byte-identical.
  Dossier 363,849 bytes; output holds `game/` + `screenshots/` +
  `dossier.json` (cover + 4 images, all image/jpeg).
- Screenshots read back and visually checked: the hero shows the whole
  Crescent Bay track, 8 cars bunched at the Wave Hairpin, LAP 2/3, P3/8,
  163 km/h, standings, and the finish line + gantry in one frame; the menu
  shows 4 distinct car silhouettes with stat bars; the results shot shows
  the podium and the 8-row points table (25/18/15/12/10/8/6/4). All four
  are 1280×800 and ≤256 KiB: 1-hero 53,611 B; 2-menu 56,121 B;
  3-start 49,816 B; 4-results 44,435 B.
- Game served with `node serve.ts` and loaded in the Playwright headless
  shell: index.html HTTP 200, canvas present, zero console errors.
- Kit check (`node <kit>/cli/makefun.mjs check --kit <kit> --repo <entry>
  --worktree`, 3 Dec 2026 ~16:59 WITA, on the clean tree): **4 passed,
  1 failed, 15 skipped, 5 checked at submission**. Passed:
  competition_open, snapshot (24 files, 367,674 bytes), license_osi (MIT),
  entrypoint (node22). The single
  failure is transcripts_present — expected, no bundle exists yet at build
  time; the coordinator bundles transcripts before submit. All other
  transcript checks skip for the same reason; the 5 at-submission checks
  (repo_public, repo_owner, repo_created_after_open, commit_in_repo,
  duplicate_snapshot) are for submit time. No Builder 1 file needed a fix.
  Note: the kit CLI in this copy (0eccad1691c7) is not the latest served
  (ca3d5616abaa) at the same kit level 94 — a CLI-only rebuild; no action
  taken.
