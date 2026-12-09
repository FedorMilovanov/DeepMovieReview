#!/usr/bin/env node
// CONVERGENCE (bbad4e61) — ancestry / patch-equivalence matrix over all remote branches.
//
// Purpose: distinguish, per branch/PR head,
//   - commits already equivalent to a main commit (ported),
//   - shared ancestry (same commit on several branches),
//   - duplicate patches (same stable patch-id, different commits),
//   - unique work (patch-id appears on exactly one branch),
// plus a file-category breakdown that separates product changes from diagnostic artifacts.
//
// Usage: node scripts/convergence/patch-equivalence.mjs [--out <dir>]
// Output: branch-matrix.json (full), branch-matrix-summary.md (compact).
// Diagnostic tool: not part of `npm test`; regenerated output is not a product asset.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = "main";
const outDir = resolve(process.argv.includes("--out")
  ? process.argv[process.argv.indexOf("--out") + 1]
  : "scripts/convergence/out");

function git(args, opts = {}) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, ...opts });
}

function patchIds(range) {
  // One pass: `git log -p` piped through `git patch-id --stable`.
  const log = execFileSync("git", ["log", "-p", "--no-merges", "--no-color", range], {
    encoding: "utf8", maxBuffer: 512 * 1024 * 1024,
  });
  const out = execFileSync("git", ["patch-id", "--stable"], { input: log, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const map = new Map(); // commitSha -> patchId
  for (const line of out.trim().split("\n")) {
    if (!line) continue;
    const [pid, sha] = line.trim().split(/\s+/);
    if (pid && sha) map.set(sha, pid);
  }
  return map;
}

const refs = git(["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin"])
  .trim().split("\n").filter(r => r && r !== "origin/HEAD");

console.log(`refs: ${refs.length}`);
const mainPatches = patchIds(BASE);
const mainPatchSet = new Set(mainPatches.values());
console.log(`main commits with patch-ids: ${mainPatches.size}`);

const branchData = [];
const globalPatch = new Map(); // patchId -> [{ref, sha}]
const shaToRefs = new Map();   // sha -> Set(ref)

for (const ref of refs) {
  const sha = git(["rev-parse", ref]).trim();
  const mb = git(["merge-base", BASE, ref]).trim();
  const ahead = Number(git(["rev-list", "--count", `${BASE}..${ref}`]).trim());
  const behind = Number(git(["rev-list", "--count", `${ref}..${BASE}`]).trim());
  const merges = Number(git(["rev-list", "--count", "--merges", `${BASE}..${ref}`]).trim());

  const pidMap = patchIds(`${BASE}..${ref}`);
  for (const [c, pid] of pidMap) {
    if (!globalPatch.has(pid)) globalPatch.set(pid, []);
    globalPatch.get(pid).push({ ref, sha: c });
    if (!shaToRefs.has(c)) shaToRefs.set(c, new Set());
    shaToRefs.get(c).add(ref);
  }

  const files = git(["diff", "--name-only", mb, ref]).trim().split("\n").filter(Boolean);
  const cats = {};
  const diagPaths = [];
  for (const f of files) {
    let cat = "other";
    if (/^(src|public)\//.test(f)) cat = "product";
    else if (/^tests\/fixtures\//.test(f)) cat = "test-fixtures";
    else if (/^tests\//.test(f)) cat = "tests";
    else if (/^docs\/(audits|supermax)\//.test(f)) { cat = "diagnostics"; diagPaths.push(f); }
    else if (/^(patches|\.capture|evidence)\//.test(f)) { cat = "diagnostics"; diagPaths.push(f); }
    else if (/^docs\//.test(f)) cat = "docs";
    else if (/^(scripts|\.github)\//.test(f)) cat = "infra";
    else if (/^(package|tsconfig|\.npmrc|\.oxlintrc|\.gitleaks)/.test(f)) cat = "infra";
    cats[cat] = (cats[cat] || 0) + 1;
  }

  branchData.push({ ref, sha, mergeBase: mb, ahead, behind, merges, filesChanged: files.length, categories: cats, diagSample: diagPaths.slice(0, 5), diagCount: diagPaths.length, patchCount: pidMap.size, patches: Object.fromEntries(pidMap) });
  process.stdout.write(`  ${ref} ahead=${ahead} behind=${behind} patches=${pidMap.size}\n`);
}

// Classification per branch commit set.
const TRUNK = process.env.CONVERGENCE_TRUNK || "origin/arena/79915da1-deepmoviereview";
const trunkPids = new Set(Object.values((branchData.find(b => b.ref === TRUNK) || { patches: {} }).patches));
for (const b of branchData) {
  const pidMap = new Map(Object.entries(b.patches));
  let inMain = 0, inTrunk = 0, onlyOtherBranches = 0, dupPatch = 0, unique = 0;
  const uniqueShas = [];
  for (const [c, pid] of pidMap) {
    if (mainPatchSet.has(pid)) { inMain++; continue; }
    if (trunkPids.has(pid) && b.ref !== TRUNK) { inTrunk++; continue; }
    const samePatchElsewhere = (globalPatch.get(pid) || []).filter(e => e.ref !== b.ref);
    if (samePatchElsewhere.length > 0) {
      dupPatch++;
      // somewhere else but NOT in trunk and not in main -> preserved only on side branches
      if (!trunkPids.has(pid)) onlyOtherBranches++;
      continue;
    }
    unique++; uniqueShas.push(c);
  }
  b.classification = { equivalentToMain: inMain, alreadyInTrunk: inTrunk, duplicatePatchOtherBranch: dupPatch, notInTrunkOnlySideBranches: onlyOtherBranches, unique: unique };
  b.uniqueShas = uniqueShas;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "branch-matrix.json"), JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), branches: branchData }, null, 2));

// Compact summary: biggest branches first.
const sorted = [...branchData].sort((a, b2) => b2.ahead - a.ahead);
const lines = [
  `# Branch ancestry / patch-equivalence matrix`, ``,
  `Base: \`${BASE}\` @ ${git(["rev-parse", BASE]).trim()}. Trunk target: \`${TRUNK}\`. Generated ${new Date().toISOString()}.`, ``,
  `| ref | ahead | behind | patches | =main | in-trunk | only-side-branches | unique | diag files |`,
  `|---|---:|---:|---:|---:|---:|---:|---:|---:|`,
];
for (const b of sorted) {
  if (b.ahead === 0 && b.behind === 0) continue;
  lines.push(`| ${b.ref} | ${b.ahead} | ${b.behind} | ${b.patchCount} | ${b.classification.equivalentToMain} | ${b.classification.alreadyInTrunk} | ${b.classification.notInTrunkOnlySideBranches} | ${b.classification.unique} | ${b.diagCount} |`);
}
writeFileSync(resolve(outDir, "branch-matrix-summary.md"), lines.join("\n") + "\n");
console.log(`written: ${outDir}/branch-matrix.json, branch-matrix-summary.md`);
