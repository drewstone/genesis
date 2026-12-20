# What does each new version cost to keep?

**Proposed hosted play for ideas 4 and 15.** The first deliverable is a measured restore of a generated project. The existing [local census](README.md) supplies a comparison. No private project or live credential is needed for the first run. This proposal authorizes no transfer or deletion.

## Assignment

Create one small deterministic source project on managed compute. Give it a pinned compiler, lockfile and offline dependencies. Include a text fixture with repeated content, a generated binary input that compresses poorly, one executable output and a fixed test result. Keep input and expected-output digests independent of the policy being scored. Record toolchain versions, environment assumptions and which outputs must be identical.

Make these revisions in order. Take the same measurements for each policy after each revision.

1. Save clean source and lockfile. Add the large input, then copy it to a second path with no content change.
2. Build cold, then build with no changes. Save the executable, test results and logs. Record what the second build actually reused.
3. Change one comment and rebuild. Then change a byte in the binary input and rebuild. Require the check to observe the changed input.
4. Fork a revision. Change the fork alone. Prove that the earlier revision and the parent are independently restorable.
5. Restore the parent and fork twice into clean sandboxes. The second restore must not see the first restore's writable caches. Rebuild only where the policy promises to rebuild.

Compare full snapshots, immutable content shared by digest and a source-plus-rebuild policy. Give each policy the same files and restore goals. Separate required deliverables from disposable outputs before seeing sizes. For nondeterministic builds, specify the accepted functional test and record any byte differences. Keep originals in every arm.

## Observations

At each step record revision and parent, object category, digest, logical bytes, new unique bytes, transferred bytes, retained compressed bytes when observable, rebuild time and restore time. Categories are source, dependencies, input, intermediate, executable, trace and result. Show the first unavailable measurement explicitly. A missing object count is unknown, never zero.

| Source | What it establishes |
|---|---|
| Manifest of paths and file digests | Logical bytes and content reuse by revision and category. It says nothing about physical sharing within a provider. |
| Run files and the online read cache (private source) | Listed files and which bodies are accessible. A listed path need not have a cached body. |
| Settlement records (private source) and object checks (private source) | Where authorized, measure compressed packs and check their length and identity. Keep separate measurements for active disks, copies in the read cache and retained objects. Never inspect private engine contents to size them. |
| Restored workspace and clean test log | Actual recoverability and latency. A hash in an index is insufficient if the object cannot be obtained. |

Present incremental and cumulative retained bytes by category, the cold and warm build times and each restore outcome. Use a table for policy comparisons. Report the total including logs and indexes separately. Reconcile any discrepancy before forecasting an estate-wide saving. No pricing claim follows from apparent file size alone.

## Decision

Discard a policy that loses a required object, fails a test or silently relies on unrecorded local state. Among the survivors, show the storage and latency tradeoff. A small retained footprint can be a poor choice if rebuilding dominates cost or prevents an on-time recovery.

A subsequent migration needs an explicit inventory and destination. Reconcile each revision, blob, dependency and prior run against a remote receipt. The local inventory includes 570,060,659 bytes of distinct artifact references whose availability is unresolved. Do not count them as transferred. Reopen each migrated project through the normal product and verify a clean restore before considering local removal. Keep disposal a separate owner decision.
