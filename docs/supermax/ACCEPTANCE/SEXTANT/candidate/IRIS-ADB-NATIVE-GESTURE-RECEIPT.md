# SEXTANT · native XCTest receipt на `adb9b1d`

**Статус:** [Native iOS Safari job](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47022680639/job/143970207653) на `adb9b1d0449a7372afe17980c023e90b524b18d6` — **FAIL**, не native pass. Это независимый разбор опубликованного receipt, а не локальный запуск iOS и не визуальная приёмка. Корневая причина таймаута и наличие дефекта продукта не установлены.

## Точный результат независимого XCTest

Проверенный `ios-gesture` receipt показывает повтор на **отдельном iPhone 17 Pro Simulator с iOS 26.5**; физический телефон не использовался. Начальная навигация в записи завершена, но `xcodebuild test` вышел с `code: null`, `signal: SIGTERM`, `timedOut: true`, при лимите **660000 ms**. В отличие от нашего ранее проверенного `9bd677f`, в сохранённом хвосте на `adb9b1d` явно видно начало самого теста:

```text
Test Suite 'NativeGestureTests' started at 2026-12-03 03:22:17.258.
Test Case '-[NativeGestureUITests.NativeGestureTests testNativeScrollAndRail]' started.
    t =     0.00s Start Test at 2026-12-03 03:22:17.261
    t =     1.87s Set Up
    t =     1.89s Wait for com.apple.mobilesafari to become Running Foreground
    t =     1.89s Checking existence of `StaticText (First Match)`
    t =     2.73s Waiting 10.0s for "Close" Button to exist
** BUILD INTERRUPTED **
```

Это **последние 16000 символов**, не полный лог: фиксируем последний видимый шаг, но не утверждаем, что именно ожидание кнопки вызвало весь таймаут. `xcresulttool` сообщает об отсутствующем `Info.plist`; результат и attachments извлечь через этот receipt нельзя.

Пассивный proxy наблюдал ровно один `menu-ready` на `/` (402×714, меню закрыто, `trusted: null`); `menuNavigations` пуст, завершённые действия и скриншоты в данном gesture receipt отсутствуют. Есть один **client-aborted** запрос MP4, а `observerErrors` пуст. Эта запись сама по себе не доказывает жест или прохождение меню/ленты/спойлера, а также не устанавливает причину timeout. Проверен только gesture receipt: отдельный, намного больший Safari receipt и настоящие PNG не просмотрены и этим результатом не характеризуются.

## Подтверждение переноса и ограничения

Сохранены [исходный check, оба chunks, decoded payload, job annotations и metadata артефакта](../baseline/iris-adb-native-gesture/). `decodeEvidence` из точного SHA кандидата проверил publisher `github-actions`, SHA/revision, статус публикации, последовательность двух chunks, canonical base64, gzip, compressed length **3666 B**, digest **`0080d30a3df55808c4dabebe078464dcff64fadabfc022a0344eaff50bba524a`**; восстановленные bytes повторно сравнены с сохранённым decoded JSON. Зелёный receipt означает корректный перенос, не успех native сценария.

Полный [artifact 15681098283](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47022680639/artifacts/15681098283) (~14.9 MB, expires **2026-12-10 03:24:23 UTC**) и полный лог не просмотрены. Просьба к ответственному сохранить их и прочитать полный XCTest log/xcresult до expiry. Недавнее замечание владельца об отсутствии полноценной PNG-валидации и защиты от устаревшего файла остаётся отдельным ограничением Safari screenshot evidence; этот разбор его не закрывает.

На том же exact SHA WebKit rendered contrast также FAIL на `Background PNG must be opaque`, alpha `254 != 255`, до вычисления контраста; это не доказательство плохого contrast ratio. По сверке Git `e240f95 → adb9b1d` изменён только integration ledger; выбранная cover treatment в продукт ещё не перенесена. Независимая визуальная приёмка cover @320/820/1440 остаётся **NOT RUN**, ожидает интегрированный SHA.
