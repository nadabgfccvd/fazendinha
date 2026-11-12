// Performance guard rails. Not a benchmark: each budget is several times the number measured on the
// development box, so it only fails if something has become dramatically slower.
//   npm run build && node test/perf.mjs
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 450 } })).newPage();
await page.addInitScript(() => { window.__LOCKQ = true; });
await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });

const result = await page.evaluate(() => {
  const F = window.__farm, G = F.G;
  const ms = (fn) => { const t0 = performance.now(); const r = fn(); return [performance.now() - t0, r]; };
  G.state.help = true; F.startPlay(); if (G.ui.modal) G.ui.closeModal();
  G.mode = 'play'; G.state.coins = 50000; G.state.level = 9;
  // warm up the JIT and the caches
  G.world.buildNav(); G.game.save();
  const nav = ms(() => G.world.buildNav())[0];
  const [placeTotal, placed] = ms(() => {
    let n = 0;
    for (let i = 0; i < 6; i++) { G.state.coins = 50000; if (G.decor.place('fence', 4 + i * 1.5, -12, 0) === null) n++; }
    return n;
  });
  const single = placeTotal / 6;
  const reload = ms(() => G.game.begin(G.game.adopt(JSON.parse(G.game.snapshot()))))[0];
  const save = ms(() => G.game.save())[0];
  const [stepTotal] = ms(() => { for (let i = 0; i < 600; i++) F.step(1 / 30); });
  const sheet = ms(() => { G.ui.openMarket('upgrades'); G.ui.closeModal(); })[0];
  return { nav, single, placed, reload, save, step: stepTotal / 600, sheet, cells: G.nav.blocked.length };
});
await browser.close();

const budgets = [
  ['grid rebuild (buildNav)', result.nav, 40],
  ['placing one decoration', result.single, 30],
  ['reloading a save (Game.begin)', result.reload, 150],
  ['saving the farm', result.save, 60],
  ['one simulated step (all systems)', result.step, 3],
  ['opening and closing a sheet', result.sheet, 40],
];
let failed = 0;
console.log(`nav grid: ${result.cells} cells · placed ${result.placed}/6 fences\n`);
for (const [name, value, budget] of budgets) {
  const ok = value <= budget;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${value.toFixed(1)} ms (budget ${budget} ms)`);
}
console.log(failed ? `\n${failed} budget(s) exceeded` : '\nall performance budgets met');
process.exit(failed ? 1 : 0);
