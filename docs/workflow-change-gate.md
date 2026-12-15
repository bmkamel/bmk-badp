# Workflow change gate

`BADP Workflow Change Review` is the independent, keyless gate for pull requests that change `.github/workflows/**`.

- **Trusted code.** It runs on `pull_request_target`, so the workflow file, `scripts/workflow-change-gate.mjs`, `src/workflow-change-gate.mjs` and `config/workflow-action-pins.json` always come from `main`. The PR head is checked out separately at its exact SHA, read with `git cat-file` only, and never executed.
- **Least privilege.** `contents: read`, no secrets, both checkouts with `persist-credentials: false`, no write, deploy or publish step. Cost: one standard hosted runner minute and public `git ls-remote` calls; no model or paid provider.
- **What it approves.** Only replacing the ref of an existing `uses:` line with a full commit SHA that the allowlist maps to an official release tag of the same action, with an optional `# <tag>` comment. Every other byte of every changed workflow must stay identical.
- **Second check.** Each approved pin's tag is resolved with `git ls-remote` against the action's own repository; a mismatch or an unreachable tag holds the PR.
- **What it holds.** Moving refs (`@v4`, `@main`, short SHAs), unlisted SHAs, mismatched version comments, swapped/local/docker actions, permission, secret, trigger, step or script changes, added, removed or renamed workflows, edits to this gate's own workflow, and any PR that also changes a path outside existing workflow files (including this gate's code and allowlist).
- **Allowlist changes** are governance changes: they go through owner review, never through a workflow-only PR.

The Workspace Preview release gate no longer triggers on its own workflow file (owner decision, 2026-12-15): that file is a workflow and is judged here, so only allowlisted pin changes to it pass without the owner. The preview gate still runs, unchanged, for every preview source and test path.

A hold is a failing check. It is never turned into success, and it does not replace any other check: a PR that also triggers another gate (for example the Workspace Preview release) must pass that gate on its own terms.
