// HUD and screens: the race overlay (lap, position, timer, speed, minimap),
// the countdown lights, the menu with track and car pickers, and the results
// table. Buttons are drawn rects; main.js hit-tests clicks against them.

import { RACE_LAPS, VIEW_H, VIEW_W, formatTime, ordinal } from './config.js';
import { pointAt } from './track.js';

export function makeButton(x, y, w, h, label) {
  return { x, y, w, h, label };
}

export function hitButton(button, click) {
  return click.x >= button.x && click.x <= button.x + button.w
    && click.y >= button.y && click.y <= button.y + button.h;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** The race overlay: lap and position top-left, timer top-right, speed and minimap. */
export function drawHUD(ctx, state) {
  const { player, cars, track, raceTime } = state;
  const place = state.position;
  const lap = Math.min(player.lap, RACE_LAPS);
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap and position.
  panel(ctx, 16, 14, 250, 84);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${lap}/${RACE_LAPS}`, 32, 48);
  ctx.fillStyle = place === 1 ? '#ffd23e' : '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(ordinal(place), 32, 82);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px sans-serif';
  ctx.fillText('POSITION', 150, 80);

  // Top-right: race time and best lap.
  panel(ctx, VIEW_W - 266, 14, 250, 84);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(raceTime), VIEW_W - 32, 48);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '16px sans-serif';
  ctx.fillText(`BEST ${formatTime(player.bestLap)}`, VIEW_W - 32, 82);

  // Bottom-right: speedometer.
  const kmh = Math.round(player.speed * 0.38);
  panel(ctx, VIEW_W - 216, VIEW_H - 96, 200, 80);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, VIEW_W - 78, VIEW_H - 34);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 34);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 24, 168, 6);
  ctx.fillStyle = player.boostTimer > 0 ? '#00e5ff' : '#ffd23e';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 24, 168 * Math.min(1, player.speed / 560), 6);

  // Off-track and oil warnings, on a dark pill so they read over any ground.
  const warning = player.offTrack ? 'OFF TRACK — SLOWING DOWN' : player.oilTimer > 0 ? 'OIL SLICK — NO GRIP!' : null;
  if (warning) {
    ctx.font = 'bold 20px sans-serif';
    const w = ctx.measureText(warning).width + 36;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 148, w, 40);
    ctx.fillStyle = player.offTrack ? '#ffb020' : '#d9b8ff';
    ctx.textAlign = 'center';
    ctx.fillText(warning, VIEW_W / 2, VIEW_H - 121);
  }

  drawMinimap(ctx, track, cars, player);
}

/** Bottom-left minimap: the whole circuit shape with every car as a dot. */
function drawMinimap(ctx, track, cars, player) {
  const mw = 190;
  const mh = 132;
  const mx = 16;
  const my = VIEW_H - mh - 16;
  panel(ctx, mx, my, mw, mh);
  const scale = Math.min((mw - 24) / 1300, (mh - 24) / 900);
  const ox = mx + 12 + (mw - 24 - 1300 * scale) / 2;
  const oy = my + 12 + (mh - 24 - 900 * scale) / 2;
  const pts = track.pts;
  ctx.strokeStyle = '#8a93a6';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(ox + pts[0][0] * scale, oy + pts[0][1] * scale);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(ox + pts[i][0] * scale, oy + pts[i][1] * scale);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#e8ecf2';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Start line tick.
  const s0 = pointAt(track, 0);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + (s0.x - 14) * scale, oy + s0.y * scale);
  ctx.lineTo(ox + (s0.x + 14) * scale, oy + s0.y * scale);
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car === player ? '#fff' : car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car === player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car === player) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

/** Countdown lights: three red lamps, then green GO. */
export function drawCountdown(ctx, count) {
  const cx = VIEW_W / 2;
  const cy = 190;
  ctx.fillStyle = 'rgba(10,14,22,0.78)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, cy - 44, 300, 88, 16);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = count <= 3 - i;
    ctx.fillStyle = lit ? '#ff2e2e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx - 84 + i * 84, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(cx - 84 + i * 84 - 8, cy - 9, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(count > 0 ? `${count}` : 'GO!', cx, cy + 92);
}

/** Big centre message (e.g. FINAL LAP, WRONG WAY handled by main). */
export function drawCentreBanner(ctx, text, sub) {
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  const w = 560;
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - w / 2, 250, w, 96, 16);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, 300);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(sub, VIEW_W / 2, 330);
  }
}

/**
 * The menu: title, two track cards, two car cards, start button, controls.
 * Returns the clickable buttons for main.js to hit-test.
 */
export function drawMenu(ctx, tracks, cars, trackIndex, carIndex, time) {
  ctx.fillStyle = '#123a2e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun, sea and a hint of the circuit behind the title.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(1120, 110, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2fa8c9';
  ctx.fillRect(0, 560, VIEW_W, 160);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    const y = 590 + i * 38;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 40) {
      const yy = y + Math.sin(x * 0.012 + time * 1.2 + i) * 5;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CORAL COAST', VIEW_W / 2, 108);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 176);
  ctx.fillStyle = '#d8fff2';
  ctx.font = '22px sans-serif';
  ctx.fillText('Three laps. Four cars. One coastline. Beat the rivals to the flag.', VIEW_W / 2, 216);

  const buttons = {};
  // Track cards.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CHOOSE YOUR TRACK', 90, 268);
  tracks.forEach((track, i) => {
    const x = 90 + i * 560;
    const y = 282;
    const selected = i === trackIndex;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.92)' : 'rgba(10,20,16,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, 540, 104, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = selected ? '#111' : '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(track.name, x + 24, y + 42);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = selected ? '#333' : '#cfe8d8';
    ctx.fillText(track.blurb, x + 24, y + 74);
    buttons[`track${i}`] = makeButton(x, y, 540, 104, track.name);
  });

  // Car cards.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CHOOSE YOUR CAR', 90, 434);
  cars.forEach((car, i) => {
    const x = 90 + i * 560;
    const y = 448;
    const selected = i === carIndex;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.92)' : 'rgba(10,20,16,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, 540, 72, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(x + 24, y + 22, 54, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(car.name, x + 96, y + 34);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = selected ? '#333' : '#cfe8d8';
    ctx.fillText(car.blurb, x + 96, y + 58);
    buttons[`car${i}`] = makeButton(x, y, 540, 72, car.name);
  });

  // Start button.
  ctx.fillStyle = '#e23b3b';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 170, 552, 340, 64, 32);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE  ▶', VIEW_W / 2, 594);
  buttons.start = makeButton(VIEW_W / 2 - 170, 552, 340, 64, 'START RACE');

  ctx.fillStyle = '#d8fff2';
  ctx.font = '17px sans-serif';
  ctx.fillText('Arrows / WASD drive  •  Space handbrake drift  •  R restart  •  Esc menu', VIEW_W / 2, 656);
  ctx.fillText('Boost pads are cyan  •  Oil slicks are black — avoid them, or slide through', VIEW_W / 2, 682);
  return buttons;
}

/** Results screen: final order, total times, best laps, restart buttons. */
export function drawResults(ctx, cars, player, trackName) {
  ctx.fillStyle = 'rgba(8,12,20,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE COMPLETE', VIEW_W / 2, 96);
  ctx.fillStyle = '#fff';
  ctx.font = '22px sans-serif';
  ctx.fillText(`${trackName}  •  ${RACE_LAPS} laps`, VIEW_W / 2, 132);

  const ordered = [...cars].sort((a, b) => b.progress - a.progress);
  const rows = ordered.map((car, i) => ({
    place: i + 1,
    name: car.isPlayer ? `${car.name} (YOU)` : car.name,
    color: car.color,
    time: car.finishTime != null ? formatTime(car.finishTime) : 'DNF',
    best: formatTime(car.bestLap),
  }));
  const tableX = VIEW_W / 2 - 380;
  const tableY = 168;
  const rowH = 62;
  rows.forEach((row, i) => {
    const y = tableY + i * rowH;
    ctx.fillStyle = i === 0 ? 'rgba(255,210,62,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(tableX, y, 760, 54, 10);
    ctx.fill();
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(tableX + 34, y + 27, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${ordinal(row.place)}`, tableX + 62, y + 35);
    ctx.fillText(row.name, tableX + 150, y + 35);
    ctx.textAlign = 'right';
    ctx.font = '24px sans-serif';
    ctx.fillText(row.time, tableX + 560, y + 35);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '18px sans-serif';
    ctx.fillText(`best ${row.best}`, tableX + 740, y + 34);
  });

  const playerRow = rows.find((r) => r.name.includes('(YOU)'));
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `You finished ${ordinal(playerRow.place)} — total ${playerRow.time}, best lap ${playerRow.best}`,
    VIEW_W / 2,
    tableY + rows.length * rowH + 34,
  );

  const buttons = {};
  ctx.fillStyle = '#e23b3b';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 260, 560, 240, 58, 29);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('RACE AGAIN', VIEW_W / 2 - 140, 597);
  buttons.again = makeButton(VIEW_W / 2 - 260, 560, 240, 58, 'RACE AGAIN');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 + 20, 560, 240, 58, 29);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText('CHANGE TRACK', VIEW_W / 2 + 140, 597);
  buttons.menu = makeButton(VIEW_W / 2 + 20, 560, 240, 58, 'CHANGE TRACK');
  return buttons;
}
