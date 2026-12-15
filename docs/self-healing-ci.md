# Self-healing CI runbook

Goal: workflow/CI breakage is diagnosed and repaired by the team itself;
Bassem/Baz stop hand-fixing each incident (e.g. PR #313 upload-manifest drift).

## Upload-manifest drift guard
`scripts/generate-upload-manifest.mjs` derives the Cloudflare upload module
list from the real import graph of `preview/worker.mjs`
(`src/upload-manifest.mjs`). Preview deploy should consume the generator
output instead of the hand-maintained brace list; `--check` fails with the
exact replacement line when the brace list drifts, so the repair lane can
apply it mechanically.

## CI-failure repair lane
On BADP CI failure for a team/bot PR, `maintenance-engineer` is the
designated repair role. `src/ci-repair.mjs` (`planCiRepair`, CLI:
`scripts/ci-repair-plan.mjs`) decides: propose smallest fix PR, record the
exact patch, hold (pause), or escalate to owner. Invariants: never merge
red; protected paths, emergency pause and approval quorum always apply;
max 3 repair attempts, then owner escalation with evidence.

## What still needs the owner
GitHub App permission grants cannot be self-granted. For the repair lane to
fix workflow files itself, the **BADP GitHub App** needs **Workflows:
read/write** permission, and Bassem must accept the permission update on the
app installation (GitHub → Settings → Developer settings → GitHub Apps →
BADP → Permissions; then the installation update prompt). The Muse GitHub
App lacks Workflows permission and its developer must request it; that path
is not owner-fixable. Until the BADP App grant exists, workflow fixes are
recorded as exact patches (`record_patch`) instead of applied.
