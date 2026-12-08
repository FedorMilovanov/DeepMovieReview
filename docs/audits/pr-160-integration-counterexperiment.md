# PR #160 integration counterexperiment

**Evidence snapshot (UTC, 2026-12-08).** This is an isolated integration audit and regression witness, not an integration or release approval.

## Exact refs, ownership and release gate

- Current `main`: `6edf0d4a2052202238e9779010a1452893c24b39`, the merge commit for accepted PR #173.
- PR #160 base: `4fc661bfb564318bee37c0df771a5e32c9069dd6`; exact candidate head: `34daf42a174e0e5bccaf9e90be41262a026207b6`.
- Relative to that base, main has one commit and the candidate has 356. #160 is open, but GitHub reports `mergeable=false` / `DIRTY`.
- The #160 head's observed checks include `app-shell`, Gitleaks, CodeQL, axe, actual AT, Chromium and Firefox contrast as successes; `Native iOS Safari` and `Rendered contrast (webkit)` are failures on run `47696132753`. Those failures and the merge conflicts are release gates, not evidence of a green exact head.
- Alternate integration commit `85959ef62961147756540c9d1a037d14485e2c35` has parents `b21d44841166cf883ad270c4eb38525fc33669dd` and main `6edf0d4...`; #160 head is an ancestor of its first parent. This confirms it is a real candidate-plus-main reconciliation, but does not certify it.
- The active assigned checkout for this audit was `arena/4a50c615-deepmoviereview`, based at `6edf0d4...`; it is not the #160 head or an integration-owner ref. At the initial ownership check, this assigned branch had no GitHub ref or PR. No foreign branch or main ref was changed.

## Two integration routes

### A. Direct three-way merge

`git merge-tree --write-tree origin/main origin/arena/79915da1-deepmoviereview` produced tree `9fdaf8e05a82b54012c20f7e761be31169ada701`. It has four unresolved semantic conflicts:

1. `.github/workflows/secret-scan.yml`
2. `.gitleaks.toml`
3. `tests/lint-toolchain.test.mjs`
4. `tests/workflow-security-contract.test.mjs`

The auto-merged `package.json` / `package-lock.json` pair in that tree is internally consistent and keeps the candidate's `tests/lock-libc.test.mjs` and `tests/brand-name.test.mjs` in the `test` script. This is a useful direct-merge package control, not a complete merge: the tree still contains conflict markers and was not built or run as a whole.

### B. Selective reconciliation

Retain main's accepted #173 preview/security/dependency work and resolve each overlap by contract rather than choosing one side wholesale:

- Keep main's commit-scoped Gitleaks false-positive exception, read-only workflow and bounded/sanitized JSON diagnostic summarizer, together with `tests/gitleaks-report.test.mjs` and main's stricter workflow contract. The candidate's allowlist is path-scoped without a commit restriction; the alternate merge retains that broader policy.
- Keep the coherent dependency pair from the direct auto-merge (or regenerate the lock with the selected manifest and a compatible npm), and retain both candidate tests for libc metadata and the brand contract. The alternate merge dropped both tests from `npm test` and its root manifest/lock disagree.
- For `tests/lint-toolchain.test.mjs`, keep main's locked `@typescript-eslint/typescript-estree` 8.72.2 value while carrying the candidate's stronger minimatch test: successful bounded patterns **and** a rejected over-budget pattern. This personal-ref contribution implements that narrow combination and adds a root manifest/lock regression witness.

The selective scratch tree used below is a conflict-contract prototype only; it does not select or validate the candidate's full product/UI transfer.

## Cross-layer risk: manifest/lock disagreement versus libc metadata

Two hypotheses could explain the alternate merge's install risk:

1. **Native-libc metadata loss.** The known npm 10/11 failure mode is loss of `libc` fields, which can make platform-specific optional packages ambiguous on musl.
2. **Root manifest/lock drift.** The integration may combine `package.json` from one dependency resolution with a lock generated from another; npm `ci` should reject the root ranges and transitive versions before installation.

The distinguishing checks support hypothesis 2 for this alternate merge. The candidate, direct auto-merged pair and alternate lock each retain 36 `libc` entries; the candidate's `lock-libc` test passes on all three. But the alternate root manifest and lock disagree on `motion` (14.9.0 / 14.9.1), `@next/eslint-plugin-next` (16.4.3 / 16.4.5), `typescript-eslint` (8.72.2 / 8.72.1), and lock-only root `esbuild` 0.25.10. The other two package pairs have no root mismatch.

With Node `v24.23.0` and npm `10.9.8`, the metadata-only command on isolated files was:

```sh
npm ci --dry-run --ignore-scripts --no-audit --no-fund
```

| Package pair | Result | Interpretation |
|---|---:|---|
| Candidate `34daf42...` | exit 0; 440 packages planned | Healthy positive control |
| Auto-merged pair from tree `9fdaf8e...` | exit 0; 440 packages planned | Direct-merge package/lock control |
| Alternate merge `85959ef...` | exit 1, `EUSAGE` | Real root manifest/lock defect |

I also created a selective scratch tree from the direct merge result's files, resolving security conflicts to main's versions and using the adapted lint contract from this branch. On that exact package pair, `npm ci --ignore-scripts --no-audit --no-fund` exited 0 (`327` packages added). On isolated files from the alternate merge, the same **real** `npm ci --ignore-scripts` exited 1 with `EUSAGE` and the dependency mismatches above. Lifecycle scripts were disabled in both installs.

The durable regression witness is `tests/package-lock-root-contract.test.mjs`, included in this ref's `npm test`. It passes on main, candidate and the coherent direct package pair; it fails on the alternate pair and names the root mismatch. The failure is a real negative control for the test, not just a static assertion that its source contains expected text. To exercise it against an extracted pair without editing that pair:

```sh
DMR_PACKAGE_ROOT=/path/to/extracted-tree node --test tests/package-lock-root-contract.test.mjs
```

The selected scratch contract suite passed **23/23**, including the merged lint test, the new root-lock test, candidate libc/brand tests, and main's Gitleaks workflow/report tests. The current assigned branch's focused lint and root-lock tests passed **10/10**. The attempted full `npm test` on this checkout reached **143/144** tests; the only failure was `tests/bundle-tools.test.mjs` spawning unavailable `ffmpeg` (`ENOENT`), so the chained domain regression runner was not reached. This is an environment limit, not a pass.

## Security-contract distinction

Main's workflow/config with main's contract test passed **6/6**. The alternate workflow/config passed its own candidate-shaped contract **6/6**, but failed **3/6** checks when evaluated against main's stricter contract. This demonstrates a policy difference, not that the scanner found or missed a live credential. The selective scratch test set using main's security files passed all six main contract checks plus the four report-sanitizer tests. No Gitleaks binary/container scan was run here; do not widen the exception to make the conflicting check green.

## Limits and next owner action

Not demonstrated: an install with lifecycle scripts enabled, full `npm test`/domain regression, lint, typecheck, production build/smoke, browser/visual review, a live Gitleaks scan, or exact-head iOS/WebKit recovery. The selective `npm ci --ignore-scripts` validates package installation only; historical checks and the alternate merge are not release approval.

The #160 integrator should refresh `main`, review the four conflict resolutions, preserve both sides' accepted tests and security contracts, regenerate/validate the package lock, and run all required gates at the resulting exact head. Keep the existing iOS Safari and WebKit failures open until current exact-head evidence diagnoses them; do not infer they are harmless infrastructure from older annotations.
