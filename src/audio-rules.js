// The generative soundtrack changes tempo with the season, the hour and the fairs.
// Pure numbers, so they can be unit-tested without a WebAudio context.

const BASE = { spring: 88, summer: 94, autumn: 82, winter: 70 };

/** Beats per minute. `night` is 0…1; `festival` is true on a fair day. */
export function musicTempo(season, night = 0, festival = false) {
  const dayTempo = (BASE[season] || 88) + (festival ? 10 : 0);
  return Math.round(dayTempo - night * 14);
}
/** How loud the melody is (`night` makes it sparse). */
export const melodyLevel = (night) => 0.1 * (1 - night * 0.45);
