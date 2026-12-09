# PR #181 static indexing guard: a distinguishing control

- Base: post-merge main `c54249a5d365587992cf62007021a0d0a901b52e`. Candidate: `55cbca19c78d85fada7c22aa5e05d3ade8bf2b63`.
- Candidate archive and locked dependencies, Node 24.23.0 and Next 16.4.5. Both clean candidate and a one-line scratch mutant built with `DMR_SITE_INDEXING_ENABLED=true`, `DMR_PREVIEW_CONTENT_ENABLED=false`, `DMR_SITE_URL=https://deepwaters.example.test`.
- Scratch mutant changes only `/methodology` from `dynamic = "force-dynamic"` to `dynamic = "force-static"`. Its static-indexing guard and 13/13 guard tests pass, but Next marks the route static. The portable `scripts/integration-witness/pr181-static-indexing-counterexample.sh` reproduces this static guard/test observation without installing dependencies. It does not run the Next server.
- Independent Next production builds and local HTTP requests at runtime with `DMR_SITE_INDEXING_ENABLED=false`: original candidate serves methodology 200 `noindex, nofollow`; mutant serves 200 `index, follow`. In both, robots.txt says `Disallow: /` and sitemap has zero URLs. Servers stopped afterward.
- This is a synthetic guard false PASS, not an observed defect of the original candidate for that scenario. It does not establish hosted deployment behavior, full review, browser behavior, or a guaranteed fix. The guard accepts any `dynamic` assignment and separately treats any own robots declaration as sufficient even if prerendered.
- Handoff: [#181 comment 7538733158](https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7538733158).

## Revised head `49a5b337`

Revised candidate `49a5b3377f369182646df068d538d6597bde2118`: baseline guard tests 15/15. Old force-static-only mutant is now caught by the indexing guard. However, removing the `dynamic` declaration and changing the import of `siteIndexingEnabled` to equivalent single-quoted syntax makes both the existing preview guard and revised indexing guard pass; all 15 indexing tests pass. The preview guard alone catches deletion if the original double quotes are retained. `pr181-revised-indexing-counterexample.sh` reproduces this static control on exact head, without installing dependencies.

Actual Next production build on this two-edit scratch mutant, Node 24.23.0, same OPEN/preview=false/URL build settings as above, marked methodology static. Runtime CLOSED: methodology 200 `index, follow`, robots `Disallow: /`, sitemap 0 URLs. The server was stopped. The original clean-head A/B belongs to the older exact head; no new clean-head HTTP A/B was run here. In the revised indexing guard a computed robots declaration can be deemed request-time without proving the route is dynamically rendered; the preview guard's double-quote import limitation is separately relevant. Handoff [#181 comment 7539288957](https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7539288957). Neither this control nor the older A/B is full PR acceptance.

## Revised head `3e11835a`

On clean archive of `3e11835a9bcaf29911aef7ce033340ee082685fc`, baseline indexing guard passed and its tests passed 16/16. Reapplying the prior two-edit mutant (remove methodology's dynamic declaration and switch its indexing import to single quotes): preview guard still passes, while the revised indexing guard exits 1 and names `/methodology` and the frozen computed metadata. This particular previously observed guard bypass is now caught. No independent production build, HTTP runtime A/B, browser or hosted CI run on this new head. Handoff [#181 comment 7539754054](https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7539754054).

## Independent OPEN-build / CLOSED-runtime control on merged main

Archive exact `c54249a5d365587992cf62007021a0d0a901b52e`, installed locked dependencies, Node 24.23.0, Next 16.4.5. Production `npm run build` with `DMR_SITE_INDEXING_ENABLED=true`, `DMR_PREVIEW_CONTENT_ENABLED=false`, `DMR_SITE_URL=https://deepwaters.example.test`; Next classified `/`, `/methodology`, `/robots.txt` and `/sitemap.xml` static. Start the same build in separate processes, otherwise identical env with runtime indexing true and false. All five HTTP responses are 200:

| Endpoint | runtime true | runtime false |
|---|---|---|
| `/` | `index, follow` | `index, follow` |
| `/films` | `index, follow` | `noindex, nofollow` |
| `/methodology` | `index, follow` | `index, follow` |
| `/robots.txt` | `Allow: /` | `Allow: /` |
| `/sitemap.xml` | 5 locations | 5 locations |

The HTTP control `scripts/integration-witness/main-indexing-http-control.mjs` checks both running servers; both stopped after this run. Scope is local and conditional on these build/runtime settings; it is not a production measurement, does not explain another agent's differing run, and does not test current PR code. Handoff [#181 comment 7539947502](https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7539947502). Separately, on PR head `623cd45cddce4fea7abf50556510bdf6ecfcd819` direct static indexing guard passed and its test suite passed 18/18; no PR production build/HTTP executed for that head.
