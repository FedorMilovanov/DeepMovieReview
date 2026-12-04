# OCTANT — ROUND 34: the CLS outlier was not noise

Date: 2026-12-01. Tree: `e33d25e` (R33) + the round 34 instrument.
Branch `arena/070bf537-deepmoviereview`. Evidence: `evidence/round34-evidence.json`,
`evidence/round34-handover-before.txt`, `evidence/round34-throttle-probe.mjs`.

## 1. What round 33 left open, and the answer

R33 §6 recorded one deep-link failure out of 72 runs — CLS 0.0354 at 1440 — and
correctly refused to call it noise: 26 isolated probe runs stayed at 0.0008, and
the threshold was not lowered. The honest status was "not reproduced".

**It is now reproduced deterministically.** The variable is not the server or the
number of contexts; it is **CPU speed**. Throttling the CPU through
`Emulation.setCPUThrottlingRate` turns the outlier into the common case.

## 2. Measurement

`npm run audit:handover` — `scripts/reader-handover-audit.mjs`, viewport 1440×900,
route `/films/the-truman-show/article?spoilers=major#truman-article-bonds`,
budget `MAX_CLS=0.02` (unchanged), 4 runs per rate:

| CPU rate | over budget | CLS values | list before hydration | landing |
|---|---|---|---|---|
| 1× | **0 / 4** | 0.0008 ×4 | 446 px | 194 px |
| 4× | **2 / 4** | 0.0008, **0.2365**, **0.1664**, 0.0008 | 446 px | 194 px |
| 8× | **4 / 4** | **0.1293**, **0.2332**, **0.2332**, **0.0645** | 446 px | 194 px |

**12 runs, 6 over budget, maximum CLS 0.2365.** Shift sources in every failing run:
`SECTION.sectionShell sectionRule articleSection`, `P.sectionShell spoilerOmissionNotice`,
`NAV.siteNav`. The site header stayed **78 px** tall and `#reading-outline-slot`
was filled in every run — the header is moved by the page, it does not move the page.

**Landing was correct in all 12 runs** (target 194 px from the top). Landing and
stability are different contracts: the mitigation that fixed the first in earlier
rounds does nothing for the second.

## 3. Root cause and why the fix is an open decision

`src/components/film-article/reading-outline.tsx:195–206`: before hydration the
article renders an **open, in-flow** `<nav class="sectionShell articleOutline"
aria-label="Разделы статьи без JavaScript">` containing every section link —
**446 px** measured, not the 412 px the test comment claimed. After hydration
`ReadingOutline` returns `createPortal(outline, #reading-outline-slot)`, the list
leaves the flow, and everything below it moves up by its height. On a fast CPU
hydration wins the first paint and the list is never seen; under load it is painted
first and then deleted above the reader.

**I did not implement a fix, and I am not going to invent one silently.** The
existing contract, written by the reader-facing rounds, is explicit:

- `tests/regression.test.ts` pins the exact open `<nav>` markup with the outline
  inside it, and **forbids** `articleOutlineFallback` and a collapsed `<details>`
  handover — the list must be visible without interaction to readers whose scripts
  are absent or blocked;
- `scripts/accessibility-audit.mjs:335` and `scripts/browser-audit.mjs:1346,1357`
  consume `.articleOutline a`.

The candidate directions, with their honest costs:

1. **Keep the list in the flow after hydration** (render both, hide the portal).
   No layout change at all, no-JS unchanged — but the article then shows two
   outlines, which is a reader-visible design change and needs the owner's call.
2. **Take the list out of the flow for JS readers only**, via a pre-paint marker
   (`<script>` sets a class on `<html>`; CSP already allows `'unsafe-inline'`).
   No shift, list still open and visible for no-JS — but it hides the list from
   readers whose scripts *are* enabled, which is precisely what the test comment
   forbids, so it needs that comment's author to agree, not me.
3. **Reserve the height** so removal does not move anything: keeps a 446 px hole in
   the article. Worse for readers than the shift.

Direction 2 is the standard pattern and the one I would choose, but it reverses a
documented reader decision. **Status: `BLOCKED_WITH_EVIDENCE` on a reader decision,
not on tooling.** Everything needed to decide is measured above.

## 4. What I did change

- **`scripts/reader-handover-audit.mjs`** (new, `npm run audit:handover`) — the
  reproducible instrument: CPU rates, run count, budget, width and target are env
  knobs; writes `reader-handover-report/summary.json`; exits non-zero over budget.
  Its header states plainly that CPU throttling is a stand-in for load, not a
  substitute for a slow phone, and that Firefox/WebKit are not covered.
- **Corrected a stale claim in `tests/regression.test.ts`** — the comment said the
  handover was 412 px and "made harmless by landing after the structure settles".
  Both halves are false by measurement. The comment now records 446 px, the
  separation of landing from stability, and points at the instrument. **No
  assertion was changed, weakened or removed; no threshold was moved.**
- `.gitignore` — the new report directory, alongside the existing audit reports.

## 5. Gates on this tree

| gate | result |
|---|---|
| regression | **182 / 182 / 0** |
| lint | **0 warnings / 0 errors** (212 files) |
| handover instrument | 12 runs, **6 over budget** — deliberately failing, it documents the open defect |

The instrument is **not** wired into CI yet: adding a knowingly red job would break
the single-workflow-owner rule (#146). It becomes a required check in the same
commit as the fix.

## 6. Limits

Chromium only (`READY_VERIFIED`); Firefox and WebKit `BLOCKED_WITH_EVIDENCE`;
physical devices and field data `UNKNOWN`. CPU throttling reproduces the mechanism
but does not measure a real phone. The 446 px height is specific to this article at
1440×900; other articles and widths will differ, which is why the instrument takes
the route and width as parameters.

## 7. Handover

- **Reader decision needed** (§3): which direction, and who owns the test comment
  that forbids direction 2. Everything else is ready.
- **#160 / #157**: the candidate carries the same component, so the same defect is
  present there; the instrument runs against any `BASE_URL`.
- **#146**: when the fix lands, `audit:handover` should join the workflow with
  `RATES=1,4,8`, `MAX_CLS=0.02` — no threshold relaxation.
- Still open from earlier rounds: «распни/осанна» `canonical.ts:1299`, Jonah
  teleology `article.ts:1242`, #153 acceptance walk.

## 8. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`b2cffb1`** (`e33d25e..b2cffb1`, ветка `arena/070bf537-deepmoviereview`) |
| Изменено | 11 файлов, +522 / −6; рабочее дерево чистое |
| Комментарий #160 | `issuecomment-7320613832` (полная форма + замер кандидата) |
| Комментарий #157 | `issuecomment-7320618504` |
| Комментарий #159 | `issuecomment-7320619103` |
| Комментарий #153 | `issuecomment-7320619734` |
| Комментарий #146 | `issuecomment-7320620338` |
| Реестры | DISPOSITION **§8 / D33** (строка блокера заменена), DELEGATION **§13 / A28–A31** |
| Доказательства | `evidence/round34-evidence.json`, `round34-handover-before.txt`, `round34-handover-candidate.txt`, `round34-throttle-probe.mjs` |
| Инструмент | `scripts/reader-handover-audit.mjs`, `npm run audit:handover` |

Замер кандидата (§7) выполнен **после** написания §1–§7 и подтвердил гипотезу числом:
502px / CLS 0.2924 / 3 из 3. Утверждение «кандидат несёт тот же дефект» было проверено,
а не унаследовано из чтения кода.
