"""Offline, pinned LongMemEval-S retrieval audit. See design.md before interpreting results."""
import argparse
from contextlib import closing
from fractions import Fraction
from hashlib import sha256
import json
from math import comb
from pathlib import Path
import platform
import random
import re
import sqlite3
import sys

HERE = Path(__file__).resolve().parent
PLAN = "9bfb7dffce3be3b6fe0b3f92ba8e63b4db184ca4366b884528ce6ea161760b96"
REVISION = "98d7416c24c778c2fee6e6f3006e7a073259d48f"
SIZE = 277_383_467
SHA = "d6f21ea9d60a0d56f34a05b609c79c88a451d2ae03597821ea3d5a9678c3a442"
FAMILIES = {"single-session-user", "single-session-assistant", "single-session-preference",
            "temporal-reasoning", "knowledge-update", "multi-session"}
INDEXES = ("user", "full", "turn_user", "turn_full")
METHODS = INDEXES + ("latest", "rrf60")
SEED, DRAWS = 20261220, 10_000


def require(ok, message):
    if not ok:
        raise ValueError(message)


def text(value):
    return isinstance(value, str) and bool(value.strip())


def labels(values, where):
    require(isinstance(values, list) and values and all(map(text, values)), "Invalid " + where)
    require(len(set(values)) == len(values), "Duplicate " + where)


def roster(rows):
    """Validate the complete roster before any ranking. Dates never affect order."""
    require(isinstance(rows, list), "Expected the cleaned JSON array")
    labels([row["question_id"] for row in rows], "question ID")
    scored = []
    for i, row in enumerate(rows, 1):
        where = f"in row {i}"
        require(row["question_type"] in FAMILIES, f"Unknown family {where}")
        if row["question_id"].endswith("_abs"):
            continue
        ids, gold = row["haystack_session_ids"], row["answer_session_ids"]
        sessions, dates = row["haystack_sessions"], row["haystack_dates"]
        labels(ids, "session ID " + where)
        labels(gold, "evidence ID " + where)
        require(isinstance(sessions, list) and isinstance(dates, list)
                and len(ids) == len(sessions) == len(dates), f"Mismatched session arrays {where}")
        require(set(gold) <= set(ids), f"Missing evidence {where}")
        require(text(row["question"]), f"Empty question {where}")
        for session in sessions:
            require(isinstance(session, list) and session, f"Empty session {where}")
            for turn in session:
                require(turn["role"] in ("user", "assistant") and isinstance(turn["content"], str),
                        f"Unknown role or malformed message {where}")
        scored.append((i, row))
    require(len(rows) == 500 and len(scored) == 470, "Expected 470 answerable plus 30 abstentions")
    require({r["question_type"] for _, r in scored} == FAMILIES, "Missing scored family")
    return scored


def load(path):
    require(sha256((HERE / "design.md").read_bytes()).hexdigest() == PLAN, "Plan changed")
    require(path.stat().st_size == SIZE, "Wrong release size")
    data = path.read_bytes()
    require(sha256(data).hexdigest() == SHA, "Wrong release checksum")
    return roster(json.loads(data))


def query(question):
    terms = dict.fromkeys(re.findall(r"[^\W_]+", question.lower()))
    return " OR ".join(f'"{term}"' for term in terms)


def documents(sessions, method):
    """Yield only source positions and text. A position is never an FTS column."""
    for pos, session in enumerate(sessions, 1):
        messages = [t["content"] for t in session if method.endswith("full") or t["role"] == "user"]
        if method.startswith("turn_"):
            for message in messages:
                yield pos, message
        else:
            yield pos, "\n".join(messages)


def rank(sessions, expr, method):
    """One private contentless FTS database. Best (lowest) BM25 per session."""
    require(method in INDEXES, "Unknown index")
    docs = list(documents(sessions, method))
    best = {}
    with closing(sqlite3.connect(":memory:")) as db:
        db.execute("PRAGMA page_size=4096")
        db.execute("PRAGMA temp_store=MEMORY")
        db.execute("CREATE VIRTUAL TABLE ft USING fts5(body, content='', tokenize='porter unicode61')")
        page_size = db.execute("PRAGMA page_size").fetchone()[0]
        empty = db.execute("PRAGMA page_count").fetchone()[0]
        db.executemany("INSERT INTO ft(rowid,body) VALUES (?,?)",
                       ((i, msg) for i, (_, msg) in enumerate(docs, 1)))
        db.commit()
        pages = db.execute("PRAGMA page_count").fetchone()[0]
        free = db.execute("PRAGMA freelist_count").fetchone()[0]
        if expr:
            for rowid, score in db.execute("SELECT rowid, bm25(ft) FROM ft WHERE ft MATCH ?", (expr,)):
                pos = docs[rowid - 1][0]
                best[pos] = min(score, best.get(pos, score))
    hits = sorted(best, key=lambda p: (best[p], -p))
    order = hits + [p for p in range(len(sessions), 0, -1) if p not in best]
    return order, {
        "documents": len(docs), "matched_sessions": len(hits),
        "input_utf8_bytes": sum(len(msg.encode("utf-8")) for _, msg in docs),
        "sqlite_database_bytes": page_size * pages,
        "sqlite_free_bytes": page_size * free,
        "sqlite_empty_database_bytes": page_size * empty,
    }


