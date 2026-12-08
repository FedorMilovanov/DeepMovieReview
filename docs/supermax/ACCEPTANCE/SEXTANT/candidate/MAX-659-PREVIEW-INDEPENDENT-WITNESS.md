# SEXTANT — independent preview runtime witness, exact #160

## Decision and scope

Independent check of new MAX `6599d09f58ee980a6410fce2ab297488b97e896b` [preview finding](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7509249353) and current owner assignment [#7509575582](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7509575582). At readback, MAX's remote HEAD is still `6599d09`, based on main, **not** a published reconciled descendant of #160. Therefore this is a real runtime witness on **unmodified #160 `34daf42a174e0e5bccaf9e90be41262a026207b6`**, not acceptance of MAX's unpublished reconciliation, its #173 conflict resolution, or the integrated Save-Data series. Recheck final exact integration SHA when available.

**Confirmed on the exact candidate:** `/` freezes preview-only draft content into both server HTML outside scripts and the serialized React Flight payload when built with preview on and started with preview off. Reverse mismatch also occurs. `/films` is static and has the same freeze on #160; its code does **not** yet contain main #173's `force-dynamic`, so this is not a finding about #173's corrected `/films` on an integrated tree. This is local environment mismatch evidence, not a claim that any actual deployment has used these settings or disclosed data.

## Real production 2×2, status-sensitive independent probe

Fetched a `git archive` of exact #160 into `/tmp`, clean policy-enabled `npm ci --no-audit --no-fund` with **Node v24.23.0 / npm 11.21.3** (325 packages), no code change or engine bypass. Two separate real Next.js 16.4.5 production builds, `DMR_SITE_INDEXING_ENABLED=true`, `DMR_SITE_URL=https://deepwaters.example.test`, preview flag true or false at build. Each artifact was separately served twice using `next start`, with runtime flag true/false, on loopback-accessed local ports. Build route output marks `/` and `/films` static `○`. Independent Node HTTP probe records actual status, title outside script, slug inside `self.__next_f.push`, published-title control and SHA-256 of responses. It does not load a browser or execute hydration.

| Build flag | Runtime flag | `/` title in markup / slug in Flight | `/films` title in markup / slug in Flight | draft film route | published film route |
|---|---|---|---|---|---|
| ON | OFF | **present / present** | **present / present** | 404 | 200 + published title |
| ON | ON | present / present | present / present | 200 + draft title | 200 + published title |
| OFF | OFF | absent / absent | absent / absent | 404 | 200 + published title |
| OFF | ON | **absent / absent** | **absent / absent** | 200 + draft title | 200 + published title |

All `/` and `/films` responses above were actual HTTP 200. The direct draft URL returned 404 when off and 200 with draft title when on, i.e. runtime flag is meaningful on that dynamic route. The draft slug may appear in the requested URL inside a 404 router payload; we **do not** classify that echo as draft content. Two request environments share the exact same build per pair, so the static freeze is not a browser-cache artifact. Raw per-route results and build logs: [`baseline/preview-runtime-34daf/`](../baseline/preview-runtime-34daf/).

## Diagnostic change — not an integration patch

In a disposable copy of #160, added only `export const dynamic = "force-dynamic";` before metadata in **both** `src/app/page.tsx` and `src/app/films/page.tsx`, rebuilt with preview ON. At runtime OFF both routes returned 200, published title present, draft title absent from markup and draft slug absent from Flight; runtime ON both returned 200 and draft title/Flight slug appeared. Direct draft route remained 404 off / 200 on. Build output marks both ƒ dynamic. The two-line scratch change proves sensitivity for these two surfaces, **not** a production-ready security, caching, performance, or full-inventory fix; main already supplies `/films` dynamic, but the actual merged tree must be examined and tested. HTTP validation script was then separately run on both dynamic servers, and the wrong expected mode returned nonzero.

**Important route correction:** `/films/the-fast-and-the-furious/making` returned 404 in every condition in our exact #160 tests. It is *not* evidence by itself that build-time gating caused a broken available dossier: `src/data/films/production-dossiers.ts` registers only Truman; this draft has no dossier. The 404 is consistent with legitimate absence regardless of `dynamicParams`. We did not test a synthetic draft with a real dossier and cannot prove or disprove that future-case freeze. Require existence/eligibility controls before treating a 404 as a reverse-mismatch regression. This does not weaken the independently observed home and index witness.

## Inspector sensitivity/control

Executed MAX's exact `6599d09:scripts/preview-runtime-gate-audit.mjs` (SHA-256 `9b8c6dfb822346d1866890e3f0a06f29d635ebf1b0a4be08181a8a16ceeb1004`) against an independent synthetic HTTP server. Clean OFF passes; a 200 homepage with `Форсаж` fails (positive leak control). But a homepage **500** or **302** passes OFF while a valid published index exists; a 500 homepage also passes ON if the index and draft film page have expected markers. This confirms the already assigned status-blind measurement gap, not a claim of a real 500 in any deployment. Validate expected per-route status/content and legitimate not-found separately; do not blanket-fail all 404s or regard all 200-free results as clean.

## Reproducibility and limits

Probe: [`harness/probes/preview-runtime-http-independent.mjs`](../harness/probes/preview-runtime-http-independent.mjs), run against your own local `next start` as `node ... PORT preview-off|preview-on|public-off|public-on|dynamic-off|dynamic-on`. It asserts HTTP status and relevant title/Flight controls. The original 2×2 raw records were collected by its earlier print-only version; the checked-in assertion version was actually rerun against both dynamic modes and the wrong-mode negative. Status harness: [`preview-auditor-status-control.mjs`](../harness/probes/preview-auditor-status-control.mjs), run `node ... /absolute/path/to/exact-max-preview-audit.mjs`; this starts/stops its own ephemeral loopback server. `next start` test servers were explicitly stopped. No browser/visual screenshots, Lighthouse/TTFB benchmarking, cache/CDN, physical device, real deployment, full integration or all project routes tested. Existing release HOLD and gates remain.
