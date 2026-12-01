// Copperpot Hollow — crop growth stages.
// One job: how a planted crop turns watered days into a visible stage.
// Stages: 0 seed mound, 1 sprout, 2 leafy, 3 flowering, 4 fruiting (ripe).
// A crop only advances on days it was watered (or rained on).

import { CROPS } from './config.js';

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

export function growthStage(crop, wateredDays) {
  if (wateredDays >= crop.days) return 4;
  const p = wateredDays / crop.days;
  if (p <= 0) return 0;
  if (p < 0.34) return 1;
  if (p < 0.67) return 2;
  return 3;
}

export function isRipe(crop, wateredDays) {
  return wateredDays >= crop.days;
}

// Coins a ripe crop pays. Double in its favourite season.
export function harvestValue(crop, seasonName) {
  return crop.sell * (crop.fav === seasonName ? 2 : 1);
}

export const STAGE_NAMES = ['Seed', 'Sprout', 'Leafy', 'Blooming', 'Ripe!'];
