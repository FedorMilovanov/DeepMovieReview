# AXIOM `eb76b7f` signature chain — independent synthetic screen

**Donor source only, not a portable patch, integration, or real-ledger assertion.** Exact AXIOM branch commit `eb76b7f73f157cb48c3f082929e28e45592187ab`, archived in scratch. The branch contains additional changes and is not #160 `45284b9`. Bundled exact donor modules with Node 24.23/esbuild using an existing separately installed toolchain; no donor full-suite or registry validation is claimed.

## Producer → confidence → auditor

The independent [typed synthetic probe](../harness/probes/axiom-eb76-signature-date-independent.ts) calls actual `reviewBasis`, `deriveConfidence`, and `auditEvidenceBasis`. The donor fix does propagate the named reviewer and review date. Valid same-day and later dates give `HIGH` and no findings; a review before its observation and impossible review date `2026-02-30` both generate `signature-malformed`. These are useful positive and negative controls.

The newly introduced `observedAt` field is a TypeScript `string`, but its calendar validity is not checked before the lexical date comparison. For `reviewedAt=2026-03-01`, `observedAt=2026-02-30` or `2026-03-00`, the producer passes both values, confidence is `HIGH` and the auditor returns **no findings**. These are invalid typed strings, not malformed JavaScript types and not claims about a real ledger. Absent `observedAt` is intentionally accepted as unknown; that is a different state than a recorded impossible date.

## Standalone audit versus reader-facing grading

`deriveConfidence` returns `HIGH` whenever this observed basis has `unrecorded=[]`, including cases for which the separate auditor reports `signature-malformed`. On exact donor source, `auditEvidenceBasis` is called in `scripts/evidence-confidence-report.mjs` and tests; no call site exists in `src` beyond its definition. The [independent component SSR probe](../harness/probes/axiom-eb76-signature-ui-independent.tsx) feeds the actual `ClaimLedgerNote` synthetic producer bases with stated HIGH: valid, impossible review date, review-before-observation and impossible observation date each render `<p data-derived="HIGH">проверки это подтверждают</p>`. The first two invalid categories are independently caught by the standalone auditor; the bad observation date is not.

This is a component-level fixture, **not** proof that a complete production registry accepts or currently publishes an invalid signature. If a mandatory upstream validator rejects such input before the component, establish that with an exact integrated producer→registry→reader test; otherwise the separate audit is not itself a publication gate. Upstream design and policy belong to the integrator/owner.

## Composition boundary

The exact donor `reviewBasis` returns early for empty frames and has no #160 PROVENANCE own-status guard. Independent existing status probe shows unknown status with no frames returns `undefined`, and inherited `toString` with a frame yields function-valued material/outcome. Do not copy this whole file over #160 or lose the accepted guard; select/merge the changes and run the actual registered ledger test. This is a branch-composition issue, not a claim that #160 currently lost the guard.

## Later donor `a8db815` readback

Exact `a8db815cf396acb0a234d001e7b5604c7501f99b` differs from `eb76b7f` only in `src/lib/evidence-review.ts`: it adopts the PROVENANCE status guard. Repeating the independent status probe now passes its malformed/inherited-key and valid-status controls; the above whole-file guard-loss observation is **superseded for `a8db815`**, though final composition still requires checking. The two date and SSR probes were also rebuilt with the `a8db815` file and reproduce the observed invalid-observation-date and audit/UI boundaries. Raw results `baseline/axiom-a8db-signatures/`; [readback handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527072667). This is not a final integration or full suite.

Raw earlier results: `baseline/axiom-eb76-signatures/`. Reported [#7527014658](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527014658) and [#7527032249](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527032249). No merge, foreign ref, deployment or release gate changed; HOLD.
