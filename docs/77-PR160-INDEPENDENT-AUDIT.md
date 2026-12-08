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

В персональной Arena-ветке `renderedContrast` сохраняет исходный и текущий фон до декодирования/пиксельных проверок; manifest связывает SHA-256, браузер/версию, tile, viewport, sample bounds, фазу и leak list. При переходе к hard-mask/recompose прежний фон сначала архивируется как отдельный attempt с собственной фазой, hash и результатом leak-проверки; конечная пара остаётся доступна по основным именам. Обе verification screenshots записываются немедленно, до проверки первой; после успешной decode/dimensions/opacity-проверки их hashes/stages связываются с primary manifest. При validation error отдельный sidecar сохраняет hashes/stages всех уже полученных кадров и исходное исключение; если сам screenshot-вызов не вернул bytes, sidecar помечает `captureUnavailable` и сохраняет ранее полученные кадры. Строгость не менялась: любое sampled alpha, отличное от `255`, — FAIL, даже если последующий/конечный кадр opaque; recovery остаётся возможен только для opaque leak, когда последняя leak-list цела и пуста. Синтетические actual-caller fixtures покрывают alpha-only, opaque-only leak, смешанный alpha+leak и alpha-дефект в первой из двух verification frames; они подтверждают, что дефект не пропадает при recovery, leak-list не выдумывается при ошибке и обе verification PNG остаются в артефакте. Это mock/synthetic evidence, не запуск движка WebKit.

`node scripts/inspect-rendered-contrast-capture.mjs <capture.json | artifact-directory>` (inspection schema v3) проверяет hashes, PNG decode/dimensions и sampled ranges в конечной паре, архивированных attempts и обоих verification frames; alpha anomaly в любом из этих кадров оставляет batch неуспешным. Malformed/missing `leakedBoxIds` не засчитывается как успешная изоляция. `boxes: []` получает `not-applicable` (не PASS), нулевой или полностью out-of-frame sample — invalid; целиком не измеренный batch получает `no-sampled-captures` и exit 1. В matrix CI `always()`-инспекция сначала создаёт `a11y-report/paint-pairs`, поэтому даже отсутствующая capture directory даёт структурированный `no-capture-manifests` JSON через `tee`; затем `always()` publication пытается прочитать `summary.json`, а `always()` upload нацелен на весь `a11y-report/`. Изолированная локальная shell-проверка подтверждена runtime: alpha-254 sample → inspector exit 1 с parseable JSON и исходными PNG/manifest; при fixture `summary.json` publisher offline planning прошёл, и все файлы лежали под upload path. Без `summary.json` publisher корректно завершился ENOENT, но инспекционный JSON остался доступен для `always()` upload. GitHub upload action и Checks API в этой изолированной проверке не запускались.

Повторная инспекция сохранённого Chromium artifact этой ветки: 459 manifests, 441 measured pass, 18 `not-applicable` empty-box tiles, 0 failed; в 11 869 sampled ranges non-opaque pixels не было. Сверка VECTOR `ea1a73d` подтверждает раннюю запись original/background и каждого verified PNG, но hard-mask/recompose продолжает перезаписывать один `background.png` и не добавляет sidecar для verification error. Read-only actual-caller screen SEXTANT для PRISM `3571a715` выявил, что смешанный alpha-дефект+opaque leak после recovery может оставить final frame непрозрачным, но потерять исходный alpha-254 frame; PRISM также меняет тот же `rendered-contrast.mjs`. Здесь селективно сохранён строгий raw-write порядок VECTOR/PRISM, расширенный архивированием заменяемых attempts и хешированным verification sidecar, без alpha-telemetry/recovery семантики PRISM: строгий alpha=255 остаётся fail-closed, а предыдущие attempts инспектируются даже при clean final frame. Patch PRISM не принят wholesale; его текстовый конфликт требует явной селективной интеграции в MAX lane. Эти synthetic/mocked/Chromium и source-level проверки не являются WebKit-результатом, причиной реального alpha `254`, WCAG verdict или повторным запуском PR candidate.

Отдельно на опубликованном HEAD `73cbefc` выполнены production build и Chromium-only contrast/accessibility audit на Playwright `1.64.1` / Chromium `158.0.8127.0`: 33 axe scans с 0 violations и 33 rendered-contrast assessments; 8 854 диапазона, минимум `5.991432:1`, `missing = 0`, `tileLimit = 0`. Инспектор проверил хеши и размеры 459 пар PNG; в 11 869 sampled ranges не было non-opaque пикселей. Это локальный Chromium результат для HEAD `73cbefc`, не CI, не candidate SHA #160 и не проверка WebKit/iOS. Первопричину alpha в реальном WebKit кадре он не устанавливает; PR #160 и его красный WebKit/iOS статус остаются без изменений.

