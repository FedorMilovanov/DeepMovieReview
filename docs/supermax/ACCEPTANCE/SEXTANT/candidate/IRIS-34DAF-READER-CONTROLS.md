# SEXTANT · exact-head Reader controls: delayed fonts, navigation and no JavaScript

## Provenance and scope

Two independently archived and built production trees, `npm ci`, `DMR_PREVIEW_CONTENT_ENABLED=true` at build/start: current #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`, build `IGjU0-EZatZmmC4gVxaed`, and historical baseline `9c63e19e9ae6032e2510c762e6d74f5d97593f78`, fresh build `gDObJzZEuzUcxzGvNBvsv`. Node 24.23.0, Next 16.4.5, Playwright 1.64.1, headless Chromium 153.0.8010.0 on Linux, DPR1, viewport height 900, reduced motion, browser zoom 100%. This is not WebKit, physical-device, AT or visual acceptance. No product modification.

## 1. No-input cold landing with delayed fonts

The candidate's existing `scripts/reader-anchor-comparison.mjs` compares the two separate servers, 10 rounds × 768/1280 × 2 SHA = **40 fresh contexts**. Alternate order each round. Six actual `.woff2` requests per context delayed 700ms; CPU rate 1. Target `/films/the-truman-show?spoilers=full#truman-article-camera-film`. Three samples after `document.fonts.ready` and two animation frames, then +250ms and +750ms (sequential); all three must have fonts loaded and `abs(top − expected) ≤ 3px`. The report completed and has no harness exceptions. The combined command exited **1**, because baseline has two failures; neither hidden nor retried.

| Build | 768 | 1280 | Observations |
|---|---:|---:|---|
| `34daf42` | 10/10 | 10/10 | Max absolute offset across all candidate samples: 0.40625px at 768, 0.046875px at 1280. |
| `9c63e19` | 9/10 | 9/10 | Round 5/768 top −461.40625 vs expected 194 (−655.40625px), round 6/1280 top −726.046875 vs 194 (−920.046875px); all three samples unchanged in each failure. Fonts loaded. |

An exploratory navigation probe ran concurrently during roughly the first 27 seconds of this 96-second series; the remaining series ran alone. The exact relationship between host load and individual failure is unknown, so this is a limited local observation, not a field incidence or causal proof. Measurements end approximately 1 second after font readiness, not the full hold lifetime. Current build meets this sampled delayed-font criterion, but its **pre-hydration input and focus regressions still fail**; see [separate exact-head witness](IRIS-34DAF-READER-WITNESS.md). The overall issue is not closed.

## 2. Normal hash navigation and history, with JS

Fresh contexts: 2 SHAs × 2 widths × 3 rounds. No input on cold fragment entry, wait for fonts and 3.2s; click the real `Сцены и источники ↓` link to `#film-evidence-appendix`; browser Back and Forward; 750ms after each. All 12 completed without page/probe errors and had expected hashes in all four states.

On **current SHA**, 6/6 initial article landings and Back returns place target within 0.407px of expected 194px, with the target paragraph focused. 6/6 link clicks and Forward returns show the appendix target within 0.125px of expected 176px, focus on the appendix, and its native `details` open. The same measurements held in the 6 baseline cases. This is a narrow Chromium link/history observation, not proof of every navigation, spoiler, hashchange or assistive-technology path. Probe checks hashes and targets and records measurements; these numerical claims were computed from raw output, not blanket assertions built into the script.

## 3. No-JavaScript fallback

Same 12-case navigation matrix with JavaScript disabled in the browser context. Real link click, Back and Forward produced the expected hashes in 12/12. The appendix remains **closed** on click/Forward, unlike the JS-enabled case; its summary is visible and the browser is at maximum scroll, so target top is 538.125px at 768 and 638.390625px at 1280 instead of the CSS ideal 176px. This is a bottom-of-document scroll clamp, not evidence of a 362/462px positioning bug. No programmatic focus claim is made for no-JS.

Additional independent no-JS control, 2 SHAs × 2 widths × 3 contexts: after clicking that real link, clicking the native summary opens the appendix **12/12**, with links present in the DOM. This tests opening, not all links or their accessible names.

No-JS **initial** fragment geometry was not uniformly at the desired line: at `34daf42`, 1/3 at each width measured top ≈126px against expected 194px (roughly −67/−68px); the other four initial samples were within 0.41px. Baseline also showed this offset in 1/3 at 768 and 2/3 at 1280. Back returned within 0.41px in all cases. This is a small bounded sample with no diagnosed cause or visual occlusion assessment; do not call it a new candidate regression or unconditional no-JS geometry PASS. No delayed-font no-JS, JS-disabled keyboard/AT, spoofed/spoiler-gated links, page reload, bfcache or cross-browser checks were run.

## Evidence and reproduction

[Full raw](../baseline/iris-34daf-controls/): `font-comparison.json` SHA256 `e95279a1e16b8a0e70c001a59380129fa058ade120932e3b720a764b964962a3`; `font-comparison.log` `d86be4f4fbcf9e01c43c878ec4eb60a943ee5990f1035e8b80aeb7754dc81233`; `navigation.json` `e6acba14601cb6f7e278f3d229019b80d0f5f584d9dcaaf05cb02d9e6e7dd135`; `nojs-disclosure.json` `054458a45f109fd7787ad8855f1471b076b12461460f6861c17ce74018f556b9`.

Cold-font command in the candidate archive: `ANCHOR_ROUNDS=10 ANCHOR_WIDTHS=768,1280 ANCHOR_FONT_DELAY_MS=700 ANCHOR_CPU_RATE=1 ANCHOR_COMPARISON_DIR=<output> CHROME_BIN=<chromium> node scripts/reader-anchor-comparison.mjs <baseline-url> <candidate-url>`. For `harness/probes/reader-navigation-controls.mjs` and `reader-nojs-disclosure.mjs`, set `PLAYWRIGHT_MODULE`, `CHROME_BIN`, `BASELINE_URL`, `CANDIDATE_URL`, `OUTPUT`.

#160 remains HOLD: exact-head CI fails WebKit contrast and native iOS, #167 is OPEN, and positive no-input results do not override the early-input failure. No CI rerun, threshold relaxation, merge or deployment.
