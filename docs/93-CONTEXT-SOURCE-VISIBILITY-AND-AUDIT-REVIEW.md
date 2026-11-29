# Engineering wave: contextual bibliography and conservative browser diagnostic

## Review and coordination

Read MAX2 audits7255064982 and7255093800 including the correction, brand status7254802203, then checked comments during work: GM05 verification7256330763 and evidence-register round57256390233. Posted narrow paragraph/context-source ownership before edits7256246876 and mid-wave findings7256359857. No edits to shared header, brand, spoiler controls, homepage design, source records/reliability or competing immersion surfaces.

MAX2 independently accepted the three disclosure preconditions of docs/92, but **did not accept the overall gate**. That distinction remains. A/B spoiler-control placement and old-home audit migration are not silently decided here.

Verified GM05's control correction in actual CI-mode DOM: spoilerControl exists with5links, but isVisible=false initially, ancestor film-evidence-appendix.open=false. It becomes actionable after native appendix opening. Neither “no control exists anywhere” nor “visible immediately” is accurate. Query-level/header control design remains owner scope. Do not merge an older homepage merely because it satisfies obsolete selectors.

## Product: separate contextual reading from scene proof

Article paragraphs previously hid external contextual bibliography inside closed “Сцена и источники”. Actual old text was “Контекст, не экранное доказательство:”, while the legacy assertion searched a different label. Thus this was both a product visibility concern and wording drift, not solely a hidden-link finding.

Now ArticleContextSources renders a small visible bibliography line **outside** the scene-proof disclosure: “Контекстный источник, не экранная опора:”, actual registry label/publisher/URL. It deduplicates IDs, resolves only supplied production bibliography entries, omits missing entries and empty wrappers. No invented links/publishers, no data changes. Paragraph projection still happens before render; no source from a hidden paragraph is hoisted. Scene proof itself stays collapsed, preserving the reading surface.

The original reader keyboard-table/context-source assertions are unchanged by this wave. They now both pass, rather than weakening the source visibility expectation. Added render tests cover visible non-details markup, publisher/URL, duplicate/missing IDs and the placement outside proof details.

Executed against a fresh production build with app-shell env DMR_PREVIEW_CONTENT_ENABLED=true, DMR_SITE_INDEXING_ENABLED=true, DMR_SITE_URL=https://deepwaters.example.test:

-70script-off cases:7widths×5levels×no-JS/scripts-blocked. All contextual lines visible without disclosure input, resolve links, lie outside details, no global horizontal overflow. Lozier URL absent atNONE/MINOR/MAJOR, present atENDING/FULL. Ignored browser-audit/context-source/report.json.
-390px no-JS source screenshot directly viewed: visible label, title and ASC publisher below closed proof summary, wrapping inside reading measure.
-7widths targeted hydrated table ArrowRight and actual character image resource/varied-pixels/aspect-ratio checks passed (14targeted checks). Initial combined no-JS table experiment hit an ArrowRight timeout at390px; not counted as PASS or hidden by retry. Source visibility checks are the70script-off cases; keyboard/image targeted evidence is hydrated. Native no-JS table keyboard stability remains unproven.
-New canonical gate checks every rendered context-source line visible/resolved/outside details. Mutation audit now has6expected outcomes: baselineaccepted and5mutants rejected, including hiding contextual source via intercepted SSR CSS. Mutations must be applied and rejected for the intended reason.

## Full reader: exact mode and remaining failures

Full Chromium reader completed93cases against CI-mode production: **47PASS/46FAIL,exit1**. Both art checks, article keyboard table+context source, and both slow-navigation cases PASS. Report browser-audit/reader-context-fix/results.json; log/tmp/eng-reader-context-full.log. This is not a three-engine or native pass, nor an apples-to-apples failure delta versus the prior public-build run. The historical public-build44/49 explicitly did not transfer to CI.

Old spoiler-bar/header return/provenance/no-:has and other fixtures remain red; no massive selector deletion here. Need agreed contract and independent gate review, not known-noise acceptance.

## Canonical cold-anchor failure must not disappear from the report

First canonical run failed unchanged3px cold-anchor assertion at1440px: top205.03125 vs expected194. Preserved original report/tmp/eng-context-canonical-first-failure.json and log/tmp/eng-context-canonical-final.log. Mutation audit had completed all6expected outcomes before this failure.

A separately retained diagnostic repeat completed84cases/errors=[] at browser-audit/canonical-context-repeat/report.json, log/tmp/eng-context-canonical-repeat.log. **Repeat green does not close intermittent cold-anchor failure.** This wave claims70source-specific cases and a successful84case repeat, not a stable canonical gate. docs/82 already records a prior intermittent landing observation, but that is not proof the new product diff is uninvolved. No tolerance/timeout/assertion change and no speculative runtime scroll correction introduced. Needs isolated reproduction/baseline comparison; blocks merge-ready claim.

## Review of MAX2 4435d25: conservative hidden-interactive refinement

Inspected exact4435d25deadef930f638810b24a2ccf9feea73d9, not blindly cherry-picked. Its operational docs are adopted with precise entrypoint caveat (canonical audit accepts argv), and CDN limitation says “unless already installed”, not universally impossible.

Its blanket !matches(video,audio) exclusion could hide an actual aria-hidden control player. Our closed serialized diagnostic excludes **only** self aria-hidden=true, tabindex=-1 media with no controls/contenteditable. Other hidden links/buttons/programmatically focusable tabindex=-1 elements remain findings; self-hidden controls are included too. Explicitly include video[controls]/audio[controls] even without tabindex. First real-DOM negative caught omission of the no-tabindex audio candidate; fixed and reran all controls.

Live baseline0,6real-DOM negatives eachcount1: hidden link, self-hidden button, hidden divtabindex=-1, hidden videocontrols, hidden videotabindex0, hidden audiocontrols. Pure test covers decorative exemption and conservative cases. This diagnostic is not axe/native AT acceptance. Independent review requested for this refinement.

Full browser audit after refinement remains red:5checks, all legacy-home conditions including #lenses navigation; it no longer flags decorative video. Report browser-audit/context-browser/report.json, log/tmp/eng-context-browser.log. No homepage selector replacement/axe bypass.

## Final local gates and boundaries

Node24typecheck/lint;153infrastructure+181domain testsPASS; preview production buildPASS; diffcheckclean. No new dependency or tracked captures. Exact new-SHA hostedCI still required. No current native iOS closure, no borrowed nativePASS, no PR153 promotion. Reliability agent round5read, no recalculation/schema/rating change or integration on their behalf.
