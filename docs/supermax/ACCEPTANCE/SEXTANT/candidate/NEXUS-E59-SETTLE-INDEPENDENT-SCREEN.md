# SEXTANT · NEXUS e59 native-settle budget independent screen

## Identity and scope

Exact NEXUS #172 `e59c2c1fa953338fbac152f8fa074b1c8753c78e`, previous `ac6628f3c403e25f33bfd044093db6b0867dbc9e`, exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`. Commit `5bd0911` adds a race-based deadline and diagnostic evidence to `waitForStableNativeTarget`, plus four tests; a subsequent docs commit makes no code change. Scoped previous→new patch for `scripts/lib/native-safari.mjs` and `tests/native-safari-settle-budget.test.mjs` applies to exact #160 scratch, SHA-256 `d6b72489cf0f9d157ea6ed455a3d8be134ffa6cb5b4b688e7e2838696526f045`; the two patched files match full NEXUS exactly. **Package.json test registration is outside this scoped patch**. Focused Node24 runs: author's new suite 4/4; authored suite + style-contract 108/108 exact NEXUS and 108/108 target+patch. No full-suite or integration claim. [Raw results, exact patch, mutation, logs](../baseline/nexus-e59-settle/).

## Independent A/B and negative controls

`harness/probes/nexus-e59-settle-independent.mjs` imports the real helper in all four archives (#160, old NEXUS, exact new NEXUS, #160+patch). Node 24.23/Linux. One deterministic run per configuration; cases use local fake readings/loopback HTTP, not SafariDriver, WebKit, actual device, or measured CI timing. Custom small timeouts make the order visible.

| Control | #160 / old NEXUS | new NEXUS / target+patch |
|---|---|---|
| Three identical async ready results; virtual clock advances 30ms each, budget 75ms | accepts third at virtual 90ms | also accepts third at 90ms |
| Third read returns an already-resolved promise only after synchronously blocking ~130ms, budget 80ms | accepts ~130ms | also accepts ~130ms |
| Third read returns promptly, asynchronous callback starts after 10ms then blocks ~130ms before resolving, budget 80ms | accepts ~141ms | also accepts ~141–145ms |
| Third read is ordinary nonblocking 160ms timer, budget 70ms | accepts ~161ms | rejects ~71ms with two prior observations and one expired read |
| Real loopback `fetch` takes 260ms, budget 90ms | returns failure ~284/314ms after fetch completed | returns failure ~96/99ms with `expiredReads=1`; original fetch still pending; independent follow-up diagnostic request sees 1 pending read, then it completes |
| Immediate read rejection | fails without structured target diagnostics | fails with `lastReadError` diagnostics |

The positive nonblocking timer control demonstrates a real improvement in the intended slow-read situation. A promise race is not sufficient to ensure a late sample is rejected if event-loop work delays the timer: a microtask from the resolved response can run before an overdue timer, and code never checks the deadline again before accepting `stable >= 2`. The helper did accept three identical ready results in the two deliberately blocked cases, not an unready target. **Late-third acceptance is pre-existing on #160 and ac6628f**, not a new regression; the new fix is incomplete for this edge. The virtual-clock case is also a deterministic ordering witness, not a timing observation about macOS. A scratch mutation adding a post-read deadline guard makes independent virtual and asynchronously blocked oracles reject instead of accept; all four authored tests still pass on that mutation, illustrating that the authored suite does not distinguish the late-third boundary. The scratch mutation is a sensitivity control, not a reviewed fix; complete behavior and test-suite compatibility were not established.

The loopback control shows `Promise.race` stops **waiting**, not the underlying request. The real Safari client separately uses `AbortSignal.timeout(60000)` for `/execute/sync`, while settle defaults to 45000ms; caller catch can later issue diagnostic WebDriver calls. The experiment confirms uncancelled work and a possible overlap on a synthetic HTTP service, not actual SafariDriver concurrency, queuing, cancellation or failure cause. Avoid calling this an aborted request or claiming the 45s deadline terminates it. In an otherwise empty child event loop, both old and new helpers exit Node 24 status 13 for unsettled top-level await instead of emitting a caught helper error; the new timer is `ref:false`. This isolated lifecycle case does not establish a failure in the real audit, which has active process/network handles.

## Boundaries and reproduction

The helper's default 45s deadline and native fetch's separate 60s timeout are source observations, not measured runtime. NEXUS prior exact CI `ac6628f` failed with SafariDriver timeout and before its independent fresh-device fallback; neither synthetic outcome establishes that run's cause or proves this new SHA's CI. Head `e59c2c1` native/WebKit/app-shell checks were QUEUED at readback. #160 stays HOLD with WebKit/native FAILURE, #166/#167 OPEN. No physical device, actual Safari, VoiceOver, CI rerun, gate weakening, product changes, merge or deploy.

To reproduce archive the exact four refs, apply the retained scoped patch and run the two harness files with Node 24, `REPO_ROOT`, `OUTPUT_FILE` and `EXPECT_NEW=yes|no`; for sensitivity copy new helper into scratch, apply the retained one-line mutation and run `nexus-e59-deadline-oracle.mjs` with `EXPECT_LATE=reject` versus unmutated `accept`. Previous first probe incorrectly expected old no-handle process to time out; observed old also exits status 13, corrected and reran all four. Output times are illustrative, not performance guarantees.
