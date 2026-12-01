// Copperpot Hollow — game state and the rules of the loop.
// One job: the model. Plant, water, grow, harvest, buy seeds, end the day.
// Rendering and input never mutate state except through these functions.

import { CROPS, START_COINS, START_SEEDS, TOTAL_DAYS } from './config.js';
import { cropById, harvestValue, isRipe } from './crops.js';
import { buildWeather, seasonOf, weatherOf } from './seasons.js';

export function newGame(seed) {
  const beds = [];
  for (let i = 0; i < 6; i++) beds.push({ crop: null, wateredDays: 0, wateredToday: false });
  return {
    seed,
    weather: buildWeather(seed),
    day: 1,
    coins: START_COINS,
    earned: 0,
    seeds: { ...START_SEEDS },
    harvested: { sunpear: 0, emberberry: 0, moonmelon: 0, glimmeroot: 0 },
    beds,
    tool: 'can', // 'can' or a crop id
    selectedBed: 2,
    message: 'Welcome to Copperpot Hollow! Pick a seed, click a bed to plant.',
    messageAge: 0,
    over: false,
    won: false,
    wateringFx: 0, // frames of droplet animation left
    harvestFx: null, // { bed, value, age } floating "+coins" text
    started: false, // title screen dismissed
  };
}

export function seasonName(state) {
  return seasonOf(state.day).name;
}

export function weatherToday(state) {
  return weatherOf(state.weather, state.day);
}

export function plantSeed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (state.over || bed.crop) return false;
  const tool = state.tool;
  if (tool === 'can') return false;
  if ((state.seeds[tool] || 0) <= 0) {
    state.message = `No ${cropById(tool).name} seeds left — buy more in the seed shop.`;
    return false;
  }
  state.seeds[tool] -= 1;
  bed.crop = tool;
  bed.wateredDays = 0;
  bed.wateredToday = false;
  state.selectedBed = bedIndex;
  state.message = `${cropById(tool).name} planted. Water it so it grows!`;
  return true;
}

export function waterBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (state.over || !bed.crop) return false;
  if (bed.wateredToday) {
    state.message = 'That bed is already watered today.';
    return false;
  }
  bed.wateredToday = true;
  state.wateringFx = 45;
  state.selectedBed = bedIndex;
  state.message = 'Splish! Watered. It will grow overnight.';
  return true;
}

export function harvestBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (state.over || !bed.crop) return false;
  const crop = cropById(bed.crop);
  if (!isRipe(crop, bed.wateredDays)) {
    state.message = `${crop.name} is not ripe yet — keep watering it.`;
    return false;
  }
  const value = harvestValue(crop, seasonName(state));
  state.coins += value;
  state.earned += value;
  state.harvested[bed.crop] += 1;
  state.harvestFx = { bed: bedIndex, value, age: 0 };
  state.message = value > crop.sell
    ? `Harvested ${crop.name} in its favourite season — double pay, +${value} coins!`
    : `Harvested ${crop.name} — +${value} coins.`;
  bed.crop = null;
  bed.wateredDays = 0;
  bed.wateredToday = false;
  return true;
}

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (state.over) return false;
  if (state.coins < crop.cost) {
    state.message = `Not enough coins for ${crop.name} seeds (${crop.cost}).`;
    return false;
  }
  state.coins -= crop.cost;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  state.message = `Bought 1 ${crop.name} seed for ${crop.cost} coins.`;
  return true;
}

// Click a bed: ripe crop harvests first, else plant / water by the active tool.
export function clickBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  state.selectedBed = bedIndex;
  if (bed.crop && isRipe(cropById(bed.crop), bed.wateredDays)) return harvestBed(state, bedIndex);
  if (state.tool === 'can') return waterBed(state, bedIndex);
  return plantSeed(state, bedIndex);
}

export function endDay(state) {
  if (state.over) return false;
  const rain = weatherToday(state) === 'rain';
  for (const bed of state.beds) {
    if (bed.crop && (bed.wateredToday || rain)) bed.wateredDays += 1;
    bed.wateredToday = false;
  }
  if (state.day >= TOTAL_DAYS) {
    state.over = true;
    state.won = state.coins >= 600;
    state.message = state.won
      ? `Harvest festival! ${state.coins} coins — the Hollow feasts tonight.`
      : `The season ends at ${state.coins} coins — short of 600. Plant smarter next year!`;
    return true;
  }
  state.day += 1;
  state.message = rain
    ? `Day ${state.day}: rain fell overnight — every bed is watered.`
    : `Day ${state.day} dawns in ${seasonName(state)}. Water your beds!`;
  return true;
}

export function totalHarvested(state) {
  return Object.values(state.harvested).reduce((a, b) => a + b, 0);
}

export function cropCountPlanted(state) {
  return state.beds.filter((b) => b.crop).length;
}
