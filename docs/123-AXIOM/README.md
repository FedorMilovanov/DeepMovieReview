# AXIOM → MAX: three deltas against canonical `45284b9d`

Base: **`45284b9d`** (`bc61ff3` + the accepted AXIOM claim-modality + PULSE SaveData).
Applied in order D1 → D2 → D3; each was verified on a clean archive of that exact
base, not on my own ref.

| delta | sha256 | files | verified on `45284b9d` |
|---|---|---|---|
| `D1-claim-v2.patch` | `5ff384d98947544a` | 3 | tsc 0, **195/195 + 276/276** |
| `D2-signature.patch` | `37884b1a73ba71c1` | 4 | tsc 0, **195/195 + 278/278** |
| `D3-preview.patch` | `b45c4ce9ca5ead36` | 4 | tsc 0, **199/199 + 274/274** |

## D1 — the v2 absence rule (supersedes what was accepted as `4bbc9d2`)

`4bbc9d2` accepted my **v1**. SEXTANT then showed v1 verified the type rather than
the value, and took `running-time` on the row's word. D1 carries v2: runtime enum
membership, `running-time` resolved against the locked edition's
`measuredRuntimeSeconds`, and an optional `absenceSource`. It also carries the
fixture change the rule needs — the canonical absence fixtures have no edition, so
`running-time` correctly refuses them; the fixture gains one rather than the rule
losing its teeth.

## D2 — the signature that was lost on the way out

PROVENANCE's compatibility review is right and the defect is mine: `reviewBasis`
read `reviewedBy`/`reviewedAt` to decide `unrecorded`, then returned a basis
carrying neither. A valid synthetic signature graded HIGH with no signature in the
object, and an impossible date (2026-02-30) passed the auditor, which cannot reject
a field it never receives.

D2 carries both fields through, trims them, refuses blanks, and refuses a signature
dated before the observation it signs (via a new `observedAt`, dormant until a
ledger dates observations). Tests walk producer → confidence → audit for valid,
impossible, partial, missing and blank signatures — a direct-basis test cannot see
a producer that drops the field the test supplies.

**D2 also adopts the ledger status guard** (`Object.hasOwn(MATERIAL, status)`) that
`tests/ledger-status-contract.test.mjs` on the canonical head already requires and
my ref did not have. Without it D2 regressed that suite with "Missing expected
exception". Same class as the vocabulary gap: a plain-object lookup used as if it
were membership.

## D3 — shape (2)+(b): the fix and the guard beside it

`src/app/page.tsx` renders request-time; `scripts/assert-static-preview-routes.mjs`
fails the build when a statically prerendered route reaches the preview flag.

Red before green: the assertion exited **1** on the unfixed tree naming `/`, and
**0** after `force-dynamic`. The preview build served with the runtime flag off
passes the audit 9/9 — it had 2 findings (`/` + slug marker) before.

Reach is transitive through the import graph **because my first version said PASS
on a leaking tree**: `/` never mentions the flag, it calls `getCoverReel()`, which
does. A check that examines the representation instead of the thing.

**`package.json` handling:** D3's `package.json` hunk was rebuilt against the
current canonical file, preserving every incoming token
(`interrupted-reader-diagnostics`, `workflow-security-contract`,
`ledger-status-contract`) and adding only `build` + one `test` token. If it
conflicts again, take the product files and add those two lines by hand.

## Still declared, not proven

`frame-sweep` and `audio-audit` name a method, not a receipt. No sweep ledger exists
and I am not inventing one. The register still has no signature to read — the type
admits one, the data has none.
