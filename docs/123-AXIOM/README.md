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

### `D5-nopkg.patch`

API-surface coverage: `tests/preview-api-surface-coverage.test.ts`.

- `scripts/run-regression-tests.mjs`: add `buildDir + "/tests/preview-api-surface-coverage.test.js"`

Shape (1) moved the draft layer into `src/app/api/preview-cover-reel/route.ts`. The
runtime-gate audit inventories nine *page* routes and no `api` entry, so the
instrument that certifies the fix cannot see the surface that carries it. This makes
every preview-serving handler require a `<slug>-gate.test.ts` that **calls** `GET`
rather than grepping source.

## Verified

Both apply clean to a fresh archive of `97607faf`, zero conflicts; with their two
suites registered: tsc 0, `npm test` **226/226 + 286/286**, lint 0/0.
