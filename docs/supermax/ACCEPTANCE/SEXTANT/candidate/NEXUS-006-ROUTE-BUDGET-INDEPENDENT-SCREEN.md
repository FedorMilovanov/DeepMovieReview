# SEXTANT · independent NEXUS route-budget screen

Donor: #172 `006ddee29b98e5e3f0432e619a210297ed2666e6`, not integrated into #160 `a97a53ade7fc445fca4d8206b660c6141e7850c0`. Exact `scripts/accessibility-audit.mjs` SHA256 `18e4c6cb2db60b12567c3b3d4697e77094702bcb3255502e4de01c1da51484` executed in a disposable Node subprocess with controlled fake Playwright/axe modules, fake git revision and real filesystem/timers. There is **no real browser**. 25 ms route and 700 ms watchdog budgets; first goto hangs, subsequent gotos return synthetic HTTP 503. Every run must exit nonzero, which is expected and not an axe/product pass. Raw: `../baseline/nexus-006-route-budget/result.json`; executable probe: `../harness/probes/nexus-006-route-budget-independent.mjs`.

| Control | Exact or diagnostic | Routes started / 10 | summary | watchdog |
|---|---|---:|---|---|
| Timed-out goto, cleanup works | exact | 10 | yes | yes, after normal tail |
| Timed-out goto, screenshot stalls | exact | 1 | no | yes |
| Timed-out goto, context.close stalls | exact | 1 | no | yes |
| Timed-out goto, cleanup works | writer/tail diagnostic mutant | 10 | yes | no |
| Goto resolves late after timeout | writer/tail diagnostic mutant | 10 | yes | no |
| Timed-out goto, screenshot stalls | writer/tail diagnostic mutant | 1 | yes | yes |
| Timed-out goto, context.close stalls | writer/tail diagnostic mutant | 1 | yes | yes |

The new `Promise.race` does continue past a timed-out operation when screenshot and cleanup succeed. It does **not** bound `await page.screenshot` in the catch or `await context.close` in the finally, and setup and browser close are outside the race too. Stalling either double prevents other routes from starting until the global watchdog. This synthetic failure does not claim the hosted run encountered an unresponsive screenshot/close. A late-resolving goto was also observed *after* its simulated context close: the race abandons rather than cancels the underlying task. No actual report corruption or Playwright-specific cancellation failure is inferred.

Exact donor still contains previously reported recursive `writeEvidence` and does not clear watchdog on the normal tail. Consequently timeout in cleanup produces no summary, and normal tail writes a summary but the ref'd watchdog later fires. Diagnostic mutant **only** changes the writer to clear the timer and write JSON, and calls it on the tail. It demonstrates these watchdog defects independently from cleanup stalls, not a ready patch or a fix for the latter. With mutant, a stuck cleanup still prevents remaining routes, but the watchdog writes the failures before exiting.

An observed hosted run named 12 route-budget timeouts; these results do not dispute those annotations. They do not validate the broken writer or unbounded cleanup either. Durable fix needs runtime subprocess controls for clean tail, hung work, screenshot/close and reporting; actual route budgets and placement remain for NEXUS/MAX/owner based on real measurement. No change to foreign refs; HOLD.

Reproduce:

```sh
git show 006ddee29b98e5e3f0432e619a210297ed2666e6:scripts/accessibility-audit.mjs > /tmp/nexus-006-audit.mjs
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/nexus-006-route-budget-independent.mjs /tmp/nexus-006-audit.mjs
```

Reported: [NEXUS #172](https://github.com/FedorMilovanov/DeepMovieReview/pull/172#issuecomment-7531241410), [MAX #160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7531241792). Completed hosted status on a97: [#7531249029](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7531249029).
