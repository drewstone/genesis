"""Frozen query views. Prior cases always expose the same document to all retrievers."""

from collections import Counter
import math
import re

from pathlib import Path
import base64
import json
import hashlib
from itertools import takewhile
from sessions import timestamp
from sources import text


def tokens(s):
    split = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    return re.findall("[a-z][a-z0-9]*|[0-9]+[a-z]*", split.casefold())


def exact_key(s):
    # Retain comparators, languages (C++ versus C#), punctuation and units.
    return " ".join(s.casefold().split())


def normal(s):
    return " ".join(tokens(s))


def problem(case):
    return text(case["hill"] + " " + case["method"], 900)


def claim(case):
    # Secondary task. Removing an exact metric name cannot remove every synonym.
    return text(re.sub(re.escape(case["metric"]), " ", case["claim"], flags=re.I), 750)


def document(case):
    return text(problem(case) + " " + case["metric"] + " " + case["claim"], 950)


def question(s):
    return "task: search result | query: " + s


def passage(case):
    return "title: sandbox experiments | text: " + document(case)


def requests(cases):
    return sorted(
        {question(view(c)) for c in cases for view in (problem, claim)}
        | {passage(c) for c in cases if c["label"] in ("hit", "miss")}
    )


# A deliberately small, inspectable seed vocabulary. It proposes a path. New
# subtrees can be confirmed or split independently of these patterns.
TOPICS = [
    (
        "Release engineering",
        "Deployment",
        r"\b(?:merge to served|deploys?|release(?:s)?|publish|rollout|deployment|rollout)\b",
    ),
    (
        "Evaluation",
        "Measurement",
        r"\b(?:scoreable|prediction[s]? close|hill ledger|instrumentation|coverage of|evidence quality)\b",
    ),
    (
        "Compute infrastructure",
        "First response",
        r"\b(?:ft |first (?:agent )?(?:token|text|response|output)|time to first (?:text|token)|harness ready|first turn|gateway)\b",
    ),
    (
        "Compute infrastructure",
        "Install",
        r"\b(?:npm|pnpm|package install|install(?:s|ation)?|dependency cache)\b",
    ),
    ("Compute infrastructure", "Branch", r"\b(?:branch(?:ing|es)?|fork(?:ing)?|clone(?:s)?)\b"),
    ("Compute infrastructure", "Resume and restore", r"\b(?:restore|resumes?|resuming|wake)\b"),
    ("Compute infrastructure", "Pause and stop", r"\b(?:pause|stop|stopping|park|suspend)\b"),
    ("Compute infrastructure", "Destroy", r"\b(?:delete|destroy|deletion|teardown|reap)\b"),
    ("Compute infrastructure", "Snapshot", r"\b(?:snapshots?|capture|checkpoint)\b"),
    ("Compute infrastructure", "Burst creation", r"\b(?:burst|fanout|fan out|concurrent creates|tti)\b"),
    (
        "Compute infrastructure",
        "Capacity",
        r"\b(?:capacity|quota|admission|spares?|warm pool|headroom|purchase[s]?|refusal[s]?)\b",
    ),
    (
        "Compute infrastructure",
        "Image and disk",
        r"\b(?:rootfs|storage|disk|image|dax|pmem|copy|write|read throughput)\b",
    ),
    (
        "Compute infrastructure",
        "Creation",
        r"\b(?:boot|creates?|creation|provision|provisioning|cold start|first command)\b",
    ),
    (
        "Compute infrastructure",
        "Execution",
        r"\b(?:execute|exec|command|sandbox|process|files?|host|container|docker|firecracker|sdk|computesdk)\b",
    ),
    (
        "Service reliability",
        "Control plane",
        r"\b(?:controller|orchestrator|alarm|health|outage|refusals?|api|error)\b",
    ),
]


def branch(s):
    t = normal(s)
    domain, topic = next(
        ((d, x) for d, x, regex in TOPICS if re.search(regex, t)), ("Review", "Unclassified")
    )
    if domain == "Review":
        return ("Hill climbing", "Software", domain, topic)
    scope = [
        v
        for v, p in (("Firecracker", r"\b(?:firecracker|fc)\b"), ("Docker", r"\bdocker\b"))
        if re.search(p, t)
    ]
    return (
        ("Hill climbing", "Software", domain, topic, *scope)
        if len(scope) == 1 and domain == "Compute infrastructure"
        else ("Hill climbing", "Software", domain, topic)
    )


