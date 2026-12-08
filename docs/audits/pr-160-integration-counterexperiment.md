# PR #160 integration counterexperiment

**Evidence snapshot (UTC, 2026-12-08; refreshed after the alternate ref advanced).** Isolated integration audit and regression witnesses only—not integration or release approval.

## Exact refs, ownership and release gate

- Current `main`: `6edf0d4a2052202238e9779010a1452893c24b39`, the merge commit for accepted PR #173.
- PR #160 remains open on base `4fc661bfb564318bee37c0df771a5e32c9069dd6` and exact head `34daf42a174e0e5bccaf9e90be41262a026207b6`; GitHub reports `mergeable=false` / `DIRTY`. The PR head did not move during this audit.
- Relative to that base, main has one commit and the #160 candidate has 356. Checks observed at the exact #160 head include `app-shell`, Gitleaks, CodeQL, axe, actual AT, Chromium and Firefox contrast as successes; `Native iOS Safari` and `Rendered contrast (webkit)` are failures on run `47696132753`. Historical evidence is not a green exact-head release gate.
- The alternate integration ref `arena/b6938c4d-deepmoviereview` advanced from `85959ef62961147756540c9d1a037d14485e2c35` to `ec897393c02fbe7a9ce1a42fb2a2de7835130e3f`. The new tip is a child of `85959ef...` and has both main and #160 as ancestors. The #160 PR head itself is still `34daf42...`.
- The active assigned checkout is `arena/4a50c615-deepmoviereview`, based on `6edf0d4...`; it is not the #160 head or an integration-owner ref. This work did not change main or the #160/alternate refs.

## Direct merge versus selective reconciliation

### Direct three-way merge

`git merge-tree --write-tree origin/main origin/arena/79915da1-deepmoviereview` produced `9fdaf8e05a82b54012c20f7e761be31169ada701` with four unresolved semantic conflicts:

1. `.github/workflows/secret-scan.yml`
2. `.gitleaks.toml`
3. `tests/lint-toolchain.test.mjs`
4. `tests/workflow-security-contract.test.mjs`

The auto-merged `package.json` / `package-lock.json` pair is internally consistent and retains candidate `tests/lock-libc.test.mjs` and `tests/brand-name.test.mjs` in `npm test`. It is a useful package-pair control, not a valid whole integration: the tree still has conflict markers and was not built or run as a complete application.

### Selective reconciliation prototype

Retain main's accepted #173 preview/security/dependency contracts and resolve overlapping files by behavior, not by `--ours`/`--theirs`:

- Keep main's commit-scoped Gitleaks exception, read-only workflow, bounded/sanitized JSON report summarizer, and `tests/gitleaks-report.test.mjs` contract. Candidate/alternate scanning uses a broader path-only exception; the main strict contract fails against that policy.
- Keep a coherent package/lock pair, restore candidate libc and brand tests to the `test` script, and do not mistake a passing `lock-libc` test for whole-lock coherence.
- In `tests/lint-toolchain.test.mjs`, preserve main's locked `@typescript-eslint/typescript-estree` 8.72.2 while carrying the candidate's stronger minimatch positive and negative controls. This assigned-ref contribution implements that narrow combination and adds two focused integration contracts.

The selective scratch tree was a conflict-contract prototype only; no candidate product/UI transfer was selected or validated.

## Package-lock counterexample: historical defect and verified repair

The competing hypotheses for the earlier alternate tip `85959ef...` were (1) missing native `libc` metadata, or (2) a package manifest combined with a lock generated for different root dependency versions. The distinguishing checks identified (2): `85959ef` had all 36 `libc` entries and passed the candidate `lock-libc` test, but its root manifest and lock disagreed on `motion` (14.9.0 / 14.9.1), `@next/eslint-plugin-next` (16.4.3 / 16.4.5), `typescript-eslint` (8.72.2 / 8.72.1), and lock-only root `esbuild` 0.25.10.

