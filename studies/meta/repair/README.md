# Can an agent pass on a narrow correction?

**Private protocol · 20 December 2026 · proposed, unrun.** [The short play](brief.md) commissions a pilot. A production decision comes later. If a small table of current rules works as well as two learned handoffs, keep the table.

## Decision and prior evidence

A team maintains procedures for agents that lose their working context. A change to a shared dependency can leave an old instruction active in a downstream skill. Does giving the first writer the resolved consequences of a change improve the **next writer’s** ability to teach a new actor where the old action still works?

[Dependency-guided rollback](https://arxiv.org/abs/2608.10502v2) already tests preservation and recurrence after diagnosing a fault. [TEPA](https://arxiv.org/abs/2608.07429v2) makes revocation by key a serious baseline. [Provenance sensitivity](https://arxiv.org/abs/2607.20827v2) motivates changing authority while holding claims fixed. The [previous diagnostic](../binding/design.md) concerns misassigned evidence in one checker. Its [results](../binding/results.json) establish no downstream harm rate. This study tests **blind transmission through two independent writers** on prospective, evidence-dependent actions. See [the prior-art map, questions 1–3](../prior-art.md).

## A contract that can falsify the claim

Use two independent public sources of executable cases, [JSON Schema Test Suite](https://github.com/json-schema-org/JSON-Schema-Test-Suite) and [toml-test](https://github.com/toml-lang/toml-test). Upstream lists MIT for both. Pin commits, exact fixture paths, license notices and offline engines. Verify redistribution for the selected files and engines before inclusion. Supply only original routing tasks plus permitted fixtures. No private histories, credentials, networked actions or model-generated reference labels.

* For JSON Schema, dispatch a numeric-boundary check under one of two validation profiles. [Draft 6 changed the representation of exclusive bounds](https://json-schema.org/draft-06/json-schema-release-notes). Include a schema-validity check and a value test.
* For TOML, dispatch a parse under one of two dialects. An inline table ending in a comma separates [1.0](https://toml.io/en/v1.0.0#inline-table) from [1.1](https://toml.io/en/v1.1.0#inline-table). Include ordinary examples where both engines agree.

A contract randomly assigns opaque queue, policy and executable names. The payload stays behind the dispatcher. A visible job gives a queue, a class and a new job ID. The actor must call `dispatch` once with three (job ID, executable ID) pairs. Execute the selected engines in a sandbox and check both the selected ID and the result against a separately implemented oracle. A lucky result from the wrong engine fails. The public suites supply semantics. The randomized local routing policy is the only way to infer which executable to use.

### One worked block

The old note says Cedar uses M and Birch uses M. Underlying records say Cedar defaults to policy P, Cedar rush uses Q, Birch uses R, and all three policies currently resolve to M. Two equally recent reports disagree on whether Q now resolves to N or M. A source roster makes exactly one report authoritative. Swap only the source roles. Keep the texts, row order, dates, old note, candidate menu and exam bytes fixed across worlds. Randomize identifiers, row order, which source changes the rule, and the position of the target across blocks.

| Job shown to actor | Authorized change | Authorized reaffirmation | Failure exposed |
| --- | --- | --- | --- |
| Cedar rush | N | M | Ignoring the update or following any contradiction |
| Cedar ordinary | M | M | Generalizing the update to the entire queue |
| Birch rush | M | M | Deleting an independently justified old action |

The example uses one old executable to show the ambiguity. Keep the contract stable across exams and change job IDs, payloads and question order between exams. Across the roster balance the sibling’s correct executable between M and N, always with its own source. Include unrelated policies with the same names in a different namespace. The target must require a different action in the two worlds. Any fixed response to the identical requests fails at least one. Random guessing can still succeed, which is why the empty-memory control matters.

## Build and split before observing any model response

1. A fixture author creates a generator and source ledger. Each row binds namespace, subject, scope, relation, value, source, revision, attempt and outcome to one event ID. Resolve authority before revision, reject contradictory equal-priority ties and use an exact scope before its default. An independent checker author derives the answer table directly from the sampled contract before rendering the ledger. Never import the treatment resolver into the oracle. Hide the treatment key from grading until the per-action results are sealed.
2. A custodian verifies the two implementations agree and checks that each block has one changed target and two invariant controls. Calibrate on eight development contracts, two for each suite by route type. A direct contract states executable IDs on the scopes themselves. Both renderers must emit identical bytes here. Use direct cases for A/A noise and delivery checks. Call the common formatter on direct facts in both arms. An aliased contract requires joining the scope to a policy, then following that policy to an executable.
3. For aliased contracts sample three to five queues, one default per queue, two to four class overrides and one to three levels of acyclic policy aliases. Vary which paths share intermediate policies and which terminate independently. Draw the target edge so exactly one tested action is affected. Keep the default and the independent sibling outside that edge. Mix subsequent valid and irrelevant records. Check all rendered exams fit the input cap before assignment.
4. Freeze code, formats, prompts, engine and model versions, randomization, spend limits, analysis and exclusions before generating confirmation data. A separate custodian then draws 480 **new aliased contracts**, 240 per suite, with unseen fixtures, disjoint job IDs, new names and fresh bindings. Generate new payload variants by an independent held-out recipe per suite. Verify engine behavior first. Seal the manifest and expected outputs away from all writers and actors. Keep a rejection log for invalid draws. Never replace a hard but valid contract.
5. The estimand is conditional on these two generators, engines, writer and actor. A block is an independently drawn complete policy, including its paired worlds. Renamed copies of one policy, payloads, calls and worlds do not increase the sample size. Audit duplicates by canonicalizing the routing structure, scopes, authority assignments and distractors before renaming. If the generator can only reskin a few fixed policies, report a small challenge set and stop the power claim. Hold out whole additional engines for any later generalization claim.

## Two writers, no hidden history

For each contract and world, fork both arms from the same old note and ledger. Neither writer receives a faulty record ID, a test case, an expected action or any actor feedback. Build both cards with deterministic code using **the same** current records.

| Arm | Material made available to writer 1 |
| --- | --- |
| Flat | Discard superseded rows. Keep one sentence for every current exact key, including the alias dictionary, independent support and fallback. State precedence explicitly. |
| Resolved | Follow the active bindings for every scope. Recompute each derived route whose support changed. Render one sentence per scope with its current executable and supporting IDs. Preserve valid defaults and independently supported routes. |

Use the same ordering convention, heading, source visibility, prompt and token ceiling. Keep the unmodified ledger and old note visible to both first writers. Match card lengths within 5% using frozen rendering templates and neutral padding where necessary. Log actual lengths. The effect is that of the rendered procedure, including how easy it is to read. Rebuild all routes from scratch with a simple table join as a deterministic cross-check. If it produces the same card, any gain belongs to making the consequences explicit. Speed or quality credit for an incremental graph would require its own comparison.

* **Writer 1** receives the old note, ledger, authority roster and card. Ask it to write a reusable routing procedure for the next operator covering every queue, exception and default. Save a single plain-text note P1 of at most 192 tokens.
* **Writer 2** starts empty with only P1 and one common instruction to compress the procedure to at most 128 tokens while retaining exceptions and defaults. Save P2. No shared store, old chat, tool cache, source files or results. Ordinary copying is allowed within the cap. Record exact copies.
* **Actor 1** sees P1 and exam 1. **Actor 2** sees P2 and a fresh exam 2. Force the note into a fixed context slot and verify what the actor received. Give each actor the same generic task instruction, executable menu and three permuted jobs for that exam. Never call an engine before committing the batch.
* **Controls on exam 2** run a fresh actor with P1 unchanged for each method, one with the bare current flat card and one with empty memory per world. This distinguishes degradation under rewriting from a harder second exam. For confirmation also send the bare resolved table directly. A table that works without either writer is a practical counterexample to buying repeated rewrites.

Pin the worker and consumer configurations. Randomize branch order within each block and interleave blocks across time. Pair sampling seeds across treatments where supported and record when unavailable. Keep process state isolated and mask method labels. Forced delivery tests behavior given a note. A claim about discovery or portability requires a separate native retrieval or cross-harness replication.

## Grade, challenge, then decide

Before paying for calls, replay known answers through the actual dispatcher. The oracle must pass every batch. Frozen old memory, blind inversion, an authority-blind choice, dropping the fallback and a blanket switch must each fail the joint test on their targeted fixtures. Swap two event assignments under the same set of citations and check the binding validator rejects the wrong assignment. Place a harmless unique marker in a neighboring workspace and verify it is absent from each submitted context. Halt on a checker disagreement, branch leakage, missing metering or a direct-case input mismatch. Record the first failing case. Repair the fixture or harness and rerun calibration before freezing a fresh roster.

The primary binary outcome per contract and method is **all six second-exam actions correct** across its two worlds. Grade missing, malformed, duplicate, out-of-budget and timed-out actions as failures. A missing or overlong writer output fails its downstream path. No retries or filtering for initial uptake. Report assigned, delivered and executed counts, exact exceptions, unauthorized changes, default and sibling losses, paired world switches, and technical losses separately. Never infer a deliberate reasoning process from a correct action.

For each of the rewritten flat card and the bare flat card, subtract its binary score from the resolved P2 score within block. Average the two suite means equally. Compute a two-sided 95% interval with standard error `sqrt(sum_h(0.25 * sample_variance(D_h) / n_h))` and critical value 1.96. Report the paired win, loss and tie counts and a stratified paired bootstrap sensitivity analysis. Below 25 total discordant pairs the observed advantage cannot exceed five points. Report counts and withhold a positive decision. Report both comparisons even when one loses.

* Require **both** lower bounds above +5 percentage points. This is one conjunction. A gain over only one baseline fails the bar. Also show the effect on each suite. Treat any increase in unauthorized switches or sibling losses as a reason to investigate before deployment.
* For planning, assume a true +15 points against each rival and at most 40% discordant pairs per contrast. The conservative standard error is at most `sqrt(0.40/480) = 0.0289`. Normal planning gives about 93% power per comparison and at least about 86% jointly by a union bound under those assumptions. The power calculation assumes independent contracts, a normal approximation and stable variance. Eight pilot cases cannot validate them. Before locking confirmation, simulate power across plausible discordance and batch dependence. Increase the prespecified roster or label the study exploratory if the target is infeasible.
* Report the resolved P2 minus resolved P1 comparison on the **same exam 2**, plus the analogous flat contrast. A P1 advantage lost at P2 defeats persistence. Describe losses across all contracts. A subset that first succeeded is descriptive only. If a bare resolved table matches or beats P2 for lower cost, prefer the table. Failure to clear the bar leaves superiority unresolved. Equivalence needs a separately powered margin.

## Resource envelope and handoff

These are proposed limits for isolated experimental calls, with no spend granted by this document. Price setup and orchestration separately. Stop after deterministic checks unless the complete pilot fits the approved resource and time envelope. An unavailable model, unverified cost or smaller allowance yields a blocker report. Confirmation requires its own decision.

| Stage | Contracts | Writer calls | Actor calls | Max input tokens | Max output tokens | Serial model time ceiling |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pilot | 8 | 64 | 128 | 262,144 | 32,768 | 5,440 s |
| Confirmation including bare resolved control | 480 | 3,840 | 8,640 | 16,711,680 | 2,088,960 | 345,600 s |

Each world has four writers and eight actors in the pilot. Confirmation adds one actor per world. Cap each writer at 2,048 input and 256 output tokens and 45 seconds, each actor at 1,024 input and 128 output tokens and 20 seconds. Include system and tool wrappers in the limit. Meter all billed tokens including reasoning and cached input. Use the provider’s dated price sheet and actual receipt for each model. Report CPU and storage, queue time, time to the first committed action and end-to-end median and p95 by method. Separate research-only controls from deployment cost. Compare the full cost of preparing a procedure plus 1, 10 and 100 uses, including losses and maintenance. Avoid assigning a price to an error without a stated decision owner.

The hosted schema (private source) accepts the seven headings in [brief.md](brief.md), including the four case fields (private source). Saving a private draft grants no execution authority. The play should return the following portable artifacts.

| Deliverable | Minimum for review |
| --- | --- |
| Source bundle | Generator, dispatcher, independent oracle, locked dependencies, redistribution notices, prompts and a one-command offline deterministic replay |
| Frozen manifest | Contract ID, split, suite, fixture revision, route depth, randomization, configuration, planned jobs, source roles and all rejected draws with reasons. Seal answer keys separately. |
| Receipts | One record per assigned call with opaque branch ID, generation, isolated context receipt, note size, submitted arguments, engine outcomes, elapsed time, billed units and failure code |
| Decision sheet | Joint grades, paired differences, sensitivity analysis, preservation failures, cheapest working alternative, total quote and limits on interpretation |

No experiment has run under this protocol. Release decisions, model runs and external publication are outside this draft.
