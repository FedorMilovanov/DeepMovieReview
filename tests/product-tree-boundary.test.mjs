// CONVERGENCE (bbad4e61) — product-tree boundary over Git-tracked inventory.
//
// Independent review rejected `existsSync()` (untracked or ignored local
// diagnostic directories must never fail the check) and byte thresholds that
// only mirrored current tree sizes. The boundary is therefore KIND-based and
// Git-tracked: see scripts/lib/product-tree-boundary.mjs for the rule kinds
// and rationale. Unit mutants verify the evaluator itself: tracked diagnostic
// paths fail; untracked local dumps are invisible by construction; prose
// ledgers pass at any size; raw-data ledger files fail by kind.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateBoundary,
  listTrackedFiles,
} from "../scripts/lib/product-tree-boundary.mjs";

test("tracked product tree contains no diagnostic-kind storage", () => {
  const violations = evaluateBoundary({ trackedPaths: listTrackedFiles() });
  assert.deepEqual(
    violations,
    [],
    `diagnostic storage must not be tracked in the product tree: ${violations.map((v) => v.path + " — " + v.detail).join("; ")}`,
  );
});

test("mutant: a tracked diagnostic path fails regardless of size", () => {
  for (const path of ["patches/pulse-x/0001.patch", ".capture/session/a.png", "docs/audits/run/x.json", "evidence/probe.ts"]) {
    const violations = evaluateBoundary({ trackedPaths: [path] });
    assert.ok(
      violations.some((v) => v.kind === "diagnostic-kind" && v.path === path),
      `${path} must violate the kind rule`,
    );
  }
});

test("mutant: untracked local dumps cannot affect the check", () => {
  // By construction the evaluator only sees tracked paths: an ignored local
  // patches/ directory is absent from the input and cannot produce a FAIL.
  assert.deepEqual(evaluateBoundary({ trackedPaths: ["src/app/page.tsx"] }), []);
});

test("ledger policy is kind-based: prose passes at any size, raw data fails", () => {
  assert.deepEqual(evaluateBoundary({ trackedPaths: ["docs/supermax/LEDGER.md"] }), []);
  // No size-based law: a large human-written dossier is legitimate content
  // whose readability reviewers judge, not a tree-structure violation.
  assert.deepEqual(evaluateBoundary({ trackedPaths: ["docs/supermax/INTEGRATION-CANDIDATE.md"] }), []);

  for (const dump of ["docs/supermax/AUDITS/evidence/run-1.json", "docs/supermax/ACCEPTANCE/baseline/build.txt", "docs/supermax/shot.png"]) {
    const violations = evaluateBoundary({ trackedPaths: [dump] });
    assert.ok(
      violations.some((v) => v.kind === "ledger-kind" && v.path === dump),
      `${dump} is raw output, not a prose ledger`,
    );
  }
});
