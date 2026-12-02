// Copperpot Hollow — all canvas drawing, pixel-art edition.
// One job: turn state into pixels. Nothing here mutates state except the
// floating-text ages, which the main loop ticks.
//
// The game draws at 320x200 on a low-resolution layer (see pixel.js) and the
// layer upscales 4x with smoothing off, so every pixel drawn is a chunky 4x4
// block on screen. All layout rectangles come from config.js / input.js
// through Q(), so hit-testing and drawing can never drift apart.

import { BOTTOMBAR, CANVAS_H, CANVAS_W, CROPS, DAYS_PER_SEASON, GARDENER_ZONE, GARDEN, GOAL_COINS, PALETTE, PANEL, SEASONS, TOPBAR, TOTAL_DAYS } from './config.js';
import { cropById, growthStage, harvestValue, isRipe, STAGE_NAMES } from './crops.js';
import { dayInSeason, isLastDay, seasonIndexOf, seasonOf, weatherOf } from './seasons.js';
import { bedRect, buyBtnRect, seedRowRect, UI } from './input.js';
import { totalHarvested } from './state.js';
import { blitPixel, box, checker, drawRain7, drawSpeaker, drawSun7, droplet, flower, fruit, leaf, LOW_H, LOW_W, pixelContext, px, rainStreaks, speckle, text3, text3Width, text5, text5Width, wrapText } from './pixel.js';

// Animation clock: live frames advance with performance.now(); shot mode
// freezes it so screenshots reproduce exactly. main.js is untouched — the
// render layer owns its own clock.
const SHOT_MODE = new URLSearchParams(window.location.search).has('shot');
function animT() {
  return SHOT_MODE ? 30 : performance.now() / 16.7;
}

