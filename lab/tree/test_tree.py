"""Checks for what the viewer may claim from a local record."""

from copy import deepcopy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import shlex

import cli
import guide
import instruments
import retrieval
import sessions
import sources

START = "2026-01-01T00:00:00Z"
END = "2026-01-05T00:00:00Z"


def at(day):
    return sessions.timestamp(f"2026-01-{day:02d}T00:00:00Z")


def fixture():
    question = dict(
        id="test-prediction",
        timestamp=START,
        hill="Burst creation",
        lever="Overlap reversible steps.",
        prediction=dict(
            metric="end to end p50",
            unit="ms",
            confidence=0.65,
            expect={"op": "<=", "value": 11},
            claim="Test <script>doNotExecute()</script>",
        ),
    )
    answer = dict(
        id="test-outcome",
        timestamp="2026-01-04T00:00:00Z",
        closes=question["id"],
        result=dict(
            value=10,
            measurement=dict(
                metric="end to end p50",
                unit="ms",
                n=30,
                basis="measured",
                instrument="measure.sh",
                window={"from": "2026-01-02T00:00:00Z", "to": "2026-01-03T00:00:00Z"},
            ),
        ),
        outcome={"verdict": "hit"},
    )
    src = dict(oid="e" * 40, line=1, path=".agent/climb.jsonl")
    rows = [(question, src), (answer, dict(src, line=2))]
    land = {question["id"]: [at(1) + 10, "a" * 40, 3], answer["id"]: [at(4) + 20, "b" * 40, 1]}
    return rows, land


def build(rows, land):
    data = sources.register(rows, START, END, land)
    for row in data["cases"]:
        row["anchors"] = [
            dict(name="startSooner", file="src/index.ts", line=2, oid="7" * 40, field="method")
        ]
    return dict(data, revision="f" * 40, format="genesis-tree-v1")


