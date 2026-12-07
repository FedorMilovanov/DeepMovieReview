# SEXTANT · NEXUS #172 exact-head native iOS failure receipts

## Identity and verdict

This is a **readback of an existing GitHub Actions run**, not a new local macOS, Safari or XCUITest run. #172 HEAD `36d9006da5c02f66fbe972bd86633a90e81f7a85`, [Native iOS Safari job 146874849572](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47889301464/job/146874849572), conclusion **FAILURE**; native test step failed after an acquired runner. This is distinct from the prior `29c0fe23` job, which was cancelled before acquisition. #160 remains OPEN/HOLD `34daf42a174e0e5bccaf9e90be41262a026207b6`, with its own native and WebKit checks failing. Do not transfer either branch's CI verdict to the other.

The last screened NEXUS Reader production SHA was `5e4ef8042ac04e333891185f6e8e4856cabf7429`. `git diff` to current SHA has **no changes to `src/`, `package.json` or lockfile**; workflow, scripts and docs differ. The current SHA was **not** rebuilt in our Reader browser harness and the old results are not relabelled current. Current #172 WebKit check succeeded, but its source accepts alpha≥254, unlike the strict #165 baseline; that success is not acceptance of the relaxation.

## Two independently decoded published receipts

Saved [raw check, annotations, exact-head decoder, summary, output and test controls](../baseline/nexus-36d-native-ci/). NEXUS's own `decodeEvidence` independently checks GitHub Actions publisher, exact head and revision, status, contiguous chunk titles, canonical base64, compressed length and SHA256, gzip and JSON. `success` of the publication checks means **evidence transport succeeded**, not that the native tests passed.

| Receipt | Check ID | chunks | compressed bytes | SHA256 |
|---|---:|---:|---:|---|
| native gesture | `146911703813` | 1 | 2,038 | `bf403e44aef1d8644105aa335c3139b0693098c4872672f70bb1aa452397e019` |
| native Safari | `146911650942` | 698 | 2,093,362 | `26cd42b34ca90b85114f59f33f5c22c2d6f7c3c158b3ded3bf7d83535bb6b833` |

Both unmodified receipts decoded. Negative controls mutate only a local clone of the gesture receipt: wrong head, wrong publisher, missing/duplicate chunk, wrong chunk title, corrupt base64 and wrong digest were each rejected. These controls check the decoder's rejection paths, **not** native interaction or complete provenance/security of CI. Re-run with the two [probes](../harness/probes/decode-native-evidence.mjs) / [negative-controls probe](../harness/probes/native-evidence-negative.mjs), setting `EVIDENCE_DIR`, `EVIDENCE_REVISION` and `EVIDENCE_MODULE` to the saved directory, exact SHA and saved `evidence-transfer.mjs`.

## What the receipts actually show

- Job ran on macOS arm64 with Xcode 26.6 / iOS Simulator 26.5. The first SafariDriver route `/` encountered `spawnSync xcrun ETIMEDOUT` on `simctl io ... screenshot`. Its retained `failedPageState` is `/`, width 402, scrollY 0 and menu `expanded=false`; `actions=[]`.
- Following that failure, the audit made an **independent fresh-Simulator gesture attempt**. The lifecycle reports original shutdown, separate iPhone creation, bootstatus 127,496 ms, Safari warmup 61,987 ms, running, and deletion. These are reported durations, not a diagnosis of timeouts.
- Gesture receipt contains FULL/NONE spoiler baseline and menu route markers, `initialNavigation=completed`, then `xcodebuild test` **660,000 ms timeout**, `code=null`, `signal=SIGTERM`, `timedOut=true`. The retained tail contains the xcodebuild invocation only. It does not prove what happened outside that tail or whether the test suite started.
- The passive observer has exactly one `menu-ready` event with `trusted=null`; gesture `actions=[]`, `screenshots=[]`, `menuNavigations=[]`. No native menu/swipe/scene/spoiler action is established. The presence of spoiler and marker baselines and initial navigation shows that **this attempt progressed past those steps**; it does not disprove the previously demonstrated delayed-start ordering gap under different timing and does not explain this run's screenshot or XCTest timeouts.

## One actual diagnostic image, reviewed

The Safari receipt includes exactly one screenshot labelled `failed native state`; this is **not a gesture screenshot**. Extracted bytes are [here](../baseline/nexus-36d-native-ci/safari-screenshot-0.png), 2,092,582 bytes, 1206×2622, SHA256 `e7527fa6a6794613fd33c39d39b0c0fe839181e89331c233709379e0b5bbd3ca`; ImageMagick decoded the image. The original was personally viewed: it shows the mobile homepage, menu and Safari's system “View Bookmarks, Share Menu, and Open Tabs” tip over the lower screen. The image does not demonstrate an interaction or establish that this tip caused either failure. It comes from the original SafariDriver Simulator, not evidence of the separate gesture Simulator's visible state.

The receipt reports screenshot transport `count=2`, `attempts=1`, `recoveredFromTimeout=true`. The exact-head helper accepts PNG signature/length even when a command times out, without independent frame freshness proof. Successful image decoding proves valid bytes, **not** exact capture time or alignment with the DOM snapshot. Full [actual-ios artifact 16095617263](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47889301464/artifacts/16095617263) metadata says 4,176,386 bytes, expiry 2026-12-14 19:15:26 UTC; its ZIP was not downloaded or reviewed.

## Boundaries

Neither physical iPhone nor VoiceOver was tested; no cause or fix for simulator or XCTest timeout was established, no full artifact was reviewed, no product, PR, CI or deployment was changed. An initial `gh api --slurp` invocation failed because the installed gh version lacks that flag and a pipeline without `pipefail` masked it; rerun with `set -e -o pipefail`, `gh api --paginate` and `jq -s add` retrieved 1/698 chunks before validating the receipts. #166 and #167 stay OPEN; real native acceptance remains outstanding.
