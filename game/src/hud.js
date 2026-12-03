// hud.js — HUD, menus, results and garage screens for Sunbreak Coast GP.
// Everything is drawn on the canvas so screenshots capture it exactly.
// Every screen function returns the clickable buttons it drew:
// [{id, x, y, w, h, label}] — main.js dispatches clicks by id.

import { drawCar, drawTrackMini, roundRect } from './render.js';
import { statBars } from './cars.js';
import { formatTime, KMH_PER_UNIT } from './physics.js';

const W = 1280, H = 800;
const TOP = 64;          // top bar height
const LEFT_W = 196;      // left standings column width

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(8,18,34,' + (alpha == null ? 0.78 : alpha) + ')';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function button(ctx, b, hover) {
  ctx.fillStyle = hover ? '#ffb703' : '#ffffff';
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.fillStyle = hover ? '#111111' : '#0a1a2e';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

function bigButton(ctx, list, id, x, y, w, h, label, hoverId) {
  const b = { id, x, y, w, h, label };
  button(ctx, b, hoverId === id);
  list.push(b);
  return b;
}

function titleBlock(ctx, title, sub) {
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 64px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial';
  ctx.fillText(sub, W / 2, 152);
}

// ---------- race HUD ----------

export function drawHUD(ctx, race, hoverId) {
  const btns = [];
  const player = race.player;
  const sorted = [...race.cars].sort((a, b) => a.position - b.position);

  // Top bar.
  ctx.fillStyle = 'rgba(8,18,34,0.85)';
  ctx.fillRect(0, 0, W, TOP);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SUNBREAK COAST GP', 16, 28);
  ctx.fillStyle = '#bfe9ff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText(race.track.name.toUpperCase() + '  •  ' + race.modeLabel, 16, 50);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial';
  const lapText = player.finished ? 'FINISH' : 'LAP ' + Math.min(player.lap, race.laps) + '/' + race.laps;
  ctx.fillText(lapText, 560, 42);
  ctx.fillStyle = player.position <= 3 ? '#2ee66b' : '#ffffff';
  ctx.font = 'bold 34px Arial';
  ctx.fillText('P' + player.position + '/' + race.cars.length, 730, 42);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 40px Arial';
  ctx.fillText(Math.round(Math.abs(player.speed) * KMH_PER_UNIT) + ' km/h', 1110, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('TIME ' + formatTime(race.raceTime), 1264, 26);
  ctx.fillText('BEST ' + formatTime(player.bestLap), 1264, 48);

  // Left column: standings.
  panel(ctx, 8, TOP + 8, LEFT_W - 16, 330);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('STANDINGS', 22, TOP + 32);
  const leader = sorted[0];
  sorted.forEach((c, i) => {
    const y = TOP + 58 + i * 33;
    if (c.isPlayer) {
      ctx.fillStyle = 'rgba(255,183,3,0.25)';
      roundRect(ctx, 14, y - 15, LEFT_W - 28, 28, 6);
      ctx.fill();
    }
    ctx.fillStyle = c.car.color;
    ctx.fillRect(22, y - 10, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial';
    ctx.fillText('P' + (i + 1), 42, y + 2);
    ctx.fillText(c.name, 78, y + 2);
    ctx.textAlign = 'right';
    const gap = c === leader ? 'LEADER' : '+' + ((leader.totalProgress - c.totalProgress) / 220).toFixed(1) + 's';
    ctx.fillStyle = c === leader ? '#2ee66b' : '#cfe8ff';
    ctx.font = '15px Arial';
    ctx.fillText(gap, 178, y + 2);
    ctx.textAlign = 'left';
  });

  // Nitro meter.
  const ny = TOP + 356;
  panel(ctx, 8, ny, LEFT_W - 16, 86);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 16px Arial';
  ctx.fillText('NITRO  [SHIFT]', 22, ny + 24);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, 22, ny + 36, LEFT_W - 44, 16, 8);
  ctx.fill();
  const nf = player.nitro / 100;
  ctx.fillStyle = player.nitroActive ? '#ff9f0a' : '#00e5ff';
  if (nf > 0.02) {
    roundRect(ctx, 22, ny + 36, (LEFT_W - 44) * nf, 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '13px Arial';
  ctx.fillText(player.nitroActive ? 'NITRO FIRING!' : 'Drift [SPACE] to charge', 22, ny + 72);

  // Next corner callout.
  const cy = ny + 98;
  panel(ctx, 8, cy, LEFT_W - 16, 92);
  const nc = nextCorner(race);
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 16px Arial';
  ctx.fillText('NEXT CORNER', 22, cy + 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Arial';
  ctx.fillText(nc.name, 22, cy + 50);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '15px Arial';
  const sev = '●'.repeat(nc.severity) + '○'.repeat(3 - nc.severity);
  ctx.fillText(Math.round(nc.dist) + 'm  ' + sev + (nc.dist < 120 ? '  BRAKE!' : ''), 22, cy + 74);

  // Controls reminder, bottom of the column.
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '13px Arial';
  ctx.fillText('WASD drive • SPACE drift', 22, H - 56);
  ctx.fillText('SHIFT nitro • P pause', 22, H - 38);
  ctx.fillText('R restart • M mute • C cam', 22, H - 20);

  // Pop-up messages (position changes, best lap, boost).
  let my = TOP + 90;
  for (const m of race.messages) {
    const age = race.raceTime - m.t;
    const alpha = age < m.life - 0.5 ? 1 : Math.max(0, (m.life - age) / 0.5);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 34px Arial';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(m.text).width;
    panel(ctx, W / 2 - tw / 2 - 24, my - 34, tw + 48, m.sub ? 84 : 52, 0.82);
    ctx.fillStyle = m.color || '#ffffff';
    ctx.fillText(m.text, W / 2, my + 2);
    if (m.sub) {
      ctx.font = 'bold 16px Arial';
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText(m.sub, W / 2, my + 30);
    }
    ctx.globalAlpha = 1;
    my += m.sub ? 96 : 62;
  }

  // Countdown overlay: dark panel so the number reads over any track.
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdownT);
    const label = n > 0 ? String(n) : 'GO!';
    ctx.fillStyle = 'rgba(8,18,34,0.55)';
    roundRect(ctx, W / 2 - 190, H / 2 - 110, 380, 260, 20);
    ctx.fill();
    ctx.font = 'bold 150px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = n > 0 ? '#ff3b30' : '#2ee66b';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 10;
    ctx.strokeText(label, W / 2, H / 2 + 40);
    ctx.fillText(label, W / 2, H / 2 + 40);
    ctx.font = 'bold 24px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('GET READY — W / ↑ TO ACCELERATE', W / 2, H / 2 + 100);
  }

  // Pause button (mouse users).
  bigButton(ctx, btns, 'pause', W - 120, H - 52, 104, 38, 'II PAUSE', hoverId);
  return btns;
}

function nextCorner(race) {
  const frac = race.player.along / race.track.total;
  let best = null;
  for (const c of race.track.corners) {
    let d = (c.at - frac + 1) % 1;
    if (d < 0.02) d += 1;
    if (!best || d < best.d) best = { ...c, d };
  }
  return { name: best.name, dist: best.d * race.track.total * 0.9, severity: best.severity };
}

// ---------- menus ----------

function menuBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d8aa5');
  g.addColorStop(0.55, '#1fb6c9');
  g.addColorStop(1, '#f2d9a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.arc((i * 211) % W, (i * 131) % 300 + 40, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMenu(ctx, hoverId) {
  const btns = [];
  menuBackdrop(ctx);
  titleBlock(ctx, 'SUNBREAK COAST GP', '3 tracks  •  4 cars  •  8-car field  •  3-lap championship cup');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Bright daytime racing on the coast — drift to charge nitro,', W / 2, 190);
  ctx.fillText('brake early for the hairpins, and take the cup home.', W / 2, 216);
  bigButton(ctx, btns, 'mode-champ', W / 2 - 220, 260, 440, 62, 'CHAMPIONSHIP  (3 races)', hoverId);
  bigButton(ctx, btns, 'mode-single', W / 2 - 220, 336, 440, 62, 'SINGLE RACE', hoverId);
  bigButton(ctx, btns, 'mode-tt', W / 2 - 220, 412, 440, 62, 'TIME TRIAL', hoverId);
  ctx.fillStyle = 'rgba(8,18,34,0.8)';
  roundRect(ctx, W / 2 - 330, 508, 660, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Arial';
  ctx.fillText('W/↑ accelerate   S/↓ brake   A/D steer   SPACE drift   SHIFT nitro', W / 2, 532);
  ctx.fillText('R restart   P pause   M mute   C camera   Mouse for menus', W / 2, 556);
  ctx.fillStyle = '#0a1a2e';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('An original game — no real tracks, cars or brands.', W / 2, H - 24);
  return btns;
}

export function drawCarSelect(ctx, cars, selected, hoverId) {
  const btns = [];
  menuBackdrop(ctx);
  titleBlock(ctx, 'PICK YOUR CAR', 'Four silhouettes, four ways to win');
  const cw = 292, ch = 430, gap = 16;
  const x0 = (W - (cw * 4 + gap * 3)) / 2;
  const y0 = 190;
  cars.forEach((car, i) => {
    const x = x0 + i * (cw + gap);
    const sel = selected === i;
    ctx.fillStyle = sel ? 'rgba(255,183,3,0.95)' : 'rgba(8,18,34,0.85)';
    roundRect(ctx, x, y0, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    // Big car, pointing up.
    const fake = { x: 0, y: 0, angle: -Math.PI / 2, stats: car, car, position: i + 1, isPlayer: false, nitroActive: false };
    drawCar(ctx, { scale: 2.6, ox: x + cw / 2, oy: y0 + 130 }, fake, {});
    const ink = sel ? '#0a1a2e' : '#ffffff';
    const inkSoft = sel ? '#4a3600' : '#cfe8ff';
    const inkTag = sel ? '#7a5200' : '#ffb703';
    const barTrack = sel ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.25)';
    ctx.fillStyle = ink;
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(car.name, x + cw / 2, y0 + 218);
    ctx.fillStyle = inkTag;
    ctx.font = 'bold 15px Arial';
    ctx.fillText(car.tag.toUpperCase(), x + cw / 2, y0 + 242);
    ctx.fillStyle = inkSoft;
    ctx.font = '14px Arial';
    wrapText(ctx, car.desc, x + cw / 2, y0 + 268, cw - 36, 18);
    // Stat bars.
    let by = y0 + 312;
    for (const bar of statBars(car)) {
      ctx.fillStyle = inkSoft;
      ctx.font = 'bold 12px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(bar.label, x + 22, by);
      ctx.fillStyle = barTrack;
      roundRect(ctx, x + 110, by - 10, cw - 132, 10, 5);
      ctx.fill();
      ctx.fillStyle = car.color;
      roundRect(ctx, x + 110, by - 10, Math.max(4, (cw - 132) * Math.min(1, Math.max(0.05, bar.value))), 10, 5);
      ctx.fill();
      by += 19;
    }
    bigButton(ctx, btns, 'car-' + i, x + 22, y0 + ch - 52, cw - 44, 38, sel ? 'SELECTED ✓' : 'SELECT', hoverId);
  });
  bigButton(ctx, btns, 'back-menu', 24, H - 64, 160, 44, '← BACK', hoverId);
  return btns;
}

export function drawTrackSelect(ctx, tracks, selected, hoverId) {
  const btns = [];
  menuBackdrop(ctx);
  titleBlock(ctx, 'PICK YOUR TRACK', 'Three shapes you can recognise at a glance');
  const cw = 380, ch = 400, gap = 20;
  const x0 = (W - (cw * 3 + gap * 2)) / 2;
  const y0 = 200;
  tracks.forEach((track, i) => {
    const x = x0 + i * (cw + gap);
    const sel = selected === i;
    ctx.fillStyle = sel ? 'rgba(255,183,3,0.95)' : 'rgba(8,18,34,0.85)';
    roundRect(ctx, x, y0, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    drawTrackMini(ctx, track, x + 20, y0 + 16, cw - 40, 210);
    const ink = sel ? '#0a1a2e' : '#ffffff';
    const inkSoft = sel ? '#4a3600' : '#cfe8ff';
    const inkTag = sel ? '#7a5200' : '#ffb703';
    ctx.fillStyle = ink;
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(track.name, x + cw / 2, y0 + 268);
    ctx.fillStyle = inkTag;
    ctx.font = 'bold 15px Arial';
    ctx.fillText(track.def.lengthLabel + '  •  ' + track.def.cornersLabel, x + cw / 2, y0 + 294);
    ctx.fillStyle = inkSoft;
    ctx.font = '14px Arial';
    wrapText(ctx, track.subtitle, x + cw / 2, y0 + 320, cw - 40, 18);
    bigButton(ctx, btns, 'track-' + i, x + 22, y0 + ch - 52, cw - 44, 38, sel ? 'SELECTED ✓' : 'SELECT', hoverId);
  });
  bigButton(ctx, btns, 'back-cars', 24, H - 64, 160, 44, '← BACK', hoverId);
  bigButton(ctx, btns, 'start-race', W - 224, H - 64, 200, 44, 'START RACE →', hoverId);
  return btns;
}

// ---------- results / garage / pause ----------

export function drawResults(ctx, data, hoverId) {
  const btns = [];
  menuBackdrop(ctx);
  const champ = data.mode === 'champ';
  titleBlock(ctx, data.title, data.subtitle);
  const tableX = W / 2 - 330, tableY = 372, rowH = 32;
  // Podium: top 3 big.
  const top3 = data.order.slice(0, 3);
  const heights = [170, 135, 110];
  const px = [W / 2 - 150, W / 2 - 310, W / 2 + 10];
  top3.forEach((c, i) => {
    const x = px[i], y = 350 - heights[i];
    ctx.fillStyle = ['#ffd60a', '#d7d7d7', '#cd7f32'][i];
    ctx.fillRect(x, y, 140, heights[i]);
    ctx.fillStyle = '#0a1a2e';
    ctx.font = 'bold 30px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x + 70, y + 40);
    ctx.font = 'bold 17px Arial';
    ctx.fillText(c.name, x + 70, y + 68);
    ctx.font = '15px Arial';
    ctx.fillText(c.carName, x + 70, y + 90);
  });
  // Full table.
  ctx.fillStyle = 'rgba(8,18,34,0.88)';
  roundRect(ctx, tableX, tableY, 660, rowH * 8 + 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffb703';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('POS', tableX + 18, tableY + 28);
  ctx.fillText('DRIVER', tableX + 90, tableY + 28);
  ctx.fillText('CAR', tableX + 260, tableY + 28);
  ctx.textAlign = 'right';
  ctx.fillText(champ ? 'POINTS' : 'TIME', tableX + 640, tableY + 28);
  data.order.forEach((c, i) => {
    const y = tableY + 28 + 22 + i * rowH;
    if (c.isPlayer) {
      ctx.fillStyle = 'rgba(255,183,3,0.3)';
      roundRect(ctx, tableX + 6, y - 16, 648, 30, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('P' + (i + 1), tableX + 18, y);
    ctx.fillStyle = c.color;
    ctx.fillRect(tableX + 64, y - 11, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(c.name, tableX + 90, y);
    ctx.fillText(c.carName, tableX + 260, y);
    ctx.textAlign = 'right';
    ctx.fillText(champ ? String(c.points) : formatTime(c.finishTime), tableX + 640, y);
  });
  if (data.bestLapText) {
    ctx.fillStyle = 'rgba(8,18,34,0.8)';
    const btw = ctx.measureText(data.bestLapText).width;
    roundRect(ctx, W / 2 - btw / 2 - 18, tableY + rowH * 8 + 44, btw + 36, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(data.bestLapText, W / 2, tableY + rowH * 8 + 68);
  }
  const by = H - 66;
  if (data.buttons) {
    let bx = W / 2 - (data.buttons.length * 220 + (data.buttons.length - 1) * 16) / 2;
    for (const b of data.buttons) {
      bigButton(ctx, btns, b.id, bx, by, 220, 48, b.label, hoverId);
      bx += 236;
    }
  }
  return btns;
}

export function drawGarage(ctx, upgrades, picked, hoverId) {
  const btns = [];
  menuBackdrop(ctx);
  titleBlock(ctx, 'GARAGE — PICK 1 UPGRADE', 'Your crew fits it before the next race');
  const cw = 340, ch = 300, gap = 24;
  const x0 = (W - (cw * 3 + gap * 2)) / 2;
  const y0 = 230;
  upgrades.forEach((u, i) => {
    const x = x0 + i * (cw + gap);
    const sel = picked === i;
    ctx.fillStyle = sel ? 'rgba(255,183,3,0.95)' : 'rgba(8,18,34,0.88)';
    roundRect(ctx, x, y0, cw, ch, 14);
    ctx.fill();
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = sel ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(u.icon, x + cw / 2, y0 + 70);
    ctx.font = 'bold 24px Arial';
    ctx.fillText(u.name, x + cw / 2, y0 + 116);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '15px Arial';
    wrapText(ctx, u.desc, x + cw / 2, y0 + 148, cw - 40, 20);
    bigButton(ctx, btns, 'upgrade-' + i, x + 22, y0 + ch - 54, cw - 44, 40, sel ? 'FITTED ✓' : 'FIT THIS', hoverId);
  });
  bigButton(ctx, btns, 'garage-next', W / 2 - 140, H - 80, 280, 52, 'NEXT RACE →', hoverId);
  return btns;
}

export function drawPause(ctx, hoverId) {
  const btns = [];
  ctx.fillStyle = 'rgba(6,12,24,0.72)';
  ctx.fillRect(0, 0, W, H);
  titleBlock(ctx, 'PAUSED', 'Take a breath — the coast will wait');
  bigButton(ctx, btns, 'resume', W / 2 - 140, 260, 280, 56, 'RESUME', hoverId);
  bigButton(ctx, btns, 'restart', W / 2 - 140, 330, 280, 56, 'RESTART RACE', hoverId);
  bigButton(ctx, btns, 'quit-menu', W / 2 - 140, 400, 280, 56, 'QUIT TO MENU', hoverId);
  return btns;
}

function wrapText(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
}
