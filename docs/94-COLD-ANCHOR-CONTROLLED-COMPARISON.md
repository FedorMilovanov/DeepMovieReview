# Cold-anchor: controlled comparison, not a speculative scroll fix

## Question and controlled setup

The prior first canonical run failed at1440px: top205.03125 vs expected194, tolerance3px. Its separately retained repeat passed. That failure is still open; a rerun is not closure.

Archived tracked ad83c9e with `git archive` into `/tmp/dmr-anchor-baseline-ad83c9e` (no checkout/branch switch), reused installed dependencies, built a separate production baseline. Same app-shell env as candidate: preview=true,indexing-request=true,siteURL=https://deepwaters.example.test. Baseline served3220; current cd52c8e product served3219. Only diagnostic scripts/tests changed during measurement; neither running product was rebuilt underneath it. Baseline server stopped after measurement. No generated build/capture/dataset is tracked.

## Repeatable diagnostic

```
CHROME_BIN=/path/to/chromium node scripts/reader-anchor-comparison.mjs BASELINE_URL CANDIDATE_URL
```

Optional ANCHOR_ROUNDS(default3,max10), ANCHOR_COMPARISON_DIR. Uses independent cold contexts, real700ms WOFF2 interception, fonts.ready and2rAF before initial measurement. Alternates server order by round. Widths320/390/430/768/1280/1440/1920, height900 for all (1440×900 matches the failed canonical desktop case; not all other canonical heights). Measures camera paragraph at0,+250,+1000ms, computed scroll-margin+document scroll-padding and scrollY. Saves every observation/error progressively; completed flag remains false on interruption. No assertion relaxation, input retry, runtime scroll mutation, or hidden failed sample removal. This is separate diagnostic tooling, not a replacement gate.

`initialPass` evaluates first sample; `pass` requires **every** sample within3px with finite geometry/fontsloaded. Exit1 if any case fails. Recording both distinguishes late drift from initial mislanding.

## Executed results and a diagnostic defect caught by its negative control

- Initial3rounds×7widths×2builds=42cases: no >3px deviation at any of3sample times in either product. Saved browser-audit/anchor-comparison/report.json and/tmp/eng-anchor-comparison.log. Initial version's pass flag considered first sample only; independently inspected all126stored observations, none deviated.
- Temporary negative runner applies translateY(11px) to target after load, does not edit source product or server. First attempt exposed a diagnostic weakness: candidate first geometry still194.03, later geometry205.03, but first-only pass flag said true. Kept failure evidence browser-audit/anchor-comparison-negative/report.json. Changed only new diagnostic classification to check every sample; did **not** edit the canonical gate or product.
- Repeat negative at1440 on both builds: expected2failedcases, actual2failedcases/exit1; both can have initially correct194.03 then late205.03. Retained browser-audit/anchor-comparison-negative-final/report.json and/tmp/eng-anchor-negative-final.log. This is controlled synthetic displacement, not a reproduction of the unknown original cause.
- Final committed-shape diagnostic1round×7widths×2builds=14cases: completed=true/failures=[], all42samples within tolerance. browser-audit/anchor-comparison-final/report.json, /tmp/eng-anchor-comparison-final.log.
- Unit controls reject empty/null/nonfinite/unloaded samples, negative/infinite tolerance and late drift behind a good first frame. Node24typecheck/lint154infra+181domainPASS,diffcheckclean.

Thus56natural cold opens and2synthetic negative opens were executed across both build trees. No natural recurrence in this sample. This does **not** prove the product diff innocent, prove a platform cause, establish a fix, or close native/three-engine/canonical stability. No speculative font/hash scroll correction is justified by this evidence alone.

## Coordination and status

Checked Issue152 during work; read GM05 correction7256453307 and evidence-register round67256459285. GM05 offered independent1440×900measurement; requested it in7256484868 with exact sample protocol and no source edits. Independent results pending, not self-certified. No spoiler-control placement/homepage/brand/reliability decisions made on others' behalf.

Hosted exact-cd52c8e run46266536883 was still in progress at final check, no failed jobs yet; app-shell/native iOS/macOSAT/contrast/Swift still active. This is not green. Diagnostic addition does not repair the known remaining reader fixtures, native iOS or missing owner decisions; PR153 not promoted.
