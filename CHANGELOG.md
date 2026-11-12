# Changelog

## 2.2 — the PR session (2026-11-12)

Sixteen pull requests, each with green CI before merging — the full log is in
[`docs/SESSION-2.md`](docs/SESSION-2.md).


The second long session. Every batch is a pull request, checked by CI, then merged.
See [`docs/SESSION-2.md`](docs/SESSION-2.md) for the timer and the PR log.

- **Accessibility:** high-contrast UI, colour-blind patterns (hatched fishing zone, dashed
  status chips and outlines), an accessible name for every titled button, a visible keyboard focus
  ring, and a **Keyboard & mouse** sheet (F1 / K / pause menu) listing every control.
- **Travel stops** (Market → Decor, level 5): one stop in each pen (the coop and the pasture),
  then walking up to a stop and pressing the action carries you to the other one with a short fade.
  Rules are pure functions with unit tests; the browser test places a pair, travels, and checks a
  lonely stop does nothing.
- **High contrast** now also restyles sheets, segmented controls and forms (it was mostly the HUD
  before).
- **Saving you can trust:** Ctrl/Cmd+S saves on demand; the settings sheet shows when the farm was
  last saved (or that this browser will not store it, with a pointer to export); a failed or truncated
  write is reported once and recovers by itself; **Reset settings** restores every preference.
- **Much faster path grid.** Colliders are painted into the walkable grid instead of being tested
  against all 27,000 cells: a rebuild went from ~80 ms to ~12 ms, placing a decoration from ~30 ms to
  ~4 ms, and loading a save from ~300 ms to ~23 ms. Round obstacles are tested as circles, so the
  walkable area is unchanged (a reachability check now covers every landmark, and the play-through
  bot still finishes with no stuck events).
- **Performance budgets** in CI, so that kind of regression cannot creep back in.
- **No dead ends:** if the farm runs dry (no seeds, nothing growing, nothing to sell, no coins for
  the cheapest seed) for a while, a neighbour leaves four wheat seeds at the door. A farm with a crop
  in the ground or something to sell is never rescued.
- **The pause menu** can send you to bed when it is late, and names the day's fair.
- **Español:** a third complete language (417 strings), picked up from the browser, switchable on the
  title screen and in the settings, with Spanish number and clock formats.
- Two more achievements (**Civic pride** for finishing the square, **Shortcut** for linking the two
  pens), 24 in total.
- When the last stage of the square is finished, the camera glides over it for a few seconds and
  then hands control back to the player.
- **The town square.** A paved square on the south-east grass with a dry fountain, a bench and a
  community board. Everyone chips in over three stages (the board, the fountain, then lanterns and
  bunting); the neighbours add a quarter of your first gift. Each stage gives the whole island
  something: bigger orders that pay 10% more, a 15% tip on every delivery, and a job slot in every
  workshop. Rules in `community-rules.js` with unit tests.
- **The farm's birthday.** Once a year (every 48 days) the farm throws itself a party: coins, a
  handful of seeds of a crop you can grow, and fireworks over the farmhouse.
- **Cloud shadows** drift across the grass on bright days, fade out when it rains (an overcast sky
  casts none) and at night, and are switched off for people who ask for reduced motion.
- **A weather signature.** Today's forecast has its own three-note chime (different for clear skies,
  rain, a storm and snow); it plays when you wake up and when you tap the clock, which also says what
  today's weather is.
- **Woody the woodsman** (level 7): he works the pine hill from 8 to 17, felling a log every few
  in-game minutes and stacking them by the barn. Every stack of ten is worth coins — walk up to him
  and collect.
- A PR workflow (`tools/pr.mjs`) that checks previous PRs, waits for CI and merges only green ones,
  a pull-request template, and a session log.

## 2.1 — the session continues (2026-11-11 → 12)

Released as `v2.1`; the attached single-file build is all you need to play.

Added after the 2.0 release, in the second part of the same session.

- **Lino the farmhand** (level 8, 5,000 coins). From seven to seven he walks the field, picks what is
  ripe, waters what is thirsty and replants with the seeds in your bag; what he picks goes straight
  into the backpack. He goes home to the barn at night. Say hello and he tells you his tally.
