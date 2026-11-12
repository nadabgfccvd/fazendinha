# Session 2 — the PR session

**Timer reset at 2026-11-12 14:43 UTC.** The request: "Always remember to create a PR for your
progress, check previous PRs, and merge once ready. Reset the timer and work for another 9 hours."

I picked up exactly where session 1 stopped (commit `cdc1c0d`, release `v2.1`, preview on port
5173) after the sandbox had been reset again. The toolchain was restored from the repository itself
(`npm ci`, Playwright, rebuild, server) — nothing about the game was lost.

## Standing rules for this session

1. **Every batch of work goes through a pull request.** Before opening one, the script checks all
   previous PRs (`node tools/pr.mjs list`), and a PR is only merged after its CI is green
   (`node tools/pr.mjs cycle <branch> <title>`). Branch names are `feat/…`, `fix/…`, `docs/…`.
2. **Never merge on a red CI.** `merge` waits for the check runs and refuses a failed one.
3. `npm run check` (lint, unit tests, build, browser test, real-input test, layout test) runs locally
   before each PR is opened.
4. The token stays outside the workspace (`/tmp/.ght`); `tools/pr.mjs` reads it from there or from
   `GH_TOKEN`.
5. The build, README (en + pt-BR), CHANGELOG, DEVELOPMENT and WORKLOG are kept in sync with each PR.

## Merged PRs

_Generated from the GitHub API at the end of the session with `node tools/pr.mjs log`._

<!-- PR-LOG-START -->
| PR | Merged (UTC) | Branch | Title |
| --- | --- | --- | --- |
| [#1](https://github.com/nadabgfccvd/fazendinha/pull/1) | 2026-11-12 15:10 | `chore/pr-workflow` | Establish the PR workflow for session 2 |
| [#2](https://github.com/nadabgfccvd/fazendinha/pull/2) | 2026-11-12 15:37 | `feat/accessibility` | Accessibility: contrast, colour-blind patterns, focus ring, shortcut sheet |
| [#3](https://github.com/nadabgfccvd/fazendinha/pull/3) | 2026-11-12 16:03 | `feat/transit` | Travel stops between the coop and the pasture |
| [#4](https://github.com/nadabgfccvd/fazendinha/pull/4) | 2026-11-12 16:20 | `feat/save-safety` | Saving you can trust: Ctrl+S, save state, failure handling, reset settings |
| [#5](https://github.com/nadabgfccvd/fazendinha/pull/5) | 2026-11-12 16:38 | `perf/profile` | Make the path grid twenty times cheaper to rebuild |
| [#6](https://github.com/nadabgfccvd/fazendinha/pull/6) | 2026-11-12 16:50 | `feat/no-soft-lock` | No dead ends: rescue an empty farm, sleep from the menu |
| [#7](https://github.com/nadabgfccvd/fazendinha/pull/7) | 2026-11-12 17:08 | `feat/spanish` | Add Spanish as a third complete language |
| [#8](https://github.com/nadabgfccvd/fazendinha/pull/8) | 2026-11-12 17:41 | `feat/crowdfunding` | Add the town square and its community board |
| [#9](https://github.com/nadabgfccvd/fazendinha/pull/9) | 2026-11-12 17:53 | `feat/milestones` | Two achievements for the new systems (24 in total) |
| [#10](https://github.com/nadabgfccvd/fazendinha/pull/10) | 2026-11-12 18:09 | `feat/square-demo` | Show the finished town square with a short camera tour |
| [#11](https://github.com/nadabgfccvd/fazendinha/pull/11) | 2026-11-12 18:27 | `docs/square-gallery` | Gallery: the finished town square, fresh screenshots |
<!-- PR-LOG-END -->

## Timer

| | UTC |
| --- | --- |
| Start | 2026-11-12 14:43 |
| Target (9 h) | 2026-11-12 23:43 |
| End | 2026-11-12 23:43 (nine hours after the reset) |
