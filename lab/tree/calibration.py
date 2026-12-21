"""How well do statements of confidence forecast *their own* target?

This is a supervised probability estimate, not an estimate of the causal
effect of deploying a change. The reported outcome is conditional on follow-up.
"""

from collections import defaultdict
import random

from retrieval import available, asked, known_before, branch, measured, normal, problem, tokens
from sessions import timestamp

CONTROL = "Author"
CANDIDATES = [CONTROL, "Global rate", "Branch rate", "Branch correction", "Text neighbors"]


def label(c):
    return int(c["label"] == "hit")


def training_set(cases):
    return [
        c
        for c in measured(cases)
        if c["ordered"]
        and c["before_window"]
        and isinstance(c.get("confidence"), (int, float))
        and 0 <= c["confidence"] <= 1
    ]


def fit(train):
    # beta(1,1) prior. Center each more specific child on its parent.
    groups = defaultdict(lambda: [0, 0, 0.0])
    documents = []
    for r in train:
        y = label(r)
        p = branch(r["hill"])
        parts = sorted(set(tokens(problem(r))))
        documents.append([parts, y, r["confidence"]])
        for j in [0, *range(3, len(p) + 1)]:
            g = groups["/".join(p[:j])]
            g[0] += 1
            g[1] += y
            g[2] += y - r["confidence"]
    return {"groups": dict(groups), "documents": documents, "examples": len(train)}


def estimate(model, hill, method, confidence):
    if not 0 <= confidence <= 1:
        raise ValueError("Confidence must be in [0,1].")
    groups = model["groups"]
    n, y, e = groups.get("", (0, 0, 0))
    global_rate = (y + 1) / (n + 2)
    correction = e / (n + 12)
    p = branch(hill)
    rate = global_rate
    for i in range(3, len(p) + 1):
        n, y, e = groups.get("/".join(p[:i]), (0, 0, 0))
        rate = (12 * rate + y) / (12 + n)
        correction = (12 * correction + e) / (12 + n)
    words = set(tokens(problem({"hill": hill, "method": method})))
    # Local nearest-neighbor regression. Weights are the Jaccard similarity.
    sims = []
    for doc, observed, prior in model["documents"]:
        similarity = len(words.intersection(doc)) / max(1, len(words.union(doc)))
        sims.append((similarity, observed - prior))
    closest = sorted(sims, key=lambda s: -s[0])[:8]
    local = sum(w * dy for w, dy in closest) / (2 + sum(w for w, _ in closest))

    def clip(v):
        return max(0, min(1, v))

    return {
        CONTROL: confidence,
        "Global rate": global_rate,
        "Branch rate": rate,
        "Branch correction": clip(confidence + correction),
        "Text neighbors": clip(confidence + local),
    }


def play(cases, queries, cutoff=None):
    rows = []
    for q in queries:
        t = min(asked(q), cutoff) if cutoff else asked(q)
        train = [s for s in cases if s["id"] != q["id"] and known_before(s, t, q)]
        answers = estimate(fit(train), q["hill"], q["method"], q["confidence"])
        rows.append(
            {
                "id": q["id"],
                "hill": normal(q["hill"]),
                "y": label(q),
                "n": len(train),
                "p": answers,
                "loss": {k: (x - label(q)) ** 2 for k, x in answers.items()},
            }
        )
    return rows


def score(rows):
    if not rows:
        return {}
    return {k: sum(r["loss"][k] for r in rows) / len(rows) for k in CANDIDATES}


def paired(rows, selected):
    if selected == CONTROL:
        return None
    groups = defaultdict(list)
    for r in rows:
        groups[r["hill"]].append(r["loss"][CONTROL] - r["loss"][selected])
    if len(groups) < 2:
        return None
    pool = [(sum(v), len(v)) for v in groups.values()]
    rng = random.Random(142)
    samples = []
    for _ in range(4000):
        draw = rng.choices(pool, k=len(pool))
        samples.append(sum(x for x, _ in draw) / sum(n for _, n in draw))
    samples.sort()
    return [samples[99], samples[3899]]


def challenge(data, split, hold):
    cases = training_set(data["cases"])
    a, b = timestamp(split), timestamp(hold)
    dev = play(cases, [q for q in cases if a <= q["ts"] < b and available(q) < b])
    later = [q for q in cases if b <= q["ts"]]
    results = score(dev)
    selected = min(results, key=results.get) if results else CONTROL
    summary = dict(
        chosen=selected,
        development=results,
        development_n=len(dev),
        eligible=len(cases),
        later_n=len(later),
        hills=len({normal(r["hill"]) for r in later}),
    )
    for name, cut in [("rolling", None), ("frozen", b)]:
        rows = play(cases, later, cut)
        loss = score(rows)
        differences = {
            m: dict(gain=loss[CONTROL] - loss[m], interval=paired(rows, m)) for m in loss if m != CONTROL
        }
        summary[name] = dict(loss=loss, differences=differences, rows=rows)
    return summary
