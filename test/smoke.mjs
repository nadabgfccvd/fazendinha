// Browser smoke test: boots the built game in headless Chromium and checks that the basics work.
//   npm run build && npm run test:browser
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = pathToFileURL(path.join(root, 'index.html')).href;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, locale: 'en-US' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.addInitScript(() => { window.__LOCKQ = true; });

let failed = 0;
const check = async (name, fn, arg) => {
  let res;
  try { res = await page.evaluate(fn, arg); } catch (e) { res = 'threw: ' + e.message; }
  const ok = res === true;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' → ' + JSON.stringify(res)}`);
};

await page.goto(url);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });

await check('boots to the title screen', () => window.__farm.G.mode === 'title' && !!document.querySelector('#title .logo'));
await check('Español: the third language works end to end (HUD, sheets, 3D signs, formats)', () => {
  const before = document.documentElement.lang;
  document.querySelector('#title [data-act="lang"][data-id="es"]').click();
  const title = document.querySelector('#title .tag').textContent, html = document.documentElement.lang, tag = document.querySelector('#title [data-act="play"]').textContent;
  const ok = title === 'Una granjita acogedora en una isla' && html === 'es-ES' && /Jugar|Continuar/.test(tag);
  document.querySelector('#title [data-act="lang"][data-id="en"]').click();
  return (ok && document.documentElement.lang === before) || { title, html, tag };
});
await check('title is in English for an en-US browser', () => document.querySelector('#title .tag').textContent === 'A cozy little island farm');
await check('language switch on the title screen', () => {
  document.querySelector('#title [data-act="lang"][data-id="pt"]').click();
  const pt = document.querySelector('#title .tag').textContent, html = document.documentElement.lang;
  document.querySelector('#title [data-act="lang"][data-id="en"]').click();
  return (pt === 'Uma fazendinha aconchegante numa ilha' && html === 'pt-BR' && document.querySelector('#title .tag').textContent === 'A cozy little island farm') || [pt, html];
});
await check('everything that can be shown has an icon', () => {
  const F = window.__farm, G = F.G, C = F.config;
  const ids = [...C.ITEM_IDS, ...C.DECOR_IDS.map((d) => 'decor_' + d), 'chicken', 'cow', 'sheep', 'hand', 'sprinkler', 'shovel', 'boots', 'plot', 'statue', 'rod', 'slots', 'frames', 'lighthouse', 'can0', 'can1', 'can2', 'bottle'];
  const missing = ids.filter((id) => !(G.icons[id] || '').startsWith('data:image/png'));
  return missing.length === 0 || missing;
});
await check('no stray panels are left on screen at boot', () => {
  const ids = ['derby-panel', 'photo', 'guide', 'fps', 'glost'];
  const shown = ids.filter((id) => { const e = document.getElementById(id); if (!e) return false; const cs = getComputedStyle(e); return cs.display !== 'none' && cs.opacity !== '0' && !e.classList.contains('hidden'); });
  return shown.length === 0 || shown;
});
await check('mini-map: draws the island, follows the farmer, and toggles', () => {
  const F = window.__farm, G = F.G, mm = G.minimap;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play'; G.ui.hudOff = false; mm.on = true; mm.apply();
  const c = document.getElementById('minimap'), ctx = c.getContext('2d');
  const visible = !c.classList.contains('hidden');
  const px = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3).join(',');
  const land = px(96, 80), sea = px(4, 4);   // centre of the island / the far corner of the sea
  const px0 = c.toDataURL();
  G.player.place(12, 8, 0); mm.draw(); const px1 = c.toDataURL();
  const moved = px0 !== px1;
  const off = mm.toggle() === false && c.classList.contains('hidden');
  const on = mm.toggle() === true && !c.classList.contains('hidden');
  G.player.place(F.config.L.spawn.x, F.config.L.spawn.z, 0);
  return (visible && land !== sea && land !== '0,0,0' && moved && off && on) || { visible, land, sea, moved, off, on };
});
await check('accessibility: contrast and colour-blind switches, named buttons, shortcut sheet', () => {
  const F = window.__farm, G = F.G, ui = G.ui;
  if (ui.modal) ui.closeModal(); G.fishing.end(); G.decor.end(); G.photo.exit(); G.mode = 'play';
  ui.openSettings();
  const rows = [...document.querySelectorAll('#modal .opt')].map((r) => r.textContent);
  const has = rows.some((r) => r.includes('High contrast')) && rows.some((r) => r.includes('Colour-blind'));
  document.querySelector('#modal [data-act="contrast"][data-id="1"]').click();
  document.querySelector('#modal [data-act="colorblind"][data-id="1"]').click();
  const classes = ui.root.classList.contains('contrast') && ui.root.classList.contains('cb');
  const named = [...ui.root.querySelectorAll('button[title]')].every((b) => b.getAttribute('aria-label') === b.title) && ui.el.hud.getAttribute('role') === 'region';
  ui.closeModal(); G.mode = 'play';
  const viaKey = ui.key('F1') === true && ui.modal === 'keys' && G.mode === 'menu';
  const sheet = document.querySelectorAll('#modal .keys .k-row').length;
  ui.closeModal();
  // restore the normal look for the rest of this page's checks
  ui.openSettings();
  document.querySelector('#modal [data-act="contrast"][data-id="0"]').click();
  document.querySelector('#modal [data-act="colorblind"][data-id="0"]').click();
  ui.closeModal(); G.mode = 'play';
  return (has && classes && named && viaKey && sheet >= 10 && G.mode === 'play') || { has, classes, named, viaKey, sheet, mode: G.mode };
});
await check('every landmark is reachable on foot from the spawn point', () => {
  const F = window.__farm, G = F.G, L = F.config.L, sp = L.spawn, bad = [];
  const targets = G.interactables.filter((it) => !it.off && !['visitor', 'decor', 'transit', 'find'].includes(it.kind))
    .map((it) => ({ name: it.id, p: it.stand ? it.stand(sp.x, sp.z) : it.pos }));
  targets.push({ name: 'dock end', p: { x: L.dock.x, z: L.dock.z1 - 1.5 } }, { name: 'coop gate', p: { x: L.coopYard.x1 - 1.5, z: L.coopYard.gateZ } },
    { name: 'pasture gate', p: { x: L.pasture.x0 + 1.5, z: L.pasture.gateZ } }, { name: 'statue', p: { x: L.statue.x - 2, z: L.statue.z } },
    { name: 'lookout hill', p: { x: 30, z: 21.5 } }, { name: 'windmill hill', p: { x: 27, z: -18.4 } });
  for (const t of targets) {
    const path = G.nav.findPath(sp.x, sp.z, t.p.x, t.p.z);
    if (!path || !path.length) bad.push(t.name);
  }
  return bad.length === 0 || bad;
});
await check('starting a new game enters play mode', () => { const F = window.__farm; F.G.state.help = true; F.startPlay(); F.G.guide.update(1, 0); if (!F.G.guide.has) return 'no goal pointer for the first goal'; for (let i = 0; i < 30; i++) F.step(1 / 30); return F.G.mode === 'play' && F.G.state.coins === 40; });
await check('till → plant → water → grow → harvest', () => {
  const F = window.__farm, G = F.G, s = G.state, i = G.farm.plotOf.findIndex((p) => p === 0);
  const did = ['till', 'plant', 'water'].map((k) => G.farm.perform(i, k));
  for (let k = 0; k < 30 * 30; k++) F.step(1 / 30);
  const ripe = G.farm.ripe(s.tiles[i]), got = G.farm.perform(i, 'harvest');
  return (did.every(Boolean) && ripe && got && s.inv.wheat >= 1 && s.xp > 0) || { did, ripe, got, inv: s.inv.wheat };
});
await check('selling at the market pays out', () => { const G = window.__farm.G, before = G.state.coins, n = G.state.inv.wheat; G.game.sell('wheat', n); return G.state.coins === before + n * 10 && G.state.inv.wheat === 0; });
await check('market opens and renders every tab, and no picture is missing', () => {
  const G = window.__farm.G; G.ui.openMarket('sell'); const out = [], noPic = [];
  for (const tab of ['sell', 'seeds', 'animals', 'upgrades', 'orders', 'decor']) {
    G.ui.tab = tab; G.ui.renderMarket(); out.push(document.querySelectorAll('#modal .sheet .tab-body *').length > 3);
    for (const im of document.querySelectorAll('#modal img')) if (!(im.getAttribute('src') || '').startsWith('data:image/png')) noPic.push(tab + ': ' + (im.parentElement.querySelector('h3, b') || {}).textContent);
  }
  G.ui.closeModal();
  for (const id of ['mill', 'kitchen', 'barn']) { G.ui.openShop(id); for (const im of document.querySelectorAll('#modal img')) if (!(im.getAttribute('src') || '').startsWith('data:image/png')) noPic.push(id); G.ui.closeModal(); }
  for (const tab of ['items', 'fish', 'ach']) { G.ui.openBook(tab); for (const im of document.querySelectorAll('#modal img')) if (!(im.getAttribute('src') || '').startsWith('data:image/png')) noPic.push('book ' + tab); G.ui.closeModal(); }
  return (out.every(Boolean) && noPic.length === 0) || { out, noPic };
});
await check('live language switch rebuilds HUD and 3D signs', () => {
  const F = window.__farm, G = F.G; G.ui.openSettings();
  document.querySelector('#modal [data-act="lang"][data-id="pt"]').click();
  const res = [document.querySelector('#modal h2').textContent, document.querySelector('.bag-h').textContent.trim().split(' ')[0], G.ui.modal];
  document.querySelector('#modal [data-act="lang"][data-id="en"]').click(); G.ui.closeModal();
  return (res[0] === 'Configurações' && res[1] === 'Mochila' && res[2] === 'settings' && document.querySelector('.bag-h').textContent.trim().startsWith('Backpack')) || res;
});
await check('save and load round-trip', () => {
  const G = window.__farm.G; G.state.coins = 777; const saved = G.game.save();
  if (!saved) return 'save() returned false';
  const s = G.game.load(); return (s && s.coins === 777) || 'loaded ' + JSON.stringify(s && s.coins);
});
await check('export code → import restores the farm', () => {
  const G = window.__farm.G; G.state.coins = 4321; const code = G.game.exportCode();
  G.state.coins = 1; const ok = G.game.importCode(code), bad = G.game.importCode('MLF1.not-a-save');
  return (code.startsWith('MLF1.') && ok && !bad && G.state.coins === 4321) || [ok, bad, G.state.coins];
});
await check('settings and save-data sheets open; quality presets apply', () => {
  const F = window.__farm, G = F.G; G.ui.openSettings(); const a = !!document.querySelector('#modal [data-vol="music"]');
  document.querySelector('#modal [data-act="quality"][data-id="low"]').click(); const low = F.quality.level === 0 && G.renderer.shadowMap.enabled === false;
  document.querySelector('#modal [data-act="quality"][data-id="high"]').click(); const high = F.quality.level === 3 && G.renderer.shadowMap.enabled === true;
  G.ui.openData(); const b = document.querySelector('#save-out').value.startsWith('MLF1.'); G.ui.closeModal();
  return (a && low && high && b && G.mode === 'play') || [a, low, high, b, G.mode];
});
await check('windmill: wheat becomes flour, and the goal for it completes', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game;
  s.level = Math.max(s.level, 2); s.inv.wheat = 5; s.shops.mill = [];
  const blockedEarly = (() => { const l = s.level; s.level = 1; const b = game.makeBlock('flour'); s.level = l; return b; })();
  const ok = game.make('flour'), wheatLeft = s.inv.wheat, busy = game.shopBusy('mill');
  for (let k = 0; k < 30 * 22; k++) F.step(1 / 30);
  const ready = game.shopReady('mill'), got = game.collect('mill', null);
  return (blockedEarly === 'locked' && ok && wheatLeft === 3 && busy && ready === 1 && got === 1 && s.inv.flour === 1 && s.stats['make:flour'] === 1 && s.shops.mill.length === 0) || { blockedEarly, ok, wheatLeft, busy, ready, got, flour: s.inv.flour };
});
await check('moqueca: any two fish and two tomatoes; the cheapest fish go into the pot', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game;
  s.level = Math.max(s.level, 3); s.shops.kitchen = []; for (const id of F.config.FISH_IDS) s.inv[id] = 0;
  s.inv.tomato = 2; s.inv.tuna = 1; const short = game.makeBlock('moqueca');
  s.inv.sardine = 1; s.inv.lambari = 1;
  const ok = game.make('moqueca');
  return (short === 'missing' && ok && s.inv.tuna === 1 && s.inv.sardine === 0 && s.inv.lambari === 0 && s.inv.tomato === 0 && s.shops.kitchen[0].r === 'moqueca') || { short, ok, inv: [s.inv.tuna, s.inv.sardine, s.inv.lambari, s.inv.tomato] };
});
await check('workshop sheets render for all three workshops', () => {
  const F = window.__farm, G = F.G; G.state.level = Math.max(G.state.level, 4); const out = [];
  for (const id of ['mill', 'kitchen', 'barn']) { G.ui.openShop(id); out.push(document.querySelectorAll('#modal .recipe').length); G.ui.closeModal(); }
  return (out[0] === 2 && out[1] === 8 && out[2] === 3 && G.mode === 'play') || out;
});
await check('the farmer can walk to every workshop and open it', () => {
  const F = window.__farm, G = F.G, out = {};
  G.state.level = Math.max(G.state.level, 4); G.state.time = 10 / 24;
  for (const id of ['mill', 'barn', 'house']) {
    G.player.place(F.config.L.spawn.x, F.config.L.spawn.z, 0); G.controls.reset();
    G.controls.tasks = [{ kind: 'it', it: G.interactables.find((it) => it.id === id) }];
    let k = 0; for (; k < 30 * 60 && G.ui.modal !== 'shop'; k++) F.step(1 / 30);
    out[id] = G.ui.modal === 'shop' ? G.ui.shop : 'never arrived'; if (G.ui.modal) G.ui.closeModal();
  }
  return (out.mill === 'mill' && out.barn === 'barn' && out.house === 'kitchen') || out;
});
await check('fishing: needs a rod; then cast at the dock, hook and land two fish', () => {
  const F = window.__farm, G = F.G, s = G.state, f = G.fishing, ids = Object.keys(F.config.FISH);
  const total = () => ids.reduce((a, id) => a + (s.inv[id] || 0), 0);
  s.rod = false; f.begin('sea'); const blocked = G.mode !== 'fish';
  s.rod = true; s.time = 12 / 24; f.begin('sea');
  const before = total(); let guard = 0;
  while (total() - before < 2 && guard++ < 30 * 300) {
    if (f.state === 'bite') f.press(true);
    if (f.state === 'reel') f.press(f.fx > f.zone.x + f.zone.v * 0.12);
    F.step(1 / 30);
  }
  const caught = total() - before, inMode = G.mode === 'fish'; f.end();
  return (blocked && caught >= 2 && inMode && G.mode === 'play' && s.stats.fish >= 2 && Object.keys(s.fish).length >= 1) || { blocked, caught, inMode, mode: G.mode, state: f.state };
});
await check('fishing spots are reachable on foot; the pond freezes in winter', () => {
  const F = window.__farm, G = F.G, out = {};
  G.state.rod = true; G.state.time = 10 / 24; G.game.setSeason('summer', true);
  for (const id of ['fish_sea', 'fish_pond']) {
    G.player.place(F.config.L.spawn.x, F.config.L.spawn.z, 0); G.controls.reset();
    G.controls.tasks = [{ kind: 'it', it: G.interactables.find((it) => it.id === id) }];
    let k = 0; for (; k < 30 * 60 && G.mode !== 'fish'; k++) F.step(1 / 30);
    out[id] = G.mode === 'fish'; G.fishing.end();
  }
  G.game.setSeason('winter', true); G.fishing.begin('pond'); out.frozen = G.mode !== 'fish'; G.fishing.end();
  G.game.setSeason('spring', true);
  return (out.fish_sea && out.fish_pond && out.frozen) || out;
});
await check('the goal pointer has a sensible answer for every goal', () => {
  const F = window.__farm, G = F.G, s = G.state, keep = s.qdone.slice(), bad = [];
  for (let k = 0; k < F.quests.length; k++) {
    s.qdone = F.quests.slice(0, k).map((q) => q.id);
    try { const p = G.guide.target(); if (p && !(isFinite(p.x) && isFinite(p.y) && isFinite(p.z))) bad.push(F.quests[k].id + ': not a position'); } catch (e) { bad.push(F.quests[k].id + ': ' + e.message); }
  }
  s.qdone = F.quests.map((q) => q.id); const none = G.guide.target() === null;
  s.qdone = keep; G.game.checkQuest();
  return (bad.length === 0 && none) || bad;
});
await check('almanac renders its three tabs; an earned achievement pays out once', () => {
  const F = window.__farm, G = F.G, s = G.state, out = [];
  for (const tab of ['items', 'fish', 'ach']) { G.ui.openBook(tab); out.push(document.querySelectorAll('#modal .tab-body .card, #modal .tab-body .ach').length); }
  G.ui.closeModal();
  s.ach = s.ach.filter((id) => id !== 'fish10'); s.stats.fish = 10; const coins = s.coins;
  G.game.checkAchievements(); const paid = s.coins - coins; G.game.checkAchievements();
  return (out[0] === 27 && out[1] === 11 && out[2] === 24 && paid === 120 && s.coins - coins === 120 && s.ach.includes('fish10')) || { out, paid };
});
await check('photo mode: change hour, season and weather, take a picture, and everything is restored', () => {
  const F = window.__farm, G = F.G, s = G.state;
  s.day = 17; G.game.setSeason('summer', true); s.time = 10 / 24; G.rainF = 0; G.snowF = 0; s.rain = null;   // day 17 is a summer day
  const before = { time: s.time, season: G.season, fov: G.camera.fov, coins: s.coins, day: s.day };
  G.photo.enter(); const inMode = G.mode === 'photo';
  G.photo.o.season = 'winter'; G.photo.o.weather = 'snow'; G.photo.o.hour = 18; G.photo.o.fov = 30; G.photo.o.filter = 'retro'; G.photo.apply();
  for (let k = 0; k < 60; k++) F.step(1 / 30);
  const during = G.season === 'winter' && G.snowF === 1 && G.camera.fov === 30 && s.time === before.time && s.day === before.day;
  const url = G.photo.take(), gotPng = typeof url === 'string' && url.startsWith('data:image/png') && url.length > 5000;
  G.photo.exit();
  const after = G.mode === 'play' && G.season === 'summer' && G.snowF === 0 && G.camera.fov === before.fov && s.time === before.time && s.coins === before.coins && !G.cam.free;
  return (inMode && during && gotPng && after) || { inMode, during, gotPng, after };
});
await check('farm name and farmer look: applied, sanitised, saved, and tools survive the change', () => {
  const F = window.__farm, G = F.G, s = G.state, p = G.player;
  const pos = p.pos, toolsBefore = Object.keys(p.tools).length;
  G.game.setLook('hair', 2); G.game.setLook('style', 2); G.game.setLook('hat', 2); G.game.setLook('skin', 99);   // out-of-range values are clamped
  G.game.setFarm('  <b>Sunny Acres</b> and a very long tail  ');
  const sameRoot = p.pos === pos && p.root.position === pos, tools = Object.values(p.tools).every((m) => m.parent === p.h.hand) && Object.keys(p.tools).length === toolsBefore;
  const name = s.farm, shown = G.game.farmName();
  const back = G.game.adopt(JSON.parse(G.game.snapshot()));
  G.ui.openLook(false); const sheet = document.querySelectorAll('#modal .sw').length; G.ui.closeModal();
  G.game.setFarm(''); const def = G.game.farmName();
  return (sameRoot && tools && name === 'bSunny Acres/b a' && shown === 'bSunny Acres/b a Farm' && back.look.hair === 2 && back.farm === name && sheet === 22 && def === 'Meadowlark Farm' && G.mode === 'play') || { sameRoot, tools, name, shown, sheet, def, mode: G.mode };
});
await check('customers: one per order at the market; a delivery sends one home and brings the next', () => {
  const F = window.__farm, G = F.G, vis = G.visitors;
  G.game.begin(G.game.adopt(JSON.parse(G.game.snapshot())));   // reload: everybody is already waiting
  const s = G.state;
  const start = vis.list.length === 3 && vis.list.every((v) => v.state === 'wait' && !v.it.off);
  const o = s.orders[1]; s.inv[o.item] = o.qty; const who = o.who;
  G.game.deliverOrder(1);
  const leaving = vis.list.filter((v) => v.state === 'leave').length === 1 && s.orders[1].who !== undefined;
  for (let k = 0; k < 30 * 90; k++) F.step(1 / 30);
  const end = vis.list.length === 3 && vis.list.every((v) => v.state === 'wait') && vis.list.some((v) => v.order === s.orders[1]);
  const nv = vis.list.find((v) => v.order === s.orders[1]), atSpot = !!nv && Math.hypot(nv.root.position.x - 2.3, nv.root.position.z + 7.2) < 0.5;
  const walkable = G.nav.free(2.3, -7.2);   // people never leave holes in the path grid
  return (start && leaving && end && atSpot && walkable) || { start, leaving, end, atSpot, walkable, n: vis.list.length, states: vis.list.map((v) => v.state), who };
});
await check('fairs change prices for one day and are announced in the market', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, day = s.day;
  s.day = 8; const autumn = [game.price('pumpkin'), game.price('bread'), game.seedCost('wheat')];   // Harvest Fair
  s.inv.pumpkin = 2; const before = s.coins; game.sell('pumpkin', 2); const paid = s.coins - before;
  G.ui.openMarket('sell'); const shown = !!document.querySelector('#modal .fair'); G.ui.closeModal();
  s.day = 2; const spring = [game.price('pumpkin'), game.seedCost('wheat'), game.seedCost('pumpkin')];    // Seedling Fair
  s.day = 9; const plain = [game.price('pumpkin'), game.seedCost('wheat')];
  G.ui.openMarket('sell'); const hidden = !document.querySelector('#modal .fair'); G.ui.closeModal();
  s.day = day;
  return (autumn[0] === 293 && autumn[1] === 92 && autumn[2] === 4 && paid === 586 && shown && spring[0] === 225 && spring[1] === 2 && spring[2] === 30 && plain[0] === 225 && plain[1] === 4 && hidden) || { autumn, paid, shown, spring, plain, hidden };
});
await check('the forecast comes true, and Biscuit finds one thing a day', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, out = [];
  s.day = 20; s.time = 10 / 24; game.setSeason('autumn', true); s.forecast = 'rain'; s.rain = null;
  game.newDay(); out.push(s.rain && s.rain.kind === 'rain', s.forecast === null || typeof s.forecast === 'string');
  s.forecast = null; game.newDay(); out.push(s.rain === null);
  s.dogDay = 0; const coins = s.coins, seeds = Object.values(s.seeds).reduce((a, b) => a + b, 0);
  game.dogGift({ x: 0, y: 1, z: 0 }); const got = s.coins > coins || Object.values(s.seeds).reduce((a, b) => a + b, 0) > seeds;
  const c2 = s.coins, s2 = Object.values(s.seeds).reduce((a, b) => a + b, 0); game.dogGift({ x: 0, y: 1, z: 0 });
  out.push(got, s.coins === c2 && Object.values(s.seeds).reduce((a, b) => a + b, 0) === s2);
  return out.every(Boolean) || out;
});
await check('"Sell everything" keeps what the open orders are waiting for', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game;
  for (const id of F.config.ITEM_IDS) s.inv[id] = 0;
  s.orders[0] = { who: 'mabel', item: 'wheat', qty: 5, coins: 90, xp: 6 }; s.orders[1] = { who: 'otto', item: 'egg', qty: 3, coins: 100, xp: 6 }; s.orders[2] = { who: 'finn', item: 'milk', qty: 2, coins: 200, xp: 9 };
  s.inv.wheat = 8; s.inv.egg = 2; s.inv.carrot = 4; s.day = 1;
  const spare = game.spareValue(), all = game.sellValue(), coins = s.coins;
  game.sellAll();
  const first = s.inv.wheat === 5 && s.inv.egg === 2 && s.inv.carrot === 0 && s.coins - coins === 3 * 10 + 4 * 22 && spare === 118 && all === 8 * 10 + 2 * 18 + 4 * 22;
  const c2 = s.coins; game.sellAll(); const second = s.coins === c2 && s.inv.wheat === 5;   // nothing spare: nothing sold
  game.sell('wheat', 5); const byHand = s.inv.wheat === 0;                                     // item by item still works
  G.visitors.sync();
  return (first && second && byHand) || { first, second, byHand, inv: [s.inv.wheat, s.inv.egg, s.inv.carrot], got: s.coins - coins, spare, all };
});
await check('cold frames remove the winter slowdown; the lighthouse can be bought and is saved', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, i = G.farm.plotOf.findIndex((p) => p === 0);
  const grow = () => { const T = s.tiles[i]; T.t = 1; T.c = 'corn'; T.g = 0; T.h = 0; T.s = 0; for (let k = 0; k < 50; k++) { T.w = 60; G.farm.update(1 / 10, 0); } const g = T.g; T.c = 0; T.g = 0; return g; };
  game.setSeason('winter', true); s.frames = false; const cold = grow(); s.frames = true; const framed = grow(); s.frames = false;
  s.level = 9; s.coins = 20000; s.lighthouse = false; G.world.showLighthouse(false);
  game.buyUpgrade('lighthouse'); const lit = s.lighthouse && G.world.lighthouse.visible && s.coins === 5000;
  game.buyUpgrade('frames'); const bought = s.frames && s.coins === 1000;
  const back = game.adopt(JSON.parse(game.snapshot()));
  game.setSeason('spring', true); s.frames = false; s.lighthouse = false; G.world.showLighthouse(false);   // leave the farm as the later checks expect it
  return (Math.abs(cold / framed - 0.65) < 0.02 && lit && bought && back.lighthouse && back.frames) || { cold, framed, lit, bought };
});
await check('decorations: place, refuse bad spots, keep every path open, pick up for a refund, survive a reload', () => {
  const F = window.__farm, G = F.G, game = G.game, dec = G.decor; let s = G.state;
  s.coins = 1000; s.decor.length = 0; dec.sync(); G.player.place(F.config.L.spawn.x, F.config.L.spawn.z, 0);
  const ok = dec.place('bench', 6.5, -4, 0.5), onField = dec.place('gnome', 0, 3, 0), inHouse = dec.place('gnome', F.config.L.house.x, F.config.L.house.z, 0);
  s.coins = 10; const poor = dec.place('lamp', 7.5, -4.5, 0); s.coins = 1000;
  const first = ok === null && onField === 'spot' && inHouse === 'spot' && poor === 'coins' && s.decor.length === 1 && dec.items.length === 1 && !G.nav.free(6.5, -4);
  // wall off the market's front step with bales: the last one must be refused or the market must stay reachable
  const tries = []; for (const [x, z] of [[-1.5, -7.3], [1.5, -7.3], [0, -6.2], [-1.2, -6.4], [1.2, -6.4], [0, -7.3], [-0.6, -8.2], [0.6, -8.2]]) tries.push(dec.place('haybale', x, z, 0));
  G.controls.reset(); G.controls.tasks = [{ kind: 'it', it: G.interactables.find((it) => it.id === 'market') }];
  let k = 0; for (; k < 30 * 60 && G.ui.modal !== 'market'; k++) F.step(1 / 30);
  const reachable = G.ui.modal === 'market'; if (G.ui.modal) G.ui.closeModal();
  const before = s.coins, n = s.decor.length; dec.pickUp(dec.items[0]); const refund = s.coins - before === 120 && s.decor.length === n - 1 && G.nav.free(6.5, -4);
  game.begin(game.adopt(JSON.parse(game.snapshot()))); s = G.state;
  const reloaded = dec.items.length === s.decor.length && s.decor.length === n - 1;
  s.decor.length = 0; dec.sync();
  return (first && reachable && refund && reloaded && tries.includes('blocks')) || { first, tries, reachable, refund, reloaded, ok, onField, inHouse, poor };
});
await check('beachcombing: the tide leaves reachable finds; shells go in the bag, bottles hold a gift', () => {
  const F = window.__farm, G = F.G, game = G.game, beach = G.beach, L = F.config.L; let s = G.state;
  s.beach.length = 0; beach.sync();
  const n = beach.wash(9), capped = n === F.config.BEACH_MAX && s.beach.length === n && beach.items.length === n;
  const reachable = s.beach.every((b) => G.nav.free(b.x, b.z) && !!G.nav.findPath(L.spawn.x, L.spawn.z, b.x, b.z));
  const apart = s.beach.every((a, i) => s.beach.every((b, j) => i === j || Math.hypot(a.x - b.x, a.z - b.z) >= 5));
  s.beach[0].k = 'shell'; s.beach[1].k = 'bottle'; beach.sync();
  const shells = s.inv.shell || 0, coins = s.coins, seeds = Object.values(s.seeds).reduce((a, b) => a + b, 0);
  beach.collect(beach.items[0]); const gotShell = (s.inv.shell || 0) === shells + 1;
  beach.collect(beach.items[0]); const gift = s.coins > coins || Object.values(s.seeds).reduce((a, b) => a + b, 0) > seeds;
  const left = s.beach.length === n - 2 && beach.items.length === n - 2 && (s.stats.find || 0) >= 2;
  game.begin(game.adopt(JSON.parse(game.snapshot()))); s = G.state;
  const reloaded = G.beach.items.length === s.beach.length && s.beach.length === n - 2;
  // walk to one and pick it up for real
  const it = G.beach.items[0].it, before = s.beach.length; G.player.place(L.spawn.x, L.spawn.z, 0); G.controls.reset(); G.controls.tasks = [{ kind: 'it', it }];
  for (let k = 0; k < 30 * 90 && s.beach.length === before; k++) F.step(1 / 30);
  const walked = s.beach.length === before - 1;
  return (capped && reachable && apart && gotShell && gift && left && reloaded && walked) || { n, capped, reachable, apart, gotShell, gift, left, reloaded, walked };
});
await check('the farmhand picks, replants and waters by day, and goes home at night', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, farm = G.farm, C = F.config.CROPS;
  const mine = []; for (let i = 0; i < s.tiles.length; i++) if (farm.owned(i)) mine.push(i);
  for (const i of mine) { const T = s.tiles[i]; T.t = 1; T.s = 0; T.c = 0; T.g = 0; T.h = 0; T.w = 0; }
  const [a, b, c, d] = mine;
  Object.assign(s.tiles[a], { c: 'wheat', g: C.wheat.grow, w: 60 });      // ripe, seeds in the bag → picked and replanted
  Object.assign(s.tiles[b], { c: 'carrot', g: C.carrot.grow, w: 60 });    // ripe, no seeds → picked, left empty
  Object.assign(s.tiles[c], { c: 'tomato', g: C.tomato.grow, w: 60 });    // ripe and regrowing → picked, stays
  Object.assign(s.tiles[d], { c: 'corn', g: 3, w: 0 });                   // thirsty → watered
  farm.sync(); s.seeds.wheat = 1; s.seeds.carrot = 0; s.sel = 'shovel';   // even with the shovel selected
  const inv0 = [s.inv.wheat || 0, s.inv.carrot || 0, s.inv.tomato || 0], water0 = s.water;
  s.level = 8; s.coins = 6000; s.hand = false; s.time = 9 / 24; s.rain = null; G.rainF = 0; G.snowF = 0; game.setSeason('summer', true);
  game.buyUpgrade('hand'); const hired = s.hand && s.coins === 1000 && G.hand.root.visible && !G.hand.it.off;
  for (let k = 0; k < 30 * 18; k++) { s.time = 9 / 24; F.step(1 / 30); }   // long enough for one round, too short for anything to ripen again
  const picked = (s.inv.wheat || 0) > inv0[0] && (s.inv.carrot || 0) > inv0[1] && (s.inv.tomato || 0) > inv0[2];
  const after = [s.tiles[a].c === 'wheat' && s.tiles[a].g < C.wheat.grow && s.seeds.wheat === 0, s.tiles[b].c === 0, s.tiles[c].c === 'tomato' && s.tiles[c].h === 1, s.tiles[d].w > 0, s.water === water0, (s.stats.hand || 0) >= 3];
  for (let k = 0; k < 30 * 60; k++) { s.time = 22 / 24; F.step(1 / 30); }
  const home = !G.hand.root.visible && G.hand.it.off;
  for (let k = 0; k < 30 * 3; k++) { s.time = 8 / 24; F.step(1 / 30); }
  const back = G.hand.root.visible;
  s.hand = false; G.hand.sync(); s.sel = 'wheat'; game.setSeason('spring', true);
  return (hired && picked && after.every(Boolean) && home && back) || { hired, picked, after, home, back };
});
await check('fishing derby: the stand appears on its day, a contest scores catches and pays a prize', () => {
  const F = window.__farm, G = F.G, s = G.state, d = G.derby;
  s.day = 1; G.game.setSeason('spring', true); s.rod = true; F.step(1 / 30);
  const hidden = !d.group.visible && d.it.off && !G.colliders.includes(d.col);
  s.day = 5; G.game.setSeason('summer', true); s.derbyBest = 0; s.derbyPlace = 9; s.ach = s.ach.filter((a) => a !== 'derby'); F.step(1 / 30);
  const shown = d.group.visible && !d.it.off && G.colliders.includes(d.col) && d.isDay();
  const tryNoRod = (() => { const r = s.rod; s.rod = false; d.enter(); const off = !d.active; s.rod = r; return off; })();
  // walking to the stand starts the contest
  G.player.place(F.config.L.spawn.x, F.config.L.spawn.z, 0); G.controls.reset(); G.controls.tasks = [{ kind: 'it', it: d.it }];
  let k = 0; for (; k < 30 * 60 && !d.active; k++) F.step(1 / 30);
  const started = d.active && d.score === 0;
  if (!started) return { hidden, shown, tryNoRod, started, mode: G.mode, tasks: G.controls.tasks.length };
  d.left = 6;
  // real fish caught through Fishing.land() feed the score
  G.fishing.begin('sea'); const f = G.fishing;
  f.fish = 'tuna'; f.float.position.set(F.config.L.dock.x, 0, F.config.L.dock.z1 - 2); f.land(true);
  const scored = d.score > 0 && d.caught === 1 && (s.stats.fish || 0) > 0 && d.bestFish.id === 'tuna';
  const pts = d.score;
  d.catchFish('swordfish', 300, null); d.catchFish('swordfish', 300, null); const more = d.score > pts + 100;
  G.fishing.end();
  const coins = s.coins; for (let j = 0; j < 30 * 8 && d.active; j++) F.step(1 / 30);
  const parts = { off: !d.active, paid: s.coins > coins, best: s.derbyBest === d.score, place: s.derbyPlace === 1, ach: s.ach.includes('derby'), win: (s.stats.derbywin || 0) === 1, day: s.day, mode: G.mode };
  const done = [parts.off, parts.paid, parts.best, parts.place, parts.ach, parts.win].every(Boolean);
  const panel = document.querySelector('#derby-panel').classList.contains('hidden');
  s.day = 1; G.game.setSeason('spring', true); F.step(1 / 30);
  const gone = !d.group.visible && d.it.off;
  return (hidden && shown && tryNoRod && started && scored && more && done && panel && gone) || { hidden, shown, tryNoRod, started, scored, more, done, panel, gone, parts, score: d.score, place: s.derbyPlace, ach: s.ach, stats: { derbywin: s.stats.derbywin } };
});
await check('waking up shows a morning report; a natural day rollover does not', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game;
  if (G.ui.modal) G.ui.closeModal(); G.fishing.end(); G.decor.end(); G.mode = 'play';
  game.setSeason('summer', true); s.day = 8; s.time = 21 / 24; s.forecast = 'rain';
  const st = s.stats; s.mark = { earned: st.earned || 0, harvest: st.harvest || 0, order: st.order || 0, fish: st.fish || 0, make: st.make || 0 };
  st.earned = (st.earned || 0) + 120; st.harvest = (st.harvest || 0) + 5; st.order = (st.order || 0) + 2; st.fish = (st.fish || 0) + 3; st.make = (st.make || 0) + 1;
  game.trySleep(); const sleeping = G.mode === 'sleep'; G.ui.fade(false);   // skip the fade-out instead of waiting for it
  return (async () => { await new Promise((r) => setTimeout(r, 1900)); })().then(() => {
    const sheet = document.querySelector('#modal .sheet'); const text = sheet ? sheet.textContent : '';
    const opened = G.ui.modal === 'report' && !!sheet && text.includes('120') && text.includes('5') && text.includes('Day 9');
    G.ui.closeModal(); const after = G.mode === 'play';
    // a day that passes without sleeping must not open anything
    game.prevHour = 5.9; s.time = 6.01 / 24; G.ui.dirty = true; F.step(1 / 30);
    const quiet = !G.ui.modal;
    return (sleeping && opened && after && quiet) || { sleeping, opened, after, quiet, text: text.slice(0, 160) };
  });
});
await check('almanac has a farm-book tab with the farm totals', () => {
  const G = window.__farm.G; G.ui.openBook('stats');
  const n = document.querySelectorAll('#modal .stats-grid .stat').length, text = document.querySelector('#modal .stats-grid').textContent;
  const tabs = document.querySelectorAll('#modal .tabs .tab').length;
  G.ui.closeModal();
  return (n === 12 && tabs === 5 && (text.includes('Day') || text.includes('Dia'))) || { n, tabs, text: text.slice(0, 90) };
});
await check('neighbours dress for the weather and have something to say on their order cards', () => {
  const F = window.__farm, G = F.G, s = G.state;
  G.game.begin(G.game.adopt(JSON.parse(G.game.snapshot())));   // everyone at the market
  const vis = G.visitors.list[0], rain0 = G.rainF, snow0 = G.snowF, season0 = G.season;
  G.rainF = 1; G.snowF = 0; G.game.setSeason('summer', true); F.step(1 / 30);
  const umbrella = vis.umbrella.visible && !vis.scarf.visible;
  G.rainF = 0; G.snowF = 1; G.game.setSeason('winter', true); F.step(1 / 30);
  const scarf = vis.scarf.visible && vis.umbrella.visible;
  G.snowF = 0; G.game.setSeason('spring', true); F.step(1 / 30);
  const clear = !vis.scarf.visible && !vis.umbrella.visible;
  s.orders[0] = { who: 'hazel', item: 'wheat', qty: 2, coins: 90, xp: 6 }; G.visitors.sync();
  G.ui.openMarket('orders'); const lines = document.querySelectorAll('#modal .who-line').length;
  const greeting = document.querySelector('#modal .who-line').textContent.length > 10; G.ui.closeModal();
  G.rainF = rain0; G.snowF = snow0; G.game.setSeason(season0, true);
  return (umbrella && scarf && clear && lines === 3 && greeting) || { umbrella, scarf, clear, lines, greeting };
});
await check('Harvest all / Water all queue the right tiles, and the buttons keep up with the field', () => {
  const F = window.__farm, G = F.G, s = G.state, farm = G.farm, ctl = G.controls;
  if (G.ui.modal) G.ui.closeModal(); G.fishing.end(); G.decor.end(); G.mode = 'play';
  G.player.place(F.config.L.spawn.x, F.config.L.spawn.z, 0); ctl.tasks = [];
  const mine = []; for (let i = 0; i < s.tiles.length; i++) if (farm.owned(i)) mine.push(i);
  for (const i of mine) { const T = s.tiles[i]; T.t = 1; T.s = 0; T.c = 0; T.g = 0; T.h = 0; T.w = 60; }
  for (const i of mine.slice(0, 5)) Object.assign(s.tiles[i], { c: 'wheat', g: F.config.CROPS.wheat.grow });
  for (const i of mine.slice(5, 8)) Object.assign(s.tiles[i], { c: 'carrot', g: 4, w: 0 });
  s.water = 12; G.rainF = 0; G.snowF = 0; s.rain = null; farm.sync(); G.ui.clock(true);
  const shown = !document.querySelector('#bulk').classList.contains('hidden') && !document.querySelector('#bulk [data-bulk="harvest"]').classList.contains('hidden') && !document.querySelector('#bulk [data-bulk="water"]').classList.contains('hidden');
  const n = ctl.queueAll('harvest'); const queued = n === 5 && ctl.tasks.length === 5 && ctl.tasks.every((t) => t.kind === 'tile');
  let k = 0; for (; k < 30 * 70 && ctl.tasks.length; k++) { s.tiles.forEach((T) => { if (T.c) T.w = 60; }); F.step(1 / 30); }
  const done = ctl.tasks.length === 0 && (s.inv.wheat || 0) + (s.inv.carrot || 0) >= 5;
  for (const i of mine.slice(5, 8)) s.tiles[i].w = 0;   // make them thirsty again
  const nw = ctl.queueAll('water'); const queuedWater = nw === 3 && ctl.tasks.length === 3;
  s.water = 0; G.ui.clock(true); const noWater = document.querySelector('#bulk [data-bulk="water"]').classList.contains('hidden');
  ctl.tasks = []; s.water = 12;
  return (shown && queued && done && queuedWater && noWater) || { shown, queued, done, queuedWater, noWater, n, nw, inv: [s.inv.wheat, s.inv.carrot] };
});
await check('three farm slots: saves are independent and old saves stay in slot 1', () => {
  const F = window.__farm, G = F.G, game = G.game;
  const keys = [0, 1, 2].map((i) => game.key(i));
  try { for (let i = 0; i < 3; i++) localStorage.removeItem(keys[i]); } catch (e) { return 'storage unavailable'; }
  const old = game.slot(); game.selectSlot(0);
  G.mode = 'play'; G.game.setFarm('First Farm'); G.state.day = 4; G.state.level = 3; game.save();
  game.selectSlot(1); const empty = !game.hasSave() && G.state.day === 1 && G.state.level === 1 && G.state.farm === '';
  G.mode = 'play'; G.game.setFarm('Second Farm'); G.state.day = 9; G.state.level = 7; game.save();
  game.selectSlot(2); const third = !game.hasSave();
  G.ui.showTitle(game.hasSave()); const buttons = document.querySelectorAll('#title .t-slots button').length;
  const info = [0, 1, 2].map((i) => game.slotInfo(i));
  game.selectSlot(0); G.ui.showTitle(true);
  const back = G.state.farm === 'First Farm' && G.state.day === 4 && G.state.level === 3 && game.hasSave();
  const oldKey = !!localStorage.getItem('meadowlark-farm-save-v1');
  game.selectSlot(old); G.mode = 'play';
  return (empty && third && buttons === 3 && info[0].farm.includes('First') && info[1].farm.includes('Second') && info[2] === null && back && oldKey) || { empty, third, buttons, info, back, oldKey };
});
await check('photo album: a photo is saved, can be opened and the album can be cleared', () => {
  const F = window.__farm, G = F.G;
  if (G.ui.modal) G.ui.closeModal(); G.fishing.end(); G.decor.end(); G.photo.exit(); G.mode = 'play';
  G.photo.enter(); const png = G.photo.take();
  const saved = typeof png === 'string' && png.startsWith('data:image/png') && G.photo.last === png;
  G.photo.exit();
  G.ui.openBook('photos');
  const thumbs = document.querySelectorAll('#modal .album .ph').length;
  const one = thumbs >= 1;   // the album persists across tests in this page
  document.querySelector('#modal .album .ph').click();
  const opened = G.ui.modal === 'photoview' && !!document.querySelector('#modal .ph-full img');
  document.querySelector('#modal [data-act="booktab"][data-id="photos"]').click();
  const back = G.ui.modal === 'book' && G.ui.bookTab === 'photos';
  const before = document.querySelectorAll('#modal .album .ph').length;
  document.querySelector('#modal [data-act="albumclear"]').click();
  document.querySelector('#modal [data-act="albumclear2"]').click();
  const cleared = document.querySelectorAll('#modal .album .ph').length === 0 && !!document.querySelector('#modal .nothing');
  G.ui.closeModal();
  return (saved && one && opened && back && cleared) || { saved, thumbs, opened, back, before };
});
await check('malformed saves, junk codes and blocked storage are handled without breaking the farm', () => {
  const F = window.__farm, G = F.G, game = G.game;
  const bad = [null, 0, 'x', [], {}, { v: 1 }, { v: 2 }, { v: 2, tiles: [1] }, { v: 3, tiles: [] }, { v: 2, tiles: Array(96).fill({}), seeds: null, inv: {}, plots: [] }];
  const refused = bad.every((x) => game.adopt(x) === null);
  const junk = ['', 'not a code', 'MLF1.!!!', 'MLF1.' + btoa('{"v":2}'), '{"v":9}'].every((x) => game.importCode(x) === false);
  const snapshot = game.exportCode(), roundTrip = game.importCode(snapshot) === true;
  const setItem = Storage.prototype.setItem;
  let blocked = false;
  try { Storage.prototype.setItem = () => { throw new Error('blocked'); }; blocked = game.save() === false && game.exportCode().startsWith('MLF1.'); } catch (e) { blocked = false; } finally { Storage.prototype.setItem = setItem; }
  const alive = !!(G.state && G.state.tiles && G.farm && G.ui) && typeof G.game.quest === 'function';
  F.step(1 / 30);
  return (refused && junk && roundTrip && blocked && alive && !window.__errors) || { refused, junk, roundTrip, blocked, alive };
});
await check('travel stops: place one in each pen and travel between them', () => {
  const F = window.__farm, G = F.G, s = G.state, tr = G.transit, L = F.config.L;
  const coop = { x: (L.coopYard.x0 + L.coopYard.x1) / 2, z: (L.coopYard.z0 + L.coopYard.z1) / 2 };
  const pasture = { x: (L.pasture.x0 + L.pasture.x1) / 2, z: (L.pasture.z0 + L.pasture.z1) / 2 };
  s.transit.length = 0; tr.sync(); G.player.place(L.spawn.x, L.spawn.z, 0); G.mode = 'play'; if (G.ui.modal) G.ui.closeModal();
  s.level = Math.max(s.level, 5); s.coins = 5000;
  const outOfZone = tr.place(6, 4), locked = (() => { const l = s.level; s.level = 1; const w = tr.place(coop.x, coop.z); s.level = l; return w; })();
  const first = tr.place(coop.x, coop.z), coinsAfter = s.coins;
  const again = tr.place(coop.x + 1, coop.z + 1);
  const second = tr.place(pasture.x, pasture.z);
  const placed = s.transit.length === 2 && tr.stops.length === 2 && coinsAfter === 4000 && s.coins === 3000 && s.stats.transit === 2;
  const refuse = outOfZone === 'zone' && locked === 'locked' && again === 'full';
  // travelling: stand at one stop, press the action, and end up inside the other pen
  G.player.place(coop.x + 1.2, coop.z, 0); G.controls.reset();
  const stop = tr.stops.find((x) => x.rec.zone === 'coop').it;
  stop.act();
  return (async () => { await new Promise((r) => setTimeout(r, 1200)); })().then(() => {
    const p = G.player.pos, lands = p.x > L.pasture.x0 && p.x < L.pasture.x1 && p.z > L.pasture.z0 && p.z < L.pasture.z1;
    const tripped = (s.stats.trip || 0) === 1 && G.mode === 'play' && G.nav.free(p.x, p.z);
    const lonely = (() => { const keep = s.transit.pop(); tr.sync(); const it = tr.stops[0].it; it.act(); const stayed = G.player.pos.x > L.pasture.x0; s.transit.push(keep); tr.sync(); return stayed; })();
    s.transit.length = 0; tr.sync();
    return (refuse && first === null && second === null && placed && lands && tripped && lonely) || { outOfZone, locked, first, again, second, placed, lands, tripped, lonely, coins: s.coins };
  });
});
await check('finishing the square tours the camera over it and hands it back', () => {
  const F = window.__farm, G = F.G, s = G.state;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play'; s.level = 6; s.coins = 20000;
  s.community = { given: 3000 }; s.communityStage = 2; G.community.sync();
  const cam = G.cam, before = { dist: cam.tDist, pitch: cam.tPitch };
  G.game.contribute(1000);
  const during = !!cam.focus && Math.abs(cam.tDist - 12) < 0.01 && G.community.stage === 3 && s.communityStage === 3;
  // let the tour expire (it is timed on the real clock)
  const wait = new Promise((r) => setTimeout(r, 7000));
  return wait.then(() => {
    F.step(1 / 30);
    const back = !cam.focus && Math.abs(cam.tDist - before.dist) < 0.01 && Math.abs(cam.tPitch - before.pitch) < 0.01;
    s.community = { given: 0 }; s.communityStage = 0; G.community.sync(); s.coins = 1000;
    return (during && back) || { during, back, focus: cam.focus, dist: cam.tDist };
  });
});
await check('saving: Ctrl+S saves, a broken storage is reported once and recovers, settings can be reset', () => {
  const F = window.__farm, G = F.G, game = G.game;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play';
  const original = Storage.prototype.setItem, originalGet = Storage.prototype.getItem;
  const okSave = game.save() === true && game.saveState.ok === true && /now|0s/.test(game.savedAgo() || '');
  Storage.prototype.setItem = () => { throw new Error('quota'); };
  let reported = 0; const toast = G.ui.toast.bind(G.ui); G.ui.toast = (html, kind, secs) => { if (String(html).includes('Saving is not possible')) reported++; return toast(html, kind, secs); };
  const failed = game.save() === false && game.saveState.ok === false && game.saveState.tries === 1;
  game.save(); const once = reported === 1;   // a second failure must not toast again
  const status = (G.ui.openSettings(), document.querySelector('#modal .save-state').classList.contains('bad')); G.ui.closeModal();
  Storage.prototype.setItem = original; G.ui.toast = toast;
  const recovered = game.save() === true && game.saveState.ok === true && reported === 1;
  const savedViaKey = (() => { G.mode = 'play'; G.controls.keydown({ code: 'KeyS', ctrlKey: true, preventDefault() {}, repeat: false, target: document.body }); return game.saveState.ok === true; })();
  // a truncated write counts as a failure too
  Storage.prototype.getItem = () => 'short'; const trunc = game.save() === false;
  Storage.prototype.getItem = originalGet;
  G.ui.openSettings(); const hasReset = !!document.querySelector('#modal [data-act="reset"]'); G.ui.closeModal();
  game.save();
  return (okSave && failed && once && status && recovered && savedViaKey && trunc && hasReset) || { okSave, failed, once, status, recovered, savedViaKey, trunc, hasReset, st: game.saveState };
});
await check('a stuck farm gets rescued; a working farm does not', () => {
  const F = window.__farm, G = F.G, s = G.state, C = F.config;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play';
  const mine = G.farm.plotOf.findIndex((p) => p === 0);
  const clear = () => { for (const id of C.CROP_IDS) s.seeds[id] = 0; for (const id of C.ITEM_IDS) s.inv[id] = 0; s.coins = 0; s.sprinklers = 0; s.tiles.forEach((T) => Object.assign(T, { t: 1, w: 0, c: 0, g: 0, h: 0, s: 0 })); s.stuckT = 0; };
  // nothing growing, nothing to sell, no seeds, no coins → after a while a neighbour helps
  clear(); for (let i = 0; i < 30 * 30; i++) F.step(1 / 30);
  const rescued = s.seeds.wheat === 4 && (s.rescues || 0) === 1 && s.stuckT === 0;
  // a farm with something to sell is not rescued
  clear(); s.inv.wheat = 3; for (let i = 0; i < 30 * 40; i++) F.step(1 / 30);
  const notRescued = s.seeds.wheat === 0 && (s.rescues || 0) === 1;
  // neither is one with a crop in the ground
  clear(); s.tiles[mine].c = 'wheat'; s.tiles[mine].g = 0; for (let i = 0; i < 30 * 40; i++) F.step(1 / 30);
  const growing = (s.rescues || 0) === 1;
  clear();
  return (rescued && notRescued && growing) || { rescued, notRescued, growing, seeds: s.seeds.wheat, rescues: s.rescues || 0 };
});
await check('the pause menu offers sleep at night and names the fair', () => {
  const F = window.__farm, G = F.G, s = G.state, ui = G.ui;
  if (ui.modal) ui.closeModal(); G.mode = 'play';
  s.time = 21 / 24; ui.openMenu();
  const atNight = [...document.querySelectorAll('#modal [data-act="sleep"]')].length === 1;
  ui.closeModal(); s.time = 12 / 24; ui.openMenu();
  const atNoon = document.querySelectorAll('#modal [data-act="sleep"]').length === 0 && /after 7 PM|19h/.test(document.querySelector('#modal .hint').textContent);
  ui.closeModal();
  s.day = 5; G.game.setSeason('summer', true); ui.openMenu();
  const fair = !!document.querySelector('#modal .hint.star') && document.querySelector('#modal .hint.star').textContent.includes('Fishing Derby');
  ui.closeModal(); s.time = 12 / 24; G.game.setSeason('spring', true); s.day = 1;
  return (atNight && atNoon && fair) || { atNight, atNoon, fair };
});
await check('the town square: three stages, neighbourly first gift, and the perks they bring', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, r = G.communityRules;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play'; s.level = 9;
  s.community = { given: 0 }; s.communityStage = 0; G.community.sync(); s.coins = 20000;
  // a first gift brings a neighbourly quarter; later gifts do not
  const give1 = game.contribute(400); const afterFirst = s.community.given;
  const give2 = game.contribute(100); const afterSecond = s.community.given;
  const gift = afterFirst === 400 + r.neighbourGift(400, 0) && give1 === 400 && give2 === 100 && afterSecond === afterFirst + 100;
  // finishing stage 1 makes orders bigger and pays a tenth more…
  s.community.given = r.STAGES[0].at; G.community.sync(); game.communityStage(1);
  const big = game.genOrder();
  const plain = (() => { const keep = s.communityStage; s.communityStage = 0; const o = game.genOrder(); s.communityStage = keep; return o; })();
  // … stage 2 adds a tip on delivery, stage 3 a workshop slot
  s.communityStage = 2; const before = s.coins; s.orders[0] = { who: 'mabel', item: 'wheat', qty: 1, coins: 200, xp: 5 }; s.inv.wheat = 1;
  game.deliverOrder(0); const tipped = s.coins - before;
  const slotsBefore = G.game.shopSlots(); s.communityStage = 3; const slotsAfter = G.game.shopSlots();
  s.community.given = r.TOTAL; G.community.sync();   // finish the square
  const built = G.community.stage === 3 && s.communityStage === 3;
  const ui = (G.ui.openCommunity(), document.querySelectorAll('#modal .cs').length === 3 && !!document.querySelector('#modal .cs-progress')); G.ui.closeModal();
  s.community = { given: 0 }; s.communityStage = 0; G.community.sync(); s.coins = 1000;
  return (gift && big.qty > 0 && plain.qty > 0 && tipped === 230 && slotsAfter === slotsBefore + 1 && built && ui) || { gift, afterFirst, afterSecond, tipped, slotsBefore, slotsAfter, built, ui, bigQty: big.qty, plainQty: plain.qty, bigCoins: big.coins, plainCoins: plain.coins };
});
await check('the farm throws itself a birthday once a year, with a parcel and fireworks', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, B = F.config.BIRTHDAY;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play';
  s.day = B.every; s.birthdays = 0; const coins = s.coins, seeds = Object.values(s.seeds).reduce((a, b) => a + b, 0);
  game.newDay();   // day B.every + 1 is the first birthday
  const got = s.coins > coins && Object.values(s.seeds).reduce((a, b) => a + b, 0) === seeds + 6 && s.birthdays === 1 && game.fireT > 0 && (s.stats.birthday || 0) === 1;
  const quiet = (() => { const c = s.coins; game.newDay(); return s.coins === c; })();
  return (got && quiet) || { got, quiet, coins: s.coins, birthdays: s.birthdays };
});
await check('the clock plays today\'s forecast when tapped, and waking up plays it too', () => {
  const F = window.__farm, G = F.G, s = G.state;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play';
  let played = [];
  const audio = G.audio, real = audio.forecast.bind(audio);
  audio.forecast = (w) => { played.push(w); return real(w); };
  s.rain = { kind: 'storm', at: 0.4, left: 10, on: false, done: false };
  document.getElementById('clock').click();
  const tapped = played[played.length - 1] === 'storm';
  const toast = [...document.querySelectorAll('#toasts .toast')].some((n) => /Today: a thunderstorm|Today:/.test(n.textContent));
  s.rain = null; s.forecast = 'snow';
  document.getElementById('clock').click();
  const tomorrows = played[played.length - 1] === 'snow';
  s.time = 21 / 24; const before = played.length; G.game.trySleep(); G.ui.fade(false);
  audio.forecast = real;
  return (async () => { await new Promise((r) => setTimeout(r, 30)); })().then(() => {
    const onWake = played.length >= before;   // the chime is played when the new day is rolled
    audio.forecast = real; s.rain = null; s.forecast = undefined; s.time = 12 / 24; G.mode = 'play';
    return (tapped && toast && tomorrows && onWake) || { tapped, toast, tomorrows, played };
  });
});
await check('the woodsman cuts logs by day, stacks them by the barn and they can be collected', () => {
  const F = window.__farm, G = F.G, s = G.state, game = G.game, w = G.woodcut, C = F.config.WOODCUT;
  if (G.ui.modal) G.ui.closeModal(); G.mode = 'play';
  s.level = 8; s.coins = 8000; s.woodcut = false; s.logs = 0; G.woodcut.sync();
  game.buyUpgrade('woodcut'); const hired = s.woodcut && s.coins === 8000 - C.cost;
  s.time = 9 / 24; G.woodcut.sync(); const atWork = w.root.visible && !w.it.off && G.nav.free(w.root.position.x, w.root.position.z);   // and standing somewhere walkable
  // let him cut for a while (the loop counts logs while he is at work)
  for (let k = 0; k < 30 * 120; k++) { s.time = 9 / 24; F.step(1 / 30); if (s.logs >= 20) break; }
  const cut = s.logs >= 20 && w.piles.length === 2 && game.woodPiles() === 2;
  const coins = s.coins; w.talk();   // collect from him
  const collected = s.coins > coins && s.logs === 0 && w.piles.length === 0;
  s.time = 20 / 24; G.woodcut.sync(); const home = !w.root.visible && w.it.off;
  s.woodcut = false; s.logs = 0; G.woodcut.sync(); s.time = 12 / 24;
  return (hired && atWork && cut && collected && home) || { hired, atWork, cut, collected, home, logs: s.logs, piles: w.piles.length, coins: s.coins };
});
await check('version-1 saves migrate: goal index becomes a list of finished goals', () => {
  const G = window.__farm.G, old = JSON.parse(G.game.snapshot());
  old.v = 1; old.quest = 9; delete old.qdone; delete old.shops; delete old.slots;
  const s = G.game.adopt(old);
  return (s && s.v === 2 && s.qdone.length === 9 && s.qdone[8] === 'chicken' && Array.isArray(s.shops.mill) && s.slots === 0 && G.game.adopt({ v: 3 }) === null) || s;
});
await check('a year passes: four seasons, weather, no errors', () => {
  const F = window.__farm, G = F.G, seen = new Set(), wx = new Set(), start = G.state.day;
  const snowU = [];
  for (let k = 0; k < 30 * 330 * 13 && G.state.day < start + 13; k++) {
    F.step(1 / 15);
    seen.add(G.season); if (G.state.rain && G.state.rain.on) wx.add(G.state.rain.kind);
    if (G.season === 'winter') snowU.push(G.world.look.snow);
  }
  return (seen.size === 4 && snowU.length > 0 && snowU.every((v) => v === 1) && G.state.day >= start + 13) || { seen: [...seen], wx: [...wx], day: G.state.day };
});
await check('seasonal growth: a tomato grows faster in summer than in winter', () => {
  const F = window.__farm, G = F.G, s = G.state, i = G.farm.plotOf.findIndex((p) => p === 0);
  const grow = (season) => { G.game.setSeason(season, true); const T = s.tiles[i]; T.t = 1; T.c = 'tomato'; T.g = 0; T.h = 0; T.w = 60; for (let k = 0; k < 60; k++) { T.w = 60; G.farm.update(1 / 10, 0); } const g = T.g; T.c = 0; T.g = 0; return g; };
  const a = grow('summer'), b = grow('winter'), c = grow('spring');
  return (a > c && c > b && Math.abs(a / c - 1.3) < 0.02 && Math.abs(b / c - 0.65) < 0.02) || [a, b, c];
});
await check('a full in-game day passes without errors', () => { const F = window.__farm, d = F.G.state.day; for (let k = 0; k < 30 * 330; k++) F.step(1 / 30); return F.G.state.day > d || F.G.state.day; });
await check('frames are being rendered, and none of them threw', () => (window.__frames > 5 && !window.__errors) || { frames: window.__frames, errors: window.__errors });

if (errors.length) { failed++; console.log('FAIL page errors:'); for (const e of [...new Set(errors)].slice(0, 10)) console.log('   ' + e); }
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall browser checks passed');
process.exit(failed ? 1 : 0);
