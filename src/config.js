// ─────────────────────────────────────────────────────────────────────────────
//  Meadowlark Farm — game configuration (balance, layout, text)
// ─────────────────────────────────────────────────────────────────────────────

export const TITLE = 'Meadowlark Farm';
export const VERSION = '2.1';

/** The maker's signature — shown on the title screen, the pause menu and
 *  carved into the wooden sign by the dock. Change it here, in one place
 *  (a plain string works too; the object gives one wording per language). */
export const SIGNATURE = { en: 'a helpful agent on Arena.ai', pt: 'um agente prestativo da Arena.ai', es: 'un agente servicial de Arena.ai' };

export const SAVE_KEY = 'meadowlark-farm-save-v1';   // slot 1 (kept for saves made by older versions)
export const SAVE_SLOTS = 3;
export const saveKey = (slot) => (slot ? SAVE_KEY + '-slot' + (slot + 1) : SAVE_KEY);

// ── The farmer's look (chosen when a farm is started; indices into these palettes are saved) ──
export const LOOKS = {
  skin: [0xf3c9a3, 0xe8b48c, 0xc98f62, 0x9c6842, 0x6f472b],
  hair: [0x6b4226, 0x2a2018, 0xd9a441, 0xb7492b, 0x8d8d8d, 0xeae3d3],
  shirt: [0xe2553d, 0x3f93a8, 0xf2b632, 0x6cba4a, 0xb86fd6, 0xfaf4e6],
  pants: [0x3f62b5, 0x4a7f4a, 0x8a5a34, 0x55595f, 0xb5483f],
  style: ['short', 'long', 'tail'],
  hat: ['straw', 'cap', 'none'],
};
export const DEFAULT_LOOK = { skin: 0, hair: 0, shirt: 0, pants: 0, style: 0, hat: 0 };
export const FARM_NAME_MAX = 16;

// ── The woodsman: he works the pine hill from 8 to 16, slow but always going ──
export const WOODCUT = { cost: 3500, level: 7, speed: 2.4, from: 8, to: 17, hourly: 14 };   // 14 logs per working hour means ~1 pile a day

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

// ── Seasons ──────────────────────────────────────────────────────────────────
export const SEASON_DAYS = 3;                              // days per season (a year is four seasons)
export const SEASON_GROWTH = { best: 1.3, winter: 0.65 };  // growth speed in a crop's best season / in winter (unless hardy)
// A fair on the second day of every season. kind: what it touches · mult: price multiplier for the day
export const FESTIVALS = {
  spring: { id: 'seedfair', kind: 'seeds', mult: 0.5 },    // seeds at half price
  summer: { id: 'derby',    kind: 'fish',  mult: 2 },      // fish sell for double
  autumn: { id: 'harvest',  kind: 'crops', mult: 1.3 },    // crops sell for 30 % more
  winter: { id: 'lantern',  kind: 'goods', mult: 1.3 },    // workshop goods sell for 30 % more
};
export const FESTIVAL_DAY = 2;
// chance of weather on a new day, by season: [rain, storm, snow]
export const WEATHER = { spring: [0.34, 0, 0], summer: [0.12, 0.16, 0], autumn: [0.36, 0.04, 0], winter: [0, 0, 0.5] };

// ── Crops ────────────────────────────────────────────────────────────────────
// seed: price, grow: seconds of *watered* growth, sell: price, regrow: seconds,
// best: the season in which the crop grows faster, hardy: not slowed down by winter
// (display names live in src/lang/*.js under item.<id>, seeds.<id>, animal.<id> …)
export const CROPS = {
  wheat:      { seed: 4,  grow: 22,  sell: 10,  xp: 2,  level: 1, best: 'autumn', hardy: true },
  carrot:     { seed: 8,  grow: 34,  sell: 22,  xp: 4,  level: 1, best: 'spring', hardy: true },
  tomato:     { seed: 24, grow: 46,  sell: 17,  xp: 4,  level: 2, best: 'summer', regrow: 24 },
  corn:       { seed: 18, grow: 58,  sell: 62,  xp: 8,  level: 3, best: 'summer' },
  strawberry: { seed: 55, grow: 56,  sell: 30,  xp: 6,  level: 4, best: 'spring', regrow: 28 },
  eggplant:   { seed: 36, grow: 74,  sell: 112, xp: 12, level: 5, best: 'autumn' },
  pumpkin:    { seed: 60, grow: 96,  sell: 225, xp: 20, level: 6, best: 'autumn' },
  sunflower:  { seed: 90, grow: 118, sell: 345, xp: 28, level: 7, best: 'summer' },
};
export const CROP_IDS = Object.keys(CROPS);

export const PRODUCTS = {
  apple: { sell: 8,  xp: 1 },
  egg:   { sell: 18, xp: 3 },
  milk:  { sell: 55, xp: 8 },
  wool:  { sell: 95, xp: 12 },
};

