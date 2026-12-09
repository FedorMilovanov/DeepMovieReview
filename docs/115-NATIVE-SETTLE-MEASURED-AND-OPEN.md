# Native iOS settle: what is measured, what is ruled out, what is open

This document exists because the same failure was diagnosed wrong three times in a
row, each time from a receipt that was accurate and insufficient. It records only
what a run or a local probe actually showed, the claims that have been eliminated,
and the instrumentation that makes the next occurrence decidable. It is not a
post-mortem: the failure is still open.

Numbers below are from CI run `48205202712`, job `147968685879`, commit `94a0aa6`,
unless marked otherwise.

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

5. **A declared child timeout was not an upper bound either.** Reproduced locally:

   ```js
   execFileSync("sh", ["-c", 'trap "" TERM; sleep 3'], { timeout: 200 })
   // { errorCode: "ETIMEDOUT", wallClockMs: 3008 }
   ```

   Node sends one `SIGTERM` and then waits. This is a real defect on the display
   capture path (`simulator-screenshot.mjs`, fixed in `bd40e14`), and it is a
   *separate* fact from item 2 — different transport, different code, and fixing it
   says nothing about the WebDriver read.

## Ruled out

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

- Why one `/execute/sync` spanned 110499 ms while its own signal was 60000 ms, in
  one run and not in the runs whose reads stayed under 1 s. The remaining
  possibilities are all about that one transfer, and none of them is testable
  without the device.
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
