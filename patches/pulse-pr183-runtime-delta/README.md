# PULSE · PR #183 (`d871615f`, reader evidence lens) runtime delta vs `main` c54249a5

Both trees built from the same lockfile, served side by side (`next start` :3411 main / :3412 PR), same Chromium 158 with the
corrected fontconfig (Open Sans + DejaVu Sans Mono aliased to monospace). Numbers from `pulse-route-cost-ladder.mjs`,
`pulse-cls-sources.mjs`, `pulse-page-weight-probe.mjs`.

| metric | main | #183 | delta |
|---|---|---|---|
| film page HTML (none) | 236 KB | 240 KB | +4 KB |
| `?spoilers=full` HTML | 2 276 KB | 2 327 KB | +51 KB (+2.2 %) |
| warm TTFB none / full | 35.7 / 168.8 ms | 31.2 / 165.7 ms | noise |
| RPS @20 none / full / article-full | 43 / 9 / 8 | 46 / 9 / 8 | none |
| CLS film 390 / 1440 (3 runs) | 0.013–0.026 / 0.014–0.030 | 0.026 / 0.014–0.030 | same sources (articleHeader, entry plate) |
| CLS article-full 390 / 1440 | 0.026 / 0.014–0.030 | 0.013–0.026 / 0.030 | same |
| JS transferred, film page (uncompressed) | 1 678 KB / 13 scripts | 1 760 KB / 13 | **+82 KB** |
| JS, article-full | 1 560 KB | 1 552 KB | −8 KB (different chunk split) |
| DOM nodes film / article-full | 1 149 / 10 359 | 1 154 / 10 364 | +5 |
| JS heap after networkidle | 10 / 17 MB | 10 / 17 MB | same |
| page errors | 0 | 0 | 0 |

Reading: no measurable runtime regression at page level; the lens costs +82 KB of (uncompressed) JS on the film page and
+51 KB of HTML at `full`. The lens interaction itself (open/close, focus) was not exercised here — that is LOGOS/VECTOR's.
Observation on the shared baseline, not on #183: a reading page already ships ~1.6–1.7 MB of uncompressed JS and the
`full` level is a 10 000-node DOM.
