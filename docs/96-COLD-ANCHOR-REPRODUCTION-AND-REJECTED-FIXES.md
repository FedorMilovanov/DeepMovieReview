# Cold-anchor reproducible: stress controls and rejected partial fixes

## Live review intake

Read new Issue152 comments during work, including MAX2 detailed300ms reproduction7256795883, MAX1 policy response7256944353, GM05 corroboration7257001118, and MAX2 correction7257039338 as it arrived. Earlier evidence-register counts are superseded by their own corrections7256601839/7256627577/GM05verification7256653123. No registry policy/data/brand/homepage changes here.

MAX2 explicitly accepted our conservative hiddenInteractive implementation and stronger CDP ownership in7257039338. His metrics-only font advice was withdrawn after his own experiment failed. His next px-margin recommendation was tested below, not assumed correct.

## Independent local reproduction, exact product unchanged

Fresh contexts, CI-env production, real font interception, fonts.ready+2rAF, targetcamera paragraph, three samples0/+250/+1000ms:

- First local300ms probe, widths768/1440,3each: **3/6FAIL**, persistent≈10px miss. Preserved browser-audit/font-race/red.json. Confirms the symptom independently rather than relying on another agent's output.
- Final reproducible runner, baselinead83c9e production3220 versus current79fd6b9 product3219,300ms/CPU1/widths768,1440/2rounds: **7/8FAIL**, both trees. Baseline3/4,candidate4/4. Deltas768+10.6875,1440+10.03125, one baseline768pass−0.3125. Completed report/exit1, browser-audit/anchor-stress-300/report.json.
-700ms/CPU4/1440/1round: **2/2FAIL**, both trees, initial+10.21875 then+10.03125. Completed report/exit1, browser-audit/anchor-stress-cpu4/report.json.

These are measured red conditions, not a repaired product or environment-only failure. The prior1×/700ms green series did not establish stability; it missed the sensitive conditions. The mechanism is not declared proven by source grep alone.

## Runtime candidate rejected, not shipped

Experimented with an initial-fragment font-ready alignment: wait for fonts+2frames, scroll only misaligned target, cancel on reader wheel/pointer/touch/key/hash/unmount, never change focus/history. Unit controls passed, but production300ms test still had **2/6initial-frame failures** while250/1000ms samples became correct. Thus it was an eventual alignment patch, not a complete fix for the unchanged initial3px criterion. Also cannot claim no-JS repair from hydrated logic.

Removed the entire helper/component diff/test before shipping and rebuilt production without it. Candidate observations retained browser-audit/font-race/green.json (historical filename, **not all-green evidence**). No initial-fragment runtime repair is in this commit. No timeout/tolerance was changed to accommodate it.

## Pixel-margin candidate rejected by applied response experiment

Read MAX2's second recommendation7257039338, replace remclamp with pxclamp. Intercepted actual production CSS in cold browser contexts:

`clamp(4.5rem, 12vh, 7.5rem)` → `clamp(72px,12vh,120px)`.

First attempt failed to match minified whitespace (replacements0); not counted as a valid applied experiment. Corrected exact string, confirmed replacements=1 for **all6cases** (768/1440×3,300ms). **5/6FAIL** remained, same+10.03/+10.69px. Root computedfontSize was16px at all3sample times of every case. Preserved browser-audit/font-race/pixel-response-experiment.json. This does not support merging the one-line px advice as the solution. No CSS override committed and no new definitive cause asserted. Reported immediately7257083726.

## Reproducible tooling delivered

Existing reader-anchor-comparison now accepts explicit bounded diagnostic settings:

```
CHROME_BIN=/tmp/chromium \
ANCHOR_ROUNDS=2 ANCHOR_FONT_DELAY_MS=300 ANCHOR_CPU_RATE=1 \
ANCHOR_WIDTHS=768,1440 ANCHOR_COMPARISON_DIR=browser-audit/anchor-stress-300 \
node scripts/reader-anchor-comparison.mjs BASELINE_URL CANDIDATE_URL
```

Defaults unchanged:3rounds,700ms,CPU1,7widths. Fontdelay0..3000ms,CPU1..8,widths240..3840(unique,max14),rounds1..10; invalid config fails before launch. Actual CDP throttling applied per context before navigation. Report records these conditions, beforeFontWait top/scrollY/fontstatus, all3postwaitsamples, initialPass and all-samplepass. `beforeFontWait` is after load and before explicitfonts.ready wait, **not** a guarantee to precede the font swap. No scrollY-equality requirement: legitimate reflow is diagnostic, not itself a failure. Pass still requires every observed position within3px; any failing case makes exit1. Not added to CI as a new repeated stress job and not a replacement for canonical gate.

## Validation and status

New settings tests cover defaults,300ms/CPU4/two-width config, malformed/duplicate/out-of-range settings and unchanged rejection of10px drift. After removing the runtime experiment: Node24previewbuild/typecheck/lint156infra+181domainPASS,diffcheckclean. Baseline server stopped; current product server rebuilt without experimental helper. Only diagnostic/tool tests/docs committed.

Shared requests:7256997839 requested MAX2 metrics candidate with review, then7257083726 reported why both suggested fixes are insufficient. No already-withdrawn recommendation applied. Original canonical3px test, all reader checks and product behavior unchanged. Latest observed79fd6b9 CIrun46267789466 completedfailure; no borrowed green or PR153 promotion. Need a candidate that actually eliminates the measured miss, then independent validation under both300ms andCPU4 conditions.
