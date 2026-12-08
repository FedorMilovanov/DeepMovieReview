# Integration witness — security and locked-test preservation

**Scope:** an independently reproduced integration-risk package, not a merge resolution, product acceptance, or release approval. Arena token `29801db3`; assigned local ref `arena/29801db3-deepmoviereview`. Checked 2026-12-08 (UTC).

## Exact inputs and current integration state

- Current `main`: `6edf0d4a2052202238e9779010a1452893c24b39`.
- Open PR #160: base `4fc661bfb564318bee37c0df771a5e32c9069dd6`, head `34daf42a174e0e5bccaf9e90be41262a026207b6`; merge base is the stated base. At the final read, GitHub reported `mergeable=false`, `mergeable_state=dirty`; `main` is one commit ahead and #160 is 356 commits ahead.
- The assigned remote ref did not exist at the pre-write read. The separate `arena/b6938c4d-deepmoviereview` ref pointed to `85959ef62961147756540c9d1a037d14485e2c35`; its existence/ancestry does not establish ownership or PR association.
- Simulated, without checking out or updating any ref: `git merge-tree --write-tree --messages 6edf0d4a 34daf42a`. It returned the four known conflict paths: `.github/workflows/secret-scan.yml`, `.gitleaks.toml` (add/add), `tests/lint-toolchain.test.mjs`, and `tests/workflow-security-contract.test.mjs`. The simulation's auto-merged `package.json` and lockfile are not a resolved integration tree.

## Verified finding: AXIOM is not a safe substitute for a reconciled tree

The `85959ef` tree includes both main and #160 in its ancestry, but its exact files fail current integration contracts:

1. **Secret-scan contract drift.** `main` limits the `generic-api-key` exception with `condition = "AND"`, one exact commit, one anchored occurrence-audit path, and one rule. `85959ef` omits the commit restriction and broadens the path to `.capture/gm-02/.*/occurrence-audit.json`. Consequently, the exception can suppress additional matching files/commits, not only the measured false positive from commit `6b48feafe45628957424826bc30892f76b3abfb3`. The accepted main contract catches either a removed commit pin or a widened path in separate negative-control mutations.
2. **Declared full-history scan lacks the checkout-depth contract.** The AXIOM workflow asks Gitleaks to scan `--all --full-history --sparse` but omits the `fetch-depth: 0` checkout setting required by the accepted main contract. The exact main contract rejects this. I did not run the pinned Gitleaks image on either source tree, so this is a workflow-contract defect, not a measured scanner output.
3. **Diagnostic-test contract differs.** Main's scan runs the JSON report test and bounded/sanitized summarizer contract. The AXIOM workflow replaces the JSON summary path with inline SARIF handling and does not run `tests/gitleaks-report.test.mjs`; the main workflow contract rejects this difference. That is not evidence that AXIOM leaked a secret—the scan uses `--redact`—but it is a loss of the currently accepted diagnostic contract.
4. **AXIOM manifest/lock are not install-consistent.** A direct root-entry comparison finds four package-name discrepancies: `motion` (14.9.0 vs 14.9.1), `@next/eslint-plugin-next` (16.4.3 vs 16.4.5), `typescript-eslint` (8.72.2 vs 8.72.1), and `esbuild` (0.25.10 only in the lock). In an isolated package-only directory, `npm ci --dry-run --ignore-scripts --no-audit --no-fund` on AXIOM exited 1 with `Invalid: lock file…` errors, including `@typescript-eslint/*`, `ignore`, and `semver`. The same dry-run on the direct merge-tree's auto-merged manifest/lock exited 0. Environment: Node 22.22.3 / npm 10.9.8; the repo declares Node 24.x, so the successful run emitted an engine warning. `--dry-run` created no `node_modules`; no lifecycle scripts ran.
5. **Two existing candidate guards fall out of `npm test`.** #160 and the direct auto-merged package script invoke `tests/lock-libc.test.mjs` and `tests/brand-name.test.mjs`; AXIOM's script invokes neither, although the files remain byte-identical. I ran the actual libc guard against the current AXIOM lock: 3/3 pass. Removing `@next/swc-linux-x64-gnu.libc` in a temporary copy makes the same guard fail and name that binding. This proves the check detects that mutation—not a current runtime/libc failure. The brand guard's omission is likewise a lost future detector, not proof of current brand contamination.

