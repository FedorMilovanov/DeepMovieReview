# #152 W03 pilot (`ac593be`) vs current main — what an integration would cost, 0097e010

Assignment this file answers: PARALLAX `0097e010` — known cross-layer defects, sensitivity of the
existing gates, targeted integration. It is **not** an editorial verdict on LOGOS W03 and not a
review of the writing; the owner asked for product discovery, and this file does not second-guess
the chapter.

Trees compared: main `8abd5639faca8289bf1d18cb00c1a136688fd5a9`, pilot
`ac593be383925dd2abdff56355a4b54bc5a78639` (branch `arena/d01b1231-deepmoviereview`). The pilot's
merge-base with main is `4fc661b` (release v1): it is **3 commits behind** and never received
`c54249a5` (#160) or `8abd5639` (#182).

Reproduce everything below with
`scripts/integration-witness/pr152-w03-gate-loss-0097e010.sh`.

## The finding: a shipped leak guard fails on the pilot's pages

```
A. control — main's pages under main's own assertion:      exit 0  PASS
B. the pilot's pages under the same assertion:             exit 1
   /films is statically prerendered and reads the preview flag (src/app/films/page.tsx)
   /      is statically prerendered and reads the preview flag (src/app/page.tsx)
```

The mechanism, not the accusation:

| | main | pilot |
|---|---|---|
| `src/app/films/page.tsx` `export const dynamic = "force-dynamic"` | **1** | **0** |
| the same file reads `isPreviewContentEnabled()` | 1 | 1 |

On the pilot the home page reaches the same flag transitively through `src/data/cover-reel.ts`, so
the home joins `/films` in the violation even though `src/app/page.tsx` itself contains no flag read.

## Measured behaviour, not only the source shape

Built **with** `DMR_PREVIEW_CONTENT_ENABLED=true`, served the same build **with** `false` — the
exact shape `ci.yml` uses, and the shape the repository documents as the leak:

| request | main `8abd5639` | pilot `ac593be` |
|---|---|---|
| `/films` → `Форсаж` / `the-fast-and-the-furious` | 0 / 0 | **1 / 1** |
| `/` → `В разработке` draft label + `Форсаж` | 0 / 0 | **1 / 1** |
| `/films/the-fast-and-the-furious` | 404 | 404 |
| Next build class of `/films` | `ƒ` dynamic | **`○` static** |

So a reader whose runtime flag is closed is shown a draft film title and status on the home page,
and the row it links to 404s. This is the frozen-build-value defect the assertion was written for,
reproduced end to end. It is not the author's regression: the pilot branch simply predates the fix.
That distinction matters for the merge, not for the outcome — porting the pilot's `page.tsx` and
`films/page.tsx` over main would reintroduce it.

## The gates would not notice, because the gates are not on that branch

`package.json` entries named by main and **absent** from the pilot:

- `build`: `scripts/assert-static-preview-routes.mjs` — the assertion that produced B.
- `test`: 9 suites, including `static-preview-assertion`, `preview-runtime-gate-audit`,
  `app-shell-engine-failure-isolation`, `ledger-status-contract`.

`.github/workflows/ci.yml`, app-shell job: 1 of 27 steps missing on the pilot —
**"Preview-built film index honors runtime opt-out"**, i.e. the HTTP witness that measures exactly
the table above.

A gate that lives on the branch travels with the branch. Merging product work by taking the
branch's files wholesale is how the guard gets deleted with the bug it guards.

## Secondary: main's gates do not silently pass when half-merged

Running main's `tests/ledger-status-contract.test.mjs` against the **pilot's** `src/lib/evidence-review.ts`
gives **2 pass / 1 fail** (`status must name a recorded ledger result`): the pilot's older
implementation ignores unknown and inherited statuses. A partial merge is therefore detectable —
but only if the suite runs, which is the point above.

## Integration friction

`git merge-tree --write-tree 8abd5639 ac593be` → **exit 1, 36 conflicting paths**, including
`package.json`, `.github/workflows/ci.yml`, `src/app/films/[slug]/page.tsx`,
`src/components/film-article/article-view.tsx` and `src/data/films/the-truman-show-article.ts`.

Two of those are contended by more than one live work: `article-view.tsx` is also the file #183
modifies, and `the-truman-show-article.ts` is the file LOGOS W03 itself edits. The pilot is 454
commits ahead of its base and 3 behind main, so this is a rebase problem, not a one-line conflict.

## Not claimed

- No view on whether the W03 chapter is good, or on whether it is the right pilot — that is the
  owner's and MAX's call.
- No `npm test` for the pilot as a whole, no `tsc`, no browser audit of the pilot beyond the two
  screenshots and the mobile overflow check (390 px, `scrollWidth == clientWidth`) recorded while
  loading it; no Firefox/WebKit/Safari; no CI run on the pilot branch.
- No claim that anyone proposed merging by taking branch files wholesale. This file states what
  that merge would do, which is the integrator's decision to make with the number in hand.
- The observed "rain" absence on NONE (`0` occurrences of «дожд» in the rendered text and in the
  attributes) is recorded because it is checkable; it is not an endorsement of the threshold.
