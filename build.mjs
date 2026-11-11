// Bundles src/ into ONE self-contained file: index.html
// (three.js, game code, styles and the font are all inlined — no network needed).
import { build, context } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const dev = watch || process.argv.includes('--dev');

const options = {
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !dev,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'none',
  logLevel: 'warning',
};

function emit(js) {
  const css = readFileSync('src/style.css', 'utf8');
  const font = readFileSync('assets/fredoka.woff2').toString('base64');
  const html = readFileSync('src/index.html', 'utf8')
    .replace('/*__CSS__*/', () => css.replace('__FONT__', () => font))
    .replace('/*__JS__*/', () => js.replace(/<\/script/gi, '<\\/script'));
  writeFileSync('index.html', html);
  console.log(`built index.html — ${(html.length / 1024).toFixed(0)} kB`);
}

if (watch) {
  const ctx = await context({
    ...options,
    plugins: [{ name: 'emit', setup(b) { b.onEnd((r) => { if (r.outputFiles) emit(r.outputFiles[0].text); }); } }],
  });
  await ctx.watch();
  console.log('watching src/ …');
} else {
  const res = await build(options);
  emit(res.outputFiles[0].text);
}
