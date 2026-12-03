# SEXTANT · native iOS receipt на `427298f`

**Результат:** [Native iOS Safari job](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47030782972/job/143994825267) на точном `427298fc07a6facf4b212e278f7b1974507f5e99` — **FAIL**. Ни физическое устройство, ни новый локальный iOS test не запускались; причинный диагноз продукта или инфраструктуры не установлен.

## Два независимых evidence receipt

* SafariDriver дошёл до `/` на Simulator, в `failedPageState` viewport 402, меню закрыто. Первый `simctl io screenshot` в `at-report/ios-safari/native-simulator-screen-01.png` завершился `spawnSync xcrun ETIMEDOUT`/SIGTERM. `summary.failures` содержит также ошибку последующей независимой попытки жестов. В **этом Safari receipt** ноль actions и screenshots; отдельный полный artifact не просмотрен.
* Независимый gesture receipt записал завершённую начальную навигацию, `xcodebuild` с пределом **660000 ms** → `code: null`, SIGTERM, `timedOut: true`. В сохранённых последних **16000 символах** хвоста видно создание/копирование тестового runner и `** BUILD INTERRUPTED **`, но **нет строк `Test Suite`/`Test Case`**. Это лишь хвост: нельзя утверждать, что XCTest точно не запускался где-то вне него. Для сравнения, на предшествующем `adb9b1d` сохранённый хвост явно показывал старт теста и ожидание `Close`; переносить тот шаг на этот новый прогон нельзя.
* Пассивный observer данного gesture receipt содержит ровно `menu-ready`, `trusted: null`, меню закрыто, 402×714; `menuNavigations`, actions и screenshots пусты. `observerErrors` и `observerCancellations` тоже пусты. Это не доказательство успешных жестов. `xcresulttool` сообщает об отсутствующем `Info.plist`; summary/attachments из него недоступны в опубликованном receipt.

## Integrity и границы

[Check metadata, chunks, decoded payloads и job annotations](../baseline/iris-427-native-ci/) сохранены. `decodeEvidence` из точного HEAD проверил publisher `github-actions`, head/revision, последовательность двух chunks каждого, canonical base64, gzip, сжатый размер и digest; повторный decode побайтно совпал с сохранёнными файлами:

| receipt | compressed bytes | SHA-256 |
|---|---:|---|
| gesture | 3264 | `caa47385e8b1349646f242ffe9e9d0e111731eb9f9f40233887a2970593f4421` |
| safari | 3883 | `3f853778c8acda30fc87214ee00e3928f8467c8fe0917f826f8f41cf8b8bfb21` |

Публикация receipt success означает целостный транспорт, не успех сценария. Полный [artifact 15685486937](https://github.com/FedorMilovanov/DeepMovieReview/actions/runs/47030782972/artifacts/15685486937) не просмотрен; по API он истекает **2026-12-10 04:23:18 UTC**. Сохранить и изучить полный лог/xcresult до expiry, затем повторить целый неослабленный native gate после исправления evidence integrity. Ограничение проверки валидности и свежести PNG остаётся открытым.

Этот SHA отличается от `adb9b1d` только документом предложения по WebKit; выбранная cover treatment всё ещё отсутствует. Независимый cover after @320/820/1440 **NOT RUN**. Другие точные проверки этого SHA: macOS Actual AT FAIL, axe CANCELLED по лимиту, WebKit contrast FAIL на alpha 254 до вычисления отношения; причина ни одного из них в данном отчёте не исследовалась.
