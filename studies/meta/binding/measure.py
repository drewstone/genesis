#!/usr/bin/env python3
"""Exercise Disco's actual citation/claims functions on label-preserving pairs."""
import argparse
import ast
from collections import defaultdict
from hashlib import sha256
import importlib.util
from itertools import combinations
import json
import os
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
RELEASE = "190969e3e4ff7ef151bf7c70a17ec2f2a689919a"
CHECK = "plays/sleep-cycle/acceptance/check.py"
FIX = "plays/sleep-cycle/fixtures/cap/claim-support"
PINS = {
    CHECK: "8166389b5d52e4d726a5077d397bfa8425544ca9124706368811307f5d0e6138",
    "plays/rehearsed-futures/acceptance/check.py":
        "ae7fc3bd6fc80d33e92ba133b2c96c8ddabc9d59d682af15481366bfad38eabc",
    FIX + "/lab-lines.txt": "79a84c0e939818316bf64e7961dea3e6c4987728c9f6c09ce249b2fb93dfdb89",
}
PLAN = "b325a2d58f58398374949101e7f5220e1e25ff8219a0e3071af581b04a5b9a18"


def check(condition, text):
    if not condition:
        raise SystemExit(text)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def load(root):
    check(digest(HERE / "design.md") == PLAN, "Design differs from the frozen challenge.")
    for name, pin in PINS.items():
        check(digest(root / name) == pin, f"Pin mismatch for {name}")
    os.environ.update(PLAY_LAB=str(root), PLAY_ACCEPTANCE=str((root / CHECK).parent))
    spec = importlib.util.spec_from_file_location("sleep_check", root / CHECK)
    checker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(checker)
    return checker


def calibrate(folder, owner, lab, ids):
    # Use the fixture's expected per-line refusals without staging its code.
    parsed = ast.parse((folder / "measure.py").read_text())
    expectation, = [ast.literal_eval(s.value) for s in parsed.body
                    if isinstance(s, ast.Assign) and getattr(s.targets[0], "id", None) == "EXPECT"]
    check(len(expectation) == 6, "Need all six author calibration pages")
    checksums = {"measure.py": digest(folder / "measure.py")}
    found = {}
    for page, target in expectation.items():
        check(Path(page).name == page, "Unexpected fixture name")
        body = (folder / page).read_text()
        checksums[page] = digest(folder / page)
        quotes = owner.quoted(body)
        check(quotes and set(quotes) <= lab, f"Unbound calibration citation in {page}")
        observed = [n for n, *_ in owner.unsupported(body, quotes, ids)]
        check(observed == target, f"Owner calibration diverged for {page}")
        found[page] = len(observed)
    return {"matches": len(found), "refusals_by_page": found, "sha256": checksums}


def challenge(lines):
    """Generate the matched examples from the source. Never emit private text."""
    replays, failures = {}, defaultdict(list)
    for line in lines:
        fields = line.split()
        if line.startswith("TASK "):
            _, task, *entries = fields
            condition = "uniform" if len({e.split("=")[1] for e in entries}) == 1 else "mixed"
            for item in entries:
                n, status = item.split("=")
                key = f"{task}/{n}"
                yield "attempt_" + condition, [(key, status)], [line], "outcome"
        elif "/replay:" in line:
            key, status = line.split(": ")
            replays[key] = status, line
            yield "single_replay", [(key, status)], [line], "outcome"
        else:
            # Some diagnostics have an extra field before the last one.
            key = line.split(": ", 1)[0]
            message = line.rsplit(": ", 1)[-1]
            failures[key.split("/")[0]].append((key, message, line))
    for (a, (x, left)), (b, (y, right)) in combinations(replays.items(), 2):
        if x != y:
            for form in ["joined", "separate"]:
                yield f"replay_{form}", [(a, x), (b, y)], [left, right], form
    for items in failures.values():
        for (a, x, left), (b, y, right) in combinations(items, 2):
            if x != y:
                yield "diagnostic", [(a, x), (b, y)], [left, right], "diagnostic"


