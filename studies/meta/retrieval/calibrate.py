"""Small synthetic calibration. Never opens a conversation corpus or a service."""
from hashlib import sha256
from pathlib import Path
import sqlite3

import measure as m


def check(ok, reason):
    if not ok:
        raise AssertionError(reason)


def reject(rows, reason):
    try:
        m.roster(rows)
    except ValueError as error:
        check(reason in str(error), f"Wrong rejection, expected {reason}")
    else:
        raise AssertionError(f"Accepted {reason}")


def sample():
    sessions = [[{"role": "user", "content": "ordinary"}] for _ in range(7)]
    sessions[0] = [{"role": "user", "content": "ordinary", "has_answer": True},
                   {"role": "assistant", "content": "halibut"},
                   {"role": "assistant", "content": "halibut"}]
    return {"question_id": "secret", "question_type": "multi-session", "question": "halibut",
            "answer": "secret", "haystack_dates": ["secret"] * 7, "haystack_sessions": sessions,
            "haystack_session_ids": [f"secret{i}" for i in range(7)], "answer_session_ids": ["secret0"]}


def calibrate():
    check(sha256((m.HERE / "design.md").read_bytes()).hexdigest() == m.PLAN, "Design changed")
    try:
        m.load(Path(__file__))
    except ValueError as error:
        check("Wrong release size" in str(error), "Wrong release check")
    else:
        raise AssertionError("Unpinned input accepted")

    row = sample()
    recent = [7, 6, 5, 4, 3, 2, 1]
    check(m.query("Cat _OR_ cat café 21") == '"cat" OR "or" OR "café" OR "21"', "Terms")
    for question in ("secret answer has user assistant multi session secret0", "?!"):
        miss = m.audit(1, {**row, "question": question})
        check(all(order == recent for order in miss["rankings"].values()), "Metadata or fallback")
        check(all(idx["matched_sessions"] == 0 for idx in miss["indexes"].values()), "Spurious hit")

    hidden = m.audit(1, row)
    check(hidden["rankings"]["user"] == recent, "Assistant entered user index")
    check(hidden["rankings"]["full"] == [1, 7, 6, 5, 4, 3, 2], "Older hit or tie order")
    check(hidden["rankings"]["turn_full"] == hidden["rankings"]["full"], "Duplicate session")
    check(m.paired([hidden]) == [-1], "Paired direction")
    check(hidden["indexes"]["user"]["input_utf8_bytes"] == 7 * len(b"ordinary"), "User text bytes")
    full = hidden["indexes"]["full"]
    check(full["input_utf8_bytes"] == 7 * len(b"ordinary") + 2 * len(b"\nhalibut"), "Full text bytes")
    check(full["sqlite_database_bytes"] >= full["sqlite_empty_database_bytes"] > 0, "SQLite pages")
    check(m.fusion([1, 2], [2, 1]) == [2, 1], "Exact RRF tie")

    row["haystack_sessions"][1][0]["content"] = "running"
    row["question"] = "run OR halibut"
    row["answer_session_ids"].append("secret1")
    joint = m.audit(2, row)
    check(joint["rankings"]["user"][0] == 2, "Stemming or OR")
    check(m.coverage(joint, "user") == {"all_at_1": 0, "all_at_5": 0, "all_at_10": 1,
                                        "any_at_5": 1, "fraction_at_5": 0.5}, "Partial evidence")
    check(m.coverage(joint, "full")["all_at_5"] == 1, "Required both sources")
    check(m.describe([hidden, joint])["full_only_wins"] == 2, "Paired aggregation")
    check(m.bootstrap([-1, 0, 1]) == [-100, 100], "Bootstrap tails")
    check(m.mcnemar(0, 0) == 1 and m.mcnemar(6, 0) == 0.03125, "McNemar")

    def clears(user, lower, delta):
        sizes = {"user": {"input_utf8_bytes": user}, "full": {"input_utf8_bytes": 100}}
        return m.decision(sizes, lower, {"family": {"delta_pp": delta}})["bar_met_for_opt_in_trial"]

    check(clears(25, -2.99, -10) and not clears(26, 0, 0)
          and not clears(25, -3, 0) and not clears(25, 0, -10.01), "Decision boundaries")
    reject([row], "Expected 470")
    reject([row, row], "Duplicate question")
    reject([{**row, "question_type": "unknown"}], "Unknown family")
    reject([{**row, "haystack_dates": []}], "Mismatched session arrays")
    reject([{**row, "haystack_session_ids": ["same"] * 7}], "Duplicate session")
    reject([{**row, "answer_session_ids": ["secret0"] * 2}], "Duplicate evidence")
    reject([{**row, "answer_session_ids": ["missing"]}], "Missing evidence")
    reject([{**row, "answer_session_ids": []}], "Invalid evidence")
    row["haystack_sessions"][0][0]["role"] = "unknown"
    reject([row], "Unknown role")


if __name__ == "__main__":
    calibrate()
    print(f"Synthetic retrieval calibration passed (SQLite {sqlite3.sqlite_version})")
