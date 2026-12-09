# PR #181 static indexing guard: a distinguishing control

- Base: post-merge main `c54249a5d365587992cf62007021a0d0a901b52e`. Candidate: `55cbca19c78d85fada7c22aa5e05d3ade8bf2b63`.
- Candidate archive and locked dependencies, Node 24.23.0 and Next 16.4.5. Both clean candidate and a one-line scratch mutant built with `DMR_SITE_INDEXING_ENABLED=true`, `DMR_PREVIEW_CONTENT_ENABLED=false`, `DMR_SITE_URL=https://deepwaters.example.test`.
- Scratch mutant changes only `/methodology` from `dynamic = "force-dynamic"` to `dynamic = "force-static"`. Its static-indexing guard and 13/13 guard tests pass, but Next marks the route static. The portable `scripts/integration-witness/pr181-static-indexing-counterexample.sh` reproduces this static guard/test observation without installing dependencies. It does not run the Next server.
- Independent Next production builds and local HTTP requests at runtime with `DMR_SITE_INDEXING_ENABLED=false`: original candidate serves methodology 200 `noindex, nofollow`; mutant serves 200 `index, follow`. In both, robots.txt says `Disallow: /` and sitemap has zero URLs. Servers stopped afterward.
- This is a synthetic guard false PASS, not an observed defect of the original candidate for that scenario. It does not establish hosted deployment behavior, full review, browser behavior, or a guaranteed fix. The guard accepts any `dynamic` assignment and separately treats any own robots declaration as sufficient even if prerendered.
- Handoff: [#181 comment 7538733158](https://github.com/FedorMilovanov/DeepMovieReview/pull/181#issuecomment-7538733158).
