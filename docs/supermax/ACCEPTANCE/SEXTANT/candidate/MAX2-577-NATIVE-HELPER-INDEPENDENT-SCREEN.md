# SEXTANT cycle 69 — #157 native helper salvage screen

**Decision: do not transfer the #157 fresh-Simulator helper wholesale.** Its idempotent shutdown behavior is useful in a mock A/B, but the same delta introduces host-wide Simulator quit/fallback, swallows quit errors, and has additional timing/cleanup considerations. The exact #157 CI did **not** establish native iOS success. Preserve useful pieces only after the integration owner reviews ownership, budgets and actual native results; do not use the #157 alpha-254 contrast relaxation as a strict #165 PASS.

## Exact identity and scope

#160 BASE `34daf42a174e0e5bccaf9e90be41262a026207b6`; #157 head `577108c2418ad8088df4cb356b8bd130f9d48e6c`. Tested only the `scripts/lib/ios-fresh-simulator.mjs` diff from those heads: saved [`ios-fresh.patch`](../baseline/max2-577-native/ios-fresh.patch), SHA256 `beb888707580aa1bc8d45684fbfd81b92beac5e5dee5b4b8d3f1c0a067821af4`. It applies cleanly to a scratch copy of exact #160 and results byte-identical to #157's helper. This file-level applicability says nothing about the rest of #157, its dependencies, or a full integration. The accompanying `apple-toolchain.mjs` helper is identical between these two revisions.

The two [`harness/probes`](../harness/probes/) execute under Linux Node **22.22.3** with fully synthetic injected commands/virtual clock; no real `osascript`, `killall`, `xcrun`, Simulator or SafariDriver is executed. Results, commands and diagnostics are in [`baseline/max2-577-native/`](../baseline/max2-577-native/). They are not a macOS/native acceptance test. Distinct original/retry UUIDs in the probes are synthetic.

## Scoped helper: ownership, shutdown and cleanup

| Scenario | exact #160 helper | #157 helper after scoped diff |
|---|---|---|
| successful synthetic lifecycle | callback once, retry deleted; no app-wide quit | callback once, retry deleted; calls `osascript ... tell application "Simulator" to quit` both before and after callback |
| original shutdown throws `current state: Shutdown` | propagates, no retry created | catches matching error; callback once and retry deleted |
| original shutdown throws different error | propagates; no retry created | propagates; no retry created |
| both app-quit commands fail | no such quit commands | first attempts `osascript`, then `killall Simulator`, twice; both errors suppressed, callback returns success |
| warmup launch failure | callback not called, retry delete attempted, error propagated | same; additionally reports synthetic Booted state and preserves launch failure as cause |
| delete always fails | one attempt; error | three attempts; error; callback had run once |
| `ci: false` | rejected before any command | rejected before any command |

The #157 function's application quit and its fallback **do not specify a PID or UDID**, including cleanup after the retry. `ci: true` is a caller-supplied Boolean, not proof by the helper that it owns every Simulator application on the host. A successful mocked action after both quit mechanisms fail proves only **error suppression**, not that a real other Simulator remained running or that a real Mac was harmed. The unqualified process-name `killall` is not the old `killall -9`; nonetheless it is not an ownership-scoped action. Avoid treating the fresh helper as a minimal idempotency patch: isolate the useful shutdown handling and separately establish an owned lifecycle with explicit failure/diagnostics and cleanup policy. Delete retries are scoped to the returned distinct UDID and fail after three mocked failures; they do not themselves demonstrate cleanup on real macOS. The exercise does not verify Xcode's exit messages in every locale/state.

## Timing boundaries: diagnostic, not execution measurements

Using fake monotonic values with the actual `waitForStableNativeTarget` function from each head, three identical ready reads taking simulated 30 s each return success at **90 s** despite an explicit **75 s** timeout: the deadline is checked before each `await read()`, not before accepting its result. This behavior is already present in #160 (whose default is 45 s); #157 changes the default to 75 s, not the underlying deadline semantics. It is not a new #157 readiness false-positive: three matching samples really were returned in the mock. It means the option is not a strict end-to-end deadline, and an in-flight read can extend it. The actual SafariDriver request has its own timeout; neither fake-clock result measures its real latency.

