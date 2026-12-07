# Rendered contrast measured locally, with its limit stated (v1)

Status: measured on `arena/b6938c4d-deepmoviereview` @ `2748fbd`, production
build, Chrome 92 viewport 390×844, no layer reset injected.

## What was measured

For every visible text-bearing leaf on five routes — 667 nodes — the painted
`color` was composited against the first opaque ancestor background and judged
against WCAG 2.1 AA (4.5:1 normal, 3:1 for ≥24 px or ≥18.66 px bold):

```
text nodes measured: 667
below AA:            0
```

Routes: `/`, `/films`, `/films/the-truman-show` (NONE), the same at FULL,
`/methodology`.

## The caveat, checked instead of assumed

This engine does not support CSS `@layer`, and an unstyled block would make the
measurement meaningless. So the built CSS was inspected directly:

```
build ships @layer?  yes — .next/static/chunks/2rxy1ize8hakl.css
bytes inside @layer blocks: 593 of 104 876   (0.6 %)
layer names: base, properties, theme, utilities
```

The `@layer` occurrences are Tailwind's layer *headers*, wrapped in `@supports`
guards; the rules themselves — including every colour token — sit outside them
and apply. So the 0-below-AA result is not the artefact the earlier geometry
work had to correct for, and this run needed no post-load reset.

## What this does not say

- It does not clear the CI red. That one fails **before** any comparison, on
  `Background PNG must be opaque 254 !== 255` (`docs/121`), and it runs WebKit,
  which this sandbox has no engine for.
- It does not cover text drawn over images, gradients or the cover reel: this
  probe resolves the first opaque *ancestor background*, which is the right
  approximation for editorial text and the wrong one for a caption laid on a
  still. Those regions are what the CI pixel audit exists to cover.
- It is one engine and one width. Firefox and WebKit engines are unavailable.

So: **PASS for flat editorial text at 390 px in Chromium; not a substitute for
the three-engine pixel audit.**
