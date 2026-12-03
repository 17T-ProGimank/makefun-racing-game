// hud.js — all on-canvas HUD and menu screens for Tidebreak Night GP.
// No DOM UI: menus, race HUD, overlays and results are drawn with canvas text.
// Exports drawHud(ctx, game), getCarCardRects(game), getTrackCardRects(game).

const TEAL = "#2dd4bf";
const AMBER = "#fbbf24";
const NAVY = "#0b1220";
const WHITE = "#f8fafc";
const MUTED = "#94a3b8";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtTime(t) {
  if (t == null || !isFinite(t)) return "--:--.--";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

function fmtGap(g) {
  if (g == null || !isFinite(g)) return "";
  if (g === 0) return "LEADER";
  return `+${g.toFixed(1)}s`;
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8,17,32,${alpha})`;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(45,212,191,0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function statBar(ctx, x, y, w, label, frac) {
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.fillText(label, x, y);
  ctx.fillStyle = "rgba(148,163,184,0.3)";
  rr(ctx, x, y + 6, w, 8, 4);
  ctx.fill();
  ctx.fillStyle = TEAL;
  rr(ctx, x, y + 6, Math.max(8, w * Math.min(1, Math.max(0, frac))), 8, 4);
  ctx.fill();
}

// ---- menu layouts (shared with main.js for click hit-testing) ----
export function getCarCardRects(game) {
  const classes = game.carClasses || [];
  const n = Math.max(1, classes.length);
  const gap = 16;
  const w = Math.min(280, (1280 - 120 - gap * (n - 1)) / n);
  const total = w * n + gap * (n - 1);
  const x0 = (1280 - total) / 2;
  return classes.map((c, i) => ({ x: x0 + i * (w + gap), y: 250, w, h: 300, index: i, car: c }));
}

export function getTrackCardRects(game) {
  const tracks = game.tracks || [];
  const n = Math.max(1, tracks.length);
  const gap = 20;
  const w = Math.min(340, (1280 - 120 - gap * (n - 1)) / n);
  const total = w * n + gap * (n - 1);
  const x0 = (1280 - total) / 2;
  return tracks.map((t, i) => ({ x: x0 + i * (w + gap), y: 240, w, h: 320, index: i, track: t }));
}

function drawTitle(ctx, game) {
  ctx.textAlign = "center";
  ctx.fillStyle = TEAL;
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillText("TIDEBREAK", 640, 108);
  ctx.fillStyle = AMBER;
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillText("NIGHT GP", 640, 172);
  ctx.fillStyle = MUTED;
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText("Night harbour racing in the monsoon rain  •  6 cars  •  3 laps", 640, 208);
}

function drawMenu(ctx, game) {
  drawTitle(ctx, game);
  ctx.textAlign = "center";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.fillText("CHOOSE YOUR CAR", 640, 232);
  const rects = getCarCardRects(game);
  for (const r of rects) {
    const c = r.car || {};
    const sel = r.index === game.selectedCarIdx;
    ctx.fillStyle = sel ? "rgba(45,212,191,0.18)" : "rgba(8,17,32,0.8)";
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? AMBER : "rgba(45,212,191,0.3)";
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.stroke();
    // Car silhouette swatch.
    ctx.fillStyle = c.color || TEAL;
    ctx.beginPath();
    ctx.ellipse(r.x + r.w / 2, r.y + 62, 62, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.accent || AMBER;
    ctx.fillRect(r.x + r.w / 2 - 18, r.y + 50, 36, 22);
    ctx.textAlign = "center";
    ctx.fillStyle = WHITE;
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText(c.name || `Car ${r.index + 1}`, r.x + r.w / 2, r.y + 118);
    ctx.fillStyle = MUTED;
    ctx.font = "13px system-ui, sans-serif";
    const desc = c.desc || "";
    ctx.fillText(desc.length > 34 ? desc.slice(0, 34) + "…" : desc, r.x + r.w / 2, r.y + 140);
    const bx = r.x + 20;
    const bw = r.w - 40;
    statBar(ctx, bx, r.y + 168, bw, "TOP SPEED", (c.topSpeed || 180) / 240);
    statBar(ctx, bx, r.y + 198, bw, "ACCEL", (c.accel || 50) / 100);
    statBar(ctx, bx, r.y + 228, bw, "GRIP", (c.grip || 50) / 100);
    statBar(ctx, bx, r.y + 258, bw, "DRIFT", (c.drift || 50) / 100);
    if (sel) {
      ctx.fillStyle = AMBER;
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SELECTED — PRESS ENTER", r.x + r.w / 2, r.y + r.h - 12);
    }
  }
  ctx.fillStyle = WHITE;
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("Click a car, then press ENTER or click NEXT  •  Click a card to select", 640, 600);
  // Next button.
  ctx.fillStyle = AMBER;
  rr(ctx, 540, 630, 200, 52, 10);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText("NEXT  →", 640, 664);
  game.nextButtonRect = { x: 540, y: 630, w: 200, h: 52 };
  drawControlsFooter(ctx, 740);
}

function drawTracks(ctx, game) {
  drawTitle(ctx, game);
  ctx.textAlign = "center";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 24px system-ui, sans-serif";
  ctx.fillText("CHOOSE YOUR TRACK", 640, 232);
  const rects = getTrackCardRects(game);
  for (const r of rects) {
    const t = r.track || {};
    const sel = r.index === game.selectedTrackIdx;
    ctx.fillStyle = sel ? "rgba(45,212,191,0.18)" : "rgba(8,17,32,0.8)";
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = sel ? AMBER : "rgba(45,212,191,0.3)";
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.stroke();
    // Track preview is drawn by main.js into an offscreen canvas and
    // blitted here via game.trackPreviews[index] when available.
    const prev = game.trackPreviews?.[r.index];
    if (prev) {
      ctx.drawImage(prev, r.x + 16, r.y + 16, r.w - 32, 150);
    } else {
      ctx.fillStyle = "#0f1b2e";
      ctx.fillRect(r.x + 16, r.y + 16, r.w - 32, 150);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = WHITE;
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(t.name || `Track ${r.index + 1}`, r.x + r.w / 2, r.y + 200);
    ctx.fillStyle = MUTED;
    ctx.font = "15px system-ui, sans-serif";
    ctx.fillText(t.theme || "", r.x + r.w / 2, r.y + 226);
    ctx.fillStyle = TEAL;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(`PAR  ${fmtTime(t.par)}`, r.x + r.w / 2, r.y + 254);
    ctx.fillStyle = MUTED;
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(`3 laps  •  ${(t.corners || []).length} corners  •  ${(t.pads || []).length} boost pads`, r.x + r.w / 2, r.y + 278);
    if (sel) {
      ctx.fillStyle = AMBER;
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.fillText("SELECTED — PRESS ENTER TO RACE", r.x + r.w / 2, r.y + r.h - 12);
    }
  }
  ctx.fillStyle = WHITE;
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("Click a track to select, then press ENTER or click RACE", 640, 600);
  ctx.fillStyle = AMBER;
  rr(ctx, 540, 630, 200, 52, 10);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText("RACE  →", 640, 664);
  game.raceButtonRect = { x: 540, y: 630, w: 200, h: 52 };
  drawControlsFooter(ctx, 740);
}

function drawControlsFooter(ctx, y) {
  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("WASD / Arrows — drive    •    SPACE — handbrake / drift    •    R — restart    •    P — pause    •    M — mute", 640, y);
}

// ---- race HUD ----
function drawRaceHud(ctx, game) {
  const player = game.playerCar;
  const st = player?.state;
  const lap = st ? Math.min(3, Math.max(1, st.lap || 1)) : 1;
  const pos = game.playerPosition || 1;
  const total = (game.carStates || []).length || 6;

  // Top-left: LAP + POSITION.
  panel(ctx, 20, 16, 250, 84);
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("LAP", 36, 38);
  ctx.fillStyle = WHITE;
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText(`${lap}/3`, 36, 72);
  ctx.fillStyle = MUTED;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("POSITION", 140, 38);
  ctx.fillStyle = pos === 1 ? AMBER : WHITE;
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.fillText(`${pos}/${total}`, 140, 72);

  // Top-centre: race time + best lap.
  panel(ctx, 490, 16, 300, 84);
  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("RACE TIME", 640, 38);
  ctx.fillStyle = WHITE;
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText(fmtTime(game.raceTime || 0), 640, 70);
  ctx.fillStyle = TEAL;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText(`BEST LAP  ${fmtTime(game.bestLap)}`, 640, 92);

  // Top-right: speed + gear + drift-boost meter.
  panel(ctx, 1010, 16, 250, 84);
  ctx.textAlign = "right";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 44px system-ui, sans-serif";
  ctx.fillText(`${Math.round(game.displaySpeedKmh ?? 0)}`, 1180, 62);
  ctx.fillStyle = MUTED;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("km/h", 1244, 62);
  ctx.textAlign = "left";
  ctx.fillStyle = AMBER;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText(`GEAR ${game.gear || 1}`, 1026, 88);
  // Drift-boost meter.
  ctx.fillStyle = "rgba(148,163,184,0.3)";
  rr(ctx, 1090, 78, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = (game.driftBoost || 0) > 0.99 ? AMBER : TEAL;
  rr(ctx, 1090, 78, 150 * Math.min(1, game.driftBoost || 0), 10, 5);
  ctx.fill();
  ctx.fillStyle = MUTED;
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.fillText("DRIFT BOOST", 1090, 74);

  drawStandings(ctx, game);
  drawMinimap(ctx, game);
  drawCornerBox(ctx, game);
  drawBanners(ctx, game);
}

function drawStandings(ctx, game) {
  const rows = game.standings || [];
  if (!rows.length) return;
  const x = 1010, y = 120, w = 250, h = 34 + rows.length * 30;
  panel(ctx, x, y, w, h);
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("STANDINGS", x + 14, y + 22);
  rows.forEach((row, i) => {
    const ry = y + 34 + i * 30;
    const isPlayer = !!row.isPlayer;
    if (isPlayer) {
      ctx.fillStyle = "rgba(251,191,36,0.14)";
      rr(ctx, x + 6, ry - 16, w - 12, 26, 6);
      ctx.fill();
    }
    ctx.fillStyle = isPlayer ? AMBER : WHITE;
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillText(`${i + 1}`, x + 14, ry + 4);
    ctx.fillStyle = row.color || TEAL;
    ctx.fillRect(x + 40, ry - 8, 12, 12);
    ctx.fillStyle = isPlayer ? AMBER : WHITE;
    ctx.font = (isPlayer ? "bold " : "") + "14px system-ui, sans-serif";
    ctx.fillText(row.name || "", x + 60, ry + 4);
    ctx.textAlign = "right";
    ctx.fillStyle = MUTED;
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillText(fmtGap(row.gap), x + w - 14, ry + 4);
    ctx.textAlign = "left";
  });
}

function drawMinimap(ctx, game) {
  const track = game.track;
  if (!track?.points) return;
  const x = 20, y = 640, w = 220, h = 140;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = MUTED;
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(track.name ? track.name.toUpperCase() : "TRACK", x + 12, y + 18);
  // Reuse the preview image when available, else draw the outline inline.
  const prev = game.trackPreviews?.[game.selectedTrackIdx];
  if (prev) {
    ctx.drawImage(prev, x + 10, y + 26, w - 20, h - 36);
  } else {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of track.points) {
      minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]);
      maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]);
    }
    const s = Math.min((w - 30) / Math.max(1, maxX - minX), (h - 46) / Math.max(1, maxY - minY));
    const ox = x + 15 + (w - 30 - (maxX - minX) * s) / 2;
    const oy = y + 31 + (h - 46 - (maxY - minY) * s) / 2;
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 3;
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const X = ox + (p[0] - minX) * s, Y = oy + (p[1] - minY) * s;
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  // Car dots: compute from progress via trackPointAt when available.
  const cars = game.carStates || [];
  if (prev && game.trackPointAt && track) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of track.points) {
      minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]);
      maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]);
    }
    const s = Math.min((w - 30) / Math.max(1, maxX - minX), (h - 46) / Math.max(1, maxY - minY));
    const ox = x + 15 + (w - 30 - (maxX - minX) * s) / 2;
    const oy = y + 31 + (h - 46 - (maxY - minY) * s) / 2;
    for (const c of cars) {
      const prog = c.state?.totalProgress ?? c.state?.progress ?? 0;
      const pt = game.trackPointAt(track, prog);
      if (!pt) continue;
      const X = ox + (pt.x - minX) * s, Y = oy + (pt.y - minY) * s;
      ctx.fillStyle = c.isPlayer ? AMBER : (c.driver?.color || "#fff");
      ctx.beginPath();
      ctx.arc(X, Y, c.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (c.isPlayer) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }
}

function drawCornerBox(ctx, game) {
  const c = game.nextCorner;
  if (!c) return;
  const x = 440, y = 700, w = 400, h = 84;
  panel(ctx, x, y, w, h);
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText("NEXT CORNER", x + 16, y + 22);
  ctx.fillStyle = WHITE;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText(c.name || "Corner", x + 16, y + 50);
  ctx.fillStyle = AMBER;
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`BRAKE ${Math.round(c.brakeDist ?? 0)}m`, x + w - 16, y + 32);
  ctx.fillStyle = TEAL;
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillText(`APEX ${Math.round(c.apex ?? 0)}`, x + w - 16, y + 54);
  // Rating line (shown after a corner is completed).
  if (c.rating) {
    ctx.textAlign = "left";
    ctx.fillStyle = c.rating === "PERFECT" ? AMBER : c.rating === "GOOD" ? TEAL : "#f87171";
    ctx.font = "bold 15px system-ui, sans-serif";
    const delta = c.delta != null ? `  ${c.delta >= 0 ? "+" : ""}${c.delta.toFixed(2)}s` : "";
    ctx.fillText(`${c.rating}${delta}`, x + 16, y + 72);
  }
}

function drawBanners(ctx, game) {
  ctx.textAlign = "center";
  if (game.showFinalLap) {
    ctx.fillStyle = AMBER;
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.fillText("FINAL LAP", 640, 180);
  }
  if (game.showFinish) {
    panel(ctx, 440, 140, 400, 90, 0.88);
    ctx.fillStyle = AMBER;
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.fillText("FINISH", 640, 180);
    ctx.fillStyle = WHITE;
    ctx.font = "bold 18px system-ui, sans-serif";
    ctx.fillText(`P${game.playerPosition || 1}  •  ${fmtTime(game.raceTime || 0)}`, 640, 210);
  }
}

function drawCountdown(ctx, game) {
  // Dim the scene slightly, then 5 lights in a row.
  ctx.fillStyle = "rgba(2,6,16,0.45)";
  ctx.fillRect(0, 0, 1280, 800);
  const lights = game.countdownLights ?? 0;
  const go = game.countdownGo;
  ctx.textAlign = "center";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 30px system-ui, sans-serif";
  ctx.fillText(go ? "GO!" : "GET READY", 640, 250);
  for (let i = 0; i < 5; i++) {
    const x = 640 - 2 * 72 + i * 72;
    const lit = go ? false : i < lights;
    ctx.fillStyle = go ? "#22c55e" : lit ? "#ef4444" : "#334155";
    ctx.beginPath();
    ctx.arc(x, 330, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(248,250,252,0.4)";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (lit && !go) {
      ctx.fillStyle = "rgba(239,68,68,0.25)";
      ctx.beginPath();
      ctx.arc(x, 330, 42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = MUTED;
  ctx.font = "18px system-ui, sans-serif";
  ctx.fillText(game.track?.name || "", 640, 420);
}

function drawPause(ctx, game) {
  ctx.fillStyle = "rgba(2,6,16,0.6)";
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = "center";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText("PAUSED", 640, 360);
  ctx.fillStyle = MUTED;
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText("Press P to resume  •  R to restart  •  M to mute", 640, 404);
}

function drawResults(ctx, game) {
  const res = game.results || {};
  const rows = res.standings || game.standings || [];
  ctx.fillStyle = "rgba(2,6,16,0.82)";
  ctx.fillRect(0, 0, 1280, 800);
  ctx.textAlign = "center";
  ctx.fillStyle = AMBER;
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.fillText("RACE RESULTS", 640, 90);
  ctx.fillStyle = WHITE;
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.fillText(`${game.track?.name || ""}  •  You finished P${res.playerPosition || game.playerPosition || 1}`, 640, 128);

  // Standings table (left).
  panel(ctx, 90, 160, 560, 420);
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("POS", 116, 190);
  ctx.fillText("DRIVER", 170, 190);
  ctx.fillText("BEST LAP", 430, 190);
  ctx.fillText("TOTAL", 540, 190);
  rows.forEach((row, i) => {
    const y = 224 + i * 52;
    const isPlayer = !!row.isPlayer;
    if (isPlayer) {
      ctx.fillStyle = "rgba(251,191,36,0.14)";
      rr(ctx, 102, y - 24, 536, 44, 8);
      ctx.fill();
    }
    ctx.fillStyle = isPlayer ? AMBER : WHITE;
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(`${i + 1}`, 116, y);
    ctx.fillStyle = row.color || TEAL;
    ctx.fillRect(148, y - 14, 12, 12);
    ctx.fillStyle = isPlayer ? AMBER : WHITE;
    ctx.font = (isPlayer ? "bold " : "") + "18px system-ui, sans-serif";
    ctx.fillText(row.name || "", 170, y);
    ctx.fillStyle = MUTED;
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(fmtTime(row.bestLap), 430, y);
    ctx.fillText(fmtTime(row.totalTime), 540, y);
  });

  // Per-lap times (right, top).
  panel(ctx, 680, 160, 510, 190);
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("YOUR LAPS", 706, 190);
  const laps = res.lapTimes || game.playerCar?.state?.lapTimes || [];
  laps.forEach((t, i) => {
    ctx.fillStyle = WHITE;
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.fillText(`Lap ${i + 1}`, 706, 226 + i * 34);
    ctx.fillStyle = t === game.bestLap ? AMBER : TEAL;
    ctx.textAlign = "right";
    ctx.fillText(fmtTime(t), 1164, 226 + i * 34);
    ctx.textAlign = "left";
  });
  if (!laps.length) {
    ctx.fillStyle = MUTED;
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("No completed laps.", 706, 226);
  }

  // Driver report (right, bottom).
  const rep = res.report || {};
  panel(ctx, 680, 370, 510, 210);
  ctx.textAlign = "left";
  ctx.fillStyle = MUTED;
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.fillText("DRIVER REPORT", 706, 400);
  const lines = [
    ["Clean corners", `${rep.cleanCorners ?? 0} / ${rep.cornersTotal ?? (game.track?.corners?.length || 0) * 3}`],
    ["Overtakes", `${rep.overtakes ?? 0}`],
    ["Top speed", `${Math.round(rep.topSpeedKmh ?? 0)} km/h`],
    ["Tyre wear", `${Math.round(rep.tyreWear ?? 0)}%`],
    ["Best lap", fmtTime(game.bestLap)],
  ];
  lines.forEach(([k, v], i) => {
    const y = 436 + i * 28;
    ctx.fillStyle = WHITE;
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(k, 706, y);
    ctx.fillStyle = AMBER;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(v, 1164, y);
    ctx.textAlign = "left";
  });

  ctx.textAlign = "center";
  ctx.fillStyle = WHITE;
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("Press R to race again  •  Press ENTER for the menu", 640, 640);
}

export function drawHud(ctx, game) {
  if (!game) return;
  switch (game.state) {
    case "menu":
      drawMenu(ctx, game);
      break;
    case "tracks":
      drawTracks(ctx, game);
      break;
    case "results":
      drawResults(ctx, game);
      break;
    case "countdown":
      // Race scene is drawn underneath by render.js; HUD adds the lights.
      drawRaceHud(ctx, game);
      drawCountdown(ctx, game);
      break;
    case "race":
      drawRaceHud(ctx, game);
      if (game.paused) drawPause(ctx, game);
      break;
    default:
      drawRaceHud(ctx, game);
      break;
  }
}
