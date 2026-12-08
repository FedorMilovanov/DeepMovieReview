# SEXTANT · independent screen of #160 exact `97607faf`

Candidate `97607faf8a1f3b79becb2bae8a16a221c2fc496d`; readback after [8b exact screen](MAX-8B4-EXACT-INDEPENDENT-ACCEPTANCE.md). The only tracked delta from 8b is `scripts/accessibility-audit.mjs` (route/audit budget numbers); previous screens of unchanged source remain relevant. To avoid presenting a prior build as current, updated isolated git archive to exact HEAD, verified clean index/worktree, and rebuilt/retested. Raw `../baseline/97607fa-exact/`; probes alongside prior 8b evidence. No changes to foreign refs, no merge/deploy.

## Exact 976 local results

- Node 24.23.0, npm 11.21.3, ffmpeg 9.0.2, ffprobe 4.0.2; `npm test` **223/223 + 284/284**, lint 0, typecheck 0; build with preview ON and OFF each succeeds.
- Both built artifacts, each with runtime ON and OFF: existing witness PASS 9/9 (5 gate-evidence and 4 content-only); runtime ON API serves draft, OFF API `entries: []`, no-store response. OFF-build static JS: 33 files, zero literal title/slug matches. ON build actual Chromium 153.0.8010.0, reduced motion: **3/3 per 390 and 1440** disabled next arrow after async draft appears; click fails; resize causes enable and successful scrolling 293/97 px.
- Exact 976 witness: HTTP proxy substituting only API with real ON JSON over OFF server passes witness 9/9; separate HTML marker mutant fails with exit 1. Controlled regression, not a real current API leak. Browser rendering of the same mutant was measured on the prior source-identical 8b artifact, not repeated on 976.
- D1 full-validator and D3 static-guard results are from exact 8b and relevant exact source is unchanged at 976; not claimed as a newly compiled probe on 976. At 8b a whole LOCKED article still cannot carry a running-time absence, and three synthetic static-route guard counterexamples returned zero violations. Current Film001 has no such absence row.

## Watchdog and CI ceilings

Independent actual 976 audit module with fake Playwright/axe and real Node timers (overridden 25 ms route / 700 ms global): with responsive cleanup, all 10 routes start and summary is written promptly; with artificially hung screenshot or context close, one route starts and repaired watchdog writes summary before nonzero exit. Writer recursion and uncleared normal watchdog are fixed; cleanup stalls remain outside route race and this is not a claim of a particular hosted failure.

Default watchdog is now 45 minutes, while exact workflow `accessibility-axe` job cap is 20 minutes and each `rendered-contrast` job cap is 30 minutes. Checkout/install/build consume part of each job. On a global/cleanup stall the hosted job may terminate before the watchdog writes its evidence; 30 × 60 seconds is already 30 minutes before overhead. Current source-only budget test 7/7 only compares `route × 30 < audit`; it does not enforce the CI cap. This independently confirms PROVENANCE's [#7532367905](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532367905). It is arithmetic/source evidence, not an observed 976 hosted timeout; do not infer the reason for any later hosted result. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532377904).

## Disposition

Preview defect, API witness blind spot, D1/guard limits and CI-cap inconsistency require repair or explicit owner disposition; the test matrix does not prove absence of regressions beyond its controls. Independent green acceptance is **not granted**. Hosted result for this exact head must be checked independently; no AT, iOS, WebKit, production, or deployment verdict follows. [Exact-head handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532435548).
