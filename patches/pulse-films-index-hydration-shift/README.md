# PULSE · `/films` index: hydration removes the no-script note → CLS 0.036 @390 on every load (`main` c54249a5)

Found while sweeping the remaining routes with `scripts/pulse-cls-sources.mjs` (3 runs × {390,1440}; `cls-src-rest-routes-main-c54249a5.json`):

| route | 390 | 1440 | source |
|---|---|---|---|
| ~~`/study/kitchen` (+`?spoilers=major`)~~ | — | — | **404** — wrong path; real route measured in `pulse-spoiler-ladder-cost/` (0.0013 / 0.0033) |
| `/films/the-truman-show/making` | 0.0025 | 0.0001 | standfirst swap |
| `/methodology` | 0 | 0 | — |
| `/films/the-truman-show/article?spoilers=full` | 0.0172 | 0.0302 | same as film page (entry plate; see `pulse-display-fallback`) |
| **`/films`** | **0.0369** (3/3) | **0.0134** (3/3) | `DIV.filmList` y 663→571, `.filmFilter` h **165→73** @390, 139→73 @1440 |

Not fonts (fonts blocked → identical), not network. `scripts/pulse-hydration-diff-probe.mjs` (DOM with JS off vs. hydrated)
isolates it to one element: `src/components/film-index-filter.tsx:42`

```tsx
{!hydrated ? <p id="film-filter-unavailable">Поиск доступен после загрузки скриптов; полный список ниже.</p> : null}
```

The server renders the note (2 lines @390 = 53 px + 8 px gap + margins = 92 px; 1 line @1440 = 66 px), `useHydrated()` flips
~150–300 ms later and the note is unmounted, pulling the count line and the whole film list up. Deterministic on every
`/films` load with JS, independent of cache state. It is the largest single CLS source on the site after the entry plate,
and unlike the font ones it is not addressed by either font patch.

No patch from me: the note is deliberate progressive enhancement (`use-hydrated.ts`: "the server and failed-script view
remain useful until React has actually hydrated"), so how to keep that intent without the shift is a product/a11y call
(owner, VECTOR, LOGOS). Measured options:
- `<noscript>` for the visible note + `.visuallyHidden` copy for the `aria-describedby` target during the window → shift 0,
  but a user whose scripts *fail* (not disabled) sees only a disabled field;
- keep the note mounted after hydration with `visibility:hidden` in a shared grid cell with the count line → shift 0, costs
  ~2 lines of permanent whitespace under "Показано N из N" @390;
- show the note *in place of* the count line before hydration (count is a no-op without JS) → shift reduced to the 1-line
  difference (~27 px @390), not zero.
