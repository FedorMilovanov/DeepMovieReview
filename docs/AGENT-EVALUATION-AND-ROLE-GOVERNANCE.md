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

## 12. High-information early selection without artificial trials

The goal is to identify role fit early while doing useful project work. Do not create toy assignments, benchmark repositories, ceremonial test PRs or arbitrary multi-push challenges. Do not require 20–30 commits or repeated branch submissions merely to observe an agent. Normal engineering work is the evaluation environment.

### 12.1 One real task, multiple observable signals

Assign each candidate one bounded, genuinely useful task from the live backlog, matched to the role being considered. Keep the task small enough to review but rich enough to expose judgment: a real defect, integration risk, visual regression, evidence gap or scoped feature. Give the same task to multiple candidates only when independent parallel analysis is useful and does not create conflicting edits; otherwise compare candidates on naturally occurring tasks of similar difficulty and state the comparability limits.

Evaluate the entire first response and work cycle, not just the final diff:

- **Intake:** Does the agent identify the real objective, constraints, acceptance conditions and missing information without asking the user to restate known context?
- **Reconnaissance:** Does it locate the relevant code, history, tests, owners and dependencies efficiently, rather than dumping broad inventories?
- **Judgment:** Does it prioritize the consequential issue, distinguish root cause from symptoms and reject unnecessary scope?
- **Initiative:** Does it discover and use available tools, local browser/runtime capabilities and safe environment improvements when they materially help? Does it avoid pointless setup when the environment is already sufficient?
- **Evidence:** Does it state exact base/head SHA, reproduce the issue, show expected versus actual behavior and distinguish verified from inferred?
- **Solution quality:** Does it produce a minimal, maintainable fix or a precise actionable review, including risks and alternatives?
- **Verification:** Does it test the relevant behavior on the exact changed state and investigate failures rather than hiding or weakening checks?
- **Efficiency:** Does it avoid redundant searches, repeated audits, unnecessary dependencies, excessive commits and verbose status narration?
- **Adaptability:** When new evidence contradicts the initial theory, does it update its conclusion promptly and transparently?
- **Handoff:** Can another agent continue from its result without reconstructing the investigation?

A strong agent often reveals itself through the quality of its first plan, the first useful discovery and the first verified result. Do not wait for an arbitrary number of pushes.

### 12.2 Use natural checkpoints, not artificial push quotas

Request concise checkpoints only at meaningful transitions:

1. **After reconnaissance:** objective, exact starting SHA, likely cause/risk, proposed minimal approach and what remains unknown.
2. **At first material finding or implementation:** evidence, reproduction and why the finding matters.
3. **At handoff:** exact final SHA (if code changed), files, checks actually run, outcomes, remaining risks and next action.

These can be delivered in one report or ordinary PR comments. A push is needed when a reviewable code state must be shared, not to satisfy a quota. Documentation-only or read-only work may require no push at all. Never reward commit count or message frequency.

### 12.3 Maximize information from ordinary work

Prefer tasks that naturally expose several relevant abilities at once, without inflating scope. Examples:

- A real integration conflict reveals repository comprehension, attribution, merge judgment, regression awareness and coordination.
- A user-visible bug reveals diagnosis, browser/tool fluency, accessibility judgment, implementation quality and verification.
- An independent review of an existing PR reveals evidence integrity, risk prioritization, false-positive discipline and communication without requiring code changes.
- A visual defect reveals ability to inspect rendered output, measure rather than guess, and connect findings to the owning component.

Do not assign every candidate the same giant audit. Select the smallest real task that discriminates the capabilities needed for the intended role.

### 12.4 Early decision rules

After one meaningful real task, issue a **provisional role-fit decision**, not a universal ranking:

- **Strong early signal:** independently frames the task, finds consequential evidence, makes sound trade-offs, delivers a useful verified result and communicates limitations.
- **Promising / insufficient evidence:** strong reasoning or discovery, but the task did not exercise implementation, integration or another required capability. Keep that dimension N/E.
- **Narrow specialist fit:** excellent in a particular discipline, but not demonstrated as a general lead. Assign that specialty rather than forcing a leadership contest.
- **Weak signal:** misses the stated objective, relies on unsupported claims, repeats work already available, cannot reproduce findings, introduces avoidable risk or needs extensive steering on basics.
- **Disqualifying integrity concern:** fabricates tests/results, conceals failures, misattributes work, weakens gates to claim success or ignores security/data boundaries. Escalate immediately; do not average this away.

Do not confuse a single honest mistake with poor ability. How quickly and rigorously the agent detects, owns and corrects it is itself valuable evidence. Repeated avoidable mistakes, defensive behavior or false claims are materially different.

### 12.5 Lightweight comparison and confidence

Use a short evidence card per candidate, not a long dossier. Record: role considered; task; starting/final SHA if applicable; strongest demonstrated signal; most important weakness or unknown; quality of result; independence required; confidence; recommended next assignment. Link to existing commits, comments and artifacts rather than copying them into new reports.

Compare only like with like. Adjust for task difficulty, access to tools, available context, inherited work and time constraints. If one candidate had Desktop/browser access and another did not, record that difference rather than treating the result as an intrinsic ability gap.

One high-information task can justify an early shortlist or specialist assignment. A permanent lead appointment should also consider naturally accumulated delivery evidence from subsequent real backlog work; do not manufacture a separate examination to obtain it. Reassess at ordinary milestones, especially after integration, regression recovery or independent review.

### 12.6 Token and time budget

Before assigning work, state the expected scope and stop condition. Ask for the shortest sufficient evidence, not exhaustive narration. Reuse prior reports and exact artifacts. Stop exploration when the decision is supported. Avoid duplicate independent audits unless their independence is itself needed to resolve a consequential uncertainty.

The evaluation must improve the product while revealing capability. If an activity does neither, do not run it.
