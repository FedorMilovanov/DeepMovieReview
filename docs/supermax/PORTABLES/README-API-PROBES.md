# Пробы §29: что доказано про API-поверхность приёмки

> **Запуск только из worktree на `main`.** Оба скрипта импортируют
> `../../scripts/preview-runtime-gate-audit.mjs`, а на ветке LOGOS этого файла
> нет (она отстала). Запуск из каталога, где скрипта нет, даёт
> `ERR_MODULE_NOT_FOUND` — это ожидаемо, а не поломка.

Оба скрипта запускаются из **worktree на main** и импортируют их собственный
`scripts/preview-runtime-gate-audit.mjs`. Ничего в `scripts/` не правят.

```bash
# из worktree на main
node docs/supermax/PORTABLES/probe-api-kinds.mjs   # все виды против настоящего JSON
node docs/supermax/PORTABLES/probe-api-leak.mjs    # ловится ли утечка на off-стороне
```

## Результат на `c54249a`

`probe-api-kinds.mjs` — таблица из §29.1: `content`, `absent` и `visible:Форсаж`
ложно краснеют на здоровом сервере; пустой `visible:` зелёный при любой утечке;
`json-empty:entries` не существует.

`probe-api-leak.mjs` — три строки:

| строка | чистый off | УТЕЧКА в off |
|---|---|---|
| без API-строки | PASS | **PASS — утечка не видна** |
| `visible:` (пустой) | PASS | **PASS — утечка не видна** |
| `absent/absent` | **FAIL — ложное красное** | FAIL — ловит |

Вердикт: выразимого вида, который был бы честным на здоровом сервере **и**
ловил утечку, нет. Правка — новый вид для JSON плюс проверка «ни одного
draft-slug при OFF»; это движок и тест MAX, не мой.
