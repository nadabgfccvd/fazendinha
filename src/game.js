// Game rules: the save state, economy, levels, goals, orders, time and weather.

import { SAVE_KEY, CROPS, CROP_IDS, PRODUCTS, ITEM_IDS, itemInfo, ANIMALS, CAN_TIERS, SPRINKLER, BOOTS, STATUE, LEVEL_XP, MAX_LEVEL, UNLOCKS, CUSTOMERS, DAY_LENGTH, L } from './config.js';
import { G, clamp, damp, rand, pick, fmtNum } from './utils.js';
import { TREE_TIME } from './animals.js';
import { NT } from './farm.js';

const plotsOwned = (s) => s.plots.filter(Boolean).length;

// Goals are checked against cumulative stats, so anything the player already did counts.
const stat = (k) => (s) => s.stats[k] || 0;
export const QUESTS = [
  { text: 'Till 4 tiles of soil', check: stat('till'), n: 4, coins: 10, tip: 'Click a grass tile in your field — or stand next to it and press Space.' },
  { text: 'Plant 4 seeds', check: stat('plant'), n: 4, coins: 10, tip: 'Click tilled soil to plant the seed selected in the hotbar.' },
  { text: 'Water 4 crops', check: stat('water'), n: 4, coins: 10, tip: 'Click a planted tile to water it. Crops only grow in wet soil.' },
  { text: 'Harvest 4 crops', check: stat('harvest'), n: 4, coins: 20, tip: 'Ripe crops sparkle. Click them to harvest.' },
  { text: 'Sell your harvest at the Market', check: stat('sell'), n: 1, coins: 25, tip: 'The striped stall is just north of the field.' },
  { text: 'Buy 8 seeds at the Market', check: stat('buyseed'), n: 8, coins: 15, tip: 'Carrots take longer than wheat but earn more.' },
  { text: 'Shake an apple tree', check: stat('apple'), n: 1, coins: 15, tip: 'The orchard is in the south-west corner of the island.' },
  { text: 'Reach level 2', check: (s) => s.level, n: 2, coins: 40, tip: 'Every harvest earns experience.' },
  { text: 'Buy a chicken', check: stat('buyanimal:chicken'), n: 1, coins: 50, tip: 'Animals are sold at the Market.' },
  { text: 'Collect 3 eggs', check: stat('collect:egg'), n: 3, coins: 60, tip: 'The coop is west of the field. Petting a chicken hurries it up.' },
  { text: 'Deliver a customer order', check: stat('order'), n: 1, coins: 80, tip: 'Open the Orders tab at the Market.' },
  { text: 'Buy a second field plot', check: plotsOwned, n: 2, coins: 100, tip: 'Walk up to one of the FOR SALE signs.' },
  { text: 'Upgrade your watering can', check: (s) => s.can + 1, n: 2, coins: 100, tip: 'The Copper Watering Can unlocks at level 3.' },
  { text: 'Place a sprinkler', check: stat('sprinkler'), n: 1, coins: 120, tip: 'A sprinkler waters the 8 tiles around it — forever.' },
  { text: 'Buy a cow', check: stat('buyanimal:cow'), n: 1, coins: 150, tip: 'Cows unlock at level 4.' },
  { text: 'Harvest 12 pumpkins', check: stat('harvest:pumpkin'), n: 12, coins: 300, tip: 'Pumpkin seeds unlock at level 6.' },
  { text: 'Own all six field plots', check: plotsOwned, n: 6, coins: 500, tip: 'More land, more harvest.' },
  { text: 'Raise the Golden Meadowlark', check: (s) => (s.statue ? 1 : 0), n: 1, coins: 0, tip: 'The ultimate trophy, sold at the Market.' },
];

export class Game {
  constructor() { this.saveT = 0; this.prevHour = 8; this.sleeping = false; this.fireT = 0; this.statueCollider = { x: L.statue.x, z: L.statue.z, r: 1.15 }; }