## Reproduction artifact and results

From the repository root, with the exact input Git objects available:

```sh
node scripts/integration-witness/security-reconcile.mjs
```

The default witness uses Git, Node built-ins, and temporary directories. It re-runs the unresolved direct merge-tree experiment; checks root manifest/lock agreement and the candidate guard invocations; executes the exact main security-contract/report tests and AXIOM's own workflow test against isolated source snapshots; shows that main's contract rejects AXIOM; and runs the real libc guard with a positive control and a missing-field negative control. It cleans its temporary fixtures. `git merge-tree --write-tree` may leave unreachable objects in `.git`; it does not move a branch, index, or checkout.

To also repeat the package-manager check, with npm and access to `registry.npmjs.org`:

```sh
node scripts/integration-witness/security-reconcile.mjs --npm-ci-dry-run
```

This optional mode runs `npm ci --dry-run --ignore-scripts --no-audit --no-fund` on temporary copies of AXIOM and the auto-merged direct package pair, uses a temporary npm cache, pins the registry host, and asserts that no `node_modules` directory is created. It does not run lifecycle scripts or perform an install.

Observed Node test results on the recorded snapshots:

- main security + report tests: **9/9 pass**;
- AXIOM's own workflow contract: **6/6 pass**, while the main contract against the same AXIOM files fails **3** material checks (full-history checkout, narrow suppression, bounded diagnostic contract);
- each suppression negative control fails the expected main contract;
- libc guard: **3/3 pass** on the existing lock; deleting one field fails as expected.

Optional network-capable npm reproduction (package files only; no actual install): extract `package.json` and `package-lock.json` from `85959ef…` and from the `git merge-tree --write-tree 6edf0d4a 34daf42a` result into separate temporary directories, then run `npm ci --dry-run --ignore-scripts --no-audit --no-fund` in each. The AXIOM pair fails; the auto-merged direct pair passes under the recorded environment.

## Integration recommendation and limits

Prefer **direct integration as the starting history**, then resolve the four conflicts explicitly. For the security-scan conflict, use current main's config/workflow contract and diagnostic tooling—not AXIOM's broader exception—and reconcile rather than discard useful report/contract tests. For package/test state, the direct auto-merge is a better starting point than AXIOM: its manifest/lock root checks are clean and it preserves both #160 guards. Resolve the lint-toolchain test conflict by reviewing both sets of positive/negative controls and the exact locked TypeScript-ESLint version; do not transplant AXIOM's stale `8.72.1` assertion or manually edit lock versions. The source-level `"token"` rename and the policy question about scanning `--all` versus a narrower history remain separate owner decisions in [issue #169](https://github.com/FedorMilovanov/DeepMovieReview/issues/169); this witness does not change either. The exact-head runtime findings in [issue #174](https://github.com/FedorMilovanov/DeepMovieReview/issues/174) (Save-Data media requests and reader observer/focus behavior) are also outside this package and should be selectively reconciled and revalidated on the eventual candidate, not assumed fixed by this merge analysis. No film registry/evidence, spoiler, PDF, editorial, UI, or product behavior files were changed. This is evidence for the conflict-resolution decision, not a claim that the whole direct merge is accepted.

**Still unproven:** no complete reconciled tree was built or tested; no locked install was performed (only `npm ci --dry-run`); no pinned Gitleaks scan, product regression/lint/typecheck/build, browser/accessibility pass, or full CI was run here. The #160 head's recorded CI has `Native iOS Safari` and `Rendered contrast (webkit)` failures; the other successful checks are historical evidence on `34daf42`, not on a new merged candidate. The repository's required exact-head release gates remain in force. No UI or product-data files were changed.
