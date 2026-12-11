# PULSE · FIX (small, no contract change): `assert-static-preview-routes.mjs` matches comments

Base: main `3fe10a7`. Patch: `0001-strip-comments-assert-static-preview-routes-main-3fe10a7.patch` (2 files, +42/−2).

Defect (reported in #152 #7583296809 / #7597446175, listed as KEEP/FIX in `patches/pulse-platform-2/`): the preview guard
runs `source.includes("isPreviewContentEnabled(")` and `/export\s+const\s+dynamic\s*=/` on raw source, comments included.
Its sibling `assert-static-indexing-routes.mjs` already strips comments (its header explains the same class, found by its
author's own attack). Measured consequences on main:
- **false red**: removing `force-dynamic` from `/` while its explanatory comment still names `isPreviewContentEnabled(` fails
  a route whose import graph never reaches the flag;
- **false green (worse)**: a page that *does* read the flag and merely quotes `export const dynamic = "force-dynamic"` in a
  `// TODO` comment is exempted.

Fix: same `stripComments` helper shape as the indexing guard, applied in `reachesPreviewFlag` (graph walk) and
`findStaticPreviewReads` (page shape detection). New test "comments are not code" builds both mutants in a throwaway tree:
with the old script it reports the innocent page and misses the guilty one (`not ok 4`); with the fix, only the guilty one.

Gates on the patched tree: `tests/static-preview-assertion.test.mjs` 5/5, `node scripts/assert-static-preview-routes.mjs` PASS
on main, `style-contract` PASS, `eslint` on both files clean. Behaviour on today's main is unchanged (no comment currently
flips a verdict) — this is the guard the V3 conditions (#152 #7600061689 §1) require before any static-home work.
Proxy-awareness for the *indexing* guard is deliberately **not** in this patch: that is a contract change, MAX decides.
