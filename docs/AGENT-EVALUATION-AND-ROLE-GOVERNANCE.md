# Agent Evaluation and Role Governance

Status: proposed operating standard. Applies to Arena agents, long-running agents, reviewers and future candidate rounds.

## 1. Core correction: a first-round report is not a performance verdict

A candidate's initial audit measures only the abilities exercised by that task. It can reveal research discipline, reasoning, evidence handling and communication. It cannot reliably establish sustained implementation ability, debugging under pressure, ownership, collaboration, recovery from mistakes, delivery speed or production reliability.

Therefore distinguish four things in every assessment:

1. **Observed capability** — directly demonstrated in a bounded task.
2. **Claimed capability** — asserted by the agent but not independently demonstrated.
3. **Untested capability** — not exercised yet; never score it as failure or success.
4. **Longitudinal performance** — demonstrated across multiple real work cycles and exact shipped outcomes.

A polished report is evidence of reporting skill, not proof of implementation skill. A large diff or many commits is evidence of activity, not proof of value. Green CI is evidence only for the exact tested SHA and covered checks.

## 2. Two-stage evaluation, then continuous calibration

### Stage A — discovery / evidence audit

Use a bounded, comparable assignment. Evaluate problem framing, repository comprehension, source accuracy, reproducibility, uncertainty handling, prioritization and quality of handoff. Output a provisional profile, not a final rank.

### Stage B — real-work trial

Give shortlisted agents a real, scoped task representative of the intended role. Require the complete loop: understand → plan → implement or audit → test → diagnose failures → revise → hand off. Use the same task or tasks of comparable difficulty when comparing candidates.

Observe at least two meaningful work cycles before making a durable appointment where practical. One exceptional task can justify a provisional role, not an irreversible conclusion.

### Continuous calibration

Update the profile after each material delivery, regression, missed commitment, successful recovery or independent review. Preserve dated history; do not silently rewrite past assessments. Scores may rise or fall when new evidence changes the picture.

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

Attribute outcomes conservatively. Do not credit an agent with all work present on a branch merely because the agent reported from that branch. Use commit authorship, diffs, timestamps, review history and corroborating evidence. Where attribution is uncertain, mark it unknown.

Distinguish severity: product defect, test gap, infrastructure failure, stale evidence, design disagreement and documentation inconsistency are not interchangeable.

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

Use a 0–5 scale per evaluated dimension:

- 0: failed or materially misleading evidence;
- 1: weak, mostly unsupported or repeatedly incorrect;
- 2: partial, needs close supervision;
- 3: competent, reliable within a defined scope;
- 4: strong, independently delivers high-quality outcomes;
- 5: exceptional, repeatedly demonstrates the capability under demanding conditions.

For every score record confidence: low / medium / high, plus the evidence sample size. An overall score is optional and must never be shown without the dimension profile and confidence. Do not publish decimal precision that the evidence cannot support. Keep first-round rankings explicitly provisional.

A candidate with insufficient implementation evidence may be an excellent auditor and still be **not yet evaluated** as an implementer. Do not infer general weakness from role mismatch.

## 6. Role assignment is not a popularity contest

Assign work by demonstrated specialization, current capacity and task fit. Roles are scopes of responsibility, not status badges.

- **Lead implementer / integrator:** owns one integration trunk and scoped delivery plan; only role authorized to resolve product-code conflicts on that trunk.
- **Architecture reviewer:** reviews proposals and trade-offs; does not create competing implementations unless explicitly commissioned.
- **Independent engineering auditor:** checks exact SHAs, contracts, regressions, CI and reproducibility; must not certify own work.
- **Visual / UX QA:** validates real user journeys, responsive states, accessibility and visual evidence.
- **Product author / domain specialist:** owns domain insight and content quality; contributes proposals or scoped changes through the lead.
- **Specialist investigator:** called for bounded difficult questions (security, performance, browser, evidence, media, etc.).
- **Reserve / paused:** retained with provenance and prior work intact; no active changes until assigned.

One person may hold more than one role only where independence is not compromised. The implementer cannot be the sole final approver of their own change.

## 7. Operating rules for multi-agent work

1. One canonical task brief, one owner, one acceptance contract and one integration trunk per product objective.
2. Parallel agents receive bounded, non-overlapping work or explicitly independent reviews.
3. Reviewers report findings with exact SHA, reproduction, expected/actual result, severity and recommendation.
4. The lead acknowledges each finding as accepted, rejected with evidence, deferred or duplicate. No silent disappearance.
5. Do not ask every agent to repeat the same broad audit. Share the evidence ledger and assign complementary checks.
6. Preserve useful branches, commits and reports until their value and provenance are captured. Pause is not deletion.
7. A branch is not a delivery. A PR is not acceptance. A local pass is not production proof.
8. Re-evaluate roles when evidence changes; do not protect an earlier favourite from contrary results.

## 8. Suggested trial protocol

For shortlisted agents, use two complementary trials:

**Trial 1 — bounded implementation:** a real defect or small feature with clear acceptance criteria. Observe code quality, tests, debugging, scope discipline and clean handoff.

**Trial 2 — independent adversarial review:** give a different exact SHA and ask the agent to find material defects without changing code. Verify each finding and count false positives, missed critical defects and reproducibility.

For integration leads, add a third trial: integrate two small, intentionally interacting changes in an isolated worktree, preserve behavior, resolve conflicts and provide exact-head evidence. Never use production or main as an experiment.

Compare candidates on equivalent difficulty. If tasks differ, describe the difference; do not pretend scores are directly comparable.

## 9. Current DeepMovieReview role hypotheses — provisional

These assignments reflect available historical reports and branch evidence, not a completed longitudinal trial. They are working hypotheses to validate through real delivery.

- **OCTANT:** provisional integration lead candidate. Strong evidence in merge analysis, route/contract investigation, mutation testing and explicit limitations. Still needs sustained implementation and release ownership demonstrated.
- **GAUGE:** independent engineering auditor. Strong evidence in exact-SHA rechecks, attribution, reproducibility and honest limits. Implementation ability remains untested by the candidate report.
- **IRIS:** visual / integration QA. Strong evidence in rendered-contrast measurement and visual regression investigation. Separate own work from inherited branch contents; test repeatability on a fresh task.
- **SEXTANT:** UX / cross-mode QA and architecture reviewer. Strong breadth of visual evidence and scenario analysis. Validate findings on exact current heads and avoid treating proposed architecture as shipped behavior.
- **GM-02:** product/domain author for brand, homepage, cover reel, DIVE and Scene Study. Preserve authorship and domain knowledge; integrate only through the single lead-owned trunk.
- **VERNIER:** specialist investigator for hidden technical defects, routes, browser behavior and performance. Strong read-only diagnosis; implementation and sustained delivery remain untested.

These are not permanent ranks. If subsequent delivery evidence contradicts them, update the role. Do not close or delete an agent solely because its first-round report scored lower.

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
- Next trial / acceptance criteria:
- Role decision: continue / narrow / reserve / pause:
- Reviewer and date:

## 11. Anti-patterns

Never: rank by report length, confidence of tone, number of commits, branch size, number of agents coordinated, or a single green CI run. Never infer that a branch's full diff belongs to its current reporter. Never give an untested agent a definitive 9.8/10 implementation rating. Never force a permanent winner before observing real work. Never let multiple agents independently rewrite the same product area. Never delete useful history just to make the branch list look clean.

The objective is not to find the agent who writes the best audition. It is to build a dependable bench of specialists whose demonstrated performance matches the work they are assigned.
