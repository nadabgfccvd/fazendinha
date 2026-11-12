// The farm's birthday: once a year, with a parcel that grows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIRTHDAY } from '../src/config.js';
import { LANG_IDS, setLang, t } from '../src/i18n.js';

const isBirthday = (day) => day > 1 && (day - 1) % BIRTHDAY.every === 0;

test('one birthday per year, never on the first day', () => {
  assert.equal(isBirthday(1), false);
  assert.equal(isBirthday(BIRTHDAY.every + 1), true);
  assert.equal(isBirthday(BIRTHDAY.every * 2 + 1), true);
  assert.equal(isBirthday(BIRTHDAY.every), false);
  assert.equal(isBirthday(BIRTHDAY.every + 2), false);
  const days = []; for (let d = 1; d <= BIRTHDAY.every * 3 + 1; d++) if (isBirthday(d)) days.push(d);
  assert.deepEqual(days, [BIRTHDAY.every + 1, BIRTHDAY.every * 2 + 1, BIRTHDAY.every * 3 + 1]);
});

test('the birthday surprise has a title and a parcel line in every language', () => {
  for (const id of LANG_IDS) {
    setLang(id, false);
    assert.ok(t('birthday.title', { n: 2 }).includes('2'));
    assert.ok(/6|coins|moedas|monedas/.test(t('birthday.parcel', { coins: 750, name: 'seeds' })));
  }
  setLang('en', false);
});
