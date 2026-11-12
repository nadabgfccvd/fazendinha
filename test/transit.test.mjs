// Travel stops: which zone a point is in, where a stop may go, and where the farmer lands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSIT_ZONES, ZONE_IDS, zoneAt, placeBlock, landingFor } from '../src/transit-rules.js';
import { L, TRANSIT } from '../src/config.js';

const centre = (id) => { const r = TRANSIT_ZONES[id]; return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; };

test('the two pens are zones, the field is not', () => {
  assert.deepEqual(ZONE_IDS.sort(), ['coop', 'pasture']);
  for (const id of ZONE_IDS) { const c = centre(id); assert.equal(zoneAt(c.x, c.z), id); }
  assert.equal(zoneAt(0, 6), null, 'the middle of the field belongs to no pen');
  assert.equal(zoneAt(L.coopYard.x0, L.coopYard.z0), null, 'the corner is outside');
});

test('a stop must be inside a pen, at most one per pen, and away from the other stop', () => {
  const coop = centre('coop'), pasture = centre('pasture');
  assert.equal(placeBlock(0, 6, []), 'zone');
  assert.equal(placeBlock(coop.x, coop.z, []), null);
  const one = [{ zone: 'coop', ...coop }];
  assert.equal(placeBlock(coop.x + 0.5, coop.z, one), 'full', 'the pen already has its stop');
  assert.equal(placeBlock(pasture.x, pasture.z, one), null);
  const close = [{ zone: 'coop', ...coop }];
  assert.equal(placeBlock(pasture.x + 0.2, pasture.z, close), null, 'a stop in another pen may stand anywhere free');
  assert.equal(placeBlock(pasture.x, pasture.z, [{ zone: 'coop', x: pasture.x + 1, z: pasture.z }]), 'near', 'two stops may not stand on top of each other');
  assert.equal(placeBlock(pasture.x, pasture.z, [{ zone: 'pasture', x: pasture.x, z: pasture.z + TRANSIT.minGap + 1 }]), 'full');
  assert.equal(placeBlock(pasture.x, pasture.z, [{ zone: 'pasture', x: pasture.x, z: pasture.z + TRANSIT.minGap + 1 }]), 'full');
});

test('the farmer lands a step inside the pen, not on top of the stop', () => {
  for (const id of ZONE_IDS) {
    const r = TRANSIT_ZONES[id], stop = { zone: id, x: r.x0 + 1, z: r.z0 + 1 }, land = landingFor(stop);
    const d = Math.hypot(land.x - stop.x, land.z - stop.z);
    assert.ok(d > 0.9 && d < 1.3, `${id}: landed ${d.toFixed(2)} from the stop`);
    assert.equal(zoneAt(land.x, land.z, 0.4), id, `${id}: landed outside the pen`);
  }
});
