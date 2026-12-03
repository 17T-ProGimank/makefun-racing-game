// render.js — FULL canvas renderer (top-down, bright golden-hour desert).
// Track, kerbs, named corners on asphalt, rich infield, BIG distinct cars,
// HUD off the road, menu, countdown gantry, results + confetti, garage.

import { CARS } from './tracks.js';
import { formatTime, formatGap, mulberry32 } from './physics.js';

const W = 1280, H = 800;

// ---- deterministic infield decoration, one set per track -------------------
const decorCache = new Map();
function decorFor(track) {
  if (decorCache.has(track.id)) return decorCache.get(track.id);
  const rng = mulberry32(1000 + track.id * 977);
  const d = { rocks: [], trees: [], stands: [], crowd: [], dunes: [], lake: null };
  for (let i = 0; i < 26; i++) d.dunes.push({ x: rng() * W, y: rng() * H, r: 40 + rng() * 90, a: 0.05 + rng() * 0.06 });
  for (let i = 0; i < 22; i++) d.rocks.push({ x: 40 + rng() * (W - 80), y: 110 + rng() * (H - 200), r: 8 + rng() * 22 });
  for (let i = 0; i < 60; i++) d.trees.push({ x: 40 + rng() * (W - 80), y: 110 + rng() * (H - 200), r: 5 + rng() * 7 });
  // Grandstands along the top edge, plus one wide stand low-centre: the old
  // bottom-corner stands sat behind the HUD pills (and on Alpine Lake, under
  // the asphalt), so they never showed. This one sits in the clear strip
  // between the two bottom HUD pills, below every track's lowest asphalt.
  d.stands = [
    { x: 90, y: 96, w: 300, h: 34 }, { x: 900, y: 96, w: 300, h: 34 },
    { x: 380, y: 740, w: 520, h: 34 },
  ];
  for (const s of d.stands) for (let i = 0; i < 90; i++) {
    d.crowd.push({ x: s.x + 4 + rng() * (s.w - 8), y: s.y + 4 + rng() * (s.h - 8), c: ['#ff2e4d', '#ffb400', '#22d3ee', '#fff', '#a855f7'][i % 5] });
  }
  if (track.id === 1) d.lake = { x: 330, y: 480, rx: 130, ry: 70 };
  if (track.id === 2) d.lake = { x: 1010, y: 560, rx: 110, ry: 60 };
  decorCache.set(track.id, d);
  return d;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
}

function text(ctx, s, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(s, x, y);
}

