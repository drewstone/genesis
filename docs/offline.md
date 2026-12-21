# Learn a skill from completed sandbox checks

Give Genesis the receipts from work you already did. The [collector](../lab/offline/ingest.mjs) turns them into features. The [fitter](../lab/offline/fit.py) learns how long a check usually runs and how often a completed check returns exit 1 or 2. A separate reader looks for a literal missing Bash script in earlier logs. You can equip a profile with these forecasts and warnings, then ask for advice in a new conversation.

The [skill](../lab/offline/SKILL.md) reads a list of proposals without executing any of them. It cannot approve, skip, reorder or send work. Queue time, timeouts, exits outside 0/1/2, and whether an exit of zero actually completed the intended proof are outside the forecast. The script warning uses its own evidence from exit 127.

## Try a profile

In the repository, set `PROFILE` to an absolute path to a local equipped profile. Use the same full repository identifier and shell-quoted argument display as the receipts. A different command spelling counts as a different command. The root checkout is optional and only useful for a literal script that has a matching learned warning.

```sh
umask 077
private=$(mktemp -d)
cat > "$private/proposals.json" <<'JSON'
[
  {"repo":"example.org/team/tools","mode":"install","command":"pnpm run typecheck"},
  {"repo":"example.org/team/tools","mode":"install","command":"bash scripts/verify.sh"}
]
JSON
./genesis ingest advise "$PROFILE" "$private/proposals.json"
```

Expect an abstention on unfamiliar projects. For a Git check, include `tested_sha` on the proposal and append the absolute repository root to `advise`. Provide a full commit identifier for a clean checkout. A path can be absent, present, unknown, or outside any learned rule. A tracked script can still fail. An unavailable tree never counts as proof of absence.

To see what an agent will receive, run `./genesis ingest open "$PROFILE" codex "$private/preview"`. Substitute `claude-code` or `opencode` to view that harness. This writes only the forecast skill to a new directory. It does not install global hooks.

## Learn from your own receipts

Use [the profile lab](lab.md) for materialization and Python with the [numerical dependencies](../lab/offline/requirements.txt) for fitting. The command-line reader packaged with the skill runs in Node. Start with local files you trust. Keep all outputs private. Fingerprints can reveal known project and script names by matching. Base profiles can already contain private data.

1. Collect a snapshot for each source over the same UTC interval. The upper bound is exclusive. The optional log directory must contain the matching sandbox logs. Only the specific missing-path diagnostic is used.
2. Pick the boundary before looking at the outcomes. Evaluate on later periods. The model sees only periods ending at or before `fitUntil`. The script warnings are excluded from this comparison.
3. Collect training-only snapshots ending at that boundary. Fit and equip the profile. Fitting uses the full supplied windows, including guard observations. The optional `--dedup-boundary` keeps the development split's duplicate and crossing rules when refitting both sides.

```sh
umask 077
private=$(mktemp -d)
from=2026-11-20T02:43:00Z
freeze=2026-12-17T12:00:00Z
end=2026-12-21T00:45:00Z
./genesis ingest collect "$from" "$end" "$RECEIPTS" "$private/all.private.json"
./genesis ingest evaluate studies/checks/windows.json "$private/all.private.json" > "$private/scores.private.json"
./genesis ingest collect "$from" "$freeze" "$RECEIPTS" "$private/train.private.json" "$LOGS"
./genesis ingest fit "$private/fit.private.json" "$private/train.private.json" --dedup-boundary 2026-12-15T00:00:00Z
./genesis profile "$private/base.profile.json"
./genesis ingest equip "$private/fit.private.json" "$private/work.profile.json" "$private/base.profile.json"
```

`RECEIPTS` names a local JSONL file and `LOGS` its log directory. Omit the latter if unavailable. Supply multiple snapshots to evaluate or fit from multiple sources. Adjust the dates in [the plan](../studies/checks/windows.json) and the commands together. A model fitted on the assessment data is a new version and needs a fresh assessment.

Use an existing base profile in place of the generated one to keep your own prompt, tools, permissions and harness choices. The equip step adds resources only. The optional `genesis profile` step also adds the Genesis instructions and its skill. Removing the equipped copy leaves the original intact.

## What the replay showed

Two private histories produced 9,286 training rows and 5,448 later rows after filtering. A check is a job record. Repeated work in one project can be correlated. Identical attempts, exact retries on the same tested revision, jobs spanning a cutoff, and a head or tested revision already in an earlier period are excluded. Different merge revisions on a shared head can still count within one period. The [simple predictors](../lab/offline/prior.mjs) use duration and outcome history from the whole sample down to the exact command. The table takes the best simple predictor separately for each score after observing each period.

| Later jobs | Commands absent in training | Mean absolute duration error, learned vs simple | Brier score, learned vs simple |
| ---: | ---: | ---: | ---: |
| 3,569 | 3,170 | 168.16 vs 170.78 s | 0.17169 vs 0.17217 |
| 1,611 | 1,527 | 147.32 vs 151.40 s | 0.21797 vs 0.22052 |
| 268 | 262 | 112.65 vs 117.37 s | 0.21946 vs 0.22593 |

Both losses favor smaller values. The third window extends the original two-window study. A source review found a collision between repository names. We recomputed all windows using full repository identifiers and the same model settings. This is a retrospective comparison.

- Among 4,959 jobs with unseen command strings in their project and mode, mean timing error was 154.91 s against 161.63 s for the strongest simple comparison.
- The live rule abstains below [the history threshold](../lab/offline/advise.mjs). On its 5,267 supported rows, mean error was 160.83 vs 163.99 s. The descriptive [project-day resampling range](../lab/offline/evaluate.mjs) for the reduction was −0.09 to 6.03 seconds. The equivalent Brier improvement ranged from −0.00147 to 0.00395. Both include zero. The intervals hold the winning comparison fixed.
- The high-risk tenth contained 312 nonzero exits in 544 checks. The low-risk tenth contained 42. Even there, the estimated rates exceeded observed rates. Treat them as uncertain.
- On ten separate held-out path examples, the materialized reader identified two missing scripts, four present scripts and four proposals outside the learned rule. The two missing scripts accounted for only 16 recorded seconds. This warrants a narrow warning.

No production dispatch policy changed. A useful next measurement is time to a confirmed diagnosis in normal work, with every required check retained and false warnings counted.