- **Fixed:** the "Workshop tools" upgrade card showed a broken picture (it shipped that way in 2.0).
  A browser check now fails if any picture in the market, the workshops or the almanac is missing.
- **Reduced motion.** If the operating system asks for less motion, camera shake starts off,
  confetti and fireworks are skipped, and the big HUD animations are turned off.
- **Robustness.** A browser test now feeds malformed saves, junk import codes and a browser that
  refuses to write to localStorage; the game refuses the junk, keeps the farm alive and still exports
  a save code.
- **Photo album.** Every picture taken in photo mode is saved as a small JPEG in a fifth almanac
  tab (up to eight). Click one to see it larger; the album can be cleared with a two-click confirm.
  It is shared across farm slots and deliberately not part of save codes, so those stay small.
- **Mini-map.** A little map in the corner shows the island, the paths, the buildings, the
  farmer and the current goal; press N (or use the settings) to hide it. It starts off on narrow
  screens and never covers the hotbar — checked at four window sizes.
- **Three farm slots.** The title screen now lists your farms; click one to switch. Each slot has
  its own save, and slot 1 uses the original key, so saves made by 2.0 carry over untouched.
- Fixed a blank cream pill in the top-right corner: the derby score panel was created without its
  hidden class. A boot-time browser check now fails if any panel is left visible.
- The generative soundtrack now follows the world: spring and summer are brisk, autumn slower,
  winter slower still, fairs lift the tempo and nights settle it. A pure tempo rule with unit tests.
- **Harvest all / Water all.** When there are ripe or thirsty crops, two buttons appear under the
  clock (or press G / V). They queue up to 48 tiles, nearest first, and Water all never queues more
  than the can holds. Crop counters now refresh every half second instead of only when the clock
  label changes.
- **The neighbours** now carry umbrellas on wet days, wear scarves and earmuffs in winter, and
  each has a line of their own on their order card (in both languages).
- **Morning report.** Waking up opens a card with yesterday in numbers (coins, harvests, orders,
  fish, goods), today's weather, tomorrow's forecast, a new season or a fair. A day that simply
  passes without sleeping only shows the small toast as before.
- **Farm book.** A fourth almanac tab with the farm's lifetime totals, time played, decorations and
  best derby score.
- **The Fishing Derby is now a contest.** On the second day of summer a stand appears by the dock.
  Join it for ninety seconds: every fish scores points (bigger, rarer and harder fish are worth more),
  the HUD shows the clock, your score and the next rival, and at the end you are ranked against three
  neighbours and paid a prize. First place earns an achievement — 22 in total.
- **Beachcombing.** Every morning the sea leaves a few things on the sand (one more after rain):
  seashells and starfish to sell, and now and then a bottle with coins or seeds and a note in it.
  They glint so you can spot them; the almanac counts them and there is an achievement (21 now).
- **Sheets** no longer re-play their opening animation every time a tab is re-rendered (a visible
  flicker on slow machines); scrollbars are visible and short landscape windows get tighter sheets.
  A new layout test checks four window sizes with a real wheel gesture.
- A loading screen while the game boots, instead of a blank page.
- `npm run check` runs everything: lint, unit tests, build, both browser tests.

## 2.0 — the long improvement session (2026-11-11)

Everything since the first version ("First shot", commit `488804e`). The timestamped history is in
[`docs/WORKLOG.md`](docs/WORKLOG.md).

### New things to do
- **Seasons.** Four seasons of three days each. Spring blossom, deep summer green, gold and red
  autumn leaves that fall from the trees, snow on every roof and branch in winter and a frozen pond.
  Every crop has a best season (+30 % growth); most slow down in winter, wheat and carrots do not.
- **Fairs.** The second day of each season is a fair with its own prices — half-price seeds at the
  Seedling Fair, double money for fish at the Fishing Derby, better prices for crops at the Harvest
  Fair and for workshop goods on Lantern Night — and fireworks at nine in the evening.
- **Weather.** Summer thunderstorms with lightning and thunder, snowfall in winter, next to the rain
  and rainbows that were already there.
