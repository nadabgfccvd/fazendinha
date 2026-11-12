// Achievements: data sanity and that each one can actually be reached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, newlyEarned } from '../src/achievements.js';
import { LANG_IDS, setLang, t } from '../src/i18n.js';
import { CROP_IDS, GOOD_IDS, FISH_IDS } from '../src/config.js';

const blank = () => ({ stats: {}, tiles: Array.from({ length: 96 }, () => ({ s: 0 })), animals: [], fish: {}, level: 1, day: 1, statue: false, lighthouse: false, decor: [], ach: [] });

test('ids are unique, targets positive, and every achievement has a name and a description', () => {
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of LANG_IDS) {
    setLang(id, false);
    for (const a of ACHIEVEMENTS) { assert.ok(a.n > 0 && a.coins >= 0, a.id); assert.notEqual(t('ach.' + a.id), 'ach.' + a.id); assert.notEqual(t(`ach.${a.id}.d`), `ach.${a.id}.d`); }
  }
  setLang('en', false);
});

test('nothing is earned on a brand-new farm', () => {
  const s = blank();
  assert.deepEqual(newlyEarned(s), []);
  for (const a of ACHIEVEMENTS) assert.ok(a.check(s) < a.n, `${a.id} starts complete`);
});

test('a farm that has done everything earns every achievement exactly once', () => {
  const s = blank();
  s.stats = { harvest: 600, winterharvest: 2, pet: 30, fish: 40, make: 50, order: 31, earned: 60000, find: 25, derbywin: 1 };
  for (const id of CROP_IDS) s.stats['harvest:' + id] = 5;
  for (const id of GOOD_IDS) s.stats['make:' + id] = 2;
  for (const id of FISH_IDS) s.fish[id] = { n: 1, max: id === 'tuna' ? 150 : 20 };
  for (let i = 0; i < 9; i++) s.tiles[i].s = 1;
  s.animals = Array.from({ length: 14 }, () => ({ type: 'chicken' })); s.level = 12; s.day = 14; s.statue = true; s.lighthouse = true; s.decor = Array.from({ length: 10 }, () => ({ id: 'gnome' }));
  s.communityStage = 3; s.transit = [{ zone: 'coop' }, { zone: 'pasture' }];
  const got = newlyEarned(s).map((a) => a.id);
  assert.deepEqual(got.sort(), ACHIEVEMENTS.map((a) => a.id).sort());
  s.ach = got;
  assert.deepEqual(newlyEarned(s), [], 'already recorded achievements are not handed out again');
});

test('old saves that counted orders under a different key still qualify', () => {
  const s = blank(); s.stats.orders = 12;
  assert.ok(newlyEarned(s).some((a) => a.id === 'orders10'));
});
