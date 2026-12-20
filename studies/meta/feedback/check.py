"""Regression checks for the revised public release. No private input is needed."""
import json
from copy import deepcopy
from math import isclose
from pathlib import Path

from study import analyze, check, validate_release


def reject(data):
    try:
        validate_release(data)
    except ValueError:
        return
    raise AssertionError("Unexpected material in public release")


def main():
    data = json.loads(Path(__file__).with_name("counts.json").read_text())
    result = analyze(data)
    all_turns = result["panels"]["all"]
    check((all_turns["turns"], all_turns["corrections"], all_turns["caught"]) == (868, 272, 11))
    check(data["matched"] == 861 and data["unmatched_known_session"] == 7)
    check(isclose(result["later_interrupt"]["delta"], 0.000277351514181812))
    check(isclose(result["timed_lag"]["delta"], -0.007032790493308131))
    check(result["private_checks_rounded"]["omission_signs_stable"])
    check(result["private_checks_rounded"]["timed_flag_change_below_0_001"])

    # Fail closed on extra fields, nested arrays, sparse counts or extra precision.
    extra = deepcopy(data)
    extra["timed_later"]["unexpected"] = []
    reject(extra)
    nested = deepcopy(data)
    nested["all"]["cells"][0] = []
    reject(nested)
    sparse = deepcopy(data)
    sparse["timed_earlier"]["cells"][0] = 1
    reject(sparse)
    precise = deepcopy(data)
    precise["private_checks_rounded"]["flag_delta_se"] = 0.00031
    reject(precise)
    print("Pooled estimates and release-format checks passed")


if __name__ == "__main__":
    main()
