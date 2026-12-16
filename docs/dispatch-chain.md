# Explicit dispatch chain and self-wake

The loop must not depend on `workflow_run` (a run started with the default
`GITHUB_TOKEN` does not reliably fire it) or on GitHub cron (delayed/dropped).
The chain is explicit `workflow_dispatch` at every hop:

```
director assign success ──dispatch──▶ Free Agent Team (task=research-task)
team publish/merge/deploy ──dispatch──▶ director (already in research-publish)
director release ──dispatch──▶ director (already in director-assignment)
external self-wake (stale > 30 min) ──dispatch──▶ director and/or team
```

- `scripts/dispatch-team.mjs` runs as its own director-workflow job
  (`actions: write` only; no provider keys, no contents write) after the
  assign job succeeds. Decision: `src/dispatch-chain.mjs`
  `teamDispatchDecision` — skipped when paused, when a team run is
  queued/running, or within a 20-minute cooldown; workflow concurrency
  groups collapse races. It runs even when the director hourly release
  window is closed: the pacing cap limits director releases only, never
  research/maintenance lane candidate production.
- `scripts/self-wake.mjs` + `selfWakeDecision`: dispatch whichever side
  (director/team) has been stale over 30 minutes, respecting pause.

## Remaining wiring (owner/browser, workflow files)

1. Apply `badp-dispatch-chain-workflows.patch`: adds the `dispatch-team`
   job to `director-assignments.yml`.
2. Self-wake scheduler: create a **separate, minimal** Cloudflare Worker
   (not the public preview Worker — it must never hold the GitHub App
   private key) with a cron trigger `*/10 * * * *`, secrets
   `BADP_GITHUB_APP_CLIENT_ID` + `BADP_GITHUB_APP_PRIVATE_KEY`, minting an
   installation token scoped to `actions: write` on `bmkamel/bmk-badp`
   only, then performing the `selfWakeDecision` checks/dispatches in
   `scripts/self-wake.mjs`. Until that Worker exists, GitHub cron +
   watchdog remain the (unreliable) backstop for a fully stalled loop;
   the explicit director↔team chain no longer needs them while either
   side is alive.
