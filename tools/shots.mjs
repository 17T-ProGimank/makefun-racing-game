import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

// Takes the 4 screenshots for the entry using headless Chromium and ffmpeg.
// Usage: `node tools/shots.mjs` from the entry dir.
// Outputs JPEGs into screenshots/ (each <= 256 KiB).

const ENTRY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = path.join(ENTRY_ROOT, 'game');
const SHOTS_DIR = path.join(ENTRY_ROOT, 'screenshots');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tidebreak-shots-'));

const CHROMIUM =
  path.join(os.homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-linux/headless_shell');

const SHOTS = [
  { name: '1-hero.jpg', query: '?shot=hero' },
  { name: '2-menu.jpg', query: '?shot=menu' },
  { name: '3-tracks.jpg', query: '?shot=tracks' },
  { name: '4-results.jpg', query: '?shot=results' },
];

const MAX_BYTES = 262144;
const WIDTH = 1280;
const HEIGHT = 800;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

function serveGame() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const filePath = path.normalize(path.join(GAME_DIR, pathname));
    if (!filePath.startsWith(GAME_DIR + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'content-type': CONTENT_TYPES[ext] ?? 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
    server.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function runChromium(url, pngPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(CHROMIUM, [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      `--window-size=${WIDTH},${HEIGHT}`,
      `--screenshot=${pngPath}`,
      '--virtual-time-budget=6000',
      url,
    ], { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`headless_shell exited with code ${code}`));
    });
  });
}

async function encodeJpeg(pngPath, jpgPath, quality) {
  // ffmpeg -q:v scale: 2 ~= quality 90, 3 ~= 82, 5 ~= 70, 7 ~= 55.
  await execFileAsync('ffmpeg', ['-y', '-i', pngPath, '-q:v', String(quality), jpgPath]);
  return fs.statSync(jpgPath).size;
}

async function takeShot(serverPort, shot) {
  const pngPath = path.join(TMP_DIR, `${shot.name}.png`);
  const jpgPath = path.join(SHOTS_DIR, shot.name);
  const url = `http://127.0.0.1:${serverPort}/index.html${shot.query}`;
  await runChromium(url, pngPath);
  // Let the scene settle (animations / rain / camera) before the capture is used.
  await sleep(1500);
  if (!fs.existsSync(pngPath)) {
    throw new Error(`no screenshot produced for ${shot.name}`);
  }
  // Start at quality ~82 (ffmpeg -q:v 3) and step down until under the cap.
  let quality = 3;
  let size = await encodeJpeg(pngPath, jpgPath, quality);
  while (size > MAX_BYTES && quality < 10) {
    quality += 2;
    size = await encodeJpeg(pngPath, jpgPath, quality);
  }
  if (size > MAX_BYTES) {
    throw new Error(`${shot.name} still ${size} bytes after lowest quality re-encode`);
  }
  process.stdout.write(`${shot.name}: ${size} bytes (ffmpeg -q:v ${quality})\n`);
  return size;
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const { server, port } = await serveGame();
  try {
    for (const shot of SHOTS) {
      await takeShot(port, shot);
    }
  } finally {
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
  process.stdout.write('All 4 screenshots written to screenshots/\n');
}

main().catch((err) => {
  process.stderr.write(`shots failed: ${err.message}\n`);
  process.exit(1);
});
