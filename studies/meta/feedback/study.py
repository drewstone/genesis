"""Reproduce the feedback audit from pooled counts. Python standard library only."""

import json
from pathlib import Path


def check(ok):
    if not ok:
        raise ValueError("Inconsistent aggregate counts")


def validate_release(data):
    """Only the reviewed pooled tables and precision-limited scalars may leave the reducer."""
    panels = {"all", "earlier", "later", "strict", "include_long", "timed_earlier", "timed_later"}
    check(set(data) == panels | {"matched", "unmatched_known_session", "excluded_lexical", "private_checks_rounded"})

    def counts(block, names):
        check(set(block) == names and all(type(v) is int and v >= 0 for v in block.values()))

    for key in panels:
        block = data[key].copy()
        cells = block.pop("cells")
        check(type(cells) is list and len(cells) == (6 if key.startswith("timed_") else 4))
        check(all(type(n) is int and n >= 4 for n in cells))
        fields = {"sessions", "active_utc_days"}
        if key == "all":
            fields |= {"sessions_with_interrupt", "sessions_with_hit"}
        counts(block, fields)
    check(all(type(data[k]) is int for k in ("matched", "unmatched_known_session")))
    counts(data["excluded_lexical"], {"n", "interrupts", "earlier", "later"})
    private = data["private_checks_rounded"].copy()
    for k in ("session_se_pp", "day_se_pp"):
        errors = private.pop(k)
        check(set(errors) == {"recall", "precision", "contrast"})
        check(all(type(x) is float and 0 <= x <= 100 and x == round(x, 1) for x in errors.values()))
    for k in ("flag_delta_se", "lag_delta_se"):
        value = private.pop(k)
        check(type(value) is float and 0 <= value <= 1 and value == round(value, 4))
    check(set(private) == {"timed_flag_change_below_0_001", "omission_signs_stable"})
    check(all(type(value) is bool for value in private.values()))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b, strict=True))


def interrupted(panel):
    hit, false_alarm, missed, other = panel["cells"]
    alerts = hit + false_alarm
    corrections = hit + missed
    return {
        "turns": sum(panel["cells"]),
        "corrections": corrections,
        "flagged": alerts,
        "caught": hit,
        "recall": hit / corrections,
        "precision": hit / alerts,
        "unflagged_rate": missed / (missed + other),
    }


def brier(early, late):
    """Fit a constant and per-bucket rates on earlier turns. Score later turns only."""
    a, b = early["cells"], late["cells"]
    check(len(a) == len(b) and len(a) % 2 == 0)
    base = sum(a[::2]) / sum(a)
    rates = [yes / (yes + no) for yes, no in zip(a[::2], a[1::2], strict=True)]

    def losses(ps):
        return [cost for p in ps for cost in ((1 - p)**2, p**2)]

    const, proxy = losses([base] * len(rates)), losses(rates)
    changes = [p - c for p, c in zip(proxy, const, strict=True)]
    delta = dot(changes, b) / sum(b)
    result = {
        "fit_turns": sum(a),
        "score_turns": sum(b),
        "constant_rate": base,
        "bucket_rates": rates,
        "constant_brier": dot(const, b) / sum(b),
        "proxy_brier": dot(proxy, b) / sum(b),
        "delta": delta,
    }
    return result


def analyze(data):
    validate_release(data)
    names = ("all", "earlier", "later", "strict", "include_long")
    tables = {key: interrupted(data[key]) for key in names}
    whole = tables["all"]
    check(data["all"]["cells"] == [x + y for x, y in zip(
        data["earlier"]["cells"], data["later"]["cells"], strict=True)])
    check(data["all"]["sessions"] == data["earlier"]["sessions"] + data["later"]["sessions"])
    check(data["matched"] + data["unmatched_known_session"] == whole["turns"])
    check(tables["strict"]["turns"] <= tables["include_long"]["turns"] <= data["matched"])
    check(sum(data["timed_earlier"]["cells"] + data["timed_later"]["cells"]) <= tables["strict"]["turns"])

    unknown = data["excluded_lexical"]
    check(unknown["n"] == unknown["earlier"] + unknown["later"])
    u, v = unknown["interrupts"], unknown["n"] - unknown["interrupts"]
    hits, positives = whole["caught"], whole["corrections"]
    return {
        "panels": tables,
        "risk_difference": whole["precision"] - whole["unflagged_rate"],
        "private_checks_rounded": data["private_checks_rounded"],
        "same_budget_perfect_targeting_recall": min(whole["flagged"] / positives, 1),
        "same_budget_uniform_expected_hits": whole["flagged"] * positives / whole["turns"],
        "recall_bounds_if_fallback_unknown": [hits / (positives + v), (hits + u) / (positives + u)],
        "later_interrupt": brier(data["earlier"], data["later"]),
        "timed_lag": brier(data["timed_earlier"], data["timed_later"]),
    }


if __name__ == "__main__":
    counts = json.loads(Path(__file__).with_name("counts.json").read_text())
    print(json.dumps(analyze(counts), indent=2, allow_nan=False))
