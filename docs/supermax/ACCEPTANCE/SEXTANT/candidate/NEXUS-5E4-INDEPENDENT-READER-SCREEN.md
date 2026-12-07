# SEXTANT cycle 70 — NEXUS `5e4ef80` independent Reader screen

**Disposition: NOT READY for integration / #167 OPEN / #160 HOLD.** The revised NEXUS produces useful controlled focus and observer improvements, and its new disclosure/citation paths work in this sample. The independently observed pre-hydration wheel, PageDown and emulated touch rollback remains on the tested head; root smooth scrolling remains suppressed on ordinary no-fragment pages. None of these is an iOS or field-frequency result.

## Exact scope and environment

Clean archives of #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` and NEXUS `5e4ef8042ac04e333891185f6e8e4856cabf7429`, separately `npm ci --no-audit --no-fund` and production preview build with `DMR_PREVIEW_CONTENT_ENABLED=true` and `DMR_SITE_INDEXING_ENABLED=false`. They share common ancestor `4fc661b` and NEXUS includes other changes: **full-branch A/B, not portable patch or integrated #160**. Builds `BdvDZUYLH3r__asD14tJx` and `Td_RZdunASXmsNpkbW_vg`. Linux, Node 24.23.0, npm 10.9.8, Playwright-core 1.64.1, headless Chromium **158.0.8127.0** (Sparticuz npm package with bundled Linux compatibility libraries), DPR 1. Browser is not the previously tested Chromium 153, and not native Safari/WebKit/AT. Build/installation logs, all raw result rows and environment are under [`baseline/nexus-5e4-ab/`](../baseline/nexus-5e4-ab/).

Controlled probes ran in fresh contexts on separate production servers. Wheel and no-hash probes ran in parallel; keyboard and observer probes ran in parallel; disclosure and citation probes ran in parallel. Touch and cross-route probes ran separately. Parallel host load can affect timing; no statistical field incidence is inferred.

## Trusted pre-hydration input

Hold only Next external JS requests, allow HTML/CSS/inline scripts and fonts, do the trusted input, then release JS. Reduced motion; widths 768/1280 for wheel/keys, three fresh contexts per width. CDP touch uses mobile emulation at 390×844 and 768×1024, three per width/phase.

| Case | #160 `34daf42` | NEXUS `5e4ef80` |
|---|---|---|
| Wheel +600 **before** hydration | fragment rollback **6/6**, one later target `scrollIntoView` | rollback **6/6**, one later call |
| PageDown **before** hydration | rollback **6/6**, one later call | rollback **6/6**, one later call |
| Tab **before** hydration | summary focus lost to target paragraph **6/6** | summary focus retained **6/6** |
| CDP swipe **before** hydration | rollback **6/6**, one later call | rollback **6/6**, one later call |
| same CDP swipe **after** hydration | position preserved within 5px **6/6**, zero later calls | position preserved within 5px **6/6**, zero later calls |

At 390 pre-hydration, each swipe went `19643 → 19991 → 19643`; at 768, `16444 → 16869 → 16444` on both. CDP dispatched trusted `touchstart` and `pointerdown` together; not physical touch, independent event causation, iOS, Safari, or a normal network rate. The #160 Tab problem is pre-existing, not introduced by NEXUS. Previously tested old `9c63e19` baseline was **not** rebuilt in this wave. Full traces: `wheel.json`, `keyboard.json`, `touch.json`.

## No-fragment and observer controls

At `/` with no fragment, widths 390/1280, three contexts/width/mode/SHA. After JS-on default-motion load, #160 inline scroll behavior empty/computed `smooth` **6/6**; NEXUS inline/computed `auto` **6/6**. Reduced-motion JS-on computes auto **6/6 per SHA**; JS-off default motion computes smooth **6/6 per SHA**. Programmatic CSS-governed `scrollTo({top:1000, behavior:'auto'})` at ~100ms was y=0–98 on #160 versus y=1000 on all six NEXUS cases; both ended at 1000. This demonstrates an effect on that programmatic operation, not all links or physical wheel. On source inspection, the root owner still sets inline `auto` before a landing and initial `stop()` returns while `stopped=true`. `nohash.json` has 36 cases.

