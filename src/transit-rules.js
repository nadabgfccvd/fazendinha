// Quick travel: where a stop may stand and which zone a point belongs to. Pure rules.

import { L, TRANSIT } from './config.js';

/** The zones a stop can belong to (the two pens), as rectangles. */
export const TRANSIT_ZONES = {
  coop: { x0: L.coopYard.x0, z0: L.coopYard.z0, x1: L.coopYard.x1, z1: L.coopYard.z1, name: 'zone.coop' },
  pasture: { x0: L.pasture.x0, z0: L.pasture.z0, x1: L.pasture.x1, z1: L.pasture.z1, name: 'zone.pasture' },
};
export const ZONE_IDS = Object.keys(TRANSIT_ZONES);

/** Which zone the point is in, or null. `pad` shrinks (negative) or grows the rectangle. */
export function zoneAt(x, z, pad = 0) {
  for (const id of ZONE_IDS) {
    const r = TRANSIT_ZONES[id];
    if (x > r.x0 + pad && x < r.x1 - pad && z > r.z0 + pad && z < r.z1 - pad) return id;
  }
  return null;
}

/**
 * Can a new stop go here? Returns null when it can, otherwise the reason:
 * 'zone' (not inside a pen), 'near' (too close to another stop), 'full' (that pen has its stop).
 * `stops` is state.transit.
 */
export function placeBlock(x, z, stops, pad = 0.9) {
  const zone = zoneAt(x, z, pad);
  if (!zone) return 'zone';
  if (stops.some((s) => s.zone === zone)) return 'full';
  if (stops.some((s) => Math.hypot(s.x - x, s.z - z) < TRANSIT.minGap)) return 'near';
  return null;
}

/** Where a stop puts the farmer: a step in front of it, inside the pen. */
export function landingFor(stop) {
  const r = TRANSIT_ZONES[stop.zone], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const d = Math.hypot(cx - stop.x, cz - stop.z) || 1;
  return { x: stop.x + ((cx - stop.x) / d) * 1.1, z: stop.z + ((cz - stop.z) / d) * 1.1 };
}