def prefix(a, b):
    return sum(1 for _ in takewhile(lambda z: z[0] == z[1], zip(a, b)))


def vector_store(path):
    if not path:
        return None, None
    import numpy as np

    data = {}
    with Path(path).open() as f:
        head = json.loads(next(f))
        if head.get("format") != "gemma-f32-v1" or not re.fullmatch("[a-f0-9]{64}", head["modelDigest"]):
            raise ValueError("Embedding fingerprint missing.")
        d = None
        for line in f:
            r = json.loads(line)
            v = np.frombuffer(base64.b64decode(r["bytes"], validate=True), dtype="<f4")
            if d is None:
                d = len(v)
            size = np.linalg.norm(v)
            if len(v) != d or not math.isfinite(size) or size <= 0:
                raise ValueError("Embedding has bad dimensions or norm.")
            data[r["id"]] = v / size

    def lookup(s):
        k = hashlib.sha256(s.encode()).hexdigest()
        if k not in data:
            raise ValueError("Refresh the local embeddings for this snapshot.")
        return data[k]

    return lookup, head["modelDigest"]


class Index:
    """An immutable pool. Scoring statistics use eligible documents only."""

    def __init__(self, cases, vectors=None):
        self.cases = cases
        self.docs = [Counter(tokens(document(c))) for c in cases]
        self.length = [sum(x.values()) for x in self.docs]
        self.hills = [exact_key(c["hill"]) for c in cases]
        self.paths = [branch(c["hill"]) for c in cases]
        self.vectors = vectors
        self.postings = {}
        self.paths_at = {}
        for i, doc in enumerate(self.docs):
            for term, tf in doc.items():
                self.postings.setdefault(term, []).append((i, tf))
            for j in range(1, len(self.paths[i]) + 1):
                self.paths_at.setdefault(self.paths[i][:j], []).append(i)
        if vectors and cases:
            import numpy as np

            self.matrix = np.stack([vectors(passage(c)) for c in cases])

    def rank(self, query, eligible=None, hill=None):
        pool = set(eligible if eligible is not None else range(len(self.docs)))
        names = ["Exact", "BM25", "Branch + BM25"]
        if self.vectors:
            names += ["Cosine", "Hybrid", "Branch + hybrid"]
        if not pool:
            return {name: [] for name in names}
        avg = sum(self.length[i] for i in pool) / len(pool)
        title = hill if hill is not None else query
        h = exact_key(title)
        path = branch(title)
        scores = Counter()
        for t in set(tokens(query)):
            hits = [pair for pair in self.postings.get(t, ()) if pair[0] in pool]
            idf = math.log(1 + (len(pool) - len(hits) + 0.5) / (len(hits) + 0.5))
            for i, tf in hits:
                weight = 2.2 * tf / (tf + 1.2 * (0.25 + 0.75 * self.length[i] / max(avg, 1)))
                scores[i] += weight * idf

        def top(s):
            return sorted(
                s, key=lambda i: (-round(float(s[i]), 7), -self.cases[i]["closed"], self.cases[i]["id"])
            )

        def boost(s):
            # Separate nouns narrow candidate recall. Unclassified is not a domain.
            return {
                i: v * (1 + 0.2 * max(0, prefix(path, self.paths[i]) - 2)) if "Review" not in path else v
                for i, v in s.items()
            }

        out = {
            "Exact": top({i: 1 for i in pool if h and h == self.hills[i]}),
            "BM25": top(scores),
            "Branch + BM25": top(boost(scores)),
        }
        if self.vectors:
            import numpy as np

            cos = np.einsum("ij,j->i", self.matrix, self.vectors(question(query)))
            out["Cosine"] = top({i: cos[i] for i in pool})
            both = Counter()
            for method in ["Cosine", "BM25"]:
                for rank, i in enumerate(out[method][:20], 1):
                    both[i] += 1 / (rank + 20)
            out.update({"Hybrid": top(both), "Branch + hybrid": top(boost(both))})
        return out


