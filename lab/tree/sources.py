"""Small, read-only adapter for the climb ledger. Treat every row as data."""

import collections
import json
import math
import operator
import os
import re
import subprocess

from sessions import digest, timestamp, valid_ids


def obj(x):
    return x if isinstance(x, dict) else {}


def text(x, limit=600):
    return " ".join(x.split())[:limit] if isinstance(x, str) else ""


def number(x):
    return type(x) in (float, int) and math.isfinite(x)


def git(repo, *args):
    env = dict(
        PATH=os.environ["PATH"],
        GIT_ALLOW_PROTOCOL="",
        GIT_OPTIONAL_LOCKS="0",
        GIT_NO_LAZY_FETCH="1",
        GIT_CONFIG_GLOBAL=os.devnull,
        GIT_CONFIG_NOSYSTEM="1",
    )
    return subprocess.check_output(
        ["git", "--no-replace-objects", "-C", str(repo), *args], timeout=1800, env=env
    )


def checkout(repo, rev):
    sha = git(repo, "rev-parse", "--verify", "--end-of-options", rev + "^{commit}").decode().strip()
    if not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("Expected a Git commit.")
    return sha


def rows(repo, sha):
    # Read committed objects only. No worktree, checkout, remote or archive filters.
    listing = git(repo, "ls-tree", "-r", "-z", "-l", sha, "--", ".agent/climb.jsonl", ".agent/climb/")
    members = []
    for entry in listing.strip(b"\0").split(b"\0"):
        if not entry:
            continue
        meta, name = entry.split(b"\t", 1)
        mode, kind, oid, size = meta.split()
        if mode not in (b"100644", b"100755") or not re.fullmatch(
            rb"\.agent/(?:climb\.jsonl|climb/[\w.-]+\.json)", name
        ):
            continue
        if int(size) > 32 << 20:
            raise ValueError("Oversized ledger file.")
        members.append((name.decode(), oid, int(size)))
    if not members or sum(m[2] for m in members) > 96 << 20:
        raise ValueError("Expected a bounded .agent/climb register in this commit.")
    for path, oid, raw in blobs(repo, members):
        items = raw.splitlines() if path.endswith(".jsonl") else [raw]
        for line, contents in enumerate(items, 1):
            if not contents.strip():
                continue
            yield json.loads(contents), dict(path=path, line=line, oid=oid)


def blobs(repo, members):
    import io

    data = subprocess.run(
        ["git", "--no-replace-objects", "-C", str(repo), "cat-file", "--batch"],
        input=b"".join(oid + b"\n" for _, oid, _ in members),
        stdout=subprocess.PIPE,
        env={"PATH": os.environ["PATH"], "GIT_ALLOW_PROTOCOL": "", "GIT_NO_LAZY_FETCH": "1"},
        check=True,
        timeout=180,
    ).stdout
    stream = io.BytesIO(data)
    for path, oid, size in members:
        if stream.readline().split() != [oid, b"blob", str(size).encode()]:
            raise ValueError("Git object unavailable.")
        raw = stream.read(size)
        if stream.read(1) != b"\n":
            raise ValueError("Truncated Git data.")
        yield path, oid.decode(), raw


def anchors(repo, sha, cases):
    """Static cross-references only. Never feed these post hoc links into replay."""
    scope = "products/sandbox/api/src"
    mentions = collections.defaultdict(list)
    for c in cases:
        c["anchors"] = []
        for field in ("hill", "method", "claim", "metric", "cohort", "caveat"):
            for name in re.findall(r"\b[a-z][a-z0-9]+[A-Z][A-Za-z0-9]{2,80}\b", c[field]):
                mentions[name].append((c, field))
    if not mentions:
        return
    listing = git(repo, "ls-tree", "-r", "-z", "-l", sha, "--", scope)
    members = []
    for entry in listing.rstrip(b"\0").split(b"\0"):
        if not entry:
            continue
        meta, name = entry.split(b"\t", 1)
        mode, _, oid, size = meta.split()
        if (
            mode in (b"100644", b"100755")
            and re.fullmatch(rb"[\w./-]+\.ts", name)
            and int(size) < 2 << 20
        ):
            members.append((name.decode(), oid, int(size)))
    if not members:
        return
    if sum(m[2] for m in members) > 64 << 20:
        raise ValueError("Sandbox source exceeds the cross-reference limit.")
    definitions = collections.defaultdict(list)
    signature = re.compile(rb"^\s*(?:export\s+)?(?:async\s+)?function\s+([a-zA-Z]\w*)\s*[(<]")
    for path, oid, raw in blobs(repo, members):
        for n, line in enumerate(raw.splitlines(), 1):
            match = signature.match(line)
            if match and match[1].decode() in mentions:
                definitions[match[1].decode()].append(dict(file=path, line=n, oid=oid))
    for name, refs in sorted(definitions.items()):
        if len(refs) != 1:
            continue
        for c, field in mentions[name]:
            if not any(x["name"] == name for x in c["anchors"]):
                c["anchors"].append(dict(name=name, field=field, **refs[0]))