После коммита `044fe71c313b08947da1bd064a3ac353198115cd` выполнен локальный Chromium-only `run-contrast-audit` (Playwright `1.64.1`, Chromium `158.0.8127.0`): 33 axe scans, 33 rendered-contrast assessments, 0 audit failures. Inspector v3 проверил 457 manifests: 439 measured pass, 18 `not-applicable`, 0 failed; 11 863 sampled ranges / 58 151 617 checked pixels, 0 sampled non-opaque pixels. В batch не было retry attempts или verification frames. Прогон и инспекция выполнены во временном detached worktree; raw audit bundle удалён после проверки, в Git он не добавлялся. Это подтверждает только локальный Chromium путь текущего diagnostic-кода, не WebKit, не CI и не WCAG verdict.

Для legacy/внешнего PNG без нового capture-manifest добавлен отдельный optional `scripts/inspect-anomaly-frame.mjs`: полный alpha-profile или явно заданный целочисленный прямоугольник; отрицательные, дробные, пустые и выходящие за кадр области отклоняются, а сам helper не выставляет leak/WCAG-вердикт. Synthetic CLI tests подтверждают подсчёт/координаты и fail-closed parsing; это проверка инструмента, не замена реального WebKit-кадра и не повторная попытка скачать Azure artifact.

## Native iOS Safari

[Job](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47696132753/job/146229416925) запустил Safari 26.5 в iPhone 17 Pro Simulator с iOS 26.5 на macOS arm64 / Xcode 26.6. Отчёт показывает фазу `native iOS route /`; первая страница и проверки геометрии/закрытого меню предшествуют неуспешному захвату экрана. `xcrun simctl io … screenshot` завершился `ETIMEDOUT`, несмотря на предусмотренное ограниченное восстановление; SafariDriver позже также сообщил `fetch failed` при execute-запросе.

Независимый gesture/XCUITest не стартовал: восстановление настройки Safari упёрлось в `xcrun simctl spawn … defaults read com.apple.mobilesafari RemoteAutomationEnabled` → `ETIMEDOUT`. Отдельный evidence receipt `146233631219` содержит `phase: "not started"` и `Native gesture test did not run`. Receipt Safari `146233621369` имеет SHA-256 `35a43ea24bd3ff7c76d4e42a8febc20a43db1d4e7d496871cc9b14629b31290c` (2 166 bytes); gesture receipt `146233631219` — `b84539643c847940a222aff9468365c50012be82161f8f97c59c266b90434c7b` (338 bytes). Основная причина красного job — transport/Simulator, но native iOS продуктовый результат **не получен**.

## PDF и локальные артефакты

Автоматическая инспекция PyMuPDF завершилась без ошибок для 17 PDF. Визуально просмотрены репрезентативные растры страниц 75–77 в `/tmp/dmr-reading-pr160/`: таблицы, вердикт и редакционная записка читаемы; явных обрезаний или наложений не найдено. Восемь полноформатных вариантов имеют одинаковый hash страницы вердикта. Это проверка Chromium/PyMuPDF-рендеров, не физической печати и не других PDF-просмотрщиков.

Check receipts, которые удалось полностью прочитать через Checks API, локально распакованы в `/tmp/dmr-browser-audit-pr160/`. `/tmp` — временная scratch-зона, не часть этой ветки и не долговременное хранилище; для повторного чтения используйте `scripts/read-a11y-evidence.mjs` из checkout точного candidate SHA и три ID выше. Никакое evidence не интерпретируется как PASS только потому, что публикация payload завершилась успешно.

## Итог приёмки

На точной голове кандидата подтверждены успешные проверки app-shell, axe, Chromium/Firefox rendered contrast, desktop actual AT и PDF. В read-only проверке PR #160 остался OPEN на `34daf42a174e0e5bccaf9e90be41262a026207b6`; существующий CI run `47696132753` завершился с двумя красными job: `Rendered contrast (webkit)` (`146229416807`) и `Native iOS Safari` (`146229416925`). WebKit check annotation фиксирует `webkit-390-0 /` → `Background PNG must be opaque`, `254 !== 255`, в `leaked()` / `rectangleContrast` (`rendered-contrast.mjs:495–497`). Прямое получение полного Actions log вернуло EOF. API показывает сохранённый artifact `contrast-webkit-34daf42a174e0e5bccaf9e90be41262a026207b6` (ID `16007337856`, 148 754 034 bytes, expiry `2026-12-13`), но его содержимое в этом follow-up не скачивалось и PNG/manifest не инспектировались. Это подтверждает сбой capture-integrity на candidate SHA, но не его причину и не WCAG-дефект; локальные изменения Arena-ветки в этот run не входили. GitHub Actions я не запускал. Для закрытия остаются диагностический WebKit rerun с сохранением кадра и успешное повторное выполнение Native iOS проверки на рабочем runner; native work остаётся вне scope этой ветки.