// ── Workshops: the windmill, the farmhouse kitchen and the barn turn produce into goods ──
export const GOODS = {
  flour:   { sell: 34,  xp: 3 },
  oil:     { sell: 520, xp: 26 },
  cheese:  { sell: 96,  xp: 9 },
  cloth:   { sell: 165, xp: 14 },
  mayo:    { sell: 64,  xp: 6 },
  bread:   { sell: 92,  xp: 8 },
  cake:    { sell: 170, xp: 14 },
  juice:   { sell: 58,  xp: 5 },
  ketchup: { sell: 88,  xp: 8 },
  popcorn: { sell: 100, xp: 9 },
  jam:     { sell: 150, xp: 12 },
  pie:     { sell: 440, xp: 30 },
  moqueca: { sell: 180, xp: 15 },
};
// what each good is made of, where, and how long it takes (seconds); `anyfish` means fish of any kind
export const RECIPES = {
  flour:   { at: 'mill',    in: { wheat: 2 }, time: 20 },
  oil:     { at: 'mill',    in: { sunflower: 1 }, time: 60 },
  bread:   { at: 'kitchen', in: { flour: 1, egg: 1 }, time: 30 },
  juice:   { at: 'kitchen', in: { apple: 4 }, time: 25 },
  cake:    { at: 'kitchen', in: { carrot: 2, flour: 1, egg: 1 }, time: 45 },
  ketchup: { at: 'kitchen', in: { tomato: 3 }, time: 35 },
  popcorn: { at: 'kitchen', in: { corn: 1 }, time: 30 },
  jam:     { at: 'kitchen', in: { strawberry: 3 }, time: 40 },
  pie:     { at: 'kitchen', in: { pumpkin: 1, flour: 1, egg: 1 }, time: 60 },
  moqueca: { at: 'kitchen', in: { anyfish: 2, tomato: 2 }, time: 50 },
  mayo:    { at: 'barn',    in: { egg: 2 }, time: 30 },
  cheese:  { at: 'barn',    in: { milk: 1 }, time: 45 },
  cloth:   { at: 'barn',    in: { wool: 1 }, time: 60 },
};
export const GOOD_IDS = Object.keys(GOODS);
export const WORKSHOPS = { mill: { level: 2 }, kitchen: { level: 3 }, barn: { level: 4 } };
export const WORKSHOP_IDS = Object.keys(WORKSHOPS);
export const SHOP_SLOTS = 2;                                   // jobs a workshop can run at once …
export const SLOT_UPGRADES = [{ cost: 500, level: 5 }, { cost: 2000, level: 8 }];   // … plus one per upgrade bought

// ── Decorations: bought at the Market, put down anywhere, picked up again for a full refund ──
// r: how much room it takes (radius) · h: height of its click target
export const DECOR = {
  flowerpot: { cost: 40,  r: 0.3 },
  fence:     { cost: 30,  r: 0.62 },
  barrel:    { cost: 60,  r: 0.38 },
  haybale:   { cost: 60,  r: 0.6 },
  bench:     { cost: 120, r: 0.7 },
  gnome:     { cost: 200, r: 0.26, h: 0.9 },
  scarecrow: { cost: 250, r: 0.4, h: 2 },
  lamp:      { cost: 300, r: 0.28, h: 3 },
};
export const DECOR_IDS = Object.keys(DECOR);
export const DECOR_MAX = 40;

// ── Fishing ──────────────────────────────────────────────────────────────────
// at: where it lives · w: how common · hard: 1 (easy) … 5 (a real fight) · cm: size range
// time: 'day' | 'night' (default any) · seasons (default all) · wet: only bites in rain, storm or snow
// rainy: also bites at any hour while it is raining
export const FISH = {
  sardine:   { at: 'sea',  sell: 14,  xp: 2,  w: 40, hard: 1, cm: [12, 22] },
  seabass:   { at: 'sea',  sell: 36,  xp: 4,  w: 24, hard: 2, cm: [30, 70], time: 'day' },
  squid:     { at: 'sea',  sell: 60,  xp: 6,  w: 26, hard: 2, cm: [20, 45], time: 'night' },
  puffer:    { at: 'sea',  sell: 95,  xp: 9,  w: 11, hard: 3, cm: [15, 35], time: 'day', seasons: ['summer'] },
  tuna:      { at: 'sea',  sell: 140, xp: 14, w: 9,  hard: 4, cm: [70, 180], seasons: ['autumn', 'winter'] },
  swordfish: { at: 'sea',  sell: 420, xp: 40, w: 6,  hard: 5, cm: [150, 300], wet: true },
  lambari:   { at: 'pond', sell: 12,  xp: 2,  w: 40, hard: 1, cm: [6, 14] },
  tilapia:   { at: 'pond', sell: 28,  xp: 4,  w: 28, hard: 2, cm: [18, 40], time: 'day' },
  catfish:   { at: 'pond', sell: 58,  xp: 6,  w: 22, hard: 3, cm: [30, 90], time: 'night', rainy: true },
  tucunare:  { at: 'pond', sell: 90,  xp: 9,  w: 12, hard: 3, cm: [30, 75], time: 'day', seasons: ['spring', 'summer'] },
  dourado:   { at: 'pond', sell: 230, xp: 24, w: 6,  hard: 5, cm: [50, 100], seasons: ['autumn'] },
};
export const FISH_IDS = Object.keys(FISH);
export const ROD = { cost: 120, level: 2 };