Hold actual `.woff2` requests, then compare trusted wheel and no-input controls (2 rounds × 768/1280 per SHA/mode). Sentinel DOM mutations after cancellation but before font release reach the BODY subtree observer **4/4 per SHA** in wheel cases. After fonts are released, another sentinel reaches #160 **4/4**, NEXUS **0/4**; in no-input cases it is likewise #160 **4/4**, NEXUS **0/4**. This confirms timely-after-font-release cleanup improvement but not synchronous cleanup during blocked fonts, post-unmount behavior, real-world font duration, or performance impact. `observer.json` contains all 16 cases.

## Newly changed behavior — narrow positive and baseline controls

- Cold URL naming the `<details>` itself (`#truman-article-craft-windows` and `#truman-article-corrections`), JS-on, 2 rounds × 2 widths × 2 IDs: each disclosure open and table `checkVisibility` true **8/8 per SHA**; target top 193.86–194.25px. JS-off both remain closed, `checkVisibility` false **8/8 per SHA**. Thus this scenario works on revised NEXUS but was already supported by exact #160; do not claim a new improvement over #160. JS-off observations are controls, not a blanket no-JS accessibility verdict. `details-final.json` has 32 cases.
- Real same-document citation: open the appendix by clicking its native summary, programmatically focus a visible citation anchor as keyboard setup, then Playwright Enter. At 768/1280 × 2 rounds, both SHAs navigated to `#evidence-truman-ev-dialog` and focus landed on its `TR` **4/4 per SHA**; appendix remained open. This is not a full Tab traversal or a screen-reader test. `citation-final.json` has 8 cases.
- From `/films/the-truman-show/dive?spoilers=full`, activate the actual “Все улики” link to `#film-evidence-appendix` using keyboard Enter after setting focus, or a pointer click, 2 rounds × 2 widths. Both SHA/method combinations reach the article, open the appendix and focus its details **4/4**, top 176.02–176.12px. This checks one cross-route path, not Back/Forward, all spoiler levels, or all links. `crossroute.json` has 16 cases.

All final probes report `errors: []`. An initial combined disclosure/citation run timed out at the shell limit and emitted no result. Split the work with bounded per-case timeouts: the first keyboard-only probe had 4 selector timeouts (`citation-first.json`) because the appendix was closed; opening it with the actual summary before selecting the citation fixed the setup. The preliminary detail probe used bounding-box height to infer table visibility, which is unreliable in a closed `<details>`; it is **not used** for the results above. Final probe uses `checkVisibility` and separately records the native `open` property.

## Reproduction and limitations

With both production builds served, set `PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASELINE_URL`, `CANDIDATE_URL`, `OUTPUT`, and any browser library path; run the existing probes `reader-anchor-late-hydration.mjs`, `reader-prehydration-keyboard.mjs`, `reader-prehydration-touch.mjs`, `reader-nohash-scroll-behavior.mjs`, `reader-observer-font-stop.mjs`. New focused probes: [`nexus-fragment-specific-controls.mjs`](../harness/probes/nexus-fragment-specific-controls.mjs) with `ONLY=detail` and `ONLY=keyboard` separately, `ROUNDS=2`; [`nexus-crossroute-citation.mjs`](../harness/probes/nexus-crossroute-citation.mjs) with `ROUNDS=2`. All probes use actual production responses and delegate native browser methods; setting focus to start keyboard tests is disclosed above.

No 700ms delayed-font 10×2 comparator, fresh Back/Forward matrix, blocked-font rapid cross-route re-entry, unmount/pagehide, physical hardware, native iOS, AT, WebKit or complete CI/build-to-release acceptance was run for NEXUS. #160's WebKit contrast and native iOS checks still fail. No product code, gates, #160 or main modified, no CI rerun, PR, merge or deployment.

The two preserved build logs contain Next's original carriage-return progress lines; staged whitespace checking excluded only those verbatim logs rather than modifying the raw output.

During readback NEXUS advanced to `e7c7954d904880b17888a1f177ab014e2b0e2a5e`, changing `scripts/lib/contrast-pixels.mjs` and `scripts/lib/ios-gesture-probe.mjs` only relative to the tested SHA. Its Reader implementation is unchanged in that diff, but **no runtime/build result here is relabelled as e7c7954**. The new contrast change accepts alpha 254, contrary to the strict opaque gate exercised in #165; no actual WebKit frame or mathematical/evidence basis was independently established for this relaxation here. It is outside this Reader screen and is not accepted by the positive navigation results above.
