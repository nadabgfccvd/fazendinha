# Meadowlark Farm

A cozy 3D farming game on a little island — in **one self-contained HTML file**.

Open `index.html` in any modern browser. No install, no network, no external assets:
every model, icon, sound and song is generated in code.

## Play

| Do this | How |
| --- | --- |
| Farm | **Click a field tile.** The farmer tills, plants, waters or harvests — whatever the tile needs. **Drag across tiles** to queue a whole row. |
| Move | `W` `A` `S` `D` / arrow keys, or click anywhere |
| Farm with the keyboard | Hold `Space` while walking |
| Pick a seed / tool | Click the hotbar or press `1`–`8` · `9` sprinkler · `0` shovel |
| Camera | Drag to look around · scroll to zoom · `Q` / `E` to turn |
| Market · almanac | `B` · `J` |
| Menu · mute · hide HUD | `Esc` · `M` · `H` |
| Photo mode | `C` — fly the camera, pick the hour, season, weather and a filter, save a PNG |

Crops only grow in wet soil. Refill the watering can at the **well** or the **pond**; rain waters
everything for free. Sell at the **Market**, buy seeds, animals and upgrades, fill your
neighbours' orders, and sleep in the farmhouse after 7 PM. Follow the 28 goals in the
top-left corner all the way to the **Golden Meadowlark**.

## What's in it

- 8 crops with 4 growth stages each (two of them regrow), 6 buyable field plots (96 tiles)
- Chickens, cows and sheep that wander their pens, plus an orchard and Biscuit the dog
- Market with selling, seeds, animals, upgrades and customer orders
- Fishing at the dock and the pond: 11 species that depend on the hour, the season and the weather, with a hold-and-release reeling mini-game
- Three workshops — the windmill, the farmhouse kitchen and the barn — with 12 recipes: flour, bread, carrot cake, cheese, jam, pumpkin pie …
- Levels and unlocks, sprinklers, three watering cans, swift boots
- Name your farm and dress your farmer (skin, hair, hairstyle, hat, shirt, overalls) — the name goes on a sign by the field
- An almanac that records everything you have grown, made and caught, and 18 achievements
- A goal pointer: a golden arrow shows where the current goal wants you to go
- Four seasons that repaint the whole island — blossom in spring, gold and red leaves in autumn, snow and a frozen pond in winter — and give every crop a favourite time of year
- Full day/night cycle, rain and rainbows, summer thunderstorms, snowfall, fireflies, butterflies, gulls, wind in the grass
- Click-to-move path-finding, task queue, touch support, responsive HUD
- Procedural sound effects, a generative soundtrack and ambience (WebAudio)
- Auto-save to `localStorage` (when the browser allows it)
- English and Brazilian Portuguese — picked from the browser language, switchable on the title screen and in the menu (`?lang=pt` forces one)

## Develop

```bash
npm install
npm run build      # bundles src/ → index.html (minified)
npm run dev        # rebuilds on change (unminified)
npm run serve      # serves the folder on http://localhost:5173
npm run lint       # eslint: missing imports, dead code, shadowed translate calls
npm test           # unit tests (dictionaries, formats)
npm run test:browser   # boots the built game in headless Chromium (needs: npx playwright install chromium)
npm run bot            # a bot plays the whole game and reports when each goal fell (add -- 120 --human for human pacing)
```

| File | Purpose |
| --- | --- |
| `src/config.js` | All balance numbers, the island layout and the signature text |
| `src/i18n.js` · `src/lang/*.js` · `src/prefs.js` | Translation layer, the English and Portuguese dictionaries, player preferences |
| `src/quests.js` · `src/achievements.js` · `src/seasons.js` | The chain of goals · achievements · the calendar, seasonal growth and weather odds |
| `src/guide.js` · `src/photo.js` | The goal pointer · photo mode |
| `src/main.js` | Boot and frame loop |
| `src/game.js` | Save state, economy, levels, goals, orders, time and weather |
| `src/farm.js` · `src/animals.js` · `src/player.js` | Field tiles and crops · livestock, orchard, dog · the farmer |
| `src/fishing.js` · `src/fish.js` · `src/models-fish.js` | Fishing: the staging, the rules (pure, unit-tested), the fish |
| `src/world.js` · `src/terrain.js` · `src/sky.js` · `src/buildings.js` · `src/models.js` · `src/models-goods.js` | The island and everything on it |
| `src/controls.js` · `src/camera.js` · `src/nav.js` | Input, camera, collision and A* path-finding |
| `src/ui.js` · `src/style.css` | HUD, market, menus, title screen |
| `src/fx.js` · `src/audio.js` · `src/icons.js` | Particles and ambient life · sound · 3D-rendered icons |
| `src/geo.js` · `src/materials.js` · `src/utils.js` | Low-poly geometry builder, materials, helpers |

Built with [three.js](https://threejs.org) (MIT). UI font: Fredoka (SIL Open Font License, see `assets/FONT-LICENSE.txt`).
