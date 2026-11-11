#!/usr/bin/env python3
"""Regenerate the commit table in docs/WORKLOG.md from `git log` (times in UTC)."""
import os, subprocess

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ, TZ='UTC')
rows = subprocess.run(['git', 'log', '--reverse', '--format=%cd|%h|%s', '--date=format-local:%Y-%m-%d %H:%M'],
                      capture_output=True, text=True, env=env, cwd=root, check=True).stdout.strip().split('\n')
path = os.path.join(root, 'docs', 'WORKLOG.md')
text = open(path, encoding='utf-8').read()
head, _, _ = text.partition('| Commit time (UTC) |')
tail = text[text.index('\n_This table is regenerated'):]
table = '| Commit time (UTC) | Commit | What |\n| --- | --- | --- |\n'
for r in rows:
    when, sha, subject = r.split('|', 2)
    table += f'| {when} | `{sha}` | {subject} |\n'
open(path, 'w', encoding='utf-8').write(head + table + tail)
print(f'{len(rows)} commits written to docs/WORKLOG.md')
