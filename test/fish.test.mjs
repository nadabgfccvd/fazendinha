// Fishing rules: who bites where and when, and the reeling mini-game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fishBites, fishPool, pickFish, fishSize, reelParams, stepZone } from '../src/fish.js';
import { FISH, FISH_IDS } from '../src/config.js';
import { SEASONS } from '../src/seasons.js';

const cond = (o) => ({ spot: 'sea', hour: 12, season: 'spring', wet: false, ...o });

test('there is always something to catch at the dock, and at the pond outside winter', () => {
  for (const season of SEASONS) for (const hour of [0, 3, 6, 9, 12, 15, 18, 21]) for (const wet of [false, true]) {
    assert.ok(fishPool(cond({ season, hour, wet })).length >= 1, `dock: ${season} ${hour}h wet=${wet}`);
    if (season !== 'winter') assert.ok(fishPool(cond({ spot: 'pond', season, hour, wet })).length >= 1, `pond: ${season} ${hour}h wet=${wet}`);
  }
});

test('every fish can be caught under some conditions, and only where it lives', () => {
  for (const id of FISH_IDS) {
    let found = false;
    for (const spot of ['sea', 'pond']) for (const season of SEASONS) for (const hour of [1, 13]) for (const wet of [false, true]) {
      if (fishBites(id, { spot, season, hour, wet })) { found = true; assert.equal(spot, FISH[id].at, `${id} bites in the wrong water`); }
    }
    assert.ok(found, `${id} can never be caught`);
  }
});

test('time, season and weather rules', () => {
  assert.ok(fishBites('seabass', cond({ hour: 12 }))); assert.ok(!fishBites('seabass', cond({ hour: 23 })));
  assert.ok(fishBites('squid', cond({ hour: 23 }))); assert.ok(!fishBites('squid', cond({ hour: 12 })));
  assert.ok(fishBites('puffer', cond({ season: 'summer' }))); assert.ok(!fishBites('puffer', cond({ season: 'winter' })));
  assert.ok(!fishBites('swordfish', cond())); assert.ok(fishBites('swordfish', cond({ wet: true })));
  assert.ok(!fishBites('catfish', cond({ spot: 'pond', hour: 12 }))); assert.ok(fishBites('catfish', cond({ spot: 'pond', hour: 12, wet: true })), 'catfish come out in the rain');
  assert.ok(fishBites('dourado', cond({ spot: 'pond', season: 'autumn' }))); assert.ok(!fishBites('dourado', cond({ spot: 'pond', season: 'spring' })));
});

test('picking is weighted: common fish dominate, rare ones are possible', () => {
  const counts = {}, c = cond({ season: 'summer', hour: 12 });
  for (let i = 0; i < 4000; i++) { const id = pickFish(c, (i + 0.5) / 4000); counts[id] = (counts[id] || 0) + 1; }
  assert.ok(counts.sardine > counts.seabass && counts.seabass > counts.puffer && counts.puffer > 0, JSON.stringify(counts));
  assert.equal(pickFish(cond({ spot: 'pond', season: 'winter', hour: 12 }), 0.5) !== null, true, 'the rule set itself has pond fish in winter; the pond being frozen is handled by the game');
  assert.equal(pickFish({ spot: 'nowhere', hour: 1, season: 'spring', wet: false }, 0.5), null);
});

test('sizes stay inside the range of the species', () => {
  for (const id of FISH_IDS) for (const r of [0, 0.5, 0.999]) { const cm = fishSize(id, r); assert.ok(cm >= FISH[id].cm[0] && cm <= FISH[id].cm[1], `${id} ${cm}`); }
});

test('harder fish get a smaller zone and move faster', () => {
  const a = reelParams(1), b = reelParams(5);
  assert.ok(a.half > b.half && a.speed < b.speed && a.gain > b.gain && a.loss < b.loss);
  assert.deepEqual(reelParams(9), reelParams(5)); assert.deepEqual(reelParams(0), reelParams(1));
});

test('the catch zone moves right while held, left when released, and stays on the bar', () => {
  const z = { x: 0.5, v: 0 };
  for (let i = 0; i < 30; i++) stepZone(z, true, 1 / 60, 0.15);
  assert.ok(z.x > 0.5 && z.v > 0);
  for (let i = 0; i < 600; i++) stepZone(z, true, 1 / 60, 0.15);
  assert.ok(Math.abs(z.x - 0.85) < 1e-9, 'stops at the right end');
  for (let i = 0; i < 600; i++) stepZone(z, false, 1 / 60, 0.15);
  assert.ok(Math.abs(z.x - 0.15) < 1e-9, 'stops at the left end');
});

test('a simple strategy (hold when the fish is to the right) lands even the hardest fish most of the time', () => {
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (const hard of [1, 3, 5]) {
    const p = reelParams(hard); let wins = 0;
    for (let trial = 0; trial < 200; trial++) {
      const z = { x: 0.3, v: 0 }; let fx = 0.5, ft = 0.5, ret = 0.4, prog = 0.34, held = true;
      for (let k = 0; k < 60 * 60 && prog > 0 && prog < 1; k++) {
        const dt = 1 / 60;
        ret -= dt; if (ret <= 0) { ret = (0.45 + rnd() * 0.55) * p.restless; ft = Math.min(0.95, Math.max(0.05, fx + (rnd() * 2 - 1) * 0.55)); }
        fx += Math.min(p.speed * dt, Math.max(-p.speed * dt, ft - fx));
        held = fx > z.x + z.v * 0.12; stepZone(z, held, dt, p.half);
        prog += (Math.abs(fx - z.x) <= p.half + 0.015 ? p.gain : -p.loss) * dt;
      }
      if (prog >= 1) wins++;
    }
    assert.ok(wins / 200 > (hard === 5 ? 0.5 : 0.85), `difficulty ${hard}: only ${wins}/200 landed`);
  }
});

test('what washes up on the beach follows its weights', async () => {
  const { rollFind } = await import('../src/beach-rules.js');
  const counts = {}; for (let i = 0; i < 1000; i++) { const k = rollFind((i + 0.5) / 1000); counts[k] = (counts[k] || 0) + 1; }
  assert.ok(counts.shell > counts.starfish && counts.starfish > counts.bottle && counts.bottle > 50, JSON.stringify(counts));
  assert.equal(rollFind(0), 'shell'); assert.equal(rollFind(0.9999), 'bottle');
});
