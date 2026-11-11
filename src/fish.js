// Fishing rules — which fish can bite where and when, how big they are, how hard they fight.
// Pure functions (no rendering), unit-tested in test/fish.test.mjs.

import { FISH, FISH_IDS } from './config.js';

const isDay = (hour) => hour >= 6 && hour < 19;

/** Can this fish bite right now? cond = { spot: 'sea'|'pond', hour, season, wet } */
export function fishBites(id, cond) {
  const f = FISH[id];
  if (!f || f.at !== cond.spot) return false;
  if (f.seasons && !f.seasons.includes(cond.season)) return false;
  if (f.wet && !cond.wet) return false;
  if (f.time && !(f.rainy && cond.wet)) { if ((f.time === 'day') !== isDay(cond.hour)) return false; }
  return true;
}
export const fishPool = (cond) => FISH_IDS.filter((id) => fishBites(id, cond));

/** Pick the fish that bites. `r` is a random number in [0, 1). Rain makes rare fish a little more likely. */
export function pickFish(cond, r) {
  const pool = fishPool(cond); if (!pool.length) return null;
  const weight = (id) => FISH[id].w * (cond.wet && FISH[id].w < 15 ? 1.5 : 1);
  let total = 0; for (const id of pool) total += weight(id);
  let x = r * total;
  for (const id of pool) { x -= weight(id); if (x < 0) return id; }
  return pool[pool.length - 1];
}
/** Size in cm; `r` in [0, 1). Small fish are much more common than record breakers. */
export function fishSize(id, r) { const [a, b] = FISH[id].cm; return Math.round(a + (b - a) * r * r); }

/** The reeling mini-game for a fish of difficulty 1…5. */
export function reelParams(hard) {
  const k = (Math.min(5, Math.max(1, hard)) - 1) / 4;
  return {
    half: 0.17 - 0.055 * k,        // half-width of the catch zone (the bar is 0…1)
    speed: 0.3 + 0.55 * k,         // how fast the fish darts along the bar
    restless: 1.4 - 0.95 * k,      // seconds between changes of direction
    gain: 0.4 - 0.1 * k,           // progress per second while the fish is in the zone
    loss: 0.18 + 0.14 * k,         // progress lost per second while it is not
  };
}
/** One step of the catch zone: it accelerates right while the button is held and drifts back left otherwise. */
export function stepZone(z, held, dt, half) {
  z.v += (held ? 2.9 : -2.5) * dt; z.v *= Math.exp(-2.6 * dt); z.x += z.v * dt;
  if (z.x < half) { z.x = half; if (z.v < 0) z.v = 0; }
  if (z.x > 1 - half) { z.x = 1 - half; if (z.v > 0) z.v = 0; }
  return z;
}
