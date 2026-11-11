// Dictionary sanity: every language has the same keys, placeholders line up, functions run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, LANG_IDS, setLang, t, fmtClock, fmtNum } from '../src/i18n.js';
import { QUESTS } from '../src/quests.js';
import { CROP_IDS, ITEM_IDS, ANIMALS, CUSTOMERS, UNLOCKS, CAN_TIERS } from '../src/config.js';

const en = LANGS.en.dict;
const sample = new Proxy({}, { get: (_, k) => (k === 'k' ? (x) => `[${x}]` : k === 'on' ? true : 3) });
const holes = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

for (const id of LANG_IDS) {
  const dict = LANGS[id].dict;
  test(`${id}: same keys as English`, () => {
    const missing = Object.keys(en).filter((k) => !(k in dict)), extra = Object.keys(dict).filter((k) => !(k in en));
    assert.deepEqual(missing, [], 'missing keys');
    assert.deepEqual(extra, [], 'unknown keys');
  });
  test(`${id}: placeholders match and functions produce text`, () => {
    for (const k of Object.keys(en)) {
      const a = en[k], b = dict[k];
      if (typeof b === 'function') { const out = b(sample); assert.equal(typeof out, 'string', k); assert.ok(out.length > 0 && !out.includes('undefined'), `${k} → ${out}`); }
      else if (typeof a === 'string') assert.equal(holes(b), holes(a), `placeholders of ${k}`);
      assert.ok(String(typeof b === 'function' ? b(sample) : b).trim().length > 0, `${k} is empty`);
    }
  });
}

test('every game id has a name in every language', () => {
  for (const id of LANG_IDS) {
    setLang(id, false);
    const need = [
      ...ITEM_IDS.map((i) => 'item.' + i), 'item.anyfish', ...CROP_IDS.map((i) => 'seeds.' + i),
      ...Object.keys(ANIMALS).flatMap((a) => ['animal.' + a, `animal.${a}.collect`, `animal.${a}.pet`, `animal.${a}.moved`, `animal.${a}.full`]),
      ...CUSTOMERS.map((c) => 'who.' + c), ...CAN_TIERS.map((_, i) => 'can.' + i), ...Object.values(UNLOCKS).flat(),
      ...QUESTS.flatMap((q) => ['q.' + q.id, `q.${q.id}.tip`]),
    ];
    for (const k of need) assert.notEqual(t(k, { n: 1, name: 'x', t: '1s' }), k, `${id}: no text for ${k}`);
  }
  setLang('en', false);
});

test('clock and number formats follow the language', () => {
  setLang('en', false); assert.equal(fmtClock(19.5), '7:30 PM'); assert.equal(fmtClock(0), '12:00 AM'); assert.equal(fmtNum(12345), '12,345');
  setLang('pt', false); assert.equal(fmtClock(19.5), '19:30'); assert.equal(fmtNum(12345), '12.345');
  setLang('en', false);
});
