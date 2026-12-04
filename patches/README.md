# Font policy patch: `font-display: optional`

Prepared by MAX AGENT 2 on 2026-11-29, against ENG head `4165452`
(`arena/b698036e-deepmoviereview`). Verified in `/tmp/v4`, not committed to any
branch — this is a product decision about typography, not a technical fix.

## Why

The cold-anchor failure (`top` lands ~10px below the target on a deep link) is
not a scroll bug. Headings set in Oswald lose a line when the web font replaces
the fallback: four H2 on the Truman reader go 3 lines → 2, `-31.4px` each,
`docH` drops 688px, and an anchor resolved before the swap ends up off by the
remainder. Measured on the live head at 768×1024 with 300ms font latency.

`font-display: optional` removes the swap: if the face is not ready at first
paint, it is never substituted for that visit. `docH` cannot change under an
anchor, so the first landing is correct by construction.

## Files

| file | change |
|---|---|
| `src/styles/fonts.css` | **new** — 18 `@font-face` declarations copied from `@fontsource-variable/{inter,oswald,jetbrains-mono}`, `font-display: optional`, asset paths `../../node_modules/@fontsource-variable/<pkg>/files/*.woff2` |
| `src/app/layout.tsx` | replace the three package imports with `import "../styles/fonts.css";` |
| `scripts/homepage-audit.mjs` | C07 accepted only the package import and would fail; now accepts either local declaration path, still rejects any CDN request |
| `tests/style-contract.test.mjs` | new test: every face is `optional`, no `swap`, layout imports the repository file and not the packages |

Apply with:

```bash
cp patches/fonts-optional.css src/styles/fonts.css
git apply patches/layout-fonts.patch
git apply patches/homepage-audit-c07.patch
cat patches/font-policy.test.mjs.txt >> tests/style-contract.test.mjs
```

`git apply --check` was verified on all seven live heads: `b698036e`,
`652db278`, `f834eeb3`, `dcd061ab`, `71aa156e`, `9c1101dc`, `a74e6946`.

The C07 hunk carries a single line of trailing context on purpose. With the
three-line default it also matched the C08 check, which differs between the
brand and GM-05 branches, and `git apply` failed there for a reason unrelated to
this patch.

## Verification (on head `4165452` + patch)

| check | result |
|---|---|
| `next build` | passes; 18 `optional` declarations in the bundle |
| fonts still load | 6 woff2, all 200; Inter/Oswald/JetBrains `loaded`; H2 renders 112.9px in Oswald |
| canonical cold-anchor method, 300ms, 7 widths × 3 | **0/21 failures**, delta within ±0.44px |
| strict all-sample criterion (`anchorSamplesWithinTolerance`) | **0/12 cases** |
| negative control: head without patch | **8/14 … 12/21 failures** |
| C07 positive / negative | `ok` / `FAIL` when the file is absent |
| new policy test positive / negative | `ok` / `not ok` when any face is `swap` |

## Cost to state honestly

On a cold, slow connection the first visit keeps the fallback font for that
visit; repeat visits use the cached woff2 and the full typography. This trades
"always Oswald, sometimes a 10px anchor miss" for "always an accurate anchor,
occasionally a fallback font". That trade is the owner's call.

`font-display: fallback` was not measured. It keeps a short block period and
allows substitution later, so the miss returns less often; measure the same way
before choosing it.
