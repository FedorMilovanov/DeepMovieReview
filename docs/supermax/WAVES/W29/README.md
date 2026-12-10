# W29 — переносимая продуктовая дельта к main

Патч `delta-vs-main-3fe10a7.patch` — конечный кандидат, запрошенный MAX (W01 от 10.12.2026).
Применяется **к main `3fe10a7`** без ручного сведения.

## Проверено на чистом применении

| гейт | результат |
|---|---|
| `tsc --noEmit` | 0 |
| `eslint . --max-warnings=0` | 0 |
| `style-contract` | 74/74 |
| регрессия | **286/286** |
| `gitleaks-report.test.mjs` | 3/3 |
| axe-core, `spoilers=full` 320 / 390 / 1440 | **0 / 0 / 0** |
| `overflowX` 320 / 390 / 1440 | 0 / 0 / 0 |

На странице **12 секций**: 11 глав статьи + синтез `article-verdict` («Вердикт»).
Standfirst есть у всех двенадцати. «11 глав» — это число в `article.ts`, не число секций.

## Что в дельте

25 файлов: 23 изменённых, 2 новых (`src/lib/reading-outline-position.ts`, `src/lib/scene-label.ts`).
`tests/regression.test.ts` — 913 строк, главный конфликтный файл с PR #179.

## Что берётся со стороны main (не потерять при слиянии)

- `src/app/robots.ts`, `src/app/sitemap.ts` — `force-dynamic` из #181;
- `src/app/api/preview-cover-reel/route.ts` — гейт рила (#173);
- `src/data/cover-reel.ts` — `getDraftCoverReelEntries`;
- `src/lib/evidence-reliability.ts`, `src/lib/evidence-audit.ts`, `src/lib/evidence-review.ts` — подпись записи (`reviewedBy`/`reviewedAt`), развитие уже сделанного мной;
- `src/lib/film-package.ts` — взят из main, в него **добавлено** моё `labelSpoilerLevel`.

## Три содержательных исправления, найденных при сборке

1. **`articleAnchorLabel` в сессиях отставал от статьи.** Метки зашиты строкой; после вставки главы «Мир, который поворачивается к камере» номера сдвинулись, и метка говорила «Глава 04», а статья — «глава 5». Исправлено 6 меток, и метка гл. 6 цитировала **заголовок main** «три предмета, которые всё объясняют» вместо «не объясняют ничего».
2. **Счётчик оглавления печатал «1 / 2»** вместо числа глав: W17-фикс читал `section.number`, но старый компонент в дереве не содержал его.
3. **`gitleaks-report.test.mjs` был сиротой в main** — файл есть, в `npm test` не подключён. Подключён.

## Не входит сознательно

`article-view.tsx`, `film-article-reading.tsx`, `reading-outline.tsx`, `scene-table.tsx`, `session-*`, `study-entry`, `homepage-projection`, `film-investigation` — это не редакционная работа, а общий ствол; в патч попали только те, без которых дельта не собирается (`tsc`), и это проверено.
