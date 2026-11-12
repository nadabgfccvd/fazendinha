// Layout test: sheets must fit the window, scroll when they have to, and not flicker
// when a tab is re-rendered. Checked at desktop, short landscape, phone and small laptop sizes.
//   npm run build && node test/layout.mjs
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
let failed = 0;
const ok = (name, cond, extra = '') => { if (!cond) failed++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' → ' + JSON.stringify(extra)}`); };

for (const [w, h] of [[1280, 720], [844, 390], [390, 844], [800, 450]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => { window.__LOCKQ = true; });
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  await page.evaluate(() => { const F = window.__farm, G = F.G; G.state.help = true; G.state.level = 12; F.startPlay(); });

  const open = (js) => page.evaluate(js);
  const fit = async (label) => {
    await page.waitForTimeout(320);   // let the open animation finish
    return await page.evaluate(() => {
      const sh = document.querySelector('#modal .sheet'), body = document.querySelector('#modal .sh-body');
      const b = sh.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight, scrollable: body.scrollHeight > body.clientHeight + 2, overflow: getComputedStyle(body).overflowY, anim: getComputedStyle(sh).animationName };
    });
  };
  for (const [name, js] of [
    ['settings', () => window.__farm.G.ui.openSettings()],
    ['market upgrades', () => window.__farm.G.ui.openMarket('upgrades')],
    ['kitchen', () => window.__farm.G.ui.openShop('kitchen')],
    ['almanac', () => window.__farm.G.ui.openBook('ach')],
  ]) {
    await open(js);
    const r = await fit(name);
    ok(`${w}x${h} ${name}: fits the window and can scroll`, r.top >= -1 && r.bottom <= r.vh + 1 && r.overflow === 'auto', r);
  }
  // switching tabs must not re-run the open animation
  await open(() => window.__farm.G.ui.openMarket('upgrades'));
  await page.waitForTimeout(320);
  await open(() => { window.__farm.G.ui.tab = 'seeds'; window.__farm.G.ui.renderMarket(); });
  const again = await page.evaluate(() => getComputedStyle(document.querySelector('#modal .sheet')).animationName);
  ok(`${w}x${h} re-render does not animate`, again === 'none', again);
  // a real wheel gesture over the sheet scrolls it
  await open(() => window.__farm.G.ui.closeModal());
  await open(() => window.__farm.G.ui.openMarket('seeds'));   // a long list: taller than the sheet
  await page.waitForTimeout(320);
  const box = await page.locator('#modal .sh-body').boundingBox();
  const before = await page.evaluate(() => document.querySelector('#modal .sh-body').scrollTop);
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 60));
  await page.mouse.wheel(0, 600); await page.waitForTimeout(150);
  const after = await page.evaluate(() => document.querySelector('#modal .sh-body').scrollTop);
  const scrollable = await page.evaluate(() => { const b = document.querySelector('#modal .sh-body'); return b.scrollHeight > b.clientHeight + 2; });
  ok(`${w}x${h} wheel scrolls the sheet`, !scrollable || after > before, { before, after, scrollable });
  // the mini-map (when it is on) must not sit on top of the hotbar
  const overlap = await page.evaluate(() => {
    const a = document.getElementById('minimap'), b = document.getElementById('bar');
    if (!a || a.classList.contains('hidden') || !b) return null;
    const r = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    return r.right > q.left && r.left < q.right && r.bottom > q.top && r.top < q.bottom;
  });
  ok(`${w}x${h} mini-map does not cover the hotbar`, overlap !== true, overlap);
  ok(`${w}x${h} no page errors`, errs.length === 0, errs.slice(0, 2));
  await page.close();
}
// a browser that asks for reduced motion gets a calmer game
{
  const page = await (await browser.newContext({ viewport: { width: 900, height: 600 }, reducedMotion: 'reduce' })).newPage();
  await page.addInitScript(() => { window.__LOCKQ = true; });
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const G = window.__farm.G;
    const before = G.fx.glow.p.filter((p) => p.on).length;
    G.fx.confetti(0, 2, 0, 70); G.fx.firework(0, 4, 0, 0xff0000);
    const after = G.fx.glow.p.filter((p) => p.on).length;
    return { reduced: G.reduceMotion, confettiSkipped: after === before, bannerAnim: getComputedStyle(document.querySelector('#banner')).animationName };
  });
  ok('reduced motion is honoured', r.reduced === true && r.confettiSkipped, r);
  await page.close();
}
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nall layout checks passed');
process.exit(failed ? 1 : 0);
