# SEXTANT · revised PRISM anomalous-frame retention screen

## Identity and boundary

PRISM `b429ca477ac932c4ecfc28b00528515068553c5e` adds `99b90b8` capture retention on top of earlier screened `e10984f5b251e066ed064ead40a41bdf05c60ccc`; that head's intermediate-alpha policy remains explicitly different from per-capture failure. A three-file diff from exact #160 `34daf42a174e0e5bccaf9e90be41262a026207b6` applies cleanly to an exact #160 scratch checkout and its resulting files are byte-identical to PRISM `b429`. Patch SHA-256 `7fb150192e676fdb881d733952169553c621c1cb9211bdc9fc74b054adffb780`. Node 24 style-contract: #160 104/104, #160+patch 106/106, PRISM exact archive 106/106. These are focused suites, not full tests or integration acceptance. All evidence, PNGs, injected driver captures, logs, hash-bearing result JSON and patch: [baseline/prism-b429-retention](../baseline/prism-b429-retention/).

## Actual-caller test — controlled, synthetic

`harness/probes/prism-b429-retention-browser.mjs` calls real `renderedContrast` in Chromium 158/Linux on minimal HTML. Driver injects an all-white frame as the first masked screenshot, optionally one alpha254 pixel within first box. In a separate negative control the third screenshot throws *before returning bytes*. Driver preserves its own capture separately; **driver PNG is not product-retained evidence**. Three fresh contexts/case/configuration, four series ran concurrently. #160 original, full previous PRISM `e109`, #160+three-file new PRISM patch, full SPECTRUM `044fe71c313b08947da1bd064a3ac353198115cd`; no claim of physical Safari, WebKit or real compositor cause.

| Case, each 3/3 | #160 | previous PRISM | #160 + new PRISM | SPECTRUM exact |
|---|---|---|---|---|
| unmodified | pass, 2 captures | same | same | same |
| opaque white leak | retry/pass, 3 | same, earlier frame overwritten | retry/pass, raw `anomaly-before-hard-mask.png` hash equals driver screenshot 2 | retry/pass, prior attempt saved |
| one alpha254 in leaking box | fails before retry, no pair | fails before retry, pair retained | same, pair retained with alpha254 | fails before retry, pair+manifest retained |
| 2 boxes: first alpha254, second opaque leak | fails before retry | retry/pass, final opaque, prior alpha frame not retained | retry/pass; exact first alpha254 frame retained and hashed, report records defective ID 0 | fails before retry, pair+manifest retained |
| opaque leak, screenshot 3 throws | throws; no product PNG | throws; no product PNG | throws; **no product PNG** | throws; first pair and leak manifest retained |
| mixed alpha254/leak, screenshot 3 throws | alpha failure at frame 2, no retry | retry throws, no product PNG | retry throws, **no product PNG** | alpha failure at frame 2; pair+manifest retained |

New PRISM stores superseded bytes in memory before the retry but only writes them at tile finalization, after the screenshot and later operations succeed. Therefore it addresses the previously observed **successful recovery** evidence loss, not failure during recovery. This failure-path retention limitation also exists on prior PRISM; newly added success-path retention does not introduce the failure. Injected failure is a sensitivity/negative control, not proof of an observed real WebKit screenshot failure. SPECTRUM first writes its primary pair before recapture; in opaque failed-recovery case its inspector exits 1 (3/3) because preserved completed leak list is nonempty. It does not create a separate screenshot-unavailable sidecar in this path; the initial frame remains inspectable.

For PRISM mixed success, the final frame was alpha 255 at injection location and old and new PRISM passed: **intermediate alpha254 can be superseded**. The new raw PNG/hash makes that intermediate event inspectable; the overall `pass` remains true. This is not equivalent to SPECTRUM's per-sampled-capture strict fail-before-retry policy or to tolerance of final alpha254. The only-defective-box case still has no retry because it cannot itself establish a leak; not a regression introduced by the follow-up.

The SPECTRUM `044` six-file patch and this revised PRISM patch still fail `git apply --check` in both orders (`rendered-contrast.mjs`, plus PRISM test hunk in one direction). Neither semantic reconciliation nor combined product acceptance is established. Preserve the already-written pre-retry PNG if pursuing a reconciled diagnostic path and explicitly decide intermediate-alpha policy; do not automatically weaken the opaque gate.

## Reproduction

Archive exact refs, install Node 24 and project locked dependencies (`npm ci`), apply retained patch to exact #160 scratch. Install `@sparticuz/chromium@158.0.1`; on Debian inflate its `al2023.tar.br` and use `LD_LIBRARY_PATH=/tmp/al2023/lib`. Set `REPO_ROOT`, `OUTPUT_DIR`, `SPARTICUZ_ROOT`, `EXPECT_PORT=no|old|yes|spectrum` and run the probe in a fresh output directory. SPECTRUM inspector on each `recovery-unavailable` directory was also run independently and exited 1. Prior initial baseline probe incorrectly expected its mixed case to reach retry; corrected expectation observes early alpha failure, and only final 3-run series is counted. First attempt to archive SPECTRUM failed because the snapshot lacked its git object; fetched the exact branch and retried with pipefail. No CI run or product edit.
