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
<!-- PR-LOG-END -->

## Timer

| | UTC |
| --- | --- |
| Start | 2026-11-12 14:43 |
| Target (9 h) | 2026-11-12 23:43 |
| End | see the final summary in the conversation |
