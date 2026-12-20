#!/usr/bin/env python3
"""Registered historical contrast, by task. No services, accounts, or model required."""
import csv
from collections import Counter
from fractions import Fraction
from hashlib import sha256
import io
from itertools import product
import json
from math import comb
from pathlib import Path
from random import Random

ROOT = Path(__file__).resolve().parent
LABELS = ["with_pages", "without_pages"]


def read(path, digest):
    data = (ROOT / path).read_bytes()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"{path} differs from the checked source")
    pairs = {}
    for row in csv.DictReader(io.StringIO(data.decode("ascii"))):
        key = (row["task"], int(row["attempt"]))
        if key in pairs or any(row[a] not in {"pass","fail","no-diff"} for a in LABELS):
            raise ValueError(f"Bad row at {key}")
        pairs[key] = tuple(int(row[arm] == "pass") for arm in LABELS)
    tasks = [f"t{i:02}" for i in range(1,15)]
    if set(pairs) != set(product(tasks, (1,2,3))):
        raise ValueError("Missing or unrecognized task or label")
    return {t: [pairs[t,k] for k in range(1,4)] for t in tasks}


def exact(pairs):
    # Within each task, assign 3 of the 6 observed results to pages.
    # Conditional on the margins, the weight of one choice is 1 / C(6,3).
    distribution = {0: 1}
    gap = 0
    for with_, without in pairs:
        s = with_ + without
        gap += with_ - without
        nxt = Counter()
        for x, weight in distribution.items():
            for j in range(4):
                nxt[x+2*j-s] += weight * comb(s,j) * comb(6-s,3-j)
        distribution = nxt
    denominator = 20 ** len(pairs)
    if sum(distribution.values()) != denominator:
        raise ArithmeticError("Lost null mass")
    return Fraction(sum(w for x,w in distribution.items() if abs(x)>=abs(gap)), denominator)


def discordant(pairs):
    plus = sum(a>b for a,b in pairs)
    minus = sum(a<b for a,b in pairs)
    tail = sum(comb(plus+minus, i) for i in range(min(plus,minus)+1))
    return {"with_only": plus, "without_only": minus, "with": sum(a for a,b in pairs),
            "without": sum(b for a,b in pairs), "exact_p": min(1.0, 2*tail/2**(plus+minus))}


def analyze(data):
    pairs = [tuple(map(sum,zip(*rows))) for rows in data.values()]
    delta = [a-b for a,b in pairs]
    n, gap = len(delta), sum(delta)
    bootstrap = Random(20261113)
    draws = sorted(sum(bootstrap.choice(delta) for _ in range(n)) for _ in range(10_000))
    flips = [d for d in delta if d]
    exceed = sum(abs(sum(x*y for x,y in zip(flips,sign))) >= abs(gap)
                 for sign in product((-1,1),repeat=len(flips)))
    percent = lambda v: round(100*v,6)
    return {
        "paired_pass_counts": dict(zip(data, pairs)),
        "n_tasks": n, "n_attempts_per_arm": 3*n,
        "totals": list(map(sum, zip(*pairs))),
        "delta_pp": percent(gap/(3*n)),
        "ci95_task_bootstrap_pp": [percent(draws[i]/(3*n)) for i in (249,9749)],
        "permutation_p": float(exact(pairs)), "task_sign_flip_p": exceed/(2**len(flips)),
        "better_same_worse": [sum(d>0 for d in delta), n-len(flips), sum(d<0 for d in delta)],
        "first_label": discordant([rows[0] for rows in data.values()]),
        "any_label": discordant([(int(a>0),int(b>0)) for a,b in pairs]),
        "exploratory_leave_one_task_out_pp": [percent((gap-f(delta))/(3*(n-1))) for f in (max,min)]
    }


def results():
    primary = read("attempts.csv","be4d6bb5d664eb23a2439a47e0819ff80ebb26bd76dcc591f92c774f7b7da37e")
    extra = read("sensitivity-13a-attempts.csv","5ac4c8b2506753c46778294323c3515cd8db012062b556071e7c89c78841c936")
    if any(r1[1]!=r2[1] for t in primary for r1,r2 in zip(primary[t],extra[t])):
        raise ValueError("Control changed")
    if exact([(3,0)]) != Fraction(1,10) or exact([(0,0)]) != 1:
        raise ArithmeticError("Null calibration failed")
    active = analyze(primary)
    if (active["totals"],active["permutation_p"]) != ([13,10],0.4375):
        raise ValueError("Did not reproduce the earlier estimate")
    return {"primary_13b": active, "sensitivity_13a_same_control": analyze(extra)}


if __name__ == "__main__":
    print(json.dumps(results(), indent=2))
