// tools/shots.mjs — take the 4 screenshots of Sunbreak Coast GP.
// Headless Chromium (no JS libs) + ffmpeg. Writes 1280x800 JPEGs,
// each <= 256 KiB, into screenshots/.
// Usage: node tools/shots.mjs [outDir]
// Assumes the game is served at http://localhost:8080 (node serve.ts).

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, stat, rename, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const run = promisify(execFile);
const CHROME = process.env.CHROME || (process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-linux/headless_shell');
const BASE = 'http://localhost:8080/index.html';
const SHOTS = [
  { mode: 'hero', file: '1-hero.jpg' },
  { mode: 'menu', file: '2-menu.jpg' },
  { mode: 'start', file: '3-start.jpg' },
  { mode: 'results', file: '4-results.jpg' },
];
const MAX_BYTES = 256 * 1024;

async function shotPng(mode, pngPath) {
  await run(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1280,800',
    '--virtual-time-budget=6000',
    `--screenshot=${pngPath}`,
    `${BASE}?shot=${mode}`,
  ]);
}

async function toJpeg(pngPath, jpgPath, quality) {
  await run('ffmpeg', [
    '-y', '-v', 'error',
    '-i', pngPath,
    '-vf', 'scale=1280:800',
    '-q:v', String(quality),
    jpgPath,
  ]);
}

async function main() {
  const outDir = resolve(process.argv[2] || join(process.cwd(), 'screenshots'));
  await mkdir(outDir, { recursive: true });
  const tmp = join(outDir, '.shots-tmp');
  await mkdir(tmp, { recursive: true });

  for (const s of SHOTS) {
    const png = join(tmp, s.mode + '.png');
    const jpg = join(outDir, s.file);
    await shotPng(s.mode, png);
    let q = 82;
    await toJpeg(png, jpg, q);
    let size = (await stat(jpg)).size;
    while (size > MAX_BYTES && q > 40) {
      q -= 8;
      await toJpeg(png, jpg, q);
      size = (await stat(jpg)).size;
    }
    const probe = await run('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height',
      '-of', 'csv=p=0', jpg,
    ]);
    console.log(`${s.file}: ${probe.stdout.trim()}  ${size} bytes  q=${q}${size > MAX_BYTES ? '  STILL OVER 256 KiB!' : ''}`);
    await unlink(png).catch(() => {});
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
