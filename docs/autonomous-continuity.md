# Autonomous continuity and the beehive

How the BADP self-development loop stays running continuously and, in a later
phase, runs several specialist lanes in parallel — without weakening any gate,
racing on `main`, or leaving the free provider quotas.

## 1. Why the board looked idle

The control room counts **in-flight** board rows (Running / Assigned / Blocked).
The director historically assigns **one** bounded task per cycle and the system
is single-lane by design, so between cycles those counters read `0` even though
the loop is healthy. The loop runs on three triggers: each verified release
dispatches the next cycle, a safety-net `cron` fires every 30 minutes, and
`workflow_dispatch` on demand.

Two real failure modes could still stall it:

- **A whole-cycle crash.** The optional local open-weight fallback runs a model
  on CPU and can core-dump or time out; its 150 s probe timeout then threw an
  uncaught `TimeoutError` that failed the entire run (seen 2026-12-14).
- **A broken chain.** A failed run, a GitHub-dropped schedule, or an early exit
  leaves up to a 30-minute gap before the next cron.

Cloud provider failover already exists in `generateDashboardCandidate`
(Cerebras → OpenRouter → Groq → Workers AI, two attempts each, timeout-tolerant),
so a single slow provider never stalls a cycle.

## 2. Layer A — self-recovery (shipped)

`scripts/director-assignment.mjs` (implement stage) now treats a missing or
failed local-fallback proposal as a **graceful block** (`local_fallback_unavailable`)
instead of throwing. The `local-proposal` job is marked `continue-on-error: true`
and only uploads its artifact on success. A local crash therefore ends the cycle
cleanly (the assignment is recorded blocked, the run does not fail), and the
loop keeps moving.

## 3. Layer B — resilient watchdog (shipped)

A new workflow `BADP Director Watchdog` runs every 15 minutes. It reads the
loop's signals — the last director run's state and age, in-flight board work,
and the engineering-pause flag — and relaunches the director **only when it has
genuinely failed or stalled**, never inside a cooldown:

- Decision logic is the pure, unit-tested `src/director-watchdog.mjs`
  (`watchdogDecision`). It will not relaunch while a run is in progress, while
  work is in flight, or within `minRelaunchIntervalSec` (default 10 min), so it
  cannot churn free quota.
- `scripts/director-watchdog.mjs` gathers signals (bounded, retried calls) and
  dispatches `director-assignments.yml` exactly as the release job does — using
  the workflow's own `GITHUB_TOKEN` with `actions: write`, **no new secret**.
- The watchdog is itself self-healing: any error is logged and the run exits
  clean, so a bad watchdog tick never stalls the board.

## 4. Layer C — the beehive (foundation shipped; executor is Phase 2)

Running several tasks at once is only safe on a single default branch if the
concurrent changes **never touch the same files**. The pure, unit-tested
`src/beehive-scheduler.mjs` provides that guarantee:

- `planBeehive(...)` selects up to `laneWidth` candidate tasks whose file
  surfaces are pairwise **disjoint** and disjoint from files already locked by
  in-flight work, so each lane's pull request cannot conflict with another's and
  each still passes the independent review gate on its own head. Overflow and
  colliding candidates are deferred with a reason.
- Providers are assigned **round-robin** across lanes to spread model-call load.
- `canMergeNow(...)` serializes merges by surface, so no two overlapping changes
  merge at once (defends against human PRs and late-added files too).

**Phase 2 (needs the owner decisions below):** a matrix-driven executor that
fans out one branch + one gated PR per lane from `planBeehive`, with a
serialized merge step, so the board shows `Running > 1`. No gate changes: every
lane's PR goes through the existing independent-review gate unchanged.

## 5. Zero-cost quota discipline

- The watchdog cooldown and the existing hourly release cap bound dispatch rate.
- `laneWidth` caps concurrent model work; providers are spread round-robin; the
  daily budget admission (`ai_daily_budget`) still gates every call.
- No paid provider, no quota bypass; providers fail over on exhaustion.

## 6. Owner decisions required for Phase 2

1. **Lane width `N`** — recommended start `2`, within free quotas, tunable later
   via a repository variable `BADP_DIRECTOR_LANES`.
2. **Merge serialization** — enable GitHub's native merge queue on `main`
   (changes branch protection — owner decision), or use a `concurrency`-group
   serialized release job (no new permission; can ship without a branch-protection
   change).
3. **Review/merge of `.github/workflows`, `scripts/`, `src/` changes** after the
   independent review — these surfaces are security-sensitive and propose-only.
