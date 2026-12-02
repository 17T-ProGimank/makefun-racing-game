// Rendering: the world (grass, shore, trees, asphalt with curbs, chequered
// start line, boost pads and oil slicks), the cars with tyre marks and sparks,
// and the camera that follows the player. All drawing is plain canvas 2D.

import { CAR_LENGTH, CAR_WIDTH, VIEW_H, VIEW_W, mulberry32, WORLD_SEED } from './config.js';
import { pointAt, wrapS } from './track.js';

/** Decorative trees and bushes, placed once from the fixed seed. */
function scatterDecor(track) {
  const rng = mulberry32(WORLD_SEED);
  const trees = [];
  const def = track.def;
  const xs = def.points.map((p) => p[0]);
  const ys = def.points.map((p) => p[1]);
  const minX = Math.min(...xs) - 120;
  const maxX = Math.max(...xs) + 120;
  const minY = Math.min(...ys) - 120;
  const maxY = Math.max(...ys) + 120;
  for (let i = 0; i < 260; i += 1) {
    const x = minX + rng() * (maxX - minX);
    const y = minY + rng() * (maxY - minY);
    // Keep trees off the road: nearest sample must be well clear.
    let clear = true;
    for (let k = 0; k < track.pts.length; k += 16) {
      const p = track.pts[k];
      if (Math.hypot(p[0] - x, p[1] - y) < track.halfWidth + 46) {
        clear = false;
        break;
      }
    }
    if (clear) trees.push({ x, y, r: 9 + rng() * 13, shade: rng() });
  }
  return trees;
}

