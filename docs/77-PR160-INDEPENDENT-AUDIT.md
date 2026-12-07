# Независимый аудит PR #160 — 6 декабря 2026

## Границы и происхождение

Проверен ровно candidate SHA `34daf42a174e0e5bccaf9e90be41262a026207b6` PR [#160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160), основанный на `4fc661bfb564318bee37c0df771a5e32c9069dd6`. На момент проверки PR оставался `OPEN`, его голова не изменилась, а `mergeStateStatus` был `UNSTABLE`. Аудит выполнялся на отдельном detached checkout; этот файл и локальное обновление npm-зависимостей принадлежат Arena-ветке `arena/8481a690-deepmoviereview`, а не ветке кандидата. Candidate, PR #160, `main` и чужие ветки не изменялись.

Основной CI receipt — [run 47696132753](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47696132753), точная голова совпадает с candidate SHA. `app-shell` завершился успешно; workflow выполняет в нём reader regression, mobile-path и reading-quality для Chromium, Firefox и WebKit. Также прошли `Accessibility axe (three engines)`, `Rendered contrast (chromium)`, `Rendered contrast (firefox)`, `Actual AT (macos-15)` и `Actual AT (windows-2022)`. Два неуспешных исполняемых job — WebKit rendered contrast и Native iOS Safari. Успешные job публикации `Accessibility evidence (...)` подтверждают транспорт отчёта, а не семантический PASS соответствующего аудита.

## WebKit rendered contrast

[Job](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47696132753/job/146229416807) завершился ошибкой для `webkit-390-0 /` на Playwright `1.64.1`, WebKit `27.2`:

```text
AssertionError: Background PNG must be opaque
254 !== 255
  at rectangleContrast (scripts/lib/contrast-pixels.mjs:33)
  at leaked (scripts/lib/rendered-contrast.mjs:495–497)
  at scan (scripts/accessibility-audit.mjs:103)
```

Это внутренний отказ проверки PNG непрозрачности в `leaked()` до расчёта контраста для этого скана. Для него нет WCAG contrast verdict: результат нельзя называть ни провалом, ни PASS по контрасту.

GitHub Checks API receipt `146234324529` был прочитан существующим `scripts/read-a11y-evidence.mjs`; SHA, длина, все chunks и gzip проверены кодом receipt. SHA-256 сжатого payload: `f27edf52e9e3dad48e59a7114ee9613ca55d3f48c921af891736361a626079e2` (282 644 bytes, 95 chunks). Для повторного чтения из корня checkout `34daf42a174e0e5bccaf9e90be41262a026207b6`:

```sh
node scripts/read-a11y-evidence.mjs 146234324529 /tmp/contrast-webkit.json 34daf42a174e0e5bccaf9e90be41262a026207b6
node scripts/read-a11y-evidence.mjs 146233621369 /tmp/ios-safari.json 34daf42a174e0e5bccaf9e90be41262a026207b6
node scripts/read-a11y-evidence.mjs 146233631219 /tmp/ios-gesture.json 34daf42a174e0e5bccaf9e90be41262a026207b6
```

Из WebKit отчёта:

- 29 axe-сканов, **0 axe violations**;
- 20 завершённых rendered-contrast assessments, **5 820 ranges**, все прошли;
- минимальный коэффициент среди них — `5.3026676345:1`;
- `missing = 0`, ограничений `tileLimit` нет;
- один незавершённый product scan — главная на ширине 390 px, где сработал ассерт непрозрачности.

Этот failure path не сохраняет пару исходного/фонового PNG: исключение из `leaked()` возникает до последующих `writeFileSync` для кадров. Check receipt содержит JSON, но не изображение проблемного кадра. Поэтому по текущему run нельзя определить, в какой именно области появился alpha 254. Логи Actions также не удалось получить: скачивание завершилось `EOF` от `results-receiver.actions.githubusercontent.com`. Отдельный raw artifact `contrast-webkit-34daf42a...` был опубликован (148 754 034 bytes), но не скачивался; большой artifact не заменяет отсутствующий захват кадра на пути ошибки.

Есть свидетельство нестабильности capture-пути, но не окончательное доказательство первопричины: WebKit job прошёл на `e240f95` (run [47017972802](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47017972802)) и `520534f` (run [46696878186](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/46696878186)); в обоих случаях общий workflow имел другие причины отмены/ошибки. На `adb9b1d` WebKit job упал в run [47022680639](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47022680639), хотя `git diff e240f95 adb9b1d -- scripts src` пуст. На текущем candidate файлы измерителя контраста не изменены относительно `e240f95`, stylesheet-изменений также нет; это усиливает гипотезу intermittent/runner-sensitive capture, но не исключает влияние иных изменений страницы.

**Вывод:** это не подтверждённый дефект контраста продукта, но обязательный CI job остаётся красным. Не ослаблял инвариант и не применял композитный обход. Для причинной диагностики следующий запуск должен сохранять original/background buffers до проверки alpha, затем повторить тот же SHA; до этого не объявлять WebKit gate зелёным.

### Последующее диагностическое улучшение — отдельно от candidate

В персональной Arena-ветке добавлено сохранение исходного и фонового PNG **до** проверки пикселей, с JSON manifest (SHA-256, браузер/версия, tile, viewport и координаты проверяемых диапазонов); при исключении записываются стадия и исходное сообщение, после чего ошибка пробрасывается без смягчения gate. `node scripts/inspect-rendered-contrast-capture.mjs <capture.json>` проверяет хеши и размеры PNG, считает alpha-аномалии в каждом sampled range, сохраняет в отчёте исходную ошибку захвата и не выдаёт WCAG verdict. Отсутствующий или malformed `leakedBoxIds`, как и manifest с полем `error` при заявленном успешном статусе, не засчитывается как успешно изолированный фон. Для извлечённого CI artifact можно передать каталог, например `node scripts/inspect-rendered-contrast-capture.mjs a11y-report/paint-pairs`: CLI рекурсивно проверит `*-capture.json`, выдаст компактную сводку по manifest и вернёт ненулевой exit code, если обнаружится повреждение или failed capture. Пустой каталог тоже даёт структурированную ошибку `no-capture-manifests`, поэтому CI сохраняет пригодный для чтения JSON вместо пустого файла. В matrix CI добавлен такой же `always()`-шаг после аудита и до публикации evidence/upload artifact: отчёт также сохраняется как `a11y-report/capture-inspection.json` и попадает в тот же artifact; alpha-ошибка оставит координаты в логе, а завершившийся успехом audit без capture artifact будет отклонён. На локальном Chromium artifact этой ветки каталоговый режим проверил 459/459 manifest. Синтетическая Chromium-калибровка инъецирует alpha `254`, подтверждает сохранение обоих кадров/manifest и ожидает исходный отказ `Background PNG must be opaque`; инспектор на том же артефакте обнаружил все 7 220 non-opaque пикселей проверяемого диапазона. Все 40 synthetic fixtures прошли на Chromium `158.0.8127.0`; `npm test` прошёл (146 Node-тестов и 169 regression-тестов), также прошли typecheck и lint. Это проверка диагностического пути на отдельной ветке, **не** повторный запуск PR candidate.

Отдельно на опубликованном HEAD `73cbefc` выполнены production build и Chromium-only contrast/accessibility audit на Playwright `1.64.1` / Chromium `158.0.8127.0`: 33 axe scans с 0 violations и 33 rendered-contrast assessments; 8 854 диапазона, минимум `5.991432:1`, `missing = 0`, `tileLimit = 0`. Инспектор проверил хеши и размеры 459 пар PNG; в 11 869 sampled ranges не было non-opaque пикселей. Это локальный Chromium результат для HEAD `73cbefc`, не CI, не candidate SHA #160 и не проверка WebKit/iOS. Первопричину alpha в реальном WebKit кадре он не устанавливает; PR #160 и его красный WebKit/iOS статус остаются без изменений.

## Native iOS Safari

[Job](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47696132753/job/146229416925) запустил Safari 26.5 в iPhone 17 Pro Simulator с iOS 26.5 на macOS arm64 / Xcode 26.6. Отчёт показывает фазу `native iOS route /`; первая страница и проверки геометрии/закрытого меню предшествуют неуспешному захвату экрана. `xcrun simctl io … screenshot` завершился `ETIMEDOUT`, несмотря на предусмотренное ограниченное восстановление; SafariDriver позже также сообщил `fetch failed` при execute-запросе.

Независимый gesture/XCUITest не стартовал: восстановление настройки Safari упёрлось в `xcrun simctl spawn … defaults read com.apple.mobilesafari RemoteAutomationEnabled` → `ETIMEDOUT`. Отдельный evidence receipt `146233631219` содержит `phase: "not started"` и `Native gesture test did not run`. Receipt Safari `146233621369` имеет SHA-256 `35a43ea24bd3ff7c76d4e42a8febc20a43db1d4e7d496871cc9b14629b31290c` (2 166 bytes); gesture receipt `146233631219` — `b84539643c847940a222aff9468365c50012be82161f8f97c59c266b90434c7b` (338 bytes). Основная причина красного job — transport/Simulator, но native iOS продуктовый результат **не получен**.

## PDF и локальные артефакты

Автоматическая инспекция PyMuPDF завершилась без ошибок для 17 PDF. Визуально просмотрены репрезентативные растры страниц 75–77 в `/tmp/dmr-reading-pr160/`: таблицы, вердикт и редакционная записка читаемы; явных обрезаний или наложений не найдено. Восемь полноформатных вариантов имеют одинаковый hash страницы вердикта. Это проверка Chromium/PyMuPDF-рендеров, не физической печати и не других PDF-просмотрщиков.

Check receipts, которые удалось полностью прочитать через Checks API, локально распакованы в `/tmp/dmr-browser-audit-pr160/`. `/tmp` — временная scratch-зона, не часть этой ветки и не долговременное хранилище; для повторного чтения используйте `scripts/read-a11y-evidence.mjs` из checkout точного candidate SHA и три ID выше. Никакое evidence не интерпретируется как PASS только потому, что публикация payload завершилась успешно.

## Итог приёмки

На точной голове кандидата подтверждены успешные проверки app-shell, axe, Chromium/Firefox rendered contrast, desktop actual AT и PDF. Остаются два красных обязательных job: WebKit capture-integrity assertion и Native iOS Simulator transport; ни один из них в этом аудите не дал подтверждённого продуктового WCAG-дефекта, но и ни один не был зачтён как PASS. Повторный GitHub Actions не запускался; для закрытия требуются диагностический WebKit rerun с сохранением кадра и успешное повторное выполнение Native iOS проверки на рабочем Simulator runner.
