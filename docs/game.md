# The character who learns to teach

Imagine a player who loses a delivery, realizes why, recovers in a different town and eventually opens a school. The player can tell you exactly what changed. You can borrow the lesson. You need your own experience to use it automatically.

## The first quest

Mina puts a key by an arch. After she leaves, a bird moves it to a mill. The world knows the mill. Mina knows the arch. A beginner gives the world’s answer. A plausible repair is to remember the first location. It works until the owner sees a second move before leaving. A stronger repair follows the last event that person actually observed.

Then comes mail. A sent letter and a delivered letter have different effects. Finally, one person privately learns something after another person leaves. Predicting what the second expects the first to do requires representing two viewpoints. The last act passes all three rules to a new student, who faces six separate stories. The campaign shares its progression rules with the CLI. Its examples, actors, available rules and answers are authored. It demonstrates the mechanic, with no claim of human-like understanding.

## A character sheet with consequences

| Mechanic | What it controls today | What it leaves open |
| --- | --- | --- |
| Purpose and objective | A new world can make one vow. `self` reports it with evidence, gaps and equipment. | Which outcome matters, who can judge it, and who may change it. |
| HP | Three hearts minus the number of distinct unresolved skill wounds, floored at zero. A recorded miss wounds a skill and suspends the card used. A pass or a transferred repair heals it. | The severity and cause of a failure. HP is a recovery reminder. |
| MP | Three optional thinking exercises’ worth of energy each quest. The favored move costs one, others two. A cup of tea restores up to two once. | Wall time, money and tool permissions remain real separate limits. |
| Armory | Scout’s hood discounts a lantern for observations. Smith’s apron discounts a hammer for counterexamples. Seer’s cloak discounts a mirror for rival explanations. | New outfits could select different tools or team structures, within the existing grant of authority. |
| Backpack | Two slots and four weight to start. One slot per item. One weight for each 64 bytes of note, rounded up. The next quest sees the equipped notes. | A short pointer can lead to a very large file. It does not buy retrieval, attention or execution. |
| Chest | Holds unequipped knowledge, tools, ideas and artifact descriptions. Inventory reveals only their identifiers, kinds and weight until inspected. | Notes require a source, freshness check and permission before use. |
| Skills | A rule has a trigger, action, exception, possible refutation, origin, version, dependencies and trial results. A quest recalls the currently usable version of its skill. | Semantic meaning and source quality require a person or task-specific judge. |
| XP, upgrades and level | One XP per highest rank reached for each skill. Two XP grant a level. A transfer adds two weight, a delayed win adds one more, and every second transferred skill adds a slot. Caps are six slots and sixteen weight. | Lifetime XP honors experience, including painful experience. Trust follows current evidence. |
| School | `teach` gives a rule to another world. `study` imports it as a draft. `wisdom` mentor cards advise the next training choice after student trials. | The new student needs fresh evidence and must rebuild prerequisites in its own context. |

A character can be high level and wounded. It can become more experienced by discovering the exact boundary of a once-useful trick. The numerical thresholds are game design choices. They are far too small to certify reliability or confer authority.

## A tree you can argue with

Start with five attributes. Each branch can have branches of its own. A child depends on named parent versions. Multiple parents turn the drawing into a directed acyclic graph. A parent upgrade can lock descendants that have yet to prove they still work.

| Attribute | Base move | A more demanding move | Example specialization |
| --- | --- | --- | --- |
| Strength | Reproduce a failure | Repair the component that owns it | Rust → allocation tracing → workload-preserving layout change → tail-latency check |
| Insight | Separate a claim from evidence | Find a test that distinguishes two causes | Research → alternative explanation → record most likely to change a decision |
| Empathy | Reconstruct a viewpoint | Predict what another actor thinks someone knows | Art direction → audience → framing → visual composition, pacing or motion |
| Memory | Find a relevant episode | Check scope, date, authority and contradictory feedback | Inventory → retrieval → rule compression → retirement |
| Wisdom | Predict where a student will fail | Select the example with the highest expected learning value | Teaching → curriculum → train a specialist → improve how specialists are trained |

These are suggested branches, not a fixed catalog of mastered abilities. The browser game implements the three Empathy nodes. The CLI allows arbitrary skill names under any attribute. Create a node when two tasks demand a reusable decision. Split it when its exceptions predict different behavior. Merge synonyms when they recommend the same move in the same circumstances. Test a prerequisite by removing it. If the child works as well without it, the tree was too strict.

## What an experience is

1. **Episode.** What was requested, what was observable, what the agent predicted, what action it took, what happened and who could tell. The CLI stores summaries, forecasts and file fingerprints. Keep primary artifacts with their owners.
2. **Hypothesis.** A reusable action with an exception and a condition under which it would fail. A field miss is an event. It does not prove the proposed cause.
3. **Transfer.** A frozen reference, baseline and candidate face an unseen input. A win requires the candidate alone to pass. One winning family earns Tested. A second earns Transferred and enables recall. A later win at least seven days after transfer earns Rooted. Ties are retained. An old-only win suspends the candidate. A previously valid version can return.
4. **Teaching.** A new learner receives the procedure without the author’s authority, transcript, grades or XP. Compare the student’s performance with the same student trained another way.
5. **Changing how to teach.** A method earns credibility if fresh students benefit under common resource limits in environments the method designer could not see. A second generation needs its own test. The academy is one learnable part of this loop.

If all you have is a new mission, go on it. New tasks are a source of discovery. An old regression suite can run separately. Decide what you need to establish before calling the result a transferable skill.

## A mind for an agent

A useful future memory system would keep six different records. The current implementation covers only fragments of these records.

| Record | Question | Common failure |
| --- | --- | --- |
| World | What is true, according to which source, and as of when? | Acting on a stale or subsequently revised fact |
| Observation | What could each actor see or hear? | Treating transmission as receipt |
| Belief | Given those observations, what might each actor believe, with what uncertainty? | Assuming everyone shares the latest state |
| Preference | Which outcomes might the actor value in this situation? Which alternatives did they actually see? | Inferring a permanent taste from a forced choice |
| Policy | What action follows under each plausible belief and constraint? | Copying a surface behavior while missing its purpose |
| Self-model | When do my forecasts fail, and would another test, specialist or source change the action? | Mistaking a confident explanation for evidence |

A useful internal question is “If my interpretation were wrong, what would this person do differently next?” Keep two explanations alive when both predict the same action. Preserve a place for “neither”. Requests, predictions, outcomes and inferred preferences deserve different provenance. The agent can describe its own state. No claim about consciousness is required.

## How strong should a backpack be?

A better future rule would price the **incremental damage to performance** from carrying each item. Compare the same fresh job with the note present, removed, compressed or retrieved only when needed. Count context, latency, stale guidance, missed exceptions and user corrections. Increase the effective capacity only when a larger load preserves performance on an unrelated task too. A powerful character might carry one short index and know exactly where to look.

## A world larger than one winner

Keep a collection of different agents, including a cheap generalist, a careful specialist and an expensive explorer. Give each a place only when it changes a consequential behavior. Record which domains it covers, what it costs, when it abstains and which approaches it complements. Preserve an apparently worse idea if it reaches a genuinely different part of the problem. Ask another character to replay the useful part under a new constraint.

A guild can improve even when its best member stays the same. A formerly expensive quest may become cheap. A careful specialist may prevent a rare costly error. A surprising failure may open an entirely new branch. The next useful measurement is the quality of the whole team’s choices on new requests, including the attention it demands.
