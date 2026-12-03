// Screenshot runner for Crimson Mesa GP (round 4).
// Serves game/ with node serve.ts, loads each deterministic ?shot= mode in the
// Playwright headless shell, captures 1280x800 PNGs, then converts them with
// ffmpeg to JPEG (quality 82 first, stepping down only if a file tops 256 KiB).
// Run from the entry root:  node tools/shots.mjs
// /opt/meta-chromium/chrome does NOT start in this VM; the headless shell below is the
// Chromium that works here.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
const outDir = join(root, 'screenshots');
const tmpDir = join(root, 'tools', '.shots-tmp');

const SHELL = join(
  process.env.HOME ?? '',
  '.cache/ms-playwright/chromium_headless_shell-1255/chrome-linux/headless_shell',
);
const PORT = Number(process.env.SHOTS_PORT ?? 8091);
const WIDTH = 1280;
const HEIGHT = 800;
const MAX_BYTES = 262144; // 256 KiB gate cap

// Name order is the judge's order: the hero (cover) sorts first.
const SHOTS = [
  { name: '01-hero.jpg', query: '?shot=hero' },
  { name: '02-menu.jpg', query: '?shot=menu' },
  { name: '03-start.jpg', query: '?shot=start' },
  { name: '04-results.jpg', query: '?shot=results' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: 'pipe', ...opts });
    let out = '';
    let err = '';
    child.stdout?.on('data', (d) => { out += d; });
    child.stderr?.on('data', (d) => { err += d; });
    child.on('error', (e) => resolve({ code: 1, out, err: String(e) }));
    child.on('close', (code) => resolve({ code: code ?? 1, out, err }));
  });
}

async function waitForServer(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  return false;
}

// Encode one PNG to JPEG, stepping the quality down (and, only as a last resort,
// shrinking the frame while keeping the short side >= 480) until it fits the cap.
async function encodeJpeg(pngPath, jpgPath) {
  const qualities = [3, 5, 7, 10, 14]; // ffmpeg -q:v: 3 ~= q82, higher = smaller
  const scales = [null, '1152:720', '1024:640'];
  for (const scale of scales) {
    for (const q of qualities) {
      const args = ['-y', '-i', pngPath];
      if (scale) args.push('-vf', `scale=${scale}`);
      args.push('-q:v', String(q), jpgPath);
      const r = await run('ffmpeg', args);
      if (r.code !== 0) throw new Error(`ffmpeg failed for ${jpgPath}: ${r.err.slice(-500)}`);
      const size = statSync(jpgPath).size;
      if (size <= MAX_BYTES) return { bytes: size, q, scale: scale ?? '1280x800' };
    }
  }
  throw new Error(`${jpgPath} still over ${MAX_BYTES} B after all re-encodes`);
}

async function main() {
  if (!existsSync(SHELL)) throw new Error(`headless shell missing: ${SHELL}`);
  if (!existsSync(join(root, 'serve.ts'))) throw new Error('serve.ts missing — Builder 1 has not written it yet');
  mkdirSync(outDir, { recursive: true });
  mkdirSync(tmpDir, { recursive: true });

  const server = spawn('node', ['serve.ts', '--port', String(PORT)], {
    cwd: root, stdio: 'pipe',
  });
  let serverErr = '';
  server.stderr?.on('data', (d) => { serverErr += d; });
  try {
    const up = await waitForServer(`http://127.0.0.1:${PORT}/`);
    if (!up) throw new Error(`serve.ts did not answer on :${PORT}: ${serverErr.slice(-500)}`);

    const report = [];
    for (const shot of SHOTS) {
      const png = join(tmpDir, `${shot.name}.png`);
      const jpg = join(outDir, shot.name);
      const url = `http://127.0.0.1:${PORT}/index.html${shot.query}`;
      const r = await run(SHELL, [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        `--window-size=${WIDTH},${HEIGHT}`,
        '--virtual-time-budget=6000',
        `--screenshot=${png}`,
        url,
      ]);
      if (r.code !== 0 || !existsSync(png)) {
        throw new Error(`headless shell failed for ${shot.query}: ${r.err.slice(-800)}`);
      }
      const enc = await encodeJpeg(png, jpg);
      report.push({ file: shot.name, bytes: enc.bytes, quality: enc.q, frame: enc.scale });
      console.log(`${shot.name}: ${enc.bytes} B (ffmpeg -q:v ${enc.q}, ${enc.scale})`);
    }
    console.log('shots done: ' + report.map((s) => `${s.file} ${s.bytes}B`).join(', '));
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch((e) => { console.error(e.message); process.exit(1); });
