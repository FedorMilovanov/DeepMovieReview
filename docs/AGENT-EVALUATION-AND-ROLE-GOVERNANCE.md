# Agent Evaluation and Role Governance

Status: proposed DMR-specific evaluation reference, not a standalone Arena prompt or admission policy. The single [Arena Core §2](https://github.com/FedorMilovanov/AuditRepo/blob/main/references/ARENA_CORE_PROMPT.md#2-функция-этой-миссии) defines global role-fit admission, probation, integrity gates and retirement; AuditRepo #630 is integrated; the core now governs Arena admission. This document supplies only local diagnostic dimensions, examples and historical observations. Current owner-authorized MAX/SOLO and project authority remain controlling; nothing here grants new writers, delegation or external actions.

## 1. Core correction: a first-round report is not a performance verdict

A candidate's initial audit measures only the abilities exercised by that task. It can reveal research discipline, reasoning, evidence handling and communication. It cannot reliably establish sustained implementation ability, debugging under pressure, ownership, collaboration, recovery from mistakes, delivery speed or production reliability.

Therefore distinguish four things in every assessment:

1. **Observed capability** — directly demonstrated in a bounded task.
2. **Claimed capability** — asserted by the agent but not independently demonstrated.
3. **Untested capability** — not exercised yet; never score it as failure or success.
4. **Longitudinal performance** — demonstrated across multiple real work cycles and exact shipped outcomes.

A polished report is evidence of reporting skill, not proof of implementation skill. A large diff or many commits is evidence of activity, not proof of value. Green CI is evidence only for the exact tested SHA and covered checks.

## 2. Evaluate through real delivery

One representative, useful backlog task can establish provisional fit for a demonstrated lane. Observe the complete loop appropriate to the assignment: understand → investigate → implement or audit → verify → revise when contradicted → hand off. Prefer comparable difficulty and disclose differences.

Do not require a separate audition, multiple work cycles, repeated pushes or a fixed number of trials for admission. Any justified probation is bounded by the universal core; subsequent ordinary delivery refines confidence without creating a second selection process. Untested critical capabilities remain N/E and narrow the assignment. Preserve dated observations, not permanent model rankings.

## 3. Evidence rules

Every material assessment must identify:

- agent identity and role being assessed;
- task and acceptance criteria;
- exact base SHA and tested head SHA;
- files, commits, PRs and reproducible commands;
- checks actually run and their outcomes;
- defects found, missed or introduced;
- independent reviewer and disagreements;
- limitations, unavailable environments and untested claims;
- what was authored by the agent versus inherited, copied, merged or supplied by others.

Attribute outcomes conservatively. Do not credit an agent with all work present on a branch merely because the agent reported from that branch. Shared Git author metadata is not agent identity. Use session/branch provenance, exact base/head and merge-base, first-parent/cherry-pick ancestry where applicable, diffs, PR links, timestamps and corroborating evidence. Where attribution is uncertain, mark it unknown.

Distinguish product defects, test/assertion defects, infrastructure failures, stale evidence, design disagreement and unresolved claims. Receipt/artifact upload success is not a native browser or assistive-technology test PASS. Queued, cancelled, skipped and not reached are not PASS. Disclose changed thresholds, timeouts, retries, skips, selectors, regexes and expected counts when they affect acceptance. A narrowed check is not equivalent to the original contract; retain the actual denominator and applicable route × browser × viewport × state × entry-path coverage. Keep the outcomes of separately required gates visible, even when an early failure prevents execution.

## 4. Evaluation dimensions

Score only dimensions exercised by evidence. Use N/E (not evaluated) instead of inventing a number.

| Dimension | What counts as evidence |
|---|---|
| Problem framing | Correctly identifies user goal, scope, constraints and acceptance criteria |
| Technical depth | Accurate code/data/architecture reasoning, not jargon volume |
| Evidence integrity | Exact SHAs, reproducible tests, honest uncertainty, no fabricated PASS |
| Implementation quality | Correct, minimal, maintainable changes; no regressions or needless abstractions |
| Debugging and recovery | Finds root cause, tests hypotheses, corrects own mistakes and verifies the fix |
| Integration skill | Resolves conflicts, preserves valuable behavior, understands dependency/order constraints |
| QA and risk detection | Finds consequential defects and verifies user-visible behavior across relevant modes |
| Product judgment | Improves the actual user outcome; rejects attractive but unnecessary features |
| Collaboration and handoff | Clear ownership, useful reviews, responds to evidence, avoids duplicate work |
| Delivery reliability | Completes scoped work predictably, communicates blockers early, leaves clean reproducible state |
| Resource efficiency | Uses tools, time, CI and context proportionately; avoids repeated low-value audits |
| Documentation | Maintains concise, accurate, discoverable decision records and operational instructions |

Do not let a high score in one dimension conceal a critical failure in another. Evidence integrity, security, user-data safety and release correctness are hard gates, not qualities that can be averaged away.

## 5. Provisional scores and confidence

For DMR-specific diagnostics only, use a 0–5 scale per evaluated dimension. These scores are not an admission score; do not convert or average them into the core's 0–10 role-fit assessment:

- 0: failed or materially misleading evidence;
- 1: weak, mostly unsupported or repeatedly incorrect;
- 2: partial, needs close supervision;
- 3: competent, reliable within a defined scope;
- 4: strong, independently delivers high-quality outcomes;
- 5: exceptional, repeatedly demonstrates the capability under demanding conditions.

For every score record confidence: low / medium / high, plus the evidence sample size. A local aggregate is optional; if used, show its dimension profile and confidence. The separate admission decision follows the universal core. Do not publish decimal precision that the evidence cannot support. Keep first-round rankings explicitly provisional.

A candidate with insufficient implementation evidence may be an excellent auditor and still be **not yet evaluated** as an implementer. Do not infer general weakness from role mismatch.

## 6. Role assignment is not a popularity contest

Assign work by demonstrated specialization, current capacity and task fit. The labels below describe temporary DMR responsibilities, not additional Arena mission functions, permanent ranks or permissions. The same agent can take another assignment under the unchanged core.

- **Lead implementer / integrator:** owns one integration trunk and scoped delivery plan; only role authorized to resolve product-code conflicts on that trunk.
- **Architecture reviewer:** reviews proposals and trade-offs; does not create competing implementations unless explicitly commissioned.
- **Independent engineering auditor:** checks exact SHAs, contracts, regressions, CI and reproducibility; must not certify own work.
- **Visual / UX QA:** validates real user journeys, responsive states, accessibility and visual evidence.
- **Product author / domain specialist:** owns domain insight and content quality; contributes proposals or scoped changes through the lead.
- **Specialist investigator:** called for bounded difficult questions (security, performance, browser, evidence, media, etc.).
- **Reserve / paused:** retained with provenance and prior work intact; no active changes until assigned.

One person may cover multiple responsibilities only within the assigned authority. Never call self-review independent. Obtain independent acceptance when required by risk or project authority; in MAX SOLO do not invent another agent or witness, and identify any outstanding independent-review requirement.

## 7. Operating rules for multi-agent work

1. One canonical task brief, one owner, one acceptance contract and one integration trunk per product objective.
2. Parallel agents receive bounded, non-overlapping work or explicitly independent reviews.
3. Reviewers report findings with exact SHA, reproduction, expected/actual result, severity and recommendation.
4. The lead acknowledges each finding as accepted, rejected with evidence, deferred or duplicate. No silent disappearance.
5. Do not ask every agent to repeat the same broad audit. Share the evidence ledger and assign complementary checks.
6. Preserve useful branches, commits and reports until their value and provenance are captured. Pause is not deletion.
7. A branch is not a delivery. A PR is not acceptance. A local pass is not production proof.
8. Re-evaluate roles when evidence changes; do not protect an earlier favourite from contrary results.

## 8. Representative task examples (not required trials)

Choose one useful task appropriate to the actual role and backlog:

- Implementation: fix a real defect or deliver a scoped feature; observe code quality, tests, debugging and handoff.
- Independent review: verify an exact SHA and identify consequential defects, false positives and coverage gaps without editing the reviewed change.
- Integration: when such work actually exists, resolve interacting changes in an isolated worktree; preserve behavior, validate exact-head evidence and avoid experimenting on production or main.

These are alternative methods, not a sequential exam or permission grant. Follow the single core for any probation and assess additional capabilities during ordinary work.

## 9. Historical DeepMovieReview role hypotheses — not a current roster

These observations reflect historical reports and branch evidence, not current assignments, accepted scores or live session telemetry. The owner's latest explicit assignment and the current coordination record ([issue #152](https://github.com/FedorMilovanov/DeepMovieReview/issues/152), [integration PR #160](https://github.com/FedorMilovanov/DeepMovieReview/pull/160)) control operational authority. The historical OCTANT integration hypothesis does not grant writer authority; the later W13 assignment recorded in the review of #159 designated IRIS sole integrator and OCTANT adversarial auditor, subject to subsequent owner decisions. Do not treat either dated assignment as perpetual. Reassess using fresh attributed evidence before assigning work.

- **OCTANT:** provisional integration lead candidate. Strong evidence in merge analysis, route/contract investigation, mutation testing and explicit limitations. Still needs sustained implementation and release ownership demonstrated.
- **GAUGE:** independent engineering auditor. Strong evidence in exact-SHA rechecks, attribution, reproducibility and honest limits. Implementation ability remains untested by the candidate report.
- **IRIS:** visual / integration QA. Strong evidence in rendered-contrast measurement and visual regression investigation. Separate own work from inherited branch contents; test repeatability on a fresh task.
- **SEXTANT:** UX / cross-mode QA and architecture reviewer. Strong breadth of visual evidence and scenario analysis. Validate findings on exact current heads and avoid treating proposed architecture as shipped behavior.
- **GM-02:** product/domain author for brand, homepage, cover reel, DIVE and Scene Study. Preserve authorship and domain knowledge; integrate only through the single lead-owned trunk.
- **VERNIER:** specialist investigator for hidden technical defects, routes, browser behavior and performance. Strong read-only diagnosis; implementation and sustained delivery remain untested.

These are not permanent ranks. If subsequent delivery evidence contradicts them, update the role. Apply the core's current early-selection and evidence-preserving retirement rules; do not infer general weakness solely from an untested capability.

## 10. Decision record template

For each agent maintain a compact record:

- Identity / branch / current SHA:
- Current role and scope:
- Evaluated tasks and dates:
- Demonstrated strengths (with links and exact SHAs):
- Weaknesses / defects / recovery evidence:
- Untested dimensions:
- Dimension scores (0–5) and confidence:
- Attribution caveats:
- Next useful assignment (if justified) / acceptance criteria:
- Role-fit admission decision under core §2 / actual session status:
- Reviewer and date:

## 11. Anti-patterns

Never: rank by report length, confidence of tone, number of commits, branch size, number of agents coordinated, or a single green CI run. Never infer that a branch's full diff belongs to its current reporter. Never give an untested agent a definitive 9.8/10 implementation rating. Never force a permanent winner before observing real work. Never let multiple agents independently rewrite the same product area. Never delete useful history just to make the branch list look clean.

The objective is not to find the agent who writes the best audition. It is to build a dependable bench of specialists whose demonstrated performance matches the work they are assigned.

## 12. High-information work and early feedback

Use a real DMR task that naturally exposes several relevant abilities: an integration conflict, user-visible defect, exact-head PR review or rendered visual regression. Compare like with like and note differences in difficulty, inherited work, tools, browser access and context.

At natural transitions (reconnaissance, first material finding or implementation, handoff), give the shortest useful evidence and update the decision if contradicted. Combine checkpoints in one report if sufficient; never require pushes merely to observe activity. Strong early signals, narrow specialist fit, unknown capabilities, repeated low yield and integrity concerns are interpreted under core §2, not a second selection policy. Prefer ordinary delivery and independent verification of consequential uncertainties over artificial tests, duplicate broad audits and long dossiers.

The evaluation must improve the product while revealing capability. If an activity does neither, do not run it.
