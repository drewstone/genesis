# Can a smaller index still find every supporting session?

This directory implements the [frozen retrieval plan](design.md). The only local verification used a synthetic history. It establishes that the scorer handles the tested examples. It supplies no LongMemEval result.

## Reproduce

Use Python 3.10 or newer with the standard-library SQLite binding and [FTS5](https://www.sqlite.org/fts5.html). No packages, account, model or network are needed by either script. Work from this directory.

```sh
python3 -B calibrate.py
```

The calibration passed with SQLite 3.42.0. It covers an older matching session, absent terms, metadata isolation, stemming, tie order, multiple required sources, a fact supplied only by the assistant, duplicate turn hits, label errors, uncertainty arithmetic and the three decision boundaries.

For a full measurement on an authorized evaluation host, supply the [pinned LongMemEval-S cleaned file](https://huggingface.co/datasets/xiaowu0162/longmemeval-cleaned/blob/98d7416c24c778c2fee6e6f3006e7a073259d48f/longmemeval_s_cleaned.json). Its [release metadata](https://huggingface.co/api/datasets/xiaowu0162/longmemeval-cleaned/tree/98d7416c24c778c2fee6e6f3006e7a073259d48f) records 277,383,467 bytes and SHA-256 `d6f21ea9d60a0d56f34a05b609c79c88a451d2ae03597821ea3d5a9678c3a442`. Allow several GB of free memory. The program loads the JSON array before ranking and closes each temporary in-memory database after one query.

```sh
python3 -B measure.py /path/to/longmemeval_s_cleaned.json > results.json
```

Use a new output path. Shell redirection truncates an existing file. Retain the first completed report, its script and the plan together. The program checks the plan and dataset digests and validates the roster before ranking. It prints one JSON document only on success. A changed input, duplicate or missing label, unknown role, inconsistent history or unavailable FTS5 is a stop condition. Record the failure. Do not repair the benchmark silently or retune the contrast after observing scores.

## What the two indexes see

Follow the [release schema](https://github.com/xiaowu0162/LongMemEval) and [authors’ abstention rule](https://github.com/xiaowu0162/LongMemEval#memory-retrieval). Of 500 unique questions, 30 have IDs ending in `_abs`. Score all 470 remaining questions. Map their reference session IDs to positions only for grading. Dates establish array alignment. The array itself fixes chronology.

* Build one fresh contentless FTS5 table per question and method. The primary methods `user` and `full` have one document per session, including empty documents. Join the chosen messages in original order with one newline. Index only message content. Neither the IDs, dates, roles, answers, turn annotations nor question types become terms.
* Lowercase the question. Keep distinct runs of Unicode alphanumerics, splitting on underscores and punctuation. Quote each term and combine with OR. Deduplicate before stemming. Apply the same [Porter tokenizer over unicode61](https://www.sqlite.org/fts5.html#porter_tokenizer) at index and query time. Use SQLite’s default [BM25](https://www.sqlite.org/fts5.html#the_bm25_function), lower scores first. Break ties by newest session position, then fill remaining positions with nonmatches newest first. A termless question gets the recency order.
* Diagnostics use pure recency (`latest`), the best-scoring individual turn per session (`turn_full` and `turn_user`), and equal reciprocal rank fusion (`rrf60`). Sum `1 / (60 + rank)` over the two complete session rankings, starting at rank one and including fallback positions. Use exact rational arithmetic for fusion ties. These diagnostics cannot replace the primary comparison.

## Audit the decision

`audit` holds each question’s one-based row in the original file, family, all reference positions, all six complete rankings and four sets of index measurements. Session positions are one-based within that question’s history. Rows are linkable to the release. The output omits conversation text, question text, source IDs and answers.

`overall` and `by_family` report question-weighted means. A win at five requires **every** source in the first five distinct sessions. Also inspect any source at five, the fraction of sources at five averaged across questions, and complete coverage at one and ten. `user_only_wins` and `full_only_wins` count discordant outcomes. Ties include both successes and both failures.

`primary_user_minus_full` gives the paired difference in percentage points. The exact two-sided McNemar calculation doubles the smaller fair-binomial tail, capped at one. For the percentile interval draw 470 paired differences with replacement per replicate in source order using repeated `random.Random(20261220).choice`. Take the 250th and 9,750th sorted sums among 10,000 replicates and convert to percentage points. Use unrounded values for the decision.

Try an opt-in user-only index only if all three checks pass.

1. Total user input UTF-8 bytes are at most 25% of full input bytes, counting separators.
2. The lower paired confidence limit exceeds −3 percentage points.
3. Every family’s point difference is at least −10 percentage points.

`index_totals` sums per-question measurements. `sqlite_database_bytes` is [page count](https://www.sqlite.org/pragma.html#pragma_page_count) times page size after commit, including schema, FTS metadata and free pages. The empty database baseline and free bytes are separate fields. Subtract free bytes for occupied pages. These logical SQLite sizes include repeated table overhead across questions. They do not measure filesystem allocation, shared storage, source retention or billing. The decision uses input bytes only.

Repeated histories and question templates limit the interpretation of both uncertainty summaries. This test measures retrieval on a fixed collection. It cannot establish answer quality, actual memory use, assistant-fact preservation on other histories or the value of deleting records. Even a positive decision preserves access to the original sources.