def fusion(user, full):
    score = {pos: Fraction(1, 60 + i) for i, pos in enumerate(user, 1)}
    for i, pos in enumerate(full, 1):
        score[pos] += Fraction(1, 60 + i)
    return sorted(score, key=lambda p: (-score[p], -p))


def audit(number, row):
    expr = query(row["question"])
    sessions = row["haystack_sessions"]
    order, costs = {}, {}
    for method in INDEXES:
        order[method], costs[method] = rank(sessions, expr, method)
    order["latest"] = list(range(len(sessions), 0, -1))
    order["rrf60"] = fusion(order["user"], order["full"])
    require(all(sorted(order[k], reverse=True) == order["latest"] for k in METHODS),
            f"Invalid session permutation in row {number}")
    positions = {key: i for i, key in enumerate(row["haystack_session_ids"], 1)}
    gold = sorted(positions[key] for key in row["answer_session_ids"])
    return {"row": number, "family": row["question_type"], "sources": gold,
            "rankings": order, "indexes": costs}


def coverage(record, method):
    gold, ranked = set(record["sources"]), record["rankings"][method]
    hits = len(gold.intersection(ranked[:5]))
    return {"all_at_1": int(gold.issubset(ranked[:1])),
            "all_at_5": int(hits == len(gold)), "all_at_10": int(gold.issubset(ranked[:10])),
            "any_at_5": int(hits > 0), "fraction_at_5": hits / len(gold)}


def paired(records):
    return [coverage(r, "user")["all_at_5"] - coverage(r, "full")["all_at_5"] for r in records]


def describe(records):
    metrics, costs = {}, {}
    for method in METHODS:
        cells = [coverage(r, method) for r in records]
        metrics[method] = {k: sum(x[k] for x in cells) / len(cells) for k in cells[0]}
    for method in INDEXES:
        sizes = [r["indexes"][method] for r in records]
        costs[method] = {k: sum(x[k] for x in sizes) for k in sizes[0]}
    delta = paired(records)
    return {"n": len(records), "coverage": metrics, "index_totals": costs,
            "user_only_wins": delta.count(1), "full_only_wins": delta.count(-1),
            "ties": delta.count(0), "delta_pp": 100 * sum(delta) / len(delta)}


def mcnemar(wins, losses):
    n = wins + losses
    tail = sum(comb(n, j) for j in range(min(wins, losses) + 1))
    return min(1.0, (2 * tail) / (2**n))


def bootstrap(delta):
    rng = random.Random(SEED)
    n = len(delta)
    draws = sorted(sum(rng.choice(delta) for _ in range(n)) for _ in range(DRAWS))
    return [100 * draws[i] / n for i in (249, 9749)]


def decision(totals, lower_pp, families):
    user, full = (totals[k]["input_utf8_bytes"] for k in ("user", "full"))
    require(full > 0, "Empty full-text corpus")
    checks = {
        "input_bytes_at_most_quarter": 4 * user <= full,
        "paired_lower_above_minus_3_pp": lower_pp > -3,
        "no_family_loss_above_10_pp": all(r["delta_pp"] >= -10 for r in families.values()),
    }
    return {"user_to_full_input_ratio": user / full, "checks": checks,
            "bar_met_for_opt_in_trial": all(checks.values())}


def evaluate(path):
    rows = load(path)
    records = [audit(i, row) for i, row in rows]
    overall = describe(records)
    families = {name: describe([r for r in records if r["family"] == name])
                for name in sorted(FAMILIES)}
    ci = bootstrap(paired(records))
    return {
        "protocol": {"design_sha256": PLAN, "script_sha256": sha256(Path(__file__).read_bytes()).hexdigest(),
                     "release": REVISION, "data_sha256": SHA, "file_bytes": SIZE,
                     "python": platform.python_version(), "sqlite": sqlite3.sqlite_version,
                     "excluded_abstentions": 500 - len(records), "bootstrap_seed": SEED,
                     "bootstrap_draws": DRAWS},
        "overall": overall, "by_family": families,
        "primary_user_minus_full": {
            "delta_pp": overall["delta_pp"], "ci95_pp": ci,
            "mcnemar_two_sided_p": mcnemar(overall["user_only_wins"], overall["full_only_wins"]),
            **decision(overall["index_totals"], ci[0], families),
        },
        "audit": records,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data", type=Path, help="Pinned longmemeval_s_cleaned.json")
    report = evaluate(parser.parse_args().data)
    json.dump(report, sys.stdout, separators=(",", ":"), allow_nan=False)
    print()
