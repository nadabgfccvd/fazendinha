// Real-input test: drives the built game with an actual mouse and keyboard (no API shortcuts)
// to make sure picking, the HUD and the sheets respond to a player's hands.
//   npm run build && node test/input.mjs
// Input is real (DOM events from Playwright's mouse and keyboard); time is not: software WebGL renders
// about one frame a second, so the test advances the simulation itself with __farm.step().
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 }, locale: 'en-US' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { window.__LOCKQ = true; });
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });

let failed = 0;
const ok = (name, cond, extra = '') => { if (!cond) failed++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' → ' + JSON.stringify(extra)}`); };
const G = (fn, arg) => page.evaluate(fn, arg);
/** Advance the game by `sec` seconds of simulated time. */
const advance = (sec) => G((n) => { const F = window.__farm; for (let i = 0; i < n; i++) F.step(1 / 30); }, Math.round(sec * 30));
/** Advance until fn(arg) is true (checked twice a simulated second), for at most `max` simulated seconds. */
const until = async (fn, arg, max = 30) => { for (let k = 0; k < max * 2; k++) { if (await G(fn, arg)) return true; await advance(0.5); await page.waitForTimeout(20); } return G(fn, arg); };
// screen position of a world point
const screen = (x, y, z) => G(([x, y, z]) => { const p = window.__farm.G.ui.project({ x, y, z }); return [p.x, p.y]; }, [x, y, z]);
const tilePos = (i) => G((i) => { const f = window.__farm.G.farm; return [f.cx[i], 0.1, f.cz[i]]; }, i);

// title → pick a different farm slot with the mouse, then back
ok('the title screen shows three farm slots', await G(() => document.querySelectorAll('#title .t-slots button').length === 3));
await page.click('#title .t-slots button[data-id="1"]');
ok('clicking a slot switches farms', await G(() => document.querySelector('#title .t-slots button.on').dataset.id === '1'));
await page.click('#title .t-slots button[data-id="0"]');

// title → play, with the mouse
await page.click('#title [data-act="play"]');
// a slow machine can already have opened the first-run sheet by the time we look
ok('Play button starts the game', await G(() => window.__farm.G.mode === 'play' || window.__farm.G.ui.modal === 'look'));
ok('a new farm opens the name-and-look sheet', await page.waitForFunction(() => window.__farm.G.ui.modal === 'look', null, { timeout: 15000 }).then(() => true, () => false));
await page.fill('#farm-name', 'Test Acres');
await page.click('#modal .sw[data-id="shirt"][data-n="1"]');
ok('typing a farm name and clicking a swatch work', await G(() => { const s = window.__farm.G.state; return s.farm === 'Test Acres' && s.look.shirt === 1; }));
await page.click('#modal [data-act="close"]');
ok('the welcome follows', await page.waitForFunction(() => window.__farm.G.ui.modal === 'help', null, { timeout: 10000 }).then(() => true, () => false));
await page.keyboard.press('Enter');
ok('Enter closes the welcome', await until(() => window.__farm.G.mode === 'play' && !window.__farm.G.ui.modal, null, 5));
await advance(2);

// click a field tile → the farmer walks over and tills it
const first = await G(() => window.__farm.G.farm.plotOf.findIndex((p) => p === 0));
let [sx, sy] = await screen(...(await tilePos(first)));
await page.mouse.move(sx, sy); await advance(0.2);
ok('hovering a tile shows a tooltip', await G(() => document.querySelector('#tip').classList.contains('show')));
await page.mouse.click(sx, sy);
ok('clicking a tile tills it', await until((i) => window.__farm.G.state.tiles[i].t === 1, first, 20), await G((i) => window.__farm.G.state.tiles[i], first));

// drag across three tiles → all three get tilled
const [a, b] = [first + 1, first + 3];
const pa = await screen(...(await tilePos(a))), pb = await screen(...(await tilePos(b)));
await page.mouse.move(pa[0], pa[1]); await page.mouse.down(); await page.mouse.move((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, { steps: 6 }); await page.mouse.move(pb[0], pb[1], { steps: 6 }); await page.mouse.up();
ok('dragging across tiles queues them all', await until(([a, b]) => { const t = window.__farm.G.state.tiles; return t[a].t && t[a + 1].t && t[b].t; }, [a, b], 30));

// keyboard: Space plants where the farmer stands; number keys pick seeds
await page.keyboard.press('Digit2');
ok('pressing 2 selects carrot seeds', await G(() => window.__farm.G.state.sel === 'carrot'));
await page.click('#slots .slot[data-sel="wheat"]');
ok('clicking the hotbar selects wheat', await G(() => window.__farm.G.state.sel === 'wheat'));
await page.keyboard.down('Space');
ok('holding Space plants a seed', await until(() => window.__farm.G.state.tiles.some((T) => T.c), null, 15));
await page.keyboard.up('Space');

// WASD moves the farmer
const before = await G(() => { const p = window.__farm.G.player.pos; return [p.x, p.z]; });
await page.keyboard.down('KeyD'); await advance(1.2); await page.keyboard.up('KeyD');
const after = await G(() => { const p = window.__farm.G.player.pos; return [p.x, p.z]; });
ok('holding D walks the farmer to the right', after[0] - before[0] > 0.8, { before, after });

// click the market stall → the farmer walks there and the sheet opens; tabs and Esc work
[sx, sy] = await screen(0, 2.2, -9.4);
await page.mouse.click(sx, sy);
await advance(1);
ok('clicking the market stall opens the market', await until(() => window.__farm.G.ui.modal === 'market', null, 30));
await page.click('#modal .tab[data-id="seeds"]');
ok('the Seeds tab opens', await G(() => window.__farm.G.ui.tab === 'seeds' && !!document.querySelector('#modal [data-act="seed"]')));
const coins = await G(() => window.__farm.G.state.coins);
await page.click('#modal [data-act="seed"][data-id="wheat"][data-n="1"]');
ok('buying a seed with a click costs coins', await G((c) => window.__farm.G.state.coins === c - 4, coins));
await page.keyboard.press('Escape');
ok('Esc closes the market', await G(() => window.__farm.G.mode === 'play'));

// Ctrl+S saves from the keyboard
await page.keyboard.press('Control+KeyS');
ok('Ctrl+S saves the farm', await G(() => window.__farm.G.game.saveState.ok === true));

// the mini-map toggles with N
const mapBefore = await G(() => !document.getElementById('minimap').classList.contains('hidden'));
await page.keyboard.press('KeyN');
ok('N hides the mini-map', await G(() => document.getElementById('minimap').classList.contains('hidden')));
await page.keyboard.press('KeyN');
ok('N shows it again', await G((b) => !document.getElementById('minimap').classList.contains('hidden') === b, mapBefore));

// bulk buttons with a real mouse, and their keyboard shortcuts
await G(() => {
  const G = window.__farm.G, s = G.state, f = G.farm;
  if (G.ui.modal) G.ui.closeModal(); G.fishing.end(); G.decor.end(); G.mode = 'play'; G.controls.tasks = [];
  const ids = []; for (let i = 0; i < s.tiles.length; i++) if (f.owned(i)) ids.push(i);
  for (const i of ids) { const T = s.tiles[i]; T.t = 1; T.s = 0; T.c = 0; T.g = 0; T.w = 60; }
  for (const i of ids.slice(0, 3)) Object.assign(s.tiles[i], { c: 'wheat', g: window.__farm.config.CROPS.wheat.grow });
  s.water = 12; G.rainF = 0; G.snowF = 0; s.rain = null; f.sync(); G.ui.clock(true);
});
await page.click('#bulk [data-bulk="harvest"]');
ok('clicking Harvest all queues the ripe crops', await G(() => window.__farm.G.controls.tasks.length === 3), await G(() => window.__farm.G.controls.tasks.length));
await G(() => { window.__farm.G.controls.tasks = []; });
await page.keyboard.press('KeyG');
ok('G does the same from the keyboard', await G(() => window.__farm.G.controls.tasks.length === 3));
await G(() => { window.__farm.G.controls.tasks = []; });

// keyboard only: Tab to a button inside the market, Enter to press it
await page.keyboard.press('KeyB');
ok('B opens the market', await G(() => window.__farm.G.ui.modal === 'market'));
await page.keyboard.press('Digit2');
const seedsBefore = await G(() => window.__farm.G.state.seeds.wheat);
let reached = false;
for (let k = 0; k < 48 && !reached; k++) { await page.keyboard.press('Tab'); reached = await G(() => { const a = document.activeElement; return !!a && a.dataset && a.dataset.act === 'seed' && a.dataset.id === 'wheat' && a.dataset.n === '1'; }); }
await page.keyboard.press('Enter');
ok('Tab reaches a Buy button and Enter presses it', reached && await G((n) => window.__farm.G.state.seeds.wheat === n + 1, seedsBefore));
await page.keyboard.press('Escape');

// HUD buttons
await page.click('#b-book');
ok('the book button opens the almanac', await G(() => window.__farm.G.ui.modal === 'book'));
await page.click('#modal .x');
await page.click('#b-menu');
ok('the menu button pauses', await G(() => window.__farm.G.ui.modal === 'menu' && window.__farm.G.mode === 'menu'));
await page.click('#modal [data-act="settings"]');
await page.click('#modal [data-act="lang"][data-id="pt"]');
ok('switching to Portuguese from the settings', await G(() => document.querySelector('#modal h2').textContent === 'Configurações'));
await page.click('#modal [data-act="lang"][data-id="en"]');
await page.keyboard.press('Escape');

// mouse wheel zooms, right-drag rotates
const cam0 = await G(() => [window.__farm.G.cam.tDist, window.__farm.G.cam.tYaw]);
await page.mouse.move(480, 300); await page.mouse.wheel(0, 400);
await page.mouse.down({ button: 'right' }); await page.mouse.move(600, 300, { steps: 5 }); await page.mouse.up({ button: 'right' });
const cam1 = await G(() => [window.__farm.G.cam.tDist, window.__farm.G.cam.tYaw]);
ok('wheel zooms out and right-drag turns the camera', cam1[0] > cam0[0] && cam1[1] !== cam0[1], { cam0, cam1 });

// fishing with a real mouse: hold and release
await G(() => { const F = window.__farm, G = F.G; G.state.rod = true; G.fishing.begin('sea'); });
ok('fishing mode is on', await G(() => window.__farm.G.mode === 'fish'));
let caught = false;
await page.mouse.move(480, 320);
for (let k = 0; k < 900 && !caught; k++) {
  const st = await G(() => { const f = window.__farm.G.fishing; return { s: f.state, hold: f.state === 'reel' ? f.fx > f.zone.x + f.zone.v * 0.12 : false, held: f.held, n: window.__farm.G.state.stats.fish || 0 }; });
  if (st.n > 0) { caught = true; break; }
  if (st.s === 'bite') { await page.mouse.down(); }
  else if (st.s === 'reel') { if (st.hold && !st.held) await page.mouse.down(); else if (!st.hold && st.held) await page.mouse.up(); }
  await advance(0.1);
}
await page.mouse.up();
ok('a fish is landed by holding and releasing the mouse button', caught);
await page.keyboard.press('Escape');
ok('Esc stops fishing', await G(() => window.__farm.G.mode === 'play'));

// decorations with the mouse: Market → Decor → Place, then click the ground
await G(() => { const G = window.__farm.G; G.state.coins = 500; G.state.decor.length = 0; G.decor.sync(); G.player.place(4, -5, 0); });   // back from the dock to the middle of the farm
await advance(3);
await page.keyboard.press('KeyB'); await page.keyboard.press('Digit6');
await page.click('#modal [data-act="decor"][data-id="gnome"]');
ok('choosing a decoration starts placing', await G(() => window.__farm.G.mode === 'place' && !document.querySelector('#place').classList.contains('hidden')));
const spot = await screen(7, 0.1, -4);
await page.mouse.move(spot[0], spot[1]); await page.keyboard.press('KeyR'); await page.mouse.click(spot[0], spot[1]);
ok('clicking the ground puts the gnome down (turned with R)', await G(() => { const d = window.__farm.G.state.decor; return d.length === 1 && d[0].id === 'gnome' && Math.hypot(d[0].x - 7, d[0].z + 4) < 0.8 && d[0].r > 0.7 && window.__farm.G.state.coins === 300; }), await G(() => window.__farm.G.state.decor));
await page.keyboard.press('Escape');
ok('Esc finishes placing', await G(() => window.__farm.G.mode === 'play'));

// photo mode with keys
await page.keyboard.press('KeyC');
ok('C opens photo mode', await G(() => window.__farm.G.mode === 'photo'));
await page.click('#photo [data-set="season"][data-id="winter"]');
ok('picking winter in photo mode changes the island', await G(() => window.__farm.G.season === 'winter'));
await page.keyboard.press('Escape');
ok('Esc leaves photo mode and restores the season', await G(() => window.__farm.G.mode === 'play' && window.__farm.G.season === 'spring'));

ok('no page errors, no frame that threw', errors.length === 0 && !(await G(() => window.__errors)), errors.slice(0, 3));
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall input checks passed');
process.exit(failed ? 1 : 0);