// ── Beachcombing: what the sea leaves on the sand each morning (w: how common) ──
export const BEACH = {
  shell:    { sell: 22, xp: 2, w: 55 },
  starfish: { sell: 40, xp: 3, w: 30 },
  bottle:   { w: 15 },                 // not kept: it is opened on the spot (coins or seeds, and a note)
};
export const FIND_IDS = ['shell', 'starfish'];
export const BEACH_MAX = 5;            // things lying on the beach at once
export const BEACH_DAILY = 2;          // new ones each morning (one more after rain or a storm)

export const ITEM_IDS = [...CROP_IDS, ...Object.keys(PRODUCTS), ...GOOD_IDS, ...FISH_IDS, ...FIND_IDS];
export const itemInfo = (id) => CROPS[id] || PRODUCTS[id] || GOODS[id] || FISH[id] || BEACH[id];

export const TREE_TIME = 75;   // seconds an apple tree needs to bear fruit again

// ── Animals ──────────────────────────────────────────────────────────────────
export const ANIMALS = {
  chicken: { cost: 120, every: 40,  product: 'egg',  level: 2, max: 6, pen: 'coop',    speed: 1.3 },
  cow:     { cost: 450, every: 70,  product: 'milk', level: 4, max: 4, pen: 'pasture', speed: 0.8 },
  sheep:   { cost: 700, every: 100, product: 'wool', level: 6, max: 4, pen: 'pasture', speed: 0.9 },
};

// ── Upgrades ─────────────────────────────────────────────────────────────────
export const CAN_TIERS = [
  { cap: 12, cost: 0,   level: 1, color: 0x7fb2cf },
  { cap: 24, cost: 220, level: 3, color: 0xd07a3c },
  { cap: 48, cost: 850, level: 5, color: 0xf6c535 },
];
export const SPRINKLER = { cost: 180, level: 4 };
export const BOOTS = { cost: 350, level: 3, bonus: 1.35 };
export const STATUE = { cost: 10000, level: 7 };
export const FRAMES = { cost: 4000, level: 6 };          // cold frames: winter no longer slows the crops
export const HAND = { cost: 5000, level: 8, speed: 3.1, from: 7, to: 19 };
// quick travel: one stop in each pen turns a long walk between them into a moment
export const TRANSIT = { cost: 1000, level: 5, minGap: 3 };
// the town square: three stages, paid for by the farmer (and a neighbourly first gift)
export const COMMUNITY = { level: 3 };   // the farmhand: harvests, waters, replants; works from–to (hours)
export const LIGHTHOUSE = { cost: 15000, level: 9 };     // a late-game landmark on the rocks off the south-east shore

// Total XP needed to *be* level n (index = level)
export const LEVEL_XP = [0, 0, 30, 90, 200, 380, 640, 1000, 1450, 2000, 2700, 3500, 4500, 5700, 7000, 8500];
export const MAX_LEVEL = LEVEL_XP.length - 1;

// level → dictionary keys of what unlocks there (shown on the level-up banner)
export const UNLOCKS = {
  2: ['seeds.tomato', 'unlock.chicken', 'shop.mill', 'up.rod'],
  3: ['seeds.corn', 'can.1', 'up.boots', 'shop.kitchen'],
  4: ['seeds.strawberry', 'unlock.sprinkler', 'unlock.cow', 'shop.barn'],
  5: ['seeds.eggplant', 'can.2', 'up.slots'],
  6: ['seeds.pumpkin', 'unlock.sheep', 'up.frames'],
  7: ['seeds.sunflower', 'unlock.statue'],
  8: ['up.hand'],
  9: ['up.lighthouse'],
};

export const ORDER_SWAP_WAIT = 40;   // seconds before another order can be swapped for a new one
// the neighbours who place orders (names: who.<id> in src/lang)
export const CUSTOMERS = ['mabel', 'otto', 'finn', 'clover', 'bo', 'pete', 'juniper', 'wren', 'plum', 'hazel'];
// the farm's birthday, once a year: a cake, a parcel and fireworks
export const BIRTHDAY = { coins: 500, every: 48 };   // in days (48 = one full year of 12-day years)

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
  nameSign: { x: -5.4, z: -2.15 },
  lighthouse: { x: 45, z: 33 },
  square:   { x: 13, z: 21.5, r: 4.6 },           // the town square, on the open grass south-east of the field                   // on its own rock in the sea                // the farm's own name, by the field
  // fishing spots: where the farmer stands, which way they face (yaw) and how far out the float lands
  fishing:  { sea: { x: -2, z: 36.5, yaw: 0, cast: 4.4 }, pond: { x: 13.3, z: 15.5, yaw: Math.PI / 2, cast: 3.3 } },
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
