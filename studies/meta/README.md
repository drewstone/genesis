# Genesis · 15 ways to test an agent that learns from work

**Work as usual. At the end of a task the agent can propose a lesson, show where it came from and test whether it helped later.** A character can show the evidence. Time spent, pleasing prose and tool calls earn no skill credit by themselves.

These are research ideas and local analyses. No Genesis play was saved or launched in hosted Disco. The three ideas drafted for the thread were **revision storage** (4 and 15), **sleep** (1) and **SQL memory** (6). The other ideas expand the research program. The numbers below are for reference, not a mandatory sequence.

| Decision | First choice | Why |
|---|---|---|
| What can we learn cheaply? | 6 · [SQL retrieval](retrieval/README.md) | Fixed public questions. No provider key, private traces or model calls needed. |
| What might support a paper? | 2 → 8 · [Evidence binding](binding/README.md) and [selective correction](repair/README.md) | A reproducible failure and a test of whether it changes real actions after another rewrite. |
| How do we escape local optima? | 11 · [Profile experiments](search/README.md) | Give initially losing approaches room to produce descendants. |
| How do we move work off a personal machine? | 4 → 15 · [Storage and restore](storage/hosted.md) | Measure hosted growth and prove a restore before removing anything. |

[Prior research and competing methods](prior-art.md) · [AgentProfile and normal work](../../docs/work.md) · [Earlier Genesis experiments](../../docs/lab.md)

## 1. Which notes actually help tomorrow?

*Dreaming · Archive* · [Details](sleep/README.md)

Give a fresh agent two lessons from past failures. Give its twin the same task with no notes. Can the first agent avoid a mistake its twin repeats?

13 of 42 attempts passed with notes and 10 of 42 without. At the first attempt both passed 4 of 14. The difference is inconclusive.

**Next test**  On fresh repositories, compare full notes, a short factual log and no notes. Randomize the notes before the first run and charge for writing and reading them.

## 2. Can the right citation teach the wrong lesson?

*Memory · Diagnostic* · [Details](binding/README.md)

A failed attempt and a successful retry both appear in the record. Can a summary credit the wrong attempt while quoting the record exactly?

The checker accepted all 10 swapped results in joined sentences. Splitting them into two sentences caught all 10. These are paired examples from one archive.

**Next test**  Keep the citations fixed. Randomize which attempt gets credit and see whether a new agent takes a worse action. Score the action independently.

## 3. Can an agent recognize your corrections?

*Feedback · Audit* · [Details](feedback/README.md)

You redirect an agent mid-task without pressing Stop. What would it miss if stopping were its main feedback signal?

Interruptions identified 11 of 272 model-labelled corrections across 868 replies. The judge could see the signal, so this is a weak label.

**Next test**  Blind human reviewers to stop flags. Compare uniform sampling, stop flags and text signals at the same review budget. Silence stays unknown.

## 4. Where does each new version cost space?

*Storage · Audit* · [Details](storage/README.md)

Separate copies of source files from new artifacts, traces, binaries and caches as a project grows.

Across 36 local plays and 115 revisions, 150.21 MB of source references represented 41.36 MB of distinct source. Hosted usage remains unmeasured.

**Next test**  Record new bytes after every save, build and fork. Reconcile logical sizes with stored and compressed objects. Preserve a separate count for unresolved files.

## 5. When should one agent become four?

*Search · Replay* · [Details](../../docs/fieldwork.md)

At equal cost, should the director buy one long attempt, four independent starts or a team sharing code?

In a two-hour replay, four independent starts met the target in 74.5% of combinations versus 33.3% for one. With no deadline one relay had a better mean. Only 12 histories underpin the independent comparison.

**Next test**  Repeat on new tasks. Include startup, coordination and selection time. Score deadline success and final quality separately.

## 6. Can SQL find the evidence using only your words?

*Memory · Synthetic checks passed* · [Details](retrieval/README.md)

Index user text alone or both sides of each session in SQLite. Keep original sources available in both cases.

Prepared a 470-question retrieval comparison on LongMemEval-S. Only tiny synthetic checks have run. No answer generation is needed.

**Next test**  Measure all required sessions in the top five, input bytes and misses by question type. An assistant-only decision is the obvious failure case.

## 7. Did it forget, or did it ignore what it found?

*Memory · Proposal* · [Details](prior-art.md)

Give an agent the same job with no memory, ordinary search, the correct source placed directly in context, or an irrelevant note of the same size.

A retrieved document can be present and still have no effect. An underwriting evidence packet with one missing fact is a useful controlled example.

