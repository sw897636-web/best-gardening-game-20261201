// Copperpot Hollow — all canvas drawing.
// One job: turn state into pixels. Nothing here mutates state except the
// floating-text ages, which the main loop ticks.

import { BOTTOMBAR, CANVAS_H, CANVAS_W, CROPS, DAYS_PER_SEASON, GARDENER_ZONE, GARDEN, GOAL_COINS, PALETTE, PANEL, SEASONS, TOPBAR, TOTAL_DAYS } from './config.js';
import { cropById, growthStage, harvestValue, isRipe, STAGE_NAMES } from './crops.js';
import { dayInSeason, isLastDay, seasonIndexOf, seasonOf, weatherOf } from './seasons.js';
import { bedRect, buyBtnRect, seedRowRect, UI } from './input.js';
import { totalHarvested } from './state.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function drawSun(ctx, x, y, r) {
  ctx.fillStyle = '#F2C230';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F2C230';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
    ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
    ctx.stroke();
  }
}

function drawRain(ctx, x, y) {
  ctx.fillStyle = '#7A9BB5';
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4E7DA6';
  ctx.lineWidth = 2.5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 7, y + 10);
    ctx.lineTo(x + i * 7 - 2, y + 17);
    ctx.stroke();
  }
}

function drawWeather(ctx, kind, x, y) {
  if (kind === 'rain') drawRain(ctx, x, y);
  else drawSun(ctx, x, y, 8);
}

// ---- crops: one silhouette per stage, distinct at thumbnail scale ----

