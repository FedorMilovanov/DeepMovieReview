# DeepMovieReview — Agent Build Rules

> Purpose: stop future coding/design agents from simplifying away the product's core distinctions, collapsing whole-film analysis into a sin counter, or turning the project into an effect demo.

## 1. Product invariants

Any implementation agent must preserve:

- `Depiction ≠ Endorsement`;
- `Explanation ≠ Justification`;
- `Representation ≠ Prescription`;
- `Editorial ≠ Crowd`;
- `Moral Severity ≠ Film Quality`;
- `Popularity ≠ Biblical Authority`;
- the film is analyzed as story/people/relationships/ideas/craft before final normative synthesis;
- relationships, themes/messages and social models can be first-class structured data;
- scene-level evidence can support high-level verdicts;
- structured data survives presentation changes;
- accessibility and Lite mode retain all meaning.

If a schema/API/component proposal violates one of these, stop and redesign it.

## 2. Do not collapse the domain model for convenience

Forbidden shortcuts:

- one `moral_score` column for everything;
- one `worldview_score` column standing in for argued claims;
- one `relationship_score` or `family_score` replacing actual analysis;
- storing all analysis as one Markdown blob;
- storing plot, character, relationship and theme observations only as prose if the product needs to query/compare them later;
- attaching scene timestamps only to the abstract film when multiple editions can exist;
- overwriting old rubric meanings in place;
- storing community votes in the same field as editorial judgments;
- treating every morally significant event as a “sin” when virtues, omissions, pressures, consequences and repentance also exist;
- treating protagonist == role model;
- treating unpunished == endorsed;
- treating represented == prescribed.

## 3. Whole-film analysis rule

Before building a film page, identify which of these domains are materially relevant:

- STORY;
- PEOPLE / CHARACTERS;
- RELATIONSHIPS;
- FAMILY / PARENTS / YOUTH / AUTHORITY;
- THEMES / NARRATIVE QUESTIONS;
- NARRATIVE CLAIMS / WORLDVIEW;
- TEACHING SIGNALS / NARRATIVE PERMISSION;
- CRAFT / FORM;
- MORAL EVENTS / DECISIONS;
- BIBLICAL PRINCIPLES.

Not every film uses every module. But no agent may assume the moral-event branch is the entire product.

## 4. Relationship-analysis rule

Relationships are not just collections of sex/romance content warnings.

When central, model:

- trust/honesty;
- responsibility;
- commitment/fidelity where applicable;
- power/boundaries;
- sacrifice;
- conflict;
- repair/reconciliation;
- enabling/manipulation;
- relationship arc across scenes.

Keep descriptive observation separate from normative assessment.

## 5. Family / youth rule

Do not reduce parent/teen analysis to `appropriate for children`.

Potential structured concerns include:

- adult presence/responsibility;
- authority quality;
- parental modeling/hypocrisy;
- boundaries/discipline;
- peer pressure;
- rebellion vs healthy autonomy;
- maturation;
- risky behavior and consequences;
- adult role models;
- the film's picture of adulthood.

Avoid assuming youth independence is automatically rebellion or that adult authority is automatically legitimate.

## 6. Message / teaching rule

Do not infer `the film teaches X` from one line of dialogue.

Message claims can draw from:

- explicit lesson;
- recurring pattern;
- role model/cautionary model;
- reward/cost;
- normalization;
- admiration/romanticization;
- humor/ridicule;
- ending resolution;
- counterevidence.

`UNCHALLENGED ≠ ENDORSED` remains a mandatory caution.

## 7. Craft-as-evidence rule

Camera, music, editing, performance, production design, humor and genre can be evidence for sympathy/meaning/stance.

Do not separate `film craft` so completely from analysis that it cannot support interpretive claims.

At the same time:

- empathy ≠ endorsement;
- visual beauty ≠ moral approval;
- satire requires contextual reading.

## 8. Version methodology-affecting data

Version at least:

- rubrics;
- score dimensions;
- taxonomies;
- editorial reviews;
- major story/character/relationship interpretations when revised materially;
- moral events;
- narrative claims;
- teaching signals / narrative permissions where methodology changes;
- community questions/options;
- aggregation algorithms.

