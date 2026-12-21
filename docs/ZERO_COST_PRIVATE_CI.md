# Zero-Cost Private Repository and CI Settings

Decision date: 21 December 2026. Owner instruction: do not disrupt the project, preserve settings in the repository, and pay nothing for GitHub Actions.

## Current state

- This repository is private to prevent public cloning of the code.
- GitHub Actions spending limit is USD 0 with stop-usage enabled. No paid GitHub-hosted Actions usage is authorised.
- Existing workflows are preserved unchanged until a self-hosted runner is registered and verified idle. Do not route workflows to `self-hosted` before that verification, or checks will queue and block delivery.
- Lovable GitHub App remains installed; private-repository sync was verified for the Career Simulation repository and must be re-verified after any runner/workflow change.

## Self-hosted runner plan (no cost)

- Runner host: Muse Linux x64 virtual machine, isolated unprivileged user `ghrunner`.
- One runner instance per repository (personal-account runners are per-repository), named `muse-vm-<repo>`.
- Labels: `self-hosted`, `linux`, `x64`, `muse-vm`.
- Registration tokens are short-lived secrets: never commit, log, or document them. Mint at registration time only.
- After a runner shows Idle in Settings > Actions > Runners, change workflow `runs-on` to `[self-hosted, linux, x64, muse-vm]` in a reviewed pull request, verify checks run at zero cost, then merge.
- Run jobs sequentially on the VM to protect memory. Known gaps to resolve before routing affected jobs: Docker/Postgres services and Java/Android tooling.

## Guardrails

- Never make this repository public without explicit owner approval.
- Never raise the Actions budget above USD 0 without explicit owner approval.
- No production secrets on the runner host; no secrets or tokens in documentation.
- If the VM is unavailable, pause merges rather than paying for hosted runners, unless the owner approves otherwise.
