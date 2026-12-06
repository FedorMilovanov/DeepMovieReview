# Preserve dynamic projected reading time

## Contract

MAX's observed reading-time progression is an asset, not a bug: a cold NONE reader should not be told the entire longread's duration. The existing legacy reader assertion still required the superseded wording “мин основного текста · видимая часть”. Migrate that assertion to the current explicit partial/full labels and test every consent level, not just NONE/FULL endpoints.

No runtime/article/copy change. No SIRIUS, source-contract, emblem/header or other agent files modified.

## Checks

`reader-reading-time.mjs` gathers actual visible bylines, reading notes and section counts after the real legacy redirect for NONE/MINOR/MAJOR/ENDING/FULL. Requires all five levels in order, positive increasing integer minutes and increasing admitted section counts. Partial states must say “открытого текста”, FULL must say “чтения” and announce that the ending is included. This is a browser projection/dynamic-scope check, **not** an independent recalculation of the domain model's exact 150-word/minute prose count. That math remains the domain model's responsibility.

Use the same pure validator in the existing canonical reader loop, recording each sample without additional page requests. The canonical suite remains 84 cases, now with 70 reading-time measurements (seven widths × two non-executing-script modes × five levels). Legacy full-reader test also uses the new shared journey; all other cases stay enabled.

## Executed evidence

- Unit negative controls reject a frozen 36-minute label, a missing projection, a false full-reading label on NONE, and an unchanged chapter count. A CSS-uppercase byline remains valid; no fallback to hidden content.
- Initial live probe found the browser's rendered `innerText` is uppercase due to typography; normalize only case, not semantics. No product style change or timeout inflation.
- Direct production no-JS probe at all seven widths: all five levels passed at each (35 projections).
- Full canonical production runner: **84 PASS**, completed=true/errors=[], with 70 measured projections. At every width/mode, minutes **2/5/15/32/36**, section counts **1/2/4/9/11**. Ignored report: `browser-audit/canonical-reader/report.json`; separate no-JS probe: `browser-audit/reader-time/report.json`.
- Node24 typecheck/lint, **150 infrastructure +180 domain tests PASS**, diff check clean.

This does not close full legacy reader. The earlier bounded full Chromium run records failures in old spoiler-bar ordering, return-link assumptions, still-caption wording and additional paths; it must remain red until those are reviewed and migrated or genuine defects fixed. Exact-SHA hosted CI, native iOS and independent gate-diff acceptance are separate. No new native PASS is inferred from local Chromium. ENG-1/ENG-3 direct answers and independent-review request remain in Issue #152 comment 7251056626.