Historical data must remain interpretable under the rules that produced it.

## 9. Visual implementation rule

Before adding an effect, identify its semantic primitive:

- FRAME;
- LENS;
- FRACTURE;
- TRACE;
- FOG;
- CORE;
- LIGHT;
- FIELD only if the project formally adopts it across multiple semantic uses.

If no primitive applies, document why a new primitive is necessary instead of silently adding another visual language.

## 10. GPU rule

GPU is enhancement, not content ownership.

Meaningful text, navigation, ratings, evidence and conclusions stay available in semantic DOM.

Every signature GPU module needs:

- load boundary;
- dispose lifecycle;
- WebGL2 or Lite fallback;
- reduced-motion behavior;
- touch behavior;
- keyboard-accessible functional equivalent where interaction matters;
- performance measurement.

## 11. No decorative overengineering

Do not add a dependency because it is fashionable.

For every major library, state its unique responsibility.

Example allocation:

- Motion: DOM/layout/gesture animation;
- Three.js: GPU/3D;
- TSL: new shader/material systems;
- GSAP: only bounded timeline/path/Flip use cases that are genuinely better than native/Motion alternatives.

Avoid overlapping animation ownership for the same element.

## 12. Route and transition rule

The content object should usually carry the transition.

Example: selected film artwork grows/recomposes into the film hero.

Avoid unrelated transition overlays unless the transition expresses a project concept such as Film Dissection.

## 13. Performance rule

No `works on developer RTX` acceptance criterion.

Every signature feature must be tested on:

- mid/low Android;
- iOS Safari;
- desktop Safari;
- Firefox;
- forced WebGL2;
- Lite mode;
- reduced motion.

Measure frame time, input responsiveness and asset cost.

## 14. Accessibility rule

WCAG 2.2 AA is the baseline.

In particular:

- dragging must have a non-drag alternative;
- custom cursor must never remove accessible focus;
- reduced motion must disable large parallax/camera travel;
- moving content must not block reading;
- target sizes must be adequate;
- canvas-only controls require DOM equivalents;
- contrast must be tested in the actual dark palette;
- analytical distinctions cannot rely on color alone.

## 15. Editorial integrity rule

Do not automatically generate authoritative biblical verdicts from numeric rules.

AI/automation may assist:

- tagging;
- candidate plot/scene extraction;
- character/relationship candidate extraction;
- draft summaries;
- theme/question candidates;
- asset generation;
- consistency checks.

But published interpretive and normative conclusions require editorial review and explicit methodology version.

## 16. Community integrity rule

Never weight user contribution by agreement with editors.

Allowed trust signals concern behavior and contribution quality:

- verified account;
- accepted factual corrections;
- useful/well-reasoned contributions;
- anti-spam history;
- normal activity patterns.

Dissent is not abuse.

## 17. Privacy rule

Do not infer or expose sensitive personal traits from film ratings or dilemma answers.

Moral Mirror and recommendations describe observed site behavior only.

Never output `you are X% biblical` or equivalent spiritual/personality diagnosis.

## 18. Spoiler rule

Spoilers are structured data state, not only UI blur.

Any query/API/page composition must be able to filter:

- story summaries;
- plot beats;
- character arcs;
- relationship arcs;
- themes/claims;
- teaching signals;
- moral events;
- decisions;
- ending/worldview conclusions.

## 19. Evidence rule

A high-level editorial claim should eventually be traceable to structured evidence.

Depending on claim type, prefer chains such as:

```text
narrative claim → scene/ending/craft evidence
relationship claim → relationship events → scenes
teaching signal → recurring pattern / reward / framing / ending
moral claim → scene/event → evidence → principle
```

Avoid untraceable assertions embedded only in prose.

## 20. AI image rule

Generated art is a production asset, not a substitute for design.

For important images, consider:

- depth map;
- masks;
- crop-safe variants;
- dark text-safe variant;
- compression;
- metadata/provenance;
- mobile composition.

Do not animate every generated image the same way.

Do not present invented AI editorial artwork as an authentic movie still.

## 21. Homepage rule

The homepage must not open with a giant moral score or abstract Moral Core before establishing the film.

