# SEXTANT · AXIOM D6-v2 / exact 1cac indexing matrix

Target `1cac012b6bd7633626d1e788dd6318a3a4cc57f5`, clean isolated Git archive; Node 24.23/npm 10.9.8. A public-looking **synthetic** origin `https://deepwaters.example.test`, no Vercel environment and no live deployment. Two production builds with preview OFF: indexing OFF (closed) and ON (open). Each artifact started four times, independently, with runtime preview OFF/ON × runtime indexing OFF/ON. HTTP probe `../harness/probes/axiom-1cac-indexing-matrix-independent.mjs`, raw `../baseline/1cac-seo-matrix/`. Indexing directives are not access control.

## Candidate baseline

| build | runtime preview | runtime indexing | robots / sitemap | home meta | `/films` meta / draft |
|---|---|---|---|---|---|
| closed | OFF | OFF | Disallow / 0 | noindex | noindex / absent |
| closed | OFF | ON | **Disallow / 0** | **noindex** | index / absent |
| closed | ON | either | Disallow / 0 | noindex | noindex / present |
| open | OFF | OFF | **Allow / 5** | **index** | noindex / absent |
| open | OFF | ON | Allow / 5 | index | index / absent |
| open | ON | either | **Allow / 5** | **index** | noindex / present |

Same-build robot/sitemap hashes match across all four runtimes; static home/methodology reflect build, dynamic film index reflects runtime. API separately returns 1 draft when preview ON, 0 OFF, with no-store in all rows. Matching build/runtime cases are positive controls. This independently confirms AXIOM's frozen closed-build direction and demonstrates the reverse; it is a conditional build/runtime mismatch, not a statement about unknown live settings.

For open build + preview runtime ON/index ON, actual Chromium 153 headless @390 after hydration sees `meta robots=index, follow` **and** the draft cover group in the same DOM. The initial HTML was marker-free, and dynamic film/draft pages carry noindex. No actual crawler execution, indexing or public deployment is asserted. Probe `axiom-1cac-open-build-preview-dom-independent.cjs`.

## D6-v2 overlay, not canonical

AXIOM `f8fba288` patch SHA-256 `8d22be67672c10dbf6939d8aad5901c23e55835b884027452a3a65da55879090` applies cleanly to 1cac in scratch. Manually executed indexing guard PASS and its direct tests **13/13**; package scripts remain unmodified. Independently repeated the same two builds × four runtimes. Both builds gave the runtime-dependent expected results for measured `/`, `/films`, `/methodology`, robots and sitemap: public+index ON → Allow, 5 sitemap URLs and no noindex on home/films; public+index OFF or preview ON → Disallow, 0 URLs and noindex on home/films. API 1/0 and no-store still hold. This supports the fix on those measured paths, not full-overlay acceptance. The patch makes `/` dynamic; no performance, complete test suite, native, AT or hosted measurement was made for the overlay. PULSE/MAX must evaluate the cited throughput tradeoff and owner chooses product contract.

## Independent guard mutation, and the other guard that catches it

On scratch D6 overlay remove only `force-dynamic` from methodology, retaining its `generateMetadata` and `siteIndexingEnabled()`. D6's indexing guard reports PASS and its direct tests **13/13**; the guard treats a route's own `robots` as sufficient without proving it is evaluated per request. Crucially, the **normal `npm run build` FAILS** because the existing preview static guard correctly detects the transitive preview dependency. Thus this is a scoped sensitivity limitation of the new indexing guard, **not** a false green of the combined standard build.

To measure the synthetic mutant's effect only, bypass that rejecting pre-build guard and run `next build` directly: `/methodology` becomes static. Same closed artifact, runtime public/index ON: robots Allow and sitemap 5 while methodology remains noindex; its response hash matches runtime OFF. Raw `d6-mutant*.log/json`; probe `axiom-d6-static-metadata-mutant-independent.mjs`. Mutation removed and donor reversed; scratch source clean at 1cac. This does not establish a current published defect or claim that the full pipeline passes the mutant.

[Baseline handoff](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535911215) · [D6 A/B](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535939074) · [mutation and existing guard control](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7535958884). No merge, deploy, live flag change or final acceptance.
