"""Private-side reducer. Input is a frozen feature audit, never native transcripts."""

import argparse
import hashlib
import json
import math
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from study import brier, validate_release

DAY = 86_400_000
END = int(datetime(2026, 12, 20, 2, 43, tzinfo=timezone.utc).timestamp() * 1000)
START, CUT = END - 30 * DAY, END - 7 * DAY


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def verified_rows(root, name):
    manifest = {}
    for line in (root / "snapshot.sha256").read_text().splitlines():
        checksum, filename = line.split(maxsplit=1)
        manifest[filename] = checksum
    data = (root / name).read_bytes()
    require(hashlib.sha256(data).hexdigest() == manifest[name], "Input digest mismatch")
    return map(json.loads, data.splitlines())


def bucket(row, lag):
    if lag:
        return int(row["ms"] > 60_000) + int(row["ms"] > 300_000)
    return int(not row["interrupt"])


def panel(rows, *, lag=False):
    """Only pooled cells. The first member of each pair counts corrections."""
    counts = [0] * (6 if lag else 4)
    for row in rows:
        counts[2 * bucket(row, lag) + int(not row["corr"])] += 1
    return {
        "cells": counts,
        "sessions": len({r["id"] for r in rows}),
        "active_utc_days": len({r["t"] // DAY for r in rows}),
    }


def cluster_se(rows, influence, day=False):
    """Keep group contributions in memory. Return a single standard error."""
    sums = defaultdict(float)
    for r in rows:
        sums[r["t"] // DAY if day else r["id"]] += influence(r)
    g = len(sums)
    require(g > 1 and abs(sum(sums.values())) < 1e-10, "Invalid cluster influences")
    return math.sqrt(math.fsum(value ** 2 for value in sums.values()) * g / (g - 1))


def rate_errors(rows, day):
    x, y, z, w = panel(rows)["cells"]

    def recall(r):
        return r["corr"] * (r["interrupt"] - x / (x + z)) / (x + z)

    def precision(r):
        return r["interrupt"] * (r["corr"] - x / (x + y)) / (x + y)

    def contrast(r):
        return precision(r) - (not r["interrupt"]) * (r["corr"] - z / (z + w)) / (z + w)

    return {f.__name__: round(100 * cluster_se(rows, f, day), 1) for f in (recall, precision, contrast)}


def forecast_check(early, late, *, lag=False):
    """No omitted-session extrema or counts by session leave this function."""
    fit = brier(panel(early, lag=lag), panel(late, lag=lag))
    delta = fit["delta"]

    def influence(r):
        y = r["corr"]
        p = fit["bucket_rates"][bucket(r, lag)]
        loss_diff = (y - p) ** 2 - (y - fit["constant_rate"]) ** 2
        return (loss_diff - delta) / len(late)

    se = cluster_se(late, influence)
    stable = True
    for group in {r["id"] for r in early + late}:
        a, b = (panel([r for r in rows if r["id"] != group], lag=lag)
                for rows in (early, late))
        stable &= brier(a, b)["delta"] * delta > 0
    return delta, se, stable


def aggregate(root):
    indexed = defaultdict(list)
    for row in verified_rows(root, "cohorts.ndjson"):
        if row["h"] == "claude-code":
            indexed[row["id"], row["t"]].append(row)
    seen = set()
    judged, fallback = [], []
    for row in verified_rows(root, "../second-host/inventory.jsonl"):
        if row["kind"] != "label" or row["host"] != "mac" or not START <= row["t"] < END:
            continue
        key = row["id"], row["t"]
        require(key not in seen, "Duplicate canonical turn")
        seen.add(key)
        require(type(row["interrupt"]) is bool, "Nonbinary interruption")
        if row["detector"] == "lexical":
            # The fallback label itself is never used.
            fallback.append(row)
            continue
        require(row["detector"] == "model" and type(row["corr"]) is bool, "Unknown label")
        matches = indexed.get(key, [])
        require(len(matches) <= 1, "Ambiguous feature join")
        if matches:
            feature = matches[0]
            row["strict"] = feature["main"]
            row["include_long"] = feature["sensitivityLong"]
            row["ms"] = feature.get("b", {}).get("last")
            require(row["ms"] is None or row["ms"] >= 0, "Negative lag")
        judged.append(row)

    early = [r for r in judged if r["t"] < CUT]
    late = [r for r in judged if r["t"] >= CUT]
    overlap = {r["id"] for r in early} & {r["id"] for r in late}
    require(not overlap, "Temporal split is not session-disjoint")
    strict = [r for r in judged if r.get("strict")]
    timed = [r for r in strict if r["ms"] is not None]
    timed_early = [r for r in timed if r["t"] < CUT]
    timed_late = [r for r in timed if r["t"] >= CUT]
    unmatched = [r for r in judged if "strict" not in r]
    times = defaultdict(list)
    for session, ms in indexed:
        times[session].append(ms)
    for row in unmatched:
        candidates = times[row["id"]]
        require(candidates and min(abs(t - row["t"]) for t in candidates) > 1000,
                "Recheck unmatched feature coverage")

    _, flag_se, flag_stable = forecast_check(early, late)
    _, lag_se, lag_stable = forecast_check(timed_early, timed_late, lag=True)
    # Rare timed flags make the detailed contingency table identifying.
    timed_flag_delta, _, timed_flag_stable = forecast_check(timed_early, timed_late)
    full = panel(judged)
    full["sessions_with_interrupt"] = len({r["id"] for r in judged if r["interrupt"]})
    full["sessions_with_hit"] = len({r["id"] for r in judged if r["interrupt"] and r["corr"]})
    data = {
        "all": full,
        "earlier": panel(early),
        "later": panel(late),
        "strict": panel(strict),
        "include_long": panel([r for r in judged if r.get("include_long")]),
        "matched": len(judged) - len(unmatched),
        "unmatched_known_session": len(unmatched),
        "excluded_lexical": {
            "n": len(fallback),
            "interrupts": sum(r["interrupt"] for r in fallback),
            "earlier": sum(r["t"] < CUT for r in fallback),
            "later": sum(r["t"] >= CUT for r in fallback),
        },
        "timed_earlier": panel(timed_early, lag=True),
        "timed_later": panel(timed_late, lag=True),
        "private_checks_rounded": {
            "session_se_pp": rate_errors(judged, False),
            "day_se_pp": rate_errors(judged, True),
            "flag_delta_se": round(flag_se, 4),
            "lag_delta_se": round(lag_se, 4),
            "timed_flag_change_below_0_001": abs(timed_flag_delta) < .001,
            "omission_signs_stable": flag_stable and lag_stable and timed_flag_stable,
        },
    }
    validate_release(data)
    return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("audit", type=Path, help="Directory containing snapshot.sha256 and cohorts.ndjson")
    print(json.dumps(aggregate(parser.parse_args().audit), indent=2, sort_keys=True))
