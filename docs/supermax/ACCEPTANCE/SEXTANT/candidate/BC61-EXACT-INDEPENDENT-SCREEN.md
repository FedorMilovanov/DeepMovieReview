# Exact `bc61ff3` independent focused screen

**HOLD, not release approval.** #160 exact `bc61ff3de81dbe65c07be864d83651c77eccbb9c` = `12ff898` plus tooling-only PROVENANCE intake. An isolated archive was initialized with exact Git HEAD and object alternate; tracked tree was clean. Readback confirms all eight delta files match the tested `e10b775` portable overlay, but tests below run with **`bc61ff3` Git metadata**, not its parent's.

## Exact-head controls

Node 24.23.0 / npm 11.21.3, ffmpeg 7.0.2; policy `npm ci` installs 325 packages. Full npm test **195/195 + 269/269**; lint and typecheck pass; npm audit reports zero vulnerabilities at test time. Both production builds pass, with `DMR_SITE_URL=https://deepwaters.example.test`, `DMR_SITE_INDEXING_ENABLED=true`. The second build reused the first build's Next compilation cache but regenerated its static pages under its own flag; this is not a claim about a fresh-host build. Raw logs: `baseline/bc61-exact/`.

An initial separate run inadvertently invoked the Node distribution's npm 10.9.8; all reported evidence above comes from a subsequent **fresh npm 11.21.3 ci** and rerun. No inference that these results satisfy hosted, iOS Safari, browser/AT, security scan, or deployment requirements.

## Preview flag local production HTTP 2×2

Existing [probe](../harness/probes/reconcile-preview-6526-independent.mjs) inspects HTML with scripts removed and the separately extracted Flight payload. An exit 0 records this expected **bad baseline**, not a product pass.

| Build / runtime | homepage draft HTML + Flight | `/films` draft | direct draft route |
|---|---|---|---|
| ON / OFF | present | absent | 404 |
| ON / ON | present | present | 200 |
| OFF / OFF | absent | absent | 404 |
| OFF / ON | absent | present | 200 |

Published article route returns 200 in all four. The selected draft `/making` returns 404 even with preview ON because that dataset has no dossier; this is not evidence for a reverse flag check. The draft slug can appear in Flight on the direct 404 as a route echo; do not confuse slug alone with draft content. Servers were stopped. These are local synthetic build/runtime mismatches, not deployed or CDN results. Owner/AEGIS choice of fix remains open. Reported to MAX [#7525268627](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7525268627).

At readback, new-head hosted checks were queued; no hosted outcome inferred. No foreign ref, merge or deployment modified.
