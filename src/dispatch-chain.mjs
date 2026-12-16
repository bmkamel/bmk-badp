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

const ACTIVE = new Set(['queued', 'in_progress', 'waiting', 'requested', 'pending']);

const newest = runs => (Array.isArray(runs) ? runs : [])
  .filter(r => r && Number.isInteger(r.at) && r.at > 0)
  .sort((a, b) => b.at - a.at)[0] ?? null;

export function teamDispatchDecision({
  now,                    // unix seconds
  paused = false,         // BADP_ENGINEERING_PAUSED / engineering_control.paused
  recentTeamRuns = [],    // [{status, at}] newest first or any order
  cooldownSec = 1200,     // do not dispatch team more often than this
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

export function selfWakeDecision({
  now,
  paused = false,
  lastDirectorRun = null, // {status, at} or null
  lastTeamRun = null,     // {status, at} or null
  staleSec = 1800,        // 30 min without activity on a side = stale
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
