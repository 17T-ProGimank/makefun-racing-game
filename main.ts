// Sunbreak Coast GP — make.fun entrypoint (Node 22, standard library only).
//
// Copies this entry's game/ and screenshots/ into MAKEFUN_OUTPUT_DIR
// (default /output) and writes /output/dossier.json with the vendored
// make.fun library. Deterministic: two runs from the same tree produce
// byte-identical output (same files, same canonical dossier bytes).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Start from a clean output directory so a stale file from an earlier
// run can never leak into the entry or break byte-identical reruns.
// Clear the contents without removing `out` itself: the grader hands
// us /output as a writable directory under a read-only `/`, so
// deleting /output itself fails with EACCES.
mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

const gameSrc = join(here, 'game');
const shotsSrc = join(here, 'screenshots');
if (!existsSync(gameSrc)) {
  console.error('main.ts: game/ is missing beside main.ts');
  process.exitCode = 1;
} else if (!existsSync(shotsSrc)) {
  console.error('main.ts: screenshots/ is missing beside main.ts');
  process.exitCode = 1;
} else {
  cpSync(gameSrc, join(out, 'game'), { recursive: true });
  cpSync(shotsSrc, join(out, 'screenshots'), { recursive: true });

  // The scorer's own caps (kit gate.json): the text cap shapes the
  // dossier bytes; the rest refuse an entry the scorer would refuse —
  // more than 4 screenshots or one over 256 KiB, more than 993 files
  // in game/ or 48 MiB of game files in all, or a game/ path over
  // 1000 bytes.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`Sunbreak Coast GP entry written to ${out}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
