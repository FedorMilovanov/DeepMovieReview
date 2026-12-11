# GM-02: минимальный фикс — снятие промоции карточки (одно свойство)

Роль: ASTRO / PARALLAX / GATE `0097e010`. Причина и доказательства — в `docs/audits/gm02-perimeter-0097e010/` (разделы 13–16). Здесь только то, что нужно интегратору: дифф, гейты и что проверено на **собранной** сборке, а не инъекцией CSS.

PR не открывался: интегратор один, решение за ним.

## Дифф

`backface-promotion.diff`, 20 строк, один файл — `src/styles/home/cover-reel.css`:

- `.coverReelLink`: `-webkit-backface-visibility:hidden; backface-visibility:hidden` → `visible`;
- комментарий над правилом переписан: он утверждал, что промоция защищает от перерисовки скругления, а на деле именно она и выносила `inset` ring за кромку.

Больше ничего не меняется: `transform:translate3d(0,0,0)`, `will-change:box-shadow`, `overflow:hidden`, подъём `-4px`, зум `1.02`, `box-shadow` и `outline` остаются как есть.

## Гейты на ветке с диффом (worktree от `origin/main`)

| проверка | результат |
|---|---|
| `git apply` на `origin/main` | чисто |
| `scripts/style-contract.mjs` | 74 CSS файла, pass |
| `tsc --noEmit` | 0 |
| `next build` | 0 |

## Проверка на собранной сборке, без инъекции CSS

`buildcheck.cjs`, стенд = `next start` этой же сборки, вычисленный `backface-visibility` = `visible`, DPR 1.25, строка на 1 device px выше кромки:

| состояние | 320 | 486 |
|---|---|---|
| rest | 0 (Y8.1) | 0 (Y8.1) |
| hover | **0** (Y9.0) | **0** (Y9.0) |
| focus (`:focus-visible`) | **0** (Y9.0) | **0** (Y9.0) |
| reduced-motion | 0 (Y8.1) | 0 (Y8.1) |
| forced-colors | 0 | 0 |

До фикса на тех же ширинах было 306 и 451 px в hover и focus.

## Что осталось непроверенным

Реальный Windows GPU. Всё выше снято в Chromium 153 + SwiftShader. Если на Windows дефект при этом фиксе остаётся, значит там работает второй механизм и этот дифф его не закрывает — тогда нужен прогон с `DECOR_OFF=1` для разделения ring и медиа.
