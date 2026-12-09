#!/usr/bin/env node
// CONVERGENCE (bbad4e61) — absorbed-state check for branch-closure decisions.
//
// Patch-id equivalence alone must NOT justify closing a branch (review rule):
// an identical patch can be reverted later, and the branch tip's final state is
// what its authors intended. For each candidate branch this tool compares the
// tip state of every file the branch changed against current main, and lists
// reverts on main that touched those paths since the merge-base:
//
//   kept      — main's file is byte-identical to the branch tip (change lives),
//   reverted  — main's file is back at the merge-base version,
//   diverged  — both moved on (compare content before closing),
//   revert-in-main — a revert commit on main touched the path after the base.
//
// Verdict: close-safe only when every changed file is `kept` and no
// revert-in-main exists. Output: absorbed-state-<ref>.json in scripts/convergence/out.
//
// Usage: node scripts/convergence/absorbed-state-check.mjs <ref> [<ref> ...]

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.CONVERGENCE_BASE || "main";
const refs = process.argv.slice(2);
if (refs.length === 0) {
  console.error("usage: node scripts/convergence/absorbed-state-check.mjs <ref> [<ref> ...]");
  process.exit(2);
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

const outDir = resolve("scripts/convergence/out");
mkdirSync(outDir, { recursive: true });

for (const ref of refs) {
  const mergeBase = git(["merge-base", BASE, ref]).trim();
  const files = git(["diff", "--name-only", `${mergeBase}...${ref}`]).trim().split("\n").filter(Boolean);
  const baseTree = git(["ls-tree", "-r", mergeBase]).split("\n").map((l) => {
    const [meta, path] = [l.slice(0, l.indexOf("\t")), l.slice(l.indexOf("\t") + 1)];
    return [path, meta.split(" ")[2]];
  });
  const baseBlob = new Map(baseTree);
  const mainTree = new Map(
    git(["ls-tree", "-r", BASE]).split("\n").map((l) => {
      const [meta, path] = [l.slice(0, l.indexOf("\t")), l.slice(l.indexOf("\t") + 1)];
      return [path, meta.split(" ")[2]];
    }),
  );
  const refTree = new Map(
    git(["ls-tree", "-r", ref]).split("\n").map((l) => {
      const [meta, path] = [l.slice(0, l.indexOf("\t")), l.slice(l.indexOf("\t") + 1)];
      return [path, meta.split(" ")[2]];
    }),
  );

  const reverts = [];
  for (const line of git(["log", "--format=%H %s", `${mergeBase}..${BASE}`]).split("\n")) {
    const [sha, ...subject] = line.split(" ");
    if (/^revert/i.test(subject.join(" "))) {
      const touched = git(["show", "--name-only", "--format=", sha]).split("\n").filter(Boolean);
      for (const f of files) if (touched.includes(f)) reverts.push({ sha, subject: subject.join(" "), file: f });
    }
  }

  const states = {};
  const counts = { kept: 0, reverted: 0, diverged: 0, addedThenRemoved: 0 };
  for (const f of files) {
    const b = baseBlob.get(f) ?? null;
    const m = mainTree.get(f) ?? null;
    const r = refTree.get(f) ?? null;
    let state;
    if (r === null && m === null) state = "addedThenRemoved";
    else if (m === r) state = "kept";
    else if (m === b) state = "reverted";
    else state = "diverged";
    states[f] = state;
    counts[state]++;
  }

  const verdict = counts.kept === files.length && reverts.length === 0 ? "close-safe" : "needs-review";
  const report = { ref, mergeBase, base: git(["rev-parse", BASE]).trim(), filesChanged: files.length, counts, reverts, verdict, states };
  const name = ref.replace(/[^\w.-]+/g, "_");
  writeFileSync(resolve(outDir, `absorbed-state-${name}.json`), JSON.stringify(report, null, 2));
  console.log(`${ref}: ${files.length} files — kept=${counts.kept} reverted=${counts.reverted} diverged=${counts.diverged} gone=${counts.addedThenRemoved} reverts-in-main=${reverts.length} => ${verdict}`);
}
