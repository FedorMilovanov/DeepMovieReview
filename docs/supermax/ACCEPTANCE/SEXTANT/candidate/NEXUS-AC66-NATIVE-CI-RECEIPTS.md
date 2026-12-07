# SEXTANT · NEXUS ac6628f native CI readback

This is an existing CI result, **not** a local macOS execution or rerun. Exact NEXUS #172 SHA `ac6628f3c403e25f33bfd044093db6b0867dbc9e`, [Native iOS Safari job 146996267684](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47924552060/job/146996267684) acquired macOS arm64 runner and completed **FAILURE**; build and exact checkout steps succeeded. Separate app-shell and WebKit jobs succeeded at this SHA, but WebKit source uses the separately unaccepted alpha≥254 relaxation. No product or native acceptance follows.

## Independent decoded receipts and mutation controls

Raw check objects, annotations, job/run metadata, decoded payloads, exact-head decoder and outputs: [baseline/nexus-ac66-native-ci](../baseline/nexus-ac66-native-ci/). The head's `decodeEvidence` validates publisher, head/revision, chunk sequence, canonical base64, compressed length/SHA256, gzip and JSON. Publication check SUCCESS is **transport success**, not native success.

| Receipt | Check ID | Chunks | compressed bytes | SHA256 |
|---|---:|---:|---:|---|
| gesture | `147064654041` | 1 | 342 | `e9836747c373f5ed826f9e06c9660e44d26ac324874f450a298fbe2717cbdf8e` |
| Safari | `147063808435` | 1 | 2070 | `3c21bb6cec6ac1a70f91b5d26a742045b4530dd39af38c81fd1baf9f9678790c` |

Seven independent gesture receipt mutations (wrong head/publisher, missing/duplicate chunk, wrong title, corrupt base64 and wrong digest) rejected; unaltered accepted. The checks establish bounded transport behavior, not complete provenance/security or actual touch.

## What occurred

- Safari 26.5 on iPhone 17 Pro Simulator / Xcode 26.6, boot reported 91,043ms, Safari launched, session had expected device capabilities. First route `/`: `waitForStableNativeTarget` failed on SafariDriver `POST .../execute/sync` timeout. No successful route layout actions, screenshot, page-state or viewport were captured; `actions=[]`, `screenshots=[]`. Host `ps` and active-Simulator diagnostic capture also timed out; that does not establish root cause.
- The finalizer attempted independent gesture **after** driver failure. Exact source first calls `automation.restore()` before creating a fresh Simulator. Receipt stack shows `xcrun simctl spawn <original device> defaults read ... RemoteAutomationEnabled` timed out there; no `nativeGestureIsolation` lifecycle exists in the receipt. Thus the attempted fallback failed **before entering** the fresh-device operation. The separate gesture receipt says `phase: not started`, `Native gesture test did not run`, no actions/screenshots/baselines. This is not the same as cycle 74's separate device reaching XCTest timeout.
- Final cleanup separately reports Simulator preference restoration timeout and `sudo` Xcode restoration timeout. `enabled=true`, original preference `null`; no successful restoration claim. This is a disposable hosted-runner result, not evidence of harm to a user's device. Neither the timed-out driver nor restore/read stack identifies the underlying cause.
- Artifact metadata lists `actual-ios-ac6628f...`, ID `16113489353`, 3017 bytes, expiry `2026-12-14T23:24:21Z`; ZIP was **not** downloaded or examined. The decoded receipt's absence of PNG is not a full-artifact inspection.

Previous `36d9006` receipt had a screenshot timeout and an independent gesture device reaching XCTest timeout with baseline/navigation, unlike this earlier failure. Startup read-order synthetic findings from cycle 75 remain separate and are not claimed as the cause of either run. No physical device, VoiceOver or WebKit retest, no altered PR or gate.

At later readback NEXUS moved to `e59c2c1fa953338fbac152f8fa074b1c8753c78e`: `5bd0911` changes `waitForStableNativeTarget` deadline handling and adds tests; native/WebKit/app-shell checks are queued. This is a meaningful new delta **not independently runtime-tested in this report**; do not relabel the ac6628f failure or the earlier Reader results as e59's result. Since prior Reader screen `5e4ef8042ac04e333891185f6e8e4856cabf7429` there is no `src/` or lockfile delta; package.json adds test scripts. This source comparison is not a current-head Reader production rebuild. #160 remains OPEN/HOLD at `34daf42a174e0e5bccaf9e90be41262a026207b6` with Native iOS and WebKit failures; #166/#167 open.
