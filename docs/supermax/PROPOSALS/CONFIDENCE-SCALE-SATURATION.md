# Шкала достоверности насыщена сверху: HIGH на опубликованном фильме не достигается ни разу

**Состояние:** измерено на `34daf42` + мои коммиты, локальная сборка `:3400`, 2026-12-07.
Решение **не применялось**: это редакционная политика, а не исправление кода.

## Что измерено

`npm run -s audit:evidence` на опубликованном фильме:

```
the-truman-show (published): 44 claims — 43 overstated, 0 understated, 1 agree, 0 ungradable
  overstated: 25× HIGH->LOW, 15× HIGH->MEDIUM, 3× MEDIUM->LOW
```

Разложение по обеим величинам (`--claims --json`):

| Хранится | Выводится | Тезисов |
|---|---|---|
| HIGH | LOW | 25 |
| HIGH | MEDIUM | 15 |
| MEDIUM | MEDIUM | 1 |
| MEDIUM | LOW | 3 |

**Хранится: 40× HIGH, 4× MEDIUM, 0× LOW.
Выводится: 0× HIGH, 16× MEDIUM, 28× LOW.**

То есть на этом реестре **самая сильная оценка, которую поддержка вообще может дать, — MEDIUM**,
а 40 из 44 хранимых оценок — HIGH. HIGH недостижим не потому, что анализ слаб, а потому что
лестница `information` устроена так: HIGH требует `outcome: "seen"` **и** подписанного окна
**и** отсутствия `unrecorded`; в каноническом реестре объявлено 16 записей с `unrecorded`
и 7 с `windowApproximate: true`, и `UNSIGNED_INFORMATION` понижает 1→2. Ни один тезис
не проходит все три условия.

Это ровно тот провал, который `evidence-reliability.ts:97–98` уже описывает словами:
«would read 53 of Film 001's 53 records as LOW — the same dead scale as the
40-HIGH-out-of-44 it replaced, only pointing the other way».

## Что видит читатель

Не только аудит. Рядом с каждым тезисом на странице стоят обе величины:

> присутствие родителей · **Достоверность / высокая** · *проверки дают: низкая*

На `?spoilers=full`: «высокая» — 36 раз, «проверки дают: низкая» — 67, «средняя» — 31,
«проверки это подтверждают» — **1 раз** (на весь фильм).

`ClaimLedgerNote` печатает это честно и по делу (и его докстрока объясняет, почему рядом,
а не вместо). Проблема не в честности заметки, а в том, что **хранимое поле больше ничего
не различает**: 40 из 44 — одно слово, а выводимая шкала не может подняться выше MEDIUM.
Читатель получает два числа, из которых верхнее не работает.

## Почему это не мой unilateral fix

Три пути, и все три — решения владельца:

1. **Переписать хранимые оценки** по выводимым. Это меняет редакционное утверждение
   (40 тезисов перестают заявлять HIGH) — не уборка данных, а смена политики.
2. **Изменить лестницу `information`** так, чтобы HIGH был достижим при подписанном
   `seen`-окне без `unrecorded`. Это меняет определение достоверности для всех фильмов.
3. **Оставить как есть** и считать двойную печать достаточной. Тогда стоит хотя бы
   записать в матрицу, что 43/44 — не долг, а измеренная форма шкалы.

Что я НЕ делал: не трогал `confidence` в данных, не ослаблял ratchet
(`tests/evidence-audit.test.ts:160`, `<= 43`), не менял `deriveConfidence`.

## Проверяемое

```bash
npm run -s audit:evidence -- --claims --json | python3 -c "
import json,sys
a=[x for x in json.load(sys.stdin)['audits'] if x['slug']=='the-truman-show'][0]
cl=a['claims']
print({k:sum(1 for x in cl if x['stored']==k) for k in ['HIGH','MEDIUM','LOW']})
print({k:sum(1 for x in cl if x['derived']==k) for k in ['HIGH','MEDIUM','LOW']})"
# ожидаемо: stored {'HIGH': 40, 'MEDIUM': 4, 'LOW': 0}
#           derived {'HIGH': 0, 'MEDIUM': 16, 'LOW': 28}
```

Уровни: данные `src/data/films/the-truman-show-canonical.ts`,
`…-canonical-evidence.ts`; правило `src/lib/evidence-reliability.ts:150–215`;
печать `src/components/claim-ledger-note.tsx`.
