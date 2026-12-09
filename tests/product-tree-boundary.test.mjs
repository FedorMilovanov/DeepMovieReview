// CONVERGENCE (bbad4e61) — product-tree boundary for diagnostic artifacts.
//
// Measured state (patch-equivalence matrix, scripts/convergence/):
//   - integration trunk arena/79915da1: docs/supermax 9 files / 295 KB (operational ledgers);
//   - PR #162 head: docs/supermax 885 files / 26.9 MB;
//   - branch arena/f9156b61: docs/supermax 3 774 files / 198.5 MB (acceptance dumps);
//   - PR #174 head: patches/pulse-* + docs/audits 57 files / 690 KB.
//
// Decision being enforced: reproducibility needs the generators and small
// operational ledgers in-tree; raw probe dumps (patch archives, capture dirs,
// bulk acceptance JSON) do not belong in the product tree — they break tooling
// (probe modules once broke `next build` with TS2307), bloat every clone and
// review, and are regenerable. Keep them in CI artifacts or an orphan branch.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

test("no archived patch, capture or raw-audit directories are tracked in the tree", () => {
  for (const dir of ["patches", ".capture", "docs/audits", "evidence"]) {
    assert.equal(
      existsSync(dir),
      false,
      `${dir}/ is diagnostic storage, not product content: apply fixes as commits, keep raw dumps in CI artifacts or an orphan branch`,
    );
  }
});

test("operational ledgers under docs/supermax stay within the size budget", () => {
  const dir = "docs/supermax";
  if (!existsSync(dir)) return; // main line: none tracked, budget untouched
  const files = walk(dir);
  const total = files.reduce((sum, f) => sum + statSync(f).size, 0);
  // Budget: trunk-level operational ledgers are ~295 KB; bulk dumps measured at
  // 26.9 MB and 198.5 MB on audit branches must never land here.
  const BUDGET_BYTES = 512 * 1024;
  assert.ok(
    total <= BUDGET_BYTES,
    `docs/supermax holds ${total} bytes of tracked files; operational ledgers must stay under ${BUDGET_BYTES} bytes (raw dumps go to CI artifacts or an orphan branch)`,
  );
  for (const f of files) {
    assert.ok(
      statSync(f).size <= 64 * 1024,
      `${f} exceeds the single-ledger budget of 64 KB; store raw output outside the product tree`,
    );
  }
});
