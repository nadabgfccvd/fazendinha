# Meadowlark Farm

A cozy 3D farming game on a little island — in **one self-contained HTML file**.

*[Leia em português](README.pt-BR.md) · [Lee en español](README.es.md)*

Open `index.html` in any modern browser. No install, no network, no external assets: every model,
icon, texture, sound and song is generated in code.

![The island on a fair day, with a hot-air balloon drifting past](docs/img/island.jpg)

![Title screen](docs/img/title.jpg)

| | |
| --- | --- |
| ![The farm in summer](docs/img/farm.jpg) | ![Autumn evening](docs/img/autumn.jpg) |
| ![Winter](docs/img/winter.jpg) | ![The lighthouse at night](docs/img/lighthouse.jpg) |
| ![The farmhouse kitchen](docs/img/kitchen.jpg) | ![Fishing at the dock](docs/img/fishing.jpg) |
| ![The almanac](docs/img/almanac.jpg) | ![Dress your farmer](docs/img/look.jpg) |
| ![Decorating](docs/img/decor.jpg) | ![The Market in Portuguese](docs/img/mercado.jpg) |
| ![Three farm slots](docs/img/slots.jpg) | ![Achievements](docs/img/achievements.jpg) |
| ![The mini-map](docs/img/minimap.jpg) | ![A season in photos](docs/img/island.jpg) |
| ![The photo album](docs/img/album.jpg) | ![The farmhouse kitchen](docs/img/kitchen.jpg) |
| ![The town square](docs/img/square.jpg) | ![The lighthouse at night](docs/img/lighthouse.jpg) |

## Play

| Do this | How |
| --- | --- |
| Farm | **Click a field tile.** The farmer tills, plants, waters or harvests — whatever the tile needs. **Drag across tiles** to queue a whole row. |
| Move | `W` `A` `S` `D` / arrow keys, or click anywhere |
| Farm with the keyboard | Hold `Space` while walking |
| Do the whole field at once | **Harvest all** (`G`) · **Water all** (`V`) |
| Pick a seed / tool | Click the hotbar or press `1`–`8` · `9` sprinkler · `0` shovel |
| Camera | Drag to look around · scroll to zoom · `Q` / `E` to turn |
| Market · almanac | `B` · `J` |
| Photo mode | `C` — fly the camera, pick the hour, season, weather and a filter, save a PNG or keep it in the photo album |
| Menu · mute · hide HUD · mini-map | `Esc` · `M` · `H` · `N` |
| Hear the forecast · all the controls | click the clock · `F1` |
| Save now · all the controls in one sheet | `Ctrl`/`Cmd`+`S` · `F1` |

Crops only grow in wet soil. Refill the watering can at the **well** or the **pond**; rain and snow
water everything for free. Sell at the **Market**, buy seeds, animals and upgrades, fill your
neighbours' orders, and sleep in the farmhouse after 7 PM. Follow the 28 goals in the top-left
corner — a golden arrow shows where each one wants you to go — all the way to the
**Golden Meadowlark**.

It is built for mouse, keyboard and touch. The language follows your browser (English, Brazilian
Portuguese or Spanish) and can be switched on the title screen; `?lang=pt` or `?lang=es` forces one.

## What's in it

**Farming**
- 8 crops with 4 growth stages each (two of them regrow), 6 buyable field plots (96 tiles)
- Sprinklers, three watering cans, swift boots, cold frames for the winter
- A community board that rebuilds the town square in three stages, each with a perk for the whole
  island
- Travel stops that link the coop and the pasture once the farm is big
- Lino the farmhand, who picks, waters and replants for you once you can afford him, and Woody the
  woodsman, who stacks logs by the barn
- A lighthouse to build once the farm is rich, with a beam that sweeps the night
- Chickens, cows and sheep that wander their pens, an orchard, and Biscuit the dog

**A living island**
- Four seasons that repaint the whole island — blossom in spring, gold and red leaves in autumn,
  snow and a frozen pond in winter — and give every crop a favourite time of year
- A morning report when you wake up, with yesterday's numbers and the weather ahead
- A birthday party for the farm once a year, with a present and fireworks
- A fair on the second day of every season, with special prices and fireworks at night
- Soft cloud shadows drifting over the island, day and night, rain and rainbows, summer thunderstorms, snowfall, fireflies, butterflies, gulls,
  falling leaves, wind in the grass

**Things to do**
- Three workshops — the windmill, the farmhouse kitchen and the barn — with 13 recipes: flour,
  bread, carrot cake, cheese, jam, pumpkin pie, moqueca …
- A Fishing Derby contest on the second day of summer, with a clock, rivals and a cash prize
- Beachcombing: shells, starfish and the odd message in a bottle wash up every morning
- Fishing at the dock and the pond: 11 species that depend on the hour, the season and the weather,
  with a hold-and-release reeling mini-game
- A market with selling, seeds, animals, upgrades, and orders from the neighbours — who walk up
  from the dock, dress for the weather and wait by the stall with what they want in a bubble
  (swap the orders you cannot fill; one of them leaves seeds at your door if the farm ever runs dry)
- 28 goals with a pointer to guide you, 15 levels, 24 achievements, and an almanac that records
  everything you have grown, made and caught, with a farm-book page of totals

**Yours**
- Name the farm and dress the farmer (skin, hair, hairstyle, hat, shirt, overalls)
- Decorate: benches, lamps, flower pots, fences, a garden gnome … put down anywhere on the island and
  picked up again for a full refund
- Photo mode with a free camera, any hour, season and weather, lens and colour filters
- Settings for language, sound and music volume, graphics quality, camera shake, high contrast and
  colour-blind patterns
- Auto-save to `localStorage` in **three farm slots**, plus save codes you can copy to another device
  (or keep, where the browser refuses to store anything)

**Under the hood**
- Click-to-move path-finding, a task queue, touch support, a responsive HUD
- Procedural sound effects, a generative soundtrack and ambience (WebAudio)
- Rendering quality that adapts to the frame rate

## What has and has not been tested

Everything above was built and tested inside a sandbox without a GPU: headless Chromium rendering
WebGL in software. The automated checks boot the game, exercise every system and have a bot play
all 28 goals to the end, and the screenshots on this page come from that same build.

Not tested, because the sandbox cannot: the frame rate on real graphics hardware, Firefox and
Safari, real touch devices, and what the sound actually sounds like (it was only confirmed to run
without errors). If something is off there, the code is small and readable — see below.

## Develop

```bash
npm install
npm run build          # bundles src/ → index.html (minified)
npm run dev            # rebuilds on change (unminified)
npm run serve          # serves the folder on http://localhost:5173
npm run lint           # eslint
npm test               # unit tests
npm run test:browser   # boots the built game in headless Chromium (needs: npx playwright install chromium)
npm run test:input     # drives it with a real mouse and keyboard
npm run bot            # a bot plays the whole game and reports when each goal fell
```

[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) has the map of the source, the conventions and the
tooling; [`CHANGELOG.md`](CHANGELOG.md) lists what changed since the first version;
[`docs/WORKLOG.md`](docs/WORKLOG.md) is the timestamped log of the first session; [`docs/SESSION-2.md`](docs/SESSION-2.md) records the second, where every change went through a pull request.

## Credits

Built with [three.js](https://threejs.org) (MIT). UI font: Fredoka (SIL Open Font License, see
`assets/FONT-LICENSE.txt`). Everything else — code, models, sounds — was written by
a helpful agent on Arena.ai.
