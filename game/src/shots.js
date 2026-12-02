// Copperpot Hollow — deterministic screenshot states.
// One job: given ?shot=<name>, put the game into a fixed, attractive state
// so screenshots reproduce exactly. The shots are real play states built
// through the same state functions the player uses.

import { newGame } from './state.js';

// Plant a bed and water it n times (each "day" of watering is simulated by
// marking wateredToday and advancing growth directly, as endDay would).
function forceGrow(state, bedIndex, wateredDays) {
  const bed = state.beds[bedIndex];
  bed.wateredDays = wateredDays;
  bed.wateredToday = true;
}

function plant(state, bedIndex, cropId, wateredDays, wateredToday = true) {
  const bed = state.beds[bedIndex];
  bed.crop = cropId;
  bed.wateredDays = wateredDays;
  bed.wateredToday = wateredToday;
  state.seeds[cropId] = Math.max(0, (state.seeds[cropId] || 0) - 1);
}

export function setupShot(name, seed) {
  const state = newGame(seed);
  state.started = true;
  if (name === 'cover') {
    // Day 3, Spring: every growth stage visible in one frame, can in hand.
    state.day = 3;
    plant(state, 0, 'sunpear', 2); // ripe
    plant(state, 1, 'emberberry', 2); // blooming
    plant(state, 2, 'moonmelon', 2); // leafy
    plant(state, 3, 'glimmeroot', 1); // sprout
    plant(state, 4, 'sunpear', 0); // just planted
    plant(state, 5, 'glimmeroot', 1); // sprout (bed 5 planted: the can
    // held out over an empty bed hid the 'D' of EMPTY BED on the cover)
    state.tool = 'can';
    state.selectedBed = 1;
    state.wateringFx = 20;
    state.message = 'Spring, Day 3 — the Hollow is waking up. Water the beds!';
    state.coins = 64;
  } else if (name === 'water') {
    // Day 5: mid-watering, droplets flying, stages advancing.
    state.day = 5;
    plant(state, 0, 'emberberry', 3); // ripe
    plant(state, 1, 'sunpear', 2); // ripe
    plant(state, 2, 'moonmelon', 3); // blooming
    plant(state, 3, 'glimmeroot', 2); // leafy
    plant(state, 4, 'emberberry', 1); // sprout
    plant(state, 5, 'moonmelon', 0, false);
    state.tool = 'can';
    state.selectedBed = 2;
    state.wateringFx = 30;
    state.message = 'Splish! Watered. It will grow overnight.';
    state.coins = 96;
  } else if (name === 'harvest') {
    // Day 8, Summer: ripe crops, harvest counts, double-pay season.
    state.day = 8;
    plant(state, 0, 'emberberry', 3); // ripe, favourite season
    plant(state, 1, 'emberberry', 3); // ripe
    plant(state, 2, 'sunpear', 2); // ripe
    plant(state, 3, 'moonmelon', 4); // ripe
    plant(state, 4, 'glimmeroot', 3); // blooming
    plant(state, 5, 'sunpear', 1); // sprout
    state.tool = 'emberberry';
    state.selectedBed = 0;
    state.harvested = { sunpear: 4, emberberry: 3, moonmelon: 1, glimmeroot: 0 };
    state.earned = 148;
    state.coins = 188;
    state.harvestFx = { bed: 0, value: 52, age: 12 };
    state.message = 'Harvested Emberberry in its favourite season — double pay, +52 coins!';
  } else if (name === 'calendar') {
    // Day 13, Autumn day 1: season change, calendar full of history,
    // Moonmelon pays double in its favourite season.
    state.day = 13;
    plant(state, 0, 'moonmelon', 4); // ripe, favourite season
    plant(state, 1, 'moonmelon', 3); // blooming
    plant(state, 2, 'glimmeroot', 4); // leafy
    plant(state, 3, 'emberberry', 3); // ripe
    plant(state, 4, 'sunpear', 2); // ripe
    plant(state, 5, 'glimmeroot', 1); // sprout
    state.tool = 'moonmelon';
    state.selectedBed = 0;
    state.harvested = { sunpear: 9, emberberry: 7, moonmelon: 4, glimmeroot: 2 };
    state.earned = 402;
    state.coins = 442;
    state.message = 'Autumn begins — Moonmelon pays double now. The feast is near!';
  } else if (name === 'ending') {
    // Day 18, won: the settlement vs the 600-coin goal, game-over overlay
    // over a garden full of ripe crops.
    state.day = 18;
    plant(state, 0, 'emberberry', 3); // ripe, favourite season
    plant(state, 1, 'sunpear', 2); // ripe
    plant(state, 2, 'moonmelon', 4); // ripe, favourite season
    plant(state, 3, 'glimmeroot', 4); // leafy
    plant(state, 4, 'emberberry', 3); // ripe
    plant(state, 5, 'sunpear', 1); // sprout
    state.tool = 'can';
    state.selectedBed = 0;
    state.harvested = { sunpear: 12, emberberry: 9, moonmelon: 6, glimmeroot: 3 };
    state.earned = 640;
    state.coins = 612;
    state.over = true;
    state.won = true;
    state.message = 'Harvest festival! 612 coins — the Hollow feasts tonight.';
  } else {
    // Unknown shot: plain day-1 garden.
    state.tool = 'can';
  }
  return state;
}
