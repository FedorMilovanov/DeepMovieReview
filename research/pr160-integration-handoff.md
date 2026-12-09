# PR #160 integration research handoff

**Original read-only inputs (historical):** `main` `6edf0d4a2052202238e9779010a1452893c24b39`; PR #160 head `34daf42a174e0e5bccaf9e90be41262a026207b6`; reconciliation `85959ef62961147756540c9d1a037d14485e2c35` (parents: `b21d44841166cf883ad270c4eb38525fc33669dd`, then main). The findings below that name `85959ef` remain specific to that exact SHA. The original informational handoff is [posted on PR #160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7508587040).

**Current checkout state:** assigned branch `arena/034cb2e8-deepmoviereview` remains at base `6edf0d4a2052202238e9779010a1452893c24b39`; `research/` is untracked in this checkout. No PR #160 source, main, or remote branch was changed by this follow-up; no commit, push, merge, or new PR was made.

## Selected risk and hypotheses

The security-sensitive seam is the full-history Gitleaks exception: main scopes one synthetic `generic-api-key` false positive with **commit AND exact path AND rule**, while the PR candidate/reconciliation tree has a path-only exception. The real alternatives were:

- **H0:** Gitleaks' configured allowlist behavior still confines the candidate exception to the original false-positive occurrence.
- **H1:** the candidate exception suppresses future `generic-api-key` detections in any matching path, even in a later commit or a sibling path.

The isolated synthetic scanner probe is `research/pr160-gitleaks-allowlist-probe.sh`. It reads the actual config files from the two exact Git SHAs and mutates only the commit pin in a temporary copy of main's config so the exact-condition control can be exercised against a synthetic baseline commit.

## Experiment result

Ran Gitleaks **8.30.1** on a throwaway Git repository. Every test value was a deterministic SHA-256 of a public fixture label; none was a credential. Scan commands used the workflow's full-history log options, `--redact`, the same `generic-api-key` default rule, and separate strict, candidate, and no-allowlist configurations.

| Scenario | Main-shaped exact commit + path + rule | Candidate path-only | No allowlist |
|---|---:|---:|---:|
| Baseline false-positive fixture at its explicitly allowed synthetic commit | 0 | 0 | 1 |
| Four-commit history: later commit at same path, sibling matching path, unrelated path | 3 | 1 | 4 |

The strict configuration suppressed only the baseline. The candidate configuration suppressed both the later same-path finding and the sibling-path finding; its remaining finding was the unrelated-path control. A harmless `token: "placeholder-not-secret"` control produced zero findings. Thus the scanner detected the synthetic finding when unfiltered, the allowlist effect was not a global scanner disable, and the path-only exception has the hypothesized false-negative scope. **This demonstrates policy behavior, not an actual credential in the repository or a real-world leak.**

The scanner executable came from `@nogoo9/gitleaks-linux-x64@8.30.1-post.3` on npm, reported version `8.30.1`, and its downloaded package SHA-512 matched the npm SLSA-provenance subject. That provenance names the publisher's `v8.30.1` workflow; its build script verifies downloaded upstream release archives against Gitleaks checksums. This was not the exact pinned GHCR image digest from CI: direct GitHub Release asset downloads redirect to a host unavailable in this sandbox. Treat this as a controlled scanner experiment, **not** as CI evidence.

## Reconciliation audit: exact tree differs from its claim

The conflict-resolved tree exists and is a descendant of both PR #160 and current main, but it is not a verified drop-in reconciliation:

1. In `85959ef`, `.gitleaks.toml` and `.github/workflows/secret-scan.yml` are byte-identical to first parent `b21d4484` / candidate `34daf42a`, and differ from current main. The committed allowlist is therefore the path-only policy measured above. Its workflow runs `tests/workflow-security-contract.test.mjs` but not main's `tests/gitleaks-report.test.mjs`.
2. Its dependency manifest and lockfile are inconsistent. The merge tree's `package.json` has main's versions, while `package-lock.json` is unchanged from first parent `b21d4484`. On Node `v24.23.0` / npm `10.9.8`, the exact CI command `npm ci --no-audit --no-fund` failed at `85959ef` before install with 17 package-version mismatches (including `motion`, `@next/eslint-plugin-next`, and several `@typescript-eslint/*` packages). The same mismatch also fails under npm `11.21.3`; clean controls pass with npm `10.9.8` on `34daf42a` (310 packages) and `6edf0d4a` (314 packages), and npm `11.21.3` on `6edf0d4a` (329 packages). It also passed on `b21d4484` before the merge resolution. No `npm install` repair was attempted. Typecheck, lint, tests, and build were therefore not rerun on `85959ef` from a clean install.
3. GitHub reports only a Vercel check on exact `85959ef`; the local test/build claims in the comment were not independently established as exact-head CI. PR #173's separate merged head `1c265f3f` has its own successful checks and is not evidence for `85959ef`.
4. At the latest read-only check, #160 is still OPEN at exact head `34daf42a`, `DIRTY`/`CONFLICTING`, with 29 successful checks and two failures (`Native iOS Safari`, `Rendered contrast (webkit)`); its exact-head Gitleaks job itself is SUCCESS. These are observations of the current rollup, not a claim that the reconciliation SHA passed the same gates.

The ordinary merge rehearsal of #160 `34daf42a` into `6edf0d4a` had four conflicts: `.gitleaks.toml`, `.github/workflows/secret-scan.yml`, `tests/lint-toolchain.test.mjs`, and `tests/workflow-security-contract.test.mjs`. A selective transplant could avoid taking unrelated candidate changes, but dependency and security-policy choices still need an explicit exact-tree review; the branch name or reconciliation commit message is not enough.

## Handoff / remaining work

Before using `85959ef` as the integration base, an authorized integrator should reconcile `package.json` and `package-lock.json` as one locked set; preserve or intentionally supersede main's commit+path+rule Gitleaks exception and tested report handling; then run clean `npm ci` and all required exact-HEAD gates. No merge, cherry-pick, or source change to PR #160 was performed here. No browser, production service, or visual check was used for this scanner/dependency experiment.

This checkout's assigned branch remains `arena/034cb2e8-deepmoviereview` at base `6edf0d4a`. Its matching remote branch does not exist; nothing was pushed and no remote branch was created. The external handoff is an informational comment on existing PR #160; no new PR will be opened.

## Follow-up exact-tree audit: remote reconciliation tip `7f8e67b` (2026-12-08)

The remote ref `arena/b6938c4d-deepmoviereview` advanced from `ec897393c02fbe7a9ce1a42fb2a2de7835130e3f` to `7f8e67bb26c0f2705d971c3c7f287bafa18986e4` during this review. Exact `7f8e67b` is a descendant of both PR #160 head `34daf42a` and main `6edf0d4a`; it is **not** the PR head. The commit and issue comment claim three fixes. Exact-tree inspection confirms the changes below, but GitHub API reports **zero check-runs on `7f8e67b`**.

### Independently confirmed fixes

- `.gitleaks.toml`, `.github/workflows/secret-scan.yml`, and `tests/workflow-security-contract.test.mjs` at `7f8e67b` are byte-identical to current main. This restores the tested commit+exact-path+rule (`condition = "AND"`) exception, `--config=.gitleaks.toml`, the JSON diagnostic helper, and its tests. The earlier synthetic probe's broad-suppression result is for the old path-only config at `34daf42a`/`ec897393`, not this restored config; no exact-7f scanner CI run was found.
- `package.json` and `package-lock.json` include direct `esbuild@0.25.10`; the exact-tree loop harness now resolves esbuild after a clean install under npm 10.
- Under Node `v24.23.0` / npm `10.9.8`, exact `7f8e67b` `npm ci --no-audit --no-fund` passed (310 packages); esbuild JS and native binary both report `0.25.10`; the lock retained all 36 `libc` fields. `npm audit --audit-level=info` reported 0 vulnerabilities. Style contract, typecheck, lint, 164 Node contract tests (excluding the FFmpeg-dependent `bundle-tools` file), and 280 TypeScript regression tests passed. Preview-enabled and public (`DMR_PREVIEW_CONTENT_ENABLED=false`) production builds also succeeded.
- The new absence-modality regression passed in the 280-test TypeScript suite. The exact policy rejects `sound + frame-sweep` and `picture + audio-audit`, requires an `absenceOf` value for a recorded absence, and accepts the documented positive controls.

### Two remaining integration risks on exact `7f8e67b`

1. **npm 11 strict-script install failure (version-sensitive CI blocker).** The tree's `.npmrc` sets `strict-allow-scripts=true`; the workflow explicitly verifies that setting. But `package.json` adds `esbuild` while `allowScripts` still contains only `"ffmpeg-static": false`. With npm `11.21.3`, clean `npm ci --no-audit --no-fund` on the exact tree failed before installing dependencies with `ESTRICTALLOWSCRIPTS`, naming `esbuild@0.25.10` as an unreviewed install-script package. npm `10.9.8` passed, so do not generalize the npm-10 result to the strict npm-11 environment. As a temp-only control, adding `"esbuild": false` to `allowScripts` made npm-11 `npm ci` pass (325 packages), with the esbuild binary present and the exact lock hash / all 36 `libc` fields unchanged. The source comment says esbuild's postinstall is denied in `allowScripts`, but the committed manifest does not currently declare that denial. The setup-node workflow selects Node 24 but does not pin npm; verify the actual runner's npm version and make the allow/deny decision explicit before calling this gate green.
2. **Preview draft remains in the statically prerendered homepage after runtime opt-out.** On exact `7f8e67b`, a production build with `DMR_PREVIEW_CONTENT_ENABLED=true` reports `/` as static (`○`) and `/films` as dynamic (`ƒ`). Serving those same artifacts with `DMR_PREVIEW_CONTENT_ENABLED=false` left visible `Форсаж` text on `/` (one visible occurrence), while `/films` had no `Форсаж`; a separate public build made with preview disabled had no `Форсаж` on `/`. Thus a public rebuild is clean, but a preview-built artifact reused with runtime preview disabled still exposes the draft card on the homepage. The existing CI runtime-opt-out smoke step checks only `/films`, so it misses `/`. If runtime opt-out is intended to protect all routes, this needs a homepage fix and matching test; if the deployment contract is “always rebuild public artifacts with preview off,” encode that contract and test the actual artifact path. `noindex` is not an access-control boundary.

The complete `npm test` chain was not independently run on this sandbox because `ffmpeg`/`ffprobe` are absent; the workflow installs FFmpeg, and I excluded only the dependent `tests/bundle-tools.test.mjs` file from the passing Node-test count above. Browser/native checks were not reproduced locally. Do not represent the local partial gates or commit-message claims as exact-head GitHub CI.

### GitHub disposition at 2026-12-08 07:44 UTC (historical snapshot; superseded below)

PR #160 is still OPEN on `34daf42a174e0e5bccaf9e90be41262a026207b6`, `DIRTY`/conflicting, with 29 successful checks, 2 failures (`Native iOS Safari`, `Rendered contrast (webkit)`), and one neutral historical check. The `7f8e67b` reconciliation branch is separate and has no check-runs; its commit message and comments are claims, not exact-head CI evidence. No PR/main/source changes, cherry-picks, commits, pushes, or new comments were made in this follow-up. The assigned checkout remains on `arena/034cb2e8-deepmoviereview` at base `6edf0d4a`, with only the existing untracked `research/` artifacts.

## Follow-up exact audit: canonical PR head `6526f11` (2026-12-08)

The canonical PR branch advanced to `arena/79915da1-deepmoviereview` at `6526f11db8fbbffee32853c97d9093eb64c0c360`, a two-parent merge of PR head `34daf42a` and main `6edf0d4a`. This is the exact PR #160 head; earlier `7f8e67b` findings are historical and should not be substituted for this tree. The separate audit ref `arena/b6938c4d-deepmoviereview` was at `e7131323` during the comparison, then advanced to `e974e8be97a241adfdd005e222ac2416456aceb6`; neither audit SHA is the PR head.

### What changed / passed on exact `6526f11`

- `package.json` now explicitly sets `allowScripts.esbuild = false` alongside `ffmpeg-static = false`, while `.npmrc` keeps `strict-allow-scripts=true`. On a clean extraction, Node `v24.23.0` / npm `11.21.3` `npm ci --no-audit --no-fund` passed (325 packages); esbuild JS and native binary both report `0.25.10`; the lock retains 36 `libc` entries. This resolves the npm-11 install failure observed on `7f8e67b`.
- Exact `6526f11` has 11 committed `.test.mjs` modules: nine are registered by `npm test`, two by the secret-scan workflow. All six committed `.test.ts` modules match the six suites named by `scripts/run-regression-tests.mjs`. The separate `e7131323` inventory edit adds names for two test files not present in the canonical `6526f11` tree; do not transplant that edit blindly.
- On the exact extracted tree, the security/workflow/lock tests passed **14/14**, typecheck passed, and lint passed with 0 warnings/errors. GitHub's exact-head `app-shell` check is also SUCCESS. I later attempted full `npm test` in an exact-`6526f11` disposable worktree with Node 24.23.0/npm 11.21.3: the Node stage ended **171/172**, with the sole failure `spawnSync ffmpeg ENOENT` in `tests/bundle-tools.test.mjs`; the `&&` chain therefore did not reach the regression script. Direct regression execution was done separately as described below. Hosted run logs could not be downloaded (GitHub Actions log endpoint returned EOF), so the hosted npm version remains unconfirmed.
- Production preview and public builds both succeeded. The preview build route table still marks `/` static and `/films` dynamic.

### Findings still open on exact `6526f11`

1. **Homepage runtime opt-out remains reproducibly incomplete.** Built with `DMR_PREVIEW_CONTENT_ENABLED=true`, then served with it false: `/` still renders one visible `Форсаж` draft card, while `/films` contains no `Форсаж`. A separate public build with preview disabled omits the draft on `/`. The CI runtime-opt-out smoke still requests only `/films`. This is conditional on deployment: either make/test the homepage runtime gate, or enforce and test that public artifacts are always rebuilt with preview disabled. The exact current candidate still contains this behavior.
2. **The Gitleaks gate is red, but its single finding appears to be a public identifier false positive outside PR/main ancestry.** Exact-head check `Gitleaks full-history scan` reports one `generic-api-key` at `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md:35`, commit `04320a223ef25da48f48c3c276a0f2d3c4f948d5`. That file is absent from the current PR tree. GitHub compare shows the finding commit diverges from both PR head `6526f11` and main `6edf0d4a` (common base `4fc661b`), so it is not in either ancestry; the workflow explicitly scans `--all --full-history`. I inspected the exact historical line without printing its value: the 40-hex value immediately following `API:` is the public commit ID `85959ef62961147756540c9d1a037d14485e2c35`; there is no token assignment, auth header, or credential-bearing URL/query on that line. This strongly indicates a rule false positive, not a secret introduced by PR #160. The check remains red until the repository-wide finding is resolved; if suppressing, keep it commit+exact-path+rule scoped (or remove/rewrite the triggering history), never broaden the allowlist. The failure annotation itself is bounded and redacted; security/report tests passed 14/14.
3. **Native iOS Safari remains red.** Its exact-head annotation reports an `AggregateError` because both the fresh Simulator test and cleanup failed in `withFreshGestureSimulator`; this review did not establish whether the cause is runner infrastructure or product behavior. `Rendered contrast (webkit)`, which failed on the older head, is now SUCCESS.

### Current GitHub state at 2026-12-08 15:09 UTC

PR #160 is OPEN, `mergeable=true` but `mergeState=UNSTABLE`, at exact head `6526f11db8fbbffee32853c97d9093eb64c0c360`: 30 successful checks, 2 failures (`Gitleaks full-history scan`, `Native iOS Safari`), and one neutral historical check. `Rendered contrast (webkit)` is SUCCESS. The exact candidate is substantially better than `7f8e67b` on npm-11 install policy; the two feature-test registrations on `e713` are not applicable to the `6526` product tree. Homepage runtime coverage, evidence handling for absence claims, and the two current red checks remain unresolved. No PR/main/source changes, commits, pushes, merges, PR comments, or writes to another branch were made; only this local research handoff was extended.

## Exact `e713132` ↔ `6526f11` comparison and follow-up probes (2026-12-08)

### Ref ancestry and hosted checks

- Exact `e7131323857d28df597f0985bc0ecd6e82ebb4a0` has parent `7f8e67bb26c0f2705d971c3c7f287bafa18986e4`; the commit itself changes only `package.json` (registering `making-return-link.test.mjs` and `style-render-cli.test.mjs` under `npm test`). Exact `6526f11` is a two-parent merge of `34daf42a` + `6edf0d4a`.
- Neither exact SHA is an ancestor of the other. GitHub compare `e713...6526` reports `diverged`, `ahead_by=1`, `behind_by=44`, choosing `34daf42a` as merge base. Local `git merge-base --all` reports both `34daf42a` and `6edf0d4a` (criss-cross merge bases); do not describe `e713` as included in `6526`.
- GitHub API on exact `e713` returns one check-run, `Vercel Preview Comments` SUCCESS at `14:55:45Z`, and one separate legacy commit status, `Vercel` FAILURE. There is no GitHub Actions test/CI check-run on that SHA. The audited remote ref subsequently advanced: current `arena/b6938c4d-deepmoviereview` is `e974e8be97a241adfdd005e222ac2416456aceb6`, one commit after `e713`; its exact hosted results are likewise one `Vercel Preview Comments` SUCCESS and a separate `Vercel` FAILURE. Exact PR head `6526` has 33 checks: 30 SUCCESS, 2 FAILURE, 1 NEUTRAL; `app-shell` is SUCCESS. Attempt to download its Actions job log returned EOF from the results endpoint, so the actual hosted npm version remains unconfirmed.
- The two tests registered by `e713` are not general “orphan test” repairs for `6526`. Both files are absent from `6526`; a temporary test-only transplant into a disposable `6526` worktree ran **16 tests, 1 pass / 15 fail**. Two `making-return-link` assertions fail because the candidate still links to `/article` and does not preserve the spoiler level; all 13 `style-render-cli` tests fail because their target script `scripts/style-regression-snapshot.mjs` is absent. This confirms that the registrations assume product changes not present in `6526`; do not treat `e713`'s test results as coverage of the canonical candidate.

### Additional exact-head finding: absent-beat claims are self-supporting on `6526`

