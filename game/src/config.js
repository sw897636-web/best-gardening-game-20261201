// Copperpot Hollow — configuration: crops, seasons, layout, palette.
// One job: every tunable number and name lives here, nowhere else.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The garden: 6 beds in 2 rows of 3, gardener's path on the right.
export const GARDEN = { x: 24, y: 96, bedW: 220, bedH: 250, gapX: 16, gapY: 20, cols: 3, rows: 2 };
export const GARDENER_ZONE = { x: 724, y: 96, w: 156, h: 520 };
export const PANEL = { x: 904, y: 84, w: 352, h: 692 };
export const TOPBAR = { x: 0, y: 0, w: 1280, h: 64 };
export const BOTTOMBAR = { x: 24, y: 664, w: 856, h: 112 };

export const DAYS_PER_SEASON = 6;
export const SEASONS = [
  { name: 'Spring', color: '#7FAE5A', sky: '#F7EFD8', bonus: 'sunpear' },
  { name: 'Summer', color: '#E8A13A', sky: '#FBEFD2', bonus: 'emberberry' },
  { name: 'Autumn', color: '#C97B2D', sky: '#F6E3C8', bonus: 'moonmelon' },
];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length; // 18
export const GOAL_COINS = 600;

// Crops: invented names, own palette, own schedule. days = watered days to mature.
// favourite season pays double at harvest.
export const CROPS = [
  { id: 'sunpear',    name: 'Sunpear',    days: 2, cost: 4,  sell: 12, fav: 'Spring', color: '#F2C230', leaf: '#4E8A3A', desc: 'Quick and sunny' },
  { id: 'emberberry', name: 'Emberberry', days: 3, cost: 8,  sell: 26, fav: 'Summer', color: '#E4572E', leaf: '#3F7A34', desc: 'Warm and bold' },
  { id: 'moonmelon',  name: 'Moonmelon',  days: 4, cost: 14, sell: 48, fav: 'Autumn', color: '#9CCB3B', leaf: '#5A8A3F', desc: 'Slow and sweet' },
  { id: 'glimmeroot', name: 'Glimmeroot', days: 5, cost: 20, sell: 75, fav: 'Summer', color: '#8E6CC8', leaf: '#476B2E', desc: 'Rare violet root' },
];

export const START_SEEDS = { sunpear: 3, emberberry: 3, moonmelon: 2, glimmeroot: 2 };
export const START_COINS = 40;

export const PALETTE = {
  sky: '#F7EFD8',
  panel: '#FFF8E7',
  panelEdge: '#D9C49A',
  ink: '#3B2A1A',
  inkSoft: '#6B5138',
  grass: '#7FAE5A',
  grassDark: '#6A9A4A',
  soil: '#8B5E34',
  soilDark: '#5E3D22',
  soilWet: '#4A2E18',
  path: '#E8D9B8',
  copper: '#C97B2D',
  copperDark: '#9A5A1E',
  hud: '#2F5233',
  hudLight: '#4E7A52',
  gold: '#F2C230',
  danger: '#C0392B',
  white: '#FFFDF6',
};
