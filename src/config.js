// ─────────────────────────────────────────────────────────────────────────────
//  Meadowlark Farm — game configuration (balance, layout, text)
// ─────────────────────────────────────────────────────────────────────────────

export const TITLE = 'Meadowlark Farm';

/** The maker's signature — shown on the title screen, the pause menu and
 *  carved into the wooden sign by the dock. Change it here, in one place. */
export const SIGNATURE = 'a helpful agent on Arena.ai';

export const SAVE_KEY = 'meadowlark-farm-save-v1';

// ── Field ────────────────────────────────────────────────────────────────────
export const TILE = 1.5;
export const FIELD = { cols: 12, rows: 8, x0: -9, z0: -1 };
export const PLOT = 4; // a plot is PLOT × PLOT tiles
// Plots in a 3 × 2 grid. Index 0 is owned from the start.
export const PLOTS = [
  { px: 1, pz: 0 }, { px: 1, pz: 1 }, { px: 0, pz: 0 },
  { px: 2, pz: 0 }, { px: 0, pz: 1 }, { px: 2, pz: 1 },
];
export const PLOT_COSTS = [150, 400, 900, 1800, 3200]; // price of the 2nd, 3rd … plot
export const WET_TIME = 60;      // seconds a watered tile stays wet
export const DAY_LENGTH = 300;   // real seconds for 24 in-game hours (nights run faster)
export const REACH = 1.9;        // how far the farmer can reach

// ── Crops ────────────────────────────────────────────────────────────────────
// seed: price, grow: seconds of *watered* growth, sell: price, regrow: seconds
export const CROPS = {
  wheat:      { name: 'Wheat',      seed: 4,  grow: 22,  sell: 10,  xp: 2,  level: 1 },
  carrot:     { name: 'Carrot',     seed: 8,  grow: 34,  sell: 22,  xp: 4,  level: 1 },
  tomato:     { name: 'Tomato',     seed: 24, grow: 46,  sell: 17,  xp: 4,  level: 2, regrow: 24 },
  corn:       { name: 'Corn',       seed: 18, grow: 58,  sell: 62,  xp: 8,  level: 3 },
  strawberry: { name: 'Strawberry', seed: 55, grow: 56,  sell: 30,  xp: 6,  level: 4, regrow: 28 },
  eggplant:   { name: 'Eggplant',   seed: 36, grow: 74,  sell: 112, xp: 12, level: 5 },
  pumpkin:    { name: 'Pumpkin',    seed: 60, grow: 96,  sell: 225, xp: 20, level: 6 },
  sunflower:  { name: 'Sunflower',  seed: 90, grow: 118, sell: 345, xp: 28, level: 7 },
};
export const CROP_IDS = Object.keys(CROPS);

export const PRODUCTS = {
  apple: { name: 'Apple', sell: 8,  xp: 1 },
  egg:   { name: 'Egg',   sell: 18, xp: 3 },
  milk:  { name: 'Milk',  sell: 55, xp: 8 },
  wool:  { name: 'Wool',  sell: 95, xp: 12 },
};
export const ITEM_IDS = [...CROP_IDS, ...Object.keys(PRODUCTS)];
export const itemInfo = (id) => CROPS[id] || PRODUCTS[id];

// ── Animals ──────────────────────────────────────────────────────────────────
export const ANIMALS = {
  chicken: { name: 'Chicken', cost: 120, every: 40,  product: 'egg',  level: 2, max: 6, pen: 'coop',    speed: 1.3, verb: 'Collect egg' },
  cow:     { name: 'Cow',     cost: 450, every: 70,  product: 'milk', level: 4, max: 4, pen: 'pasture', speed: 0.8, verb: 'Milk cow' },
  sheep:   { name: 'Sheep',   cost: 700, every: 100, product: 'wool', level: 6, max: 4, pen: 'pasture', speed: 0.9, verb: 'Shear sheep' },
};

// ── Upgrades ─────────────────────────────────────────────────────────────────
export const CAN_TIERS = [
  { name: 'Tin Watering Can',    cap: 12, cost: 0,   level: 1, color: 0x7fb2cf },
  { name: 'Copper Watering Can', cap: 24, cost: 220, level: 3, color: 0xd07a3c },
  { name: 'Golden Watering Can', cap: 48, cost: 850, level: 5, color: 0xf6c535 },
];
export const SPRINKLER = { name: 'Sprinkler', cost: 180, level: 4 };
export const BOOTS = { name: 'Swift Boots', cost: 350, level: 3, bonus: 1.35 };
export const STATUE = { name: 'Golden Meadowlark', cost: 10000, level: 7 };

