# Interruption flags missed 261 of 272 model-labelled corrections

An agent that reviewed only replies following a recorded interruption would have caught **11 of 272 corrections (4.0%)** in this local audit. It would have reviewed 32 replies. Selecting 32 uniformly at random would catch 10.0 corrections in expectation. Even perfect selection at that budget could cover only 11.8%.

For Genesis, keep explicit stops as control signals. Sample unflagged replies when looking for feedback. Leave an unobserved reaction unknown. This study measures agreement with a historical model judge in one operator's Claude Code sessions. It cannot establish dissatisfaction, acceptance, or the value of an agent action.

## What was counted

Each observation is a retained user turn, including turns without an interruption. An explicit harness interruption marker sets a flag on the next counted turn. A stop followed by no such turn has no observation here. Multiple markers can produce one flag. A missing flag tells us only that this indicator was absent.

| Recorded interruption | Labelled correction | Other label | Total | Correction rate |
|---|---:|---:|---:|---:|
| Yes | 11 | 21 | 32 | 34.4% |
| No | 261 | 575 | 836 | 31.2% |
| All | 272 | 596 | 868 | 31.3% |

The judge counted rejection, redirection, criticism, a repeated request, or a reminder about an unmet rule in response to prior agent work. New tasks, ordinary questions and assent fell outside that definition.

**Incorporation bias.** The documented judge prompt included the interruption cue itself alongside up to 700 characters of prior agent context and 1,500 of the user turn. A judge could use the feature being evaluated to form the target. The table cannot estimate performance against independent human labels. It also cannot tell us what the judge would have said with that cue hidden.

## Sensitivity to selection

The frozen 30-day window ran from 2026-11-20 02:43 UTC inclusive to 2026-12-20 02:43 UTC exclusive. It contained 1,089 canonical turns with 868 model judgements on 24 UTC dates. The last judged turn fell on December 18. Historical adjudication reused earlier judgements and processed a limited number of batches. Unprocessed and unsuccessful judgements could fall back to a lexical rule that itself used interruptions. We excluded those 221 fallback labels. Coverage changed substantially across the split.

| Sample | Sessions | Judged turns | Excluded fallback | Flags | Hits / labelled corrections | Recall |
|---|---:|---:|---:|---:|---:|---:|
| Full window | 67 | 868 | 221 | 32 | 11 / 272 | 4.04% |
| First 23 days | 42 | 582 | 61 | 20 | 7 / 167 | 4.19% |
| Last 7 days | 25 | 286 | 160 | 12 | 4 / 105 | 3.81% |
| Stricter authorship screen | 40 | 746 | — | 27 | 10 / 242 | 4.13% |
| Same screen allowing long requests | 41 | 756 | — | 27 | 10 / 248 | 4.03% |

Eight fallback turns had flags and 213 did not. Holding the 868 judgements fixed, every possible binary assignment to the fallback turns gives recall between **11 / (272 + 213) = 2.27%** and **(11 + 8) / (272 + 8) = 6.79%**. This bound leaves judge errors, excluded conversations and unrecorded stops unresolved.

**Why Claude Code only.** The historical analyst ran the Claude Code extractor on each host. Its file discovery step reads only the Claude Code projects directory. The Mac designation selects the source host. The independent feature index spans several harnesses, so the join restricts it to Claude Code. The original extractor screened machine events, commands and ambiguous long opening briefs.

**Why the denominators differ.** A canonical Mac label already records both the interruption flag and the judgement. All 868 therefore qualify for the primary comparison regardless of the separate feature index. The exact join by session and millisecond matched 861. The other seven belonged to sessions present in that index, but no retained feature row in the same session was even within one second of the label. The frozen records cannot tell us why the extractors diverged. We used no nearest-time substitutions. The seven enter neither the authorship checks nor the timing analysis.

The stricter feature screen also filtered child sessions, wrappers, suspected relays, templates, same-minute duplicates, uncertain sources and requests over 1,500 characters. Relaxing the final length rule restores ten turns. Neither screen can recover turns removed by the original extractor or verify authorship. Template detection considered repetitions across the audit window, so these filtered analyses are retrospective.

## Can a passive signal improve forecasts?

We split at 2026-12-13 02:43 UTC. No session appeared on both sides. We fitted a constant correction probability on earlier turns, then fitted a separate probability within each signal bucket on those same turns. We scored both on later turns using mean squared probability error (Brier score, lower is better). The original audit had already described both windows. This is a retrospective check with a temporal split.

| Signal | Earlier / later turns | Later sessions | Constant | Signal | Difference | Clustered SE of difference |
|---|---:|---:|---:|---:|---:|---:|
| Interruption, all judged | 582 / 286 | 25 | 0.23878 | 0.23905 | +0.00028 | 0.0003 |
| Time since agent event, timed subset | 504 / 207 | 12 | 0.25727 | 0.25024 | −0.00703 | 0.0035 |

