#!/usr/bin/env node
// CONVERGENCE (Arena ID bbad4e61) — diverged-file triage assistant.
//
// For every file the absorbed-state check marked `diverged`, show what each
// side actually did relative to the merge base:
//   base-side   = diff(mergeBase -> base)
//   branch-side = diff(mergeBase -> branch)
// so a reviewer can tell "branch removed X" (possible value) from
// "base added X after the branch froze" (branch is stale).
//
// Usage: node scripts/convergence/diverged-triage.mjs [--json out.json]
// Reads the absorbed-state reports in scripts/convergence/out/.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = 'scripts/convergence/out';

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
}

function numstat(from, to, file) {
  const raw = git(['diff', '--numstat', from, to, '--', file]);
  if (!raw) return null;
  const [ins, del] = raw.split('\t');
  return { ins: ins === '-' ? 'bin' : Number(ins), del: del === '-' ? 'bin' : Number(del) };
}

function sideDiffSummary(from, to, file) {
  // compact view of what changed on one side: first changed lines only
  const raw = git(['diff', '-U0', from, to, '--', file]);
  const lines = raw.split('\n').filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
  const sample = lines.slice(0, 6).map((l) => l.slice(0, 160));
  return { changed: lines.length, sample };
}

const args = process.argv.slice(2);
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;

const reports = fs
  .readdirSync(OUT_DIR)
  .filter((f) => f.startsWith('absorbed-state-') && f.endsWith('.json'));

const byPath = new Map(); // path -> [{ref, mergeBase, base, branchStat, baseStat, branchSample, baseSample}]

for (const rep of reports) {
  const j = JSON.parse(fs.readFileSync(path.join(OUT_DIR, rep), 'utf8'));
  const div = Object.entries(j.states).filter(([, s]) => s === 'diverged').map(([p]) => p);
  for (const p of div) {
    const baseStat = numstat(j.mergeBase, j.base, p);
    const branchStat = numstat(j.mergeBase, j.ref, p);
    const entry = {
      ref: j.ref,
      mergeBase: j.mergeBase.slice(0, 8),
      base: j.base.slice(0, 8),
      baseStat,
      branchStat,
      baseSample: sideDiffSummary(j.mergeBase, j.base, p),
      branchSample: sideDiffSummary(j.mergeBase, j.ref, p),
    };
    if (!byPath.has(p)) byPath.set(p, []);
    byPath.get(p).push(entry);
  }
}

const out = [...byPath.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([p, entries]) => ({ path: p, entries }));

if (jsonOut) {
  fs.writeFileSync(jsonOut, JSON.stringify(out, null, 2));
  console.log('written:', jsonOut);
}

const fmt = (s) => (s ? `+${s.ins}/-${s.del}` : 'no-change');
for (const { path: p, entries } of out) {
  console.log(`\n## ${p}`);
  for (const e of entries) {
    console.log(`   ${e.ref} @mb=${e.mergeBase}`);
    console.log(`     base-side   ${fmt(e.baseStat)}   (${e.baseSample.changed} changed lines)`);
    console.log(`     branch-side ${fmt(e.branchStat)}   (${e.branchSample.changed} changed lines)`);
    for (const l of e.baseSample.sample.slice(0, 3)) console.log(`       b| ${l}`);
    for (const l of e.branchSample.sample.slice(0, 3)) console.log(`       s| ${l}`);
  }
}
console.log(`\n${out.length} diverged paths`);
