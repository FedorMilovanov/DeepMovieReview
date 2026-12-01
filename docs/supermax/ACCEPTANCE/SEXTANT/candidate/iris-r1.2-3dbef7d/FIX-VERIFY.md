# Проверка фиксов трёх дефектов кандидата R1.2 (`3dbef7d`), у которых нет фикса ни в одной линии

**Статус:** scratch-сборка вне репозитория (`/tmp/wt/iris-fix-verify` = `git archive 3dbef7d` + патч ниже), `next build` EXIT 0, `next start -p 4114`. Это **не** коммит и **не** PR — проверенный рецепт для IRIS/владельца. Патч целиком: `harness/patches/iris-r1.2-3dbef7d.sextant-verify.diff` (43 строки, 3 файла, `git apply --check` на чистом `3dbef7d` — OK). Chromium 153.0.8010.0, 1440×900 / 390×844; только Chromium.

Дефекты — находки № 1, 4, 9/10 из `MATRIX.md`; reduced-motion независимо подтверждён VERNIER (7298304487, п. 4, «двойная первопричина»). Для РЕД.57–61 GM-02 проверка сделана отдельно на `f81f24a` (см. MATRIX.md), здесь — то, чего нет ни у одной линии.

## Патч

```diff
--- a/src/components/experience/verdict-core.tsx
+++ b/src/components/experience/verdict-core.tsx
-        transition={{ duration: 12, repeat: reducedMotion ? 0 : Infinity, ease: "easeInOut" }}
+        transition={reducedMotion ? { duration: 0 } : { duration: 12, repeat: Infinity, ease: "easeInOut" }}
--- a/src/components/home/cover-reel.tsx
+++ b/src/components/home/cover-reel.tsx
-        <button type="button" tabIndex={-1} aria-label="Предыдущая обложка" …>
+        <button type="button" aria-label="Предыдущая обложка" …>
-        <button type="button" tabIndex={-1} aria-label="Следующая обложка" …>
+        <button type="button" aria-label="Следующая обложка" …>
-    <ul ref={trackRef} className="coverReelTrack" tabIndex={-1} onScroll={updateEdges}
+    <ul ref={trackRef} className="coverReelTrack" tabIndex={0} onScroll={updateEdges}
--- a/src/styles/home/cover-reel.css
+++ b/src/styles/home/cover-reel.css
-.coverReelKicker { position:relative; margin:0; display:flex; … }
+.coverReelHead .coverReelKicker { … max-width:none; … }   (то же правило; добавлены специфичность 0-2-0 и max-width:none)
```

Почему именно так:

- **A (reduced-motion).** `repeat: reducedMotion ? 0 : Infinity` при `duration: 12` оставляет конечный 12-секундный tween (то, что меряет harness: 2 WAAPI `Animation` на `div.*_optics`). Под `reduce` нужен `duration: 0`. Вариант VERNIER «`initial={false}` + условный transition» я тоже собрал и измерил: под reduce 0 ✓, **но в обычном режиме декоративная анимация optics пропадает полностью** (0 анимаций при no-preference, было 2) — `initial={false}` глушит старт keyframe-анимации на маунте. Поэтому в патче только условный `transition`, без `initial`. Вторая причина VERNIER (гонка на 1-м кадре: `INITIAL_STATE.reducedMotion=false`) патчем не закрывается — под reduce бесконечная анимация стартует на 1 кадр и на 2-м заменяется нулевой длительностью; при замере `document.getAnimations()` на +600/+2100 ms — 0 работающих.
- **B (кикер).** `<h2>` из `009ecde` сохраняется (структура заголовка — плюс a11y), но `.journalFilms h2` (0-1-1) и глобальные `h2 { max-width: 20ch; }`, `h1,h2,h3 { text-wrap: balance }` перекрывают `.coverReelKicker` (0-1-0). Нужны и специфичность `.coverReelHead .coverReelKicker` (0-2-0), и `max-width: none` — без второго «ВЫБОР ФИЛЬМА» переносится на 2 строки (20ch = 140 px при 10.88 px).
- **C (клавиатура).** Возврат модели GM-02 (`tabindex` нет на кнопках, `0` на треке) — тот вариант, который можно измерить. Альтернатива «оставить `−1`, но убрать „листайте стрелками“ из `aria-label`» — текстовая, не проверялась.

