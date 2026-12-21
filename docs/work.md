# Genesis during ordinary work

**The work is the activity. The character is one way to inspect what changed.** Keep the harness you already use. You should be able to close the viewer, switch from a terminal to a future 3D world or ignore the game altogether without changing what the agent learns.

## What exists today

- [The skill tree](tree.md) reads committed performance work, links matching references from an optional turn index and shows the available evidence. A private view can follow one live Genesis save and show reviewed Braid trials. The game’s inventory and progression units come from the current save rules. Measuring actual resource cost and independently verifying improvement on arbitrary work remain open problems.

- [The plugin](../plugins/genesis) packages an opt-in skill, local state commands and an optional browser game. [The lab](lab.md) builds profiles and tests several learning mechanisms on bounded problems. The [Braid demo](braid.md) is a separate shop exercise with a task-specific server and restricted tools. Its shop save is specific to that demo.
- [The builder](../lab/profile.mjs) copies a validated AgentProfile and adds four [seed instructions](../plugins/genesis/skills/genesis/scripts/seed.js) with duplicate removal. It adds the Genesis skill and resource files and requests an error if materialization fails. It retains prior prompt fields, role, model and permissions. An explicit base `systemPrompt` replacement survives. The clean Genesis seed supplies no such override. One added instruction introduces Mica, so applying it can still change the agent's voice.
- In a local materialization check an existing instruction remained first. The four added instructions followed it. Codex and Claude Code exposed appended context. The materializer (private source) and the launch adapter decide how to deliver that context. Codex can receive developer instructions. Claude Code supports an append. OpenCode can reference a workspace instructions file. The full skill is available as files. This is evidence about launch configuration, with no claim that a particular model read every file.
- [Braid](https://github.com/tangle-network/braid/blob/48a71997249c6f55bac70e437721d66bd803eef5/src/adapters/runtime/production-cli-bridge-backend.ts#L87-L109) can supervise the chosen harness. [Procedure experiments](https://github.com/tangle-network/braid/blob/48a71997249c6f55bac70e437721d66bd803eef5/src/app/canary/canary-pack.ts#L1-L12) and the [comparison command](https://github.com/tangle-network/braid/blob/48a71997249c6f55bac70e437721d66bd803eef5/src/bin/canary-command.ts#L30-L54) need selected work and a source of outcomes. The current Genesis plugin does not ingest every conversation, run always-on learning or update model weights in the background.

## An example worth building

You ask for a faster Rust import. A run finds that buffering helps on a laptop fixture but increases peak memory on large files. The useful memory is conditional. “For logs under the measured size, buffering helped. For larger ones, keep the streaming path and measure peak memory.” A later agent should be able to inspect the benchmark, identify the size range and reject the rule on a different workload.

| View | Underlying fact | When it changes |
|---|---|---|
| Journal | An event, its source reference, time, owner and allowed use | New evidence arrives, is corrected or is removed |
| Backpack | Resources actually available in this execution | A file is mounted or access expires |
| Weight | Context bytes or tokens, load time and ongoing cost, tracked separately | A resource is loaded, evicted or summarized |
| Skill tree | A capability, applicable domain, supporting outcomes and counterexamples | A fresh comparison, failure or later correction changes confidence |
| Outfit | Exact profile revision, harness, model, tools and effective permissions | A new configuration is loaded |
| Health and mana | Verified checks remaining or failing, and real remaining time or spend | A check or budget receipt arrives. Unknown stays unknown. |
| Expression | Waiting, exploring, blocked, succeeding or uncertain | An observable event occurs. A message's tone is weak evidence of task quality. |

## Offline onboarding and online use

1. **Choose sources.** Show the person which projects, sessions and time ranges are available, which will be skipped, estimated size and where processing will happen. Keep the initial scan read-only. Respect source boundaries and exclude credentials. An integration connection does not authorize historical import.
2. **Take one bite.** For each completed task keep an event ID, owner, outcome, origin and reference to the evidence. Separate user corrections from agent guesses, tool observations and unknown results. Retain a short summary only when it helps a later decision.
3. **Consolidate.** Use SQLite and a text index as a baseline. Group repeated facts by subject, scope and time. Preserve conflicts, exceptions and independent source references. Keep old versions recoverable for the agreed retention window. A small active index is measurable. There is no general guarantee that the information worth keeping grows logarithmically.
4. **Keep working.** Ordinary conversations can supply new outcomes through a future opt-in event reader. Show what was noticed, tested, used and helpful as distinct states. A user's explicit correction takes precedence for its stated scope. Unknown feedback gives no credit or penalty.
5. **Explore broadly.** Use isolated branches to change the whole approach, tools, decomposition or teacher. Retain some ideas whose potential is hard to see in one score. Run larger comparisons only where the expected stakes justify them. A new branch should never grant itself more account access.
6. **Give control back.** Every skill should answer “Which tasks support this?”, “When did it fail?”, “What did it cost?” and “Can I undo it?” Removing an evidence source should invalidate dependent summaries and downstream permissions must be checked separately. A correction should propagate without erasing unrelated skills.

These six steps describe a product direction. [The research catalog](../studies/meta/README.md) separates historical findings from proposals for testing it.
