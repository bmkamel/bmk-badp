import test from 'node:test';
import assert from 'node:assert/strict';
import {watchdogDecision} from '../src/director-watchdog.mjs';

const T = 1_000_000; // a fixed "now" in unix seconds

test('relaunches when there is no prior run at all', () => {
  const d = watchdogDecision({now: T, lastRun: null});
  assert.equal(d.relaunch, true);
  assert.equal(d.reason, 'no_prior_run');
});

test('never relaunches while engineering is paused', () => {
  const d = watchdogDecision({now: T, lastRun: null, paused: true});
  assert.equal(d.relaunch, false);
  assert.equal(d.reason, 'engineering_paused');
});

test('does not pile on a run that is still in progress', () => {
  for (const status of ['in_progress', 'queued', 'waiting']) {
    const d = watchdogDecision({now: T, lastRun: {status, at: T - 5000}});
    assert.equal(d.relaunch, false, status);
    assert.equal(d.reason, 'run_in_progress', status);
  }
});

test('relaunches immediately after a failure, never cooldown-blocked', () => {
  for (const status of ['failure', 'timed_out', 'startup_failure']) {
    const d = watchdogDecision({now: T, lastRun: {status, at: T - 100}, minRelaunchIntervalSec: 600});
    assert.equal(d.relaunch, true, status);
    assert.equal(d.reason, 'recover_failed_run', status);
  }
});

test('recovers a failed run once the cooldown has passed', () => {
  for (const status of ['failure', 'timed_out', 'startup_failure']) {
    const d = watchdogDecision({now: T, lastRun: {status, at: T - 700}, minRelaunchIntervalSec: 600});
    assert.equal(d.relaunch, true, status);
    assert.equal(d.reason, 'recover_failed_run', status);
  }
});

test('leaves a healthy loop alone while work is in flight', () => {
  const d = watchdogDecision({now: T, lastRun: {status: 'success', at: T - 700}, inFlight: 2, minRelaunchIntervalSec: 600});
  assert.equal(d.relaunch, false);
  assert.equal(d.reason, 'work_in_flight');
});

test('re-ignites an idle loop that has stalled past the threshold', () => {
  const d = watchdogDecision({now: T, lastRun: {status: 'success', at: T - 2200}, inFlight: 0, stallAfterSec: 2100});
  assert.equal(d.relaunch, true);
  assert.equal(d.reason, 'stalled_idle');
});

test('waits for the cron when idle but not yet stalled', () => {
  const d = watchdogDecision({now: T, lastRun: {status: 'success', at: T - 1200}, inFlight: 0, stallAfterSec: 2100, minRelaunchIntervalSec: 600});
  assert.equal(d.relaunch, false);
  assert.equal(d.reason, 'recent_and_idle');
});

test('rejects an invalid or future clock', () => {
  assert.equal(watchdogDecision({now: 0, lastRun: null}).reason, 'invalid_clock');
  assert.equal(watchdogDecision({now: T, lastRun: {status: 'success', at: T + 50}}).reason, 'invalid_last_run_clock');
});
