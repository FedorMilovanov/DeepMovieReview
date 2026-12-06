# SEXTANT · exact `d5726fa` native iOS failure и осмотр диагностического кадра

**Итог: Native iOS FAIL / не принят.** Проведён независимый readback публичных checks и annotations, а не локальный запуск macOS, Safari или XCUITest. Точная голова [job 146171221125](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47677702570/job/146171221125) — `d5726fa4694f92ba3fc0f675366897917ab07d9e`; CI сообщает `spawnSync xcrun ETIMEDOUT` при первом capture и отдельный XCUITest `SIGTERM/timedOut`. Инструмент вернул неуспешный job; причину продукта или инфраструктуры этот readback не устанавливает.

## Integrity receipts

Два [Checks API](../baseline/iris-d572-native-ci/) receipt из того же exact HEAD проверены **`decodeEvidence` из исходников d572**: `app.slug=github-actions`, `head_sha`, статус, revision payload, упорядоченные contiguous chunk titles, canonical base64, число bytes, SHA-256, gzip и JSON. Сохранены оригинальные check metadata, annotations chunks, failure annotations и decoded gesture; Safari decoded JSON намеренно не дублируется — он полностью восстанавливается из `safari-check.json` + `safari-chunks.json`.

| Receipt | Check | chunks | compressed bytes | SHA256 |
|---|---:|---:|---:|---|
| native gesture | [146182118779](https://github.com/FedorMilovanov/DeepMovieReview/runs/146182118779) | 1 | 2059 | `523d3c74dfe1ec477374d2587af27ddb46e4c7a89d845ba6c5475d4ff64b4b69` |
| Safari | [146182012000](https://github.com/FedorMilovanov/DeepMovieReview/runs/146182012000) | 703 | 2106098 | `97a50ad49ed65c5452f814e9f68dc2e1fc75e28e8065974d5984365c83986b1d` |

`success` у этих checks означает только целостную публикацию; не PASS теста. Gesture receipt: Xcode 26.6, отдельный iPhone 17 Pro Simulator iOS 26.5, `initialNavigation=completed`, один пассивный `menu-ready`, `trusted=null`; `actions=[]`, `screenshots=[]`, `menuNavigations=[]`; `xcodebuild test` timeout 660000 ms, code null, SIGTERM. Сохранённый `tail` содержит только командную строку, не test suite или результат; **по отсутствию строки в хвосте нельзя утверждать, что ничего не запустилось вне хвоста**. Observer записал `Proxy GET /: read ECONNRESET` и отдельный `client-aborted` видео; эти события сами по себе не доказывают причину таймаута или дефект продукта.

## Один диагностический PNG, просмотрен лично

Safari receipt содержит **один** PNG внутри `scans[0].assistiveEvidence.screenshots`, с меткой `failed native state`; это **не жестовой кадр и не passing scan**. Извлечён без преобразования в [`failed-native.png`](../baseline/iris-d572-native-ci/failed-native.png): 2 105 015 bytes, 1206×2622, SHA256 `c6a1a61b18432089b61930cffff6126fcda4eb98dcaf5ce14cf68e2ca3fc8320`. ImageMagick полностью декодировал в 12 648 528 RGBA bytes (1206×2622×4). Оригинал **действительно просмотрен**: видна мобильная главная, кнопка меню, hero и системная подсказка Safari «View Bookmarks, Share Menu, and Open Tabs», занимающая нижнюю часть экрана; адресная панель `127.0.0.1`. Это изображение полезно для диагностики начального состояния, но **не показывает взаимодействие**, не доказывает, что системная подсказка вызвала отказ, и не устанавливает поведение отдельного свежего gesture simulator.

Safari summary фиксирует `failedPageState` `/`, viewport 402, scrollY 0, menu `expanded=false`; scan `actions=[]`. Первый route capture на `native-simulator-screen-01.png` завершился timeout; последующий `failed native state` сделан диагностическим capture `native-simulator-screen-02.png`. Итоговый `nativeScreenshotTransport` сообщает `count=2`, `attempts=1`, `recoveredFromTimeout=true`. На этой голове helper принимает файл по PNG magic и длине, даже при timeout, без доказательства времени/freshness; корректное полное декодирование **не доказывает** свежесть или точное соответствие мгновению DOM-снимка. Другие диагностические screenshots или полный artifact здесь не просмотрены.

[Полный CI artifact 16001310525](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47677702570/artifacts/16001310525) существует, metadata сообщает expiry 2026-12-13 17:46:12 UTC; его ZIP/все вложения SEXTANT **не скачивал и не оценивал**. Нет утверждения о реальном iPhone, iOS VoiceOver, native gesture или выполненном acceptance.

## Текущая голова и границы

Пока шла проверка, #160 изменился на `34daf42a174e0e5bccaf9e90be41262a026207b6`: относительно `d5726fa` изменены только assistive-audit/Safari desktop helper, их style-contract test и матрица. Это **новый SHA**, и выше описанные CI/кадр принадлежат только `d5726fa`; на `34daf42` app-shell, Gitleaks, macOS AT и WebKit были in progress, Windows AT и native iOS queued при readback. Исправление VoiceOver предполагает ограниченный повтор после `Link not found` при проверенных DOM-ссылках, с сохранением отдельной проверки реальной речи; его outcome и полнота не подтверждены нашим native запуском.

На `d5726fa` ранее подтверждены FAIL macOS AT / native iOS и SUCCESS app-shell, Windows AT, WebKit contrast и Gitleaks; это не переносится на новый SHA. #165–#167 остаются OPEN; интеграционный visual after выбранного cover не получен. **HOLD**. Интегратор/iOS owner может использовать видимую Safari подсказку как дополнительную диагностическую гипотезу, сохраняя строгий native input oracle и полные phase receipts; устранение подсказки само по себе не докажет, что timeout вызван ею.
