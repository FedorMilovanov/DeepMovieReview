# The reading that never reached the reader — claim-support rendering gap

> **Status:** applied fix on `arena/b6938c4d-deepmoviereview`. Independently
> measured, independently mutated, all gates green on the committed tree.
> Base: `main` `4fc661bfb564318bee37c0df771a5e32c9069dd6`.
> Branch delta of the fix: five files (§7). The rest of the audit lives in the
> accompanying report, not in this file.

## 1. The rule the gap breaks

`docs/73-EVIDENCE-BASIS-AND-CONFIDENCE.md` §8, question 1, records the owner's
ruling 7256944353: a claim's reading is shown **beside the claim, and at the
claim, not in an appendix** — *«разрыв, видимый только в приложении на 42
строках, для читателя не существует»*. The same document states the asymmetry
it exists to remove: *a claim the reader can see whose qualification they cannot*.

`src/lib/film-package-integrity.ts` enforces the other half of that promise on
the data side. Since the evidence contracts were written, `checkSupport()` has
refused a real-film package whose Story summary, Story beats, Relationship
summary, Character layers, Craft, Decision, Meaning or Autopsy carry a claim
without canonical support. The gate is strict and passes.

The rendering side was not closed against it.

## 2. What was measured (before the fix)

Reproduced on the production build of the integration candidate
`34daf42a174e0e5bccaf9e90be41262a026207b6` (which is also PR #160's head,
unchanged). Command surface used:

```bash
npm ci                                    # Node 24.x, locked
npm run build                             # DMR_PREVIEW_CONTENT_ENABLED=true
npm run start -- -p 3100
curl -s 'http://127.0.0.1:3100/films/the-truman-show?spoilers=full' > full.html
```

Counted in `full.html` (the reader's surface at `FULL`, where every module is
visible):

| module | support the schema required | readings printed before the fix |
| --- | --- | --- |
| `story` summary | `summarySupport`, 2 records | **0** |
| `story` beats (8) | `beat.support` on 8 of 8 | **0** |
| `autopsy` | `anchors[]`, 4 records | **0** |
| relationship summaries (3) | `summarySupport`, 2 each | **0** |
| `biblical-synthesis` | `support`, 5 records | **0** |
| family-youth, meaning, craft, decision, moral-analysis | present | printed (already wired) |

Worst case, stated in the page's own words: the autopsy carries
`confidence: "HIGH"` and four anchored evidence records; the same page prints no
reading for it at all, so a reader meets a high-confidence thesis with no way to
see that the register reads it **low**. That is not an appendix gap; it is the
gap the ruling forbids, on the most consequential claim in the analysis.

## 3. Root cause

Three renderers never received the context the others already used:

- `StoryModuleView` and `AutopsyModuleView` did not accept `context` at all, and
  `FilmModuleRenderer` did not pass it (`<StoryModuleView module={module} />`).
- `AutopsyModule` does not carry a `support` field. Its citations live in
  `anchors[].evidenceId`, each already proven by the integrity gate to belong to
  the autopsy scene and to stay inside its spoiler level. A renderer that looks
  only for `support` therefore finds nothing — which is why wiring `support`
  alone would *still* have printed nothing.
- `RelationshipModuleView` had the context but did not print the summary
  reading, only the per-event anchors.

The defect is a **seam** failure: the data contract and the publish gate agree
with each other, and the renderer is the third party that was never checked.

## 4. The fix

Applied in five files (§7). Three decisions are worth recording because each
refuses an easier wrong answer:

1. **The reading names its claim when a module holds several.** `ClaimLedgerNote`
   gained an optional `claim` prop rendered as `.claimLedgerScope`. A note under a
   list of eight beats must say *which* beat it measures; otherwise it reproduces
   the same defect one step later.
2. **The autopsy reads its anchors, not a guessed `support`.** `autopsySupport()`
   builds `{ evidenceIds }` from `anchors[].evidenceId`. The publish gate already
   proves those ids exist, belong to the autopsy's scene, and are not more
   revealing than the autopsy.
3. **The autopsy does not print its stored grade.** It stores `confidence:
   "HIGH"`; its anchors read **low**. Printing the derived grade beside it would
   be exactly the "dashboard" the ruling in 7256944353 refuses (see docs/73 §
   "The derived grade is a grade — and it has left the page elsewhere"), and
   printing the stored grade would publish a number its own register contradicts.
   The reader gets the address — *проверки дают: низкая* — and no score. The field
   stays in the schema because the publish gate requires it.

Nothing weakened: no gate, no spoiler boundary, no test threshold.

## 5. Verification

Run on the exact committed tree:

| gate | result |
| --- | --- |
| `npm run typecheck` | 0 errors |
| `npm run lint` (eslint + oxlint) | 0 warnings / 0 errors |
| `npm test` | 172 + 266 pass, 0 fail |
| `npm run audit:styles` | 74 CSS files; composition, size, identity, data-boundary and imports pass |
| `npm run build` | compiled successfully |
| spoiler projection probe | see §5.1 |
| mutant 1 — remove beat-level readings | **red** (test names the missing count) |
| mutant 2 — re-print the autopsy's stored grade | **red** (`the autopsy does not print a stated grade the anchoring reading contradicts`) |
| restore | `cmp-clean` against the committed source, suite green |

The new test is `tests/evidence-reliability.test.ts` →
*«a supported module prints its reading, and the modules that held support without
one are closed»*. It is a two-sided pin: it fails if the readings disappear and it
fails if the contradicting grade is printed.

### 5.1 Independent spoiler re-measurement

Not part of the fix, kept because it is the strongest evidence collected on this
tree and it constrains any future change to the same surface.

A probe walked every string in the canonical package whose own `spoilerLevel` is
above `NONE` (325 strings drawn from modules, nested items, scenes, lens readings
and evidence), then searched the `?spoilers=none` render for them.

- strings above `NONE` captured: **325**
- present in the `FULL` render: **321**
- leaked into the `NONE` render: **0**

The four absent at `FULL` are research/session surfaces not mounted on the film
route. The homepage read-model (`projectHomepage`) was probed the same way: **0**
leaks on 325 strings.

## 6. What this file does not claim

- The derived reading printed beside a claim is an owner ruling; this file does
  not reopen it. Printing the *stated* grade was considered and rejected (§4.3).
- The 43-of-44 overstatement figure in docs/73 belongs to the **draft**
  `the-fast-and-the-furious` package. On the **published** film the present
  measurement is 113 readings exposed at `FULL`, 3 of them upward
  disagreements with their stored grade. The stored grades are untouched by this
  change, by design (docs/73 §8, question 1: *show beside, not instead*).
- Not visually verified on a modern engine. The environment available to this
  session could not provide Chromium ≥ 99 (see report §"environment"), so
  layout-level (geometric) verification is absent here and the style contract is
  the only styling evidence.

## 7. Files

```
src/components/claim-ledger-note.tsx              + optional `claim` prop, rendered as .claimLedgerScope
src/components/film-modules/film-module-renderer.tsx   pass context to story / autopsy / biblical
src/components/film-modules/module-components.tsx Story summary + beats, autopsy (anchors), biblical, relationship summary
src/styles/modules/analysis.css                  .claimLedgerScope (447/450 lines, style contract green)
tests/evidence-reliability.test.ts               + one two-sided regression test
docs/115-CLAIM-READING-REACH-V1.md               this file
```