For #157 `probeWarmupState`, a mock `list` taking 14.9 s then a `spawn` taking 14.9 s reports 29.8 s total: **two sequential commands each get a 15 s timeout**, contrary to the helper's prose implying a single 15 s overall budget. The mocked spawn failure is reported and the primary warmup failure remains fatal. Use a shared deadline or accurately budget/report the possible elapsed time if this diagnostic is ported; don't equate a per-command limit with a total limit. This does not prove 29.8 s was spent in the real job.

## Independent exact-head CI receipt

[#157 native job 146577928423](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47804251272/job/146577928423) on `577108c`: API says **CANCELLED**, with an annotation `The job has exceeded the maximum execution time of 50m0s`. Step API shows the native audit step **failure** (10:52:58–11:31:42 UTC), both evidence-publishing steps success, and artifact upload shown `in_progress` without a conclusion. The overall job times include post-deadline finalization, so do not infer exact cause or substitute the publication success for a passing audit. Artifact `16057046213` exists; its ZIP was **not downloaded or inspected**. `gh run view --log` failed at the network redirect; no log-based conclusion is made.

Gesture evidence check [146603318417](https://github.com/FedorMilovanov/DeepMovieReview/runs/146603318417) is a successful **transport receipt**, not a gesture pass. The exact #157 `decodeEvidence` independently verified publisher, revision, check head, canonical base64, chunk count, compressed size (1,868 bytes), gzip, JSON and SHA256 `3f643cd7c0a170d49435070ae7460f487f4d123b2a23b7fdcf9033dc9318035a`. Its failure reports `building native XCUITest runner`: `build-for-testing` timeout 360000 ms, code `null`, SIGTERM, `timedOut: true`, empty retained tail. Initial navigation completed and one passive `menu-ready` event was recorded; `actions`, `screenshots` and menu navigation arrays are empty. The separate `test-without-building` phase is not present in this receipt. Empty tail is not proof of what happened outside the tail, and this does not establish why compilation timed out. The Safari receipt was **not** decoded here. Neither successful evidence transport nor #157 WebKit success proves #160's native/WebKit gates passed.

## Reproduce

In a disposable directory, populate the two snapshots from `git show` for `scripts/lib/{ios-fresh-simulator,apple-toolchain,native-safari,safari-capabilities}.mjs` at the two exact revisions. Check/apply the saved diff to the #160 helper, compare with #157, then restore the #160 helper for A/B. The original probe and all raw results are committed:

```sh
for v in base after; do
  MODULE_PATH="$TMP/$v/scripts/lib/ios-fresh-simulator.mjs" VARIANT="$v" \
    node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/native-fresh-simulator-ownership.mjs > "$TMP/$v-mock.json"
  if [ "$v" = after ]; then export FRESH_MODULE="$TMP/$v/scripts/lib/ios-fresh-simulator.mjs"; else unset FRESH_MODULE; fi
  SAFARI_MODULE="$TMP/$v/scripts/lib/native-safari.mjs" \
    node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/native-timing-boundaries.mjs > "$TMP/$v-timing.json"
done
```

Use #157 `scripts/lib/evidence-transfer.mjs` `decodeEvidence(check, annotations, '577108c2418ad8088df4cb356b8bd130f9d48e6c')` against the preserved check and chunks to reconstruct the saved decoded JSON.

## Status

#160 is still open at `34daf42`, with **Native iOS Safari and rendered WebKit contrast failed**; #166 remains open. New PROVENANCE `902801089e70e3a03f4e4fcae9ef0cde37967f34` carries waves 6–7 not screened in this cycle. This is a narrow independent salvage witness, not product acceptance or a request to merge, rerun CI, or alter another ref. No real device, macOS simulator, screenshot freshness, entire #157 history/assets, full browser/AT matrix or all integration gates were tested.
