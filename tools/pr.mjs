// Pull-request helper for this repository. The user asked that all progress go through PRs,
// that previous PRs are checked, and that a PR is merged once it is ready (CI green).
//
// Usage (token in GH_TOKEN or in /tmp/.ght — never stored in the repo):
//   node tools/pr.mjs list                      show every PR, open and merged
//   node tools/pr.mjs open <branch> <title> [bodyFile]
//   node tools/pr.mjs status <number>
//   node tools/pr.mjs merge <number>           wait for CI, merge, delete the branch
//   node tools/pr.mjs cycle <branch> <title> [bodyFile]   open + wait + merge
//   node tools/pr.mjs log                      markdown table of merged PRs
//
// "merge" refuses to merge if any check failed, if the PR is closed, or if it is not mergeable.

import { readFileSync, existsSync } from 'node:fs';

const REPO = 'nadabgfccvd/fazendinha';
const token = process.env.GH_TOKEN || (existsSync('/tmp/.ght') ? readFileSync('/tmp/.ght', 'utf8').trim() : '');
if (!token) { console.error('No token: set GH_TOKEN or put it in /tmp/.ght'); process.exit(2); }
const BASE = `https://api.github.com/repos/${REPO}`;

async function api(route, method = 'GET', body) {
  const res = await fetch(BASE + route, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const txt = await res.text();
  let data; try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) throw new Error(`${method} ${route} → ${res.status}: ${JSON.stringify(data).slice(0, 400)}`);
  return data;
}
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function allPrs() {
  const out = [];
  for (const state of ['open', 'closed']) for (let page = 1; page <= 5; page++) {
    const list = await api(`/pulls?state=${state}&per_page=100&page=${page}`);
    if (!Array.isArray(list)) throw new Error(JSON.stringify(list));
    out.push(...list); if (list.length < 100) break;
  }
  return out;
}
const prLine = (p) => `#${String(p.number).padStart(3)} ${p.merged_at ? 'MERGED' : p.state.toUpperCase().padEnd(6)} ${p.head.ref.padEnd(28)} ${p.title}`;

async function openPr(branch, title, bodyFile) {
  const prev = await allPrs();
  const already = prev.find((p) => p.state === 'open' && p.head.ref === branch);
  if (already) { console.log(`PR already open for ${branch}: #${already.number} ${already.html_url}`); return already; }
  console.log(`Previous PRs: ${prev.length} (${prev.filter((p) => p.merged_at).length} merged, ${prev.filter((p) => p.state === 'open').length} open)`);
  for (const p of prev.slice(-6)) console.log('  ' + prLine(p));
  const body = bodyFile && existsSync(bodyFile) ? readFileSync(bodyFile, 'utf8') : 'Part of the continuous improvement session. Checks: `npm run check` locally and CI on this PR.';
  const p = await api('/pulls', 'POST', { title, head: branch, base: 'main', body });
  console.log(`Opened #${p.number}: ${p.html_url}`);
  return p;
}

/** Combined CI state for the PR's head commit. 'pending' | 'success' | 'failure' | 'unknown'. */
async function ciState(p) {
  // 1. the Checks API (works for most tokens)
  try {
    const cr = await api(`/commits/${p.head.sha}/check-runs?per_page=100`);
    if (cr && Array.isArray(cr.check_runs)) {
      const relevant = cr.check_runs.filter((r) => !/dependabot|codecov/i.test(r.name));
      if (relevant.length) {
        if (relevant.some((r) => r.status !== 'completed')) return 'pending';
        return relevant.every((r) => ['success', 'neutral', 'skipped'].includes(r.conclusion)) ? 'success' : 'failure';
      }
    }
  } catch { /* fall through: some fine-grained tokens cannot read checks */ }
  // 2. the Actions API, matched by PR number or head sha
  try {
    const ar = await api('/actions/runs?per_page=30');
    const runs = (ar.workflow_runs || []).filter((r) => r.head_sha === p.head.sha || (r.pull_requests || []).some((x) => x.number === p.number));
    if (!runs.length) return 'unknown';
    if (runs.some((r) => r.status !== 'completed')) return 'pending';
    return runs.every((r) => r.conclusion === 'success') ? 'success' : 'failure';
  } catch { return 'unknown'; }
}

async function status(n) {
  const p = await api(`/pulls/${n}`);
  const ci = await ciState(p);
  console.log(`#${p.number} ${p.title}\n  state=${p.state} merged=${!!p.merged_at} mergeable=${p.mergeable_state} ci=${ci}\n  ${p.html_url}`);
  return { p, ci };
}

async function merge(n) {
  let waited = 0, ci = 'pending';
  const limit = 15 * 60;
  while (waited < limit) {
    const { p, ci: now } = await status(n);
    ci = now;
    if (p.state !== 'open') { console.log(`PR #${n} is ${p.merged_at ? 'already merged' : 'closed'}`); return; }
    if (ci === 'failure') { console.error(`CI failed on #${n}; NOT merging. Fix it first.`); process.exit(1); }
    if (ci === 'success' && p.mergeable_state !== 'blocked') break;
    process.stdout.write(`  waiting for CI (${ci}, ${p.mergeable_state}) … ${waited}s\n`);
    await sleep(20); waited += 20;
  }
  if (ci !== 'success') { console.error(`CI did not finish successfully (${ci}) after ${limit}s; NOT merging.`); process.exit(1); }
  const p = await api(`/pulls/${n}`);
  const merged = await api(`/pulls/${n}/merge`, 'PUT', {
    merge_method: 'merge',
    commit_title: `${p.title} (#${n})`,
    commit_message: `Merged via tools/pr.mjs after CI passed.\n\n${(p.body || '').slice(0, 600)}`,
  });
  if (!merged.merged) throw new Error(`Merge refused: ${JSON.stringify(merged).slice(0, 400)}`);
  console.log(`Merged #${n} → ${merged.sha}`);
  try { await api(`/git/refs/heads/${encodeURIComponent(p.head.ref)}`, 'DELETE'); console.log(`Deleted branch ${p.head.ref}`); } catch (e) { console.log(`(branch ${p.head.ref} left in place: ${e.message.slice(0, 120)})`); }
}

async function log() {
  const prs = (await allPrs()).filter((p) => p.merged_at).sort((a, b) => a.number - b.number);
  console.log('| PR | Merged (UTC) | Branch | Title |');
  console.log('| --- | --- | --- | --- |');
  for (const p of prs) console.log(`| [#${p.number}](${p.html_url}) | ${p.merged_at.slice(0, 16).replace('T', ' ')} | \`${p.head.ref}\` | ${p.title.replace(/\|/g, '\\|')} |`);
}

const [cmd, ...args] = process.argv.slice(2);
switch (cmd) {
  case 'list': for (const p of (await allPrs()).sort((a, b) => a.number - b.number)) console.log(prLine(p)); break;
  case 'log': await log(); break;
  case 'open': await openPr(args[0], args[1], args[2]); break;
  case 'status': await status(+args[0]); break;
  case 'merge': await merge(+args[0]); break;
  case 'cycle': { const p = await openPr(args[0], args[1], args[2]); await sleep(5); await merge(p.number); break; }
  default: console.log('Commands: list | log | open <branch> <title> [bodyFile] | status <n> | merge <n> | cycle <branch> <title> [bodyFile]');
}
