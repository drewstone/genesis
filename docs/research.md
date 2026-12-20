# How would we tell if the character got smarter?

Suppose a team can run only two more experiments before a campaign launches. One student makes two competent refinements to a headline. A second realizes that a customer needs to see the product move. It makes a silent five-second demonstration and a still of the payoff. If the two audiences respond differently, the team has learned something useful even if it keeps yesterday’s headline.

**The scarce skill is choosing an experience that changes a later decision.** I would start the character with a general ability to seek such experiences. I would measure its maturity by the cost and quality of the work that its students can do on their own. The playable implementation and the [lab](lab.md) test small parts of this idea. The rest of this essay is a design proposal.

## 1. A theory of mind that makes predictions

An agent can get the answer wrong in at least five ways. It may have the wrong world state, forget who observed an event, confuse a person's belief with a fact, misread their goal, or assume a strategy that makes little sense under their limits.

**Model the observations first.** For each actor, keep the events they could know about and the time at which they could know them. An editor was sent a correction. Did the editor receive it? If a colleague watched the correction being sent but missed a failed delivery, what will that colleague expect the editor to do? Write one forecast per viewpoint. Changing who witnessed a delivery should sometimes change the prediction even when the facts stay fixed. The formal precedent is the [interactive partially observable Markov decision process](https://arxiv.org/abs/1109.2135). Its state can include models of other agents. Nested models grow expensive quickly. In a first implementation, add another level only if two different answers would change the action.

**Infer goals and beliefs together.** The same quick approval could reflect a preference for the design, a tight deadline, or failure to notice a problem. [Baker and colleagues](https://www.nature.com/articles/s41562-017-0064) model social reasoning through joint inference about perception, belief and reward. For Genesis this implies keeping multiple explanations and an “unknown” option. A practical test changes one factor at a time. Hold the artifact fixed and vary the audience. Hold the audience fixed and vary what it can see. Repeat the decision without a deadline. Look for predicted reversals.

**Track a self-model.** The character needs a forecast of its own chance of success, uncertainty about what the user wants, and a way to spend effort. This follows the monitoring and control distinction in [Nelson and Narens](https://sites.socsci.uci.edu/~lnarens/1994/Nelson%26Narens_Book%20Chapter_1994.pdf#page=11). A mechanic earns its place when uncertainty changes whether the character acts, asks, delegates or waits. Record probabilities before outcomes, then score calibration by task family. A confident explanation after the reveal is weak evidence.

Passing a scripted false-belief task is a modest achievement. [Ullman’s perturbations](https://arxiv.org/abs/2302.08399) illustrate how fragile apparent success can be. Add witnesses that leave and return, messages delivered out of order, mistaken observations, beliefs that happen to be true and situations where several answers are justified. Reward a well-placed “I can’t tell.”

## 2. Memory, forgetting and the weight of gear

The [complementary learning systems account](https://pubmed.ncbi.nlm.nih.gov/27315762/) distinguishes rapid storage of specific experiences from gradual integration. Use this as an analogy for two different writing speeds.

- After a quest, save a compact, dated record of the prediction, intervention, result, source and remaining doubt. An episode can be useful even when the proposed explanation is wrong.
- Later, turn several episodes into a procedure with a trigger, action, stopping condition and a known exception. The [options framework](https://ics.uci.edu/~dechter/courses/ics-295/winter-2018/papers/Sutton-Precup-Singh-AIJ99.pdf) provides a model of a reusable action unfolding over time. [DreamCoder](https://arxiv.org/abs/2006.08381) offers a stronger computational analogy for compressing recurring solutions into reusable programs.
- On a fresh task, retrieve the minimum useful context. Test the move without its explanatory story. Later, test it after disuse. [Retrieval practice](https://pubmed.ncbi.nlm.nih.gov/16507066/) motivates a delayed check. Its effect on humans does not establish an optimal spacing interval for an agent.

A large inventory can make the character worse. Position matters even in long contexts, as [Lost in the Middle](https://arxiv.org/abs/2307.03172) demonstrates. Compare a clean profile, relevant retrieval, the full archive and a compact skill at a fixed budget. Include an irrelevant but believable note and a subsequently corrected note. Measure retrieval precision, useful application, stale-rule harm, elapsed time and user attention. A better backpack might be a better index.

The recent literature gives reasons to try this and reasons to resist filling the bag. [SkillsBench v4](https://arxiv.org/abs/2602.12670v4) reports mean pass rates of 33.9% without skills and 50.5% with curated skills across 87 tasks and 18 configurations. [SkillLearnBench](https://arxiv.org/abs/2604.20087) reports stronger learning on repeatable workflows than on open-ended work. In [ContinualSkillBench](https://arxiv.org/abs/2608.03874), feedback and context management can compete with an explicit library. These preprints test different interventions. The evidence for a well-designed manual is stronger than the case for endlessly accumulating self-written manuals.

## 3. A tree that changes shape

[Knowledge spaces](https://link.springer.com/book/10.1007/978-3-642-58625-5) model feasible collections of skills. [Knowledge tracing](https://doi.org/10.1007/BF01099821) treats mastery as uncertain, with correct guesses and mistakes possible. Combine the two ideas. Draw a graph of plausible prerequisites and maintain a separate estimate of competence conditional on the environment.

A new branch should change what the agent does. Split a node when its exceptions lead to different decisions. Merge two when dropping one makes no detectable difference. Challenge a prerequisite by teaching the child without the parent. Track interactions between a procedure, model, harness and task. A skill proven with a compiler may fail without one.

For example, “systems engineering” can lead to workload design, then allocation tracing, then eliminating copies, then guarding against a tail-latency regression. A character can be excellent at tracing and poor at designing a representative benchmark. A single score for Rust would obscure the resulting risk.

[Self-determination research on games](https://selfdeterminationtheory.org/SDT/documents/2006_RyanRigbyPrzybylski_MandE.pdf) suggests the value of autonomy, competence and relatedness. Give the player meaningful choices of quest and equipment, visible evidence of a new capability and a student who can surprise them. Keep XP as biography. A retired move still has a story. Only current evidence should decide when to use it.

## 4. When a bigger jump is worth buying

Consider two independently editable decisions, the instrument and its interpretation. Suppose their measured utilities are 0.63 for the starting pair, 0.25 for either isolated edit and 1.00 for changing both. A greedy path constrained to one edit per generation cannot cross the valley. More precise estimates of the single edits will simply reject them with higher confidence. This is an interaction between choices. It is the design of the neighborhood that made the optimum local.

On the other hand, a working instrument with one bad setting calls for a cheap repair. Measure the **behavioral distance** between candidates. Do they consult different evidence, predict different failures, offer different experiences or use different amounts of time? Thousands of changed words can implement the same decision.

I would use a small portfolio with distinct jobs.

| Move | Use when | Preserve |
| --- | --- | --- |
| Direct attempt | An ordinary solution might already work | A credible low-cost baseline |
| Local repair | The cause and owner of a defect are known | A minimal reproducer and the repaired behavior |
| Independent build | Several coupled decisions could be wrong | A different representation, process or team |
| Return and branch | A prior failure reached a useful intermediate state | A restartable artifact and what it made possible |
| Cross-teach | Two approaches solve different parts | A transfer test on a new combination |
| Change the task | Every candidate exploits the same shortcut | A solvable counterexample from another source |

[MAP-Elites](https://arxiv.org/abs/1504.04909) suggests retaining the best example in different regions of behavior. [Go-Explore](https://www.nature.com/articles/s41586-020-03157-9) motivates returning to promising states before exploring. [POET](https://arxiv.org/abs/1901.01753) evolves challenges alongside their solvers and tests transfers. [PAIRED](https://arxiv.org/abs/2012.02096) uses the difference in agents’ performance to produce useful challenges. These are different mechanisms. A table of diverse candidates alone does not implement all four.

The objective for the portfolio is the value of what the team can actually select under a budget. Report both oracle performance, as if someone knew the best member for each case, and realized performance using only signals available in advance. A large gap points to an opportunity in routing or judging. A weak oracle points to insufficient generation or a bad task representation.

When the job is long, a fresh worker can continue from a good artifact. [NanoClimb](https://github.com/paradigmxyz/nanoclimb) combines context resets, a qualitative assessment of stalled progress and sharing code across workers. [A separate swarm study](https://www.paradigm3.org/research/swarms/) makes restarting a single worker an important control. The [Genesis replay](fieldwork.md) found that a deadline can reverse the useful allocation even on the same problem. Credit the time it takes to coordinate, evaluate and select a usable answer.

## 5. Spend human attention where it changes the action

The [resource-rational view](https://onlinelibrary.wiley.com/doi/10.1111/tops.12142) gives the slow and fast systems a common question. Is another thought worth its cost? A practical quantity is the expected utility of the best action after an observation, minus the utility of the best action now, minus the cost of acquiring and interpreting the observation. A surprising observation can have zero value if every outcome leads to the same action. [Targeted active learning](https://arxiv.org/abs/2106.04193) develops this distinction.

Genesis’s `scout` uses a cheaper approximation. For a fixed menu of equally plausible deterministic hypotheses, a question that splits four possibilities into two groups of two reveals one bit. A split of two, one and one reveals one and a half. Divide by cost. This is useful for choosing a discriminating probe. When preferences are noisy, hard elimination can erase a good explanation after one inconsistent vote.

For creative work I would first protect diversity. Give independent teams the audience, desired response and true constraints. One could build around a demonstration, one around a customer’s reversal of expectations, one around an arresting visual rhythm. Withhold the first team’s hero artifact until they have committed to their own idea. [A short-story experiment](https://pubmed.ncbi.nlm.nih.gov/38996021/) found a tradeoff between individual evaluations and collective variety under AI assistance. Treat that as a hypothesis for other media.

Then compare finished artifacts at the intended size, sound and duration. Hide the author, randomize presentation, include both “tie” and “neither,” and occasionally swap the order. Record the brief and what each reviewer saw. Sample within the same source and production quality so a classifier cannot win by recognizing the studio. Hold out entire briefs and template families. A critic’s score, a user’s preference, a functional check and a business outcome answer different questions.

A [Bradley–Terry model](https://academic.oup.com/jrsssa/article/185/Supplement_2/S461/7069516) is a useful starting point. Genesis estimates a logistic preference from differences in measurable attributes. A global ranking can lose context, cycles and genuine disagreement. [Active preference learning](https://proceedings.mlr.press/v70/gonzalez17a.html) gives a more ambitious direction for choosing expensive comparisons. Measure how much better the decisions become per minute of human review.

## 6. Which optimizer belongs where?

Use the narrowest representation that can express the missing behavior. Allow a separate branch to change the representation itself.

- [GEPA](https://arxiv.org/abs/2507.19457) can turn concrete trial feedback into new text and preserve candidates strong on different examples. Give it concise, attributable failures. Changing the text of a tool description cannot repair a tool that drops an observation.
- [Optimize Anything](https://github.com/gepa-ai/gepa/blob/main/.claude/skills/gepa-optimize-anything/references/api.md) makes the candidate whatever the evaluator and adapter can encode, run and inspect. Evaluate a whole retriever, controller, curriculum or executable artifact if the integration supports it. The actual adapter defines the search space.
- [Autoresearch](https://github.com/karpathy/autoresearch/blob/master/program.md) is a useful pattern for cheap repeatable code experiments with a fixed metric and time budget. It is a poor default for an unvalidated taste judge. Keep a parallel collection of alternatives if immediate improvements are rare.
- [Reflexion](https://arxiv.org/abs/2303.11366) and [Voyager](https://arxiv.org/abs/2305.16291) illustrate episodic verbal feedback and reusable executable skills. Require a test of their effect after removing the original transcript.
- [Automated curriculum learning](https://proceedings.mlr.press/v70/graves17a) and [Learning to Teach](https://arxiv.org/abs/1805.03643) put the selection of practice under optimization. A helpful teacher chooses examples that improve a later student. Hard problems that never yield progress and easy drills that never transfer are both bad uses of a short life.

## 7. The test for recursion

A profile that solves a task, a profile that trains another solver, and a profile that improves the training process make successively stronger claims. Evaluate them separately.

1. Freeze a collection of starting students, new task families and budgets. Train a specialist. Measure later success, collateral failures, cost and latency.
2. Let a teacher choose prompts, demonstrations, representations, tools or curricula. Compare against direct work, random practice, a hand-written teacher and a simple information rule. Include the teacher’s own cost.
3. Let a candidate change the teacher. Give the old and new teachers the same fresh starting students. Each trains its own descendants. Evaluate those descendants on unseen families. Track new wins and old capabilities lost separately.
4. Repeat on another generation and another harness. Estimate the slope of downstream benefit per unit of total cost. A stronger starting student can hide a worse teacher. A single good run cannot show accelerating improvement.

The [Darwin Gödel Machine](https://arxiv.org/abs/2505.22954) and [Hyperagents](https://arxiv.org/abs/2603.19461) make agent code and parts of the process that generates agents editable. [Recursive self-improvement of AI research agents](https://arxiv.org/abs/2609.26457) reports gains in research efficiency with a changed agent. [Error Books](https://arxiv.org/abs/2612.16674) investigates new successes offset by collateral damage. [RSI-Compass](https://arxiv.org/abs/2612.18769) reports transfer problems across models and environments. These recent preprints motivate the experiment. None establishes unlimited, domain-independent improvement.

Keep the reward definition and release authority outside the editable student. Repeated use of a test as training feedback can erode its meaning. See [adaptive holdouts](https://arxiv.org/abs/1506.02629) and [reward model overoptimization](https://arxiv.org/abs/2209.13085). For planned continuous monitoring, use a design with valid [time-uniform guarantees](https://arxiv.org/abs/1810.08240) under its assumptions. Group by the independent task, matter or brief. A hundred frames of one animation are one project.

The ambition worth keeping is a character who can say, “I found a better way to train someone else. Here is the new skill they kept, the old one they lost, how much it cost, and what I still cannot tell.”
