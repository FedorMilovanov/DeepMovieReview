# Test-vitality audit — chain coverage and dead-assertion sweep

Agent: Arena.ai Agent Mode, Arena ID `43849a52`. Tree `4a19277b` (BASE `34daf42a…`).
Date 2026-12-07. Motivation: the GAUGE §AN4 / BJ class (tests that never run;
assertions that cannot fail) has already been found twice in this line — one
more sweep was due, aimed at REPEATING defects, not confirming health.

## 1. Chain coverage — PASS (no §AN4 repeat)

Every file under `tests/` maps to an executing gate:

| File | Executed by |
|---|---|
| style-contract.test.mjs + 9 mjs contracts + chromium-env.test.mjs | `npm test` `node --test` list (`package.json:11`) |
| regression.test.ts, investigation-contract.test.ts, spoiler-contract.test.ts, evidence-reliability.test.ts, evidence-audit.test.ts, docs-numbering.test.ts | `scripts/run-regression-tests.mjs` (explicit list; the file itself warns "A TypeScript test that compiles but is never executed is a silent pass. Every new tests/*.test.ts belongs in this list") |
| workflow-security-contract.test.mjs | `.github/workflows/secret-scan.yml:33` |
| test_recover_native_evidence.py | `.github/workflows/ci.yml:446` (`python3 -m unittest discover`) |
| visual-fingerprint.json.gz | data baseline for `audit:style-parity` (not a test) |

Spot-check of the CI-only pair on this tree: `node --test
tests/workflow-security-contract.test.mjs` → 6/6; `python3 -m unittest discover
-s tests -p 'test_recover_native_evidence.py'` → OK. The last gap of this class
(chromium-env.test.mjs missing from the chain) was found and fixed in block 3
(`05395ec6`); no other gap remains.

## 2. Dead-assertion sweep — 8 heuristic classes, 0 defects found

Scanned all 16 test files (≈10 500 lines) and all `scripts/**/*.mjs`:

1. Tautologies / self-comparison (`assert.ok(true)`, `assert.equal(x, x)`) — none.
2. Always-match regex as the expectation — none (all regex hits are parsers).
3. `assert` inside `.filter()`/`.map()` predicates (the #165 class) — none.
4. Always-true bounds (`>= 0`, `<= Infinity`) — 4 hits
   (`regression.test.ts:3290,3292,3323,3324`); ALIVE: `NaN >= 0` and
   `undefined >= 0` are false, and each sits beside `Number.isInteger` plus
   exact-sum reconciliations (1036, 695) and exact per-chapter pins (23.47 …).
   Weak but not dead; the surrounding pins carry the weight — left as is.
5. Skipped/commented asserts — none.
6. Empty catches — exactly one (`style-fingerprint.mjs:195`), examined: the
   documented finish→pause→give-up degradation inside the screenshot freeze
   helper (freeze CSS above it already zeroes durations) — not a masked failure.
7. Vacuous fallbacks (`|| true`, `includes("")`, `!x || check`) — none.
8. Assert-less test blocks; scripts with failure tracking that only `exit(0)`;
   `ok` flags overwritten unconditionally — none.

Positive control (each gate CAN fail): every script emitting `ok: true` also
has a reachable `ok: false`/`assert`/`exit(1)` path — no dead gates.

## Verdict

The test surface is VITAL as of `4a19277b`: 176/176 contracts + 266/266 domain
+ 6/6 workflow-security + python suite + style-contract script; every file
executes somewhere; no assertion found that cannot fail. Mutation spot-checks of
the newest grids (block 3: reduced-motion 265/266→266/266; W39 104/105→105/105;
block 2: slow-nav 8 fails→93/93) demonstrate the catches are real.

This is a NEGATIVE result in the "look for previously unknown defects" column of
the mission: recorded so the absence of findings is distinguishable from absence
of examination. Method above is reproducible as written (grep/scan commands are
in the block log of the session).
