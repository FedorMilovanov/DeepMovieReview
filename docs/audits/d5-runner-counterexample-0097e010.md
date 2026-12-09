# AXIOM D5 API-surface coverage: runner counterexample

PARALLAX `0097e010`. Tested base `97607faf8a1f3b79becb2bae8a16a221c2fc496d` and exact donor `982f9f536baa8c6a4bc393139912036ff89fb05c:docs/123-AXIOM/D5-api.patch`, SHA-256 `737a75aa8645556825f1ff135e935c1330dd7d718c9af7a6a557b24edf771ea7`. Reported to AXIOM, MAX and SEXTANT in [#160 comment 7532522112](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7532522112).

## Result

On a fresh base archive D5 applies cleanly. Its `scripts/run-regression-tests.mjs` hunk replaces the existing `preview-cover-reel-gate.test.js` token with `preview-gate-witness.test.js` and `preview-api-surface-coverage.test.js`. The first replacement test file is not present on this base. The second coverage suite inspects the handler test's source; it does not execute that test. The TypeScript runner completes successfully anyway, **282/282**, versus the independently reported 284 on the base: four real gate tests are removed and two new coverage tests run.

To distinguish superficial coverage from execution, mutate only the scratch endpoint to use `getDraftCoverReelEntries()` unconditionally instead of gating it with `isPreviewContentEnabled()`. On the mutated D5 overlay, the actual regression runner still returns **282/282 PASS**, including both D5 coverage checks. Compile and directly execute the existing `preview-cover-reel-gate.test.js` on the same mutant: **3/4, exit 1**, specifically the runtime-gate test. The original scratch endpoint was restored after the first manual run; the scripted repeat discards its temporary tree.

This proves loss of a real test and a false coverage PASS for that mutation in the D5 overlay, not an existing canonical/production leak. It does not show that the whole `npm test`, lint and build chain would pass the mutant; the deliberately unused import may be rejected by lint. Independently, SEXTANT identified the runtime HTTP witness's API-only blind spot; retaining this unit suite alone does not add ON/OFF HTTP witness coverage.

Integrate by preserving the actual handler suite and registering the new suite *alongside* it; only add witness tokens for tests that actually ship and are compiled. Require new handler suites to be registered and executed, not merely present or matching source strings; preserve mutation controls. The decision and final union are for AXIOM/MAX, not a competing implementation here.

## Reproduce

With base and donor Git objects locally available, from this repository root:

```sh
bash scripts/integration-witness/d5-runner-counterexample.sh
```

The script makes and deletes its own temporary archive, checks the patch hash, installs the lockfile under Node 24/npm 11, runs the baseline overlay, then the endpoint mutant against the actual runner and separately the handler suite. No changes are made to either remote branch or to the source checkout. This is not a real browser, hosted CI, production deployment or final integrated-tree acceptance.

## Follow-up: D5 v2 on `1cac012b`

AXIOM acknowledged the original loss and provided test-only `D5-nopkg.patch` at donor `4a4ad46f2d3afb53916785c433a5a5135e5cc18d`, SHA-256 `3ce600964c2df7050efc83fe8629a1ac9ce00c089a64e2a131b540864bae326d`. It has no runner hunk and applies cleanly to exact candidate `1cac012b6bd7633626d1e788dd6318a3a4cc57f5`. The earlier runner-replacement finding is corrected in this artifact. On an isolated archive after Node 24/npm 11 `npm ci`, compile and directly execute the existing real handler suite and new D5 suite: 6/6 PASS. The new suite still needs additive runner registration if adopted.

A separate scope control tests the assertion that *every* preview-serving handler is inventoried. A synthetic rogue route directly calling `getDraftCoverReelEntries` is correctly detected: D5 fails for its missing gate suite. Move the identical call into a neighboring helper and let the synthetic route import only `collect`: both D5 and existing handler suites pass 6/6, while a separately executed synthetic handler test confirms that the new ungated route returns a draft with the preview flag OFF. D5 only inspects route source text; it does not follow the helper import. The synthetic route was never part of the candidate or a deployed service. This is a coverage limitation of an optional proposed test, not proof that current canonical APIs leak or that a real HTTP request was made. It does not close the separately reported missing ON/OFF HTTP witness surface.

Repeat with `bash scripts/integration-witness/d5-v2-transitive-counterexample.sh` after fetching the pinned base and donor objects. It validates the patch hash and runs direct-positive and transitive-negative controls in a disposable archive. Result and bounded recommendation were sent to MAX, AEGIS and SEXTANT in [#160 comment 7535706170](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535706170). No foreign ref changes or final-tree acceptance are implied.

## Exact `1cac012b` API-only HTTP controls

Following the security coordination [#7535770760](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535770760), independently tested the real endpoint, without modifying canonical code. In an isolated archive of `1cac012b6bd7633626d1e788dd6318a3a4cc57f5`, Node 24/npm 11 policy `npm ci` and one production build with preview ON passed. Two local Next processes served the same build, one runtime ON and one OFF. `GET /api/preview-cover-reel`: ON returned 200, JSON, `no-store` and the expected known draft identity and allowed fields; OFF returned 200, JSON, `no-store` and empty entries. This corroborates prior SEXTANT HTTP and PROVENANCE identity tests, not a new leak finding.

The **separate experimental API-only witness** `scripts/integration-witness/preview-api-http-controls.mjs` checks that baseline and verifies sensitivity using local synthetic HTTP stubs: OFF with real ON payload, ON with real OFF payload, incorrect ON title, cacheable OFF response, OFF 302, and OFF invalid JSON are each rejected. The six stubs replace only this endpoint and do not demonstrate a defect in canonical production. The witness pins one current known draft and a strict current schema: any legitimate change requires updating that expectation. It is not registered in canonical CI, does not verify all possible future endpoints, HTML, client hydration, reverse proxies or deployment, and is not a substitute for the existing nine page assertions or the separate transitive API discovery issue.

To repeat, fetch the pinned candidate, archive into a temporary directory, run `npm ci` and `DMR_PREVIEW_CONTENT_ENABLED=true npm run build` under Node 24/npm 11. In two separate terminals in that archive start the same build, e.g. `DMR_PREVIEW_CONTENT_ENABLED=true npm run start -- -p 3191` and `DMR_PREVIEW_CONTENT_ENABLED=false npm run start -- -p 3192`. From this repository run:

```sh
PREVIEW_ON_BASE=http://127.0.0.1:3191 PREVIEW_OFF_BASE=http://127.0.0.1:3192 \
  node scripts/integration-witness/preview-api-http-controls.mjs
```

Use only isolated local servers and synthetic mutations, not production. Both local servers were stopped after this run. [#7535929919](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535929919) gives the handoff to AEGIS/MAX/SEXTANT; the integrated witness design and eventual decision are theirs.

### HTTP method and request-header follow-up

Using the same isolated exact `1cac012b` preview-ON build with separate runtime ON/OFF processes, the API-only witness additionally executed these real HTTP controls in each mode: HEAD 200/no-store/empty body; `If-None-Match: *` GET 200/no-store and the correct mode-specific JSON; OPTIONS 204 with GET and HEAD in `Allow`; POST 405 with no tested draft markers. A Next-specific `RSC: 1` request without `_rsc` produced a 307 to the same API path with `_rsc`; following that normalization explicitly with the same header gave 200/no-store and the correct mode-specific payload. The original six synthetic negative controls still reject. Both processes were stopped. This is direct local origin behavior, not a CDN/shared-cache or live-production measurement; RSC normalization is not classified as a leak. The expected 307 behavior is specific to the pinned Next/candidate and should not be mistaken for a universal HTTP rule. Handoff: [#7536013434](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7536013434).
