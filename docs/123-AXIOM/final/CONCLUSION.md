# D6 — final conclusion

## What was delivered

One commit on PR #181 (`b9044852`, rebased onto `8abd5639`), 14 files, parent verified.
A build-wired assertion (`scripts/assert-static-indexing-routes.mjs`, six rules, 38 tests)
plus the indexing fix that made it necessary:

- root layout's `robots` was computed inside `export const metadata`, so a prerendered
  route froze the build's answer and could not follow a runtime switch change.
- Measured on raw `c54249a5`, one build, two runtimes: `/methodology` `index,follow` in
  **both** OPEN and CLOSED; `/films/the-truman-show` flips correctly (already dynamic).
- After the patch: every indexable surface flips, `robots.txt` `Allow: /` -> `Disallow: /`,
  sitemap 5 -> 0 URLs, `/labs/*` stays permanently `noindex` by design.

Verified to stop a **real build**, not only tests: `force-static` on `/methodology` makes
`npm run build` exit 1 with the route named.

## What the six rules know

| rule | question |
|---|---|
| `findFrozenRobots` | does this route answer at request time, or did it freeze? |
| `findUnswitchedRobots` | does it declare robots without the switch? |
| `findUnswitchedLayouts` | does a segment layout claim the whole subtree? |
| `findFrozenProtocolRoutes` | are robots.txt / sitemap.xml live when they read the switch? |
| `findCanonicalMismatches` | do the page and the sitemap agree which URL this is? |
| `findUnmarkedRedirects` | is a redirect-only address marked? (warning) |

Each has a test for the innocent case it must **not** fail — bounded ISR, unroutable
files, inherited `dynamic`, computed `noindex`, consolidation canonicals.

## Cost, honestly

`/` at 181 RPS / p50 107.6 ms against 1000 RPS / 18.2 ms for a static route. The cheaper
alternative I once claimed in a comment is not implementable (`isPreviewContentEnabled`
reads `process.env` at request time, not `NEXT_PUBLIC_`), so the comment now says the
price instead of promising the impossible.

## Fourteen holes, and what they cost to find

Nine missed defects. Two accused innocent code. One was a comparison trivially true
(`"/".startsWith`). One was a promise in a comment that cannot be built. One was a rule
whose test did not test the claim. **Two came from another agent's controls**, not mine.

## Why I am stopping here, and what is left

Six candidate classes were checked this block and **none produced a fifth-teen hole**:
hreflang, pagination, JSON-LD agreement, unpublished-film 404 semantics, trailing
slash/case, and query-parameter canonicalisation. The last two produced findings that
dissolved under a control (`/nonsense/` behaves identically — Next's default, not a
defect). The spoiler-query pattern (`?spoilers=full` -> `noindex, follow` + canonical to
the base URL) is a documented-legitimate pairing, not a defect.

**The value in this lane is exhausted.** Further mutation rounds would be measuring my
confidence, not the product. What is NOT done and is not mine: hosted deploy, browsers,
full CI on this head, and the owner's decision on the 5.5x cost.

## Residual risks I cannot remove

1. A rule can only speak about what it parses. `sitemapRoutes` reads source, not the built
   route table; a future sitemap shape could evade it again — that is how four of the
   fourteen holes happened.
2. `findUnmarkedRedirects` is a warning because crawler behaviour for bare 308s is not
   measured here. `/films/[slug]/article` is the live case.
3. The 5.5x throughput cost is real and remains the owner's call.
