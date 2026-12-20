# Which side of a conversation earns space in the index?

20 December 2026 · local analysis plan frozen before ranking the public dataset · no external preregistration

## Decision and prediction

Genesis needs a small searchable memory. A person's words are often dense with constraints, while assistant replies repeat them or bury them among examples. An index of just the user's words might retrieve the right sessions at a fraction of the cost. It can also miss the only place a decision was recorded.

Use [LongMemEval-S cleaned](https://huggingface.co/datasets/xiaowu0162/longmemeval-cleaned/tree/98d7416c24c778c2fee6e6f3006e7a073259d48f) at the listed release. [The authors](https://github.com/xiaowu0162/LongMemEval#memory-indexing-and-retrieval) exclude the 30 abstention questions for retrieval. Require the other 470. A question wins only when *all* its reference sessions occur in the first five distinct retrieved sessions. No answer generation. Each question has a private index over its own history. Identifiers, gold turn tags, question type and answers must never be searchable. Return chronology by array position only, most recent first on ties. Mark missing evidence as an error.

**Primary contrast.** Rank sessions using SQLite FTS5 BM25 over user messages only versus both roles, one document per session. Search the same deduplicated alphanumeric question terms with OR, porter stemming and no learned stop list. No embeddings or language model. No-hit slots go to the newest remaining sessions. Use the difference in all-source coverage at five on paired questions. Report matched wins and losses, exact two-sided McNemar contrast and a percentile bootstrap over questions (10,000 draws, Python random.Random seed 20261220). Both inferential summaries condition on this question collection. Shared histories and generated templates restrict generalization.

The proposed bar for trying a small user-only *index* on opt-in historical imports is at most one quarter of the input UTF-8 bytes, a paired lower 95% limit above −3 percentage points, and no question type with a point loss over 10 percentage points. These are design choices. Even meeting them would leave the original source accessible. A loss concentrated on assistant recall calls for a way to recover assistant evidence. This is a retention decision, separate from whether a model can solve the tasks.

**Diagnostics.** Include latest five, mean fraction of sources recovered, at least one source, all-source at one and ten, and breakdown by family. Compare best individual turn per session and equal reciprocal rank fusion of the user and full rankings with constant 60, for hypothesis generation. Include all retrieved positions for exact audit without message content. Report search text bytes separately from actual SQLite index size. Shared-session sensitivity and reader QA are follow-up work.

**Checks.** Verify release checksum, bounds, and no missing question. Calibrate with a missing-term case, a matched target in an older session, a task requiring multiple sources, unique-session ranking, and an assistant-only fact. Reject mismatched, duplicate or unknown labels. No changes to the primary contrast after the first scores.