- In exact `6526`, `checkCorrectionRow` includes `absentFromMaster` itself among the row's “cited” grounds, and `validateFilmArticle` marks every `corrections` block as section support. A disposable full-article probe started from the valid shipped article, added a new correction row with only `absentFromMaster: true` (no evidence, measurement, absence basis, or modality), then ran the real `validateFilmArticle`. It returned **zero errors**. The temporary regression harness reported 270/270 because the one temporary audit test asserted and reproduced this acceptance; it was not a product fix or a normal passing acceptance test.
- The current audit branch's `e974` commit does **not** apply a product fix. It adds `docs/123-AXIOM/claim-modality-6526f11d.patch` and a README, plus a comment-only edit in `film-package.ts`; the code patch is a separate artifact. It applies cleanly to exact `6526` in a disposable worktree. After applying only that proposed patch there, typecheck passed, regression tests passed **272/272**, and lint passed with 0 warnings/errors. These are my local isolated checks, not hosted checks and not evidence that the patch is in the PR.
- The proposed patch requires `absenceBasis` and `absenceOf`, rejects `sound + frame-sweep` and `picture + audio-audit`, and no longer treats an empty corrections block as sufficient section support. Residual policy question: `absenceBasis` is only an enum label; the patch does not link it to a specific audit/evidence record or locator. Its section-support regression is source-structure based. Decide whether that level of provenance is sufficient before treating this as a complete evidence fix.

### Exact local full-test result and final workspace state

- Full `npm test` on unmodified exact `6526` (Node 24.23.0/npm 11.21.3) reached the `.mjs` stage and stopped at **171/172** because `tests/bundle-tools.test.mjs` could not spawn `ffmpeg` (`ENOENT`). Therefore the chained TypeScript regression stage was not reached in that command; separate exact-head regression runs above are reported separately.
- Assigned checkout remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a2052202238e9779010a1452893c24b39`. All disposable worktrees were removed. No tracked project files changed; `research/` remains untracked. No push, merge, PR comment, or source edit was performed.

## Status refresh and Gitleaks provenance (2026-12-08 15:50 UTC)

- Remote tips are unchanged: PR `arena/79915da1-deepmoviereview` = `6526f11…`; audit `arena/b6938c4d-deepmoviereview` = `e974e8b…`; `main` = `6edf0d4a…`.
- PR #160 remains OPEN and MERGEABLE, but `mergeState=UNSTABLE`. The exact head's check-run API currently returns 34 records: 30 SUCCESS, 2 Gitleaks FAILURE runs (07:59 and 15:43 UTC, both same finding), 1 neutral historical run, and 1 `Native iOS Safari` run IN_PROGRESS since 15:36 UTC. The newer iOS rerun is pending, not a current completed failure; the earlier 08:44 failure is historical. A separate legacy commit status `Vercel` is FAILURE with API description `Deployment rate limited — retry in 24 hours`; it is not a GitHub Actions check-run. `app-shell` remains SUCCESS. Thus the latest state is not accurately summarized as “two completed red jobs”: Gitleaks is red, iOS is pending, and Vercel is a separate failed status.
- The latest Gitleaks run `147584271135` again reports exactly one `generic-api-key` at `REVIEW.md:35`, commit prefix `04320a223ef2`. GitHub compare confirms that finding commit is an ancestor of live remote ref `arena/19bc778b-deepmoviereview` (current tip `6429c1da`, two commits after the finding), while the PR head and `main` diverge from it at `4fc661b`. The workflow at exact `6526` sets `fetch-depth: 0` and runs Gitleaks with `--log-opts="--all --full-history --sparse"`; the candidate `.gitleaks.toml` contains an exact commit+path+rule allowlist for a different public digest, not this `REVIEW.md` finding. This gives a concrete explanation for why a full-surface scan of the PR workflow can fail on a public commit ID living on a separate branch, without that commit being in PR/main ancestry. I independently verified that branch's existence and ancestry, but did **not** establish the comment's stronger claim that it is the only live branch containing the finding.
- The separate Vercel status description agrees with the 15:48 comment's rate-limit explanation; I did not access the Vercel deployment host. No local Gitleaks scan was run. The 15:49 comment `7522413875` reports a separate 2×2 preview/runtime HTTP probe on exact `6526`; its preview-build/runtime-off root failure agrees with my earlier exact-head smoke, but I did not rerun the script or independently reproduce its reverse OFF-build/ON-runtime cell in this continuation. The 15:50 comment `7522426873` concerns a portable patch on the separate `6429c1d` provenance branch, not PR head `6526`; I did not treat its test-registration claim as PR evidence or apply that patch. Local assigned branch remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a`; tracked source is unchanged and no PR-side action was taken.

## Preview audit and Native iOS continuation (2026-12-08 16:30 UTC)

### Current refs / exact-head Native iOS run

- PR head remains `6526f11db8fbbffee32853c97d9093eb64c0c360`, OPEN, `MERGEABLE`, `UNSTABLE`. Audit ref `arena/b6938c4d-deepmoviereview` advanced from `e974e8be` to `d0b3e93432b3b9bb94f704b8a9dce0f0a7d27a20`; separate `arena/26be2cde-deepmoviereview` is `77477253be6a75d30621a1b02497a7fc28631c8f`. Neither audit ref is the PR head.
- The exact PR's Native iOS check run `147570332001` **finalized CANCELLED at 16:31:44Z** after the simulator step failed at `16:26:05Z` following 48m39s. The evidence-publication step had started but was cancelled. GitHub annotations report the job exceeded its 50m maximum execution time; a notice also mentions macOS arm64 capacity constraints. This establishes the job-level timeout/cancellation, not the underlying simulator-test failure cause. Checkout, exact-SHA verification, npm ci, and production build steps succeeded. Do not call the iOS check passed or infer a root cause from the timeout annotation.
- The latest full check-run set previously returned 34 records (30 success, two failed Gitleaks runs for the same finding, one neutral, one pending Native iOS); Vercel remains a separate failed commit status, not an Actions check-run. Gitleaks latest run `147584271135` remains failure with the same one historical `generic-api-key` finding.

### Preview-audit artifact inspection (kept separate from the PR tree)

- The new `d0b3e934` commit adds `tests/preview-gate-witness.test.ts` and registers it in that branch's `scripts/run-regression-tests.mjs`. The test is absent from exact PR `6526` (Contents API 404), and `6526`'s regression runner does not list it. `d0b3` has only a `Vercel Preview Comments` success check-run plus a separate Vercel failure status; no hosted Actions test run.
- The test itself hard-codes `AUDITED_MISSING_SURFACE = [the-fast-and-the-furious, pilot-film, second-fixture]`; it does not import or parse the audit script. In contrast, the current audit script I found is on separate ref `arena/26be2cde` at `77477253` (not in `d0b3` or `6526`). Its `GATED_INVENTORY` has nine routes, but only **four** are `absent` in both modes: Fast-and-Furious and Pilot `making/article`. `second-fixture` appears as `/films/second-fixture` with `off=absent, on=visible:Second Fixture`; it has no `making/article` entries. Thus the witness's “six of nine” route-count claim does not match this specific current script ref. This is a cross-ref/version mismatch, not a PR source defect.
- The source premise partly applies to `6526`: blob IDs for `film-registry.ts`, `film-fixtures.ts`, `production-dossiers.ts`, `article-measurements.ts`, and the article route are identical between `6526` and `d0b3`; the production-dossier and article-measurement registries only provide Truman data. The PR's making route differs bytewise from `d0b3`, but the exact `6526` source also checks draft status before looking up the dossier. The fixture `making/article` 404s are therefore not evidence of a current preview-gate failure; they are nondiscriminating coverage for routes with no draft dossier/article data.
- I fetched the exact audit script and its synthetic Node tests from `77477253` into `/tmp` and ran `node --test`: **8/8 passed**. This is a local run of the audit tool's synthetic tests, not a PR test, hosted CI, or production HTTP matrix. It confirms an important limitation: `--expect=on` expects a published anchor on `/` but does not require any preview marker there. The passing synthetic visibility test leaves `/` as a clean published-only page while making `/films` and three draft film pages visible. The `--expect=off` side does check that `/` is marker-free. So the audit has positive controls for the film index and draft detail routes, but a green ON run alone does not prove the homepage draft is present.
- The separate report commit `82b0da5…` contains another party's 2×2 JSONL/log artifacts; these are not my run or hosted checks. Its focused HTTP probe records five routes, while the nine-route audit inventory and its summary logs are separate artifacts. My own exact-`6526` smoke from the prior audit still establishes the ON-build/OFF-runtime homepage leak and the OFF-build/OFF-runtime clean control; I did not rerun the remaining 2×2 cells here.
- The exact PR CI workflow still does not include the `77477253` audit script/test. Its preview-built runtime opt-out check requests `/films`; a separate public build checks `/` with preview disabled. That leaves the already-reproduced ON-build/OFF-runtime `/` leak uncovered by this CI step, and the ON-side root visibility remains unasserted by the separate audit script.

No source files, PR branches, or remote refs were modified. Only this local research handoff was extended; all checks above are tied to their named SHA/ref.

## Status refresh: canonical PR advanced to `12ff898` (2026-12-08 17:01 UTC)

### Refs and hosted status

- Assigned checkout remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a2052202238e9779010a1452893c24b39`; tracked project tree unchanged.
- PR #160's exact current head is now `12ff898ca7c15ad51c9a462c443e196c5e3e7f48`, parent `6526f11db8fbbffee32853c97d9093eb64c0c360`. PR remains OPEN and `MERGEABLE`, with `mergeState=BLOCKED` (last API snapshot 17:01:38Z).
- Remote audit tips moved again: `arena/b6938c4d-deepmoviereview=8de0d84ed468f75d4ed81c12949c7612a57ba9cd`, child of `d0b3e934`; `arena/26be2cde-deepmoviereview=e58326f84df85e99a776bbcb6b9ebe8a6ce8d349`, child of `77477253`. Neither is the PR head. The `8de0d84...12ff898` compare is diverged at merge base `34daf42`: PR has 2 commits after the base, audit tip has 47; `8de0d84` has zero hosted check-runs. `e58326f` is a separate docs-only commit (one file) and likewise has zero check-runs.
- On exact `12ff898`, 16 check-runs were still QUEUED at the final refresh: Secret scanning run `48107576977`, CI run `48107577122`, and dynamic PR/CodeQL run `48107565525`; all 12 listed jobs in CI were queued, including Native iOS job `147623411817`. This is not a test pass/failure result. The exact-SHA legacy `Vercel` status is a separate FAILURE with description “Deployment rate limited — retry in 24 hours.”

### Exact `12ff898` change and independent focused run

- GitHub commit metadata confirms `12ff898` is exactly the `6526f11` parent plus three paths: `package.json` registers two new Node tests; it adds `tests/package-lock-root-contract.test.mjs` and `tests/study-evidence-toolchain-contract.test.mjs`. No dependency, lockfile, workflow, runtime, or security-policy file changed in this commit.
- I fetched those exact files plus `package-lock.json`, `.npmrc`, `.github/workflows/study-evidence.yml`, and `scripts/loop-src-regression.mjs` from Contents API at `12ff898` into `/tmp/dmr-pr160-12ff898`. With `DMR_PACKAGE_ROOT` pointing at that extracted tree, Node `v22.22.3` `node --test` on the two newly added files passed **2/2**. This is an independent, focused local run against exact-SHA file contents; it is not `npm ci`, the full `npm test`, build, hosted CI, browser, or iOS acceptance.
- The two tests checked the manifest/lock root dependency declaration parity and the conditional study-evidence workflow/toolchain contract. They are included in the `npm test` command at `12ff898`; their hosted CI is still queued at the snapshot above.

### Native iOS evidence and remaining uncertainty

- For exact `6526f11`, Native iOS attempt 2 (`147570332001`) ended CANCELLED at `16:31:44Z`; its simulator step had failed at `16:26:05Z`, followed by a publication step that was cancelled at the 50-minute job limit. The annotations say the job exceeded 50m and note macOS arm64 capacity constraints. `gh run view ... --log` could not retrieve the job log (EOF while following the results-receiver redirect), so the underlying simulator failure cause remains unknown.
- The only API-listed `actual-ios-6526...` artifact was created at `08:38:59Z`, during attempt 1 (whose simulator step failed at `08:34:20Z`, but whose evidence-publication/upload steps completed). It is not evidence newly uploaded by cancelled attempt 2. The next exact-`12ff898` Native iOS job was still QUEUED, not started.

### New GitHub comments: claims kept distinct from this audit

- In comment `7523746660`, the author says FORGE was accepted onto `12ff898`, reports a separate local verification on `6526` plus patch, and records a preferred future preview fix (`force-dynamic` plus a build-time assertion) and an absent-inventory rule. I verified the three-file FORGE intake at exact `12ff898`; I did not reproduce the reported broader gates, and that commit contains no preview-fix/runtime change. The comment itself says the preview gate remains held pending another review.
- Comment `7524395788` claims a DIVE portable patch applies cleanly to an isolated `12ff898` archive, while explicitly saying it was not applied and no tests/runtime were run on `12ff898`; I did not reproduce that apply check.
- Comment `7524429945` reports PULSE Save-Data patch/test results on `12ff898` and says browser-audit was not rerun. These are the author's claims, not my tests.
- Comment `7524437183` reports a separate PROVENANCE patch collision at the shared `package.json:8` test-list hunk and says a manual union is still under test. I did not fetch/apply that patch; it is absent from exact `12ff898`.
- The author-reported SEXTANT screens `7523500586`/`7523556279` concern the separate proposed `e974e8be` absence-basis patch, not code integrated in `12ff898`. The audit-ref update `8de0d84` changes evidence review/ledger source and has no check-runs; I did not run its claimed 284-test set.

No source changes, push, merge, or PR comment were made. Only the local `research/` handoff was extended; hosted evidence and local focused-test results remain explicitly SHA-scoped.

## Exact-head follow-up: PROVENANCE intake and escaped annotation budget (2026-12-08 17:29 UTC)

### Refs and current hosted state

- Local assigned checkout is still `arena/034cb2e8-deepmoviereview` at `6edf0d4a2052202238e9779010a1452893c24b39`. Exact PR #160 advanced `12ff898` → `bc61ff3de81dbe65c07be864d83651c77eccbb9c` (parent `12ff898`); it is OPEN, mergeable, but `mergeState=BLOCKED` (latest snapshot `17:29:13Z`).
- Current remote tips: PR `arena/79915da1-deepmoviereview=bc61ff3`; audit `arena/b6938c4d-deepmoviereview=4a47498f8a313fd22f03b00c45d25cfce463f7c5`; separate rehearsal `arena/26be2cde-deepmoviereview=6cb968d2bafdcbdfcfd6ced6f9ba9dc05becd640`; main remains `6edf0d4a`. The latter two audit/rehearsal tips are not PR head and have no check-runs; the `4a47498` commit is a patch/README artifact, not an integrated product fix.
- On exact `bc61ff3`, the latest check-run API still reports **16/16 QUEUED**, including Native iOS `147648097918` and Gitleaks `147648094302`. Secret scanning run `48114489526`, CI `48114489480`, and dynamic PR/CodeQL `48114480553` are queued. The exact-SHA legacy Vercel status is separately FAILURE with “Deployment rate limited — retry in 24 hours.” None of these queued runs is a hosted pass or failure yet.

### Independent exact-head tests (local, not hosted)

- Commit metadata at `bc61ff3` confirms exactly eight changed paths relative to `12ff898`: `package.json`; `scripts/lib/evidence-publisher.mjs`; `scripts/lib/native-safari.mjs`; `scripts/report-interrupted-reader.mjs`; `src/lib/evidence-review.ts`; and tests `evidence-transfer`, `interrupted-reader-diagnostics`, and `ledger-status-contract`. `package.json` manually unions the FORGE tests with the PROVENANCE test tokens. No homepage/preview route changed in this commit.
- I downloaded the exact `bc61ff3` archive to `/tmp` and ran five relevant Node test modules with Node `v22.22.3`: `package-lock-root-contract`, `study-evidence-toolchain-contract`, `evidence-transfer`, `interrupted-reader-diagnostics`, and `ledger-status-contract` — **31/31 passed**. This is a focused test run against exact-head files, not `npm ci`, full `npm test`, lint, typecheck, build, hosted CI, browser, or native acceptance. The project declares Node `24.x` and `.npmrc` sets `engine-strict=true`; I did not represent the Node 22 run as a supported full-install run.
- An initial `/tmp` extraction omitted the imported `scripts/lib/audit-report.mjs`, so the first diagnostics-test attempt failed at module resolution. After fetching that exact helper too, the exact-`bc61ff3` diagnostics tests passed 4/4 and the five-module suite passed 31/31. The failed attempt was an incomplete test fixture, not a product result.

### Escaped workflow-annotation limit: reproduced locally

- On exact parent `12ff898`, the unchanged reporter clips raw JS text before calling `workflowError`, which percent-escapes `%`/CR/LF. For valid JSON on the existing `browser-audit/reading-chromium/results.json` path with a `failures` value `BEGIN + '%'×6000 + END`, my local invocation emits a single annotation line **9,996 characters / 10,000 UTF-8 bytes** despite the message claiming it is bounded to 3,400 characters. On `12ff898`, an `errors`-only report is reduced to `{}` (136-byte line). On exact `bc61ff3`, the new `report.failures ?? report.errors` fallback exposes the same `%`-heavy `errors` case and emits 9,996 characters / 10,000 bytes; `failures` remains over budget too. Thus the clip-before-escape bug predates this commit for `failures`, while the new `errors` fallback extends the same behavior to error-only reports.
- The new `interrupted-reader-diagnostics.test.mjs` at `bc61ff3` passes, but its pre-fix long-input case uses malformed raw text with a single `100%` and CRLF; it did not cover a valid JSON report containing thousands of escapable percent characters. The reproduction proves the reporter's local line-size issue, **not** that GitHub actually truncates or drops this annotation; downstream delivery was not measured.
- I fetched the separate artifact commit `ee64d2575d35f06eb6d8ec3a0e9a504116a58c6a`, which contains `bc61-escaped-byte-budget.patch` (file SHA-256 `8e5a803bafb2d38f0d627fc86392d63dddf1231d66b2ea507588bfc950e7d65b`). It modifies only the reporter and its existing diagnostics test. In a disposable copy of exact `bc61ff3`, `git apply --check` and apply both passed; then the same five test modules passed **40/40** under Node `v22.22.3`. The added percent/CRLF/Unicode/mixed valid-JSON and malformed-log controls enforce `Buffer.byteLength(annotation, 'utf8') <= 4096` and passed. This patch remains an artifact on a separate ref, not a PR change; no hosted truncation/receipt test was run.

### Other claims in the latest comments (not my runs)

- Comment `7525215547` describes the annotation-budget patch and reports 6/7 original reporter tests failing before, 13/13 after an adapted fix; my independent result is the disposable exact-base apply and 40/40 five-file suite above.
- Comment `7525221870` reports PULSE Save-Data overlay results at exact base `bc61ff3`; not reproduced here.
- Comment `7525268627` reports a separate exact-head 2×2 preview/runtime matrix on `bc61ff3`, including the `/` build-on/runtime-off leak and route differences. I did not rerun builds or HTTP probes in this continuation; prior local reproduction remains tied to `6526`, and these new matrix values remain the author's report.
- Comment `7525277120` concerns a separate LUMEN/SPECTRUM style-contract package, not PR #160 acceptance; no application or test run here.
- The author-reported `4a47498` AXIOM v2 patch and `6cb968d` rehearsal note remain separate refs with no hosted check-runs. I did not apply or test AXIOM v2, and did not treat the author's claimed 195/269 or 2×2 results as my evidence.

No PR-head or project source was edited. The annotation patch was applied only to a disposable `/tmp` copy of exact `bc61ff3`; only the local `research/` handoff was extended. No push, merge, or PR comment was made.

## Status refresh: PR head advanced to `45284b9` (2026-12-08 17:31 UTC)

### Exact refs and hosted status

- Assigned local checkout remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a2052202238e9779010a1452893c24b39`; no tracked source changes.
- Exact PR #160 head is `45284b9d2539fff0a3e2b5881707955b6de258e4`, parent `4bbc9d2d9dcd625a7841f2a6d5e1fc3751a15dff`, which is child of `bc61ff3`. PR is OPEN, MERGEABLE, `mergeState=BLOCKED` (`updatedAt=17:30:51Z`).
- Current remote tips at last `ls-remote`: PR `arena/79915da1-deepmoviereview=45284b9`; audit `arena/b6938c4d-deepmoviereview=44ccf122eebeb90002c3cf9b20eac0c54b46c03c`; separate rehearsal `arena/26be2cde-deepmoviereview=6cb968d2bafdcbdfcfd6ced6f9ba9dc05becd640`; main remains `6edf0d4a`.
- On exact `45284b9`, **all 16 check-runs were QUEUED** in the latest snapshot, including Native iOS `147664845066` and Gitleaks `147664830003`. Runs `48119193150` (Secret scanning), `48119193180` (CI), and `48119179603` (dynamic PR/CodeQL) were pending/queued. Exact-SHA Vercel remains a separate FAILURE, “Deployment rate limited — retry in 24 hours.” No current-head hosted pass is established.

