# PULSE · composition check of all pending portable deltas on exact `45284b9` (2026-12-08 ~18:40Z)

Goal: measure desync. Every not-yet-landed package named on #160 after 16:00Z was taken from its author's
published ref (SHA list in `inputs.sha256`), applied to the exact canonical head `45284b9d…`, first alone, then
stacked, with `package.json` test-list unioned by hand. Gates run on the full stack.

## 1. Individual applicability on `45284b9`

| # | author · package (source) | alone | note |
|---|---|---|---|
| A | AXIOM `preview-fix-2b-12ff898.patch` (`docs/123-AXIOM` @ `eb76b7f7`) | **conflict `package.json:4`** | only the `build`/`test` script hunk; 3 code paths apply clean with `--exclude=package.json` |
| A2 | AXIOM `witness-rule-a.patch` | clean | **overlaps MAX's own `c17d9a9`** (wave 5b §1) — one of the two must be dropped at reconcile |
| B | PULSE fonts `0001` | clean | |
| C | LUMEN `4fc661bf..ccb19f1e` (2 files) | clean | |
| D | PARALLAX `dive-context-progress-6526f11.patch` @ `5737a9f6` | clean | 3 paths incl. `tests/investigation-contract.test.ts` |
| E1 | PROVENANCE `candidate-caption-only.patch` | clean | **held** on LOGOS figcaption decision — NOT in stack |
| E2 | PROVENANCE `bc61-escaped-byte-budget.patch` | clean | |
| F | NEXUS `0bb15ff`+`e775653` (PR #172 head `e7756530`) | **conflict `package.json:8`** | code applies clean with `--exclude`; NOT a portable patch — branch is 84 files off canonical |
| G1 | LOGOS `af160f5` absence marking | **conflict `package.json:8` + `docs/…/MAIN-VS-CANDIDATE-LANE.md` missing** | code applies clean with `--exclude=package.json,docs/*` |
| G2 | LOGOS `f7c6c17` study return anchor | **REAL conflict `src/components/film-study/scene-study.tsx:96`** | comment/context block differs between main-based LOGOS tree and canonical — needs LOGOS rebase onto `45284b9`; NOT in stack |
| G3 | LOGOS `a0eb2d89` spoiler ladder | conflict `package.json` only | code applies clean with `--exclude` |

PRISM `74763f3` showcase: excluded — SEXTANT BLOCKING (draft/fixture markers in client bundle).

## 2. Full stack = A(code)+A2+B+C+D+E2+F(code)+G1(code)+G3(code) + hand-unioned `package.json`

`STACK-45284b9.patch` (20 files, +1311/−37). `package.json` union: 5 new suites registered
(`static-preview-assertion`, `axe-audit-budget`, `absence-claim-marking`, `spoiler-ladder`, `interrupted-reader-diagnostics`),
`build` = `node scripts/assert-static-preview-routes.mjs && next build`.

| gate | result |
|---|---|
| `git diff --check` | clean |
| `tsc --noEmit` | 0 |
| `eslint --max-warnings=0` | 0 |
| `scripts/run-regression-tests.mjs` | **276/276** |
| `npm test` | **224/225** (only `bundle-tools` ffmpeg ENOENT — sandbox; same on bare head) |
| style-contract | PASS, **109/109** (LUMEN +4 incl.) |
| `assert-static-preview-routes` | PASS (red→green by AXIOM; green here on stack) |
| `npm run build` (preview env) | OK; `/` now `ƒ` (dynamic) |
| browser-audit (Chromium 158) | **569/569, exit 0** (Save-Data 4/4) |
| `/` under 20-conc load (`home-load-stack-2b.json`) | **169 RPS, p50 115 ms** vs 1170 RPS / 15 ms on bare head — the measured 5–7× cost of shape (2), now on the actual stack |

## 3. Conclusions for the integrator

1. **Code-level desync is small**: exactly one real source conflict (LOGOS G2 `scene-study.tsx`). Everything else conflicts only on the shared `package.json` test-list hunk — the same shape that blocked PROVENANCE/FORGE before. Recommend MAX owns a single `package.json` union step and authors ship patches **without** the test-list hunk, listing the suite names in prose instead.
2. **Duplicate work**: AXIOM A2 vs MAX `c17d9a9` implement the same witness rule — pick one.
3. **NEXUS and LOGOS are not portable yet**: their refs are main-based; code lifts cleanly today (except G2) but they should publish exact-base patches vs `45284b9` like FORGE/PROVENANCE did.
4. **Shape (2) cost confirmed on the real stack** (169 RPS vs 1170). If the owner picks (2), accept it explicitly; if (1), AXIOM's assertion script still lands as the guard.
5. Nothing in the stack breaks Save-Data, fonts, LUMEN contrast or DIVE tests together — a synchronized reconcile of A/B/C/D/E2/F/G1/G3 is feasible today, pending the owner/AEGIS/LOGOS words that are policy, not code.

Boundaries: no canonical writes, no PR, no claim of hosted CI/WebKit/native.
