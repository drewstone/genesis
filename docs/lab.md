# An on-demand laboratory

Use the game to decide what to try next. Use a separate instrument to decide what worked. The lab has five experiments. All run locally. None calls a language model, launches a paid tool, installs a profile or edits the active agent.

| Question | Command | What can change |
| --- | --- | --- |
| Can a failed search improve the next attempt? | `climb` | A materialized navigation skill and the first operator of a later search |
| Can a teacher learn which questions to ask? | `academy` | Eight fitted weights in a teacher profile |
| Can examples predict which alternative someone would choose? | `taste` | A feature-based preference model for one named context |
| Can a new strategy handle delayed feedback? | `season` | Six launch-policy parameters, with three proposal methods |
| How many attempts are worth starting? | `party` | Cost and time allocation from recorded learning curves |

## Bring your own profile

Use a current Node.js release with [built-in SQLite](https://nodejs.org/api/sqlite.html). The lab checks the four exact versions in [its private package manifest](../lab/package.json). If your registry grants access, install the lab dependencies under `lab/` on a development host with `npm install --prefix lab --ignore-scripts`. Alternatively set `GENESIS_PACKAGES` to the absolute path of an installed host package.json that can resolve the same versions. A matching local Traces installation under `~/.local/lib` is a fallback. The game and the preference audit work independently of these packages.

```sh
./genesis profile learner.profile.json
./genesis profile explorer.profile.json base.json
./genesis proof
```

[withGenesis](../lab/profile.mjs) parses a supported AgentProfile, appends instructions and mounts one inline skill with its sibling files. It preserves the original model, role, harness and tool configuration and enables resource error reporting. Check for conflicts in instructions before use. It refuses a duplicate Genesis skill. A profile may contain other resources supplied by its owner. Only load profiles from trusted sources.

`proof` checks that the launch plans for Codex, Claude Code and OpenCode contain the exact skill bytes, sibling files and instructions. It writes each plan under a new temporary directory and starts two independent CLI processes around a saved quest. A plan is one step before an actual model reading or following those instructions. Cross-host execution needs a host that supports those resources and a separately scoped save.

## Try a whole idea

A courier follows a map sign, a radio or a trail. Directions may be absolute, relative to the traveler or reversed. The sign is a decent first guess. In the harbor the better instrument needs a different decoder. A new instrument by itself can look disastrous. On the plain the instrument alone suffices.

```sh
./genesis climb --search local --terrain harbor --seed 713
./genesis climb --search wide --terrain harbor --seed 713
./genesis climb --search wide --view partial --feedback score --seed 727
./genesis climb --search wide --view none --feedback score --seed 739
./genesis climb --search local --terrain plain --seed 743
./genesis climb --search wide --feedback none --seed 2113
```

- `--view` controls the **actor**. It sees all readings, a sometimes hidden heading, or no readings.
- `--feedback` controls the **proposer**. Full gives the parent’s training observations and scores. Score gives only its average. None creates a set of unscored ideas and constructs no answer keys. The evaluator still needs a trusted reference whenever the system claims improvement.
- Local proposes a change to one coordinate from the incumbent. Wide uses AIDE with three initial drafts of whole builds. These are authored menus. One contains the solution. This experiment illustrates a barrier and the importance of the proposal space. It cannot establish which search policy usually wins.
- Each scored run allows four proposals. Six training and ten selection routes per candidate give 80 development cells with the starting policy. The candidate and baseline can consume another 80 cells on 40 reserved confirmation routes. Count confirmation time separately. A budget of zero dollars applies only to these deterministic in-process calls.
- The host requires the native comparison to pass and the lower endpoint of the lift interval to exceed 0.15. The minimum effect for planning is also 0.15. These are synthetic choices. On a hold, the student inherits the original policy. On success it gets the inline skill in a freshly constructed profile. Its executor stays the same. The exam uses 48 other routes with 12 turns each. A route is the unit of analysis.

| Example run | Starting correct turns | Student correct turns | Native decision | Confirmation lift interval in percentage points |
| --- | ---: | ---: | --- | --- |
| Harbor, local | 362/576 | 362/576 | Hold | No finalist |
| Harbor, wide | 362/576 | 576/576 | Accept in simulation | 33.3 to 41.2 |
| Partial view, wide | 361/576 | 483/576 | Accept in simulation | 15.4 to 22.5 |
| No view, wide | 147/576 | 147/576 | Hold | No finalist |
| Plain, local | 363/576 | 576/576 | Accept in simulation | 27.7 to 36.9 |

Only the first two rows share the same exam. Intervals are the runtime’s nominal 95% intervals on confirmation routes, separate from the student counts. These examples predate the addition of adaptive search. The original local and wide route draws are unchanged.

## Reuse a failure

```sh
./genesis climb --search adaptive --feedback score --seed 2053 > experience.json
./genesis climb --search adaptive --feedback score --seed 2063
id=$(node -p "require('./experience.json').requestId")
./genesis climb --search adaptive --feedback score --seed 2063 --memory "$id"
```

Adaptive starts local. It accepts one earlier compatible, closed search in the same private lab. The runtime verifies the receipt against the ledger. The host checks the separate student exam against all four partitions of that direct predecessor. An operator combining multiple prior studies must keep their other exam rosters separate too. The adapter reads counts and mean paired training deltas from the runtime’s version-specific summary. If at least three such deltas exist and none is positive, the first proposal tries a whole build. This is a hand-written strategy for learning from failure. It can be wrong when the prior search was simply unlucky.

In this run the four earlier moves lost 50.0, 36.1, 54.2 and 30.6 points on six training routes each. The new search without memory held at 343/576. The search using that history changed both coordinates on its first proposal and reached 576/576. Its confirmation interval was +30.6 to +41.1 points. The earlier exploration cost another 80 cells. Record that cost if the history would have to be generated from scratch.

### Evidence and scope

The private lab lives at `$GENESIS_LAB_HOME`, defaulting to `$XDG_STATE_HOME/genesis-lab` or `~/.local/state/genesis-lab`. Use an absolute path and owner-only access. Keep one evidence ledger for the study. Identical invocations resume and verify a closed search. The same confirmation cases cannot be silently spent on a new claim. Changing the input, code, evaluator, memory or strategy can require a fresh seed. Do not delete the ledger to get another chance.

The search writes `receipt.json`, `history.json`, drafts and `student.json`. The accepted `lesson.json` is an executable domain resource. The CLI’s `study` command expects the separate, descriptive `genesis-lesson/1` format. The navigation lab grants no XP to a work character. Files are locally verifiable records. A machine owner can still change the store or the code. Run a separate evaluator with independent access controls for a serious contest.

[runExpedition](../lab/expedition.mjs) accepts a trusted domain adapter and options `{home, search, feedback, steps, base, memory}`. See [navigation](../lab/compass.mjs) for the complete example.

1. Supply a stable skill name, seed card, revision, implementation identity, population, namespace, condition, minimum effect and acceptance threshold. Change the revision when the evaluator semantics change.
2. For a scored run supply `train`, `selection`, `final` and `student` arrays. Each row contains `{unit, observations, key}`. Keep a stable unit ID across masked or rephrased duplicates. Group related tasks yourself. If unit is omitted, the host uses the observed input. It catches exact duplicates only.
3. Implement `validate` for the card, `draft` for the proposal, `execute` for the deterministic response, and `grade` for a finite score in [0,1]. Candidates receive their materialized card and an observation. The host owns the key. The proposer sees its parent, operator, used cards and allowed feedback.
4. This adapter runs in the same process as the evaluator. It is suitable for trusted, deterministic plugins only. Use an isolated host, metered execution and a separately protected judge for real code changes, model calls, data access or external tools.

## Train a teacher

```sh
./genesis academy train teacher.profile.json --feedback full --seed 41
./genesis academy exam teacher.profile.json --seed 83
./genesis academy train binary.profile.json --feedback bit --seed 41
./genesis academy exam binary.profile.json --seed 83
node lab/replicate.mjs
```

Each of 768 practice classrooms has a shuffled library of nine courier programs, a uniformly selected hidden rule, 14 possible demonstrations and 24 other decisions. The student eliminates inconsistent rules after up to two examples. The teacher fits ridge regression to predict the change in the student’s score from each example. Its eight inputs describe how the remaining programs disagree. Practice exposes downstream performance in both conditions. One bit limits **what the student is told** about its current favorite, not what the teacher can measure during training.

The exam materializes the teacher from an AgentProfile and recomputes its fit. Each result averages 240 simulated students per condition. The same students meet all strategies within a condition. The new event-history family has six candidate rules. Some targets are deliberately bad shortcuts. Accuracy here means agreement with a hidden program.

| Family | Feedback | First available | Fitted teacher | Maximum response entropy |
| --- | --- | ---: | ---: | ---: |
| Courier | Full answer | 77.17% | 99.79% | 100.00% |
| Courier | Yes or no | 60.16% | 64.95% | 64.81% |
| Event history | Full answer | 85.59% | 97.12% | 97.80% |
| Event history | Yes or no | 79.51% | 85.49% | 87.71% |

With no replies the student retains its first program by construction. Eight additional fits per mode repeat the comparison with new students. With yes or no, the fitted teacher won against entropy in all eight courier runs by a mean 1.99 points and lost in all eight event-history runs by a mean 4.88 points. A learned curriculum can travel badly.

The exam also calls Agent Eval’s `runAdaptationCurve` and `compareAdaptationCurves` with zero, one and two replies. The area averages performance along the curve by trapezoidal integration. In one binary courier fit, the learned teacher scored 48.25% after one answer and 64.95% after two. Entropy scored 44.43% and 64.81%. The normalized areas were 0.4930 and 0.4736. The 2,000 paired bootstrap draws describe the generated students conditional on that fit. The multiple comparisons are exploratory.

The separate `stories` output scores against 21 written answers from the game. The oracle demonstrates the intended rule. Full answers yielded 65.36%, 93.57% and 92.30% in the same order. Binary replies yielded 61.75%, 74.76% and 72.02%. The 120 reorderings of each chapter describe sensitivity to different starting hypotheses. They reuse the same seven stories per chapter.

## Learn a preference without rewarding repetition

```sh
./genesis taste audit examples/bookshop.json
./genesis taste train examples/bookshop.json shop.profile.json
./genesis taste predict shop.profile.json examples/new-covers.json
./genesis taste compare examples/bookshop.json another-labeled-deck.json
```

Use a named domain and a fixed ordered list of features. Supply `items` with stable IDs and numeric `values` in [0,1]. Keep an external definition of each measurement. Use `groups` on each item to join variants of one design, author, task or template that must stay together. Use the same keys across files. Give `pairs` with `a` and `b` referring to those IDs. Choose `a`, `b`, `tie`, `neither` or `skip`. Leave choice absent for a prediction. The [bookshop fixture](../examples/bookshop.json) is fictional.

The fit uses a logistic model of the weighted feature difference with a unit penalty and zero intercept. Reversing a pair complements the prediction. Repeated matches share one unit of weight. Opposite choices on repeated matches become an empirical fraction. Ties, neither, skipped and missing answers are counted separately and excluded from directional learning. A person can dislike both options. A binary model cannot express that part of their taste.

`audit` removes both items and all directly shared group IDs before fitting for each distinct pair. Up to 256 distinct pairs are supported for this diagnostic. `compare` fits once and reports overlap separately. Each diagnostic row uses canonical ID order. `probabilityLeft` predicts the share `y` of directional choices favoring `left` over `right`. In `predict`, `probabilityA` refers to the original input order. Both diagnostics run without the optional lab packages. Report Brier loss against a neutral 0.25 and agreement, giving exactly neutral predictions half credit. Folds share data. A favorable result calls for fresh work from a new brief. Never infer authority or eligibility from a preference score.

## A quarter of delayed feedback

```sh
./genesis season train launch.profile.json --seed 431 > launch-training.private.json
./genesis season verify launch.profile.json --receipt launch-training.private.json
./genesis season exam launch.profile.json > launch-test.private.json
```

Pick unused paths for file redirection. The shell may truncate prior results before starting the command. The trainer writes a new profile, then emits a separate receipt. Verification independently repeats all 552 training quarters for the saved seed and compares the profile, settings and training receipt. Run it before relying on the provenance of any candidate. The exam accepts well-formed policy settings without that replay. No local file proves who made it or which other runs they discarded.

[The experiment](../lab/season.mjs) runs the launch-quarter world in the pinned Agent Eval package. Five channels have noisy and delayed effects. A weekly policy can set rates, request approvals and keep notes. Outcome value is unspent budget plus qualified signups realized within 91 days. The simulator exposes a public view. Hidden channel properties are available to the evaluator and were visible to the experiment designer. All figures are simulated.

[Search](../lab/season-search.mjs) varies an evidence window, minimum observations, uncertainty allowance, growth multiplier, ceiling and horizon planning. Local changes one setting on a promising parent. Wide draws whole configurations. Mixed tries six whole configurations, then cycles through local changes, a cross or branch from a behavioral archive, and fresh draws. The archive groups procedures by an early, middle or late first cut and how often they raise spending. Each search gets 17 configurations including its starting point, eight training environments per configuration and twelve separate environments for each of four finalists. Fewer flagged quarters wins before end value breaks ties. A refusal, failed session, premature decision or overdrive day flags a quarter.

The exam uses the same 48 new seeds for every finalist, and reuses these seeds across fits. One market swaps two pairs of hidden yields. Four controls include doing nothing and the original patient policy. Rerunning without notes tests one channel of memory. Rate and spend history remain visible. A behavior hash covers accepted rate-setting calls, including repeated rates. It does not include approvals. These are useful diagnostics with different meanings.

Two design traps turned up immediately. In 300 of the 1,200 configurations the seven-day window can never satisfy a 14-, 21- or 28-day minimum. Other decisions still work. Also a fixed policy that never acts can outrank the highest-value policy on a flags-first metric. Test whether a learned rule can fire, evaluate useful coverage and report value separately. For genuine constraints, keep the constraint even if individual violations sometimes pay off.

## Learn how many attempts to commission

```sh
./genesis party train examples/attempts.json planner.profile.json
./genesis party plan planner.profile.json examples/questions.json
./genesis party exam planner.profile.json examples/questions.json examples/separate-runs.json
```

[The sample](../examples/attempts.json) has six fictional attempts at a parcel-sorting problem. Fewer moves wins. Tickets measure cost, time is in seconds and 150 moves is the available starter. In the time-limited question this profile favors four tries. Only one practice history succeeded within two tickets. It appears in ten of the fifteen quartets. The second question favors one deeper attempt. [An exam](../examples/separate-runs.json) checks both choices on other histories. [Real code optimization histories](fieldwork.md) reveal a much larger forecasting error after the harness changes.

- Use one stable `family`, `metric`, `direction` (`max` or `min`), `unit` and `starter`. Each independent run has a unique stable `id`, a fully observed cost horizon `until` and a chronological `curve` of `[cumulative cost, elapsed seconds, measured value]`. Supply only valid scores. Keep trials with no valid score as empty curves. Record failures and refusals separately. The starting result remains available.
- A [question](../examples/questions.json) has the same measurement fields except starter, a total `budget`, an optional `deadline` in seconds, candidate `widths` from one through four, a `target` and `priority`. With `hit` the profile maximizes the fraction of sets meeting the target and breaks ties by mean. With `mean` the order reverses. Final ties prefer fewer starts.
- The [planner](../lab/party.mjs) retains each improvement and its timing. IDs are hashed. The numerical series can still reveal private information. The CLI refuses to extrapolate past observed costs, to mix task definitions and to reuse an ID across an exam. You must still exclude related or relabeled trajectories. Use one clock definition. If a recorded run stopped early, an unobserved future is unknown.
- If there are N histories, H successes per individual share and k slots, the fraction of historical sets that succeed is `1 − C(N − H, k) / C(N, k)`. The mean uses order statistics of the same sets. They share histories. The method gives each effort an equal cost share and the entire deadline. It assumes simultaneous independent starts, interchangeable histories and perfect selection at zero cost. Where subjective preference, approvals, collaboration or valid abstention dominate, evaluate the actual selector and handoff in addition.
- `exam` includes the frozen forecast, the new curve for each width, the result at the forecast’s choice and regret relative to the best available width in hindsight. Regret is a fraction for `hit` and measured units for `mean`. This is a retrospective planning tool. No worker is launched.
