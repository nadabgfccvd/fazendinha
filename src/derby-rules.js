// The Fishing Derby: pure scoring and ranking, unit-tested.

import { FISH } from './config.js';

export const DERBY_SECONDS = 90;
// three neighbours fish against you; beat their scores to climb the table
export const RIVALS = [
  { who: 'wren', score: 45 },
  { who: 'pete', score: 100 },
  { who: 'finn', score: 175 },
];
export const PRIZES = [
  { coins: 600, xp: 45 },
  { coins: 350, xp: 30 },
  { coins: 180, xp: 18 },
  { coins: 80, xp: 8 },
];

/** Points for one fish: bigger, rarer and harder fish are worth more. */
export function derbyScore(id, cm) {
  const f = FISH[id]; if (!f) return 0;
  return Math.round(8 + cm / 4 + f.hard * 6 + (f.w <= 10 ? 12 : 0));
}

/** 1 = first place … 4 = last. Ties go to the player. */
export function derbyPlace(points) { return 1 + RIVALS.filter((r) => r.score > points).length; }   // ties go to the player
export const derbyPrize = (points) => PRIZES[derbyPlace(points) - 1];