## Результаты: кандидат `3dbef7d` → scratch с патчем

| Критерий | `3dbef7d` (R1.2) | + патч | GM-02 `f81f24a` (эталон линии) |
|---|---|---|---|
| film-full · reduce · работающих анимаций при load / max (`div.*_optics`) | **2 / 2** (12000 ms, iterations 1) | **0 / 0** (`accept.mjs`, D и M) | 0 / 0 (NONE; FULL на GM-02 не гонялся) |
| reader-full · reduce | **2 / 2** | **0 / 0** | — |
| film-full · **no-preference** · optics анимаций | 2 running (12000 ms, iterations ∞) | 2 running (то же) | — |
| residual под reduce, +600…+5100 ms | optics 2 running | `CSSAnimation dmrGrainJitter` на `span.lfGrain`, duration **0.01 ms**, `finished` (паттерн `animation-duration:.01ms`, не движение) | — |
| главная · кикер «Выбор фильма», 1440 | `<h2>` **57.6 px** Georgia, box 557×66 | `<h2>` **10.88 px**, 500, ls 1.41 px, box **146×14** | `<p>` 10.88 px, box 146×14 |
| главная · кикер, 390 | `<h2>` **32 px**, box 242×74 | 10.88 px, box 146×14 | 10.88 px |
| 320 px + text-spacing: элементов шире 320 вне scroll-контейнеров | **6** (`coverReelHead`/`coverReelNav`/кнопки, right 349, clip на 29 px) | **0** | 0 |
| главная · таб-цели (distinct / tabbable), D и M | **11 / 16** | **13 / 17**; `button «Следующая обложка»` и `ul` снова в таб-порядке | 13 / 17 |
| главная · contrast D · M | 0/82 · 0/77 | 0/82 · 0/77 (без изменений) | 0/82 · 0/77 |
| главная · axe / h1 / overflowX / невидимый фокус | 0 / 1 / нет / 0 | 0 / 1 / нет / 0 | 0 / 1 / нет / 0 |
| film-full, reader-full · contrast D · M | 0/444 · 1/427 | 0/444 · 1/427 (плашка входа — вне этого патча, закрыта РЕД.60) | — |

Кропы: `fix-verify/reel-head.pair.gm02-2c39750-vs-fix.jpg` (слева GM-02, справа scratch с патчем — визуально идентичны), `fix-verify/reel-head.desktop.fix-verify.jpg`. Пробы: `fix-verify/optics-probe.txt` (`document.getAnimations({subtree:true})` по target `_optics`, оба режима, два момента), `fix-verify/results.json` + `fix-verify/accept.log` (`accept.mjs --only=home,film-full,reader-full --modes=screen,reduced`, exit 0).

## Как воспроизвести

```
git archive 3dbef7d | tar -x -C /tmp/wt/iris-fix-verify && cd /tmp/wt/iris-fix-verify
git apply docs/supermax/ACCEPTANCE/SEXTANT/harness/patches/iris-r1.2-3dbef7d.sextant-verify.diff   # (из репозитория; на чистом дереве — --check OK)
npm ci && npx next build && npx next start -p 4114
LD_LIBRARY_PATH=/tmp/arena-browser/libs/lib node harness/accept.mjs --base=http://127.0.0.1:4114 --label="iris-r1.2+fix@scratch" --only=home,film-full,reader-full --modes=screen,reduced --routes=harness/routes.candidate.json --out=/tmp/acc/final/iris-fix-verify
# пробы: harness/probes/{kicker,wide320b,reel}.mjs (порт внутри), opticsonly.mjs/allanim.mjs — в /tmp/arena-browser (копия вывода в fix-verify/optics-probe.txt)
```

## NOT RUN на scratch-сборке

Firefox/WebKit, скринридеры, устройства, реальная Windows HC; поверхности кроме home / film-full / reader-full; режимы forced/nojs/print (патч их не затрагивает — `tabindex` и CSS кикера меняют только экранную/клавиатурную картину); tsc/eslint/tests; визуальная проверка мобильного рила с патчем (только кроп 1440). Вариант V1 (`initial={false}`) измерен, но отвергнут; «первокадровая» причина VERNIER не устранена — только нивелирована (0 работающих анимаций после 2-го кадра).
