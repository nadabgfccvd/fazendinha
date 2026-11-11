// The calendar and seasonal growth rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SEASONS, YEAR_DAYS, seasonOf, seasonIndex, dayOfSeason, yearOf, isSeasonStart, growthRate, cropsInSeason, rollWeather, SEASON_LOOK, festivalOf, sellBonus, seedBonus } from '../src/seasons.js';
import { SEASON_DAYS, SEASON_GROWTH, CROPS, CROP_IDS, WEATHER } from '../src/config.js';

test('days map onto four seasons that repeat every year', () => {
  assert.equal(seasonOf(1), 'spring');
  assert.equal(seasonOf(SEASON_DAYS), 'spring');
  assert.equal(seasonOf(SEASON_DAYS + 1), 'summer');
  assert.equal(seasonOf(SEASON_DAYS * 2 + 1), 'autumn');
  assert.equal(seasonOf(SEASON_DAYS * 3 + 1), 'winter');
  assert.equal(seasonOf(YEAR_DAYS + 1), 'spring');
  assert.equal(yearOf(YEAR_DAYS), 1); assert.equal(yearOf(YEAR_DAYS + 1), 2);
  for (let d = 1; d <= YEAR_DAYS * 3; d++) {
    assert.ok(seasonIndex(d) >= 0 && seasonIndex(d) < 4);
    assert.ok(dayOfSeason(d) >= 1 && dayOfSeason(d) <= SEASON_DAYS);
    assert.equal(isSeasonStart(d), d === 1 || seasonOf(d) !== seasonOf(d - 1));
  }
  assert.equal(seasonOf(0), 'spring', 'bad input falls back to day 1');
});

test('every crop has a best season; every growing season has a crop', () => {
  for (const id of CROP_IDS) assert.ok(SEASONS.includes(CROPS[id].best), `${id} has no best season`);
  for (const s of ['spring', 'summer', 'autumn']) assert.ok(cropsInSeason(s).length >= 2, `${s} has too few crops`);
  assert.ok(CROP_IDS.some((id) => CROPS[id].hardy), 'something must grow normally in winter');
});

test('growth rates: faster in season, slower in winter unless hardy', () => {
  assert.equal(growthRate('tomato', 'summer'), SEASON_GROWTH.best);
  assert.equal(growthRate('tomato', 'spring'), 1);
  assert.equal(growthRate('tomato', 'winter'), SEASON_GROWTH.winter);
  assert.equal(growthRate('wheat', 'winter'), 1);
  assert.equal(growthRate('wheat', 'autumn'), SEASON_GROWTH.best);
  assert.equal(growthRate('nonsense', 'summer'), 1);
});

test('weather odds are probabilities and roll into the right kind', () => {
  for (const s of SEASONS) {
    const sum = WEATHER[s].reduce((a, b) => a + b, 0);
    assert.ok(sum >= 0 && sum < 0.75, `${s}: weather on ${sum * 100}% of days is too much`);
    assert.equal(rollWeather(s, 0.999), null);
  }
  assert.equal(rollWeather('spring', 0), 'rain');
  assert.equal(rollWeather('winter', 0), 'snow');
  assert.equal(rollWeather('summer', WEATHER.summer[0] + 0.001), 'storm');
});

test('every season has a complete look', () => {
  for (const s of SEASONS) {
    const l = SEASON_LOOK[s];
    for (const k of ['autumn', 'snow', 'flower', 'sun']) assert.equal(typeof l[k], 'number', `${s}.${k}`);
    assert.equal(l.tint.length, 3); assert.equal(l.light.length, 3);
  }
});

test('one fair per season, on its second day, with the right prices', () => {
  const days = []; for (let d = 1; d <= YEAR_DAYS; d++) if (festivalOf(d)) days.push(d);
  assert.deepEqual(days, [2, 2 + SEASON_DAYS, 2 + SEASON_DAYS * 2, 2 + SEASON_DAYS * 3]);
  assert.equal(new Set(days.map((d) => festivalOf(d).id)).size, 4);
  const [spring, summer, autumn, winter] = days;
  assert.equal(seedBonus(spring), 0.5); assert.equal(seedBonus(spring + 1), 1); assert.equal(seedBonus(summer), 1);
  assert.equal(sellBonus('sardine', summer), 2); assert.equal(sellBonus('wheat', summer), 1);
  assert.equal(sellBonus('pumpkin', autumn), 1.3); assert.equal(sellBonus('bread', autumn), 1); assert.equal(sellBonus('egg', autumn), 1);
  assert.equal(sellBonus('bread', winter), 1.3); assert.equal(sellBonus('wheat', winter), 1);
  assert.equal(sellBonus('wheat', 1), 1); assert.equal(sellBonus('nonsense', autumn), 1);
  assert.equal(festivalOf(spring + YEAR_DAYS).id, festivalOf(spring).id, 'fairs come back every year');
});
