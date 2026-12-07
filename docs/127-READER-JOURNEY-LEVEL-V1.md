# The reader's round trip, measured before and after (v1)

Status: measured on `arena/b6938c4d-deepmoviereview` @ `85042f8`, production
build, scripts disabled.

The reach fix (`docs/115`) and the level fix (`docs/116`) were verified
component by component. This is the same claim measured as the one thing a
reader actually does: open the article, go to the production dossier, come back.

## The journey

1. `/films/the-truman-show?spoilers=ending` — the reader opens the final reading.
2. Follow the dossier link the article itself offers.
3. Follow the way back the dossier offers.

## Now

```
links followed: /films/the-truman-show/making?spoilers=ending
             -> /films/the-truman-show?spoilers=ending

1. article @ ending    /films/the-truman-show?spoilers=ending        level: Финал   notes: 106
2. dossier             /films/the-truman-show/making?spoilers=ending  level: —       notes: 0
3. back to article     /films/the-truman-show?spoilers=ending        level: Финал   notes: 106
```

The dossier carries no level control of its own — by design, `docs/54` records
it as «один уровень, спойлеров нет по построению» — so `level: —` on step 2 is
correct, not a gap. What matters is that the reader returns to exactly the
reading they left: same level, same 106 notes.

## Before

Before `docs/116` both hops were bare:

- the dossier link was `/films/the-truman-show/making` (no query),
- the way back was `/films/the-truman-show` (no query), and one build of it
  still pointed at `/films/:slug/article`, a 308 to the same page.

So the reader who opened the FINAL reading, looked at the production history
and came back landed on `?spoilers=none`: the 106 notes they had just been
reading were gone, and the ending was gated again. The loss was not the extra
hop; it was that the site forgot a choice the reader had made one click
earlier.

## Why this is the right shape of evidence

The component tests prove the href strings. This proves the reader's outcome,
which is the only thing the ruling is about — «разрыв, видимый только в
приложении на 42 строках, для читателя не существует»: a reading the reader
cannot keep is in the same category as one they cannot reach.
