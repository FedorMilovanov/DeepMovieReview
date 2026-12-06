# Spiler-level preservation across the reading layers (v1)

Status: implemented and verified on `arena/b6938c4d-deepmoviereview`.
Base: main `4fc661bf` → PR #160 `34daf42a` → this work.

## The defect

The reader keeps the chosen spoiler level only in the query string
(`?spoilers=minor|major|ending|full`). Every link that leaves the article and
comes back must therefore carry that level; a bare link silently resets the
reader to `NONE`, which re-gates passages they had already unlocked.

Measured on the production build, before the fix:

| Origin | Link | Result |
| --- | --- | --- |
| reader @ FULL | `/films/:slug/making` (3 places) | level dropped |
| reader @ FULL | `/films/:slug` + `#article-top` | level kept |
| dossier @ FULL | `/films/:slug` (back) | level dropped |
| dossier | `/films/:slug/article` | 308 hop, so two round trips |

So the round trip reader → dossier → reader lost the level twice.

## Why it survived review

`tests/investigation-contract.test.ts` asserted `makingHref` at `NONE` only.
At `NONE` a dropped level and a kept one produce the same string, so the
assertion was true either way. The pin now iterates MINOR/MAJOR/ENDING/FULL
and requires every cross-layer film link to carry its level.

## The fix

- `src/lib/film-investigation.ts` — `makingHref` and `makingAnchorHref` now go
  through `withSpoilerQuery`, like `articleHref` / `dossierHref` / `diveHref`
  already did.
- `src/components/film-article/article-view.tsx` — the header "way back" link.
- `src/app/films/[slug]/page.tsx` — the production entry card.
- `src/components/film-article/production-view.tsx` — the dossier's own header
  links: no longer `/article` (308), and they keep the arriving level.
- `src/app/films/[slug]/making/page.tsx` — reads `searchParams` and passes the
  parsed level down, the same way the film page already does.

The dossier itself keeps its single-level design (it discusses the ending and
warns first); this change is about not destroying the reader's choice on the
way in and out.

## Verification

- New `tests/making-return-link.test.mjs`: 3 assertions, both mutants go red
  independently (restoring the `/article` href; hardcoding the level to NONE).
- Extended investigation contract test: 10/10, red when `makingHref` loses the
  query, green after restore (`cmp`-clean).
- Production build, measured on the rendered HTML:

```
reader @ none   → /making
reader @ minor  → /making?spoilers=minor
reader @ ending → /making?spoilers=ending
reader @ full   → /making?spoilers=full
dossier @ none  → /films/the-truman-show
dossier @ full  → /films/the-truman-show?spoilers=full
```

- Gates: typecheck 0, lint 0/0 (269 files), style contract 74 CSS,
  `npm test` 175/175 + 266/266, production build compiled.
