# SEXTANT · exact #160 `273ead87` independent acceptance screen

Candidate `273ead8734f367f7de4ea1370c3a3bd679632f4b`: only change relative to 890 is `scripts/accessibility-audit.mjs` route/global budget calibration. Tested in isolated Git-identified archive; Node 24.23, npm 10.9.8, ffmpeg 8.0.1, ffprobe 4.0.2. Raw `../baseline/273ead8-exact/` and `../baseline/273ead8-watchdog/`. The exact tree was clean for builds/tests; subsequent PULSE patch was applied to a disposable source copy, not canonical.

## Exact candidate

- `npm ci`, **223/223 + 284/284** tests, lint, typecheck and production preview ON build pass. (A shell postprocessing grep initially returned 1 because Node's reporter uses `ℹ` rather than `#`; test log shows both suites have zero failures.)
- Same build with runtime ON/OFF: page witness **9/9** in each mode (5 gate-evidence, 4 content-assertion-only). The witness does not itself cover the API.
- Chromium 153 headless, reduced motion, runtime ON 390/1440 ×3: real async draft card, next enabled and clickable, scroll 293/97 px, return to start; OFF one published card and next disabled. No claim for native/AT or all browsers.

## 120-minute watchdog vs CI caps

Source `accessibility-audit.mjs` SHA-256 `a022cc9153f38e6ac415212cd46ad70c7ed7036f611f733166a8e33c96b8aaa6`. Reran `../harness/probes/nexus-8b-watchdog-independent.mjs` against exact source, real Node timers and stubbed Playwright/axe: injected route-timeout with working cleanup reaches 10/10 routes and writes failing summary; stalled failure screenshot **or** context close stops at 1/10 and writes failing summary only when the global watchdog expires. CI has no default global override: 120 min exceeds the axe job's **20 min** and each rendered contrast job's **30 min**, including setup and publication. Consequently these synthetic stuck-cleanup scenarios can outlive the job and the internal summary guarantee is not established. This is arithmetic + controlled failure injection, not an observed 273 hosted hang. 30×180 s = 90 min and 10×180 s = 30 min also do not fit those job caps including setup; the existing route×30<audit assertion does not test this. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535408691).

## PULSE `fc049118` 0002, separately screened

The donor patch applies cleanly to 273 (only `scripts/browser-audit.mjs`, +25 lines) but is not present in canonical 273. `../harness/probes/pulse-fc049-positive-control-independent.cjs` executes exactly the four extracted assertions against real DOM on the exact build, in Chromium 153 @390/1440. Actual ON and actual OFF: 4/4 each. Synthetic empty ON API: the added positive-coverage checks fail (2/4), closing my specific vacuity counterexample for those assertions. Synthetic disabled next on otherwise healthy ON: original arrow check fails (1/4). A different synthetic API substitutes a validly shaped wrong title/slug while preserving the other fields: rendered card shows the wrong title, but **4/4 assertions pass**, because they assert count rather than identity. This is a separate limited sensitivity finding, not an actual incorrect current API or a claim that the *full* browser audit passes the mutant. [Handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535520547).

## Hosted readback / outline diagnostic

At readback, exact 273 [Chromium contrast](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/48190382927/job/147916339843) FAIL: `chromium-1440-3 /films/the-truman-show?spoilers=full`, `waitForFunction` 8 s at line 334 waiting for last outline link's `aria-current` following last-section scroll. This is not a 180 s route-budget timeout or a direct contrast violation. Firefox contrast and both actual desktop AT jobs PASS; iOS, WebKit contrast and app-shell remain in progress at that readback. No inference about the cause of the hosted fail.

Independent local **approximation**, not the complete failing audit: `../harness/probes/max-273-outline-approx-independent.cjs` repeats the explicit section jumps, viewport change, outline open/Escape, disclosure toggles and final `aria-current` check in Chromium 153 @1440 ×3; all three pass. It omits the axe scans, rendered pixel assessments, and screenshot work and is not the hosted timing/load, so it neither reproduces nor disproves the hosted finding, and does not establish a flaky or product cause. Raw `outline-approx.json`.

No independent final acceptance, canonical modifications, merge or deploy. Product/domain, native and accessibility decisions stay with their owners.
