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
  { id: 'flour', check: stat('make:flour'), n: 1, coins: 40 },
  { id: 'chicken', check: stat('buyanimal:chicken'), n: 1, coins: 50 },
  { id: 'eggs', check: stat('collect:egg'), n: 3, coins: 60 },
  { id: 'order', check: stat('order'), n: 1, coins: 80 },
  { id: 'rod', check: (s) => (s.rod ? 1 : 0), n: 1, coins: 40 },
  { id: 'fish3', check: stat('fish'), n: 3, coins: 80 },
  { id: 'bread', check: stat('make:bread'), n: 1, coins: 90 },
  { id: 'plot2', check: plotsOwned, n: 2, coins: 100 },
  { id: 'can', check: (s) => s.can + 1, n: 2, coins: 100 },
  { id: 'sprinkler', check: stat('sprinkler'), n: 1, coins: 120 },
  { id: 'cow', check: stat('buyanimal:cow'), n: 1, coins: 150 },
  { id: 'cheese', check: stat('make:cheese'), n: 2, coins: 160 },
  { id: 'orders5', check: stat('order'), n: 5, coins: 200 },
  { id: 'pumpkins', check: stat('harvest:pumpkin'), n: 12, coins: 300 },
  { id: 'pie', check: stat('make:pie'), n: 1, coins: 250 },
  { id: 'sheep', check: stat('buyanimal:sheep'), n: 1, coins: 200 },
  { id: 'cloth', check: stat('make:cloth'), n: 2, coins: 250 },
  { id: 'plots', check: plotsOwned, n: 6, coins: 500 },
  { id: 'oil', check: stat('make:oil'), n: 1, coins: 300 },
  { id: 'statue', check: (s) => (s.statue ? 1 : 0), n: 1, coins: 0 },
];

/** The goal chain as it was in save version 1 (a save stored only an index into this list). */
export const QUEST_IDS_V1 = ['till', 'plant', 'water', 'harvest', 'sell', 'buyseed', 'apple', 'level2', 'chicken', 'eggs', 'order', 'plot2', 'can', 'sprinkler', 'cow', 'pumpkins', 'plots', 'statue'];

/** The first goal that is not done yet, or null when the chain is complete. */
export const currentQuest = (state) => QUESTS.find((q) => !state.qdone.includes(q.id)) || null;
