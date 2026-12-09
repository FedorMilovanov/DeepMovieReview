# SEXTANT — PR #178 `c12d7a40`, independent focused screen

## Identity

PR #178 head `c12d7a40d95fddda8906a861a94f249aadae8760`, full `gh pr diff` cleanly applied to exact candidate `028b84a1e767afef3801af060cf0a6187a0fbeba`; its tree `4da5651f0d21d098e4fc41fee840f29b8a64ef9c` equals merged main `c54249a5d365587992cf62007021a0d0a901b52e`. This is a scratch overlay, not a merge or final acceptance.

## Checks

Node 24.23 and local ffmpeg 8.0.1: `npm test` 223/223 + 284/284 PASS; `node --test tests/axe-audit-budget.test.mjs` 7/7 PASS. `npm run lint` FAIL: unused `readFileSync` in `experiments/measurement-root-cause/guard-reachability.mjs:17` and `reproduce.mjs:10`; unused `assertOpaqueBackground` in `scripts/lib/rendered-contrast.mjs:5`; ESLint warnings are fatal under `--max-warnings=0`. Full output in `baseline/scanner-pr178-c12d7a4/`. Hosted PR app-shell was FAILURE at readback; do not substitute this local result for hosted annotation.

## Cancellation and deadline boundary

Actual `withRouteBudget` aborts a controller but production route callback is `async () =>` and does not consume its signal. Probe `harness/probes/scanner-pr178-c12d7a4-budget-independent.cjs` extracts the exact function from the patched file and tests synthetic asynchronous work: 25ms timeout on 100ms uncooperative work produces `timeout-reported` then `late-evidence-write`; cooperative positive control stops instead. This tests the helper and work contract, not a real browser hang or the effect of actual context closure. Catch screenshot and finally context close remain outside the route deadline. `withContextDeadline` is used for newPage only, not whole context lifetime; newContext is outside it. Global watchdog remains a separate final bound.

Derived default axe route budget is 13.6s (17 min × 0.4 / 30), contrast 64.8s (27 min × 0.4 / 10). A whole-sweep average cannot establish every route's upper tail. Prior hosted WebKit routes exceeded 180s without establishing root cause; actual #178 composed hosted behavior is not independently measured here. These numbers require owner assessment, not a claim that every run fails.

SPECTRUM v2 changes two of the same files. #178 patch check fails on top of that overlay; clean-application to main and failed application to an overlay are not proof of unresolvable merge conflict. Reported to #178 in comments 7537467178 and 7537480639. No typecheck, build, browser product audit, or native acceptance is claimed for this patch.
