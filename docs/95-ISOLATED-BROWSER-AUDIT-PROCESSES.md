# Isolated Chromium/CDP ownership for browser-audit

## Intake and defect

Read MAX2 comment7256527058: browser-audit used fixed CDP9222; concurrent attempts collided. Also read GM05 independent cold-anchor comparison7256527292 and evidence-register round77256535244. Rechecked comments mid-work: no new owner/design decisions then. No homepage/spoiler/brand/reliability changes are made here.

The old audit shared **both** TCP9222 and `/tmp/dmr-chrome-profile`. A second invocation could erase the first's profile and poll another listener's version endpoint. A configurable port alone would not solve shared-profile ownership, or distinguish a stale process from the one just launched. Also `child.killed` means a signal was sent, not that the process exited; it was the wrong SIGKILL fallback condition.

## Change

- Always launch Chrome with remote-debugging-port=0 (OS assignment), fresh mkdtemp profile per process, no prior shared-directory deletion.
- Discover port/browser UUID only from the launched process's fresh profile DevToolsActivePort file. Strictly parse port1..65535 and browser path, use loopback HTTP, validate `/json/version` WebSocket host/protocol/browser UUID against that file before creating a target. Never poll a global fixed listener.
- Preserve the existing intended40s startup budget; fail promptly if owned process exits/spawn fails. Bound version request and stderr capture. Startup failures stay red; no test retry or readiness bypass.
- Record PID/profile/endpoint identity in report. Terminate only own process. Check actual exitCode/signalCode before SIGKILL fallback; remove generated child profile only once owned process exits.
- `BROWSER_AUDIT_PROFILE_DIR`, if supplied, is now the **parent** for generated disposable profiles, not a directory to wipe. Caller files remain untouched. Default parent is OS temp. Executable discovery precedes profile allocation.
- Parallel runs must still choose distinct BROWSER_AUDIT_DIR output directories; this fixes browser/process isolation, not arbitrary concurrent writes to the same report filename.

## Executed concurrent production test

Two browser-audit scripts launched simultaneously against CI-mode production3219, no manually assigned ports/profiles:

| Run | Owned Chrome PID | Port | Profile suffix | Browser UUID prefix |
|---|---:|---:|---|---|
| A |152111|43711|73szRP|42aecc2d|
| B |152112|40975|SX075x|9d7f2c12|

Both completed27checks, each22PASS/5FAIL, each exit1. Failure names identical: old published-home hero replacement, film hero link, analysed-material placement, home lens opacity and later missing#lenses navigation. These remain red, not suppressed or reclassified by the isolation fix. Both own profiles gone afterward. Reports ignored browser-audit/cdp-parallel-{a,b}/report.json, logs/tmp/eng-cdp-parallel-{a,b}.log. This proves simultaneous independent browsers completed their current checks; not product/overall acceptance.

## Fail-closed negative control

Bound a foreign HTTP server to127.0.0.1:9222, returning a plausible foreign debugger identity. Ran audit with CHROME_BIN=/bin/false and a profile parent containing a sentinel file. Actual: exit1, report states Owned Chrome exited before debugger readiness, **zero requests** to foreign9222, caller sentinel retained, generated profile removed. The failed owned child did not borrow another browser's apparent readiness. Temporary negative runner/tmp/eng-cdp-negative.mjs; retained report browser-audit/cdp-failed-child/report.json.

Pure tests accept valid CRLF file/version identity, reject zero/out-of-range ports, foreign URL/page paths, extra endpoint lines, missing path, mismatched listener port/browser UUID and wss protocol. Node24typecheck/lint155infra+181domainPASS,diffcheckclean. Existing page/AX checks, browser-failure expectations and product runtime unchanged. No dependency, fixed-port fallback or new gate skip.

## Other status

GM05's independent canonical84/84 on both trees and20isolated1440cold-load passes support “not reproduced”, not closure of the earlier cold-anchor failure. Our diagnostic/all-sample negative remains separate from the unchanged canonical gate. No runtime scroll fix warranted by current evidence.

Hostedcd52c8erun46266536883 still in progress at check; diagnostic0d1010crun46267280208 pending. No overall green claimed or PR153 promotion. Independent review requested of this audit plumbing; native iOS remains open. Evidence-register recommendations/questions remain for their owners; no confidence/approximation policy chosen here.
