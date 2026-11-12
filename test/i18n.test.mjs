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
  setLang('es', false); assert.equal(fmtClock(19.5), '19:30'); assert.equal(fmtNum(12345), '12.345'); assert.equal(t('season.winter'), 'Invierno');
  setLang('en', false);
});

test('every literal key used in the source exists in the English dictionary', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../src/', import.meta.url), missing = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    // t('key') and t('key', …) with a plain string, plus the two-way picks t(cond ? 'a' : 'b')
    for (const m of src.matchAll(/\bt\(\s*'([^'$]+)'\s*[,)]/g)) if (!(m[1] in en)) missing.push(`${f}: ${m[1]}`);
    for (const m of src.matchAll(/\bt\([^()'`]*\?\s*'([^'$]+)'\s*:\s*'([^'$]+)'\s*[,)]/g)) for (const k of [m[1], m[2]]) if (!(k in en)) missing.push(`${f}: ${k}`);
  }
  assert.deepEqual([...new Set(missing)], []);
});

test('keys built from a prefix have an entry for every id they can be built with', async () => {
  const cfg = await import('../src/config.js');
  const { ACHIEVEMENTS } = await import('../src/achievements.js');
  const { SEASONS } = await import('../src/seasons.js');
  const need = [
    ...cfg.DECOR_IDS.map((i) => 'decor.' + i), ...cfg.CUSTOMERS.map((w) => 'visitor.line.' + w), ...cfg.WORKSHOP_IDS.flatMap((i) => ['shop.' + i, `shop.${i}.hint`, 'shop.lead.' + i]),
    ...ACHIEVEMENTS.flatMap((a) => ['ach.' + a.id, `ach.${a.id}.d`]), ...SEASONS.flatMap((s) => ['season.' + s, 'season.arrived.' + s, 'season.sub.' + s]),
    ...Object.values(cfg.FESTIVALS).flatMap((f) => ['fest.' + f.id, `fest.${f.id}.d`]), ...['clear', 'rain', 'storm', 'snow'].map((w) => 'wx.' + w),
    ...['rain', 'storm', 'snow'].flatMap((w) => [`banner.${w}Day`, `toast.${w}Start`]), ...['sell', 'seeds', 'animals', 'upgrades', 'orders', 'decor'].map((x) => 'market.tab.' + x),
    ...['items', 'fish', 'ach', 'stats', 'photos'].map((x) => 'book.tab.' + x), ...['sea', 'pond'].flatMap((x) => ['fish.spot.' + x, 'fish.hint.' + x, 'fish.at.' + x]),
    ...['day', 'night', 'any'].map((x) => 'fish.time.' + x), ...['spot', 'blocks', 'coins', 'full', 'unknown'].map((x) => 'decor.no.' + x),
    ...['zone', 'full', 'near', 'coins', 'spot', 'locked'].map((x) => 'transit.no.' + x), ...['coop', 'pasture'].map((x) => 'zone.' + x),
    'transit.name', 'transit.lead', 'transit.done', 'transit.verb', 'transit.alone', 'transit.aloneShort', 'transit.pair', 'transit.locked',
    ...['harvest', 'water', 'plant', 'idle', 'home'].map((x) => 'hand.work.' + x), ...[1, 2, 3, 4, 5, 6].map((n) => 'beach.note.' + n),
    ...['auto', 'high', 'medium', 'low'].map((x) => 'set.q.' + x), ...['title','open','keys','move','act','tools','bulk','drag','scroll','camera','panels','system','sheets','place','touchKey','touch','note'].map((x) => 'keys.' + x), ...['clear', 'rain', 'snow'].map((x) => 'photo.w.' + x), ...['none', 'warm', 'cool', 'mono', 'retro'].map((x) => 'photo.f.' + x),
    ...cfg.LOOKS.style.map((x) => 'look.style.' + x), ...cfg.LOOKS.hat.map((x) => 'look.hat.' + x),
    ...['farm', 'move', 'tools', 'water', 'market', 'shops', 'fish', 'camera', 'sleep', 'seasons', 'goal'].flatMap((x) => ['help.' + x, `help.${x}.h`]),
  ];
  assert.deepEqual(need.filter((k) => !(k in en)), []);
});
