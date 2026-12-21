"""Build a local, inspectable skill tree from the sandbox performance ledger."""

import argparse
from datetime import datetime, timedelta, timezone
import json
import os
import re
from pathlib import Path
import subprocess
import sys

import calibration
import instruments
import retrieval
import sources
from sessions import digest, timestamp

ROOT = Path(__file__).resolve().parent


def save(dest, value):
    data = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False, allow_nan=False)
    with os.fdopen(
        os.open(dest, os.O_CREAT | os.O_WRONLY | os.O_EXCL, 0o600), "w", encoding="utf8"
    ) as f:
        f.write(data + "\n")
    print(dest.resolve())


def read(src):
    return json.loads(src.read_bytes())


def snapshot(src):
    data = read(src)
    if (
        not isinstance(data, dict)
        or data.get("format") != "genesis-tree-v1"
        or not re.fullmatch(r"[a-f0-9]{40}", str(data.get("revision", "")))
        or not isinstance(data.get("revision"), str)
        or not isinstance(data.get("cases"), list)
        or not data["cases"]
    ):
        raise ValueError("Choose a Genesis tree snapshot with a pinned Git revision.")
    for k in ("start", "end"):
        x = data.get(k)
        if timestamp(x) is None or x != stamp(x):
            raise ValueError("Expected canonical UTC boundaries.")
    lo, hi = timestamp(data["start"]), timestamp(data["end"])
    if lo >= hi:
        raise ValueError("Use increasing UTC bounds.")
    seen = set()
    for c in data["cases"]:
        if c["id"] in seen or not lo <= c["ts"] < hi:
            raise ValueError("Duplicate or out-of-window prediction.")
        if (
            not c["land"]
            or c["land"][0] >= hi
            or (c["window_end"] or 0) >= hi
            or (
                c["closed"] is not None
                and (not c["integrated"] or not lo <= c["closed"] < hi or c["integrated"][0] >= hi)
            )
        ):
            raise ValueError("An observation was unavailable at the snapshot cutoff.")
        seen.add(c["id"])
        if c["label"] not in ("hit", "miss"):
            continue
        if not retrieval.known_before(c, hi):
            raise ValueError("The measured result was unavailable at the snapshot cutoff.")
        ordered, before = sources.chronology(c)
        if (
            not c["ts"] < c["closed"]
            or (c["ordered"], c["before_window"]) != (ordered, before)
            or c["basis"] != "measured"
            or not sources.number(c["n"])
            or c["n"] <= 0
            or sources.target(c, c["value"]) is not (c["label"] == "hit")
        ):
            raise ValueError("Inconsistent forecast evidence.")
    return data


def stamp(s):
    t = timestamp(s)
    if t is None:
        raise argparse.ArgumentTypeError("Use an ISO timestamp with a time zone.")
    return datetime.fromtimestamp(t, timezone.utc).isoformat().replace("+00:00", "Z")


def archive(a):
    rev = sources.checkout(a.repo, a.rev)
    reports = [read(p) for p in getattr(a, "trace", [])]
    names_only = a.cmd == "refs"
    if timestamp(a.end) <= timestamp(a.start):
        raise ValueError("Use a positive time window.")
    lower = datetime.fromtimestamp(timestamp(a.start), timezone.utc) - timedelta(days=2)
    landing = sources.landings(sources.integration(a.repo, rev, lower.isoformat()))
    corpus = sources.register(
        sources.rows(a.repo, rev), a.start, a.end, landing, reports, include_ids=names_only
    )
    if names_only:
        save(a.out, {k: corpus[k] for k in ["start", "end", "refs"]})
    else:
        if not corpus["cases"]:
            raise ValueError("No structured predictions in this interval.")
        sources.anchors(a.repo, rev, corpus["cases"])
        save(a.out, dict(corpus, revision=rev, format="genesis-tree-v1"))
    print(corpus["counts"])


def replay(src, data, vectors, split, hold):
    embeddings, model = retrieval.vector_store(vectors)
    compare = retrieval.compare(data, embeddings, split, hold)
    forecasts = calibration.challenge(data, split, hold)
    return dict(
        dataset=digest(src.read_text()),
        model=model,
        retrieval=compare,
        rolling=instruments.instrument_test(data, embeddings, hold),
        frozen=instruments.instrument_test(data, embeddings, hold, fixed=True),
        forecasts=forecasts,
    )