// Total XP needed to *be* level n (index = level)
export const LEVEL_XP = [0, 0, 30, 90, 200, 380, 640, 1000, 1450, 2000, 2700, 3500, 4500, 5700, 7000, 8500];
export const MAX_LEVEL = LEVEL_XP.length - 1;

export const UNLOCKS = {
  2: ['Tomato seeds', 'Chickens'],
  3: ['Corn seeds', 'Copper Watering Can', 'Swift Boots'],
  4: ['Strawberry seeds', 'Sprinklers', 'Cows'],
  5: ['Eggplant seeds', 'Golden Watering Can'],
  6: ['Pumpkin seeds', 'Sheep'],
  7: ['Sunflower seeds', 'Golden Meadowlark statue'],
};

export const CUSTOMERS = ['Granny Mabel', 'Chef Otto', 'Captain Finn', 'Miss Clover', 'Baker Bo', 'Old Pete', 'Dr. Juniper', 'Little Wren', 'Mayor Plum', 'Farmer Hazel'];

// ── World layout (x → east, z → south, y up) ─────────────────────────────────
export const ISLAND = { hx: 38, hz: 30, r: 14, water: -0.55, shore: 1.3 };

export const L = {
  spawn:    { x: 0, z: -3.6 },
  house:    { x: -17, z: -14 },                 // 7 × 5.5, door faces south
  barn:     { x: 17.5, z: -15 },                // 8 × 7, doors face south
  silo:     { x: 23.7, z: -16 },
  market:   { x: 0, z: -9.8 },                  // 5 × 2.6, counter faces south
  well:     { x: -12.4, z: 2.6 },
  pasture:  { x0: 13.2, z0: -8.6, x1: 28.6, z1: 4.2, gateZ: -2.2 },   // gate on the west side
  coopYard: { x0: -28, z0: 3.2, x1: -16.4, z1: 12.6, gateZ: 8 },      // gate on the east side
  coop:     { x: -25.4, z: 5.4 },
  pond:     { x: 18.5, z: 15.5, r: 4.8, level: -0.2 },
  windmill: { x: 30.2, z: -18.4 },
  dock:     { x: -2, z0: 25.2, z1: 37.5, w: 2.8, y: 0.14 },
  sign:     { x: 1.4, z: 23.4 },
  statue:   { x: -2, z: 12.7 },
  scarecrow:{ x: 10.6, z: -1.9 },
  orchard:  [[-26.4, 18.2], [-21.4, 19.6], [-16.4, 18.4], [-11.6, 19.8]],
  lamps:    [[-13.2, -8.4], [3.8, -6.6], [12.4, -9.4], [-4.0, 24.4]],
};

export const HILLS = [
  { x: 30.2, z: -18.4, r: 8.2, h: 3.4, p: 2.7 },   // windmill hill
  { x: -30.5, z: -18, r: 7.6, h: 2.6, p: 0.8 },    // pine hill
  { x: 30, z: 21.5, r: 6.2, h: 1.5, p: 1.2 },      // lookout mound
];

// Dirt paths (poly-lines of [x, z])
export const PATHS = [
  [[-17, -10.4], [-17, -6.6], [-11, -6.2], [0, -6.4], [11, -6.2], [14.5, -8.6], [17.5, -10.8]],
  [[-11, -6.2], [-11, 13.4], [-2, 14.6], [-2, 25.4]],
  [[11, -6.2], [11, 13.4], [-2, 14.6]],
  [[11, -2.2], [13.2, -2.2]],
  [[-11, 8], [-16.4, 8]],
  [[0, -6.4], [0, -8.2]],
];

// Rectangles [x0, z0, x1, z1] where decoration (trees, rocks, grass) must not spawn
export const KEEP_OUT = [
  [-11, -3, 11, 13],            // field
  [-21.5, -18, -12.5, -9.5],    // house
  [12.5, -19.5, 26, -10],       // barn + silo
  [12.2, -9.6, 29.6, 5.2],      // pasture
  [-29, 2.2, -15.4, 13.6],      // coop yard
  [-3.5, -12, 3.5, -5],         // market
  [-14, 1, -10.8, 4.2],         // well
  [-4.2, 22, 3.4, 40],          // dock approach
  [-2.5, -6, 2.5, -1.5],        // spawn
];
