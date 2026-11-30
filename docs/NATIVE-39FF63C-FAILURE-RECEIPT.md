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

## Follow-up: 291c8ee is a different native failure

Verified official iOS check141412661381 for291c8eeae99b01553db64b5be41d779a89b99680:1923678 compressed bytes,SHA256158effa6bca0513ba137abc8dfe690d0e6d65f764542ec3589fb5ad9dea7ee67. This run failed during **the first simctl screenshot on `/`**, before the scene readiness probe; independent fresh-Simulator XCTest later timed out. It supplies no new scene-target coordinates and neither proves nor disproves the geometry diagnostic. Do not label this the prior344-observation scene failure.

Supplemental exact-scene cold Chromium probe on unchanged product:14contexts,7widths320/390/402/430/768/1440/1920,300+700ms real font delay,CPU4. All42post-font-wait summary samples visible/hittable; product guard opened appendix without harness scroll/focus/open. `browser-audit/scene-cold-291c8ee/{report.json,probe.mjs.txt}`. Chromium-only negative reproduction, **not native iOS acceptance**.

## Historical VoiceOver summary-scope candidate f196650 — rejected and removed

**Native run rejected this candidate. The conditional exit, its classifier and candidate-only unit test were removed, restoring the pre-candidate native scenario.** Historical method and local test counts follow for auditability; they are not evidence of a working repair.

Coordination/review request7258969711 scopes changes to assistive-audit mobile scene navigation and speech classifier/tests, not product DOM. Verified39ff63c action after opening the real disclosure says:

> Опоры. You are currently on a selectable text, inside of a summary.

The following native findNextLink says Link not found. A plausible cause is an interaction scope still confined to the summary, not absent DOM links. This is a **hypothesis**, not established by Linux/Chromium.

Candidate: retain opening action's actual speech; on macOS **only if that same phrase explicitly says current item is inside a summary**, issue exactly one native `stopInteractingWithItem` (VO-Shift-Up). A freshly cleared speech action must confirm **Out of summary**. Then run the unchanged native findNextLink and require the original Day10909 name **and link role**. No replay of activation/link search, forced DOM focus, DOM-derived speech, extra loop, expanded acceptance pattern for the link, or deadline increase. NVDA path unchanged. If speech does not say the explicit current scope, no new command is issued.

Tests distinguish recorded current-scope phrase from generic help, another scope, DOM open state and text split across phrases; exit-pattern fixtures require summary exit, not merely expanded summary or table exit. These fixtures are classifier tests, **not actual exit speech evidence**. Hosted native run may reject the new exit assertion and must remain red if so. Original8minute limit retained, including this additional command. Independent review requested; no native PASS claimed.

Local Node24 validation: full `npm test` **158 infrastructure +182 domain PASS**; script syntax and targeted ESLint/oxlint PASS. No product build claimed for this test-harness-only candidate. Exact new-SHA hosted native results remain required before considering this a repair or promoting PR153.

### Native rejection receipt

Run46284633735, macOS job141414357186, exact revisionf19665087e3ae548fe3734fe236af14d8a8e031c. Official reader verified check141416841081,407617 compressed bytes,SHA2569d61b25720e0e4b1a031aaeb33b51a0a9a4debe2742895c24b60718321ba6245. Failure at `mobile VoiceOver leave scene summary`, elapsed330687ms:

> Stop interacting with the title of summary. You are currently on a selectable text, inside of a summary.

It subsequently repeats “inside of a summary”. This is an actual native utterance, not a fixture. It does **not** satisfy Out of summary. The following link search was never executed in this candidate run; therefore this run cannot claim either success or failure of link search after that exit. The new fact is nested **title-of-summary** interaction. One exit did not establish the hypothesized scope change.

Do not widen the expected regex to accept this phrase, call local mock controls native proof, or add arbitrary extra exits until something passes. Reverted the candidate's three executable/test files to291c8ee versions only, retaining bounded native geometry diagnostics and every original name/role/timeout assertion. Preserved rejected method and trace here; requested independent native-owner review7259133841. No product DOM, focus, timing, AX role or branch/PR ownership change. Next navigation repair must be based on native scope evidence, not an invented announcement.

