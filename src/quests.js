// The chain of goals that leads a new player through the game.
// Pure data + checks against the save state (no rendering code), so it can be unit-tested.

const plotsOwned = (s) => s.plots.filter(Boolean).length;

// Goals are checked against cumulative stats, so anything the player already did counts.
const stat = (k) => (s) => s.stats[k] || 0;
// (texts: q.<id> and q.<id>.tip in src/lang)
export const QUESTS = [
  { id: 'till', check: stat('till'), n: 4, coins: 10 },
  { id: 'plant', check: stat('plant'), n: 4, coins: 10 },
  { id: 'water', check: stat('water'), n: 4, coins: 10 },
  { id: 'harvest', check: stat('harvest'), n: 4, coins: 20 },
  { id: 'sell', check: stat('sell'), n: 1, coins: 25 },
  { id: 'buyseed', check: stat('buyseed'), n: 8, coins: 15 },
  { id: 'apple', check: stat('apple'), n: 1, coins: 15 },
  { id: 'level2', check: (s) => s.level, n: 2, coins: 40 },
  { id: 'chicken', check: stat('buyanimal:chicken'), n: 1, coins: 50 },
  { id: 'eggs', check: stat('collect:egg'), n: 3, coins: 60 },
  { id: 'order', check: stat('order'), n: 1, coins: 80 },
  { id: 'plot2', check: plotsOwned, n: 2, coins: 100 },
  { id: 'can', check: (s) => s.can + 1, n: 2, coins: 100 },
  { id: 'sprinkler', check: stat('sprinkler'), n: 1, coins: 120 },
  { id: 'cow', check: stat('buyanimal:cow'), n: 1, coins: 150 },
  { id: 'pumpkins', check: stat('harvest:pumpkin'), n: 12, coins: 300 },
  { id: 'plots', check: plotsOwned, n: 6, coins: 500 },
  { id: 'statue', check: (s) => (s.statue ? 1 : 0), n: 1, coins: 0 },
];