function outlineText(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---- track ----------------------------------------------------------------
function drawTrack(ctx, track) {
  const pts = track.pts;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Kerbs: white base + red dashes.
  path(); ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = track.width + 12; ctx.stroke();
  path(); ctx.strokeStyle = '#e11d2e'; ctx.lineWidth = track.width + 12;
  ctx.setLineDash([22, 22]); ctx.stroke(); ctx.setLineDash([]);
  // Asphalt.
  path(); ctx.strokeStyle = '#3f3f4c'; ctx.lineWidth = track.width; ctx.stroke();
  path(); ctx.strokeStyle = '#464654'; ctx.lineWidth = track.width - 10; ctx.stroke();
  // Centre dashed line.
  path(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]); ctx.stroke(); ctx.setLineDash([]);
  // Edge lines.
  path(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.setLineDash([]); ctx.stroke();
  // Boost pads: pink/cyan chevrons across the asphalt.
  for (const pad of track.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    for (let k = -1; k <= 1; k++) {
      ctx.fillStyle = k === 0 ? '#ff2ea6' : '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(-8 + k * 14, -16); ctx.lineTo(4 + k * 14, 0); ctx.lineTo(-8 + k * 14, 16);
      ctx.lineTo(-2 + k * 14, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Oil slicks: dark rainbow-sheen blobs.
  for (const s of track.slicks) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = '#12081f';
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // Braking markers: small yellow boards 120m/60m before each named corner.
  ctx.font = 'bold 11px sans-serif';
  for (const c of track.corners) {
    for (const back of [150, 80]) {
      const p = trackPoint(track, c.t * track.total - back);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#ffd60a';
      ctx.fillRect(-11, -8, 22, 16);
      ctx.fillStyle = '#111';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(back === 150 ? '100' : '50', 0, 1);
      ctx.restore();
    }
  }
  // Named corners painted on the asphalt (kept upright: the rotation is
  // normalised into (-90deg, 90deg] so names always read left-to-right, or
  // top-to-bottom on verticals, never upside-down), sat just past the corner
  // so the 50m braking board does not touch the first letter.
  for (const c of track.corners) {
    const np = trackPoint(track, c.t * track.total + 45);
    let a = np.angle;
    if (a > Math.PI / 2) a -= Math.PI;
    if (a <= -Math.PI / 2) a += Math.PI;
    ctx.save();
    ctx.translate(np.x, np.y);
    ctx.rotate(a);
    outlineText(ctx, c.name, 0, 0, 'bold 13px sans-serif', '#ffd166', 'center');
    ctx.restore();
  }
  // Start / finish: checkered band + gantry.
  const s = track.start;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle + Math.PI / 2);
  const w = track.width;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
    ctx.fillStyle = (i + j) % 2 === 0 ? '#fff' : '#111';
    ctx.fillRect(-w / 2 + (i * w) / 8, -9 + j * 9, w / 8, 9);
  }
  ctx.restore();
  drawGantry(ctx, s, track);
}

import { trackPointAt as trackPoint } from './tracks.js';

function drawGantry(ctx, s, track) {
  // Two posts + banner across the track at the start line.
  const dx = Math.cos(s.angle + Math.PI / 2), dy = Math.sin(s.angle + Math.PI / 2);
  const w = track.width / 2 + 8;
  ctx.save();
  ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - dx * w, s.y - dy * w); ctx.lineTo(s.x - dx * w, s.y - dy * w - 46);
  ctx.moveTo(s.x + dx * w, s.y + dy * w); ctx.lineTo(s.x + dx * w, s.y + dy * w - 46);
  ctx.stroke();
  const bx = s.x - dx * w, by = s.y - dy * w - 46;
  const ex = s.x + dx * w, ey = s.y + dy * w - 46;
  ctx.strokeStyle = '#111'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  const ang = Math.atan2(ey - by, ex - bx);
  ctx.translate((bx + ex) / 2, (by + ey) / 2);
  ctx.rotate(ang);
  text(ctx, track.short + '  ★  START / FINISH', 0, 1, 'bold 13px sans-serif', '#fff', 'center', 'middle');
  ctx.restore();
}

// ---- cars -----------------------------------------------------------------
function drawCar(ctx, car, t) {
  const kind = car.car.kind;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow + drift smoke.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(3, 5, 26, 13, car.angle, 0, Math.PI * 2); ctx.fill();
  if (car.drifting) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 3; i++) {
      const bx = -Math.cos(car.angle) * (18 + i * 9) + Math.sin(i * 2.1 + t) * 4;
      const by = -Math.sin(car.angle) * (18 + i * 9) + Math.cos(i * 1.7 + t) * 4;
      ctx.beginPath(); ctx.arc(bx, by, 6 + i * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (car.boostTimer > 0) {
    ctx.fillStyle = '#ff7a00';
    ctx.beginPath();
    ctx.moveTo(-Math.cos(car.angle) * 24, -Math.sin(car.angle) * 24);
    ctx.lineTo(-Math.cos(car.angle) * 44, -Math.sin(car.angle) * 44);
    ctx.lineTo(-Math.cos(car.angle) * 24 + 6, -Math.sin(car.angle) * 24);
    ctx.closePath(); ctx.fill();
  }
  ctx.rotate(car.angle);
  const body = car.car.color, dark = car.car.dark;
  ctx.fillStyle = '#111';
  // Wheels.
  const wheel = (wx, wy, ww, wh) => { ctx.fillRect(wx - ww / 2, wy - wh / 2, ww, wh); };
  if (kind === 'dart') {
    wheel(14, -13, 12, 6); wheel(14, 8, 12, 6); wheel(-14, -13, 12, 6); wheel(-14, 8, 12, 6);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(12, -7); ctx.lineTo(-16, -7); ctx.lineTo(-20, 0); ctx.lineTo(-16, 7); ctx.lineTo(12, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(-2, -5, 10, 10); // cockpit
    ctx.fillStyle = body; ctx.fillRect(-22, -11, 4, 22); // rear wing
  } else if (kind === 'pickup') {
    wheel(13, -13, 13, 6); wheel(13, 8, 13, 6); wheel(-13, -13, 13, 6); wheel(-13, 8, 13, 6);
    ctx.fillStyle = body; rr(ctx, -24, -11, 48, 22, 5); ctx.fill();
    ctx.fillStyle = dark; rr(ctx, 2, -8, 14, 16, 3); ctx.fill(); // cab
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-22, -8, 16, 16); // bed
  } else if (kind === 'proto') {
    wheel(12, -12, 12, 5); wheel(12, 8, 12, 5); wheel(-13, -12, 12, 5); wheel(-13, 8, 12, 5);
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(14, -9); ctx.lineTo(-14, -10); ctx.lineTo(-24, -6); ctx.lineTo(-24, 6); ctx.lineTo(-14, 10); ctx.lineTo(14, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b1220'; ctx.beginPath(); ctx.ellipse(4, 0, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body; ctx.fillRect(-26, -12, 4, 24);
  } else { // gt coupe
    wheel(13, -13, 13, 6); wheel(13, 8, 13, 6); wheel(-13, -13, 13, 6); wheel(-13, 8, 13, 6);
    ctx.fillStyle = body; rr(ctx, -24, -11, 48, 22, 8); ctx.fill();
    ctx.fillStyle = '#0b1220'; rr(ctx, -2, -8, 16, 16, 4); ctx.fill(); // cabin
    ctx.fillStyle = dark; ctx.fillRect(-24, -12, 4, 24); // spoiler
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(20, -8, 3, 16); // headlights
  }
  ctx.restore();
  // Player marker: yellow chevron + YOU tag above the car.
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 34);
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-9, -4); ctx.lineTo(9, -4); ctx.closePath(); ctx.fill();
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = '#111';
    ctx.strokeText('YOU', 0, -8); ctx.fillStyle = '#fff'; ctx.fillText('YOU', 0, -8);
    ctx.restore();
  }
  // Position tag on AI cars.
  if (!car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 30);
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText('P' + car.position, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillText('P' + car.position, 0, 0);
    ctx.restore();
  }
}

