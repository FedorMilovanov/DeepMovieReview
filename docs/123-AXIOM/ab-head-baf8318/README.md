# A/B on head `baf8318c` — and the guard proven inside a real build

Everything before this block measured the guard statically. This is the first run that
answers "does it actually stop a build?" and "does the head behave end to end?".

Environment: Node 22.22.3, Next 16.4.5, `DMR_SITE_URL=https://deepwaters.example.test`,
`DMR_PREVIEW_CONTENT_ENABLED=false`, build with `DMR_SITE_INDEXING_ENABLED=true`, then
**one build served by two processes**, switch flipped at runtime only.

## 1. The guard blocks a real build, not just a test run

```
src/app/methodology/page.tsx:  force-dynamic -> force-static
npm run build -> exit 1

static indexing assertion: /methodology is marked `dynamic = "force-static"`, which
opts out of request rendering (src/app/methodology/page.tsx).
```

Not a unit test asserting an exit code — the production build refused to complete.

Real tree, same command: `build = 0`, guard `PASS` inside it, routes `ƒ /methodology`,
`ƒ /films/[slug]`.

## 2. Served, one build, two runtimes

| route | OPEN | CLOSED |
|---|---|---|
| `/` | none | `noindex, nofollow` |
| `/films` | none | `noindex, nofollow` |
| `/methodology` | `index, follow` | `noindex, nofollow` |
| `/films/the-truman-show` | none | `noindex, nofollow` |
| `/films/the-truman-show/making` | none | `noindex, nofollow` |
| `/labs/moral-lens` | `noindex, nofollow` | `noindex, nofollow` |

```
robots.txt OPEN:   Allow: /   Disallow: /labs/   + Host, Sitemap
robots.txt CLOSED: Disallow: /
sitemap.xml:       OPEN 5 URLs -> CLOSED 0 URLs
```

Every indexable surface follows the switch. `/labs/moral-lens` does not move — permanent
`noindex` by design, which the guard accepts and the page proves.

## What this does not cover

Hosted deploy (Vercel free tier daily cap, not a code failure), browsers, full CI on this
head. Local only.
