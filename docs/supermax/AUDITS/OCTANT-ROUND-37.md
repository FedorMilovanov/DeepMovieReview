# OCTANT — ROUND 37: D33 closed, and my R34 disposition corrected

Date: 2026-12-01. Tree: `0b1cd1a` (R36) + this round's fix.
Branch `arena/070bf537-deepmoviereview`. Evidence: `evidence/round37-*`.

## 1. I was wrong in R34, and the fix needed no reader decision

R34 left D33 `BLOCKED_WITH_EVIDENCE` on a reader decision, claiming the standard
fix was forbidden by the test comment. Re-reading the contract literally:

> a reader whose scripts are **absent or blocked** must see the contents without
> interacting … It is not hidden from the readers who depend on it.

The protected class is the reader **without working scripts**. A reader whose
scripts run is not in it — hydration **already** removes that list today. Moving
the removal to before the first paint changes **no reader-visible end state**; it
only deletes the interval in which the list was painted and then deleted.

So the fix sits inside the existing contract. **No assertion, forbidden-markup
rule or threshold was changed.** My R34 wording is superseded by measurement.

## 2. Mechanism

- an inline head script sets `document.documentElement.dataset.js="on"` before the
  first paint;
- `@media screen { html[data-js="on"] .articleOutline[aria-label="Разделы статьи без JavaScript"] { display: none; } }`;
- the marker is revoked **immediately** when a bundle fails, via the `error` event
  on its own `SCRIPT` element;
- a 5000 ms backstop revokes it if the header slot never filled.

**Why not `noscript`:** it fires when scripting is *disabled*, not when it is
*enabled but blocked*. The contract protects the blocked reader explicitly, so the
signal must be real script execution. This is the whole reason a marker is needed
instead of the project's existing `noscript` idiom.

## 3. Measurement

| | before (R34) | after |
|---|---|---|
| rates | 1× / 4× / 8× | 1× / 4× / 8× / **12×** |
| runs over budget | **6 of 12** | **0 of 12** |
| max CLS | **0.2365** | **0.0008** |
| list height at first paint | 446 px | **0 px** |
| landing | 194 px | **194 px** |

Slot delivery, measured to justify the backstop deadline: **0.35 s at 1×, 0.85 s at
4×, 1.65 s at 8×, 2.7 s at 12×**.

**Three reader classes, in a real browser:**

| class | result |
|---|---|
| scripting **disabled** | open list, `display: grid`, **446 px**, 4 links, no collapsed ancestor, marker absent |
| scripting **enabled but blocked** | open list, **446 px**, 4 links — marker revoked by the error listener |
| scripting **runs** | list **0 px at first paint**, panel in the header |

Other gates: route stability **28 / 8 absent / 0**, deep link **72 / 0**, axe
**33 Chromium scans / 0 violations**, regression **184 / 184 / 0**, lint **0 / 0**
(216 files), tsc **0**, build **0**.

## 4. Three errors of mine, and what caught them

**4.1 — the first version broke the blocked reader.** Hiding by bare class meant
the inline marker ran, the bundle never did, and the reader got **neither list nor
panel**. The CLS number was already perfect at that point — it was the
**three-reader-class probe** that caught it. A green stability number is not
evidence that the protected readers still have their contents.

**4.2 — the backstop's premise was wrong.** An empty header slot does not mean
failed hydration: on `/making` the slot legitimately never fills, so the marker was
revoked at 5 s and an **836 px** list appeared — reading CLS **0.878** at 390 and
**0.5459** at 1440, both at `startTime ≈ 5070 ms`. The route-stability audit caught
it. Fixed by selecting the **exact accessible name**: the production view's outline
is called «Разделы материала» and is never handed to the header, so it is never
hidden and the backstop has nothing to reveal there. `/making` now holds 836 px
constant at 1500 / 4500 / 6000 ms.

**4.3 — R35 left a latent build break.** The probe I committed into `evidence/` was
picked up by the build's type check (`TS2307`). R35's build passed because the copy
happened after it. `tsconfig.json` now excludes `docs/supermax/AUDITS/evidence/**`,
matching the eslint ignore that already existed for the same reason.

## 5. The gate

`the contents handover leaves the flow before paint, and only for a scripting
reader` pins the marker, the error revoke, a backstop deadline above measured
hydration, the exact-name selector, the **absence** of a bare-class selector, the
print rule, and the production outline's distinct name.

**Mutation replay:** widening the selector back to the bare class turns it red
(**184 / 183 / 1**); restoring returns **184 / 184 / 0**. My first backstop regex
could not cross a semicolon inside the inline string — fixed and re-run.

## 6. Limits

Chromium `READY_VERIFIED`; Firefox and WebKit `BLOCKED_WITH_EVIDENCE`; physical
devices and assistive technology `UNKNOWN`. CPU throttling reproduces load, not a
real phone. The blocked-reader case was emulated by aborting every `.js` request —
one failure mode, not all. Print after hydration is unchanged: the list is portalled
away today too, so this round neither improves nor worsens it.

## 7. Handover

- **D33 is closed.** The R34 blocker row and the «open reader decision» wording are
  superseded.
- **#160 / #157**: the candidate carries the same component and measured **502 px /
  CLS 0.2924 / 3 of 3** in R34. The same three-part mechanism applies; the selector
  must use the accessible name, not the class, or `/making` regresses.
- **#146**: `npm run audit:handover` is now green and can join the workflow with
  `RATES=1,4,8,12`, `MAX_CLS=0.02` — no threshold relaxation.

## 8. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`034d351`** (`0b1cd1a..034d351`) |
| Изменено | 16 файлов, +832 / −11 |
| Продукт | `src/app/layout.tsx`, `src/styles/article/outline.css`, `tsconfig.json` |
| Комментарий #160 | `issuecomment-7323759871` (полная форма) |
| Комментарий #157 | `issuecomment-7323766676` |
| Комментарий #159 | `issuecomment-7323767725` |
| Комментарий #153 | `issuecomment-7323768526` |
| Комментарий #146 | `issuecomment-7323769332` |
| Реестры | DISPOSITION **§11** + строка блокера D33 закрыта, DELEGATION **§16 / A41–A45** |
| Доказательства | `round37-evidence.json`, `round37-handover-after.txt`, `round37-route-stability.txt`, `round37-deeplink-72runs.txt`, `round37-three-readers{.json,-probe.mjs}`, `round37-making-probe.mjs`, `round37-slot-timing-probe.mjs`, `round37-regression.txt` |

Публичная сборка на `:3717` пересобрана и перезапущена (`main-preview-901c8b9f`);
все браузерные замеры выполнены на ней. Мутационный прогон откачен, дерево чистое.