def integration(repo, sha, start):
    return git(
        repo,
        "-c",
        "log.showSignature=false",
        "log",
        "--first-parent",
        "--no-show-signature",
        "--format=@%H %ct",
        "--no-renames",
        "--no-ext-diff",
        "--no-textconv",
        "--since=" + start,
        "--unified=0",
        "-p",
        sha,
        "--",
        ".agent/climb.jsonl",
        ".agent/climb",
    )


def landings(patch):
    """Last edit on the integration branch. Ignore date guesses and changed IDs."""
    found, changed = {}, set()
    current = name = None
    generation = 0
    for line in patch.splitlines():
        if re.fullmatch(rb"@[0-9a-f]{40} [0-9]+", line):
            sha, stamp = line[1:].decode().split()
            generation += 1
            current = (int(stamp), sha, generation)
        elif line.startswith(b"+++ b/.agent/"):
            name = line[6:].decode()
            if name.endswith(".json"):
                found.setdefault(name, current)
        elif name == ".agent/climb.jsonl" and line.startswith((b"+{", b"-{")):
            try:
                ref = json.loads(line[1:])["id"]
            except (ValueError, KeyError, TypeError):
                continue
            if line.startswith(b"-"):
                changed.add(ref)
            else:
                found.setdefault(ref, current)
    for ref in changed:
        found.pop(ref, None)
    return found


