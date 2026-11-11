// A lively mid-game farm for screenshots: every plot owned, every crop at several stages, animals, sprinklers.
const s = G.game.fresh(), C = F.config.CROPS, ids = Object.keys(C);
s.plots = [true, true, true, true, true, true];
s.level = 8; s.xp = 1500; s.coins = 2345; s.can = 2; s.water = 48; s.boots = true; s.help = true; s.qdone = F.quests.slice(0, 17).map((q) => q.id); s.day = 5;
for (let i = 0; i < s.tiles.length; i++) {
  const T = s.tiles[i], id = ids[((i / 12) | 0) % ids.length];
  T.t = 1; T.w = 60; T.c = id; T.g = C[id].grow * [0.1, 0.4, 0.8, 1][(i % 12) % 4];
}
s.tiles[30].c = 0; s.tiles[30].s = 1; s.tiles[41].c = 0; s.tiles[41].s = 1;
s.animals = [{ type: 'chicken', v: 0, t: 40 }, { type: 'chicken', v: 1, t: 10 }, { type: 'chicken', v: 2, t: 22 }, { type: 'cow', v: 0, t: 70 }, { type: 'cow', v: 1, t: 20 }, { type: 'sheep', v: 0, t: 100 }, { type: 'sheep', v: 1, t: 30 }];
for (const id of ids) { s.seeds[id] = 9; s.inv[id] = 5; }
s.inv.egg = 6; s.inv.milk = 2; s.inv.wool = 1; s.inv.apple = 7; s.inv.flour = 2;
s.shops.kitchen = [{ r: 'bread', t: 14 }, { r: 'jam', t: 0 }]; s.shops.mill = [{ r: 'flour', t: 0 }];
G.game.begin(s);
if (G.mode === 'title') F.startPlay();
for (let i = 0; i < 90; i++) F.step(1 / 30);