def lookup(data, prompt, before=None, exact_only=False, limit=3, vectors=None):
    when = timestamp(before) if before else timestamp(data["end"])
    if when is None or when > timestamp(data["end"]):
        raise ValueError("Choose a cutoff at or before the snapshot end.")
    cases = [c for c in retrieval.measured(data["cases"]) if retrieval.known_before(c, when)]
    index = retrieval.Index(cases, None if exact_only else vectors)
    ranks = index.rank(prompt)
    path = retrieval.branch(prompt)
    # Current source references are excluded from historical lookups.
    symbol = prompt.strip().removesuffix("()")
    symbols = [
        i
        for i, c in enumerate(cases)
        if not before and any(a["name"] == symbol for a in c.get("anchors", []))
    ]
    exact = set(ranks["Exact"]) | set(symbols)
    if symbols:
        path = index.paths[symbols[0]]
        for i in symbols[1:]:
            path = path[: retrieval.prefix(path, index.paths[i])]
    # Avoid a confident-looking answer based only on generic words or the fixed trunk.
    terms = set(retrieval.tokens(prompt)) - set(
        "the and for to in from are on of with or it a an how should can".split()
    )

    def candidate(i):
        return (
            i in exact
            or len(terms.intersection(index.docs[i])) >= 2
            or (len(terms) == 1 and terms.issubset(index.docs[i]))
        )

    near = [] if exact_only else [i for i in ranks["Branch + BM25"] if i not in exact and candidate(i)]
    order = list(dict.fromkeys(symbols + ranks["Exact"] + near))
    refs = []
    for i in order[:limit]:
        case = cases[i]
        refs.append(
            dict(
                id=case["id"],
                match="function" if i in symbols else "same goal" if i in exact else "related words",
                path=index.paths[i],
                metric=case["metric"],
                unit=case["unit"],
                target=case["expect"],
                observed=case["value"],
                n=case["n"],
                forecast=case["label"],
                instrument=instruments.tool(case["instrument"]),
                source=None if before else case["source"],
                result=None if before else case["result_source"],
                anchors=[] if before else case.get("anchors", []),
                linked=sum(
                    any(
                        t < when
                        for item in data["links"].get(ref, {}).values()
                        for t in item["roles"].values()
                    )
                    for ref in case["refs"]
                ),
                strict=case["before_window"] and case["ordered"],
            )
        )
    coverage = [
        {"scope": path[:j], "observations": len(index.paths_at.get(path[:j], ()))}
        for j in range(2, len(path) + 1)
        if "Review" not in path[:j]
    ]
    # Semantic neighbors are a separate, explicitly exploratory list. A dense
    # model always has a nearest record, including for a wholly unrelated task.
    suggestions = []
    for i in ranks.get("Cosine", [])[:limit]:
        score = index.matrix[i] @ vectors(retrieval.question(prompt))
        suggestions.append(
            dict(
                id=cases[i]["id"],
                key=digest(cases[i]["id"])[:16],
                path=index.paths[i],
                cosine=round(float(score), 6),
            )
        )
    return dict(
        before=before or data["end"],
        scope=coverage,
        exact_goals=len(ranks["Exact"]),
        functions=len(symbols),
        related=len(near),
        mode="inspect" if refs else "abstain",
        evidence=refs,
        semantic_candidates=suggestions,
        automatic_route=None,
        earned_xp=0,
    )


def verify_review(note):
    """A later annotation may add links to a human review, never change a grade."""
    valid = (
        isinstance(note, dict)
        and set(note) == {"title", "observation", "boundary", "sources"}
        and all(
            isinstance(note[k], str) and 0 < len(note[k]) <= 800
            for k in ("title", "observation", "boundary")
        )
        and isinstance(note["sources"], list)
        and 1 <= len(note["sources"]) <= 6
    )
    if valid:
        valid = all(
            isinstance(s, dict)
            and set(s) == {"title", "url"}
            and isinstance(s["title"], str)
            and 0 < len(s["title"]) <= 96
            and isinstance(s["url"], str)
            and re.fullmatch(
                r"https://github\.com/[\w-]+/[\w.-]+/(?:pull|issues)/[1-9][0-9]*(?:#issuecomment-\d+)?",
                s["url"],
                flags=re.ASCII,
            )
            for s in note["sources"]
        )
    if not valid:
        raise ValueError("Expected an observation with GitHub issue or pull request sources.")


