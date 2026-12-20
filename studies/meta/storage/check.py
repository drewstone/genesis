"""Reconcile the anonymous release. With --workspace, verify independently using grouped SQL."""
import argparse
import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path


def same(left, right):
    if left != right:
        raise ValueError("Storage accounting mismatch")


def check_totals(m):
    # Values are counts, a schema limitation and the workspace-wide date range.
    def inspect(value):
        if isinstance(value, dict):
            for key, item in value.items():
                same(bool(re.fullmatch(r"[a-z0-9_]+", key)), True)
                inspect(item)
        elif isinstance(value, list):
            for item in value:
                inspect(item)
        elif isinstance(value, str):
            same(bool(re.fullmatch(r"not_recorded|\d{4}-\d\d-\d\d", value)), True)
        else:
            same(type(value) is int and value >= 0, True)

    inspect(m)
    source, arts, store = m["source"], m["artifacts"], m["digest_store"]
    for section in (source, arts, m["documents"]):
        for field in ("references", "bytes"):
            same(section[field], sum(row[field] for row in section["by_name"].values()))
    for section, reuse in ((source, "reuse_sha256"), (arts, "reuse_git_object_id")):
        same(section["bytes"], section["distinct"]["bytes"] + sum(
            x["repeated_bytes_in_step"] for x in section[reuse].values()))
    for field in ("references", "bytes"):
        same(source[field], source["entry"][field] + source["companions"][field])
        unknown = arts["without_sha256"]
        same(arts[field], arts["with_sha256"][field] + unknown[field])
        same(unknown[field], unknown["matching_indexed_object_and_size"][field] + unknown["unresolved"][field])
    for field in ("objects", "bytes"):
        same(store["indexed_sha256"][field], sum(store[k][field] for k in
             ("size_match", "missing", "wrong_size_expected")))
    same(store["indexed_sha256"]["bytes"] + store["cross_kind_overlap_bytes"],
         source["distinct"]["bytes"] + arts["with_sha256"]["distinct"]["bytes"] +
         m["documents"]["distinct"]["bytes"])
    blocks = source["growth"]["by_save_order"]
    same(source["bytes"], sum(r["logical_bytes"] for r in blocks))
    same(source["distinct"]["bytes"], sum(r["new_to_workspace_source_bytes"] for r in blocks))
    for key in ("files", "bytes", "allocated_file_bytes"):
        same(m["on_disk"]["total"][key], sum(d.get(key, 0) for d in m["on_disk"]["areas"].values()))


def check_private(m, db):
    source, artifacts = m["source"], m["artifacts"]

    def totals(statement, group):
        sql = "SELECT COUNT(*), COALESCE(SUM(bytes), 0) FROM (" + statement + ")"
        same(db.execute(sql).fetchone(), (group.get("references", group.get("objects")), group["bytes"]))

    totals("SELECT bytes FROM source_files", source)
    totals("SELECT bytes FROM artifacts", artifacts)
    totals("SELECT bytes FROM documents", m["documents"])
    totals("SELECT bytes FROM artifacts WHERE digest IS NULL", artifacts["without_sha256"])
    totals("SELECT bytes FROM artifacts WHERE digest IS NOT NULL", artifacts["with_sha256"])
    totals("""SELECT MAX(s.bytes) bytes FROM source_files s JOIN revisions r ON r.digest=s.revision
               GROUP BY s.digest HAVING COUNT(DISTINCT r.play_id) > 1""", source["shared_by_multiple_plays"])
    totals("""SELECT MAX(a.bytes) bytes FROM artifacts a JOIN runs u ON u.id=a.run_id
               JOIN revisions r ON r.digest=u.revision GROUP BY a.object_id
               HAVING COUNT(DISTINCT r.play_id) > 1""", artifacts["shared_by_multiple_plays"])
    for fields, level in (("s.revision, s.digest", "revision"), ("r.play_id, s.digest", "play_id"), ("s.digest", "global")):
        totals("SELECT MAX(s.bytes) bytes FROM source_files s JOIN revisions r ON r.digest=s.revision GROUP BY " +
               fields, source["reuse_sha256"][level])
    for fields, level in (("a.run_id, a.object_id", "run_id"), ("r.play_id, a.object_id", "play_id"), ("a.object_id", "global")):
        totals("""SELECT MAX(a.bytes) bytes FROM artifacts a JOIN runs u ON u.id=a.run_id
               JOIN revisions r ON r.digest=u.revision GROUP BY """ + fields, artifacts["reuse_git_object_id"][level])
    totals("""SELECT MAX(bytes) bytes FROM (
               SELECT digest,bytes FROM source_files UNION ALL
               SELECT digest,bytes FROM documents UNION ALL
               SELECT digest,bytes FROM artifacts WHERE digest IS NOT NULL
             ) GROUP BY digest""", m["digest_store"]["indexed_sha256"])
    # Independently find each digest's first saved occurrence using SQL ranks.
    firsts = db.execute("""
        WITH ranked AS (SELECT digest, row_number() OVER (ORDER BY saved_at,digest) n FROM revisions),
        earliest AS (SELECT MIN(n) first_seen, MAX(bytes) bytes
            FROM source_files JOIN ranked ON ranked.digest=revision GROUP BY source_files.digest)
        SELECT (first_seen-1)/25, SUM(bytes) FROM earliest GROUP BY 1
    """)
    new = dict(firsts)
    cumulative = 0
    for i, block in enumerate(source["growth"]["by_save_order"]):
        same(block["new_to_workspace_source_bytes"], new.get(i, 0))
        cumulative += new.get(i, 0)
        same(block["cumulative_distinct_source_bytes"], cumulative)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path, nargs="?", default=Path(__file__).with_name("summary.json"))
    parser.add_argument("--workspace", type=Path)
    args = parser.parse_args()
    summary = json.loads(args.summary.read_text())
    check_totals(summary)
    print("Aggregate reconciliation passed")
    if args.workspace:
        database = args.workspace.resolve() / "workspace.sqlite"
        with closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as db:
            db.executescript("PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; BEGIN;")
            check_private(summary, db)
        print("Independent SQL reconciliation passed")