  fresh() {
    const seeds = {}, inv = {};
    for (const id of CROP_IDS) seeds[id] = 0;
    for (const id of ITEM_IDS) inv[id] = 0;
    seeds.wheat = 8; seeds.carrot = 4;
    const tiles = [];
    for (let i = 0; i < NT; i++) tiles.push({ t: 0, w: 0, c: 0, g: 0, h: 0, s: 0 });
    return {
      v: 1, coins: 40, xp: 0, level: 1, day: 1, time: 8 / 24, water: CAN_TIERS[0].cap, can: 0, boots: false, statue: false, won: false,
      sel: 'wheat', seeds, inv, sprinklers: 0, plots: [true, false, false, false, false, false], tiles,
      animals: [], trees: [TREE_TIME, TREE_TIME, TREE_TIME, TREE_TIME], quest: 0, qn: 0, orders: [], rain: null,
      stats: { harvested: 0, earned: 0, orders: 0 }, played: 0, help: false,
    };
  }
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
      const s = JSON.parse(raw), f = this.fresh();
      if (!s || s.v !== 1 || !Array.isArray(s.tiles) || s.tiles.length !== NT) return null;
      for (const k in f) if (s[k] === undefined) s[k] = f[k];
      for (const k in f.seeds) if (s.seeds[k] === undefined) s.seeds[k] = 0;
      for (const k in f.inv) if (s.inv[k] === undefined) s.inv[k] = 0;
      return s;
    } catch (e) { return null; }
  }
  hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  save() {
    if (!G.state || G.mode === 'title') return false;
    try { G.animals.store(); G.state.px = +G.player.pos.x.toFixed(2); G.state.pz = +G.player.pos.z.toFixed(2); localStorage.setItem(SAVE_KEY, JSON.stringify(G.state)); return true; } catch (e) { return false; }
  }
  wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

  /** Start playing with the given state (fresh or loaded). */
  begin(state) {
    G.state = state; const s = state;
    this.prevHour = s.time * 24; this.sleeping = false; G.rainF = s.rain && s.rain.on ? 1 : 0;
    while (s.orders.length < 3) s.orders.push(this.genOrder());
    G.farm.sync(); G.animals.sync(); G.player.refreshCan();
    const sx = s.px !== undefined && G.nav.free(s.px, s.pz) ? s.px : L.spawn.x, sz = s.px !== undefined && G.nav.free(s.px, s.pz) ? s.pz : L.spawn.z;
    G.player.place(sx, sz, 0);
    this.showStatue(s.statue);
    G.controls.reset(); G.ui.dirty = true; G.ui.refresh(true);
  }
  showStatue(on) {
    G.world.statue.visible = on;
    const k = G.colliders.indexOf(this.statueCollider);
    if (on && k < 0) { G.colliders.push(this.statueCollider); G.world.buildNav(); } else if (!on && k >= 0) { G.colliders.splice(k, 1); G.world.buildNav(); }
  }

  // ── basics ─────────────────────────────────────────────────────────────────
  canCap() { return CAN_TIERS[G.state.can].cap; }
  hour() { return G.state.time * 24; }
  timeLabel() { const h = this.hour(), hh = Math.floor(h), mm = Math.floor(((h - hh) * 60) / 10) * 10; return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; }
  addCoins(n, pos) { const s = G.state; s.coins += n; if (n > 0) s.stats.earned += n; if (pos) G.ui.floatText(pos, `+${fmtNum(n)}`, 'coin'); G.ui.dirty = true; this.checkQuest(); }
  spend(n) {
    const s = G.state;
    if (s.coins < n) { G.ui.toast(`Not enough coins — you need ${fmtNum(n - s.coins)} more`, 'bad'); G.audio.play('error'); return false; }
    s.coins -= n; G.ui.dirty = true; return true;
  }
  addXP(n, pos) {
    const s = G.state; s.xp += n;
    if (pos) G.ui.floatText({ x: pos.x, y: pos.y + 0.45, z: pos.z }, `+${n} xp`, 'xp');
    while (s.level < MAX_LEVEL && s.xp >= LEVEL_XP[s.level + 1]) { s.level++; this.levelUp(); }
    G.ui.dirty = true;
  }
  levelUp() {
    const s = G.state, bonus = 25 * s.level, un = UNLOCKS[s.level];
    s.coins += bonus;
    G.ui.banner(`Level ${s.level}!`, (un ? `Unlocked: ${un.join(' · ')}` : 'Keep growing!') + `  (+${bonus} coins)`);
    G.audio.play('level'); G.player.cheer(1.8);
    const p = G.player.pos; G.fx.confetti(p.x, p.y + 1.6, p.z, 70);
    this.checkQuest();
  }
  addItem(id, n, pos) { const s = G.state; s.inv[id] = (s.inv[id] || 0) + n; s.stats.harvested += n; G.ui.flyIcon(id, pos, n); G.ui.dirty = true; }
  select(id) { const s = G.state; if (s.sel === id) return; s.sel = id; G.audio.play('click'); G.ui.dirty = true; }
  /** When the selected seed runs out, switch to another seed the player still has. */
  autoSelectSeed() {
    const s = G.state;
    if (CROPS[s.sel] && s.seeds[s.sel] > 0) return;
    const next = CROP_IDS.find((id) => s.seeds[id] > 0);
    if (next) s.sel = next; else if (!CROPS[s.sel]) s.sel = 'wheat';
    G.ui.dirty = true;
  }
  refillCan(x, y, z) {
    const s = G.state; s.water = this.canCap();
    G.fx.splash(x, y, z, 16); G.audio.play('splash');
    G.ui.floatText({ x: G.player.pos.x, y: 2.1, z: G.player.pos.z }, 'Watering can full', 'water');
    this.emit('refill'); G.ui.dirty = true;
  }

  // ── market ─────────────────────────────────────────────────────────────────
  openMarket() { G.world.keeperWave = 1.6; G.ui.openMarket(); }
  sellValue() { const s = G.state; let v = 0; for (const id of ITEM_IDS) v += (s.inv[id] || 0) * itemInfo(id).sell; return v; }
  sell(id, n) {
    const s = G.state; n = Math.min(n, s.inv[id] || 0); if (n <= 0) return;
    s.inv[id] -= n; this.addCoins(n * itemInfo(id).sell); G.audio.play('coin'); this.emit('sell', n, id);
  }
  sellAll() {
    const s = G.state; let total = 0, count = 0;
    for (const id of ITEM_IDS) { const n = s.inv[id] || 0; if (n) { total += n * itemInfo(id).sell; count += n; s.inv[id] = 0; } }
    if (!count) return;
    this.addCoins(total); G.audio.play('coin'); G.ui.toast(`Sold ${count} item${count > 1 ? 's' : ''} for ${fmtNum(total)} coins`, 'good'); this.emit('sell', count);
  }
  buySeed(id, n) {
    const s = G.state, info = CROPS[id];
    if (s.level < info.level) return;
    if (!this.spend(info.seed * n)) return;
    s.seeds[id] += n; if (CROPS[s.sel] && s.seeds[s.sel] <= 0) s.sel = id;
    G.audio.play('buy'); this.emit('buyseed', n, id);
  }
  buyAnimal(type) {
    const s = G.state, info = ANIMALS[type], have = G.animals.count(type);
    if (s.level < info.level) return;
    if (have >= info.max) { G.ui.toast(`The ${info.pen === 'coop' ? 'coop' : 'pasture'} is full of ${info.name.toLowerCase()}s`, 'bad'); G.audio.play('error'); return; }
    if (!this.spend(info.cost)) return;
    const rec = { type, v: have, t: info.every * 0.5 }; s.animals.push(rec); G.animals.add(rec, true);
    G.audio.play('buy'); G.ui.toast(`A ${info.name.toLowerCase()} moved into the ${info.pen === 'coop' ? 'chicken coop' : 'pasture'}!`, 'good');
    this.emit('buyanimal', 1, type); this.save();
  }
  buyUpgrade(id) {
    const s = G.state;
    if (id === 'can') {
      const t = CAN_TIERS[s.can + 1]; if (!t || s.level < t.level || !this.spend(t.cost)) return;
      s.can++; s.water = t.cap; G.player.refreshCan(); G.ui.toast(`${t.name} — holds ${t.cap} splashes of water`, 'good');
    } else if (id === 'boots') {
      if (s.boots || s.level < BOOTS.level || !this.spend(BOOTS.cost)) return;
      s.boots = true; G.ui.toast('Swift Boots — you walk 35% faster', 'good');
    } else if (id === 'sprinkler') {
      if (s.level < SPRINKLER.level || !this.spend(SPRINKLER.cost)) return;
      s.sprinklers++; s.sel = 'sprinkler'; G.ui.toast('Sprinkler added to your hotbar — place it on a field tile', 'good');
    } else if (id === 'statue') {
      if (s.statue || s.level < STATUE.level || !this.spend(STATUE.cost)) return;
      s.statue = true; G.audio.play('buy'); this.checkQuest(); this.save(); this.win(); return;
    } else return;
    G.audio.play('buy'); this.checkQuest(); this.save();
  }
  buyPlot(p) {
    const s = G.state; if (s.plots[p]) return;
    if (!this.spend(G.farm.nextPlotCost())) return;
    s.plots[p] = true; G.farm.sync();
    const c = G.farm.plotCenter(p); G.fx.confetti(c.x, 1.2, c.z, 50); G.fx.poof(c.x, 0.6, c.z, 20); G.audio.play('order'); G.player.cheer(1.2);
    G.ui.toast('New field plot unlocked — 16 more tiles!', 'good'); this.checkQuest(); this.save();
  }
  genOrder() {
    const s = G.state, pool = CROP_IDS.filter((id) => CROPS[id].level <= s.level);
    pool.push('apple');
    for (const t in ANIMALS) if (s.animals.some((a) => a.type === t)) pool.push(ANIMALS[t].product);
    const taken = s.orders.map((o) => o.item), free = pool.filter((id) => !taken.includes(id));
    const item = pick(free.length ? free : pool), info = itemInfo(item);
    const qty = clamp(Math.round((26 + s.level * 26 + Math.random() * 30) / info.sell), 2, 14);
    const who = pick(CUSTOMERS.filter((c) => !s.orders.some((o) => o.who === c)));
    return { who, item, qty, coins: Math.ceil((qty * info.sell * 1.75) / 5) * 5, xp: Math.round(qty * info.xp * 0.6) + 4 };
  }
  deliverOrder(i) {
    const s = G.state, o = s.orders[i]; if (!o || (s.inv[o.item] || 0) < o.qty) return;
    s.inv[o.item] -= o.qty; s.stats.orders++;
    s.orders.splice(i, 1); s.orders.splice(i, 0, this.genOrder());
    this.addCoins(o.coins); this.addXP(o.xp);
    G.audio.play('order'); G.ui.toast(`${o.who} is delighted! +${fmtNum(o.coins)} coins · +${o.xp} xp`, 'good'); this.emit('order');
  }

  // ── goals ──────────────────────────────────────────────────────────────────
  /** Record something the player did (cumulative stats drive the goals). */
  emit(ev, n = 1, data) {
    const st = G.state.stats;
    st[ev] = (st[ev] || 0) + n;
    if (data) st[`${ev}:${data}`] = (st[`${ev}:${data}`] || 0) + n;
    this.checkQuest();
  }
  checkQuest() {
    const s = G.state;
    for (let guard = 0; guard < QUESTS.length; guard++) {
      const q = QUESTS[s.quest]; if (!q) return;
      const v = Math.min(q.n, q.check(s));
      if (v !== s.qn) { s.qn = v; G.ui.dirty = true; }
      if (v < q.n) return;
      s.quest++; s.qn = 0; s.coins += q.coins; if (q.coins) s.stats.earned += q.coins;
      G.ui.questDone(q); G.audio.play('quest', 0.2); G.ui.dirty = true;
    }
  }

  // ── sleep, days, weather ───────────────────────────────────────────────────
  canSleep() { const h = this.hour(); return h >= 19 || h < 6; }
  trySleep() {
    if (this.sleeping) return;
    if (!this.canSleep()) { G.ui.toast('Not sleepy yet — come back after 7 PM', 'info'); return; }
    const s = G.state; this.sleeping = true; G.mode = 'sleep'; G.audio.play('sleep');
    G.ui.fade(true, () => {
      s.time = 6.5 / 24; this.prevHour = 6.5; this.newDay();
      G.farm.boost(30); for (const a of s.animals) a.t = Math.min(ANIMALS[a.type].every, a.t + 30);
      s.trees = s.trees.map((t) => Math.min(TREE_TIME, t + 30)); s.water = this.canCap();
      G.player.place(L.house.x, L.house.z + 4.6, 0);
      setTimeout(() => { G.ui.fade(false); G.mode = 'play'; this.sleeping = false; G.audio.play('morning'); G.ui.dirty = true; }, 900);
    });
  }
  newDay() {
    const s = G.state; s.day++;
    s.rain = s.day === 2 || Math.random() < 0.3 ? { at: rand(0.36, 0.6), left: rand(40, 62), on: false, done: false } : null;
    G.ui.banner(`Day ${s.day}`, s.rain ? 'Clouds are gathering — rain is on the way' : 'A bright new morning on the farm');
    G.ui.dirty = true; this.save();
  }
  win() {
    const s = G.state; s.won = true;
    this.showStatue(true); this.fireT = 16; G.cam.shake = 1; G.player.cheer(3);
    const p = L.statue; G.cam.focus = { x: p.x, y: 2.2, z: p.z };   // look at the statue until the credits are closed
    G.fx.confetti(p.x, 3, p.z, 120); G.fx.poof(p.x, 1.5, p.z, 30, 0xffe58a); G.audio.play('win');
    setTimeout(() => G.ui.credits(), 4200);
  }

  update(dt) {
    const s = G.state; s.played += dt;
    const h0 = this.hour(), night = h0 >= 21 || h0 < 5;
    s.time += (dt / DAY_LENGTH) * (night ? 3 : 1); if (s.time >= 1) s.time -= 1;
    const h = this.hour();
    if (this.prevHour < 6 && h >= 6) this.newDay();
    this.prevHour = h;
    const r = s.rain;
    if (r && !r.done) {
      if (!r.on && s.time >= r.at && h < 20) { r.on = true; G.ui.toast('It is raining — every crop gets watered for free', 'info', 4); }
      if (r.on) { r.left -= dt; if (r.left <= 0) { r.on = false; r.done = true; G.sky.showRainbow(55); G.ui.toast('The rain has passed. Look — a rainbow!', 'good', 4); } }
    }
    G.rainF = damp(G.rainF || 0, r && r.on ? 1 : 0, 0.9, dt);
    if (this.fireT > 0) {
      const before = Math.floor(this.fireT / 0.45); this.fireT -= dt;
      if (Math.floor(this.fireT / 0.45) !== before) {
        const b = G.cam.basis(), c = G.cam.target, side = rand(-9, 9), depth = rand(1, 10);   // always inside the current view
        G.fx.firework(c.x + b.rx * side + b.fx * depth, rand(4, 8.5), c.z + b.rz * side + b.fz * depth, pick([0xff5a7a, 0xffd23f, 0x62d96b, 0x4cb6ff, 0xc79bff, 0xff9a3c]));
        G.audio.play('firework', 0.2);
      }
    }
    this.saveT += dt; if (this.saveT > 20) { this.saveT = 0; this.save(); }
  }
}
