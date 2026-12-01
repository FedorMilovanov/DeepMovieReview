# OCTANT — ROUND 38: the workflow was unguarded, and so was my claim about it

Date: 2026-12-01. Tree: `4a08f57` (R37) + this round.
Branch `arena/070bf537-deepmoviereview`. Evidence: `evidence/round38-*`.

## 1. D37 — a claim I repeated for several rounds is false

Published, repeatedly, in comments and in the blocker table:

> «#146 удаляет job `accessibility-axe` — 7 jobs против 6. Не сливать файл.»

Measured on the exact SHAs:

| tree | jobs |
|---|---|
| MAIN `4fc661b` | **6** — app-shell, assistive-desktop, swift-codeql, full-codeql, native-ios, rendered-contrast |
| **#146 `28fa7c07`** | **6 — the same names** |
| #160 `4a09e96a` | **7** — adds `accessibility-axe` |
| #153 `06c699ad` | 6 |
| #147 `0401e86b` | 6 |

`#146` changes **one file**, `.github/workflows/ci.yml`, and the **only** delta is
the CodeQL pin `9b325408…` → `33d7b85d…` (v4.39.1 → v4.39.3), 5 occurrences, 10 diff
lines. The workflow file set is identical. `git log -S "accessibility-axe:"` finds
**nothing** in MAIN's history: it never was a job there. In MAIN, axe runs as a
**step** inside `app-shell` (`npm run test:a11y`).

**I inverted the direction.** I compared #146's six jobs against **#160's seven**
and attributed the difference to a deletion by #146, when the seventh job is an
**addition by the candidate**.

**What survives:** «transfer only the CodeQL pin, do not merge the whole file» is
still the right instruction — but for a different reason. Merging #146's older file
*after* #160 would overwrite #160's new job. That is a **merge-order hazard**, not a
deletion by #146. The accusation was wrong; the caution was right by accident.

**Why it lasted:** no test read `ci.yml`. A contract nobody asserts is a contract
nobody can check — including my own statements about it.

## 2. D38 — the reader's landing and stability were not gated at all

`grep` for `deep-link`, `route-stability`, `reader-handover` in `ci.yml`: **0
occurrences**. The three instruments that caught D33 (446 px, CLS 0.2365 under
load) and the candidate's 502 px variant were **manual-only**. A reader could lose
their place, or watch the page move, and CI stayed green.

Added to the existing `app-shell` browser-audit step, after axe, against the same
`:3212` server:

| gate | settings | timeout |
|---|---|---|
| `deep-link-landing-audit.mjs` | `RUNS=6` → 72 runs | 8m |
| `route-stability-audit.mjs` | all 28 route/width pairs | 6m |
| `reader-handover-audit.mjs` | `RATES=1,4,8,12 RUNS=3` → 12 runs | 4m |

**Thresholds unchanged:** `MAX_CLS` 0.02 and `MAX_LANDING_DELTA` 8 stay the
instruments' own defaults. Nothing was relaxed. Measured local cost on this
2-vCPU sandbox: ~4m + ~3m + ~1m.

**Preserved:** 6 jobs by name, 24 named `app-shell` steps, the axe invocation, the
three-engine loop, `reader-regression` / `mobile-path` / `reading-quality` /
`browser-audit`, and the artifact upload — now also carrying `deep-link-report/`,
`route-stability-report/`, `reader-handover-report/`, so a failure can be diagnosed
from the run.

## 3. The gate, and why it asserts names rather than counts

`CI keeps every required job and gates the reader's landing and stability`:

- jobs asserted **by name** — a count would let one job be swapped for another;
- axe asserted as an **invocation** — asserting a job named `accessibility-axe`
  would have enshrined the very claim §1 refutes;
- the three instruments must be invoked and their reports uploaded;
- every `MAX_CLS` / `MAX_LANDING_DELTA` override is parsed: tighter and equal are
  allowed, looser is rejected, with positive and negative fixtures.

**Mutation replays:** removing the route-stability gate → **185/184/1**
(«route-stability-audit.mjs must gate CI»); relaxing `MAX_CLS` to 0.09 →
**185/184/1** («MAX_CLS=0.09 exceeds 0.02»); restoring → **185/185/0**.

## 4. Gates on this tree

Regression **185/185/0**, lint **0/0** (219 files), tsc **0**. YAML parsed with a
local tool installed outside the product dependencies; the extracted step passes
`bash -n`.

## 5. Limits

**CI itself was not executed on a hosted runner** — that is `UNKNOWN` until a run
on the exact SHA. I parsed the workflow, checked its shell syntax, and ran the three
gates locally against a production build; local timing on 2 vCPUs is not a
hosted-runner timing, so the timeouts are estimates with headroom, not measurements
of CI. Chromium `READY_VERIFIED`; Firefox/WebKit `BLOCKED_WITH_EVIDENCE`.

## 6. Handover

- **#146**: the accusation is withdrawn. Your delta is the CodeQL pin only. The
  merge-order caution stands: do not overwrite #160's `accessibility-axe` job with
  an older whole-file merge.
- **#160**: your seventh job is an addition and should be kept; the three new gates
  land in `app-shell` and do not conflict with it.
- **Everyone**: the blocker table's #146 row is corrected. Where a claim about a
  file survives several rounds, the fix is a test that reads the file.

## 7. Доставка

| Поверхность | Идентификатор |
|---|---|
| Коммит раунда | **`2e94ec5`** (`4a08f57..2e94ec5`) |
| Изменено | 9 файлов, +579 / −5 |
| Продукт/инфраструктура | `.github/workflows/ci.yml` (три гейта + артефакты) |
| Комментарий #146 | `issuecomment-7324188004` — **снятие обвинения**, полная форма |
| Комментарий #160 | `issuecomment-7324196741` |
| Комментарий #157 | `issuecomment-7324197470` |
| Комментарий #159 | `issuecomment-7324198307` |
| Комментарий #153 | `issuecomment-7324199411` |
| Реестры | DISPOSITION **§12 / D37–D38**, строка блокера #146 **отвергнута**, добавлена строка D38; DELEGATION **§17 / A46–A50** |
| Доказательства | `round38-evidence.json`, `round38-workflow-jobs.json`, `round38-pr146-workflow-delta.txt`, `round38-regression.txt` |

Мутационные прогоны откачены (`.github/workflows/ci.yml` восстановлен из копии),
дерево чистое. Парсер YAML установлен в `/tmp/r38-pylibs`, в продуктовые
зависимости не внесён.
