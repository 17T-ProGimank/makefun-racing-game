import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

// Entry root: the directory this file lives in.
const ENTRY_ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const COPY_DIRS = ['game', 'screenshots'] as const;

/**
 * Recursively copy files from srcDir into destDir.
 * Files only, no symlinks. Entries are visited in sorted order so the
 * copy (and therefore the dossier) is deterministic across runs.
 */
function copyTree(srcDir: string, destDir: string): void {
  if (!fs.existsSync(srcDir)) {
    return;
  }
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const src = path.join(srcDir, entry.name);
    const dest = path.join(destDir, entry.name);
    if (entry.isSymbolicLink()) {
      continue;
    }
    if (entry.isDirectory()) {
      copyTree(src, dest);
    } else if (entry.isFile()) {
      const rel = path.relative(ENTRY_ROOT, src);
      if (rel.length > GAME_PATH_MAX_BYTES) {
        throw new DossierError(`game path too long: ${rel} (${rel.length} > ${GAME_PATH_MAX_BYTES})`);
      }
      fs.copyFileSync(src, dest);
    }
  }
}

function main(): void {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const dir of COPY_DIRS) {
    copyTree(path.join(ENTRY_ROOT, dir), path.join(OUT_DIR, dir));
  }

  // Sanity check on the entry point before handing off to the dossier builder.
  const indexHtml = path.join(OUT_DIR, 'game', 'index.html');
  if (fs.existsSync(indexHtml)) {
    const size = fs.statSync(indexHtml).size;
    if (size > INDEX_HTML_MAX_BYTES) {
      throw new DossierError(
        `game/index.html too large: ${size} bytes > ${INDEX_HTML_MAX_BYTES} bytes`,
      );
    }
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUT_DIR, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      process.stderr.write(`\nDossier refused:\n${err.message}\n`);
      process.exit(1);
    }
    throw err;
  }

  if (dossier.length > DOSSIER_MAX_BYTES) {
    process.stderr.write(
      `\nDossier refused:\ndossier is ${dossier.length} bytes, over the ${DOSSIER_MAX_BYTES} byte limit\n`,
    );
    process.exit(1);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'dossier.json'), dossier);
  process.stderr.write(
    `dossier written: ${dossier.length} bytes (${DOSSIER_MAX_IMAGES} images max, ${CAPS.screenshots.max} screenshots allowed)\n`,
  );
}

main();
