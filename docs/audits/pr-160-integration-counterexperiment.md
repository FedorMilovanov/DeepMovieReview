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

## Study-evidence harness: broken on `ec897393`, repaired and exercised on candidate `34daf42`

The original hypotheses were: (1) `esbuild` remains available transitively after clean install, or (2) the checked-in harness imports an undeclared direct dependency and cannot start. The isolated `ec897393...` experiment confirmed (2): `scripts/loop-src-regression.mjs` imports `build` from `esbuild`, the workflow invokes that entrypoint, and neither the manifest nor lock declares `esbuild`. On a clean `ec897` copy, Node 24.23.0 + npm 10.9.8 `npm ci --ignore-scripts --no-audit --no-fund` installed 325 packages, then the harness failed immediately with `ERR_MODULE_NOT_FOUND: Cannot find package 'esbuild'`.

The `arena/79915da1-deepmoviereview` candidate at `34daf42a174e0e5bccaf9e90be41262a026207b6` repairs the toolchain contract without deleting evidence:

- The harness imports are present in `.github/workflows/study-evidence.yml`; its actual order is locked `npm ci --no-audit --no-fund`, Chromium provisioning (`npx playwright-core install --with-deps chromium`), then `node scripts/loop-src-regression.mjs`. The install does not pass `--ignore-scripts` or a lifecycle-policy bypass.
- `package.json` pins direct devDependency `esbuild` to exact `0.25.10`; `package-lock.json` carries the same root pin, `node_modules/esbuild@0.25.10`, and the optional `@esbuild/linux-x64@0.25.10` binary.
- `.npmrc` has `strict-allow-scripts=true`; `package.json` explicitly sets `allowScripts.esbuild=false` so esbuild's `postinstall` is denied while its locked optional platform binary serves the JS API.
- An isolated archive of that candidate was installed with Node `v24.23.0` and npm `11.21.3`, the npm version vendored at [Node tag `v24.23.0`](https://github.com/nodejs/node/blob/v24.23.0/deps/npm/package.json). The exact workflow install command `npm ci --no-audit --no-fund` succeeded without `--ignore-scripts` (325 packages). `npm ls esbuild @esbuild/linux-x64 --depth=1` showed both locked packages; importing `build` succeeded. `npm install-scripts ls --json` returned no unreviewed scripts even though the installed esbuild package declares `postinstall: node install.js`, confirming the explicit denial was applied.
- A separate controlled local-package negative control had an unapproved `install` script write a sentinel. Under npm 11.21.3 and `strict-allow-scripts=true`, clean `npm ci` failed with `ESTRICTALLOWSCRIPTS` and the sentinel was absent. This verifies fail-closed behavior, not merely the `.npmrc` text.
- The target harness then passed all five browser assertions: initial source plays; prop swap re-points both videos and fetches the new URL; a mid-dissolve swap re-initializes state; quality-off pauses both; quality-on resumes the same source. Request counts were `old=2`, `new=1`. The sandbox cannot fetch Playwright's browser CDN, so this run used a Chromium binary supplied separately by npm-registry package `@sparticuz/chromium@158.0.1` via the harness's `CHROMIUM_PATH` override; the workflow's exact CDN provisioning step was inspected and its order is covered by the contract test, but was not downloaded in this sandbox.

`tests/study-evidence-toolchain-contract.test.mjs` now checks the real workflow order and that no install-script bypass appears, alongside exact manifest/lock declarations and lifecycle policy. The candidate is its positive control. `ec897` remains a negative control for missing `esbuild`, and a candidate-shaped mutant without `allowScripts.esbuild=false` remains a negative control. The harness evidence should be retained in integration; deletion is not authorized by this task and must not be used merely to make checks pass. This is a CI/evidence harness/toolchain defect, not a demonstrated user-facing movie-review defect.

## Security-contract distinction

At current `ec897`, the candidate-shaped workflow/config test passes 6/6. Applying main's stricter workflow contract to those files fails 3/6; main's own workflow/config/contract passes 6/6. This is a static policy difference, not proof of a live credential or scanner finding. No Gitleaks binary/container scan was run. Keep main's narrower exception unless an independently tested alternative preserves its commit, path, rule and reporting safeguards.

## Checks and limits

- On the assigned branch, a clean `npm ci --no-audit --no-fund` under Node `v24.23.0` + npm `11.21.3` (with the repository `.npmrc` active and no ignore-scripts flag) installed 329 packages. The current assigned branch does not contain the branch-bound evidence workflow.
- Assigned-ref focused lint-toolchain, root-lock, and harness-contract tests passed 11/11 after that clean install. The updated workflow contract passed on candidate `34daf42`; `ec897` failed as expected for missing direct `esbuild`, and the mutant lacking explicit `allowScripts.esbuild=false` failed as expected.
- On the clean candidate install, the actual loop-source browser harness passed 5/5 using the local npm-registry Chromium override described above. The workflow's remote Playwright browser download itself was not run in this network-restricted sandbox.
- Selective scratch on the direct package pair: `npm ci --ignore-scripts` passed (327 packages); focused lint, loop-harness, lock-libc, brand, root-lock, workflow-security and Gitleaks-report tests passed 24/24. The retained minimatch positive and over-budget controls and both candidate gate tests remain in scope.
- The latest full `npm test` attempt on the assigned checkout reached 144/145 tests; the sole failure was `tests/bundle-tools.test.mjs` spawning unavailable `ffmpeg` (`ENOENT`), so the chained domain regression runner was not reached. This is not a full-suite pass.
- Not demonstrated: full domain regression, full lint/typecheck/build on the final integration head, production smoke, full browser/visual/AT review, a live Gitleaks scan, or current exact-head iOS Safari/WebKit recovery. No product/editorial/spoiler behavior was changed or verified here.

## Next owner action

The coordination note names 26be2cde as the sole integrator; keep this assigned toolchain branch as a portable support delta and do not modify the shared/canonical integration ref. Refresh the refs and resolve the four direct-merge conflicts while preserving main's accepted #173 security/reporting contract, the candidate minimatch controls, and both candidate gate tests. Retain the evidence harness with the candidate's exact direct `esbuild` pin, coherent lock, and fail-closed lifecycle policy; deletion requires explicit approval and must not be a shortcut around failing checks. Then run the locked install and all domain, lint, typecheck, build/smoke, and browser/AT gates on the resulting exact head. Supply/restore `ffmpeg` so the domain runner actually runs. Keep the existing iOS Safari and WebKit failures open until current exact-head evidence diagnoses them.
