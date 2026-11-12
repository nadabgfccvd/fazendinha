// Game rules: the save state, economy, levels, goals, orders, time and weather.

import { SAVE_SLOTS, saveKey, CROPS, CROP_IDS, PRODUCTS, ITEM_IDS, itemInfo, ANIMALS, CAN_TIERS, SPRINKLER, BOOTS, STATUE, LEVEL_XP, MAX_LEVEL, UNLOCKS, CUSTOMERS, DAY_LENGTH, L, GOODS, GOOD_IDS, RECIPES, WORKSHOPS, WORKSHOP_IDS, SHOP_SLOTS, SLOT_UPGRADES, TREE_TIME, ROD, FISH, ORDER_SWAP_WAIT, DEFAULT_LOOK, FARM_NAME_MAX, TITLE, FISH_IDS, FRAMES, LIGHTHOUSE, BEACH_DAILY, HAND, BIRTHDAY } from './config.js';
import { G, clamp, damp, rand, pick } from './utils.js';
import { prefs, setPref } from './prefs.js';
import { t, fmtNum, fmtClock, itemName } from './i18n.js';
import { NT } from './farm.js';
import { QUESTS, QUEST_IDS_V1, currentQuest } from './quests.js';
import { seasonOf, rollWeather, festivalOf, sellBonus, seedBonus } from './seasons.js';
import { landingFor } from './transit-rules.js';
import { WOODCUT } from './config.js';
import { newlyEarned } from './achievements.js';

// customer names used by saves from before the game was translated
const OLD_WHO = { 'Granny Mabel': 'mabel', 'Chef Otto': 'otto', 'Captain Finn': 'finn', 'Miss Clover': 'clover', 'Baker Bo': 'bo', 'Old Pete': 'pete', 'Dr. Juniper': 'juniper', 'Little Wren': 'wren', 'Mayor Plum': 'plum', 'Farmer Hazel': 'hazel' };

export class Game {
  constructor() { this.saveState = { ok: true, at: 0, tries: 0 }; this.saveT = 0; this.prevHour = 8; this.sleeping = false; this.fireT = 0; this.boltT = 3; this.thunderT = 0; this.statueCollider = { x: L.statue.x, z: L.statue.z, r: 1.15 }; }

