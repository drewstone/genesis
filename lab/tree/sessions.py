"""Join an existing local turn index to a finite set of ledger entries.

Never execute, echo, embed or copy a command or message. A link is provenance of
a mention, never evidence an author produced a change, or the change succeeded.
"""

import datetime as dt
import hashlib
import json
import re
from collections import Counter
from pathlib import Path


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def timestamp(s):
    if not isinstance(s, str):
        return None
    try:
        t = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        return int(t.timestamp()) if t.tzinfo else None
    except (ValueError, OverflowError, OSError):
        return None


def valid_ids(ids):
    if (
        not isinstance(ids, list)
        or not 0 < len(ids) <= 50000
        or any(not isinstance(i, str) or not re.fullmatch(r"[A-Za-z0-9_.:/-]{8,160}", i) for i in ids)
    ):
        raise ValueError("Use explicit, bounded climb identifiers.")
    return set(ids)


def scan(index, ids, start, end):
    """Extract exact reference edges, never general session text."""
    valid = valid_ids(ids)
    lo, hi = timestamp(start), timestamp(end)
    if lo is None or hi is None or hi <= lo:
        raise ValueError("Give UTC bounds with a positive interval.")
    index = Path(index).expanduser()
    if not index.is_file() or index.is_symlink() or index.stat().st_size > 128 << 20:
        raise ValueError("Expected a regular local turn index up to 128 MiB.")
    files = json.loads(index.read_bytes())["files"]
    counts = Counter(index_entries=len(files))
    last = None
    by_session = {}
    # A phrase such as x-result must not match x. A slash, quote, dot or colon
    # may be the delimiter around an id in a file path or a JSON value.
    anchor = re.compile(r"[A-Za-z0-9_-]{6,}")
    # Most IDs are simple tokens. Include IDs with punctuation explicitly.
    compound = [s for s in valid if not re.fullmatch(r"[\w-]+", s)]
    special = (
        re.compile(
            r"(?<![\w-])(?:"
            + "|".join(map(re.escape, sorted(compound, key=len, reverse=True)))
            + r")(?![\w-])"
        )
        if compound
        else None
    )
    for k, entry in files.items():
        tail = entry.get("tail") or {}
        s = tail.get("session") or entry.get("session") or {}
        when = timestamp(s.get("lastAt"))
        if when is not None and when < lo:
            continue
        if entry.get("unread"):
            counts["unread"] += 1
        harness, _, sid = k.split("\0")
        if not sid or not re.fullmatch(r"[\w-]{1,48}", harness):
            counts["unsupported"] += 1
            continue
        leaf = digest(k)[:24]
        path = index.parent / "rows" / (leaf + ".jsonl")
        counts["eligible"] += 1
        key = digest(harness + "\0" + sid)

        def stream():
            if path.is_file() and not path.is_symlink():
                with path.open("rb") as f:
                    for line in f:
                        if len(line) > 2 << 20:
                            counts["oversize"] += 1
                            continue
                        if not line.startswith((b'["command",', b'["human",', b'["agent",')):
                            continue
                        try:
                            yield json.loads(line)
                        except (ValueError, UnicodeError):
                            counts["malformed"] += 1
            else:
                counts["missing"] += 1
            yield from tail.get("rows") or []

        seen = set()
        for row in stream():
            if not isinstance(row, list) or len(row) < 5:
                continue
            role, at, span, number, value = row[:5]
            if role not in ("command", "human", "agent") or not isinstance(value, str):
                continue
            t = timestamp(at)
            if t is None or not lo <= t < hi or (role, span, number) in seen:
                continue
            seen.add((role, span, number))
            counts[role] += 1
            if last is None or t > last:
                last = t
            hits = valid.intersection(anchor.findall(value))
            if special:
                hits.update(special.findall(value))
            if not hits:
                continue
            # A pasted inventory is weak evidence and can swamp a real episode.
            if len(hits) > 6:
                counts["bulk"] += 1
                continue
            entry_map = by_session.setdefault(key, dict(harness=harness, edges={}))
            for ref in hits:
                edge = entry_map["edges"].setdefault(ref, {})
                edge[role] = min(edge.get(role, t), t)
        if seen:
            counts["active"] += 1
    return dict(version=1, start=start, end=end, latest=last, counts=dict(counts), sessions=by_session)


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("request", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--index", default="~/.local/state/traces/turn-index/index.json")
    a = p.parse_args()
    request = json.loads(a.request.read_bytes())
    report = scan(a.index, request["refs"], request["start"], request["end"])
    import os

    with os.fdopen(os.open(a.out, os.O_WRONLY | os.O_EXCL | os.O_CREAT, 0o600), "w") as f:
        json.dump(report, f, separators=(",", ":"))
    print(report["counts"], "linked session keys", len(report["sessions"]))
