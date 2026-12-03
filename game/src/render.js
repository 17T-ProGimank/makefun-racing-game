// render.js — canvas drawing for Sunbreak Coast GP: bright daytime coast,
// the full track overhead, big distinct cars, smoke, sparks, tyre marks,
// the start gantry and the checkered finish line.

export function computeView(track, area) {
  const b = track.bounds;
  // Expand by the full road width so the asphalt never clips the frame.
  const w = track.width;
  const bw = b.maxX - b.minX + w;
  const bh = b.maxY - b.minY + w;
  const pad = 26;
  const scale = Math.min((area.w - pad * 2) / bw, (area.h - pad * 2) / bh);
  const ox = area.x + (area.w - bw * scale) / 2 - (b.minX - w / 2) * scale;
  const oy = area.y + (area.h - bh * scale) / 2 - (b.minY - w / 2) * scale;
  return { scale, ox, oy };
}

export function worldToScreen(view, x, y) {
  return { x: x * view.scale + view.ox, y: y * view.scale + view.oy };
}

// ---------- scene ----------

export function drawScene(ctx, view, track, cars, marks, particles, opts) {
  const def = track.def;
  const W = ctx.canvas.width, H = ctx.canvas.height;

  // Sea: bright turquoise gradient with a deeper band at the bottom.
  const sea = ctx.createLinearGradient(0, 0, W * 0.4, H);
  sea.addColorStop(0, def.sea);
  sea.addColorStop(1, def.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, W, H);

  // Sun glints on the water (static, deterministic).
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 40; i++) {
    const gx = (i * 173) % W;
    const gy = (i * 97) % H;
    ctx.fillRect(gx, gy, 14, 2);
  }

  ctx.save();
  if (opts.shake > 0) {
    ctx.translate((Math.random() - 0.5) * opts.shake, (Math.random() - 0.5) * opts.shake);
  }
  // Sand: a soft island under the whole circuit.
  const b = track.bounds;
  const tl = worldToScreen(view, b.minX - 42, b.minY - 42);
  const br = worldToScreen(view, b.maxX + 42, b.maxY + 42);
  ctx.fillStyle = def.sand;
  roundRect(ctx, tl.x, tl.y, br.x - tl.x, br.y - tl.y, 60);
  ctx.fill();

  drawTrack(ctx, view, track);
  drawMarks(ctx, view, marks);
  drawParticles(ctx, view, particles);
  for (const car of cars) drawCar(ctx, view, car, opts);
  drawGantry(ctx, view, track, opts);
  // Track name, top-left of the track area (screen space, off the road).
  ctx.font = 'bold 22px Arial';
  ctx.fillStyle = 'rgba(60,40,20,0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(track.name.toUpperCase(), 216, 100);
  ctx.restore();

  if (opts.nitroLines) drawSpeedLines(ctx);
}

// ---------- track ----------

