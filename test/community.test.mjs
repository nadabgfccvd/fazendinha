// The town square: stages, the neighbours' share and how much may be given.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, TOTAL, stageOf, nextNeed, neighbourGift, allowedGift, NEIGHBOUR_SHARE } from '../src/community-rules.js';
import { LANG_IDS, setLang, t } from '../src/i18n.js';

test('three stages that cost more and more, the last of them the total', () => {
  assert.equal(STAGES.length, 3);
  assert.equal(TOTAL, STAGES[2].at);
  for (let i = 1; i < STAGES.length; i++) assert.ok(STAGES[i].at > STAGES[i - 1].at);
  assert.equal(stageOf(0), 0); assert.equal(stageOf(STAGES[0].at - 1), 0); assert.equal(stageOf(STAGES[0].at), 1);
  assert.equal(stageOf(TOTAL), 3); assert.equal(stageOf(TOTAL * 2), 3);
  assert.equal(nextNeed(0), STAGES[0].at); assert.equal(nextNeed(STAGES[1].at), STAGES[2].at - STAGES[1].at); assert.equal(nextNeed(TOTAL), 0);
});

test('the neighbours only help the first time, with a quarter', () => {
  assert.equal(neighbourGift(400, 0), Math.round(400 * NEIGHBOUR_SHARE));
  assert.equal(neighbourGift(400, 100), 0);
  assert.equal(neighbourGift(0, 0), 0);
});

test('a gift is whole coins, never more than you have, never past the end', () => {
  assert.equal(allowedGift(1000, 0, 50), 50);
  assert.equal(allowedGift(30, 0, 50), 30);
  assert.equal(allowedGift(1000, TOTAL - 5, 50), 5);
  assert.equal(allowedGift(1000, TOTAL, 50), 0);
  assert.equal(allowedGift(100, 0, 20.9), 20);   // whole coins
  assert.equal(allowedGift(10, 0, 20.9), 10);    // …and never more than you have
  assert.equal(allowedGift(0, 0, 20), 0);
});

test('every stage has a name and a perk in every language', () => {
  for (const id of LANG_IDS) {
    setLang(id, false);
    for (let i = 0; i < 3; i++) { assert.notEqual(t(STAGES[i].name), STAGES[i].name); assert.notEqual(t('community.perk.' + (i + 1)), 'community.perk.' + (i + 1)); }
    assert.notEqual(t('community.lead'), 'community.lead');
  }
  setLang('en', false);
});
