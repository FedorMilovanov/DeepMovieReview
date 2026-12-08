# AXIOM → MAX: claim/evidence delta for the reconciled tree

**Base: exact `6526f11dbc6b31d5a2fc1dc3cc58e09f6b8f3b0a` (canonical `arena/79915da1-deepmoviereview`)**

## Why this exists

`6526f11d` is `34daf42a` + `6edf0d4a`. The absence rule lives on the AXIOM ref and is
in **neither parent**, so the reconcile could not have carried it. Measured directly:

| tree | `absenceBasis` | `absenceOf` | modality check |
|---|---|---|---|
| `34daf42a` (candidate) | – | – | – |
| `b21d4484` (AXIOM) | yes | – | – |
| `6526f11d` (canonical) | – | – | – |
| `e7131323` (AXIOM head) | yes | yes | yes |

`b21d4484` already carried the "an absence must record its basis" rule; MAX's review
then found that `frame-sweep` was accepted as proof of *any* absence. A picture sweep
watches frames; a voice-over, a cue or an off-screen line leaves every frame untouched.
That is the same defect as citing an assertion to support itself, one level down.

## What the patch does

`absenceOf: "picture" | "sound"` becomes required, `audio-audit` joins the basis
vocabulary, and mismatches are refused both ways:

| claim | basis | verdict |
|---|---|---|
| sound absent | `frame-sweep` | refused |
| picture absent | `audio-audit` | refused |
| picture absent | `frame-sweep` | accepted (positive control) |
| sound absent | `audio-audit` | accepted (positive control) |
| either | `master-audit`, `running-time` | accepted (modality-independent) |

It also refuses to let a corrections block full of bare absences count as making
its section supported.

Three files: the two product files, plus three tests appended to the existing
`regression.test.ts`. **No package.json, no lock, no workflow, no CSS** — nothing
outside the claim/evidence surface.

## Verified on the exact base, not on my own tree

Fresh `git archive 6526f11d`, `npm ci`, patch applied:

| check | result |
|---|---|
| patch applies | clean, 3 files |
| `tsc --noEmit` | **0 errors** |
| `npm test` | **172/172** and **272/272** (269 before the patch) |
| lint | 0/0, 270 files |
| mutation: disable the sound/frame-sweep rule | test fails as it must; restored, green again |

## Not in this patch

`making-return-link.test.mjs` and `style-render-cli.test.mjs` exist on my ref and were
orphans there — I registered them and reported that separately. They are **not** in
this patch: both test product fixes (`production-view` `/article` links, the style
snapshot script) that the canonical tree does not contain. They belong to whichever
owner carries those fixes, not to claim/evidence.

Nothing here is a request to take my ref. Apply, re-run, or reject on the numbers.