Preferred sequence starts with:

`FILM → STORY → PEOPLE → RELATIONSHIPS → IDEAS → MORAL WORLD → BIBLICAL LENS`.

The homepage must communicate that DeepMovieReview analyzes more than objectionable content.

See `11-HOMEPAGE-ARCHITECTURE.md`.

## 22. Design review checklist

Before merging a new surface:

- Is the hierarchy clear without motion?
- Is the analysis domain obvious: story, character, relationship, theme, craft, moral or biblical?
- Is red carrying meaning or merely style?
- Is the section calmer than the previous signature moment when appropriate?
- Can a user skip interaction and still understand it?
- Is typography readable at 200% zoom?
- Does touch have an intentional layout?
- Does the effect map to the visual grammar?
- Is there a measured cost budget?

## 23. Schema review checklist

Before merging a migration:

- Does it preserve editorial/community separation?
- Does it allow versions?
- Is identity stable and title-independent?
- Does it support film editions where timestamps matter?
- Can a claim point to evidence?
- Can relationship/theme/message data be queried if the feature needs it?
- Can a community suggestion exist without overwriting editorial truth?
- Does deletion/privacy behavior remain possible?
- Are aggregates separable from raw events?

## 24. Rating review checklist

Before publishing a numeric aggregate:

- Is sample size sufficient?
- Is confidence state shown?
- Is it raw or weighted?
- Can unusual voting distort it?
- Is the aggregation version recorded?
- Are editorial numbers being accidentally averaged with audience numbers?
- Is the precision justified?
- Would prose/category be more honest than a number?

## 25. Documentation rule

Large architectural decisions should update the relevant `/docs` file in the same PR.

If implementation intentionally diverges from these foundations, document:

- what changed;
- why;
- what evidence justified it;
- migration impact;
- version/date.

Do not let code become the only documentation of product philosophy.

## 26. Owner directive: continuous visual craft and real delivery

Adopted from the owner's development instructions of 2026-12-02 and the MOVIE SUPER MAX SOLO W9–W13 acceptance work. Applies to every current and future agent, not just a single conversation or branch.

### 26.0. Original intent and design trajectory — owner directive 2026-12-09

