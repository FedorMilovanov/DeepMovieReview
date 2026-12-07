# SEXTANT · NEXUS 7fb readiness reorder and budget guard

## Scope

#160 remains `34daf42a174e0e5bccaf9e90be41262a026207b6`; NEXUS #172 tested HEAD `7fb74eb05d8276465b988b075ca44d035a872e60`, previous `36d9006da5c02f66fbe972bd86633a90e81f7a85`. The new commit moves the readiness wait before FULL/NONE baselines, changes its per-request timeout 5,000→500 ms, and adds source/budget and helper tests. It is a response to [our actual-caller ordering witness](NEXUS-29C-NATIVE-READINESS-ORDER.md). Native iOS, WebKit and app-shell jobs for this new SHA were queued at readback; no product/CI/native pass is asserted.

A **single-file** diff of `scripts/lib/ios-xctest-gesture.mjs` from exact #160 to NEXUS checks and applies to a clean #160 archive; the resulting file is byte-identical to NEXUS HEAD. [Exact patch](../baseline/nexus-7fb-readiness/scoped-native.patch) SHA256 `a624216a439a08d17d48fc1f665b85a5df534aff2852a353ce61f2dfa5103a25`. This is not all NEXUS differences or proof of compatibility for subsequent native stages: the test intentionally stops before Apple tools. Node 24.23.0, with only locked `@xmldom/xmldom@0.9.12` installed, Linux, synthetic loopback HTTP. Exact NEXUS's `tests/ci-ios-budget.test.mjs` and `tests/ios-native-readiness-order.test.mjs` pass **7/7**. No full npm test/build or Safari/XCTest.

## Actual caller, delayed start and failure controls

The unchanged prior [actual-caller probe](../harness/probes/nexus-native-readiness-order.mjs) calls `runNativeGestureXCTest` on four scratch archives: #160, previous full NEXUS `36d9006`, new full NEXUS `7fb74eb`, and #160 plus the single-file patch. One controlled trial per root, not a frequency estimate. The server binds 800 ms after the call starts; synthetic FULL/NONE article HTML is valid, and route-marker endpoints deliberately return 503, so no `xcrun` or XCTest executes.

| Scenario | #160 and previous NEXUS | New NEXUS and patched #160 |
|---|---|---|
| server starts 800 ms later | both article requests fail first; no `/` probe | probes `/` until up, then fetches both article baselines and reaches deliberate route-marker 503 |
| root/article available, marker 503 | fail closed at marker | fail closed at marker |
| root 200, article 503 | fail closed at article, before any barrier | root first, then article fails closed |
| standalone barrier gets three 503s | #160 has no barrier; previous rejects | both reject and preserve 503 cause |

This confirms the previously reported caller-order defect is **fixed in the tested synthetic timing** and that the selected negative controls still fail; it does not show a native scenario passing or prove the real CI timeout cause. Root 200 is not proof of route readiness or of process ownership. Full request paths and results are [here](../baseline/nexus-7fb-readiness/).

The newly added authored delayed-server tests call the helpers directly, while the separate caller-order guard searches source text. As a **scratch-only mutation**, we changed the real call to `if (false) await waitForNativeServer(...)`: the authored source-order test still **passes**, but our actual-caller delayed-server probe again fails on the first two article requests with no root probe. This does not claim the current code skips the barrier; it shows the source guard cannot prove execution. Add an actual-caller delayed-start regression test alongside the helper tests, with an intentional 503 stop before native tools and a mutation that disables/reorders the barrier.

## The 500 ms decision: observable trade-off, not a measured production defect

Independent [loopback latency probe](../harness/probes/nexus-readiness-latency.mjs), actual `fetch` and actual helper defaults, deliberately **only two attempts** and no pause to keep the test short. A fast 25 ms 200 response is accepted by previous, current and patched helpers. A server which returns a valid root 200 after 700 ms is accepted by the previous 5 s default; current and patched helpers abort both 500 ms attempts and reject. This shows a slow-but-responsive server is not necessarily hung; if every one of the real 40 probes exceeds 500 ms, the current barrier will eventually fail. We did **not** measure Next.js/macOS root latency, establish this condition in CI, or conclude that increasing the limit is automatically safe. Its overall job budget and measured cold/load distribution need evaluation alongside correctness. AbortSignal bounds actual fetch when it honours cancellation; the 40×(500+250) ≈30 s number is a component budget, not a proven whole-job deadline.

## Independent finding: the existing budget guard is blind to common timeouts

This budget test and 75-minute job policy were introduced in NEXUS `5f70795`, before `7fb74eb`; the new commit adds two tests but does **not** cause the unit/boot accounting error. `worstCaseSeconds` converts `timeout: N` literals from milliseconds to seconds and **then** filters for values ≥1000. In exact `7fb74eb`, all 16 matched audit literals are 10–120 seconds, so `other=0`, including the real 45 s screenshot limit. It reads the isolated `bootstatus` 480 s and checks equality with the primary 480 s but does not add the isolated boot to `perAttempt`; the separately tested 30 s readiness bound is also not added to the computed job total. The test therefore reports `480+660+5+0=1,145 s/attempt`, 54 minutes including its 900 s overhead, versus a 75-minute cap. The workflow comment describes **two** 480 s boots per attempt. Merely summing every literal is not a valid fix: paths can be mutually exclusive, repeated or in helper files, and actual end-to-end budgeting must model the reachable lifecycle.

Executed the author's real `cap covers its own retry path` test in clean archives with independent scratch-only mutations:

- Unmodified: **PASS**, derived screenshot timeout 45,000 ms, `other=0`.
- Increase that same screenshot timeout to **999,000 ms**: **PASS**, derived `other=0`, still calculated 54 minutes. The guard is blind to this material bound increase.
- Positive sensitivity control: increase XCUITest limit from 660,000 to 1,800,000 ms: **FAIL**, reports 92 minutes > 75. Thus the test was actually run and can catch a bound it reads.

Mutation artifacts, three raw logs and [inventory probe](../harness/probes/nexus-ios-budget-inventory.mjs) retained. These are hypothetical modified-source controls, not a real CI duration or proof that a particular reachable path necessarily exceeds 75 minutes. They disprove the claim that this guard accounts for all the named timeout classes or automatically detects every such increase. Reconcile units, add explicit isolated lifecycle/readiness/route budgets, and test reachable paths with positive/negative mutations; keep caps and all actual failure gates intact.

## Limits

The initial setup tried a stale Node executable path before finding the installed `node/bin/node`; only corrected runs count. Synthetic HTTP delays, mutated source and archives are not observations of a real simulator. No physical device, native gestures, WebKit, browser product UI, complete test suite, CI rerun, merge or deploy. #166/#167 remain OPEN; #160 HOLD. Preserve #165's strict alpha=255 invariant separately; the unscoped NEXUS branch still has an unrelated alpha≥254 relaxation and is not accepted wholesale.
