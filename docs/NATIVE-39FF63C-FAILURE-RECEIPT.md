# Native failure receipt: 39ff63c, not acceptance

## Provenance

Read brand7258180615 and registry7258216174 in full. Neither authorizes a product merge or a native-gate waiver. Continued exact-SHA diagnosis instead of changing their surfaces.

Completed run46276337624 tested revision39ff63cc203e6f6290f5c62d497c423f1729a762. Recovered with the repository's official `scripts/read-a11y-evidence.mjs`, which verifies check identity, revision, all continuation parts, size, digest and decoding before writing files:

- iOS primary141397595294 + continuation141397597640:5524951 compressed bytes, SHA25616837ded9a453e659774dfca0861ddc8cf3d0ae0cb4e3dfedef9ff4a4b1bf9ca.
- VoiceOver141394666180:399949 compressed bytes, SHA256a227a673c0cb320c51f2f4e2bcc689a602c29ab49feb932529b0022bb1a4d208.

Local verification receipts `/tmp/eng39-{ios,vo}-verification.json`; decoded payloads `/tmp/eng39-{ios,vo}-verified.gz` (despite the local filename suffix, official reader writes decoded JSON, not gzip). Original screenshots remain in the verified payload/CI, not committed as binaries. Successful evidence-publication checks establish transport, **not successful native scenarios**.

## iOS Safari failure

Actual Apple Safari26.5 on iPhone17Pro **Simulator**, Xcode26.6. Not physical-device evidence. At phase `native iOS scene support and evidence`, the named scene summary target did not satisfy readiness within the existing45000ms limit:

-344 observations,45018ms elapsed.
-Last observations: documentComplete=true,fontsLoaded=true,elementPresent=true; **visibleRect=false,hitContained=false**, stableMatches=0.
-URL retained `/films/the-truman-show?spoilers=none#scene-truman-sc-day-10909`; scrollY9391,viewport402 CSS pixels wide.
-Inspected the actual simctl failure PNG, not a regenerated image. It shows later scene rows and the reading below the table, plus native Safari's first-run “View Bookmarks, Share Menu, and Open Tabs” help overlay near the bottom. The target summary is not in the visible portion of that screenshot. The overlay is real, but **this does not prove it caused the offscreen target**.
-Independent native gesture attempt on a fresh Simulator also failed: XCUITest exit65, timedOut=false. That is a separate failure, not rescued by driver diagnostics.

The old bounded readiness receipt retained conditions and timings but discarded the target rect/viewport values already returned by the observation callback. Therefore this receipt cannot reconstruct the exact failed summary coordinates or distinguish all offscreen/occlusion mechanisms. Do not call this infrastructure-only, font-only or a repaired anchor from these facts.

## macOS VoiceOver failure

Actual Safari27.2/VoiceOver on macOS15. Failure is **“mobile evidence link in scene: Link not found”**, at elapsed416403ms. It is not the previous0c86b2b eight-minute deadline failure.

DOM snapshot records the scene disclosure open=true and6links, each with nonempty name/href and client rect. This is evidence of DOM presence only, not proof the native AX cursor can reach the links. Expected link name/role assertions stay required. No synthetic speech, DOM-derived announcement, forced focus or extra gesture used to pass this failure.

## Narrow diagnostic change

`waitForStableNativeTarget` now preserves only **finite, explicitly whitelisted numeric geometry** from the callback in each of its existing last3failed observations: rect/wrap/menuRect coordinates and innerWidth/innerHeight/scrollLeft/scrollY when supplied. It issues no new browser reads and introduces no scroll, input, retry, delay, relaxed condition or timeout change. The stability key and three-consecutive-ready rule are unchanged. Missing/non-finite/string/null/arbitrary fields are not copied.

Unit regression exercises negative target coordinates, valid viewport geometry, NaN/Infinity/string/null rejection and arbitrary-text stripping while preserving the same timeout, read count and recent-history bound. Node24 `npm test`: **157 infrastructure +182 domain PASS**; targeted ESLint/oxlint PASS. This diagnostic patch is **not a native repair**; the next exact-SHA hosted native run is still required, and cannot be executed locally on this Linux sandbox.