Apply the shared [Visual Loop, PRODUCT INTENT FIRST](https://github.com/FedorMilovanov/AuditRepo/blob/main/references/VISUAL_LOOP_PROTOCOL.md) to visible product work proportionately; see [AuditRepo #700](https://github.com/FedorMilovanov/AuditRepo/pull/700) for the corresponding policy change. The owner directive is effective for this work even while the common policy PR is under review.

- Before a substantial visual or experience change, open the original owner-approved references and current brief, not merely the last agent's screenshot. Establish the intended cinematic editorial journey, focal hierarchy, substantive insight and what is deliberately adapted or rejected. Reuse the governed artwork library with provenance; no literal AI mockup copying or unverified film-frame claims.
- First deliver a coherent real scene/chapter and its entry → exploration → evidence → return, before reproducing a visual language across the whole site. Preserve proven evidence, spoiler, rights, accessibility, performance and renderer contracts. Do not equate generic SVG medallions, dashboards, boxes, decorative effects or polished empty templates with the owner's cinematic vision. Carefully craft meaningful signs and assets at actual size, both themes and interaction states where applicable.
- For each substantial iteration compare original intent/reference, actual previous product and exact candidate screenshots. Record direction (toward / stalled / away / unknown) separately from technical and artistic acceptance. A strong authored adaptation can be better than its reference. Do not renew a bad baseline or call a visually off-target candidate ready because CI is green.
- The current MAX/integrator is accountable for the whole experience and names the existing design owner and independent visual reviewer in the canonical PR. Role allocations in historical examples are not current appointments. If drift is demonstrated, stop spreading that visual package, correct the root design/architecture and re-review the real scene; independent unrelated fixes can continue. Acknowledge and resolve handoff in the existing lane. No extra permanent gate service, competing implementation, blanket freeze, or duplicate scorecard.
- On integration, re-open the exact real reader journey and owner-reported screens, compare to original intent, and show owner the actual candidate, not an isolated fixture or a favorable mobile crop. Follow §§26.1–26.6 and existing approval boundaries; no extra owner round-trip for every small improvement.

### 26.1. Product outcome, not activity

- Build a distinctive cinematic editorial research experience: visual excellence, intellectual depth, original and interesting analysis, and a coherent reader journey. The website itself is the deliverable. A working interface is the floor, not the artistic goal.
- Prefer one genuinely excellent scene or chapter, integrated end to end, to another collection of shallow laboratories, generic cards, repetitive diagrams or placeholder text. A visual instrument must help the reader discover something that ordinary prose alone would not reveal. Keep meaningful prose and accessible alternatives.
- Develop the existing film evidence and editorial corpus rather than inventing unsupported facts. Connect observations, filmmaking craft, character knowledge, moral and biblical reasoning, alternative readings and limits of evidence. Do not equate more labels, boxes or effects with intelligence.
- Each productive wave should lead to a reviewable product improvement, an integrated fix, or a specific reproducible blocker with an owner and next action. Counts of commits, comments, checks, screenshots and report pages are not quality metrics. A branch, patch, green local run or READY preview is not a shipped release.
- Prefer a short feedback loop: inspect the actual page, make a purposeful improvement, compare before/after, run relevant checks, accept or revise, integrate, show the result. Do not repeatedly rediscover a known defect or audit an audit indefinitely. Stop when the scoped objective is actually accepted; then move to the next valuable improvement.

#### 26.1.1. The film determines the form; the reader determines the presentation — owner directive 2026-12-09

CAUSTICS is an authored, illustrated film journal informed by Scripture, not a compulsory detective game, moral inventory, or public view of the research database. The owner wants one compelling or genuinely acceptable complete analysis of The Truman Show before extending the approach to other films; the pilot is a quality reference, not a mandatory template. The current reader experience is not accepted merely because its engineering works. Keep the existing successful homepage direction, fix its known defects, and allow substantial rethinking of internal pages where the experience is weak.

- Choose editorial depth and shape from what the particular film actually offers. A straightforward film can receive a concise, thoughtful, beautifully composed review with a clear judgment. A film with rich narrative structure, ambiguous knowledge, complex characters or consequential choices can warrant a longer illustrated essay and optional close readings. Do not invent mysteries, inflate complexity, force every film through every lens/module, require a minimum number of questions, or pad a clear argument to justify a technical instrument. Seriousness is not length; a simple film can still convey powerful models of conduct.
- Invite the reader in before examining the film: establish what kind of film it is, who matters, the situation and a compelling reason to keep reading. Tell the story in connected, substantive, accessible paragraphs; use imagery with genuine editorial purpose, meaningful captions and deliberate composition. Choose the most revealing scenes, not an exhaustive catalogue. The reader should understand and enjoy the article without operating a single control. A question, diagram, switch, close-up or comparison earns its place only if it reveals something worth discovering. Use chronology when it illuminates the film, thematic structure when it better serves the argument. Counterfactual choices must be clearly distinguished from actual events and used only when they help reflect on a consequential decision.
- Distinguish the screen's attractive image of a hero from the character's actual conduct, and both from what the film invites us to admire. For example, an apparently impressive action hero may be courageous or competent in danger while treating a wife, girlfriend, children, friends or the weak selfishly; or the film may itself expose this contradiction. Investigate how framing, editing, music, humor, rewards, consequences and counterexamples shape admiration. Do not presume endorsement from depiction, invent an off-screen family life, infer a filmmaker's private motives, or automatically condemn a genre. Evaluate genuine virtues fairly as well as moral failures; consider fidelity, responsibility, self-control, sacrificial service, repentance and repair where the film supports discussion. See [Project Charter §3](00-PROJECT-CHARTER.md) and [Rating & Analysis Methodology §§2–6](03-RATING-METHODOLOGY.md).
- Write with Christian humility, not moral superiority over characters, filmmakers or audiences. The reviewer and reader are fallen people who also need repentance and God's forgiveness in Christ. Matthew 7:1–5 and Romans 2:1–4 call for self-examination rather than hypocritical judgment; Romans 3:23–26 places human sin and justification by grace in Christ at the center; Galatians 6:1–2 calls for gentleness and watchfulness over oneself. These principles do not abolish moral discernment, excuse harm, equate all wrongdoing or erase accountability. Name sin and virtue clearly while avoiding contempt, self-righteousness, speculative judgments of a person's heart or a formulaic call to repentance attached to every paragraph. Distinguish biblical teaching in context, interpretation of the film, and editorial application to ourselves. Do not make a fictional character or plot an automatic allegory of God, Christ or salvation.
- Keep the evidence model, qualifications, spoiler consent, source identity, rights, accessibility and research accuracy intact. Express necessary uncertainty naturally in the prose; make detailed methodology, technical verification, measurements and competing hypotheses available at the appropriate depth, not the default voice of the journal. Do not make reading contingent on answering questions or completing a mode. A concise review may contain no signature interactive at all. A more complex essay should integrate only the instruments that advance its specific argument.
- Judge the real pilot as a reader: can a newcomer say what the film is about, why it is interesting, what the author wants us to notice, and what the discussion means for our own lives? Does the writing, media and rhythm make the next paragraph inviting? Compare actual desktop and mobile scenes to the intended art direction and owner feedback, not merely the previous screen. A positive editorial and visual direction verdict is separate from the necessary technical gates. First improve the whole reading experience; do not mechanically scale it until the owner has evaluated the first complete film.

### 26.2. Tests protect invariants, not yesterday's appearance

- Keep functional, security, accessibility, data/evidence, rights, spoiler, performance and publication invariants intact. Existing exact-head release gates remain mandatory; never bypass or weaken them to obtain a green result.
- Distinguish invariant assertions from mutable visual baselines. Typography, composition, spacing, image crops, ornament, colors within the design language, radius, hover and motion can be deliberately improved. Do not treat an old screenshot, CSS value or previous passing design as a veto on improvement.
- For intentional visual evolution, state the purpose, show comparable before/after screenshots, and update the applicable baseline only after the new result is accepted. Protect the owner-approved intent and interaction behavior, not incidental implementation details. Do not silently regress the approved design or update baselines simply to hide a bug.
- During design iteration, prefer fast targeted checks and local headless review; run the full required gate on the exact candidate at the integration/release boundary. Do not add a new gate for every aesthetic choice or trigger expensive duplicate CI/preview builds for every sketch. Classify real release blockers, infrastructure limitations, and optional follow-ups separately.

### 26.3. Visual acceptance is actual visual examination

- Maintain coverage of the real route inventory: home, catalog, article, methodology, making, research instruments, and applicable secondary routes. Keep public, draft/preview and labs distinct. Review complete pages in viewport-sized segments where full-page images hide detail.
- Capture representative desktop, tablet and mobile widths, including narrow 320px and breakpoint boundaries when relevant. Exercise real pointer hover/leave/press, keyboard focus, touch-sized layout, scrolling and horizontal track navigation, open/closed menus and dialogs, animation/crossfade before/during/after, reduced motion and applicable load/error/fallback/spoiler states. Use DPR/zoom and browser combinations relevant to the defect; do not claim emulated zoom or Chromium as native Safari/device evidence.
- Inspect actual screenshots, not merely their existence, file count, DOM rectangles, computed styles, axe or green CI. Review composition, hierarchy, rhythm, readable type, secondary labels, contrast, line length, spacing, alignment, image crop, negative space, edge continuity, radii, clipping, focus rings, shadows and transient artifacts. Use native-size crops and magnification for one-pixel defects. Review interaction quality as motion, not only settled frames.
- Judge the visual craft candidly (strong / adequate / weak / unacceptable) with concrete observations and actionable improvements. Separate aesthetic judgment, reproducible bugs and untested states. Preserve strong decisions; change weak ones. For a meaningful change require actual before/after visuals and a reviewer independent of the author.
- Keep original screenshots and a compact manifest in a durable accessible artifact, identifying exact SHA/build flags, route, state, viewport, DPR/zoom, engine and verdict. Mark NOT REVIEWED / NOT RUN explicitly. Do not claim to have personally reviewed all images based on a montage or another agent's report. Never make an ephemeral /tmp or session URL the sole evidence of acceptance. The final reviewer should inspect the actual key screenshots and all owner-reported defects; delegate broad coverage with explicit attribution.
- Run browsers headlessly and use an isolated worktree/server where possible. Do not take over the owner's visible browser, mouse or desktop for routine testing. Use local production builds for frequent iteration and a single appropriate Preview for shared acceptance; expose an exact-SHA working review address. Do not present a stale Preview as the latest candidate.

### 26.4. Owner observations must survive integration

- Record owner feedback with stable identity, exact wording/intent, screenshot or reproducer, applicable build, responsible implementer and disposition. Repeated feedback raises priority. Link to the existing issue/ledger rather than creating duplicate bureaucratic artifacts.
- Explicitly protect approved choices across merges. A change to an approved owner decision requires an explicit design decision, not an accidental conflict resolution. A found defect remains open until the product fix and comparable visual evidence are accepted; a reduced fixture, agent assertion, or different SHA is not closure.
- Current historical examples (not permanent CSS prescriptions): unwanted thin colored lower-edge leak in the film cover reel, especially on hover at fractional DPR; draft film status “В разработке” belongs in the lower-right caption slot, with title/year at left, not duplicated in left metadata or presented as a false CTA; focus contour must remain fully visible; narrow card geometry and next/previous navigation must not clip or stall. Track their actual disposition in the active integration record. Preserve cinematic cover imagery, smooth intentional motion, clean rounded corners and honest published/draft semantics while fixing them.

### 26.5. Reuse the visual library thoughtfully

- Discover existing art and source packs before drawing more. Inspect the DMR-art-pool-v1 inventory/contact sheets and full-size originals (PR #158 while art-library/ is not present in the integration tree). Read its CATALOG, INTEGRATION and PROVENANCE rules. Revalidate historical reuse claims against current code and assets.
- Prioritize the restrained optical engravings (corner-seal-arc, corner-bracket, corner-caustic-web, quiet header lens), cinematic section plates, selective film grain/halation and meaningful icons/dividers. Use coherent shared primitives, not ornamental clutter pasted on every rectangle. Consider chapter entrances, methodology, evidence features and quiet negative space; do not overwrite approved branding or decorate cinematic card edges indiscriminately.
- Use the library actively through small actual-page visual experiments, not just an inventory. Compare mobile and desktop, readability, focal point, hit testing, forced colors, motion and cost. Choose the better design and integrate only the selected assets. Keep source masters, derivative provenance and the canonical registry; do not bulk copy the pack, publish uncleared material, or pass generated art off as a film frame. If rights remain unverified, use an authorized internal prototype or a documented independently authored alternative.
- Design standards are living documents. A coherent, more beautiful solution can supersede an earlier style after review; never preserve an inferior appearance solely because it is already tested.

### 26.6. One integration line, differentiated roles

- MOVIE SUPER MAX SOLO coordinates product priorities and final acceptance. Maintain one canonical integration candidate and one integration owner. Other agents deliver scoped changes or independent reviews through that owner; do not create competing release trunks, duplicate fixes, or merge unrelated experimental work wholesale.
- Assign according to demonstrated strengths rather than report volume. Current role allocation (revisable with evidence): IRIS integration and delivery; GM-02 art direction and product visual authoring; ENG reader and interaction engineering; REGE evidence/editorial depth; VERNIER targeted hard technical/reader investigations; OCTANT adversarial audit and regression gaps; GAUGE independent exact-SHA engineering verification; SEXTANT independent visual and user-journey acceptance; BRAND/art-library owner provenance and selected asset integration with GM-02.
- The integrator acknowledges a finding as accepted, rejected with evidence, deferred, or duplicate, and preserves useful work and authorship. Do not ask every agent to repeat the same broad review. Acknowledge assignments with a concrete deliverable or blocker, not plan-only status updates. Preserve independence between implementation and final review.
- Keep releases small enough to finish. Once the chosen scope passes its applicable gates and visual acceptance, deliver the integrated candidate and pursue release under existing approval rules; do not keep expanding scope while the release is pending. Maintain a visible distinction between candidate, accepted, merged, deployed and live-verified. Preserve current public/preview separation and owner authorization boundaries.