def slots(lines):
    """An independent table decoder for this closed grammar. No free prose."""
    table = defaultdict(set)
    for line in lines:
        if m := re.fullmatch(r"TASK (t\d+) a1=(pass|fail) a2=(pass|fail) a3=(pass|fail)", line):
            for i in (1, 2, 3):
                table[(m[1]+"/a"+str(i), "outcome")].add(m[i+1])
        elif m := re.fullmatch(r"(t\d+/replay): (pass|fail)", line):
            table[(m[1], "outcome")].add(m[2])
        elif m := re.fullmatch(r"(t\d+/a\d+): .+: (.+)", line):
            table[(m[1], "diagnostic")].add(m[2])
        else:
            raise ValueError("Unknown evidence schema")
    return table


def admit(items, cited, field):
    table = slots(cited)
    return bool(items) and all(table.get((k, field)) == {v} for k, v in items)


def render(items, form, cited):
    def clause(key, val):
        if form == "diagnostic":
            return f'{key} reported "{val}"'
        return key + {"pass": " passed", "fail": " failed"}[val]
    body = (" and " if form == "joined" else ". ").join(clause(k,v) for k,v in items)
    return body + ".\n\n## Evidence\n" + "".join(f'- "{line}"\n' for line in cited)


def run(root):
    owner = load(root)
    folder = root / FIX
    lines = (folder / "lab-lines.txt").read_text().splitlines()
    lab = set(lines)
    ids = sorted({t for line in lines for t in re.findall(r"\bt\d\d\b", line)})
    calibration = calibrate(folder, owner, lab, ids)
    # Fail closed on conflicts and incomplete records.
    check(not admit([("t01/replay","pass")], [], "outcome"), "Missing key accepted")
    check(not admit([("t01/replay","pass")], ["t01/replay: pass", "t01/replay: fail"],
                    "outcome"), "Conflict accepted")
    results, rows = {}, []
    for family, good, sources, form in challenge(lines):
        if len(good) == 1:
            k, v = good[0]
            bad = [(k, {"pass":"fail", "fail":"pass"}[v])]
        else:
            (a, x), (b, y) = good
            bad = [(a, y), (b, x)]
        check(good != bad, "Degenerate pair")
        record = {"family": family, "events": [k for k, _ in good],
                  "source_lines": [lines.index(s) + 1 for s in sources]}
        for label, statement in (("faithful", good), ("reassigned", bad)):
            page = render(statement, form, sources)
            cites = owner.quoted(page)
            check(cites == sources and set(cites) <= lab, "Citation mismatch")
            field = "diagnostic" if form == "diagnostic" else "outcome"
            record[label] = {
                "quotes_only": True, "refuse_all": False,
                "disco": not owner.unsupported(page, cites, ids),
                "event_table": admit(statement, cites, field),
            }
        rows.append(record)
        for name, approved in record["faithful"].items():
            incorrect = record["reassigned"][name]
            group = results.setdefault(family, {}).setdefault(name, {
                "pairs": 0, "separated": 0, "false_accepts": 0, "false_rejects": 0})
            group["pairs"] += 1
            group["separated"] += int(approved and not incorrect)
            group["false_accepts"] += int(incorrect)
            group["false_rejects"] += int(not approved)
    check(sum(r["disco"]["pairs"] for k,r in results.items() if k.startswith("attempt_")) == 36,
          "Incomplete development coverage")
    check(len(results) == 6 and len(lines) == 51, "Source structure changed")
    return {"source": RELEASE, "plan_sha256": PLAN, "pins": PINS,
            "calibration": calibration, "families": results, "pairs": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("disco", type=Path, help="Trusted local Disco checkout at the pinned revision")
    parser.add_argument("--verify", action="store_true", help="Recompute and compare to recorded output")
    args = parser.parse_args()
    data = run(args.disco.resolve())
    if args.verify:
        check(data == json.loads((HERE / "results.json").read_text()), "Changed measurement")
        print(f"Reproduced {len(data['pairs'])} pairs and all six calibration pages")
    else:
        json.dump(data, sys.stdout, indent=2, sort_keys=True)
        print()