// ---- background / infield ---------------------------------------------------
function drawBackground(ctx, game) {
  const track = game.track;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (track.id === 1) { g.addColorStop(0, '#ffe3a3'); g.addColorStop(0.55, '#f7c873'); g.addColorStop(1, '#e8a85c'); }
  else if (track.id === 2) { g.addColorStop(0, '#ffb37a'); g.addColorStop(0.55, '#f78d5c'); g.addColorStop(1, '#d96f4e'); }
  else { g.addColorStop(0, '#ffd98a'); g.addColorStop(0.55, '#f2b25c'); g.addColorStop(1, '#dd8a4a'); }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun, placed in the clear sky between the top-centre HUD and the minimap
  // (the old spot sat behind the minimap and never showed).
  const sun = ctx.createRadialGradient(860, 72, 8, 860, 72, 90);
  sun.addColorStop(0, 'rgba(255,240,180,0.95)');
  sun.addColorStop(0.35, 'rgba(255,200,90,0.55)');
  sun.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(740, 0, 280, 190);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(860, 72, 34, 0, Math.PI * 2); ctx.fill();
  const d = decorFor(track);
  // Dune stripes.
  for (const du of d.dunes) {
    ctx.fillStyle = `rgba(180,110,50,${du.a})`;
    ctx.beginPath(); ctx.ellipse(du.x, du.y, du.r, du.r * 0.32, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  // Lake (alpine / coast tracks).
  if (d.lake) {
    ctx.fillStyle = '#3aa7d6';
    ctx.beginPath(); ctx.ellipse(d.lake.x, d.lake.y, d.lake.rx, d.lake.ry, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7cc7e8';
    ctx.beginPath(); ctx.ellipse(d.lake.x - 20, d.lake.y - 12, d.lake.rx * 0.6, d.lake.ry * 0.45, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7e9c8';
    ctx.beginPath(); ctx.ellipse(d.lake.x, d.lake.y, d.lake.rx + 8, d.lake.ry + 6, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#3aa7d6';
    ctx.beginPath(); ctx.ellipse(d.lake.x, d.lake.y, d.lake.rx, d.lake.ry, -0.15, 0, Math.PI * 2); ctx.fill();
  }
  // Rocks + trees (mesa pines / palms).
  for (const r of d.rocks) {
    ctx.fillStyle = '#b4633a';
    ctx.beginPath(); ctx.moveTo(r.x - r.r, r.y + r.r * 0.5); ctx.lineTo(r.x, r.y - r.r); ctx.lineTo(r.x + r.r, r.y + r.r * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a4526';
    ctx.beginPath(); ctx.moveTo(r.x, r.y - r.r); ctx.lineTo(r.x + r.r, r.y + r.r * 0.5); ctx.lineTo(r.x, r.y + r.r * 0.5); ctx.closePath(); ctx.fill();
  }
  for (const tr of d.trees) {
    ctx.fillStyle = '#2f7d32';
    ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#57a75a';
    ctx.beginPath(); ctx.arc(tr.x - 2, tr.y - 2, tr.r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  // Grandstands + crowd.
  for (const s of d.stands) {
    ctx.fillStyle = '#274b8f'; rr(ctx, s.x, s.y, s.w, s.h, 6); ctx.fill();
    ctx.fillStyle = '#e8eef7';
    for (let x = s.x + 8; x < s.x + s.w - 8; x += 18) ctx.fillRect(x, s.y + 5, 12, 3);
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('GRANDSTAND', s.x + s.w / 2, s.y + s.h - 9);
  }
  for (const c of d.crowd) { ctx.fillStyle = c.c; ctx.fillRect(c.x, c.y, 3, 3); }
}

// ---- minimap ----------------------------------------------------------------
function drawMinimap(ctx, game, x, y, w, h) {
  const track = game.track;
  // Plain rounded rect, NOT a full pill: a pill's h/2 radius turns a tall box
  // into a stadium and the track outline pokes out of the curved corners.
  ctx.fillStyle = 'rgba(0,0,0,0.9)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  text(ctx, track.short, x + w / 2, y + 15, 'bold 11px sans-serif', '#ffd60a', 'center', 'middle');
  const pts = track.pts;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  const sx = (w - 24) / (maxX - minX), sy = (h - 40) / (maxY - minY);
  const s = Math.min(sx, sy);
  const ox = x + 12 + ((w - 24) - (maxX - minX) * s) / 2;
  const oy = y + 26 + ((h - 40) - (maxY - minY) * s) / 2;
  ctx.beginPath();
  pts.forEach((p, i) => { const px = ox + (p[0] - minX) * s, py = oy + (p[1] - minY) * s; i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); });
  ctx.closePath();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.arc(ox + (car.x - minX) * s, oy + (car.y - minY) * s, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    if (car.isPlayer) { ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

// ---- HUD --------------------------------------------------------------------
function drawHUD(ctx, game) {
  const p = game.player || game.cars.find((c) => c.isPlayer);
  const kmh = p ? Math.round(Math.abs(p.speed) * 0.62) : 0;
  const gear = kmh < 60 ? 1 : kmh < 110 ? 2 : kmh < 160 ? 3 : kmh < 210 ? 4 : 5;
  // Top-left: LAP + POS pill.
  pill(ctx, 14, 12, 196, 64, 'rgba(0,0,0,0.85)');
  text(ctx, `LAP ${game.lap}/${3}`, 30, 32, 'bold 22px sans-serif', '#fff');
  text(ctx, `POS`, 30, 58, 'bold 13px sans-serif', '#bbb');
  text(ctx, `P${p ? p.position : 5}/8`, 78, 60, 'bold 30px sans-serif', '#ffd60a');
  // Top-centre: race time + best/last + weather.
  pill(ctx, 470, 12, 340, 64, 'rgba(0,0,0,0.85)');
  text(ctx, formatTime(game.raceTimeMs), 640, 34, 'bold 26px monospace', '#fff', 'center');
  text(ctx, `BEST ${formatTime(game.bestLapMs)}   LAST ${formatTime(game.lastLapMs)}`, 640, 60, 'bold 12px sans-serif', '#ffd60a', 'center');
  // Weather strip: fill FIRST, then the text — the old order painted the
  // translucent pill over the text and the line was unreadable.
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  rr(ctx, 540, 80, 200, 20, 10); ctx.fill();
  text(ctx, `${game.track.weather}, GRIP ${Math.round(game.track.grip * 100)}%`, 640, 92, 'bold 12px sans-serif', '#fff', 'center');
  // Right: minimap top, standings below.
  drawMinimap(ctx, game, 1064, 12, 202, 132);
  const sorted = [...game.cars].sort((a, b) => a.position - b.position);
  const sy = 152, rowH = 27;
  // Rounded rect (radius 12), not a pill: pill() uses h/2 as the radius, which
  // turns this tall panel into a stadium and leaves the last rows outside it.
  // Near-opaque so infield trees cannot show through the rows.
  ctx.fillStyle = 'rgba(0,0,0,0.9)';
  rr(ctx, 1064, sy, 202, 8 + rowH * 8 + 22, 12); ctx.fill();
  text(ctx, 'LIVE STANDINGS', 1165, sy + 16, 'bold 12px sans-serif', '#ffd60a', 'center');
  sorted.forEach((c, i) => {
    const y = sy + 26 + i * rowH;
    ctx.fillStyle = c.color; ctx.fillRect(1076, y, 12, 12);
    text(ctx, `P${i + 1}`, 1094, y + 10, 'bold 13px sans-serif', c.isPlayer ? '#ffd60a' : '#fff');
    text(ctx, c.name, 1124, y + 10, 'bold 12px sans-serif', c.isPlayer ? '#ffd60a' : '#ddd');
    text(ctx, i === 0 ? 'LEADER' : formatGap(c.gapMs), 1252, y + 10, 'bold 11px monospace', '#bbb', 'right');
  });
  // Bottom-right: VERY large speed + gear + nitro bar.
  pill(ctx, 1030, 668, 236, 118, 'rgba(0,0,0,0.85)');
  text(ctx, `GEAR ${gear}`, 1046, 698, 'bold 15px sans-serif', '#fff');
  text(ctx, 'NITRO', 1046, 724, 'bold 12px sans-serif', '#ff7a00');
  ctx.fillStyle = '#333'; rr(ctx, 1046, 734, 100, 14, 7); ctx.fill();
  ctx.fillStyle = p && p.nitro > 70 ? '#ff7a00' : '#ffb400';
  if (p) { rr(ctx, 1046, 734, 100 * (p.nitro / 100), 14, 7); ctx.fill(); }
  text(ctx, String(kmh), 1252, 742, 'bold 62px sans-serif', '#fff', 'right');
  text(ctx, 'km/h', 1252, 772, 'bold 14px sans-serif', '#ffd60a', 'right');
  // Bottom-left: drift/boost meter + slipstream + next corner.
  pill(ctx, 14, 668, 300, 118, 'rgba(0,0,0,0.85)');
  const drifting = p && p.drifting;
  text(ctx, drifting ? 'DRIFT! x' + Math.max(1, Math.round(p.driftCharge)) : 'BOOST — drift to charge', 30, 700, 'bold 16px sans-serif', drifting ? '#ff7a00' : '#fff');
  ctx.fillStyle = '#333'; rr(ctx, 30, 712, 220, 14, 7); ctx.fill();
  ctx.fillStyle = '#ff7a00';
  if (p) { rr(ctx, 30, 712, 220 * (p.nitro / 100), 14, 7); ctx.fill(); }
  if (p && p.slipstream) {
    text(ctx, 'SLIPSTREAM!', 30, 758, 'bold 20px sans-serif', '#22d3ee');
  } else {
    text(ctx, 'Tuck behind a rival to charge boost', 30, 758, 'bold 12px sans-serif', '#999');
  }
  if (game.nextCorner) {
    const nc = game.nextCorner;
    text(ctx, `NEXT: ${nc.name} — BRAKE ${Math.round(nc.dist / 10) * 10}m`, 30, 776, 'bold 13px sans-serif', '#ffd166');
  }
  // Transient centre message (GO! / BEST LAP! / spin) — top third, never centre-covering.
  if (game.messageTimer > 0 && game.message) {
    outlineText(ctx, game.message, 640, 150, 'bold 34px sans-serif', '#ffd60a', 'center');
  }
}

// ---- menu / results / garage --------------------------------------------------
export const MENU_HITS = { start: null, tracks: [], cars: [], modes: [] };

function statBar(ctx, x, y, w, label, v) {
  text(ctx, label, x, y, 'bold 11px sans-serif', '#bbb');
  ctx.fillStyle = '#333'; rr(ctx, x + 62, y - 10, w, 10, 5); ctx.fill();
  ctx.fillStyle = '#ffb400'; rr(ctx, x + 62, y - 10, w * v, 10, 5); ctx.fill();
}

function drawMenu(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b0f1e'); g.addColorStop(0.5, '#7a2d1e'); g.addColorStop(1, '#f2a54a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,220,120,0.25)';
  ctx.beginPath(); ctx.arc(1080, 120, 70, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'CRIMSON MESA GP', 640, 84, 'bold 56px sans-serif', '#ffd60a', 'center');
  text(ctx, '3 tracks  •  4 cars  •  8-car field  •  3-lap championship cup  •  drift charges nitro  •  slipstream to boost', 640, 118, 'bold 15px sans-serif', '#fff', 'center');
  text(ctx, 'LAPS: 3', 640, 146, 'bold 18px sans-serif', '#fff', 'center');
  // Track cards.
  MENU_HITS.tracks = [];
  game.tracks.forEach((t, i) => {
    const x = 60 + i * 400, y = 168, w = 380, h = 150;
    const sel = game.menuSel.track === i;
    ctx.fillStyle = sel ? 'rgba(255,214,10,0.25)' : 'rgba(0,0,0,0.55)';
    rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd60a' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = sel ? 3 : 1;
    rr(ctx, x, y, w, h, 12); ctx.stroke();
    text(ctx, t.name.toUpperCase(), x + 16, y + 30, 'bold 19px sans-serif', '#fff');
    text(ctx, t.subtitle, x + 16, y + 54, 'bold 12px sans-serif', '#ffd166');
    text(ctx, `Length ${t.lengthKm} km   •   ${t.pads.length} boost pads   •   ${t.slicks.length} oil slicks`, x + 16, y + 80, 'bold 12px sans-serif', '#ddd');
    text(ctx, `${t.timeOfDay}  •  ${t.weather}, GRIP ${Math.round(t.grip * 100)}%`, x + 16, y + 104, 'bold 12px sans-serif', '#ddd');
    text(ctx, t.corners.slice(0, 3).map((c) => c.name).join('  •  '), x + 16, y + 128, 'bold 11px sans-serif', '#aaa');
    MENU_HITS.tracks.push({ x, y, w, h, i });
  });
  // Car cards.
  MENU_HITS.cars = [];
  CARS.forEach((c, i) => {
    const x = 60 + i * 305, y = 338, w = 290, h = 212;
    const sel = game.menuSel.car === i;
    ctx.fillStyle = sel ? 'rgba(255,214,10,0.25)' : 'rgba(0,0,0,0.55)';
    rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd60a' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = sel ? 3 : 1;
    rr(ctx, x, y, w, h, 12); ctx.stroke();
    // Big car silhouette preview (top-down, drawn large, centred in the card).
    const fake = { car: c, x: 0, y: 0, angle: 0, drifting: false, boostTimer: 0, isPlayer: false, position: i + 1 };
    ctx.save();
    ctx.translate(x + w / 2, y + 64);
    ctx.scale(1.7, 1.7);
    drawCar(ctx, fake, 0);
    ctx.restore();
    text(ctx, c.name.toUpperCase(), x + 16, y + 118, 'bold 17px sans-serif', c.color === '#e5e7eb' ? '#fff' : c.color);
    text(ctx, c.desc, x + 16, y + 140, 'bold 11px sans-serif', '#ddd');
    statBar(ctx, x + 16, y + 162, 130, 'SPEED', c.speed);
    statBar(ctx, x + 16, y + 180, 130, 'ACCEL', c.accel);
    // GRIP bar on same row area (compact): draw third bar below.
    statBar(ctx, x + 16, y + 198, 130, 'GRIP', c.grip);
    MENU_HITS.cars.push({ x, y, w, h, i });
  });
  // START RACE button.
  const bx = 490, by = 570, bw = 300, bh = 60;
  ctx.fillStyle = '#ffd60a'; rr(ctx, bx, by, bw, bh, 12); ctx.fill();
  text(ctx, 'START RACE  ▶', 640, by + 40, 'bold 26px sans-serif', '#111', 'center');
  MENU_HITS.start = { x: bx, y: by, w: bw, h: bh };
  text(ctx, 'CHAMPIONSHIP CUP: 3 races, points 25/18/15/12/10/8/6/4, garage upgrades between races', 640, 648, 'bold 14px sans-serif', '#fff', 'center');
  text(ctx, 'W/↑ accelerate   S/↓ brake   A/D steer   SPACE drift (charges nitro)   SHIFT nitro   R restart   P pause   M mute', 640, 678, 'bold 13px sans-serif', '#ddd', 'center');
  text(ctx, 'Slipstream: tuck behind a rival to charge boost  •  Pink/cyan chevrons = boost pads  •  Dark blobs = oil slicks', 640, 702, 'bold 13px sans-serif', '#ddd', 'center');
  text(ctx, 'Click a track card, a car card, then START RACE — or press ENTER.', 640, 726, 'bold 13px sans-serif', '#ffd166', 'center');
}

function drawResults(ctx, game) {
  drawBackground(ctx, game);
  drawTrack(ctx, game.track);
  for (const car of game.cars) drawCar(ctx, car, game.raceTimeMs / 1000);
  ctx.fillStyle = 'rgba(10,5,15,0.72)'; ctx.fillRect(0, 0, W, H);
  // Confetti.
  const rng = mulberry32(42);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = ['#ffd60a', '#ff2e4d', '#22d3ee', '#22c55e', '#a855f7'][i % 5];
    ctx.fillRect(rng() * W, (rng() * 300 + (game.raceTimeMs / 40) % 300) % 320, 7, 4);
  }
  const r = game.results;
  const pPos = r ? r.playerPosition : 5;
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; rr(ctx, 290, 60, 700, 680, 16); ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; rr(ctx, 290, 60, 700, 680, 16); ctx.stroke();
  text(ctx, `FINISH — P${pPos} of 8`, 640, 130, 'bold 44px sans-serif', '#ffd60a', 'center');
  text(ctx, game.track.name + (game.mode === 'championship' ? `  •  CUP RACE ${game.cupRace + 1} OF 3` : '  •  SINGLE RACE'), 640, 168, 'bold 16px sans-serif', '#fff', 'center');
  text(ctx, `TOTAL ${formatTime(r ? r.totalMs : 0)}    BEST LAP ${formatTime(r ? r.bestLapMs : 0)}`, 640, 198, 'bold 16px sans-serif', '#fff', 'center');
  // Full table.
  const rows = r ? r.order : [];
  text(ctx, 'POS', 340, 232, 'bold 13px sans-serif', '#aaa');
  text(ctx, 'DRIVER', 420, 232, 'bold 13px sans-serif', '#aaa');
  text(ctx, 'BEST LAP', 700, 232, 'bold 13px sans-serif', '#aaa');
  text(ctx, 'GAP', 880, 232, 'bold 13px sans-serif', '#aaa');
  rows.forEach((row, i) => {
    const y = 258 + i * 34;
    if (row.isPlayer) { ctx.fillStyle = 'rgba(255,214,10,0.18)'; rr(ctx, 320, y - 20, 640, 30, 6); ctx.fill(); }
    ctx.fillStyle = row.color; ctx.fillRect(340, y - 12, 12, 12);
    text(ctx, `P${row.position}`, 358, y, 'bold 15px sans-serif', row.isPlayer ? '#ffd60a' : '#fff');
    text(ctx, row.name + (row.isPlayer && row.name !== 'YOU' ? '  (YOU)' : ''), 420, y, 'bold 15px sans-serif', row.isPlayer ? '#ffd60a' : '#ddd');
    text(ctx, formatTime(row.bestLapMs), 700, y, 'bold 14px monospace', '#fff');
    text(ctx, i === 0 ? 'WINNER' : formatGap(row.gapMs), 880, y, 'bold 14px monospace', '#bbb');
  });
  if (game.mode === 'championship' && r) {
    text(ctx, 'CUP POINTS: ' + game.cupPoints.map((p, i) => `${game.cars[i] ? game.cars[i].name.split(' ')[0] : ''} ${p}`).join('   '), 640, 560, 'bold 13px sans-serif', '#ffd166', 'center');
  }
  const label = game.mode === 'championship' && game.cupRace < 2 ? 'GARAGE UPGRADES  ▶' : 'RACE AGAIN  ▶';
  ctx.fillStyle = '#ffd60a'; rr(ctx, 490, 600, 300, 56, 12); ctx.fill();
  text(ctx, label, 640, 636, 'bold 22px sans-serif', '#111', 'center');
  text(ctx, 'Press ENTER for the next race, or M for the menu', 640, 690, 'bold 13px sans-serif', '#aaa', 'center');
  MENU_HITS.start = { x: 490, y: 600, w: 300, h: 56 };
}

function drawGarage(ctx, game) {
  drawBackground(ctx, game);
  ctx.fillStyle = 'rgba(10,5,15,0.75)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; rr(ctx, 240, 120, 800, 520, 16); ctx.fill();
  ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; rr(ctx, 240, 120, 800, 520, 16); ctx.stroke();
  text(ctx, 'GARAGE — PICK 1 UPGRADE', 640, 190, 'bold 36px sans-serif', '#ffd60a', 'center');
  text(ctx, `Cup race ${game.cupRace + 1} done — your car gets faster for race ${game.cupRace + 2}`, 640, 224, 'bold 15px sans-serif', '#fff', 'center');
  MENU_HITS.modes = [];
  game.upgradeChoices.forEach((u, i) => {
    const x = 280 + i * 260, y = 260, w = 240, h = 220;
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 12); ctx.stroke();
    text(ctx, u.name, x + w / 2, y + 60, 'bold 28px sans-serif', '#ffd60a', 'center');
    text(ctx, u.desc, x + w / 2, y + 100, 'bold 13px sans-serif', '#ddd', 'center');
    text(ctx, `LEVEL ${u.level} / 3`, x + w / 2, y + 140, 'bold 15px sans-serif', '#fff', 'center');
    text(ctx, 'CLICK TO FIT', x + w / 2, y + 180, 'bold 13px sans-serif', '#22d3ee', 'center');
    MENU_HITS.modes.push({ x, y, w, h, id: u.id });
  });
  text(ctx, 'Keys: 1 engine  •  2 tyres  •  3 aero', 640, 540, 'bold 14px sans-serif', '#aaa', 'center');
  text(ctx, `Current: ENGINE ${game.upgrades.engine}  TYRES ${game.upgrades.tyres}  AERO ${game.upgrades.aero}`, 640, 580, 'bold 14px sans-serif', '#fff', 'center');
}

function drawCountdown(ctx, game) {
  drawBackground(ctx, game);
  drawTrack(ctx, game.track);
  for (const car of game.cars) drawCar(ctx, car, 0);
  // Gantry lights above the start line.
  const s = game.track.start;
  ctx.save();
  ctx.translate(s.x, s.y - 90);
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; rr(ctx, -70, -26, 140, 52, 10); ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = game.countdown <= 3 - i && game.countdown > 0 ? '#ff2e4d' : '#444';
    ctx.beginPath(); ctx.arc(-44 + i * 44, 0, 15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  const label = game.countdown > 0 ? String(game.countdown) : 'GO!';
  outlineText(ctx, label, 640, 170, 'bold 110px sans-serif', game.countdown > 0 ? '#ff2e4d' : '#22c55e', 'center');
  text(ctx, game.track.name + '  •  3 LAPS  •  8 CARS', 640, 250, 'bold 18px sans-serif', '#fff', 'center');
  drawHUD(ctx, game);
}

// ---- main entry ---------------------------------------------------------------
export function render(ctx, game) {
  ctx.clearRect(0, 0, W, H);
  const phase = game.phase;
  if (phase === 'menu') { drawMenu(ctx, game); return; }
  if (phase === 'garage') { drawGarage(ctx, game); return; }
  if (phase === 'results') { drawResults(ctx, game); return; }
  if (phase === 'countdown') { drawCountdown(ctx, game); return; }
  // racing / paused
  drawBackground(ctx, game);
  drawTrack(ctx, game.track);
  const sorted = [...game.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, game.raceTimeMs / 1000);
  drawHUD(ctx, game);
  if (phase === 'paused') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    outlineText(ctx, 'PAUSED — press P to resume', 640, 400, 'bold 40px sans-serif', '#fff', 'center');
  }
}
