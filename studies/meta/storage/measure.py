"""Read-only Disco storage inventory. Stdout is anonymous. No blob or log contents are read."""

import argparse
import hashlib
import json
import os
import re
import sqlite3
import stat
from collections import Counter, defaultdict
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

SHA = re.compile(r"sha256:[0-9a-f]{64}")
BLOB = re.compile(r"blobs/[0-9a-f]{2}/[0-9a-f]{62}")
BUILD = {"build", "target", "dist", "node_modules", "venv", ".venv", "__pycache__", ".next", "cmakefiles"}
EXTENSIONS = {
    "binary_name": {"so", "dylib", "bin", "exe", "dll", "elf", "o", "a", "wasm", "jar", "pyc", "rlib", "class"},
    "archive": {"gz", "tgz", "tar", "zip", "bz2", "xz", "zst", "7z", "whl"},
    "media": {"svg", "png", "gif", "jpg", "jpeg", "mp4", "webm", "webp", "pdf", "wav", "glb"},
    "code": {"py", "rs", "mjs", "js", "ts", "tsx", "sh", "lean", "html", "css", "tex", "c", "cpp", "h", "go"},
    "patch": {"patch", "diff"},
    "data": {"csv", "tsv", "parquet", "db", "sqlite", "ndjson", "npy", "npz"},
    "markdown": {"md"}, "json": {"json"}, "jsonl": {"jsonl"},
}


def require(ok, problem):
    if not ok:
        raise ValueError(problem)


def file_kind(path):
    name = path.lower().rsplit("/", 1)[-1]
    suffix = name.rpartition(".")[2] if "." in name else ""
    if suffix == "b64":
        # A named payload is a hint only. Never decode the data.
        tokens = set(re.findall(r"\.([a-z0-9]+)\b", name[:-4]))
        for label, endings in EXTENSIONS.items():
            if tokens & endings:
                return "b64_" + (label if label in ("binary_name", "archive", "media") else "source_or_data")
        return "b64_unknown"
    return next((label for label, endings in EXTENSIONS.items() if suffix in endings), "other")


def in_build(path):
    return any(p in BUILD for p in path.lower().split("/")[:-1])


def stat_inventory(root):
    """No symlink traversal. Attribute allocated file blocks to each inode once."""
    groups = defaultdict(Counter)
    blobs, inodes = {}, set()
    project_types = defaultdict(Counter)
    stack = [(root, "")]
    device = root.stat().st_dev
    while stack:
        directory, prefix = stack.pop()
        with os.scandir(directory) as entries:
            for item in sorted(entries, key=lambda e: e.name):
                path = prefix + item.name
                top = path.partition("/")[0]
                area = top if top in ("blobs", "drafts", "feedback", "projects") else "other"
                if top in ("workspace.sqlite", "workspace.sqlite-wal", "workspace.sqlite-shm"):
                    area = "sqlite"
                st = item.stat(follow_symlinks=False)
                info = groups[area]
                if stat.S_ISLNK(st.st_mode) or st.st_dev != device:
                    info["skipped_links_or_mounts"] += 1
                elif stat.S_ISDIR(st.st_mode):
                    info["directories"] += 1
                    stack.append((item.path, path + "/"))
                elif stat.S_ISREG(st.st_mode):
                    info["files"] += 1
                    info["bytes"] += st.st_size
                    if st.st_mode & 0o111:
                        info["executable_files"] += 1
                        info["executable_bytes"] += st.st_size
                    inode = (st.st_dev, st.st_ino)
                    if inode in inodes:
                        info["repeated_inode_paths"] += 1
                    else:
                        inodes.add(inode)
                        info["allocated_file_bytes"] += st.st_blocks * 512
                    if BLOB.fullmatch(path):
                        blobs["sha256:" + path[6:].replace("/", "")] = st.st_size
                    if area == "projects":
                        kind = project_types[file_kind(path)]
                        kind["files"] += 1
                        kind["bytes"] += st.st_size
                        if in_build(path):
                            info["project_build_directory_bytes"] += st.st_size
                else:
                    info["skipped_special_files"] += 1
    return blobs, {"areas": dict(groups), "total": sum(groups.values(), Counter()),
                   "project_folder_types": dict(project_types)}


