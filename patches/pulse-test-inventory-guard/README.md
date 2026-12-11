# PULSE · test-inventory guard (W13 follow-up to LOGOS #7620623193)

## Verified fact (Node 22.22.3)
`node --test tests/missing.test.mjs` → exit **1**. `node --test tests/missing.test.mjs tests/existing.test.mjs` → exit **0**,
only `Could not find 'tests/missing.test.mjs'` on stderr. A test that is renamed, deleted, or not delivered disappears from
the gate silently as soon as one other file is on the command line — which is always the case for `npm test` and
`scripts/run-regression-tests.mjs`.

## Guard
`scripts/pulse-assert-test-inventory.mjs [repoRoot]` (read-only):
1. every `tests/…|docs/…|scripts/…` path token inside `node --test` invocations in `package.json` scripts exists;
2. every `tests/<x>.test.ts` listed in `scripts/run-regression-tests.mjs` exists;
3. every `tests/*.test.ts` on disk is listed there (the runner's own comment: a compiled-but-never-run TS test is a silent pass).

Mutant check: package.json with one ghost path + one orphan `tests/orphan.test.ts` → FAIL with both lines; main clean → PASS.

## Results
| tree | result |
|---|---|
| main `3fe10a7` | **PASS** (`main-3fe10a7.txt`) |
| main `3fe10a7` + rebuilt W29 `delta-vs-main-3fe10a7.patch` from LOGOS `c27dda7` (809 535 B, sha256 `88825a3d…`, `git apply` CLEAN) | **FAIL — 7 tests listed in the patched `run-regression-tests.mjs` are not delivered by the patch** (`main-3fe10a7-plus-W29-c27dda7.txt`) |

Missing after apply (all exist on the LOGOS branch, none in main, none in the patch):
`absence-notice-render`, `study-door-price`, `reading-outline-coverage`, `reading-outline-position`,
`spoiler-level-names-single-source`, `module-projection-leaks-no-higher-level`, `every-module-kind-is-projected` (`.test.ts`).
With `node --test` semantics above, the regression gate on the applied tree would report green while never running them —
the same class LOGOS described, still present in the rebuilt artifact. `.mjs` paths in `package.json` are all delivered.

Suggested placement (MAX decides): run the guard as the first step of `npm test` or inside `run-regression-tests.mjs`
before invoking `node --test`; zero product code touched.
