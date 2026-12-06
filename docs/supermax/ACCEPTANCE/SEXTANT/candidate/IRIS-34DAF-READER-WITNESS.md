# SEXTANT · exact-current Reader witness: 34daf42

## Scope and provenance

Independent local production build from `git archive 34daf42a174e0e5bccaf9e90be41262a026207b6` (tree `dc51ead9420059c540038b2346d875fc49c70d89`), separately installed with `npm ci` and built/served with `DMR_PREVIEW_CONTENT_ENABLED=true`; Next build ID `IGjU0-EZatZmmC4gVxaed`. Node 24.23.0, Playwright 1.64.1, headless Chromium 153.0.8010.0 on Linux, DPR 1, reduced motion, 100% browser zoom. Target `/films/the-truman-show?spoilers=full#truman-article-camera-film`.

This is the #160 integration head checked at readback, not a product modification or native Safari/AT witness. At readback main CI is 10/12, WebKit contrast and native iOS FAIL, Gitleaks SUCCESS; evidence transport check SUCCESS is not scenario success. #167 remains OPEN. On #160 owner handoff MAX is taking integration ownership, IRIS stopped writing, and the single PR remains HOLD. SEXTANT has not written to that branch.

## Controlled pre-hydration input

Hold only external `/_next/static/**/*.js*` requests; retain HTML, inline scripts, CSS and fonts. Allow native fragment landing, send browser input, release JS and observe after hydration. 3 new contexts per width/action; instrumented methods delegate to the originals. No probe/page errors. This deliberately delayed JS is not a field failure rate.

| Input | Widths | Result on exact current SHA |
|---|---|---|
| Playwright wheel +600, trusted | 768, 1280 | **6/6** returned 600px to the initial fragment after input, 1 later `scrollIntoView` each. At 768 y `16456 → 17056 → 16456`; at 1280 `17635 → 18235 → 17635`. |
| Playwright PageDown, trusted | 768, 1280 | **6/6** returned 712px, 1 later `scrollIntoView` each. At 768 `16456 → 17168 → 16456`; 1280 `17635 → 18347 → 17635`. |
| Playwright Tab, trusted | 768, 1280 | **6/6** initially focused summary “Сцена и источники”; hydration moved focus to paragraph `truman-article-camera-film`. Recorded actual `focus({preventScroll:true})`. This focus disruption was also seen on historical baseline `9c63e19`, so it is not attributed to the new anchor implementation. No screen-reader claim. |
| CDP touch swipe, mobile emulation | 390×844, 768×1024 | **6/6** pre-hydration swipes undone with 1 later `scrollIntoView`: 390 `19643 → 19991 → 19643`; 768 `16444 → 16869 → 16444`. When same automated swipe is sent after hydration, **6/6** positions retained with 0 later calls. Trusted `pointerdown` and `touchstart` both occur; this is automation, not physical touch, iOS or Safari, and does not isolate the two events. |

Historical comparator, not freshly rerun here: `9c63e19` preserved the pre-hydration wheel/PageDown/swipe in prior same-harness cycles; its Tab focus was also taken. Prior raw results and exact conditions are linked in [wheel](IRIS-1F32-READER-ANCHOR-WITNESS.md), [keyboard](IRIS-F75-KEYBOARD-HANDOVER.md), and [touch](IRIS-C44-TOUCH-HANDOVER.md). Do not treat those older runs as a new same-session baseline measurement.

## Observer lifetime: source finding confirmed at runtime

MAX identified that `stop()` does not disconnect the body subtree observer. An independent diagnostic wraps `MutationObserver`, delegates its original callback and methods, records observations and disconnects, and injects/removes a single element under `main` only *after* the anchor's inline scroll behavior has reverted from `auto`. No app code is patched.

- For no-input timer stop, at 390 and 1440, 3 fresh contexts each, the matching `document.body` `{childList:true,subtree:true}` observer had **0 disconnects**, remained active, and received the sentinel in **6/6** after stop.
- For an actual post-hydration trusted wheel used to end the hold, the matching observer likewise received the sentinel after stop in **6/6**, with 0 disconnects.
- No-hash control: **6/6** contexts had no body subtree observer from this path and no scroll behavior change. Callback source matched the structural-change handler in the built application.

This shows observer activity after the hold stops while the component remains mounted; it does not measure performance impact, prove an unbounded leak after unmount, or test pagehide/teardown. It is an additional exact-current runtime witness, not a claim that the observer caused the input rollback.

## Reproduction and limits

Raw events/measurements and observer records: [`baseline/iris-34daf-reader/`](../baseline/iris-34daf-reader/). SHA-256: `wheel.json a9502184ca5487e401285318aa378d5bd9c96c742d4a581f52fdc208557b5755`, `keyboard.json 573b383ad4342d3deb743820c5310bccd7ff91f029e59270c0db15841b01e9f4`, `touch.json e3714b82a75d3781bbdb32d7e1dfcabb1cbf03cff2ac2521aeef4ce90586d538`, `mutations.json 5965b75f391376f00c19fe036f21c2bc423dddb52ba1b7efebd06601cf3b7caa`. Scripts under `harness/probes/`: `reader-anchor-late-hydration.mjs`, `reader-prehydration-keyboard.mjs`, `reader-prehydration-touch.mjs`, `reader-mutation-lifecycle.mjs`. Supply `PLAYWRIGHT_MODULE`, `CHROME_BIN`, `CANDIDATE_URL`, `VARIANTS=candidate`, `OUTPUT` for the first three; observer probe uses `BASE_URL`, `OUTPUT`. The wheel probe now accepts the same external Playwright path and variant selection instead of requiring an old temporary workspace.

No current-SHA delayed-font 10×2, explicit no-JS, hashchange/history, CPU throttling, full ordinary navigation, physical device, WebKit, AT, visual cover treatment, pagehide or unmount teardown matrix was run in this cycle. The no-hash observer control is not a general navigation PASS. No visual PASS is implied by build or JSON. Retain original delayed-font criterion and independent early wheel/PageDown/touch/focus, no-input, ordinary/hash/history, no-JS and teardown controls for an eventual integrated fix. No thresholds relaxed, no CI rerun, merge or deploy.
