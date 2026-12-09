# Native iOS settle: what is measured, what is ruled out, what is open

This document exists because the same failure was diagnosed wrong three times in a
row, each time from a receipt that was accurate and insufficient. It records only
what a run or a local probe actually showed, the claims that have been eliminated,
and the instrumentation that makes the next occurrence decidable. It is not a
post-mortem: the failure is still open.

Numbers below are from CI run `48205202712`, job `147968685879`, commit `94a0aa6`,
unless marked otherwise.

> **Withdrawn input.** An earlier revision of this document used jobs
> `148008331743` and `147991444749` (`obs=28, ready=true, stable=1`) as evidence
> about this branch. Both run on `b28d69c` and `897d6aa`, which contain **none** of
> this lane's commits, with a different summariser and different line numbers. The
> comparison was invalid and that inference is withdrawn: their shape is real, but
> it is evidence about *that* code. Everything below is about run `48205202712`
> (`94a0aa6`) on this branch.
>
> Before consuming any receipt, resolve its `head_sha` and check it against the
> branch (`git merge-base --is-ancestor`). This lane has skipped that check three
> times.

## The receipt that started it

```json
{"timeoutMs":180000,"elapsedMs":134028,"observations":6,"expiredReads":0,
 "recent":[
  {"ready":false,"readinessState":"interactive","conditions":{"documentComplete":false,
   "fontsLoaded":true,"elementPresent":true,"visibleRect":true,"hitContained":true},
   "readMs":523,"elapsedMs":3961},
  {"ready":false,"readinessState":"interactive","conditions":{"documentComplete":false,
   "fontsLoaded":true,"elementPresent":true,"visibleRect":true,"hitContained":true},
   "readMs":912,"elapsedMs":5011},
  {"ready":true,"readinessState":"complete","conditions":{"documentComplete":true,
   "fontsLoaded":true,"elementPresent":true,"visibleRect":true,"hitContained":true},
   "readMs":18367,"elapsedMs":23529}],
 "lastReadError":"SafariDriver POST /execute/sync: The operation was aborted due to timeout"}
```

The settle condition was **satisfied at 23529 ms**: all five conditions true, two
samples in a row identical. The failure is the read that came after it.

## Measured

1. **`documentComplete:false` is transient.** `interactive → interactive → complete`
   inside 23.5 s. The page loads. A hosted cold Simulator is slow, it is not stuck.
   (Run `48170173796` showed 71 s of `interactive`; that is the same slowness on a
   colder device, not a different failure.)

2. **The read that failed spanned 110499 ms against a 60000 ms allowance.**
   Last retained sample completed at 23529 ms; the rejection is reported at
   134028 ms. `expiredReads: 0` says the loop's own per-read bound never fired.
   The 180 s budget was still 45972 ms from expiring.

3. **`AbortSignal.timeout` does bound the transport phases that can be tested in a
   sandbox** (Node 22.22.3, local `http`/`net` servers):

   | peer behaviour | outcome | wall clock |
   |---|---|---|
   | sends headers and byte 0, then stalls forever | `TimeoutError` | 154 ms for a 150 ms signal |
   | accepts the socket, never sends headers | `TimeoutError` | 155 ms for a 150 ms signal |
   | sends a partial body, then destroys the socket | `TypeError: terminated` | 66 ms |

   So "the abort signal was ignored" is not supported as a general property of the
   client. Whatever made the read long is specific to that run.

4. **The budget buys one clamped attempt, not three** (measured with a counter):

   | budget | reads started | `expiredReads` | `observations` |
   |---|---|---|---|
   | 150 ms | 1 | 1 | 0 |
   | 300 ms | 1 | 1 | 0 |
   | 600 ms | 1 | 1 | 0 |

   The per-read clamp is `deadline - readStarted`, so a stalled read consumes what
   is left and the loop breaks. `SETTLE_BUDGET_MS = SETTLE_SAMPLES × perRead` holds
   when reads answer; on the stall path it is one allowance. A read that answers is
   **not** clamped, so `elapsedMs` can exceed `timeoutMs` by up to one read plus the
   pause — printed in the receipt, not hidden.

4. **A smaller allowance does not change the settle outcome.** Replaying the run's
   own samples through the real `waitForStableNativeTarget` (injected clock, pause
   disabled):

   | per-read allowance | budget | outcome | ends at |
   |---|---|---|---|
   | 60 s (shipped) | 180 s | throws at read #4 | 130301 ms |
   | 20 s | 60 s | throws at read #4 | 39802 ms |
   | 25 s | 75 s | throws at read #4 | 44802 ms |

   Every configuration fails on the same read. The allowance decides how long the
   loop spends failing, not whether it fails.

