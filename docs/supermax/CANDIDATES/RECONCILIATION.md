# Две линии кандидата: #160 и #162 (OCTANT)

> Замерено на 2026-12-05 на головах `14e21cf` (#160) и `b0adb33` (OCTANT, по их документам раунда 83).
> Это не «сравнение репутаций», а то, что можно проверить командами: `git diff --name-only main..<head>`,
> `git merge-tree --write-tree HEAD origin/octant`, `gh api .../actions/runs/<id>/jobs`.

В репозитории две линии, обе целятся в `main`: **#160** (эта ветка, интеграционный кандидат) и **#162** (OCTANT). Решение «какую мержить» до сих пор принималось по рассказам о ветках; ниже — измеренное состояние на 2026-12-05.

| | #160 (`arena/79915da1`) | #162 OCTANT (`arena/070bf537`) |
|---|---|---|
| head | `14e21cf` | `b0adb33` (по документам; конклюжен головы — см. ниже) |
| коммитов от `main` | 342 | 111 |
| файлов от `main` | 285 | **987** |
| `app-shell` на head | **success**, все шаги (run `47507572305`) | по собственным документам раунда 83 — **failure** (app-shell, AT, iOS) |
| конклюжены прочих джобов | axe, AT windows/macOS, contrast chromium/firefox, CodeQL — success (на этом же прогоне webkit-контраст и macOS-AT дали известные нестабильные подписи) | не подтверждены на head |
| что уникально | `canonical-reader-audit` (холодный якорь, теперь с ожиданием равновесия), `investigation-audit`, `investigation-acts-audit`, `reader-gate-mutation-audit` (6/6), публичная поверхность без превью, матрица приёмки с провенансом замеров | 83 раунда аудита с документами, `deep-link-landing-audit`, self-hosted fonts, `load-diagnostics` с базой на успехе, измеримый прогрев iOS-симулятора, labs-a11y, движок «Dive»/`fear-journey` |

## Почему это не «мержить обе быстро»

Пробное слияние `HEAD` и `origin/octant` (dry-run, `git merge-tree --write-tree`) даёт **21 конфликт**:

```
.github/workflows/ci.yml          package.json                src/app/page.tsx
AGENTS.md                         package-lock.json           src/app/methodology/page.tsx
docs/09-AGENT-BUILD-RULES.md      scripts/ios-safari-audit.mjs src/components/film-article/production-view.tsx
scripts/lib/safari-desktop.mjs    scripts/mobile-path-audit.mjs src/components/film-index-filter.tsx
scripts/reader-regression.mjs     src/app/films/[slug]/page.tsx src/components/reader-initial-anchor.tsx (add/add)
src/data/films/the-truman-show-article.ts  src/styles/article/outline.css
tests/ios-gesture.test.mjs        tests/lint-toolchain.test.mjs  tests/regression.test.ts  tests/style-contract.test.mjs
```

Точки конфликта — не «случайные»: это CI-воркфлоу, `package.json`/lock, правила `AGENTS.md`, сам iOS-транспорт и читательский регрессионный тест, то есть именно те места, где обе линии считают себя владельцем.

## Что уже сделано, чтобы линии не расходились дальше

Из OCTANT **уже перенесено и проверено** в этой ветке: `src/components/reader-initial-anchor.tsx` (раунд 26) — холодный deep-link доводит до цели (`canonical-reader-audit`: 3 прогона, 42 приземления, 0 дрейфа при задержке шрифтов 300/700 мс; карантин снят).

Из OCTANT **измерено и откачено**: self-host + preload шрифтов (CLS 0,031 → 0 в Chromium, но ломает WebKit: `load` не наступает, `fonts readiness timeout`). Данные и гипотезы — **#168**.

## Варианты (нужно решение владельца)

| вариант | что значит | цена |
|---|---|---|
| A. Взять из OCTANT по частям | как с якорем: переносить проверенные куски в #160 с измерением на месте | медленно, но каждый шаг зелёный; конфликтных файлов не трогаем |
| B. Смержить OCTANT целиком в #160 | разрешить 21 конфликт, затем полный гейт | один большой красный период; нужен тот, кто разбирается в их iOS-транспорте и DIVE |
| C. Выбрать OCTANT базой | тогда #160 переносит свои уникальные аудиты в него | теряется проверенная голова #160, гейт придётся собирать заново |

Моя рекомендация — **A**: она уже дала результат (якорь), не требует ничьей чужой экспертизы и не создаёт нового красного фронта.
