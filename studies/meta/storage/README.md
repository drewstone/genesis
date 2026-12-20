# What occupies a Disco workspace?

**This device held 281.77 MB of regular files.** The same workspace indexed 945.52 MB of file references across 36 plays, 115 saved revisions and 56 runs. Many source paths repeat content, and many deliverables have only an index entry. The largest identifiable group on disk is encoded artifacts. Nothing in this measurement establishes the hosted service's storage bill.

This read-only census was taken on 2026-12-20. Saved revisions span November 20 through December 17. All MB figures are decimal. [summary.json](summary.json) contains exact byte counts.

| Indexed files | References | Bytes counting every path | Distinct objects | Distinct bytes | Distinct bytes directly matched on disk |
|---|---:|---:|---:|---:|---:|
| Source files | 19,305 | 150,211,168 | 1,022 | 41,358,282 | 41,358,282 |
| Artifacts | 1,906 | 794,548,520 | 1,775 | 772,836,310 | 202,775,651 |
| Evidence documents | 10 | 757,202 | 10 | 757,202 | 757,202 |

Source and document identity uses the indexed SHA-256. Artifacts carry Git blob IDs even when the local SHA-256 field is empty. The last column uses distinct SHA-256 values with a regular file of the expected length at the workspace blob path (private source). We inspected SQLite metadata and filesystem attributes only. This verifies presence and length, leaving integrity untested.

## Where the bytes go

- **Encoded artifacts dominate local deliverables.** Names ending in `.b64` account for 627.07 MB of artifact references and 188.29 MB of the 202.78 MB directly matched distinct artifact bytes. Archive-like names alone account for 124.74 MB of those local bytes. The archive contents and decoded sizes are unknown. Across all artifact references, counting each Git ID once removes only 21.71 MB (2.73%).
- **Data files repeat heavily.** JSON source references contribute 97.12 MB but only 3.27 MB distinct. JSONL contributes 11.80 MB distinct. Encoded source names contribute 24.22 MB distinct. The 115 play entry files themselves account for just 770,334 reference bytes.
- **Visible build evidence is small.** No indexed source had its executable bit set. Matching common build or cache directory names found 274,530 source bytes and 843,298 artifact bytes. Nine encoded artifact paths carried binary-like extension tokens, totalling 3,135,305 reference bytes. These are overlapping filename indicators. They cannot rule out compiled outputs inside archives, in Markdown, on a controller or outside this workspace.
- **Artifact availability is incomplete.** Of 1,344 artifact rows lacking SHA-256 (583,822,268 bytes), 100 share a Git ID and size with a directly matched row. The remaining 1,244 represent 1,218 distinct IDs and 570,060,659 bytes. This is an inventory gap. The index cannot establish remote retention, local presence under another name, or transfer size.

## How source grows

Subtract duplicates in order to avoid double counting. Equal digests at different paths within a revision account for 76,607,941 repeated bytes. Across revisions of the same play another 31,806,149 bytes repeat. Across plays the further reduction is 438,796 bytes. These 108,852,886 repeated bytes describe logical references. The content store already shares them.

| Saved revisions, in order | File reference bytes | Previously unseen source bytes | Cumulative distinct bytes |
|---|---:|---:|---:|
| 1–25 | 17,009,465 | 14,533,710 | 14,533,710 |
| 26–50 | 71,586,252 | 4,248,976 | 18,782,686 |
| 51–75 | 30,948,239 | 1,249,304 | 20,031,990 |
| 76–100 | 30,620,231 | 21,279,311 | 41,311,301 |
| 101–115 | 46,981 | 46,981 | 41,358,282 |

The largest single revision added 12,353,966 previously unseen bytes. Order uses `saved_at` then revision digest. An imported revision can carry an earlier date. This reconstructs first appearances among currently indexed sources. It cannot recover past disk occupancy or infer growth per day.

Forty-six source digests representing 322,456 bytes appeared in multiple plays. Some appear in more than two, which explains the larger cross-play reduction. No artifact Git ID crossed play IDs. The database contains no authoritative play-to-project mapping. If each play belongs to exactly one project, the incremental benefit of deduplicating sources across projects is bounded by 0–438,796 bytes. The separate `projects` directory is counted by file metadata only.

## Disk reconciliation

All 1,584 distinct indexed SHA-256 values matched local lengths. Their 242,682,806 bytes include 2,208,329 bytes of overlap removed across file kinds. Another 81 named blobs (1,923,278 bytes) lack a current direct reference in these three tables. This finding provides no deletion authority.

| Local area | Regular file lengths | Allocated file blocks in bytes |
|---|---:|---:|
| Blob store | 244,606,084 | 248,475,648 |
| SQLite and sidecars | 18,112,512 | 18,296,832 |
| Project folders | 18,782,098 | 19,152,896 |
| Drafts, feedback and other files | 269,796 | 372,736 |
| **Total** | **281,770,490** | **286,298,112** |

The filesystem census counts 1,869 regular files. Allocation uses `st_blocks × 512` once per device and inode. It excludes directory blocks, skips links and other mounts, and cannot account for shared APFS extents, compression, snapshots or reclaimable space. The SQLite snapshot and filesystem walk are separate observations. Repeat while quiet if files may be changing.

## Reproduce and track changes

Use Python 3.10+ on macOS or Linux. From this directory, a public check reconciles the released counts. A local operator can rerun the measurement and independently check it against grouped SQL and first-occurrence ranks.

```sh
python3 -B check.py
workspace="${DISCO_WORKSPACE:-${XDG_DATA_HOME:-$HOME/.local/share}/disco/workspace}"
python3 -B measure.py "$workspace"
python3 -B check.py summary.json --workspace "$workspace"
```

The final command compares with the published snapshot and should detect changes to the indexed totals. For later observations, use a private directory outside the repository and workspace and check the fresh output.

```sh
umask 077
mkdir -p "$PRIVATE_STORAGE_AUDIT"
python3 -B measure.py "$workspace" --private-dir "$PRIVATE_STORAGE_AUDIT" > "$PRIVATE_STORAGE_AUDIT/latest.json"
python3 -B check.py "$PRIVATE_STORAGE_AUDIT/latest.json" --workspace "$workspace"
```

Each optional append writes one timestamped line to `inventory.ndjson` with aggregate totals, private play aliases, IDs, revision-level growth, draft paths and run associations. Keep that file private. Compare successive `totals.on_disk.total` and `totals.digest_store.size_match` measurements for actual local growth. [measure.py](measure.py) never fetches missing artifacts, runs a play, decodes blobs or reads logs. [check.py](check.py) independently verified the published identity counts, repeated bytes and cumulative source curve against the read-only index.
