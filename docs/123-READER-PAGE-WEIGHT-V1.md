# What the reader page costs, and what the readings cost (v1)

Status: measured on `arena/b6938c4d-deepmoviereview` @ `f277965`, production
build, `next start`, single-request timings on loopback.

## Page weight

| Route | Status | TTFB | Peak body |
| --- | --- | --- | --- |
| `/` | 200 | 11 ms | 38 KB |
| `/films` | 200 | 2 ms | 22 KB |
| `/methodology` | 200 | 4 ms | 46 KB |
| `/films/the-truman-show` (NONE) | 200 | 24 ms | 243 KB |
| `/films/the-truman-show/making` | 200 | 34 ms | 800 KB |
| `/films/the-truman-show?spoilers=full` | 200 | 111 ms | **2 337 890 B** |

The FULL reader is by far the heaviest route. Two things had to be separated
before calling that a defect: what the page *is*, and what my own change added.

## It is the rendering model, not duplication

```
RSC payload (self.__next_f)   1 368 630 B   58.5 % of the document
<script> total                1 370 909 B   58.6 %
<style> total                      290 B    0.0 %
measurement tables             171 445 B    7.3 %
```

Inside the payload: **9 720** `["$","div",…]` element records, **3 196**
`className` values, **10 039** `children` keys, and a single 1.09 MB chunk.
That is the serialised App Router tree `next start` ships alongside the HTML —
the page's content sent twice by design, not an accidental copy.

Repeated long strings account for only **29 KB of 976 KB** (3 %), so there is
no meaningful duplication to remove. `"basis":{…}` appears 5 times for 483 B,
`evidenceIds` 14 times for 634 B: the evidence register is *not* what makes the
page large.

## What the readings cost

```
<p class="claimLedger" data-derived="LOW">проверки дают: низкая</p>
```

113 notes, **13 690 B total, ~121 B each** — **0.6 %** of the FULL page. The
reach change in `docs/115` is not a weight problem by a factor of 170.

## Conclusion

The reader page is heavy because it is 2.3 MB of serialised React tree at the
highest spoiler level, which is a framework-level property of this rendering
model and outside the scope of a correctness change. Recording the number so
that the next round arguing about page weight has the split rather than the
total: ~58 % is the RSC tree, ~7 % measurement tables, 0.6 % the readings.

What is *not* established here: whether 2.3 MB is acceptable on a real network.
Loopback TTFB (111 ms, uncompressed local) says nothing about a cold cache on a
mobile connection, and this sandbox cannot measure that honestly.
