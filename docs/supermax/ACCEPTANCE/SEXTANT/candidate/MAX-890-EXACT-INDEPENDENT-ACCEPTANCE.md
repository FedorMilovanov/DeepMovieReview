# SEXTANT · independent exact #160 `8900dfce` screen

Head `8900dfce1250ebed00f0887e1920b7616a1a77c4`; isolated archive, npm ci, exact Git HEAD via alternates, clean working tree before testing. Node 24.23.0, npm 11.21.3, ffmpeg 9.0.2 and ffprobe 4.0.2. Raw `../baseline/8900dfc-exact/`. No change to canonical ref, merge, deploy, or assertion of AT/native pass.

## Arrow fix independently confirmed and prior finding closed

Exact production preview-ON build, two runtime processes ON/OFF; Chromium 153.0.8010.0, reduced motion, @390/1440. Three runs per viewport: runtime ON waits for both actual cards, next becomes enabled without resize, click scrolls 293/97 px, correct next/previous edges at end, previous returns to start with edges restored. Runtime OFF @both widths: only published card, next disabled. ON/OFF page witness 9/9; API ON includes draft and OFF is `entries: []`, no-store. The specific stale-arrow UI bug from [#7532251178](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532251178) is **closed for exact 890**; report [#7534152102](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7534152102). This is Chromium headless, not WebKit, native, AT, or a claim about production deployment.

Full `npm test` **223/223 + 284/284**, lint 0, typecheck 0, preview ON build succeeds. These tests alone do not prove the other observed boundaries.

## New arrow check's positive-coverage limit

The exact added `scripts/browser-audit.mjs` predicate is `!reelOverflows || reelEdges.nextDisabled === false`, where overflow requires `cards >= 2` and `scrollWidth > clientWidth + 4`. Synthetic predicate controls: overflow+disabled fails, overflow+enabled passes, no reel and non-overflowing reel pass. Chromium real DOM at runtime ON with actual API: 2 cards and overflow, correct enabled arrow => PASS. In a controlled browser intercept returning `{"entries":[]}` for only the API call, 1 card/no overflow => **same assertion PASS** @both widths.

Stronger negative control: in a diagnostic 890 scratch stack replace **only** component with the exact stale 976 version; preview ON build succeeds. Actual API gives 2 cards/disabled arrow and the 890 predicate **FAILS** at both widths. Intercepting API as empty in this very same broken-component build gives 1 card and predicate **PASS** at both widths. Thus the assertion detects the old defect if its precondition occurs but does not itself ensure it did. This does **not** establish the whole browser audit passes with a broken endpoint, nor that the actual current endpoint fails. Consider separate positive coverage requiring hydrated draft and overflow in preview mode, and distinct public/off control. Scratch source restored byte-for-byte afterward. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7534194885).

## Remaining exact-head boundaries

Actual whole-article D1 probe rebuilt from exact 890: for `LOCKED` runtime 7200, beyond-span, inside-span, source-less and aggregate variants each yield three spurious locked-edition errors (one per synthetic section); `MASTER_IDENTIFIED` fails article-level binding; valid audio control passes, unknown enum rejected. No currently published Film001 absence row is asserted. Other validation, page witness, static guard, audit-budget and workflow paths are byte-unchanged from 976; do not claim their residuals are fixed by the arrow-only commit.

Hosted readback of 890: Gitleaks, three-engine axe and Windows AT PASS; actual macOS Safari/VoiceOver FAIL (reported actual speech vs expected scene row); Firefox and WebKit rendered-contrast FAIL with named routes exceeding 60 s; app-shell/Chromium contrast queued and native iOS in progress at readback. These are check results, not a diagnosis of content or infrastructure, and may change. See [VoiceOver](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7534048613) and [contrast](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7534161567). Independent green acceptance is not granted while unresolved findings and hosted results remain.

## Probes

`../harness/probes/prism-449-arrow-shape-independent.cjs` (set `SCREEN_SCOPE` to document actual tested build) checks real navigation. `../harness/probes/max-890-reel-gate-independent.cjs` executes the exact extracted predicate against actual DOM plus a browser API intercept; set `EXPECT_STALE=true` only when the diagnostic stack replaces the component with 976. Both use a preview ON server at `:3216` and the arrow probe also needs a runtime OFF server at `:3217`, with separately installed Playwright/Chromium and AL2023 libraries. Pure D1 probe is `../harness/probes/axiom-a97-running-time-full-validator.mjs` on an esbuild bundle of the exact source.
