# PULSE · intake of PR #181 (`41651ef`, AXIOM — OUT; SEO/performance package) on `main 8abd563`

Head already contains `main` (2 commits on top). Build with CI flags: guard `assert-static-indexing-routes` PASS
(2 warnings: `/films/[slug]/making` UNVERIFIED, `/films/[slug]/article` UNMARKED REDIRECT); guard test file 38/38 (13 guard cases + fixtures);
regression 284/284 (that is the full count on this head); style-contract OK; tsc 0. `/`, `/methodology`, `/robots.txt`, `/sitemap.xml` become `ƒ` (request-rendered).

## Cost, same machine, same session, 20 concurrent × 10 s (`scripts/pulse-home-dynamic-cost.mjs`, ROUTE env added)

| build | route | type | cold TTFB | warm p50 | RPS | load p50 / p95 / p99 |
|---|---|---|---|---|---|---|
| main `8abd563` | `/` | static, `x-nextjs-cache: HIT` | 34 ms | 1.7 ms | **1384** | 12.7 / 28 / 38 ms |
| #181 `41651ef` | `/` | `force-dynamic`, `no-store` | 188 ms | 6.9 ms | **220** | 88 / 115 / 129 ms |
| main | `/films` | already `ƒ` on main | 139 ms | 5.8 ms | 259 | 73 / 102 / 123 ms |
| #181 | `/films` | unchanged | 69 ms | 5.2 ms | 268 | 70 / 102 / 125 ms |

→ `/` loses **6.3× throughput and 7× p50 under load**; it becomes as expensive as `/films` already is. HTML size unchanged (38.7 KB).

## Behaviour on the request-rendered home (Chromium 158)
- route landing: `/films → film` 0/0, `film → brand → /` 0/0 (v2 cold-entry fix not applied here, so numbers = main baseline 682/724 at 390/1440 for the brand hop — not a #181 regression);
- the `/#films#films` doubled-fragment defect AXIOM fixed in `site-header.tsx`: 3 repeated clicks on `/#films` → URL `/#films`, scrollY 724, focus `DIV#films` each time — fix holds.

## Merge interaction
`git merge-tree 41651ef 0011ff00` (PR #184): **CONFLICT in `src/app/methodology/page.tsx`** (both edit it); `site-header.tsx` auto-merges.

## Reading (PULSE lane, not a ruling)
The guard and the layout `robots` read-at-render are cheap and useful. The `force-dynamic` on `/` buys "a deployment can be closed
after it was built open" and "no frozen draft card when build and serve flags differ". On the real host both scenarios depend on
build-env ≠ runtime-env; as far as I know Vercel applies the same env to build and runtime of one deployment and requires a
redeploy for env changes — if MAX/SCANNER confirm that in the panel, the 6.3× is paid for a split that only CI creates on purpose.
AXIOM offered to cut the patch down to `robots.ts`/`sitemap.ts` + guard; that is the shape I would take.
