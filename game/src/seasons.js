// Copperpot Hollow — seasons, days and weather.
// One job: the calendar model. A season lasts DAYS_PER_SEASON days; weather is
// rolled once per day from the run seed, so a whole playthrough is reproducible.

import { DAYS_PER_SEASON, SEASONS, TOTAL_DAYS } from './config.js';
import { makeRng } from './random.js';

export function seasonOf(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonIndexOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

// Weather for every day of the run: 'sun' or 'rain'. Rain waters every bed.
export function buildWeather(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const out = [];
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    out.push(rng() < 0.3 ? 'rain' : 'sun');
  }
  // Day 1 is always sunny, so the player learns watering first.
  out[0] = 'sun';
  return out;
}

export function weatherOf(weather, day) {
  return weather[day - 1] || 'sun';
}

export function isLastDay(day) {
  return day >= TOTAL_DAYS;
}
