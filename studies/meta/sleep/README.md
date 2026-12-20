# Did two sleep notes help on the next tasks?

**Undecided.** With the notes, 13 of 42 attempts passed. Without them, 10 of 42 passed. A difference of three attempts is compatible with both harm and a useful benefit. These are recovered November records, not a new training run.

| Comparison | With notes | Without notes | Difference | Task bootstrap 95% interval | Two-sided exact p |
|---|---:|---:|---:|---:|---:|
| Primary attempt score, run B | 13/42 | 10/42 | +7.14 pp | −4.76 to +21.43 pp | 0.4375 |
| Sensitivity, run A against the same control | 11/42 | 10/42 | +2.38 pp | −9.52 to +14.29 pp | 1.0000 |

Each column represents 14 tasks with three attempts apiece. Four tasks improved in B, eight tied at zero and two got worse. Considering just the first assigned attempt gives **4/14 in each group**, on different tasks. At least one attempt succeeded on six tasks in B and four without notes. The exact paired p for that measure is 0.50. A sign flip of whole task differences gives p = 0.53125 on the primary count.

## What happened

1. A sleep cycle used earlier work to produce two pages. We checked the saved input of each counted worker. Both pages appear verbatim in **42/42** graded B inputs and **0/42** control inputs. Counting retries and other spawns gives 126/130 treatment and 0/86 control. Two ungraded retry nodes carried a small text difference. Delivery does not tell us whether the agent read, believed or used the pages.
2. The comparison plan (private source) chose the completed treatment B before grading the control, after seeing B. The earlier treatment A was incomplete then. The archived census (private source) and recovered final grades show that A later finished. Its result is a sensitivity check. Sharing the control prevents treating the two comparisons as independent replications.
3. The historical treatment and control used the same nominal model and harness. The elapsed time, worker time and task text differed. Their order also differed. The earlier manuscript (private source) reported the same inconclusive result. The selection caveat (private source) matters even if the arithmetic is right.
4. The upstream sleep cycle passed a raw check and failed the calibration requirement. The subsequent checker change (private source) refused unsupported claims in those materials. The workers received historical pages. This cannot be read as a test of a newer validated lesson or an automatic background learner.

## Source record and reproduction

The local aggregate files retain assigned attempt labels and pass/fail only. The reference was the final per-task check on each tagged release. The original vectors (private source) agree for B and C. The original analysis (private source) is on a closed, unmerged proposal (private source). The control review (private source) alone only displayed a partial table.

| Archive under the run store | Final tag | Final release commit |
|---|---|---|
| rehearsed-futures-heldout-20261113b | rc9 | `fa1b3e310929a6d601995106e8b0b24359e34ddb` |
| rehearsed-futures-heldout-control-20261113a | rc6 | `91fe5d7d48286b6c27d7e86ad5168047aca6dc34` |
| rehearsed-futures-heldout-20261113a | rc7 | `0b37d3ad513073211245fc698d56e4e0fdc6dd0d` |
| sleep-cycle-20261113d | rc10 | `2ce5c5533f27c0117868511332113d826c338fad` |

The notes were forked from an earlier checkpoint, `64bcc896b54a7bf58d4a95244810eb8279c8b26e`. Reproduction from [primary grades](attempts.csv) and [sensitivity grades](sensitivity-13a-attempts.csv) verifies the comparative statistics. Separately verifying delivery requires the original execution records.

From the Genesis root run `python3 -B studies/meta/sleep/analyze.py | diff - studies/meta/sleep/results.json`. The [analysis](analyze.py) checks both hashes and all 42 labels in each table. It conditions on the number of successes in each task's six attempts, then enumerates the exact null by convolution. It resamples whole tasks 10,000 times with seed 20261113 for the interval. [Results](results.json) include secondary checks.

## What would justify a claim?

Use fresh repository families and block randomization by difficulty before outcomes arrive. Keep the worker model, individual time limits, total budget and judging rules fixed. Include no notes, a cost-matched factual log and notes with a checked counterexample. Log exposure and behavior separately. Price the creation and subsequent use of the notes. Estimate power using the number of independent tasks. Count failures and zero-pass tasks. Publish a null result if a useful benefit is ruled out.