With Node `v24.23.0` and npm `10.9.8`, metadata-only `npm ci --dry-run --ignore-scripts --no-audit --no-fund` passed on the candidate and direct auto-merged package pairs (440 packages planned) and failed with `EUSAGE` on `85959ef`. A real `npm ci --ignore-scripts` on isolated `85959ef` files failed with the same `EUSAGE`. A selective scratch pair from the direct merge result, with main's security files and the adapted lint test, installed 327 packages with `npm ci --ignore-scripts`; its focused contract suite passed 23/23. Lifecycle scripts were disabled in these installs.

**The `85959ef` mismatch is no longer present at the current alternate tip.** I independently checked `ec897393...`: root manifest/lock declarations match, its test script again invokes both candidate gates, and the lock has 36 libc fields. The new `tests/package-lock-root-contract.test.mjs` passes on `ec897393...` and distinguishes the old mismatch (it fails on an extracted `85959ef` pair). Do not report the old `EUSAGE` as a current defect on `ec897`.

## Current cross-layer risk at `ec897393`: the evidence workflow cannot load its bundler

Two hypotheses for the loop-source regression harness were: (1) `esbuild` is still available transitively after clean install, or (2) the checked-in harness imports an undeclared direct dependency and cannot start.

The distinguishing experiment confirmed (2):

- `scripts/loop-src-regression.mjs` imports `build` from `esbuild`.
- `.github/workflows/study-evidence.yml` invokes that script. The workflow is marked pre-integration-only; its push trigger names another branch, but it also supports manual dispatch.
- At `ec897393...`, neither `package.json`, the lock root, nor the lock package tree declares/includes `esbuild`.
- On an isolated copy of the `ec897` manifest/lock, Node 24.23.0 + npm 10.9.8 `npm ci --ignore-scripts --no-audit --no-fund` installed 325 packages; executing the checked-in harness entrypoint against that installed tree failed immediately with `ERR_MODULE_NOT_FOUND: Cannot find package 'esbuild'`.

`tests/study-evidence-toolchain-contract.test.mjs` is the accompanying regression witness: the candidate is its positive control, and `ec897` is its negative control. This is a branch-local CI/evidence harness defect, not a demonstrated user-facing movie-review defect. The integrator should either restore an exact direct `esbuild` dependency plus the intended fail-closed lifecycle policy if the probe is retained, or remove the pre-integration-only workflow/harness at merge as its header requires.

## Security-contract distinction

At current `ec897`, the candidate-shaped workflow/config test passes 6/6. Applying main's stricter workflow contract to those files fails 3/6; main's own workflow/config/contract passes 6/6. This is a static policy difference, not proof of a live credential or scanner finding. No Gitleaks binary/container scan was run. Keep main's narrower exception unless an independently tested alternative preserves its commit, path, rule and reporting safeguards.

## Checks and limits

- Assigned-ref focused lint-toolchain and both integration contracts passed 11/11. The harness contract passed on the candidate fixture and failed on `ec897` because the direct `esbuild` declaration is absent.
- Selective scratch on the direct package pair: `npm ci --ignore-scripts` passed (327 packages); focused lint, loop-harness, lock-libc, brand, root-lock, workflow-security and Gitleaks-report tests passed 24/24.
- The latest full `npm test` attempt on the assigned checkout reached 144/145 tests; the sole failure was `tests/bundle-tools.test.mjs` spawning unavailable `ffmpeg` (`ENOENT`), so the chained domain regression runner was not reached. This is not a full-suite pass.
- Not demonstrated: install with lifecycle scripts enabled on the final integration head, full domain regression, full lint/typecheck/build, production smoke, browser/visual review, a live Gitleaks scan, or current exact-head iOS/WebKit recovery. No product/editorial/spoiler behavior was changed or verified here.

## Next owner action

Refresh the final candidate and integration refs. Resolve the four direct-merge conflicts while preserving main's security/reporting contract and the candidate's accepted tests. On the current alternate tree, either remove the pre-integration-only study workflow or restore and clean-install its direct bundler dependency before invoking it. Then run the locked install with the repository's real lifecycle policy, full tests/domain regression, lint, typecheck, production build/smoke, and the required browser/AT gates on the resulting exact head. Keep the existing iOS Safari and WebKit failures open until current exact-head evidence diagnoses them.