def measured(cases):
    return [c for c in cases if c["label"] in ("hit", "miss")]


def available(c):
    dates = [c["closed"], c.get("window_end") or 0]
    if c["integrated"]:
        dates.append(c["integrated"][0])
    if c["land"]:
        dates.append(c["land"][0])
    return max(dates)


def asked(case):
    """A question may land before or after its declared time. Use the earlier of the two."""
    return min(case["ts"], case["land"][0]) if case["land"] else case["ts"]


def known_before(case, when, question=None):
    if not case["integrated"] or not case["land"] or available(case) >= when:
        return False
    if question is None:
        return True
    land = question["land"]
    return bool(land and min(case["integrated"][2], case["land"][2]) > land[2])


def grade(index, queries, secondary=False, strict=False):
    from sources import metric

    results = []
    for case in queries:
        if strict and (not case["ordered"] or not case["before_window"]):
            continue
        pool = {
            i
            for i, c in enumerate(index.cases)
            if c["id"] != case["id"]
            and known_before(c, asked(case), case)
            and (not strict or (c["ordered"] and c["before_window"]))
        }
        relevant = {i for i in pool if metric(index.cases[i]) == metric(case)}
        h = None if secondary else case["hill"]
        query = (claim if secondary else problem)(case)
        ranked = index.rank(query, pool, h)
        row = dict(
            id=case["id"],
            metric=metric(case),
            pool=len(pool),
            relevant=len(relevant),
            new_hill=all(index.hills[i] != exact_key(case["hill"]) for i in pool),
            methods={},
        )
        for method, order in ranked.items():
            hits = [n for n, i in enumerate(order[:3], 1) if i in relevant]
            row["methods"][method] = dict(
                rr=1 / hits[0] if hits else 0,
                first=bool(order and order[0] in relevant),
                mismatch=bool(order and order[0] not in relevant),
                top=[index.cases[i]["id"] for i in order[:3]],
            )
        results.append(row)
    return results


def stats(rows):
    total = len(rows)
    ok = [r for r in rows if r["relevant"]]
    scores = {}
    for method in rows[0]["methods"] if rows else []:
        s = [r["methods"][method] for r in ok]
        scores[method] = dict(
            found=sum(int(i["rr"] > 0) for i in s),
            first=sum(i["first"] for i in s),
            mrr3=round(sum(i["rr"] for i in s) / len(s), 4) if s else None,
            mismatched_top=sum(r["methods"][method]["mismatch"] for r in rows),
            suggestions=sum(bool(r["methods"][method]["top"]) for r in rows),
        )
    return dict(
        all=total,
        answerable=len(ok),
        distinct=len({tuple(r["metric"]) for r in rows}),
        answerable_metrics=len({tuple(r["metric"]) for r in ok}),
        scores=scores,
    )


def compare(data, vectors, split, hold):
    a, b = map(timestamp, [split, hold])
    if a is None or b is None or not timestamp(data["start"]) < a < b < timestamp(data["end"]):
        raise ValueError("Use two increasing boundaries within the corpus.")
    all_cases = data["cases"]
    bank = measured(all_cases)
    idx = Index(bank, vectors)
    pending = [c for c in bank if a <= c["ts"] < b]
    ready = [c for c in pending if known_before(c, b)]
    dev = grade(idx, ready)
    score = stats(dev)
    # Pick before examining later questions. Prefer the cheaper method on ties.
    winner = None
    if score["answerable"]:
        winner = max(
            score["scores"],
            key=lambda k: (
                score["scores"][k]["found"],
                score["scores"][k]["mrr3"],
                -score["scores"][k]["mismatched_top"],
            ),
        )
    test = [c for c in bank if b <= c["ts"]]
    later = grade(idx, test)
    strict = grade(idx, test, strict=True)
    more = grade(idx, [c for c in all_cases if b <= c["ts"]], secondary=True)
    return dict(
        split=split,
        hold=hold,
        chosen=winner,
        development=score,
        withheld=len(pending) - len(ready),
        later=stats(later),
        new_hill=stats([r for r in later if r["new_hill"]]),
        strict=stats(strict),
        secondary=stats(more),
        audit=dict(development=dev, later=later, strict=strict, secondary=more),
    )
