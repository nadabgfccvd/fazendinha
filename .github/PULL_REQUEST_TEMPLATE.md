## What changed

<!-- One or two sentences. Every batch in this repo goes through a PR. -->

## Checklist

- [ ] `npm run check` passes locally (lint, unit tests, build, both browser tests, layout test)
- [ ] `index.html` was rebuilt from `src/` and committed
- [ ] New user-facing text exists in **both** `src/lang/en.js` and `src/lang/pt.js`
- [ ] New rules live in a pure module with unit tests; new UI has a browser-test check
- [ ] README / CHANGELOG / docs updated where the change is visible to a player
- [ ] Save format still loads; `Game.adopt()` accepts older saves
- [ ] CI is green on this PR before merging (enforced by `tools/pr.mjs merge`)

_Screenshots for the gallery are regenerated with `bash tools/gallery.sh`._
