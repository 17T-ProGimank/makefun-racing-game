// render.js — world-space rendering for Tidebreak Night GP.
// Draws the night-harbour track, props, rain, cars and effects.
// Camera is zoomed in on the player car; only part of the track is visible.
// Exports drawScene(ctx, game) and drawTrackPreview(ctx, track, w, h).

// ---- small deterministic helpers (no Math.random at render time) ----
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function trackPath(ctx, track) {
  const pts = track.points;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawBackground(ctx, game, cam) {
  // Dark navy harbour water, drawn in screen space so it always covers.
  const g = ctx.createLinearGradient(0, 0, 0, 800);
  g.addColorStop(0, "#0b1220");
  g.addColorStop(0.55, "#0a1626");
  g.addColorStop(1, "#081120");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 800);

  // Subtle water grid, scrolling with the camera so it feels like a world.
  ctx.save();
  ctx.strokeStyle = "rgba(45,212,191,0.055)";
  ctx.lineWidth = 1;
  const step = 120;
  const ox = -((cam.x * cam.zoom) % step);
  const oy = -((cam.y * cam.zoom) % step);
  ctx.beginPath();
  for (let x = ox; x <= 1280; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, 800); }
  for (let y = oy; y <= 800; y += step) { ctx.moveTo(0, y); ctx.lineTo(1280, y); }
  ctx.stroke();
  // Faint amber harbour glow blobs (fixed world positions, cheap radial fills).
  ctx.fillStyle = "rgba(251,191,36,0.045)";
  for (let i = 0; i < 6; i++) {
    const wx = (hash(i * 3 + 1) - 0.5) * 6000;
    const wy = (hash(i * 3 + 2) - 0.5) * 6000;
    const sx = (wx - cam.x) * cam.zoom + 640;
    const sy = (wy - cam.y) * cam.zoom + 400;
    if (sx < -200 || sx > 1480 || sy < -200 || sy > 1000) continue;
    ctx.beginPath();
    ctx.arc(sx, sy, 180, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrack(ctx, game) {
  const track = game.track;
  if (!track || !track.points || track.points.length < 3) return;
  const w = track.width || 140;

  // Amber edge glow / kerb.
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  trackPath(ctx, track);
  ctx.strokeStyle = "rgba(251,191,36,0.55)";
  ctx.lineWidth = w + 18;
  ctx.stroke();
  // Asphalt.
  trackPath(ctx, track);
  ctx.strokeStyle = "#232f42";
  ctx.lineWidth = w;
  ctx.stroke();
  // Inner asphalt shading (slightly lighter centre).
  trackPath(ctx, track);
  ctx.strokeStyle = "#2a3850";
  ctx.lineWidth = w - 26;
  ctx.stroke();
  // Dashed centre line.
  trackPath(ctx, track);
  ctx.strokeStyle = "rgba(251,191,36,0.5)";
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Edge lines.
  trackPath(ctx, track);
  ctx.strokeStyle = "rgba(45,212,191,0.65)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  drawStartLine(ctx, track);
  drawPads(ctx, track);
  drawSlicks(ctx, track);
  drawProps(ctx, game);
}

function drawStartLine(ctx, track) {
  const s = track.start;
  if (!s) return;
  const a = s.angle || 0;
  const w = (track.width || 140) / 2;
  const px = Math.cos(a);
  const py = Math.sin(a);
  const nx = -py;
  const ny = px;
  // Checkered band across the track, 14px deep along the racing line.
  const cols = 10;
  const rows = 2;
  const cellW = (w * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - 0.5) * 14;
      const across = -w + c * cellW;
      const cx = s.x + px * along + nx * across;
      const cy = s.y + py * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? "#f8fafc" : "#0f172a";
      ctx.fillRect(cx - cellW / 2, cy - 7, cellW + 1, 14);
    }
  }
}