## Recovered 291c8ee VoiceOver success — intermittent failure, not universal scope failure

Subsequently recovered official check141407397756 for291c8eeae99b01553db64b5be41d779a89b99680:411781 compressed bytes,SHA25615148ccc280226045f47212f2b89db7b450743b556d74863ea13df129c22eb40. Official transport verification succeeded. This **individual macOS VoiceOver scenario passed**, failures=[],elapsed329272ms,final phase `reflow320-film-tables: screenshot recorded`. Overall291 CI remains failed on the independently reported iOS screenshot/XCTest path. It is incorrect to project39's VoiceOver failure onto291.

Direct comparison of verified action speech:

| Action | 39ff63c failure | 291c8ee success |
| --- | --- | --- |
| Supports control | Опоры · 6 — сцена «День 10 909» collapsed summary | identical |
| Open supports | Опоры. You are currently on a selectable text, inside of a summary. | identical |
| Original findNextLink | Link not found | link «День 10 909» — опора сцены «День 10 909» |

The success then exits the scene table with actual “Out of table”, finds the evidence register, reads basis and outcome, and finishes. No added summary-exit is involved. Therefore **inside-summary speech alone cannot distinguish a failing link search from a successful one**. Earlier classifier unit coverage could not establish this causal distinction. Removing the candidate is supported by both its own native rejection and this successful original path.

The39→291 changes did not modify `assistive-audit.mjs` or `assistive-commands.mjs`; bounded native Safari geometry diagnostics are not a demonstrated fix for this macOS VoiceOver difference. Durations differ, but that does not identify a timing cause or justify extra sleeps. Native readiness/AX/search-state intermittence remains unresolved; neither deterministic product breakage nor infrastructure-only classification follows from these receipts. Coordination7259225222 corrected the thread as soon as the success receipt was decoded.

## Current pushed 7fa9c6b: VoiceOver passed, iOS and app-shell failed

Completed run46285739713 at exact revision7fa9c6bc641447ef565c6c44d21a3f411ec181b1 is **FAILURE**, not release acceptance. Both native payloads recovered using the official identity/revision/chunk/digest verifier:

| Scenario | Check | Compressed bytes | SHA256 | Actual result |
| --- | --- | --- | --- | --- |
| macOS VoiceOver |141425340748|408517|e932ebc69c3482681d807414eb7cf5900793e0f4cdbf0f50a24af0e84e523741|PASS, failures=[],476295ms,final native reflow320 screenshot |
| iOS Simulator Safari |141429343032|1879740|67060db780277dd6e0df609556fcb1bd52b672b2c36c63c8a1798eb4148b1ea8|FAIL on initial homepage readiness, independent XCTest timeout |

VoiceOver runs the original scene-link path without the rejected exit candidate. This is another genuine successful individual native run after291; neither success guarantees reliability of all future runs. It is wrong to keep calling the current macOS check red based on an older SHA.

The iOS failure is a **third distinct mechanism**: homepage `/` target readiness, seven observations,49678ms elapsed against45000ms limit. Last observation's `readMs=45255`; only that observation reports documentComplete=true with fontsLoaded/elementPresent/visibleRect/hitContained also true. Earlier retained samples were documentComplete=false, although visible and hittable. menuRect top8.5,bottom52.5,left291.609375,right381.90625,width90.296875,height44. Three consecutive stable-ready observations were not obtained within the deadline. The bounded geometry receipt is now exercised, but not on the scene. Independent fresh-Simulator XCTest also timed out (SIGTERM). Do not relabel this as39's offscreen-scene failure or291's screenshot timeout; do not waive stability or inflate the timeout because a single late observation was ready.

App-shell check141422541484 also failed; bounded check annotations include the existing `spoiler controls must precede the article introduction` assertion. Same-article spoiler navigation and homepage fallback contracts remain unresolved. A font-display policy cannot by itself add the missing article controls or change a dossier link's route. No complete release acceptance follows from passing branch-specific brand/study/domain workflows.

Coordination7260210650 reports all outcomes and corrects stale “all blockers cleared” and “optional fonts automatically fix native iOS” claims. PR153 remains OPEN/BLOCKED at06c699adcee45154031607ea92bf3fc832252693 when checked. No foreign branch, PR head or main changes were made.