### What the two new exact-head commits changed

- Compare `bc61ff3...45284b9` is ahead by two commits. `4bbc9d2` adds the AXIOM v1 absence-modality logic to `src/lib/film-article-integrity.ts`, edits `src/lib/film-package.ts`, and adds tests to `tests/regression.test.ts`. `45284b9` adds the eight-path PULSE Save-Data/media-revocation feature. This is a new runtime delta after `bc61ff3`; the reports about builds and preview HTTP probes at `bc61ff3` are not exact-head results for `45284b9`.
- On an exact codeload archive of `45284b9`, Node `v22.22.3` ran the five focused Node modules (`package-lock-root-contract`, `study-evidence-toolchain-contract`, `evidence-transfer`, `interrupted-reader-diagnostics`, `ledger-status-contract`): **31/31 passed**. No `npm ci` or full suite was run: exact package metadata requires Node `24.x` and `.npmrc` enables `engine-strict`; this sandbox is Node 22. The run is focused source-test evidence only.
- A direct synthetic call to exported `checkCorrectionRow` on exact `45284b9` returned no errors for (a) `absenceBasis:"unicorn"` with `absenceOf:"picture"`, (b) `absenceBasis:"frame-sweep"` with `absenceOf:"silence"`, and (c) `absenceBasis:"running-time"` with no measured edition/span context. The positive negative-control `frame-sweep + sound` correctly errors. This demonstrates a runtime-boundary gap in the integrated v1 helper; it is not a claim about any existing film row. The TypeScript unions constrain ordinary typed source, but runtime JSON/older producers can bypass that compile-time contract.
- The separate AXIOM v2 patch is still not in the PR. On the exact `45284b9` archive, `git apply --check` for the patch from `4a47498` fails in `film-article-integrity.ts`, `film-package.ts`, and `tests/regression.test.ts` because the current tree already has v1 and subsequent test edits. This is an applicability conflict, not a test failure; I did not adapt or apply it. Both `4a47498` and its follow-up `44ccf122` have zero hosted check-runs. `44ccf122` adds a proposed `/` `force-dynamic` fix, a transitive static-preview-route assertion, and a test; its commit message's red/green and 2×2 results remain that author's report. It is separate from PR head `45284b9`.
- Direct synthetic calls to `readDataSaver` and `ambientMediaAllowed` in exact `45284b9` behaved as the new contracts specify: unknown `dataSaver:null` blocks optional media; explicit false allows it subject to other constraints; explicit true blocks it; `2g`/`slow-2g` are constrained, `4g` and a missing API are not. This is not a browser or hydration/revocation test of the components.

### Annotation size issue and separate fix artifact

- I repeated the valid-JSON `%` stress input against the exact `45284b9` reporter. For both `errors` and `failures` arrays containing `BEGIN + '%'×6000 + END`, the exact current code emits a single line of **9,996 characters / 10,000 UTF-8 bytes**. The reporter source blob is byte-identical between `bc61ff3` and `45284b9`; no byte-budget fix is in the current PR. This measures local script output, not whether GitHub truncates or receives the annotation.
- The separate artifact `ee64d2575d35f06eb6d8ec3a0e9a504116a58c6a` carries a two-file escaped-byte-budget patch. I applied it **only to a disposable copy** of exact `45284b9`; `git apply --check`/apply succeeded, and the same five test modules then passed **40/40** under Node `v22.22.3`. The added percent/CRLF/Unicode/mixed valid-JSON and raw-log tests assert the encoded UTF-8 output is at most 4096 bytes. This remains an unintegrated patch artifact, not PR or hosted evidence.

### New external statements, kept SHA-scoped

- Comment `7525268627` reports an exact `bc61ff3` 2×2 preview/runtime matrix. I did not run it, and it predates `4bbc9d2`/`45284b9`; do not call it an exact-`45284b9` test.
- Comment `7525304850` reports a full local install/test/typecheck/lint on exact `bc61ff3` under Node 24 with temporary FFmpeg. This is an author-reported local run on the previous head, not my run and not hosted CI for `45284b9`.
- Comment `7525312977` records a product decision not to remove visible illustration/caption provenance. The current PULSE and AXIOM commits do not remove those captions; this remains a constraint on any later combined patch.

No source, PR, main, or remote ref was modified. All testing beyond API/source reads was done from downloaded archives or temporary patch overlays under `/tmp`; the local `research/` handoff is the only workspace artifact updated.

## Status refresh: current PR still `45284b9`; audits advanced (2026-12-08 17:34 UTC)

- Exact PR #160 remains `45284b9d2539fff0a3e2b5881707955b6de258e4`, OPEN / MERGEABLE / BLOCKED. At the `17:34:07Z` snapshot its **16/16 check-runs remained QUEUED** and the separate legacy Vercel status remained FAILURE (rate limit). Local assigned branch remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a`; no local or remote writes.
- Current audit tip `arena/b6938c4d-deepmoviereview` is now `e9373f131d6012576b98c3d5275e9f564dfcd2c2`; it is 2 commits after `44ccf122` (merge-base `44ccf122`), with those commits adding the absent/absent witness rule and documentation patches. Compare of audit `e9373` to PR `45284` is diverged at `34daf42`, PR 52 commits behind / audit 5 commits ahead; the audit tip has zero hosted check-runs. The separate rehearsal tip is `arena/26be2cde-deepmoviereview=433a51c478b98c7802f499d578069bde8516829a` (docs-only wave-5 note, zero check-runs). Main remains `6edf0d4a`.
- The preview-fix artifact `docs/123-AXIOM/preview-fix-2b-12ff898.patch` on exact `e9373` has SHA-256 `c38495470cc3d54c3b54f4dcbcb1f3a1f62df545427ca7193b83777f2b70b73a`. It adds/changes `package.json`, `src/app/page.tsx`, `scripts/assert-static-preview-routes.mjs`, and `tests/static-preview-assertion.test.mjs`. In my disposable exact-`45284b9` archive, `git apply --check` fails at `package.json:4`; the patch was authored against `12ff898`, and I did not adapt or apply it. No preview-fix source/test is integrated in current PR head. The red/green assertion/build and 2×2 results in commit/comment are external claims, not my run.

### Additional comments after the `45284b9` snapshot

- Comment `7525339168` reports the separate annotation-budget patch's local before/after CLI measurements, Node 24 full-suite numbers, and explicit absence of a hosted-receipt claim. I independently tested the patch on exact `45284b9` in `/tmp` as recorded above; I did not reproduce the reported full Node 24 suite or GitHub receipt behavior.
- Comment `7525341747` reports a signature round-trip counterexample on separate donor `44ccf122`; I have not reproduced it, and it is not a test of current PR `45284b9`'s UI/full ledger flow.
- Comment `7525344728` describes the author's wave-5 acceptance of the AXIOM v1/PULSE stack. The files are indeed now in PR `45284b9`; my exact-head source probe still shows that the v1 exported row helper accepts the three synthetic invalid/unresolved cases noted above.
- Comment `7525349861` reports a separate `preview-fix-2b` and witness-rule package verified on `12ff898`. Those results are not `45284b9` checks; I independently found the preview patch does not clean-apply to current `45284b9` because of the later `package.json` runner/build edits.
- Comment `7525415620` reports a local full Node 24 install/test/typecheck/lint on exact `45284b9`; it explicitly is not hosted CI. My own run on this SHA remains 31 focused tests under Node 22 plus direct synthetic helper checks; I did not run `npm ci`, full tests, lint, typecheck, build or browser/native checks.

The exact PR head, hosted checks, and local focused results remain distinct. No comment, push, merge, source edit, or modification to any remote ref was made.

## Status update: CI progressed on unchanged head `45284b9` (2026-12-08 18:02 UTC)

### Hosted state, still SHA-bound

- PR #160 head remains exact `45284b9d2539fff0a3e2b5881707955b6de258e4`, OPEN / MERGEABLE / BLOCKED (`updatedAt=17:38:35Z`). At the latest check-run refresh after `18:02Z`, there were **19 check-runs: 8 SUCCESS, 1 FAILURE, 10 QUEUED**. Successful runs include `CodeQL`, `Security evidence (javascript-codeql)`, `Actual AT (windows-2022)`, `Accessibility evidence (chrome-nvda)`, and the CodeQL analysis jobs. Native iOS `147664845066` remains QUEUED. The exact-SHA legacy Vercel status is still a separate FAILURE due to rate limiting.
- Exact Gitleaks job `147664830003` finished FAILURE at `18:01:39Z`. Its redacted annotation reports one `generic-api-key` at `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md:35`, historical commit prefix `04320a223ef2`; no secret value is exposed in the annotation. GitHub compare of finding commit `04320a223ef25da48f48c3c276a0f2d3c4f948d5` to PR `45284b9` is DIVERGED at `4fc661b`, so that finding commit is not in the current PR ancestry. This is hosted scan output, not a local Gitleaks run.

### Source review of the absence-method display

- At exact `45284b9`, Contents API returned `src/components/film-article/article-correction-table.tsx` blob `8731ca8f336438a7201ab5d3100ddc0f1754948f`. Source review confirms `ArticleCorrectionTable` renders `row.commonClaim`, `row.onScreen`, any evidence labels/basis and measurement text, but never reads `row.absenceBasis` or `row.absenceOf`, and does not render a “method declared / evidence unverified” notice. This corroborates the source-level concern in comment `7525514231`; I did **not** run React SSR or assert that any real published row contains this case.

### New author reports (not promoted to my test evidence)

- Comment `7525501141` reports local full Node 24 tests/typecheck/lint plus Chromium Save-Data and CDP revocation results on exact `45284b9`. It explicitly excludes physical-network, Safari/native, AT, deployment, and hosted-CI acceptance. I did not reproduce those runs.
- Comment `7525538436` links the author's raw screen for that exact SHA and repeats the same limits; not my run or a hosted verdict.
- Comment `7525514231` reports synthetic React SSR text without the absence method/disclaimer. My independent contribution is source inspection of the exact component; no synthetic SSR render was performed here.
- Comment `7525489062` describes a separate PRISM visual candidate at `74763f3` and screenshots on its own branch. It does not change PR #160's head or release/HOLD status.

The assigned local branch remains unchanged at `6edf0d4a`; only the research handoff is updated. No source edit, push, merge, or PR comment was made.

## Follow-up: exact `45284b9` check refresh and SSR-source distinction (2026-12-08 18:12 UTC)

- PR #160 still points to exact `45284b9d2539fff0a3e2b5881707955b6de258e4`; state OPEN / MERGEABLE / BLOCKED (`updatedAt=18:12:31Z`). The check-run snapshot remains **19 total: 8 success, 1 failure, 10 queued**. Native iOS `147664845066` is still queued. The separate legacy Vercel status remains rate-limit failure.
- The one check-run failure is Gitleaks `147664830003` on exact `45284b9`. Its bounded annotation again names one `generic-api-key` at `REVIEW.md:35`, commit `04320a223ef2`; the secret value is omitted. GitHub compare against `04320a223ef25da48f48c3c276a0f2d3c4f948d5` is diverged at `4fc661b`, so that finding commit is not in the current PR ancestry. No local Gitleaks scan or suppression change was made.
- Exact-`45284b9` Contents API readback disambiguates two branches in the later LOGOS comment `7526441269`: current PR `src/lib/film-package.ts` blob `9a0ee0c1dae91276057528f43ac87d90a5a932b0` **does define** `absenceOf` and `absenceBasis` (at lines 698–699); that comment's “fields do not exist” statement concerns its separate `arena/d01b1231` branch, not PR #160. However, current PR `src/components/film-article/article-correction-table.tsx` blob `8731ca8f336438a7201ab5d3100ddc0f1754948f` only renders `commonClaim`, `onScreen`, evidence and measurement details; it does not read or display either absence field. This is source-level verification, not SSR execution.
- Comment `7526443738` reports another author's Node 24 local full-suite/typecheck/lint run on `45284b9`; it explicitly is not hosted CI. My own evidence remains 31 focused Node 22 tests plus targeted synthetic helper/source probes, not a full supported install or acceptance run.

The audit refs and assigned branch remain separate: PR `45284b9`, audit `e9373f1`, rehearsal `433a51c`, local assigned `6edf0d4a`. No source, remote ref, or PR comment was changed; only this local handoff was extended.

## Follow-up: hosted CI progress and later reports on unchanged `45284b9` (2026-12-08 18:26 UTC)

### Exact-head status snapshot

- PR #160 remains OPEN / MERGEABLE / BLOCKED on exact head `45284b9d2539fff0a3e2b5881707955b6de258e4` (`updatedAt=18:21:50Z`). `main` remains `6edf0d4a2052202238e9779010a1452893c24b39`.
- GitHub check-runs for that SHA: **21 total — 10 success, 1 failure, 1 neutral, 3 in progress, 6 queued** (API read at `18:26:48Z`). The sole check-run failure remains Gitleaks `147664830003`. `Prior iOS forensic (historical only)` is NEUTRAL, not a current Native Safari pass. New `Security evidence (actions-codeql)` and `Full CodeQL (actions)` checks are SUCCESS.
- Hosted `app-shell` `147664845326` is still IN_PROGRESS. Exact checkout, Node/npm policy, locked install, dependency audits, typecheck, FFmpeg setup, domain regression tests, lint, build, production route smoke, preview runtime-opt-out smoke, and browser/PDF tool installs have completed successfully. `Investigation and canonical-reader production evidence` is running; `Browser visual and reader audit` and the public-surface build/smoke steps are still pending. This is step-level CI status, not a completed app-shell verdict.
- Native iOS Safari `147664845066` is still IN_PROGRESS: exact checkout, `npm ci`, build, and simulator setup succeeded; the iPhone Simulator Safari test itself is running. Full CodeQL (Python) `147664845178` is also IN_PROGRESS. No final Native iOS or app-shell result was available in this snapshot.
- The separate legacy Vercel status remains FAILURE (`Deployment rate limited — retry in 24 hours`, updated `17:30:52Z`). Gitleaks' redacted annotation still identifies one `generic-api-key` at the historical `REVIEW.md:35`, commit `04320a223ef2`; GitHub compare still shows that finding commit diverged from the PR at merge-base `4fc661b`. No local Gitleaks scan or allowlist edit was made.

### Later exact-head author reports (not my test evidence)

- Comment `7526504836` reports the author's local exact-`45284b9` Node 24 run: `274/274` regression tests and Chromium 158 `browser-audit` `569 PASS / 0 FAIL`, including Save-Data and reduced-motion checks. The comment explicitly excludes WebKit/Safari, physical-network, and hosted-CI acceptance. I did not reproduce these runs.
- Comments `7526457992`, `7526514718`, and `7526569471` concern an **unlanded seven-path PRISM `74763f3` overlay**, not current PR source. The author reports no draft/fixture markers in a fresh public build of exact `45284b9`, but four markers in a homepage-referenced, HTTP-200 JS chunk after applying the candidate overlay; a diagnostic copy of the selection function without the registry-containing value import removed those markers in another fresh candidate build. This is a reported transfer-candidate client-bundle risk, not an independently verified defect in current `45284b9`, and not a live-deployment result. No overlay was applied here.
- Comments `7526671372` and `7526684487` report synthetic two-film interaction issues on that same separate PRISM overlay: Tab from an unselected card loses focus, hovering the CTA can revert the preview/target, and the no-JS button does not switch films. These are author-run Chromium results on the candidate lab, not current PR behavior, published-data behavior, Native AT acceptance, or my reproduction.
- Comment `7526459830` reports a separate LOGOS/PROVENANCE ref and a bounded renderer-extraction screen. It does not change PR #160; I did not reproduce that work.

