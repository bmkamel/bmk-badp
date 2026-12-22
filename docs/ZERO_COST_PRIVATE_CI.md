# Zero-Cost CI Settings

Decision date: 21 December 2026, updated 22 December 2026. Owner instruction: do not disrupt the project, preserve settings in the repository, and pay nothing for GitHub Actions.

## Current state

- This repository (`bmkamel/bmk-badp`) is **public**. All three BMK repositories were converted to private on 21 December 2026 to prevent public cloning; later that day the owner explicitly ordered BADP — and only BADP — made public again, and its Public badge was verified. Its code is therefore again publicly copyable and forkable; main-branch protection, secret scanning/push protection, and approval for fork pull-request workflows remain the protections in place.
- The other two repositories stay **private**: `bmkamel/ai-workplace` (BMK Career Simulation) and `bmkamel/bmk-smart-erp` (BMK Nexus). Do not make either of them public without explicit owner approval.
- GitHub Actions spending limit is USD 0 with stop-usage enabled. No paid GitHub-hosted Actions usage is authorised, and the limit must not be raised without explicit owner approval.
- Because this repository is public, its standard GitHub-hosted Actions checks run free of charge and are not blocked by the USD 0 spending limit. For context, the checks on the pull request that introduced this document failed on 21 December 2026 after about 7 seconds with no steps executed, because the repository was still private at that moment and the USD 0 spending limit blocked hosted runners — a billing-limit block, not a code failure.
- For the private repositories, GitHub-hosted Actions would consume paid minutes once any included allowance is exhausted, so their checks run on self-hosted runners instead (below). Do not route their workflows to GitHub-hosted runners in a way that incurs cost.
- Lovable GitHub App remains installed; private-repository sync was verified for the Career Simulation and Nexus repositories and must be re-verified after any runner/workflow change.

## Self-hosted runners (no cost, private repositories)

- Runner host: Muse Linux x64 virtual machine, isolated unprivileged user `ghrunner`.
- One runner instance per repository (personal-account runners are per-repository), named `muse-vm-<repo>`, with labels `self-hosted`, `linux`, `x64`, `muse-vm`.
- Self-hosted runners are registered and working for the two private repositories (`bmkamel/ai-workplace` and `bmkamel/bmk-smart-erp`) at zero Actions cost.
- The BADP runner is prepared on the VM but **unregistered**, because this repository is public and its hosted checks are already free. Register it only if the owner orders this repository private again or otherwise explicitly approves.
- Registration tokens are short-lived secrets: never commit, log, or document them. Mint at registration time only.
- Do not route a workflow to `self-hosted` before its runner shows Idle in Settings > Actions > Runners, or checks will queue and block delivery.
- Run jobs sequentially on the VM to protect memory. Known gaps to resolve before routing affected jobs: Docker/Postgres services and Java/Android tooling.
- Replacing or restarting the Muse VM wipes runner setup (the `ghrunner` user, systemd units, and caches); recreate and re-register the private-repository runners after any VM replacement before expecting their checks to work.

## Guardrails

- **Never route public-repository fork pull requests to a self-hosted runner.** Fork code is untrusted; running it on the Muse VM would expose the host. This repository's workflows stay on GitHub-hosted runners, and fork pull-request workflows require approval.
- Never change any repository's visibility without explicit owner approval: BADP stays public, `bmkamel/ai-workplace` and `bmkamel/bmk-smart-erp` stay private, until the owner orders otherwise.
- Never raise the Actions budget above USD 0, and never weaken branch protection (including the required `policy-tests` check on `main`), to bypass a failing or blocked check.
- No production secrets on the runner host; no secrets or tokens in documentation.
- If the VM is unavailable, pause merges to the private repositories rather than paying for hosted runners, unless the owner approves otherwise.
