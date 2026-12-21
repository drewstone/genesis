"""Exploratory alternative target. An instrument name is never a shell command."""

from collections import Counter
import re

from retrieval import measured, Index, available, normal, problem, asked, known_before
from sessions import timestamp

_TOOL = re.compile(
    r"\btangle-ops\s+(orchestrators\s+[\w-]+|[\w-]+)|\bgh(?:-[\w-]+)?\s+api\b|(?<![\w.-])([\w-]+\.(?:py|sh|mjs|cjs|js))\b",
    re.I,
)


def tool(s):
    found = _TOOL.search(s)
    if not found:
        return None
    key = found.group(1)
    return ("tangle-ops " + " ".join(key.split()) if key else found.group(2) or "gh api").casefold()


def summarize(events, names):
    scores = {}
    for k in names:
        labels = Counter(r["tool"] for r in events)
        hit = Counter(r["tool"] for r in events if r["tool"] in r["suggest"][k][:3])
        scores[k] = {
            "first": sum(r["tool"] in r["suggest"][k][:1] for r in events),
            "three": sum(hit.values()),
            "macro": round(sum(hit[t] / n for t, n in labels.items()) / len(labels), 4)
            if labels
            else None,
        }
    return {"total": len(events), "labels": len({r["tool"] for r in events}), "scores": scores}


def instrument_test(data, vectors, hold, fixed=False):
    cut = timestamp(hold)
    q = measured(data["cases"])
    known = [c for c in q if tool(c["instrument"])]
    idx = Index(known, vectors)
    labels = [tool(c["instrument"]) for c in known]
    global_common = Counter(labels[i] for i, c in enumerate(known) if known_before(c, cut))
    main = global_common.most_common(1)[0][0] if global_common else None
    events = []
    methods = []
    for c in q:
        if c["ts"] < cut:
            continue
        t = tool(c["instrument"])
        if not t:
            continue
        pool = [
            i
            for i, r in enumerate(known)
            if known_before(r, min(cut, asked(c)) if fixed else asked(c), c) and r["id"] != c["id"]
        ]
        freq = Counter(labels[i] for i in pool)
        query = problem(c)
        rank = idx.rank(query, pool, c["hill"])
        rank["Recent"] = sorted(pool, key=lambda i: -available(known[i]))
        rank["Frequency"] = sorted(pool, key=lambda i: (-freq[labels[i]], -available(known[i])))
        methods = list(rank)
        events.append(
            dict(
                id=c["id"],
                tool=t,
                seen=t in freq,
                named=(" " + normal(t) + " ") in (" " + normal(query) + " ")
                or any(tool(m[0]) == t for m in _TOOL.finditer(query)),
                suggest={
                    m: list(dict.fromkeys(labels[i] for i in order))[:3] for m, order in rank.items()
                },
            )
        )
    answerable = [r for r in events if r["seen"]]
    return dict(
        total=sum(c["ts"] >= cut for c in q),
        known=len(events),
        common=main,
        identified=summarize(events, methods),
        eligible=summarize(answerable, methods),
        unnamed=summarize([r for r in answerable if not r["named"]], methods),
        tail=summarize([r for r in answerable if r["tool"] != main], methods),
        audit=events,
    )
