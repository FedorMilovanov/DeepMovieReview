// CONVERGENCE (bbad4e61) — product-tree boundary for diagnostic artifacts.
//
// Rule KIND only — no byte thresholds. Independent review rejected size caps
// justified only by today's tree: numbers tuned to the current state cannot
// become architectural law. The measured failure class is structural:
//
//   patches/      — archived patch trees: applied fixes must be commits;
//   .capture/     — session capture dumps;
//   docs/audits/  — raw per-run audit payloads;
//   evidence/     — generated probe modules (once broke `next build`, TS2307);
//   docs/supermax — operational ledgers only: human-authored prose (.md).
//                   Measured dump classes (26.9 MB / 198.5 MB) are .json/.txt
//                   acceptance payloads and are excluded by kind, not by size.
//
// If a prose ledger set ever becomes unreviewable, that is a review finding,
// not a tree-structure violation — reviewers judge content, the gate judges
// kind. Inventory is Git-tracked state (`git ls-files`), never local existence:
// untracked or ignored diagnostic directories cannot fail the check.
//
// The owner/MAX may extend the kind lists here in one place.

import { execFileSync } from "node:child_process";

export const DIAGNOSTIC_KIND_DIRS = ["patches", ".capture", "docs/audits", "evidence"];
export const LEDGER_DIR = "docs/supermax";
/** Human-authored operational ledgers are prose. Anything else in
 * docs/supermax is a raw dump and belongs in CI artifacts or an orphan
 * branch — enforced by extension kind, not by byte size. */
export const LEDGER_ALLOWED_EXTENSIONS = [".md"];

export function listTrackedFiles(cwd = ".") {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return out.split("\0").filter(Boolean);
}

/** Pure evaluator over tracked inventory. */
export function evaluateBoundary({ trackedPaths }) {
  const violations = [];
  for (const path of trackedPaths) {
    for (const dir of DIAGNOSTIC_KIND_DIRS) {
      if (path === dir || path.startsWith(dir + "/")) {
        violations.push({
          kind: "diagnostic-kind",
          path,
          detail: `${dir}/ is diagnostic storage, not product content`,
        });
      }
    }
    if (path.startsWith(LEDGER_DIR + "/")) {
      const lower = path.toLowerCase();
      const allowed = LEDGER_ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
      if (!allowed) {
        violations.push({
          kind: "ledger-kind",
          path,
          detail: `${LEDGER_DIR}/ holds human-authored prose ledgers only (${LEDGER_ALLOWED_EXTENSIONS.join(", ")}); raw output goes to CI artifacts or an orphan branch`,
        });
      }
    }
  }
  return violations;
}