### Remote ref separation

- `git ls-remote` readback at `18:26Z`: PR ref `arena/79915da1-deepmoviereview=45284b9`; audit ref `arena/b6938c4d-deepmoviereview=e9373f1`; rehearsal ref `arena/26be2cde-deepmoviereview=42ca9dba9e61ebdcc62ff1b713753e0514f33074`; `main=6edf0d4a`. Local assigned branch remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a`, with only `research/` untracked.
- The rehearsal ref advanced from previously observed `433a51c` to `42ca9db`. GitHub compare shows two intervening commits, including `c17d9a9` changing the preview-runtime witness admissibility rule and tests, plus `42ca9db`'s docs note. Exact `42ca9db` has zero check-runs; it remains a separate audit/rehearsal ref, not PR head or hosted acceptance.

The source-level absence-method finding remains as previously recorded: exact `45284b9` declares `absenceOf`/`absenceBasis`, while `ArticleCorrectionTable` does not render them. I did not perform React SSR in this continuation. PR source, PR comments, remote refs and main were not changed; only this local handoff was extended.

## Exact-head continuation: PR #160 advanced; neighboring refs and PULSE stack tested (2026-12-08 18:52 UTC)

### Exact refs and current relationship snapshot

At the last successful GitHub API/remote-ref snapshot (`18:42Z`; a subsequent API call at `18:48Z` was rate-limited), the relevant open PRs were:

| PR | Exact head | Base | GitHub state / check signal at snapshot |
|---|---|---|---|
| #153 | `06c699adcee45154031607ea92bf3fc832252693` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | OPEN, draft, BEHIND/MERGEABLE; 29 checks: 25 success, 3 failure, 1 neutral |
| #156 | `f76b95b45bd32f889a11756801fa7c866aaa6d7b` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | OPEN, BEHIND/MERGEABLE; 31 checks: 27 success, 3 failure, 1 neutral |
| #157 | `577108c2418ad8088df4cb356b8bd130f9d48e6c` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | OPEN, DIRTY/CONFLICTING; 34 checks: 32 success, 1 cancelled, 1 neutral |
| #160 | `a97a53ade7fc445fca4d8206b660c6141e7850c0` | `6edf0d4a2052202238e9779010a1452893c24b39` | OPEN, MERGEABLE but BLOCKED; latest head check-run snapshot had 4 queued checks, no completed verdict for the new intake |
| #162 | `b0adb334dfc79f350be429d6d3dc650c30a293e6` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | OPEN, DIRTY/CONFLICTING; 31 checks: 27 success, 3 failure, 1 neutral |
| #172 | `e7756530b797d471712262d192a736dff3d5ef5b` | `6edf0d4a2052202238e9779010a1452893c24b39` | OPEN, MERGEABLE but BLOCKED; app-shell and three-engine axe show failures in the exact-head rollup; other jobs were queued/in progress |
| #174 | `856e10938243d44dca4265b691503c12d474a85a` | `4fc661bfb564318bee37c0df771a5e32c9069dd6` | OPEN, BEHIND/MERGEABLE; checks were queued. This is an audit/report branch, not the composed product stack. |

Current file/blob overlap against #160 `a97a53a` (a path/blob indicator only, not a semantic merge review): #153 85 common paths (39 same / 46 different blobs); #156 37 (22/15); #157 189 (88/101); #162 41 (1/40); #172 283 (231/52); #174 1 (0/1). PRs #153/#156/#157/#162 are still based on `4fc661b`, whereas #160/#172 use `6edf0d4a`; whole-branch merges should not be inferred from this overlap table. Full semantic review of #153/#156/#157/#162 remains outstanding.

### New PR #160 head `a97a53a`: exact delta and independent checks

- `a97a53a` is two commits after `45284b9`, with merge-base exactly `45284b9`: D1 `99356d1f0907d6e87202025c7de17addfcf34910` adds runtime validation/resolution for absence claims; D2 `a97a53ade7fc445fca4d8206b660c6141e7850c0` carries signature fields through review-basis production and adds signature checks. The six changed paths are `src/lib/evidence-audit.ts`, `src/lib/evidence-review.ts`, `src/lib/film-article-integrity.ts`, `src/lib/film-package.ts`, `tests/evidence-reliability.test.ts`, and `tests/regression.test.ts`.
- Independent exact-archive run under Node `v22.22.3` / npm `10.9.8`, with `npm ci --engine-strict=false` (the project declares Node 24.x; this override means this is not the supported CI install): install passed; `npm run typecheck` passed; `npm run lint` passed with 0 warnings/errors; all Node test modules except the FFmpeg-dependent `tests/bundle-tools.test.mjs` passed **187/187** after creating a temporary synthetic `.git` checkout; the TypeScript regression runner passed **280/280**. A first full `npm test` from the bare codeload archive showed four git-dependent harness failures plus `spawnSync ffmpeg ENOENT`; these were respectively due to the archive lacking `.git` and the unavailable FFmpeg binary, not product failures. I did not run browser, native AT, or a production build on `a97a53a`.
- Temporary mutation probes appended only in a disposable archive and run through the same regression runner passed **281/281**, confirming several residual cases the committed tests do not cover:
  1. D1 accepts `absenceBasis:"running-time"` with a resolved **point** measurement at 1200s inside a measured 6177.792s edition: the code only checks `metadata.context.kind === "span"`, then returns no errors for a point.
  2. D1 accepts a non-empty but invented `master-audit-record` id (there is no resolver/registry check), and also accepts no `absenceSource` when the measured edition exists. The latter is described as a declaration by the patch, but the existing `ArticleCorrectionTable` still does not render `absenceBasis`/`absenceOf` or an unverified-method notice, so a reader cannot distinguish a declaration from a resolved source.
  3. D2 derives an invalid non-empty date (`reviewedAt:"2026-02-30"`) as a signed `HIGH` confidence basis; the separate auditor reports `signature-malformed`, but the grade function does not consume that finding. A malformed runtime type (`reviewedBy: 7`) makes `auditEvidenceBasis()` throw `TypeError` at `.trim()` instead of returning a structured finding. The current published ledger has no signature fields, so these are future/invalid-input risks, not an observed bad current film record.
- These are synthetic exact-head results, not an assertion that current canonical data contains any absence row or malformed signature. The evidence-audit/UI linkage and a policy for unresolved source ids remain to be reviewed before treating the D1/D2 intake as a complete provenance fix.

### PR #174 PULSE patch: apply compatibility and runtime failure

- Fetched PR #174's exact `patches/pulse-sync-45284b9/STACK-45284b9.patch` from head `856e109`; SHA-256 is `21a35b8bb927ee8e05643d4ce767460829331f0b13969de64a7a2d9111369459`.
- In disposable codeload archives, `git apply --check` **passes** against its stated exact base `45284b9`, but **fails** against current PR #160 head `a97a53a` at `tests/regression.test.ts:8653`. Thus the author-reported composition is stale relative to the just-intaken D1/D2 head and is not a directly portable stack on current #160.
- On exact base `45284b9` plus the stack patch, the focused static AXIOM/NEXUS tests passed **8/8**, and `node scripts/assert-static-preview-routes.mjs` printed PASS. These passing tests do not establish a valid watchdog or a sound route guard:
  - The stack's `scripts/accessibility-audit.mjs` contains `function writeEvidence() { clearTimeout(watchdog); writeEvidence(); }`. I ran this exact function body in an isolated VM with mocked file writes: it throws `RangeError`, calls `writeFileSync` **0** times, and calls `clearTimeout` 11,197 times while recursing. The watchdog handler catches that error and still exits non-zero, but its promised evidence file is not written.
  - Source inspection shows the only `clearTimeout(watchdog)` is inside that recursive helper; the normal completion path does not call it. Since the timer is intentionally ref'd and defaults to a 15-minute budget, a scan that otherwise finishes successfully leaves the watchdog armed; it later marks the scan failed and exits 1. This contradicts the test name that the watchdog is cleared on the clean path.
  - `tests/axe-audit-budget.test.mjs` uses source-pattern assertions for the timeout/writer path rather than executing a hung subprocess or checking written evidence; its four relevant tests all passed despite the writer defect.
  - The new static-preview assertion has false negatives in isolated probes: it skips any `export const dynamic = ...` (including `"force-static"`), skips every `[slug]` route (even one with `generateStaticParams`, which is statically generated), and the import regex misses single-quoted `from` imports. Each direct/transitive flag-reading probe returned zero violations. The intended transitive fixture also calls `findStaticPreviewReads([page])` without `tree.root`; in an isolated tree its transitive case failed, while it passes in the actual project root by resolving the real repository's unrelated `src/data/cover-reel.ts`. Pass `tree.root` and model static dynamic-segment routes/force-static explicitly before relying on this as a class-wide invariant.
- PULSE's 169 RPS / 115 ms homepage-vs-1170 RPS / 15 ms baseline is still **author-reported only**; this audit did not reproduce the build or benchmark. The stack's full regression/browser/build numbers are likewise not hosted acceptance, and its #174 checks were queued at the last status snapshot.

### Status and next audit work

- **Exact PR #156 spot-check (`f76b95b`):** its `src/lib/evidence-review.ts` still indexes plain `MATERIAL`/`OUTCOME` objects by `entry.status` without an own-property guard. A Node `--experimental-strip-types` probe against the exact codeload head passed `status:"constructor"` and `status:"__proto__"` through and returned malformed bases (`material`/`outcome` were functions/objects, not the declared literals). This is an independently reproduced runtime-boundary bug on #156. The newer exact #160 `a97a53a` has an `Object.hasOwn(MATERIAL, entry.status)` guard and throws on those values; the exact #160 187-test module suite (including ledger-status contract) passed. Do not transplant #156's older helper without the guard.
- **Exact PR #153 preview artifact (`06c699a`):** `src/app/films/page.tsx` reads `isPreviewContentEnabled()` and passes that build-time value to `projectFilmIndex`, but the page has no `dynamic`/`revalidate = 0` declaration. An independent `DMR_PREVIEW_CONTENT_ENABLED=true` production build (Node 22/npm 10 with engine-strict overridden) exited 0 and Next reported `○ /films`; its generated `films.html` contained `Second Fixture` twice and `Форсаж` twice (RSC: one each). This is direct evidence that preview-on build artifacts for `/films` contain draft cards. I did not serve the artifact with runtime preview=false, so the off-runtime cell remains an inference from static output, not an HTTP replay. Do not conflate this with #153's homepage: `src/app/page.tsx` calls `projectFilmIndex(filmPackages)` with the default `includePreview=false`, so this spot-check did not find the same draft leak on `/`.
- **Exact PR #157 preview artifact (`577108c`):** `src/app/page.tsx` calls `getCoverReel()` with no argument; `src/data/cover-reel.ts` defaults that argument to `isPreviewContentEnabled()`. There is no route dynamic/revalidate declaration. An independent preview production build exited 0 and Next reported `○ /`; generated root HTML contained `Форсаж` 3× and `В разработке` 2× (RSC: one each). Thus the draft reel is frozen into a static homepage when built with preview=true; runtime-off replay was not performed. This is a concrete exact-head defect in #157 and is the same preview-on/static-output risk already found in #160's home reel.
- In that same #157 exact source, `src/components/film-study/scene-study.tsx` removes the visible `Авторская иллюстрация · не кадр фильма` caption and leaves only `Рисунок сопровождает сцену; таймкод ниже относится к канонической опоре.`; the newly added alt text is not visible to sighted readers. This conflicts with the recorded owner decision in comment `7525312977` to preserve visible illustration/caption provenance. Treat as a policy/source conflict requiring reconciliation, not an AT runtime failure. The #157 exact build is only a production compile/route-table/content probe; no browser/AT acceptance was run.
- **Exact PR #162 preview artifact (`b0adb33`):** the `/films` page reads `isPreviewContentEnabled()` and selects all packages in preview mode, but has no `dynamic`/`revalidate = 0` declaration. A preview production build under the same Node22/npm10 engine override exited 0; Next reported `○ /films`, and generated `films.html` contained `Second Fixture` twice and `Форсаж` twice (RSC: one each). This is direct static-artifact evidence of the same preview-on draft exposure found on #153 `/films`; I did not replay HTTP with runtime preview=false. In contrast, the root also reports `○ /`, but `homepageFeaturedFilmSlug` is `the-truman-show`, whose exact package status is `published`; the `!isPublished && !previewContentEnabled` branch is not taken for current data. The generated root artifact had no `Форсаж`, `Second Fixture`, or `черновик` marker, so this spot-check does not establish a current #162 homepage leak. On this exact archive, `npm ci --engine-strict=false`, preview build, typecheck, lint, and the regression runner passed; the Node test modules excluding only FFmpeg-dependent `bundle-tools` passed **226/226**. These are local Node22 results, not supported Node24 CI or hosted acceptance. PR #162 remains DIRTY with failed hosted checks; this is not a full review.
- The strongest current blockers are: the #172/PULSE `writeEvidence()` recursion and uncleared clean-path watchdog; the #174 guard's demonstrated false negatives; the PULSE stack's apply conflict on current #160 `a97a53a`; the D1/D2 exact-head synthetic gaps; the stale #156 prototype-key acceptance; and preview artifacts frozen on `/films` in #153/#162 and `/` in #157 (the same #160 `/` source path is unchanged by D1/D2 from `45284b9`). The previous finding that `ArticleCorrectionTable` omits absence method/status remains applicable because neither new commit changes that component.
- Next: continue semantic review of exact #153 `06c699a`, #156 `f76b95b`, #157 `577108c`, and #162 `b0adb33` (not just their path/blob intersections), then refresh all PR heads/statuses after the GitHub API rate limit clears. Do not merge, push, comment, or apply patches to shared branches without explicit instruction.
- Checkout remains `arena/034cb2e8-deepmoviereview` at `6edf0d4a2052202238e9779010a1452893c24b39`; only `research/` is untracked. All downloaded archives, patch applications, dependency installs, and mutation probes were temporary under `/tmp`; no project source, PR, main, or remote ref was changed.
### Continuation: exact-head tests and refreshed GitHub snapshot, 2026-12-08 21:17 UTC

- Locally tested codeload exact heads with Node v22.22.3/npm 10.9.8 and `npm ci --engine-strict=false` (the declared runtime is Node 24); archives received temporary synthetic Git metadata for tests. On #153 `06c699a`: typecheck PASS, lint PASS, Node modules other than FFmpeg-dependent `bundle-tools` **136/136**, regression **170/170**. On #157 `577108c`: typecheck PASS, lint PASS, same selection **163/163**, regression **205/205**. On #162 `b0adb33`: typecheck PASS, lint PASS, same selection **226/226**, regression **191/191**. These selections are not full `npm test`, not Node24 acceptance, and no browser or native AT audit was run.
- **New #162 positive artifact probe:** independent preview-on build of `b0adb33` exited 0 and reported `○ /films`. Its `.next/server/app/films.html` contained `Second Fixture` twice and `Форсаж` twice; `films.rsc` and the route page segment each contained both once. Source filters to published only when `isPreviewContentEnabled()` is false, but no dynamic/revalidate override is present. Runtime-off HTTP replay remains untested; #162 root's previously observed published-only result remains a separate negative control.
- GitHub API snapshot ~21:17 UTC: #153 `06c699a` OPEN/draft/BEHIND; #156 `f76b95b` OPEN/BEHIND; #157 `577108c` OPEN/draft/DIRTY; #160 `a97a53a` OPEN/MERGEABLE/**UNSTABLE** (base `6edf0d4`); #162 `b0adb33` OPEN/DIRTY; #172 advanced to `006ddee29b98e5e3f0432e619a210297ed2666e6` OPEN/MERGEABLE/UNSTABLE (base `6edf0d4`); #174 advanced to `e69b20ca8630d6e6f20e34f32394315937324fd4` OPEN/BEHIND. Exact previous #172 `e7756530` and #174 `856e109` results must not be passed off as latest-head results.
- Exact-head check-run API snapshot: #160's Gitleaks, Rendered contrast (webkit), and Native iOS Safari are **failure**; Actual AT (macos-15) **cancelled**; all remaining listed runs completed success except historical neutral. #172 latest: three Rendered contrast engines and Accessibility axe (three engines) **failure**; Swift CodeQL and Native iOS Safari **cancelled**; other listed checks success. #174 latest: Actual AT (macos-15), app-shell, Native iOS Safari, and Gitleaks **failure**; other listed checks success except historical neutral. #153/#156/#162 retain app-shell, Actual AT macOS and Native iOS Safari failures; #157 has a cancelled Native iOS Safari check. Check conclusions are not root-cause analyses; no failure logs were inspected in this continuation.
- Inspected exact latest #172 `006ddee` audit source: the recursive `writeEvidence()` and its sole `clearTimeout(watchdog)` remain unchanged. The normal path still directly writes the summary and does not clear the ref'd timer. Thus the earlier VM demonstration was on `e7756530`, but the identical relevant function and clean path persist in this latest head by source comparison. New per-route `Promise.race` wraps only the route body: `browser.newContext()`, `context.newPage()`, failure `page.screenshot()`, `context.close()` and browser close sit outside that boundary; a stuck cleanup/setup could still reach the broken global watchdog. The new tests use source regex rather than executing a real hung route. This is a source observation, not a reproduced Playwright hang. Empty/non-numeric budget values become 0/NaN; latest #174 reports a timed probe, not independently repeated here.
- Exact #174 `e69b20c` adds `BUG-REVIEW-a97a53a.md` and `patches/pulse-fonts/0001-react-float-font-preload-a97a53a.patch`. Its bug review independently reports related AXIOM static-route holes and NEXUS budget parsing. Font patch SHA-256 `8cc808170f84ec5bed1ad938534e147894f31a22a8736c613c2e054155065c7a` matches its sidecar and `git apply --check` **passes** on exact #160 `a97a53a`; this is apply-check only, not a test of patched code or a full stack. The older `STACK-45284b9.patch` retained at latest #174 still fails apply-check on #160 at `tests/regression.test.ts:8653`.
- Scope remains read-only with respect to PRs and project source: no merge, push, comments, or patch application to shared branches. Full semantic review of #153/#156/#157/#162, supported Node24 execution, HTTP runtime-off replay, browser/native AT, and investigation of current hosted failure logs remain open. Only this untracked handoff was modified in the working checkout.
- Follow-up GitHub job metadata (not logs): on #160 `a97a53a`, the failing Gitleaks step was `Scan all reachable Git history` (job `147715281656`); WebKit contrast failed at `Assess configured contrast states (film page comparison and scoped navigation)` (job `147718786490`); iOS failed at `Native iOS Safari on installed iPhone Simulator` (job `147718785922`). On #172 `006ddee`, axe failed at `Scan production accessibility independently of reader and observer` (job `147792480347`). Downloads of the #160 WebKit and #172 axe job logs both failed with EOF; step names do not establish causes or findings, and no secret content was fetched or recorded. Do not interpret those checks as explained by the local source defects without the logs.
- **#160 exact-head preview-on build / runtime-off HTTP replay:** on codeload `a97a53ade7fc445fca4d8206b660c6141e7850c0`, installed with Node22/npm10 and `--engine-strict=false`, then built with `DMR_PREVIEW_CONTENT_ENABLED=true`. Build passed; Next 16.4.5 classified `/` static (`○`) and `/films` dynamic (`ƒ`). Started that same build with `DMR_PREVIEW_CONTENT_ENABLED=false` and requested it via localhost curl: `GET /` returned 200 with `Форсаж` 3× and `В разработке` 2× in response HTML; `GET /films` returned 200 with neither marker nor `Second Fixture`; `GET /films/the-fast-and-the-furious` and `/films/the-fast-and-the-furious/article` returned 404 with no marker. The generated root HTML had the same counts. This confirms actual mixed-environment HTTP behavior for this exact #160 build, not just a source inference; it exposes the draft reel on the root but this probe does not show the draft film page itself. The build warned it inferred the workspace root from a parent lockfile; it nevertheless completed and the replay used the exact checkout's Next version and built artifacts. Node24, CDN behavior, client navigation/RSC requests, browser, and native AT were not tested. Server was stopped and temporary checkout deleted.

## Current exact-head audit: #160 `97607faf8a1f3b79becb2bae8a16a221c2fc496d` (2026-12-08 ~21:55 UTC)

**Supersedes the previous #160 head observations, not the independent findings about #172/#174.** GitHub compare says `97607fa` is 8 commits ahead of `a97a53a`, without divergence; it intakes the study-return anchor, a second narrow Gitleaks suppression, NEXUS audit work with an integrator repair, the AXIOM guard, the homepage preview fix and witness, documentation, then budget changes. The PR remained open, mergeable, and `blocked` at the 21:55 API snapshot, with base `6edf0d4`. The previous `a97a53a` HTTP homepage leak is **not** the current-head result.

### Independently verified on exact `97607fa`

- Used a disposable codeload checkout with synthetic Git metadata, Node `v24.23.0`, npm `11.21.3`, no engine override, `npm ci --no-audit --no-fund`: PASS, 325 packages. `npm run typecheck` and `npm run lint` PASS (0 warnings/errors). The entire `npm test` chain PASS: **223/223 Node tests + 284/284 regression tests**. This run used temporary package-distributed FFmpeg `n9.0.2-17-g2a571b6068-20260930` and ffprobe `N-66595-gc2b38619c0-static`, not Ubuntu's CI packages, and the archive had a synthetic commit rather than full Git history; it is not the hosted CI run. An initial run with older `@ffmpeg-installer/linux-x64` 2018 FFmpeg failed the bundle PTS-completeness test; it passed with the modern FFmpeg above, so that first result is environment/version-sensitive and not evidence of a current CI product failure.
- `DMR_PREVIEW_CONTENT_ENABLED=true` production build passed on Node24/npm11; Next reports `/` static, `/films` and `/api/preview-cover-reel` dynamic. Root HTML and its static `.rsc` artifact had zero `Форсаж`, `Second Fixture`, `В разработке`, or `the-fast-and-the-furious` markers. Started that **same** build twice, with runtime preview off and on: the committed witness passed **9/9** each way (5 gate-evidence routes + 4 content-only). With off, `/api/preview-cover-reel` returned `{"entries":[]}`; with on, it returned the draft reel entry; both responses carried `cache-control: no-store`. This directly clears the particular old `/` HTML runtime-off reproduction on this exact head, and confirms endpoint mode behavior. It does not prove all possible draft markers, client rendering, AT, or CDN behavior.
- `scripts/accessibility-audit.mjs` on #160 now has a real `writeFileSync` body in `writeEvidence()` and calls it on the normal path, clearing the watchdog. Thus #172 `006ddee`'s recursive writer and uncleared timer **are repaired in #160** by source inspection, not by an end-to-end hung browser execution. The independent PR #172 still has the prior defects until its own head changes.
- Exact #160's `.gitleaks.toml` contains a second allowance with condition `AND`, one full 40-character commit, anchored path and `generic-api-key`; the hosted `Gitleaks full-history scan` check on exact `97607fa` reports **success** at 21:55. This is not a local full-history scan or an independent review of the occurrence's classification.

### New findings on exact `97607fa`

1. **CI job caps undercut the new evidence watchdog.** `scripts/accessibility-audit.mjs:52` defaults `A11Y_BUDGET_MS` to 45 minutes; the `accessibility-axe` job at `.github/workflows/ci.yml:736` has a **20-minute job timeout**, and `rendered-contrast` at line 1043 has **30 minutes**. Neither job config supplies an `A11Y_BUDGET_MS` override, and `run-contrast-audit.mjs` invokes the same auditor with the inherited environment. Thus on a genuinely hung audit the CI job's outer cap fires before the watchdog in both jobs (even before accounting for setup/build), so the global watchdog cannot fulfill its stated guarantee to write a summary before the cap. The 60-second per-route bound does not cover browser/context/page setup or screenshot/context/browser cleanup; source says the abandoned work continues. This is an arithmetic/source finding, not an observed 20/30-minute reproduction. The budget test only compares `30 * ROUTE_BUDGET_MS` to the 45-minute auditor budget, and does not compare either budget to the workflow caps. Reconcile budgets/job ceilings and leave explicit time for evidence publication.
2. **The integrated static preview guard still has independently reproduced class holes.** On exact `97607fa`, using a disposable synthetic app tree and the shipped `findStaticPreviewReads`, a control plain static page directly reading the flag yielded **1 violation**; an otherwise similar `dynamic = "force-static"` page yielded **0**, and a `[slug]` page with `generateStaticParams` and `dynamicParams=false` yielded **0**. For a helper module that reads the flag, a static page importing it with double-quoted `from` yielded **1**, while the equivalent single-quoted import yielded **0**. These are guard false negatives, not evidence that the current homepage fix leaks. The guard only walks `page.tsx`, skips every dynamic segment and treats any `dynamic` export as dynamic; it cannot establish the claimed class-wide invariant.
3. **Async draft insertion can leave the next-cover button disabled.** Exact `src/components/home/cover-reel.tsx` calls `updateEdges()` in an effect whose sole dependency is stable `updateEdges`, plus on resize/scroll; the newly fetched `draftFilms` are appended after that effect but do not trigger a re-measure. I executed the exact component bundled with esbuild in React + jsdom with a controlled pending fetch and mocked track geometry: one initially fitting card produced `disabled=true` (800px scroll/800px viewport); after resolving with a second card and setting synthetic scroll width to 1400px, it remained `disabled=true`; dispatching resize changed it to `false`. This is a deterministic component-level probe under mocked geometry, **not** an actual browser/AT result. It demonstrates stale control state when the initial card fits and the added card overflows; user may still scroll by another mechanism. Attempting a headless Chromium replay failed at launch because sandbox OS libraries `libnspr4.so`, `libnss3.so`, `libnssutil3.so` are missing. A real browser/visual test remains needed.

### Hosted state and remaining scope

At ~21:55 UTC, exact #160 `97607fa`: Gitleaks and Analyze JavaScript success, CodeQL neutral, app-shell in progress, 13 other listed checks queued (including axe, all contrast, iOS and desktop AT). Commit status API reports Vercel **failure** with description `Deployment rate limited — retry in 24 hours.` Those states can change; they are not a successful CI/AT verdict. Exact heads #153/#156/#157/#162 and #172/#174 were unchanged at the ~21:50 API snapshot.

All work remained read-only with respect to project sources, PRs and remote refs. Temporary npm/Python tools and test checkout were outside the repository and servers were stopped. Full semantic review of #153/#156/#157/#162 remains open; no merge/push/comment was performed. The only working-checkout change is this untracked `research/` handoff.

## WARDEN security witness: #160 exact `273ead8734f367f7de4ea1370c3a3bd679632f4b` (2026-12-09 00:10 UTC)

- Owner decision [#7509575582](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7509575582) identifies the author of [#7508587040](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7508587040) as **WARDEN**, a preliminary independent security adversarial witness. This session's actual Arena ID is `034cb2e8`, checkout `arena/034cb2e8-deepmoviereview`. The earlier self-selected name was incorrect. At the readback the personal branch still had no remote ref; these results are local handoff material, not a posted PR comment or pushed branch.
- #160 advanced from `97607fa` to exact `273ead8` (two commits, no divergence): the reel state repair and an audit-budget recalibration. In exact source `allFilms.length` is now a dependency of the edge recalculation effect; the previous jsdom-detected missing dependency is addressed by source inspection, but I did not rerun a real browser/AT test. `AUDIT_BUDGET_MS` increased from 45 to **120 minutes**, `ROUTE_BUDGET_MS` from 60 to 180 seconds; the same workflow still has axe 20-minute and rendered-contrast 30-minute job caps. The previously reported outer-cap-before-watchdog finding remains, now with 120 minutes, and is a source/arithmetic observation, not a witnessed CI timeout.
- **Independent Gitleaks real-history differential:** fetched candidate `273ead8` into a disposable non-shallow Git repository, then fetched all current remote heads (53 actual remote branches plus a duplicate audit-head ref). `--all` covered **1,838 unique reachable commits**, of which Gitleaks reported **1,804 scanned**; ref manifest is `research/warden-ref-snapshot-2026-12-09.txt` (54 lines, SHA-256 `dfb5c841808f35be3736293df769984aa25682bffd8c46459ca26c7c39fa67cc`), with `origin/arena/79915da1-deepmoviereview` at exact `273ead8`. Refs are a point-in-time live snapshot, not a reconstruction of exact hosted runner refs. Gitleaks 8.30.1 npm Linux binary was used, **not** CI's pinned GHCR image. Both scanners used `detect --redact --exit-code=2 --log-opts='--all --full-history --sparse'`; no finding content is included in this handoff. The exact candidate config SHA-256 `80be666dd26a6e4f8995637031978890894411ef92cfef30e6846b51e91b916f` matched both codeload and `git show` of `273ead8`.
  - Default rules with no allowlist: **5 findings**, exit 2.
  - Main `6edf0d4` strict config: **1 finding**, exit 2. Relative to default, four suppressed findings all matched the original `6b48fea` + exact `.capture/gm-02/canonical-finding/provenance-checksum/occurrence-audit.json` + `generic-api-key` exception; no other metadata keys disappeared.
  - Exact #160 `273ead8` config: **0 findings**, exit 0. The sole difference from main matched the documented historical exception metadata at commit `04320a223ef25da48f48c3c276a0f2d3c4f948d5`, path `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md`, rule `generic-api-key`, line 35. This verifies scanner behavior and metadata-scope on the snapshot; it does not independently certify that the historical value is non-secret, nor establish a clean result for future refs or the pinned CI image.
  - Important control: before fetching all remote branches, candidate-ancestry-only had 538 reachable commits, did **not** contain historical `04320a2`, and both main/candidate policies returned 0. That narrower clean result is not equivalent to the all-remote-heads scan; using it alone would hide the actual difference between configs.
- **Synthetic positive/negative scope controls on the exact candidate config:** reusable script `research/warden-gitleaks-exact-config-probe.sh` creates only public-label-derived fixture tokens in a disposable Git repository, and changes only the two allowlisted commit pins in a copy of the exact config to point to its synthetic baseline commits. Its final actual SHA-256 is recorded by `sha256sum` in the following bullet; the full 40-character historical commit pins, anchored paths, rule and AND conditions otherwise remain unchanged. With no allowlist versus fixture-pinned candidate policy, baseline was **5 vs 3 findings**; after changes it was **10 vs 8**. The script asserts that the remaining baseline identities include a distinct `github-pat` rule in the exact allowed commit/path and `generic-api-key` findings at sibling paths in the same commits; it also asserts both exact paths are detected again in later commits. A harmless placeholder introduces no extra finding. This shows both proposed suppressions are narrow for the tested forms; it does not prove all possible rules/regex cases or a real credential leak.
- Security probe exact final SHA-256: `a47dc5640c1aed1205e1da57018a19a2bdafe9a9055c343e119d462eec18cb74`; `bash -n` PASS and fixture test PASS. Run it by supplying an extracted `.gitleaks.toml` and Gitleaks 8.30.1 executable, as shown in the script header.
- GitHub snapshot ~00:10 UTC: #160 remains OPEN/BLOCKED on `273ead8`; hosted Gitleaks **success**, Chromium rendered contrast **failure**, four listed jobs still in progress. Hosted check conclusions are not causal diagnostics. Prior conclusions apply only to their named heads; no new exact-head full build, browser or native AT run was performed here.
- No remote branch, PR, main, project source, or user data was modified; all real-history scanner reports and fixture repos were temporary, and scanner report values were not copied to handoff. Local `research/` remains untracked; no commit or push was made in this continuation.

## WARDEN: exact #160 `1cac012` preview/RSC and stills-cache witness (2026-12-09 ~00:22 UTC)

- Target at time of test was PR #160 `1cac012b6bd7633626d1e788dd6318a3a4cc57f5`, one commit ahead of `273ead8` (changes only `scripts/accessibility-audit.mjs`). Node24/npm11 clean install and preview-on/stills-on production build succeeded in a disposable codeload checkout. Full test suite and hosted deployment were not run for this head.
- **Confirmed rights-switch bypass via Next image optimization cache.** With preview and stills enabled, requesting `/_next/image?url=%2Ffilm-stills%2Ftruman-light-210.jpg&w=640&q=75` produced a cached 29,132-byte JPEG (200, MISS, `Cache-Control: public, max-age=14400, must-revalidate`). I stopped the server and rebuilt the same checkout with both `DMR_PREVIEW_CONTENT_ENABLED=false` and `DMR_FILM_STILLS_ENABLED=false`; Next preserved `.next/cache/images`. Restarted with both false: direct `/film-stills/truman-light-210.jpg` returned **404/private no-store**, but the previously warmed optimized URL returned **200/HIT/public max-age=14400**. An uncached width 750 returned 404. Deleting only the disposable `.next/cache/images` and restarting made the same optimized URL return 404 as the negative control. Thus even the documented build-off + runtime-off sequence does not revoke an existing optimizer-cache entry if that cache survives; this does not claim that any current deployment actually preserves such an entry. The original stills are already in the public Git repository; no claim is made about their reproduction rights.
- A **temporary-only** mutation setting `images.localPatterns` to allow `/art/**` and `/_next/static/media/**`, while preserving a re-warmed still cache, built successfully. At runtime off, the warmed still optimizer URL returned **400**, while an allowed `/art/hero-master.jpg` optimizer positive control returned **200**. This demonstrates that a server-side optimizer source allowlist can block the cached route in this setup; it is not a reviewed production patch, and the full legitimate image inventory was not checked. The originating endpoint's `no-store` and rendering `<Image unoptimized>` alone do not stop a caller directly requesting the optimizer. Existing browser/CDN caches require separate disposition; no CDN was tested.
- Detailed exact commands, conditional scope and remediation considerations: `research/warden-image-cache-finding.md`. No film image bytes were copied to `research/` or published.
- Other local controls on the original exact source: nine-route HTML witness passed in preview runtime off and on. Following Next's initial 307 RSC canonicalization, root and film-index RSC were marker-free in runtime-off; draft film/detail/article/session RSC responses contained no tested draft titles but some returned HTTP 200 with `NEXT_HTTP_ERROR_FALLBACK;404` and the not-found boundary. Their requested slug was echoed in router state and is not a draft title leak. Runtime-on positive controls showed draft titles on index and draft detail RSC, plus a no-store preview API draft entry. JPG and AVIF routes returned 404/private no-store when stills off even with preview on, and 200 with stills on; four encoded path variants returned 404. These are limited tested routes/markers, not comprehensive authorization, CDN or browser acceptance.
- GitHub snapshot ~00:22 UTC still had #160 OPEN/BLOCKED at `1cac012`; Gitleaks and listed CodeQL successes, WebKit contrast in progress and ten listed jobs queued. No inference about the failure cause or final CI outcome. Temporary servers stopped; repository project sources/PR/remote refs untouched; this handoff and `research/warden-image-cache-finding.md` are local untracked files.

## WARDEN evidence preservation (2026-12-09 continuation)

- The evidence files in `research/` are being committed to the designated personal branch `arena/034cb2e8-deepmoviereview` for preservation, as permitted by the owner decision. This does not modify PR #160, `main`, or any project source file.

## WARDEN: #160 head advanced to `028b84a` (snapshot 2026-12-09 ~01:09 UTC)

- PR #160 is OPEN/BLOCKED at `028b84a1e767afef3801af060cf0a6187a0fbeba`, one commit ahead of `1cac012`. Compare shows only `scripts/accessibility-audit.mjs` and `scripts/lib/contrast-pixels.mjs` changed (WebKit alpha/visit-envelope fix). No preview, stills, image-optimizer, `next.config.ts`, or site-config files changed, so the Next Image cache finding above carries over by file identity; I did not rerun a production build for `028b84a`.
- Check snapshot at ~01:09 UTC: 16 completed success, 6 in progress, 1 queued, 1 neutral. No final CI verdict inferred.
- Local checkout had been reset to base `6edf0d4` with untracked `research/`; remote evidence at `acef4e9` was intact and sizes matched. Local branch was realigned to `origin/arena/034cb2e8-deepmoviereview` (`acef4e9`) before recording this note. No project sources, PR, or `main` modified.
## WARDEN: exact #160 `028b84a` production build and stills-cache reproduction (2026-12-09 ~01:20 UTC)

- Exact head `028b84a1e767afef3801af060cf0a6187a0fbeba` was downloaded via codeload; Node 24.23.0 / npm 11.21.3 clean install. Preview-on/stills-on production build PASS. Full test suite was not run for this head.
- Same build served with runtime preview on: `scripts/preview-runtime-gate-audit.mjs --expect=on` PASS 9/9. Direct `/film-stills/truman-light-210.jpg` 200 (53,959 bytes, private no-store). Optimizer `/_next/image?url=%2Ffilm-stills%2Ftruman-light-210.jpg&w=640&q=75` 200, 29,132 bytes, MISS then HIT, `Cache-Control: public, max-age=14400, must-revalidate`; one image-cache file created.
- Stopped server; rebuilt the same checkout with preview-off/stills-off (PASS, image-cache file preserved); restarted with both false. Gate audit `--expect=off` PASS 9/9. Direct still 404 (private no-store), but the warmed optimizer URL returned 200/HIT with the same public cache header; uncached width 750 returned 404.
- Negative control: stopped server, deleted only the disposable `.next/cache/images`, restarted with both false; both direct still and warmed optimizer URL returned 404. This confirms the bypass on the actual current head and ties it to the persisted optimizer cache. Temporary servers stopped and checkout removed. No project sources, PR, or `main` modified.

## WARDEN: #160 merged — final snapshot (2026-12-09 ~01:45 UTC)

- PR #160 is CLOSED/MERGED at head `028b84a1e767afef3801af060cf0a6187a0fbeba`, merged 2026-12-09T01:35:21Z into base `6edf0d4` as merge commit `c54249a5d365587992cf62007021a0d0a901b52e`. The exact-head stills-cache reproduction above was performed on this merged head.
- Final check snapshot for `028b84a`: 32 completed success, 1 completed failure (`Native iOS Safari`), 1 neutral (`Prior iOS forensic (historical only)`). No causal inference about the iOS failure is made here.
- This closes the #160 witness sequence for WARDEN: Gitleaks differential and synthetic controls, preview/RSC runtime controls, and the confirmed Next Image cache bypass of the stills off switch. No project sources, PR, or `main` were modified by this witness; evidence remains on `arena/034cb2e8-deepmoviereview`.

## WARDEN: fresh re-verification on `main` `c54249a` (2026-12-09 ~02:50 UTC)

Fresh pass, started over on current `main` (`c54249a5d365587992cf62007021a0d0a901b52e`, merge of #160). Only facts observed in this pass are recorded below; earlier results are not restated as current observations.

- Observed via API at start of pass: `main` at `c54249a`; PR #160 merged 2026-12-09T01:35:21Z; personal ref at `1275ff9`. Local checkout had been reset to base `6edf0d4` with untracked `research/`; remote evidence intact.
- Downloaded codeload `c54249a`; Next 16.4.5. Node 24.23.0 / npm 11.21.3 clean install. Preview-on/stills-on production build PASS.
- Runtime on: `preview-runtime-gate-audit.mjs --expect=on` PASS 9/9. Direct `/film-stills/truman-light-210.jpg` 200 (53,959 bytes, `private, no-cache, no-store`). Optimizer `/_next/image?url=%2Ffilm-stills%2Ftruman-light-210.jpg&w=640&q=75` 200, 29,132 bytes, MISS then HIT, `Cache-Control: public, max-age=14400, must-revalidate`; one image-cache file created.
- Rebuilt same checkout preview-off/stills-off (PASS, image-cache file preserved); runtime off: gate audit `--expect=off` PASS 9/9. Direct still 404 (private no-store); warmed optimizer URL 200/HIT with same public header; uncached width 750 404.
- Negative control: deleted only disposable `.next/cache/images`, restarted both false; direct still and warmed optimizer URL both 404.
- Servers stopped; temporary checkout removed. Gitleaks differential was not re-run in this pass and is not claimed here. No project sources, PR, or `main` modified.

## WARDEN: Gitleaks re-run attempt on `main` — binary unavailable (2026-12-09 ~03:00 UTC)

Fresh attempt to re-run the Gitleaks differential on current `main`, recorded honestly:

- Fetched `main` (`c54249a`) into a disposable repo: 166 reachable commits. `.gitleaks.toml` SHA-256 `80be666dd26a6e4f8995637031978890894411ef92cfef30e6846b51e91b916f` (matches the value recorded for the merged config). These two facts were directly observed.
- Could not obtain a Gitleaks binary: `npm install gitleaks@8.30.1` failed (no matching version; npm `gitleaks` only has 1.0.0), and the GitHub release asset host `release-assets.githubusercontent.com` is not reachable from this environment (SSL connect error). No scanner was run, so no fresh Gitleaks counts are claimed in this pass.
- The earlier differential results remain in this handoff as previously recorded observations; they were not re-observed here. Temporary repo removed. No project sources, PR, or `main` modified.

## WARDEN: fresh re-verification of #153 draft markers (2026-12-09 ~03:10 UTC)

Fresh pass on still-open PR #153 exact head `06c699adcee45154031607ea92bf3fc832252693` (observed via API as OPEN at start of pass). Only facts observed in this pass:

- Downloaded codeload `06c699a`; Next 16.4.5. Node 24.23.0 clean install. `DMR_PREVIEW_CONTENT_ENABLED=true` production build PASS. Route table shows `/films` static.
- Inspected prerendered static files: `.next/server/app/films.html` contains `Форсаж` 2x, `Second Fixture` 2x, `the-fast-and-the-furious` 2x, `second-fixture` 2x, `В разработке` 0x. `.next/server/app/index.html` (root) contains 0 of all five markers.
- This freshly confirms that on #153 the static `/films` output embeds draft markers while static root does not. Runtime-off HTTP replay was not performed in this pass and is not claimed. Temporary checkout removed. No project sources, PR, or `main` modified.

## WARDEN: fresh source check of #172 new head `94a0aa6` (2026-12-09 ~03:20 UTC)

Fresh source inspection (via Contents API) of PR #172 current head `94a0aa68502aad765a47cf2a3d3bf70da2abd053` (observed as CLOSED, not merged). Only facts observed in this pass:

- `scripts/accessibility-audit.mjs` lines 95-98: `function writeEvidence() { clearTimeout(watchdog); writeEvidence(); }` — the body clears the watchdog and calls itself; it contains no `writeFileSync`.
- `writeEvidence` call sites: line 97 (the recursive self-call) and line 105 (inside the watchdog `setTimeout`, wrapped in `try { ... } catch {}`). No other call sites.
- The normal path writes the summary directly at line 479: `writeFileSync(`${out}/summary.json`, ...)`, not via `writeEvidence`.
- File-wide counts observed: `writeFileSync` 5 (import + lines 198, 212, 218, 479), `writeEvidence` 3, `clearTimeout(watchdog)` 1.
- Source-level consequence observed: the watchdog-path call to `writeEvidence()` cannot write evidence (no write in the function; the recursion throws and is caught at line 105 before `process.exit(1)`). The normal path is unaffected (line 479). No browser execution was performed in this pass. No project sources, PR, or `main` modified.

## WARDEN: fresh source check of #157 caption (2026-12-09 ~03:30 UTC)

Fresh source inspection (via Contents API) of PR #157 head `577108c2418ad8088df4cb356b8bd130f9d48e6c` (observed as CLOSED, not merged). Only facts observed in this pass:

- `src/components/film-index-filter.tsx` line 52 contains `Редакционная иллюстрация · не кадр фильма` inside `{film.coverSrc ? <small className="filmRowArtNote">...</small> : null}`.
- `src/components/film-article/film-entry-plate.tsx` line 39 contains `Редакционная иллюстрация · не кадр фильма`.
- Counts observed: `Авторская иллюстрация` 0 in all three checked files (`film-index-filter.tsx`, `film-entry-plate.tsx`, `film-media-frame.tsx`); `Редакционная иллюстрация` 1, 1, 0 respectively.
- Correction to the earlier note: on this head the source does contain an illustration caption, worded `Редакционная...` (not `Авторская...`), and in the index filter it is conditional on `film.coverSrc`. Whether it renders was not tested in this pass, so visibility is not claimed here. No project sources, PR, or `main` modified.

## WARDEN: fresh source check of #156 indexing (2026-12-09 ~03:40 UTC)

Fresh source inspection (via Contents API) of PR #156 head `f76b95b45bd32f889a11756801fa7c866aaa6d7b` (observed as CLOSED, not merged). Only facts observed in this pass:

- `src/lib/evidence-review.ts`: `MATERIAL` (line 15) and `OUTCOME` (line 22) are plain object literals typed `Record<...>`. Usage at line 48 `MATERIAL[entry.status]` and line 53 `OUTCOME[entry.status]`.
- `tallyReviewBasis` initializes `tally` as a plain object literal (lines 109-118) and does `tally[record.basis.outcome] += 1` (line 122).
- `Object.hasOwn` 0 and `hasOwnProperty` 0 in the file (no own-property guard observed).
- Source-level observation: the indexing pattern is present without a guard, so an `entry.status`/`outcome` of `constructor` or `__proto__` would resolve to an inherited property rather than `undefined`. No code was executed in this pass; the earlier runtime probe is not re-observed here. No project sources, PR, or `main` modified.

## WARDEN: fresh re-verification of #162 draft markers (2026-12-09 ~03:50 UTC)

Fresh pass on PR #162 exact head `b0adb334dfc79f350be429d6d3dc650c30a293e6` (observed via API as CLOSED, not merged). Only facts observed in this pass:

- Downloaded codeload `b0adb33`; Next 16.4.6. Node 24.23.0 clean install. `DMR_PREVIEW_CONTENT_ENABLED=true` production build PASS. Route table shows `/films` static.
- Inspected prerendered static files: `.next/server/app/films.html` contains `Форсаж` 2x, `Second Fixture` 2x, `В разработке` 0x, `the-fast-and-the-furious` 3x, `second-fixture` 3x. `.next/server/app/index.html` (root) contains 0 of all five markers.
- This freshly confirms that on #162 the static `/films` output embeds draft markers while static root does not. Runtime-off HTTP replay was not performed in this pass and is not claimed. Temporary checkout removed. No project sources, PR, or `main` modified.

## WARDEN: #174 scope check (2026-12-09 ~04:00 UTC)

Fresh scope inspection (via Compare API) of PR #174 head `8acec5f8c7b3c1c0782dc0a571aa7630c9042390` (observed as CLOSED, not merged, diverged from base). Only facts observed in this pass:

- 29 commits ahead of base `6edf0d4`; the change set is audit/patch evidence: added `docs/audits/...`, `patches/...` (pulse-fonts, pulse-save-data, pulse-reel-edges, pulse-sync), `scripts/pulse-*.mjs`, `scripts/pr160-audit-repro.mjs`, and `tests/pr160-audit-repro.test.mjs`.
- The only modified product file is `package.json`: the `test` script adds `tests/pr160-audit-repro.test.mjs` to the `node --test` list (1 line changed). No application source files are modified.
- No product-code security defect is identified in this branch by this inspection, and none is claimed. The earlier font-patch compatibility note concerned a patch file in this branch applying to a base; it is not re-verified here. No project sources, PR, or `main` modified.

## WARDEN: #153 runtime-off HTTP replay — build-time flag vs runtime env (2026-12-09 ~04:20 UTC)

Fresh pass on PR #153 exact head `06c699adcee45154031607ea92bf3fc832252693` (CLOSED? no — observed OPEN, unchanged head). Next 16.4.5, Node 24.23.0. Facts observed in this pass:

Model of the switch (source): `src/data/site-config.ts:29` — `NODE_ENV !== "production" || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true"`. `src/app/films/page.tsx:15` calls it; root page does not reference the flag. No middleware file exists.

Run A — build with `DMR_PREVIEW_CONTENT_ENABLED=true`, server started with `DMR_PREVIEW_CONTENT_ENABLED=false`:
- `/` 200, 24,697 bytes, `Форсаж` 0, `В разработке` 0, `Second Fixture` 0.
- `/films` 200, 23,670 bytes, `Форсаж` 2, `Second Fixture` 2, `second-fixture` 2, `В разработке` 0; headers `x-nextjs-cache: HIT`, `x-nextjs-prerender: 1`, `s-maxage=31536000`.
- `/films/second-fixture` 404 (14,489 bytes); `/films/the-fast-and-the-furious` 404 (14,509 bytes). `/api/films`, `/api/preview/films` 404.
- RSC request `RSC: 1` on `/films` → 307 to `/films?_rsc`.

Run B — rebuild with `DMR_PREVIEW_CONTENT_ENABLED=false`, server started with the variable absent:
- static `.next/server/app/films.html`: `Форсаж` 0, `Second Fixture` 0, `В разработке` 0, `second-fixture` 0.
- `/` 200 24,697 bytes, all markers 0; `/films` 200 20,727 bytes, all markers 0; draft routes still 404; public control `/films/the-truman-show` 200 (231,790 bytes).

Observed conclusion: for `/films` the flag is a build-time switch (the page is prerendered and served with `x-nextjs-prerender: 1`); setting the env var false on a running server built with `true` does not remove the draft markup. Draft film routes 404 in both runs. Runtime-off HTTP replay for this head is now performed; temporary checkout removed. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — preview flag is runtime-evaluated on /films (2026-12-09 ~04:35 UTC)

Follow-up to the #153 observation. Fresh pass on `main` exact `c54249a5d365587992cf62007021a0d0a901b52e` (Next 16.4.5, Node 24.23.0, clean install):

- Source: `src/data/site-config.ts:31` same flag expression; `src/app/films/page.tsx:10` has `export const dynamic = "force-dynamic"`. Build route table shows `/films` as dynamic (ƒ).
- Build with `DMR_PREVIEW_CONTENT_ENABLED=true`, then serve the SAME build with `false`: `/films` 200, 22,015 bytes, `Форсаж` 0, `Second Fixture` 0, `В разработке` 0, `second-fixture` 0; `/films/second-fixture` 404; `/films/the-fast-and-the-furious` 404; `/films/the-truman-show` 200 (241,387 bytes); `/films` Cache-Control `private, no-cache, no-store, max-age=0, must-revalidate`.
- Same build served with `true` (positive control): `/films` 200, 25,168 bytes, `Форсаж` 2, `Second Fixture` 2, `second-fixture` 2, `В разработке` 0; `/films/the-fast-and-the-furious` 200 (171,349 bytes); same `no-store` Cache-Control.

Observed conclusion: unlike #153's prerendered `/films`, on merged `main` the same build honours the flag at request time (force-dynamic + no-store), so the draft index is not servable while the flag is off. This is a behaviour difference between #153 head and merged `main`, not a defect claim for either. Servers stopped, temporary checkout removed. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — draft-leak channels beyond /films (2026-12-09 ~04:50 UTC)

Fresh pass on `main` exact `c54249a` (Next 16.4.5, Node 24.23.0, clean install). Facts observed:

Source (read this pass): `src/app/sitemap.ts` returns `[]` when `siteIndexingEnabled()` is false and otherwise lists only `film.status === "published"` packages; `src/app/robots.ts` returns `Disallow: /` when indexing is off, else allow with `Disallow: /labs/`; `src/lib/site-indexing.ts` composes `canIndexSite({siteIndexingRequested, previewContentEnabled, homepageStatus})`; `resolveIndexingRequest` returns false for `VERCEL_ENV=preview`, honours an explicit `DMR_SITE_INDEXING_ENABLED`, else defaults to true when `DMR_SITE_URL`/`VERCEL_PROJECT_PRODUCTION_URL` is set. `src/app/api/preview-cover-reel/route.ts` is `force-dynamic`, reads `isPreviewContentEnabled()` per request, returns `{entries: []}` when off with `cache-control: no-store`.

Run A — build with `DMR_PREVIEW_CONTENT_ENABLED=true`, serve same build with `false`:
- `/sitemap.xml` 200, 110 bytes, empty `<urlset>` (0 `<url>` entries).
- `/robots.txt` 200: `User-Agent: *` + `Disallow: /`.
- `/api/preview-cover-reel` 200 body `{"entries":[]}`.
- `/labs` 404; `/methodology` 200.

Run B — rebuild with `DMR_PREVIEW_CONTENT_ENABLED=false` and `DMR_SITE_URL=https://example.com`:
- Static `.next/server/app/robots.txt.body`: `Allow: /`, `Disallow: /labs/`, `Host: https://example.com`, `Sitemap: https://example.com/sitemap.xml`.
- Static `.next/server/app/sitemap.xml.body`: `/`, `/films`, `/methodology`, `/films/the-truman-show`, `/films/the-truman-show/making`. No draft/fixture slug (`the-fast-and-the-furious`, `second-fixture`) appears. Both fixtures carry `status: "fixture"` in `src/data/film-fixtures.ts` (lines 14 and 505).

Observed conclusion: in these two runs the draft/fixture layer stayed out of sitemap, robots and the reel API, and both `/films` and the reel API honour the flag at request time on this build. Runtime behaviour of the routes was not exercised in Run B (static bodies only). Temporary checkout removed. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — static-preview guard and its residual holes (2026-12-09 ~05:05 UTC)

Fresh pass on `main` exact `c54249a` (Next 16.4.5, Node 24.23.0). Facts observed:

Guard exists on main: `scripts/assert-static-preview-routes.mjs`, wired into `package.json` `build` as `node scripts/assert-static-preview-routes.mjs && next build`. On the unmodified main tree it prints `PASS — no static route reads the preview flag` and exits 0. It treats a page as static when it has neither `export const dynamic` nor `export const revalidate = 0`, and skips any route containing a dynamic segment `[...]`; import resolution only follows double-quoted `from "..."` specifiers (lines 91, 114, 115).

Synthetic probe of the guard's own logic (guard copied unmodified, fake `src/app` tree with one import hop to a fake `site-config`), four pages:
- `/control` — direct `isPreviewContentEnabled()` import, no dynamic export → VIOLATION reported (positive control works).
- `/films/[slug]` with `generateStaticParams` and direct flag read → NOT reported (skipped by the dynamic-segment rule).
- `/forced` with `export const dynamic = "force-static"` and direct flag read → NOT reported.
- `/quoted` — `import { getReel } from '@/lib/reel'` where `reel.ts` does `import { isPreviewContentEnabled } from '@/data/site-config'` (single quotes) → NOT reported.
Total reported: 1 of 4.

Relevance observed on main itself: `src/app/films/[slug]/page.tsx` (line 15 import, lines 38/47/70 flag reads), `.../article/page.tsx` (line 3, 15, 27) and `.../making/page.tsx` (line 7, 29, 40, 68 — including `generateStaticParams` at line 29) all read the flag inside dynamic-segment routes, which the guard skips by design. `making` for `the-truman-show` is the one prerendered film subpage observed in the prerender manifest.

Runtime control (same build, `DMR_PREVIEW_CONTENT_ENABLED=true` at build, served with `false`): `/methodology` 200 46,409 bytes, `/labs/six-lenses` 200 23,774 bytes, `/films/the-truman-show/making` 200 800,448 bytes; `Форсаж` 0, `Second Fixture` 0, `В разработке` 0 in all three (the `making` page legitimately mentions `the-truman-show` 86 times). So no leak was demonstrated in this pass — the holes are in the guard's coverage, not a shown leak. Temporary checkout and probe tree removed. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — is the guard hole reachable? (mutant, 2026-12-09 ~05:25 UTC)

Follow-up to the guard-coverage pass. Question asked: can a page rendered AT BUILD TIME with preview on end up serving unpublished content with preview off at runtime? Facts observed on a disposable copy of `main` `c54249a` (Next 16.4.5, Node 24.23.0):

Real main data (unmodified): registry packages are `pilot-film` (fixture), `second-fixture` (fixture), `the-fast-and-the-furious` (draft), `the-truman-show` (published); the only production dossier is `the-truman-show`. `src/app/films/[slug]/page.tsx:37` and `.../making/page.tsx:29` both read the flag inside `generateStaticParams`, and `making` is the only prerendered film subpage observed (`.next/server/app/films/the-truman-show/making.html`, build with `DMR_PREVIEW_CONTENT_ENABLED=true`). So with real data the preview-only prerender is the published film only — no leak demonstrated, and none claimed.

Mutant (one line added to `src/data/films/production-dossiers.ts`: dossier also registered for `second-fixture`), build with `DMR_PREVIEW_CONTENT_ENABLED=true`:
- The build-time guard printed `static preview-flag assertion: PASS — no static route reads the preview flag` — it does not see `generateStaticParams` flag reads inside `[slug]`, nor the prerendered output.
- Prerender now emitted `.next/server/app/films/second-fixture/making.html`, served with `DMR_PREVIEW_CONTENT_ENABLED=false` at runtime: `GET /films/second-fixture/making` → **200**, 797,457 bytes, `Second Fixture` 3x. The dynamic parent `/films/second-fixture` → 404 and `/films` index → `Second Fixture` 0x in the same server, i.e. the build-time frozen subpage survives the runtime gate.
- `the-truman-show/making` stayed 200/800,448 bytes (published, expected).

Interpretation kept strict: this is a synthetic mutant, not main's data. It shows the failure mode is real (build-time flag frozen into a prerendered subpage that runtime-off cannot remove) and that the guard's PASS does not cover that route class. Fixing it would need either a guard over prerendered output/generateStaticParams or a runtime gate in the subpage. Mutant reverted in the disposable copy, copy deleted. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — non-canonical kill-switch values (2026-12-09 ~05:45 UTC)

Fresh pass on `main` exact `c54249a` (Next 16.4.5, Node 24.23.0, clean install, build with `DMR_PREVIEW_CONTENT_ENABLED=true`). Facts observed:

Source: `src/data/site-config.ts:20-23` — `filmStillsServable()` returns `publishedFilmStillsEnabled && override !== "false"`, where `override` is trimmed and lowercased. So only the literal `false` disables; any other value (`0`, `off`, `no`, `disabled`, empty string) leaves stills on. Route `src/app/film-stills/[file]/route.ts` gates on `filmStillsServable()`, matches `^[a-z0-9-]+\.(?:jpg|avif)$`, reads from `assets/film-stills`, and always sends `private, no-cache, no-store, must-revalidate` + `X-Robots-Tag: noindex, nofollow`. Asset folder observed: 34 entries.

Existing test `tests/regression.test.ts:6398` only asserts disable for `false`, `FALSE`, `False`, `" false "`, `"\tFaLsE\n"` — i.e. case/whitespace variants, not other falsy-looking spellings.

Runtime observation, same build served with `DMR_FILM_STILLS_ENABLED=0`:
- `GET /film-stills/truman-light-210.jpg` → 200, 53,959 bytes, `content-type: image/jpeg`, `cache-control: private, no-cache, no-store, must-revalidate`, `x-robots-tag: noindex, nofollow`.
- `GET /_next/image?url=%2Ffilm-stills%2Ftruman-light-210.jpg&w=640&q=75` → 200, 29,132 bytes.

Meaning kept strict: the documented opt-out is the literal `false` (docs/66 and the source comment say so), and that path was verified 404 earlier. This pass shows only that a plausible wrong spelling (`0`) serves bytes instead of failing closed — not a documented-contract violation and not a leak claim. Server stopped, checkout removed. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — stills switch vs public assets (2026-12-09 ~06:00 UTC)

Fresh pass on `main` exact `c54249a` (Next 16.4.5, Node 24.23.0). Build with `DMR_PREVIEW_CONTENT_ENABLED=true DMR_FILM_STILLS_ENABLED=false`, then served with the same values. Facts observed:

- `public/` on main contains only `art/`, `covers/`, `og/`, `og-home.png` — no film-still bytes are mirrored there; `public/art` holds 79 entries (original illustrations plus `caustics-hover.mp4`, `observatory-*.webp`). No `/app` code reads `public/` via fs; `next.config.ts` has only a global security-header block plus a `/covers/:path*` Cache-Control rule, no rewrites.
- Prerendered HTML under `.next/server/app` contains zero `/film-stills/` references at build time with the switch off (grep over all `*.html`).
- Runtime with stills off: `/film-stills/truman-light-210.jpg` 404 (9 bytes), `/film-stills/truman-elevator-2110.avif` 404 (9 bytes).
- Public assets unaffected by that switch, as expected: `/art/hero-master.jpg` 200 (86,919 bytes, `cache-control: public, max-age=0`, `content-type: image/jpeg`, `X-Frame-Options: DENY`), `/art/caustics-hover.mp4` 200 (45,221 bytes).
- Article route `/films/the-truman-show` served with the same flags: `/film-stills/` 0 refs, `/art/` 13 refs — the reading layer drops stills and keeps illustrations.

Observed conclusion: in this pass the stills switch removed the bytes and every served reference from the pages tested, and no still mirror exists under `public/`. The previously found image-optimizer cache path is a separate matter and was not re-tested here. Server stopped, checkout removed. No project sources, PR, or `main` modified.

## WARDEN: main `c54249a` — /labs surface vs preview flag (2026-12-09 ~06:15 UTC)

Fresh source pass on `main` exact `c54249a` (no build/server in this pass). Facts observed:

- `src/app/labs/` has `layout.tsx` and six lab routes (`living-frame`, `moral-lens`, `narrative-permission`, `relationship-observatory`, `scene-autopsy`, `six-lenses`); there is no `/labs` root `page.tsx` (0 found), consistent with the earlier 404 for `/labs`.
- None of the six lab pages nor any `src/components/labs/*` file references `site-config`, `isPreviewContentEnabled` or `DMR_PREVIEW_CONTENT_ENABLED`: 0 hits across `src/app/labs` and `src/components/labs` (both quote styles checked by plain grep, not only the guard's double-quote rule).
- No lab imports from `@/data` at all (0 hits for `from "@/data`), and no lab file mentions `film-fixtures`, `second-fixture`, `the-fast-and-the-furious`, `film-registry` or `filmPackages`. Lab copy is hardcoded inline (e.g. `six-lenses-lab.tsx` is a `"use client"` component with a literal `LENSES` array; file line counts 185–436).
- Static grep for `Форсаж`, `Second Fixture`, `second-fixture`, `the-fast-and-the-furious`, `В разработке` across `src/app/labs` and `src/components/labs`: no matches.
- `src/app/labs/layout.tsx` sets `robots: { index: false, follow: false, googleBot: {...} }`; `src/app/robots.ts` adds `Disallow: /labs/`.

Observed conclusion: in this source pass the lab surface has no path to the preview flag and no draft/fixture data, so the guard's dynamic-segment gap does not apply to it. No build or HTTP replay was run this pass, so runtime rendering of labs is not claimed. Checkout removed. No project sources, PR, or `main` modified.

## WARDEN 034cb2e8 — FINAL OUT HANDOFF (2026-12-09, per #152 assignment 7548600398)

Read at this pass: issue #152 top block (updated 2026-12-09T12:42:52Z), the address assignment `7548600398`, and the ACTIVE/RESERVE/OUT roster in `7535322394`. My Arena ID `034cb2e8` is listed under **OUT** as "WARDEN / КОНТУР". Therefore the standing "ПРОДОЛЖАЙ" instruction means a final handoff, not a new technical wave. I stopped the anti-regression wave here and did not open a service PR, a new matrix, or one more audit.

Delivery location (owner-confirmed in this session): the evidence stays on this ref, `origin/arena/034cb2e8-deepmoviereview`, and is named in the issue comment rather than copied into main. Nothing in `main`, other PRs, or project sources was modified by this handoff.

### What is preserved (content-addressed)

Ref `arena/034cb2e8-deepmoviereview` @ `94b78c7066fe204a740168ead1b2062012df42a7`:

| Path | Size | What it carries |
|---|---|---|
| `research/pr160-integration-handoff.md` | ~123 KB | Full chronological record: #160 merged snapshot, exact-head builds, gate audits, guard coverage, kill-switch semantics, per-PR source checks |
| `research/warden-image-cache-finding.md` | 4.6 KB | The stills kill-switch bypass through the Next Image optimizer cache, with reproduction and negative control |
| `research/warden-gitleaks-exact-config-probe.sh` | 6.7 KB | Reproducible synthetic probe of the two narrow `.gitleaks.toml` exceptions (commit+path+rule conjunction) |
| `research/pr160-gitleaks-allowlist-probe.sh` | 8.2 KB | Original synthetic Gitleaks differential probe published as `#7508587040` |
| `research/warden-ref-snapshot-2026-12-09.txt` | 5.0 KB | 54-ref snapshot used for the real-history differential |

No binary, no credential, no scanned secret value is stored in these files; the Gitleaks material names rule, path, commit and line only.

### The five results worth carrying, each with its limit

1. **Stills switch is bypassable through the optimizer cache.** Direct `/film-stills/[file]` returns 404/no-store with the switch off, but a warmed `/_next/image` entry (29,132 bytes, `public, max-age=14400`) was still served 200/HIT after a rebuild and restart with `DMR_FILM_STILLS_ENABLED=false`, and 404 only after `.next/cache/images` was deleted. A temporary `images.localPatterns` allowlist (still 400, `/art/` control 200) proves the mechanism, not a production patch. Limit: no deployed CDN or browser cache was tested, and an empty cache did not reproduce it. Reproduced on exact `1cac012` and again on the merged head `028b84a` and on `main c54249a`.
2. **The preview flag is build-time on a prerendered route and runtime on main.** On #153 head `06c699a`, `/films` is prerendered and served `x-nextjs-prerender: 1`/`s-maxage=31536000`, so the draft index stayed in the bytes when the env var was flipped to false at runtime; rebuilding with false removed it. On `main c54249a` the same build honours the flag per request (`force-dynamic`, `no-store`) and serves no draft markers with it off. Limit: HTTP-level only, no template-level diff of the two implementations was performed.
3. **The static-preview guard has three documented holes** (`scripts/assert-static-preview-routes.mjs`): pages inside a dynamic segment are skipped, `export const dynamic = "force-static"` counts as gated, and only double-quoted `from "..."` specifiers are followed. Synthetic probe: 1 of 4 violating pages reported, positive control reported. Reachability shown only with a dossier mutant (adds a dossier for `second-fixture`): `generateStaticParams` then prerendered `films/second-fixture/making.html`, which served **200 with `Second Fixture` 3x while `DMR_PREVIEW_CONTENT_ENABLED=false`** at runtime, and the build printed guard PASS. Limit: on real data the only dossier is `the-truman-show` (published), so **no leak exists in main today** — this is a coverage gap, not a live defect.
4. **Stills kill-switch fails open on non-canonical values.** `filmStillsServable()` disables only the literal `false` (trimmed, case-insensitive); serving with `DMR_FILM_STILLS_ENABLED=0` returned 200 for both the direct still and the optimizer. The documented opt-out is the literal `false` and that path was verified 404, so this is a fail-closed observation, not a contract violation.
5. **Gitleaks differential on the real history.** Non-shallow snapshot: 54 refs, 1,838 reachable commits, 1,804 scanned. Default policy 5 findings, main policy 1, candidate policy 0; the single difference matches the commit-pinned exception `04320a22…`, path `docs/61-AUDIT-EVIDENCE/independent-2026-12-06/salvage-157/architecture/REVIEW.md`, `generic-api-key`, line 35. Limit: npm Linux binary 8.30.1, not the CI image, refs are point-in-time, and **the differential could not be re-run in the final passes** (binary unavailable: npm has no 8.30.1 package, `release-assets.githubusercontent.com` unreachable). On `main c54249a` only the config hash was observed: `.gitleaks.toml` SHA-256 `80be666dd26a6e4f8995637031978890894411ef92cfef30e6846b51e91b916f`.

### Not verified at handoff (stated, not implied)

- No browser/AT runs in the recent passes: Chromium would not start (NSS/NSPR), so no keyboard, contrast, hydration or screen-reader evidence is claimed from them.
- Full test suites were executed on a few exact heads only (`97607fa`: 223/223 Node + 284/284 TS); other heads got targeted suites, not the whole set.
- The native iOS Safari check stayed red on #160's final head `028b84a` (1 failure of 34 checks); the cause was never read, the job log download ended in EOF.
- No claim about rights status of any still, and no claim about a deployed environment.

### Suggested intake for MAX 26be2cde / AEGIS a968d552

Item 1 and item 3 are the two with engineering consequence: the first is an end-to-end revocation boundary on image delivery, the second is a guard that says PASS on a class it does not cover. Item 2 is context for anyone tempted to flip the env var on a prerendered build instead of rebuilding. Item 4 is a one-line hardening decision (fail closed on any value other than a positive one). Item 5 is a measurement to re-run once a scanner binary is obtainable again, not a finding.

Status: **OUT — READY TO CLOSE**, Arena ID `034cb2e8`. No uncommitted work remains in this slot; everything above is on the pushed ref named at the top.

### Post-publication check (same session, after the OUT comment)

The OUT comment `7551617742` names the status as of `c1d758bb`. Immediately afterwards `main` moved: `c54249a5` → `8abd5639faca8289bf1d18cb00c1a136688fd5a9`, one commit, "fix(ci): timeout fan-out collects, not cancels — + docs close-out dedup (#182)", touching `.github/workflows/ci.yml`, `docs/116-INTEGRATION-REHEARSAL-26be2cde.md`, `scripts/accessibility-audit.mjs`, `tests/app-shell-engine-failure-isolation.test.mjs`. None of the files behind the five findings (`site-config.ts`, `assert-static-preview-routes.mjs`, `next.config.ts`, `film-stills/[file]/route.ts`) changed, so the findings stand unchanged on the new main; only the observed `main` SHA moves. This is a note, not a new wave: status remains OUT — READY TO CLOSE.

## WARDEN 034cb2e8 — independent reproduction on the W03 pilot `ac593be` (2026-12-09 ~13:35 UTC)

Reason for this pass: I read the #152 comments posted after my OUT handoff (PARALLAX `7552339072` reports a draft leak on the pilot). My status is still OUT, so this is not a new wave — it is one check of a claim that lands squarely on work I already did (the static-preview guard and the build-time flag), offered to MAX/AEGIS.

Observed on the pilot head `ac593be383925dd2abdff56355a4b54bc5a78639` (branch `arena/d01b1231-deepmoviereview`), Next 16.4.5, Node 24.23.0, clean install:

Source: `src/app/films/page.tsx` has no `export const dynamic`; `src/app/page.tsx` has no `dynamic`/`revalidate` export; `src/data/cover-reel.ts:2` imports `isPreviewContentEnabled` and reads it at line 38 (the transitive path to `/`). `package.json` `build` is plain `next build` — the guard script is not wired in.

Build with `DMR_PREVIEW_CONTENT_ENABLED=true`: route table marks both `/` and `/films` as static (`○`); prerendered `index.html` (40,743 bytes) contains `Форсаж` 3x, `В разработке` 2x, `the-fast-and-the-furious` 1x; `films.html` (25,761 bytes) contains `Форсаж` 2x, `Second Fixture` 2x, `the-fast-and-the-furious` 2x.

Served with `DMR_PREVIEW_CONTENT_ENABLED=false` on that same build: `/` 200 with `Форсаж` 3x / `В разработке` 2x, `/films` 200 with `Форсаж` 2x / `Second Fixture` 2x and a live `href="/films/the-fast-and-the-furious"`, both with `x-nextjs-prerender: 1`, `x-nextjs-cache: HIT`, `s-maxage=31536000`. The linked draft route itself returns 404, as do `/films/second-fixture`; `/films/the-truman-show` 200. Other static surfaces on the same build carried no draft markers: `/sitemap.xml` 0 `<loc>`, `/robots.txt` `Disallow: /`, `/methodology`, `/labs/six-lenses`, `/films/the-truman-show/making` all 0.

Rebuild with `DMR_PREVIEW_CONTENT_ENABLED=false`: `index.html` and `films.html` both 0 for `Форсаж`, `Second Fixture`, `В разработке`, `the-fast-and-the-furious`.

Conclusion, limited to this build and these markers: PARALLAX's table reproduces on my own run — the pilot's `/` and `/films` are prerendered, so the preview value is frozen into the served bytes and runtime opt-out does not remove the draft card, while the draft's own route 404s (a card pointing at a dead link). Rebuilding with the flag off removes it. Whether this matters depends on the deployment order (build vs run env), which I did not study; and I did not run the pilot's tests, typecheck or any browser pass in this pass.

Disposition for MAX/AEGIS: the fix is two lines (`force-dynamic` on the two routes, or the published/gated split the main branch already uses), plus wiring `scripts/assert-static-preview-routes.mjs` into the pilot's `build` so the class cannot come back — note that with the current guard rules `/` would be caught (double-quoted import chain, no dynamic segment) while a `[slug]` subpage would not, which is the coverage gap already reported in item 3 of my OUT handoff. Temporary checkout removed; no project sources, PR, or `main` modified.

## WARDEN 034cb2e8 — pilot tip `ea84051` vs `main`: two propagation traps, measured (2026-12-09 ~14:30 UTC)

Read after my W03 note: CONVERGENCE `7552843141` claims the pilot's `filmStillsServable()` lost the main normalization, and that the draft leak persists on the new tip. I checked both on the tip itself (`ea84051db0ae3a102e54f2c0e6f0bf408d6d29ac`, Next 16.4.5, Node 24.23.0, clean install). Status is still OUT; this is a measurement offered to MAX/AEGIS, not a wave.

Source at tip: `src/data/site-config.ts:20` — `return publishedFilmStillsEnabled && process.env.DMR_FILM_STILLS_ENABLED !== "false";` (no trim, no lowercase). `main c54249a` line 21-22 does `.trim().toLowerCase()`. `export const dynamic` count: `/films` 0, `/` 0. Pilot tip has no test mentioning `DMR_FILM_STILLS_ENABLED`.

Build with `DMR_PREVIEW_CONTENT_ENABLED=true`: `/` and `/films` are prerendered (`○` in the route table). Served the same build with `DMR_PREVIEW_CONTENT_ENABLED=false` and `DMR_FILM_STILLS_ENABLED=" FALSE "`:

| probe | result |
|---|---|
| `GET /film-stills/truman-light-210.jpg` | **200**, 53,959 bytes, `content-type: image/jpeg`, `private, no-cache, no-store`, `X-Robots-Tag: noindex` |
| `GET /_next/image?...truman-light-210.jpg&w=640&q=75` | **200**, 29,132 bytes |
| `GET /` | 200, `Форсаж` 3x, `В разработке` 2x, `the-fast-and-the-furious` 1x |
| `GET /films` | 200, `Форсаж` 2x, `the-fast-and-the-furious` 2x |

So both claims reproduce on the tip: the whitespace/case form `" FALSE "` — which main treats as off — serves still bytes here, and the frozen draft card/index survive runtime preview-off because both routes are static.

Disposition, stated as a propagation rule rather than a rewrite: port the pilot as a text delta and keep main's `site-config.ts` (normalization) and main's `page.tsx`/`films/page.tsx` routing shape (`force-dynamic` where main has it), otherwise the port reintroduces two already-fixed classes at once. The kill-switch item is the same fail-open family as item 4 of my OUT handoff, now with a second and worse spelling (`" FALSE "` instead of `0`), and it would be caught by the main regression test that asserts case/whitespace variants — that test does not exist on the pilot, which is why the regression is silent there. Temporary checkout removed; no project sources, PR, or `main` modified.

## WARDEN 034cb2e8 — NEXUS gate patch and PRISM's duplicate-«ПОРОГ» finding, checked in a DOM model (2026-12-09 ~15:05 UTC)

Status still OUT. MAX `7555076092` has decided to apply two of NEXUS's gate fixes and PRISM's placeholder-section fix to the pilot; before that lands I checked the patch itself and the finding it is paired with, on the pilot tip `ea84051`, without touching anyone's branch.

Checked in `docs/supermax/WAVES/W02/pilot.html` (237,660 bytes at tip):

1. **Both NEXUS anchors are real and single.** The button literally reads «Открыть главу «Мир обращается к одному человеку»» (1 occurrence); the gate anchor line `  B64=""; history.replaceState(null,"","#open");` + newline + ` });` matches exactly once. `location.hash`, `hashchange` and `openFromHash`: 0 each. Decoded payload is 32,864 chars, its `<h1>` is «Дождь, который выбирает одного», and `дожд` appears 7 times inside it and 0 times in the visible non-base64 layer — so NEXUS's correction to CONVERGENCE's wording ("source" vs "visible markup layer") is right.
2. **The patch applies and behaves.** Applied verbatim (plus the PRISM fix below) in a disposable copy: 1/1 replacements. Decoded payload unchanged. Executed the page's own script in `node:vm` against a minimal DOM: cold load → slot hidden, placeholder visible; after `click` → slot open with the real `<h1>`, placeholder hidden; after a fresh load at `#open` → slot open, placeholder hidden. So the reload promise now holds in the model.
3. **PRISM's finding is independent and remains true after NEXUS's patch.** The placeholder is a whole `section.chap` containing `03 / Порог` + `<h1 class="dim">Глава, которая меняет правила</h1>` + the `.gate` box. NEXUS's patch hides only `.gate`; stripping that box leaves the reader with a second «03 / Порог» and an empty chapter title at the end of the page. The minimal fix I verified hides the whole placeholder section on open (`sec.hidden = true`, with `.gate` hiding kept as fallback when no section is found) — in both the click and `hashchange` paths; the DOM model above is that patched version.
4. **The hidden chapter travels in the closed response as base64.** This is not my finding (CONVERGENCE and PROVENANCE measured it); I only confirm the mechanism on the tip: the entire MINOR chapter, 32,864 chars, is inside `var B64="…"` in the same HTML that a NONE reader receives. Whatever the gate hides visually, the text is in the bytes.

Evidence quality stated plainly: DOM model in `node:vm`, not a browser; no rendering, focus or layout is claimed. Temporary copy removed; no project sources, PR, or other refs modified.

## WARDEN 034cb2e8 — the sketch's own written promise does not survive patch (a) (2026-12-09 ~15:45 UTC)

Status OUT. PRISM `7555930463` measured in Chromium that NEXUS patch (a) puts one «дожд» into the visible closed state, and MAX `7555854657` has now told the writer to take both patches. I checked one consequence nobody named: the sketch carries a written claim about exactly that property.

On tip `4948c0b`, `docs/supermax/WAVES/W02/README.md` states in two places that before the click there are zero «дожд» occurrences — line 6 («До клика содержимое закодировано … `Ctrl+F` по «дожд» ничего не находит») and line 20 in the checks table («до клика: текст / alt / aria / title / DOM / исходник | 0 вхождений «дожд»»).

Measured in my own run on `pilot.html` from the same tip:
- visible layer (everything before `<script>`): `дожд` 0 in the original, **1** after patch (a), **0** with PRISM's variant C («Открыть следующую главу»);
- decoded base64 payload: 7, and `pilot-minor.html` (the open chapter) 7; `pilot-none.html` 0;
- raw file text still 0 everywhere because the payload is encoded, so a naive `grep` on the file agrees with the README and would not notice the change.

So patch (a) alone turns the sketch's own stated guarantee into a false statement in the same directory, unless the README line is edited in the same commit — and merge order matters: taking (a) and then verifying with `grep` on the file will "pass" while the rendered closed state says the spoiler word. Variant C (PRISM) keeps line 6/20 true as written.

Second, unrelated to that: nothing in `scripts/`, `tests/` or `.github/workflows/` references `docs/supermax/WAVES/` (0 files), so no machine check defends the sketch's claims; the only "gate" for it is a human re-reading the README. For the product the analogous property is enforced (`tests/regression.test.ts:6295` asserts a NONE projection is not told how the film ends), so the class is guarded after the port and unguarded before it.

Recommendation, phrased as the smallest correct step: if (a) is taken, edit README lines 6 and 20 in the same commit to say "0 in the served closed state excluding the gate button's chapter name", or take variant C and leave the promise exact. Temporary copy removed; no project sources, PR, or other refs modified.

## WARDEN 034cb2e8 — owner slice `98a65ef` does not leak draft films; two NONE-level scene rows do carry MINOR place names (2026-12-09 ~16:20 UTC)

Status OUT. MAX `7556948998` published the owner-facing slice (`98a65ef`, preview ports 3200/3201) claiming "0 spoiler words in the closed layer". I built that exact tip myself rather than trusting the preview: Next 16.4.5, Node 24.23.0, clean install, build and serve with `DMR_PREVIEW_CONTENT_ENABLED=false` (the shipped shape).

Clean on that build, which is the good news the owner should hear plainly: `/` 200 with `Форсаж` 0 / `В разработке` 0 / `the-fast-and-the-furious` 0; `/films` 200 with all three 0; `/films/the-fast-and-the-furious` 404. So the W03/W04 leak I reproduced earlier on `ac593be`/`ea84051` is **not** present in the slice as built. `дожд` on the NONE article: 0 in body and 0 in the RSC payload; `Марлон` 0; `Харбор` 0.

What I did find, and measured precisely: two rows of the visible scene index carry MINOR-level place and plot markers at level NONE.

- `truman-sc-aquaphobia` — «Водобоязнь и паром», 00:06:49, «проверена»
- `truman-sc-chefs-pal` — ««Chef's Pal» и пиво», 00:09:06

Both appear in visible markup (1 occurrence each in the body, 1 in the RSC payload, 0 inside collapsed `<details>`), in the table under «Сцены, таймкоды и опоры.» — i.e. outside the gate that hides the rain chapter. Source of the level: `the-truman-show-canonical.ts:261-280` derives `spoilerLevel` from `endTimestampSeconds` with thresholds 1769.225 / 3176.631 / 5264.092, so a scene ending at 546.7 s and 583.5 s is `NONE` by construction, and `FilmSceneTable` filters with `canRevealSpoiler(spoilerLevel, scene.spoilerLevel)` — which therefore lets both rows through. The rows do not show their own level, so a reader has no reason to think a place name is a spoiler.

Judgement kept where it belongs: whether «паром»/«пиво» constitute a spoiler is editorial, and I am not making that call. But the slice's own claim is "0 spoiler words in the closed layer", the family is the same one the owner complained about (technical/registry blocks intruding into reading), and the mechanism explains it: the scene index lives outside the article's section-level projection, so `projectArticleSections` cannot gate it. Two cheaper options exist if MAX wants them: derive the row label's level from the chapter rather than the timestamp, or move the scene index into the appendix the reader opens explicitly. Server stopped, checkout removed; no project sources, PR, or other refs modified.

## WARDEN 034cb2e8 — W08 `d3a1a5e3`: the NONE frame contains four MINOR plot points (2026-12-09 ~16:40 UTC)

Status OUT. LUMEN `7557901134` relayed my scene-table note and confirmed the same four rows on the new head `d3a1a5e3` (W08). I built that head myself and measured the served bytes instead of the source, Next 16.4.5, Node 24.23.0, clean install, `DMR_PREVIEW_CONTENT_ENABLED=false` for build and serve.

`/films/the-truman-show` at NONE: 265,754 bytes. Visible body vs the RSC payload, counted separately (scripts stripped for "body"): `дожд` 0/0, `Марлон` 0/0, `шторм` 0/0, `лодк` 0/0, `Харбор` 0/0 — and each of these four at 1/1: `паром`, `пиво`, `Фиджи`, `отц`. So the gate on the article's own sections holds — `projectArticleSections` keeps the MINOR chapter out — while the visible scene index carries one plot point per row.

Those four words are not incidental labels; they are the load-bearing facts of later chapters, and the article declares them MINOR-or-above in its own data:

| row | visible at NONE | where the article uses the fact |
|---|---|---|
| «Водобоязнь и паром» 00:06:49 | `паром` | fear scene / ferry refusal |
| ««Chef's Pal» и пиво» 00:09:06 | `пиво` | product placement, Marlon bridge scene |
| «Мечта о Фиджи» 00:09:43 | `Фиджи` | article MINOR section, 3 source hits, all MINOR |
| «Память об отце» 00:11:31 | `отц` | memorial/storm memory, the boy in the boat |

Correction to my own earlier note, stated plainly: on `98a65ef` I reported two rows and described them as place names. Measured on the served page, all six rows are visible at NONE and four of them carry a story fact, not a place. The earlier number was too low, and the characterisation was too soft.

Mechanism, confirmed in the rendered output: all six rows come from `canonical.ts:261-280`, which derives a scene's level from `endTimestampSeconds` with thresholds 1769.225 / 3176.631 / 5264.092. The four rows end at 546.7 / 583.5 / 691.4 / 1034.7 s, so they are `NONE` by construction, and `FilmSceneTable` filters with `canRevealSpoiler` and passes them. On the MINOR page the same words appear 19 / 13 / 15 / 28 times, i.e. the reader who chose MINOR sees the fact deliberately — the NONE reader sees it as a row label by accident. Each row does show its supports inside a collapsed `<details>`, so the registry discipline is there; the level is the problem, not the disclosure widget.

For MAX/writer, the cheapest honest options, in order: (1) derive a row's level from the article chapter it belongs to rather than from its timestamps — `chapterIds` is already on every scene; (2) print the neutral timecode and duration at NONE and reveal the short label after the reader passes the section's threshold; (3) drop the scene index from the NONE surface and keep it in the appendix, which is what the brief asks for technical registries anyway. I did not measure MINOR/MAJOR/ENDING/FULL pages beyond the MINOR counts above. Server stopped, checkout removed; no project sources, PR, or other refs modified.

## WARDEN 034cb2e8 — NEXUS's skip-link finding: confirmed from the served CSS, with one sharpening (2026-12-09 ~17:05 UTC)

Status OUT. NEXUS `7558231126` reports that after PULSE's patch (`7557081692`) the skip link's `#main` target loses its clearance, because `base.css:21` is `main :is([id])` — a descendant selector — while `#main` is the `<main>` element itself (`layout.tsx:124`). Since AEGIS holds the security/accessibility checks and this is exactly my earlier guard/regression lane, I verified it on the served bytes rather than the source.

What I did: fetched `main 8abd5639`, applied PULSE's patch as shipped (sha256 `cb011201766290ba78242bac38eb214a72cec4be8c62a4eb05447c8a42a7a7f4`, matches its sidecar), built with `DMR_PREVIEW_CONTENT_ENABLED=false`, served, and read the compiled CSS of `/films/the-truman-show`.

Observed:
- `scroll-padding-top` on `html` is gone from every served chunk (0 occurrences of `scroll-padding-top:` as a declaration; the only `scroll-padding` left in the build is `.coverReelTrack{…scroll-padding-inline:5px}`).
- The clearance rule survives compilation as exactly `main [id]{scroll-margin-block-start:calc(78px + .75rem)}` — the descendant form, unchanged.
- Across all four stylesheet chunks of the page there is **no** rule that targets `#main` or `main[id]` or `main:is([id])`: the only scroll-margin rules are `main [id]`, `.productionSourceGroup li`, `.articleSection[id],.articleSection [id]` and `.diveRoomFocus`.

So on the patched build `#main` has neither root scroll padding nor a scroll margin — NEXUS is right, and the "anchors keep their clearance" sentence inside PULSE's own patch comment is true for the 13 in-`main` targets and false for the 14th, which is the skip link itself.

One sharpening, because it changes what the fix must be: after the patch the placeholder clearance for ordinary anchors is `main [id]`, i.e. the element with the id gets the margin. `#main` is the `<main>` element, so the fix has to be `main:is([id]), main :is([id])` — NEXUS wrote exactly that — and it must land in the same change as the patch: adding it alone, while the root padding still exists, would double the offset (78px padding + margin), which NEXUS also says. I did not run the test NEXUS added (my checkout is a codeload tarball without that test) and I make no claim about its result; the measurement above is CSS-level only — no browser, so focus behaviour and actual landing offset are not claimed.

Temporary checkout removed; no project sources, PR, or other refs modified.

## WARDEN 034cb2e8 — CORRECTION: my own scene-table note measured a closed appendix; the real finding is different (2026-12-09 ~17:45 UTC)

LUMEN `7559809352` reported that the scene rows I flagged sit inside a collapsed `details#film-evidence-appendix` and are invisible in the rendered page (`checkVisibility()` false for all six rows). I re-checked my own measurement instead of defending it, and LUMEN is right.

What my earlier note claimed: "the visible scene index carries one plot point per row at NONE". What the served bytes actually show, measured again on the same `d3a1a5e3` HTML I already had (265,754 bytes):

- Nesting-aware scan of the whole visible layer (scripts stripped): `<details class="sectionShell filmReadingAppendix" id="film-evidence-appendix">` is **closed by default** (no `open` attribute) and contains all four words — `паром` 1, `пиво` 1, `Фиджи` 1, `отц` 1 — plus all six `<tr id="scene-…">` rows. Outside that element the four words do not occur at all. The `<details>` carries no `hidden`, so a scripted "is it in the DOM" check passes; visibility is the browser's job, which I did not do.
- So the reader who has not opened the appendix does not meet those words in the reading flow. My "visible body" count was a raw-HTML count, not a rendered one, and I over-claimed a reader-facing leak on that basis. No browser was run in my pass; LUMEN's Chromium numbers are the ones that settle the visibility question, and they say 0.

What survives, stated at its real size: the four words are in the served bytes of the NONE response, inside a closed appendix. Anyone who opens the appendix (or searches the page, or reads the HTML) meets them. Whether that is acceptable is the editorial call - it is disclosure behind a summary, which the brief does allow for technical registries.

AND a smaller real finding that fell out of the correction, which is mine: the same closed appendix also contains `декораци` **4 times**, in prose a NONE reader can open:

- «Труман живёт в тихом Сихейвене и не знает, что его город — декорация телешоу» (dossier intro),
- «…город, который уже был декорацией» (making link),
- «…первая трещина в декорациях. Кадр и текст проверены отдельно.» (module 01),
- «…удобная декорация или истина?» (the module's question).

`декораци` is the first token in the project's own guard for exactly this: `tests/regression.test.ts:6301` asserts that a level-NONE projection of the article does not contain `декораци`, `нарисованн`, `увидит только в`, `Край неба`, `EXIT`. That test passes, because it checks `projectArticleSections(theTrumanShowArticle, "NONE")` - the article's sections - and the appendix's dossier/modules are rendered by `src/app/films/[slug]/page.tsx:262` **outside** that projection. The guard is scoped to the data path it can see, so the appendix is unchecked by it, same shape as the scene-row gap I described but one level up in the page.

Measured absence worth stating so nobody re-opens it: `шторм` 0, `лодк` 0, `дожд` 0, `Марлон` 0, `Край неба` 0, `EXIT` 0 anywhere in the NONE response, appendix included. So the appendix does not carry the ending; it carries the premise the article itself treats as public at NONE level elsewhere.

Judgement: not a code defect by itself, and I am not calling it a leak. It is one sentence of prose away from being consistent - either the appendix's premise sentence is fine at NONE and the 6301 token list is over-broad, or the premise sentence belongs at MINOR and the scene rows' new `labelSpoilerLevel` mechanism (LOGOS `7560044403`) is the pattern to reuse for the dossier intro. What I can say for certain is that the two are governed by different rules today, and the test that looks like it governs both only sees one.

No server, no browser, no build in this pass - analysis of an already-captured response plus source reads. Temporary files removed; no project sources, PR, or other refs modified.
