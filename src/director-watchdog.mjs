// Resilient relaunch decision for the autonomous director loop.
//
// The director loop is meant to run continuously: each verified release
// dispatches the next cycle, and a safety-net cron fires every 30 minutes.
// Both can break — a run can fail (e.g. a local-fallback crash), GitHub can
// drop a scheduled run, or a cycle can exit early — leaving the board idle
// until the next cron. This module is the pure decision a lightweight watchdog
// uses to decide whether to relaunch the loop, so a broken chain re-ignites
// on its own instead of waiting for a human.
//
// It is deliberately pure and side-effect free: the watchdog script gathers
// the signals (last run status/time, in-flight work, pacing) and this function
// decides. It never relaunches faster than minRelaunchIntervalSec, so a stall
// cannot turn into a dispatch loop that burns free quota.

// Terminal states a director run can end in, as reported by the Actions API.
const TERMINAL = new Set(['success', 'failure', 'cancelled', 'skipped', 'timed_out', 'startup_failure', null]);

export function watchdogDecision({
  now,                      // unix seconds (integer)
  lastRun,                  // {status, at} of the most recent director run, or null
  inFlight = 0,             // count of non-terminal director_assignments rows
  minRelaunchIntervalSec = 600,   // never relaunch more often than this (quota guard)
  stallAfterSec = 2100,     // 35 min: longer than the 30-min cron, so cron is preferred
  paused = false,           // engineering_control.paused / BADP_ENGINEERING_PAUSED
} = {}) {
  const no = reason => ({ relaunch: false, reason });
  if (!Number.isInteger(now) || now <= 0) return no('invalid_clock');
  if (paused === true) return no('engineering_paused');

  // No record of any run — the loop never started; let it start.
  if (!lastRun || lastRun.at == null) return { relaunch: true, reason: 'no_prior_run' };
  if (!Number.isInteger(lastRun.at) || lastRun.at > now) return no('invalid_last_run_clock');

  const sinceLast = now - lastRun.at;
  // A run whose status is not terminal (in_progress/queued/waiting) means the
  // loop is already working; never pile a second dispatch on top of it.
  if (lastRun.status && !TERMINAL.has(lastRun.status)) return no('run_in_progress');

  // A failed run recovers immediately: the cooldown must never leave the
  // loop idle after a failure (Director #113 browser-qa timeout, then no
  // relaunch). The watchdog cron cadence itself bounds dispatch frequency.
  if (lastRun.status === 'failure' || lastRun.status === 'timed_out' || lastRun.status === 'startup_failure')
    return { relaunch: true, reason: 'recover_failed_run' };

  // Pacing guard for non-failure states: do not relaunch inside cooldown.
  if (sinceLast < minRelaunchIntervalSec) return no('within_cooldown');

  // Work is still moving through the board; let it finish without piling on.
  if (inFlight > 0) return no('work_in_flight');

  // Idle longer than the stall threshold with nothing in flight: re-ignite.
  if (sinceLast >= stallAfterSec) return { relaunch: true, reason: 'stalled_idle' };

  return no('recent_and_idle');
}