  fresh() {
    const seeds = {}, inv = {};
    for (const id of CROP_IDS) seeds[id] = 0;
    for (const id of ITEM_IDS) inv[id] = 0;
    seeds.wheat = 8; seeds.carrot = 4;
    const tiles = [];
    for (let i = 0; i < NT; i++) tiles.push({ t: 0, w: 0, c: 0, g: 0, h: 0, s: 0 });
    return {
      v: 2, coins: 40, xp: 0, level: 1, day: 1, time: 8 / 24, water: CAN_TIERS[0].cap, can: 0, boots: false, statue: false, won: false,
      sel: 'wheat', seeds, inv, sprinklers: 0, plots: [true, false, false, false, false, false], tiles,
      animals: [], trees: [TREE_TIME, TREE_TIME, TREE_TIME, TREE_TIME], qdone: [], qn: 0, orders: [], rain: null,
      shops: { mill: [], kitchen: [], barn: [] }, slots: 0, rod: false, fish: {}, ach: [], look: { ...DEFAULT_LOOK }, farm: '',
      dogDay: 0, forecast: undefined, mark: { earned: 0, harvest: 0, order: 0 }, frames: false, lighthouse: false, decor: [], beach: [], hand: false, transit: [], woodcut: 0, logs: 0, community: { given: 0 }, communityStage: 0, derbyBest: 0, derbyPlace: 9, derbyPlays: 0,
      stats: { harvested: 0, earned: 0, orders: 0 }, played: 0, help: false,
    };
  }
  /** Validate a parsed save and fill in anything newer versions added. Returns null when it is not a save. */
  adopt(s) {
    const f = this.fresh();
    if (!s || typeof s !== 'object' || (s.v !== 1 && s.v !== 2) || !Array.isArray(s.tiles) || s.tiles.length !== NT || !s.seeds || !s.inv || !Array.isArray(s.plots)) return null;
    const hadMark = !!s.mark;
    if (s.v === 1) { s.qdone = QUEST_IDS_V1.slice(0, s.quest | 0); delete s.quest; s.v = 2; }   // v1 stored an index into the old goal list
    for (const k in f) if (s[k] === undefined) s[k] = f[k];
    for (const id of WORKSHOP_IDS) if (!Array.isArray(s.shops[id])) s.shops[id] = [];
    if (!Array.isArray(s.decor)) s.decor = [];
    if (!Array.isArray(s.beach)) s.beach = [];
    if (!Array.isArray(s.transit)) s.transit = [];
    if (!s.community || typeof s.community !== 'object') s.community = { given: 0 };
    if (typeof s.communityStage !== 'number') s.communityStage = 0;
    for (const k in f.seeds) if (s.seeds[k] === undefined) s.seeds[k] = 0;
    for (const k in f.inv) if (s.inv[k] === undefined) s.inv[k] = 0;
    for (const o of s.orders) { if (OLD_WHO[o.who]) o.who = OLD_WHO[o.who]; else if (!CUSTOMERS.includes(o.who)) o.who = CUSTOMERS[0]; }
    if (!hadMark) s.mark = { earned: s.stats.earned || 0, harvest: s.stats.harvest || 0, order: s.stats.order || 0 };   // "yesterday" starts now
    return s;
  }
  /** Whichever slot is active. Slot 1 uses the original key, so old saves stay put. */
  slot() { return Math.max(0, Math.min(SAVE_SLOTS - 1, prefs.slot | 0)); }
  key(slot = this.slot()) { return saveKey(slot); }
  load() {
    try { const raw = localStorage.getItem(this.key()); return raw ? this.adopt(JSON.parse(raw)) : null; } catch (e) { return null; }
  }
  hasSave() { try { return !!localStorage.getItem(this.key()); } catch (e) { return false; } }
  /** A short description of each slot for the title screen, without booting it. */
  slotInfo(i) {
    try {
      const raw = localStorage.getItem(saveKey(i)); if (!raw) return null;
      const s = JSON.parse(raw);
      return { farm: s.farm ? t('farm.named', { name: s.farm }) : TITLE, day: s.day | 0, level: s.level | 0 };
    } catch (e) { return null; }
  }
  /** Choose a slot on the title screen and load (or start) that farm. */
  selectSlot(i) {
    setPref('slot', i); this.begin(this.load() || this.fresh()); return this.hasSave();
  }
  /** The whole game state as a JSON string. */
  snapshot() {
    if (G.mode !== 'title') { G.animals.store(); G.state.px = +G.player.pos.x.toFixed(2); G.state.pz = +G.player.pos.z.toFixed(2); }
    return JSON.stringify(G.state);
  }
  /**
   * Write the farm to its slot. Returns true when the browser kept it. A failed write is remembered
   * (the next attempt is automatic) and only reported once, so a broken storage cannot spam the HUD.
   */
  save() {
    if (!G.state || G.mode === 'title') return false;
    const raw = this.snapshot();
    try {
      localStorage.setItem(this.key(), raw);
      const back = localStorage.getItem(this.key());
      if (!back || back.length < raw.length * 0.9) throw new Error('short write');   // quotas sometimes truncate
      this.saveState = { ok: true, at: Date.now(), tries: 0, size: raw.length };
      return true;
    } catch (e) {
      const first = !this.saveState || this.saveState.ok !== false;
      this.saveState = { ok: false, at: this.saveState ? this.saveState.at : 0, tries: (this.saveState ? this.saveState.tries : 0) + 1, size: raw.length, error: String(e && e.message || e).slice(0, 80) };
      if (first && G.ui && G.ui.toast) G.ui.toast(t('save.failed'), 'bad', 9);
      return false;
    }
  }
  /** "just now" / "4 minutes ago" for the last successful save. */
  savedAgo(now = Date.now()) {
    const st = this.saveState; if (!st || !st.at) return null;
    const s = Math.round((now - st.at) / 1000);
    if (s < 5) return 'now'; if (s < 90) return Math.round(s) + 's'; if (s < 5400) return Math.round(s / 60) + 'm';
    return Math.round(s / 3600) + 'h';
  }
  /** A copy-and-paste save code (works even where the browser refuses to store anything). */
  exportCode() { return 'MLF1.' + btoa(unescape(encodeURIComponent(this.snapshot()))); }
  importCode(text) {
    try {
      let raw = String(text).trim();
      if (raw.startsWith('MLF1.')) raw = decodeURIComponent(escape(atob(raw.slice(5).replace(/\s+/g, ''))));
      const s = this.adopt(JSON.parse(raw)); if (!s) return false;
      this.begin(s);
      try { localStorage.setItem(this.key(), JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
      return true;
    } catch (e) { return false; }
  }
  wipe() { try { localStorage.removeItem(this.key()); } catch (e) { /* ignore */ } }

  /** Start playing with the given state (fresh or loaded). */
  begin(state) {
    G.state = state; const s = state;
    this.prevHour = s.time * 24; this.sleeping = false;
    const wet = s.rain && s.rain.on, snowing = wet && s.rain.kind === 'snow'; G.rainF = wet && !snowing ? 1 : 0; G.snowF = snowing ? 1 : 0;
    this.setSeason(seasonOf(s.day), true);
    while (s.orders.length < 3) s.orders.push(this.genOrder());
    G.farm.sync(); G.animals.sync(); G.visitors.sync(); G.player.setLook(s.look); G.player.refreshCan(); G.world.relabel();
    const sx = s.px !== undefined && G.nav.free(s.px, s.pz) ? s.px : L.spawn.x, sz = s.px !== undefined && G.nav.free(s.px, s.pz) ? s.pz : L.spawn.z;
    G.player.place(sx, sz, 0);
    this.showStatue(s.statue); G.world.showLighthouse(s.lighthouse); G.decor.sync(); G.beach.sync(); G.hand.sync(); G.transit.sync(); G.community.sync(); G.woodcut.sync();
    if (!s.beach.length && s.day === 1 && s.played === 0) G.beach.wash(2);   // a new farm starts with something on the sand
    G.controls.reset(); G.ui.dirty = true; G.ui.refresh(true);
  }
  setSeason(season, instant) { G.season = season; G.world.setSeason(season, instant); if (G.ui) G.ui.dirty = true; }
  showStatue(on) {
    G.world.statue.visible = on;
    const k = G.colliders.indexOf(this.statueCollider);
    if (on && k < 0) { G.colliders.push(this.statueCollider); G.world.buildNav(); } else if (!on && k >= 0) { G.colliders.splice(k, 1); G.world.buildNav(); }
  }

  /** The farm's name as shown to the player ("Sunny Acres Farm"); the default is the game's own name. */
  farmName() { const n = (G.state.farm || '').trim(); return n ? t('farm.named', { name: n }) : TITLE; }
  setFarm(name) { G.state.farm = String(name || '').replace(/[<>]/g, '').trim().slice(0, FARM_NAME_MAX); G.world.relabel(); G.ui.dirty = true; }
  setLook(key, value) { G.state.look[key] = value; G.player.setLook(G.state.look); }

  // ── basics ─────────────────────────────────────────────────────────────────
  canCap() { return CAN_TIERS[G.state.can].cap; }
  hour() { return G.state.time * 24; }
  timeLabel() { return fmtClock(this.hour()); }
  addCoins(n, pos) { const s = G.state; s.coins += n; if (n > 0) s.stats.earned += n; if (pos) G.ui.floatText(pos, `+${fmtNum(n)}`, 'coin'); G.ui.dirty = true; this.checkQuest(); }
  spend(n) {
    const s = G.state;
    if (s.coins < n) { G.ui.toast(t('toast.notEnough', { n: fmtNum(n - s.coins) }), 'bad'); G.audio.play('error'); return false; }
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
    G.ui.banner(t('banner.level', { n: s.level }), (un ? t('banner.unlocked', { list: un.map((k) => t(k)).join(' · ') }) : t('banner.keepGrowing')) + '  ' + t('banner.bonus', { n: bonus }));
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
    G.ui.floatText({ x: G.player.pos.x, y: 2.1, z: G.player.pos.z }, t('toast.canFull'), 'water');
    this.emit('refill'); G.ui.dirty = true;
  }

  // ── market ─────────────────────────────────────────────────────────────────
  openMarket(tab) { G.world.keeperWave = 1.6; G.ui.openMarket(tab); }
  /** What one of these sells for today, and what a seed costs today (fairs change both). */
  price(id) { return Math.round(itemInfo(id).sell * sellBonus(id, G.state.day)); }
  seedCost(id) { return Math.max(1, Math.round(CROPS[id].seed * seedBonus(G.state.day))); }
  festival() { return festivalOf(G.state.day); }
  sellValue() { const s = G.state; let v = 0; for (const id of ITEM_IDS) v += (s.inv[id] || 0) * this.price(id); return v; }
  sell(id, n) {
    const s = G.state; n = Math.min(n, s.inv[id] || 0); if (n <= 0) return;
    s.inv[id] -= n; this.addCoins(n * this.price(id)); G.audio.play('coin'); this.emit('sell', n, id);
  }
  /** How many of each item the open orders ask for (as far as the backpack can cover it). */
  reserved() { const s = G.state, r = {}; for (const o of s.orders) r[o.item] = Math.min(s.inv[o.item] || 0, (r[o.item] || 0) + o.qty); return r; }
  /** What "Sell everything" would bring: the backpack minus what the open orders ask for. */
  spareValue() { const s = G.state, keep = this.reserved(); let v = 0; for (const id of ITEM_IDS) v += Math.max(0, (s.inv[id] || 0) - (keep[id] || 0)) * this.price(id); return v; }
  /** Sell the whole backpack, except what an open order is waiting for (those can still be sold one by one). */
  sellAll() {
    const s = G.state, keep = this.reserved(); let total = 0, count = 0, kept = 0;
    for (const id of ITEM_IDS) { const k = keep[id] || 0, n = (s.inv[id] || 0) - k; kept += k; if (n > 0) { total += n * this.price(id); count += n; s.inv[id] = k; } }
    if (!count) { if (kept) G.ui.toast(t('toast.keptOnly', { n: kept }), 'info', 3.5); return; }
    this.addCoins(total); G.audio.play('coin'); this.emit('sell', count);
    G.ui.toast(t('toast.sold', { n: count, coins: fmtNum(total) }) + (kept ? ' · ' + t('toast.kept', { n: kept }) : ''), 'good', kept ? 4.5 : 3);
  }
  buySeed(id, n) {
    const s = G.state, info = CROPS[id];
    if (s.level < info.level) return;
    if (!this.spend(this.seedCost(id) * n)) return;
    s.seeds[id] += n; if (CROPS[s.sel] && s.seeds[s.sel] <= 0) s.sel = id;
    G.audio.play('buy'); this.emit('buyseed', n, id);
  }
  buyAnimal(type) {
    const s = G.state, info = ANIMALS[type], have = G.animals.count(type);
    if (s.level < info.level) return;
    if (have >= info.max) { G.ui.toast(t(`animal.${type}.full`), 'bad'); G.audio.play('error'); return; }
    if (!this.spend(info.cost)) return;
    const rec = { type, v: have, t: info.every * 0.5 }; s.animals.push(rec); G.animals.add(rec, true);
    G.audio.play('buy'); G.ui.toast(t(`animal.${type}.moved`), 'good');
    this.emit('buyanimal', 1, type); this.save();
  }
  buyUpgrade(id) {
    const s = G.state;
    if (id === 'can') {
      const tier = CAN_TIERS[s.can + 1]; if (!tier || s.level < tier.level || !this.spend(tier.cost)) return;
      s.can++; s.water = tier.cap; G.player.refreshCan(); G.ui.toast(t('toast.can', { name: t('can.' + s.can), n: tier.cap }), 'good');
    } else if (id === 'boots') {
      if (s.boots || s.level < BOOTS.level || !this.spend(BOOTS.cost)) return;
      s.boots = true; G.ui.toast(t('toast.boots'), 'good');
    } else if (id === 'sprinkler') {
      if (s.level < SPRINKLER.level || !this.spend(SPRINKLER.cost)) return;
      s.sprinklers++; s.sel = 'sprinkler'; G.ui.toast(t('toast.sprinkler'), 'good');
    } else if (id === 'woodcut') {
      if (s.woodcut || s.level < WOODCUT.level || !this.spend(WOODCUT.cost)) return;
      s.woodcut = true; G.woodcut.sync(); G.ui.toast(t('toast.woodcut'), 'good', 7);
    } else if (id === 'hand') {
      if (s.hand || s.level < HAND.level || !this.spend(HAND.cost)) return;
      s.hand = true; G.hand.sync(); G.ui.toast(t('toast.hand'), 'good', 7);
    } else if (id === 'frames') {
      if (s.frames || s.level < FRAMES.level || !this.spend(FRAMES.cost)) return;
      s.frames = true; G.ui.toast(t('toast.frames'), 'good', 5);
    } else if (id === 'lighthouse') {
      if (s.lighthouse || s.level < LIGHTHOUSE.level || !this.spend(LIGHTHOUSE.cost)) return;
      s.lighthouse = true; G.world.showLighthouse(true); G.ui.toast(t('toast.lighthouse'), 'good', 6); G.audio.play('win', 0.5);
    } else if (id === 'rod') {
      if (s.rod || s.level < ROD.level || !this.spend(ROD.cost)) return;
      s.rod = true; G.ui.toast(t('toast.rod'), 'good', 5);
    } else if (id === 'slots') {
      const up = SLOT_UPGRADES[s.slots]; if (!up || s.level < up.level || !this.spend(up.cost)) return;
      s.slots++; G.ui.toast(t('toast.slots', { n: this.shopSlots() }), 'good');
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
    G.ui.toast(t('toast.plot'), 'good'); this.checkQuest(); this.save();
  }
  genOrder() {
    const s = G.state, pool = CROP_IDS.filter((id) => CROPS[id].level <= s.level);
    pool.push('apple');
    for (const k in ANIMALS) if (s.animals.some((a) => a.type === k)) pool.push(ANIMALS[k].product);
    for (const id of GOOD_IDS) if (this.canProduce(id)) pool.push(id);
    if (s.rod) pool.push('sardine', G.season === 'winter' ? 'seabass' : 'lambari', 'tilapia');   // easy fish only
    const taken = s.orders.map((o) => o.item), free = pool.filter((id) => !taken.includes(id));
    const item = pick(free.length ? free : pool), info = itemInfo(item);
    const small = !!GOODS[item] || !!FISH[item];   // goods and fish come in small batches
    let qty = clamp(Math.round((26 + s.level * 26 + Math.random() * 30) / info.sell), small ? 1 : 2, small ? 5 : 14);
    if ((s.communityStage || 0) >= 1) qty += 1;   // the fixed notice board brings in bigger orders …
    const who = pick(CUSTOMERS.filter((c) => !s.orders.some((o) => o.who === c)));
    const bonus = (s.communityStage || 0) >= 1 ? 1.1 : 1;   // … that pay a tenth more
    return { who, item, qty, coins: Math.ceil((qty * info.sell * 1.75 * bonus) / 5) * 5, xp: Math.round(qty * info.xp * 0.6) + 4 };
  }
  deliverOrder(i) {
    const s = G.state, o = s.orders[i]; if (!o || (s.inv[o.item] || 0) < o.qty) return;
    s.inv[o.item] -= o.qty; s.stats.orders++;
    s.orders.splice(i, 1); s.orders.splice(i, 0, this.genOrder());
    G.visitors.replace(i, true);
    const tip = (G.state.communityStage || 0) >= 2 ? Math.round(o.coins * 0.15) : 0;   // the fountain: neighbours tip
    this.addCoins(o.coins + tip); this.addXP(o.xp);
    G.audio.play('order'); G.ui.toast(t('toast.order', { who: t('who.' + o.who), coins: fmtNum(o.coins + tip), xp: o.xp }) + (tip ? ' · ' + t('toast.tip', { n: fmtNum(tip) }) : ''), 'good'); this.emit('order');
  }

  /** Send an order back and get a different one (with a short wait before the next swap). */
  swapOrder(i) {
    const s = G.state; if (!s.orders[i] || (s.swapT || 0) > 0) return false;
    const old = s.orders[i]; s.orders.splice(i, 1);
    let fresh = this.genOrder(); for (let k = 0; k < 6 && fresh.item === old.item; k++) fresh = this.genOrder();
    s.orders.splice(i, 0, fresh); s.swapT = ORDER_SWAP_WAIT; G.audio.play('tab'); G.ui.dirty = true;
    G.visitors.replace(i, false);
    return true;
  }

  // ── goals ──────────────────────────────────────────────────────────────────
  /** Record something the player did (cumulative stats drive the goals). */
  emit(ev, n = 1, data) {
    const st = G.state.stats;
    st[ev] = (st[ev] || 0) + n;
    if (data) st[`${ev}:${data}`] = (st[`${ev}:${data}`] || 0) + n;
    this.checkQuest();
  }
  quest() { return currentQuest(G.state); }
  checkQuest() {
    const s = G.state;
    for (let guard = 0; guard < QUESTS.length; guard++) {
      const q = currentQuest(s); if (!q) return;
      const v = Math.min(q.n, q.check(s));
      if (v !== s.qn) { s.qn = v; G.ui.dirty = true; }
      if (v < q.n) return;
      s.qdone.push(q.id); s.qn = 0; s.coins += q.coins; if (q.coins) s.stats.earned += q.coins;
      G.ui.questDone(q); G.audio.play('quest', 0.2); G.ui.dirty = true;
    }
  }
  /** Hand out achievements (called once a second and whenever something notable happens). */
  checkAchievements() {
    const s = G.state;
    for (const a of newlyEarned(s)) {
      s.ach.push(a.id); s.coins += a.coins; if (a.coins) s.stats.earned += a.coins;
      G.ui.achievement(a); G.audio.play('order', 0.2); G.ui.dirty = true;
    }
  }

  /** Biscuit digs something up the first time he is petted each day. */
  dogGift(pos) {
    const s = G.state; if (s.dogDay === s.day) return;
    s.dogDay = s.day;
    if (Math.random() < 0.6) { const n = 8 + s.level * 4 + Math.floor(Math.random() * 12); this.addCoins(n, pos); G.audio.play('coin'); G.ui.toast(t('dog.coins', { n }), 'good', 4); }
    else {
      const open = CROP_IDS.filter((id) => CROPS[id].level <= s.level), id = pick(open), n = 2 + Math.floor(Math.random() * 3);
      s.seeds[id] += n; G.audio.play('pop'); G.ui.toast(t('dog.seeds', { n, name: t('seeds.' + id) }), 'good', 4); G.ui.dirty = true;
    }
    G.fx.dirt(pos.x, 0.1, pos.z, 12);
  }

  /** Carry the farmer between two travel stops (a short fade instead of the walk). */
  travel(to) {
    if (!to || this.travelling) return;
    this.travelling = true;
    G.audio.play('whoosh'); G.fx.sparkle(G.player.pos.x, 1.2, G.player.pos.z, 14, 0xd4ffc4, 0.6);
    G.ui.fade(true, () => {
      const land = landingFor(to);
      G.player.place(land.x, land.z, Math.atan2((to.x - land.x), (to.z - land.z)));
      G.cam.focus = null; G.cam.enterPlay();
      G.fx.sparkle(land.x, 1.2, land.z, 14, 0xd4ffc4, 0.6);
      this.emit('trip'); this.travelling = false;
      setTimeout(() => { G.ui.fade(false); G.player.cheer(0.6); }, 260);
    });
  }

  /**
   * A farm can get stuck: no seeds, nothing growing, nothing in the bag and no coins for the
   * cheapest seed. Rather than leave the player with nothing to do, a neighbour drops off a few
   * seeds (only after a while, so it never feels like a cheat).
   */
  checkRescue(dt) {
    const s = G.state;
    s.stuckT = Math.max(0, (s.stuckT || 0) + dt);   // counts up; reset below when the farm is fine
    const seeds = CROP_IDS.reduce((a, id) => a + (s.seeds[id] || 0), 0);
    const growing = s.tiles.some((T, i) => G.farm.owned(i) && T.c);
    const goods = ITEM_IDS.reduce((a, id) => a + (s.inv[id] || 0), 0);
    const can = seeds > 0 || growing || goods > 0 || s.coins >= this.seedCost('wheat') || s.sprinklers > 0;
    if (can) { s.stuckT = 0; return null; }
    if (s.stuckT < 25) return null;
    s.stuckT = 0; s.rescues = (s.rescues || 0) + 1;
    s.seeds.wheat += 4;
    G.ui.toast(t('rescue.seeds'), 'good', 8); G.audio.play('pop'); G.ui.dirty = true;
    this.save();
    return 'seeds';
  }

  /** How many logs the woodsman has stacked (one pile per 10 logs). */
  woodPiles() { return Math.floor((G.state.logs || 0) / 10); }
  /** Collect the stacked logs: each pile is worth coins and a little XP. */
  collectWood(pos) {
    const s = G.state, piles = this.woodPiles(); if (!piles) return 0;
    const coins = piles * 90;
    s.logs -= piles * 10; this.addCoins(coins, pos); this.addXP(piles * 4, pos);
    this.emit('wood', piles); G.audio.play('harvest'); G.ui.dirty = true;
    G.ui.toast(t('wood.collected', { n: piles, coins: fmtNum(coins) }), 'good', 4);
    return piles;
  }

  // ── the town square ───────────────────────────
  /** Give coins to the community board; neighbours add a quarter of the very first gift. */
  contribute(amount) {
    const s = G.state, com = s.community, r = G.communityRules;
    const give = r.allowedGift(s.coins, com.given, amount);
    if (!give || give < 10) { G.ui.toast(t('community.tooLittle'), 'info', 3); G.audio.play('error'); return 0; }
    const gift = r.neighbourGift(give, com.given);
    s.coins -= give; com.given += give + gift;
    this.emit('community', give);
    const stage = r.stageOf(com.given), before = s.communityStage;
    G.community.sync();
    if (stage > before) this.communityStage(stage);
    else G.ui.toast(t('community.thanks', { n: fmtNum(give), gift: fmtNum(gift), need: fmtNum(r.nextNeed(com.given)) }), 'good', 4.5);
    if (stage > before) return give;
    G.ui.dirty = true; this.save(); G.audio.play('coin');
    return give;
  }
  /** A stage was finished: say what the island gained. */
  communityStage(stage) {
    const s = G.state;
    s.communityStage = stage;
    G.ui.banner(t('community.built.' + stage), t('community.perk.' + stage));
    if (stage === 3 && G.ui.onTour) G.ui.onTour('square');   // show the finished square for a moment
    G.audio.play('quest', 0.2); G.fx.confetti(L.square.x, 3, L.square.z, 80); G.player.cheer(1.8);
    this.checkAchievements(); G.ui.dirty = true; this.save();
    if (stage >= G.communityRules.STAGES.length) { G.ui.toast(t('community.complete'), 'good', 8); G.audio.play('win', 0.4); this.fireT = Math.max(this.fireT, 10); }
  }

  // ── workshops ──────────────────────────────────────────────────────────────
  /** Length of a full in-game day in real seconds (used by timed helpers). */
  dayLength() { return DAY_LENGTH; }
  shopSlots() { return SHOP_SLOTS + G.state.slots + ((G.state.communityStage || 0) >= 3 ? 1 : 0); }   // the square's lanterns pay for one more pair of hands
  shopOpen(id) { return G.state.level >= WORKSHOPS[id].level; }
  /** How many of an ingredient are in the backpack (`anyfish` counts every kind of fish). */
  have(id) { const s = G.state; return id === 'anyfish' ? FISH_IDS.reduce((a, f) => a + (s.inv[f] || 0), 0) : s.inv[id] || 0; }
  /** Why a recipe cannot be started right now: null (it can), 'locked', 'busy' or 'missing'. */
  makeBlock(r) {
    const s = G.state, rec = RECIPES[r];
    if (!this.shopOpen(rec.at)) return 'locked';
    if (s.shops[rec.at].length >= this.shopSlots()) return 'busy';
    for (const id in rec.in) if (this.have(id) < rec.in[id]) return 'missing';
    return null;
  }
  make(r) {
    const s = G.state, rec = RECIPES[r];
    if (this.makeBlock(r)) { G.audio.play('error'); return false; }
    for (const id in rec.in) {
      if (id !== 'anyfish') { s.inv[id] -= rec.in[id]; continue; }
      // any fish will do: the cook takes the least valuable ones
      let need = rec.in[id];
      for (const f of [...FISH_IDS].sort((a, b) => FISH[a].sell - FISH[b].sell)) { const n = Math.min(need, s.inv[f] || 0); s.inv[f] -= n; need -= n; if (!need) break; }
    }
    s.shops[rec.at].push({ r, t: rec.time });
    G.audio.play('pop'); this.emit('craft', 1, r); G.ui.dirty = true;
    return true;
  }
  /** Walk into a workshop: pick up what is finished, then show its recipes. */
  openShop(id, pos) {
    if (!this.shopOpen(id)) {
      if (id === 'kitchen') { this.trySleep(); return; }   // until the kitchen opens, the farmhouse is just a bed
      G.ui.toast(t('shop.lockedToast', { shop: t('shop.' + id), n: WORKSHOPS[id].level }), 'info', 3); G.audio.play('error'); return;
    }
    const n = this.collect(id, pos);
    if (n) G.ui.toast(t('toast.collected', { n }), 'good', 2.5);
    G.ui.openShop(id);
  }
  shopBusy(id) { return G.state.shops[id].some((j) => j.t > 0); }
  shopReady(id) { return G.state.shops[id].filter((j) => j.t <= 0).length; }
  /** Pick up everything a workshop has finished. `pos` is where the icons fly from. */
  collect(id, pos) {
    const s = G.state, done = s.shops[id].filter((j) => j.t <= 0); if (!done.length) return 0;
    s.shops[id] = s.shops[id].filter((j) => j.t > 0);
    let xp = 0;
    for (const j of done) { this.addItem(j.r, 1, pos); xp += GOODS[j.r].xp; this.emit('make', 1, j.r); }
    this.addXP(xp, pos); G.audio.play('harvest'); G.ui.dirty = true;
    return done.length;
  }
  /** Can the player currently produce this item (so that ordering it is fair)? */
  canProduce(id, depth = 0) {
    const s = G.state;
    if (CROPS[id]) return CROPS[id].level <= s.level;
    if (id === 'apple') return true;
    if (id === 'anyfish') return !!s.rod;
    if (PRODUCTS[id]) return s.animals.some((a) => ANIMALS[a.type].product === id);
    const rec = RECIPES[id];
    return !!rec && depth < 4 && this.shopOpen(rec.at) && Object.keys(rec.in).every((k) => this.canProduce(k, depth + 1));
  }

  // ── sleep, days, weather ───────────────────────────────────────────────────
  canSleep() { const h = this.hour(); return h >= 19 || h < 6; }
  trySleep() {
    if (this.sleeping) return;
    if (!this.canSleep()) { G.ui.toast(t('toast.notSleepy'), 'info'); return; }
    const s = G.state; this.sleeping = true; G.mode = 'sleep'; G.audio.play('sleep');
    G.ui.fade(true, () => {
      s.time = 6.5 / 24; this.prevHour = 6.5; this.newDay();
      G.farm.boost(30); for (const a of s.animals) a.t = Math.min(ANIMALS[a.type].every, a.t + 30);
      s.trees = s.trees.map((v) => Math.min(TREE_TIME, v + 30)); s.water = this.canCap();
      for (const id of WORKSHOP_IDS) for (const j of s.shops[id]) j.t = 0;   // the workshops work through the night
      G.player.place(L.house.x, L.house.z + 4.6, 0);
      setTimeout(() => { G.ui.fade(false); G.mode = 'play'; this.sleeping = false; G.audio.play('morning'); G.ui.dirty = true; if (this.pendingReport) { G.ui.openReport(this.pendingReport); this.pendingReport = null; } }, 900);
    });
  }
  newDay() {
    const s = G.state; if (G.derby && G.derby.active) G.derby.finish();   // a contest never runs into tomorrow
    s.day++;
    // the farm's birthday: once a year there is cake, a parcel and fireworks
    if (s.day > 1 && (s.day - 1) % BIRTHDAY.every === 0) this.birthday();
    // today's weather was forecast yesterday; roll tomorrow's now
    const season = seasonOf(s.day), kind = s.day === 2 ? 'rain' : s.forecast !== undefined ? s.forecast : rollWeather(season, Math.random());
    const wetYesterday = !!s.rain;
    s.forecast = s.day + 1 === 2 ? 'rain' : rollWeather(seasonOf(s.day + 1), Math.random());
    G.beach.wash(BEACH_DAILY + (wetYesterday ? 1 : 0));   // the tide leaves a few things on the sand
    s.rain = kind ? { kind, at: rand(0.36, 0.6), left: rand(40, 62), on: false, done: false } : null;
    // a line about yesterday, and what tomorrow will bring
    const st = s.stats, m = s.mark || { earned: 0, harvest: 0, order: 0, fish: 0, make: 0 }, did = {
      coins: (st.earned || 0) - m.earned, harvest: (st.harvest || 0) - m.harvest, orders: (st.order || 0) - (m.order || 0),
      fish: (st.fish || 0) - (m.fish || 0), make: (st.make || 0) - (m.make || 0),
    };
    s.mark = { earned: st.earned || 0, harvest: st.harvest || 0, order: st.order || 0, fish: st.fish || 0, make: st.make || 0 };
    if (this.sleeping) {
      const fest = festivalOf(s.day);
      G.ui.forecastChime();   // the three-note signature of today's weather
      this.pendingReport = { day: s.day, season, yesterday: did, forecast: s.forecast, weather: kind, festival: fest ? fest.id : null, seasonChanged: season !== G.season };
    } else G.ui.toast(`${did.coins > 0 || did.harvest > 0 ? t('day.yesterday', { coins: fmtNum(did.coins), harvest: fmtNum(did.harvest) }) + '<br>' : ''}${t('day.tomorrow', { wx: t('wx.' + (s.forecast || 'clear')) })}`, 'info', 6.5);
    if (season !== G.season) {   // a new season: the island changes its clothes
      this.setSeason(season, this.sleeping);
      G.ui.banner(t('season.arrived.' + season), t('season.sub.' + season)); G.audio.play('quest', 0.2);
    } else if (festivalOf(s.day)) { G.ui.banner(t('fest.' + festivalOf(s.day).id), t(`fest.${festivalOf(s.day).id}.d`)); G.audio.play('quest', 0.2); }
    else G.ui.banner(t('hud.day', { n: s.day }), t(kind ? `banner.${kind}Day` : 'banner.sunDay'));
    G.ui.dirty = true; this.save();
  }
  /** A small yearly celebration: coins, a present and fireworks over the farmhouse. */
  birthday() {
    const s = G.state, years = Math.floor((s.day - 1) / BIRTHDAY.every);
    const coins = BIRTHDAY.coins + years * 250;
    this.addCoins(coins);
    const open = CROP_IDS.filter((id) => CROPS[id].level <= s.level), seeds = open[Math.floor(Math.random() * open.length)];
    s.seeds[seeds] += 6;
    s.birthdays = (s.birthdays || 0) + 1;
    this.fireT = Math.max(this.fireT, 8);
    G.ui.banner(t('birthday.title', { n: years + 1 }), t('birthday.parcel', { coins: fmtNum(coins), n: 6, name: t('seeds.' + seeds) }));
    G.audio.play('win', 0.3); G.player.cheer(2.4); G.fx.confetti(G.player.pos.x, 2.2, G.player.pos.z, 90);
    this.emit('birthday'); G.ui.dirty = true;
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
    const r = s.rain, kind = r ? r.kind || 'rain' : null;
    if (r && !r.done) {
      if (!r.on && s.time >= r.at && h < 20) { r.on = true; G.ui.toast(t(`toast.${kind}Start`), 'info', 4); }
      if (r.on) {
        r.left -= dt;
        if (r.left <= 0) { r.on = false; r.done = true; if (kind === 'snow') G.ui.toast(t('toast.snowEnd'), 'good', 4); else { G.sky.showRainbow(55); G.ui.toast(t('toast.rainEnd'), 'good', 4); } }
      }
    }
    const wet = !!(r && r.on);
    G.rainF = damp(G.rainF || 0, wet && kind !== 'snow' ? 1 : 0, 0.9, dt);
    G.snowF = damp(G.snowF || 0, wet && kind === 'snow' ? 1 : 0, 0.9, dt);
    if (wet && kind === 'storm') { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = rand(3.5, 9); G.sky.flash = 1; this.thunderT = rand(0.25, 1.1); } }
    if (this.thunderT > 0) { this.thunderT -= dt; if (this.thunderT <= 0) G.audio.play('thunder'); }
    // every fair ends with fireworks at nine
    if (h0 < 21 && h >= 21 && festivalOf(s.day)) { this.fireT = Math.max(this.fireT, 14); G.ui.toast(t('fest.fireworks'), 'good', 4); }
    if (this.fireT > 0) {
      const before = Math.floor(this.fireT / 0.45); this.fireT -= dt;
      if (Math.floor(this.fireT / 0.45) !== before) {
        const b = G.cam.basis(), c = G.cam.target, side = rand(-9, 9), depth = rand(1, 10);   // always inside the current view
        G.fx.firework(c.x + b.rx * side + b.fx * depth, rand(4, 8.5), c.z + b.rz * side + b.fz * depth, pick([0xff5a7a, 0xffd23f, 0x62d96b, 0x4cb6ff, 0xc79bff, 0xff9a3c]));
        G.audio.play('firework', 0.2);
      }
    }
    if (s.swapT > 0) s.swapT = Math.max(0, s.swapT - dt);
    this.achT = (this.achT || 0) - dt; if (this.achT <= 0) { this.achT = 1; this.checkAchievements(); }
    for (const id of WORKSHOP_IDS) {
      for (const j of s.shops[id]) {
        if (j.t <= 0) continue;
        j.t -= dt;
        if (j.t <= 0) { j.t = 0; G.ui.toast(t('toast.jobDone', { name: itemName(j.r), shop: t('shop.' + id) }), 'good', 3.5); G.audio.play('ripe', 0.3); G.ui.dirty = true; }
      }
    }
    this.checkRescue(dt);
    G.woodcut.tick(dt);
    this.saveT += dt; if (this.saveT > 20) { this.saveT = 0; this.save(); }
  }
}
