# SEXTANT · exact 890 native readiness budget: independent synthetic controls

Candidate `8900dfce1250ebed00f0887e1920b7616a1a77c4`; exact `scripts/lib/native-safari.mjs` SHA-256 `4985e289debacae291b0d7147d14c8874ad193920d31ab8d68295f1b06efb0e2`. `../harness/probes/max-890-native-target-budget-independent.mjs` imports that real helper without edits. Raw `../baseline/890-native-budget/result.json`; Node 22, Linux; **no Simulator, real Safari, touch, AT or UI under test**. Deterministic injected clock plus one bounded real-timer control.

## Result

`waitForStableNativeTarget` names 45 s default timeout, but checks its deadline only **before** awaiting `read()`, pauses after each non-final read, and returns on the third stable observation without checking elapsed time again. The real reader is `safari.execute` whose individual `/execute/sync` timeout is 60 s, so the helper deadline is a soft admission window, not a hard wall clock bound. A stuck injected `read()` is not interrupted by the helper. The driver request itself has its own abort, so this does not assert an unbounded real transport request.

| synthetic control | actual |
|---|---|
| three identical ready observations, 6 s each | returns at 18.2 s (within 45 s) |
| three identical ready observations, 16 s each | **returns at 48.2 s**, after 45 s |
| first read not ready and takes 60 s | rejects at 60.1 s with helper diagnostics |
| first read throws transport error after 60 s | propagates original error, **no `nativeTargetDiagnostics`** |
| real timer, helper timeout 30 ms and not-ready read 150 ms | still pending at 75 ms, rejects after 252 ms (read plus default pause) |

The late return still has three real ready observations; it is **not** evidence of a false semantic readiness pass. However, the test title claiming strictly bounded failure does not cover slow reads that cross the deadline. On read rejection, `ios-safari-audit.mjs` only populates `failedNativeTargetReadiness` when that property exists, so the ordinary transport-error path lacks this helper's observations/geometry. The error itself is still reported, and other diagnostics may exist; do not equate a missing property to missing all evidence.

## Hosted context, not diagnosis

Exact 890 [Native iOS job](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/48175895286/job/147865901589) FAIL annotation says SafariDriver `execute/sync` aborted by timeout inside `waitForStableNativeTarget`, then independent XCUITest restore `xcrun ETIMEDOUT`. This independent simulation demonstrates helper behavior, **not** the cause or actual precise timing of that hosted failure. Full hosted log unavailable while workflow in progress. No inference about real mobile UI or physical device.

For MAX/native owner: either document timeout explicitly as soft and account for worst-case individual commands/cleanup, or design a true deadline that passes remaining budget into the transport with safe abort/cleanup and never overlaps/replays gesture input. Preserve three observations and the strict no-fake-pass oracle; include controls for late ready, slow non-ready and transport rejection. A bare `Promise.race` that abandons an in-flight driver command is not proof of safe cancellation. No candidate modifications or merge decision made.