export function makeWorld(track) {
  return { trees: scatterDecor(track) };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTree(ctx, tree) {
  ctx.fillStyle = tree.shade > 0.5 ? '#2c7a3f' : '#35914a';
  ctx.beginPath();
  ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

/** The chequered start/finish line across the road at s = 0. */
function drawStartLine(ctx, track) {
  const p = pointAt(track, 0);
  const half = track.halfWidth;
  const cols = 8;
  for (let i = 0; i < cols; i += 1) {
    const f0 = -half + (2 * half * i) / cols;
    const f1 = -half + (2 * half * (i + 1)) / cols;
    for (let row = 0; row < 2; row += 1) {
      ctx.fillStyle = (i + row) % 2 === 0 ? '#111' : '#fff';
      const x0 = p.x - Math.sin(p.angle) * f0 - Math.cos(p.angle) * (row === 0 ? 9 : 0);
      const y0 = p.y + Math.cos(p.angle) * f0 - Math.sin(p.angle) * (row === 0 ? 9 : 0);
      const x1 = p.x - Math.sin(p.angle) * f1 - Math.cos(p.angle) * (row === 0 ? 9 : 0);
      const y1 = p.y + Math.cos(p.angle) * f1 - Math.sin(p.angle) * (row === 0 ? 9 : 0);
      const x2 = p.x - Math.sin(p.angle) * f1 - Math.cos(p.angle) * (row === 0 ? 0 : 9);
      const y2 = p.y + Math.cos(p.angle) * f1 - Math.sin(p.angle) * (row === 0 ? 0 : 9);
      const x3 = p.x - Math.sin(p.angle) * f0 - Math.cos(p.angle) * (row === 0 ? 0 : 9);
      const y3 = p.y + Math.cos(p.angle) * f0 - Math.sin(p.angle) * (row === 0 ? 0 : 9);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawHazards(ctx, track, time) {
  // Boost pads: cyan chevrons that pulse.
  for (const pad of track.boosts) {
    const p = pointAt(track, pad.s);
    const x = p.x - Math.sin(p.angle) * pad.lateral;
    const y = p.y + Math.cos(p.angle) * pad.lateral;
    const pulse = 0.65 + 0.35 * Math.sin(time * 5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.angle);
    ctx.fillStyle = `rgba(0,229,255,${0.55 * pulse})`;
    roundRect(ctx, -26, -30, 52, 60, 8);
    ctx.fill();
    ctx.fillStyle = '#062a33';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('»', 0, 1);
    ctx.restore();
  }
  // Oil slicks: dark glossy blobs.
  for (const slick of track.oils) {
    const p = pointAt(track, slick.s);
    const x = p.x - Math.sin(p.angle) * slick.lateral;
    const y = p.y + Math.cos(p.angle) * slick.lateral;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#14101e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,90,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-6, -3, 12, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The whole world: shore, grass, trees, road, markings, hazards, skid marks. */
export function drawWorld(ctx, track, world, skidMarks, time) {
  // Shore and sea along one edge, grass everywhere else.
  ctx.fillStyle = '#4caf6d';
  ctx.fillRect(-400, -400, 2200, 1700);
  if (track.def.water === 'bottom') {
    ctx.fillStyle = '#e8d9a0';
    ctx.fillRect(-400, 830, 2200, 60);
    ctx.fillStyle = '#2fa8c9';
    ctx.fillRect(-400, 890, 2200, 400);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const y = 920 + i * 52;
      ctx.beginPath();
      for (let x = -400; x <= 1800; x += 40) {
        const yy = y + Math.sin(x * 0.01 + time * 1.4 + i) * 5;
        if (x === -400) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#e8d9a0';
    ctx.fillRect(1240, -400, 60, 1700);
    ctx.fillStyle = '#2fa8c9';
    ctx.fillRect(1300, -400, 500, 1700);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const x = 1330 + i * 52;
      ctx.beginPath();
      for (let y = -400; y <= 1300; y += 40) {
        const xx = x + Math.sin(y * 0.01 + time * 1.4 + i) * 5;
        if (y === -400) ctx.moveTo(xx, y);
        else ctx.lineTo(xx, y);
      }
      ctx.stroke();
    }
  }
  // Grass patches for texture.
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  const rng = mulberry32(WORLD_SEED + 7);
  for (let i = 0; i < 40; i += 1) {
    ctx.beginPath();
    ctx.ellipse(rng() * 1300, rng() * 900, 40 + rng() * 90, 25 + rng() * 60, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tree of world.trees) drawTree(ctx, tree);

  // Road: wide dark asphalt, red-white curbs, white edges, dashed centre.
  const pts = track.pts;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = track.halfWidth * 2 + 14;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#4a4f5c';
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  // Curbs: alternating red and white dashes along both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < pts.length; i += 8) {
      const a = pts[i];
      const b = pts[(i + 4) % pts.length];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx = -Math.sin(ang) * side;
      const ny = Math.cos(ang) * side;
      ctx.strokeStyle = (i / 8) % 2 === 0 ? '#e23b3b' : '#f5f5f5';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(a[0] + nx * (track.halfWidth + 3), a[1] + ny * (track.halfWidth + 3));
      ctx.lineTo(b[0] + nx * (track.halfWidth + 3), b[1] + ny * (track.halfWidth + 3));
      ctx.stroke();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
  drawHazards(ctx, track, time);

  // Tyre marks fade over a few seconds.
  for (const mark of skidMarks) {
    ctx.strokeStyle = `rgba(15,15,15,${Math.max(0, mark.life / 4) * 0.55})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
}

/** One car: body, nose, windshield, spoiler, number, headlights, sparks. */
export function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, -CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 8);
  ctx.fill();
  ctx.fillStyle = car.dark;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, 10, CAR_WIDTH, 8);
  ctx.fill();
  // Windshield and roof.
  ctx.fillStyle = '#1b2b3a';
  roundRect(ctx, -4, -CAR_WIDTH / 2 + 3, 14, CAR_WIDTH - 6, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(2, -CAR_WIDTH / 2 + 4, 3, CAR_WIDTH - 8);
  // Number roundel on the roof.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-12, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.isPlayer ? '1' : car.name[0], -12, 0.5);
  // Spoiler.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
  // Headlights.
  ctx.fillStyle = '#fff8c4';
  ctx.fillRect(CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 + 2, 3, 4);
  ctx.fillRect(CAR_LENGTH / 2 - 3, CAR_WIDTH / 2 - 6, 3, 4);
  // Player marker: a small floating chevron so the eye finds its car.
  if (car.isPlayer) {
    ctx.fillStyle = '#ffd23e';
    const bob = Math.sin(time * 4) * 2;
    ctx.beginPath();
    ctx.moveTo(0, -CAR_WIDTH / 2 - 12 + bob);
    ctx.lineTo(-7, -CAR_WIDTH / 2 - 20 + bob);
    ctx.lineTo(7, -CAR_WIDTH / 2 - 20 + bob);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Wall sparks.
  for (const spark of car.sparks) {
    ctx.fillStyle = `rgba(255,210,62,${spark.t / 0.35})`;
    ctx.beginPath();
    ctx.arc(spark.x + (Math.random() - 0.5) * 8, spark.y + (Math.random() - 0.5) * 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Camera: follows the player with smoothing, zooms out slightly at speed.
 * The drawn world spans x -400..1800, y -400..1300; when the view is wider
 * than the world the camera centres instead of showing void.
 */
export function cameraFor(player, speedRatio, wide) {
  const zoom = wide ? 0.58 : 0.82 - speedRatio * 0.1;
  const viewW = VIEW_W / zoom;
  const viewH = VIEW_H / zoom;
  const minX = -400;
  const maxX = 1800;
  const minY = -400;
  const maxY = 1300;
  const cx = viewW >= maxX - minX
    ? (minX + maxX) / 2
    : Math.max(minX + viewW / 2, Math.min(maxX - viewW / 2, player.x));
  const cy = viewH >= maxY - minY
    ? (minY + maxY) / 2
    : Math.max(minY + viewH / 2, Math.min(maxY - viewH / 2, player.y));
  return { x: cx, y: cy, zoom };
}
