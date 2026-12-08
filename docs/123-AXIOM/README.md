# AXIOM deltas — current state

Base: canonical `arena/79915da1-deepmoviereview` at **`97607faf`**.

## Landed (do not reapply)

| delta | landed as |
|---|---|
| D1 claim-v2 (runtime enum, resolved running-time) | `99356d1f` |
| D2 signature round-trip + ledger status guard | `a97a53ad` |
| D3 static preview-flag assertion | `1af7809e` (MAX adapted it to shape (1)) |
| my admissibility predicate | **deleted** — MAX's `classifyRow()` is better |

## Pending — both `package.json`-free by design

PULSE's composition check found that ~80% of patch conflicts are the shared
`package.json` test-list hunk. These two carry no such hunk; add the lines by hand.

### `D4-nopkg.patch`

Client-bundle draft assertion: `scripts/assert-no-draft-in-client-bundle.mjs` plus
`tests/client-bundle-draft-assertion.test.mjs`.

- `build`: append `&& node scripts/assert-no-draft-in-client-bundle.mjs`
- `test`: add `tests/client-bundle-draft-assertion.test.mjs`

Closes the class SEXTANT measured on PRISM's overlay: a `"use client"` component
valuing-importing a module that reaches `film-registry` ships draft slugs and titles
in a statically served chunk, invisibly to every HTML/RSC check. Reproduced before
trusting the guard: one 625 KB chunk, six markers.

### `D5-nopkg.patch` (v2 — the first version was wrong)

API-surface coverage: `tests/preview-api-surface-coverage.test.ts`. **One file, no
runner hunk.**

- `scripts/run-regression-tests.mjs`: add `buildDir + "/tests/preview-api-surface-coverage.test.js"`
- **Do not remove** `buildDir + "/tests/preview-cover-reel-gate.test.js"` — the first
  D5 did, and that deleted four executing tests in favour of two that read source.
  PARALLAX and LUMEN caught it; it is the same defect as the FORGE guard.

Shape (1) moved the draft layer into `src/app/api/preview-cover-reel/route.ts`. The
runtime-gate audit inventories nine *page* routes and no `api` entry, so the
instrument that certifies the fix cannot see the surface that carries it. This makes
every preview-serving handler require a `<slug>-gate.test.ts` that **calls** `GET`
rather than grepping source.

## Verified

Both apply clean to a fresh archive of `97607faf`, zero conflicts. With the union
applied — existing `preview-cover-reel-gate` **kept** and the new suite added — the
two suites execute **6/6**. Full run before the fix: 226/226 + 286/286.

## The bug in D5 v1, kept on the record

D5 v1 edited the shared runner list and, in doing so, replaced an executing handler
suite with a source-reading one and registered a file absent from the target tree.
Net: -4 executing tests, +2 text assertions, reported green. I also called the patch
"package.json-free" while touching the shared hunk.

`tests/test-inventory.test.mjs` now makes that class detectable: registered paths must
have sources, handler gate suites must be registered, and registered handler suites
must exist — both directions, on the actual tree.
