# OCTANT — ROUND 39: CI had never run on this branch, and a print comment was false

Date: 2026-12-01. Tree: `33ff0a3` (R38) + this round.
Branch `arena/070bf537-deepmoviereview`. Evidence: `evidence/round39-*`.

## 1. Why R38's UNKNOWN was structural

R38 closed by saying CI had not run on the exact SHA. The reason is not that a run
was missed: **`ci.yml` triggers only on `pull_request` to `main` and `push` to
`main`**, and this branch had **no pull request**. Other agent branches in this
repository do have PRs, which is why their CI runs exist and mine did not.

So CI had never run on **any** of this branch's 51 commits.

**Opened PR #162** from this branch to `main` —
<https://github.com/FedorMilovanov/DeepMovieReview/pull/162> — head `33ff0a3` at
open. That is what puts the three new reader-stability gates in front of a hosted
runner, and it is the only way to get native Firefox and WebKit coverage, which is
`BLOCKED_WITH_EVIDENCE` in this sandbox. **No self-merge.** At measurement time both
workflows were still `queued` (runners busy), so hosted results remain `UNKNOWN`.

## 2. D39 — «print keeps the no-JS contents» is false

While CI queued I measured the thing R37 had listed as a limit but never checked:
print. `outline.css` claimed:

> Print keeps the no-JS contents: it is the only outline on that page.

The regression test repeated the claim. Measured with print media emulated:

| reader | screen | paper |
|---|---|---|
| scripting **runs** | panel in header | **0 visible outline links** |
| scripting **disabled** | open list, `grid`, **446 px**, 4 links | **0 visible outline links** |

**Cause:** `src/styles/article/reading.css:87` hides `.articleOutline` in print
alongside `.breadcrumbs`, `.articleHeaderLinks` and `.articleSpoilerBar` — the
navigation chrome. `outline.css` only hides `.readingOutline`, so its comment
described a survival that the other stylesheet cancels.

**Disposition: behaviour unchanged.** Dropping navigation chrome on paper is
coherent, and revealing a printed table of contents is a reader-visible design
decision. Both false comments are corrected; the measured contract is now pinned.
**Open question for the owner:** should a printed table of contents survive?
Recorded, not decided silently.

## 3. The gate, and my own error inside it

`print drops every outline surface, and the two stylesheets agree about it` asserts
that `reading.css`'s print block hides both `.articleOutline` and `.readingOutline`,
that `outline.css` hides `.readingOutline`, and that `outline.css` records the
measured fact. The print-block extractor carries its own fixture so it cannot
swallow the rest of the file.

**My error:** the first version banned the phrase «Print keeps the no-JS contents»
— and failed on **my own new comment**, which quotes the claim in order to refute
it. A negative match cannot tell an assertion from a quotation. Replaced with a
positive requirement the old file cannot satisfy.

**Mutation replay:** removing `.articleOutline` from `reading.css`'s print list →
**186/185/1** («reading.css hides .articleOutline on paper»); restored →
**186/186/0**.

## 4. Gates on this tree

Regression **186/186/0**, lint **0/0** (219 files), tsc **0**, build **0**.

## 5. Limits

Print was measured by **media emulation in Chromium**, not on paper and not in a
Firefox or WebKit print preview. CI on PR #162 was `queued` at measurement time:
hosted-runner results, native Firefox/WebKit and actual AT remain `UNKNOWN`.
Chromium `READY_VERIFIED`; Firefox/WebKit `BLOCKED_WITH_EVIDENCE` locally.

## 6. Handover

- **Owner**: PR #162 is open for acceptance; the printed-contents question in §2 is
  yours.
- **#146 / #160**: the three gates now have a PR to run against; the merge-order
  caution from R38 stands.
- **Next measurable step**: read the hosted run on the exact SHA and record which
  jobs pass, which fail, and whether any failure is infrastructure rather than
  product — without weakening a check to make it green.

## 7. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`beabf10`** (`33ff0a3..beabf10`) |
| Pull request | **#162** — <https://github.com/FedorMilovanov/DeepMovieReview/pull/162>, head `beabf10` |
| Прогоны CI | `46759810118` (CI), `46759810127` (Secret scanning) — **queued** на момент записи |
| Отменённые прогоны | `46759050890`, `46759051002` на `33ff0a3` — сняты `concurrency: cancel-in-progress`, вычислений не потратили |
| Реестры | DISPOSITION **§13 / D39** + две строки блокеров, DELEGATION **§18 / A51–A54** |
| Доказательства | `round39-evidence.json`, `round39-print-probe.mjs`, `round39-print-measurement.txt`, `round39-regression.txt` |

**Очередь и коммиты.** Каждый следующий push в эту ветку отменяет текущий прогон и
ставит новый в очередь. Пока прогоны `queued`, дальнейшие коммиты отложены: таблица
доставки записана одним коммитом, чтобы не переставлять очередь повторно. Чтение
hosted-прогона на `beabf10` — следующий измеримый шаг; ослаблять проверки ради
зелёного цвета нельзя, даже если отказ окажется инфраструктурным.
