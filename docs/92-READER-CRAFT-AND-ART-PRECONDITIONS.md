# Reader disclosure preconditions: narrowly scoped gate migration

## Current native facts, exact b3231fe

Run46238671143: app-shell and Native iOS Safari red; macOS Actual AT now passed. Verified lossless publications141272180454(VoiceOver),141276180726(iOS),141276258853(gesture), expected full SHA b3231fed63bde1b1ada421b4612095b13be2770e. VoiceOver completed reflow320 film tables/failures=[]; previous93566ac Link not found remains a historical intermittent failure, not a product fix attributed to diagnostic code.

This run's iOS failure: first home screenshot `native-simulator-screen-01.png`, captureNativeSimulatorScreenshot line39/305, xcrunETIMEDOUT/SIGTERM. Independent fresh-Simulator XCTest reached testNativeScrollAndRail and Safari foreground/setup, then overall660000ms limit interrupted it. Unlike93566ac, gestures were started; unlikeb936801, interruption was after XCTest test start. No screenshot/gesture PASS, no timeout increase or environment-only root-cause claim. Linux cannot execute the same Apple commands.

Read GM02 correction7252582256 and GM05 triage7252601369. GM02's slot-yield proposal is already7252375315; do not claim no proposal exists. Final SUPER decision/integration still separate. Brand conflicts include GM02 header too. No external branch integrated here.

## Why these three gate preconditions change

Actual canonical reader intentionally has collapsed native `<details>` surfaces. Prior regression tests expected their contents actionable before opening them:

1. `character evidence and mobile art`: character cards inside closed film-evidence-appendix.
2. `character art leaves room for analysis on desktop`: same closed appendix; lazy image currentSrc empty, natural dimensions0.
3. `article source and keyboard table`: first table inside closed truman-article-craft-windows. Original synthetic-wide cell setup gives scrollWidth2948/clientWidth326, but viewport cannot take focus (activeElement differs), ArrowRight leaves scrollLeft0.

This is a test-contract change: no longer certifies initial visibility of these collapsed contents. It certifies real summary focus+Enter opening first, then the **unchanged** original image/table assertions. Not hidden textContent or force-open DOM substitution. New craft helper requires exactly one disclosure and open===true after native keyboard action; existing appendix helper unchanged. Does not waive any remaining error or modify production UI.

## Executed controls and boundaries

- Held all original image resource/intrinsic dimensions, varied actual screenshot pixels, aspect ratio and <=300px constraints. Existing card counts, counter-reading visibility and editorial-illustration caption stay mandatory.
- Held actual table overflow/focus/ArrowRight/scrollLeft change and cell restoration. The later context-source visibility assertion stays mandatory: it **still fails** after keyboard table succeeds. No attempt to hide this next failure.
- Targeted production Chromium7widths:320/390/430/768/1280/1440/1920. Table keyboard scroll and character image resource+paint+geometry passed at each =14targeted checks. These probes are not full reader or native AT acceptance.
- Production no-JS mutation audit: baselineaccepted plus existing3mutants rejected; new missing-craft-disclosure replaces real SSR details with div, applied mutation required, rejected specifically `craft disclosure must open by keyboard`. Five expected outcomes PASS. No source-product mutation.
- Copied helper/runner to/tmp, removed only craft final open guard. Same runner exits1 with exact `missing-craft-disclosure: broken product response incorrectly passed the gate`. Demonstrates negative-control sensitivity; weakened copy not committed.
- Unit controls cover zero/missing disclosure, nonopening keyboard action, already-open not toggled, expected selector and unchanged pixel/scroll assertions. Node24typecheck/lint,152infra+180domain testsPASS, diffcheckclean.

## Full reader remains red

Executed unchanged set of93Chromium cases with new preconditions against existing production runtime at3219, report browser-audit/reader-preconditions/results.json, log/tmp/eng-reader-preconditions-full.log: **completed=true,44PASS/49FAIL,exit1**. Both character checks passed; table failed later context-source visibility. Local slow-navigation cases fail waiting for a search input absent on this single-entry published index, unlike hosted preview's two PASS cases; do not confuse configurations or claim identical failure counts mean identical results. Other legacy spoiler-bar/return-link/no-:has fixtures remain red; not removed in this diff.

## Review request

Independent MAX1/MAX2 review requested for these3explicit preconditions and new craft mutation before PR promotion. A self-run negative control is not independent approval. Previous pending gate-review request remains open. No CI job removal, budget increase, test deletion, product disclosure forced open by script or PASS based on old SHA. New exact-SHA hosted run still required; this change is not represented as fixing all49failures.
