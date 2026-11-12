// Fishing Derby rules: scoring, placement and prizes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { derbyScore, derbyPlace, derbyPrize, RIVALS, PRIZES, DERBY_SECONDS } from '../src/derby-rules.js';
import { FISH_IDS, FISH } from '../src/config.js';

test('bigger fish score more; rare and hard fish score more', () => {
  for (const id of FISH_IDS) {
    assert.ok(derbyScore(id, FISH[id].cm[0]) > 0, id);
    assert.ok(derbyScore(id, FISH[id].cm[1]) > derbyScore(id, FISH[id].cm[0]), `${id}: size must matter`);
  }
  assert.ok(derbyScore('swordfish', 200) > derbyScore('sardine', 200), 'a rare swordfish must beat a sardine of the same size');
  assert.equal(derbyScore('nonsense', 100), 0);
});

test('placement against the three rivals, and the prize for each place', () => {
  const breaks = [0, RIVALS[0].score - 1, RIVALS[0].score, RIVALS[1].score - 1, RIVALS[1].score, RIVALS[2].score - 1, RIVALS[2].score, 1000];
  const places = breaks.map(derbyPlace);
  assert.deepEqual(places, [4, 4, 3, 3, 2, 2, 1, 1], 'ties go to the player');
  assert.equal(derbyPlace(RIVALS[2].score), 1, 'a tie for the top spot is a win');
  for (let p = 1; p <= 4; p++) {
    const prize = derbyPrize(breaks[places.indexOf(p)]);
    assert.equal(prize, PRIZES[p - 1]);
    assert.ok(prize.coins > 0 && prize.xp > 0);
  }
  assert.ok(PRIZES[0].coins > PRIZES[1].coins && PRIZES[1].coins > PRIZES[2].coins && PRIZES[2].coins > PRIZES[3].coins);
  assert.ok(DERBY_SECONDS >= 30 && DERBY_SECONDS <= 180);
});
