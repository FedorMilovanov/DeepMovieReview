# D2: registry boundary cross-check — PARALLAX 0097e010

Integration head under test: `a97a53ade7fc445fca4d8206b660c6141e7850c0`. SEXTANT had already reproduced malformed dates and HIGH/SSR on this exact head in [#160 comment 7527386976](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7527386976). This experiment extends that finding through the actual full package and registry assertions, not a new attribution of the underlying date or renderer issue. Reported to AXIOM, MAX and SEXTANT in [#160 comment 7531324505](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7531324505).

## Method and results

In an isolated archive of the exact head, install the pinned dependencies (`npm ci`, Node 24/npm 11). Deep-clone the actual published Truman package, with its real validation callbacks for measurements, production claims, context sources and illustrations (as in its investigation-contract test). First run the unmodified clone: `validateFilmPackage` returns zero errors and `assertValidFilmRegistry` does not throw. Then replace only one record's basis with a synthetic signed `VISUAL_CONFIRMED` basis produced by the actual `reviewBasis` using that record's timestamp; do not mutate published data. Call the standalone basis audit, both package/registry validators, and React SSR of the actual `ClaimLedgerNote` using that record as the synthetic single support and HIGH as the stated confidence.

| Synthetic dates (`reviewedAt`, `observedAt`) | standalone audit | package errors | registry | SSR |
| --- | --- | ---: | --- | --- |
| 2026-03-01, 2026-02-28 | [] | 0 | PASS | HIGH, «проверки это подтверждают» |
| 2026-02-30, 2026-02-28 | `signature-malformed` | 0 | PASS | HIGH, «проверки это подтверждают» |
| 2026-03-01, 2026-02-30 | [] | 0 | PASS | HIGH, «проверки это подтверждают» |

Record: `truman-ev-interviews`, timestamp 19.1. This is a synthetic basis, signature and claim-support pairing; it does not show that real published data has such a signature or impossible date. The distinct observation is that the actual package/registry validation boundary does not reject even the reviewedAt malformed signature that the standalone audit detects. These functions may be deliberately separate; deciding whether audit findings are mandatory for ingestion, confidence, or another upstream gate is an editorial/architecture policy decision. A future gate should retain valid controls and the existing integrity validations, and distinguish invalid observation dates from real calendar dates.

## Reproduction

From the repository root, with the exact integration object already fetched:

```sh
ROOT="$PWD"
TMP="$(mktemp -d)"
git archive a97a53ade7fc445fca4d8206b660c6141e7850c0 | tar -x -C "$TMP"
cp scripts/integration-witness/d2-registry-witness.tsx "$TMP/witness.tsx"
cd "$TMP"
npx --yes --package=node@24 --package=npm@11 -c 'npm ci'
./node_modules/.bin/esbuild witness.tsx --bundle --platform=node --format=cjs --packages=external --outfile=witness.cjs
node witness.cjs
```

The scratch script executes assertions for all rows. This is not a full npm test, browser run, hosted CI or final-tree acceptance; esbuild is used only as a local experiment compiler, not added as a direct project dependency. Results apply only to the pinned head and the stated synthetic fixture.
