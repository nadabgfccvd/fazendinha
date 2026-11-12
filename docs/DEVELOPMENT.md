# Developing Meadowlark Farm

The whole game is plain ES modules in `src/`, bundled by esbuild into **one file**, `index.html`
(three.js, the game, the CSS and the font are all inlined). There are no external assets: every
model, icon, texture and sound is generated in code.

```bash
npm install
npm run build          # src/ → index.html (minified)        · node build.mjs --dev for readable output
npm run dev            # rebuild on change
npm run serve          # http://localhost:5173
npm run lint           # eslint (missing imports, dead code, shadowed translate calls)
npm test               # unit tests: dictionaries, seasons, fishing rules, achievements
npm run test:browser   # boots the built game in headless Chromium and exercises every system
npm run test:input     # the same build driven with a real mouse and keyboard (picking, HUD, sheets)
npm run test:layout    # four window sizes: sheets fit, scroll, and do not flicker
npm run test:perf      # guard rails for the grid rebuild, placement, save/load and the frame step
npm run check          # all of the above, in order
npm run bot            # a bot plays the whole game; prints when each goal fell (-- 120 --human for human pacing)
```

The browser tools need a Chromium once: `npx playwright install chromium` (on a bare Linux box also
`npx playwright install-deps chromium`). They run WebGL on SwiftShader, so no GPU is needed.

## Map of the source

| Area | Files |
| --- | --- |
| Boot, frame loop, quality presets | `main.js` |
| Numbers and layout (balance, prices, positions) | `config.js` |
| Rules and save state | `game.js`, `quests.js`, `achievements.js`, `seasons.js`, `fish.js` |
| The field | `farm.js` |
| Animals, orchard, the dog | `animals.js` |
| The neighbours who place orders, the farmhand, the woodsman | `visitors.js`, `farmhand.js`, `woodcut.js` |
| Decorations (placing, saving, keeping paths open) | `decor.js` |
| Beachcombing | `beach.js`, `beach-rules.js` |
| The Fishing Derby (scoring, stand, ranking) | `derby.js`, `derby-rules.js` |
| Travel stops | `transit.js`, `transit-rules.js` |
| The town square and its community board | `community.js`, `community-rules.js` |
| Fishing (staging) | `fishing.js` |
| The farmer, input, camera, path-finding | `player.js`, `controls.js`, `camera.js`, `nav.js` |
| The island | `world.js`, `terrain.js`, `sky.js`, `buildings.js` |
| Models (they double as icons) | `models.js`, `models-goods.js`, `models-fish.js`, `geo.js`, `icons.js` |
| Materials and the wind / season shader patches | `materials.js` |
| Particles and ambient life, sound | `fx.js`, `ambient.js`, `audio.js` |
| HUD, sheets, title screen, morning report, almanac | `ui.js`, `style.css`, `index.html` |
| Goal pointer, photo mode, mini-map | `guide.js`, `photo.js`, `minimap.js` |
| Text | `i18n.js`, `lang/en.js`, `lang/pt.js` |
| Preferences (language, audio, graphics) | `prefs.js` |

Files without rendering code (`config`, `quests`, `achievements`, `seasons`, `fish`, `i18n`, `lang/*`)
can be imported in Node, which is what the unit tests do. Keep rules there when you can.

## Pull requests

All work goes through a PR. `tools/pr.mjs` (token in `GH_TOKEN` or `/tmp/.ght`) implements the
workflow the owner asked for:

```bash
node tools/pr.mjs list                              # check previous PRs (open and merged)
git checkout -b feat/something
# … work, then: npm run check
git add -A && git commit -m "…" && git push -u origin feat/something
node tools/pr.mjs cycle feat/something "Title"     # opens the PR, waits for CI, merges, deletes the branch
git checkout main && git pull
```

`cycle` refuses to merge when CI fails or has not finished. `node tools/pr.mjs log` prints the table
of merged PRs used in `docs/SESSION-2.md`.

## Conventions

**Text.** Every string the player sees goes through `t('key', vars)` and exists in *all three*
dictionaries (English, Portuguese, Spanish); `npm test` fails if a key is missing on either side or the placeholders differ.
Entries are strings with `{placeholders}`, or functions when grammar needs it (plurals, gender).
Do not compose sentences from fragments — write the whole sentence per language.
A local variable called `t` hides the translate function; the lint rule `translate-not-shadowed`
catches calls that hit a local instead.

**A new item** (crop, product, good, fish): add it to `config.js`, give it a builder in one of the
`models*.js` files (the icon is rendered from the model at start-up), and add `item.<id>` to both
dictionaries. `tools/snippets/icons.js` makes a contact sheet to check the model.

**A new goal:** add it to `QUESTS` in `quests.js` (order matters), `q.<id>` and `q.<id>.tip` in both
dictionaries, and a case in `Guide.target()` so the arrow knows where to point. Goals are checked
against cumulative stats (`game.emit(event, n, detail)` → `state.stats`), so anything done earlier
counts. Finished goals are stored by id, so inserting one never breaks a save.

**A new achievement:** one line in `achievements.js` plus `ach.<id>` and `ach.<id>.d`.

**Saves.** `Game.fresh()` is the shape of a save; `Game.adopt()` validates one and fills in whatever
newer versions added, and is the only place that migrates. Bump `v` only for changes `adopt()`
cannot express as "missing field → default". Saves are `localStorage` JSON; `exportCode()` /
`importCode()` wrap the same JSON for copy and paste.

**Seasons in shaders.** `materials.js` patches the shared Lambert materials. Vertex colours built with
`new Builder(seed, { tags: true })` carry a tag in alpha: `{ tag: 'leaf' }` foliage follows the
seasons, `{ tag: 'ever' }` stays green but takes snow. Things that must never be snowed on (people,
animals, tools) use `M.char`.

**Modes.** `G.mode` is one of `title`, `play`, `market` (any sheet during which time keeps running),
`menu` (paused), `sleep`, `fish`, `photo`, `place` (putting a decoration down). Opening any sheet packs the fishing rod away.

## Debugging and screenshots

The page exposes `window.__farm = { G, step, startPlay, quality, config, quests }`. `step(dt)` advances
the whole game, so tests never wait for real time.

```bash
node tools/shot.mjs "@tools/snippets/mid.js; G.ui.openMarket('seeds'); => market" 1280 720
```

runs the code inside the page (with `F = window.__farm`, `G = F.G`), then saves
`/tmp/shots/market.png`. Steps are separated by `|||`; `@file.js` inlines a file. `SHOT_LANG=pt-BR`
opens the game in Portuguese.