function drawCrop(ctx, crop, stage, cx, baseY, wilted) {
  const leaf = wilted ? '#3E5A2E' : crop.leaf;
  const droop = wilted ? 0.72 : 1;
  ctx.lineWidth = 4;
  ctx.strokeStyle = leaf;
  ctx.fillStyle = leaf;
  if (stage === 0) {
    // Seed mound.
    ctx.fillStyle = PALETTE.soilDark;
    ctx.beginPath();
    ctx.ellipse(cx, baseY, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 2);
    ctx.lineTo(cx - 5, baseY - 12);
    ctx.moveTo(cx, baseY - 2);
    ctx.lineTo(cx + 5, baseY - 12);
    ctx.stroke();
    return;
  }
  // Stem.
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx, baseY - 46 * droop);
  ctx.stroke();
  const leafAt = (dx, dy, rx, ry, rot) => {
    ctx.save();
    ctx.translate(cx + dx, baseY + dy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  if (stage === 1) {
    leafAt(-14, -34 * droop, 15, 7, -0.5);
    leafAt(14, -30 * droop, 15, 7, 0.5);
    return;
  }
  // Leafy base for stages 2–4.
  leafAt(-26, -18 * droop, 22, 11, -0.6);
  leafAt(26, -18 * droop, 22, 11, 0.6);
  leafAt(-12, -38 * droop, 20, 10, -0.25);
  leafAt(14, -40 * droop, 20, 10, 0.25);
  leafAt(0, -48 * droop, 18, 9, 0);
  if (stage === 2) return;
  // Blooms for stage 3.
  ctx.fillStyle = crop.color;
  for (const [dx, dy] of [[-20, -34], [18, -36], [0, -52]]) {
    ctx.beginPath();
    ctx.arc(cx + dx, baseY + dy * droop, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF3C4';
    ctx.beginPath();
    ctx.arc(cx + dx, baseY + dy * droop, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.color;
  }
  if (stage === 3) return;
  // Fruit for stage 4 (ripe).
  ctx.fillStyle = crop.color;
  ctx.strokeStyle = 'rgba(59,42,26,0.35)';
  ctx.lineWidth = 1.5;
  for (const [dx, dy, r] of [[-24, -16, 11], [22, -18, 11], [-6, -42, 12], [10, -8, 9]]) {
    ctx.beginPath();
    ctx.arc(cx + dx, baseY + dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [dx, dy] of [[-27, -20], [7, -46]]) {
    ctx.beginPath();
    ctx.arc(cx + dx, baseY + dy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBed(ctx, state, i) {
  const bed = state.beds[i];
  const r = bedRect(i);
  const selected = state.selectedBed === i;
  // Soil.
  ctx.fillStyle = bed.wateredToday ? PALETTE.soilWet : PALETTE.soil;
  rr(ctx, r.x, r.y, r.w, r.h, 18);
  ctx.fill();
  ctx.strokeStyle = selected ? PALETTE.copper : '#A87B4F';
  ctx.lineWidth = selected ? 5 : 3;
  ctx.stroke();
  // Soil rows.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.moveTo(r.x + 16, r.y + (r.h / 4) * k);
    ctx.lineTo(r.x + r.w - 16, r.y + (r.h / 4) * k);
    ctx.stroke();
  }
  const cx = r.x + r.w / 2;
  const baseY = r.y + r.h - 58;
  if (!bed.crop) {
    text(ctx, 'empty bed', cx, r.y + 46, 17, 'rgba(255,248,231,0.75)', 'bold', 'center');
    text(ctx, 'pick a seed, click to plant', cx, baseY + 30, 14, 'rgba(255,248,231,0.6)', 'normal', 'center');
    return;
  }
  const crop = cropById(bed.crop);
  const stage = growthStage(crop, bed.wateredDays);
  const wilted = !bed.wateredToday && weatherOf(state.weather, state.day) !== 'rain' && stage > 0;
  if (isRipe(crop, bed.wateredDays)) {
    ctx.save();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    rr(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 14);
    ctx.stroke();
    ctx.restore();
  }
  drawCrop(ctx, crop, stage, cx, baseY, wilted);
  // Labels: name + stage, big enough to survive a 4x downscale.
  text(ctx, crop.name.toUpperCase(), cx, r.y + 30, 19, '#FFF8E7', 'bold', 'center');
  const stageLabel = isRipe(crop, bed.wateredDays) ? 'RIPE — click to harvest!' : STAGE_NAMES[stage];
  text(ctx, stageLabel, cx, r.y + r.h - 18, 16, isRipe(crop, bed.wateredDays) ? PALETTE.gold : '#FFE9B8', 'bold', 'center');
  if (bed.wateredToday) {
    ctx.fillStyle = '#7FB8E8';
    ctx.beginPath();
    ctx.moveTo(r.x + r.w - 26, r.y + 18);
    ctx.quadraticCurveTo(r.x + r.w - 14, r.y + 30, r.x + r.w - 26, r.y + 40);
    ctx.quadraticCurveTo(r.x + r.w - 38, r.y + 30, r.x + r.w - 26, r.y + 18);
    ctx.fill();
  }
}

// ---- the gardener, watering can in hand ----

function drawGardener(ctx, state) {
  const z = GARDENER_ZONE;
  const gx = z.x + z.w / 2;
  const feetY = z.y + z.h - 60;
  const watering = state.wateringFx > 0;
  // Ground shadow.
  ctx.fillStyle = 'rgba(59,42,26,0.18)';
  ctx.beginPath();
  ctx.ellipse(gx, feetY + 8, 62, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = '#5A4632';
  ctx.fillRect(gx - 22, feetY - 72, 18, 72);
  ctx.fillRect(gx + 4, feetY - 72, 18, 72);
  // Apron body.
  ctx.fillStyle = '#4E7A52';
  rr(ctx, gx - 34, feetY - 168, 68, 100, 16);
  ctx.fill();
  // Arms toward the can.
  ctx.strokeStyle = '#4E7A52';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx - 24, feetY - 150);
  ctx.lineTo(gx - 62, feetY - 118);
  ctx.moveTo(gx + 24, feetY - 150);
  ctx.lineTo(gx + 52, feetY - 122);
  ctx.stroke();
  // Head + straw hat.
  ctx.fillStyle = '#E8B98A';
  ctx.beginPath();
  ctx.arc(gx, feetY - 190, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E8C96A';
  ctx.beginPath();
  ctx.ellipse(gx, feetY - 204, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx, feetY - 206, 22, Math.PI, 0);
  ctx.fill();
  // Smile.
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, feetY - 192, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // The copper watering can, held out to the left toward the beds.
  const canX = gx - 78;
  const canY = feetY - 128;
  const tilt = watering ? -0.5 : -0.12;
  ctx.save();
  ctx.translate(canX, canY);
  ctx.rotate(tilt);
  ctx.fillStyle = PALETTE.copper;
  rr(ctx, -34, -20, 62, 40, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.copperDark;
  ctx.fillRect(-34, -20, 62, 8);
  // Spout.
  ctx.strokeStyle = PALETTE.copperDark;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-34, -4);
  ctx.lineTo(-58, -18);
  ctx.stroke();
  // Handle.
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(28, 0, 16, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.restore();
  // Droplets while watering.
  if (watering) {
    ctx.fillStyle = '#7FB8E8';
    const t = (45 - state.wateringFx) / 45;
    for (let i = 0; i < 7; i++) {
      const px = canX - 58 - i * 14 - t * 30;
      const py = canY - 14 + i * 16 + t * 40 + Math.sin(i * 2.1) * 4;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Tool label (short, so it fits the gardener's path).
  const toolName = state.tool === 'can' ? 'Can' : cropById(state.tool).name;
  text(ctx, `Holding: ${toolName}`, gx, feetY + 34, 15, PALETTE.ink, 'bold', 'center');
  text(ctx, 'W = can · 1–4 = seeds', gx, feetY + 56, 13, PALETTE.inkSoft, 'normal', 'center');
}

// ---- right panel: seeds, harvest, calendar ----

function drawSeedRow(ctx, state, i) {
  const crop = CROPS[i];
  const r = seedRowRect(i);
  const selected = state.tool === crop.id;
  ctx.fillStyle = selected ? '#FBEECB' : '#FFFFFF';
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  ctx.strokeStyle = selected ? PALETTE.copper : '#E5D3AC';
  ctx.lineWidth = selected ? 3 : 1.5;
  ctx.stroke();
  // Crop dot.
  ctx.fillStyle = crop.color;
  ctx.beginPath();
  ctx.arc(r.x + 22, r.y + r.h / 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(r.x + 22, r.y + r.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, crop.name, r.x + 44, r.y + 22, 17, PALETTE.ink);
  const fav = crop.fav === seasonOf(state.day).name ? ' ★ pays double now' : ` ★ loves ${crop.fav}`;
  text(ctx, `${crop.days}d · sells ${crop.sell}${fav}`, r.x + 44, r.y + 42, 12.5, PALETTE.inkSoft, 'normal');
  text(ctx, `×${state.seeds[crop.id] || 0}`, r.x + r.w - 78, r.y + 31, 18, PALETTE.ink, 'bold', 'right');
  // Buy button.
  const b = buyBtnRect(i);
  ctx.fillStyle = PALETTE.copper;
  rr(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  text(ctx, `BUY ${crop.cost}`, b.x + b.w / 2, b.y + b.h / 2 + 5, 12, '#FFFFFF', 'bold', 'center');
}

function drawPanel(ctx, state) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, "GARDENER'S SHED", PANEL.x + 16, PANEL.y + 28, 19, PALETTE.hud);
  text(ctx, 'Click a seed to pick it up · BUY grows your stock', PANEL.x + 16, PANEL.y + 50, 12.5, PALETTE.inkSoft, 'normal');
  // Watering-can tool row.
  const canRow = UI.canRow;
  ctx.fillStyle = state.tool === 'can' ? '#FBEECB' : '#FFFFFF';
  rr(ctx, canRow.x, canRow.y, canRow.w, canRow.h, 10);
  ctx.fill();
  ctx.strokeStyle = state.tool === 'can' ? PALETTE.copper : '#E5D3AC';
  ctx.lineWidth = state.tool === 'can' ? 3 : 1.5;
  ctx.stroke();
  text(ctx, 'Watering Can  (W)', canRow.x + 14, canRow.y + 26, 16, PALETTE.ink);
  text(ctx, 'click a bed to water', canRow.x + canRow.w - 14, canRow.y + 26, 12.5, PALETTE.inkSoft, 'normal', 'right');
  for (let i = 0; i < CROPS.length; i++) drawSeedRow(ctx, state, i);
  // Harvest.
  const hy = PANEL.y + 348;
  text(ctx, 'HARVEST', PANEL.x + 16, hy, 19, PALETTE.hud);
  text(ctx, `Total picked: ${totalHarvested(state)}  ·  Earned: ${state.earned} coins`, PANEL.x + 16, hy + 22, 13, PALETTE.inkSoft, 'normal');
  CROPS.forEach((crop, i) => {
    const y = hy + 44 + i * 28;
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(PANEL.x + 26, y - 4, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, PANEL.x + 42, y, 15, PALETTE.ink);
    text(ctx, `× ${state.harvested[crop.id] || 0}`, PANEL.x + PANEL.w - 16, y, 15, PALETTE.ink, 'bold', 'right');
  });
  // Calendar.
  const cy = PANEL.y + 512;
  text(ctx, 'SEASON CALENDAR', PANEL.x + 16, cy, 19, PALETTE.hud);
  text(ctx, 'Rain waters every bed for free', PANEL.x + 16, cy + 22, 13, PALETTE.inkSoft, 'normal');
  SEASONS.forEach((season, si) => {
    const rowY = cy + 40 + si * 44;
    text(ctx, season.name.slice(0, 3).toUpperCase(), PANEL.x + 16, rowY + 24, 13, season.color, 'bold');
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const day = si * DAYS_PER_SEASON + d + 1;
      const cx = PANEL.x + 62 + d * 46;
      const isToday = day === state.day;
      const isPast = day < state.day;
      ctx.fillStyle = isToday ? '#FBEECB' : '#FFFFFF';
      rr(ctx, cx, rowY, 40, 40, 8);
      ctx.fill();
      ctx.strokeStyle = isToday ? PALETTE.copper : '#E5D3AC';
      ctx.lineWidth = isToday ? 3 : 1.5;
      ctx.stroke();
      ctx.globalAlpha = isPast ? 0.45 : 1;
      text(ctx, String(day), cx + 20, rowY + 16, 13, PALETTE.ink, 'bold', 'center');
      drawWeather(ctx, weatherOf(state.weather, day), cx + 20, rowY + 29);
      ctx.globalAlpha = 1;
    }
  });
}

// ---- top bar, bottom bar, overlays ----

function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h);
  text(ctx, 'COPPERPOT HOLLOW', 24, 40, 26, '#FFF8E7');
  const season = seasonOf(state.day);
  text(ctx, `DAY ${state.day} / ${TOTAL_DAYS} — ${season.name.toUpperCase()} · day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}`, 400, 40, 19, '#DCE9C8');
  drawWeather(ctx, weatherOf(state.weather, state.day), 780, 32);
  text(ctx, weatherOf(state.weather, state.day) === 'rain' ? 'Rain' : 'Sunny', 798, 40, 16, '#DCE9C8');
  text(ctx, `COINS ${state.coins}`, 1030, 40, 20, PALETTE.gold, 'bold', 'right');
  // Sound button.
  ctx.fillStyle = '#FFFFFF';
  rr(ctx, UI.soundBtn.x, UI.soundBtn.y, UI.soundBtn.w, UI.soundBtn.h, 8);
  ctx.fill();
  text(ctx, '♪', UI.soundBtn.x + 23, UI.soundBtn.y + 28, 20, PALETTE.hud, 'bold', 'center');
  // End Day button.
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, UI.endDayBtn.x, UI.endDayBtn.y, UI.endDayBtn.w, UI.endDayBtn.h, 10);
  ctx.fill();
  text(ctx, 'END DAY ▸', UI.endDayBtn.x + UI.endDayBtn.w / 2, UI.endDayBtn.y + 27, 17, PALETTE.ink, 'bold', 'center');
}

function drawBottomBar(ctx, state) {
  const b = BOTTOMBAR;
  text(ctx, state.message, b.x, b.y + 22, 16, PALETTE.ink, 'bold');
  // Goal progress.
  text(ctx, `Goal: ${GOAL_COINS} coins by Day ${TOTAL_DAYS}`, b.x, b.y + 52, 14, PALETTE.inkSoft, 'normal');
  const frac = Math.min(1, state.coins / GOAL_COINS);
  ctx.fillStyle = '#E5D3AC';
  rr(ctx, b.x, b.y + 62, 420, 14, 7);
  ctx.fill();
  ctx.fillStyle = frac >= 1 ? PALETTE.gold : PALETTE.copper;
  rr(ctx, b.x, b.y + 62, Math.max(14, 420 * frac), 14, 7);
  ctx.fill();
  text(ctx, `${state.coins} / ${GOAL_COINS}`, b.x + 434, b.y + 75, 14, PALETTE.ink, 'bold');
  text(ctx, '1–4 seeds · W can · Click a bed to plant / water · Click a ripe crop to harvest · SPACE end day · M mute', b.x, b.y + 102, 13.5, PALETTE.inkSoft, 'normal');
  // Floating harvest text: top-right corner of the bed, clear of the crop
  // and the title.
  if (state.harvestFx) {
    const fx = state.harvestFx;
    const r = bedRect(fx.bed);
    const rise = fx.age * 1.2;
    ctx.globalAlpha = Math.max(0, 1 - fx.age / 60);
    text(ctx, `+${fx.value}`, r.x + r.w - 14, r.y + 82 - rise, 26, PALETTE.gold, 'bold', 'right');
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(247,239,216,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 290, 130, 700, 480, 24);
  ctx.fill();
  ctx.strokeStyle = PALETTE.copper;
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, 'COPPERPOT HOLLOW', 640, 210, 44, PALETTE.hud, 'bold', 'center');
  text(ctx, 'A little garden game of planting, watering & harvest', 640, 252, 19, PALETTE.inkSoft, 'normal', 'center');
  const lines = [
    'Pick a seed (1–4), click a bed to plant it.',
    'Water it with the can (W) every day so it grows.',
    'Harvest ripe crops for coins — double pay in a crop’s',
    'favourite season. Rain waters everything for free.',
    'Reach 600 coins by the end of Day 18 to win the feast.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 310 + i * 32, 18, PALETTE.ink, 'normal', 'center'));
  ctx.fillStyle = PALETTE.copper;
  rr(ctx, UI.startBtn.x, UI.startBtn.y, UI.startBtn.w, UI.startBtn.h, 14);
  ctx.fill();
  text(ctx, 'START GARDENING', UI.startBtn.x + 150, UI.startBtn.y + 41, 22, '#FFFFFF', 'bold', 'center');
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(59,42,26,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 290, 150, 700, 440, 24);
  ctx.fill();
  ctx.strokeStyle = PALETTE.copper;
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, state.won ? 'HARVEST FESTIVAL!' : 'THE SEASON ENDS', 640, 230, 40, PALETTE.hud, 'bold', 'center');
  text(ctx, state.won ? 'You reached the feast — the Hollow eats well tonight.' : 'Short of 600 coins. The soil will wait for next year.', 640, 272, 18, PALETTE.inkSoft, 'normal', 'center');
  text(ctx, `Final coins: ${state.coins}`, 640, 340, 26, PALETTE.ink, 'bold', 'center');
  text(ctx, `Crops harvested: ${totalHarvested(state)}  ·  Coins earned: ${state.earned}`, 640, 384, 19, PALETTE.ink, 'normal', 'center');
  ctx.fillStyle = PALETTE.copper;
  rr(ctx, UI.againBtn.x, UI.againBtn.y, UI.againBtn.w, UI.againBtn.h, 14);
  ctx.fill();
  text(ctx, 'PLAY AGAIN (R)', UI.againBtn.x + 150, UI.againBtn.y + 41, 20, '#FFFFFF', 'bold', 'center');
}

export function render(ctx, state) {
  // Backdrop.
  ctx.fillStyle = seasonOf(state.day).sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Grass.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, TOPBAR.h, CANVAS_W, CANVAS_H - TOPBAR.h);
  ctx.fillStyle = PALETTE.grassDark;
  for (let x = 0; x < CANVAS_W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 700);
    ctx.lineTo(x + 14, 668);
    ctx.lineTo(x + 28, 700);
    ctx.fill();
  }
  // Garden path under gardener.
  ctx.fillStyle = PALETTE.path;
  rr(ctx, GARDENER_ZONE.x - 8, GARDENER_ZONE.y, GARDENER_ZONE.w + 16, GARDENER_ZONE.h, 16);
  ctx.fill();
  for (let i = 0; i < 6; i++) drawBed(ctx, state, i);
  drawGardener(ctx, state);
  drawPanel(ctx, state);
  drawTopBar(ctx, state);
  drawBottomBar(ctx, state);
  if (!state.started) drawTitle(ctx, state);
  else if (state.over) drawGameOver(ctx, state);
}
