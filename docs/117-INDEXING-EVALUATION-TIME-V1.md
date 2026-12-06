# The indexing switch had two evaluation times (v1)

Status: implemented and verified on `arena/b6938c4d-deepmoviereview`.

## The defect

`siteIndexingEnabled()` reads `process.env`. It was evaluated at **two
different moments**:

| Consumer | Evaluation | Route type |
| --- | --- | --- |
| `src/app/layout.tsx` root `robots` tag | module scope, once at build | static |
| `src/app/robots.ts` | build (prerendered) | `○` static |
| `src/app/sitemap.ts` | build (prerendered) | `○` static |
| `src/app/films/[slug]/page.tsx` | per request | `ƒ` dynamic |
| `src/app/films/[slug]/making/page.tsx` | per request | `ƒ` dynamic |

So on a self-hosted `next start`, changing the flag in the runtime environment
moved the film pages but not `robots.txt`, not `sitemap.xml`, and not the root
robots tag. Measured on the production build, runtime flag `false`, build flag
`true`:

```
robots.txt : Allow: /            <- baked, still open
sitemap    : 5 URLs              <- baked, still open
film page  : noindex, nofollow   <- live, closed
```

and the reverse (runtime `true`, build `false`):

```
robots.txt : Disallow: /
sitemap    : 0 URLs
film page  : (no robots tag — indexable)
```

That is exactly the contradiction `src/lib/site-indexing.ts` was written to
remove — its own comment says «a single function cannot disagree with itself» —
and the failure `docs/33-CONTROL-AUDIT.md` records as fixed.

## Why it survived

The existing regression test checked that every consumer calls
`siteIndexingEnabled()` and none re-derives it. That is true. It never asked
*when* each one calls it, which is where the two answers came from.

## The fix

- `robots.ts` / `sitemap.ts`: `export const dynamic = "force-dynamic"`. They
  describe what is crawlable now, so they are evaluated per request, like the
  pages they describe.
- `layout.tsx`: the root `robots` tag calls `siteIndexingEnabled()` inside
  `metadata` instead of capturing it in a module-scope constant.

Cost is one function call per request; the underlying data is static imports.

## Verification

Runtime flag `false` on a build made with `true` — robots.txt `Disallow: /`,
sitemap 0 URLs, film page `noindex, nofollow`. Runtime flag `true` on a build
made with `false` — robots.txt `Allow: /` with `Host` and `Sitemap`, sitemap 5
URLs (home, /films, /methodology, the Truman page, its making page; no draft
slug), film page with no robots tag.

New pin in `tests/regression.test.ts` asserts both endpoints are
`force-dynamic` and that the layout does not capture the switch at module
scope. It goes red when either is reverted, green after restore (`cmp`-clean).

Gates: typecheck 0, lint 0/0 (269 files), style 74 CSS,
`npm test` 175/175 + 267/267, production build compiled.