// Smoothed sky colour: lerps toward the season sky over ~0.4s so season
// changes sweep instead of snapping. Initialised to the target on the first
// frame, so shot mode is exactly deterministic.
let skyCur = null;
function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function rgbHex(c) {
  return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

// Low-resolution coordinate: every 1280x800 layout value divided by 4.
const Q = (v) => Math.round(v / 4);
const qRect = (r) => ({ x: Q(r.x), y: Q(r.y), w: Q(r.w), h: Q(r.h) });

// ---- weather icons ----

function drawWeather(g, kind, x, y) {
  if (kind === 'rain') drawRain7(g, x, y, '#7A9BB5', '#4E7DA6');
  else drawSun7(g, x, y, '#F2C230');
}

// ---- crops: one chunky silhouette per stage, distinct at thumbnail scale ----

function drawCrop(g, crop, stage, cx, baseY, wilted, sway, lift) {
  const leafColor = wilted ? '#3E5A2E' : crop.leaf;
  const droop = wilted ? 2 : 0;
  if (stage === 0) {
    // Seed mound with two tiny sprouts.
    px(g, cx - 5, baseY - 2, 10, 3, PALETTE.soilDark);
    px(g, cx - 1, baseY - 5, 1, 3, leafColor);
    px(g, cx + 1, baseY - 4, 1, 2, leafColor);
    return;
  }
  // Everything above the soil sways +-1px and rides `lift` px higher while
  // the bed is being watered (an eased growth pop, not a snap).
  const ux = cx + sway;
  const uy = baseY - lift;
  // Stem.
  const stemTop = uy - (stage === 1 ? 8 : 20);
  px(g, ux, stemTop, 1, uy - stemTop, leafColor);
  if (stage === 1) {
    leaf(g, ux - 7, uy - 10, 7, leafColor);
    leaf(g, ux + 1, uy - 9, 7, leafColor);
    return;
  }
  // Leafy base for stages 2-4.
  leaf(g, ux - 13, uy - 14 + droop, 11, leafColor);
  leaf(g, ux + 2, uy - 14 + droop, 11, leafColor);
  leaf(g, ux - 8, uy - 20 + droop, 9, leafColor);
  leaf(g, ux, uy - 21 + droop, 8, leafColor);
  if (stage === 2) return;
  // Blooms for stage 3.
  flower(g, ux - 10, uy - 18, crop.color);
  flower(g, ux + 6, uy - 19, crop.color);
  flower(g, ux - 2, uy - 25, crop.color);
  if (stage === 3) return;
  // Fruit for stage 4 (ripe).
  fruit(g, ux - 14, uy - 12, crop.color);
  fruit(g, ux + 9, uy - 13, crop.color);
  fruit(g, ux - 4, uy - 23, crop.color);
  fruit(g, ux + 3, uy - 7, crop.color);
}

function dashedGold(g, x, y, w, h) {
  for (let ox = x + 2; ox < x + w - 2; ox += 4) {
    px(g, ox, y + 2, 2, 1, PALETTE.gold);
    px(g, ox, y + h - 3, 2, 1, PALETTE.gold);
  }
  for (let oy = y + 2; oy < y + h - 2; oy += 4) {
    px(g, x + 2, oy, 1, 2, PALETTE.gold);
    px(g, x + w - 3, oy, 1, 2, PALETTE.gold);
  }
}

function drawBed(g, state, i) {
  const bed = state.beds[i];
  const r = qRect(bedRect(i));
  const selected = state.selectedBed === i;
  // Soil with a border: copper when selected, fence-brown otherwise.
  px(g, r.x, r.y, r.w, r.h, selected ? PALETTE.copper : '#A87B4F');
  const soil = bed.wateredToday ? PALETTE.soilWet : PALETTE.soil;
  speckle(g, r.x + 1, r.y + 1, r.w - 2, r.h - 2, soil, PALETTE.soilDark);
  // Soil furrows.
  for (let k = 1; k <= 3; k++) {
    px(g, r.x + 4, r.y + Math.floor((r.h / 4) * k), r.w - 8, 1, 'rgba(0,0,0,0.18)');
  }
  const cx = r.x + Math.floor(r.w / 2);
  const baseY = r.y + r.h - 14;
  if (!bed.crop) {
    text5(g, 'EMPTY BED', cx, r.y + 8, 'rgba(255,248,231,0.75)', { align: 'center', adv: 4 });
    text3(g, 'PICK A SEED', cx, baseY + 2, 'rgba(255,248,231,0.6)', { align: 'center' });
    // 'CLICK TO PLANT' is 14 chars: adv 3 keeps it inside the 55px bed
    // (14*3 = 42px); the default adv 4 runs 1px past the right border.
    text3(g, 'CLICK TO PLANT', cx, baseY + 8, 'rgba(255,248,231,0.6)', { align: 'center', adv: 3 });
    return;
  }
  const crop = cropById(bed.crop);
  const stage = growthStage(crop, bed.wateredDays);
  const wilted = !bed.wateredToday && weatherOf(state.weather, state.day) !== 'rain' && stage > 0;
  const ripe = isRipe(crop, bed.wateredDays);
  if (ripe) dashedGold(g, r.x, r.y, r.w, r.h);
  // Gentle sway + an eased lift while the bed is being watered.
  const sway = Math.round(Math.sin(animT() * 0.06 + cx * 0.13));
  const lift = state.wateringFx > 0 ? Math.round(2 * (state.wateringFx / 45)) : 0;
  drawCrop(g, crop, stage, cx, baseY, wilted, sway, lift);
  // Labels sit 2px clear of the bed borders and of the ripe gold dashes
  // (top dashes at y+2, bottom dashes at y+h-3).
  text5(g, crop.name, cx, r.y + 5, '#FFF8E7', { align: 'center', adv: 5 });
  const stageLabel = ripe ? 'RIPE!' : STAGE_NAMES[stage];
  text3(g, stageLabel, cx, r.y + r.h - 10, ripe ? PALETTE.gold : '#FFE9B8', { align: 'center' });
  if (bed.wateredToday) droplet(g, r.x + r.w - 7, r.y + r.h - 13, '#7FB8E8');
}

// ---- the gardener, watering can in hand ----

function drawGardener(g, state) {
  const z = qRect(GARDENER_ZONE);
  const gx = z.x + Math.floor(z.w / 2);
  const feetY = z.y + z.h - 15;
  const watering = state.wateringFx > 0;
  // Ground shadow.
  px(g, gx - 8, feetY + 2, 16, 2, 'rgba(59,42,26,0.18)');
  // Legs.
  px(g, gx - 6, feetY - 18, 4, 18, '#5A4632');
  px(g, gx + 2, feetY - 18, 4, 18, '#5A4632');
  // Apron body with a darker hem.
  px(g, gx - 8, feetY - 42, 16, 25, '#4E7A52');
  px(g, gx - 8, feetY - 18, 16, 2, '#3E6242');
  // Arms reaching for the can.
  px(g, gx - 14, feetY - 34, 6, 2, '#4E7A52');
  px(g, gx - 16, feetY - 32, 2, 2, '#4E7A52');
  px(g, gx + 8, feetY - 34, 6, 2, '#4E7A52');
  // Head, eyes, smile.
  px(g, gx - 3, feetY - 50, 6, 6, '#E8B98A');
  px(g, gx - 2, feetY - 48, 1, 1, PALETTE.ink);
  px(g, gx + 1, feetY - 48, 1, 1, PALETTE.ink);
  px(g, gx - 1, feetY - 46, 2, 1, PALETTE.ink);
  // Straw hat: wide brim, round dome.
  px(g, gx - 9, feetY - 52, 18, 2, '#E8C96A');
  px(g, gx - 4, feetY - 55, 8, 3, '#E8C96A');
  // The copper watering can, held out to the left toward the beds.
  const canX = gx - 20;
  const canY = feetY - 32;
  const tilt = watering ? 2 : 0;
  px(g, canX - 7, canY - 5, 14, 10, PALETTE.copper);
  px(g, canX - 7, canY - 5, 14, 2, PALETTE.copperDark);
  // Spout, tipped down while watering.
  px(g, canX - 10, canY - 1 + tilt, 3, 2, PALETTE.copperDark);
  px(g, canX - 13, canY + 1 + tilt, 3, 2, PALETTE.copperDark);
  px(g, canX - 15, canY + 3 + tilt, 2, 2, '#7A4A16');
  // Handle.
  px(g, canX + 7, canY - 4, 2, 8, PALETTE.copperDark);
  px(g, canX + 7, canY - 4, 3, 2, PALETTE.copperDark);
  // Droplets arc out of the spout while watering: each drop eases along a
  // little parabola (fast across, accelerating down), frozen mid-flight in
  // shot mode because wateringFx is frozen there.
  if (watering) {
    const t = (45 - state.wateringFx) / 45;
    for (let i = 0; i < 7; i++) {
      const p = Math.max(0, Math.min(1, t * 1.5 - i * 0.08));
      const dx = Math.round(canX - 16 - i * 3 - p * 8);
      const dy = Math.round(canY + 4 + p * p * 12 + Math.sin(i * 2.1) * (1 - p));
      px(g, dx, dy, 1, 2, '#7FB8E8');
    }
  }
  // Tool labels, two short lines under the gardener's feet, both fully
  // inside the path (it ends at feetY+15) so neither line is clipped.
  const toolName = state.tool === 'can' ? 'CAN' : cropById(state.tool).name;
  text3(g, 'HOLDING', gx, feetY + 3, PALETTE.ink, { align: 'center' });
  text3(g, toolName, gx, feetY + 9, PALETTE.ink, { align: 'center', adv: 3 });
}

// ---- right panel: seeds, harvest, calendar ----

function drawSeedRow(g, state, i) {
  const crop = CROPS[i];
  const r = qRect(seedRowRect(i));
  const selected = state.tool === crop.id;
  box(g, r.x, r.y, r.w, r.h, selected ? '#FBEECB' : '#FFFFFF', selected ? PALETTE.copper : '#E5D3AC');
  // Crop dot.
  px(g, r.x + 2, r.y + 2, 5, 5, crop.color);
  px(g, r.x + 4, r.y + 4, 1, 1, '#FFFFFF');
  // Line 1: name and seed count.
  text3(g, crop.name, r.x + 9, r.y + 1, PALETTE.ink);
  text3(g, 'X' + (state.seeds[crop.id] || 0), r.x + r.w - 22, r.y + 1, PALETTE.ink, { align: 'right' });
  // Line 2: grow time, sell price, favourite-season star (gold right now).
  const favNow = crop.fav === seasonOf(state.day).name;
  text3(g, crop.days + 'D SELLS ' + crop.sell, r.x + 9, r.y + 7, PALETTE.inkSoft);
  text5(g, '★', r.x + 9 + text3Width(crop.days + 'D SELLS ' + crop.sell) + 2, r.y + 6, favNow ? PALETTE.gold : '#C9A86A', { adv: 5 });
  // Buy button (drawn 3px wider each side than the hit rect, so 'BUY 20'
  // with its space fits: 6 chars at adv 3 = 18px inside a 20px button).
  const b = qRect(buyBtnRect(i));
  px(g, b.x - 3, b.y, b.w + 6, b.h, PALETTE.copper);
  text3(g, 'BUY ' + crop.cost, b.x + Math.floor(b.w / 2), b.y + 1, '#FFFFFF', { align: 'center', adv: 3 });
}

function drawPanel(g, state) {
  const p = qRect(PANEL);
  box(g, p.x, p.y, p.w, p.h, PALETTE.panel, PALETTE.panelEdge);
  text5(g, "GARDENER'S SHED", p.x + 4, p.y + 2, PALETTE.hud, { adv: 5 });
  text3(g, 'PICK A SEED TO PLANT', p.x + 4, p.y + 10, PALETTE.inkSoft);
  // Watering-can tool row (drawn 1px below its hit rect so the subtitle clears it).
  const canRow = qRect(UI.canRow);
  box(g, canRow.x, canRow.y + 1, canRow.w, canRow.h, state.tool === 'can' ? '#FBEECB' : '#FFFFFF', state.tool === 'can' ? PALETTE.copper : '#E5D3AC');
  text3(g, 'WATERING CAN (W)', canRow.x + 4, canRow.y + 3, PALETTE.ink);
  px(g, canRow.x + canRow.w - 10, canRow.y + 4, 6, 4, PALETTE.copper);
  px(g, canRow.x + canRow.w - 12, canRow.y + 5, 2, 2, PALETTE.copperDark);
  for (let i = 0; i < CROPS.length; i++) drawSeedRow(g, state, i);
  // Harvest.
  const hy = p.y + 85;
  text5(g, 'HARVEST', p.x + 4, hy, PALETTE.hud, { adv: 5 });
  text3(g, 'PICKED ' + totalHarvested(state), p.x + 4, hy + 8, PALETTE.inkSoft);
  text3(g, 'EARNED ' + state.earned, p.x + 4, hy + 14, PALETTE.inkSoft);
  CROPS.forEach((crop, i) => {
    const y = hy + 21 + i * 7;
    px(g, p.x + 4, y, 3, 3, crop.color);
    text3(g, crop.name, p.x + 9, y, PALETTE.ink);
    text3(g, 'X ' + (state.harvested[crop.id] || 0), p.x + p.w - 4, y, PALETTE.ink, { align: 'right' });
  });
  // Calendar. Cells are 11x9 at a 12px pitch so two-digit days fit in the
  // 5x7 font; the current day is bold with a copper border. Per-cell weather
  // icons are dropped — the 3x5 digit + icon collided in an 8px cell, and
  // today's weather already shows in the top bar.
  const cy = p.y + 133;
  text5(g, 'SEASON CALENDAR', p.x + 4, cy, PALETTE.hud, { adv: 5 });
  SEASONS.forEach((season, si) => {
    const rowY = cy + 9 + si * 10;
    text3(g, season.name.slice(0, 3).toUpperCase(), p.x + 2, rowY + 2, season.color);
    for (let d = 0; d < DAYS_PER_SEASON; d++) {
      const day = si * DAYS_PER_SEASON + d + 1;
      const cx = p.x + 16 + d * 12;
      const isToday = day === state.day;
      const isPast = day < state.day;
      px(g, cx, rowY, 11, 9, isToday ? '#FBEECB' : '#FFFFFF');
      px(g, cx, rowY, 11, 1, isToday ? PALETTE.copper : '#E5D3AC');
      px(g, cx, rowY + 8, 11, 1, isToday ? PALETTE.copper : '#E5D3AC');
      px(g, cx, rowY, 1, 9, isToday ? PALETTE.copper : '#E5D3AC');
      px(g, cx + 10, rowY, 1, 9, isToday ? PALETTE.copper : '#E5D3AC');
      text5(g, String(day), cx + 5, rowY + 1, isPast ? '#A89880' : PALETTE.ink, { align: 'center', bold: isToday });
    }
  });
}

// ---- top bar, bottom bar, overlays ----

function drawTopBar(g, state) {
  px(g, 0, 0, LOW_W, Q(TOPBAR.h), PALETTE.hud);
  text5(g, 'COPPERPOT HOLLOW', 6, 5, '#FFF8E7', { adv: 5 });
  const season = seasonOf(state.day);
  text5(g, 'DAY ' + state.day + '/' + TOTAL_DAYS + ' ' + season.name.toUpperCase(), 92, 5, '#DCE9C8');
  drawWeather(g, weatherOf(state.weather, state.day), 192, 4);
  text5(g, 'COINS ' + state.coins, 258, 5, PALETTE.gold, { align: 'right' });
  // Sound button.
  const s = qRect(UI.soundBtn);
  px(g, s.x, s.y, s.w, s.h, '#FFFFFF');
  drawSpeaker(g, s.x + 3, s.y + 2, PALETTE.hud);
  // End Day button.
  const e = qRect(UI.endDayBtn);
  px(g, e.x, e.y, e.w, e.h, PALETTE.gold);
  text3(g, 'END DAY', e.x + 2, e.y + 2, PALETTE.ink);
}

function drawBottomBar(g, state) {
  const b = qRect(BOTTOMBAR);
  const lines = wrapText(state.message, 53).slice(0, 2);
  lines.forEach((line, li) => text3(g, line, b.x, b.y + 1 + li * 6, PALETTE.ink));
  const goalY = b.y + 1 + lines.length * 6 + 1;
  text3(g, 'GOAL ' + GOAL_COINS + ' BY DAY ' + TOTAL_DAYS, b.x, goalY, PALETTE.inkSoft);
  const frac = Math.min(1, state.coins / GOAL_COINS);
  const barX = b.x + 78;
  const barW = 84;
  px(g, barX, goalY, barW, 5, '#E5D3AC');
  px(g, barX, goalY, Math.max(5, Math.round(barW * frac)), 5, frac >= 1 ? PALETTE.gold : PALETTE.copper);
  text3(g, state.coins + '/' + GOAL_COINS, barX + barW + 4, goalY, PALETTE.ink);
  text3(g, '1-4 SEEDS - W CAN - CLICK BED - SPACE END DAY', b.x, goalY + 7, PALETTE.inkSoft);
  // Floating harvest text: top-right corner of the bed, clear of the crop
  // and the title.
  if (state.harvestFx) {
    const fx = state.harvestFx;
    const r = qRect(bedRect(fx.bed));
    const rise = fx.age * 0.3;
    g.globalAlpha = Math.max(0, 1 - fx.age / 60);
    text5(g, '+' + fx.value, r.x + r.w - 4, r.y + 20 - rise, PALETTE.gold, { align: 'right', scale: 2, adv: 10 });
    g.globalAlpha = 1;
  }
}

function drawTitle(g, state) {
  px(g, 0, 0, LOW_W, LOW_H, 'rgba(247,239,216,0.82)');
  const x0 = Q(290);
  const y0 = Q(130);
  const w = Q(700);
  const h = Q(480);
  box(g, x0, y0, w, h, PALETTE.panel, PALETTE.copper);
  px(g, x0, y0, w, 2, PALETTE.copper);
  px(g, x0, y0 + h - 2, w, 2, PALETTE.copper);
  const cx = x0 + Math.floor(w / 2);
  text5(g, 'COPPERPOT HOLLOW', cx, y0 + 12, PALETTE.hud, { align: 'center', scale: 2, adv: 10 });
  text3(g, 'PLANT, WATER AND HARVEST', cx, y0 + 30, PALETTE.inkSoft, { align: 'center' });
  const lines = [
    'PICK A SEED 1-4, CLICK A BED',
    'WATER IT WITH THE CAN (W)',
    'HARVEST RIPE CROPS FOR COINS',
    'DOUBLE PAY IN FAVOURITE SEASON',
    'RAIN WATERS EVERYTHING FREE',
    'REACH 600 COINS BY DAY 18',
  ];
  lines.forEach((line, i) => text3(g, line, cx, y0 + 44 + i * 6, PALETTE.ink, { align: 'center' }));
  // Three little crops on a soil strip as a decoration row.
  const dy = y0 + 106;
  px(g, cx - 60, dy + 1, 120, 6, PALETTE.soil);
  px(g, cx - 60, dy + 3, 120, 1, 'rgba(0,0,0,0.18)');
  drawCrop(g, CROPS[0], 4, cx - 40, dy, false, 0, 0);
  drawCrop(g, CROPS[1], 3, cx, dy, false, 0, 0);
  drawCrop(g, CROPS[2], 4, cx + 40, dy, false, 0, 0);
  const btn = qRect(UI.startBtn);
  px(g, btn.x, btn.y, btn.w, btn.h, PALETTE.copper);
  text3(g, 'START GARDENING', btn.x + Math.floor(btn.w / 2), btn.y + 5, '#FFFFFF', { align: 'center' });
}

function drawGameOver(g, state) {
  px(g, 0, 0, LOW_W, LOW_H, 'rgba(59,42,26,0.55)');
  const x0 = Q(290);
  const y0 = Q(150);
  const w = Q(700);
  const h = Q(440);
  box(g, x0, y0, w, h, PALETTE.panel, PALETTE.copper);
  px(g, x0, y0, w, 2, PALETTE.copper);
  px(g, x0, y0 + h - 2, w, 2, PALETTE.copper);
  const cx = x0 + Math.floor(w / 2);
  text5(g, state.won ? 'HARVEST FESTIVAL!' : 'THE SEASON ENDS', cx, y0 + 12, PALETTE.hud, { align: 'center', scale: 2, adv: 10 });
  text3(g, state.won ? 'THE HOLLOW EATS WELL TONIGHT.' : 'THE SOIL WILL WAIT FOR NEXT YEAR.', cx, y0 + 30, PALETTE.inkSoft, { align: 'center' });
  text5(g, 'FINAL COINS: ' + state.coins, cx, y0 + 44, PALETTE.ink, { align: 'center' });
  text3(g, 'CROPS HARVESTED: ' + totalHarvested(state) + ' - COINS EARNED: ' + state.earned, cx, y0 + 58, PALETTE.ink, { align: 'center' });
  const dy = y0 + 92;
  px(g, cx - 60, dy + 1, 120, 6, PALETTE.soil);
  px(g, cx - 60, dy + 3, 120, 1, 'rgba(0,0,0,0.18)');
  drawCrop(g, CROPS[0], 4, cx - 40, dy, false, 0, 0);
  drawCrop(g, CROPS[1], 3, cx, dy, false, 0, 0);
  drawCrop(g, CROPS[2], 4, cx + 40, dy, false, 0, 0);
  const btn = qRect(UI.againBtn);
  px(g, btn.x, btn.y, btn.w, btn.h, PALETTE.copper);
  text3(g, 'PLAY AGAIN (R)', btn.x + Math.floor(btn.w / 2), btn.y + 5, '#FFFFFF', { align: 'center' });
}

export function render(ctx, state) {
  const g = pixelContext();
  // Backdrop: sky lerps toward the season sky instead of snapping.
  const skyTarget = seasonOf(state.day).sky;
  if (!skyCur) skyCur = hexRgb(skyTarget);
  else {
    const t = hexRgb(skyTarget);
    skyCur = skyCur.map((v, i) => v + (t[i] - v) / 8);
  }
  px(g, 0, 0, LOW_W, LOW_H, rgbHex(skyCur));
  // Grass with a deterministic speckle.
  speckle(g, 0, Q(TOPBAR.h), LOW_W, LOW_H - Q(TOPBAR.h), PALETTE.grass, PALETTE.grassDark);
  // Pixel grass tufts along the bottom.
  for (let x = 0; x < LOW_W; x += 16) {
    px(g, x + 2, 175, 1, 3, PALETTE.grassDark);
    px(g, x + 3, 174, 1, 4, PALETTE.grassDark);
    px(g, x + 4, 173, 1, 5, PALETTE.grassDark);
    px(g, x + 5, 174, 1, 4, PALETTE.grassDark);
    px(g, x + 6, 175, 1, 3, PALETTE.grassDark);
  }
  // Garden path under the gardener.
  const gz = qRect(GARDENER_ZONE);
  px(g, gz.x - 2, gz.y, gz.w + 4, gz.h, PALETTE.path);
  for (let i = 0; i < 6; i++) drawBed(g, state, i);
  drawGardener(g, state);
  // Rain falls over the garden (not the panel) on rainy days — proof that
  // rain waters every bed for free. Frozen mid-fall in shot mode.
  if (weatherOf(state.weather, state.day) === 'rain') {
    rainStreaks(g, animT(), 0, Q(TOPBAR.h), Q(PANEL.x), Q(BOTTOMBAR.y) - Q(TOPBAR.h));
  }
  drawPanel(g, state);
  drawTopBar(g, state);
  drawBottomBar(g, state);
  if (!state.started) drawTitle(g, state);
  else if (state.over) drawGameOver(g, state);
  blitPixel(ctx);
}