def rows(db, sql):
    return [dict(row) for row in db.execute(sql)]


def read_index(db):
    revisions = rows(db, "SELECT digest, play_id, entry, saved_at FROM revisions ORDER BY saved_at,digest")
    sources = rows(db, """SELECT s.revision, r.play_id, s.path, s.digest, s.bytes, s.executable,
                        s.path=r.entry AS is_entry FROM source_files s JOIN revisions r ON r.digest=s.revision""")
    runs = rows(db, """SELECT u.id, u.revision, r.play_id FROM runs u JOIN revisions r ON r.digest=u.revision""")
    artifacts = rows(db, """SELECT a.run_id, u.revision, r.play_id, a.path, a.object_id, a.digest, a.bytes
                          FROM artifacts a JOIN runs u ON u.id=a.run_id JOIN revisions r ON r.digest=u.revision""")
    documents = rows(db, """SELECT d.run_id, u.revision, r.play_id, d.name AS path, d.digest, d.bytes
                          FROM documents d JOIN runs u ON u.id=d.run_id JOIN revisions r ON r.digest=u.revision""")
    for table, records in [("source_files", sources), ("runs", runs), ("artifacts", artifacts), ("documents", documents)]:
        require(db.execute("SELECT COUNT(*) FROM " + table).fetchone()[0] == len(records), "Unlinked indexed rows")
    drafts = rows(db, "SELECT entry, revision FROM drafts ORDER BY entry")
    return revisions, sources, runs, artifacts, documents, drafts


def amounts(items):
    return {"references": len(items), "bytes": sum(r["bytes"] for r in items)}


def unique_sizes(items, *keys):
    result = {}
    for row in items:
        key = tuple(row[k] for k in keys)
        require(result.setdefault(key, row["bytes"]) == row["bytes"], "Sizes disagree for one content ID")
    return {"objects": len(result), "bytes": sum(result.values())}


def split_by(items, key):
    groups = defaultdict(list)
    for row in items:
        groups[row[key]].append(row)
    return groups


def reuse(items, first, content):
    # Nested scopes make these savings mutually exclusive.
    previous, out = sum(r["bytes"] for r in items), {}
    for name, fields in [(first, (first, content)), ("play_id", ("play_id", content)), ("global", (content,))]:
        distinct = unique_sizes(items, *fields)
        out[name] = {**distinct, "repeated_bytes_in_step": previous - distinct["bytes"]}
        previous = distinct["bytes"]
    return out


def shared_across_plays(items, content):
    grouped = split_by(items, content)
    shared = [group[0] for group in grouped.values() if len({r["play_id"] for r in group}) > 1]
    return unique_sizes(shared, content)


def summarize(items, blobs, content):
    grouped = defaultdict(list)
    for row in items:
        grouped[file_kind(row["path"])].append(row)
    return {
        **amounts(items),
        "distinct": unique_sizes(items, content),
        "shared_by_multiple_plays": shared_across_plays(items, content),
        "direct_size_match": amounts([r for r in items if r["digest"] and blobs.get(r["digest"]) == r["bytes"]]),
        "in_build_directories": amounts([r for r in items if in_build(r["path"])]),
        "by_name": {
            k: {**amounts(v), "distinct_bytes": unique_sizes(v, content)["bytes"],
                "direct_distinct_bytes": unique_sizes(
                    [r for r in v if r["digest"] and blobs.get(r["digest"]) == r["bytes"]], "digest"
                )["bytes"]}
            for k, v in grouped.items()
        },
    }


