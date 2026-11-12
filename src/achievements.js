// Achievements: long-term things to chase after (and beside) the goal chain.
// Pure data + checks against the save state, unit-tested. Names: ach.<id> / ach.<id>.d in src/lang.

import { CROP_IDS, GOOD_IDS, FISH_IDS, ANIMALS } from './config.js';
import { YEAR_DAYS } from './seasons.js';

const stat = (k) => (s) => s.stats[k] || 0;
const kinds = (ids, prefix) => (s) => ids.filter((id) => s.stats[prefix + id]).length;
const maxAnimals = Object.values(ANIMALS).reduce((a, v) => a + v.max, 0);

export const ACHIEVEMENTS = [
  { id: 'harvest100', check: stat('harvest'), n: 100, coins: 150 },
  { id: 'harvest500', check: stat('harvest'), n: 500, coins: 600 },
  { id: 'allcrops', check: kinds(CROP_IDS, 'harvest:'), n: CROP_IDS.length, coins: 300 },
  { id: 'winter', check: stat('winterharvest'), n: 1, coins: 100 },
  { id: 'sprinklers', check: (s) => s.tiles.filter((T) => T.s).length, n: 8, coins: 300 },
  { id: 'pets', check: (s) => (s.stats.pet || 0) + (s.stats.petdog || 0), n: 25, coins: 100 },
  { id: 'fullhouse', check: (s) => s.animals.length, n: maxAnimals, coins: 500 },
  { id: 'fish10', check: stat('fish'), n: 10, coins: 120 },
  { id: 'bigfish', check: (s) => Math.max(0, ...Object.values(s.fish).map((f) => f.max || 0)), n: 100, coins: 250 },
  { id: 'allfish', check: (s) => FISH_IDS.filter((id) => s.fish[id] && s.fish[id].n > 0).length, n: FISH_IDS.length, coins: 1000 },
  { id: 'goods20', check: stat('make'), n: 20, coins: 200 },
  { id: 'allgoods', check: kinds(GOOD_IDS, 'make:'), n: GOOD_IDS.length, coins: 800 },
  { id: 'orders10', check: (s) => s.stats.order || s.stats.orders || 0, n: 10, coins: 250 },
  { id: 'orders30', check: (s) => s.stats.order || s.stats.orders || 0, n: 30, coins: 800 },
  { id: 'level10', check: (s) => s.level, n: 10, coins: 400 },
  { id: 'year', check: (s) => s.day - 1, n: YEAR_DAYS, coins: 300 },
  { id: 'earn50k', check: stat('earned'), n: 50000, coins: 1000 },
  { id: 'derby', check: stat('derbywin'), n: 1, coins: 350 },
  { id: 'beach20', check: stat('find'), n: 20, coins: 200 },
  { id: 'decor10', check: (s) => (s.decor || []).length, n: 10, coins: 300 },
  { id: 'lighthouse', check: (s) => (s.lighthouse ? 1 : 0), n: 1, coins: 0 },
  { id: 'square', check: (s) => (s.communityStage || 0), n: 3, coins: 400 },
  { id: 'transit', check: (s) => (s.transit || []).length, n: 2, coins: 150 },
  { id: 'statue', check: (s) => (s.statue ? 1 : 0), n: 1, coins: 0 },
];

/** Achievements that have just been reached and are not recorded in state.ach yet. */
export const newlyEarned = (state) => ACHIEVEMENTS.filter((a) => !state.ach.includes(a.id) && a.check(state) >= a.n);