def target(prediction, value):
    expect = obj(prediction.get("expect"))
    threshold, op = expect.get("value"), expect.get("op")
    if not number(value):
        return None
    if (
        op == "between"
        and isinstance(threshold, list)
        and len(threshold) == 2
        and all(map(number, threshold))
    ):
        return threshold[0] <= value <= threshold[1] if threshold[0] <= threshold[1] else None
    ops = {"<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge, "==": operator.eq}
    if op in ops and number(threshold):
        return ops[op](value, threshold)
    return None


def metric(item):
    return tuple(" ".join(str(item.get(k) or "").casefold().split()) for k in ("metric", "unit"))


def classify(pred, finishes):
    if not finishes:
        return "open"
    if len(finishes) != 1:
        return "multiple closures"
    close = finishes[0]
    verdict = obj(close.get("outcome")).get("verdict")
    if verdict == "void":
        return "void"
    if close["_ts"] <= pred["_ts"]:
        return "late prediction"
    result, p = obj(close.get("result")), obj(pred.get("prediction"))
    m = obj(result.get("measurement"))
    if m.get("basis") != "measured":
        return "computed" if m.get("basis") == "computed" else "no measurement"
    if not number(m.get("n")) or m["n"] <= 0 or not number(result.get("value")):
        return "no sample"
    if not all(metric(p)) or metric(p) != metric(m):
        return "different measure"
    ok = target(p, result.get("value"))
    if ok is None:
        return "unsupported threshold"
    label = "hit" if ok else "miss"
    return label if verdict == label else "disputed"


def attach(reports, ids, start, end):
    seen = collections.defaultdict(dict)
    counts = []
    allowed = {
        "index_entries",
        "unread",
        "unsupported",
        "eligible",
        "oversize",
        "malformed",
        "missing",
        "command",
        "human",
        "agent",
        "bulk",
        "active",
    }
    for report in reports:
        if report.get("version") != 1 or report.get("start") != start or report.get("end") != end:
            raise ValueError("Use the same time window for the ledger and each session index.")
        latest = report["latest"]
        values = {k: v for k, v in report["counts"].items() if k in allowed}
        if (
            latest is not None
            and (type(latest) is not int or not timestamp(start) <= latest < timestamp(end))
        ) or any(type(v) is not int or not 0 <= v < 2**53 for v in values.values()):
            raise ValueError("Expected integer row counts and an in-window index timestamp.")
        counts.append(dict(latest=latest, **values))
        for h, session in report["sessions"].items():
            if not re.fullmatch("[a-f0-9]{64}", h):
                raise ValueError("Expected a local session fingerprint.")
            harness = session.get("harness")
            if not isinstance(harness, str) or not re.fullmatch(r"[\w-]{1,48}", harness):
                raise ValueError("Expected a local harness label.")
            for ref, roles in session["edges"].items():
                if ref not in ids:
                    continue
                s = seen[ref].setdefault(h, dict(harness=harness, roles={}))
                for role, t in roles.items():
                    if (
                        role in ("agent", "command", "human")
                        and type(t) is int
                        and timestamp(start) <= t < timestamp(end)
                    ):
                        s["roles"][role] = min(t, s["roles"].get(role, t))
    return counts, seen


def chronology(c):
    l1, l2 = c["land"], c["integrated"]
    start, end = c["window_start"], c["window_end"]
    ordered = bool(l1 and l2 and l1[0] < l2[0] and l1[2] > l2[2])
    before = bool(
        ordered and start and end and max(l1[0], c["ts"]) < start <= end <= min(c["closed"], l2[0])
    )
    return ordered, before


def register(source, start, end, land, reports=(), *, include_ids=False):
    lo, hi = timestamp(start), timestamp(end)
    if lo is None or hi is None or hi <= lo:
        raise ValueError("Choose a start and a later end with time zones.")
    counts = collections.Counter()
    rows, conflict = {}, set()
    for r, src in source:
        counts["scanned"] += 1
        ts = timestamp(r.get("timestamp"))
        if ts is None:
            counts["undated"] += 1
            continue
        if not lo <= ts < hi:
            continue
        counts["in_window"] += 1
        ref = r.get("id")
        valid_ids([ref])
        # Keep both questions and outcomes inside the observation window.
        # A backdated closure cannot hide a timely one, even as a duplicate.
        first = land.get(src["path"] if src["path"].endswith(".json") else ref)
        m = obj(obj(r.get("result")).get("measurement"))
        until = timestamp(obj(m.get("window")).get("to"))
        if not first or first[0] >= hi or (until is not None and until >= hi):
            counts["not_available"] += 1
            continue
        fingerprint = digest(json.dumps(r, sort_keys=True))
        if ref in rows:
            key = "duplicates" if fingerprint == rows[ref]["_fingerprint"] else "conflicts"
            counts[key] += 1
            if key == "conflicts":
                conflict.add(ref)
            continue
        rows[ref] = dict(r, _ts=ts, _fingerprint=fingerprint, _src=src, _land=first)
    for ref in conflict:
        del rows[ref]
    trace_counts, links = attach(reports, rows, start, end)
    counts["unique"] = len(rows)
    counts["linked_ids"] = len(links)
    counts["linked_sessions"] = len({sid for link in links.values() for sid in link})
    closes = collections.defaultdict(list)
    for row in rows.values():
        if row.get("closes"):
            counts["closures"] += 1
            if row["closes"] not in rows:
                counts["outside_parent"] += 1
            else:
                closes[row["closes"]].append(row)
    cases = []
    for ref, r in rows.items():
        p = obj(r.get("prediction"))
        if not p or r.get("closes") or not all(metric(p)) or not text(p.get("claim")):
            continue
        endings = closes.get(ref, [])
        label = classify(r, endings)
        last = endings[0] if len(endings) == 1 else {}
        l1, l2 = r["_land"], last.get("_land")
        m = obj(obj(last.get("result")).get("measurement"))
        window = obj(m.get("window"))
        evidence = dict(
            id=ref,
            ts=r["_ts"],
            source=r["_src"],
            land=l1,
            hill=text(r.get("hill"), 400),
            method=text(r.get("lever"), 500),
            layer=text(r.get("layer"), 48),
            claim=text(p["claim"], 750),
            metric=text(p["metric"], 800),
            unit=text(p["unit"], 64),
            expect=obj(p.get("expect")),
            confidence=p.get("confidence") if number(p.get("confidence")) else None,
            label=label,
            closed=last.get("_ts"),
            result_id=last.get("id"),
            result_source=last.get("_src"),
            integrated=l2,
            value=obj(last.get("result")).get("value"),
            n=m.get("n"),
            basis=m.get("basis"),
            instrument=text(m.get("instrument"), 280),
            cohort=text(m.get("selection"), 340),
            window_start=timestamp(window.get("from")),
            window_end=timestamp(window.get("to")),
            revision=text(m.get("codeVersion"), 100),
            caveat=text(
                obj(last.get("outcome")).get("note")
                or obj(last.get("outcome")).get("reason")
                or m.get("context"),
                410,
            ),
            refs=[i for i in (ref, last.get("id")) if i in links],
        )
        evidence["ordered"], evidence["before_window"] = chronology(evidence)
        cases.append(evidence)
    cases.sort(key=lambda c: (c["ts"], c["id"]))
    counts["structured"] = len(cases)
    return dict(
        start=start,
        end=end,
        counts=dict(counts),
        traces=trace_counts,
        links=dict(links),
        cases=cases,
        **({"refs": sorted(rows)} if include_ids else {}),
    )
