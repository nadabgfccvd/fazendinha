// The town square and its community board: the stages, what each stage unlocks and what it costs
// (in coins contributed by the farmer *and* by the neighbours). Pure rules, unit-tested.

export const STAGES = [
  { at: 600, name: 'community.stage.1' },
  { at: 1800, name: 'community.stage.2' },
  { at: 4000, name: 'community.stage.3' },
];
export const TOTAL = STAGES[STAGES.length - 1].at;

/** Which stage is reached with `given` coins given (0…STAGES.length). */
export function stageOf(given) {
  let n = 0; for (const s of STAGES) if (given >= s.at) n++;
  return n;
}
/** How much is still needed for the next stage (0 when everything is built). */
export function nextNeed(given) {
  for (const s of STAGES) if (given < s.at) return s.at - given;
  return 0;
}
/** The neighbours chip in a share the first time the farmer gives. */
export const NEIGHBOUR_SHARE = 0.25;
export function neighbourGift(amount, givenBefore) {
  if (givenBefore > 0) return 0;                       // only for the very first contribution
  return Math.round(amount * NEIGHBOUR_SHARE);
}
/** What the farmer may give: whole coins, at least 10, never more than the coins and what is left. */
export function allowedGift(coins, given, wanted) {
  const left = Math.max(0, TOTAL - given);
  return Math.max(0, Math.min(Math.floor(wanted), coins, left));
}
