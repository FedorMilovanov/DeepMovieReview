# Share cards, cache policy and the index contract (v1)

Status: measured on `arena/b6938c4d-deepmoviereview` @ `037fa20`, production
build (`DMR_SITE_URL=https://deepwaters.example.test`,
`DMR_SITE_INDEXING_ENABLED=true`), single-request probes on loopback.

Three surfaces a reader meets *before* the page, or in a cache, checked
because they are the ones nobody clicks on and everybody assumes.

## Share cards

| Route | Image | Servable | Size | Card aspect |
| --- | --- | --- | --- | --- |
| `/` | `/og-home.png` | 200, `image/png`, 139 868 B | 1200×630 | 1.90 |
| `/films/the-truman-show` | `/og/truman-show-share.jpg` | 200, `image/jpeg`, 124 314 B | 1200×630 | 1.90 |
| `/films/the-truman-show/making` | `/og/truman-making-share.jpg` | 200, `image/jpeg`, 140 181 B | 1200×675 | 1.78 |

All three satisfy the 1200×630 floor; all are between 1.78 and 1.90, so the
1.91:1 card crop loses nothing. `og:title`, `og:description`, `og:type`,
`og:site_name`, `twitter:card=summary_large_image` and `twitter:title` are
present on every route, and `og:image:alt` is honest about what the picture is:

> «Иллюстрация ИИ, не кадр из фильма. Человек с чемоданом…»

That matters more than the pixels: a share card that lets a reader believe an
AI illustration is a still from the film is a small lie told at scale.

## Security headers

```
Content-Security-Policy: default-src 'self'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'; object-src 'none'; script-src 'self' 'unsafe-inline';
  style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:;
  connect-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; manifest-src 'self'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
```

Checked against the page rather than read off the config: the document
references **no external origin** (no CDN script, font or image), so
`default-src 'self'` is not aspirational. `unsafe-inline` on script and style
is required by the inline scripting-reader marker and inlined critical CSS; it
is a documented trade, not an oversight.

## Cache policy — two deliberate classes

| Route class | `Cache-Control` |
| --- | --- |
| `/`, `/films`, `/methodology` (static) | `s-maxage=31536000` |
| `/films/[slug]`, `/making`, `/session` (dynamic) | `private, no-cache, no-store, max-age=0, must-revalidate` |
| `/robots.txt`, `/sitemap.xml` | `public, max-age=0, must-revalidate` |

The film routes are uncacheable because their body depends on `?spoilers=`:
a shared cache holding the FULL body and serving it for `?spoilers=none`
would hand a reader the ending they had not asked for. That is the right side
to err on.

Verified harmful in practice? No. Three cold requests to
`?spoilers=full` returned 200, 2 337 886 B and **113 ledger notes each**, and
`cmp` reported all three byte-identical — so `no-store` costs re-rendering, not
stability or correctness.

The static pages carrying `s-maxage=31536000` are the pre-launch shell, whose
content changes only with a deploy; a deploy replaces the cache anyway. Worth
knowing, not worth changing here.

## The index contract, per level

```
NONE   : (no robots tag)          indexable
MINOR  : noindex, follow
MAJOR  : noindex, follow
ENDING : noindex, follow
FULL   : noindex, follow
canonical: /films/the-truman-show   at every level
```

This is the right shape and it is deliberate in source: a spoiler-scoped view
points its canonical at the clean address and asks not to be indexed itself,
while keeping `follow` so the link graph still flows. No level produces a
second indexable variant of the same page.

## Navigation without scripts

All five entry routes answer 200 and still offer a way onward with scripts
disabled: a labelled `nav`, the skip link, a link into the catalogue, and — on
every route except `/methodology` — a link back to the article. Nothing here
depends on hydration.
