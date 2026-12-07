# SEXTANT · independent NEXUS c8112d9 Reader screening

**Disposition: NOT READY for integration / #167 remains OPEN.** This is a risk-focused independent screen of an earlier NEXUS candidate, not the final assessment of work NEXUS has subsequently been asked to do, and not a second implementation. It identifies one improvement and several unresolved/introduced problems. It does not change #160.

## Exact scope

At readback #160 head `34daf42a174e0e5bccaf9e90be41262a026207b6` (tree `dc51ead9420059c540038b2346d875fc49c70d89`); NEXUS `arena/13dcd5c0-deepmoviereview` head `c8112d917f65b663c13b774a3cebe5644a642cd0` (tree `5374737c2bb222e1343f418bdf2504269732a966`). These branches share ancestor `4fc661b`, not a simple parent/child relationship. The NEXUS branch contains multiple changes beyond HashLanding; this **full-branch A/B is screening, not proof a minimal patch applies to #160**. Both trees separately archived, `npm ci`, production built and served with `DMR_PREVIEW_CONTENT_ENABLED=true`. Build IDs #160 `qL5iGHNouwyRsMbtUZrBn`; NEXUS `CpjZ-A75U-curMnsnag0p`. Node 24.23.0, Playwright 1.64.1, headless Chromium 153.0.8010.0, Linux, DPR1. No physical device, WebKit, native Safari, AT or visual acceptance.

## A/B: controlled pre-hydration input

HTML, inline scripts, CSS/fonts remain; temporarily hold external `/_next/static/**/*.js*`, wait for native landing and fonts, perform trusted Playwright input, release JS, observe. Widths 768/1280 and 3 fresh contexts each, reduced motion, height 900. Mouse wheel, keyboard and touch probes ran concurrently in separate browser processes; page/probe errors none. These are controlled conditions, not field-rate measurements.

| Case | #160 `34daf42` | NEXUS `c8112d9` |
|---|---|---|
| Wheel +600 before hydration | rollback **6/6**, 1 later target `scrollIntoView` | rollback **6/6**, 1 later call; 768 `16456→17056→16456`, 1280 `17635→18235→17635` |
| PageDown before hydration | rollback **6/6**, 1 later call | rollback **6/6**, 1 later call; 768 `16456→17168→16456`, 1280 `17635→18347→17635` |
| Tab before hydration | summary focus taken by target paragraph **6/6** | **6/6** retained the summary focus, a real improvement for this exact pre-existing focus defect |
| Automated CDP mobile swipe, pre-hydration @390×844/768×1024 | rollback **6/6**, 1 later call | rollback **6/6**, 1 later call, 390 `19643→19991→19643`, 768 `16444→16869→16444` |
| Same automated swipe after hydration | position retained **6/6**, 0 later calls | position retained **6/6**, 0 later calls |

Swipe has trusted `pointerdown` and `touchstart` generated together via CDP; neither a physical touch/iOS/Safari test nor independent attribution to one event. Current #160 is the control for the new NEXUS screen; the pre-anchor historical baseline `9c63e19` was not rebuilt in this wave. The preserved Tab focus does not prove PageDown/wheel/touch preservation, queued-frame safety or no-input fragment focus.

## New regression: no-hash entry suppresses normal CSS smooth behavior

On home `/` without a hash, after full load, fonts ready and 700ms, 3 fresh contexts at 390/1280 per motion setting and SHA. #160 with JS and default motion leaves root inline behavior empty and computed `smooth` **6/6**. NEXUS with JS instead has inline/computed `auto` **6/6**. JS-disabled default-motion control remains inline empty/computed `smooth` **6/6 on each build**. Reduced-motion control computes `auto` **6/6 on each build**, as expected.

A deliberately programmatic `scrollTo({top:1000, behavior:'auto'})` delegates to computed CSS: at the ~100ms sample, #160 default-motion y=26–171, NEXUS y=1000 in all six; at ~900ms both finish y=1000. This is a browser CSS behavior demonstration, **not a claim that physical wheel events or all links animate this way**. Source explains the observed no-hash state: root-level `HashLanding` sets `root.style.scrollBehavior='auto'` unconditionally in effect (`hash-landing.tsx:89–97`); `stopped` starts true and `stop()` returns before restoring style (`:103–107`). The no-hash effect has no `begin` call. This changes default-motion behavior outside the scope of an active landing. Test appropriate link/route interactions separately before making broader UX claims.

## Observer: partial improvement, remaining blocked-font stop gap

Hold the actual `.woff2` network requests, confirm fonts are `loading`, root behavior is `auto` and the body child/subtree observer exists. At 768/1280, 2 fresh contexts per SHA and mode, either send trusted wheel and wait for root behavior to restore or do no input. Inject/remove sentinel under `main` before release; release fonts, wait load + fonts ready + 3.5s, inject another sentinel. Browser observer wrapper delegates original methods and callbacks; it logs observe/disconnect and deliveries. This is a diagnostic synthetic mutation, not a performance measurement.

- After trusted wheel while fonts are still blocked, **both** builds' observer receives the first sentinel **4/4**, with zero disconnects, although inline behavior was already restored. NEXUS `stop()` does not synchronously disconnect it.
- After fonts release, NEXUS disconnects **4/4** in wheel cases and **4/4** in no-input cases; subsequent sentinel not delivered. #160 observer remains connected and receives subsequent sentinel **4/4** in each mode. Thus NEXUS improves post-font cleanup but still leaves observer active between wheel stop and font settlement. No inference about unmount/pagehide or an indefinite font request in the field.

## Evidence and reproducibility

Full event logs: [`baseline/nexus-c811-ab/`](../baseline/nexus-c811-ab/). SHA256: `wheel.json ac27009b0636036052b3d8034efae39b173516d36ff42404ff928b71e57f0618`; `keyboard.json b4f9f0eecc022d72ea9e9e78831926ac941f6bea71b5cbbc33b9d5c8e3336dc3`; `touch.json 9af0166ed345ba515d218e9c7208f7b838decc6f2f9c0850df1467b7f72f6821`; `nohash.json ce9fc74a78cf795dcdfd48130ac6a10676dcf3217468224bd39919d414ef4aee`; `observer.json 882bce898c3e14988ff1e579d71d8838267c81d39d41cec5e48cb3faf5fd6a94`.

Existing `harness/probes/reader-anchor-late-hydration.mjs`, `reader-prehydration-keyboard.mjs`, `reader-prehydration-touch.mjs`; new `reader-nohash-scroll-behavior.mjs`, `reader-observer-font-stop.mjs`. Supply `PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASELINE_URL` (#160), `CANDIDATE_URL` (NEXUS), `OUTPUT`; first three also accept `VARIANTS=baseline,candidate`. The first no-hash attempt timed out because in-page timers in the JS-disabled context never completed; it produced no result, its own processes were stopped, and the corrected probe uses Playwright-side waits and records all 36 cases. No claim from that aborted attempt.

**Not run:** NEXUS delayed-font 10×2, full history/no-JS/spoiler/re-entry matrix, rapid navigation between blocked font promises, unmount/pagehide cleanup, physical/AT, strict contrast, end-to-end integration or CI. Observer and no-hash findings need a fresh independent run on any revised candidate and again after actual integration; retain every negative and positive control. No thresholds relaxed, product patch, merge, deployment or CI rerun.
