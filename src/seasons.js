// The calendar: which season a day falls in, how fast crops grow in it, and how it looks.
// Pure functions and data — no rendering code — so they can be unit-tested.

import { SEASON_DAYS, SEASON_GROWTH, CROPS, CROP_IDS, WEATHER, FESTIVALS, FESTIVAL_DAY, FISH, GOODS } from './config.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const YEAR_DAYS = SEASON_DAYS * SEASONS.length;

export const seasonIndex = (day) => Math.floor(((Math.max(1, day) - 1) % YEAR_DAYS) / SEASON_DAYS);
export const seasonOf = (day) => SEASONS[seasonIndex(day)];
export const dayOfSeason = (day) => ((Math.max(1, day) - 1) % SEASON_DAYS) + 1;
export const yearOf = (day) => Math.floor((Math.max(1, day) - 1) / YEAR_DAYS) + 1;
export const isSeasonStart = (day) => dayOfSeason(day) === 1;

/** Growth-speed multiplier of a crop in a season. `frames`: the field has cold frames, so winter does not slow anything. */
export function growthRate(cropId, season, frames = false) {
  const c = CROPS[cropId];
  if (!c) return 1;
  if (c.best === season) return SEASON_GROWTH.best;
  if (season === 'winter' && !c.hardy && !frames) return SEASON_GROWTH.winter;
  return 1;
}
/** Crops that grow faster in the given season. */
export const cropsInSeason = (season) => CROP_IDS.filter((id) => CROPS[id].best === season);

/** The fair held on this day, or null: { id, kind, mult }. */
export const festivalOf = (day) => (dayOfSeason(day) === FESTIVAL_DAY ? FESTIVALS[seasonOf(day)] : null);
/** Price multiplier for selling an item on a day (fairs raise the price of what they celebrate). */
export function sellBonus(itemId, day) {
  const f = festivalOf(day); if (!f) return 1;
  if (f.kind === 'fish' && FISH[itemId]) return f.mult;
  if (f.kind === 'crops' && CROPS[itemId]) return f.mult;
  if (f.kind === 'goods' && GOODS[itemId]) return f.mult;
  return 1;
}
/** Price multiplier for buying seeds on a day. */
export const seedBonus = (day) => { const f = festivalOf(day); return f && f.kind === 'seeds' ? f.mult : 1; };

/** Roll the weather for a day: null, or 'rain' | 'storm' | 'snow'. `r` is a random number in [0, 1). */
export function rollWeather(season, r) {
  const [rain, storm, snow] = WEATHER[season];
  if (r < rain) return 'rain';
  if (r < rain + storm) return 'storm';
  if (r < rain + storm + snow) return 'snow';
  return null;
}

/** How each season looks: shader targets (see materials.js) and the tint of the daylight. */
export const SEASON_LOOK = {
  spring: { autumn: 0, snow: 0, tint: [1.04, 1.03, 0.93], flower: 1, light: [1, 1, 1], sun: 1 },
  summer: { autumn: 0, snow: 0, tint: [0.86, 0.96, 0.84], flower: 0.85, light: [1.03, 1, 0.94], sun: 1.06 },
  autumn: { autumn: 1, snow: 0, tint: [1, 1, 1], flower: 0.3, light: [1.07, 0.98, 0.88], sun: 0.97 },
  winter: { autumn: 0.75, snow: 1, tint: [1, 1, 1], flower: 0, light: [0.97, 0.99, 1.04], sun: 0.98 },
};
