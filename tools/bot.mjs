// A bot that plays the whole game the way a person would — walking, queueing field work,
// visiting the market and the workshops — to check that the goal chain can be finished and
// to measure the pacing.
//   node tools/bot.mjs [maxGameMinutes=90] [--quiet] [--human]
// --human adds the pauses a person makes (looking around, reading the shop), for a realistic time estimate.
// Prints when each goal was completed (minutes of play) and a summary. Exit code 1 if it gets stuck.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const maxMin = +(process.argv[2] || 90), quiet = process.argv.includes('--quiet'), human = process.argv.includes('--human');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { window.__LOCKQ = true; });
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });

await page.evaluate((human) => {
  const F = window.__farm, G = F.G, C = F.config, game = G.game, farm = G.farm, ctl = G.controls;
  const B = (window.__bot = { stuck: 0, goals: [], levels: [], sleeps: 0, idle: 0, lastKey: '', keyT: 0, done: false, visits: 0, pause: 0, human });
  const think = (sec) => { if (B.human) B.pause = Math.max(B.pause, sec * (0.7 + Math.random() * 0.6)); };
  const s = () => G.state, inv = (id) => s().inv[id] || 0;
  const find = (id) => G.interactables.find((x) => x.id === id && !x.off);
  const go = (it, key) => { if (!it) return false; ctl.tasks = [{ kind: 'it', it }]; B.want = key; return true; };
  const rate = (id) => (C.CROPS[id].best === G.season ? C.SEASON_GROWTH.best : G.season === 'winter' && !C.CROPS[id].hardy ? C.SEASON_GROWTH.winter : 1);
  const questId = () => { const q = game.quest(); return q ? q.id : null; };

  // what to keep for the workshops instead of selling it
  function keepMap() {
    const st = s(), k = {}, lv = st.level, q = questId();
    if (lv >= 2) k.wheat = q === 'flour' || q === 'bread' ? 4 : 2;
    if (lv >= 3) { k.flour = 2; k.egg = 3; k.carrot = 2; k.corn = 2; k.tomato = 3; k.strawberry = 3; k.apple = 4; if (lv >= 6) k.pumpkin = 1; }
    if (lv >= 4) { k.milk = 3; k.wool = 2; }
    if (lv >= 7) k.sunflower = 1;
    for (const o of st.orders) if (wanted(o)) k[o.item] = Math.max(k[o.item] || 0, o.qty);   // save up for the orders worth filling
    return k;
  }
  // orders the bot works towards: things it grows or makes anyway (no fishing trips, no orchard runs)
  // (it never plants the regrowing crops, so tomato and strawberry — and what is made from them — are out too)
  const AVOID = new Set(['apple', 'juice', 'tomato', 'ketchup', 'strawberry', 'jam']);
  const wanted = (o) => !C.FISH[o.item] && !AVOID.has(o.item) && game.canProduce(o.item);
  function marketVisit() {
    const st = s(); B.visits++;
    for (let i = 0; i < st.orders.length; i++) if (inv(st.orders[i].item) >= st.orders[i].qty) game.deliverOrder(i);
    for (let i = 0; i < st.orders.length; i++) if (!wanted(st.orders[i]) && inv(st.orders[i].item) < st.orders[i].qty) { game.swapOrder(i); break; }
    const keep = keepMap();
    for (const id of C.ITEM_IDS) { const n = inv(id) - (keep[id] || 0); if (n > 0) game.sell(id, n); }
    const q = questId(), lv = st.level, count = (t) => st.animals.filter((a) => a.type === t).length;
    const buyA = (t, max) => { if (lv >= C.ANIMALS[t].level && count(t) < max && st.coins >= C.ANIMALS[t].cost + 30) game.buyAnimal(t); };
    if (q === 'statue' && st.coins >= C.STATUE.cost) { game.buyUpgrade('statue'); return; }
    if (q === 'chicken') buyA('chicken', 1);
    if (q === 'cow') buyA('cow', 1);
    if (q === 'sheep') buyA('sheep', 1);
    if (!st.rod && lv >= C.ROD.level && st.coins >= C.ROD.cost + (q === 'rod' ? 0 : 150)) game.buyUpgrade('rod');
    if ((q === 'can' || st.coins > 600) && C.CAN_TIERS[st.can + 1] && lv >= C.CAN_TIERS[st.can + 1].level && st.coins >= C.CAN_TIERS[st.can + 1].cost + 40) game.buyUpgrade('can');
    if (q === 'sprinkler' && lv >= C.SPRINKLER.level && st.sprinklers === 0 && st.coins >= C.SPRINKLER.cost + 20) game.buyUpgrade('sprinkler');
    const saving = q === 'plot2' || q === 'plots' || q === 'statue';
    if (!saving || st.coins > 1500) {
      buyA('chicken', 4); buyA('cow', 3); buyA('sheep', 2);
      if (!st.boots && lv >= C.BOOTS.level && st.coins >= C.BOOTS.cost + 150) game.buyUpgrade('boots');
      const placed = st.tiles.filter((T) => T.s).length;
      if (lv >= C.SPRINKLER.level && placed + st.sprinklers < 6 && st.coins >= C.SPRINKLER.cost + 250) game.buyUpgrade('sprinkler');
      const up = C.SLOT_UPGRADES[st.slots]; if (up && lv >= up.level && st.coins >= up.cost + 400) game.buyUpgrade('slots');
    }
    // seeds: enough of the most profitable crop to fill the free tiles
    const free = st.tiles.filter((T, i) => farm.owned(i) && !T.c && !T.s).length;
    const have = C.CROP_IDS.reduce((a, id) => a + st.seeds[id], 0);
    let need = Math.max(0, free - have);
    const score = (id) => { const c = C.CROPS[id]; return ((c.regrow ? c.sell * 3 : c.sell) - c.seed) / ((c.regrow ? c.grow + 2 * c.regrow : c.grow) / rate(id)); };
    const cost = (id) => game.seedCost(id);
    // (the bot never digs crops up, so it sticks to crops that leave the tile free after the harvest)
    const open = C.CROP_IDS.filter((id) => C.CROPS[id].level <= lv && !C.CROPS[id].regrow).sort((a, b) => score(b) - score(a));
    // the current goal's crop is bought no matter what is already in the bag
    const questCrop = { pumpkins: ['pumpkin', 12], pie: ['pumpkin', 2], oil: ['sunflower', 3] }[q];
    if (questCrop && lv >= C.CROPS[questCrop[0]].level) {
      const [id, want] = questCrop, planted = st.tiles.filter((T) => T.c === id).length;
      const n = Math.min(want - planted - st.seeds[id] - inv(id), Math.floor(st.coins / C.CROPS[id].seed));
      if (n > 0) game.buySeed(id, n);
    }
    if (lv >= 2 && st.seeds.wheat < 4 && inv('wheat') < 4) game.buySeed('wheat', Math.min(4, Math.floor(st.coins / C.CROPS.wheat.seed)));
    const reserve = saving ? 0 : 0;
    for (const id of open) { const n = Math.min(need, Math.floor((st.coins - reserve) / cost(id))); if (n > 0) { game.buySeed(id, n); need -= n; } if (need <= 0) break; }
    if (q === 'buyseed') { const n = Math.min(8, Math.floor(st.coins / C.CROPS.wheat.seed)); if (n > 0) game.buySeed('wheat', n); }
  }
  /** The recipes the bot would start right now in a workshop (most valuable first, as many as there are free slots). */
  function plan(id) {
    if (!game.shopOpen(id)) return [];
    const st = s(), order = { mill: ['oil', 'flour'], kitchen: ['pie', 'cake', 'bread', 'jam', 'popcorn', 'ketchup', 'juice'], barn: ['cloth', 'cheese', 'mayo'] }[id];
    const have = { ...st.inv }, out = [], q = questId();
    let free = game.shopSlots() - st.shops[id].length, flour = inv('flour') + st.shops.mill.filter((j) => j.r === 'flour').length;
    // the current goal's recipe comes before everything, even before what the orders are waiting for
    const goal = C.RECIPES[q] && C.RECIPES[q].at === id ? C.RECIPES[q] : null;
    if (goal && free > 0 && Object.keys(goal.in).every((k) => (have[k] || 0) >= goal.in[k])) { for (const k in goal.in) have[k] -= goal.in[k]; out.push(q); free--; }
    // what an order is waiting for is not an ingredient — unless the current goal's recipe (or what goes into it) needs it
    const prio = new Set(), chain = (r) => { const rec = C.RECIPES[r]; if (rec) for (const k in rec.in) { prio.add(k); chain(k); } };
    chain(q);
    for (const o of st.orders) if (wanted(o) && !prio.has(o.item)) have[o.item] = Math.max(0, (have[o.item] || 0) - o.qty);
    for (const r of order) {
      const rec = C.RECIPES[r];
      while (free > 0 && Object.keys(rec.in).every((k) => (have[k] || 0) >= rec.in[k])) {
        if (r === 'flour') { if (flour >= 3) break; flour++; }
        for (const k in rec.in) have[k] -= rec.in[k];
        out.push(r); free--;
      }
    }
    return out;
  }
  function shopVisit(id) { for (const r of plan(id)) game.make(r); }
  const sellable = () => { const keep = keepMap(); let v = 0; for (const id of C.ITEM_IDS) v += Math.max(0, inv(id) - (keep[id] || 0)) * C.itemInfo(id).sell; return v; };

  function fieldWork() {
    const st = s(), p = G.player.pos, acts = [];
    // pick a seed to plant
    const seeds = C.CROP_IDS.filter((id) => st.seeds[id] > 0);
    // wheat first while the mill needs it (flour is the base of bread, cake and pie), otherwise the best seed in the bag
    const needWheat = st.level >= 2 && st.seeds.wheat > 0 && inv('wheat') + inv('flour') * 2 < 6;
    const questSeed = { pumpkins: 'pumpkin', pie: 'pumpkin', oil: 'sunflower' }[questId()];
    if (questSeed && st.seeds[questSeed] > 0) { if (st.sel !== questSeed) game.select(questSeed); }
    else if (needWheat) { if (st.sel !== 'wheat') game.select('wheat'); }
    else if (seeds.length && (st.sel === 'wheat' || !(C.CROPS[st.sel] && st.seeds[st.sel] > 0))) game.select(seeds[seeds.length - 1]);
    let seedLeft = seeds.reduce((a, id) => a + st.seeds[id], 0);
    const selSeeds = C.CROPS[st.sel] ? st.seeds[st.sel] : 0; let plantLeft = selSeeds;
    let tilled = st.tiles.filter((T, i) => farm.owned(i) && T.t && !T.c && !T.s).length;
    for (let i = 0; i < st.tiles.length; i++) {
      if (!farm.owned(i)) continue;
      const T = st.tiles[i], a = farm.actionFor(i); if (!a.kind) continue;
      if (a.kind === 'till') { if (tilled >= seedLeft) continue; tilled++; }
      if (a.kind === 'plant') { if (plantLeft <= 0) continue; plantLeft--; }
      if (a.kind === 'water' && st.water <= 0) continue;
      acts.push({ i, kind: a.kind, d: Math.hypot(farm.cx[i] - p.x, farm.cz[i] - p.z), T });
    }
    const pri = { harvest: 0, water: 1, plant: 2, till: 3 };
    acts.sort((a, b) => pri[a.kind] - pri[b.kind] || a.d - b.d);
    return acts;
  }

  B.tick = () => {
    const st = s();
    // book-keeping
    if (st.qdone.length !== B.goals.length) for (let k = B.goals.length; k < st.qdone.length; k++) B.goals.push([st.qdone[k], +(st.played / 60).toFixed(1), st.level, st.day]);
    if (st.level !== (B.levels.length ? B.levels[B.levels.length - 1][0] : 1)) B.levels.push([st.level, +(st.played / 60).toFixed(1)]);
    if (st.statue) { B.done = true; if (G.ui.modal) G.ui.closeModal(); return; }
    if (G.mode === 'sleep') return;
    if (G.mode === 'fish') {   // play the fishing mini-game until three fish are in the bag
      const f = G.fishing;
      if (B.fishGoal === undefined) B.fishGoal = (st.stats.fish || 0) + 3;
      if ((st.stats.fish || 0) >= B.fishGoal || game.hour() >= 20) { B.fishGoal = undefined; f.end(); return; }
      if (f.state === 'bite') { if (!B.human || f.T > 0.3) f.press(true); }
      else if (f.state === 'reel') f.press(f.fx > f.zone.x + f.zone.v * 0.12);
      return;
    }
    // open sheets
    if (B.pause > 0) { B.pause -= 1 / 20; return; }
    if (G.ui.modal === 'market') { if (!B.inSheet) { B.inSheet = true; think(7); return; } B.inSheet = false; marketVisit(); if (G.ui.modal) G.ui.closeModal(); think(1.5); return; }
    if (G.ui.modal === 'shop') {
      if (!B.inSheet) { B.inSheet = true; think(3.5); return; } B.inSheet = false;
      const id = G.ui.shop; shopVisit(id);
      const sleepy = id === 'kitchen' && game.canSleep() && B.want === 'sleep';
      G.ui.closeModal(); if (sleepy) { game.trySleep(); B.sleeps++; }
      return;
    }
    if (G.ui.modal) { G.ui.closeModal(); return; }
    if (G.mode !== 'play') return;
    // stuck detection: the same task for too long
    const key = ctl.tasks.length ? ctl.tasks[0].kind + (ctl.tasks[0].i ?? (ctl.tasks[0].it ? ctl.tasks[0].it.id : '')) : '';
    if (key && key === B.lastKey) { B.keyT += 1 / 20; if (B.keyT > 45) { B.stuck++; ctl.tasks = []; B.keyT = 0; } } else { B.lastKey = key; B.keyT = 0; }
    if (ctl.tasks.length || G.player.busy) { B.wasBusy = true; return; }
    if (B.wasBusy) { B.wasBusy = false; think(1.3); return; }   // a person looks around before the next errand

    const h = game.hour(), q = questId();
    // bed time
    if (h >= 20 || h < 5) { if (game.shopOpen('kitchen')) go(find('house'), 'sleep'); else if (go(find('house'), 'sleep')) B.sleeps += 0; return; }
    if (q === 'fish3' && st.rod) { go(find('fish_sea'), 'fish'); return; }
    if (q === 'apple') { const i = st.trees.findIndex((v) => v >= C.TREE_TIME); if (i >= 0) { go(find('tree' + i), 'tree'); return; } }
    // spend and sell first: a new plot or a trip to the market beats the daily chores
    const nextPlot = st.plots.findIndex((v) => !v);
    if (nextPlot >= 0 && st.coins >= farm.nextPlotCost() + (st.level < 3 ? 20 : 60)) { go(find('plot' + nextPlot), 'plot'); return; }
    const noSeeds = C.CROP_IDS.every((id) => st.seeds[id] === 0), growing = st.tiles.some((T) => T.c);
    const ordersReady = st.orders.some((o) => inv(o.item) >= o.qty);
    const worth = sellable();
    const marketNow = worth >= 60 + st.level * 45 || ordersReady || (noSeeds && (worth > 0 || st.coins >= 4)) || (q === 'statue' && st.coins + worth >= C.STATUE.cost) || (q === 'sell' && worth > 0) || (q === 'buyseed' && st.coins >= 32)
      || (q === 'rod' && st.coins + worth >= C.ROD.cost) || (q === 'sheep' && st.level >= 6 && st.coins + worth >= 740) || (q === 'orders5' && ordersReady)
      || (q === 'chicken' && st.coins + worth >= 150) || (q === 'cow' && st.coins + worth >= 480) || (q === 'can' && st.level >= 3 && st.coins + worth >= 260) || (q === 'sprinkler' && st.level >= 4 && st.sprinklers === 0 && st.coins + worth >= 200);
    if (marketNow && !(B.lastMarket !== undefined && st.played - B.lastMarket < 25)) { B.lastMarket = st.played; go(find('market'), 'market'); return; }
    // the current goal's workshop comes first; otherwise each workshop gets a visit now and then
    B.shopAt = B.shopAt || {};
    const visitShop = (id) => { B.shopAt[id] = st.played; go(find(id === 'kitchen' ? 'house' : id), 'shop'); };
    const questShop = { flour: 'mill', bread: 'kitchen', cheese: 'barn', pie: 'kitchen', cloth: 'barn', oil: 'mill' }[q];
    if (questShop && (game.shopReady(questShop) || plan(questShop).includes(q))) { visitShop(questShop); return; }
    if (q === 'bread' && inv('flour') < 1 && !st.shops.mill.some((j) => j.r === 'flour') && plan('mill').includes('flour')) { visitShop('mill'); return; }
    for (const id of C.WORKSHOP_IDS) if ((game.shopReady(id) || plan(id).length) && st.played - (B.shopAt[id] ?? -99) > 40) { visitShop(id); return; }
    // things that are ready
    const acts = fieldWork();
    const harvests = acts.filter((a) => a.kind === 'harvest');
    if (harvests.length) { for (const a of harvests.slice(0, B.human ? 8 : 16)) ctl.queueTile(a.i, false); return; }
    for (const e of G.animals.list) if (e.rec.t >= C.ANIMALS[e.type].every) { go(e.it, 'animal'); return; }
    if (st.water <= 0 && st.tiles.some((T, i) => farm.owned(i) && T.c && T.w <= 0 && T.g < C.CROPS[T.c].grow)) { go(find('well'), 'well'); return; }
    if (st.sprinklers > 0) {
      // drop sprinklers on a 3×3 pattern inside owned plots
      for (let i = 0; i < st.tiles.length; i++) {
        const c = i % C.FIELD.cols, r = (i / C.FIELD.cols) | 0;
        if (c % 3 === 1 && r % 3 === 1 && farm.owned(i) && !st.tiles[i].s && !st.tiles[i].c) { game.select('sprinkler'); ctl.queueTile(i, false); return; }
      }
    }
    if (acts.length) { for (const a of acts.slice(0, B.human ? 6 : 14)) ctl.queueTile(a.i, false); return; }
    // then the orchard
    const tree = st.trees.findIndex((v) => v >= C.TREE_TIME);
    if (tree >= 0) { go(find('tree' + tree), 'tree'); return; }
    if (!growing && noSeeds && worth === 0) B.idle++;
  };
  B.run = async (seconds) => {
    const end = s().played + seconds;
    while (s().played < end && !B.done) {
      if (G.mode === 'sleep') { await new Promise((r) => setTimeout(r, 60)); continue; }
      for (let k = 0; k < 400 && !B.done && G.mode !== 'sleep'; k++) { B.tick(); F.step(1 / 20); }
      await new Promise((r) => setTimeout(r, 0));
    }
    const st = s();
    return { played: +(st.played / 60).toFixed(1), day: st.day, level: st.level, coins: st.coins, goals: st.qdone.length, quest: game.quest() ? game.quest().id : null, stuck: B.stuck, sleeps: B.sleeps, done: B.done, earned: st.stats.earned, visits: B.visits };
  };
  // start a fresh game
  G.state.help = true; F.startPlay(); for (let i = 0; i < 20; i++) F.step(1 / 20);
}, human);

