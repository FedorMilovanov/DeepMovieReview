> **Архив MOVIE.** Сохраняем устройство исследования и проверенные приёмы. Состав команд, названия версий и назначение исполнителей устарели. Проверяй показ, статью и прежнее исследование отдельно. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# Unified reader: production triage after six-act integration

> Evidence storage update: `assets/previews/*` references below are historical capture locations, no longer tracked. New runs write to ignored `browser-audit/` and CI publishes `investigation-<exact SHA>` artifacts. See docs/81-TEAM-REVIEW-INTEGRATION.md.

Engineering follow-up to `f767ff7`; runtime, artwork and shared reader audit unchanged.

## Reproduction

Production build from the preceding integration, Node 24, Linux Chromium. Start with `next start --hostname 0.0.0.0 --port 3219`, then:

```sh
CHROME_BIN=/path/to/chromium node scripts/canonical-reader-audit.mjs http://127.0.0.1:3219
```

This **supplements**, not replaces, `reader-regression.mjs` or native AT gates. Default report is ignored `browser-audit/canonical-reader/report.json`; a retained executed report is `assets/previews/investigation/wave2-reader-report.json`. Failure exits nonzero and leaves an incomplete report with the assertion stack. No timeouts increased or assertions removed from the existing audit.

Executed after final script edit: **70 passing journeys** = seven viewports × five spoiler levels × no-JavaScript / scripts-blocked modes. Seven sizes: 320×568, 390×844, 430×932, 768×1024, 1280×800, 1440×900, 1920×1080. Script blocking was verified, not merely requested. Typecheck, lint and 64-file style contract also pass. No runtime changes since the preceding successful build/test run; no new native AT or full legacy-reader pass claimed.

Covered: general-journal promise and intro visible; homepage CTA goes to film selection without plot consent; actual film card opens safe first chapter; legacy `/article` redirects preserve all five consent levels and `#article-top`; increasing consent opens more article sections; dive link preserves consent; HTML/RSC evidence boundaries remain scoped; native appendix disclosure opens without scripts; comparison includes Havel after opening, with controls disabled without hydration; no horizontal overflow or page errors.

## Confirmed test drift, not absent content

| Existing audit expectation | Actual production behavior | Disposition |
| --- | --- | --- |
| `.articleSpoilerBar` must precede introduction | Unified reader has no such bar; progressive chapter opening is explained in the reading note. `/article` permanently redirects into it. | Obsolete selector/order contract; replacement UX still needs SUPER acceptance. |
| Havel must occur in `#truman-comparison.innerText()` immediately | Comparison is inside the initially closed native appendix. Opening its summary makes it visible and Havel is present on ENDING/FULL, absent on lower levels. | Reproduced visibility assumption; retain check after intentional disclosure. |
| Homepage `.heroCopy .lede` and old lenses/quick paths | General-journal Observatory uses `.observatoryPromise`, `.observatoryIntro`, and a `#films` selector. Both copy elements are visible at all seven widths. | Old homepage fixture; do not restore obsolete film-specific homepage merely to satisfy it. |
| First `.articleHeaderLinks a` returns to film card | It now enters DIVE. First breadcrumb also no longer encodes the former dossier return layout. | Old routing assumption; don't silently remove the intended return journey without product agreement. |

The new smoke runner does **not** establish that every failure in the full old runner is drift. In particular, focus behavior, sticky chapter navigation, headline line height and return-to-card UX remain separate reader acceptance concerns. Shared `reader-regression.mjs` is left untouched pending owner coordination; CI remains red.

## Native CI evidence (run 46216501707)

Fetched completed job/check annotations, not inferred from local Chromium:

- **Native iOS Safari: failed.** `Native target did not settle or remained occluded` at `ios-safari-audit.mjs:289`, through `waitForStableNativeTarget`. Independent XCUITest after driver failure was terminated (`SIGTERM`, `timedOut: true`). Historical artifact extraction unavailable; no historical cause/pass inferred. These annotations alone do not distinguish product occlusion from native automation/transport failure.
- **macOS Actual AT: failed.** `safari-voiceover: eight-minute scenario deadline at mobile VoiceOver web content selection`. It had loaded the article and was positioning the real AT cursor; no successful spoken-reader completion established. Queue-capacity notice is not evidence that it caused the scenario failure.
- **app-shell: failed.** Existing reader mismatches above remain part of triage, not blanket infrastructure classification.
- Windows Actual AT and Chromium/WebKit/Firefox contrast jobs succeeded on that upstream revision. Those passes are not certification of this integration revision.

No Linux-only native fix attempted, no deadline inflation, no claimed native PASS. Owner must inspect runner traces/screen recordings for the occluded target and AT cursor stall before classifying or changing native harness behavior.

## Kitchen dependency remains explicit

No newer ARCHITECT mapping was published at this check (`47a638b` remains its remote HEAD). GM-02's readable revision supplies the decisive tool gesture, defensive-barrier objection and source limits, but its third perspective is the control room. Coordinator requires the viewer of Weir's film as distinct from the viewer of the in-story show and Truman. Mapping/epistemic review must settle that before integration. No separate study/session engine, scene IDs, duplicated evidence records or invented consent ceiling added.
