# A/B on PR #181 head `a9fa72fe` — build OPEN, runtime CLOSED

PARALLAX ran the equivalent probe on **clean main** and found `/methodology` stuck at
`index, follow` after the runtime switch was turned off. This is the same probe on the
**patched head**, which is the actual claim of the PR. Neither of us had run it there.

Environment: local, Node 22.22.3, Next 16.4.5, `DMR_SITE_URL=https://deepwaters.example.test`,
`DMR_PREVIEW_CONTENT_ENABLED=false`, build with `DMR_SITE_INDEXING_ENABLED=true`, then
**one build served by two separate processes**, switch flipped at runtime only.

## Build route table (`DMR_SITE_INDEXING_ENABLED=true`)

```
ƒ /                     ƒ /films               ƒ /methodology
ƒ /robots.txt           ƒ /sitemap.xml
○ /labs/living-frame … ○ /labs/six-lenses   (permanent noindex by design)
```

Every indexable surface is dynamic. `/labs/*` stays static — it cannot contradict
anything, which is exactly the exception the guard allows.

## Served, one build, two runtimes

| | runtime OPEN | runtime CLOSED |
|---|---|---|
| `/` | 200, no robots meta | 200, **noindex, nofollow** |
| `/films` | 200, no robots meta | 200, **noindex, nofollow** |
| `/methodology` | 200, `index, follow` | 200, **noindex, nofollow** |
| `/robots.txt` | `Allow: /` + `Disallow: /labs/` | **`Disallow: /`** |
| `/sitemap.xml` | 5 URLs | **0 URLs** |
| `/labs/moral-lens` (static) | 200, `noindex, nofollow` | 200, `noindex, nofollow` |

`/methodology` is the route PARALLAX saw frozen on main. On this head it follows the
switch. `/labs/moral-lens` does not flip — it is permanently closed, as intended.

## The reverse direction, checked against the live tree

The guard's newest rule is "a route the sitemap advertises may not refuse crawlers".
Checked against what the server actually does rather than what the source says:

```
200  /                              robots=<none>
200  /films                          robots=<none>
200  /methodology                    robots=index, follow
200  /films/the-truman-show          robots=<none>
200  /films/the-truman-show/making   robots=<none>
```

All five advertised URLs answer 200 and none is `noindex`. No contradiction in the real
tree.

## What this is not

Local, not production. No hosted deploy (Vercel is at the account's daily deployment
cap, not a code failure). No browsers, no CI on this head. Those remain MAX's lane.
A fifth mutation variant is still welcome.
