> **Архив MOVIE.** Передача работы относится к прежнему кандидату. Его ветка, команда, приёмка и указания по выпуску не определяют текущую работу. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# Existing article continuation: independent verification

## Review scope

MAX2 comments7257697608/7257715221 reported no button at the article spoiler boundary. On ENG8232849 this is stale: `src/components/film-article/article-view.tsx` already renders `.articleReveal` with one native anchor to the next chapter at `nextHiddenLevel`. The same block exists at d3ba90c. No additional button, alternate spoiler engine or new storage mechanism was needed. Posted source correction7257774158 before touching shared code.

Read GM02 reviews7257586573/7257654486, registry7257666536, MAX2 correction7257665750/editorial reviews7257705875/7257715221, MAX1 brand reviews7257738602/7257766197 and GM05 updated map7257782764 in full. None authorizes replacing Observatory, a second video owner, global optional fonts, blanket confidence removal or merging another product branch. Confidence removal would conflict with MAX1's earlier alongside-not-instead registry decision; requested clarification rather than silently deleting that surface. GM02's EOF report concerns a merge seam: current ENG test source ends correctly and was not modified here.

## Supplemental audit, not a gate replacement

New `scripts/reader-continuation-audit.mjs` exercises the **existing** production UI:

- Seven viewports:320×568,390×844,430×932,768×1024,1280×800,1440×900,1920×1080.
- Both JavaScript enabled and disabled:14 independent contexts.
- Starts without a spoiler query; verifies exactly one rendered article section.
- At every boundary, requires exactly one real continuation link, same origin/canonical route, exact next query (`minor→major→ending→full`) and a chapter hash.
- The upcoming chapter's element must be **absent before consent**, then visibly rendered after an ordinary click with strictly more article sections. No forced click, URL assignment, CSS reveal or mocked navigation.
- Final consent has no remaining continuation prompt and renders the verdict.

Run against real SSR-candidate production3219 (same product source as8232849): **14/14 journeys PASS,56 actual consent-link transitions**, completed=true/errors=[]. Report `browser-audit/continuation-8232849/report.json`. Captured and inspected `no-js-390.png`: mobile no-JS page visibly has the continuation heading, early-events warning, actionable button and closed appendix below. This is a real Chromium capture, not native iOS/Safari/VoiceOver acceptance.

Negative response control changes actual first continuation href from `spoilers=minor` to `spoilers=full`, with applied mutation verified before counting: audit exits1 on exact expected-query assertion, before click. `browser-audit/continuation-negative/report.json`, temporary harness `/tmp/eng-continuation-negative.mjs`, log `/tmp/eng-continuation-negative.log`. Product source was not mutated. This demonstrates skipped-consent navigation does not quietly pass.

`node --check`, ESLint and oxlint for the new audit PASS under Node24; diff check PASS. Initial nested-npx lint invocation failed npm CLI usage, corrected to explicit installed binary paths; not treated as a code lint failure or a pass. No product/source-data/CSS changes, no dependencies, no generated captures committed. This audit is standalone and supplemental: existing canonical, full-reader, axe, native AT and native iOS gates remain unchanged. No promise of restoring prior scroll position, focus, first-frame anchor alignment or absence of every possible spoiler payload follows from these assertions.

Reproduce:

```sh
CHROME_BIN=/path/to/chromium \
CONTINUATION_AUDIT_DIR=browser-audit/reader-continuation \
node scripts/reader-continuation-audit.mjs http://127.0.0.1:3219
```