**Next test**  Record availability, retrieval, delivery and correct use separately. If giving the right fact directly does not help, improve the reader or task before buying a new index.

## 8. Can a correction survive two handoffs?

*Memory · Protocol* · [Details](repair/README.md)

One team changes a rule for a single queue. A second agent rewrites the skill. A third must use the new rule there and keep the old rule everywhere else.

This is the strongest paper candidate. A simple current-rules table could beat both writers. That would be a useful result.

**Next test**  Compare the table, deletion, ordinary rewriting and a correction linked to its affected actions. Require a correct change, an unchanged neighbor and no relapse after the rewrite.

## 9. Which failures are worth dreaming about?

*Dreaming · Proposal* · [Details](prior-art.md)

Spend one idle minute on replaying a failure, inventing an example that separates two explanations, or trying another real task.

A vivid counterexample is useful only if it changes the decision on a later case. Count generation and validation costs.

**Next test**  Use a resettable simulator. Score future correct choices per unit of cost against replay and no rehearsal. Reject invented observations that the simulator cannot reproduce.

## 10. How many reuses pay for a memory?

*Memory · Proposal* · [Details](prior-art.md)

Compare a short note, a searchable log, a compacted skill and starting from scratch. Track reads as well as writes.

Small prompts can conceal large indexing, rehearsal and correction costs. Repeated compression can erase an exception.

**Next test**  Measure cumulative cost to equal quality at 1, 3, 10 and 30 reuses. Introduce a rule change midway. Report when the saving disappears or never arrives.

## 11. Can a big jump beat small improvements?

*Search · Proposal* · [Details](search/README.md)

Let one team tune a prompt, another change the entire workflow, and a third preserve different promising approaches even if they lose the first round.

A change can lose today and lead to a better descendant. This is the direct test of the local-minimum hypothesis.

**Next test**  Use the same budget and starting information. Keep some initially weak branches, then compare descendants on unseen task families. Score time to a useful result as well as final quality.

## 12. Can Genesis learn to be a better teacher?

*Teaching · Proposal* · [Details](prior-art.md)

Freeze yesterday’s teacher. Give it and today’s teacher the same unfamiliar students, tools, hidden tasks and compute.

Easier students or more hints can look like progress. Compare against giving each student the same evidence directly.

**Next test**  Cross teachers with fresh students and swap domains. Require students to improve unaided after the teacher leaves. A better teacher should transfer to another cohort.

## 13. Can it learn your taste and save your time?

*Feedback · Proposal* · [Details](prior-art.md)

Use real decisions about which direction to take in a campaign, design or cut of a video. Keep discarded and unseen options distinct.

Predicting the version you happened to see is easy. Producing a draft you would ship with fewer edits is the useful test.

**Next test**  Mix familiar and surprising directions. Blind the source and randomize order. Measure final blind preference, review minutes, revision count and diversity on new briefs.

## 14. Does a skill travel between harnesses?

*Teaching · Proposal* · [Details](prior-art.md)

Teach a procedure in one harness and try it in a clean Codex, Claude Code or OpenCode session through Braid.

A skill file can arrive correctly yet never be opened. Prompt materialization alone establishes only packaging.

**Next test**  Cross the harness and model where possible. Check file delivery, discovery, use and outcome. Repeat with the procedure already visible to separate discovery from execution.

## 15. What can we rebuild instead of storing?

*Storage · Proposal* · [Details](storage/hosted.md)

Run the same revision history with full snapshots, reused content and source plus rebuild instructions. Include a large input, a repeated build, a binary update and a fork.

Build caches and deliverables have different recovery costs. A small archive that cannot restore the work is a failure.

**Next test**  Twice restore into fresh environments. Compare required outputs, retained bytes, recovery time and total cost. Keep originals until independent restores succeed.

## How the questions fit together

First ask whether the system has the evidence. Next ask whether it attributed it correctly, whether the right worker received it and whether the next decision changed. Only then ask whether that decision paid for the work. Each question can fail independently.

For normal tasks, a stated fact or a directive can take effect immediately within its scope. New strategies can be explored immediately in isolation. Keep uncertain learning claims provisional. Reserve a fresh comparison for changing a default or claiming transfer. A failed idea stays available to other branches where it may be useful.

A play needs an owner, permitted inputs, a baseline, a scoring rule, a time and spend limit, a way to keep unknowns visible and an artifact someone else can inspect. A planned experiment is not a recorded result. A retrospective result may suggest a test. Only prospective evidence in the target setting justifies delegating more work.