def verify_study(study, profile):
    # A reviewer's judgment is supplied data. Verify linkage and arithmetic,
    # not the truth of the judgment or the contents of the original receipt.
    def check(ok):
        if not ok:
            raise ValueError("Invalid or inconsistent local Braid review.")

    def identifier(value):
        return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{64}", value)

    def sha(value):
        return isinstance(value, str) and value.startswith("sha256:") and identifier(value[7:])

    def positive(value):
        return type(value) is int and 0 <= value < 2**53

    check(isinstance(study, dict) and study.get("format") == "genesis-braid-study-v1")
    check(isinstance(study.get("sources"), dict) and isinstance(study.get("tasks"), list))
    sources = set(study["sources"].values())
    check(study["tasks"] and all(sha(s) for s in sources) and profile and profile["digest"] in sources)
    receipts, briefs, used = set(), set(), set()
    for task in study["tasks"]:
        check(
            all(
                isinstance(task.get(k), str) and task[k]
                for k in ("id", "title", "brief", "prompt", "memo")
            )
        )
        check(task["id"] not in briefs and identifier(task.get("rubric")))
        briefs.add(task["id"])
        if "retrospective" in task:
            verify_review(task["retrospective"])
        check(isinstance(task.get("labels"), list) and len(task["labels"]) > 0)
        check(all(isinstance(s, str) and s for s in task["labels"]))
        check(isinstance(task.get("answers"), list) and len(task["answers"]) >= 2)
        labels = set()
        for a in task["answers"]:
            check(
                all(
                    isinstance(a.get(k), str) and a[k]
                    for k in ("label", "name", "answer", "model", "mode", "braid")
                )
            )
            check(a["label"] not in labels and a.get("source") in sources)
            labels.add(a["label"])
            used.add(a["source"])
            check(identifier(a.get("receipt")) and a["receipt"] not in receipts)
            receipts.add(a["receipt"])
            check(sha(a.get("launch")) and identifier(a.get("runtime")))
            check(all(positive(a.get(k)) for k in ("input", "output", "duration", "points")))
            bits = a.get("earned")
            check(
                isinstance(bits, str)
                and len(bits) == len(task["labels"])
                and set(bits) <= {"1", "0"}
                and bits.count("1") == a["points"]
            )
    check(used == sources)


def verify_life(life):
    if (
        not isinstance(life, dict)
        or not all(
            type(life.get(k)) is int and 0 <= life[k] < 2**53
            for k in ("xp", "hp", "level", "quests", "events")
        )
        or not isinstance(life.get("pack"), dict)
    ):
        raise ValueError("Expected Genesis status JSON.")
    pack = life["pack"]
    if (
        not all(isinstance(life.get(k), list) for k in ("cards", "wounds", "open"))
        or not all(isinstance(pack.get(k), list) for k in ("stored", "items"))
        or not all(
            type(pack.get(k)) is int and 0 <= pack[k] < 2**53 for k in ("slots", "capacity", "load")
        )
        or life["hp"] != max(0, 3 - len(life["wounds"]))
        or life["level"] != 1 + life["xp"] // 2
        or len(pack["items"]) > pack["slots"]
        or pack["load"] > pack["capacity"]
        or any(
            type(x.get("weight")) is not int or x["weight"] < 1 for x in pack["items"] + pack["stored"]
        )
        or pack["load"] != sum(x["weight"] for x in pack["items"])
    ):
        raise ValueError("Inconsistent Genesis character sheet.")


