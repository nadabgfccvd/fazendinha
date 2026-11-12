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

/**
 * The weather "radio": a short Morse-like signature for today's forecast, played when the farmer wakes
 * up (and by pressing the clock). Pure data, so it can be tested without a sound card.
 * Returns a list of { f, dur, gap } — frequency in Hz, length and silence after it, in seconds.
 */
const f = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function weatherSignature(weather) {
  const notes = { clear: [72, 76, 79], rain: [69, 72, 69], storm: [64, 68, 62], snow: [76, 79, 84] }[weather] || [72, 76, 79];   // unknown → clear
  return notes.map((n, i) => ({ f: f(n + (i === 2 ? 12 : 0)), dur: weather === 'storm' ? 0.09 : 0.16, gap: i === 2 ? 0.2 : 0.05 }));
}
