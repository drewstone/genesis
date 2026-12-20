# What if the worst first attempt has the best descendants?

**Proposed comparison for idea 11.** An early loss can be informative. The experiment asks whether investing further in some early losers produces a better final choice at the same deadline and cost. It also asks whether the director can predict which losses deserve the investment.

## Why start here?

The existing [navigation demonstration](../../../docs/lab.md) supplies a useful calibration. A signal has both a source and a frame of reference. Changing either alone can lose. Changing both can win. On one common synthetic harbor exam, the local search retained a student at 362/576 correct turns. The wide search reached 576/576. The [menu of changes](../../../lab/compass.mjs) favors the answer in the harbor. This demonstrates the interaction, with no estimate of discovery ability on new problems.

An optimization archive or a list of candidate mutations by itself would contribute little. [Existing work on profile search](../prior-art.md) already covers multiple ways to explore. The more interesting claim is that history can predict **when** to depart from the incumbent, before the next environment is revealed.

## Stage 1 · Can we measure a delayed win?

Build paired, resettable tasks with hidden tests. On half the tasks two changes work independently. On the rest neither helps alone. Examples include switching an input representation and its reader together, or changing the coordinate source and reference frame. Shuffle identifiers, action order and which pair interacts. Give the authoring agent no family label. Include a trivial one-step winner and a no-information case. Hold out whole mechanisms for evaluation.

Choose a fixed number of proposal slots and an execution allowance before seeing outcomes. Each slot includes generation, checks and any summaries the next proposal sees. Charge failed and duplicate attempts. Compare each strategy on the same starting profile and task blocks, with identical access and separate workspaces.

| Strategy | Where it spends a slot |
|---|---|
| Local | One change to the current best. A lower score loses the branch. |
| Wide | A coordinated change to multiple profile fields, drawing from the same allowed components. |
| Restarts | Independent new starts with no shared history. |
| Random continuation | Preserve a fixed fraction of losing branches and sample among them randomly. |
| Informed continuation | Give the same number of continuation slots to branches selected using only failures and behavior seen so far. Freeze the selection rule before testing. |

A profile may vary instructions, decomposition, roles, context and tool choice within an unchanging authorized set. A bigger change never buys new account permissions, more total spending or access to the exam. A different string with identical behavior counts as the same behavior for diversity reporting.

## Stage 2 · Will it work on actual work?

Use public, resettable engineering tasks where a clean harness can run the same tests. Hold back repositories, dates and task families. Cross the amount of information available to the worker with the amount of feedback available to the proposer. In the sparse condition hide intermediate grades. Never replace a missing grade with a negative label. Keep the final independent exam identical within each comparison.

Record each candidate's parent, profile revision, changed fields, observations available at selection, action sequence, development grade, cost and elapsed time. Select **one** final profile by the development rule before opening any exam. If no candidate is ready, return the starting profile. Score final success at the deadline and plot time to first useful result. Include startup, retries, judge time and selection overhead.

## Disentangle exploration from judgment

The main comparison is informed versus random continuation on held-out families. Both get the same opportunity to fund a loser. Local, wide and restarts identify whether any benefit comes from continuation, breadth or extra attempts. Separately audit an equal random sample of discarded branches from each arm with a fixed continuation budget, blinded to the original choice. Those outcomes may estimate missed opportunities. Never feed them back into the deciding run.

- If random continuation beats local but informed does not beat random, exploration helped and the director's judgment remains unproven.
- If wide changes win only when the menu contains the answer, keep the simulator as calibration and reject the real-work claim.
- If a longer run wins but misses the deadline, report the tradeoff. A user who needed the result today still lost.
- If the best policy depends on feedback availability, offer a choice by setting. No single policy earns a permanent default.

Use the task family as the independent unit for uncertainty. Size the deciding study from noise in a disjoint pilot. Freeze the useful improvement, budget and missing-run policy before the first deciding run. A creative follow-up needs blinded comparisons and review time on fresh briefs, separate from the engineering outcome.
