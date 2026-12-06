# W43 — responsive grid text-loss check

**Scope:** the collapsed single-column grid owners in article, methodology and lab layouts; no data or component changes.

## Finding

The CSS fixes address grid automatic-minimum sizing and wrapping at the owner rules. The same browser probe was run against a clean baseline and the candidate on 14 routes × 3 viewport widths (320, 390, 768 CSS px) × 4 root-font sizes (16, 24, 32, 48 px): **168 matched cases per side**.

| Probe outcome | Clean baseline | Candidate |
| --- | ---: | ---: |
| Cases with at least one text character outside the viewport under the root-font stress probe | 110 | 109 |
| Characters counted outside the viewport | 24,661 | 19,410 |
| Document horizontal scroll overflow | 0 | 0 |

The candidate reduced the counted overflow by **5,251 characters (21.3%)**. Improvements were observed on five film/article routes, the film index, methodology, and all six lab routes; the home route did not change. Some stress-probe losses remain, including outside the grid owners changed here.

**Interpretation limit:** the probe changes the document root font size directly (up to 48 px); it is a deterministic stress/perturbation test, not a simulation of browser zoom or evidence that ordinary 16 px browsing loses text. It is useful for exposing min-content/automatic-track behavior, but its raw count must not be reported as a normal-use loss rate.

## No-regression checks

- Screen A/B: 70 matched route/viewport cases; element fingerprints, document heights, clipping/spill counters, and dangling-content checks were identical. Dangling content: **0/70**.
- Print A/B: 14 routes, **164 pages**; A/A sensitivity control was identical. Candidate vs baseline had **0 text-differing pages** and **0 internal line-rule differences**.
- Target-card isolation at `/labs/moral-lens`, 320 px wide, 48 px root font: **183 → 166 → 0** counted characters outside the viewport (baseline → outer target grid pinned/wrapped → target descendants additionally given `overflow-wrap:anywhere`). This isolated the remaining nested min-content contribution without imposing a new two-column card layout.
- Mutation test: **17/17** targeted CSS regressions were killed by the regression guard; all source files were restored after the run.

## Gates

Passed: style contract (84 CSS files), regression suite (**231/231**), TypeScript, ESLint (zero warnings/errors), Oxlint, and `git diff --check`.

`npm test` ran 159 tests: **158 passed, 1 failed**. Initially the environment had no `ffmpeg` (`spawnSync ffmpeg ENOENT`, `tests/bundle-tools.test.mjs`). A follow-up attempt used temporary npm-distributed FFmpeg binaries outside the repository; the bundled FFmpeg was an old static build and the bundle-tools test still failed because its generated manifest reported `frame_timestamp_status: incomplete`. This does not count as a passing full suite; no binaries or dependency changes were added to the repository.

Candidate and clean baseline were built with matching preview-content configuration. The change leaves ordinary screen fingerprints and print output unchanged in the tested matrix; the stress result is a bounded, diagnostic improvement, not a claim that all overflow is fixed.
