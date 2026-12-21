# Genesis skill tree

Open the private HTML file and go to **Engineering**. Follow **Hill climbing → Compute infrastructure → Burst creation** to see what past work found. Press **R** to inspect the underlying forecasts. Open a source link to see the function name, location and revision. The [atlas](skill-atlas.md) includes possible actions across six disciplines. The [practice guide](practice.md) describes how to reverse engineer a technique and try it on different material.

**Gold** marks the selection. **Teal** marks a branch with records. An open star is a possible direction for practice. Color carries no guarantee of competence. The same forecast can point to several functions. Counts roll up from the unique forecasts under the parent, never from summing child badges.

- Use the arrow keys, then **Enter**. Click an emblem once to select, again to enter. **Esc** goes up. The center opens the backpack at the root and goes back inside a branch. Click an ancestor in the breadcrumb to jump back.
- Press **/** to look for a skill, lesson, function or forecast. Press **[** or **]** for another page on a crowded branch.
- **Journal** shows history, the broader atlas, how the data was built, and any attached replay and profile. **Sky map** returns to the current branch.
- **Trials** opens an optional blind comparison of real replies. Read the brief and decide before revealing the names. Your choice remains in the open tab. The viewer never sends it or changes a grade.
- **Backpack** shows the personal save. Expand a stored item to see the note. Choose a lesson, read its exception and open the practice brief before copying it into a new session. Treat source notes as claims to inspect.

## What grows

There are three different records of learning.

1. The **archive** is evidence about work in a repository. It knows what happened, where to look and sometimes why a method could work. It rarely establishes who was responsible.
2. An **AgentProfile** packages a proposed way of working. The specialist contains a measurement procedure, summaries, counts and opaque example keys. The [materializer](../lab/profile.mjs) keeps existing harness settings and adds resources and instructions. The packaged role does not have the private save, model weights, spending authority or an automatic promotion.
3. The **character** projects one local SQLite event history. A correction can become a move in practice. A win on a fresh paired case can improve its rank. Transfer to another family and later retention are stronger requirements. [The shared rules](../plugins/genesis/skills/genesis/scripts/rules.js) own the ranks, health, inventory weight, spell costs and XP. The viewer only reads them.

Health decreases with unresolved skill failures. XP is the sum of the best ranks reached on each skill. The current level is one plus the integer part of XP divided by two. A regression can suspend a lesson even while lifetime XP remains. Mana belongs to an open task. Weight and mana are bookkeeping units in this ruleset. They have no fixed conversion to tokens, context length, money or latency. For a real-world interpretation we would need to calibrate those costs on held-out work.

A **lesson** and a **proven technique** are different milestones. A comparison here is an exact file-content check. Its strength depends on who chose the expected output, how fresh the case is and whether the check covers the actual product. A benchmark passing with the wrong result, or a critic liking an answer, is weak evidence. Keep uncertain cases visible.

## Offline onboarding

```mermaid
flowchart TD
  R[Pinned software repository] --> A[Read only committed climb records]
  A --> T[Bound time and deduplicate IDs]
  T --> I[Explicit list of eligible IDs]
  S[Local turn index on each machine] --> L[Extract exact mentions by role and time]
  I --> L
  L --> J[Join hashed session keys]
  T --> J
  J --> C[Pair forecast and outcome]
  C --> U[Unresolved or inconsistent]
  C --> V[Recompute target against measured result]
  V --> H[Check commit and measurement chronology]
  V --> K[Propose a skill path]
  R --> F[Cross-reference matching declarations]
  K --> B[Private field guide]
  F --> B
  U --> B
  H --> D[Compare retrieval and forecasting rules over time]
  H --> P[Pack reviewed lessons and counts]
  P --> X[Compare profiles on fresh work]
  X --> Q[Record evidence in one Genesis save]
  Q --> B
  D --> B
```

### Inputs and trust

- [Source adapter](../lab/tree/sources.py) reads Git objects at a selected commit. It accepts `.agent/climb.jsonl` and individual JSON entries under `.agent/climb/`. This adapter is specific to performance work. An unrelated checkout needs an adapter and a way to adjudicate outcomes.
- Both timestamps and integration history matter. Use a half-open UTC interval. Exclude missing or late landings before resolving duplicates or closures. A backdated late closure must not erase a timely result. First-parent commit time is evidence of ordering, with the usual limitations of Git clocks and rewritten history. The integration scan starts two days early and omits rows whose landing cannot be established.
- [Session matching](../lab/tree/sessions.py) reads the existing local index and its row shards. It keeps the earliest in-window mention per harness, hashed session, referenced ID and role. Rows mentioning more than six distinct selected IDs are treated as bulk material. Counts of indexed entries can include copies across machines. Hashing is pseudonymization. A command can mention an experiment without establishing who wanted it or whether it ran.
- A scored pair needs a single later close, matching metric and unit, a measured finite value, positive sample count, supported threshold and matching verdict. Void, conflicting, unresolved, computed, missing and disputed records remain outside the hit rate. A hit uses the point estimate. A confidence interval may still straddle the decision threshold. Several forecasts can share a result.
- A strict example also needs separate first-parent integrations in time and ancestry order with the prediction available before measurement began and the end no later than the closing record and its landing. Only these examples enter the packaged counts. Reviewed teaching notes are keyed by both Git blobs. The packer constructs instructions from checked-in text. Raw source prose and session text cannot turn themselves into instructions.
- The [branch function](../lab/tree/retrieval.py) matches a small set of ordered terms in the goal and proposes an area, topic and sometimes a runtime. Ambiguous work remains under Review. A unique matching TypeScript declaration in the selected API source tree is a reference at that revision. It cannot establish which code ran, changed, or caused an effect.
- The platform vocabulary is human-designed. The viewer currently includes the proposed skill atlas, a measured engineering branch, optional Braid reviews under Reason, and saved moves under Learning. It does not infer general ability from frequency or assign past wins to the selected model.

### Build a private guide

Run these commands at the Genesis checkout. Use a private output directory outside Git. Set `REPO` to the local checkout containing the ledger. Select a suitable revision and adjust the four dates for another study. The Python steps use the standard library, with NumPy needed for vector scoring. Profile commands also require the [lab packages](../lab/package.json). Use a Node installation with `node:sqlite` for character history.

```sh
set -eu
umask 077
: "${REPO:?Set REPO to the sandbox checkout}"
out="$(mktemp -d)"
rev="$(git -C "$REPO" rev-parse HEAD)"
start=2026-11-21T00:00:00Z
end=2026-12-21T00:00:00Z
./genesis tree refs "$REPO" "$out/refs.private.json" --rev "$rev" --start "$start" --end "$end"
python3 -B lab/tree/sessions.py "$out/refs.private.json" "$out/links.private.json"
./genesis tree build "$REPO" "$out/ledger.private.json" --rev "$rev" --start "$start" --end "$end" \
  --trace "$out/links.private.json"
data="$out/ledger.private.json"
./genesis tree lookup "$data" 'fenceBesidePop()' --exact
./genesis tree lookup "$data" 'burst creation' --before 2026-12-18T00:00:00Z
./genesis tree replay "$data" "$out/replay.private.json" \
  --split 2026-12-14T00:00:00Z --hold 2026-12-18T00:00:00Z
./genesis tree view "$data" "$out/Guide.private.html" --results "$out/replay.private.json"
```

The two session steps are optional. Omit `--trace` for a ledger-only build. On another approved host, the session scanner needs only its local index and the ID request. Pass `--index` to override the default `~/.local/state/traces/turn-index/index.json`. Repeat `--trace` for reports with the same UTC bounds. The scan does not rebuild the index or claim complete access to unindexed, deleted or unreadable conversations.

The guide embeds private project descriptions, record identifiers and any explicitly attached study or save. The viewer embeds its fonts and artwork and works offline. The only ordinary opening action is a local file read. Following a study link or copying a brief is an explicit user action. Keep the snapshot private.

### Exact, lexical and semantic lookup

An exact goal or a referenced function name is the first lookup. The next step is a word-based BM25 ranking boosted by the length of the shared path below the fixed trunk. The result shows observation counts on successive prefixes. Current source links and snapshot blob pointers disappear with `--before`. No automatic delegation follows a match. If no adequate lexical or exact evidence exists, abstention is a valid answer.

For optional dense search use an existing local [EmbeddingGemma](https://ai.google.dev/gemma/docs/embeddinggemma) GGUF and installed [node-llama-cpp](https://node-llama-cpp.withcat.ai/). Set `GENESIS_EMBEDDING_GEMMA` to the file and `GENESIS_LLAMA_JS` to its JavaScript entry point if they are outside the [default locations](../lab/tree/embed.mjs). This process requests no downloads. Index text comes from the ledger. An arbitrary new query requires its own embedding.

```sh
q='Make parallel sandbox creation cheaper without increasing cold start latency'
./genesis tree requests "$data" "$out/requests.private.json" --query "$q"
node lab/tree/embed.mjs "$out/requests.private.json" "$out/vectors.private.jsonl"
./genesis tree lookup "$data" "$q" --vectors "$out/vectors.private.jsonl"
./genesis tree replay "$data" "$out/dense.private.json" \
  --split 2026-12-14T00:00:00Z --hold 2026-12-18T00:00:00Z --vectors "$out/vectors.private.jsonl"
```

The optional third positional argument to `embed.mjs` is a previous local bank of the same model. Matching text digests reuse their vectors. A nearest vector always exists for a nonempty bank. Treat its suggestions as leads even when the top-level decision abstains.

During replay each question sees only previously integrated records whose measurement and closure were available before the earlier of the question timestamp and its landing. The earlier records must also precede the question in first-parent order. The frozen analysis imposes an additional cutoff at the hold boundary. The primary target is agreement on both metric and unit. The separate instrument experiment asks whether a recognizable tool from a measurement appeared among the first three suggestions. Neither score measures successful problem solving.

### Pack, compare and follow

```sh
./genesis tree pack "$data" "$out/scout.profile.json"
./genesis tree pack "$data" "$out/challenger.profile.json" --verify-outcomes
./genesis tree view "$data" "$out/Profile.private.html" --profile "$out/scout.profile.json" \
  --challenger "$out/challenger.profile.json" --results "$out/replay.private.json"
```

The second profile adds a check for equivalent work and competing causes. The [packer](../lab/tree/pack.mjs) verifies the canonical profile and materialization plans for Codex, Claude Code and OpenCode. A plan verifies what gets installed. Separate Braid receipts are needed for evidence about what ran. A profile compiled on the whole window includes later results. A historical search replay therefore cannot establish the profile's value on that window.

`--study` attaches a reviewed `genesis-braid-study-v1` packet with profile digests and per-task briefs, anonymized labels, complete replies, per-check bits, reviewer notes and receipt fingerprints. The [loader](../lab/tree/cli.py) checks links, score arithmetic and receipt uniqueness. Authenticating the raw runs and deciding whether a rubric is fair remain independent responsibilities. For a corrected archive the historical fingerprint can be preserved only when the full portable role still reproduces with that fingerprint. Both fingerprints are shown.

A review can have an optional `retrospective` on a task, shown only after the reveal. Use `title`, `observation`, `boundary` and `sources` with a title and GitHub issue or pull request URL per source. State whether the observed result predated the trial. These reviewer annotations are separate from the original blind grading. A link opens only when selected.

For an existing world, `--world` includes selected personal notes, moves, task outcomes and their counters. `--life` instead accepts a static `genesis status --json` snapshot with fewer fields. Use the same `GENESIS_HOME` and world as the writing agent.

```sh
./genesis tree watch "$data" --world "$WORLD" --profile "$out/scout.profile.json" --open
```

Open **Backpack → Use in my chat** in the live viewer. Review the text before copying it. Paste it along with one real task in the agent you already use on this machine. The instructions point the agent to the same save. They include local paths and omit the task history. The agent still needs access through its existing permissions. Copying the text sends nothing and starts no task. This action is absent from offline exports.

The watch command runs a foreground server on a random IPv4 loopback port with a private address. The browser refreshes a read-only projection of the existing save while visible. Stop with Ctrl-C. There is no remote login, background installer, task launcher, or write endpoint. Treat the local URL as private. The historical ledger and packaged profile stay fixed until rebuilt. A recording agent must write explicit [Genesis events](../plugins/genesis/skills/genesis/references/play.md) to this same world. A user can work normally with another agent, but a conversation alone does not create a learning event.

### Verify

```sh
python3 -B -m unittest discover -s lab/tree
node tests/journey.mjs
./genesis proof
```

If you have a local Playwright and Chromium installation, run `node tests/tree.cjs "$out/Guide.private.html"` on a fresh export. Set `GENESIS_TEST_CHROMIUM` to an existing executable if needed. The browser journey exercises the keyboard, search and backpack at desktop and phone sizes. It also checks the lesson and blind review when available and fails on unexpected network requests.

The tests cover late arrivals, disputed results, duplicate sources, earlier-only lookup, session-link privacy, instruction boundaries and rank arithmetic. The viewer uses Source Sans 3 and Cinzel. Their licenses are in [the artwork directory](../lab/tree/art) and in the exported file.
