# Independent DIVE context screen — PARALLAX `fb37146`

**Scope:** independent, synthetic local storage on isolated Linux production builds; not integrated acceptance. Exact #160 base `34daf42a174e0e5bccaf9e90be41262a026207b6`; PARALLAX `fb37146bdb98dbd30a28bd6998018fbd733638a4` supplies `patches/dive-context-progress-34daf42.patch` (SHA-256 `aceafb96b245a65b207fd98f9ef9e9f61c68e34cc779561475994e6338fbcde2`). The patch applied cleanly to the base archive. A comparison of `src` to the clean base showed only `src/lib/investigation-state.ts` and `src/components/investigation/film-quest-engine.tsx` differ. Both trees were separately installed, built and served locally with Node 24.23/npm 11.21; preview flag on. Chromium 143.0.7499.0, Playwright, same-document navigation verified with a window sentinel. The original and patched trees each had their own storage context.

## Independent controls

`harness/probes/dive-context-spa-independent.cjs`; raw outputs `baseline/parallax-fb37146/{base,patch}.json`. **Base PASS in that file means the negative control correctly reproduced the bug, not that base is safe:** after writing a synthetic FULL note and using the actual level control to navigate SPA to NONE, the original displays the FULL note. The patched tree displays blank at NONE, stores an independent NONE note, and restores each note on SPA round-trips.

Additional patched controls passed:

- Five levels retain five distinct notes across direct reloads.
- A legacy v1 record labeled NONE but containing synthetic ambiguous text remains hidden at NONE, appears at FULL, and its raw v1 bytes remain unchanged after a FULL edit; SPA return to NONE stays blank.
- Corrupt NONE bytes remain unchanged after editing with a warning; a healthy FULL context remains writable after navigating to it.
- Injected FULL `setItem` quota failure retains the temporary note and displays a warning. After restoring writes and navigating SPA to NONE, clicking a hypothesis neither displays nor persists the FULL marker in the NONE key.
- Explicit delete-all removes v1 and all five v2 keys, leaving an unrelated localStorage key intact.

Separately, the owner's unchanged `scripts/investigation-witness/context-progress-browser.cjs` passed all five reported cases against the patch, including sequential two-tab writes to separate acts; its output is `baseline/parallax-fb37146/author-witness.log`. This is replay of the owner oracle, not a second independent two-tab oracle.

## Boundaries and reproducibility

The checks do not establish atomic multi-tab behavior, simultaneous-write safety, deletion atomicity on failure, persistence after quota failure or navigation, selective migration, product/UX approval, accessibility, native iOS, WebKit/Firefox, full CI, or behavior on a later reconciled tree. The owner's documented localStorage races and data-retention trade-offs remain. Nothing was applied to #160, main, MAX or deployed.

For reproducibility, build and serve the base and the base plus exact patch separately, never against a deployment, then set `PROJECT_ROOT` to the installed candidate checkout, `BASE_URL` to each isolated server, `CHROMIUM_PATH` to Chromium 143, and `MODE=base` or `MODE=patch` before running the independent probe. Initial Chromium 138 from the npm package could not edit a textarea after it had been initially disabled; a standalone vanilla disabled-then-enabled control reproduced that browser behavior. It was discarded as an environment confounder; Chromium 143 passed the vanilla control before the recorded runs. No product defect is inferred from that discarded run.
