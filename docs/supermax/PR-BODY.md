# Integration candidate → trunk

## Что это

Один кандидат, собранный из десяти веток агентов, с точными SHA и без потери фич. Не мерж-коммит
«как получилось»: каждый перенос либо чистый, либо с разрешённым конфликтом, и у каждого есть
запись в журнале решений.

Ветка: `arena/79915da1-deepmoviereview` · код `7af99da` · документ `c46a25f`.

## Состав (порядок переноса)

`main 4fc661bf` → GM-02 `4239d8c` → `2c39750` → ENG `d820fae` → REGE `f76b95b` → BRAND `fcc671a` →
recon `cbf7aa2` → a11y-CSS `20f7c51` (порт через `checkout -- <files>`, не cherry-pick) →
гейт имени `1356568` → og-фикс `34417fa`.

## Гейты (измерено на этом дереве)

| Гейт | Результат |
|---|---|
| `tsc --noEmit` | 0 |
| `next build` | 0 |
| `lint` (eslint + oxlint) | 0 ошибок / 0 предупреждений |
| Домен (`run-regression-tests`) | 255 / 256 — красный тест 34, владелец REGE, диагноз в §3.6 |
| `style-contract` | 97 / 97 |
| `node --test` (6 наборов) | 55 / 55 |
| canonical-reader | 91 / 91 путей |
| axe (Chromium 158) | 31 скан / 0 нарушений |
| investigation / acts / mutation | 0 / 0 / 6 из 6 |
| Бренд | 0 вхождений старого имени в HTML 5 маршрутов, гейт `--check` = 0 |
| Спойлеры | 0 утечек из 60 блоков FULL |
| Ссылки / картинки | 0 битых / 0 битых (43 страницы, 93 ссылки) |
| Контраст | главная и остальные маршруты чисты; **плашка входа фильма — P0, не исправлена** |

## Что НЕ проверено

Firefox и WebKit (нет браузеров), NVDA/VoiceOver (нет AT), реальный forced-colors (эмуляция не
воспроизводит палитру ОС), Lighthouse с throttling, Vercel Preview/Production. Числа выше получены
на локальном production-билде.

## Условие деплоя

`DMR_SITE_URL` (или `VERCEL_PROJECT_PRODUCTION_URL`) **на build и на runtime**. Без неё:
`robots.txt` → `Disallow: /`, пустой sitemap, canonical `http://localhost:3000`, `noindex`.
С ней: `Allow: /`, 5 URL в sitemap, абсолютная каноника.

## Что остаётся после мержа

1. Плашка входа фильма — GM-02/ENG: вопрос 1,31:1 при норме 4,5 (390), кикер 2,33 (1440), мета 4,46.
2. Тест 34 — REGE.
3. Ручной режим «Уменьшенное» не гасит CSS-анимации — ENG/GM-02 (§2.6).

## Проверяющему

`docs/supermax/INTEGRATION-CANDIDATE.md` — план, журнал D1–D10, матрица приёмки, runbook для
SEXTANT и VERNIER. Инструмент контраста: `scripts/supermax/contrast-probe.mjs`.
