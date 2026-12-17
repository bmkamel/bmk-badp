// Explicit dispatch chain decisions for the autonomous loop.
//
// Why this exists: a workflow run started with the default GITHUB_TOKEN does
// not reliably fire `workflow_run` triggers in other workflows, and GitHub
// cron schedules are delayed or dropped. So the loop must not depend on
// either: the director explicitly dispatches the Free Agent Team after a
// successful assignment (and even when its own release window is closed, so
// research/maintenance lanes keep producing candidates), team publish
// dispatches the next director, and an external self-wake scheduler can
// re-ignite either side when it goes stale.
//
// Pure and side-effect free: callers gather recent run signals and pause
// state; these functions decide. Dedup is by recent-run inspection plus the
// workflows' own concurrency groups, so a dispatch can never pile a second
// team/director run on top of one already queued or running, and the
// cooldown bounds dispatch frequency so the chain cannot spin.
//
// Single team run per director cycle (2026-12-17): team runs #114/#115 ran
// in parallel and burned the free capacity before review, so publish
// starved with free_capacity_exhausted. Two triggers fired for one cycle —
// the director's explicit dispatch AND the team's workflow_run trigger on
// director completion — and the team concurrency group was keyed by
// github.event_name, so the two runs never queued against each other.
// The workflow patch in docs/single-team-run-workflow.patch removes the
// workflow_run trigger and makes the concurrency group global; the
// admission guard below is the code-side backstop: if two team runs ever
// overlap again (schedule + dispatch, self-wake + dispatch), the later
// run stands down before its lanes spend any model capacity, so the
// critical implement/review reserve pacing in free-model-budget.mjs is
// spent by exactly one run per cycle.

const ACTIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);

const newest = runs => (Array.isArray(runs) ? runs : [])
  .filter(r => r && Number.isInteger(r.at) && r.at > 0)
  .sort((a, b) => b.at - a.at)[0] ?? null;

// The one global concurrency group for the Free Agent Team workflow.
// It must NOT include github.event_name: keying by event let a
// workflow_dispatch run and a workflow_run run execute in parallel.
export const TEAM_CONCURRENCY_GROUP = 'badp-free-agent-team';

export function teamDispatchDecision({
  now,                    // unix seconds
  paused = false,         // BADP_ENGINEERING_PAUSED / engineering_control.paused
  recentTeamRuns = [],    // [{status, at}] newest first or any order
  cooldownSec = 300,     // do not dispatch team more often than this
} = {}) {
  const no = reason => ({ dispatch: false, reason });
  if (!Number.isInteger(now) || now <= 0) return no('invalid_clock');
  if (paused === true) return no('engineering_paused');
  const runs = Array.isArray(recentTeamRuns) ? recentTeamRuns : [];
  if (runs.some(r => ACTIVE.has(r?.status))) return no('team_run_active');
  const last = newest(runs);
  if (last && now - last.at < cooldownSec) return no('within_cooldown');
  return { dispatch: true, reason: last ? 'team_idle' : 'no_prior_team_run' };
}

// Admission for a team run that has already started: exactly one active
// team run may spend capacity. The earliest-created active run wins;
// every later overlapping run stands down (its lanes must not start).
// Ties on creation second break by lower run id, which GitHub assigns in
// creation order, so both runs compute the same winner independently.
export function teamRunAdmission({
  runId,                  // this run's id (integer)
  recentTeamRuns = [],    // [{id, status, at}] including this run if listed
} = {}) {
  if (!Number.isInteger(runId) || runId <= 0) return { admit: true, reason: 'unknown_run_id' };
  const active = (Array.isArray(recentTeamRuns) ? recentTeamRuns : [])
    .filter(r => r && ACTIVE.has(r.status) && Number.isInteger(r.id) && r.id > 0 &&
      Number.isInteger(r.at) && r.at > 0 && r.id !== runId);
  const earlier = active.filter(r => r.at < (recentTeamRuns.find(x => x?.id === runId)?.at ?? Infinity) ||
    (r.at === recentTeamRuns.find(x => x?.id === runId)?.at && r.id < runId));
  if (earlier.length) {
    const winner = earlier.sort((a, b) => a.at - b.at || a.id - b.id)[0];
    return { admit: false, reason: 'duplicate_team_run', winnerRunId: winner.id };
  }
  return { admit: true, reason: active.length ? 'earliest_active_team_run' : 'only_active_team_run' };
}

export function selfWakeDecision({
  now,
  paused = false,
  lastDirectorRun = null, // {status, at} or null
  lastTeamRun = null,     // {status, at} or null
  staleSec = 900,         // 15 min without activity on a side = stale
} = {}) {
  const none = reason => ({ dispatchDirector: false, dispatchTeam: false, reason });
  if (!Number.isInteger(now) || now <= 0) return none('invalid_clock');
  if (paused === true) return none('engineering_paused');
  const stale = run => !run || !Number.isInteger(run.at) ||
    (!ACTIVE.has(run.status) && now - run.at >= staleSec);
  const dispatchDirector = stale(lastDirectorRun);
  const dispatchTeam = stale(lastTeamRun);
  if (!dispatchDirector && !dispatchTeam) return none('both_active_or_recent');
  return {
    dispatchDirector,
    dispatchTeam,
    reason: dispatchDirector && dispatchTeam ? 'both_stale'
      : dispatchDirector ? 'director_stale' : 'team_stale',
  };
}