In a private check on the same timed subset, using the interruption flag changed the constant score by less than 0.001. Timing merits a separate test. Of 746 turns passing the stricter screen, 711 had an indexed agent message or command since the previous indexed user turn. The clock starts at the latest such event's timestamp, potentially before work finished. It measures elapsed time at the next reply. It cannot predict whether anyone will reply.

| Elapsed time | Earlier corrections / turns | Later corrections / turns |
|---|---:|---:|
| Up to 1 minute | 44 / 134 | 27 / 49 |
| Over 1 through 5 minutes | 59 / 173 | 35 / 70 |
| Over 5 minutes | 50 / 197 | 25 / 88 |

The one- and five-minute cuts were fixed before inspecting the joint timing counts. The correction rate rose from 30.4% to 42.0% in this subset. The smaller later loss could reflect task mix, unfinished agent work, or changes in which turns received a judgement. The later data span just five active UTC dates.

As a post hoc check, we removed each session in turn, refitting both forecasts whenever an earlier session was removed. The direction of each difference held for every single-session omission. This checks sensitivity to one conversation. The overlapping omissions are dependent.

## How much variation is visible?

Only 13 sessions had any flags and nine had a hit. Treating every turn as independent would ignore conversation structure. The following standard errors use two alternative ways to group turns, each with turn-weighted point estimates.

| Quantity | Estimate | SE by 67 sessions | SE by 24 UTC dates |
|---|---:|---:|---:|
| Recall | 4.04% | 0.8 pp | 1.2 pp |
| Precision | 34.38% | 4.8 pp | 12.0 pp |
| Flagged minus unflagged correction rate | +3.15 pp | 5.3 pp | 11.6 pp |

The apparent enrichment is small relative to either estimate of variation. Both groupings can share one person's habits, tasks and work cycles. These are descriptive uncertainty checks. They do not account for judgement error or support population inference.

The private reducer sums the influence of each turn within its session or UTC date. For a proportion, each eligible turn contributes its indicator minus the pooled proportion, divided by the eligible count. For the rate difference we subtract the two influences. For paired forecast losses we use each loss difference minus the mean difference, divided by the later count, holding the earlier fit fixed. With `G` groups and group sums `s_g`, the standard error is `sqrt(G/(G−1) × sum_g s_g²)`. Only rounded standard errors leave the reducer.

## Reproduce

From the repository root with Python 3.10 or newer, run

```sh
python3 -B studies/meta/feedback/study.py
python3 -B studies/meta/feedback/check.py
```

[study.py](study.py) computes the tables, bounds and forecast comparisons from [counts.json](counts.json). Each `cells` array contains pairs of correction and other counts, first flagged then unflagged, or in increasing time buckets. The file contains pooled counts, rounded standard errors and two yes/no checks. With a rare cell, cross-products by session can reveal the other counts in a single conversation. The release excludes those matrices, per-session summaries, omission extrema and the sparse interruption table for the timed subset. [check.py](check.py) checks the release format and main results. Recreating the clustered estimates, timed flag comparison and omission checks requires the private inputs.

An authorized auditor with the frozen private feature audit can also rebuild the counts. Point `PRIVATE_AUDIT` to the directory containing `snapshot.sha256` and `cohorts.ndjson` with the sibling inventory at `../second-host/inventory.jsonl`. [aggregate.py](aggregate.py) checks both input digests, turn uniqueness and the disjoint split.

```sh
python3 -B studies/meta/feedback/aggregate.py "$PRIVATE_AUDIT" | cmp - studies/meta/feedback/counts.json
```

The labels, prompt and batch rules come from a private analyst whose source was checked at a fixed revision. The snapshot does not certify a judge version per turn. The local audit used Traces 4.0.14, index v6, with harness-sessions 1.0.30. Public reproduction starts at aggregates. It cannot independently recreate or validate private judgements. This analysis used no new model calls.

## A prospective test to register before collecting data

1. Freeze eligibility, the correction rubric, timing buckets and scoring code. Take the next 100 consecutive eligible sessions from the same setting, using the first 50 for rate fitting and the last 50 for scoring. Include long briefs and every eligible unflagged reply. Count sessions without a reply separately. Fix the stopping rule before labels are visible.
2. Have two independent authorized human reviewers judge redirection of the preceding agent action. Hide timestamps, interruption markers, predictions and historical judgements. Use a blinded third reviewer to resolve disagreements. Report agreement, unresolved cases and bounds with unresolved cases assigned both ways.
3. Report interruption recall and precision against the blinded labels. Compare each forecast with the earlier constant by paired Brier difference, cluster by session, and compare hits to uniform sampling at the same review count. Report missing timing separately. Keep operator-reported satisfaction as its own outcome if collected.
