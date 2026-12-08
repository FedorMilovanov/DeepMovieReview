# PR #160 integration counterexperiment

**Evidence snapshot (UTC, 2026-12-08; refreshed after MAX's reconcile).** Isolated integration audit and regression witnesses only—not integration or release approval.

## Exact refs, ownership and release gate

- Current `main`: `6edf0d4a2052202238e9779010a1452893c24b39`, the merge commit for accepted PR #173.
- PR #160 remains open on base `6edf0d4a2052202238e9779010a1452893c24b39`, exact head `6526f11db8fbbffee32853c97d9093eb64c0c360`, and GitHub reports `mergeable=true` (direct API readback at 2026-12-08 15:52Z). The canonical `arena/79915da1-deepmoviereview` ref points to this same two-parent reconcile, with parents `34daf42a174e0e5bccaf9e90be41262a026207b6` and `6edf0d4...`; it was written by MAX `26be2cde`, not by this assigned branch. At that exact PR head, both FORGE guard files and their `npm test` registration are still absent, so the patch has not yet been integrated.
- The 15:52Z hosted check readback for `6526f11` showed 30 check-runs: 27 success, one neutral, one Gitleaks failure, and one `Native iOS Safari` rerun still in progress. The in-progress job `147570332001` had passed checkout, exact-head verification, `npm ci`, and build; its installed-iPhone-Simulator test step had not completed. The Gitleaks run `48096590780` failed; its bounded annotation reports one `generic-api-key` finding at `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md:35` on commit `04320a223ef2`, with the secret value omitted. MAX's later report [#7522381081](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7522381081) attributes this hit to a 40-hex Git commit SHA quoted in historical review prose on live PROVENANCE history, not a credential. This lane verified the finding metadata but could not inspect the full scanner log/match or independently reproduce the classification; it remains a red check pending the security-policy owner's disposition. The separate combined commit status still reports Vercel failure, “Deployment rate limited — retry in 24 hours” (last updated 07:49Z). `app-shell` and `Rendered contrast (webkit)` are green on this head; the historical-only iOS forensic check is neutral. None of these statuses is release approval.
- The alternate `arena/b6938c4d-deepmoviereview` tip remains `ec897393c02fbe7a9ce1a42fb2a2de7835130e3f`; it is historical evidence, not the canonical integration target.
- The active assigned checkout is `arena/4a50c615-deepmoviereview`, based on `6edf0d4...`; it is not the #160 head or an integration-owner ref. This work did not change main or the canonical integration ref.

## Direct merge versus selective reconciliation

### Direct three-way merge

The historical direct merge of `origin/main` and the prior candidate head `34daf42a174e0e5bccaf9e90be41262a026207b6` (then `origin/arena/79915da1-deepmoviereview`) produced tree `9fdaf8e05a82b54012c20f7e761be31169ada701` with four unresolved semantic conflicts:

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

## Study-evidence harness: broken on `ec897393`, repaired on `34daf42`, retained by `6526f11`

The original hypotheses were: (1) `esbuild` remains available transitively after clean install, or (2) the checked-in harness imports an undeclared direct dependency and cannot start. The isolated `ec897393...` experiment confirmed (2): `scripts/loop-src-regression.mjs` imports `build` from `esbuild`, the workflow invokes that entrypoint, and neither the manifest nor lock declares `esbuild`. On a clean `ec897` copy, Node 24.23.0 + npm 10.9.8 `npm ci --ignore-scripts --no-audit --no-fund` installed 325 packages, then the harness failed immediately with `ERR_MODULE_NOT_FOUND: Cannot find package 'esbuild'`.

The `arena/79915da1-deepmoviereview` candidate at `34daf42a174e0e5bccaf9e90be41262a026207b6` repairs the toolchain contract without deleting evidence:

- The harness imports are present in `.github/workflows/study-evidence.yml`; its actual order is locked `npm ci --no-audit --no-fund`, Chromium provisioning (`npx playwright-core install --with-deps chromium`), then `node scripts/loop-src-regression.mjs`. The install does not pass `--ignore-scripts` or a lifecycle-policy bypass.
- `package.json` pins direct devDependency `esbuild` to exact `0.25.10`; `package-lock.json` carries the same root pin, `node_modules/esbuild@0.25.10`, and the optional `@esbuild/linux-x64@0.25.10` binary.
- `.npmrc` has `strict-allow-scripts=true`; `package.json` explicitly sets `allowScripts.esbuild=false` so esbuild's `postinstall` is denied while its locked optional platform binary serves the JS API.
- An isolated archive of that candidate was installed with Node `v24.23.0` and npm `11.21.3`, the npm version vendored at [Node tag `v24.23.0`](https://github.com/nodejs/node/blob/v24.23.0/deps/npm/package.json). The exact workflow install command `npm ci --no-audit --no-fund` succeeded without `--ignore-scripts` (325 packages). `npm ls esbuild @esbuild/linux-x64 --depth=1` showed both locked packages; importing `build` succeeded. `npm install-scripts ls --json` returned no unreviewed scripts even though the installed esbuild package declares `postinstall: node install.js`, confirming the explicit denial was applied.
- A separate controlled local-package negative control had an unapproved `install` script write a sentinel. Under npm 11.21.3 and `strict-allow-scripts=true`, clean `npm ci` failed with `ESTRICTALLOWSCRIPTS` and the sentinel was absent. This verifies fail-closed behavior, not merely the `.npmrc` text.
- The target harness then passed all five browser assertions: initial source plays; prop swap re-points both videos and fetches the new URL; a mid-dissolve swap re-initializes state; quality-off pauses both; quality-on resumes the same source. Request counts were `old=2`, `new=1`. The sandbox cannot fetch Playwright's browser CDN, so this run used a Chromium binary supplied separately by npm-registry package `@sparticuz/chromium@158.0.1` via the harness's `CHROMIUM_PATH` override; the workflow's exact CDN provisioning step was inspected and its order is covered by the contract test, but was not downloaded in this sandbox.

`tests/study-evidence-toolchain-contract.test.mjs` now checks the real workflow order and that no install-script bypass appears, alongside exact manifest/lock declarations and lifecycle policy. The candidate is its positive control. `ec897` remains a negative control for missing `esbuild`, and a candidate-shaped mutant without `allowScripts.esbuild=false` remains a negative control. The harness evidence should be retained in integration; deletion is not authorized by this task and must not be used merely to make checks pass. This is a CI/evidence harness/toolchain defect, not a demonstrated user-facing movie-review defect.

## Portable toolchain guards for the reconciled head `6526f11`

The canonical candidate has the required production toolchain already: exact `esbuild` `0.25.10` in the manifest and lock, `allowScripts.esbuild=false`, `strict-allow-scripts=true`, and the Node 24 / ordinary `npm ci` / Chromium / loop-harness workflow sequence. Its `npm test` also retains the candidate `lock-libc` and `brand-name` gates and the positive plus over-budget minimatch controls, with main's `@typescript-eslint/typescript-estree` `8.72.2` pin. However, the exact `6526f11` tree does not contain the two FORGE regression witnesses (`tests/package-lock-root-contract.test.mjs` and `tests/study-evidence-toolchain-contract.test.mjs`) and does not register them in `npm test`.

[`pr-160-toolchain-guards-6526.patch`](pr-160-toolchain-guards-6526.patch) is the portable, three-path delta against exact `6526f11`: add those two tests and register them in the existing `npm test` list. It deliberately changes neither `package-lock.json` nor the reconciled lint/security workflows, and leaves both candidate gate tests in place. `git apply --check` passed on a fresh archive of `6526f11`; patch SHA-256 is `c44072de8d9364d422d37d8688399e60056589c820118e6fdaa41747c5fcfd61`.

I then reran a clean scratch copy of `6526f11` with that patch overlay using Node `v24.23.0` + npm `11.21.3` (the npm version vendored by that Node release), matching the workflow's Node 24 toolchain. Strict-policy `npm ci --no-audit --no-fund` added 325 packages; `npm install-scripts ls --json` returned no unreviewed scripts, and both esbuild plus its optional Linux x64 binary imported/resolved. Using temporary FFmpeg 5.1.1 / ffprobe binaries from npm-registry packages outside the repository, the patched scratch ran `npm test` at **174/174** and the chained domain regression runner at **269/269**. A disposable local Git metadata directory was provided because four existing tests call `git`; no canonical ref or tracked dependency was changed. This is a local exact-tree-plus-patch verification, not a hosted CI or release-acceptance claim.

## Security-contract distinction

On the historical `ec897` alternate, the candidate-shaped workflow/config test passed 6/6. Applying main's stricter workflow contract to those files failed 3/6; main's own workflow/config/contract passed 6/6. This is a static policy difference, not proof of a live credential or scanner finding. No Gitleaks binary/container scan was run. Keep main's narrower exception unless an independently tested alternative preserves its commit, path, rule and reporting safeguards.

## Checks and limits

- Assigned-ref focused lint-toolchain, root-lock, and harness-contract tests passed 11/11; the candidate fixture passed, `ec897` failed for missing direct `esbuild`, and the mutant without `allowScripts.esbuild=false` failed as intended.
- After using npm-registry FFmpeg 5.1.1 / ffprobe binaries in `PATH` (outside Git and without changing the manifest/lock), the assigned branch passed full `npm test`: **145/145** Node tests plus **173/173** domain regressions. The earlier sandbox `ffmpeg ENOENT` is therefore an environment/tool availability issue, not a current test failure. The canonical CI workflow now explicitly installs FFmpeg/ffprobe via its OS package step.
- On a clean patched scratch copy of exact `6526f11`, Node `v24.23.0` + bundled npm `11.21.3` policy `npm ci` passed (325 packages), the full suite passed **174/174**, and the chained domain runner passed **269/269**. The exact package patch passes `git apply --check` on an unmodified archive of that head.
- The earlier isolated candidate workflow run passed the actual loop-source harness 5/5 with the local npm-registry Chromium override. Neither that override nor the scratch test is a hosted/browser-platform gate.
- Latest hosted exact-head readback at `6526f11` (2026-12-08 15:52Z): `app-shell` and `Rendered contrast (webkit)` succeeded; `Native iOS Safari` rerun remained in progress; Gitleaks full-history failed with the bounded finding metadata described above; Vercel's separate combined status failed on a build-rate limit. The Gitleaks annotation identifies metadata only and omits the matched value. MAX's SHA false-positive diagnosis is attributed, not independently verified by this lane, and the check remains red pending AEGIS disposition. Do not claim current iOS, security, or deployment acceptance from the local suite.
- Not independently demonstrated by this lane: production preview/runtime 2×2 acceptance, full browser/visual/AT review, the Gitleaks hit's full matched-field provenance, a completed current iOS rerun, or recovery of Vercel deployment capacity. No product/editorial/spoiler behavior was changed or verified here.

## Next owner action

26be2cde remains the sole integrator. At the 15:52Z readback, PR #160 still targets `6526f11`, which does not contain the two guard tests or their `npm test` registration; the published patch remains on this assigned branch at `1c92c9e` (patch SHA-256 recorded above). The integration owner must decide whether to apply the reviewed, check-applied delta to the exact selected head; do not write to or rebase the canonical ref from this assigned branch. Keep main's accepted #173 security/reporting safeguards, the minimatch positive/over-budget controls, and both candidate gate tests. Preserve the study evidence with its exact `esbuild` pin, coherent lock, and fail-closed lifecycle policy; deletion requires explicit approval and is not a route to green checks. Wait for the current Native iOS rerun to finish, and have AEGIS disposition the Gitleaks finding without weakening safeguards; Vercel also remains rate-limited. Once any integration changes the head, rerun package/test inventory and the clean policy install on that exact tree. WebKit is green in the latest readback; retain that exact-head evidence and rerun if the head changes. Do not merge or deploy while required checks and owner approvals remain unresolved.