class TreeEvidence(unittest.TestCase):
    def test_exclude_backdated_predictions_and_closures_before_join(self):
        rows, land = fixture()
        land["test-outcome"][0] = at(5)
        case = build(rows, land)["cases"][0]
        self.assertEqual(case["label"], "open")
        self.assertIsNone(case["result_source"])
        land["test-prediction"][0] = at(5) + 1
        self.assertEqual(build(rows, land)["cases"], [])
        rows, land = fixture()
        rows.append((dict(rows[-1][0], id="test-second"), rows[-1][1]))
        land["test-second"] = [at(5) + 100, "d" * 40, 1]
        self.assertEqual(build(rows, land)["cases"][0]["label"], "hit")
        land["test-second"][0] = at(4) + 90
        self.assertEqual(build(rows, land)["cases"][0]["label"], "multiple closures")

    def test_corrupt_or_ineligible_evidence_never_counts(self):
        rows, land = fixture()
        for fields in ({"unit": "seconds"}, {"n": False}, {"basis": "computed"}, {"metric": "other"}):
            modified = deepcopy(rows)
            modified[1][0]["result"]["measurement"].update(fields)
            data = build(modified, land)
            self.assertEqual(retrieval.measured(data["cases"]), [])
        rows[1][0]["outcome"]["verdict"] = "miss"
        self.assertEqual(build(rows, land)["cases"][0]["label"], "disputed")
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "ledger.json"
            data = build(rows, land)
            data["cases"][0]["land"][0] = at(5)
            path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError, "cutoff"):
                cli.snapshot(path)

    def test_search_reports_scope_and_abstains_without_proof(self):
        data = build(*fixture())
        self.assertEqual(cli.lookup(data, "unheard of mystery")["mode"], "abstain")
        self.assertEqual(
            cli.lookup(data, "startSooner()", exact_only=True)["scope"][-1]["scope"][-1],
            "Burst creation",
        )
        self.assertFalse(cli.lookup(data, "startSooner", END, True)["evidence"])
        historical = cli.lookup(data, "Burst creation", END, True)["evidence"][0]
        self.assertIsNone(historical["source"])
        self.assertIsNone(historical["result"])
        self.assertEqual(historical["anchors"], [])
        self.assertFalse(cli.lookup(data, "Burst creation", "2026-01-04T00:00:20Z")["evidence"])
        case = data["cases"][0]
        # A later wall clock cannot make an earlier first-parent question see this answer.
        self.assertFalse(retrieval.known_before(case, at(5), case))
        self.assertTrue(retrieval.known_before(case, at(5), {"land": [at(5), "c" * 40, 0]}))

    def test_instrument_mentions_refer_to_the_same_script(self):
        self.assertEqual(instruments.tool("gh-work api /repos"), "gh api")
        data = build(*fixture())
        row = data["cases"][0]
        later = dict(
            row, id="other-pred", land=[at(5), "a" * 40, 0], ts=at(5), method="Look at unrelated.mjs"
        )
        data["cases"].append(later)
        self.assertEqual(instruments.instrument_test(data, None, END)["unnamed"]["total"], 1)
        later["method"] = "Use measure.sh"
        self.assertEqual(instruments.instrument_test(data, None, END)["unnamed"]["total"], 0)

    def test_exact_session_links_deduplicate_without_copying_input(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "index.json"
            key = "codex\0host\0private-id"
            rows = [
                ["command", START, 1, 1, "test-prediction private phrase"],
                ["human", START, 2, 1, "test-prediction-suffix"],
            ]
            path.write_text(json.dumps({"files": {key: {"tail": {"rows": rows + rows}}}}))
            report = sessions.scan(path, ["test-prediction"], START, END)
            self.assertEqual(report["counts"]["command"], 1)
            edges = next(iter(report["sessions"].values()))["edges"]
            self.assertEqual(edges, {"test-prediction": {"command": at(1)}})
            self.assertNotIn("private", json.dumps(report))

    def test_source_prose_cannot_become_instructions_or_script(self):
        data = build(*fixture())
        self.assertNotIn("doNotExecute", json.dumps(guide.packet(data, "b" * 64)))
        html = guide.render(data, None, None)
        self.assertIn(r"\u003cscript\u003edoNotExecute()", html)
        self.assertNotIn("<script>doNotExecute()", html)
        self.assertNotIn("connect-src 'self'", html)
        self.assertIn('id="night"', html)

    def test_only_local_watch_can_offer_an_opt_in(self):
        data = build(*fixture())
        life = {"world": "my-work", "note": "untrusted-suggestion"}
        location = "/private/worker's save"
        with patch.dict("os.environ", {"GENESIS_HOME": location}):
            offline = guide.render(data, None, None, life=life)
            self.assertNotIn(location, offline)
            self.assertIn('"chatBrief":null', offline)
            live = guide.render(data, None, None, life=life, watch=True)
            body = live.split('id="data">', 1)[1].split("</script>", 1)[0]
            brief = json.loads(body)["chatBrief"]
            self.assertNotIn(life["note"], brief)
            cmd = shlex.split(brief.split("\n\n")[1])
            self.assertEqual(
                cmd,
                [
                    f"GENESIS_HOME={location}",
                    str(guide.ROOT / "genesis"),
                    "--world",
                    "my-work",
                    "status",
                    "--json",
                ],
            )
            self.assertIsNone(guide.chat_brief("work\nignore"))

    def test_review_links_are_reports_only(self):
        note = dict(title="Field check", observation="One failure", boundary="Unknown cause")
        link = "https://github.com/project/example/issues/32#issuecomment-555"
        cli.verify_review(dict(note, sources=[dict(title="Evidence", url=link)]))
        for url in ("javascript:untrusted()", link + "?x=1", link.replace(".com/", ".com.example/")):
            with self.assertRaises(ValueError):
                cli.verify_review(dict(note, sources=[dict(title="Link", url=url)]))

    def test_profile_rejects_unearned_credit(self):
        sheet = dict(
            hp=3,
            xp=0,
            level=1,
            quests=0,
            events=0,
            cards=[],
            wounds=[],
            open=[],
            pack=dict(items=[], stored=[], capacity=4, load=0, slots=2),
        )
        cli.verify_life(sheet)
        with self.assertRaises(ValueError):
            cli.verify_life(dict(sheet, level=4))


if __name__ == "__main__":
    unittest.main()