def growth(revisions, sources):
    grouped = split_by(sources, "revision")
    seen, per_play = set(), defaultdict(set)
    blocks, private = [], []
    cumulative = 0
    for i, rev in enumerate(revisions, 1):
        batch = grouped[rev["digest"]]
        require(sum(r["is_entry"] for r in batch) == 1, "Entry missing or ambiguous")
        local = per_play[rev["play_id"]]
        unique = {r["digest"]: r["bytes"] for r in batch}
        fresh = sum(b for key, b in unique.items() if key not in seen)
        details = {"file_references": len(batch), "logical_bytes": amounts(batch)["bytes"],
                   "distinct_bytes": sum(unique.values()), "new_to_workspace_source_bytes": fresh,
                   "new_to_play_bytes": sum(b for key, b in unique.items() if key not in local),
                   "first_revision_for_play": int(not local)}
        local.update(unique)
        seen.update(unique)
        cumulative += fresh
        private.append({**rev, **details})
        if (i - 1) % 25 == 0:
            blocks.append(Counter())
        blocks[-1].update(details)
        blocks[-1]["through_revision"] = i
        blocks[-1]["cumulative_distinct_source_bytes"] = cumulative
    return {"by_save_order": blocks, "no_new_content": sum(not r["new_to_workspace_source_bytes"] for r in private),
            "largest_new_bytes": max((r["new_to_workspace_source_bytes"] for r in private), default=0)}, private


def analyze(index, blobs, disk):
    revisions, sources, runs, artifacts, documents, drafts = index
    require(all(re.fullmatch(r"(?:[0-9a-f]{40}|[0-9a-f]{64})", r["object_id"]) for r in artifacts),
            "Unexpected artifact ID")
    hashed = [r for r in artifacts if r["digest"] is not None]
    unknown = [r for r in artifacts if r["digest"] is None]
    linked = sources + hashed + documents
    expected = {}
    for row in linked:
        sha = row["digest"]
        require(SHA.fullmatch(sha), "Unexpected content ID")
        require(expected.setdefault(sha, row["bytes"]) == row["bytes"], "Inconsistent SHA-256 sizes")
    known_ids = {}
    for row in hashed:
        key = row["object_id"]
        require(known_ids.setdefault(key, row["digest"]) == row["digest"], "Inconsistent Git object mapping")
    indirect = [r for r in unknown if blobs.get(known_ids.get(r["object_id"])) == r["bytes"]]
    unresolved = [r for r in unknown if blobs.get(known_ids.get(r["object_id"])) != r["bytes"]]

    def inventory(mapping):
        return {"objects": len(mapping), "bytes": sum(mapping.values())}

    growth_report, revision_rows = growth(revisions, sources)
    digest_reuse = reuse(sources, "revision", "digest")
    require(sum(r["new_to_play_bytes"] for r in revision_rows) == digest_reuse["play_id"]["bytes"], "Play accounting")
    require(sum(r["new_to_workspace_source_bytes"] for r in revision_rows) == digest_reuse["global"]["bytes"], "Source accounting")
    totals = {
        "workspace": {"plays": len({r["play_id"] for r in revisions}), "revisions": len(revisions),
                      "runs": len(runs), "run_revisions": len({r["revision"] for r in runs}),
                      "draft_entries": len(drafts), "project_identity": "not_recorded",
                      "first_saved_day": revisions[0]["saved_at"][:10] if revisions else None,
                      "last_saved_day": revisions[-1]["saved_at"][:10] if revisions else None},
        "source": {**summarize(sources, blobs, "digest"), "entry": amounts([r for r in sources if r["is_entry"]]),
                   "companions": amounts([r for r in sources if not r["is_entry"]]),
                   "executable": amounts([r for r in sources if r["executable"]]),
                   "reuse_sha256": digest_reuse, "growth": growth_report},
        "artifacts": {**summarize(artifacts, blobs, "object_id"), "reuse_git_object_id": reuse(artifacts, "run_id", "object_id"),
                      "with_sha256": {**amounts(hashed), "distinct": unique_sizes(hashed, "digest")},
                      "without_sha256": {**amounts(unknown), "distinct_git": unique_sizes(unknown, "object_id"),
                                         "matching_indexed_object_and_size": amounts(indirect),
                                         "unresolved": {**amounts(unresolved), "distinct_git": unique_sizes(unresolved, "object_id")}}},
        "documents": summarize(documents, blobs, "digest"),
        "digest_store": {
            "indexed_sha256": inventory(expected), "named_blobs": inventory(blobs),
            "size_match": inventory({k: b for k, b in expected.items() if blobs.get(k) == b}),
            "missing": inventory({k: b for k, b in expected.items() if k not in blobs}),
            "wrong_size_expected": inventory({k: b for k, b in expected.items() if k in blobs and blobs[k] != b}),
            "unreferenced_by_current_sha256": inventory({k: b for k, b in blobs.items() if k not in expected}),
            "cross_kind_overlap_bytes": sum(unique_sizes(v, "digest")["bytes"] for v in (sources, hashed, documents))
                                        - sum(expected.values()),
        },
        "on_disk": disk,
    }
    return totals, revision_rows


