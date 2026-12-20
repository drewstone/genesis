# One deep run or four independent starts?

The same director can rationally choose both. **Name the deadline and the success criterion before choosing a team.** Here are two experiments that use actual optimization histories. One tries to predict which worker will improve most usefully. The other learns how many workers to start.

## Reproduce the study

The [experimental release](https://github.com/paradigmxyz/nanoclimb/releases/tag/experimental-runs-v1) provides the source tables. [NanoClimb](https://github.com/paradigmxyz/nanoclimb) is the upstream optimization harness. Use the release’s `unified/runs.csv`, `unified/nanoclimb_legs.csv` and `unified/evaluations.jsonl.gz`. The scripts check file digests. They never import a submission, use a transcript, or contact a service. Use a trusted local checkout, Python 3.10+, and [the lab dependencies](lab.md).

```sh
python3 -B studies/relay.py /path/to/unified /path/to/new-selector-output
python3 -B studies/party.py /path/to/unified /path/to/new-party-output
```

The scripts write profile JSON and replay data to new private directories. The first uses `genesis taste train`, with an objective machine result as the label, and sends unlabeled prefix pairs through `genesis taste predict` in a separate process. The second materializes the `party` planner, records recommendations, then evaluates it with reserved histories. It checks the planner against enumeration. Each study uses [the documented VLIW problem](https://github.com/anthropics/original_performance_takehome), where lower cycle counts win. All runs in a comparison can return the unchanged 147,734-cycle starter.

## What the director should do with 80 units

Study `04-v4-scaling-law-opus55` contains a clean comparison for a retrospective replay. Use 20 SS pools for practice, 12 SL pools for testing and eight W04 pools for a separate comparison with four collaborating workers. The selected pools use the same nominal model, effort and starter. A single relay has one active slot and may restart with the best code from earlier attempts. No independent pair or quartet exchanges code. The shared teams already did so in the archive.

Assign 80 units of the release’s historical model cost to the whole team. Compared with those units, actual spending here was zero. Each independent run gets the full time allowance and an equal share of cost. Keep the best verified result within both constraints. Under the two-hour condition, time starts at the beginning of each pool. The replay assumes simultaneous dispatch, no contention and no delay for choosing an artifact.

| Strategy | Two-hour mean cycles ↓ | ≤950 at two hours | No deadline, mean cycles ↓ | ≤950 with no deadline |
| --- | ---: | ---: | ---: | ---: |
| One relay | 946.9 | 33.3% | **909.6** | 91.7% |
| Two independent relays | **937.3** | 57.6% | 925.5 | 95.5% |
| Four independent relays | 937.5 | **74.5%** | 937.5 | 74.5% |
| Four sharing code | 947.5 | 37.5% | 947.5 | 37.5% |
| Four pilots, keep a random one | 950.1 | 25.0% | 928.6 | 83.3% |
| Four pilots, keep the early leader | 942.7 | 42.5% | 920.1 | **99.5%** |
| Four pilots, use the learned selector | 951.4 | 24.4% | 931.8 | 83.0% |
| Four pilots, use hindsight | 933.8 | 74.5% | 910.3 | 100.0% |

The last row is unavailable to a real director. The pilot protocol spends ten on each of four, then 40 more on one. It keeps all earlier results. The clock waits for the last pilot to cross its cap, then adds the selected trajectory’s elapsed time from its last eligible checkpoint. A late pilot leaves only the results ready by the deadline. Ties receive equal weight. We cannot know exactly how a worker would react to a changed budget, pause or handoff.

The 66 pairs and 495 quartets reuse **12** histories. In the two-hour replay only three individual histories hit the target on an allowance of 20. Exactly 369 of the 495 quartets contain at least one. This describes a finite portfolio, with no independence claim for its combinations. The shared teams are eight other recorded pools. Their differences cannot identify a causal effect of communication.

## The selector failed

[The selector](../studies/relay.py) had eight numeric measurements. It saw quality now and halfway through the pilot, their scaled difference, capped counts of total and valid checks, proportions valid and improving, and the share of the pilot since the last best. It learned to rank the outcome at 50 cost units from 186 directional comparisons on the 20 practice runs. Four ties were omitted.

The selector beat the early leader in 90 quartets, tied 74 and lost 331 by mean cycles in the no-deadline replay. It cost 11.67 extra cycles on average. Leaving any one test history out still favored the leader. The apparent 99.5% success rate for the leader is also fragile. One history ended at exactly 950 in 120 groups. A target of 949 reduces the rate to 75.3%. That sensitivity was discovered after the registered comparison.

The score and time columns also answer different questions. On the 12 test histories, finite sampling without replacement makes two independent runs look safer than one long run for the 950 target. A lower expected cycle count points the other way. On a new task the best rule may differ.

## What happens on a different harness?

[The party planner](../studies/party.py) uses the empirical learning curves of the 20 SS pools. For a fixed width it estimates the fraction of distinct subsets that hit the target and the average best score. With 80 units and two hours it picked four for the target, correctly. With no deadline it picked one for average performance, also correctly. Those two policy ideas grew out of the previous comparison. They are retrospective.

A separate check used all 32 continuous solo runs in study `exp_c505e5c7b463e2b9767233de`, split by v1 and v2, with a total of 16 units and a 1,000-cycle target. The new planner also had to choose under a 30-minute constraint. It estimated a **98.4%** success rate from a two-worker split. The actual rates were **0%** and **12.5%**. All 15 successful pairs in v2 contained a single qualifying run. Without the clock it chose one, achieving 87.5% in each group. A reasonable ranking can coexist with unreliable absolute probabilities.

The release’s ScoreBench `wall_seconds` for this cohort includes about 150 days before agent start. Its first checkpoints disagree with the corresponding UTC records. Use evaluation timestamp minus `started_at` for those runs. The raw run records identify this timestamp as `agent_started_at`. Check the adjustment stays essentially constant within each run. The NanoClimb start column instead records the first evaluation in these pools. Use its native elapsed field. A clock definition is part of the evaluation.

The two campaigns share a task but differ in time, harness and instructions. Replaying prefixes leaves coordination, selection cost and the effects of specifying a different deadline unobserved. It cannot show whether a provider, swarm size or prompt is best for another problem. Use new, appropriately matched trials before relying on a numerical forecast.
