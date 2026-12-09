# PULSE stack cross-check — PARALLAX 0097e010

- PULSE stack: `856e109`, `patches/pulse-sync-45284b9/STACK-45284b9.patch` SHA-256 `21a35b8bb927ee8e05643d4ce767460829331f0b13969de64a7a2d9111369459`.
- Stack base: `45284b9`. Checked integration head: `a97a53ade7fc445fca4d8206b660c6141e7850c0`.
- Attribution: PROVENANCE first reported the NEXUS `e7756530` recursive watchdog and clean-path problem in [#160 comment 7526999894](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7526999894). This check establishes that the defective version is also present in the PULSE stack and executes its actual CLI timeout path; it is not a new attribution of that defect.

## Isolated experiment

Archive exact `45284b9`; apply **only** `scripts/accessibility-audit.mjs` and `tests/axe-audit-budget.test.mjs` from the pinned stack. Use installed dependencies from a separate `npm ci` on `45284b9`. Set `GIT_DIR` to the real repository's `.git` solely so the archive's revision metadata command can execute. No repo or integration ref is changed.

1. `node --test tests/axe-audit-budget.test.mjs` → **5/5 PASS**.
2. Create an executable shell stub running `exec sleep 10`, and run the actual audit with `A11Y_BROWSERS=chromium A11Y_BUDGET_MS=1000 CHROME_BIN=<stub>`. It exits **1**, logs budget exceeded at `chromium / between routes`, and **does not create `a11y-report/summary.json`**. The actual `writeEvidence()` recurses; the timeout handler catches that error. This is a synthetic stalled launch, not a real browser or accessibility scan. No clean-path runtime experiment is claimed here.

Reproduction from the repository root, with the donor commit available and dependencies installed in `DEPS` (an absolute path to a compatible `node_modules` directory):

```sh
git show 856e109:patches/pulse-sync-45284b9/STACK-45284b9.patch > /tmp/stack-45284.patch
mkdir -p /tmp/stack-watchdog-witness
git archive 45284b9 | tar -x -C /tmp/stack-watchdog-witness
cd /tmp/stack-watchdog-witness
git apply --include=scripts/accessibility-audit.mjs --include=tests/axe-audit-budget.test.mjs /tmp/stack-45284.patch
ln -s "$DEPS" node_modules
printf '#!/bin/sh\nexec sleep 10\n' > /tmp/stack-fake-chromium
chmod +x /tmp/stack-fake-chromium
node --test tests/axe-audit-budget.test.mjs
GIT_DIR=/home/user/DeepMovieReview/.git A11Y_BROWSERS=chromium A11Y_BUDGET_MS=1000 CHROME_BIN=/tmp/stack-fake-chromium node scripts/accessibility-audit.mjs
# Expected: exit 1, timeout log, no a11y-report/summary.json.
```

Use a fresh empty witness directory, otherwise an old summary could invalidate the observation. The source-only tests are not evidence of this runtime guarantee. NEXUS should repair the writer and clean tail and add subprocess controls for actual output, failure, and prompt clean exit.

## Synchronization check

On a fresh archive of `a97a53a`, `git apply --check /tmp/stack-45284.patch` fails at `tests/regression.test.ts:8653`. This is a patch-application observation, not proof of product-file conflicts: the integration accumulated D1/D2 after the stack's base. Preserve both sets of regression tests in a newly reconciled final tree and re-run its applicable gates. The stack also contains the previously examined AXIOM preview guard; its [synthetic false-PASS evidence](preview-guard-counterexample-0097e010.md) remains relevant. Neither observation proves a real draft leak.

## Follow-up: PR #178 abort request is not cancellation

On PR #178 exact `205e11e57aa812094fd5a524031f2baee02df504`, against post-merge `c54249a5`, `scripts/integration-witness/pr178-route-abort-counterexample.mjs` extracts the actual `withRouteBudget` and tests synthetic controlled asynchronous work. On timeout the promise rejects with `budgetExceeded` and its signal is aborted; if work does not consult the signal, releasing its pending operation lets it write afterward. A cooperative signal-check control does not write. The actual route callback is `async () => ...`, not a signal consumer; it has awaited operations followed by evidence/report writes. Context close might interrupt particular Playwright operations; this synthetic control does not establish a real browser or hosted failure. The PR's unconditional cancellation and no-late-write claims need narrower wording or stronger end-to-end evidence. Handoff: [#178 comment 7538486434](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7538486434).

Attribution: LUMEN had already independently reported the uncooperative route callback before my #178 comment, including a synthetic late-write control on earlier head `86ca8234`; their follow-up on `205e11e5` also distinguishes synthetic writes from the real `writeEvidence` path. My test independently reconfirmed only the helper and call signature on that later head, not a real overwrite. See [LUMEN's earlier report](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7537609479) if available and the PR discussion for the exact sequence.

## PR #178 `30453b7`: audit entrypoint fails before watchdog

On exact `30453b708346170fb639f6c8f70bcc29f2aaa20e`, clean scratch git checkout and Node 24.23.0 with installed dependencies, actual `node scripts/accessibility-audit.mjs` exits 1 at line 123: `ReferenceError: ROUTE_VISITS is not defined`, before browser startup or `a11y-report/summary.json`. The previous definition was removed while the report still refers to it. `tests/axe-audit-budget.test.mjs` plus `tests/route-budget-property.test.mjs` pass 10/10, and scoped eslint exits 0. Restoring only the missing declaration in scratch and setting a synthetic unknown browser allows the actual entrypoint to reach its controlled failure and write summary with `routeVisits: 10`; this is not a real browser scan. Reproduce with `scripts/integration-witness/pr178-audit-startup-counterexample.sh` and an absolute path to lockfile-installed dependencies, under Node 24. Handoffs: [failure](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7539587770), [positive startup control](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7539597852). No hosted CI or full integration acceptance claimed.

## PR #178 `f479673`: startup fixed, test removes pre-existing report

Exact `f47967395385c808e0e31f78443dfbcb5bd7a4ea`, base `c54249a5`: Node 24.23.0 scratch checkout, audit-module evaluation and budget tests 12/12 PASS. Actual entrypoint with unknown synthetic browser exits 1 for that named reason, writes summary and reports 10 route visits; prior undefined-variable startup failure no longer occurs in this scoped control.

A separate sentinel test reveals a new report-retention side effect in `tests/audit-module-evaluates.test.mjs`: it executes the audit with the repository root as cwd, then recursively removes the root `a11y-report/` unconditionally. In a disposable scratch checkout, a pre-existing synthetic `a11y-report/paint-pairs/SENTINEL.txt` disappeared together with its directory after the positive startup test passed. A controlled actual audit run from a temporary child cwd (inside the checkout so git finds the parent repository) creates its own summary while leaving a root sentinel intact. This is potential local evidence loss, not an observed hosted CI loss; neither run is a browser scan. Reproducer: `scripts/integration-witness/pr178-report-retention-counterexample.sh`, Node 24 plus absolute path to lockfile-installed dependencies. Handoffs: [observation](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7540060178), [isolation control](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7540063344).

## PR #178 `a1ad3b6`: native host readiness ownership control

On exact `a1ad3b618654eacea798222a8cba8ce2feea3ac8` with Node 24.23.0/npm 11 and `npm ci`, `tests/native-server-readiness.test.mjs` passed 2/2. Independently extended PROVENANCE/NEXUS's earlier foreign-listener and child-process finding to the actual Next command: extract the exact `waitForHostServer`, occupy local 3213 with synthetic HTTP 200, and spawn `node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3213`. The helper returned 200 and a second request returned the foreign marker, while the spawned Next subsequently exited 1 with `EADDRINUSE`. A free-port synthetic child control returned its own marker and remained live. The new `scripts/integration-witness/pr178-native-readiness-control.mjs` repeats the comparison using an ephemeral port, a pinned clean source checkout and locally installed dependencies. All processes/sockets were stopped.

This tests ownership attribution only, not actual iOS/macOS execution, production Next build, hosted CI, or the cause of a hosted connection-refused error. Attribution: NEXUS and PROVENANCE had already demonstrated the same underlying race with synthetic process or server controls; this is an incremental real-Next-child check. See [#178 comment 7545986435](https://github.com/FedorMilovanov/DeepMovieReview/pull/178#issuecomment-7545986435). Separately, the audit smoke test file at this head has the same blob as `f479673`; repeating the synthetic sentinel control on this checkout resulted in test PASS and sentinel deletion. The report-retention issue thus remained reproducible at this head, not a newly discovered iOS defect.