def main():
    os.umask(0o077)
    p = argparse.ArgumentParser(prog="genesis tree", description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)
    for name, help_ in [
        ("refs", "Select identifiers for optional session matching."),
        ("build", "Read committed climb records and optional session links."),
    ]:
        t = sub.add_parser(name, help=help_)
        t.add_argument("repo", type=Path)
        t.add_argument("out", type=Path)
        t.add_argument("--rev", required=True)
        t.add_argument("--start", type=stamp, required=True)
        t.add_argument("--end", type=stamp, required=True)
        if name == "build":
            t.add_argument("--trace", type=Path, action="append", default=[])
    for name, help_ in [
        ("lookup", "Find exact goals and supporting or contrary precedents."),
        ("requests", "Prepare optional local embedding inputs."),
        ("replay", "Compare earlier-only policies and negative controls."),
        ("pack", "Materialize a candidate AgentProfile and check its resources."),
        ("view", "Write a private offline field guide. No server needed."),
        ("watch", "View the tree and follow one existing local save, read-only."),
    ]:
        t = sub.add_parser(name, help=help_)
        t.add_argument("data", type=Path)
        if name == "lookup":
            t.add_argument("query")
            t.add_argument("--exact", action="store_true")
            t.add_argument("--before", type=stamp)
            t.add_argument(
                "--vectors", type=Path, help="Optional bank with this query and all eligible passages."
            )
            t.add_argument("--limit", type=int, choices=range(1, 11), default=3)
        elif name != "watch":
            t.add_argument("out", type=Path)
        if name == "requests":
            t.add_argument(
                "--query", action="append", default=[], help="Also prepare this private lookup text."
            )
        if name == "replay":
            t.add_argument("--vectors", type=Path)
            t.add_argument("--split", type=stamp, required=True)
            t.add_argument("--hold", type=stamp, required=True)
        if name in ("view", "watch", "pack"):
            t.add_argument(
                "--verify-outcomes",
                action="store_true",
                help="Include the experimental outcome verification instruction.",
            )
        if name in ("view", "watch"):
            t.add_argument("--results", type=Path)
            t.add_argument(
                "--study", type=Path, help="Private Braid study packet with reviewed replies."
            )
            if name == "watch":
                t.add_argument("--world", required=True, help="Existing Genesis world to follow.")
                t.add_argument(
                    "--open", action="store_true", help="Open the private viewer in the default browser."
                )
            else:
                life = t.add_mutually_exclusive_group()
                life.add_argument(
                    "--world", help="Read this existing world including notes, history and moves."
                )
                life.add_argument("--life", type=Path, help="Local snapshot from genesis status --json.")
            t.add_argument("--profile", type=Path)
            t.add_argument(
                "--challenger",
                type=Path,
                help="Verify and show the outcome-check variant beside the original.",
            )
    a = p.parse_args()
    if a.cmd in ("refs", "build"):
        return archive(a)
    data = snapshot(a.data)
    if a.cmd == "lookup":
        vectors, _ = retrieval.vector_store(None if a.exact else a.vectors)
        print(json.dumps(lookup(data, a.query, a.before, a.exact, a.limit, vectors), indent=2))
    elif a.cmd == "requests":
        prompts = {retrieval.question(q) for q in a.query}
        save(a.out, sorted(prompts.union(retrieval.requests(data["cases"]))))
    elif a.cmd == "replay":
        report = replay(a.data, data, a.vectors, a.split, a.hold)
        save(a.out, report)
        print(
            "Exact metric coverage",
            report["retrieval"]["later"]["answerable"],
            "of",
            report["retrieval"]["later"]["all"],
        )
        print("Confidence policy", report["forecasts"]["chosen"])
    else:
        from guide import packet, render

        fingerprint = digest(a.data.read_text())

        def package(mode, path, source=fingerprint, check=a.verify_outcomes):
            checked = subprocess.run(
                [
                    "node",
                    str(ROOT / "pack.mjs"),
                    mode,
                    str(path.resolve()),
                    "check" if check else "original",
                ],
                input=json.dumps(packet(data, source)),
                text=True,
                stdout=subprocess.PIPE,
                check=True,
            )
            return json.loads(checked.stdout)

        if a.cmd == "pack":
            print(json.dumps(package("make", a.out), indent=2))
        elif a.cmd in ("view", "watch"):
            results = read(a.results) if a.results else None
            if results and results.get("dataset") != fingerprint:
                raise ValueError("Replay belongs to a different snapshot.")
            study = read(a.study) if a.study else None
            # An archived launch may predate a correction to excluded rows. Verify
            # the full historical profile against today's eligible evidence. Only
            # its source fingerprint may differ, and surface that fact in the guide.
            source = study.get("dataset", fingerprint) if study else fingerprint
            if not isinstance(source, str) or not re.fullmatch("[0-9a-f]{64}", source):
                raise ValueError("Invalid profile source fingerprint.")
            profile = package("verify", a.profile, source) if a.profile else None
            if profile:
                profile["viewDataset"] = fingerprint
            if study is not None:
                verify_study(study, profile)
            if a.challenger:
                if not profile or a.verify_outcomes:
                    raise ValueError("Compare a challenger with an original --profile.")
                alt = package("verify", a.challenger, source, check=True)
                if study:
                    verify_study(study, alt)
                profile["challenger"] = dict(
                    digest=alt["digest"],
                    bytes=alt["bytes"],
                    added=[line for line in alt["instructions"] if line not in profile["instructions"]],
                )
            character = ["node", str(ROOT / "character.mjs")]
            if a.world:
                life = json.loads(subprocess.check_output([*character, "view", a.world]))
            else:
                life = read(a.life) if a.life else None
            if life is not None:
                verify_life(life)
            watch = a.cmd == "watch"
            html = render(data, results, profile, study, life, watch=watch)
            if watch:
                args = [*character, "watch", a.world] + (["--open"] if a.open else [])
                try:
                    subprocess.run(args, input=html.encode(), check=True)
                except KeyboardInterrupt:
                    pass
            else:
                save(a.out, html)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.SubprocessError) as e:
        sys.exit(str(e))
