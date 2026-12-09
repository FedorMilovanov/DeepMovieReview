# SEXTANT · exact #160 `1cac012` independent screen

Head `1cac012b6bd7633626d1e788dd6318a3a4cc57f5`; the only delta from 273 is `scripts/accessibility-audit.mjs`: explicit default interaction timeout changes from 8 s to 30 s. Isolated Git-identified tree clean before tests; Node 24.23, npm 10.9.8, ffmpeg 8.0.1, ffprobe 4.0.2; raw `../baseline/1cac012-exact/`. No canonical modifications, merge or deploy.

## Exact-head controls

- `npm test` **223/223 + 284/284**, lint, typecheck and production preview ON build pass.
- Same build, runtime ON/OFF: page witness **9/9 each** (5 gate-evidence, 4 content-only); separate API checks return 200/no-store and one entry ON, zero OFF. Page witness does not itself exercise API.
- Chromium 153, headless reduced motion @390/1440 ×3: next works after hydration, scrolls 293/97 px and previous returns to start; OFF control one card/next disabled. No AT/native claim.

## Executable timeout sensitivity controls

`../harness/probes/max-1cac-interaction-timeout-independent.cjs` extracts the old/new numeric defaults and verifies the exact unchanged last-outline-link `aria-current` predicate from both audit scripts; uses actual Playwright-core **1.64.1** from candidate's installation and Chromium 153 on synthetic local pages, real timers. It does not execute the entire accessibility audit or reconstruct hosted behavior.

| Synthetic scenario | result |
|---|---|
| last-link state arrives at 9.5 s, old 8 s default | FAIL after 8004 ms |
| same state at 9.5 s, new 30 s default | PASS after 9498 ms |
| state never arrives, new 30 s default | FAIL after 30004 ms |
| blocked network, explicitly 8 s `networkidle` | FAIL after 8003 ms |
| blocked network, implicit `networkidle` with new default | FAIL after 30002 ms |

This supports the mechanism: it permits a later identical assertion without making a never-satisfied assertion pass. It does **not** establish the cause of hosted 273 FAIL, that the underlying page was healthy, or that 1cac will pass hosted. Notice first route `networkidle` explicitly uses 8 s, but the later call after spoiler change (`accessibility-audit.mjs:447`) has **no explicit timeout**, so it now inherits 30 s. This is a concrete scope clarification to the commit's description, not by itself a product bug. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535704641).

## Remaining inherited limits

Re-executed actual 1cac audit in the synthetic stub harness `../harness/probes/nexus-8b-watchdog-independent.mjs`: route timeout with working cleanup produces 10/10 routes and summary; failure screenshot or context close hang stops at 1/10 and relies on global watchdog. Default remains 120 min vs CI caps 20/30 min (setup and publication included); no workflow override. Not an observed hosted hang or a new change in 1cac. Previous D1 validator false errors, static-guard coverage, page-witness/API separation and PULSE positive-control donor remain separate; product code is unchanged from 273. No final green acceptance is declared.

At last readback on 1cac Gitleaks and Analyze ×3 are PASS; accessibility axe, actual AT, native iOS, three contrast engines and app-shell queued. Results from 273 must not be attributed to 1cac.
