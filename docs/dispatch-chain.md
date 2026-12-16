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
  (`contents: read` for checkout + `actions: write`; no provider keys, no contents write) after the
  assign job succeeds. Decision: `src/dispatch-chain.mjs`
  `teamDispatchDecision` — skipped when paused, when a team run is
  queued/running, or within a 20-minute cooldown; workflow concurrency
  groups collapse races. It runs even when the director hourly release
  window is closed: the pacing cap limits director releases only, never
  research/maintenance lane candidate production.
- `scripts/self-wake.mjs` + `selfWakeDecision`: dispatch whichever side
  (director/team) has been stale over 30 minutes, respecting pause.

## Wiring status

- The `dispatch-team` job is in `director-assignments.yml` (this PR).
- The separate minimal Cloudflare self-wake Worker landed in #329
  (`self-wake/worker.mjs`, `docs/self-wake.md`); its deploy workflow patch
  (`docs/self-wake-deploy-workflow.patch`) still needs the owner/BADP App
  workflow-file route. Until that deploy runs, GitHub cron + watchdog remain
  the backstop for a fully stalled loop; the explicit director<->team chain
  no longer needs them while either side is alive. `scripts/self-wake.mjs`
  remains the runnable form of the same decision for an external scheduler.