function drawPads(ctx, track) {
  const pads = track.pads || [];
  for (const p of pads) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle || 0);
    // Cyan glow pad + chevrons pointing forward.
    ctx.fillStyle = "rgba(34,211,238,0.25)";
    ctx.fillRect(-26, -30, 52, 60);
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 3;
    ctx.strokeRect(-26, -30, 52, 60);
    ctx.fillStyle = "#67e8f9";
    for (let i = -1; i <= 1; i++) {
      const y = i * 18;
      ctx.beginPath();
      ctx.moveTo(-14, y - 8);
      ctx.lineTo(10, y);
      ctx.lineTo(-14, y + 8);
      ctx.lineTo(-6, y);
      ctx.lineTo(2, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawSlicks(ctx, track) {
  const slicks = track.slicks || [];
  for (const s of slicks) {
    ctx.save();
    ctx.translate(s.x, s.y);
    // Dark glossy oil blob with a teal sheen arc.
    ctx.fillStyle = "rgba(2,6,16,0.92)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 22, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(45,212,191,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 14, 0.4, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    ctx.fillStyle = "rgba(148,163,184,0.35)";
    ctx.beginPath();
    ctx.ellipse(-8, -5, 8, 4, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawProps(ctx, game) {
  const track = game.track;
  const pts = track.points;
  // Containers: small amber/teal rectangles parked just outside the track.
  for (let i = 0; i < pts.length; i += 3) {
    const p = pts[i];
    const n = hash(i * 7 + 5);
    if (n < 0.45) continue;
    const off = (track.width || 140) / 2 + 46 + hash(i) * 60;
    const ang = Math.atan2(pts[(i + 1) % pts.length][1] - p[1], pts[(i + 1) % pts.length][0] - p[0]);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const cx = p[0] + nx * off * (n > 0.7 ? -1 : 1);
    const cy = p[1] + ny * off * (n > 0.7 ? -1 : 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + hash(i * 2) * 0.6);
    ctx.fillStyle = n > 0.82 ? "#b45309" : n > 0.62 ? "#0f766e" : "#334155";
    ctx.fillRect(-34, -14, 68, 28);
    ctx.strokeStyle = "rgba(251,191,36,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-34, -14, 68, 28);
    ctx.restore();
  }
  // Cranes: tall posts with a jib arm, every ~9th point, amber lights on top.
  for (let i = 0; i < pts.length; i += 9) {
    const p = pts[i];
    const ang = Math.atan2(pts[(i + 1) % pts.length][1] - p[1], pts[(i + 1) % pts.length][0] - p[0]);
    const off = (track.width || 140) / 2 + 150;
    const cx = p[0] - Math.sin(ang) * off;
    const cy = p[1] + Math.cos(ang) * off;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -110);
    ctx.lineTo(90, -110);
    ctx.moveTo(0, -110);
    ctx.lineTo(-30, -70);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(0, -112, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(251,191,36,0.25)";
    ctx.beginPath();
    ctx.arc(0, -112, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Lantern posts along the track: small amber dots with a glow.
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    const ang = Math.atan2(pts[(i + 1) % pts.length][1] - p[1], pts[(i + 1) % pts.length][0] - p[0]);
    const off = (track.width || 140) / 2 + 14;
    const lx = p[0] + Math.cos(ang + Math.PI / 2) * off;
    const ly = p[1] + Math.sin(ang + Math.PI / 2) * off;
    ctx.fillStyle = "rgba(251,191,36,0.28)";
    ctx.beginPath();
    ctx.arc(lx, ly, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTyreMarks(ctx, game) {
  const marks = game.tyreMarks || [];
  ctx.save();
  ctx.strokeStyle = "rgba(2,6,16,0.55)";
  ctx.lineCap = "round";
  for (const m of marks) {
    ctx.lineWidth = m.width || 5;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSparks(ctx, game) {
  const sparks = game.sparks || [];
  for (const s of sparks) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCar(ctx, car, isPlayer) {
  const st = car.state;
  if (!st) return;
  const cls = car.carClass || {};
  const color = cls.color || car.driver?.color || "#2dd4bf";
  const accent = cls.accent || "#fbbf24";
  const shape = cls.shape || "wedge";
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle || 0);
  // Headlight cone (forward = +x in car space).
  const hg = ctx.createLinearGradient(18, 0, 150, 0);
  hg.addColorStop(0, "rgba(254,243,199,0.30)");
  hg.addColorStop(1, "rgba(254,243,199,0)");
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(18, -8);
  ctx.lineTo(150, -52);
  ctx.lineTo(150, 52);
  ctx.lineTo(18, 8);
  ctx.closePath();
  ctx.fill();
  // Body silhouette by shape.
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(2,6,16,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (shape === "dart") {
    ctx.moveTo(26, 0); ctx.lineTo(6, -11); ctx.lineTo(-22, -9);
    ctx.lineTo(-26, 0); ctx.lineTo(-22, 9); ctx.lineTo(6, 11);
  } else if (shape === "box") {
    ctx.moveTo(22, -11); ctx.lineTo(22, 11); ctx.lineTo(-24, 11); ctx.lineTo(-24, -11);
  } else { // wedge (default)
    ctx.moveTo(26, 0); ctx.lineTo(14, -12); ctx.lineTo(-18, -12);
    ctx.lineTo(-24, -6); ctx.lineTo(-24, 6); ctx.lineTo(-18, 12); ctx.lineTo(14, 12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cabin / accent stripe.
  ctx.fillStyle = accent;
  ctx.fillRect(-6, -7, 16, 14);
  ctx.fillStyle = "rgba(2,6,16,0.55)";
  ctx.fillRect(-2, -5, 9, 10);
  // Headlights.
  ctx.fillStyle = "#fef9c3";
  ctx.fillRect(20, -10, 4, 5);
  ctx.fillRect(20, 5, 4, 5);
  // Brake lights (bright red when slowing / handbrake).
  const braking = car.input?.down || car.input?.handbrake || st.braking;
  ctx.fillStyle = braking ? "#ef4444" : "#7f1d1d";
  ctx.fillRect(-26, -10, 4, 5);
  ctx.fillRect(-26, 5, 4, 5);
  // Player ring so the player car is always identifiable.
  if (isPlayer) {
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(-6, -34);
    ctx.lineTo(6, -34);
    ctx.closePath();
    ctx.fill();
  }
  // Drift boost glow.
  if (st.drifting) {
    ctx.strokeStyle = "rgba(45,212,191,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Driver tag above the car.
  ctx.save();
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = isPlayer ? "#fbbf24" : "rgba(226,232,240,0.85)";
  ctx.fillText(car.driver?.name || "", st.x, st.y - 42);
  ctx.restore();
}

function drawRain(ctx, game) {
  const rain = game.rain || [];
  ctx.save();
  ctx.strokeStyle = "rgba(148,197,255,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of rain) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 6, d.y + 16);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx, game) {
  const player = game.playerCar?.state || game.carStates?.[0]?.state;
  const cam = game.camera || { x: 0, y: 0, zoom: 1 };
  if (player) {
    cam.x = player.x;
    cam.y = player.y;
  }
  const zoom = cam.zoom || 1;
  ctx.save();
  drawBackground(ctx, game, cam);
  // World transform: camera centred on the player car.
  ctx.translate(640, 400);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, game);
  drawTyreMarks(ctx, game);
  // Cars sorted so the player draws last (on top).
  const cars = (game.carStates || []).slice().sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const c of cars) drawCar(ctx, c, !!c.isPlayer);
  drawSparks(ctx, game);
  ctx.restore();
  // Rain is screen-space, over the world.
  drawRain(ctx, game);
  // Vignette for the night mood.
  const vg = ctx.createRadialGradient(640, 400, 320, 640, 400, 720);
  vg.addColorStop(0, "rgba(2,6,16,0)");
  vg.addColorStop(1, "rgba(2,6,16,0.42)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 1280, 800);
}

export function drawTrackPreview(ctx, track, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#0f1b2e";
  ctx.fillRect(0, 0, w, h);
  if (!track || !track.points || track.points.length < 3) { ctx.restore(); return; }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of track.points) {
    minX = Math.min(minX, p[0]); minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]); maxY = Math.max(maxY, p[1]);
  }
  const pad = 14;
  const sx = (w - pad * 2) / Math.max(1, maxX - minX);
  const sy = (h - pad * 2) / Math.max(1, maxY - minY);
  const s = Math.min(sx, sy);
  const ox = pad + (w - pad * 2 - (maxX - minX) * s) / 2;
  const oy = pad + (h - pad * 2 - (maxY - minY) * s) / 2;
  const px = (x) => ox + (x - minX) * s;
  const py = (y) => oy + (y - minY) * s;
  ctx.beginPath();
  ctx.moveTo(px(track.points[0][0]), py(track.points[0][1]));
  for (let i = 1; i < track.points.length; i++) ctx.lineTo(px(track.points[i][0]), py(track.points[i][1]));
  ctx.closePath();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 10;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = "#2dd4bf";
  ctx.lineWidth = 5;
  ctx.stroke();
  if (track.start) {
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(px(track.start.x), py(track.start.y), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const p of track.pads || []) {
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
