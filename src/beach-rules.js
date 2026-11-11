// What the tide brings in — a pure rule, unit-tested.

import { BEACH } from './config.js';

const KINDS = Object.keys(BEACH);
/** Which kind of find washes up; `r` is a random number in [0, 1). */
export function rollFind(r) {
  let total = 0; for (const k of KINDS) total += BEACH[k].w;
  let x = r * total;
  for (const k of KINDS) { x -= BEACH[k].w; if (x < 0) return k; }
  return KINDS[KINDS.length - 1];
}