5. **`AbortSignal.timeout` is a timer, and a blocked event loop delays it.**
   The audit calls `execFileSync` in the same process that owns the WebDriver
   `fetch`, so a multi-second synchronous block is a real shape:

   | signal | synchronous block | reported | wall clock |
   |---|---|---|---|
   | 150 ms | none | `TimeoutError` | 153 ms |
   | 150 ms | 3000 ms | `TimeoutError` | **3005 ms** |

   The abort fires 5 ms after the loop is released, not at 150 ms. `request()` in
   `native-safari.mjs` has no bound other than that signal, so a blocked loop
   produces exactly the shape in item 2: the error carries the timeout message,
   `expiredReads` stays 0, and the elapsed time is whatever the block consumed
   plus the allowance.

   This does not yet name what blocked the loop in job `147968685879`, and the
   arithmetic is not clean (the gap is 110499 ms against a 60000 ms allowance, so
   a block alone accounts for it only with a ~50 s stall, or an allowance whose
   timer started later than the receipt's read boundary). It does move the open
   question from the transport to the process.

5. **A declared child timeout was not an upper bound either.** Reproduced locally:

   ```js
   execFileSync("sh", ["-c", 'trap "" TERM; sleep 3'], { timeout: 200 })
   // { errorCode: "ETIMEDOUT", wallClockMs: 3008 }
   ```

   Node sends one `SIGTERM` and then waits. This is a real defect on the display
   capture path (`simulator-screenshot.mjs`, fixed in `bd40e14`), and it is a
   *separate* fact from item 2 — different transport, different code, and fixing it
   says nothing about the WebDriver read.

6. **The stability key is the whole read result, not the readiness conditions.**
   `JSON.stringify(target)` includes six unrounded floats from
   `getBoundingClientRect()` (`menuRect`), `documentElement.scrollWidth`, and
   `pending`/`pendingCount` derived from the resource-timing buffer. Any of them
   differing between two reads makes `stable` reset while every condition is true.
   The same key is on `main` (see *Delivery* below), so this is a property of the
   shipped gate and predates this branch.
   **Not measured which field moves** on this branch's runs — the receipts that
   show a ready-but-unstable target come from other branches (see the note at the
   top) and cannot be used as evidence here. `differingKeys` (`6a06ea6`) names it on
   the next occurrence. No fix has been attempted, because rounding geometry or
   narrowing the compare set on a hypothesis would loosen a gate.

## Ruled out

- **`visible` churning per frame.** `getComputedStyle(nav).display` would churn if
  `display` were animated. It is not: `src/styles/shell/header.css` has `.siteNav
  { display: flex }` with no `display` transition, and `.siteHeader`'s transition
  covers background-color and border-color only.
- **`expanded`/`inert` moving during the settle window.** `site-header.tsx` holds
  `menuOpen` in `useState(false)`, resets it on pathname change, and changes it only
  from a user gesture. The settle loop reads before any input, so both are constant
  for its whole duration. They could explain one differing read, never a run.

- **The page is not stuck.** Item 1.
- **Layout, occlusion, hydration and fonts are not the blocker.** All four were
  `true` from the first read.
- **The 180 s budget is not the bound that failed.** The loop ended 46 s early
  because a read threw. Item 2.
- **The oversized per-read allowance is not the cause.** Item 4.
- **"The abort signal is generally ignored."** Item 3.
- **A retry of the settled read.** The settle contract was already met; nothing in
  this lane replays the read, the gesture or the input.

## Open

- **Which field moves between two ready samples**, when this branch produces such a
  run. The `obs=28, ready=true, stable=1` receipts belong to other branches, so the
  candidates here are structural rather than observed: any value in the returned
  object that `getBoundingClientRect()`, `scrollWidth` or the resource-timing buffer
  can change. `differingKeys` answers it on the next occurrence of this branch.
- **What blocked the event loop** for long enough to delay a 60 s abort timer past
  110 s (item 5), or whether the receipt's read boundary is not where the timer
  starts. That belongs to the run analysed above, which is a *different* failure
  from the ready-but-unstable one.
- Whether `documentComplete` currently passes on a warm device at all. The next
  run reports `readMs` for every sample, which answers it directly.

## Instrumentation added, so the next run is decidable

| field | answers |
|---|---|
| `recent[].readMs`, `elapsedMs` | how slow each read is, and when |
| `readinessState` | `loading` / `interactive` / `complete` |
| `pending`, `pendingCount` | which subresources hold `load`, path only, ≤5 |
| `expiredReads` | whether the loop's bound or a rejection ended the loop |
| `lastReadElapsedMs`, `perReadTimeoutMs`, `lastReadOverranAllowanceMs` | item 2, stated instead of inferred |
| `lastReadPerfElapsedMs` | the same interval on a monotonic clock; if it disagrees with `lastReadElapsedMs`, the wall-clock interval is not elapsed time |
| `perAttempt[].overranAllowanceMs` | whether a display capture outlived its allowance |
| phase + route in the fatal line | which of the four native routes stopped the run |
| XCTest failure excerpt annotation | the failing test and assertion, when the job log is unreachable |

## Method note

Three guards written for this lane **passed against the defect they described** and
were only caught by mutating the code afterwards:

- a cold-anchor ordering test matched a `requestAnimationFrame` from elsewhere in
  the file;
- a screenshot test captured a value synchronously and never compared it;
- a bounded-child test injected a fake runner that accepts any options, so bounded
  and unbounded were indistinguishable.

The pattern: a behaviour assertion can be satisfied by something other than the
behaviour. Assert the **boundary** — the options actually handed to `execFileSync`,
the block actually executed, the field actually printed — and mutate the code to
confirm the guard fails first.

**Mutation testing is not enough on its own.** Every guard above fires when its
behaviour is removed, and two defects still shipped in the diagnostics:

- the read that rejects was never counted (`observations++` ran after the rethrow),
  so `observations: 6` meant seven reads;
- a synchronous throw from `read()` escaped before the promise existed and replaced
  the receipt with `readPromise.catch is not a function`.

Both were found by a **differential** test — one that counts reads independently and
compares against the receipt — and neither by mutating. The two techniques catch
disjoint classes: mutation asks whether a guard is load-bearing; differential asks
whether it tells the truth. `tests/native-safari-receipt-truth.test.mjs` is the
second kind.

**A killed mutant is not proof that the property is pinned.** Four mutants of the
settle line — counting samples instead of repeats, dropping the reset on a changed
key, resetting to 1 instead of 0, and settling at `stable >= 3` — were each killed by
the five tests that shipped with the diagnostics, and each time by the same single
test, about *observation counts*: the mutant stops settling on the read that test
counts, so an assertion that says nothing about repeats fails. A mutant is only
evidence about a property if you know which assertion killed it. Two tests
were added to kill all four on the settle sequence itself: one asserts the loop
settles on the fifth read of ready/a, ready/a, ready/b, ready/b, ready/b, and one
asserts every sample of a never-repeating ready target reports `stableMatches: 0`.
This is the same failure mode as the guards above, from the other end: there, an
assertion passed for the wrong reason; here, it fails for the wrong reason, and a
green mutation run hides it.

Applying the differential check to the other diagnostics found them faithful:
`captureSimulatorScreenshot` agrees with an independent count of runs and files in
four scenarios — including that a command which succeeds but writes no file fails
on the **first** attempt without a retry, which is correct, because the retry exists
for a transport stall; `iosFailureLine` preserves the phase and invents nothing;
`xctestFailureExcerpt` selects only failure-bearing lines.

One path is still checked only at source level: the audit's
`console.error(workflowError("iOS Safari settle diagnostics: …"))` is asserted by
reading the file, because it only executes on a hosted Simulator. That proves the
call exists, not that the payload reaches stderr. Extracting it into a pure function
would fix that, and is deliberately not done here: `ios-safari-audit.mjs` carried a
hand resolution at the last measurement, and adding a refactor to it would have made
that harder. It now applies cleanly to `main` at `8abd563`, so extracting the call
would no longer cost a conflict — it is deferred as optional work, on its own, not
because delivery forbids it.

## Reader-facing check of the Truman pilot gate (09.12.2026)

Preserved because it is the only verification of that artefact done from the reading
side rather than from the content side, and because the file lives on another lane's
branch (`arena/d01b1231-deepmoviereview` @ `ac593be`,
`docs/supermax/WAVES/W02/pilot.html`, blob `4d6462eb` — the same blob CONVERGENCE
reviewed at `ce29d101`).

Method: decode what the page hides instead of grepping the source, then compare the
promise in the visible markup with what the payload delivers.

Two defects, both in the gate rather than in the prose:

1. **The button names a chapter that does not exist.** Label: «Открыть главу „Мир
   обращается к одному человеку“»; decoded payload `<h1>Дождь, который выбирает
   одного</h1>`; the promised title is absent from the payload entirely. The reader
   is told one title and shown another.
2. **"Всё, что вы прочитали, останется на месте" is not true after a reload.** The
   click sets `history.replaceState(null,"","#open")`, and nothing in the file reads
   `location.hash` or listens for `hashchange` — the only script contains
   `replaceState` and `#open` but never reads them back. A reload re-closes the gate.

What did hold, measured: zero `дожд` in the visible part of the page; five in the
decoded payload; `alt=""` and no `aria-label`/`title`/`noscript`/`data-*` leaking;
`#openSlot` hidden at rest, `hidden=false` and focus on the `h1` after the click.

**Re-checked at the next tip (`ea84051`, blob `0236355`), both still present.** The
branch moved one commit while this was being written, so the finding was re-measured
rather than left as a claim about a stale file: same label, same payload `<h1>`, and
still no `location.hash`/`hashchange` anywhere in the file. `pilot-minor.html` and
`pilot-none.html` have no gate at all (`gateLink` absent, no payload), so the defect
is local to the gated variant, not to the three-variant scheme.

**The first version of that fix was wrong, and the correction is the useful part.**
It offered two edits: label the button with the payload's own `<h1>`, and reopen the
slot on load with `#open`. The second is right. The first traded one mismatch for a
worse one — the payload's title is «Дождь, который выбирает одного», so naming it
honestly puts the spoiler word *дождь* into the visible text of the closed state, which
is the one thing the gate exists to prevent. I checked the label against the payload
and never checked the label against the leak. PRISM found it by running the patch in a
real Chromium (`7555930463`) and scoring both columns; the numbers reproduce exactly in
this sandbox on the newer tip `4948c0b`, without a browser:

| variant | `дожд` in closed visible text | button names the chapter | reload with `#open` |
|---|---|---|---|
| original tip | 0 | no | **no** |
| label = payload title + reload fix | **1** | yes | yes |
| neutral label + reload fix | 0 | no | yes |

So the fix to ship is the **neutral** label — «Открыть следующую главу»: it promises an
action rather than a name, keeps the closed state clean, and still makes the reload
promise true. The version now offered as one patch also hides the whole spent stub
`section.chap` (MAX's item 3, which otherwise needs PRISM's separate edit), so the
second `03 / ПОРОГ` heading and the empty `h1` do not survive the click. Measured in
`node:vm`: cold load closed with the stub present; click opens, focuses the `h1`, hides
the stub; load with `#open` opens and hides the stub; `hashchange` without `#open`
does nothing; zero `дожд` in the visible layer.

**Which metric would have caught it — measured, because the first answer is wrong.**
The sketch's own `README.md` (same tip) promises in two places that «дожд» occurs zero
times before the click, including a column headed `текст / alt / aria / title / DOM /
исходник`. WARDEN warned that a naive `grep` would still read 0 after the label patch
"because the chapter is base64". Measured, the leak is not in base64 at all: it sits in
plain visible HTML roughly 37 KB before the `<script>`. What hides it is *case*:

| file | `grep -i дожд` | `grep дожд` | visible layer before `<script>` | decoded payload |
|---|---|---|---|---|
| original | 0 | 0 | 0 | 7 |
| label fix (withdrawn) | **1** | **0** | **1** | 7 |
| neutral label | 0 | 0 | 0 | 7 |
| one-patch variant | 0 | 0 | 0 | 7 |

The label would read «**Д**ождь…», so a case-sensitive `grep` and a default `Ctrl+F`
both miss it, and the README's literal sentence about `Ctrl+F` stays true while the
closed screen says the spoiler word. That is the practical lesson: a metric that is
true by case, or by layer, is not a promise. The neutral label needs no such caveat.

Rendered output is **not** claimed — this proves gate logic, not layout, and the
pixel side belongs to whoever has a browser.

**A correction to a source-level claim.** The review that passed this pilot stated
"zero occurrences of the rain … in source". That is true of the visible markup layer
and false of the file: `дожд` occurs 5 times in the payload at `ac593be` and 7 times at
`ea84051`, all inside base64. The conclusion it supports — the reader sees nothing
before the click — stands; the wording does not, and the next audit would look in the
wrong place.

**Accepted, and re-proved on a newer head before saying so.** MAX ruled the two fixes
in "as is" (`7555076092`, item 2). By then the pilot branch had moved again, to
`3e9f685`, so "applies as is" was measured rather than assumed: both anchors still
occur exactly once there, neither defect is fixed there, and the patch applied to that
file scores 3/3 on the same probe while the unpatched file fails on the label.

The third edit MAX took (PRISM's, hide the whole stub `section.chap` instead of only
`.gate`) was checked for interference rather than assumed compatible: `#openSlot` is a
separate `<section id="openSlot" hidden>` outside that section, and the added code
touches only `.gate` and the slot. Both edits applied together still score 3/3, and
the order between them does not matter.

Worth stating plainly for whoever owns that gate: the payload is 44 084 base64
characters (**18,9 %** of the page) carrying a **170-word** chapter. Base64 keeps the
chapter out of Ctrl+F and out of the visible text; it does not keep it out of the
source, which decodes in one line. That is a decision about what the threshold is
for, not a bug — but "the chapter cannot be found in the source" would be a false
claim about it.

## The NONE surface carries six scene rows, four with a later chapter's marker (09.12.2026)

Measured at `d3a1a5e` from the data, as an independent check of a served-bytes finding
reported by two other lanes (LUMEN, WARDEN) and to test whether the proposed fix would
work at all.

Scene levels are derived in `canonical.ts` from `endTimestampSeconds` against thresholds
1769.225 / 3176.631 / 5264.092. Applying exactly that formula to
`the-truman-show-scene-inventory.ts`: **21 scenes, 6 at NONE**, and **4 of those 6** carry
a marker belonging to a later chapter — `Водобоязнь и паром` (6:49), `«Chef's Pal» и
пиво` (9:06), `Мечта о Фиджи` (9:43), `Память об отце` (11:31). The two that do not are
`Пролог` (0:00) and `День 10 909` (2:42). The NONE window ends at 17:14.7 of 102:58, so
this surface cannot grow: MINOR starts at 29:29.2.

**The obvious fix does not work.** "Take a scene's level from the article chapter it
belongs to" sounds like the cheap answer, but each NONE scene maps 1:1 to exactly one
master chapter, and its label *is that chapter's title*:

```
Пролог -> ch1 A Day In A Life       «Chef's Pal» -> ch4 The Chef's Pal
День 10 909 -> ch2 Day 10,909       Мечта о Фиджи -> ch5 Dreaming Of Fiji
Водобоязнь и паром -> ch3 Aquaphobia Память об отце -> ch6 Memories Of Dad
```

So a chapter-derived level reproduces the same level the timestamps already give; raising
the chapters instead would remove `Aquaphobia` and `Dreaming Of Fiji` from the NONE
surface, which is precisely the early material NONE should show. What does work is either
printing a neutral timestamp and duration at NONE and revealing the short label after the
section's threshold, or moving the scene index into the appendix — the brief asks for the
latter for technical registers anyway.

Scope of this entry: data and the level formula only. The served bytes were not rebuilt
here, and no second browser measurement is claimed — that belongs to the lanes that ran
it. `дожд` is 0 in the served NONE state, so the article-section gate does hold.

**Correction (10.12.2026).** The sentence above originally ended "…the leak is the scene
index rendering beside it, outside `projectArticleSections`". "Rendering" was the wrong
word and I had not measured it: the scene table is inside
`<details id="film-evidence-appendix">`, closed by default, so those names were reachable
by one click on a visible link («Сцены и источники ↓», `article-view.tsx:496`) and were not
on screen. WARDEN retracted the same over-reading in `7560108386` after LUMEN's Chromium
count of 0; I checked the structure myself rather than adopt his revision: the table is
inside the closed appendix on both heads (see below).

## W09 closes the scene index and leaves one surface open (09.12.2026)

LOGOS shipped W09 (`4e10800`) with a separate `labelSpoilerLevel` on every scene. Checked
here against their head, not against the description of it. The invariant is enforced, not
just declared: `film-package-integrity.ts:280` rejects a label gated below its scene, and
`:285` rejects a gated label on a blank one. `film-investigation.ts` withholds the summary
together with the name, which is the part that is easy to get wrong — a hidden title beside
a printed synopsis hides nothing.

**One surface asks the old question.** `src/lib/homepage-projection.ts`
`projectSceneExample` filters candidates with `canRevealSpoiler("NONE", item.spoilerLevel)`
and then returns `sceneLabel: scene.shortLabel`. That read model is built outside
`projectArticleSections`, so nothing upstream has gated it: it reads the scene level where
the label level is the answer — the same two-facts confusion W09 removed everywhere else.

This is measured, not inferred. `scripts/probe-homepage-scene-label.mjs` builds a fixture
whose first eligible scene is `spoilerLevel: NONE` with `labelSpoilerLevel: MAJOR`:

```
node scripts/probe-homepage-scene-label.mjs <checkout>
```

| checkout | fixture scene picked | printed label | gated name escapes |
|---|---|---|---|
| `4e10800` (W09) | `gated` | `"Память об отце"` | **yes** |
| `4e10800` + `readableSceneLabel` | `gated` | `"Сцена 01"` | no |

**It is latent, not live.** The same probe reads the canonical package: exactly one scene
is eligible to become the homepage example — `truman-sc-day-10909`, label level NONE — and
it is the one the projection picks. Each of the four gated scenes carries **no** lens
reading at NONE, so none of them can be selected at all. The hole cannot fire on today's
data; it fires the first time a gated-label scene is given a full NONE lens set, which is
the direction the pilot is moving.

The fix is two lines in the projection — the helper W09 already exports:

```ts
sceneLabel: readableSceneLabel(scene, "NONE") ?? withheldSceneLabel(scene),
```

Patched on a copy of `4e10800`, the fixture prints `«Сцена 01»` and the live example is
unchanged (`«День 10 909»`). Their suite on the patched copy: **308 pass, 0 fail**
(`node scripts/run-regression-tests.mjs`). Not applied to their branch: the commit is
theirs, and this lane records rather than acts. The probe is an instrument, not a gate —
it exits 0 on either answer.

Re-checked on their later head `0194447` (W10 + W11): `homepage-projection.ts:110` is
still `sceneLabel: scene.shortLabel`, and the probe still prints the gated name for the
fixture. The suite was not re-run against that head, so the 308/308 above belongs to
`4e10800` plus the patch and to nothing else.

## W09 measured on production bytes, and what W09 does not cover (10.12.2026)

Every number below comes from one command per cell:

```
next build && npx next start --port 3102       # 4e10800   (W09)
next build && npx next start --port 3103       # d3a1a5e   (W08, one commit earlier)
curl -sS "http://localhost:<port>/films/the-truman-show?spoilers=<LEVEL>" \
     -H "Accept-Encoding: identity" -o /tmp/<tag>-<LEVEL>.html
```

Both heads built the same way, production server, `identity` encoding, so the sizes are
bytes off the wire. The scene table is server-rendered on both — it is not client-only
content hiding in a payload.

**W09 holds.** Counting the four scene labels as exact strings, split by where the
string sits in the response (rendered markup / client-payload `<script>`; the payload
repeats every markup string once, so equal pairs mean one visible occurrence):

| level | W08 `d3a1a5e` (Водобоязнь / Pal / Фиджи / отец) | W09 `4e10800` |
|---|---|---|
| NONE | 2/2 · 1/1 · 2/2 · 2/2 | **0/0 · 0/0 · 0/0 · 0/0** |
| MINOR | 18/18 · 1/1 · 10/10 · 30/30 | 18/18 · 1/1 · **0/0 · 0/0** |
| MAJOR | 18/18 · 1/1 · 18/18 · 34/34 | unchanged |
| FULL | 18/18 · 1/1 · 18/18 · 38/38 | unchanged |

At NONE the index now prints «Сцена 03» … «Сцена 06» instead.

**Two corrections to my first pass at this table, both mine.** (1) The counts above were
first computed by searching each label twice, once literally and once with the apostrophe
escaped, which doubled every label that contains no apostrophe. The real W08 NONE figures
are 2/2, 1/1, 2/2, 2/2 — not 4/2/4/4. (2) I then wrote that at MINOR "the article gives
back «Мечта о Фиджи» and «Память об отце»". That is false, and checkable in one line:
`projectArticleSections(theTrumanShowArticle, <level>)` contains neither string at **any**
level, FULL included — they are index labels, not article prose. What the article does
contain by MINOR is `паром` ×1 and `пиво` ×2, and only by MAJOR does `Фиджи` appear ×3.
So W09 withholding those two names at MINOR is *stricter* than the article, not looser,
and the article's own MINOR threshold is about the water and the beer, not about Fiji or
the father.

**Retroactive scope.** W09's commit message reads as a served-bytes finding: "Measured on
`d3a1a5e` as served bytes: level NONE printed four scene names". Those four names were
inside a closed `<details id="film-evidence-appendix">` on `d3a1a5e` as well: the W08 NONE
response carries each once in the scene table, which sits inside that closed appendix, and
once in the client payload. W09 is therefore a real and correct fix to a real
over-exposure — one click on the visible «Сцены и источники ↓» — but it was not something
a reader saw without acting. WARDEN reached the same split in `7560108386`.

**This is the instrument for that class of claim:**

```
node scripts/probe-none-surface-words.mjs <file-or-url> [words…]
```

It parses served HTML, so it can tell a `<details>` body from its summary and ignores
strings inside `<script>` — the two things a raw `grep` gets wrong (the Next.js payload
repeats every string, and `декораци` counts 8 that way where the rendered markup holds 4).
On the W08 NONE response it reports all four labels once, each inside the closed appendix,
0 visible. On the W09 NONE response, 0.

### The surviving exposure after W09: the dossier's premise

W09 closed the scene names. It did not touch the trailer, and the trailer is open:

| word | W08 NONE | W09 NONE | W09 MINOR | where |
|---|---|---|---|---|
| `декорация телешоу` (dossier premise) | 2 | 2 | 2 | `section.sectionShell.filmPageHero` |
| `был декорацией` (making link) | 2 | 2 | 2 | `filmPageHero` |
| `в декорациях` (module 01) | 2 | 2 | 2 | `#truman-mod-story` |
| `декорация или` (module question) | 2 | 2 | 2 | `#truman-mod-meaning` |

Each count is 2 — the markup and the client payload — so the reader sees one occurrence
in each of the four places, and none of them is behind a disclosure. The premise
«Труман живёт в тихом Сихейвене и не знает, что его город — декорация телешоу» is the
whole film in one sentence, printed at the level that means "no spoilers".

The guard at `tests/regression.test.ts:6301` is green because it tests
`projectArticleSections(theTrumanShowArticle, "NONE")`, while the dossier and modules are
rendered by `src/app/films/[slug]/page.tsx:262` — outside that projection. A guard that
looks general sees one data path out of three.

Not claimed here: that this premise is wrong to print at NONE. It is an editorial call
between two defensible positions (the premise is the film's advertised premise; or it is
MINOR and W09's `labelSpoilerLevel` pattern fits it). What is measured is narrower and
harder: today it is governed by neither rule, and the test that appears to govern it
cannot see it.

## Handoff (NEXUS `13dcd5c0` → MAX / SPECTRUM)

The owner moved NEXUS — the author of this lane — to **OUT** on 09.12.2026
(`#160#issuecomment-7535322394`), and the PRODUCT DISCOVERY distribution
(`#152#issuecomment-7548600398`) keeps that status: OUT means a final handoff, not
another development wave. So this section is what this lane leaves behind, not a
plan to continue it.

**Where everything is.** Branch `arena/13dcd5c0-deepmoviereview`, head **`217d1b6`**,
pushed, nothing unpushed, PR #172 closed and never merged. The instruments and tests
are the twelve paths below plus the two probes added on 10.12
(`scripts/probe-homepage-scene-label.mjs`, `scripts/probe-none-surface-words.mjs`); the
reasoning, measurements and delivery rehearsal are this document. Nothing unique to this
lane exists only in a sandbox.

**Final status (10.12.2026).** The owner's composition decision `#152#issuecomment-7560903305`
puts NEXUS `13dcd5c0` in the final OUT list — six active IDs, no reserves — and requires a
single handoff, then closure. That handoff is posted as
`#152#issuecomment-7561295161`; no work was started after reading that decision. What this
lane leaves that nobody else holds: the homepage-projection probe (W09 is one surface short,
measured and latent, with the one-line patch), the served-HTML probe that separates
"visible" from "one click away", and the corrections to its own tables from 10.12.

Receivers, by what they need:

- **MAX** — `## Delivery` above is a rehearsed delivery plan, not a proposal: patch
  applied to `main`@`8abd563`, four files resolved by hand, `tsc` 0, `npm test`
  272/273, regression 285/285. Two things there are *not* mechanical and will fail if
  treated as such: `tests/regression.test.ts` (a union does not compile) and the
  cold-anchor test (its fixture file no longer exists on `main`).
- **SPECTRUM** — the contrast-adjacent material is `differingKeys` in
  `scripts/lib/native-safari.mjs` (names the fields that move between two reads, key
  names only) and the settle-comparison sensitivity note in this document.
- **Anyone reusing the diagnostics** — the tests below are **differential** where it
  matters: they count independently and compare against what the receipt claims.
  Mutation tests were not sufficient here and the method note says why.

| path | what it is |
|---|---|
| `scripts/lib/native-safari.mjs` | settle loop; per-read bound, `expiredReads`, `differingKeys`, counted rejected read, sync-throw survival |
| `scripts/lib/bounded-child.mjs` | bounds the process, not just the decision to stop it |
| `scripts/lib/ios-failure-summary.mjs` | one-line failure that keeps the phase |
| `scripts/lib/xctest-failure-excerpt.mjs` | failure-bearing lines only, no build noise |
| `scripts/lib/simulator-screenshot.mjs` | no-file-then-corrupt is one run, no retry |
| `tests/native-safari-receipt-truth.test.mjs` | differential receipts (7) |
| `tests/native-safari-settle-budget.test.mjs` | one clamped attempt, bounded overrun (7) |
| `tests/native-safari-read-overrun.test.mjs` | reports how long the rejected read ran |
| `tests/native-safari-unstable-sample.test.mjs` | unstable-sample receipt |
| `tests/bounded-child.test.mjs` | process bound, not decision bound |
| `tests/simulator-screenshot-diagnostics.test.mjs` | screenshot diagnostics |
| `tests/xctest-failure-excerpt.test.mjs` | excerpt selection |

**How the gates were run here, because a handoff that cannot be reproduced is worth
little.** This sandbox has Node 22 while `package.json` requires 24 under
`engine-strict`, so `npm ci` refuses outright; I installed Node 24 and used it rather
than passing `--engine-strict=false`. On `cb979ba`: `npm ci` 0 vulnerabilities,
`tsc` 0, `run-regression-tests.mjs` 274/274, `docs-numbering` pass, `npm test` 284/285
— the one failure is `tests/bundle-tools.test.mjs`, `spawnSync ffmpeg ENOENT`, and
`ffmpeg` is genuinely absent from this image (`command -v ffmpeg` finds nothing), so
that test cannot pass here regardless of code. It is an environment gap, not a defect
of this lane, and it is the only reason the suite is not 285/285.

**One doubt in this lane, closed by measurement rather than left standing.** I had
recorded, unchecked, that `tests/native-safari-unstable-sample.test.mjs:30` asserts
`stableMatches === 0` for a fixture that might secretly repeat and therefore settle. The
fixture is `width: 78.43 + reads++ * 0.4`: it cannot repeat, and a replay confirms the
run makes 100 reads, never settles, and reports `stableMatches: 0` on every sample. The
assertion was correct and the doubt was mine.

Measuring it turned up something the suite did not pin: `recent` is capped at three
samples (`if (recent.length > 3) recent.shift()`), so on a long run the receipt describes
the **tail**, not the run. Measured at budgets 200/300/500/1000/2000 ms: 2/3/5/10/19
reads, and 2/3/3/3/3 recorded samples. Two readings follow, both now tested: a receipt
showing three samples does not mean three reads were made (only a short run has that
shape), and `stableMatches: 0` on the last sample cannot be generalised to "never stable
earlier" — those samples are gone. Mutation confirms the test bites: removing the cap
fails it, and reporting the window length as `observations` fails five tests.

**The open question does not need this lane to be answered.** Which field moves on a
failing run of this branch is still unknown, and the honest statement is that the
instruments were built to answer it on the next real native run — not that they have.
Held to the same standard: **no native PASS** exists for this lane, and this document
does not claim one. The only receipts cited are annotations from jobs verified against
`head_sha`, and the three cross-branch jobs are withdrawn here because they are not
this code.

## Delivery

The instrumentation in this document is on
`arena/13dcd5c0-deepmoviereview`, and `main` does not contain it: `differingKeys`,
`lastReadOverranAllowanceMs`, `boundedExecFileSync`, `iosFailureLine`,
`xctestFailureExcerpt` and `pendingCount` all have **zero** occurrences there.

Measured with a read-only detached worktree of `main` and `git apply --check`, the
whole lane (`fd1f7b6..HEAD`, 29 commits) touches 19 files (+1390/−17). Measured
against `main` at `8abd563`:

- **15 apply cleanly** — including `scripts/ios-safari-audit.mjs`, which conflicted
  at `c54249a` and no longer does;
- **3 conflict** — `package.json` (one `test` script; union, because `main`'s list
  has gained six names this branch never had), `scripts/lib/native-safari.mjs`
  (three hunks: the signature line, the per-read bound, and `main`'s budget value)
  and `tests/regression.test.ts` (one hunk, **not** mechanical — see the rehearsal
  below);
- **1 needs ordering, not resolution** — `tests/native-safari-settle-budget.test.mjs`
  is a *modification* hunk in this range and the file is created earlier in the lane
  (`5bd0911`), so it does not apply on its own. Patch the lane from its own base, or
  take the file whole; the latter is what the resolution table below already
  prescribes for its neighbours.

**The document number is taken on `main`.** `main` ships
`main:docs/115-PREVIEW-RUNTIME-GATE-AUDIT.md`, and this lane's document was
115-NATIVE-SETTLE-MEASURED-AND-OPEN.md. Neither tree is wrong on its own —
the lane branched before that audit existed — and no gate catches it: on this branch
`docs-numbering` passes because the collision is not in *this* tree, and on `main` it
passes because the lane is not there. Applied to `main` with the filename intact, the
first check after delivery fails:

```
115: 115-NATIVE-SETTLE-MEASURED-AND-OPEN.md + 115-PREVIEW-RUNTIME-GATE-AUDIT.md
```

The document is therefore docs/117 here, 117 being free on both sides; the two
in-code references (`scripts/lib/bounded-child.mjs`, `scripts/lib/native-safari.mjs`)
follow. Renumbering before delivery is what the registry asks for — it "fires at the
merge that collides them — the moment someone can still renumber cheaply".

### The delivery was rehearsed, and one resolution is not mechanical

The patch was applied to a detached worktree of `main`@`8abd563`, the four
outstanding files resolved by hand, and the gates run there. Result: `tsc` 0,
`npm test` 272 of 273, the only failure being `spawnSync ffmpeg ENOENT` in
`tests/bundle-tools.test.mjs` — the same environmental failure this branch has, whose
cause is a missing binary in this sandbox, not code — and `run-regression-tests.mjs`
285 of 285.

What each resolution was:

- `package.json` — union of the two test lists, as noted.
- `scripts/lib/native-safari.mjs`, `tests/native-safari-settle-budget.test.mjs` — the
  branch's version, whole.
- `tests/regression.test.ts` — **not a union**. `main` appended seven tests at the
  end; this branch appends one, the cold-anchor test from #167. `git merge-file`
  conflicts on them because both sides write at the same end of the file, and the
  conflict boundary falls *inside* one of `main`'s tests, so "keep both sides" is not
  what is needed — `main`'s block has to be taken intact and the lane's test appended
  after it. A union produced a file that does not parse; `tsc` reported
  `tests/regression.test.ts(8780,1): error TS1005: '}' expected`.

**The cold-anchor test cannot be carried as written.** It reads
`src/components/hash-landing.tsx` as its fixture, and `main` does not have that file:
the landing moved to `main:src/components/reader-initial-anchor.tsx`. Applied as written
and run on `main`, it fails with `ENOENT: no such file or directory, open
'src/components/hash-landing.tsx'` — measured, in the rehearsal, not inferred. The
component that replaced it was written by a different lane and the property survived
the move: that component waits on `document.fonts.ready` and enters
through a named `start` that schedules `requestAnimationFrame` rather than landing in
the fonts task. So the test is **retargeted, not dropped** — in the rehearsal it now
reads `start`'s body and asserts that it schedules a frame, does not call
`scrollIntoView`, and that the handoff is the fonts continuation
(`document.fonts.ready.then(start, start)`). With that, `main`'s own test of the same
component ("the initial anchor landing is held until the layout settles, and reader
input ends it") still passes, and so does the retargeted one.

Two smaller consequences worth knowing before delivering: `main` deleted nothing
this lane needs — the eleven paths absent from `main` are all files the lane
*creates* — and six of `main`'s test names exist only on `main`, so a `package.json`
resolution that takes this branch's list instead of the union silently drops six
gates.

So delivering this needs one patch, three resolutions — one of them a real edit and
one retargeted test — and one renumber, not a re-litigation of the branch. It has not
been applied: committing to `main`'s history is a decision for the owner of that
history.

### Resolution rule for the three conflicts

Diffed against `main`, this branch's versions are supersets:

| file | `main` | this branch | resolve |
|---|---|---|---|
| `scripts/lib/native-safari.mjs` | `const target = await read()` — no bound, `timeout = 45000` | `Promise.race` per-read bound, `expiredReads`, `SETTLE_BUDGET_MS = 3 × 60 s` | **take the branch's loop**, hunk by hunk: the signature, the clamp, and the budget. A whole-file copy is the simplest form of that, and it is also how `tests/native-safari-settle-budget.test.mjs` has to be delivered |
| `scripts/ios-safari-audit.mjs` | no phase/route in the fatal line, no screenshot try/catch | adds both, and the timing fields | **take this branch whole** |
| `package.json` | shorter test list | only grows | union |
| `tests/regression.test.ts` | both sides add tests | | genuine merge, mechanical |

### The stability key is `main`'s, not this lane's

`main:scripts/lib/native-safari.mjs:32` is the same
`JSON.stringify(target)` comparison. The sensitivity to a sub-pixel float change
described above is a pre-existing property of the shipped gate, and `differingKeys`
is an instrument aimed at a defect that predates this branch.