function traceCentreline(ctx, view, track) {
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const s = worldToScreen(view, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
}

function drawTrack(ctx, view, track) {
  const def = track.def;
  const w = track.width * view.scale;

  // Volcano cone in the infield (Volcano Ring).
  if (track.volcano) {
    const c = worldToScreen(view, 520, 400);
    const r = 95 * view.scale;
    const cone = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.3, r * 0.1, c.x, c.y, r);
    cone.addColorStop(0, '#8a5a3b');
    cone.addColorStop(0.7, '#6b4530');
    cone.addColorStop(1, '#54341f');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d2718';
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    // Lava glow ring.
    ctx.strokeStyle = 'rgba(255,123,36,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Decorations: palms and rocks outside the road.
  for (const d of track.decorations) {
    const s = worldToScreen(view, d.x, d.y);
    if (d.kind === 'palm') drawPalm(ctx, s.x, s.y, 13 * view.scale * d.s, d.rot);
    else {
      ctx.fillStyle = '#9c8a76';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7 * view.scale * d.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Asphalt: wide dark base, then the road, then edge lines.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx, view, track);
  ctx.strokeStyle = '#2e2a26';
  ctx.lineWidth = w + 10 * view.scale;
  ctx.stroke();
  traceCentreline(ctx, view, track);
  ctx.strokeStyle = def.bridgeStraight ? '#e8e2d4' : '#4a4640';
  ctx.lineWidth = w;
  ctx.stroke();
  // Sun-bleached asphalt centre.
  traceCentreline(ctx, view, track);
  ctx.strokeStyle = '#5d5850';
  ctx.lineWidth = w - 14 * view.scale;
  ctx.stroke();

  // Kerbs at the named corners: red/white dashes on the road edge.
  for (const corner of track.corners) {
    drawKerb(ctx, view, track, corner.at);
  }

  // Centre dashed line.
  ctx.setLineDash([18 * view.scale, 22 * view.scale]);
  traceCentreline(ctx, view, track);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.setLineDash([]);

  // Boost pads: cyan chevrons across the road.
  for (const pad of track.pads) drawPad(ctx, view, pad);
  // Oil slicks: glossy dark blobs.
  for (const slick of track.slicks) {
    const s = worldToScreen(view, slick.x, slick.y);
    ctx.fillStyle = 'rgba(20,16,24,0.85)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 16 * view.scale, 10 * view.scale, slick.at, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(140,80,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(s.x - 3, s.y - 2, 7 * view.scale, 4 * view.scale, slick.at, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bridge deck over the crossover (Crosswind Eight).
  if (track.bridge) {
    const s = worldToScreen(view, track.bridge.x, track.bridge.y);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(track.bridge.angle);
    const bw2 = w + 16 * view.scale;
    ctx.fillStyle = '#7a6a4f';
    roundRect(ctx, -bw2 / 2, -w * 0.75, bw2, w * 1.5, 8);
    ctx.fill();
    ctx.strokeStyle = '#f5f0e0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Start / finish: checkered band across the full road width.
  const start = track.sampleAt(0);
  const s0 = worldToScreen(view, start.x, start.y);
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(start.angle);
  const halfW = (track.width / 2) * view.scale;
  const cell = (track.width / 8) * view.scale;
  const band = 10 * view.scale;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-halfW + c * cell, -band / 2 + r * band / 2, cell, band / 2);
    }
  }
  ctx.restore();

  // (Track name is drawn in drawScene, top-left of the track area.)
}

function drawKerb(ctx, view, track, frac) {
  const len = 70;
  const halfW = track.width / 2;
  for (let i = 0; i < len; i += 14) {
    const p = track.sampleAt(frac * track.total + i - len / 2);
    const s = worldToScreen(view, p.x, p.y);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    ctx.fillStyle = (Math.floor(i / 14) % 2 === 0) ? '#e63946' : '#ffffff';
    ctx.save();
    ctx.translate(s.x + nx * halfW * view.scale, s.y + ny * halfW * view.scale);
    ctx.rotate(p.angle);
    ctx.fillRect(-7 * view.scale, -5 * view.scale, 14 * view.scale, 10 * view.scale);
    ctx.restore();
  }
}

function drawPad(ctx, view, pad) {
  const s = worldToScreen(view, pad.x, pad.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(pad.angle);
  ctx.fillStyle = '#00e5ff';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 10, -14);
    ctx.lineTo(i * 10 + 12, 0);
    ctx.lineTo(i * 10, 14);
    ctx.lineTo(i * 10 - 4, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPalm(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = '#2f9e44';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#8d6e3f';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- gantry ----------

function drawGantry(ctx, view, track, opts) {
  const start = track.sampleAt(0);
  const s = worldToScreen(view, start.x, start.y);
  const halfW = (track.width / 2) * view.scale;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(start.angle);
  // Posts + beam on the infield side of the road (local +y faces the
  // infield for every track's start straight).
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 5 * view.scale;
  ctx.beginPath();
  ctx.moveTo(-halfW - 6, halfW * 0.4);
  ctx.lineTo(-halfW - 6, halfW * 1.5);
  ctx.moveTo(halfW + 6, halfW * 0.4);
  ctx.lineTo(halfW + 6, halfW * 1.5);
  ctx.moveTo(-halfW - 6, halfW * 1.5);
  ctx.lineTo(halfW + 6, halfW * 1.5);
  ctx.stroke();
  // Start lights: 3 red, then green on GO.
  const lights = opts.countdownLights || [false, false, false];
  const go = opts.countdownGo;
  for (let i = 0; i < 3; i++) {
    const lx = -26 * view.scale + i * 26 * view.scale;
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.arc(lx, halfW * 1.5, 9 * view.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = go ? '#2ee66b' : (lights[i] ? '#ff3b30' : '#441111');
    ctx.beginPath();
    ctx.arc(lx, halfW * 1.5, 6 * view.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- cars ----------

export function drawCar(ctx, view, car, opts) {
  const s = worldToScreen(view, car.x, car.y);
  const k = view.scale * 1.45; // cars drawn big so 8 read clearly
  const L = car.stats.length * k;
  const Wd = car.stats.width * k;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 0.52, Wd * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  const c = car.car;
  ctx.fillStyle = c.dark;
  // Wheels (all shapes): 4 dark blocks poking out.
  const wheelL = L * 0.22, wheelW = Wd * 0.22;
  for (const [wx, wy] of [[L * 0.30, -Wd * 0.52], [L * 0.30, Wd * 0.52], [-L * 0.30, -Wd * 0.52], [-L * 0.30, Wd * 0.52]]) {
    ctx.fillRect(wx - wheelL / 2, wy - wheelW / 2, wheelL, wheelW);
  }

  ctx.fillStyle = c.color;
  if (c.shape === 'dart') {
    // Open-wheel dart: narrow body, big wings.
    ctx.fillRect(-L * 0.5, -Wd * 0.28, L, Wd * 0.56);
    ctx.fillRect(L * 0.42, -Wd * 0.5, L * 0.08, Wd);       // front wing
    ctx.fillRect(-L * 0.5, -Wd * 0.5, L * 0.07, Wd);       // rear wing
    ctx.fillStyle = c.accent;
    ctx.fillRect(-L * 0.08, -Wd * 0.2, L * 0.3, Wd * 0.4); // cockpit stripe
  } else if (c.shape === 'gt') {
    // GT coupe: body + roof + windscreen.
    roundRect(ctx, -L * 0.5, -Wd * 0.5, L, Wd, Wd * 0.28);
    ctx.fill();
    ctx.fillStyle = c.accent;
    roundRect(ctx, -L * 0.18, -Wd * 0.36, L * 0.36, Wd * 0.72, Wd * 0.2);
    ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(L * 0.18, -Wd * 0.3, L * 0.06, Wd * 0.6);
  } else if (c.shape === 'pickup') {
    // Chunky pickup: cab at the front, open bed at the back.
    roundRect(ctx, -L * 0.5, -Wd * 0.5, L, Wd, 3);
    ctx.fill();
    ctx.fillStyle = c.dark;
    ctx.fillRect(-L * 0.48, -Wd * 0.42, L * 0.34, Wd * 0.84); // bed
    ctx.fillStyle = c.accent;
    ctx.fillRect(L * 0.02, -Wd * 0.42, L * 0.3, Wd * 0.84);   // cab
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(L * 0.1, -Wd * 0.34, L * 0.14, Wd * 0.68);   // windscreen
  } else {
    // Sleek prototype: low wedge + fin + canopy.
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.lineTo(L * 0.18, -Wd * 0.5);
    ctx.lineTo(-L * 0.42, -Wd * 0.42);
    ctx.lineTo(-L * 0.5, 0);
    ctx.lineTo(-L * 0.42, Wd * 0.42);
    ctx.lineTo(L * 0.18, Wd * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.ellipse(-L * 0.05, 0, L * 0.22, Wd * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.dark;
    ctx.fillRect(-L * 0.5, -Wd * 0.1, L * 0.12, Wd * 0.2); // fin
  }

  // Nitro flame behind the car.
  if (car.nitroActive) {
    ctx.fillStyle = '#ff9f0a';
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -Wd * 0.2);
    ctx.lineTo(-L * 0.5 - 14 - Math.random() * 10, 0);
    ctx.lineTo(-L * 0.5, Wd * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -Wd * 0.1);
    ctx.lineTo(-L * 0.5 - 8 - Math.random() * 6, 0);
    ctx.lineTo(-L * 0.5, Wd * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Player marker: chevron + YOU tag above the player's car.
  if (car.isPlayer && opts.showPlayerTag !== false) {
    ctx.save();
    ctx.translate(s.x, s.y - (Wd * 0.9 + 10));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText('YOU', 0, -8);
    ctx.fillText('YOU', 0, -8);
    ctx.restore();
  }

  // Position number on the roof, always upright on screen so it reads
  // whichever way the car points.
  ctx.font = 'bold ' + Math.max(11, 12 * k) + 'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(String(car.position), s.x, s.y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(car.position), s.x, s.y);
}

// ---------- effects ----------

function drawMarks(ctx, view, marks) {
  ctx.strokeStyle = 'rgba(20,18,16,0.4)';
  ctx.lineWidth = 3 * view.scale;
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.globalAlpha = Math.max(0, m.life / m.maxLife) * 0.5;
    const a = worldToScreen(view, m.x1, m.y1);
    const b = worldToScreen(view, m.x2, m.y2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, view, particles) {
  for (const p of particles) {
    const s = worldToScreen(view, p.x, p.y);
    const t = p.life / p.maxLife;
    if (p.kind === 'smoke') {
      ctx.fillStyle = 'rgba(230,230,230,' + (0.55 * t) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.r * view.scale * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.strokeStyle = 'rgba(255,200,60,' + t + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - p.vx * 0.06 * view.scale, s.y - p.vy * 0.06 * view.scale);
      ctx.stroke();
    }
  }
}

function drawSpeedLines(ctx) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = (i * 61) % H;
    const x = W - ((i * 37) % 220);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 60 + (i % 3) * 30, y);
    ctx.stroke();
  }
}

// Mini track outline for the track-select screen.
export function drawTrackMini(ctx, track, x, y, w, h) {
  const b = track.bounds;
  const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
  const scale = Math.min((w - 16) / bw, (h - 16) / bh);
  const ox = x + (w - bw * scale) / 2 - b.minX * scale;
  const oy = y + (h - bh * scale) / 2 - b.minY * scale;
  ctx.save();
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const sx = p.x * scale + ox, sy = p.y * scale + oy;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#ff3b30';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Start line tick.
  const st = track.sampleAt(0);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.arc(st.x * scale + ox, st.y * scale + oy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
