import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {watchdogDecision} from '../src/director-watchdog.mjs';

test('watchdog relaunches after failure inside cooldown', () => {
  const d = watchdogDecision({now: 1000000, lastRun: {status: 'failure', at: 999900}, minRelaunchIntervalSec: 600});
  assert.equal(d.relaunch, true);
  assert.equal(d.reason, 'recover_failed_run');
});

test('workflow patch decouples dispatch-team from assign success', () => {
  const patch = readFileSync(new URL('../docs/director-dispatch-resilience-workflow.patch', import.meta.url), 'utf8');
  assert.match(patch, /continue-on-error: true/);
  assert.match(patch, /needs\.assign\.result != 'skipped'/);
  assert.ok(!patch.includes("+    if: needs.assign.result == 'success'"));
});
