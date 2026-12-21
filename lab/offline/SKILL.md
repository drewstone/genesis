---
name: check-forecast
description: Estimate execution time and nonzero exits for sandbox checks on known projects. Inspect learned missing-script cases against a local Git tree.
---
# Before submitting a sandbox check

Use this only for the sandbox runner represented in the policy. Input is an array of proposed checks. Each row has the full repository identifier exactly as recorded, including host and owner, mode (install, no-install or light), command and optionally the exact 40-character tested_sha. Only use commands the operator already authorized for inspection.

Run `node advise.mjs PROPOSALS.json [ABSOLUTE_REPOSITORY_ROOT]` from this skill directory. It reads local data and never runs a proposal. The optional root must be the checkout of the named project. Only supply it for commands that would start in the repository root with a clean tracked tree. Omit it for generated files, wrappers, preparatory steps or a different working directory.

A missing script warning deserves a check of the path and the tested revision. Unknown means the tree could not establish presence. The probability is for exit 1 or 2 among completed checks reporting 0, 1 or 2. It includes some infrastructure errors. Other exits and timeouts are outside that estimate. Duration covers execution for the same subset. The fitted policy is private and contains project fingerprints. Report uncertainty. Keep the existing required checks, approvals, queue priority and budget. Never certify a pass or skip a check from a forecast.
