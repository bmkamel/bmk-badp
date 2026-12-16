# Auto-merge for green PRs

Diagnosis (2026-12-16): bot research PRs merge inside the publish stage
(quorum + CI + deploy). Codex/human PRs had no equivalent: repository
auto-merge was allowed, but nothing enabled it per PR, so green PRs waited
for a manual merge click. Required check on main is `policy-tests`;
Cloud Fixture is path-filtered.

Policy (`src/auto-merge-policy.mjs`): eligible = `codex/*` branch, BADP bot
author, or `auto-merge` label; same-repo, non-draft, not paused, no
`owner-hold`/`do-not-merge` label. Required: policy-tests + Cloud Fixture
green on exact head, no other failing checks (Workflow Change Review
startup failure excluded). Workflow-file and protected-path changes stay
on owner hold. Behind branches are updated first, then re-evaluated.
Method: merge commit (repo convention).

Wiring: apply `docs/auto-merge-workflow.patch` (browser/owner route;
Muse GitHub App lacks Workflows permission). It adds
`.github/workflows/auto-merge.yml` running `scripts/auto-merge-green.mjs`
on pull_request and check_suite completion, contents+pull-requests write
only, no provider keys.
