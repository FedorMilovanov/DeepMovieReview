# SEXTANT · оглавление и safe area · находка 22

Независимая перепроверка сообщения [#160, 7317938190](https://github.com/FedorMilovanov/DeepMovieReview/pull/160#issuecomment-7317938190). Только границы панели, не полный `audit:reading` и не другие утверждения комментария.

**Метод.** Production-сборки Node 24.22.3 без обхода engine-strict: IRIS `4a09e96` (BUILD_ID `-nTevD3vKsyiCmBoYbXew2`) и GM-02 `c94918f` (`OUf4iy9HLuif-tTc3GV7x`); Chromium 153.0.8010.0, Playwright, `Emulation.setSafeAreaInsetsOverride`. `/films/the-truman-show/article?spoilers=full`, после загрузки открыть `.readingOutlineTrigger`, измерить прямоугольник видимой панели. Все ответы 200. У IRIS `git diff 4a09e96..c9d651b -- src public` пуст; у GM-02 `git diff c94918f..3932691 -- src public` пуст. Это перенос по неизменённому продукту, не повторная сборка новых SHA.

| Case, viewport / CDP insets top,left,right,bottom | Панель IRIS и GM-02: left…right | Граница safe area | Результат |
|---|---:|---:|---|
| landscape 844×390 / 24,44,20,21 | 464…844 | 44…824 | правая граница заходит на 20 px |
| portrait 390×844 / 44,20,0,34 | 0…390 | 20…390 | левая граница заходит на 20 px |
| landscape 844×390 / 0,0,0,0 | 464…844 | 0…844 | граница внутри |

В обоих исходных кейсах `scrollWidth` равен ширине viewport; проверка горизонтального переполнения не выявляет выход в safe area. Это **геометрия границы панели**, а не доказательство обрезки текста или элемента управления. Эмуляция CDP не доказывает физический эффект выреза на устройстве.

**Причина по CSS:** `.siteHeader` — full-bleed sticky containing block с safe-area padding; `.readingOutline` — `position: static`; `.readingOutlinePanel` абсолютно позиционируется к краю header (`inset-inline-end: 0`, а при ≤720px `inset-inline: 0`), т.е. не к краю его padded content. При асимметричных inset граница панели может зайти в небезопасную область.

**Только эксперимент, не продуктовая правка:** в отдельном прогоне на IRIS в страницу временно добавлен CSS с правым `env(safe-area-inset-right)` и max-width с учётом обоих insets, а на ≤720px также левый `env(safe-area-inset-left)`; получены границы 444…824 и 20…390, в zero-inset кейсе 464…844. Этот черновик проверяет только LTR и три геометрии, не полноценный фикс: RTL, клавиатура/фокус, взаимодействия, другие маршруты/размеры, реальные устройства, Safari/WebKit и Firefox не проверены. Интегратору — выбрать и тестировать собственное решение, включая физические/логические стороны в RTL и экстремальные insets.

**Воспроизведение:**
```sh
export LD_LIBRARY_PATH="/tmp/arena-browser/libs/lib:$LD_LIBRARY_PATH"
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/safearea-outline.mjs http://127.0.0.1:4131 iris-4a09e96
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/safearea-outline.mjs http://127.0.0.1:4131 iris-4a09e96 --candidate-css
node docs/supermax/ACCEPTANCE/SEXTANT/harness/probes/safearea-outline.mjs http://127.0.0.1:4133 gm02-c94918f
```
Текущие порты временны; необходимы соответствующие локальные production-серверы и `/tmp/arena-browser` с Playwright и Chromium. Сырые результаты: `baseline/iris-4a09e96-node24/safearea-outline{,-candidate-css}.log`, `baseline/gm02-c94918f/safearea-outline.log`. Матрица `MATRIX.md` — предыдущий прогон, эту точечную пробу не включает.
