# At the guild

A world is a private character save. The default belongs to the nearest Git checkout, or the current directory if outside Git. Use the same `--world ID` on **every** command to cross workspaces by choice. Names use lowercase ASCII letters, digits and hyphens and begin with a letter. Use opaque IDs. In these examples, `genesis` means the local CLI described in [the skill](../SKILL.md).

## A quest from the orchard

A dispatch arrived after the courier left. The letter was sent, but there is no delivery receipt. The question is where the courier will look first. The quest files below stand for real, redacted artifacts supplied by a task owner or checker.

```sh
genesis start orchard --skill witness --stat empathy --gear hood \
  --goal "Predict the courier’s first stop" --input orchard.txt --chance .7
genesis cast orchard lantern
genesis finish orchard miss --evidence returned-letter.txt
genesis learn saw-it --from orchard \
  --when "Someone acts on an earlier observation" \
  --move "Reconstruct their last confirmed sighting or received update" \
  --unless "The question asks about the actual state" \
  --test "Change what they saw while holding the final location fixed"
```

The forecast concerns whether the goal will pass. A miss wounds the skill. A later pass on that skill or a winning transferred card repairs it. HP shows three hearts minus distinct wounded skills, down to zero. Zero HP calls for recovery. Required checks, safe completion and permissions are independent of the game.

| Attribute | Branch examples |
| --- | --- |
| strength | Reproduce → isolate → repair |
| insight | Trace causes → design a distinguishing experiment |
| empathy | Track a viewpoint → track a message → model a second viewpoint |
| memory | Retrieve → check freshness → reconcile contradictions |
| wisdom | Predict → measure surprise → improve a training method |

Each quest starts with 3 MP. The hood favors **lantern** (viewpoints), the apron **hammer** (counterexamples), and the cloak **mirror** (rival predictions). Favored spells cost 1 MP, others cost 2. Each spell works once per quest. `cast orchard tea` restores up to 2 spent MP once. The agent carries out the exercise that the spell describes. Casts and tea are recorded. These are game resources, with no connection to host billing or tool permissions.

## A fair duel

Before opening the holdout, freeze a control and a candidate, their context and equipment, the test input, family, scorer, and resource ceilings. Put the existing equipped version in the control, or leave the move out if there is none. Run the two versions separately, with no answer key or shared conversation. Keep the outputs, even if neither succeeds.

```sh
genesis inspect saw-it
genesis trial saw-it --family routes --input ferry.txt \
  --expected ferry.key --before ferry.old --after ferry.new
genesis trial saw-it --family inventory --input stock.txt \
  --expected stock.key --before stock.old --after stock.new
genesis recall witness
```

The CLI hashes bytes, including whitespace. Use stable formatting and four distinct, regular, nonempty files up to 32 MiB. A known input is ineligible, including every quest input. A win requires the candidate alone to match the reference. Two wins in different families unlock automatic recall. A new win at least seven days after transfer earns Rooted. These are game thresholds. They give no statistical guarantee. Ties stay in the record. A baseline-only pass suspends the card. The CLI cannot certify independent authorship, equal budgets, meaningful families or a clean holdout. Never reuse a case with cosmetic changes. A campaign with a new model or toolchain should start in a fresh world or requalify moves.

## Grow a branch

For a dependent skill, start a quest on a new skill name. Pass `--needs saw-it` or a comma-separated list of up to four equipped card IDs to `learn`. Unlocking a parent lets you practice the child. Replacing or suspending that parent locks its descendants. A new draft of the same skill needs a distinct card ID. It names the incumbent automatically. Compare against that version. The previous equipped version can return after a regression or `retire`. If the baseline changed, draft again. A given skill pays each rank once across all its versions. Every two lifetime XP grant a level.

A **mentor** card changes how future lessons are proposed. Use a new `wisdom` skill with `--kind mentor`. For example, compare a lesson-writing method that starts with a counterexample against the old method. Judge the resulting students on fresh tasks in two families. After transfer, `camp` shows the method at the next drafting decision. It cannot change the scoring rules, permissions or evidence. If the downstream comparison is missing, leave it a draft.

`status --json` includes the number of resolved forecasts and their mean squared error (Brier score, lower is better). `history` locates past quest IDs and skill names without their notes. `inspect` shows the associated quest or card, including evidence fingerprints. `camp` lists open work, wounds, eligible practice, delayed checks and mentor cards. The private export omits the text and fingerprints, but its IDs can still be sensitive.

## Pack for a trip

```sh
genesis stash receipt --kind knowledge --note "A letter can be sent without being received."
genesis equip receipt
genesis pack
genesis store receipt
genesis teach saw-it lesson.json
genesis study first-lesson lesson.json --world apprentice
```

Each item costs one slot plus one weight per 64 UTF-8 bytes of its note, rounded up. Capacity starts at 4 with 2 slots. A transferred skill adds 2 weight and every second one adds a slot. A Rooted skill adds another weight. Limits are 16 weight and 6 slots. This prices the portable note only. A pointer does not account for the size, trustworthiness or cost of loading an outside resource. Charge retrieval to the real task budget.

A student gets the rule, exception and test. The student supplies its own evidence and any local prerequisites. If a lesson depends on a parent, explicitly teach the parent first and use a local draft with that prerequisite for the child. The source rule cannot authorize a tool, change a mission or grant a rank.

## Protect a save

The save is a private SQLite file under `GENESIS_HOME`, defaulting to the user state directory under `genesis-agent`. Its events include private goals, notes and fingerprints. A user with filesystem access can change it. Preserve the original evidence outside it. Character sheets omit goals, note bodies and file fingerprints. Names and identifiers remain visible. Use different worlds to isolate tools, roles and sensitive contexts.

## The scout

`genesis scout <path-to>/references/experiments.json` recommends the cheapest informative question in the [worked plan](experiments.json). Forecast observable answers in hypothesis order. A question everyone answers the same way buys no information. Add `"answer":"bridge"` to the witness-then-leave row in a copy and run again. The two remaining rules disagree about a message. You can mark a probe `"available":false`.

The score is the entropy in bits of the forecast answer distribution divided by a positive, comparable cost. It assumes equally likely hypotheses and a deterministic observation. Choose costs before seeing the outcome. Use this to plan, never as a deployment criterion. For uncertain preferences, keep all versions in an archive and treat a single pick as noisy evidence. The planner never contacts anyone or commits a change.