const t0 = Date.now();
let last = null;
for (let m = 0; m < maxMin; m += 5) {
  last = await page.evaluate(() => window.__bot.run(300));
  if (!quiet) console.log(`  ${String(last.played).padStart(5)} min · day ${last.day} · level ${last.level} · ${String(last.coins).padStart(6)} coins · ${String(last.earned).padStart(6)} earned · goal ${last.goals + 1} (${last.quest || 'all done'}) · stuck ${last.stuck}`);
  if (last.done) break;
}
const info = await page.evaluate(() => ({ goals: window.__bot.goals, levels: window.__bot.levels, total: window.__farm.quests.length, stats: window.__farm.G.state.stats }));
console.log('\nGoal                 done at   level  day');
for (const [id, min, lv, day] of info.goals) console.log(`  ${id.padEnd(18)} ${String(min).padStart(6)} m   ${String(lv).padStart(3)}  ${String(day).padStart(3)}`);
console.log(`\nlevels: ${info.levels.map(([l, m]) => `${l}@${m}m`).join('  ')}`);
console.log(`made: ${Object.keys(info.stats).filter((k) => k.startsWith('make:')).map((k) => `${k.slice(5)}×${info.stats[k]}`).join(' ') || '—'}`);
console.log(`\n${last.done ? 'FINISHED' : 'NOT FINISHED'}: ${last.goals}/${info.total} goals in ${last.played} min of play (${last.day} days, level ${last.level}), ${last.stuck} stuck, ${errors.length} page errors, ${((Date.now() - t0) / 1000).toFixed(0)} s real time`);
for (const e of [...new Set(errors)].slice(0, 5)) console.log('  page error: ' + e);
if (!last.done) console.log('where it stopped: ' + JSON.stringify(await page.evaluate(() => { const s = window.__farm.G.state, pick = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v)); return { goal: window.__farm.G.game.quest().id, inv: pick(s.inv), seeds: pick(s.seeds), shops: s.shops, orders: s.orders.map((o) => `${o.qty} ${o.item}`), coins: s.coins, season: window.__farm.G.season, planted: pick(s.tiles.reduce((a, T) => { if (T.c) a[T.c] = (a[T.c] || 0) + 1; return a; }, {})) }; })));
await browser.close();
process.exit(last.done && !errors.length ? 0 : 1);
