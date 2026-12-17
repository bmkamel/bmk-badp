# Single team run per director cycle

2026-12-17: team runs #114/#115 ran in parallel, burned free capacity,
review hit `free_capacity_exhausted`, publish stayed 0.

## Root cause

Two triggers fired for one director cycle and never queued against
each other:

1. The director's explicit `dispatch-team` job dispatched the team
   (`workflow_dispatch`, task=research-task).
2. The team's own `workflow_run` trigger on director completion fired
   a second run.
3. The team concurrency group was
   `badp-free-agent-team-${{ github.event_name }}`, so the two runs
   were in different groups and executed in parallel — 24 lanes
   spending propose/implement capacity, starving critical review.

## Fix

- Workflow (apply `docs/single-team-run-workflow.patch` via web editor /
  BADP App; Muse GitHub App lacks Workflows permission): remove the
  `workflow_run` trigger, global concurrency group
  `badp-free-agent-team`, guard job gating `research-lanes`.
  Schedule and self-wake remain backstops if explicit dispatch fails.
- Code backstop: `teamRunAdmission` in `src/dispatch-chain.mjs` +
  `scripts/team-run-guard.mjs` — earliest active team run wins, later
  overlapping runs stand down before lanes spend capacity. Fail-open on
  API errors; global concurrency is the primary dedup.
- Capacity pacing unchanged and now effective: `capacityCeiling` caps
  propose at 0.10–0.30 and standard at 0.15–0.45 of each route's daily
  cap across the day; critical implement/review keeps the full reserve.
  With one run per cycle instead of two, that reserve survives to
  publish. Regression tests: `test/single-team-run.test.mjs`.

Governance unchanged: pause, quorum, locked tests, protected paths,
free routes only, publish job receives no model keys.
