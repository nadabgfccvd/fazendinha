// Screenshot / scripting helper for development.
//   node tools/shot.mjs "<js> => name ||| <js> => name2" [width] [height]
// Each step runs <js> as an async function body inside the page (with `F` = window.__farm and
// `G` = the game context), then saves /tmp/shots/<name>.png. Use "-" as the name to skip the shot.
// `@tools/snippets/mid.js` inside a step is replaced by the contents of that file.
// Environment: SHOT_DIR (output folder), SHOT_URL (page to open; defaults to the built index.html),
//              SHOT_LANG (browser locale, e.g. pt-BR), SHOT_SAVE (JSON string preloaded as the save).
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.env.SHOT_DIR || '/tmp/shots';
mkdirSync(outDir, { recursive: true });
const [script = '', w = '1280', h = '720'] = process.argv.slice(2);
const url = process.env.SHOT_URL || pathToFileURL(path.join(root, 'index.html')).href;

export const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
const browser = await chromium.launch({ args: GL_ARGS });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, locale: process.env.SHOT_LANG || 'en-US' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
await page.addInitScript(() => { window.__LOCKQ = true; });
if (process.env.SHOT_SAVE) await page.addInitScript((s) => { try { localStorage.setItem('meadowlark-farm-save-v1', s); } catch (e) { /* */ } }, process.env.SHOT_SAVE);
await page.goto(url);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });

for (const part of script.split('|||').map((s) => s.trim()).filter(Boolean)) {
  const i = part.lastIndexOf('=>');
  let code = i < 0 ? '' : part.slice(0, i).trim();
  code = code.replace(/@([\w./-]+\.js)/g, (m, file) => readFileSync(path.join(root, file), 'utf8'));   // @tools/snippets/mid.js inlines a file
  const name = (i < 0 ? part : part.slice(i + 2)).trim();
  if (code) {
    const res = await page.evaluate(async (c) => {
      const F = window.__farm, G = F.G;
      const fn = new (Object.getPrototypeOf(async function () {}).constructor)('F', 'G', c);
      const r = await fn(F, G);
      return r === undefined ? null : (typeof r === 'string' ? r : JSON.stringify(r));
    }, code).catch((e) => 'STEP ERROR: ' + e.message);
    if (res !== null) console.log(`[${name}]`, res);
  }
  if (name && name !== '-') {
    await page.waitForTimeout(+(process.env.SHOT_WAIT || 800));
    // 'name' saves a PNG; 'name.jpg' saves a JPEG (smaller, used for the README gallery)
    if (/\.jpe?g$/.test(name)) await page.screenshot({ path: path.join(outDir, name), type: 'jpeg', quality: +(process.env.SHOT_QUALITY || 86) });
    else await page.screenshot({ path: path.join(outDir, name + '.png') });
  }
}
if (errors.length) { console.log('--- page errors/warnings ---'); for (const e of [...new Set(errors)].slice(0, 20)) console.log(e); }
await browser.close();