def private_snapshot(index, totals, revisions):
    _, sources, runs, artifacts, documents, drafts = index
    grouped = [split_by(v, "play_id") for v in (sources, artifacts, documents)]
    names = sorted({r["play_id"] for r in revisions})
    plays = []
    for play in names:
        src, art, docs = (v[play] for v in grouped)
        plays.append({"alias": hashlib.sha256(play.encode()).hexdigest()[:16], "play_id": play,
                      "source": amounts(src), "source_distinct": unique_sizes(src, "digest"),
                      "artifacts": amounts(art), "artifacts_distinct_git": unique_sizes(art, "object_id"),
                      "documents": amounts(docs)})
    return {"observed_utc": datetime.now(timezone.utc).isoformat(), "totals": totals, "plays": plays,
            "revisions": revisions, "draft_paths": drafts, "runs": runs}


def append_private(folder, data, root):
    folder = folder.expanduser().resolve()
    repository = Path(__file__).resolve().parents[3]
    require(not folder.is_relative_to(repository) and not folder.is_relative_to(root), "Choose a private directory outside the repo and workspace")
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    require(folder.stat().st_uid == os.getuid() and folder.stat().st_mode & 0o077 == 0, "Private directory required")
    flags = os.O_WRONLY | os.O_CREAT | os.O_APPEND | os.O_NOFOLLOW
    with os.fdopen(os.open(folder / "inventory.ndjson", flags, 0o600), "a", encoding="utf-8") as out:
        mode = os.fstat(out.fileno())
        require(stat.S_ISREG(mode.st_mode) and mode.st_uid == os.getuid() and mode.st_mode & 0o077 == 0
                and mode.st_nlink == 1, "Private inventory required")
        out.write(json.dumps(data, separators=(",", ":")) + "\n")


def measure(root):
    file = root / "workspace.sqlite"
    require(file.is_file() and not file.is_symlink(), "Expected workspace.sqlite")
    with closing(sqlite3.connect(file.as_uri() + "?mode=ro", uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.executescript("PRAGMA query_only=ON; PRAGMA temp_store=MEMORY; BEGIN;")
        index = read_index(db)
        blobs, disk = stat_inventory(root)
        db.rollback()
    totals, revision_rows = analyze(index, blobs, disk)
    return totals, index, revision_rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("--private-dir", type=Path, help="Append a private inventory outside the workspace and repository")
    args = parser.parse_args()
    root = args.workspace.expanduser().resolve(strict=True)
    summary, index, revisions = measure(root)
    if args.private_dir:
        append_private(args.private_dir, private_snapshot(index, summary, revisions), root)
    print(json.dumps(summary, sort_keys=True, indent=2))
