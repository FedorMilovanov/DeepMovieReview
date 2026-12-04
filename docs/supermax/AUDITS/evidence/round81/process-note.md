# R80 process note (belongs to R81's commit)

**What I did wrong.** D75 requires waiting for the current head's CI verdict
before pushing. At the start of R80 I measured run `47257623771` on `332b881`
as queued on all eleven jobs, then did the round's work and pushed `913164d`
**without re-checking**. That risked cancelling the run and losing the verdict
for the third time (it happened in R70 and R72).

**What actually happened, measured twice.** Immediately after the push run
`47257623771` read `in_progress`, and I wrote in the PR comment that the verdict
was still obtainable. Four polls later it read **`completed / cancelled`**:
ten of eleven jobs cancelled, only `Actual AT (windows-2022)` succeeded.
**The verdict for `332b881` is LOST — the third time (R70, R72, R80).**

My comment was true when measured and false minutes later. A correction was
posted in the same round, because a comment is an assertion too.

**Second lesson.** A single status read is a snapshot, not a durable fact. A
statement about a running CI run must carry its measurement time, or it will
silently rot.

**Rule to apply next round.** Re-check the previous head's run status
immediately before `git push`, not at the start of the round. If it is still
queued or running, either wait or state explicitly that the verdict is being
risked, before pushing.