- **Workshops.** The windmill, the farmhouse kitchen and the barn turn produce into 13 goods (flour,
  sunflower oil, bread, carrot cake, apple juice, ketchup, popcorn, jam, pumpkin pie, moqueca — a
  fish stew made from any two fish — mayonnaise, cheese, cloth). Jobs run while you farm and finish overnight; a second and third job slot can be
  bought.
- **Fishing.** A rod, two fishing spots, 11 species that depend on hour, season and weather, and a
  hold-and-release reeling mini-game. First catches and size records are kept.
- **Goals.** The chain grew from 18 to 28 goals and now leads through all of the above. A golden
  arrow (and a pointer at the screen edge) shows where the current goal wants you to go.
- **Achievements and the almanac.** 20 achievements with rewards; an almanac of everything grown,
  made and caught, with hints on where and when each fish bites.
- **"Sell everything"** keeps what your open orders are waiting for (and says so).
- **Orders** can be swapped for another one, and may ask for goods and fish. The **neighbours** behind
  them now exist: ten characters who walk up from the dock, wait by the market with a bubble showing
  what they would like, wave when you pass, and walk home happy after a delivery.

### For the late game
- **Cold frames** (level 6): glass covers for the field, so winter no longer slows the crops.
- **The lighthouse** (level 9, 15,000 coins): a landmark on its own rock off the south-east shore,
  with a lamp that lights up and a beam that sweeps round at night.

### Yours to shape
- **Decorations**: eight things to buy at the Market (flower pot, picket fence, barrel, hay bale, bench,
  garden gnome, scarecrow, street lamp) and put down anywhere on the island, turned as you like.
  A placement that would cut off the way to anything is refused; picking one up refunds it in full.
- **Name the farm, dress the farmer**: skin, hair colour, hairstyle, hat, shirt, overalls; the name
  is painted on a sign by the field.
- **Photo mode**: free camera, any hour, season, weather, lens and colour filter; saves a PNG.
- **Settings**: language, separate volume for sound and music, graphics presets, camera shake, goal
  pointer.
- **Save codes**: export the farm as text or a file and load it on another device.

### Languages
- **Brazilian Portuguese**, complete, next to English. Picked from the browser, switchable at any
  time without reloading; the 3D signs, numbers and the clock follow the language.

### Small pleasures
- **Dolphins** leap out at sea on calm days; storms now show the **lightning bolt** as well as the
  flash; on fair days there is **bunting** over the market and a **hot-air balloon** drifts past.
- Each morning a line about yesterday and **tomorrow's weather**.
- **Biscuit** digs up coins or seeds the first time you pet him each day.
- Birdsong on dry spring and summer days.

### Quality of life
- A four-card welcome instead of the full guide on first launch.
- The HUD fits phones: folding backpack, compact clock.
- The title screen shows the farm and day of the save you are about to continue.
- Sheets can be used from the keyboard alone: Tab walks through the buttons, Enter presses one.
- Interface size setting, optional frame-rate counter, and a message (instead of a frozen picture) if
  the browser takes the graphics context away.

### Engineering
- A frame that throws no longer freezes the game: the error is logged, the farm is saved, a message
  appears and the next frame carries on.
- Save format 2 (finished goals by id); version 1 saves load and are migrated.
- ESLint, including a custom rule for the one mistake this code base invites (a local `t` hiding
  the translate function).
- Unit tests for dictionaries, calendar, fishing rules and achievements; a browser test that boots
  the built game and exercises every system; a bot that plays all 28 goals to the end.
- Tools to take scripted screenshots and to regenerate the README gallery.

### Balance, as measured by the bot
- All 28 goals: 19–27 minutes of play at machine speed (four runs in a row with the final build).
  With human-like pauses the bot needed 53 and 70 minutes on the runs that finished — about a year
  and a half of in-game days — but that mode is less reliable: on other runs it talked itself into
  a corner over an order and did not finish. Treat "about an hour" as an estimate, not a measurement.

## 1.0 — "First shot"
The original one-prompt version: 8 crops, 6 plots, three kinds of animals, the market with orders
and upgrades, 18 goals, day and night, rain, the Golden Meadowlark.
