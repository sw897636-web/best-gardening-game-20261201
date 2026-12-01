// Copperpot Hollow — input and hit-testing.
// One job: turn mouse and keyboard into game actions, and own every clickable
// rectangle so render.js draws exactly what input.js tests.

import { CROPS, GARDEN, PANEL } from './config.js';
import { buySeed, clickBed, endDay } from './state.js';
import { isMuted, sfx, toggleMute } from './audio.js';

export const UI = {
  endDayBtn: { x: 1120, y: 12, w: 132, h: 40 },
  soundBtn: { x: 1062, y: 12, w: 46, h: 40 },
  canRow: { x: PANEL.x + 12, y: PANEL.y + 58, w: PANEL.w - 24, h: 40 },
  seedList: { x: PANEL.x + 12, y: 190, w: PANEL.w - 24, rowH: 56 },
  startBtn: { x: 490, y: 560, w: 300, h: 64 },
  againBtn: { x: 490, y: 560, w: 300, h: 64 },
};

export function bedRect(i) {
  const col = i % GARDEN.cols;
  const row = Math.floor(i / GARDEN.cols);
  return {
    x: GARDEN.x + col * (GARDEN.bedW + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.bedH + GARDEN.gapY),
    w: GARDEN.bedW,
    h: GARDEN.bedH,
  };
}

export function seedRowRect(i) {
  const s = UI.seedList;
  return { x: s.x, y: s.y + i * s.rowH, w: s.w, h: s.rowH - 6 };
}

export function buyBtnRect(i) {
  const r = seedRowRect(i);
  return { x: r.x + r.w - 62, y: r.y + 8, w: 54, h: r.h - 16 };
}

function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function handleClick(state, p) {
  if (!state.started) {
    if (inside(p, UI.startBtn)) { state.started = true; sfx.click(); }
    return;
  }
  if (state.over) {
    if (inside(p, UI.againBtn)) location.reload();
    return;
  }
  if (inside(p, UI.endDayBtn)) { if (endDay(state)) sfx.day(); return; }
  if (inside(p, UI.soundBtn)) { toggleMute(); return; }
  if (inside(p, UI.canRow)) { state.tool = 'can'; sfx.click(); return; }
  for (let i = 0; i < CROPS.length; i++) {
    if (inside(p, buyBtnRect(i))) { if (buySeed(state, CROPS[i].id)) sfx.coin(); else sfx.error(); return; }
    if (inside(p, seedRowRect(i))) { state.tool = CROPS[i].id; sfx.click(); return; }
  }
  for (let i = 0; i < 6; i++) {
    if (inside(p, bedRect(i))) {
      const before = state.coins;
      const ok = clickBed(state, i);
      if (ok) {
        if (state.harvestFx) sfx.harvest();
        else if (state.wateringFx > 0) sfx.water();
        else sfx.plant();
      } else if (state.coins === before) sfx.error();
      return;
    }
  }
  // Clicking the gardener picks up the watering can.
  if (p.x >= 724 && p.x <= 880 && p.y >= 96 && p.y <= 616) { state.tool = 'can'; sfx.click(); }
}

export function handleKey(state, key) {
  const k = key.toLowerCase();
  if (!state.started) {
    if (k === 'enter' || k === ' ') { state.started = true; sfx.click(); }
    return;
  }
  if (k === 'm') { toggleMute(); return; }
  if (state.over) {
    if (k === 'r') location.reload();
    return;
  }
  if (k >= '1' && k <= '4') { state.tool = CROPS[Number(k) - 1].id; sfx.click(); return; }
  if (k === 'w' || k === '0') { state.tool = 'can'; sfx.click(); return; }
  if (k === ' ') { if (endDay(state)) sfx.day(); return; }
  if (k === 'arrowright' || k === 'arrowleft' || k === 'arrowup' || k === 'arrowdown') {
    let b = state.selectedBed;
    if (k === 'arrowright') b = Math.min(5, b + 1);
    if (k === 'arrowleft') b = Math.max(0, b - 1);
    if (k === 'arrowdown') b = Math.min(5, b + 3);
    if (k === 'arrowup') b = Math.max(0, b - 3);
    state.selectedBed = b;
    sfx.click();
  }
  if (k === 'enter') {
    const before = state.coins;
    if (clickBed(state, state.selectedBed)) {
      if (state.harvestFx) sfx.harvest();
      else if (state.wateringFx > 0) sfx.water();
      else sfx.plant();
    } else if (state.coins === before) sfx.error();
  }
}

export function mutedNow() {
  return isMuted();
}
